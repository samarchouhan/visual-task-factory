import PptxGenJS from 'pptxgenjs';
import type { VisualTaskRecord } from '../types.ts';
import { DEFAULT_JUDGE_MODEL, PIPELINE_VISION_MODEL } from '../types.ts';

export interface PptxExportOptions {
  teamName: string;
  teamLeader: string;
  problemStatement: string;
  records: VisualTaskRecord[];
}

function addTemplateChrome(
  slide: PptxGenJS.Slide,
  pres: PptxGenJS,
  pageNumber: number,
) {
  // Top black header bar matching Innodata AI Hackathon template
  slide.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 0.54,
    fill: { color: '000000' },
    line: { color: '000000', width: 0 },
  });

  slide.addText(
    [
      { text: 'Innodata.', options: { bold: true, color: 'FFFFFF', fontSize: 13 } },
      { text: '  |  ', options: { color: '94A3B8', fontSize: 13 } },
      { text: 'H2S', options: { bold: true, color: 'E2E8F0', fontSize: 13 } },
    ],
    {
      x: 0.45,
      y: 0.1,
      w: 3.5,
      h: 0.34,
      fontFace: 'Plus Jakarta Sans',
    },
  );

  slide.addText('Innodata AI Hackathon', {
    x: 6.1,
    y: 0.1,
    w: 3.45,
    h: 0.34,
    align: 'right',
    fontFace: 'Plus Jakarta Sans',
    fontSize: 13,
    bold: true,
    color: 'FFFFFF',
  });

  // Bottom blue-to-orange multi-segment gradient strip matching template footer
  const segments = ['2563EB', '4F6EC9', '7A78A8', 'A98080', 'D48858', 'E88B38'];
  const segW = 10 / segments.length;
  segments.forEach((hex, idx) => {
    slide.addShape(pres.ShapeType.rect, {
      x: idx * segW,
      y: 5.44,
      w: segW + 0.02,
      h: 0.19,
      fill: { color: hex },
      line: { color: hex, width: 0 },
    });
  });

  slide.addText(`Slide ${pageNumber}`, {
    x: 8.8,
    y: 5.15,
    w: 0.85,
    h: 0.24,
    align: 'right',
    fontFace: 'DM Sans',
    fontSize: 9,
    color: '64748B',
  });
}

function addBottomGradientBar(slide: PptxGenJS.Slide, pres: PptxGenJS) {
  const segments = ['2563EB', '4F6EC9', '7A78A8', 'A98080', 'D48858', 'E88B38'];
  const segW = 10 / segments.length;
  segments.forEach((hex, idx) => {
    slide.addShape(pres.ShapeType.rect, {
      x: idx * segW,
      y: 5.44,
      w: segW + 0.02,
      h: 0.19,
      fill: { color: hex },
      line: { color: hex, width: 0 },
    });
  });
}

