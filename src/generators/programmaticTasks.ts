import type { ChartSubtype, DifficultyLevel, GeometrySubtype, GroundTruthSpec } from '../types.ts';

export interface GeneratedProgrammaticTask {
  title: string;
  subtype: string;
  svgMarkup: string;
  imageDataUrl: string;
  question: string;
  groundTruth: GroundTruthSpec;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeSvgForXml(svgMarkup: string, width: number, height: number): string {
  const escaped = svgMarkup
    .trim()
    .replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(escaped, 'image/svg+xml');
  const hasXmlError = xmlDoc.querySelector('parsererror') !== null;

  let svgEl: Element | null = null;
  if (!hasXmlError && xmlDoc.documentElement?.nodeName.toLowerCase() === 'svg') {
    svgEl = xmlDoc.documentElement;
  } else {
    // Recover HTML-style unclosed tags (e.g. from LLM SVG output) via HTML parser
    const htmlDoc = parser.parseFromString(escaped, 'text/html');
    svgEl = htmlDoc.querySelector('svg');
  }

  if (!svgEl) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#f8fafc"/><text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#334155" font-family="sans-serif" font-size="16">Visual scene fallback</text></svg>`;
  }

  svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!svgEl.getAttribute('viewBox')) {
    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  svgEl.setAttribute('width', String(width));
  svgEl.setAttribute('height', String(height));

  return new XMLSerializer().serializeToString(svgEl);
}

