import { useState } from 'react';
import type {
  ChartSubtype,
  DifficultyLevel,
  GeometrySubtype,
  PipelineStage,
  TaskCategory,
  VisualTaskRecord,
} from '../types.ts';
import { DEFAULT_JUDGE_MODEL, PIPELINE_VISION_MODEL } from '../types.ts';
import { PipelineDiagramStrip } from './PipelineDiagramStrip.tsx';
import { PerformanceHeatmap } from './PerformanceHeatmap.tsx';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Play,
  Shapes,
  X,
  XCircle,
} from 'lucide-react';

interface WorkbenchViewProps {
  category: TaskCategory;
  onCategoryChange: (c: TaskCategory) => void;
  chartSubtype: ChartSubtype;
  onChartSubtypeChange: (s: ChartSubtype) => void;
  geometrySubtype: GeometrySubtype;
  onGeometrySubtypeChange: (s: GeometrySubtype) => void;
  sceneTheme: string;
  onSceneThemeChange: (t: string) => void;
  difficulty: DifficultyLevel;
  onDifficultyChange: (d: DifficultyLevel) => void;
  stage: PipelineStage;
  errorMessage: string | null;
  activeRecord: VisualTaskRecord | null;
  records: VisualTaskRecord[];
  onRunSingleTask: () => void;
}

const SCENE_PRESETS = [
  'Laboratory workbench with colored chemical flasks and measuring cylinders',
  'Warehouse storage rack with numbered crates and safety cones',
  'Cafe counter with ceramic mugs, plates, and pastries arranged in rows',
  'Botanical greenhouse shelf with terracotta pots and watering cans',
];

