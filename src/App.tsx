/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppTab,
  CategoryModelRouting,
  ChartSubtype,
  DifficultyLevel,
  DomainProblemSpec,
  EvaluationResult,
  GeometrySubtype,
  PipelineBResult,
  PipelineStage,
  ProviderStatusMap,
  RoutingByCategory,
  TaskCategory,
  VisualTaskRecord,
} from './types.ts';
import { DOMAIN_PROBLEMS } from './data/domainProblems.ts';
import {
  DEFAULT_PROVIDER_STATUS,
  createDefaultCategoryRouting,
  createDefaultRoutingByCategory,
  normalizeRoutingByCategory,
} from './data/modelCatalog.ts';
import {
  generateChartTask,
  generateGeometryTask,
  svgToPngDataUrl,
} from './generators/programmaticTasks.ts';
import { LeftSidebar } from './components/LeftSidebar.tsx';
import { ChatWorkbenchView } from './components/ChatWorkbenchView.tsx';
import { BenchmarkLedgerView } from './components/BenchmarkLedgerView.tsx';
import { SlidePackView } from './components/SlidePackView.tsx';
import { PythonExportView } from './components/PythonExportView.tsx';
import { Loader2, PanelLeftOpen, Play } from 'lucide-react';

const STORAGE_KEY = 'visual_task_factory_records_v1';
const ROUTING_STORAGE_KEY = 'visual_task_factory_routing_v1';

