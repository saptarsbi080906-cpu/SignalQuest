import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export type TutorMode = 'explain' | 'quick' | 'exam' | 'quiz';
export type TutorFeedbackRating = 'up' | 'down';

export interface TutorContext {
  worldTitle?: string;
  levelTitle?: string;
  syllabusModule?: string;
  syllabusTopic?: string;
  puzzleType?: string;
  paramsSummary?: string;
}

export interface TutorHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export const MAX_TUTOR_MESSAGE_LENGTH = 1000;

export function getTodayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function loadTodayAiUsage(uid: string): Promise<number> {
  if (!db) return 0;
  const dateKey = getTodayUtcDateKey();
  const path = `users/${uid}/aiUsage/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'aiUsage', dateKey));
    if (!snap.exists()) return 0;
    const raw = Number(snap.data()?.count ?? 0);
    return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      return 0;
    }
    console.warn('Could not read AI usage from Firestore:', path, err);
    return 0;
  }
}

export async function saveTodayAiUsage(uid: string, count: number): Promise<void> {
  if (!db) return;
  const dateKey = getTodayUtcDateKey();
  const safeCount = Math.max(0, Math.floor(count));
  const path = `users/${uid}/aiUsage/${dateKey}`;
  try {
    await setDoc(doc(db, 'users', uid, 'aiUsage', dateKey), {
      count: safeCount,
      dateKey,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAiFeedback(
  uid: string,
  feedbackId: string,
  payload: {
    rating: TutorFeedbackRating;
    mode: TutorMode;
    question: string;
    answerPreview?: string;
    levelTitle?: string;
  }
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}/aiFeedback/${feedbackId}`;
  const docData: Record<string, string> = {
    rating: payload.rating,
    mode: payload.mode,
    question: payload.question.trim().slice(0, MAX_TUTOR_MESSAGE_LENGTH) || 'Tutor question',
    createdAt: new Date().toISOString(),
  };
  if (payload.answerPreview) {
    docData.answerPreview = payload.answerPreview.slice(0, 500);
  }
  if (payload.levelTitle) {
    docData.levelTitle = payload.levelTitle.slice(0, 120);
  }
  try {
    await setDoc(doc(db, 'users', uid, 'aiFeedback', feedbackId), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchServerTutorUsage(): Promise<{ used: number; limit: number | null } | null> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return null;
  try {
    const token = await currentUser.getIdToken();
    const res = await fetch('/api/tutor/usage', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { used?: number; limit?: number | null };
    return {
      used: typeof data.used === 'number' ? data.used : 0,
      limit: typeof data.limit === 'number' ? data.limit : null,
    };
  } catch {
    return null;
  }
}

export interface StreamTutorParams {
  message: string;
  mode: TutorMode;
  history: TutorHistoryTurn[];
  context: TutorContext | null;
  signal: AbortSignal;
  onMeta: (used: number, limit: number | null) => void;
  onDelta: (text: string) => void;
  onDone: (used?: number) => void;
  onError: (message: string, used?: number) => void;
}

export async function streamTutorAnswer({
  message,
  mode,
  history,
  context,
  signal,
  onMeta,
  onDelta,
  onDone,
  onError,
}: StreamTutorParams): Promise<void> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    onError('Please sign in with Google to use the AI Tutor.');
    return;
  }

  let token: string;
  try {
    token = await currentUser.getIdToken();
  } catch {
    onError('Could not verify your Google session. Please sign in again.');
    return;
  }

  let res: Response;
  try {
    res = await fetch('/api/tutor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message,
        mode,
        history,
        context,
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      onDone();
      return;
    }
    onError('Network error while connecting to the AI Tutor. Please try again.');
    return;
  }

  if (!res.ok) {
    let messageOut = 'Could not reach the AI Tutor right now. Please try again.';
    let usedOut: number | undefined;
    try {
      const data = (await res.json()) as { error?: string; used?: number };
      if (data.error) messageOut = data.error;
      if (typeof data.used === 'number') usedOut = data.used;
    } catch {
      // keep default message
    }
    onError(messageOut, usedOut);
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    onError('Streaming is not supported in this browser response.');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';

      for (const chunk of chunks) {
        const line = chunk
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!line) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const evt = JSON.parse(jsonStr) as {
            type?: string;
            text?: string;
            message?: string;
            used?: number;
            limit?: number;
          };
          if (evt.type === 'meta' && typeof evt.used === 'number') {
            onMeta(evt.used, typeof evt.limit === 'number' ? evt.limit : null);
          } else if (evt.type === 'delta' && typeof evt.text === 'string') {
            onDelta(evt.text);
          } else if (evt.type === 'error') {
            finished = true;
            onError(evt.message ?? 'The AI Tutor encountered an error.');
            return;
          } else if (evt.type === 'done') {
            finished = true;
            onDone(evt.used);
            return;
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      onDone();
      return;
    }
    onError('The connection dropped while streaming. Please try again.');
    return;
  }

  if (!finished) {
    onDone();
  }
}
