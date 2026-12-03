import type {
  CategoryModelRouting,
  ModelProviderId,
  ModelSpec,
  PipelineRole,
  ProviderStatusMap,
  RoutingByCategory,
  TaskCategory,
} from '../types.ts';
import { DEFAULT_JUDGE_MODEL, PIPELINE_VISION_MODEL } from '../types.ts';

export const PROVIDER_META: Array<{
  id: ModelProviderId;
  label: string;
  shortLabel: string;
  envVar: string;
}> = [
  {
    id: 'gemini',
    label: 'Google Gemini (Free Tier)',
    shortLabel: 'Gemini',
    envVar: 'GEMINI_API_KEY',
  },
  {
    id: 'openai',
    label: 'OpenAI (GPT Vision & Judge)',
    shortLabel: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    shortLabel: 'Claude',
    envVar: 'ANTHROPIC_API_KEY',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    shortLabel: 'OpenRouter',
    envVar: 'OPENROUTER_API_KEY',
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    shortLabel: 'Custom API',
    envVar: 'CUSTOM_OPENAI_API_KEY + CUSTOM_OPENAI_BASE_URL',
  },
];

export const MODEL_CATALOG: ModelSpec[] = [
  // Google Gemini (Free Tier)
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite',
    provider: 'gemini',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Fast multimodal vision & structured JSON',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    provider: 'gemini',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Gemini 4 Flash reasoning & vision',
  },
  {
    id: 'gemini-decision-1',
    label: 'Gemini Decision 1 (Decisions API)',
    provider: 'gemini',
    roles: ['judge'],
    note: 'Calibrated v1beta choice & rubric evaluator',
  },

  // OpenAI
  {
    id: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'openai',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Flagship omni-multimodal vision & JSON',
  },
  {
    id: 'gpt-4o-mini',
    label: 'GPT-4o Mini',
    provider: 'openai',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Fast cost-effective vision & evaluation',
  },
  {
    id: 'gpt-6.2-astra',
    label: 'GPT-6.2 Astra',
    provider: 'openai',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'High-accuracy multimodal reasoning',
  },
  {
    id: 'gpt-6.1-terra',
    label: 'GPT-6.1 Terra',
    provider: 'openai',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Visual reasoning & spatial inspection',
  },

  // Anthropic Claude
  {
    id: 'claude-sonnet-5-5',
    label: 'Claude Sonnet 5.5',
    provider: 'anthropic',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Balanced intelligence & fast visual analysis',
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    provider: 'anthropic',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'High-speed, low-latency vision & grading',
  },
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    provider: 'anthropic',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Flagship reasoning & strict comparative judge',
  },

  // OpenRouter
  {
    id: 'openai/gpt-4o',
    label: 'openai/gpt-4o',
    provider: 'openrouter',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'GPT-4o routed via OpenRouter',
  },
  {
    id: 'anthropic/claude-sonnet-5-5',
    label: 'anthropic/claude-sonnet-5-5',
    provider: 'openrouter',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Claude Sonnet routed via OpenRouter',
  },
  {
    id: 'google/gemini-3.1-flash-lite',
    label: 'google/gemini-3.1-flash-lite',
    provider: 'openrouter',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Gemini Flash-Lite via OpenRouter',
  },
  {
    id: 'qwen/qwen2.5-vl-72b-instruct',
    label: 'qwen/qwen2.5-vl-72b-instruct',
    provider: 'openrouter',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Open-weight vision-language model',
  },
  {
    id: '__custom__',
    label: 'Custom OpenRouter Model ID...',
    provider: 'openrouter',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Enter any OpenRouter vision/judge slug',
    supportsCustomId: true,
  },

  // Custom OpenAI-Compatible Endpoint
  {
    id: '__custom__',
    label: 'Custom Endpoint Model ID...',
    provider: 'custom',
    roles: ['scene_gen', 'blind_vision', 'judge'],
    note: 'Uses server CUSTOM_OPENAI_BASE_URL',
    supportsCustomId: true,
  },
];

