import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { DifficultyLevel, TaskCategory, VisualTaskRecord } from '../types.ts';

interface PerformanceHeatmapProps {
  records: VisualTaskRecord[];
  activeCategory: TaskCategory;
  activeDifficulty: DifficultyLevel;
  onSelectCell: (category: TaskCategory, difficulty: DifficultyLevel) => void;
}

interface HeatmapCell {
  category: TaskCategory;
  categoryLabel: string;
  difficulty: DifficultyLevel;
  difficultyLabel: string;
  total: number;
  passed: number;
  partial: number;
  failed: number;
  successRate: number | null;
  avgScore: number | null;
  topFailure: string;
}

type MetricMode = 'successRate' | 'avgScore';

const CATEGORIES: Array<{ id: TaskCategory; label: string }> = [
  { id: 'chart', label: 'Data Charts' },
  { id: 'geometry', label: 'Geometric & Spatial' },
  { id: 'scene', label: 'Synthetic Scenes' },
];

const DIFFICULTIES: Array<{ id: DifficultyLevel; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'challenging', label: 'Challenging' },
];

export function PerformanceHeatmap({
  records,
  activeCategory,
  activeDifficulty,
  onSelectCell,
}: PerformanceHeatmapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [metricMode, setMetricMode] = useState<MetricMode>('successRate');
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const cells = useMemo<HeatmapCell[]>(() => {
    const output: HeatmapCell[] = [];
    for (const cat of CATEGORIES) {
      for (const diff of DIFFICULTIES) {
        const subset = records.filter(
          (r) => r.category === cat.id && r.difficulty === diff.id,
        );
        const total = subset.length;
        const passed = subset.filter((r) => r.evaluation.verdict === 'correct').length;
        const partial = subset.filter((r) => r.evaluation.verdict === 'partial').length;
        const failed = subset.filter((r) => r.evaluation.verdict === 'incorrect').length;

        const failureCounts = new Map<string, number>();
        for (const r of subset) {
          if (r.evaluation.verdict !== 'correct') {
            const fm = r.evaluation.failureMode || 'Unclassified';
            failureCounts.set(fm, (failureCounts.get(fm) ?? 0) + 1);
          }
        }
        const topFailure =
          Array.from(failureCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
          (total > 0 ? 'None' : '—');

        output.push({
          category: cat.id,
          categoryLabel: cat.label,
          difficulty: diff.id,
          difficultyLabel: diff.label,
          total,
          passed,
          partial,
          failed,
          successRate: total > 0 ? Math.round((passed / total) * 100) : null,
          avgScore:
            total > 0
              ? Math.round(
                  subset.reduce((acc, r) => acc + r.evaluation.score, 0) / total,
                )
              : null,
          topFailure,
        });
      }
    }
    return output;
  }, [records]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const width = 760;
    const height = 248;
    const margin = { top: 36, right: 24, bottom: 48, left: 164 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const g = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleBand<DifficultyLevel>()
      .domain(DIFFICULTIES.map((d) => d.id))
      .range([0, innerW])
      .padding(0.08);

    const yScale = d3
      .scaleBand<TaskCategory>()
      .domain(CATEGORIES.map((c) => c.id))
      .range([0, innerH])
      .padding(0.14);

    // High-legibility semantic ramp preserving WCAG AA dark text contrast
    const colorInterpolator = d3.interpolateRgbBasis([
      '#fee2e2',
      '#fef3c7',
      '#dcfce7',
    ]);
    const colorScale = d3.scaleSequential(colorInterpolator).domain([0, 100]);

    // Column Headers (Top)
    g.selectAll('.col-label')
      .data(DIFFICULTIES)
      .enter()
      .append('text')
      .attr('class', 'col-label')
      .attr('x', (d) => (xScale(d.id) ?? 0) + xScale.bandwidth() / 2)
      .attr('y', -14)
      .attr('text-anchor', 'middle')
      .attr('fill', '#334155')
      .attr('font-family', 'DM Sans, sans-serif')
      .attr('font-size', '12.5px')
      .attr('font-weight', '600')
      .text((d) => `${d.label} Complexity`);

    // Row Headers (Left)
    g.selectAll('.row-label')
      .data(CATEGORIES)
      .enter()
      .append('text')
      .attr('class', 'row-label')
      .attr('x', -14)
      .attr('y', (c) => (yScale(c.id) ?? 0) + yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#0f172a')
      .attr('font-family', 'DM Sans, sans-serif')
      .attr('font-size', '13px')
      .attr('font-weight', '600')
      .text((c) => c.label);

    // Heatmap Cells
    const cellGroups = g
      .selectAll<SVGGElement, HeatmapCell>('.heatmap-cell')
      .data(cells, (d) => `${d.category}_${d.difficulty}`)
      .enter()
      .append('g')
      .attr('class', 'heatmap-cell')
      .attr(
        'transform',
        (d) =>
          `translate(${xScale(d.difficulty) ?? 0},${yScale(d.category) ?? 0})`,
      )
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => {
        setHoveredCell(d);
      })
      .on('mouseleave', () => {
        setHoveredCell(null);
      })
      .on('click', (_event, d) => {
        onSelectCell(d.category, d.difficulty);
      });

    cellGroups
      .append('rect')
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 6)
      .attr('fill', (d) => {
        const val = metricMode === 'successRate' ? d.successRate : d.avgScore;
        return val === null ? '#f8fafc' : colorScale(val);
      })
      .attr('stroke', (d) => {
        if (d.category === activeCategory && d.difficulty === activeDifficulty) {
          return '#2563eb';
        }
        return d.total === 0 ? '#cbd5e1' : '#94a3b8';
      })
      .attr('stroke-width', (d) =>
        d.category === activeCategory && d.difficulty === activeDifficulty ? 2 : 1,
      )
      .attr('stroke-dasharray', (d) => (d.total === 0 ? '4 3' : 'none'));

    // Primary Metric Text inside each cell
    cellGroups
      .append('text')
      .attr('x', 14)
      .attr('y', yScale.bandwidth() / 2 + 5)
      .attr('fill', (d) => (d.total === 0 ? '#64748b' : '#0f172a'))
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '15px')
      .attr('font-weight', '700')
      .text((d) => {
        const val = metricMode === 'successRate' ? d.successRate : d.avgScore;
        if (val === null) return '—';
        return metricMode === 'successRate' ? `${val}%` : `${val}/100`;
      });

    // Secondary Sample Count inside right side of each cell
    cellGroups
      .append('text')
      .attr('x', xScale.bandwidth() - 14)
      .attr('y', yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#475569')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '11.5px')
      .attr('font-weight', '500')
      .text((d) =>
        d.total === 0 ? '0 runs' : `${d.passed}/${d.total} pass`,
      );

    // D3 Continuous Color Legend at bottom
    const defs = svg.append('defs');
    const gradId = 'vtf-heatmap-legend-grad';
    const linearGrad = defs
      .append('linearGradient')
      .attr('id', gradId)
      .attr('x1', '0%')
      .attr('x2', '100%')
      .attr('y1', '0%')
      .attr('y2', '0%');

    linearGrad.append('stop').attr('offset', '0%').attr('stop-color', '#fee2e2');
    linearGrad.append('stop').attr('offset', '50%').attr('stop-color', '#fef3c7');
    linearGrad.append('stop').attr('offset', '100%').attr('stop-color', '#dcfce7');

    const legendW = 180;
    const legendX = innerW - legendW;
    const legendY = innerH + 20;

    const legendGroup = g
      .append('g')
      .attr('transform', `translate(${legendX},${legendY})`);

    legendGroup
      .append('text')
      .attr('x', -10)
      .attr('y', 10)
      .attr('text-anchor', 'end')
      .attr('fill', '#64748b')
      .attr('font-family', 'DM Sans, sans-serif')
      .attr('font-size', '11px')
      .text(metricMode === 'successRate' ? 'Pass Rate Scale' : 'Score Scale');

    legendGroup
      .append('rect')
      .attr('width', legendW)
      .attr('height', 10)
      .attr('rx', 3)
      .attr('fill', `url(#${gradId})`)
      .attr('stroke', '#cbd5e1')
      .attr('stroke-width', 1);

    const legendAxisScale = d3.scaleLinear().domain([0, 100]).range([0, legendW]);
    const ticks = [0, 50, 100];
    legendGroup
      .selectAll('.legend-tick')
      .data(ticks)
      .enter()
      .append('text')
      .attr('x', (t) => legendAxisScale(t))
      .attr('y', 23)
      .attr('text-anchor', (t) =>
        t === 0 ? 'start' : t === 100 ? 'end' : 'middle',
      )
      .attr('fill', '#64748b')
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-size', '10px')
      .text((t) => (metricMode === 'successRate' ? `${t}%` : `${t}`));
  }, [cells, metricMode, activeCategory, activeDifficulty, onSelectCell]);

  const focusedCell =
    hoveredCell ??
    cells.find(
      (c) => c.category === activeCategory && c.difficulty === activeDifficulty,
    ) ??
    null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Category × Difficulty Performance Matrix
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Aggregated across {records.length} evaluated{' '}
            {records.length === 1 ? 'task' : 'tasks'} · Click any cell to target that
            configuration
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMetricMode('successRate')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              metricMode === 'successRate'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pass Rate (%)
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('avgScore')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              metricMode === 'avgScore'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mean Judge Score
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          ref={svgRef}
          className="w-full h-auto min-w-[540px]"
          role="img"
          aria-label="D3 heatmap showing model success rates across visual task categories and difficulty levels"
        />
      </div>

      {/* Interactive Cell Detail Bar */}
      {focusedCell && (
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">
              {focusedCell.categoryLabel} · {focusedCell.difficultyLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {focusedCell.total === 0
                ? 'No evaluated runs yet'
                : `${focusedCell.passed} pass, ${focusedCell.partial} partial, ${focusedCell.failed} fail`}
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span>
              Mean Score:{' '}
              <strong className="text-slate-900">
                {focusedCell.avgScore !== null ? `${focusedCell.avgScore}/100` : '—'}
              </strong>
            </span>
            <span>
              Top Failure:{' '}
              <strong className="text-slate-900 font-sans">
                {focusedCell.topFailure}
              </strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
