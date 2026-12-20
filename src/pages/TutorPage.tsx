import { Sparkles } from 'lucide-react';
import { TutorChatPanel } from '../components/tutor/TutorChatPanel';

export function TutorPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-cyan-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Modules I–V Exam Companion</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
          AI Tutor
        </h1>
        <p className="text-sm text-slate-400">
          Ask about signal properties, convolution, Fourier series/transform, DTFT/DFT, Laplace, Z-transform, or sampling.
        </p>
      </div>

      <div className="h-[calc(100vh-16rem)] min-h-[480px] max-h-[760px] overflow-hidden rounded-xl border border-[#1e2a3d] shadow-xl">
        <TutorChatPanel />
      </div>
    </div>
  );
}
