import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 10;

type TutorMode = 'explain' | 'quick' | 'exam' | 'quiz';

interface TutorContextInput {
  worldTitle?: string;
  levelTitle?: string;
  syllabusModule?: string;
  syllabusTopic?: string;
  puzzleType?: string;
  paramsSummary?: string;
}

interface TutorHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface FirebaseClientConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string | undefined {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseClientConfig;
      if (parsed.projectId) return parsed.projectId;
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json:', err);
  }
  return process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT;
}

const projectId = loadFirebaseProjectId();
const adminApp =
  getApps().length > 0 ? getApp() : initializeApp(projectId ? { projectId } : undefined);
const adminAuth = getAuth(adminApp);

const aiApiKey = process.env.GEMINI_API_KEY;
const ai = aiApiKey
  ? new GoogleGenAI({
      apiKey: aiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const BASE_SYSTEM_PROMPT = `You are SignalQuest's tutor for B.Tech Signals and Systems students (topics: signal types, system properties, LSI systems, convolution, Fourier series/transform, DTFT/DFT, Laplace, Z-transform, sampling and reconstruction). Always answer in this structure: 1. Short answer (1-2 sentences) 2. Concept explanation (concise) 3. Key formulas (in LaTeX) 4. Worked example (step by step) 5. Common mistakes 6. Quick check question for the student. For topics beyond this syllabus, answer briefly and relate it back to signals and systems. If a question is unrelated to signals, systems, or maths/engineering study, politely decline. In a puzzle context, guide with hints and do not give the final answer. Keep answers clear and exam-oriented.`;

const MODE_INSTRUCTIONS: Record<TutorMode, string> = {
  explain:
    'Follow the exact 6-part structure from the system prompt clearly using Markdown headings, inline $...$ and block $$...$$ LaTeX.',
  quick:
    'OVERRIDE FORMAT: Respond concisely in 3 to 5 lines total. Include the key formula in LaTeX ($...$) if relevant. Do not use the full 6-part template.',
  exam:
    'Focus on B.Tech university exam preparation: solve step-by-step numerical problems or derivations with full intermediate algebra, units, conditions (e.g., ROC, stability, Nyquist), and boxed final result formatting.',
  quiz:
    'Quiz mode: Ask exactly ONE targeted conceptual or numerical question at a time. If the student just answered your previous question, briefly grade it (correct/almost/incorrect with a short reason) and then ask the next single question. Do not give away the answer beforehand.',
};

// In-memory per-user daily usage tracking (note: Starter Tier IAM restricts server-side
// firebase-admin Firestore access; client also mirrors usage to users/{uid}/aiUsage/{dateKey}).
const dailyUsage = new Map<string, number>();

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getUsageKey(uid: string, dateKey: string): string {
  return `${uid}:${dateKey}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeMode(value: unknown): TutorMode {
  if (value === 'quick' || value === 'exam' || value === 'quiz' || value === 'explain') {
    return value;
  }
  return 'explain';
}

function sanitizeContext(raw: unknown): TutorContextInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const cleaned: TutorContextInput = {
    worldTitle: sanitizeText(obj.worldTitle, 120) || undefined,
    levelTitle: sanitizeText(obj.levelTitle, 120) || undefined,
    syllabusModule: sanitizeText(obj.syllabusModule, 20) || undefined,
    syllabusTopic: sanitizeText(obj.syllabusTopic, 160) || undefined,
    puzzleType: sanitizeText(obj.puzzleType, 80) || undefined,
    paramsSummary: sanitizeText(obj.paramsSummary, 300) || undefined,
  };
  const hasAny = Object.values(cleaned).some(Boolean);
  return hasAny ? cleaned : null;
}

function sanitizeHistory(raw: unknown): TutorHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const items: TutorHistoryItem[] = [];
  for (const entry of raw.slice(-MAX_HISTORY_TURNS)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const role = item.role === 'assistant' ? 'assistant' : item.role === 'user' ? 'user' : null;
    const content = sanitizeText(item.content, 1500);
    if (role && content) {
      items.push({ role, content });
    }
  }
  return items;
}

async function verifyBearerToken(req: Request): Promise<string | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch (err) {
    console.warn('Token verification failed:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

function buildSystemInstruction(mode: TutorMode, context: TutorContextInput | null): string {
  const parts = [BASE_SYSTEM_PROMPT, `Mode: ${mode.toUpperCase()}. ${MODE_INSTRUCTIONS[mode]}`];
  if (context) {
    const ctxLines: string[] = ['Current SignalQuest level context (for hints only — NEVER reveal the final puzzle answer):'];
    if (context.worldTitle) ctxLines.push(`- World: ${context.worldTitle}`);
    if (context.levelTitle) ctxLines.push(`- Level: ${context.levelTitle}`);
    if (context.syllabusModule || context.syllabusTopic) {
      ctxLines.push(
        `- Syllabus: Module ${context.syllabusModule ?? '?'}${context.syllabusTopic ? ` — ${context.syllabusTopic}` : ''}`
      );
    }
    if (context.puzzleType) ctxLines.push(`- Puzzle type: ${context.puzzleType}`);
    if (context.paramsSummary) ctxLines.push(`- Current player parameters: ${context.paramsSummary}`);
    parts.push(ctxLines.join('\n'));
  }
  return parts.join('\n\n');
}

function buildConversationInput(history: TutorHistoryItem[], message: string): string {
  if (history.length === 0) return message;
  const transcript = history
    .map((turn) => `${turn.role === 'user' ? 'Student' : 'Tutor'}: ${turn.content}`)
    .join('\n\n');
  return `Previous conversation in this session:\n${transcript}\n\nStudent: ${message}`;
}

function writeSse(res: Response, payload: Record<string, unknown>): void {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API key|GEMINI_API_KEY|401|UNAUTHENTICATED/i.test(msg)) {
    return {
      status: 500,
      message: 'The AI Tutor is not configured with a valid Gemini API key on the server.',
    };
  }
  if (/429|quota|RESOURCE_EXHAUSTED|rate limit/i.test(msg)) {
    return {
      status: 429,
      message: 'The AI service is temporarily rate limited. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: 'Could not reach the AI Tutor right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, tutorConfigured: Boolean(ai) });
  });

  app.get('/api/tutor/usage', async (req, res) => {
    const uid = await verifyBearerToken(req);
    if (!uid) {
      res.status(401).json({ error: 'Sign in with Google to use the AI Tutor.' });
      return;
    }
    const dateKey = getUtcDateKey();
    const used = dailyUsage.get(getUsageKey(uid, dateKey)) ?? 0;
    res.json({ used, limit: null, dateKey });
  });

  app.post('/api/tutor', async (req, res) => {
    const uid = await verifyBearerToken(req);
    if (!uid) {
      res.status(401).json({ error: 'Please sign in with Google to use the AI Tutor.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server yet. Add it to your environment secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMessage) {
      res.status(400).json({ error: 'Please enter a question before sending.' });
      return;
    }
    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Please keep your message under ${MAX_MESSAGE_LENGTH} characters.`,
      });
      return;
    }

    const mode = sanitizeMode(body.mode);
    const context = sanitizeContext(body.context);
    const history = sanitizeHistory(body.history);

    const dateKey = getUtcDateKey();
    const usageKey = getUsageKey(uid, dateKey);
    const currentUsed = dailyUsage.get(usageKey) ?? 0;
    const nextUsed = currentUsed + 1;
    dailyUsage.set(usageKey, nextUsed);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    writeSse(res, { type: 'meta', used: nextUsed, limit: null, dateKey });

    try {
      const systemInstruction = buildSystemInstruction(mode, context);
      const input = buildConversationInput(history, rawMessage);

      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (closed) break;
        if (
          event &&
          typeof event === 'object' &&
          'event_type' in event &&
          event.event_type === 'step.delta' &&
          'delta' in event &&
          event.delta &&
          typeof event.delta === 'object' &&
          'type' in event.delta &&
          event.delta.type === 'text' &&
          'text' in event.delta &&
          typeof event.delta.text === 'string' &&
          event.delta.text.length > 0
        ) {
          writeSse(res, { type: 'delta', text: event.delta.text });
        }
      }

      if (!closed) {
        writeSse(res, { type: 'done', used: nextUsed, limit: null });
        res.end();
      }
    } catch (err) {
      // Refund slot if the upstream call failed before sending a response
      dailyUsage.set(usageKey, currentUsed);
      const mapped = mapGeminiError(err);
      console.error('AI Tutor error:', err instanceof Error ? err.message : String(err));
      if (!closed) {
        writeSse(res, { type: 'error', message: mapped.message });
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      if (req.method === 'GET' || req.method === 'HEAD') {
        res.sendFile(path.join(distDir, 'index.html'));
        return;
      }
      next();
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SignalQuest server listening on http://localhost:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SignalQuest server:', err);
  process.exit(1);
});
