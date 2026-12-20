import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { SignalMatcherConfig } from '../../game/types';

interface SignalMatcherPuzzleProps {
  config: SignalMatcherConfig;
  onCorrect: () => void;
  onMistake: () => void;
  onComplete: () => void;
}

export function SignalMatcherPuzzle({
  config,
  onCorrect,
  onMistake,
  onComplete,
}: SignalMatcherPuzzleProps) {
  const [picks, setPicks] = useState<
    Record<string, { domain?: 'CT' | 'DT'; dims?: '1D' | '2D'; nature?: 'Deterministic' | 'Random' }>
  >({});
  const [submitted, setSubmitted] = useState(false);

  const allComplete = config.items.every((it) => {
    const p = picks[it.id];
    return p?.domain && p?.dims && p?.nature;
  });

  const allRight = config.items.every((it) => {
    const p = picks[it.id];
    return p?.domain === it.domain && p?.dims === it.dims && p?.nature === it.nature;
  });

  const handleCheck = () => {
    setSubmitted(true);
    if (allRight) onCorrect();
    else onMistake();
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-[#1e2a3d] bg-[#0f1623]">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#1e2a3d] text-xs text-slate-400">
              <th className="px-4 py-3 font-medium">Real-World Signal</th>
              <th className="px-4 py-3 font-medium">Time (CT / DT)</th>
              <th className="px-4 py-3 font-medium">Dimension</th>
              <th className="px-4 py-3 font-medium">Nature</th>
              {submitted && <th className="px-4 py-3 font-medium text-right">Status</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e2a3d]">
            {config.items.map((item) => {
              const p = picks[item.id] ?? {};
              const rowOk =
                p.domain === item.domain && p.dims === item.dims && p.nature === item.nature;
              return (
                <tr key={item.id} className="align-middle">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-100">{item.name}</p>
                    {submitted && (
                      <p className="text-[11px] text-slate-400 mt-0.5">{item.note}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex gap-1 rounded-md border border-[#1e2a3d] bg-[#080c14] p-0.5 text-xs">
                      {(['CT', 'DT'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setPicks((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], domain: v },
                            }));
                            setSubmitted(false);
                          }}
                          className={`rounded px-2.5 py-1 font-mono cursor-pointer ${
                            p.domain === v ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex gap-1 rounded-md border border-[#1e2a3d] bg-[#080c14] p-0.5 text-xs">
                      {(['1D', '2D'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setPicks((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], dims: v },
                            }));
                            setSubmitted(false);
                          }}
                          className={`rounded px-2.5 py-1 font-mono cursor-pointer ${
                            p.dims === v ? 'bg-emerald-400 text-slate-950 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex gap-1 rounded-md border border-[#1e2a3d] bg-[#080c14] p-0.5 text-xs">
                      {(['Deterministic', 'Random'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setPicks((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], nature: v },
                            }));
                            setSubmitted(false);
                          }}
                          className={`rounded px-2.5 py-1 cursor-pointer whitespace-nowrap ${
                            p.nature === v ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </td>
                  {submitted && (
                    <td className="px-4 py-3 text-right">
                      {rowOk ? (
                        <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-400" />
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-rose-300">
                          <XCircle className="h-3.5 w-3.5" />
                          {item.domain}·{item.dims}·{item.nature}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-5 py-3.5">
        <p className="text-xs text-slate-400">
          Classify each real-world signal across time domain, dimensions, and predictability.
        </p>
        {submitted && allRight ? (
          <button
            type="button"
            onClick={onComplete}
            className="rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 cursor-pointer"
          >
            View Results
          </button>
        ) : (
          <button
            type="button"
            disabled={!allComplete}
            onClick={handleCheck}
            className="rounded-lg bg-cyan-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer disabled:opacity-45"
          >
            Check Classifications
          </button>
        )}
      </div>
    </div>
  );
}