export function WorkbenchView({
  category,
  onCategoryChange,
  chartSubtype,
  onChartSubtypeChange,
  geometrySubtype,
  onGeometrySubtypeChange,
  sceneTheme,
  onSceneThemeChange,
  difficulty,
  onDifficultyChange,
  stage,
  errorMessage,
  activeRecord,
  records,
  onRunSingleTask,
}: WorkbenchViewProps) {
  const [showSpec, setShowSpec] = useState(false);
  const [showWorkflowRef, setShowWorkflowRef] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const isRunning =
    stage === 'pipeline_a' ||
    stage === 'rasterizing' ||
    stage === 'pipeline_b' ||
    stage === 'evaluating';

  const renderVerdictDisplay = (record: VisualTaskRecord) => {
    const { verdict, score } = record.evaluation;
    if (verdict === 'correct') {
      return (
        <div className="flex items-center gap-2 text-green-700 font-semibold text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Verified Match</span>
          <span className="text-slate-400 font-normal" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{score}/100</span>
        </div>
      );
    }
    if (verdict === 'partial') {
      return (
        <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Partial Match</span>
          <span className="text-slate-400 font-normal" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{score}/100</span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Mismatch / Failed</span>
        <span className="text-slate-400 font-normal" aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{score}/100</span>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
      {/* Left Configuration Rail */}
      <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">Task Configuration</h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Configure Pipeline A stimuli and evaluate blind perception using isolated models.
          </p>
        </div>

        {/* Category Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Task Family</label>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => onCategoryChange('chart')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors cursor-pointer ${
                category === 'chart'
                  ? 'border-blue-600 bg-blue-50/70 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Data Charts</span>
            </button>
            <button
              type="button"
              onClick={() => onCategoryChange('geometry')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors cursor-pointer ${
                category === 'geometry'
                  ? 'border-blue-600 bg-blue-50/70 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Shapes className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Geometric &amp; Spatial</span>
            </button>
            <button
              type="button"
              onClick={() => onCategoryChange('scene')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors cursor-pointer ${
                category === 'scene'
                  ? 'border-blue-600 bg-blue-50/70 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Synthetic Visual Scenes</span>
            </button>
          </div>
        </div>

        {/* Subtype / Theme Controls */}
        {category === 'chart' && (
          <div className="space-y-2">
            <label htmlFor="chart-subtype" className="block text-xs font-semibold text-slate-700">
              Chart Format
            </label>
            <select
              id="chart-subtype"
              value={chartSubtype}
              onChange={(e) => onChartSubtypeChange(e.target.value as ChartSubtype)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
            >
              <option value="bar">Single-Series Bar Chart</option>
              <option value="grouped_bar">Grouped Comparison Bars</option>
              <option value="line_trend">Multi-Series Line Trend</option>
            </select>
          </div>
        )}

        {category === 'geometry' && (
          <div className="space-y-2">
            <label htmlFor="geo-subtype" className="block text-xs font-semibold text-slate-700">
              Spatial Task Type
            </label>
            <select
              id="geo-subtype"
              value={geometrySubtype}
              onChange={(e) => onGeometrySubtypeChange(e.target.value as GeometrySubtype)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600"
            >
              <option value="shape_count">Shape &amp; Color Counting</option>
              <option value="spatial_grid">Coordinate Grid Positioning</option>
              <option value="layer_occlusion">Layer Occlusion Ordering</option>
            </select>
          </div>
        )}

        {category === 'scene' && (
          <div className="space-y-2">
            <label htmlFor="scene-theme" className="block text-xs font-semibold text-slate-700">
              Scene Prompt Theme
            </label>
            <textarea
              id="scene-theme"
              rows={3}
              value={sceneTheme}
              onChange={(e) => onSceneThemeChange(e.target.value)}
              placeholder="Describe a scene for Pipeline A..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 resize-none"
            />
            <div className="space-y-1">
              <span className="block text-xs text-slate-500">Quick themes:</span>
              <div className="flex flex-col gap-1">
                {SCENE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onSceneThemeChange(preset)}
                    className="text-left text-xs text-slate-600 hover:text-blue-600 truncate cursor-pointer py-0.5"
                    title={preset}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Difficulty */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-slate-700">Complexity Level</span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onDifficultyChange('standard')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                difficulty === 'standard'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => onDifficultyChange('challenging')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                difficulty === 'challenging'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Challenging
            </button>
          </div>
        </div>

        {/* Model Pairing Summary */}
        <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <span>Pipeline A &amp; B Vision</span>
            <span className="font-mono text-slate-900 font-medium">{PIPELINE_VISION_MODEL}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Comparative Judge</span>
            <span className="font-mono text-slate-900 font-medium">{DEFAULT_JUDGE_MODEL}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRunSingleTask}
          disabled={isRunning}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{isRunning ? 'Executing Pipeline...' : 'Generate & Evaluate Task'}</span>
        </button>

        {/* Reference Workflow Toggle */}
        <div className="pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setShowWorkflowRef((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
          >
            <span>Architecture Diagram Reference</span>
            {showWorkflowRef ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          {showWorkflowRef && (
            <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden bg-white p-2">
              <img
                src="/assets/aistudio/image_64ad51fb.png"
                alt="Dual pipeline workflow diagram showing Pipeline A generating images and questions, passed to Pipeline B for blind answering and evaluation"
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded object-contain"
              />
            </div>
          )}
        </div>
      </aside>

      {/* Main Inspection Viewport */}
      <section className="space-y-5 min-w-0">
        <PipelineDiagramStrip stage={stage} judgeModel={DEFAULT_JUDGE_MODEL} />

        {errorMessage && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Pipeline execution failed</p>
              <p className="mt-0.5 text-red-700">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {isRunning && !activeRecord && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="h-[340px] bg-slate-100 rounded-lg animate-pulse" />
              <div className="space-y-4">
                <div className="h-20 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isRunning && !activeRecord && (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
              <Layers className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="max-w-lg mx-auto space-y-2">
              <h1 className="text-xl font-bold text-slate-900">
                Verify What Vision Models Actually See
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Generate a task in Pipeline A with independently verified ground truth, isolate
                Pipeline B so the same vision model answers strictly from the rendered PNG, and let{' '}
                <span className="font-mono text-slate-800">{DEFAULT_JUDGE_MODEL}</span> audit the
                comparison.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onRunSingleTask}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Generate First Visual Task</span>
              </button>
            </div>
          </div>
        )}

        {/* Populated Task Inspection Result */}
        {activeRecord && (
          <div className="space-y-5">
            {/* Top 2-Column Visual Stimulus & Comparative Breakdown */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
              {/* Visual Stimulus Frame */}
              <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{activeRecord.subtype}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{activeRecord.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeRecord.groundTruth.verificationSource === 'programmatic'
                          ? 'Programmatic Ground Truth'
                          : 'Vision-Generated Scene'}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {activeRecord.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsZoomOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer shrink-0"
                    aria-label="Inspect full-resolution image"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Zoom</span>
                  </button>
                </div>

                <div className="my-4 bg-slate-50 border border-slate-200 rounded-lg overflow-hidden flex items-center justify-center">
                  <img
                    src={activeRecord.imageDataUrl}
                    alt={`Generated visual benchmark stimulus: ${activeRecord.title}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-contain max-h-[380px]"
                  />
                </div>

                {/* Shared Question */}
                <div className="pt-3 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-500">
                    Shared Question Passed to Pipeline B
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                    {activeRecord.question}
                  </p>
                </div>
              </div>

              {/* Right Column: Pipeline A vs Pipeline B & Judge Evaluation */}
              <div className="xl:col-span-6 flex flex-col gap-5">
                {/* Side-by-side Answer Comparison */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
                    <h3 className="text-base font-bold text-slate-900">
                      Pipeline A vs. Pipeline B Outputs
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      Vision: {activeRecord.pipelineAModel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Pipeline A Ground Truth */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                          Pipeline A · Verified Truth
                        </span>
                        <span className="font-mono">
                          {activeRecord.groundTruth.verificationSource === 'programmatic'
                            ? 'Exact'
                            : 'Ref'}
                        </span>
                      </div>
                      <p className="text-base font-bold text-slate-900 font-mono tabular-nums">
                        {activeRecord.groundTruth.answer}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeRecord.groundTruth.reasoning}
                      </p>
                    </div>

                    {/* Pipeline B Blind Answer */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">
                          Pipeline B · Blind Answer
                        </span>
                        <span className="font-mono tabular-nums">
                          {activeRecord.pipelineB.latencyMs}ms
                        </span>
                      </div>
                      <p className="text-base font-bold text-slate-900 font-mono tabular-nums">
                        {activeRecord.pipelineB.answer}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeRecord.pipelineB.reasoning}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Independent Comparative Evaluation */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Independent Comparative Evaluation
                      </h3>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Judge: {activeRecord.evaluation.judgeModel} ·{' '}
                        <span className="tabular-nums">{activeRecord.evaluation.latencyMs}ms</span>
                      </p>
                    </div>
                    {renderVerdictDisplay(activeRecord)}
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-1 text-xs">
                    <div>
                      <span className="text-slate-500 block">Failure Mode Classification</span>
                      <span className="mt-0.5 font-semibold text-slate-900 block">
                        {activeRecord.evaluation.failureMode}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Numeric Error Delta</span>
                      <span className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums block">
                        {typeof activeRecord.evaluation.numericDelta === 'number'
                          ? activeRecord.evaluation.numericDelta
                          : 'N/A (Non-numeric)'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {activeRecord.evaluation.comparativeAnalysis}
                    </p>
                    <p className="text-xs font-medium text-slate-600">
                      Diagnostic takeaway: {activeRecord.evaluation.diagnosticTakeaway}
                    </p>
                  </div>

                  {/* Collapsible Programmatic Spec */}
                  <div className="pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowSpec((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <span>{showSpec ? 'Hide Ground Truth JSON Spec' : 'Inspect Ground Truth JSON Spec'}</span>
                      {showSpec ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    {showSpec && (
                      <pre className="mt-2 p-3 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto max-h-48">
                        {JSON.stringify(activeRecord.groundTruth.structuredSpec, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <PerformanceHeatmap
          records={records}
          activeCategory={category}
          activeDifficulty={difficulty}
          onSelectCell={(selectedCat, selectedDiff) => {
            onCategoryChange(selectedCat);
            onDifficultyChange(selectedDiff);
          }}
        />
      </section>

      {/* Fullscreen Image Zoom Modal */}
      {isZoomOpen && activeRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Full resolution visual stimulus"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{activeRecord.title}</h3>
                <p className="text-xs text-slate-500">{activeRecord.question}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close zoom modal"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex justify-center">
              <img
                src={activeRecord.imageDataUrl}
                alt={activeRecord.title}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
