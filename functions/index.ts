/**
 * Optional standalone Firebase Cloud Functions v2 callable blueprint for Ask SignalQuest.
 *
 * Deploy separately if you move from AI Studio's built-in Express server (/server.ts)
 * to Firebase Cloud Functions (requires Firebase Blaze plan):
 *
 *   cd functions && npm init -y
 *   npm install firebase-functions firebase-admin @google/genai
 *   firebase functions:secrets:set GEMINI_API_KEY
 *   firebase deploy --only functions
 */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';

if (getApps().length === 0) {
  initializeApp();
}

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const MAX_MESSAGE_LENGTH = 1000;

const BASE_SYSTEM_PROMPT = `You are SignalQuest's tutor for B.Tech Signals and Systems students (topics: signal types, system properties, LSI systems, convolution, Fourier series/transform, DTFT/DFT, Laplace, Z-transform, sampling and reconstruction). Always answer in this structure: 1. Short answer (1-2 sentences) 2. Concept explanation (concise) 3. Key formulas (in LaTeX) 4. Worked example (step by step) 5. Common mistakes 6. Quick check question for the student. For topics beyond this syllabus, answer briefly and relate it back to signals and systems. If a question is unrelated to signals, systems, or maths/engineering study, politely decline. In a puzzle context, guide with hints and do not give the final answer. Keep answers clear and exam-oriented.`;

const MODE_INSTRUCTIONS: Record<string, string> = {
  explain: 'Follow the exact 6-part structure using Markdown and LaTeX.',
  quick: 'Respond concisely in 3-5 lines with key LaTeX formula if helpful.',
  exam: 'Provide full step-by-step numerical or derivation solutions suitable for university exams.',
  quiz: 'Ask one question at a time; grade the previous answer briefly before asking the next.',
};

export const askSignalQuest = onCall(
  { secrets: [geminiApiKey], region: 'us-central1', cors: true },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Sign in with Google to use the AI Tutor.');
    }

    const message = typeof request.data?.message === 'string' ? request.data.message.trim() : '';
    if (!message || message.length > MAX_MESSAGE_LENGTH) {
      throw new HttpsError('invalid-argument', `Message must be 1–${MAX_MESSAGE_LENGTH} characters.`);
    }

    const mode =
      request.data?.mode in MODE_INSTRUCTIONS ? (request.data.mode as string) : 'explain';
    const uid = request.auth.uid;
    const dateKey = new Date().toISOString().slice(0, 10);

    const db = getFirestore();
    const usageRef = db.doc(`users/${uid}/aiUsage/${dateKey}`);

    const used = await db.runTransaction(async (tx) => {
      const snap = await tx.get(usageRef);
      const count = snap.exists ? Number(snap.data()?.count ?? 0) : 0;
      const next = count + 1;
      tx.set(
        usageRef,
        { count: next, dateKey, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      return next;
    });

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value() });
    const ctx = request.data?.context as Record<string, string> | undefined;
    const ctxText = ctx
      ? `\n\nContext (do NOT reveal final puzzle answer): World=${ctx.worldTitle ?? ''}, Level=${ctx.levelTitle ?? ''}, Module=${ctx.syllabusModule ?? ''}, Topic=${ctx.syllabusTopic ?? ''}, Puzzle=${ctx.puzzleType ?? ''}, Params=${ctx.paramsSummary ?? ''}`
      : '';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: message,
      system_instruction: `${BASE_SYSTEM_PROMPT}\n\nMode: ${mode}. ${MODE_INSTRUCTIONS[mode]}${ctxText}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const text = interaction.outputs?.[interaction.outputs.length - 1]?.text ?? '';
    return { text, used, limit: null, dateKey };
  }
);
