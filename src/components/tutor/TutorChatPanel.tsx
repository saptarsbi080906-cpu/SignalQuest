import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { type TutorMessage, useTutorStore } from '../../game/tutorStore';
import {
  MAX_TUTOR_MESSAGE_LENGTH,
  type TutorFeedbackRating,
  type TutorMode,
  fetchServerTutorUsage,
  loadTodayAiUsage,
  saveAiFeedback,
  saveTodayAiUsage,
  streamTutorAnswer,
} from '../../lib/tutorClient';
import { TutorMarkdown } from './TutorMarkdown';

const MODE_OPTIONS: Array<{ id: TutorMode; label: string; hint: string }> = [
  { id: 'explain', label: 'Explain', hint: 'Structured 6-step guide' },
  { id: 'quick', label: 'Quick', hint: '3–5 line summary' },
  { id: 'exam', label: 'Exam', hint: 'Step-by-step numericals' },
  { id: 'quiz', label: 'Quiz me', hint: 'One question at a time' },
];

const SUGGESTED_QUESTIONS = [
  'Explain convolution simply',
  'Why does aliasing happen?',
  'What is the ROC?',
  'Compare Laplace and Z-transform',
];

interface TutorChatPanelProps {
  showCloseButton?: boolean;
  onClose?: () => void;
  className?: string;
}

