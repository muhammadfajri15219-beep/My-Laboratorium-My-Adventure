import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send, X } from 'lucide-react';

export interface TutorContext {
  topic: string;
  question?: string;
  studentAnswer?: string;
  correctAnswer?: string;
}

interface ChatMessage {
  role: 'user' | 'tutor';
  text: string;
}

interface AiTutorModalProps {
  isOpen: boolean;
  initialContext: TutorContext | null;
  onClose: () => void;
}

async function postTutorRequest(
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch('/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const rawText = await res.text();
  let parsed: { reply?: string; error?: string } = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as { reply?: string; error?: string };
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const err = new Error(
      parsed.error ||
        (res.status >= 500
          ? 'Server Tutor AI sedang padat sementara. Silakan klik Coba Lagi.'
          : 'Gagal menghubungi Tutor AI.')
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  if (!parsed.reply || !parsed.reply.trim()) {
    throw new Error('Tutor AI tidak mengembalikan jawaban. Silakan coba lagi.');
  }

  return parsed.reply;
}

export const AiTutorModal: React.FC<AiTutorModalProps> = ({
  isOpen,
  initialContext,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'tutor',
      text: 'Halo ilmuwan muda! Saya Tutor Kimia AI. Tanyakan konsep asam-basa, cara hitung pH/pOH, atau langkah titrasi kapan saja.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastPayloadRef = useRef<Record<string, unknown> | null>(null);
  const lastExplainedKeyRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, errorMsg]);

  const runTutorCall = useCallback(async (payload: Record<string, unknown>, signal?: AbortSignal) => {
    lastPayloadRef.current = payload;
    setLoading(true);
    setErrorMsg(null);
    try {
      let reply: string;
      try {
        reply = await postTutorRequest(payload, signal);
      } catch (firstErr: unknown) {
        if (firstErr instanceof DOMException && firstErr.name === 'AbortError') throw firstErr;
        const st =
          typeof firstErr === 'object' && firstErr !== null && 'status' in firstErr
            ? (firstErr as { status?: number }).status
            : undefined;
        if (st === 503 || st === 504) {
          await new Promise((r) => setTimeout(r, 800));
          if (signal?.aborted) return;
          reply = await postTutorRequest(payload, signal);
        } else {
          throw firstErr;
        }
      }
      setMessages((prev) => [...prev, { role: 'tutor', text: reply }]);
      lastPayloadRef.current = null;
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Layanan Tutor AI sedang tidak tersedia.');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      lastExplainedKeyRef.current = null;
      return;
    }
    if (!initialContext?.question) return;
    const contextKey = `${initialContext.topic}::${initialContext.question}::${initialContext.studentAnswer ?? ''}`;
    if (lastExplainedKeyRef.current === contextKey) return;
    lastExplainedKeyRef.current = contextKey;

    const controller = new AbortController();
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: `Mengapa jawabanku "${initialContext.studentAnswer}" pada soal "${initialContext.question}" belum tepat?`,
      },
    ]);

    void runTutorCall(
      {
        mode: 'explain_mistake',
        topic: initialContext.topic,
        question: initialContext.question,
        studentAnswer: initialContext.studentAnswer,
        correctAnswer: initialContext.correctAnswer,
      },
      controller.signal
    );

    return () => controller.abort();
  }, [isOpen, initialContext, runTutorCall]);

  if (!isOpen) return null;

  const handleSend = async (customText?: string) => {
    const prompt = (customText ?? input).trim();
    if (!prompt || loading) return;

    setInput('');
    const nextHistory = [...messages, { role: 'user' as const, text: prompt }];
    setMessages(nextHistory);

    await runTutorCall({
      mode: 'chat',
      topic: initialContext?.topic || 'Asam dan Basa',
      question: prompt,
      history: nextHistory,
    });
  };

  const handleRetry = () => {
    if (loading || !lastPayloadRef.current) return;
    void runTutorCall(lastPayloadRef.current);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/70"
    >
      <div className="w-full max-w-md h-full bg-[#0D1C34] border-l border-slate-700 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/20 flex items-center justify-center text-cyan-300">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 id="tutor-title" className="font-display font-bold text-base text-white">
                Tutor Kimia AI
              </h2>
              <p className="text-xs text-slate-400">Pembimbing Asam, Basa & pH</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Tutor Kimia AI"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-50 ml-8'
                  : 'bg-[#081222] border border-slate-800 text-slate-200 mr-4'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && (
            <div
              data-testid="tutor-loading"
              className="rounded-xl bg-[#081222] border border-slate-800 px-3.5 py-2.5 text-xs text-cyan-300 mr-4"
            >
              Tutor AI sedang menyusun penjelasan kimia...
            </div>
          )}
          {errorMsg && (
            <div
              data-testid="tutor-error"
              className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200 space-y-2"
            >
              <p>{errorMsg}</p>
              {lastPayloadRef.current && (
                <button
                  type="button"
                  data-testid="tutor-retry-btn"
                  onClick={handleRetry}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Coba Lagi</span>
                </button>
              )}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Questions */}
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {[
            'Bedanya asam kuat dan asam lemah?',
            'Cara cepat menentukan titik ekuivalen?',
          ].map((quick) => (
            <button
              key={quick}
              type="button"
              disabled={loading}
              onClick={() => handleSend(quick)}
              className="rounded-md bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-300 cursor-pointer"
            >
              {quick}
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-slate-800 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tulis pertanyaan kimiamu..."
            aria-label="Pertanyaan untuk Tutor Kimia AI"
            className="flex-1 rounded-lg bg-[#081222] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Kirim pertanyaan"
            className="rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-45 px-3.5 py-2 text-slate-950 font-bold cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
