import { useState } from 'react';
import type {
  CategoryModelRouting,
  ModelProviderId,
  ModelSelection,
  PipelineRole,
  ProviderStatusMap,
  TaskCategory,
} from '../types.ts';
import {
  PROVIDER_META,
  getDefaultModelForProviderAndRole,
  getModelsForProviderAndRole,
  getProviderShortLabel,
} from '../data/modelCatalog.ts';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Unlink2,
} from 'lucide-react';

interface ModelRoutingPanelProps {
  category: TaskCategory;
  routing: CategoryModelRouting;
  providerStatus: ProviderStatusMap;
  onUpdateRouting: (next: CategoryModelRouting) => void;
  onResetCategory: () => void;
}

const CATEGORY_LABEL: Record<TaskCategory, string> = {
  chart: 'Data Charts',
  geometry: 'Spatial & Geometry',
  scene: 'Synthetic Scenes',
};

export function ModelRoutingPanel({
  category,
  routing,
  providerStatus,
  onUpdateRouting,
  onResetCategory,
}: ModelRoutingPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleStageProviderChange = (
    stage: 'pipelineA' | 'pipelineB' | 'judge',
    role: PipelineRole,
    nextProvider: ModelProviderId,
  ) => {
    const nextModelId = getDefaultModelForProviderAndRole(nextProvider, role);
    const nextSel: ModelSelection = { provider: nextProvider, modelId: nextModelId };

    if (stage === 'pipelineA') {
      onUpdateRouting({
        ...routing,
        pipelineA: nextSel,
        pipelineB: routing.linkVisionAB ? nextSel : routing.pipelineB,
      });
    } else if (stage === 'pipelineB') {
      onUpdateRouting({
        ...routing,
        pipelineB: nextSel,
        pipelineA: routing.linkVisionAB ? nextSel : routing.pipelineA,
      });
    } else {
      onUpdateRouting({
        ...routing,
        judge: nextSel,
      });
    }
  };

  const handleStageModelChange = (
    stage: 'pipelineA' | 'pipelineB' | 'judge',
    nextModelId: string,
  ) => {
    const current = routing[stage];
    const nextSel: ModelSelection = { provider: current.provider, modelId: nextModelId };

    if (stage === 'pipelineA') {
      onUpdateRouting({
        ...routing,
        pipelineA: nextSel,
        pipelineB: routing.linkVisionAB ? nextSel : routing.pipelineB,
      });
    } else if (stage === 'pipelineB') {
      onUpdateRouting({
        ...routing,
        pipelineB: nextSel,
        pipelineA: routing.linkVisionAB ? nextSel : routing.pipelineA,
      });
    } else {
      onUpdateRouting({
        ...routing,
        judge: nextSel,
      });
    }
  };

  const handleToggleLink = () => {
    const nextLinked = !routing.linkVisionAB;
    onUpdateRouting({
      ...routing,
      linkVisionAB: nextLinked,
      pipelineB: nextLinked ? { ...routing.pipelineA } : routing.pipelineB,
    });
  };

  const renderStageCard = (
    stage: 'pipelineA' | 'pipelineB' | 'judge',
    role: PipelineRole,
    title: string,
    subtitle: string,
  ) => {
    const selection = routing[stage];
    const models = getModelsForProviderAndRole(selection.provider, role);
    const presetIds = models.filter((m) => !m.supportsCustomId).map((m) => m.id);
    const isUsingCustomInput =
      selection.provider === 'custom' ||
      (selection.provider === 'openrouter' && !presetIds.includes(selection.modelId));
    const selectValue = isUsingCustomInput ? '__custom__' : selection.modelId;
    const status = providerStatus[selection.provider];
    const isDisabledByLink = stage === 'pipelineB' && routing.linkVisionAB;

    return (
      <div className="bg-paper border border-rule rounded-md p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-ink">{title}</p>
            <p className="text-[11px] text-ink-2">{subtitle}</p>
          </div>
          {isDisabledByLink && (
            <span className="text-[11px] font-mono text-signal">Synced with A</span>
          )}
        </div>

        <div className="space-y-1.5">
          <div>
            <label
              htmlFor={`${stage}-provider`}
              className="block text-[11px] font-medium text-ink-2 mb-0.5"
            >
              Provider
            </label>
            <select
              id={`${stage}-provider`}
              disabled={isDisabledByLink}
              value={selection.provider}
              onChange={(e) =>
                handleStageProviderChange(stage, role, e.target.value as ModelProviderId)
              }
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-rule rounded-md text-ink focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-ink-2"
            >
              {PROVIDER_META.map((p) => {
                const pConfigured = providerStatus[p.id]?.configured;
                return (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {pConfigured ? ' (Ready)' : ' (Optional · Key Not Set)'}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor={`${stage}-model`}
              className="block text-[11px] font-medium text-ink-2 mb-0.5"
            >
              Model
            </label>
            {selection.provider !== 'custom' ? (
              <select
                id={`${stage}-model`}
                disabled={isDisabledByLink}
                value={selectValue}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    handleStageModelChange(stage, 'openai/gpt-4o');
                  } else {
                    handleStageModelChange(stage, val);
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-rule rounded-md text-ink focus:outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-ink-2"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : null}

            {isUsingCustomInput && (
              <input
                type="text"
                disabled={isDisabledByLink}
                value={selection.modelId}
                onChange={(e) => handleStageModelChange(stage, e.target.value)}
                placeholder="e.g. openai/gpt-4o or qwen/qwen2.5-vl-72b"
                aria-label={`${title} custom model identifier`}
                className={`${selection.provider !== 'custom' ? 'mt-1.5' : ''} w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-rule rounded-md text-ink focus:outline-none focus:border-blue-600 disabled:bg-slate-100`}
              />
            )}
          </div>
        </div>

        {stage === 'pipelineA' && category !== 'scene' && (
          <p className="text-[11px] text-ink-2 leading-snug">
            Charts &amp; spatial grids use deterministic ground truth; this vision model stays
            synced to Pipeline B or runs on Synthetic Scenes.
          </p>
        )}

        {status && !status.configured && (
          <div className="space-y-1">
            <p className="flex items-start gap-1.5 text-[11px] text-amber-700 leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                No {status.envVar} configured yet. Add it later in Settings &gt; Secrets, or use
                built-in Gemini right now.
              </span>
            </p>
            {!isDisabledByLink && (
              <button
                type="button"
                onClick={() => handleStageProviderChange(stage, role, 'gemini')}
                className="text-[11px] font-semibold text-signal hover:text-signal cursor-pointer"
              >
                Switch to Built-in Gemini (No Key Needed) →
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const aSummary =
    category === 'scene'
      ? `${getProviderShortLabel(routing.pipelineA.provider)} / ${routing.pipelineA.modelId}`
      : `Seed · ${getProviderShortLabel(routing.pipelineA.provider)} / ${routing.pipelineA.modelId}`;
  const bSummary = `${getProviderShortLabel(routing.pipelineB.provider)} / ${routing.pipelineB.modelId}`;
  const judgeSummary = `${getProviderShortLabel(routing.judge.provider)} / ${routing.judge.modelId}`;

  return (
    <div className="bg-sheet border border-rule rounded-md px-3.5 py-2">
      {/* Compact 1-Line Routing Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs min-w-0">
          <div className="flex gap-1.5 min-w-0">
            <dt className="text-ink-2">Generates</dt>
            <dd className="font-mono text-[11px] text-ink truncate max-w-[180px]">{aSummary}</dd>
          </div>
          <div className="flex gap-1.5 min-w-0">
            <dt className="text-ink-2">Answers blind</dt>
            <dd className="font-mono text-[11px] text-ink truncate max-w-[180px]">{bSummary}</dd>
          </div>
          <div className="flex gap-1.5 min-w-0">
            <dt className="text-ink-2">Grades</dt>
            <dd className="font-mono text-[11px] text-ink truncate max-w-[180px]">{judgeSummary}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-signal hover:text-signal hover:bg-paper rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isOpen ? 'Hide models' : 'Change models'}</span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expandable Category-Scoped Provider + Model Routing Drawer */}
      {isOpen && (
        <div className="mt-3 pt-3 border-t border-rule space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-2">
              Saved specifically for{' '}
              <strong className="text-ink">{CATEGORY_LABEL[category]}</strong>. Switch
              providers to filter compatible models per stage.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleLink}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  routing.linkVisionAB
                    ? 'border-blue-200 bg-blue-50 text-signal'
                    : 'border-rule bg-white text-ink hover:bg-paper'
                }`}
              >
                {routing.linkVisionAB ? (
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Unlink2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{routing.linkVisionAB ? 'A & B Linked' : 'A & B Independent'}</span>
              </button>

              <button
                type="button"
                onClick={onResetCategory}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-ink-2 hover:text-ink border border-rule rounded-md hover:bg-paper cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {renderStageCard(
              'pipelineA',
              'scene_gen',
              'Pipeline A · Generator',
              'Creates image, question & truth',
            )}
            {renderStageCard(
              'pipelineB',
              'blind_vision',
              'Pipeline B · Blind Solver',
              'Reads pixels + question only',
            )}
            {renderStageCard(
              'judge',
              'judge',
              'Comparative Judge',
              'Scores accuracy & failure mode',
            )}
          </div>
        </div>
      )}
    </div>
  );
}