export function TutorChatPanel({
  showCloseButton = false,
  onClose,
  className = '',
}: TutorChatPanelProps) {
  const user = useGameStore((s) => s.user);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);

  const mode = useTutorStore((s) => s.mode);
  const messages = useTutorStore((s) => s.messages);
  const isStreaming = useTutorStore((s) => s.isStreaming);
  const error = useTutorStore((s) => s.error);
  const lastFailedPrompt = useTutorStore((s) => s.lastFailedPrompt);
  const usedToday = useTutorStore((s) => s.usedToday);
  const context = useTutorStore((s) => s.context);
  const pendingPrompt = useTutorStore((s) => s.pendingPrompt);

  const setMode = useTutorStore((s) => s.setMode);
  const clearContext = useTutorStore((s) => s.clearContext);
  const consumePendingPrompt = useTutorStore((s) => s.consumePendingPrompt);
  const addMessage = useTutorStore((s) => s.addMessage);
  const appendDelta = useTutorStore((s) => s.appendDelta);
  const finalizeMessage = useTutorStore((s) => s.finalizeMessage);
  const removeMessage = useTutorStore((s) => s.removeMessage);
  const setFeedback = useTutorStore((s) => s.setFeedback);
  const setStreaming = useTutorStore((s) => s.setStreaming);
  const setError = useTutorStore((s) => s.setError);
  const setUsedToday = useTutorStore((s) => s.setUsedToday);
  const newChat = useTutorStore((s) => s.newChat);
  const clearChat = useTutorStore((s) => s.clearChat);

  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      const [cloudCount, serverUsage] = await Promise.all([
        loadTodayAiUsage(user.uid),
        fetchServerTutorUsage(),
      ]);
      if (!active) return;
      const best = Math.max(cloudCount, serverUsage?.used ?? 0);
      setUsedToday(best);
    })();
    return () => {
      active = false;
    };
  }, [user, setUsedToday]);

  useEffect(() => {
    if (pendingPrompt !== null) {
      const next = consumePendingPrompt();
      if (next) setDraft(next);
    }
  }, [pendingPrompt, consumePendingPrompt]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming, error]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const sendPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || isStreaming || !user) return;
    if (prompt.length > MAX_TUTOR_MESSAGE_LENGTH) {
      setError(`Please keep your message under ${MAX_TUTOR_MESSAGE_LENGTH} characters.`);
      return;
    }

    setError(null, null);
    setDraft('');

    const history = messages
      .filter((m) => !m.streaming && m.content.trim().length > 0)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      mode,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: TutorMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      mode,
      questionRef: prompt,
      levelTitle: context?.levelTitle,
      createdAt: new Date().toISOString(),
      streaming: true,
    };

    addMessage(userMsg);
    addMessage(assistantMsg);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    await streamTutorAnswer({
      message: prompt,
      mode,
      history,
      context,
      signal: controller.signal,
      onMeta: (used) => {
        setUsedToday(used);
        void saveTodayAiUsage(user.uid, used).catch((e) => {
          console.warn('Could not sync AI usage count:', e);
        });
      },
      onDelta: (delta) => {
        appendDelta(assistantId, delta);
      },
      onDone: (used) => {
        finalizeMessage(assistantId);
        if (typeof used === 'number') setUsedToday(used);
        setStreaming(false);
        abortRef.current = null;
      },
      onError: (errMsg, used) => {
        removeMessage(assistantId);
        if (typeof used === 'number') setUsedToday(used);
        setError(errMsg, prompt);
        setStreaming(false);
        abortRef.current = null;
      },
    });
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const handleFeedback = async (msg: TutorMessage, rating: TutorFeedbackRating) => {
    if (!user) return;
    setFeedback(msg.id, rating);
    try {
      await saveAiFeedback(user.uid, msg.id, {
        rating,
        mode: msg.mode,
        question: msg.questionRef ?? 'Tutor question',
        answerPreview: msg.content,
        levelTitle: msg.levelTitle,
      });
    } catch (err) {
      console.warn('Failed to save feedback:', err);
    }
  };

  return (
    <div
      className={`flex h-full flex-col bg-[#080c14] text-slate-100 ${className}`}
    >
      {/* Header */}
      <div className="border-b border-[#1e2a3d] bg-[#0f1623] px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-50 truncate">
                Ask SignalQuest
              </h2>
              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                {user ? `${usedToday} sent today · Unlimited` : 'Sign in required'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleStop();
                    newChat();
                  }}
                  title="New chat"
                  className="inline-flex items-center gap-1 rounded-md border border-[#1e2a3d] px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">New</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStop();
                    clearChat();
                  }}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="rounded-md border border-[#1e2a3d] p-1 text-slate-400 hover:text-rose-300 hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
            {showCloseButton && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI Tutor"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Mode selector */}
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#1e2a3d] bg-[#080c14] p-1">
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                title={opt.hint}
                className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Attached level context bar */}
        {context && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-1.5 text-[11px] text-cyan-100">
            <span className="truncate">
              Context:{' '}
              <strong className="font-semibold text-cyan-200">
                {context.levelTitle ?? context.worldTitle ?? 'Current Level'}
              </strong>
              {context.syllabusModule ? ` · Module ${context.syllabusModule}` : ''}
            </span>
            <button
              type="button"
              onClick={clearContext}
              aria-label="Remove level context"
              className="text-cyan-300 hover:text-white cursor-pointer shrink-0"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      {!user ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <h3 className="font-display text-lg font-bold text-slate-50">
              Sign in to use the AI Tutor
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              Get step-by-step Signals & Systems explanations, LaTeX formulas, exam numericals, and puzzle hints without spoilers. Guest gameplay stays free.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
          >
            {messages.length === 0 && (
              <div className="space-y-4 py-4">
                <div className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-4 space-y-2">
                  <p className="text-sm font-medium text-slate-100">
                    Your Signals & Systems exam tutor
                  </p>
                  <p className="text-xs leading-relaxed text-slate-400">
                    Ask any question across Modules I–V. In <strong className="text-slate-200">Explain</strong> mode you get a structured 6-part breakdown; during a level, the tutor guides with hints instead of revealing the final answer.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Suggested questions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendPrompt(q)}
                        className="rounded-lg border border-[#1e2a3d] bg-[#0f1623] px-3 py-1.5 text-left text-xs text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl rounded-tr-sm border border-cyan-400/30 bg-cyan-400/15 px-3.5 py-2.5 text-sm text-cyan-50 whitespace-pre-wrap">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-3.5 space-y-3"
                >
                  {msg.content ? (
                    <TutorMarkdown content={msg.content} />
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-400 py-1">
                      <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                      Thinking...
                    </div>
                  )}

                  {msg.streaming && msg.content && (
                    <span
                      className="inline-block h-3.5 w-1.5 bg-cyan-400 animate-pulse align-middle"
                      aria-hidden="true"
                    />
                  )}

                  {!msg.streaming && msg.content && (
                    <div className="flex items-center justify-between gap-2 border-t border-[#1e2a3d] pt-2 text-[11px] text-slate-400">
                      <span className="capitalize">{msg.mode} mode</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-1 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
                          title="Copy answer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(msg, 'up')}
                          aria-label="Helpful"
                          className={`rounded p-1 hover:bg-slate-800 cursor-pointer ${
                            msg.feedback === 'up' ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(msg, 'down')}
                          aria-label="Not helpful"
                          className={`rounded p-1 hover:bg-slate-800 cursor-pointer ${
                            msg.feedback === 'down' ? 'text-rose-300' : 'text-slate-400'
                          }`}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-3 text-xs text-rose-100 space-y-2">
                <p>{error}</p>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendPrompt(lastFailedPrompt)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Input composer */}
          <div className="border-t border-[#1e2a3d] bg-[#0f1623] p-3 space-y-2">
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={draft}
                maxLength={MAX_TUTOR_MESSAGE_LENGTH}
                disabled={isStreaming}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt(draft);
                  }
                }}
                placeholder="Ask a Signals & Systems question..."
                className="flex-1 resize-none rounded-lg border border-[#1e2a3d] bg-[#080c14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop generating"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white hover:bg-rose-400 cursor-pointer"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={() => void sendPrompt(draft)}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>Unlimited daily messages</span>
              <span>
                {draft.length} / {MAX_TUTOR_MESSAGE_LENGTH}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
