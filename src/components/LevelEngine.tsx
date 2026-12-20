import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Crown,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { BADGES, WORLDS_BY_ID, getNextLevel } from '../data';
import { useGameStore } from '../game/store';
import { useTutorStore } from '../game/tutorStore';
import { PUZZLE_TYPE_LABELS, type LevelDefinition } from '../game/types';
import { playSound } from '../lib/sound';
import { fireCelebration } from '../lib/confetti';
import { MathFormula } from './MathFormula';
import { MatchWavePuzzle } from './puzzles/MatchWavePuzzle';
import { QuickQuizPuzzle } from './puzzles/QuickQuizPuzzle';
import { ShiftScalePuzzle } from './puzzles/ShiftScalePuzzle';
import { ClassifySystemPuzzle } from './puzzles/ClassifySystemPuzzle';
import { ConvolutionBuilderPuzzle } from './puzzles/ConvolutionBuilderPuzzle';
import { ImpulseDetectivePuzzle } from './puzzles/ImpulseDetectivePuzzle';
import { HarmonicBuilderPuzzle } from './puzzles/HarmonicBuilderPuzzle';
import { AliasingRescuePuzzle } from './puzzles/AliasingRescuePuzzle';
import { SpectrumReaderPuzzle } from './puzzles/SpectrumReaderPuzzle';
import { FrequencyBossPuzzle } from './puzzles/FrequencyBossPuzzle';
import { QuantizerLabPuzzle } from './puzzles/QuantizerLabPuzzle';
import { StepResponsePuzzle } from './puzzles/StepResponsePuzzle';
import { EquationSolverPuzzle } from './puzzles/EquationSolverPuzzle';
import { SignalMatcherPuzzle } from './puzzles/SignalMatcherPuzzle';
import { LsiStabilityLabPuzzle } from './puzzles/LsiStabilityLabPuzzle';
import { FrequencyResponseLabPuzzle } from './puzzles/FrequencyResponseLabPuzzle';
import { FourierPairsLabPuzzle } from './puzzles/FourierPairsLabPuzzle';
import { MagPhaseLabPuzzle } from './puzzles/MagPhaseLabPuzzle';
import { DualityPuzzle } from './puzzles/DualityPuzzle';
import { DtftDftExplorerPuzzle } from './puzzles/DtftDftExplorerPuzzle';
import { ParsevalCheckPuzzle } from './puzzles/ParsevalCheckPuzzle';
import { OrthogonalBasisPuzzle } from './puzzles/OrthogonalBasisPuzzle';
import { TransformEvolutionPuzzle } from './puzzles/TransformEvolutionPuzzle';
import { EigenfunctionLabPuzzle } from './puzzles/EigenfunctionLabPuzzle';
import { RocExplorerPuzzle } from './puzzles/RocExplorerPuzzle';
import { LaplaceSolverPuzzle } from './puzzles/LaplaceSolverPuzzle';
import { ZDomainAnalyzerPuzzle } from './puzzles/ZDomainAnalyzerPuzzle';
import { ReconstructionLabPuzzle } from './puzzles/ReconstructionLabPuzzle';
import { SampledSpectrumPuzzle } from './puzzles/SampledSpectrumPuzzle';
import { CtToDtMapperPuzzle } from './puzzles/CtToDtMapperPuzzle';
import { SignalRestorerBossPuzzle } from './puzzles/SignalRestorerBossPuzzle';
import { SymmetryMirrorPuzzle } from './puzzles/SymmetryMirrorPuzzle';
import { PeriodFinderPuzzle } from './puzzles/PeriodFinderPuzzle';
import { PhasePreviewPuzzle } from './puzzles/PhasePreviewPuzzle';

type Stage = 'lesson' | 'challenge' | 'result';

interface LevelEngineProps {
  level: LevelDefinition;
}

