import { useState } from 'react';
import type { AppTab, CategoryModelRouting, PipelineStage, TaskCategory } from '../types.ts';
import { getProviderShortLabel } from '../data/modelCatalog.ts';
import {
  BarChart2,
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  MessageSquare,
  PanelLeftClose,
  Presentation,
} from 'lucide-react';

interface LeftSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  stage: PipelineStage;
  category: TaskCategory;
  activeRouting: CategoryModelRouting;
  runCount: number;
  passRate: number;
  isDockerMode?: boolean;
}

const MENU_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'workbench', label: 'Workbench', icon: MessageSquare },
  { id: 'ledger', label: 'Heatmap and ledger', icon: BarChart2 },
  { id: 'slides', label: 'Slide pack', icon: Presentation },
  { id: 'python', label: 'App and Python export', icon: Code2 },
];

export function LeftSidebar({
  isOpen,
  onClose,
  activeTab,
  onTabChange,
  stage,
  category,
  activeRouting,
  runCount,
  passRate,
  isDockerMode = false,
}: LeftSidebarProps) {
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(true);
  const visibleMenuItems = isDockerMode
    ? MENU_ITEMS.filter((item) => item.id !== 'slides' && item.id !== 'python')
    : MENU_ITEMS;

  const stepA =
    stage === 'pipeline_a'
      ? 'active'
      : stage === 'rasterizing' ||
          stage === 'pipeline_b' ||
          stage === 'evaluating' ||
          stage === 'complete'
        ? 'done'
        : stage === 'error'
          ? 'error'
          : 'idle';

  const stepRaster =
    stage === 'rasterizing'
      ? 'active'
      : stage === 'pipeline_b' || stage === 'evaluating' || stage === 'complete'
        ? 'done'
        : 'idle';

  const stepB =
    stage === 'pipeline_b'
      ? 'active'
      : stage === 'evaluating' || stage === 'complete'
        ? 'done'
        : 'idle';

  const stepEval =
    stage === 'evaluating' ? 'active' : stage === 'complete' ? 'done' : 'idle';

  const aLabel =
    category === 'scene'
      ? `${getProviderShortLabel(activeRouting.pipelineA.provider)} · ${activeRouting.pipelineA.modelId}`
      : `Seed (${getProviderShortLabel(activeRouting.pipelineA.provider)})`;
  const bLabel = `${getProviderShortLabel(activeRouting.pipelineB.provider)} · ${activeRouting.pipelineB.modelId}`;
  const judgeLabel = `${getProviderShortLabel(activeRouting.judge.provider)} · ${activeRouting.judge.modelId}`;

  type StepState = 'idle' | 'active' | 'done' | 'error';
  const verticalSteps: Array<{
    id: string;
    title: string;
    sub: string;
    detail: string;
    state: StepState;
  }> = [
    {
      id: 'pipe-a',
      title: 'Create image and question',
      sub: aLabel,
      detail: 'Builds the image, the question and a verified answer.',
      state: stepA,
    },
    {
      id: 'raster',
      title: 'Strip to pixels',
      sub: '2× PNG',
      detail: 'Removes all source markup. The solver gets pixels only.',
      state: stepRaster,
    },
    {
      id: 'pipe-b',
      title: 'Answer blind',
      sub: bLabel,
      detail: 'Answers the question from the image alone.',
      state: stepB,
    },
    {
      id: 'eval',
      title: 'Compare and grade',
      sub: judgeLabel,
      detail: 'Scores accuracy, numeric error and failure mode.',
      state: stepEval,
    },
  ];

  const stateDot = (state: StepState) =>
    state === 'active'
      ? 'bg-signal border-signal'
      : state === 'done'
        ? 'bg-pass border-pass'
        : state === 'error'
          ? 'bg-fail border-fail'
          : 'bg-paper border-rule';

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Workspace navigation and pipeline tracker"
      className="no-print w-[280px] shrink-0 bg-paper border-r border-rule flex flex-col justify-between min-h-[calc(100vh-56px)]"
    >
      <div className="p-5 space-y-7">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">Current run</h2>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-ink-2 hover:text-ink rounded cursor-pointer shrink-0"
              aria-label="Hide sidebar"
            >
              <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide</span>
            </button>
          </div>

          <ol className="space-y-0">
            {verticalSteps.map((step, idx) => {
              const isBarrier = step.id === 'raster';
              const isLast = idx === verticalSteps.length - 1;
              if (isBarrier) {
                return (
                  <li key={step.id} className="py-1">
                    <div
                      className={`h-5 border-y border-ink ${
                        step.state === 'active' ? 'barrier barrier-live' : 'barrier'
                      }`}
                      role="img"
                      aria-label={`Pixel-only barrier, ${step.state}`}
                    />
                    <p className="mt-1.5 text-xs text-ink-2 leading-snug">
                      <span className="font-semibold text-ink">{step.title}.</span> {step.detail}
                    </p>
                  </li>
                );
              }
              return (
                <li key={step.id} className="relative flex gap-3 pt-3 pb-3">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[5px] top-7 bottom-0 w-px bg-rule"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative z-10 mt-1 w-[11px] h-[11px] rounded-full border-[1.5px] shrink-0 ${stateDot(
                      step.state,
                    )}`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm leading-tight ${
                        step.state === 'active' ? 'font-bold text-signal' : 'font-semibold text-ink'
                      }`}
                    >
                      {step.title}
                      <span className="sr-only"> ({step.state})</span>
                    </p>
                    <p className="mt-0.5 text-[11px] font-mono text-ink-2 break-words">{step.sub}</p>
                    <p className="mt-1 text-xs text-ink-2 leading-snug">{step.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="space-y-2 border-t border-rule pt-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">Views</h2>
            <button
              type="button"
              onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
              aria-expanded={isWorkspaceMenuOpen}
              aria-label={isWorkspaceMenuOpen ? 'Hide views' : 'Show views'}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-ink-2 hover:text-ink rounded cursor-pointer shrink-0"
            >
              {isWorkspaceMenuOpen ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Show</span>
                </>
              )}
            </button>
          </div>

          {isWorkspaceMenuOpen && (
            <nav aria-label="Views">
              {visibleMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center justify-between gap-2.5 pl-3 pr-2 py-2 border-l-2 text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'border-ink text-ink font-bold bg-sheet'
                        : 'border-transparent text-ink-2 hover:text-ink hover:border-rule'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'ledger' && runCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-ink-2">{runCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div className="p-5 border-t border-rule space-y-3 text-sm">
        <dl className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <dt className="text-ink-2">Tasks graded</dt>
            <dd className="font-mono font-semibold text-ink tabular-nums">{runCount}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-ink-2">Pass rate</dt>
            <dd className="font-mono font-semibold text-ink tabular-nums">
              {runCount > 0 ? `${passRate}%` : '—'}
            </dd>
          </div>
        </dl>
        {!isDockerMode && (
          <a
            href="/api/export/app-zip"
            download="visual-task-factory-fullstack.zip"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-ink border border-ink rounded-md hover:bg-ink hover:text-paper transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download app (.zip)</span>
          </a>
        )}
      </div>
    </aside>
  );
}
