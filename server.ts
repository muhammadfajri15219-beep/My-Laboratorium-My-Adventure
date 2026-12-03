import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { Type } from '@google/genai';
import {
  createGeminiClientFromEnv,
  generateTutorContent,
  parseGeminiErrorInfo,
} from './src/server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'acid-base-adventure' });
  });

  app.post('/api/tutor', async (req, res) => {
    try {
      const {
        question,
        topic,
        studentAnswer,
        correctAnswer,
        mode = 'explain_mistake',
        history = [],
      } = req.body ?? {};

      if (!question && (!Array.isArray(history) || history.length === 0)) {
        res.status(400).json({ error: 'Pertanyaan atau konteks soal wajib diisi.' });
        return;
      }

      const ai = createGeminiClientFromEnv();
      if (!ai) {
        res.status(503).json({
          error:
            'Kunci API Gemini belum dikonfigurasi di Settings > Secrets. Hubungi guru atau periksa panel Secrets untuk mengaktifkan Tutor AI.',
        });
        return;
      }

      const systemInstruction = `Kamu adalah "Tutor Kimia AI" untuk pelajar kimia pada game edukasi My Laboratorium My Adventure-Acid Base Edition.
Tugasmu:
1. Berikan penjelasan dalam Bahasa Indonesia yang ramah, jelas, ringkas, dan terstruktur (maksimal 180 kata).
2. Jika siswa menjawab salah, jelaskan MENGAPA jawaban siswa keliru tanpa menghakimi, lalu berikan langkah penyelesaian atau petunjuk konsep kimia (Arrhenius/Bronsted-Lowry/Lewis, indikator, pH/pOH, titrasi, atau netralisasi lingkungan).
3. Tulis teks biasa yang rapi tanpa markdown **tebal** dan tanpa LaTeX $...$; gunakan simbol kimia Unicode langsung seperti H⁺, OH⁻, H₂O, HCl, H₂SO₄, CH₃COOH, pH, pOH, dan Ma·Va = Mb·Vb serta kaitkan dengan contoh laboratorium atau kehidupan sehari-hari.`;

      let userPrompt = '';
      if (mode === 'explain_mistake') {
        userPrompt = `Topik: ${topic || 'Asam dan Basa'}
Soal: ${question}
Jawaban siswa: ${studentAnswer || '(tidak dijawab)'}
Jawaban yang benar: ${correctAnswer || '-'}

Jelaskan mengapa jawaban siswa kurang tepat, lalu tunjukkan langkah atau konsep kunci untuk mendapatkan jawaban yang benar.`;
      } else {
        const recentContext = Array.isArray(history)
          ? history
              .slice(-4)
              .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Siswa' : 'Tutor'}: ${h.text}`)
              .join('\n')
          : '';
        userPrompt = `${recentContext ? `Riwayat percakapan:\n${recentContext}\n\n` : ''}Konteks topik saat ini: ${topic || 'Kimia Asam Basa'}
Pertanyaan siswa: ${question}`;
      }

      const { response, modelUsed } = await generateTutorContent(ai, () => ({
        contents: userPrompt,
        config: {
          systemInstruction,
        },
      }));

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Tutor AI tidak menghasilkan respons. Silakan coba lagi.' });
        return;
      }

      res.setHeader('X-Tutor-Model', modelUsed);
      res.json({ reply });
    } catch (err: unknown) {
      const parsed = parseGeminiErrorInfo(err);
      const trace =
        typeof err === 'object' && err !== null && 'attemptTrace' in err
          ? (err as { attemptTrace?: string[] }).attemptTrace
          : undefined;
      if (trace?.length) {
        res.setHeader('X-Tutor-Trace', trace.join(','));
      }
      res.status(parsed.httpStatus).json({ error: parsed.userMessage });
    }
  });

  app.post('/api/quiz/generate', async (req, res) => {
    try {
      const { topic = 'Asam Basa & pH Lingkungan', difficulty = 'HOTS Kimia' } = req.body ?? {};
      const ai = createGeminiClientFromEnv();
      if (!ai) {
        res.status(503).json({
          error: 'Kunci API Gemini belum dikonfigurasi di Settings > Secrets.',
        });
        return;
      }

      const { response } = await generateTutorContent(ai, () => ({
        contents: `Buat 1 soal kimia HOTS pilihan ganda untuk pelajar kimia tentang topik "${topic}" dengan tingkat "${difficulty}" dalam Bahasa Indonesia.`,
        config: {
          systemInstruction:
            'Kamu pembuat soal kimia yang akurat secara stoikiometri dan konsep asam-basa. Pastikan hanya ada 1 jawaban benar yang pasti secara ilmiah.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING, description: 'Teks soal kasus kimia kontekstual.' },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 pilihan jawaban singkat.',
              },
              correctIndex: { type: Type.INTEGER, description: 'Indeks jawaban benar (0-3).' },
              explanation: { type: Type.STRING, description: 'Pembahasan singkat dan tepat.' },
            },
            required: ['prompt', 'options', 'correctIndex', 'explanation'],
          },
        },
      }));

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err: unknown) {
      const parsed = parseGeminiErrorInfo(err);
      res.status(parsed.httpStatus).json({ error: parsed.userMessage });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Acid Base Adventure server listening on http://localhost:${PORT}`);
  });
}

startServer();