export function LevelEngine({ level }: LevelEngineProps) {
  const navigate = useNavigate();
  const world = WORLDS_BY_ID[level.worldId];
  const accentHex = world?.accentHex ?? '#22d3ee';

  const settings = useGameStore((s) => s.settings);
  const recordLevelComplete = useGameStore((s) => s.recordLevelComplete);
  const loseHeart = useGameStore((s) => s.loseHeart);
  const openWithContext = useTutorStore((s) => s.openWithContext);

  const handleExplainWithAi = () => {
    playSound('click', settings.muted);
    openWithContext(
      {
        worldTitle: world ? `World ${world.number}: ${world.shortTitle}` : undefined,
        levelTitle: `${level.order}. ${level.title}`,
        syllabusModule: level.syllabus?.module,
        syllabusTopic: level.syllabus?.topic,
        puzzleType: PUZZLE_TYPE_LABELS[level.puzzleType],
        paramsSummary: `Stage: ${stage}; Hints used: ${hintsUsed}/3; Subtitle: ${level.subtitle}`,
      },
      `Explain the concept behind "${level.title}" and give me a hint to approach this puzzle without revealing the final answer.`
    );
  };

  const [stage, setStage] = useState<Stage>('lesson');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintPanelOpen, setHintPanelOpen] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const initialBossHp =
    level.bossHp ??
    level.puzzle.frequencyBoss?.rounds.length ??
    level.puzzle.classifySystem?.systems?.length ??
    level.puzzle.shiftScale?.targets.length ??
    level.puzzle.quiz?.questions.length ??
    4;
  const [bossHp, setBossHp] = useState(initialBossHp);
  const maxBossHp = initialBossHp;
  const [attemptKey, setAttemptKey] = useState(0);

  const [resultData, setResultData] = useState<{
    stars: number;
    bestStars: number;
    xpAwarded: number;
    firstTryBonus: number;
    noHintBonus: number;
    newlyUnlockedBadges: string[];
  } | null>(null);

  const maxPossibleStars = Math.max(1, 3 - hintsUsed);
  const nextLevel = getNextLevel(level.id);

  const handleRevealHint = () => {
    if (hintsUsed >= 3) return;
    playSound('hint', settings.muted);
    setHintsUsed((h) => h + 1);
    setHintPanelOpen(true);
  };

  const handleComplete = (starOverride?: number) => {
    const rawStars = starOverride !== undefined ? Math.min(starOverride, maxPossibleStars) : maxPossibleStars;
    const earnedStars = Math.max(1, rawStars);
    const outcome = recordLevelComplete(level.id, earnedStars, hintsUsed, {
      firstTry: !hadMistake,
    });
    setResultData({
      stars: earnedStars,
      bestStars: outcome.bestStars,
      xpAwarded: outcome.xpAwarded,
      firstTryBonus: outcome.firstTryBonus,
      noHintBonus: outcome.noHintBonus,
      newlyUnlockedBadges: outcome.newlyUnlockedBadges,
    });
    setStage('result');
    playSound('levelClear', settings.muted);
    fireCelebration(settings.reduceMotion, accentHex);
  };

  const handleReplay = () => {
    playSound('click', settings.muted);
    setHintsUsed(0);
    setHintPanelOpen(false);
    setHadMistake(false);
    setBossHp(maxBossHp);
    setResultData(null);
    setAttemptKey((k) => k + 1);
    setStage('challenge');
  };

  const handleWrong = () => {
    setHadMistake(true);
    playSound('wrong', settings.muted);
    loseHeart();
  };

  const transition = settings.reduceMotion ? { duration: 0 } : { duration: 0.22 };

  return (
    <div className="space-y-6">
      {/* Level header strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1e2a3d] pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <Link
              to="/map"
              className="inline-flex items-center gap-1 hover:text-slate-100 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              World Map
            </Link>
            <span aria-hidden="true">·</span>
            <span style={{ color: accentHex }}>
              World {world?.number ?? 1}: {world?.shortTitle}
            </span>
            <span aria-hidden="true">·</span>
            <span>{PUZZLE_TYPE_LABELS[level.puzzleType]}</span>
            {level.syllabus && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">
                  Module {level.syllabus.module}: {level.syllabus.topic}
                </span>
              </>
            )}
            {level.isBoss && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-rose-300">
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  Boss Level
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            {level.order}. {level.title}
          </h1>
          <p className="text-sm text-slate-400">{level.subtitle}</p>
        </div>

        {/* Step indicator & AI Tutor action */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExplainWithAi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-400/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Explain this
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-[#0f1623] p-1 border border-[#1e2a3d] text-xs">
            {(['lesson', 'challenge', 'result'] as const).map((step, i) => {
              const active = stage === step;
              const disabled = step === 'result' && !resultData;
              return (
                <button
                  key={step}
                  type="button"
                  disabled={disabled}
                  onClick={() => !disabled && setStage(step)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                    active
                      ? 'bg-slate-800 text-slate-50'
                      : disabled
                        ? 'text-slate-600'
                        : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {i + 1}. {step}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* Stage 1: Mini-Lesson */}
        {stage === 'lesson' && (
          <motion.section
            key="lesson"
            initial={{ opacity: 0, y: settings.reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: settings.reduceMotion ? 0 : -8 }}
            transition={transition}
            className="mx-auto max-w-2xl rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Mini-Lesson · Under 100 words</span>
              <span className="font-mono tabular-nums text-cyan-300">+{level.xpReward} XP max</span>
            </div>

            <p className="text-base leading-relaxed text-slate-200">
              {level.miniLesson.summary}
            </p>

            <div className="rounded-xl border border-[#1e2a3d] bg-[#070b12] px-5 py-4 text-center space-y-2">
              <MathFormula tex={level.miniLesson.formula} display />
              {level.miniLesson.formulaNote && (
                <p className="text-xs text-slate-400">{level.miniLesson.formulaNote}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  playSound('click', settings.muted);
                  setStage('challenge');
                }}
                className="text-sm font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
              >
                Skip lesson
              </button>

              <button
                type="button"
                onClick={() => {
                  playSound('click', settings.muted);
                  setStage('challenge');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
              >
                Start Challenge
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}

        {/* Stage 2: Challenge */}
        {stage === 'challenge' && (
          <motion.section
            key={`challenge-${attemptKey}`}
            initial={{ opacity: 0, y: settings.reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: settings.reduceMotion ? 0 : -8 }}
            transition={transition}
            className="space-y-5"
          >
            {/* Boss health bar if boss level */}
            {level.isBoss && (
              <div className="rounded-xl border border-rose-500/30 bg-[#140d16] px-5 py-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                    <Crown className="h-4 w-4" aria-hidden="true" />
                    Boss Shield Integrity
                  </span>
                  <span className="font-mono text-rose-200 tabular-nums">
                    {bossHp} / {maxBossHp} HP
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                    style={{ width: `${(bossHp / Math.max(1, maxBossHp)) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Progressive Hint Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e2a3d] bg-[#0f1623] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <span>Max stars available:</span>
                <span className="inline-flex items-center gap-0.5" aria-label={`${maxPossibleStars} out of 3 stars possible`}>
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= maxPossibleStars
                          ? 'text-amber-300 fill-amber-300'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {hintsUsed > 0 && (
                  <button
                    type="button"
                    onClick={() => setHintPanelOpen((o) => !o)}
                    className="text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    {hintPanelOpen ? 'Hide hints' : `Show hints (${hintsUsed})`}
                  </button>
                )}
                <button
                  type="button"
                  disabled={hintsUsed >= 3}
                  onClick={handleRevealHint}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-400/20 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  {hintsUsed >= 3
                    ? 'All hints revealed'
                    : `Reveal Hint ${hintsUsed + 1}/3 (-1 star)`}
                </button>
              </div>
            </div>

            {hintPanelOpen && hintsUsed > 0 && (
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 px-5 py-4 space-y-2.5">
                {level.hints.slice(0, hintsUsed).map((hint, i) => (
                  <p key={i} className="text-sm text-amber-100/90 leading-relaxed">
                    <span className="font-mono text-xs text-amber-300 mr-2">Hint {i + 1}:</span>
                    {hint}
                  </p>
                ))}
              </div>
            )}

            {/* Active Puzzle Renderer */}
            {level.puzzleType === 'match_wave' && level.puzzle.matchWave ? (
              <MatchWavePuzzle
                config={level.puzzle.matchWave}
                accentHex={accentHex}
                onComplete={() => handleComplete()}
                onMismatch={handleWrong}
              />
            ) : level.puzzleType === 'shift_scale' && level.puzzle.shiftScale ? (
              <ShiftScalePuzzle
                config={level.puzzle.shiftScale}
                accentHex={accentHex}
                isBoss={level.isBoss}
                onBossDamage={(hp) => {
                  setBossHp(hp);
                  playSound('bossHit', settings.muted);
                }}
                onTargetCleared={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'classify_system' && level.puzzle.classifySystem ? (
              <ClassifySystemPuzzle
                config={level.puzzle.classifySystem}
                accentHex={accentHex}
                isBoss={level.isBoss}
                onBossDamage={(hp) => {
                  setBossHp(hp);
                  playSound('bossHit', settings.muted);
                }}
                onCorrect={() => playSound('correct', settings.muted)}
                onComplete={(earnedStars) => handleComplete(earnedStars)}
                onMistake={handleWrong}
              />
            ) : level.puzzleType === 'convolution_builder' && level.puzzle.convolutionBuilder ? (
              <ConvolutionBuilderPuzzle
                config={level.puzzle.convolutionBuilder}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'impulse_detective' && level.puzzle.impulseDetective ? (
              <ImpulseDetectivePuzzle
                config={level.puzzle.impulseDetective}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'harmonic_builder' && level.puzzle.harmonicBuilder ? (
              <HarmonicBuilderPuzzle
                config={level.puzzle.harmonicBuilder}
                accentHex={accentHex}
                onAutoFillHint={handleRevealHint}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'aliasing_rescue' && level.puzzle.aliasingRescue ? (
              <AliasingRescuePuzzle
                config={level.puzzle.aliasingRescue}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'spectrum_reader' && level.puzzle.spectrumReader ? (
              <SpectrumReaderPuzzle
                config={level.puzzle.spectrumReader}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'frequency_boss' && level.puzzle.frequencyBoss ? (
              <FrequencyBossPuzzle
                config={level.puzzle.frequencyBoss}
                accentHex={accentHex}
                onBossDamage={(hp) => {
                  setBossHp(hp);
                  playSound('bossHit', settings.muted);
                }}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'quantizer_lab' && level.puzzle.quantizerLab ? (
              <QuantizerLabPuzzle
                config={level.puzzle.quantizerLab}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'step_response' && level.puzzle.stepResponse ? (
              <StepResponsePuzzle
                config={level.puzzle.stepResponse}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'equation_solver' && level.puzzle.equationSolver ? (
              <EquationSolverPuzzle
                config={level.puzzle.equationSolver}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'signal_matcher' && level.puzzle.signalMatcher ? (
              <SignalMatcherPuzzle
                config={level.puzzle.signalMatcher}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'lsi_stability' && level.puzzle.lsiStability ? (
              <LsiStabilityLabPuzzle
                config={level.puzzle.lsiStability}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'frequency_response' && level.puzzle.frequencyResponse ? (
              <FrequencyResponseLabPuzzle
                config={level.puzzle.frequencyResponse}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'fourier_pairs' && level.puzzle.fourierPairs ? (
              <FourierPairsLabPuzzle
                config={level.puzzle.fourierPairs}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'mag_phase_lab' && level.puzzle.magPhaseLab ? (
              <MagPhaseLabPuzzle
                config={level.puzzle.magPhaseLab}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'duality_puzzle' && level.puzzle.dualityPuzzle ? (
              <DualityPuzzle
                config={level.puzzle.dualityPuzzle}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'dtft_dft_explorer' && level.puzzle.dtftDftExplorer ? (
              <DtftDftExplorerPuzzle
                config={level.puzzle.dtftDftExplorer}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'parseval_check' && level.puzzle.parsevalCheck ? (
              <ParsevalCheckPuzzle
                config={level.puzzle.parsevalCheck}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'orthogonal_basis' && level.puzzle.orthogonalBasis ? (
              <OrthogonalBasisPuzzle
                config={level.puzzle.orthogonalBasis}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'transform_evolution' && level.puzzle.transformEvolution ? (
              <TransformEvolutionPuzzle
                config={level.puzzle.transformEvolution}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'eigenfunction_lab' && level.puzzle.eigenfunctionLab ? (
              <EigenfunctionLabPuzzle
                config={level.puzzle.eigenfunctionLab}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'roc_explorer' && level.puzzle.rocExplorer ? (
              <RocExplorerPuzzle
                config={level.puzzle.rocExplorer}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'laplace_solver' && level.puzzle.laplaceSolver ? (
              <LaplaceSolverPuzzle
                config={level.puzzle.laplaceSolver}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'z_domain_analyzer' && level.puzzle.zDomainAnalyzer ? (
              <ZDomainAnalyzerPuzzle
                config={level.puzzle.zDomainAnalyzer}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'reconstruction_lab' && level.puzzle.reconstructionLab ? (
              <ReconstructionLabPuzzle
                config={level.puzzle.reconstructionLab}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'sampled_spectrum' && level.puzzle.sampledSpectrum ? (
              <SampledSpectrumPuzzle
                config={level.puzzle.sampledSpectrum}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'ct_to_dt_mapper' && level.puzzle.ctToDtMapper ? (
              <CtToDtMapperPuzzle
                config={level.puzzle.ctToDtMapper}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'signal_restorer_boss' && level.puzzle.signalRestorerBoss ? (
              <SignalRestorerBossPuzzle
                config={level.puzzle.signalRestorerBoss}
                onBossDamage={(hp) => {
                  setBossHp(hp);
                  playSound('bossHit', settings.muted);
                }}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'symmetry_mirror' && level.puzzle.symmetryMirror ? (
              <SymmetryMirrorPuzzle
                config={level.puzzle.symmetryMirror}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'period_finder' && level.puzzle.periodFinder ? (
              <PeriodFinderPuzzle
                config={level.puzzle.periodFinder}
                accentHex={accentHex}
                onCorrect={() => playSound('correct', settings.muted)}
                onMistake={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : level.puzzleType === 'quick_quiz' && level.puzzle.quiz ? (
              <QuickQuizPuzzle
                questions={level.puzzle.quiz.questions}
                timeLimitSec={level.puzzle.quiz.timeLimitSec}
                isBoss={level.isBoss}
                onBossDamage={(hp) => {
                  setBossHp(hp);
                  playSound('bossHit', settings.muted);
                }}
                onCorrectAnswer={() => playSound('correct', settings.muted)}
                onWrongAnswer={handleWrong}
                onComplete={() => handleComplete()}
              />
            ) : (
              <PhasePreviewPuzzle level={level} accentHex={accentHex} />
            )}
          </motion.section>
        )}

        {/* Stage 3: Result Screen */}
        {stage === 'result' && resultData && (
          <motion.section
            key="result"
            initial={{ opacity: 0, scale: settings.reduceMotion ? 1 : 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={transition}
            className="mx-auto max-w-2xl rounded-xl border border-[#1e2a3d] bg-[#0f1623] p-6 sm:p-8 space-y-6 text-center"
          >
            <div className="space-y-3">
              {level.id === 'w7-l8' && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-100 space-y-1">
                  <p className="font-display text-lg font-bold text-emerald-300">Quest Complete!</p>
                  <p className="text-xs text-emerald-100/90">
                    You defeated the Signal Restorer and completed Modules I through V across all 7 worlds of SignalQuest.
                  </p>
                </div>
              )}
              <p className="text-xs font-medium text-emerald-300">
                {level.isBoss ? 'Boss Defeated' : 'Level Cleared'}
              </p>
              <h2 className="font-display text-3xl font-bold text-slate-50">
                {level.title}
              </h2>
              <div className="flex items-center justify-center gap-2 py-2" aria-label={`Earned ${resultData.stars} out of 3 stars`}>
                {[1, 2, 3].map((s, idx) => (
                  <motion.div
                    key={s}
                    initial={settings.reduceMotion ? false : { scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: settings.reduceMotion ? 0 : idx * 0.12, type: 'spring', stiffness: 320, damping: 18 }}
                  >
                    <Star
                      className={`h-9 w-9 ${
                        s <= resultData.stars
                          ? 'text-amber-300 fill-amber-300'
                          : 'text-slate-700'
                      }`}
                    />
                  </motion.div>
                ))}
              </div>
              <p className="font-mono text-sm text-cyan-300 tabular-nums">
                +{resultData.xpAwarded} XP earned · Best: {resultData.bestStars}/3 stars · {hintsUsed} {hintsUsed === 1 ? 'hint' : 'hints'} used
              </p>
              {(resultData.firstTryBonus > 0 || resultData.noHintBonus > 0) && (
                <p className="text-xs text-emerald-300 font-mono tabular-nums">
                  {resultData.firstTryBonus > 0 ? `+${resultData.firstTryBonus} first-try bonus` : ''}
                  {resultData.firstTryBonus > 0 && resultData.noHintBonus > 0 ? ' · ' : ''}
                  {resultData.noHintBonus > 0 ? `+${resultData.noHintBonus} no-hint bonus` : ''}
                </p>
              )}
            </div>

            {resultData.newlyUnlockedBadges.length > 0 && (
              <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                <div className="inline-flex items-center gap-2 font-semibold">
                  <Award className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>
                    Badge Unlocked:{' '}
                    {resultData.newlyUnlockedBadges
                      .map((id) => BADGES.find((b) => b.id === id)?.name ?? id)
                      .join(', ')}
                  </span>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#1e2a3d] bg-[#070b12] p-5 text-left space-y-3">
              <h3 className="text-sm font-semibold text-slate-100">Why this works</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {level.whyItWorks.explanation}
              </p>
              <div className="pt-1 text-center">
                <MathFormula tex={level.whyItWorks.formula} display />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e2a3d] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Replay
              </button>

              <Link
                to="/map"
                className="rounded-lg border border-[#1e2a3d] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition-colors"
              >
                World Map
              </Link>

              {nextLevel && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', settings.muted);
                    navigate(`/level/${nextLevel.id}`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
                >
                  Next Level
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
