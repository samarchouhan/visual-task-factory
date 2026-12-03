import { useEffect, useRef, useState } from 'react';
import type {
  CategoryModelRouting,
  ChartSubtype,
  DifficultyLevel,
  DomainProblemSpec,
  GeometrySubtype,
  PipelineStage,
  ProviderStatusMap,
  TaskCategory,
  VisualTaskRecord,
} from '../types.ts';
import { DOMAIN_PROBLEMS, getDomainsForFamily } from '../data/domainProblems.ts';
import { getProviderShortLabel } from '../data/modelCatalog.ts';
import { ModelRoutingPanel } from './ModelRoutingPanel.tsx';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Play,
  RefreshCw,
  Send,
  Shapes,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';

interface ChatWorkbenchViewProps {
  category: TaskCategory;
  onCategoryChange: (c: TaskCategory) => void;
  selectedDomain: DomainProblemSpec;
  onDomainChange: (d: DomainProblemSpec) => void;
  chartSubtype: ChartSubtype;
  onChartSubtypeChange: (s: ChartSubtype) => void;
  geometrySubtype: GeometrySubtype;
  onGeometrySubtypeChange: (s: GeometrySubtype) => void;
  sceneTheme: string;
  onSceneThemeChange: (t: string) => void;
  difficulty: DifficultyLevel;
  onDifficultyChange: (d: DifficultyLevel) => void;
  activeRouting: CategoryModelRouting;
  providerStatus: ProviderStatusMap;
  onUpdateRouting: (next: CategoryModelRouting) => void;
  onResetCategoryRouting: () => void;
  stage: PipelineStage;
  errorMessage: string | null;
  records: VisualTaskRecord[];
  onRunSingleTask: (override?: {
    category?: TaskCategory;
    domain?: DomainProblemSpec;
    chartSubtype?: ChartSubtype;
    geometrySubtype?: GeometrySubtype;
    sceneTheme?: string;
    difficulty?: DifficultyLevel;
  }) => void;
  onRunBatch: () => void;
  onOpenHeatmap: () => void;
}

const QUICK_SCENARIOS = [
  {
    domainId: 'fin_kpi_audit',
    label: 'Read a financial bar chart',
    summary: 'Can the model read bar heights off an axis and find the peak, with no value labels to lean on?',
    difficulty: 'standard' as DifficultyLevel,
  },
  {
    domainId: 'warehouse_inventory_qa',
    label: 'Count objects in a crowded warehouse',
    summary: 'Can the model count items that match both a shape and a color?',
    difficulty: 'challenging' as DifficultyLevel,
  },
  {
    domainId: 'lab_safety_scene',
    label: 'Inspect a lab bench it has never seen',
    summary: 'One model invents a new scene. Another answers questions about it blind.',
    difficulty: 'standard' as DifficultyLevel,
  },
];

const DEMO_BARS = [
  { q: 'Q1', v: 28 },
  { q: 'Q2', v: 41 },
  { q: 'Q3', v: 35 },
  { q: 'Q4', v: 22 },
];

