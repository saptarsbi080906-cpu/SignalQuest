import { create } from 'zustand';
import {
  type TutorContext,
  type TutorFeedbackRating,
  type TutorMode,
} from '../lib/tutorClient';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: TutorMode;
  createdAt: string;
  questionRef?: string;
  levelTitle?: string;
  feedback?: TutorFeedbackRating;
  streaming?: boolean;
}

interface TutorState {
  isOpen: boolean;
  mode: TutorMode;
  messages: TutorMessage[];
  isStreaming: boolean;
  error: string | null;
  lastFailedPrompt: string | null;
  usedToday: number;
  context: TutorContext | null;
  pendingPrompt: string | null;

  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  openWithContext: (ctx: TutorContext, initialPrompt?: string) => void;
  consumePendingPrompt: () => string | null;
  clearContext: () => void;
  setMode: (mode: TutorMode) => void;
  addMessage: (msg: TutorMessage) => void;
  appendDelta: (id: string, delta: string) => void;
  finalizeMessage: (id: string) => void;
  removeMessage: (id: string) => void;
  setFeedback: (id: string, rating: TutorFeedbackRating) => void;
  setStreaming: (val: boolean) => void;
  setError: (msg: string | null, failedPrompt?: string | null) => void;
  setUsedToday: (count: number) => void;
  newChat: () => void;
  clearChat: () => void;
}

export const useTutorStore = create<TutorState>((set, get) => ({
  isOpen: false,
  mode: 'explain',
  messages: [],
  isStreaming: false,
  error: null,
  lastFailedPrompt: null,
  usedToday: 0,
  context: null,
  pendingPrompt: null,

  openDrawer: () => set({ isOpen: true }),
  closeDrawer: () => set({ isOpen: false }),
  toggleDrawer: () => set((s) => ({ isOpen: !s.isOpen })),

  openWithContext: (ctx, initialPrompt) =>
    set({
      isOpen: true,
      context: ctx,
      error: null,
      pendingPrompt: initialPrompt ?? null,
    }),

  consumePendingPrompt: () => {
    const p = get().pendingPrompt;
    if (p !== null) set({ pendingPrompt: null });
    return p;
  },

  clearContext: () => set({ context: null }),
  setMode: (mode) => set({ mode }),

  addMessage: (msg) =>
    set((s) => ({
      messages: [...s.messages, msg],
    })),

  appendDelta: (id, delta) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, content: m.content + delta } : m
      ),
    })),

  finalizeMessage: (id) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, streaming: false } : m
      ),
    })),

  removeMessage: (id) =>
    set((s) => ({
      messages: s.messages.filter((m) => m.id !== id),
    })),

  setFeedback: (id, rating) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === id ? { ...m, feedback: rating } : m
      ),
    })),

  setStreaming: (isStreaming) => set({ isStreaming }),

  setError: (error, failedPrompt = null) =>
    set({ error, lastFailedPrompt: failedPrompt }),

  setUsedToday: (count) =>
    set({
      usedToday: Math.max(0, Math.floor(count)),
    }),

  newChat: () =>
    set({
      messages: [],
      error: null,
      lastFailedPrompt: null,
      pendingPrompt: null,
    }),

  clearChat: () =>
    set({
      messages: [],
      error: null,
      lastFailedPrompt: null,
      pendingPrompt: null,
    }),
}));