export function getModelsForProviderAndRole(
  provider: ModelProviderId,
  role: PipelineRole,
): ModelSpec[] {
  return MODEL_CATALOG.filter((m) => m.provider === provider && m.roles.includes(role));
}

export function getDefaultModelForProviderAndRole(
  provider: ModelProviderId,
  role: PipelineRole,
): string {
  if (provider === 'gemini') {
    return role === 'judge' ? DEFAULT_JUDGE_MODEL : PIPELINE_VISION_MODEL;
  }
  const matches = getModelsForProviderAndRole(provider, role);
  const firstNamed = matches.find((m) => !m.supportsCustomId);
  if (firstNamed) return firstNamed.id;
  return provider === 'custom' ? 'gpt-4o' : 'openai/gpt-4o';
}

export function getProviderShortLabel(provider?: ModelProviderId | 'programmatic'): string {
  if (!provider) return 'Gemini';
  if (provider === 'programmatic') return 'Programmatic';
  return PROVIDER_META.find((p) => p.id === provider)?.shortLabel ?? provider;
}

export function createDefaultCategoryRouting(): CategoryModelRouting {
  return {
    linkVisionAB: true,
    pipelineA: { provider: 'gemini', modelId: PIPELINE_VISION_MODEL },
    pipelineB: { provider: 'gemini', modelId: PIPELINE_VISION_MODEL },
    judge: { provider: 'gemini', modelId: DEFAULT_JUDGE_MODEL },
  };
}

export function createDefaultRoutingByCategory(): RoutingByCategory {
  return {
    chart: createDefaultCategoryRouting(),
    geometry: createDefaultCategoryRouting(),
    scene: createDefaultCategoryRouting(),
  };
}

export const DEFAULT_PROVIDER_STATUS: ProviderStatusMap = {
  gemini: { configured: true, envVar: 'GEMINI_API_KEY', label: 'Google Gemini (Free Tier)' },
  openai: { configured: false, envVar: 'OPENAI_API_KEY', label: 'OpenAI' },
  anthropic: { configured: false, envVar: 'ANTHROPIC_API_KEY', label: 'Anthropic Claude' },
  openrouter: { configured: false, envVar: 'OPENROUTER_API_KEY', label: 'OpenRouter' },
  custom: {
    configured: false,
    envVar: 'CUSTOM_OPENAI_API_KEY + CUSTOM_OPENAI_BASE_URL',
    label: 'Custom OpenAI-Compatible',
  },
};

export function normalizeRoutingByCategory(raw: unknown): RoutingByCategory {
  const defaults = createDefaultRoutingByCategory();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<Record<TaskCategory, Partial<CategoryModelRouting>>>;

  (['chart', 'geometry', 'scene'] as TaskCategory[]).forEach((cat) => {
    const entry = obj[cat];
    if (!entry || typeof entry !== 'object') return;
    const validSelection = (sel: unknown, fallback: CategoryModelRouting['pipelineA']) => {
      if (!sel || typeof sel !== 'object') return fallback;
      const s = sel as { provider?: unknown; modelId?: unknown };
      const provider =
        s.provider === 'gemini' ||
        s.provider === 'openai' ||
        s.provider === 'anthropic' ||
        s.provider === 'openrouter' ||
        s.provider === 'custom'
          ? s.provider
          : fallback.provider;
      const modelId =
        typeof s.modelId === 'string' && s.modelId.trim().length > 0
          ? s.modelId.trim()
          : getDefaultModelForProviderAndRole(provider, 'blind_vision');
      return { provider, modelId };
    };

    defaults[cat] = {
      linkVisionAB: typeof entry.linkVisionAB === 'boolean' ? entry.linkVisionAB : true,
      pipelineA: validSelection(entry.pipelineA, defaults[cat].pipelineA),
      pipelineB: validSelection(entry.pipelineB, defaults[cat].pipelineB),
      judge: validSelection(entry.judge, defaults[cat].judge),
    };
  });

  return defaults;
}
