import { GoogleGenAI, ThinkingLevel, GenerateContentParameters, GenerateContentResponse } from '@google/genai';

export const TUTOR_MODEL_CHAIN = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
export type TutorModelId = (typeof TUTOR_MODEL_CHAIN)[number];

export interface ParsedGeminiError {
  httpStatus: number;
  apiStatus?: string;
  userMessage: string;
  isRetryable: boolean;
}

export function createGeminiClientFromEnv(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 9500,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function parseGeminiErrorInfo(err: unknown): ParsedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  let numericCode =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 0;
  let apiStatus = '';
  let detailMessage = rawMessage;

  // @google/genai often embeds JSON payload inside Error.message
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number' && !numericCode) numericCode = inner.code;
      if (typeof inner.status === 'string') apiStatus = inner.status;
      if (typeof inner.message === 'string') detailMessage = inner.message;
    } catch {
      // Keep rawMessage fallback
    }
  }

  const upperMsg = `${apiStatus} ${detailMessage}`.toUpperCase();

  if (
    numericCode === 403 ||
    upperMsg.includes('PERMISSION_DENIED') ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID')
  ) {
    return {
      httpStatus: numericCode === 400 ? 400 : 403,
      apiStatus: apiStatus || 'PERMISSION_DENIED',
      userMessage:
        'Kunci API Gemini belum aktif atau tidak valid. Periksa pengaturannya di panel Settings > Secrets.',
      isRetryable: false,
    };
  }

  if (numericCode === 429 || upperMsg.includes('RESOURCE_EXHAUSTED') || upperMsg.includes('QUOTA')) {
    return {
      httpStatus: 429,
      apiStatus: apiStatus || 'RESOURCE_EXHAUSTED',
      userMessage:
        'Kuota permintaan Tutor AI sementara penuh. Tunggu beberapa detik lalu coba lagi, atau periksa kunci API di Settings > Secrets.',
      isRetryable: true,
    };
  }

  if (
    numericCode === 503 ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('HIGH DEMAND') ||
    upperMsg.includes('OVERLOADED')
  ) {
    return {
      httpStatus: 503,
      apiStatus: apiStatus || 'UNAVAILABLE',
      userMessage:
        'Server Tutor AI sedang padat sementara. Silakan klik Coba Lagi beberapa detik lagi.',
      isRetryable: true,
    };
  }

  if (numericCode === 404 || upperMsg.includes('NOT_FOUND')) {
    return {
      httpStatus: 502,
      apiStatus: apiStatus || 'NOT_FOUND',
      userMessage: 'Model Tutor AI tidak merespons sementara. Silakan coba lagi.',
      isRetryable: true,
    };
  }

  if (
    numericCode === 504 ||
    numericCode === 408 ||
    upperMsg.includes('DEADLINE_EXCEEDED') ||
    upperMsg.includes('ETIMEDOUT') ||
    upperMsg.includes('ECONNRESET') ||
    upperMsg.includes('ABORT') ||
    upperMsg.includes('FETCH FAILED')
  ) {
    return {
      httpStatus: 504,
      apiStatus: apiStatus || 'TIMEOUT',
      userMessage: 'Koneksi ke Tutor AI kehabisan waktu. Silakan coba lagi.',
      isRetryable: true,
    };
  }

  return {
    httpStatus: numericCode >= 400 && numericCode < 600 ? numericCode : 500,
    apiStatus: apiStatus || undefined,
    userMessage: detailMessage && !detailMessage.startsWith('{')
      ? detailMessage
      : 'Terjadi gangguan sementara pada layanan Tutor AI. Silakan coba lagi.',
    isRetryable: numericCode === 500 || numericCode === 502 || numericCode === 0,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RetryFallbackOptions {
  models?: readonly string[];
  attemptsPerModel?: number;
  baseDelayMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
}

export async function runWithModelRetry<T>(
  runner: (model: string, attempt: number) => Promise<T>,
  options: RetryFallbackOptions = {}
): Promise<{ result: T; modelUsed: string }> {
  const models = options.models ?? TUTOR_MODEL_CHAIN;
  const attemptsPerModel = options.attemptsPerModel ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 400;
  const delay = options.sleepFn ?? sleep;

  let lastError: unknown = null;
  const trace: string[] = [];

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    for (let attempt = 1; attempt <= attemptsPerModel; attempt++) {
      try {
        const result = await runner(model, attempt);
        return { result, modelUsed: model };
      } catch (err) {
        lastError = err;
        const parsed = parseGeminiErrorInfo(err);
        trace.push(`${model}:${parsed.httpStatus}:${parsed.apiStatus ?? 'ERR'}`);
        console.warn(
          `[GeminiTutor] model=${model} attempt=${attempt} status=${parsed.httpStatus} apiStatus=${parsed.apiStatus ?? 'none'} msg=${err instanceof Error ? err.message.slice(0, 160) : String(err)}`
        );
        if (!parsed.isRetryable) {
          throw err;
        }
        const isLastTryOverall = mIdx === models.length - 1 && attempt === attemptsPerModel;
        if (!isLastTryOverall) {
          const waitMs = baseDelayMs * attempt;
          if (waitMs > 0) await delay(waitMs);
        }
      }
    }
  }

  if (lastError && typeof lastError === 'object') {
    (lastError as { attemptTrace?: string[] }).attemptTrace = trace;
  }
  throw lastError ?? new Error('Tutor AI gagal menghasilkan respons.');
}

export async function generateTutorContent(
  ai: GoogleGenAI,
  buildParams: (model: string) => Omit<GenerateContentParameters, 'model'>
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const { result, modelUsed } = await runWithModelRetry(
    async (model) => {
      const base = buildParams(model);
      const config = { ...(base.config ?? {}) };
      if (model === 'gemini-4-hydrogen' && !config.thinkingConfig) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      const res = await ai.models.generateContent({
        ...base,
        model,
        config,
      });
      if (!res.text?.trim()) {
        throw new Error('Empty response from Gemini model');
      }
      return res;
    },
    {
      models: [
        TUTOR_MODEL_CHAIN[0],
        TUTOR_MODEL_CHAIN[1],
        TUTOR_MODEL_CHAIN[1],
        TUTOR_MODEL_CHAIN[0],
      ],
      attemptsPerModel: 1,
      baseDelayMs: 450,
    }
  );
  return { response: result, modelUsed };
}