function DemoChart({ labeled }: { labeled: boolean }) {
  return (
    <svg viewBox="0 0 200 110" className="w-full h-auto max-w-[260px]" role="img"
      aria-label={labeled ? 'Bar chart with value labels' : 'The same bar chart with labels removed'}>
      <line x1="10" y1="92" x2="190" y2="92" stroke="currentColor" strokeWidth="1" />
      {DEMO_BARS.map((b, i) => {
        const h = b.v * 1.8;
        const x = 22 + i * 42;
        return (
          <g key={b.q}>
            <rect x={x} y={92 - h} width="28" height={h} className="fill-ink" opacity={labeled ? 1 : 0.85} />
            {labeled && (
              <text x={x + 14} y={92 - h - 4} textAnchor="middle" fontSize="9" className="fill-ink font-mono">{b.v}</text>
            )}
            {labeled && (
              <text x={x + 14} y={104} textAnchor="middle" fontSize="9" className="fill-ink-2">{b.q}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function ChatWorkbenchView({
  category,
  onCategoryChange,
  selectedDomain,
  onDomainChange,
  chartSubtype,
  onChartSubtypeChange,
  geometrySubtype,
  onGeometrySubtypeChange,
  sceneTheme,
  onSceneThemeChange,
  difficulty,
  onDifficultyChange,
  activeRouting,
  providerStatus,
  onUpdateRouting,
  onResetCategoryRouting,
  stage,
  errorMessage,
  records,
  onRunSingleTask,
  onRunBatch,
  onOpenHeatmap,
}: ChatWorkbenchViewProps) {
  const [showDomainBrief, setShowDomainBrief] = useState(false);
  const [expandedSpecId, setExpandedSpecId] = useState<string | null>(null);
  const [zoomRecord, setZoomRecord] = useState<VisualTaskRecord | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  const isRunning =
    stage === 'pipeline_a' ||
    stage === 'rasterizing' ||
    stage === 'pipeline_b' ||
    stage === 'evaluating';

  const chronologicalRecords = [...records].reverse();

  useEffect(() => {
    if (records.length === 0 && !isRunning) return;
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [records.length, stage]);

  const familyDomains = getDomainsForFamily(category);

  const handleFamilySelect = (nextFamily: TaskCategory) => {
    onCategoryChange(nextFamily);
    const matching = getDomainsForFamily(nextFamily);
    if (matching.length > 0) {
      const nextDom = matching[0];
      onDomainChange(nextDom);
      if (nextFamily === 'chart') {
        onChartSubtypeChange(nextDom.defaultSubtype as ChartSubtype);
      } else if (nextFamily === 'geometry') {
        onGeometrySubtypeChange(nextDom.defaultSubtype as GeometrySubtype);
      } else if (nextDom.defaultSceneTheme) {
        onSceneThemeChange(nextDom.defaultSceneTheme);
      }
    }
  };

  const handleDomainSelect = (domainId: string) => {
    const found = DOMAIN_PROBLEMS.find((d) => d.id === domainId);
    if (!found) return;
    onDomainChange(found);
    if (found.imageFamily !== category) {
      onCategoryChange(found.imageFamily);
    }
    if (found.imageFamily === 'chart') {
      onChartSubtypeChange(found.defaultSubtype as ChartSubtype);
    } else if (found.imageFamily === 'geometry') {
      onGeometrySubtypeChange(found.defaultSubtype as GeometrySubtype);
    } else if (found.defaultSceneTheme) {
      onSceneThemeChange(found.defaultSceneTheme);
    }
  };

  const launchScenario = (domainId: string, targetDiff: DifficultyLevel) => {
    const dom = DOMAIN_PROBLEMS.find((d) => d.id === domainId);
    if (!dom || isRunning) return;
    onCategoryChange(dom.imageFamily);
    onDomainChange(dom);
    onDifficultyChange(targetDiff);
    if (dom.imageFamily === 'chart') {
      onChartSubtypeChange(dom.defaultSubtype as ChartSubtype);
      onRunSingleTask({
        category: dom.imageFamily,
        domain: dom,
        chartSubtype: dom.defaultSubtype as ChartSubtype,
        difficulty: targetDiff,
      });
    } else if (dom.imageFamily === 'geometry') {
      onGeometrySubtypeChange(dom.defaultSubtype as GeometrySubtype);
      onRunSingleTask({
        category: dom.imageFamily,
        domain: dom,
        geometrySubtype: dom.defaultSubtype as GeometrySubtype,
        difficulty: targetDiff,
      });
    } else {
      const theme = dom.defaultSceneTheme || sceneTheme;
      onSceneThemeChange(theme);
      onRunSingleTask({
        category: dom.imageFamily,
        domain: dom,
        sceneTheme: theme,
        difficulty: targetDiff,
      });
    }
  };

  const verdictMeta = (record: VisualTaskRecord) => {
    const { verdict } = record.evaluation;
    if (verdict === 'correct') return { word: 'Passed', tone: 'text-pass', Icon: CheckCircle2 };
    if (verdict === 'partial') return { word: 'Partial match', tone: 'text-warn', Icon: AlertCircle };
    return { word: 'Failed', tone: 'text-fail', Icon: XCircle };
  };

  const familyLabel = (c: TaskCategory) =>
    c === 'chart' ? 'Data charts' : c === 'geometry' ? 'Spatial and geometry' : 'Synthetic scenes';

  const segWrap = 'flex items-center gap-0.5 p-0.5 border border-rule rounded-md bg-sheet';
  const segBtn = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
      active ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'
    }`;
  const selectCls =
    'px-2.5 py-1.5 text-xs font-medium bg-sheet border border-rule rounded-md text-ink hover:border-ink focus:outline-none focus:border-signal max-w-[250px]';

  const runningStep =
    stage === 'pipeline_a'
      ? 'Step 1 of 4. Generating the image, question and verified answer.'
      : stage === 'rasterizing'
        ? 'Step 2 of 4. Stripping the image to pixels only.'
        : stage === 'pipeline_b'
          ? `Step 3 of 4. ${getProviderShortLabel(activeRouting.pipelineB.provider)} (${activeRouting.pipelineB.modelId}) is reading the image blind.`
          : `Step 4 of 4. ${getProviderShortLabel(activeRouting.judge.provider)} (${activeRouting.judge.modelId}) is grading the answer.`;

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] max-w-[1120px] mx-auto px-4 md:px-6">
      {/* Domain context */}
      <div className="pt-3 pb-2 shrink-0 border-b border-rule">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 text-sm min-w-0">
            <span className="font-bold text-ink truncate">{selectedDomain.name}</span>
            <span className="text-ink-2 hidden md:inline truncate">
              {selectedDomain.generationApproach}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {records.length > 0 && (
              <button
                type="button"
                onClick={onOpenHeatmap}
                className="inline-flex items-center gap-1 text-sm font-semibold text-signal hover:underline cursor-pointer"
              >
                <span>Open heatmap</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDomainBrief((prev) => !prev)}
              aria-expanded={showDomainBrief}
              className="inline-flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink cursor-pointer"
            >
              <span>Why errors matter</span>
              {showDomainBrief ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {showDomainBrief && (
          <div className="mt-3 pt-3 border-t border-rule grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-4 text-sm">
            <div>
              <h3 className="font-bold text-ink">Where it applies</h3>
              <p className="mt-1 text-ink-2 leading-relaxed">{selectedDomain.applicationSupported}</p>
            </div>
            <div>
              <h3 className="font-bold text-ink">What a wrong answer costs</h3>
              <p className="mt-1 text-ink-2 leading-relaxed">{selectedDomain.whyErrorsMatter}</p>
            </div>
            <div>
              <h3 className="font-bold text-ink">What makes the image hard</h3>
              <p className="mt-1 text-ink-2 leading-relaxed">{selectedDomain.visualChallenge}</p>
            </div>
          </div>
        )}
      </div>

      {/* Record stream */}
      <div className="flex-1 overflow-y-auto py-6 space-y-10 pr-1">
        <section className="max-w-3xl space-y-5">
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-ink leading-tight">
              Test how accurately a vision model reads an image
            </h2>
            <p className="text-sm text-ink-2 leading-relaxed max-w-[62ch]">
              Pick a scenario to start. One model builds the image and a verified answer. A second
              model, <span className="font-mono text-ink">
                {getProviderShortLabel(activeRouting.pipelineB.provider)} /{' '}
                {activeRouting.pipelineB.modelId}
              </span>
              , answers from the pixels alone. A third,{' '}
              <span className="font-mono text-ink">
                {getProviderShortLabel(activeRouting.judge.provider)} /{' '}
                {activeRouting.judge.modelId}
              </span>
              , grades the match.
            </p>
          </div>

          {records.length === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_30px_1fr] gap-y-3 py-2" aria-label="How a task is isolated">
              <div className="md:pr-6">
                <DemoChart labeled />
                <p className="mt-2 text-sm text-ink">
                  <span className="font-bold">The generator knows</span> the values and the answer: Q2.
                </p>
              </div>
              <div className="barrier border-y md:border-y-0 md:border-x border-ink h-6 md:h-auto" aria-hidden="true" />
              <div className="md:pl-6 text-ink-2">
                <DemoChart labeled={false} />
                <p className="mt-2 text-sm text-ink">
                  <span className="font-bold">The solver gets pixels only</span> and has to work out the answer itself.
                </p>
              </div>
            </div>
          )}

          <ul className="border-t border-ink">
            {QUICK_SCENARIOS.map((sc) => (
              <li key={sc.domainId} className="border-b border-rule">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => launchScenario(sc.domainId, sc.difficulty)}
                  className="group w-full flex items-center justify-between gap-4 py-3 text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink group-hover:text-signal">
                      {sc.label}
                    </span>
                    <span className="block text-sm text-ink-2">{sc.summary}</span>
                  </span>
                  <span className="flex items-center gap-4 shrink-0">
                    <span className="text-sm text-ink-2 capitalize">{sc.difficulty}</span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-signal">
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Run
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {records.length === 0 && (
            <p className="text-sm text-ink-2">
              To cover every task type at once,{' '}
              <button
                type="button"
                onClick={onRunBatch}
                disabled={isRunning}
                className="font-semibold text-signal hover:underline cursor-pointer disabled:opacity-50"
              >
                run the 5-task suite
              </button>
              .
            </p>
          )}
        </section>

        {chronologicalRecords.map((rec, index) => {
          const seqNumber = rec.taskNumber ?? 300 + index + 1;
          const isSpecOpen = expandedSpecId === rec.id;
          const vm = verdictMeta(rec);
          const VerdictIcon = vm.Icon;

          return (
            <article key={rec.id} className="border-t-2 border-ink pt-4 space-y-4">
              <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-ink">
                    <span className="font-mono text-ink-2 font-medium mr-2">#{seqNumber}</span>
                    {rec.title}
                  </h3>
                  <p className="text-sm text-ink-2">
                    {rec.domainName || rec.subtype}, {familyLabel(rec.category)},{' '}
                    {rec.generationApproach || rec.subtype}, {rec.difficulty}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomRecord(rec)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zoom image</span>
                </button>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_30px_minmax(0,1fr)] gap-y-4">
                {/* Generator side */}
                <section aria-label="What the generator knows" className="space-y-3 md:pr-6 min-w-0">
                  <h4 className="text-sm font-bold text-ink-2">What the generator knows</h4>
                  <div className="bg-sheet border border-rule overflow-hidden flex items-center justify-center">
                    <img
                      src={rec.imageDataUrl}
                      alt={`Synthetic image #${seqNumber}: ${rec.title}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-auto max-h-[340px] object-contain"
                    />
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-ink-2">Question</h5>
                    <p className="mt-0.5 text-base font-semibold leading-snug text-ink max-w-[60ch]">
                      {rec.question}
                    </p>
                  </div>
                  <div>
                    <h5 className="inline-flex items-center gap-1.5 text-sm font-bold text-pass">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Verified answer
                    </h5>
                    <p className="mt-0.5 text-lg font-semibold text-ink font-mono tabular-nums">
                      {rec.groundTruth.answer}
                    </p>
                  </div>
                </section>

                {/* The barrier */}
                <div
                  className="barrier border-y md:border-y-0 md:border-x border-ink h-6 md:h-auto relative"
                  role="img"
                  aria-label="Pixel-only barrier. Everything left of this line is hidden from the solver."
                >
                  <span className="hidden md:flex absolute inset-0 items-center justify-center">
                    <span className="bg-paper py-2 text-xs font-semibold text-ink-2 [writing-mode:vertical-rl] rotate-180">
                      Pixels only
                    </span>
                  </span>
                </div>

                {/* Solver side */}
                <section aria-label="What the blind solver saw" className="space-y-3 md:pl-6 min-w-0">
                  <h4 className="text-sm font-bold text-ink-2">What the blind solver saw</h4>
                  <p className="text-xs font-mono text-ink-2">
                    {getProviderShortLabel(rec.pipelineB.provider)} / {rec.pipelineB.model},{' '}
                    <span className="tabular-nums">{rec.pipelineB.latencyMs}ms</span>
                  </p>
                  <div>
                    <h5 className="text-sm font-bold text-ink-2">Answer</h5>
                    <p className="mt-0.5 text-lg font-semibold text-ink font-mono tabular-nums break-words">
                      {rec.pipelineB.answer}
                    </p>
                    <p className="mt-1 text-sm text-ink-2 leading-relaxed max-w-[60ch]">
                      {rec.pipelineB.reasoning}
                    </p>
                  </div>

                  <div className="border-t border-ink pt-3">
                    <div className={`flex items-baseline gap-3 ${vm.tone}`}>
                      <span className="text-4xl font-extrabold tabular-nums leading-none">
                        {rec.evaluation.score}
                        <span className="text-base font-semibold">/100</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-base font-bold">
                        <VerdictIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {vm.word}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-2">
                      Judge: {getProviderShortLabel(rec.evaluation.judgeProvider)} /{' '}
                      {rec.evaluation.judgeModel}. Failure mode:{' '}
                      <strong className="text-ink">{rec.evaluation.failureMode}</strong>
                    </p>
                    <p className="mt-1 text-sm text-ink leading-relaxed max-w-[60ch]">
                      {rec.evaluation.comparativeAnalysis}
                    </p>
                  </div>
                </section>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-rule">
                <button
                  type="button"
                  onClick={() => setExpandedSpecId(isSpecOpen ? null : rec.id)}
                  aria-expanded={isSpecOpen}
                  className="inline-flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink cursor-pointer"
                >
                  <span>{isSpecOpen ? 'Hide verification details' : 'Show verification details'}</span>
                  {isSpecOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>

                <div className="flex items-center gap-5 text-sm">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() =>
                      onRunSingleTask({ category: rec.category, difficulty: rec.difficulty })
                    }
                    className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-signal cursor-pointer disabled:opacity-40"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Run another</span>
                  </button>
                  {rec.difficulty === 'standard' && (
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => {
                        onDifficultyChange('challenging');
                        onRunSingleTask({ category: rec.category, difficulty: 'challenging' });
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold text-signal hover:underline cursor-pointer disabled:opacity-40"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Run a harder one</span>
                    </button>
                  )}
                </div>
              </div>

              {isSpecOpen && (
                <div className="space-y-2 text-sm text-ink-2">
                  {rec.whyErrorsMatter && (
                    <p>
                      <strong className="text-ink">Why errors matter:</strong> {rec.whyErrorsMatter}
                    </p>
                  )}
                  <p>
                    <strong className="text-ink">How the answer was verified:</strong>{' '}
                    {rec.groundTruth.reasoning}
                  </p>
                  <pre className="p-3 bg-ink text-paper rounded-md text-xs font-mono overflow-x-auto max-h-44">
                    {JSON.stringify(rec.groundTruth.structuredSpec, null, 2)}
                  </pre>
                </div>
              )}
            </article>
          );
        })}

        {isRunning && (
          <div role="status" className="max-w-3xl space-y-2">
            <div className="h-5 border-y border-ink barrier barrier-live" aria-hidden="true" />
            <p className="text-sm text-ink">{runningStep}</p>
          </div>
        )}

        {errorMessage && (
          <div role="alert" className="max-w-3xl border-l-4 border-fail bg-sheet px-4 py-3 text-sm">
            <p className="font-bold text-fail">The run failed</p>
            <p className="mt-0.5 text-ink">{errorMessage}</p>
          </div>
        )}

        <div ref={streamEndRef} />
      </div>

      {/* Composer */}
      <div className="pb-4 pt-3 shrink-0 space-y-3 border-t border-ink">
        <ModelRoutingPanel
          category={category}
          routing={activeRouting}
          providerStatus={providerStatus}
          onUpdateRouting={onUpdateRouting}
          onResetCategory={onResetCategoryRouting}
        />

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className={segWrap} role="group" aria-label="Image family">
              <button type="button" onClick={() => handleFamilySelect('chart')} aria-pressed={category === 'chart'} className={segBtn(category === 'chart')}>
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Data charts</span>
              </button>
              <button type="button" onClick={() => handleFamilySelect('geometry')} aria-pressed={category === 'geometry'} className={segBtn(category === 'geometry')}>
                <Shapes className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Spatial and geometry</span>
              </button>
              <button type="button" onClick={() => handleFamilySelect('scene')} aria-pressed={category === 'scene'} className={segBtn(category === 'scene')}>
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Synthetic scenes</span>
              </button>
            </div>

            <select
              aria-label="Practical domain problem"
              value={selectedDomain.id}
              onChange={(e) => handleDomainSelect(e.target.value)}
              className={selectCls}
            >
              {familyDomains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            {category === 'chart' && (
              <select
                aria-label="Chart format"
                value={chartSubtype}
                onChange={(e) => onChartSubtypeChange(e.target.value as ChartSubtype)}
                className={selectCls}
              >
                <option value="bar">Single-series bar</option>
                <option value="grouped_bar">Grouped Q1/Q2 bars</option>
                <option value="line_trend">Multi-series line trend</option>
              </select>
            )}

            {category === 'geometry' && (
              <select
                aria-label="Spatial approach"
                value={geometrySubtype}
                onChange={(e) => onGeometrySubtypeChange(e.target.value as GeometrySubtype)}
                className={selectCls}
              >
                <option value="shape_count">Shape and color counting</option>
                <option value="spatial_grid">Coordinate grid positioning</option>
                <option value="layer_occlusion">Layer depth occlusion</option>
              </select>
            )}

            <div className={`${segWrap} ml-auto`} role="group" aria-label="Difficulty">
              <button type="button" onClick={() => onDifficultyChange('standard')} aria-pressed={difficulty === 'standard'} className={segBtn(difficulty === 'standard')}>
                Standard
              </button>
              <button type="button" onClick={() => onDifficultyChange('challenging')} aria-pressed={difficulty === 'challenging'} className={segBtn(difficulty === 'challenging')}>
                Challenging
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {category === 'scene' ? (
              <input
                type="text"
                value={sceneTheme}
                aria-label="Scene to synthesize"
                onChange={(e) => onSceneThemeChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isRunning) {
                    e.preventDefault();
                    onRunSingleTask();
                  }
                }}
                placeholder="Describe a scene to synthesize and test"
                className="flex-1 px-3.5 py-2 text-sm bg-sheet border border-rule rounded-md text-ink hover:border-ink focus:outline-none focus:border-signal"
              />
            ) : (
              <div className="flex-1 px-3.5 py-2 text-sm text-ink-2 bg-sheet border border-rule rounded-md truncate">
                Ready to run one <strong className="text-ink">{difficulty}</strong> task on{' '}
                <strong className="text-ink">{selectedDomain.name}</strong>
              </div>
            )}

            <button
              type="button"
              onClick={() => onRunSingleTask()}
              disabled={isRunning}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-paper bg-ink hover:bg-signal disabled:opacity-60 rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {isRunning ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isRunning ? 'Testing' : 'Generate and test'}</span>
            </button>
          </div>
        </div>
      </div>

      {zoomRecord && (
        <div
          className="fixed inset-0 z-50 bg-ink/75 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Full resolution image"
        >
          <div className="bg-paper border border-ink rounded-md max-w-4xl w-full p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-ink">{zoomRecord.title}</h3>
                <p className="text-sm text-ink-2">{zoomRecord.question}</p>
              </div>
              <button
                type="button"
                onClick={() => setZoomRecord(null)}
                className="p-2 text-ink-2 hover:text-ink rounded cursor-pointer"
                aria-label="Close zoom"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-sheet border border-rule p-3 flex justify-center">
              <img
                src={zoomRecord.imageDataUrl}
                alt={zoomRecord.title}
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
