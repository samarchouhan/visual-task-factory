import { useMemo, useState } from 'react';
import type { DifficultyLevel, EvalVerdict, TaskCategory, VisualTaskRecord } from '../types.ts';
import { PerformanceHeatmap } from './PerformanceHeatmap.tsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

interface MutationTestCaseResult {
  id: string;
  label: string;
  injectedFault: string;
  expectedVerdict: string;
  actualVerdict: string;
  confidencePct: number;
  passed: boolean;
}

interface MutationSuiteReport {
  judgeModel: string;
  ranAt: string;
  oraclePassed: boolean;
  mutantsCaught: number;
  totalMutants: number;
  detectionRatePct: number;
  latencyMs: number;
  cases: MutationTestCaseResult[];
}

interface BenchmarkLedgerViewProps {
  records: VisualTaskRecord[];
  activeCategory: TaskCategory;
  activeDifficulty: DifficultyLevel;
  onSelectHeatmapCell: (category: TaskCategory, difficulty: DifficultyLevel) => void;
  onInspectInWorkbench: (record: VisualTaskRecord) => void;
  onClearHistory: () => void;
  onRunBatch: () => void;
}

export function BenchmarkLedgerView({
  records,
  activeCategory,
  activeDifficulty,
  onSelectHeatmapCell,
  onInspectInWorkbench,
  onClearHistory,
  onRunBatch,
}: BenchmarkLedgerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | EvalVerdict>('all');
  const [modalRecord, setModalRecord] = useState<VisualTaskRecord | null>(null);
  const [isRunningMutation, setIsRunningMutation] = useState(false);
  const [mutationReport, setMutationReport] = useState<MutationSuiteReport | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const handleRunMutationSuite = async () => {
    setIsRunningMutation(true);
    setMutationError(null);
    try {
      const res = await fetch('/api/validation/mutation-test', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.hint ? `${data.error} (${data.hint})` : data.error);
      }
      setMutationReport(data as MutationSuiteReport);
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Mutation validation failed.');
    } finally {
      setIsRunningMutation(false);
    }
  };

  const exportValidationJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      benchmarkSummary: {
        totalTasks: records.length,
        verifiedPassRatePct:
          records.length > 0
            ? Math.round(
                (records.filter((r) => r.evaluation.verdict === 'correct').length / records.length) *
                  100,
              )
            : 0,
      },
      mutationValidationSuite: mutationReport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `validation_evidence_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderMutationSection = () => (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900">
              Validation Evidence &amp; Mutation Testing
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            Proves the Comparative Judge accepts exact Oracle outputs and catches 4 deliberately
            corrupted mutants (counting error, axis misread, spatial swap, hallucination).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mutationReport && (
            <button
              type="button"
              onClick={exportValidationJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Validation Log (.json)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRunMutationSuite}
            disabled={isRunningMutation}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer"
          >
            {isRunningMutation ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isRunningMutation ? 'Running 5 Checks...' : 'Run Mutation Tests'}</span>
          </button>
        </div>
      </div>

      {mutationError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 text-xs text-red-700">
          {mutationError}
        </div>
      )}

      {mutationReport && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 pb-2 border-b border-slate-200">
            <span>
              Oracle Check:{' '}
              <strong className={mutationReport.oraclePassed ? 'text-green-700' : 'text-red-700'}>
                {mutationReport.oraclePassed ? 'Passed' : 'Failed'}
              </strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums">
              Mutants Caught: <strong>{mutationReport.mutantsCaught}/{mutationReport.totalMutants}</strong> ({mutationReport.detectionRatePct}%)
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {mutationReport.judgeModel} · {mutationReport.latencyMs}ms
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-2 px-3">Test Case</th>
                  <th className="py-2 px-3">Injected Fault</th>
                  <th className="py-2 px-3">Expected</th>
                  <th className="py-2 px-3">Judge Output</th>
                  <th className="py-2 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {mutationReport.cases.map((tc) => (
                  <tr key={tc.id}>
                    <td className="py-2 px-3 font-semibold text-slate-900">{tc.label}</td>
                    <td className="py-2 px-3 text-slate-600">{tc.injectedFault}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{tc.expectedVerdict}</td>
                    <td className="py-2 px-3 font-mono text-slate-900 tabular-nums">
                      {tc.actualVerdict} ({tc.confidencePct}%)
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">
                      <span className={tc.passed ? 'text-green-700' : 'text-red-700'}>
                        {tc.passed ? 'Verified' : 'Missed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  const metrics = useMemo(() => {
    const total = records.length;
    if (total === 0) {
      return {
        total: 0,
        passRate: 0,
        avgScore: 0,
        topFailure: 'None recorded',
        byCategory: [
          { id: 'chart', label: 'Data Charts', total: 0, passed: 0, accuracy: 0 },
          { id: 'geometry', label: 'Geometric & Spatial', total: 0, passed: 0, accuracy: 0 },
          { id: 'scene', label: 'Synthetic Scenes', total: 0, passed: 0, accuracy: 0 },
        ],
        failureCounts: [] as Array<{ mode: string; count: number }>,
      };
    }

    const passed = records.filter((r) => r.evaluation.verdict === 'correct').length;
    const avgScore = Math.round(
      records.reduce((acc, r) => acc + r.evaluation.score, 0) / total,
    );

    const failureMap = new Map<string, number>();
    for (const r of records) {
      if (r.evaluation.verdict !== 'correct') {
        const key = r.evaluation.failureMode || 'Unclassified';
        failureMap.set(key, (failureMap.get(key) ?? 0) + 1);
      }
    }
    const failureCounts = Array.from(failureMap.entries())
      .map(([mode, count]) => ({ mode, count }))
      .sort((a, b) => b.count - a.count);

    const categories: Array<{ id: TaskCategory; label: string }> = [
      { id: 'chart', label: 'Data Charts' },
      { id: 'geometry', label: 'Geometric & Spatial' },
      { id: 'scene', label: 'Synthetic Scenes' },
    ];

    const byCategory = categories.map((cat) => {
      const catRows = records.filter((r) => r.category === cat.id);
      const catPass = catRows.filter((r) => r.evaluation.verdict === 'correct').length;
      return {
        id: cat.id,
        label: cat.label,
        total: catRows.length,
        passed: catPass,
        accuracy: catRows.length > 0 ? Math.round((catPass / catRows.length) * 100) : 0,
      };
    });

    return {
      total,
      passRate: Math.round((passed / total) * 100),
      avgScore,
      topFailure: failureCounts[0]?.mode ?? 'None (100% Pass)',
      byCategory,
      failureCounts,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (verdictFilter !== 'all' && r.evaluation.verdict !== verdictFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.question.toLowerCase().includes(q) ||
        r.groundTruth.answer.toLowerCase().includes(q) ||
        r.pipelineB.answer.toLowerCase().includes(q) ||
        r.evaluation.failureMode.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, categoryFilter, verdictFilter]);

  const exportCsv = () => {
    const headers = [
      'id',
      'createdAt',
      'category',
      'subtype',
      'difficulty',
      'question',
      'pipelineA_provider',
      'pipelineA_model',
      'groundTruth_answer',
      'pipelineB_provider',
      'pipelineB_model',
      'pipelineB_answer',
      'judge_provider',
      'judge_model',
      'verdict',
      'score',
      'numericDelta',
      'failureMode',
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRecords.map((r) =>
      [
        r.id,
        r.createdAt,
        r.category,
        r.subtype,
        r.difficulty,
        r.question,
        r.pipelineAProvider ?? (r.category === 'scene' ? 'gemini' : 'programmatic'),
        r.pipelineAModel,
        r.groundTruth.answer,
        r.pipelineB.provider ?? 'gemini',
        r.pipelineB.model,
        r.pipelineB.answer,
        r.evaluation.judgeProvider ?? 'gemini',
        r.evaluation.judgeModel,
        r.evaluation.verdict,
        r.evaluation.score,
        r.evaluation.numericDelta ?? '',
        r.evaluation.failureMode,
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visual_task_factory_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (records.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Heatmap &amp; Benchmark Ledger</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Run a single task in the Workbench Chat or launch the 5-task Variation Suite to populate
            the D3 heatmap and comparative ledger.
          </p>
          <button
            type="button"
            onClick={onRunBatch}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
          >
            Run 5-Task Suite
          </button>
        </div>

        <PerformanceHeatmap
          records={records}
          activeCategory={activeCategory}
          activeDifficulty={activeDifficulty}
          onSelectCell={onSelectHeatmapCell}
        />

        {renderMutationSection()}
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs font-medium text-slate-500">Tasks Evaluated</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs font-medium text-slate-500">Verified Pass Rate</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.passRate}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs font-medium text-slate-500">Mean Judge Score</span>
          <p className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.avgScore} / 100
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs font-medium text-slate-500">Primary Failure Mode</span>
          <p className="mt-1 text-lg font-bold text-slate-900 truncate" title={metrics.topFailure}>
            {metrics.topFailure}
          </p>
        </div>
      </div>

      {/* D3 Performance Heatmap */}
      <PerformanceHeatmap
        records={records}
        activeCategory={activeCategory}
        activeDifficulty={activeDifficulty}
        onSelectCell={onSelectHeatmapCell}
      />

      {/* Category Breakdown & Failure Mode Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Accuracy by Visual Task Family</h3>
          <div className="space-y-3">
            {metrics.byCategory.map((cat) => (
              <div key={cat.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{cat.label}</span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {cat.passed}/{cat.total} passed ({cat.accuracy}%)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${cat.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Observed Failure Modes</h3>
          {metrics.failureCounts.length === 0 ? (
            <p className="text-sm text-slate-600 py-4">
              No failures recorded across evaluated tasks yet. Try switching difficulty to
              Challenging or running Geometric Counting tasks.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {metrics.failureCounts.map((f) => (
                <div key={f.mode} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-slate-800 font-medium">{f.mode}</span>
                  <span className="font-mono text-slate-700 tabular-nums">{f.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filter Toolbar & High-Density Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter questions, answers, failure modes..."
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg text-slate-900 w-64 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'chart', 'geometry', 'scene'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'all'
                    ? 'All Families'
                    : cat === 'chart'
                      ? 'Charts'
                      : cat === 'geometry'
                        ? 'Geometry'
                        : 'Scenes'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'correct', 'partial', 'incorrect'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVerdictFilter(v)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize whitespace-nowrap ${
                    verdictFilter === v
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {v === 'all' ? 'All Verdicts' : v}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 border border-slate-200 rounded-lg hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Task &amp; Stimulus</th>
                <th className="py-2.5 px-4">Question</th>
                <th className="py-2.5 px-4">Pipeline A Truth</th>
                <th className="py-2.5 px-4">Pipeline B Blind</th>
                <th className="py-2.5 px-4">Verdict</th>
                <th className="py-2.5 px-4 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredRecords.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setModalRecord(row)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <img
                        src={row.imageDataUrl}
                        alt={row.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-8 object-cover rounded border border-slate-200 bg-white shrink-0"
                      />
                      <div>
                        <p className="font-semibold text-slate-900 text-xs">{row.subtype}</p>
                        <p className="text-xs text-slate-500 capitalize">{row.difficulty}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 max-w-xs truncate text-slate-700" title={row.question}>
                    {row.question}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-900 max-w-[160px] truncate">
                    {row.groundTruth.answer}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-700 max-w-[160px] truncate">
                    {row.pipelineB.answer}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    {row.evaluation.verdict === 'correct' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Correct
                      </span>
                    )}
                    {row.evaluation.verdict === 'partial' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Partial
                      </span>
                    )}
                    {row.evaluation.verdict === 'incorrect' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Incorrect
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {row.evaluation.score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mutation & Validation Evidence Suite */}
      {renderMutationSection()}

      {/* Record Inspection Modal */}
      {modalRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  {modalRecord.subtype} · {modalRecord.difficulty} · {modalRecord.evaluation.failureMode}
                </p>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{modalRecord.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalRecord(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close detail dialog"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <img
                src={modalRecord.imageDataUrl}
                alt={modalRecord.title}
                referrerPolicy="no-referrer"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 object-contain"
              />
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-xs font-semibold text-slate-500">Question</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{modalRecord.question}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500">Pipeline A Ground Truth</span>
                  <p className="font-mono text-slate-900 font-bold mt-0.5">
                    {modalRecord.groundTruth.answer}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500">Pipeline B Blind Answer</span>
                  <p className="font-mono text-slate-800 font-semibold mt-0.5">
                    {modalRecord.pipelineB.answer}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500">Comparative Evaluation</span>
                  <p className="text-slate-700 mt-0.5 text-xs leading-relaxed">
                    {modalRecord.evaluation.comparativeAnalysis}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const target = modalRecord;
                  setModalRecord(null);
                  onInspectInWorkbench(target);
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Open in Workbench
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