interface TaskConfigInput {
  category: TaskCategory;
  domain: DomainProblemSpec;
  chartSubtype: ChartSubtype;
  geometrySubtype: GeometrySubtype;
  sceneTheme: string;
  difficulty: DifficultyLevel;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('workbench');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDockerMode, setIsDockerMode] = useState<boolean>(
    () => import.meta.env.VITE_DOCKER_MODE === 'true',
  );

  // Workbench config state
  const [category, setCategory] = useState<TaskCategory>('chart');
  const [selectedDomain, setSelectedDomain] = useState<DomainProblemSpec>(DOMAIN_PROBLEMS[0]);
  const [chartSubtype, setChartSubtype] = useState<ChartSubtype>('bar');
  const [geometrySubtype, setGeometrySubtype] = useState<GeometrySubtype>('shape_count');
  const [sceneTheme, setSceneTheme] = useState(
    'Laboratory workbench with colored chemical flasks and measuring cylinders',
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('standard');

  // Category-aware model routing & server provider availability state
  const [routingByCategory, setRoutingByCategory] = useState<RoutingByCategory>(() => {
    try {
      const saved = localStorage.getItem(ROUTING_STORAGE_KEY);
      if (saved) {
        return normalizeRoutingByCategory(JSON.parse(saved));
      }
    } catch {
      // Ignore storage read errors
    }
    return createDefaultRoutingByCategory();
  });

  const [providerStatus, setProviderStatus] = useState<ProviderStatusMap>(DEFAULT_PROVIDER_STATUS);

  useEffect(() => {
    try {
      localStorage.setItem(ROUTING_STORAGE_KEY, JSON.stringify(routingByCategory));
    } catch {
      // Ignore storage errors
    }
  }, [routingByCategory]);

  useEffect(() => {
    let active = true;
    fetch('/api/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.providers) {
          setProviderStatus(data.providers as ProviderStatusMap);
        }
        if (typeof data.dockerMode === 'boolean') {
          setIsDockerMode((prev) => prev || data.dockerMode);
        }
      })
      .catch(() => {
        // Ignore transient startup error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isDockerMode && (activeTab === 'slides' || activeTab === 'python')) {
      setActiveTab('workbench');
    }
  }, [isDockerMode, activeTab]);

  const activeRouting = routingByCategory[category];

  const handleUpdateCategoryRouting = useCallback(
    (next: CategoryModelRouting) => {
      setRoutingByCategory((prev) => ({
        ...prev,
        [category]: next,
      }));
    },
    [category],
  );

  const handleResetCategoryRouting = useCallback(() => {
    setRoutingByCategory((prev) => ({
      ...prev,
      [category]: createDefaultCategoryRouting(),
    }));
  }, [category]);

  // Execution & records state
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  const [records, setRecords] = useState<VisualTaskRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 30)));
    } catch {
      // Ignore quota exceeded on large base64 arrays
    }
  }, [records]);

  const passRate = useMemo(() => {
    if (records.length === 0) return 0;
    const passed = records.filter((r) => r.evaluation.verdict === 'correct').length;
    return Math.round((passed / records.length) * 100);
  }, [records]);

  const executeTaskPipeline = useCallback(
    async (config: TaskConfigInput): Promise<VisualTaskRecord> => {
      setErrorMessage(null);
      setStage('pipeline_a');

      const catRouting = routingByCategory[config.category] ?? createDefaultCategoryRouting();
      const stageASelection = catRouting.pipelineA;
      const stageBSelection = catRouting.linkVisionAB
        ? catRouting.pipelineA
        : catRouting.pipelineB;
      const judgeSelection = catRouting.judge;

      let title = '';
      let subtypeLabel = '';
      let imageDataUrl = '';
      let question = '';
      let groundTruth: VisualTaskRecord['groundTruth'];
      let pipelineAProvider: VisualTaskRecord['pipelineAProvider'] = 'programmatic';
      let pipelineAModel = 'Programmatic Seed';

      if (config.category === 'chart') {
        const generated = await generateChartTask(config.chartSubtype, config.difficulty);
        title = generated.title;
        subtypeLabel = generated.subtype;
        imageDataUrl = generated.imageDataUrl;
        question = generated.question;
        groundTruth = generated.groundTruth;
      } else if (config.category === 'geometry') {
        const generated = await generateGeometryTask(config.geometrySubtype, config.difficulty);
        title = generated.title;
        subtypeLabel = generated.subtype;
        imageDataUrl = generated.imageDataUrl;
        question = generated.question;
        groundTruth = generated.groundTruth;
      } else {
        const sceneRes = await fetch('/api/pipeline/a/scene', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            theme: config.sceneTheme.trim() || 'Warehouse shelf with labeled crates',
            difficulty: config.difficulty,
            provider: stageASelection.provider,
            modelId: stageASelection.modelId,
          }),
        });
        const sceneData = await sceneRes.json();
        if (!sceneRes.ok) {
          throw new Error(
            sceneData.hint ? `${sceneData.error} (${sceneData.hint})` : sceneData.error,
          );
        }

        setStage('rasterizing');
        imageDataUrl = await svgToPngDataUrl(sceneData.svgMarkup, 800, 520);
        title = sceneData.sceneTitle;
        subtypeLabel = 'Synthetic Scene';
        question = sceneData.question;
        pipelineAProvider = sceneData.provider ?? stageASelection.provider;
        pipelineAModel = sceneData.model ?? stageASelection.modelId;
        groundTruth = {
          answer: sceneData.groundTruthAnswer,
          reasoning: sceneData.groundTruthReasoning,
          numericValue: sceneData.numericValue,
          verificationSource: 'vision-model',
          structuredSpec: {
            sceneTitle: sceneData.sceneTitle,
            sceneFacts: sceneData.sceneFacts ?? [],
            generatedBy: pipelineAModel,
            provider: pipelineAProvider,
          },
        };
      }

      // Pipeline B: Blind inference using the selected vision provider & model (image + question ONLY)
      setStage('pipeline_b');
      const bRes = await fetch('/api/pipeline/b/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageDataUrl,
          mimeType: 'image/png',
          question,
          provider: stageBSelection.provider,
          modelId: stageBSelection.modelId,
        }),
      });
      const bData = (await bRes.json()) as PipelineBResult & { error?: string; hint?: string };
      if (!bRes.ok) {
        throw new Error(bData.hint ? `${bData.error} (${bData.hint})` : bData.error);
      }

      // Comparative Evaluation: Independent Judge Model
      setStage('evaluating');
      const evalRes = await fetch('/api/pipeline/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: subtypeLabel,
          question,
          groundTruthAnswer: groundTruth.answer,
          groundTruthReasoning: groundTruth.reasoning,
          numericGroundTruth: groundTruth.numericValue,
          blindAnswer: bData.answer,
          blindReasoning: bData.reasoning,
          blindNumericValue: bData.extractedNumericValue,
          judgeProvider: judgeSelection.provider,
          judgeModel: judgeSelection.modelId,
        }),
      });
      const evalData = (await evalRes.json()) as EvaluationResult & {
        error?: string;
        hint?: string;
      };
      if (!evalRes.ok) {
        throw new Error(evalData.hint ? `${evalData.error} (${evalData.hint})` : evalData.error);
      }

      const nextTaskNum = 301 + Math.floor(Math.random() * 80) + records.length;

      const record: VisualTaskRecord = {
        id: `vtf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        taskNumber: nextTaskNum,
        createdAt: new Date().toISOString(),
        category: config.category,
        subtype: subtypeLabel,
        difficulty: config.difficulty,
        title,
        imageDataUrl,
        question,
        pipelineAProvider,
        pipelineAModel,
        domainName: config.domain.name,
        generationApproach: config.domain.generationApproach,
        applicationSupported: config.domain.applicationSupported,
        whyErrorsMatter: config.domain.whyErrorsMatter,
        visualChallenge: config.domain.visualChallenge,
        groundTruth,
        pipelineB: bData,
        evaluation: evalData,
      };

      setStage('complete');
      setRecords((prev) => [record, ...prev]);
      return record;
    },
    [records.length, routingByCategory],
  );

  const handleRunSingleTask = async (override?: Partial<TaskConfigInput>) => {
    try {
      const nextCategory = override?.category ?? category;
      const nextDomain =
        override?.domain ??
        (selectedDomain.imageFamily === nextCategory
          ? selectedDomain
          : (DOMAIN_PROBLEMS.find((d) => d.imageFamily === nextCategory) ?? selectedDomain));

      await executeTaskPipeline({
        category: nextCategory,
        domain: nextDomain,
        chartSubtype: override?.chartSubtype ?? chartSubtype,
        geometrySubtype: override?.geometrySubtype ?? geometrySubtype,
        sceneTheme: override?.sceneTheme ?? sceneTheme,
        difficulty: override?.difficulty ?? difficulty,
      });
    } catch (err) {
      setStage('error');
      setErrorMessage(err instanceof Error ? err.message : 'Pipeline execution failed');
    }
  };

  const handleRunBatchSuite = async () => {
    if (isBatchRunning) return;
    setIsBatchRunning(true);
    if (activeTab !== 'workbench' && activeTab !== 'slides') {
      setActiveTab('workbench');
    }

    const batchConfigs: TaskConfigInput[] = [
      {
        category: 'chart',
        domain: DOMAIN_PROBLEMS[0],
        chartSubtype: 'bar',
        geometrySubtype: 'shape_count',
        sceneTheme,
        difficulty: 'standard',
      },
      {
        category: 'chart',
        domain: DOMAIN_PROBLEMS[1],
        chartSubtype: 'grouped_bar',
        geometrySubtype: 'shape_count',
        sceneTheme,
        difficulty: 'challenging',
      },
      {
        category: 'geometry',
        domain: DOMAIN_PROBLEMS[2],
        chartSubtype: 'bar',
        geometrySubtype: 'shape_count',
        sceneTheme,
        difficulty: 'standard',
      },
      {
        category: 'geometry',
        domain: DOMAIN_PROBLEMS[3],
        chartSubtype: 'bar',
        geometrySubtype: 'layer_occlusion',
        sceneTheme,
        difficulty: 'challenging',
      },
      {
        category: 'scene',
        domain: DOMAIN_PROBLEMS[4],
        chartSubtype: 'bar',
        geometrySubtype: 'shape_count',
        sceneTheme: 'Laboratory workbench with colored chemical flasks and measuring cylinders',
        difficulty: 'standard',
      },
    ];

    try {
      for (const cfg of batchConfigs) {
        await executeTaskPipeline(cfg);
      }
    } catch (err) {
      setStage('error');
      setErrorMessage(err instanceof Error ? err.message : 'Batch execution interrupted');
    } finally {
      setIsBatchRunning(false);
    }
  };

  const handleSelectHeatmapCell = (nextCat: TaskCategory, nextDiff: DifficultyLevel) => {
    setCategory(nextCat);
    setDifficulty(nextDiff);
    const matchingDomain = DOMAIN_PROBLEMS.find((d) => d.imageFamily === nextCat);
    if (matchingDomain) {
      setSelectedDomain(matchingDomain);
    }
    setActiveTab('workbench');
  };

  const handleInspectInWorkbench = (_record: VisualTaskRecord) => {
    setActiveTab('workbench');
  };

  const handleClearHistory = () => {
    setRecords([]);
    setStage('idle');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="no-print sticky top-0 z-30 bg-paper border-b border-ink h-14 px-4 md:px-6 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          {!isSidebarOpen && (
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-ink border border-rule rounded-md hover:border-ink cursor-pointer"
              aria-label="Show sidebar menu"
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('workbench')}
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-ink whitespace-nowrap cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="relative block w-5 h-5 border-[1.5px] border-ink overflow-hidden"
            >
              <span className="absolute inset-y-0 right-0 w-1/2 barrier bg-ink/10" />
              <span className="absolute inset-y-0 left-1/2 w-[1.5px] bg-ink" />
            </span>
            Visual Task Factory
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleRunBatchSuite}
            disabled={isBatchRunning}
            className="inline-flex items-center gap-2 px-4 py-1.5 text-sm font-semibold text-paper bg-ink hover:bg-signal disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {isBatchRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isBatchRunning ? 'Running 5-task suite' : 'Run 5-task suite'}</span>
          </button>
        </div>
      </header>

      {/* Main Split: Collapsible Left Sidebar + Active Workspace */}
      <div className="flex-1 flex min-h-0">
        <LeftSidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          stage={stage}
          category={category}
          activeRouting={activeRouting}
          runCount={records.length}
          passRate={passRate}
          isDockerMode={isDockerMode}
        />

        <main className="flex-1 min-w-0 overflow-y-auto">
          {activeTab === 'workbench' && (
            <ChatWorkbenchView
              category={category}
              onCategoryChange={setCategory}
              selectedDomain={selectedDomain}
              onDomainChange={setSelectedDomain}
              chartSubtype={chartSubtype}
              onChartSubtypeChange={setChartSubtype}
              geometrySubtype={geometrySubtype}
              onGeometrySubtypeChange={setGeometrySubtype}
              sceneTheme={sceneTheme}
              onSceneThemeChange={setSceneTheme}
              difficulty={difficulty}
              onDifficultyChange={setDifficulty}
              activeRouting={activeRouting}
              providerStatus={providerStatus}
              onUpdateRouting={handleUpdateCategoryRouting}
              onResetCategoryRouting={handleResetCategoryRouting}
              stage={stage}
              errorMessage={errorMessage}
              records={records}
              onRunSingleTask={handleRunSingleTask}
              onRunBatch={handleRunBatchSuite}
              onOpenHeatmap={() => setActiveTab('ledger')}
            />
          )}

          {activeTab === 'ledger' && (
            <BenchmarkLedgerView
              records={records}
              activeCategory={category}
              activeDifficulty={difficulty}
              onSelectHeatmapCell={handleSelectHeatmapCell}
              onInspectInWorkbench={handleInspectInWorkbench}
              onClearHistory={handleClearHistory}
              onRunBatch={handleRunBatchSuite}
            />
          )}

          {!isDockerMode && activeTab === 'slides' && (
            <SlidePackView
              records={records}
              onRunBatch={handleRunBatchSuite}
              isBatchRunning={isBatchRunning}
            />
          )}

          {!isDockerMode && activeTab === 'python' && <PythonExportView />}
        </main>
      </div>
    </div>
  );
}
