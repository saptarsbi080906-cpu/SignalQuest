import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useTutorStore } from '../../game/tutorStore';
import { TutorChatPanel } from './TutorChatPanel';

export function AskAiFloatingWidget() {
  const location = useLocation();
  const isOpen = useTutorStore((s) => s.isOpen);
  const toggleDrawer = useTutorStore((s) => s.toggleDrawer);
  const closeDrawer = useTutorStore((s) => s.closeDrawer);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeDrawer]);

  // Hide floating button on the dedicated full AI Tutor page
  if (location.pathname === '/tutor') return null;

  return (
    <>
      <button
        type="button"
        onClick={toggleDrawer}
        aria-label="Open AI Tutor"
        className="fixed bottom-16 right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 rounded-full border border-cyan-400/50 bg-[#0f1623] px-4 py-2.5 text-sm font-semibold text-cyan-200 shadow-lg shadow-cyan-950/50 hover:bg-cyan-400 hover:text-slate-950 transition-colors cursor-pointer"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>Ask AI</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
              className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              role="dialog"
              aria-modal="true"
              aria-label="Ask SignalQuest AI Tutor"
              className="fixed inset-0 z-50 sm:inset-auto sm:top-0 sm:right-0 sm:bottom-0 sm:w-[440px] sm:max-w-[92vw] border-l border-[#1e2a3d] shadow-2xl"
            >
              <TutorChatPanel showCloseButton onClose={closeDrawer} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