function svgToBase64DataUrl(svgXml: string): string {
  const bytes = new TextEncoder().encode(svgXml);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

function drawImgToPng(img: HTMLImageElement, width: number, height: number): string {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

export async function svgToPngDataUrl(svgMarkup: string, width = 800, height = 520): Promise<string> {
  const normalizedXml = normalizeSvgForXml(svgMarkup, width, height);

  // Attempt 1: Base64 data URI
  try {
    const img = await loadImage(svgToBase64DataUrl(normalizedXml));
    return drawImgToPng(img, width, height);
  } catch {
    // Attempt 2: Blob object URL
    const blob = new Blob([normalizedXml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImage(url);
      return drawImgToPng(img, width, height);
    } catch {
      // Attempt 3: Strip any malformed <style> blocks and retry
      const stripped = normalizedXml.replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '');
      const img = await loadImage(svgToBase64DataUrl(stripped));
      return drawImgToPng(img, width, height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const CHART_PALETTE = ['#2563EB', '#0D9488', '#D97706', '#DC2626', '#4F46E5', '#475569'];

const CATEGORY_SETS = [
  ['Alpha', 'Bravo', 'Cobalt', 'Delta', 'Echo', 'Fusion', 'Gamma', 'Helix'],
  ['North', 'South', 'East', 'West', 'Central', 'Coastal', 'Highland', 'Valley'],
  ['Solar', 'Wind', 'Hydro', 'Thermal', 'Storage', 'Grid', 'Nuclear', 'Biomass'],
  ['Compute', 'Memory', 'Network', 'Storage', 'Latency', 'Cache', 'Queue', 'Gateway'],
];

export async function generateChartTask(
  subtype: ChartSubtype,
  difficulty: DifficultyLevel,
): Promise<GeneratedProgrammaticTask> {
  if (subtype === 'bar') {
    const labels = pickRandom(CATEGORY_SETS).slice(0, difficulty === 'challenging' ? 7 : 5);
    // Ensure unique values so tallest/shortest are unambiguous
    const usedVals = new Set<number>();
    const values = labels.map(() => {
      let v = difficulty === 'challenging' ? randInt(18, 97) : randInt(2, 19) * 5;
      while (usedVals.has(v)) {
        v = difficulty === 'challenging' ? randInt(18, 97) : randInt(2, 19) * 5;
      }
      usedVals.add(v);
      return v;
    });

    const maxVal = Math.max(...values);
    const minVal = Math.min(...values);
    const maxLabel = labels[values.indexOf(maxVal)];
    const minLabel = labels[values.indexOf(minVal)];
    const unit = pickRandom(['kWh', 'units', 'ms', 'TB']);
    const chartTitle = pickRandom([
      'Quarterly Facility Output by Sector',
      'Regional Telemetry Throughput Comparison',
      'System Capacity Benchmark Across Modules',
    ]);

    const yMax = 100;
    const padL = 82;
    const padR = 40;
    const padT = 82;
    const padB = 82;
    const plotW = 800 - padL - padR;
    const plotH = 520 - padT - padB;
    const stepW = plotW / labels.length;
    const barW = Math.min(64, stepW * 0.58);

    const gridLines = [0, 20, 40, 60, 80, 100]
      .map((tick) => {
        const y = padT + plotH - (tick / yMax) * plotH;
        return `
          <line x1="${padL}" y1="${y}" x2="${800 - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />
          <text x="${padL - 12}" y="${y + 4}" text-anchor="end" fill="#475569" font-family="JetBrains Mono, monospace" font-size="12">${tick}</text>
        `;
      })
      .join('');

    const bars = labels
      .map((label, i) => {
        const val = values[i];
        const barH = (val / yMax) * plotH;
        const x = padL + i * stepW + (stepW - barW) / 2;
        const y = padT + plotH - barH;
        const color = CHART_PALETTE[i % CHART_PALETTE.length];
        const showDirectVal = difficulty === 'standard';
        return `
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="${color}" />
          ${
            showDirectVal
              ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" fill="#0f172a" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600">${val}</text>`
              : ''
          }
          <text x="${(x + barW / 2).toFixed(1)}" y="${padT + plotH + 24}" text-anchor="middle" fill="#1e293b" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">${label}</text>
        `;
      })
      .join('');

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
      <rect width="800" height="520" fill="#ffffff"/>
      <text x="40" y="42" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700">${chartTitle}</text>
      <text x="40" y="62" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">Values measured in ${unit} (0–100 scale)</text>
      ${gridLines}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${800 - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
      <text x="24" y="${padT + plotH / 2}" transform="rotate(-90 24 ${padT + plotH / 2})" text-anchor="middle" fill="#475569" font-family="DM Sans, sans-serif" font-size="12" font-weight="600">Output (${unit})</text>
      ${bars}
    </svg>`;

    const imageDataUrl = await svgToPngDataUrl(svgMarkup);

    const questionVariant = difficulty === 'challenging' ? randInt(0, 2) : randInt(0, 1);
    let question = '';
    let answer = '';
    let reasoning = '';
    let numericValue: number | undefined;

    if (questionVariant === 0) {
      question = `Which category has the tallest bar in the chart, and what is its approximate or exact value in ${unit}?`;
      answer = `${maxLabel} (${maxVal} ${unit})`;
      numericValue = maxVal;
      reasoning = `Programmatic dataset values: ${labels.map((l, idx) => `${l}=${values[idx]}`).join(', ')}. The maximum value is ${maxVal} ${unit} for ${maxLabel}.`;
    } else if (questionVariant === 1) {
      const diff = maxVal - minVal;
      question = `What is the difference between the tallest bar (${maxLabel}) and the shortest bar (${minLabel}) in ${unit}?`;
      answer = `${diff} ${unit}`;
      numericValue = diff;
      reasoning = `Tallest bar ${maxLabel} = ${maxVal} ${unit}; shortest bar ${minLabel} = ${minVal} ${unit}. Difference = ${maxVal} - ${minVal} = ${diff} ${unit}.`;
    } else {
      const threshold = 50;
      const aboveCount = values.filter((v) => v > threshold).length;
      const aboveNames = labels.filter((_, idx) => values[idx] > threshold).join(', ');
      question = `How many categories strictly exceed ${threshold} ${unit}?`;
      answer = `${aboveCount}`;
      numericValue = aboveCount;
      reasoning = `Dataset values: ${labels.map((l, idx) => `${l}=${values[idx]}`).join(', ')}. Categories strictly above ${threshold} are: ${aboveNames || 'None'} (${aboveCount} total).`;
    }

    return {
      title: chartTitle,
      subtype: 'Bar Chart',
      svgMarkup,
      imageDataUrl,
      question,
      groundTruth: {
        answer,
        reasoning,
        numericValue,
        verificationSource: 'programmatic',
        structuredSpec: {
          chartType: 'bar',
          unit,
          data: labels.map((label, i) => ({ label, value: values[i] })),
        },
      },
    };
  }

  if (subtype === 'grouped_bar') {
    const groups = pickRandom(CATEGORY_SETS).slice(0, difficulty === 'challenging' ? 5 : 4);
    const seriesA = groups.map(() => randInt(25, 92));
    const seriesB = groups.map((_, i) => {
      let val = randInt(25, 92);
      if (val === seriesA[i]) val = val > 85 ? val - 8 : val + 7;
      return val;
    });

    const diffs = groups.map((_, i) => Math.abs(seriesA[i] - seriesB[i]));
    const maxGapIdx = diffs.indexOf(Math.max(...diffs));
    const totals = groups.map((_, i) => seriesA[i] + seriesB[i]);
    const topTotalIdx = totals.indexOf(Math.max(...totals));

    const padL = 78;
    const padR = 40;
    const padT = 92;
    const padB = 80;
    const plotW = 800 - padL - padR;
    const plotH = 520 - padT - padB;
    const groupW = plotW / groups.length;
    const barW = Math.min(38, groupW * 0.3);

    const gridLines = [0, 20, 40, 60, 80, 100]
      .map((tick) => {
        const y = padT + plotH - (tick / 100) * plotH;
        return `
          <line x1="${padL}" y1="${y}" x2="${800 - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />
          <text x="${padL - 12}" y="${y + 4}" text-anchor="end" fill="#475569" font-family="JetBrains Mono, monospace" font-size="12">${tick}</text>
        `;
      })
      .join('');

    const bars = groups
      .map((g, i) => {
        const cx = padL + i * groupW + groupW / 2;
        const hA = (seriesA[i] / 100) * plotH;
        const hB = (seriesB[i] / 100) * plotH;
        const xA = cx - barW - 4;
        const xB = cx + 4;
        const yA = padT + plotH - hA;
        const yB = padT + plotH - hB;
        const showLabels = difficulty === 'standard';
        return `
          <rect x="${xA.toFixed(1)}" y="${yA.toFixed(1)}" width="${barW.toFixed(1)}" height="${hA.toFixed(1)}" rx="2" fill="#2563EB" />
          <rect x="${xB.toFixed(1)}" y="${yB.toFixed(1)}" width="${barW.toFixed(1)}" height="${hB.toFixed(1)}" rx="2" fill="#0D9488" />
          ${showLabels ? `<text x="${(xA + barW / 2).toFixed(1)}" y="${(yA - 6).toFixed(1)}" text-anchor="middle" fill="#1e3a8a" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${seriesA[i]}</text>` : ''}
          ${showLabels ? `<text x="${(xB + barW / 2).toFixed(1)}" y="${(yB - 6).toFixed(1)}" text-anchor="middle" fill="#134e4a" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${seriesB[i]}</text>` : ''}
          <text x="${cx.toFixed(1)}" y="${padT + plotH + 24}" text-anchor="middle" fill="#1e293b" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">${g}</text>
        `;
      })
      .join('');

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
      <rect width="800" height="520" fill="#ffffff"/>
      <text x="40" y="42" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700">Batch Q1 vs Q2 Evaluation Scores</text>
      <rect x="540" y="28" width="14" height="14" rx="2" fill="#2563EB"/>
      <text x="560" y="40" fill="#334155" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">Q1 Baseline</text>
      <rect x="655" y="28" width="14" height="14" rx="2" fill="#0D9488"/>
      <text x="675" y="40" fill="#334155" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">Q2 Release</text>
      <text x="40" y="64" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">Grouped comparison across ${groups.length} domains (0–100 score)</text>
      ${gridLines}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${800 - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
      ${bars}
    </svg>`;

    const imageDataUrl = await svgToPngDataUrl(svgMarkup);

    const askGap = randInt(0, 1) === 0;
    const question = askGap
      ? 'Which domain shows the largest absolute gap between Q1 Baseline and Q2 Release?'
      : 'Which domain has the highest combined Q1 + Q2 score?';
    const answer = askGap ? groups[maxGapIdx] : groups[topTotalIdx];
    const reasoning = askGap
      ? `Gaps: ${groups.map((g, i) => `${g}=|${seriesA[i]}-${seriesB[i]}|=${diffs[i]}`).join(', ')}. Largest gap is ${groups[maxGapIdx]} (${diffs[maxGapIdx]}).`
      : `Totals: ${groups.map((g, i) => `${g}=${seriesA[i]}+${seriesB[i]}=${totals[i]}`).join(', ')}. Highest combined total is ${groups[topTotalIdx]} (${totals[topTotalIdx]}).`;

    return {
      title: 'Batch Q1 vs Q2 Evaluation Scores',
      subtype: 'Grouped Bar Chart',
      svgMarkup,
      imageDataUrl,
      question,
      groundTruth: {
        answer,
        reasoning,
        numericValue: askGap ? diffs[maxGapIdx] : totals[topTotalIdx],
        verificationSource: 'programmatic',
        structuredSpec: {
          chartType: 'grouped_bar',
          groups: groups.map((g, i) => ({ group: g, q1: seriesA[i], q2: seriesB[i] })),
        },
      },
    };
  }

  // line_trend
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'].slice(0, difficulty === 'challenging' ? 7 : 5);
  const series1 = months.map((_, i) => Math.min(95, Math.max(15, 35 + i * randInt(4, 9) + randInt(-10, 14))));
  const series2 = months.map((_, i) => Math.min(95, Math.max(15, 72 - i * randInt(3, 8) + randInt(-10, 10))));

  const peak1Val = Math.max(...series1);
  const peak1Month = months[series1.indexOf(peak1Val)];

  const padL = 76;
  const padR = 44;
  const padT = 92;
  const padB = 78;
  const plotW = 800 - padL - padR;
  const plotH = 520 - padT - padB;
  const xStep = plotW / (months.length - 1);

  const gridLines = [0, 20, 40, 60, 80, 100]
    .map((tick) => {
      const y = padT + plotH - (tick / 100) * plotH;
      return `
        <line x1="${padL}" y1="${y}" x2="${800 - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />
        <text x="${padL - 12}" y="${y + 4}" text-anchor="end" fill="#475569" font-family="JetBrains Mono, monospace" font-size="12">${tick}</text>
      `;
    })
    .join('');

  const pts1 = series1.map((v, i) => `${(padL + i * xStep).toFixed(1)},${(padT + plotH - (v / 100) * plotH).toFixed(1)}`).join(' ');
  const pts2 = series2.map((v, i) => `${(padL + i * xStep).toFixed(1)},${(padT + plotH - (v / 100) * plotH).toFixed(1)}`).join(' ');

  const markers = months
    .map((m, i) => {
      const x = padL + i * xStep;
      const y1 = padT + plotH - (series1[i] / 100) * plotH;
      const y2 = padT + plotH - (series2[i] / 100) * plotH;
      return `
        <circle cx="${x.toFixed(1)}" cy="${y1.toFixed(1)}" r="5" fill="#2563EB" stroke="#ffffff" stroke-width="2"/>
        <circle cx="${x.toFixed(1)}" cy="${y2.toFixed(1)}" r="5" fill="#D97706" stroke="#ffffff" stroke-width="2"/>
        ${
          difficulty === 'standard'
            ? `<text x="${x.toFixed(1)}" y="${(y1 - 10).toFixed(1)}" text-anchor="middle" fill="#1d4ed8" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${series1[i]}</text>
               <text x="${x.toFixed(1)}" y="${(y2 + 18).toFixed(1)}" text-anchor="middle" fill="#b45309" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${series2[i]}</text>`
            : ''
        }
        <text x="${x.toFixed(1)}" y="${padT + plotH + 26}" text-anchor="middle" fill="#1e293b" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">${m}</text>
      `;
    })
    .join('');

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
    <rect width="800" height="520" fill="#ffffff"/>
    <text x="40" y="42" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700">Monthly Signal Trend: Model A vs Model B</text>
    <line x1="510" y1="35" x2="532" y2="35" stroke="#2563EB" stroke-width="3"/>
    <text x="540" y="40" fill="#334155" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">Model A (Blue)</text>
    <line x1="650" y1="35" x2="672" y2="35" stroke="#D97706" stroke-width="3"/>
    <text x="680" y="40" fill="#334155" font-family="DM Sans, sans-serif" font-size="13" font-weight="500">Model B (Amber)</text>
    <text x="40" y="64" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">Index score tracked from ${months[0]} to ${months[months.length - 1]}</text>
    ${gridLines}
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
    <line x1="${padL}" y1="${padT + plotH}" x2="${800 - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1.5"/>
    <polyline fill="none" stroke="#2563EB" stroke-width="3" points="${pts1}" />
    <polyline fill="none" stroke="#D97706" stroke-width="3" points="${pts2}" />
    ${markers}
  </svg>`;

  const imageDataUrl = await svgToPngDataUrl(svgMarkup);
  const aboveBMonths = months.filter((_, i) => series1[i] > series2[i]);
  const askCount = difficulty === 'challenging';

  const question = askCount
    ? 'In how many months is Model A (Blue) strictly higher than Model B (Amber)?'
    : 'In which month does Model A (Blue) reach its peak value?';
  const answer = askCount ? `${aboveBMonths.length}` : `${peak1Month} (${peak1Val})`;
  const reasoning = askCount
    ? `Monthly comparison (A vs B): ${months.map((m, i) => `${m}: ${series1[i]} vs ${series2[i]}`).join('; ')}. Model A > Model B in: ${aboveBMonths.join(', ') || 'None'} (${aboveBMonths.length} months).`
    : `Model A monthly values: ${months.map((m, i) => `${m}=${series1[i]}`).join(', ')}. Peak is ${peak1Val} in ${peak1Month}.`;

  return {
    title: 'Monthly Signal Trend: Model A vs Model B',
    subtype: 'Line Trend Chart',
    svgMarkup,
    imageDataUrl,
    question,
    groundTruth: {
      answer,
      reasoning,
      numericValue: askCount ? aboveBMonths.length : peak1Val,
      verificationSource: 'programmatic',
      structuredSpec: {
        chartType: 'line_trend',
        series: months.map((m, i) => ({ month: m, modelA: series1[i], modelB: series2[i] })),
      },
    },
  };
}

const SHAPE_COLORS = [
  { name: 'blue', hex: '#2563EB' },
  { name: 'red', hex: '#DC2626' },
  { name: 'green', hex: '#16A34A' },
  { name: 'amber', hex: '#D97706' },
];

type ShapeKind = 'circle' | 'square' | 'triangle' | 'hexagon';

function renderShapeSvg(kind: ShapeKind, cx: number, cy: number, r: number, fill: string): string {
  if (kind === 'circle') {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="#0f172a" stroke-width="2" />`;
  }
  if (kind === 'square') {
    const s = r * 1.65;
    return `<rect x="${(cx - s / 2).toFixed(1)}" y="${(cy - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="3" fill="${fill}" stroke="#0f172a" stroke-width="2" />`;
  }
  if (kind === 'triangle') {
    const p1 = `${cx},${(cy - r * 1.1).toFixed(1)}`;
    const p2 = `${(cx - r).toFixed(1)},${(cy + r * 0.85).toFixed(1)}`;
    const p3 = `${(cx + r).toFixed(1)},${(cy + r * 0.85).toFixed(1)}`;
    return `<polygon points="${p1} ${p2} ${p3}" fill="${fill}" stroke="#0f172a" stroke-width="2" />`;
  }
  // hexagon
  const pts = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${pts}" fill="${fill}" stroke="#0f172a" stroke-width="2" />`;
}

export async function generateGeometryTask(
  subtype: GeometrySubtype,
  difficulty: DifficultyLevel,
): Promise<GeneratedProgrammaticTask> {
  if (subtype === 'shape_count') {
    const cols = difficulty === 'challenging' ? 5 : 4;
    const rows = difficulty === 'challenging' ? 4 : 3;
    const totalSlots = cols * rows;
    const targetCount = difficulty === 'challenging' ? randInt(13, 18) : randInt(8, 11);
    const slotIndices = shuffle(Array.from({ length: totalSlots }, (_, i) => i)).slice(0, targetCount);

    const kinds: ShapeKind[] = ['circle', 'square', 'triangle', 'hexagon'];
    const items = slotIndices.map((slot) => {
      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const cellW = 700 / cols;
      const cellH = 390 / rows;
      const cx = Math.round(50 + col * cellW + cellW / 2 + randInt(-14, 14));
      const cy = Math.round(92 + row * cellH + cellH / 2 + randInt(-10, 10));
      const r = difficulty === 'challenging' ? randInt(22, 30) : randInt(26, 34);
      const kind = pickRandom(kinds);
      const color = pickRandom(SHAPE_COLORS);
      return { kind, color, cx, cy, r };
    });

    const targetKind = pickRandom(kinds);
    const targetColor = pickRandom(SHAPE_COLORS);
    const exactConjunctionCount = items.filter(
      (it) => it.kind === targetKind && it.color.name === targetColor.name,
    ).length;
    const totalKindCount = items.filter((it) => it.kind === targetKind).length;

    const askConjunction = difficulty === 'challenging';
    const question = askConjunction
      ? `Count the exact number of ${targetColor.name} ${targetKind}s shown in the canvas.`
      : `How many ${targetKind}s (of any color) appear in the image?`;
    const countAns = askConjunction ? exactConjunctionCount : totalKindCount;

    const svgShapes = items.map((it) => renderShapeSvg(it.kind, it.cx, it.cy, it.r, it.color.hex)).join('\n');

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
      <rect width="800" height="520" fill="#f8fafc"/>
      <rect x="28" y="24" width="744" height="472" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="48" y="56" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Spatial Shape Counting Matrix</text>
      <text x="48" y="76" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">Total objects rendered: ${items.length} · Inspect shapes and colors carefully</text>
      ${svgShapes}
    </svg>`;

    const imageDataUrl = await svgToPngDataUrl(svgMarkup);

    return {
      title: 'Spatial Shape Counting Matrix',
      subtype: 'Shape & Color Counting',
      svgMarkup,
      imageDataUrl,
      question,
      groundTruth: {
        answer: `${countAns}`,
        numericValue: countAns,
        verificationSource: 'programmatic',
        reasoning: askConjunction
          ? `Exact breakdown of ${items.length} shapes: ${exactConjunctionCount} are ${targetColor.name} ${targetKind}s.`
          : `Out of ${items.length} shapes rendered, exactly ${totalKindCount} are ${targetKind}s.`,
        structuredSpec: {
          totalShapes: items.length,
          query: askConjunction ? `${targetColor.name} ${targetKind}` : targetKind,
          items: items.map((i) => ({ kind: i.kind, color: i.color.name, x: i.cx, y: i.cy })),
        },
      },
    };
  }

  if (subtype === 'spatial_grid') {
    const gridSize = difficulty === 'challenging' ? 5 : 4;
    const cellPx = difficulty === 'challenging' ? 76 : 92;
    const startX = (800 - gridSize * cellPx) / 2;
    const startY = 98;

    const kinds: ShapeKind[] = ['circle', 'square', 'triangle', 'hexagon'];
    const combos = shuffle(
      kinds.flatMap((kind) => SHAPE_COLORS.map((color) => ({ kind, color }))),
    ).slice(0, gridSize === 5 ? 9 : 7);

    const cells = shuffle(Array.from({ length: gridSize * gridSize }, (_, i) => i)).slice(0, combos.length);
    const placed = combos.map((combo, idx) => {
      const slot = cells[idx];
      const row = Math.floor(slot / gridSize);
      const col = slot % gridSize;
      return { ...combo, row, col };
    });

    const anchor = placed[0];
    const target = placed[1];

    const colDiff = target.col - anchor.col;
    const rowDiff = target.row - anchor.row;
    const ns = rowDiff < 0 ? 'north' : rowDiff > 0 ? 'south' : '';
    const ew = colDiff < 0 ? 'west' : colDiff > 0 ? 'east' : '';
    const direction = ns && ew ? `${ns}-${ew}` : ns || ew || 'same cell';

    const gridRects = Array.from({ length: gridSize }, (_, r) =>
      Array.from({ length: gridSize }, (__, c) => {
        const x = startX + c * cellPx;
        const y = startY + r * cellPx;
        return `<rect x="${x}" y="${y}" width="${cellPx}" height="${cellPx}" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" />`;
      }).join(''),
    ).join('');

    const colHeaders = Array.from({ length: gridSize }, (_, c) => {
      const x = startX + c * cellPx + cellPx / 2;
      return `<text x="${x}" y="${startY - 12}" text-anchor="middle" fill="#475569" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">Col ${c + 1}</text>`;
    }).join('');

    const rowHeaders = Array.from({ length: gridSize }, (_, r) => {
      const y = startY + r * cellPx + cellPx / 2 + 5;
      return `<text x="${startX - 16}" y="${y}" text-anchor="end" fill="#475569" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">Row ${r + 1}</text>`;
    }).join('');

    const shapeSvgs = placed
      .map((p) => {
        const cx = startX + p.col * cellPx + cellPx / 2;
        const cy = startY + p.row * cellPx + cellPx / 2;
        return renderShapeSvg(p.kind, cx, cy, cellPx * 0.28, p.color.hex);
      })
      .join('');

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
      <rect width="800" height="520" fill="#f8fafc"/>
      <text x="40" y="40" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700">Coordinate Grid Spatial Reasoning (${gridSize}×${gridSize})</text>
      <text x="40" y="60" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">North = Up (lower Row), South = Down (higher Row), West = Left, East = Right</text>
      ${colHeaders}
      ${rowHeaders}
      ${gridRects}
      ${shapeSvgs}
    </svg>`;

    const imageDataUrl = await svgToPngDataUrl(svgMarkup);
    const askCoords = difficulty === 'standard';
    const question = askCoords
      ? `What is the Row and Column coordinate of the ${target.color.name} ${target.kind}?`
      : `Relative to the ${anchor.color.name} ${anchor.kind}, in which compass direction (north, south, east, west, or diagonal like north-east) is the ${target.color.name} ${target.kind} located?`;
    const answer = askCoords ? `Row ${target.row + 1}, Col ${target.col + 1}` : direction;

    return {
      title: `Coordinate Grid Spatial Reasoning (${gridSize}×${gridSize})`,
      subtype: 'Spatial Grid',
      svgMarkup,
      imageDataUrl,
      question,
      groundTruth: {
        answer,
        verificationSource: 'programmatic',
        reasoning: askCoords
          ? `The ${target.color.name} ${target.kind} is placed at Row ${target.row + 1}, Col ${target.col + 1}.`
          : `Anchor (${anchor.color.name} ${anchor.kind}) is at (Row ${anchor.row + 1}, Col ${anchor.col + 1}). Target (${target.color.name} ${target.kind}) is at (Row ${target.row + 1}, Col ${target.col + 1}), which is ${direction}.`,
        structuredSpec: {
          gridSize,
          placed: placed.map((p) => ({ kind: p.kind, color: p.color.name, row: p.row + 1, col: p.col + 1 })),
        },
      },
    };
  }

  // layer_occlusion: stacked geometric plates with exact z-order
  const layerColors = shuffle([
    { name: 'Blue', hex: '#2563EB' },
    { name: 'Crimson', hex: '#DC2626' },
    { name: 'Emerald', hex: '#16A34A' },
    { name: 'Amber', hex: '#D97706' },
    { name: 'Indigo', hex: '#4F46E5' },
  ]).slice(0, difficulty === 'challenging' ? 5 : 4);

  const plates = layerColors.map((col, idx) => {
    const cx = 310 + idx * 45 + randInt(-18, 18);
    const cy = 240 + (idx % 2 === 0 ? -24 : 24) + randInt(-14, 14);
    const w = 190;
    const h = 135;
    return { color: col, cx, cy, w, h, zIndex: idx + 1 };
  });

  const topmost = plates[plates.length - 1];
  const bottommost = plates[0];

  const plateSvgs = plates
    .map(
      (p) =>
        `<rect x="${p.cx - p.w / 2}" y="${p.cy - p.h / 2}" width="${p.w}" height="${p.h}" rx="10" fill="${p.color.hex}" fill-opacity="0.94" stroke="#0f172a" stroke-width="2.5" />`,
    )
    .join('\n');

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
    <rect width="800" height="520" fill="#f8fafc"/>
    <rect x="32" y="28" width="736" height="464" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="52" y="60" fill="#0f172a" font-family="Plus Jakarta Sans, sans-serif" font-size="19" font-weight="700">Overlapping Layer Depth Ordering</text>
    <text x="52" y="80" fill="#64748b" font-family="DM Sans, sans-serif" font-size="13">${plates.length} opaque geometric plates stacked with overlap occlusion</text>
    ${plateSvgs}
  </svg>`;

  const imageDataUrl = await svgToPngDataUrl(svgMarkup);
  const askTop = randInt(0, 1) === 0;
  const question = askTop
    ? 'Which colored plate sits on the very top layer (completely unoccluded by any other plate)?'
    : 'Which colored plate sits on the very bottom layer (partially covered and overlapping nothing above it)?';
  const answer = askTop ? topmost.color.name : bottommost.color.name;

  return {
    title: 'Overlapping Layer Depth Ordering',
    subtype: 'Layer Occlusion',
    svgMarkup,
    imageDataUrl,
    question,
    groundTruth: {
      answer,
      verificationSource: 'programmatic',
      reasoning: `Stacking order from bottom (z=1) to top (z=${plates.length}): ${plates.map((p) => `${p.color.name} (z=${p.zIndex})`).join(' -> ')}.`,
      structuredSpec: {
        zOrderBottomToTop: plates.map((p) => p.color.name),
      },
    },
  };
}
