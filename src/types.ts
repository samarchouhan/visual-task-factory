export type AppTab = 'workbench' | 'ledger' | 'slides' | 'python';

export type TaskCategory = 'chart' | 'geometry' | 'scene';

export type DifficultyLevel = 'standard' | 'challenging';

export type ChartSubtype = 'bar' | 'grouped_bar' | 'line_trend';

export type GeometrySubtype = 'shape_count' | 'spatial_grid' | 'layer_occlusion';

export type ModelProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'custom';

export type PipelineRole = 'scene_gen' | 'blind_vision' | 'judge';

export interface ModelSpec {
  id: string;
  label: string;
  provider: ModelProviderId;
  roles: PipelineRole[];
  note: string;
  supportsCustomId?: boolean;
}

export interface ModelSelection {
  provider: ModelProviderId;
  modelId: string;
}

export interface CategoryModelRouting {
  linkVisionAB: boolean;
  pipelineA: ModelSelection;
  pipelineB: ModelSelection;
  judge: ModelSelection;
}

export type RoutingByCategory = Record<TaskCategory, CategoryModelRouting>;

export interface ProviderAvailability {
  configured: boolean;
  envVar: string;
  label: string;
}

export type ProviderStatusMap = Record<ModelProviderId, ProviderAvailability>;

export type JudgeModelId = string;

export const PIPELINE_VISION_MODEL = 'gemini-3.1-flash-lite';
export const DEFAULT_JUDGE_MODEL = 'gemini-decision-1';

export type PipelineStage =
  | 'idle'
  | 'pipeline_a'
  | 'rasterizing'
  | 'pipeline_b'
  | 'evaluating'
  | 'complete'
  | 'error';

export type EvalVerdict = 'correct' | 'partial' | 'incorrect';

export interface DomainProblemSpec {
  id: string;
  name: string;
  imageFamily: TaskCategory;
  defaultSubtype: string;
  generationApproach: string;
  applicationSupported: string;
  whyErrorsMatter: string;
  visualChallenge: string;
  defaultSceneTheme?: string;
}

export interface GroundTruthSpec {
  answer: string;
  reasoning: string;
  numericValue?: number;
  verificationSource: 'programmatic' | 'vision-model';
  structuredSpec: Record<string, unknown>;
}

export interface PipelineBResult {
  provider?: ModelProviderId;
  model: string;
  answer: string;
  reasoning: string;
  extractedNumericValue?: number;
  latencyMs: number;
}

export interface EvaluationResult {
  judgeProvider?: ModelProviderId;
  judgeModel: string;
  verdict: EvalVerdict;
  score: number;
  numericDelta?: number;
  failureMode: string;
  comparativeAnalysis: string;
  diagnosticTakeaway: string;
  latencyMs: number;
}

export interface VisualTaskRecord {
  id: string;
  taskNumber?: number;
  createdAt: string;
  category: TaskCategory;
  subtype: string;
  difficulty: DifficultyLevel;
  title: string;
  imageDataUrl: string;
  question: string;
  pipelineAProvider?: ModelProviderId | 'programmatic';
  pipelineAModel: string;
  domainName?: string;
  generationApproach?: string;
  applicationSupported?: string;
  whyErrorsMatter?: string;
  visualChallenge?: string;
  groundTruth: GroundTruthSpec;
  pipelineB: PipelineBResult;
  evaluation: EvaluationResult;
}

export interface PythonFileSpec {
  filename: string;
  language: 'python' | 'text' | 'markdown';
  description: string;
  content: string;
}
