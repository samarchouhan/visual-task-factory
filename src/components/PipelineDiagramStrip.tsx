import type { PipelineStage } from '../types.ts';
import { PIPELINE_VISION_MODEL, DEFAULT_JUDGE_MODEL } from '../types.ts';
import { ArrowRight, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

interface PipelineDiagramStripProps {
  stage: PipelineStage;
  judgeModel?: string;
}

export function PipelineDiagramStrip({
  stage,
  judgeModel = DEFAULT_JUDGE_MODEL,
}: PipelineDiagramStripProps) {
  const stepAState =
    stage === 'pipeline_a' || stage === 'rasterizing'
      ? 'active'
      : stage === 'pipeline_b' || stage === 'evaluating' || stage === 'complete'
        ? 'done'
        : stage === 'error'
          ? 'error'
          : 'idle';

  const stepBState =
    stage === 'pipeline_b'
      ? 'active'
      : stage === 'evaluating' || stage === 'complete'
        ? 'done'
        : 'idle';

  const stepEvalState =
    stage === 'evaluating' ? 'active' : stage === 'complete' ? 'done' : 'idle';

  const renderBadge = (state: 'idle' | 'active' | 'done' | 'error') => {
    if (state === 'active') {
      return <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" aria-hidden="true" />;
    }
    if (state === 'done') {
      return <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" aria-hidden="true" />;
    }
    if (state === 'error') {
      return <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />;
    }
    return <span className="w-4 h-4 rounded-full border border-slate-300 shrink-0" aria-hidden="true" />;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-3">
        {/* Stage 1: Pipeline A */}
        <div
          className={`px-4 py-3 rounded-lg border transition-colors ${
            stepAState === 'active'
              ? 'border-blue-600 bg-blue-50/60'
              : stepAState === 'done'
                ? 'border-slate-200 bg-slate-50'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              Pipeline A · Generate Image &amp; Question
            </span>
            {renderBadge(stepAState)}
          </div>
          <p className="mt-1 text-xs text-slate-600 font-mono">
            Vision / Truth: {PIPELINE_VISION_MODEL}
          </p>
        </div>

        <ArrowRight className="hidden md:block w-4 h-4 text-slate-400 mx-1" aria-hidden="true" />

        {/* Stage 2: Pipeline B */}
        <div
          className={`px-4 py-3 rounded-lg border transition-colors ${
            stepBState === 'active'
              ? 'border-blue-600 bg-blue-50/60'
              : stepBState === 'done'
                ? 'border-slate-200 bg-slate-50'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              Pipeline B · Blind Answer (Same Model)
            </span>
            {renderBadge(stepBState)}
          </div>
          <p className="mt-1 text-xs text-slate-600 font-mono">
            Blind Inference: {PIPELINE_VISION_MODEL}
          </p>
        </div>

        <ArrowRight className="hidden md:block w-4 h-4 text-slate-400 mx-1" aria-hidden="true" />

        {/* Stage 3: Comparative Evaluator */}
        <div
          className={`px-4 py-3 rounded-lg border transition-colors ${
            stepEvalState === 'active'
              ? 'border-blue-600 bg-blue-50/60'
              : stepEvalState === 'done'
                ? 'border-slate-200 bg-slate-50'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              Comparative Eval · Separate Judge
            </span>
            {renderBadge(stepEvalState)}
          </div>
          <p className="mt-1 text-xs text-slate-600 font-mono">
            Evaluator Model: {judgeModel}
          </p>
        </div>
      </div>
    </div>
  );
}
