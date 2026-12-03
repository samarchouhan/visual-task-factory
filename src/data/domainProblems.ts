import type { DomainProblemSpec, TaskCategory } from '../types.ts';

export const DOMAIN_PROBLEMS: DomainProblemSpec[] = [
  {
    id: 'fin_kpi_audit',
    name: 'Financial & Telemetry Chart Auditing',
    imageFamily: 'chart',
    defaultSubtype: 'bar',
    generationApproach: 'Programmatic Matplotlib/SVG -> 2× PNG',
    applicationSupported:
      'Automated executive report extraction, financial filing QA, and operational telemetry monitoring.',
    whyErrorsMatter:
      'Misreading a Y-axis tick, swapping adjacent bars, or miscalculating peak-to-trough differences leads to erroneous automated briefings and missed anomaly alerts.',
    visualChallenge:
      'Synthetic charts vary bar spacing, remove direct bar labels in challenging mode, and test exact value lookup, difference math, and threshold counting directly from pixel heights.',
  },
  {
    id: 'release_regression_charts',
    name: 'Release Comparison & Trend Analysis',
    imageFamily: 'chart',
    defaultSubtype: 'grouped_bar',
    generationApproach: 'Programmatic Multi-Series -> 2× PNG',
    applicationSupported:
      'CI/CD benchmark dashboards and A/B experiment visual readouts comparing baseline vs. candidate metrics.',
    whyErrorsMatter:
      'Confusing legend colors across grouped bars or overlooking series crossover points causes teams to ship regressions disguised as improvements.',
    visualChallenge:
      'Grouped bars and dual-line trajectories force the vision model to bind legend colors accurately across categories and compute cross-series gaps without text tables.',
  },
  {
    id: 'warehouse_inventory_qa',
    name: 'Warehouse & Inventory Object Counting',
    imageFamily: 'geometry',
    defaultSubtype: 'shape_count',
    generationApproach: 'Programmatic Spatial Matrix -> 2× PNG',
    applicationSupported:
      'Automated stock auditing, manufacturing part inspection, and retail shelf compliance verification.',
    whyErrorsMatter:
      'Off-by-one counting errors or attribute binding mistakes (e.g. confusing part shapes and color codes) trigger stockouts, mis-shipments, and QA failures.',
    visualChallenge:
      'Conjunction counting matrices pack randomized colored shapes at varying sizes so models cannot guess totals from priors and must bind shape + color simultaneously.',
  },
  {
    id: 'robotics_grid_navigation',
    name: 'Autonomous Grid & Layer Spatial QA',
    imageFamily: 'geometry',
    defaultSubtype: 'spatial_grid',
    generationApproach: 'Programmatic Coordinate Grid -> 2× PNG',
    applicationSupported:
      'Robotic pick-and-place verification, CAD layout inspection, and UI element occlusion testing.',
    whyErrorsMatter:
      'Inverting compass directions, row/column coordinates, or z-layer overlap order causes robotic manipulators or UI agents to target blocked or wrong items.',
    visualChallenge:
      'Coordinate grids and stacked occlusion plates test exact row/column localization, relative diagonal reasoning, and front-to-back depth ordering.',
  },
  {
    id: 'lab_safety_scene',
    name: 'Lab Bench & Equipment Inspection',
    imageFamily: 'scene',
    defaultSubtype: 'synthetic_scene',
    generationApproach: 'Vision-Synthesized SVG -> 2× PNG',
    applicationSupported:
      'Safety compliance auditing in wet labs, cleanrooms, and industrial workbenches using camera feeds.',
    whyErrorsMatter:
      'Hallucinating absent safety gear or miscounting glassware and reagents compromises automated lab safety checklists and incident reviews.',
    visualChallenge:
      'Pipeline A synthesizes novel multi-object workbench scenes on demand with verified object inventories, testing zero-shot scene parsing in blind Pipeline B.',
    defaultSceneTheme:
      'Laboratory workbench with colored chemical flasks and measuring cylinders',
  },
  {
    id: 'logistics_dock_scene',
    name: 'Logistics Rack & Facility Scene QA',
    imageFamily: 'scene',
    defaultSubtype: 'synthetic_scene',
    generationApproach: 'Vision-Synthesized SVG -> 2× PNG',
    applicationSupported:
      'Loading-dock monitoring, crate tracking, and facility hazard detection from visual snapshots.',
    whyErrorsMatter:
      'Missing blocked aisles, misreading crate labels, or miscounting pallets introduces costly fulfillment delays and workplace safety blind spots.',
    visualChallenge:
      'Synthesizes structured warehouse shelves, cones, and labeled containers with grounded visual facts so models are tested on open-world arrangement comprehension.',
    defaultSceneTheme:
      'Warehouse storage rack with numbered crates and safety cones',
  },
];

export function getDomainsForFamily(family: TaskCategory): DomainProblemSpec[] {
  return DOMAIN_PROBLEMS.filter((d) => d.imageFamily === family);
}
