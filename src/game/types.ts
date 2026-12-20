export type PuzzleType =
  | 'match_wave'
  | 'shift_scale'
  | 'classify_system'
  | 'symmetry_mirror'
  | 'period_finder'
  | 'convolution_builder'
  | 'impulse_detective'
  | 'harmonic_builder'
  | 'aliasing_rescue'
  | 'spectrum_reader'
  | 'frequency_boss'
  | 'quantizer_lab'
  | 'step_response'
  | 'equation_solver'
  | 'signal_matcher'
  | 'lsi_stability'
  | 'frequency_response'
  | 'fourier_pairs'
  | 'mag_phase_lab'
  | 'duality_puzzle'
  | 'dtft_dft_explorer'
  | 'parseval_check'
  | 'orthogonal_basis'
  | 'transform_evolution'
  | 'eigenfunction_lab'
  | 'roc_explorer'
  | 'laplace_solver'
  | 'z_domain_analyzer'
  | 'reconstruction_lab'
  | 'sampled_spectrum'
  | 'ct_to_dt_mapper'
  | 'signal_restorer_boss'
  | 'pole_zero_placer'
  | 'filter_designer'
  | 'quick_quiz';

export type SyllabusModuleId = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface SyllabusTag {
  module: SyllabusModuleId;
  topic: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  formula?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MatchWaveConfig {
  waveType: 'sine' | 'cosine' | 'square' | 'triangle' | 'sawtooth';
  targetAmplitude: number;
  targetFrequency: number;
  targetPhaseDeg: number;
  initialAmplitude: number;
  initialFrequency: number;
  initialPhaseDeg: number;
  similarityThreshold: number; // 0..100
  errorTolerancePct?: number; // optional tolerance e.g. 5
  tMin?: number;
  tMax?: number;
}

export interface ShiftScaleTarget {
  label?: string;
  baseShape: 'asymmetric_pulse' | 'triangle_pulse' | 'rect_pulse' | 'ramp_step';
  targetShift: number; // b in x(s*a*t + b)
  targetScale: number; // a > 0
  targetFlip: boolean; // s = -1 if true, +1 if false
  initialShift: number;
  initialScale: number;
  initialFlip: boolean;
  allowShift: boolean;
  allowScale: boolean;
  allowFlip: boolean;
  errorTolerancePct: number; // default 5 (%)
  tMin?: number;
  tMax?: number;
}

export interface ShiftScaleConfig {
  targets: ShiftScaleTarget[];
  timeLimitSec?: number; // used by Boss Gauntlet
}

export type SystemPropertyKey = 'linear' | 'timeInvariant' | 'causal' | 'memoryless' | 'stable';

export interface ClassifySystemItem {
  systemKey:
    | 'square'
    | 'gain_2'
    | 'time_mul'
    | 'delay_2'
    | 'scale_2t'
    | 'advance'
    | 'moving_sum'
    | 'dc_offset'
    | 'plus_one'
    | 'integrator'
    | 'accum'
    | 'cos_x';
  label?: string;
  equationTex: string;
  description: string;
  isDiscrete?: boolean;
  focusProperty?: SystemPropertyKey;
  answerKey: Record<SystemPropertyKey, boolean>;
  explanations: Record<SystemPropertyKey, string>;
}

export interface ClassifySystemConfig {
  /** Backward-compatible single system fields */
  systemKey?: ClassifySystemItem['systemKey'];
  equationTex?: string;
  description?: string;
  isDiscrete?: boolean;
  focusProperty?: SystemPropertyKey;
  answerKey?: Record<SystemPropertyKey, boolean>;
  explanations?: Record<SystemPropertyKey, string>;
  /** Multi-system sequence (World 3 levels & boss) */
  systems?: ClassifySystemItem[];
  maxHeartsOverride?: number;
}

export interface ConvolutionBuilderConfig {
  mode: 'discrete_guided' | 'discrete_predict' | 'continuous_pulse' | 'cascade';
  x?: number[];
  h?: number[];
  /** Cascade mode: two impulse responses in series */
  h1?: number[];
  h2?: number[];
  /** Prediction mode: ask player for y[predictN] */
  predictN?: number;
  tolerance?: number;
  /** Continuous pulse mode */
  xPulse?: { start: number; end: number; amplitude: number };
  hPulse?: { start: number; end: number; amplitude: number };
  expectedShape?: 'triangle' | 'trapezoid' | 'rectangle' | 'step';
  expectedPeak?: number;
}

export interface ImpulseDetectiveConfig {
  mode: 'choice' | 'sketch';
  hiddenH: number[];
  options?: Array<{ label: string; values: number[] }>;
  tolerance?: number;
}

export interface SymmetryRound {
  id: string;
  label: string;
  formulaTex: string;
  shape: 'cos' | 'sin' | 't_sin_t' | 'exp_decay' | 't_cubed' | 'abs_t_shifted';
  answer: 'even' | 'odd' | 'neither';
  explanation: string;
}

export interface SymmetryMirrorConfig {
  rounds: SymmetryRound[];
}

export interface PeriodRound {
  id: string;
  label: string;
  formulaTex: string;
  shape: 'sine_2s' | 'combo_4s' | 'square_1_5s' | 'damped_aperiodic';
  isPeriodic: boolean;
  targetPeriod?: number; // seconds
  toleranceSec: number;
  explanation: string;
}

export interface PeriodFinderConfig {
  rounds: PeriodRound[];
}

export interface HarmonicBuilderTarget {
  wave: 'square' | 'triangle' | 'sawtooth';
  label: string;
  formulaTex: string;
  errorThresholdPct: number; // e.g. 22 for finite 10-harmonic match
  showGibbs?: boolean;
}

export interface HarmonicBuilderConfig {
  targets: HarmonicBuilderTarget[];
  allowPhaseFlip?: boolean;
}

export interface AliasingRescueRound {
  mode: 'min_fs' | 'identify_alias';
  f0: number;
  initialFs: number;
  fixedFs?: number;
  minFsSafe?: number;
  maxFsSlider?: number;
  prompt: string;
  explanationTex: string;
}

export interface AliasingRescueConfig {
  rounds: AliasingRescueRound[];
}

export type SpectrumPresetKey =
  | 'two_sines'
  | 'rect_pulse'
  | 'pure_cosine'
  | 'narrow_pulse'
  | 'high_freq_sine'
  | 'dc_plus_sine';

export interface SpectrumReaderRound {
  id: string;
  label: string;
  timePreset: SpectrumPresetKey;
  formulaTex: string;
  optionPresets: SpectrumPresetKey[];
  correctIndex: number;
  explanation: string;
}

export interface SpectrumReaderConfig {
  rounds: SpectrumReaderRound[];
}

export interface FrequencyBossRound {
  kind: 'aliasing' | 'spectrum';
  aliasing?: AliasingRescueRound;
  spectrum?: SpectrumReaderRound;
}

export interface FrequencyBossConfig {
  rounds: FrequencyBossRound[];
  maxHeartsOverride?: number;
}

export interface QuantizerLabConfig {
  signalFreqHz: number;
  initialFs: number;
  initialBits: number;
  targetClass: 'analog' | 'discrete_time' | 'quantized_ct' | 'digital';
  minBitsRequired: number;
  minFsRequired: number;
  prompt: string;
}

export interface StepResponseRound {
  mode: 'h_to_s' | 's_to_h';
  given: number[];
  expected: number[];
  explanationTex: string;
}

export interface StepResponseConfig {
  rounds: StepResponseRound[];
}

export interface EquationSolverRound {
  id: string;
  label: string;
  equationTex: string;
  isContinuous: boolean;
  systemKind: 'ar1' | 'rc';
  param: number; // e.g. 0.5 for y[n] - 0.5y[n-1] = x[n], 1.0 for dy/dt + y = x
  options: Array<{ label: string; tex: string }>;
  correctIndex: number;
  explanation: string;
}

export interface EquationSolverConfig {
  rounds: EquationSolverRound[];
}

export interface SignalMatchItem {
  id: string;
  name: string;
  domain: 'CT' | 'DT';
  dims: '1D' | '2D';
  nature: 'Deterministic' | 'Random';
  note: string;
}

export interface SignalMatcherConfig {
  items: SignalMatchItem[];
}

export interface LsiStabilityRound {
  id: string;
  label: string;
  formulaTex: string;
  h: number[];
  /** For causal/stable classification mode */
  nStart: number;
  isCausal: boolean;
  isStable: boolean;
  explanation: string;
  /** Optional convergent input demo */
  convergentInput?: number[];
}

export interface LsiStabilityConfig {
  mode: 'classify_h' | 'convergent_input';
  rounds: LsiStabilityRound[];
}

export interface FrequencyResponseConfig {
  mode: 'periodic' | 'semi_periodic' | 'from_h';
  defaultSystem: 'rc_lpf' | 'rc_hpf' | 'bandpass' | 'allpass_delay';
  prompt: string;
}

export interface FourierPairsConfig {
  mode: 'gallery' | 'conv_mul';
  prompt: string;
}

export interface MagPhaseLabConfig {
  prompt: string;
}

export interface DualityRound {
  id: string;
  givenTex: string;
  givenLabel: string;
  options: Array<{ label: string; tex: string }>;
  correctIndex: number;
  explanation: string;
}

export interface DualityPuzzleConfig {
  rounds: DualityRound[];
}

export interface DtftDftExplorerConfig {
  mode: 'dtft' | 'dft_leakage';
  sequence: number[];
  prompt: string;
}

export interface ParsevalCheckConfig {
  signalPreset: 'rect' | 'decay' | 'two_tone';
  samples: number[];
  prompt: string;
}

export interface OrthogonalBasisConfig {
  prompt: string;
}

export interface TransformEvolutionConfig {
  prompt: string;
}

export interface EigenfunctionLabConfig {
  prompt: string;
}

export interface RocExplorerRound {
  id: string;
  domain: 'laplace' | 'z';
  exprTex: string;
  rocTex: string;
  rocKind: 'right' | 'left' | 'two_sided';
  poleVal: number;
  pole2Val?: number;
  signalOptions: Array<{ label: string; tex: string }>;
  correctSignalIndex: number;
  isCausal: boolean;
  isStable: boolean;
  explanation: string;
}

export interface RocExplorerConfig {
  rounds: RocExplorerRound[];
}

export interface LaplaceSolverConfig {
  equationTex: string;
  initialCondTex: string;
  steps: Array<{ title: string; tex: string; note: string }>;
  options: Array<{ label: string; tex: string }>;
  correctOptionIndex: number;
  outputKind: 'rc_step' | 'damped_rlc';
}

export interface ZDomainAnalyzerConfig {
  mode: 'compare_sided' | 'full_analysis';
  equationTex: string;
  hzTex: string;
  poleRadius: number;
  poleAngleDeg: number;
  isStable: boolean;
  explanation: string;
  options: Array<{ label: string; tex: string }>;
  correctIndex: number;
}

export interface ReconstructionLabConfig {
  defaultMethod: 'ideal' | 'zoh' | 'foh';
  lockMethod?: boolean;
  signalFreqHz: number;
  initialFs: number;
  prompt: string;
}

export interface SampledSpectrumConfig {
  fMaxHz: number;
  initialFs: number;
  antiAliasingDefault?: boolean;
  requireSafeFs?: boolean;
  prompt: string;
}

export interface CtToDtMapperConfig {
  initialT: number;
  sPoles: Array<{ re: number; im: number; label: string }>;
  prompt: string;
}

export interface SignalRestorerBossConfig {
  maxHeartsOverride?: number;
  prompt: string;
}

export interface PuzzleConfig {
  matchWave?: MatchWaveConfig;
  shiftScale?: ShiftScaleConfig;
  classifySystem?: ClassifySystemConfig;
  convolutionBuilder?: ConvolutionBuilderConfig;
  impulseDetective?: ImpulseDetectiveConfig;
  harmonicBuilder?: HarmonicBuilderConfig;
  aliasingRescue?: AliasingRescueConfig;
  spectrumReader?: SpectrumReaderConfig;
  frequencyBoss?: FrequencyBossConfig;
  quantizerLab?: QuantizerLabConfig;
  stepResponse?: StepResponseConfig;
  equationSolver?: EquationSolverConfig;
  signalMatcher?: SignalMatcherConfig;
  lsiStability?: LsiStabilityConfig;
  frequencyResponse?: FrequencyResponseConfig;
  fourierPairs?: FourierPairsConfig;
  magPhaseLab?: MagPhaseLabConfig;
  dualityPuzzle?: DualityPuzzleConfig;
  dtftDftExplorer?: DtftDftExplorerConfig;
  parsevalCheck?: ParsevalCheckConfig;
  orthogonalBasis?: OrthogonalBasisConfig;
  transformEvolution?: TransformEvolutionConfig;
  eigenfunctionLab?: EigenfunctionLabConfig;
  rocExplorer?: RocExplorerConfig;
  laplaceSolver?: LaplaceSolverConfig;
  zDomainAnalyzer?: ZDomainAnalyzerConfig;
  reconstructionLab?: ReconstructionLabConfig;
  sampledSpectrum?: SampledSpectrumConfig;
  ctToDtMapper?: CtToDtMapperConfig;
  signalRestorerBoss?: SignalRestorerBossConfig;
  symmetryMirror?: SymmetryMirrorConfig;
  periodFinder?: PeriodFinderConfig;
  quiz?: {
    timeLimitSec: number;
    questions: QuizQuestion[];
  };
  /** Declarative spec used by upcoming Phase 4B interactive puzzle modules. */
  previewFormula?: string;
  previewSummary?: string;
  phaseLabel?: 'Phase 2' | 'Phase 3' | 'Phase 4';
}

export interface LevelDefinition {
  id: string; // e.g. "w1-l1"
  worldId: string; // e.g. "world-1"
  order: number;
  title: string;
  subtitle: string;
  puzzleType: PuzzleType;
  isBoss: boolean;
  bossHp?: number;
  xpReward: number;
  section?: string;
  syllabus?: SyllabusTag;
  miniLesson: {
    summary: string; // <= 100 words
    formula: string; // KaTeX
    formulaNote?: string;
  };
  hints: [string, string, string];
  whyItWorks: {
    explanation: string;
    formula: string;
  };
  puzzle: PuzzleConfig;
}

export interface WorldDefinition {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  description: string;
  accentHex: string;
  accentName: 'cyan' | 'emerald' | 'amber' | 'violet' | 'sky' | 'rose';
  unlockRequirementWorldId: string | null;
  levelIds: string[];
  sandboxTopic: string;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  category: 'progress' | 'mastery' | 'streak' | 'boss';
  accentHex: string;
}

export interface GameSettings {
  muted: boolean;
  reduceMotion: boolean;
  disableHearts: boolean;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  xp: number;
  level: number;
  stars: number;
  streak: number;
  badgesCount: number;
  updatedAt: string;
  isCurrentPlayer?: boolean;
}

export const PUZZLE_TYPE_LABELS: Record<PuzzleType, string> = {
  match_wave: 'Match the Wave',
  shift_scale: 'Shift & Scale',
  classify_system: 'Classify the System',
  symmetry_mirror: 'Even or Odd',
  period_finder: 'Periodic or Not',
  convolution_builder: 'Convolution Builder',
  impulse_detective: 'Impulse Response Detective',
  harmonic_builder: 'Harmonic Builder',
  aliasing_rescue: 'Aliasing Rescue',
  spectrum_reader: 'Spectrum Reader',
  frequency_boss: 'Alias Slayer Boss',
  quantizer_lab: 'Quantizer Lab',
  step_response: 'Step Response Explorer',
  equation_solver: 'Equation Solver',
  signal_matcher: 'Signals Around Us',
  lsi_stability: 'LSI Stability Lab',
  frequency_response: 'Frequency Response Lab',
  fourier_pairs: 'Fourier Pairs Lab',
  mag_phase_lab: 'Magnitude & Phase Lab',
  duality_puzzle: 'Duality Puzzle',
  dtft_dft_explorer: 'DTFT & DFT Explorer',
  parseval_check: 'Parseval Check',
  orthogonal_basis: 'Orthogonal Basis Lab',
  transform_evolution: 'Transform Evolution',
  eigenfunction_lab: 'Eigenfunction Lab',
  roc_explorer: 'ROC Explorer',
  laplace_solver: 'Laplace Solver',
  z_domain_analyzer: 'Z-Domain Analyzer',
  reconstruction_lab: 'Reconstruction Lab',
  sampled_spectrum: 'Sampled Spectrum',
  ct_to_dt_mapper: 'CT to DT Mapper',
  signal_restorer_boss: 'Signal Restorer Boss',
  pole_zero_placer: 'Pole-Zero Placer',
  filter_designer: 'Filter Designer',
  quick_quiz: 'Quick-Fire Quiz',
};
