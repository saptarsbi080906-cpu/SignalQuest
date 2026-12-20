import { Link, useParams } from 'react-router-dom';
import { LEVELS_BY_ID } from '../data';
import { LevelEngine } from '../components/LevelEngine';

export function LevelPage() {
  const { levelId } = useParams<{ levelId: string }>();
  const level = levelId ? LEVELS_BY_ID[levelId] : undefined;

  if (!level) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-8 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-50">Level not found</h1>
        <p className="text-sm text-slate-400">
          That level identifier does not exist in the current SignalQuest campaign.
        </p>
        <Link
          to="/map"
          className="inline-flex rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors"
        >
          Return to World Map
        </Link>
      </div>
    );
  }

  return <LevelEngine key={level.id} level={level} />;
}
