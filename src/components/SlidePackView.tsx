import { useEffect, useMemo, useState } from 'react';
import type { VisualTaskRecord } from '../types.ts';
import { DEFAULT_JUDGE_MODEL, PIPELINE_VISION_MODEL } from '../types.ts';
import { exportInnodataPptx } from '../utils/exportPptx.ts';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Play,
  Printer,
} from 'lucide-react';

interface SlidePackViewProps {
  records: VisualTaskRecord[];
  onRunBatch: () => void;
  isBatchRunning: boolean;
}

const TEAM_STORAGE_KEY = 'vtf_innodata_deck_meta_v1';

export function SlidePackView({
  records,
  onRunBatch,
  isBatchRunning,
}: SlidePackViewProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [isExportingPptx, setIsExportingPptx] = useState(false);

  const [teamName, setTeamName] = useState(() => {
    try {
      const saved = localStorage.getItem(TEAM_STORAGE_KEY);
      if (saved) return JSON.parse(saved).teamName ?? 'Visual Task Factory';
    } catch {
      // ignore
    }
    return 'Visual Task Factory';
  });

  const [teamLeader, setTeamLeader] = useState(() => {
    try {
      const saved = localStorage.getItem(TEAM_STORAGE_KEY);
      if (saved) return JSON.parse(saved).teamLeader ?? 'Samar Chouhan';
    } catch {
      // ignore
    }
    return 'Samar Chouhan';
  });

  const problemStatement =
    'Visual Task Factory: Automated synthetic visual task generation with independently verified ground truth, blind model isolation, and cross-model comparative evaluation.';

  useEffect(() => {
    try {
      localStorage.setItem(
        TEAM_STORAGE_KEY,
        JSON.stringify({ teamName, teamLeader }),
      );
    } catch {
      // ignore
    }
  }, [teamName, teamLeader]);

  const stats = useMemo(() => {
    const total = records.length;
    const passed = records.filter((r) => r.evaluation.verdict === 'correct').length;
    const partial = records.filter((r) => r.evaluation.verdict === 'partial').length;
    const failed = records.filter((r) => r.evaluation.verdict === 'incorrect').length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const avgScore =
      total > 0
        ? Math.round(records.reduce((sum, r) => sum + r.evaluation.score, 0) / total)
        : 0;

    const categories = (['chart', 'geometry', 'scene'] as const).map((cat) => {
      const subset = records.filter((r) => r.category === cat);
      const subPass = subset.filter((r) => r.evaluation.verdict === 'correct').length;
      const label =
        cat === 'chart'
          ? 'Data Charts'
          : cat === 'geometry'
            ? 'Geometric & Spatial'
            : 'Synthetic Scenes';
      return {
        cat,
        label,
        total: subset.length,
        passed: subPass,
        accuracy: subset.length > 0 ? Math.round((subPass / subset.length) * 100) : 0,
      };
    });

    const failureMap = new Map<string, number>();
    for (const r of records) {
      if (r.evaluation.verdict !== 'correct') {
        const mode = r.evaluation.failureMode || 'Unclassified';
        failureMap.set(mode, (failureMap.get(mode) ?? 0) + 1);
      }
    }
    const failures = Array.from(failureMap.entries())
      .map(([mode, count]) => ({ mode, count }))
      .sort((a, b) => b.count - a.count);

    return { total, passed, partial, failed, passRate, avgScore, categories, failures };
  }, [records]);

  const handleExportPptx = async () => {
    if (isExportingPptx) return;
    setIsExportingPptx(true);
    try {
      await exportInnodataPptx({
        teamName,
        teamLeader,
        problemStatement,
        records,
      });
    } finally {
      setIsExportingPptx(false);
    }
  };

  const slides = useMemo(
    () => [
      {
        id: 'cover',
        shortTitle: 'Cover',
        isBannerSlide: true,
        notes:
          'Opening Innodata | H2S AI Hackathon cover slide with editable Team Name, Team Leader Name, and Problem Statement.',
        render: () => (
          <div className="h-full flex flex-col justify-between bg-white">
            {/* Dark Hero Top Banner matching Page 1 of Innodata PDF */}
            <div className="bg-gradient-to-r from-[#061830] via-[#0b2749] to-[#4b3119] text-white px-8 py-7 rounded-t-lg">
              <div className="text-xs font-semibold tracking-wide text-slate-200">
                <span className="font-bold text-white">Innodata.</span>
                <span className="mx-2 text-slate-400">|</span>
                <span className="font-bold text-slate-200">H2S</span>
              </div>
              <h2 className="mt-3 text-3xl md:text-4xl font-bold leading-tight text-white">
                Innodata
                <br />
                AI Hackathon
              </h2>
              <p className="mt-4 text-sm md:text-base text-slate-100">
                Build the <span className="text-orange-400 font-semibold">engines</span> that
                benchmark the <span className="text-orange-400 font-semibold">future of AI</span>.
              </p>
            </div>

            {/* Metadata Fields matching Page 1 */}
            <div className="px-8 py-6 space-y-3 text-base text-slate-900 flex-1 flex flex-col justify-center">
              <p>
                <span className="font-bold">Team Name :</span>{' '}
                <span className="text-slate-800">{teamName || 'Visual Task Factory'}</span>
              </p>
              <p>
                <span className="font-bold">Team Leader Name :</span>{' '}
                <span className="text-slate-800">{teamLeader || 'Samar Chouhan'}</span>
              </p>
              <p className="leading-relaxed">
                <span className="font-bold">Problem Statement :</span>{' '}
                <span className="text-slate-700 text-sm md:text-base">{problemStatement}</span>
              </p>
            </div>

            <div className="h-3 w-full bg-gradient-to-r from-blue-600 via-purple-500 to-orange-400 rounded-b-lg" />
          </div>
        ),
      },
      {
        id: 'brief',
        shortTitle: 'Brief Idea',
        isBannerSlide: false,
        notes:
          'Slide 2 matching template: concise explanation of Visual Task Factory and its three pipeline stages.',
        render: () => (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Brief about the Idea:</h2>
              <p className="mt-3 text-base text-slate-700 leading-relaxed max-w-4xl">
                Build an automated dual-pipeline multimodal evaluation system that generates synthetic
                visual tasks (data charts, geometric spatial grids, and AI-synthesized scenes),
                verifiable reference answers, and blind cross-model comparative grading.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-xs font-mono font-semibold text-blue-600">Pipeline A</p>
                <h3 className="text-sm font-bold text-slate-900">Generate Image &amp; Question</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Produces high-DPI PNG charts/grids with programmatic truth or synthetic scenes via{' '}
                  <span className="font-mono">{PIPELINE_VISION_MODEL}</span>.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-xs font-mono font-semibold text-blue-600">Pipeline B</p>
                <h3 className="text-sm font-bold text-slate-900">Blind Vision Inference</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Queries the exact same vision model (<span className="font-mono">{PIPELINE_VISION_MODEL}</span>)
                  with strictly the PNG and shared question—ground truth withheld.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-xs font-mono font-semibold text-blue-600">Evaluator</p>
                <h3 className="text-sm font-bold text-slate-900">Separate Judge Model</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Uses a distinct model (<span className="font-mono">{DEFAULT_JUDGE_MODEL}</span>)
                  for calibrated grading, numeric deltas, and failure classification.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'opportunity',
        shortTitle: 'Opportunity',
        isBannerSlide: false,
        notes:
          'Slide 3 matching template: Opportunity, differentiation from static VQA benchmarks, USP, and leak-free verification.',
        render: () => (
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">
              Opportunity should be able to explain the following:
            </h2>
            <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-blue-600 mt-2 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">
                    How different is it from existing ideas?
                  </span>{' '}
                  Unlike static benchmarks vulnerable to training-set memorization, Visual Task
                  Factory generates fresh tasks dynamically with seed-verified answers.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-blue-600 mt-2 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">How does it solve the problem?</span>{' '}
                  Enforces context isolation between task creation (Pipeline A) and blind answering
                  (Pipeline B) on the same vision model.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-blue-600 mt-2 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">USP of the proposed solution:</span>{' '}
                  Cross-model comparative evaluation (<span className="font-mono">{DEFAULT_JUDGE_MODEL}</span>{' '}
                  judging <span className="font-mono">{PIPELINE_VISION_MODEL}</span>) eliminates
                  self-grading bias while preventing test data leakage.
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-blue-600 mt-2 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900">Repeatable Regression Testing:</span>{' '}
                  Aggregates live accuracy across categories and complexity levels into an interactive
                  D3 heatmap.
                </div>
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: 'features',
        shortTitle: 'Features',
        isBannerSlide: false,
        notes:
          'Slide 4 matching template: Complete list of features offered by Visual Task Factory with visual task breakdown.',
        render: () => (
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">
              List of features offered by the solution
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">01 · Data Charts</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Programmatic Charts</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Bar, grouped Q1/Q2, and multi-series line charts rasterized to 2× PNG with exact
                  mathematical ground truth.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">02 · Spatial Grids</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Geometry &amp; Counting</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Color-shape conjunction matrices, 4×4/5×5 compass grids, and overlapping layer
                  depth ordering puzzles.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">03 · Vision Scenes</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Synthetic Visual Scenes</h3>
                <p className="mt-1 text-xs text-slate-600">
                  AI-authored vector scenes normalized and rasterized to PNG for open-world visual
                  comprehension checks.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">04 · Blind Runner</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Automated Test Suite</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Runs single tasks or 3-family Batch Suites with strict Pipeline A/B data separation.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">05 · D3 Heatmap</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Comparative Analytics</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Category × Difficulty D3 heatmap, failure mode taxonomy, and CSV exportable ledger.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600">06 · Exportables</p>
                <h3 className="mt-1 text-sm font-bold text-slate-900">Python SDK &amp; PPTX</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Downloadable Python pipeline bundle (.zip) and native PowerPoint (.pptx) + PDF deck
                  exports.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'process-flow',
        shortTitle: 'Process Flow',
        isBannerSlide: false,
        notes:
          'Slide 5 matching template: End-to-end process flow from task parameters to blind inference and live telemetry.',
        render: () => (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Process flow diagram or Use-case diagram
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Accepts visual task parameters, generates PNG packages with ground truth, queries
                  the blind vision solver, and outputs calibrated comparative scores.
                </p>
              </div>
              {stats.total === 0 && (
                <button
                  type="button"
                  onClick={onRunBatch}
                  disabled={isBatchRunning}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer shrink-0"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isBatchRunning ? 'Running...' : 'Run 3 Live Tasks'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-stretch">
              <div className="border border-blue-600 bg-blue-50/50 rounded-lg p-4 text-center space-y-1">
                <p className="text-xs font-mono text-blue-700 font-semibold">Step 1</p>
                <p className="text-sm font-bold text-slate-900">Configure Task</p>
                <p className="text-xs text-slate-600">Select Family, Subtype &amp; Complexity</p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-lg p-4 text-center space-y-1">
                <p className="text-xs font-mono text-slate-500 font-semibold">Step 2</p>
                <p className="text-sm font-bold text-slate-900">Pipeline A</p>
                <p className="text-xs text-slate-600">
                  PNG + Question + Ground Truth ({PIPELINE_VISION_MODEL})
                </p>
              </div>
              <div className="border border-slate-200 bg-slate-50 rounded-lg p-4 text-center space-y-1">
                <p className="text-xs font-mono text-slate-500 font-semibold">Step 3</p>
                <p className="text-sm font-bold text-slate-900">Pipeline B (Blind)</p>
                <p className="text-xs text-slate-600">
                  Same {PIPELINE_VISION_MODEL} reads PNG + Q only
                </p>
              </div>
              <div className="border border-green-600 bg-green-50/50 rounded-lg p-4 text-center space-y-1">
                <p className="text-xs font-mono text-green-700 font-semibold">Step 4</p>
                <p className="text-sm font-bold text-slate-900">Judge Evaluation</p>
                <p className="text-xs text-slate-600">
                  Separate {DEFAULT_JUDGE_MODEL} Verdict &amp; Score
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 grid grid-cols-3 gap-4 text-center">
              <div>
                <span className="text-xs text-slate-500 block">Evaluated Runs</span>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {stats.total}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Verified Pass Rate</span>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {stats.passRate}%
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Mean Judge Score</span>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {stats.avgScore}/100
                </span>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'wireframes',
        shortTitle: 'Wireframes',
        isBannerSlide: false,
        notes:
          'Slide 6 matching template: Wireframe schematic of the live Workbench, D3 Heatmap, and Evaluation Ledger.',
        render: () => (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Wireframes/Mock diagrams of the proposed solution
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Unified web dashboard and Python CLI for triggering pipelines, inspecting PNG
                stimuli, and analyzing category × difficulty heatmaps.
              </p>
            </div>

            <div className="border border-slate-300 rounded-xl bg-slate-50 p-4 space-y-3">
              <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">Visual Task Factory</span>
                <span className="text-slate-500">
                  Workbench · Benchmark Ledger · Slide Pack · Python Export
                </span>
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold">
                  Run Batch Suite
                </span>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-4 bg-white border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs text-slate-600">
                  <p className="font-bold text-slate-900">Task Config Rail</p>
                  <p>• Family: Charts / Geo / Scenes</p>
                  <p>• Subtype &amp; Theme Prompt</p>
                  <p>• Standard / Challenging</p>
                  <p className="pt-1 font-semibold text-blue-600">[Generate &amp; Evaluate]</p>
                </div>

                <div className="col-span-8 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                      <p className="font-bold text-slate-900">2× PNG Stimulus Canvas</p>
                      <p className="mt-1 text-slate-500">Zoomable PNG + Shared Question</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
                      <p className="font-bold text-slate-900">Side-by-Side Comparison</p>
                      <p className="mt-1 text-slate-500">
                        Pipeline A Truth vs. Blind B + Judge Score
                      </p>
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs text-center">
                    <span className="font-bold text-blue-600">
                      D3.js Performance Heatmap (Category × Complexity Pass Rate Matrix)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'architecture',
        shortTitle: 'Architecture',
        isBannerSlide: false,
        notes:
          'Slide 7 matching template: Full 4-layer Solution Architecture Diagram detailing Client/D3 UI, Express + 2x PNG Isolation Barrier, Pipeline A/B Model Execution, and Independent Judge Evaluation.',
        render: () => (
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              Architecture diagram of the proposed solution
            </h2>

            {/* Layer 1: Client & Analytics */}
            <div className="border border-blue-200 bg-blue-50/70 rounded-lg p-2.5 space-y-1.5">
              <p className="text-[10px] font-mono font-bold text-blue-700">
                1. CLIENT &amp; ANALYTICS LAYER (React 19 · TypeScript · D3.js · PptxGenJS)
              </p>
              <div className="grid grid-cols-4 gap-2 text-[11px] font-semibold text-slate-900 text-center">
                <div className="bg-white border border-blue-200 rounded py-1.5 px-2">
                  Conversational Studio
                </div>
                <div className="bg-white border border-blue-200 rounded py-1.5 px-2">
                  D3 Performance Heatmap
                </div>
                <div className="bg-white border border-blue-200 rounded py-1.5 px-2">
                  Innodata PPTX &amp; PDF
                </div>
                <div className="bg-white border border-blue-200 rounded py-1.5 px-2">
                  Python SDK (.zip)
                </div>
              </div>
            </div>

            <div className="text-center text-[10px] font-mono text-slate-500">
              ↓ Task Params (Image Family, Practical Domain, Complexity)
            </div>

            {/* Layer 2: Orchestration & Isolation Barrier */}
            <div className="border border-slate-300 bg-slate-50 rounded-lg p-2.5 space-y-1">
              <p className="text-[10px] font-mono font-bold text-slate-700">
                2. ORCHESTRATION &amp; ISOLATION GATEWAY (Express API Proxy · Python CLI · Retry/Backoff)
              </p>
              <div className="bg-white border border-slate-200 rounded py-1.5 px-3 text-center text-xs font-semibold text-slate-900">
                Server API Gateway (GEMINI_API_KEY isolated) ⇄ 2× DPI Canvas PNG Rasterizer (Strips DOM &amp; Truth JSON)
              </div>
            </div>

            <div className="text-center text-[10px] font-mono text-slate-500">
              ↓ Dual-Pipeline Execution (Strict Context Separation)
            </div>

            {/* Layer 3: Pipeline A -> Pipeline B */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2 items-center">
              <div className="border border-orange-300 bg-orange-50/70 rounded-lg p-2.5 space-y-1">
                <p className="text-[10px] font-mono font-bold text-orange-800">
                  3A. PIPELINE A · TASK FACTORY ({PIPELINE_VISION_MODEL})
                </p>
                <p className="text-[11px] text-slate-800 leading-snug">
                  Programmatic Charts/Grids + AI Vector Scenes → Outputs 2× PNG, Question &amp;
                  Verified Ground Truth
                </p>
              </div>

              <div className="text-center text-[10px] font-mono font-bold text-blue-600 px-1">
                →<br />PNG + Q<br />Only
              </div>

              <div className="border border-blue-300 bg-blue-50/70 rounded-lg p-2.5 space-y-1">
                <p className="text-[10px] font-mono font-bold text-blue-800">
                  3B. PIPELINE B · BLIND SOLVER ({PIPELINE_VISION_MODEL})
                </p>
                <p className="text-[11px] text-slate-800 leading-snug">
                  Same Vision Model inspects rasterized pixels blindly → Outputs Blind Answer &amp;
                  Visual Trace
                </p>
              </div>
            </div>

            <div className="text-center text-[10px] font-mono text-slate-500">
              ↓ Verified Ground Truth + Blind Model Output
            </div>

            {/* Layer 4: Judge & Store */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <div className="md:col-span-8 border border-green-300 bg-green-50/70 rounded-lg p-2.5 space-y-1">
                <p className="text-[10px] font-mono font-bold text-green-800">
                  4. INDEPENDENT JUDGE ({DEFAULT_JUDGE_MODEL} · v1beta Decisions API)
                </p>
                <p className="text-[11px] text-slate-900">
                  Calibrated Verdict (Correct / Partial / Fail) · 0–100 Score · Numeric Delta ·
                  Failure Mode
                </p>
              </div>
              <div className="md:col-span-4 border border-slate-300 bg-slate-50 rounded-lg p-2.5 space-y-1">
                <p className="text-[10px] font-mono font-bold text-slate-700">
                  5. EVALUATION LEDGER
                </p>
                <p className="text-[11px] text-slate-900">JSON Specs · CSV · Heatmap</p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'technologies',
        shortTitle: 'Technologies',
        isBannerSlide: false,
        notes:
          'Slide 8 matching template: Full Python + Web + Gemini Multimodal + D3.js technology stack.',
        render: () => (
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">
              Technologies to be used in the solution:
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">Python Pipeline SDK</p>
                <p className="text-slate-600">• Python 3.10+ &amp; google-genai official SDK</p>
                <p className="text-slate-600">• Matplotlib &amp; Pillow deterministic PNG generators</p>
                <p className="text-slate-600">• Pydantic v2 schemas &amp; pytest regression suite</p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">Multimodal AI Models</p>
                <p className="text-slate-600">
                  • Pipeline A &amp; B Vision: <span className="font-mono">{PIPELINE_VISION_MODEL}</span>
                </p>
                <p className="text-slate-600">
                  • Independent Comparative Judge: <span className="font-mono">{DEFAULT_JUDGE_MODEL}</span>
                </p>
                <p className="text-slate-600">• Strict blind isolation &amp; 503/429 retry logic</p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">Web Workbench &amp; Analytics</p>
                <p className="text-slate-600">• React 19, TypeScript &amp; Tailwind CSS v4</p>
                <p className="text-slate-600">• Node.js + Express full-stack API server</p>
                <p className="text-slate-600">• D3.js Category × Complexity performance heatmap</p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">Exports &amp; Interoperability</p>
                <p className="text-slate-600">• PptxGenJS native PowerPoint (.pptx) generator</p>
                <p className="text-slate-600">• Landscape PDF print stylesheet &amp; CSV ledger</p>
                <p className="text-slate-600">• JSZip portable Python bundle downloader</p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'cost',
        shortTitle: 'Est. Cost',
        isBannerSlide: false,
        notes:
          'Slide 9 matching template: Low execution cost breakdown combining free programmatic generation with lightweight flash-lite and zero-token decision grading.',
        render: () => (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Estimated implementation cost (optional):
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Near-zero infrastructure cost leveraging deterministic local generators, flash-lite
                multimodal inference, and zero-output-token calibrated rubric evaluation.
              </p>
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 text-xs">
              <div className="grid grid-cols-12 p-3.5 bg-slate-50 font-semibold text-slate-700">
                <span className="col-span-5">Component</span>
                <span className="col-span-3">Estimated Cost</span>
                <span className="col-span-4">Efficiency Mechanism</span>
              </div>
              <div className="grid grid-cols-12 p-3.5 bg-white">
                <span className="col-span-5 font-semibold text-slate-900">
                  Chart &amp; Geometry Generation
                </span>
                <span className="col-span-3 font-mono font-bold text-green-700">$0.00 / task</span>
                <span className="col-span-4 text-slate-600">
                  100% local Matplotlib / Pillow / Canvas PNG rendering
                </span>
              </div>
              <div className="grid grid-cols-12 p-3.5 bg-slate-50">
                <span className="col-span-5 font-semibold text-slate-900">
                  Blind Vision QA ({PIPELINE_VISION_MODEL})
                </span>
                <span className="col-span-3 font-mono font-bold text-green-700">Low-cost tier</span>
                <span className="col-span-4 text-slate-600">
                  Compact flash-lite inference per task image
                </span>
              </div>
              <div className="grid grid-cols-12 p-3.5 bg-white">
                <span className="col-span-5 font-semibold text-slate-900">
                  Comparative Judge ({DEFAULT_JUDGE_MODEL})
                </span>
                <span className="col-span-3 font-mono font-bold text-green-700">
                  0 output tokens
                </span>
                <span className="col-span-4 text-slate-600">
                  Calibrated probability scoring via Decisions API
                </span>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'deliverables',
        shortTitle: 'Deliverables',
        isBannerSlide: false,
        notes:
          'Slide 10 matching template: Summary of all hackathon deliverables included in this prototype.',
        render: () => (
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-slate-900">
              Add as per the requirements of the hackathon:
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">
                  1. Runnable Source Code &amp; Docker
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Full-stack React/Express app + standalone Python SDK (.zip) with multi-provider
                  adapters, `.env.example`, and `Dockerfile` for repeatable execution.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">
                  2. Five-Variant Sample Task Outputs
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  5 substantively distinct task rules (Bar Peak, Grouped Delta, Line Slope, Spatial
                  Grid, Z-Occlusion + AI Scenes) with 2× PNGs &amp; JSON specs.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">
                  3. Validation Evidence &amp; Mutation Tests
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Automated `pytest` &amp; live Judge mutation suites proving Oracle pass (1.0) vs.
                  injected fault detection, plus CSV/JSON validation logs.
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">
                  4–5. Technical Docs &amp; Walkthrough Demo
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Bundled `TECHNICAL_EXPLANATION.md`, this `.pptx`/PDF deck, and the end-to-end
                  recorded `walkthrough_demo.mp4` video deliverable.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'thank-you',
        shortTitle: 'Thank You',
        isBannerSlide: true,
        notes: 'Closing Innodata | H2S AI Hackathon slide matching page 11 of the template.',
        render: () => (
          <div className="h-full flex flex-col justify-between bg-gradient-to-r from-[#061830] via-[#0c2646] to-[#3f2918] text-white rounded-lg overflow-hidden">
            <div className="px-10 py-10 space-y-6 flex-1 flex flex-col justify-center">
              <div className="text-sm font-semibold tracking-wide text-slate-200">
                <span className="font-bold text-white">Innodata.</span>
                <span className="mx-2 text-slate-400">|</span>
                <span className="font-bold text-slate-200">H2S</span>
              </div>

              <h2 className="text-4xl font-bold leading-tight text-white">
                Innodata
                <br />
                AI Hackathon
              </h2>

              <p className="text-base text-slate-100 leading-relaxed">
                Build the <span className="text-orange-400 font-semibold">engines</span> that
                <br />
                benchmark the <span className="text-orange-400 font-semibold">future of AI.</span>
              </p>

              <div className="pt-2">
                <span className="inline-block px-8 py-2.5 rounded-full border-2 border-white text-2xl font-medium text-white">
                  Thank you
                </span>
              </div>
            </div>

            <div className="h-3 w-full bg-gradient-to-r from-blue-600 via-purple-500 to-orange-400" />
          </div>
        ),
      },
    ],
    [teamName, teamLeader, problemStatement, stats, onRunBatch, isBatchRunning],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        setCurrentSlide((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentSlide((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slides.length]);

  const activeSlide = slides[currentSlide];

  const renderSlideFrame = (
    slideObj: (typeof slides)[number],
    idx: number,
    isPrintMode: boolean,
  ) => {
    if (slideObj.isBannerSlide) {
      return (
        <div
          key={slideObj.id}
          className={`${isPrintMode ? 'print-slide' : ''} bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[480px] flex flex-col`}
        >
          <div className="flex-1 flex flex-col">{slideObj.render()}</div>
        </div>
      );
    }

    return (
      <div
        key={slideObj.id}
        className={`${isPrintMode ? 'print-slide' : ''} bg-white border border-slate-200 rounded-xl overflow-hidden min-h-[480px] flex flex-col justify-between`}
      >
        {/* Innodata Black Top Bar matching Pages 2–10 */}
        <div className="bg-black text-white px-7 py-3 flex items-center justify-between text-xs font-semibold">
          <div>
            <span className="font-bold">Innodata.</span>
            <span className="mx-2 text-slate-400">|</span>
            <span className="text-slate-200">H2S</span>
          </div>
          <span>Innodata AI Hackathon</span>
        </div>

        {/* Content Body */}
        <div className="p-8 md:p-10 flex-1 flex flex-col justify-center">
          {slideObj.render()}
        </div>

        {/* Footer & Gradient Accent Strip */}
        <div>
          <div className="px-7 pb-2 flex items-center justify-between text-xs text-slate-400">
            <span>Visual Task Factory · {teamName || 'Team Submission'}</span>
            <span className="font-mono tabular-nums">
              {idx + 1} / {slides.length}
            </span>
          </div>
          <div className="h-2.5 w-full bg-gradient-to-r from-blue-600 via-purple-500 to-orange-400" />
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-5">
      {/* Screen Controls Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-5 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-900">
              Innodata Hackathon Slide Pack
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-xs font-mono text-slate-600 tabular-nums">
              Slide {currentSlide + 1} of {slides.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotes((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showNotes ? 'Hide Notes' : 'Speaker Notes'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={handleExportPptx}
              disabled={isExportingPptx}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer"
            >
              {isExportingPptx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isExportingPptx ? 'Generating PPT...' : 'Export PPT (.pptx)'}</span>
            </button>
          </div>
        </div>

        {/* Editable Cover Slide Metadata */}
        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 whitespace-nowrap">Team Name:</span>
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Enter team name..."
              className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 whitespace-nowrap">Team Leader:</span>
            <input
              type="text"
              value={teamLeader}
              onChange={(e) => setTeamLeader(e.target.value)}
              placeholder="Enter team leader name..."
              className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </label>
        </div>
      </div>

      {/* Interactive Screen Stage */}
      <div className="no-print space-y-4">
        {renderSlideFrame(activeSlide, currentSlide, false)}

        {showNotes && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
            <span className="text-xs font-semibold text-slate-500 block mb-1">Speaker Notes</span>
            {activeSlide.notes}
          </div>
        )}

        {/* Slide Strip Navigation */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setCurrentSlide((prev) => Math.max(0, prev - 1))}
            disabled={currentSlide === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-2 overflow-x-auto py-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrentSlide(idx)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                  idx === currentSlide
                    ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {idx + 1}. {s.shortTitle}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCurrentSlide((prev) => Math.min(slides.length - 1, prev + 1))}
            disabled={currentSlide === slides.length - 1}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Print-Only Full Deck (One Slide Per Landscape PDF Page) */}
      <div className="hidden print-only-deck">
        {slides.map((s, idx) => renderSlideFrame(s, idx, true))}
      </div>
    </div>
  );
}