export async function exportInnodataPptx({
  teamName,
  teamLeader,
  problemStatement,
  records,
}: PptxExportOptions): Promise<void> {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.title = 'Visual Task Factory — Innodata AI Hackathon Submission';
  pres.author = teamLeader || 'Visual Task Factory Team';

  const total = records.length;
  const passed = records.filter((r) => r.evaluation.verdict === 'correct').length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  const avgScore =
    total > 0
      ? Math.round(records.reduce((acc, r) => acc + r.evaluation.score, 0) / total)
      : 0;

  // =========================================================================
  // SLIDE 1: Cover Slide (Innodata AI Hackathon)
  // =========================================================================
  const s1 = pres.addSlide();
  s1.background = { color: 'FFFFFF' };
  s1.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 2.95,
    fill: { color: '071B34' },
    line: { color: '071B34', width: 0 },
  });
  // Warm accent glow block on right half of hero banner
  s1.addShape(pres.ShapeType.rect, {
    x: 6.4,
    y: 0,
    w: 3.6,
    h: 2.95,
    fill: { color: '5C3A1E', transparency: 35 },
    line: { color: '5C3A1E', width: 0 },
  });
  // Geometric lattice nodes accent on left
  [
    { x: 0.35, y: 0.55 },
    { x: 1.45, y: 1.05 },
    { x: 0.45, y: 1.85 },
    { x: 1.55, y: 2.25 },
  ].forEach((pt) => {
    s1.addShape(pres.ShapeType.ellipse, {
      x: pt.x,
      y: pt.y,
      w: 0.34,
      h: 0.34,
      fill: { color: '2563EB' },
      line: { color: 'F97316', width: 1.5 },
    });
  });

  s1.addText(
    [
      { text: 'Innodata.', options: { bold: true, color: 'FFFFFF', fontSize: 14 } },
      { text: '  |  ', options: { color: '94A3B8', fontSize: 14 } },
      { text: 'H2S', options: { bold: true, color: 'E2E8F0', fontSize: 14 } },
    ],
    { x: 2.25, y: 0.38, w: 5.5, h: 0.35, fontFace: 'Plus Jakarta Sans' },
  );

  s1.addText('Innodata\nAI Hackathon', {
    x: 2.25,
    y: 0.85,
    w: 5.8,
    h: 1.15,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 30,
    bold: true,
    color: 'FFFFFF',
    lineSpacingMultiple: 1.1,
  });

  s1.addText(
    [
      { text: 'Build the ', options: { color: 'F8FAFC', fontSize: 14 } },
      { text: 'engines', options: { color: 'F97316', bold: true, fontSize: 14 } },
      { text: ' that benchmark the ', options: { color: 'F8FAFC', fontSize: 14 } },
      { text: 'future of AI.', options: { color: 'F97316', bold: true, fontSize: 14 } },
    ],
    { x: 2.25, y: 2.25, w: 6.8, h: 0.4, fontFace: 'DM Sans' },
  );

  s1.addText(
    [
      { text: 'Team Name :  ', options: { bold: true, color: '0F172A' } },
      { text: teamName || 'Visual Task Factory', options: { color: '1E293B' } },
    ],
    { x: 0.55, y: 3.3, w: 8.9, h: 0.42, fontFace: 'Plus Jakarta Sans', fontSize: 16 },
  );

  s1.addText(
    [
      { text: 'Team Leader Name :  ', options: { bold: true, color: '0F172A' } },
      { text: teamLeader || 'Samar Chouhan', options: { color: '1E293B' } },
    ],
    { x: 0.55, y: 3.85, w: 8.9, h: 0.42, fontFace: 'Plus Jakarta Sans', fontSize: 16 },
  );

  s1.addText(
    [
      { text: 'Problem Statement :  ', options: { bold: true, color: '0F172A' } },
      { text: problemStatement, options: { color: '334155' } },
    ],
    { x: 0.55, y: 4.4, w: 8.9, h: 0.85, fontFace: 'Plus Jakarta Sans', fontSize: 14.5 },
  );
  addBottomGradientBar(s1, pres);

  // =========================================================================
  // SLIDE 2: Brief about the Idea
  // =========================================================================
  const s2 = pres.addSlide();
  s2.background = { color: 'FFFFFF' };
  addTemplateChrome(s2, pres, 2);

  s2.addText('Brief about the Idea:', {
    x: 0.55,
    y: 0.85,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 20,
    bold: true,
    color: '0F172A',
  });

  s2.addText(
    'Build an automated dual-pipeline multimodal benchmark that generates synthetic visual tasks (data charts, geometric spatial grids, and AI-synthesized scenes), pairs them with independently verified reference answers, and evaluates AI vision models without data leakage.',
    {
      x: 0.55,
      y: 1.5,
      w: 8.9,
      h: 1.35,
      fontFace: 'DM Sans',
      fontSize: 16,
      color: '1E293B',
      lineSpacingMultiple: 1.35,
    },
  );

  const pillars = [
    {
      title: 'Pipeline A · Task & Truth Factory',
      body: `Generates deterministic PNG charts/grids and vision-synthesized scenes (${PIPELINE_VISION_MODEL}) with verified ground truth and visual questions.`,
    },
    {
      title: 'Pipeline B · Blind Model Isolation',
      body: `Evaluates the exact same vision model (${PIPELINE_VISION_MODEL}) using strictly the PNG image and shared question—ground truth is withheld.`,
    },
    {
      title: 'Separate Comparative Judge',
      body: `Routes answers to a distinct judge model (${DEFAULT_JUDGE_MODEL}) for calibrated scoring, numeric delta checks, and failure-mode taxonomy.`,
    },
  ];
  pillars.forEach((p, i) => {
    const x = 0.55 + i * 3.05;
    s2.addShape(pres.ShapeType.rect, {
      x,
      y: 3.1,
      w: 2.85,
      h: 1.95,
      fill: { color: 'F8FAFC' },
      line: { color: 'CBD5E1', width: 1 },
    });
    s2.addText(p.title, {
      x: x + 0.16,
      y: 3.25,
      w: 2.53,
      h: 0.45,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 12.5,
      bold: true,
      color: '0F172A',
    });
    s2.addText(p.body, {
      x: x + 0.16,
      y: 3.78,
      w: 2.53,
      h: 1.15,
      fontFace: 'DM Sans',
      fontSize: 11,
      color: '475569',
      lineSpacingMultiple: 1.25,
    });
  });

  // =========================================================================
  // SLIDE 3: Opportunity
  // =========================================================================
  const s3 = pres.addSlide();
  s3.background = { color: 'FFFFFF' };
  addTemplateChrome(s3, pres, 3);

  s3.addText('Opportunity should be able to explain the following:', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  const oppPoints = [
    {
      label: 'How different is it from existing benchmarks?',
      detail:
        'Static datasets (VQA, ChartQA) suffer from training-set contamination and human labeling cost. Visual Task Factory generates fresh, seed-verified stimuli dynamically at runtime.',
    },
    {
      label: 'How does it solve the multimodal reliability problem?',
      detail:
        'Separates generation (Pipeline A) from blind perception (Pipeline B) on the same vision model, exposing whether a model truly reads pixels vs. hallucinating priors.',
    },
    {
      label: 'Unique Selling Proposition (USP)',
      detail:
        'Same-model visual consistency testing paired with an independent cross-model judge (`gemini-decision-1`) to eliminate self-grading bias and prevent test data leakage.',
    },
    {
      label: 'Scalable Regression & Failure Discovery',
      detail:
        'Dynamically surfaces exact failure classes (Counting Error, Axis Misread, Spatial Inversion) across difficulty levels via interactive D3 heatmaps.',
    },
  ];

  oppPoints.forEach((pt, idx) => {
    const y = 1.42 + idx * 0.92;
    s3.addShape(pres.ShapeType.ellipse, {
      x: 0.6,
      y: y + 0.08,
      w: 0.1,
      h: 0.1,
      fill: { color: '2563EB' },
      line: { color: '2563EB', width: 0 },
    });
    s3.addText(pt.label, {
      x: 0.85,
      y,
      w: 8.5,
      h: 0.28,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 13.5,
      bold: true,
      color: '0F172A',
    });
    s3.addText(pt.detail, {
      x: 0.85,
      y: y + 0.28,
      w: 8.5,
      h: 0.5,
      fontFace: 'DM Sans',
      fontSize: 11.5,
      color: '475569',
    });
  });

  // =========================================================================
  // SLIDE 4: List of features offered by the solution
  // =========================================================================
  const s4 = pres.addSlide();
  s4.background = { color: 'FFFFFF' };
  addTemplateChrome(s4, pres, 4);

  s4.addText('List of features offered by the solution', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  const features = [
    {
      tag: '01 · Charts',
      title: 'Deterministic Chart Factory',
      desc: 'Single-bar, grouped Q1/Q2, and multi-series line charts rasterized to 2x PNG with exact numeric ground truth.',
    },
    {
      tag: '02 · Geometry',
      title: 'Spatial & Occlusion Grids',
      desc: 'Shape-color conjunction matrices, 4×4/5×5 compass grids, and z-layer depth occlusion puzzles.',
    },
    {
      tag: '03 · Vision Scenes',
      title: 'AI-Synthesized Visual Scenes',
      desc: `Vector scenes created by ${PIPELINE_VISION_MODEL}, normalized and rasterized to PNG for blind QA.`,
    },
    {
      tag: '04 · Isolation',
      title: 'Strict Blind Pipeline B',
      desc: 'Strips source JSON and ground truth—passing only pixels and the shared question to the vision solver.',
    },
    {
      tag: '05 · Analytics',
      title: 'D3 Heatmap & Failure Ledger',
      desc: 'Aggregates pass rates across Category × Complexity, computes numeric deltas, and exports CSV reports.',
    },
    {
      tag: '06 · Portability',
      title: 'Python SDK & Deck Export',
      desc: 'One-click downloadable Python package (`google-genai`, Matplotlib, Pillow) plus PPTX/PDF slide export.',
    },
  ];

  features.forEach((f, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.55 + col * 3.05;
    const y = 1.45 + row * 1.82;
    s4.addShape(pres.ShapeType.rect, {
      x,
      y,
      w: 2.85,
      h: 1.62,
      fill: { color: 'F8FAFC' },
      line: { color: 'CBD5E1', width: 1 },
    });
    s4.addText(f.tag, {
      x: x + 0.15,
      y: y + 0.12,
      w: 2.55,
      h: 0.24,
      fontFace: 'JetBrains Mono',
      fontSize: 10,
      bold: true,
      color: '2563EB',
    });
    s4.addText(f.title, {
      x: x + 0.15,
      y: y + 0.38,
      w: 2.55,
      h: 0.34,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 12.5,
      bold: true,
      color: '0F172A',
    });
    s4.addText(f.desc, {
      x: x + 0.15,
      y: y + 0.76,
      w: 2.55,
      h: 0.78,
      fontFace: 'DM Sans',
      fontSize: 10.5,
      color: '475569',
    });
  });

  // =========================================================================
  // SLIDE 5: Process flow diagram or Use-case diagram
  // =========================================================================
  const s5 = pres.addSlide();
  s5.background = { color: 'FFFFFF' };
  addTemplateChrome(s5, pres, 5);

  s5.addText('Process flow diagram or Use-case diagram', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  s5.addText(
    'End-to-end execution flow from task specification to isolated blind inference and cross-model comparative grading:',
    {
      x: 0.55,
      y: 1.32,
      w: 8.9,
      h: 0.35,
      fontFace: 'DM Sans',
      fontSize: 13,
      color: '475569',
    },
  );

  const flowSteps = [
    {
      step: '1. Configure Task',
      sub: 'Chart / Geometry / Scene\nStandard or Challenging',
      color: 'EFF6FF',
      border: '2563EB',
    },
    {
      step: '2. Pipeline A',
      sub: `${PIPELINE_VISION_MODEL} or\nDeterministic PNG + Truth`,
      color: 'F8FAFC',
      border: '94A3B8',
    },
    {
      step: '3. Pipeline B',
      sub: `Same ${PIPELINE_VISION_MODEL}\nSees PNG + Question Only`,
      color: 'F8FAFC',
      border: '94A3B8',
    },
    {
      step: '4. Judge Model',
      sub: `Distinct ${DEFAULT_JUDGE_MODEL}\nVerdict, Score & Delta`,
      color: 'ECFDF5',
      border: '16A34A',
    },
  ];

  flowSteps.forEach((st, idx) => {
    const x = 0.55 + idx * 2.32;
    s5.addShape(pres.ShapeType.rect, {
      x,
      y: 2.05,
      w: 2.0,
      h: 1.55,
      fill: { color: st.color },
      line: { color: st.border, width: 1.5 },
    });
    s5.addText(st.step, {
      x: x + 0.1,
      y: 2.22,
      w: 1.8,
      h: 0.38,
      align: 'center',
      fontFace: 'Plus Jakarta Sans',
      fontSize: 12.5,
      bold: true,
      color: '0F172A',
    });
    s5.addText(st.sub, {
      x: x + 0.1,
      y: 2.7,
      w: 1.8,
      h: 0.72,
      align: 'center',
      fontFace: 'DM Sans',
      fontSize: 10.5,
      color: '334155',
    });
    if (idx < flowSteps.length - 1) {
      s5.addText('→', {
        x: x + 2.01,
        y: 2.6,
        w: 0.3,
        h: 0.4,
        align: 'center',
        fontSize: 18,
        bold: true,
        color: '64748B',
      });
    }
  });

  s5.addShape(pres.ShapeType.rect, {
    x: 0.55,
    y: 3.95,
    w: 8.9,
    h: 1.05,
    fill: { color: 'F8FAFC' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s5.addText(
    `Live Session Telemetry Snapshot:  ${total} Tasks Evaluated   ·   ${passRate}% Verified Pass Rate   ·   ${avgScore}/100 Mean Judge Score`,
    {
      x: 0.75,
      y: 4.25,
      w: 8.5,
      h: 0.45,
      align: 'center',
      fontFace: 'JetBrains Mono',
      fontSize: 12,
      bold: true,
      color: '0F172A',
    },
  );

  // =========================================================================
  // SLIDE 6: Wireframes / Mock diagrams of the proposed solution
  // =========================================================================
  const s6 = pres.addSlide();
  s6.background = { color: 'FFFFFF' };
  addTemplateChrome(s6, pres, 6);

  s6.addText('Wireframes / Mock diagrams of the proposed solution', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  // Wireframe Frame simulating the actual Workbench + D3 Heatmap UI
  s6.addShape(pres.ShapeType.rect, {
    x: 0.55,
    y: 1.4,
    w: 8.9,
    h: 3.7,
    fill: { color: 'F8FAFC' },
    line: { color: '94A3B8', width: 1.2 },
  });
  // Simulated top bar
  s6.addShape(pres.ShapeType.rect, {
    x: 0.55,
    y: 1.4,
    w: 8.9,
    h: 0.42,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s6.addText(
    'Visual Task Factory     |     Workbench   ·   Benchmark Ledger   ·   Slide Pack   ·   Python Export     |     [Run Batch Suite]',
    {
      x: 0.7,
      y: 1.47,
      w: 8.6,
      h: 0.28,
      fontFace: 'DM Sans',
      fontSize: 10,
      bold: true,
      color: '0F172A',
    },
  );
  // Left config rail
  s6.addShape(pres.ShapeType.rect, {
    x: 0.72,
    y: 1.98,
    w: 2.15,
    h: 2.95,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s6.addText(
    'Task Config Rail\n\n• Family: Charts / Geo / Scene\n• Subtype & Theme\n• Complexity Toggle\n• [Generate & Evaluate]',
    {
      x: 0.85,
      y: 2.1,
      w: 1.9,
      h: 2.6,
      fontFace: 'DM Sans',
      fontSize: 10.5,
      color: '334155',
    },
  );
  // Right stimulus + comparison + D3 heatmap
  s6.addShape(pres.ShapeType.rect, {
    x: 3.05,
    y: 1.98,
    w: 3.05,
    h: 1.75,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s6.addText('2× PNG Stimulus Canvas\n+ Shared Visual Question', {
    x: 3.15,
    y: 2.45,
    w: 2.85,
    h: 0.8,
    align: 'center',
    fontFace: 'DM Sans',
    fontSize: 11,
    bold: true,
    color: '334155',
  });
  s6.addShape(pres.ShapeType.rect, {
    x: 6.25,
    y: 1.98,
    w: 3.02,
    h: 1.75,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s6.addText('Pipeline A Truth vs. Pipeline B Blind\n+ Separate Judge Verdict & Score', {
    x: 6.35,
    y: 2.45,
    w: 2.82,
    h: 0.8,
    align: 'center',
    fontFace: 'DM Sans',
    fontSize: 11,
    bold: true,
    color: '334155',
  });
  s6.addShape(pres.ShapeType.rect, {
    x: 3.05,
    y: 3.88,
    w: 6.22,
    h: 1.05,
    fill: { color: 'FFFFFF' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s6.addText('Interactive D3.js Performance Heatmap (Category × Complexity Pass Rate Matrix)', {
    x: 3.2,
    y: 4.22,
    w: 5.9,
    h: 0.4,
    align: 'center',
    fontFace: 'DM Sans',
    fontSize: 11,
    bold: true,
    color: '2563EB',
  });

  // =========================================================================
  // SLIDE 7: Architecture diagram of the proposed solution (Native Vector Diagram)
  // =========================================================================
  const s7 = pres.addSlide();
  s7.background = { color: 'FFFFFF' };
  addTemplateChrome(s7, pres, 7);

  s7.addText('Architecture diagram of the proposed solution', {
    x: 0.5,
    y: 0.72,
    w: 9.0,
    h: 0.4,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 18,
    bold: true,
    color: '0F172A',
  });

  // Layer 1: Client & Presentation Layer
  s7.addShape(pres.ShapeType.rect, {
    x: 0.5,
    y: 1.2,
    w: 9.0,
    h: 0.82,
    fill: { color: 'EFF6FF' },
    line: { color: '93C5FD', width: 1 },
  });
  s7.addText('1. CLIENT & ANALYTICS LAYER (React 19 · TypeScript · D3.js · PptxGenJS)', {
    x: 0.65,
    y: 1.25,
    w: 8.7,
    h: 0.22,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: '1D4ED8',
  });
  const uiNodes = [
    'Conversational Studio',
    'D3 Performance Heatmap',
    'Innodata PPTX & PDF Deck',
    'Python SDK (.zip) Export',
  ];
  uiNodes.forEach((label, idx) => {
    const nx = 0.65 + idx * 2.2;
    s7.addShape(pres.ShapeType.roundRect, {
      x: nx,
      y: 1.5,
      w: 2.08,
      h: 0.42,
      fill: { color: 'FFFFFF' },
      line: { color: 'BFDBFE', width: 1 },
      rectRadius: 0.08,
    });
    s7.addText(label, {
      x: nx + 0.05,
      y: 1.54,
      w: 1.98,
      h: 0.34,
      align: 'center',
      valign: 'middle',
      fontFace: 'DM Sans',
      fontSize: 9.5,
      bold: true,
      color: '0F172A',
    });
  });

  // Down arrow Layer 1 -> Layer 2
  s7.addText('↓  Task Params (Family, Domain, Complexity)', {
    x: 0.5,
    y: 2.03,
    w: 9.0,
    h: 0.24,
    align: 'center',
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    color: '475569',
  });

  // Layer 2: Orchestration & Pixel Isolation Layer
  s7.addShape(pres.ShapeType.rect, {
    x: 0.5,
    y: 2.28,
    w: 9.0,
    h: 0.72,
    fill: { color: 'F8FAFC' },
    line: { color: 'CBD5E1', width: 1 },
  });
  s7.addText('2. ORCHESTRATION & ISOLATION GATEWAY (Node/Express Proxy · Python CLI · Key Isolation)', {
    x: 0.65,
    y: 2.33,
    w: 8.7,
    h: 0.22,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: '334155',
  });
  s7.addText(
    'Server Proxy (/api/pipeline/* + Exponential Backoff)   ⇄   2× DPI Canvas PNG Rasterizer (Strips DOM & Truth JSON)',
    {
      x: 0.65,
      y: 2.58,
      w: 8.7,
      h: 0.34,
      align: 'center',
      valign: 'middle',
      fontFace: 'DM Sans',
      fontSize: 10,
      bold: true,
      color: '0F172A',
    },
  );

  // Down arrow Layer 2 -> Layer 3
  s7.addText('↓  Dual-Pipeline Execution (Strict Context Separation)', {
    x: 0.5,
    y: 3.01,
    w: 9.0,
    h: 0.24,
    align: 'center',
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    color: '475569',
  });

  // Layer 3: Dual-Pipeline Model Core (Pipeline A -> Pipeline B)
  s7.addShape(pres.ShapeType.rect, {
    x: 0.5,
    y: 3.26,
    w: 4.15,
    h: 0.96,
    fill: { color: 'FFF7ED' },
    line: { color: 'FB923C', width: 1.2 },
  });
  s7.addText(`3A. PIPELINE A · TASK FACTORY (${PIPELINE_VISION_MODEL})`, {
    x: 0.64,
    y: 3.32,
    w: 3.88,
    h: 0.24,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: 'C2410C',
  });
  s7.addText(
    '• Programmatic Charts & Spatial Grids + AI Vector Scenes\n• Outputs: 2× PNG Stimulus, Shared Question & Verified Truth',
    {
      x: 0.64,
      y: 3.58,
      w: 3.88,
      h: 0.56,
      fontFace: 'DM Sans',
      fontSize: 9.5,
      color: '1E293B',
      lineSpacingMultiple: 1.2,
    },
  );

  // Arrow Pipeline A -> Pipeline B
  s7.addText('→\nPNG + Q\nOnly', {
    x: 4.67,
    y: 3.36,
    w: 0.66,
    h: 0.76,
    align: 'center',
    valign: 'middle',
    fontFace: 'JetBrains Mono',
    fontSize: 8,
    bold: true,
    color: '2563EB',
  });

  s7.addShape(pres.ShapeType.rect, {
    x: 5.35,
    y: 3.26,
    w: 4.15,
    h: 0.96,
    fill: { color: 'EFF6FF' },
    line: { color: '3B82F6', width: 1.2 },
  });
  s7.addText(`3B. PIPELINE B · BLIND SOLVER (${PIPELINE_VISION_MODEL})`, {
    x: 5.49,
    y: 3.32,
    w: 3.88,
    h: 0.24,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: '1D4ED8',
  });
  s7.addText(
    '• Same Vision Model inspects rasterized pixels blindly\n• Outputs: Independent Answer & Visual Observation Trace',
    {
      x: 5.49,
      y: 3.58,
      w: 3.88,
      h: 0.56,
      fontFace: 'DM Sans',
      fontSize: 9.5,
      color: '1E293B',
      lineSpacingMultiple: 1.2,
    },
  );

  // Down arrows Layer 3 -> Layer 4
  s7.addText('↓  Verified Ground Truth + Blind Model Output', {
    x: 0.5,
    y: 4.23,
    w: 9.0,
    h: 0.22,
    align: 'center',
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    color: '475569',
  });

  // Layer 4: Independent Comparative Judge & Artifact Store
  s7.addShape(pres.ShapeType.rect, {
    x: 0.5,
    y: 4.46,
    w: 5.75,
    h: 0.74,
    fill: { color: 'ECFDF5' },
    line: { color: '22C55E', width: 1.2 },
  });
  s7.addText(`4. INDEPENDENT JUDGE (${DEFAULT_JUDGE_MODEL} · v1beta Decisions API)`, {
    x: 0.65,
    y: 4.52,
    w: 5.45,
    h: 0.22,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: '15803D',
  });
  s7.addText(
    'Calibrated Verdict (Correct/Partial/Fail) · 0–100 Rubric Score · Numeric Delta · Failure Taxonomy',
    {
      x: 0.65,
      y: 4.78,
      w: 5.45,
      h: 0.34,
      fontFace: 'DM Sans',
      fontSize: 9.5,
      color: '0F172A',
    },
  );

  s7.addShape(pres.ShapeType.rect, {
    x: 6.4,
    y: 4.46,
    w: 3.1,
    h: 0.74,
    fill: { color: 'F8FAFC' },
    line: { color: '94A3B8', width: 1 },
  });
  s7.addText('5. EVALUATION LEDGER & STORE', {
    x: 6.55,
    y: 4.52,
    w: 2.8,
    h: 0.22,
    fontFace: 'JetBrains Mono',
    fontSize: 8.5,
    bold: true,
    color: '334155',
  });
  s7.addText('JSON Specs · CSV Logs · Heatmap', {
    x: 6.55,
    y: 4.78,
    w: 2.8,
    h: 0.34,
    fontFace: 'DM Sans',
    fontSize: 9.5,
    color: '0F172A',
  });

  // =========================================================================
  // SLIDE 8: Technologies to be used in the solution
  // =========================================================================
  const s8 = pres.addSlide();
  s8.background = { color: 'FFFFFF' };
  addTemplateChrome(s8, pres, 8);

  s8.addText('Technologies to be used in the solution:', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  const techGroups = [
    {
      head: 'Python Pipeline SDK (Exportable)',
      items: [
        '• Python 3.10+ & google-genai official SDK',
        '• Matplotlib & Pillow for deterministic PNG stimuli',
        '• Pydantic v2 for schema-enforced evaluation outputs',
        '• pytest-ready benchmark regression runner',
      ],
    },
    {
      head: 'Multimodal AI & Evaluation Models',
      items: [
        `• Vision Generation & Blind QA: ${PIPELINE_VISION_MODEL}`,
        `• Independent Comparative Judge: ${DEFAULT_JUDGE_MODEL}`,
        '• Strict context isolation between Pipeline A & B',
        '• Automated exponential backoff & fault recovery',
      ],
    },
    {
      head: 'Interactive Web Workbench & Visualization',
      items: [
        '• React 19, TypeScript & Tailwind CSS v4',
        '• Node.js + Express backend API proxy',
        '• D3.js Category × Complexity performance heatmap',
        '• PptxGenJS (.pptx) & landscape PDF slide export',
      ],
    },
    {
      head: 'Data & Reporting Formats',
      items: [
        '• 2× High-DPI PNG rasterized visual stimuli',
        '• Structured JSON ground truth specifications',
        '• CSV / JSON evaluation ledger exports',
        '• Bundled .zip Python project archive',
      ],
    },
  ];

  techGroups.forEach((tg, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 0.55 + col * 4.55;
    const y = 1.45 + row * 1.85;
    s8.addShape(pres.ShapeType.rect, {
      x,
      y,
      w: 4.35,
      h: 1.68,
      fill: { color: 'F8FAFC' },
      line: { color: 'CBD5E1', width: 1 },
    });
    s8.addText(tg.head, {
      x: x + 0.18,
      y: y + 0.14,
      w: 3.98,
      h: 0.34,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 13,
      bold: true,
      color: '0F172A',
    });
    s8.addText(tg.items.join('\n'), {
      x: x + 0.18,
      y: y + 0.52,
      w: 3.98,
      h: 1.06,
      fontFace: 'DM Sans',
      fontSize: 11,
      color: '334155',
      lineSpacingMultiple: 1.25,
    });
  });

  // =========================================================================
  // SLIDE 9: Estimated implementation cost
  // =========================================================================
  const s9 = pres.addSlide();
  s9.background = { color: 'FFFFFF' };
  addTemplateChrome(s9, pres, 9);

  s9.addText('Estimated implementation cost (optional):', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  s9.addText(
    'Ultra-low execution cost achieved by pairing deterministic local PNG generation with lightweight flash-lite vision inference and zero-output-token calibrated rubric grading:',
    {
      x: 0.55,
      y: 1.38,
      w: 8.9,
      h: 0.55,
      fontFace: 'DM Sans',
      fontSize: 14,
      color: '334155',
    },
  );

  const costRows = [
    {
      item: 'Programmatic Chart & Geometry Generation',
      cost: '$0.00 / task',
      note: 'Generated locally via Matplotlib / Pillow / Canvas SVG-to-PNG with zero API tokens.',
    },
    {
      item: `Blind Vision Inference (${PIPELINE_VISION_MODEL})`,
      cost: 'Low-cost tier',
      note: 'Single multimodal request per visual task using compact flash-lite tokens.',
    },
    {
      item: `Comparative Evaluation (${DEFAULT_JUDGE_MODEL})`,
      cost: 'Zero output tokens',
      note: 'Calibrated Decisions API scoring returns probabilities without verbose text overhead.',
    },
    {
      item: 'Hosting & Open-Source Tooling',
      cost: 'Minimal / Open Source',
      note: 'Runs on lightweight Node/Python containers with localStorage or JSON artifact logs.',
    },
  ];

  costRows.forEach((cr, idx) => {
    const y = 2.12 + idx * 0.76;
    s9.addShape(pres.ShapeType.rect, {
      x: 0.55,
      y,
      w: 8.9,
      h: 0.64,
      fill: { color: idx % 2 === 0 ? 'F8FAFC' : 'FFFFFF' },
      line: { color: 'CBD5E1', width: 1 },
    });
    s9.addText(cr.item, {
      x: 0.72,
      y: y + 0.08,
      w: 3.4,
      h: 0.48,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 11.5,
      bold: true,
      color: '0F172A',
      valign: 'middle',
    });
    s9.addText(cr.cost, {
      x: 4.2,
      y: y + 0.08,
      w: 1.65,
      h: 0.48,
      fontFace: 'JetBrains Mono',
      fontSize: 11,
      bold: true,
      color: '16A34A',
      valign: 'middle',
    });
    s9.addText(cr.note, {
      x: 5.95,
      y: y + 0.08,
      w: 3.35,
      h: 0.48,
      fontFace: 'DM Sans',
      fontSize: 10.5,
      color: '475569',
      valign: 'middle',
    });
  });

  // =========================================================================
  // SLIDE 10: Add as per the requirements of the hackathon
  // =========================================================================
  const s10 = pres.addSlide();
  s10.background = { color: 'FFFFFF' };
  addTemplateChrome(s10, pres, 10);

  s10.addText('Add as per the requirements of the hackathon:', {
    x: 0.55,
    y: 0.82,
    w: 8.9,
    h: 0.45,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 19,
    bold: true,
    color: '0F172A',
  });

  const deliverables = [
    {
      title: '1. Runnable Source Code & Docker',
      desc: 'Full-stack React/Express archive + Python SDK (.zip) with multi-provider adapters, `.env.example`, and `Dockerfile` for repeatable runs.',
    },
    {
      title: '2. Five-Variant Sample Task Outputs',
      desc: '5 substantively distinct task rules (Bar Peak, Grouped Delta, Line Slope, Spatial Grid, Z-Occlusion + Scenes) with 2× PNGs & JSON specs.',
    },
    {
      title: '3. Validation Evidence & Mutation Tests',
      desc: 'Automated `pytest` & live Judge mutation suites proving Oracle pass (1.0) vs. injected fault detection, plus CSV/JSON validation logs.',
    },
    {
      title: '4–5. Technical Docs & Walkthrough Demo',
      desc: 'Included `TECHNICAL_EXPLANATION.md`, `.pptx` / PDF deck, and the recorded `walkthrough_demo.mp4` end-to-end demo.',
    },
  ];

  deliverables.forEach((d, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 0.55 + col * 4.55;
    const y = 1.55 + row * 1.75;
    s10.addShape(pres.ShapeType.rect, {
      x,
      y,
      w: 4.35,
      h: 1.52,
      fill: { color: 'F8FAFC' },
      line: { color: 'CBD5E1', width: 1 },
    });
    s10.addText(d.title, {
      x: x + 0.18,
      y: y + 0.18,
      w: 3.98,
      h: 0.34,
      fontFace: 'Plus Jakarta Sans',
      fontSize: 13.5,
      bold: true,
      color: '0F172A',
    });
    s10.addText(d.desc, {
      x: x + 0.18,
      y: y + 0.58,
      w: 3.98,
      h: 0.82,
      fontFace: 'DM Sans',
      fontSize: 11.2,
      color: '475569',
      lineSpacingMultiple: 1.25,
    });
  });

  // =========================================================================
  // SLIDE 11: Closing Thank You Slide (Innodata AI Hackathon)
  // =========================================================================
  const s11 = pres.addSlide();
  s11.background = { color: '071B34' };
  s11.addShape(pres.ShapeType.rect, {
    x: 5.5,
    y: 0,
    w: 4.5,
    h: 5.44,
    fill: { color: '3F2918', transparency: 40 },
    line: { color: '3F2918', width: 0 },
  });

  s11.addText(
    [
      { text: 'Innodata.', options: { bold: true, color: 'FFFFFF', fontSize: 15 } },
      { text: '  |  ', options: { color: '94A3B8', fontSize: 15 } },
      { text: 'H2S', options: { bold: true, color: 'E2E8F0', fontSize: 15 } },
    ],
    { x: 0.85, y: 0.65, w: 5.0, h: 0.38, fontFace: 'Plus Jakarta Sans' },
  );

  s11.addText('Innodata\nAI Hackathon', {
    x: 0.85,
    y: 1.25,
    w: 5.5,
    h: 1.35,
    fontFace: 'Plus Jakarta Sans',
    fontSize: 34,
    bold: true,
    color: 'FFFFFF',
    lineSpacingMultiple: 1.1,
  });

  s11.addText(
    [
      { text: 'Build the ', options: { color: 'F8FAFC', fontSize: 15 } },
      { text: 'engines', options: { color: 'F97316', bold: true, fontSize: 15 } },
      { text: ' that\nbenchmark the ', options: { color: 'F8FAFC', fontSize: 15 } },
      { text: 'future of AI.', options: { color: 'F97316', bold: true, fontSize: 15 } },
    ],
    { x: 0.85, y: 2.75, w: 5.2, h: 0.8, fontFace: 'DM Sans' },
  );

  s11.addShape(pres.ShapeType.roundRect, {
    x: 0.85,
    y: 3.85,
    w: 3.1,
    h: 0.88,
    fill: { color: '071B34', transparency: 30 },
    line: { color: 'FFFFFF', width: 2 },
    rectRadius: 0.44,
  });
  s11.addText('Thank you', {
    x: 0.85,
    y: 3.92,
    w: 3.1,
    h: 0.74,
    align: 'center',
    valign: 'middle',
    fontFace: 'Plus Jakarta Sans',
    fontSize: 22,
    bold: false,
    color: 'FFFFFF',
  });

  addBottomGradientBar(s11, pres);

  await pres.writeFile({
    fileName: 'Visual_Task_Factory_Innodata_Hackathon.pptx',
  });
}
