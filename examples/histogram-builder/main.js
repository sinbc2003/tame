// 도수분포·히스토그램 빌더 (Tier 1 .eduapp) — Archetype D 모노 그리드
// 원시 자료 → 도수분포표 → 히스토그램 → 도수분포다각형 단계별 시연

const COLORS = {
  paper: "#FCF8EB",
  paper2: "#F3EBD2",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  accent: "#B85A2C",
  accentSoft: "#D4A35C",
  sage: "#6B7E4E",
  bar: "#D4A35C",
  barEdge: "#2D2317",
  grid: "rgba(45, 35, 23, 0.10)",
};

// === 샘플 데이터셋 ===
const SAMPLES = {
  scores: {
    label: "2-3반 수학 30명",
    unit: "점",
    data: [62, 75, 88, 91, 54, 67, 73, 82, 79, 95, 48, 71, 84, 60, 77, 89, 92, 56, 68, 74, 81, 87, 70, 65, 78, 83, 90, 72, 66, 80],
    suggestedWidth: 10,
    rangeMin: 40, rangeMax: 100,
  },
  run100: {
    label: "100m 달리기 기록",
    unit: "초",
    data: [13.2, 14.1, 12.8, 15.6, 14.7, 13.9, 16.2, 14.3, 13.5, 15.1, 14.8, 13.7, 12.9, 15.3, 14.2, 16.0, 13.4, 14.9, 15.5, 14.0, 13.6, 15.8, 14.5, 12.7, 16.1, 13.8, 14.6, 15.2, 14.4, 13.3],
    suggestedWidth: 1,
    rangeMin: 12, rangeMax: 17,
  },
  height: {
    label: "키 (cm)",
    unit: "cm",
    data: [148, 152, 156, 160, 162, 145, 158, 164, 167, 153, 159, 161, 155, 163, 166, 150, 157, 165, 168, 154, 160, 162, 158, 161, 164, 156, 159, 163, 167, 152, 165, 168, 155, 162, 160],
    suggestedWidth: 5,
    rangeMin: 140, rangeMax: 175,
  },
  reading: {
    label: "독서 시간 (분/일)",
    unit: "분",
    data: [10, 25, 45, 60, 30, 15, 50, 35, 20, 40, 55, 65, 25, 35, 45, 5, 70, 30, 50, 20, 40, 60, 15, 35, 55, 25, 45, 30, 10, 50, 65, 20],
    suggestedWidth: 10,
    rangeMin: 0, rangeMax: 80,
  },
};

const WIDTH_OPTIONS = {
  scores:  [5, 10, 15, 20, 25],
  run100:  [0.5, 1, 1.5, 2, 2.5],
  height:  [2, 5, 7, 10, 15],
  reading: [5, 10, 15, 20, 25],
};

// === DOM ===
const sourceRow = document.getElementById("sourceRow");
const csvInput = document.getElementById("csvInput");
const widthSlider = document.getElementById("widthSlider");
const widthVal = document.getElementById("widthVal");
const startSlider = document.getElementById("startSlider");
const startVal = document.getElementById("startVal");
const playBtn = document.getElementById("playBtn");
const polyToggle = document.getElementById("polyToggle");
const sdToggle = document.getElementById("sdToggle");

const rawCanvas = document.getElementById("rawCanvas");
const histCanvas = document.getElementById("histCanvas");
const rawCtx = rawCanvas.getContext("2d");
const histCtx = histCanvas.getContext("2d");

const rawMeta = document.getElementById("rawMeta");
const tableMeta = document.getElementById("tableMeta");
const histMeta = document.getElementById("histMeta");
const distBody = document.getElementById("distBody");

// === 상태 ===
const state = {
  source: "scores",
  data: SAMPLES.scores.data.slice(),
  unit: SAMPLES.scores.unit,
  widthIdx: 1,            // WIDTH_OPTIONS index
  startOffset: 0,         // 시작 계급 오프셋 (계급 폭 단위)
  showPolygon: true,
  showSd: false,
  // 애니메이션 단계: 0=정적, 1=점, 2=분류, 3=막대, 4=다각형
  stage: 0,
  stageProgress: 1.0,
  rafId: null,
  // 막대 높이 보간
  prevBarHeights: [],
  curBarHeights: [],
  barLerp: 1.0,
  jitterSeed: [],         // 점 jitter (안정적)
};

// === 유틸 ===
function fitCanvas(c, ctx) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(2, Math.floor(rect.width));
  const h = Math.max(2, Math.floor(rect.height));
  if (c.width !== w * dpr || c.height !== h * dpr) {
    c.width = w * dpr;
    c.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function regenerateJitter() {
  const rng = seededRandom(state.data.length * 7919 + 1 + (state.jitterSeedTick || 0) * 31);
  state.jitterSeed = state.data.map(() => rng());
}

function currentWidth() {
  const opts = WIDTH_OPTIONS[state.source] || WIDTH_OPTIONS.scores;
  const idx = Math.max(0, Math.min(opts.length - 1, state.widthIdx));
  return opts[idx];
}

function dataMin() { return Math.min.apply(null, state.data); }
function dataMax() { return Math.max.apply(null, state.data); }

function classStart() {
  const w = currentWidth();
  const mn = dataMin();
  const base = Math.floor(mn / w) * w;
  return base + state.startOffset * w;
}

// === 도수분포 계산 ===
function buildDistribution() {
  const w = currentWidth();
  const start = classStart();
  const mx = dataMax();
  const n = state.data.length;
  if (n === 0) return { classes: [], width: w, start, total: 0 };

  // 계급 개수: start부터 mx까지 덮도록
  const numClasses = Math.max(1, Math.ceil((mx - start) / w + 1e-9));
  const limit = Math.min(numClasses, 30); // 안전 상한

  const classes = [];
  for (let i = 0; i < limit; i++) {
    const lo = start + i * w;
    const hi = lo + w;
    classes.push({ lo, hi, mid: (lo + hi) / 2, count: 0, items: [] });
  }

  for (let i = 0; i < state.data.length; i++) {
    const x = state.data[i];
    let idx = Math.floor((x - start) / w);
    if (idx < 0) idx = 0;
    if (idx >= classes.length) idx = classes.length - 1;
    classes[idx].count++;
    classes[idx].items.push(i);
  }

  let acc = 0;
  for (const c of classes) {
    acc += c.count;
    c.cum = acc;
    c.rel = n > 0 ? c.count / n : 0;
  }

  return { classes, width: w, start, total: n };
}

// === 통계 ===
function computeStats() {
  const d = state.data.slice().sort((a, b) => a - b);
  const n = d.length;
  if (n === 0) return null;

  const sum = d.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 === 0 ? (d[n / 2 - 1] + d[n / 2]) / 2 : d[(n - 1) / 2];

  // 최빈값: 도수분포표 기준 (가장 도수 큰 계급의 계급값)
  const dist = buildDistribution();
  let modeClass = null;
  for (const c of dist.classes) {
    if (!modeClass || c.count > modeClass.count) modeClass = c;
  }
  const mode = modeClass ? modeClass.mid : null;

  const range = d[n - 1] - d[0];
  const variance = d.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const sd = Math.sqrt(variance);

  return { n, mean, median, mode, range, variance, sd, min: d[0], max: d[n - 1] };
}

// === 렌더: 원시 데이터 (수직선 + jittered points) ===
function renderRaw() {
  const { w, h } = fitCanvas(rawCanvas, rawCtx);
  const ctx = rawCtx;
  ctx.clearRect(0, 0, w, h);

  if (state.data.length === 0) return;

  const padL = 36, padR = 24, padT = 24, padB = 36;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const cy = padT + innerH / 2;

  const mn = dataMin();
  const mx = dataMax();
  const span = Math.max(1e-6, mx - mn);
  const pad = span * 0.08;
  const lo = mn - pad;
  const hi = mx + pad;

  // 계급 경계선 (rawCanvas에서도 슬라이더 변화가 즉각 보이도록)
  const distEarly = buildDistribution();
  if (distEarly && distEarly.classes.length > 0) {
    const startX = distEarly.start;
    const endX = distEarly.start + distEarly.classes.length * distEarly.width;
    const xToPxRaw = (xv) => padL + innerW * ((xv - lo) / (hi - lo));
    ctx.save();
    ctx.strokeStyle = "rgba(184, 90, 44, 0.35)";
    ctx.fillStyle = "rgba(184, 90, 44, 0.07)";
    ctx.lineWidth = 1;
    for (let k = 0; k <= distEarly.classes.length; k++) {
      const xv = startX + k * distEarly.width;
      const px = xToPxRaw(xv);
      if (px < padL - 2 || px > w - padR + 2) continue;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();
    }
    // 짝수 계급 옅은 배경 stripe (시각적 변화 보강)
    for (let k = 0; k < distEarly.classes.length; k++) {
      if (k % 2 !== 0) continue;
      const x1s = xToPxRaw(startX + k * distEarly.width);
      const x2s = xToPxRaw(startX + (k + 1) * distEarly.width);
      const xa = Math.max(padL, x1s);
      const xb = Math.min(w - padR, x2s);
      if (xb > xa) ctx.fillRect(xa, padT, xb - xa, innerH);
    }
    ctx.restore();
  }

  // 수직선 (x축)
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, cy);
  ctx.lineTo(w - padR, cy);
  ctx.stroke();

  // 눈금
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const ticks = 6;
  for (let i = 0; i <= ticks; i++) {
    const v = lo + (hi - lo) * (i / ticks);
    const px = padL + innerW * (i / ticks);
    ctx.strokeStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(px, cy);
    ctx.lineTo(px, cy + 4);
    ctx.stroke();
    const label = Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(label, px, cy + 6);
  }

  // 단위
  ctx.textAlign = "right";
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText(state.unit, w - padR, cy + 20);

  // 점들 (계급에 따라 색상)
  const dist = buildDistribution();
  const stage = state.stage;
  const sp = state.stageProgress;

  // stage 0 또는 1 또는 정적: 데이터 점만
  // stage 2: 점들이 막대 위치로 이동 (보간)
  ctx.textAlign = "center";
  for (let i = 0; i < state.data.length; i++) {
    const x = state.data[i];
    const t = (x - lo) / (hi - lo);
    const px = padL + innerW * t;

    const jitter = (state.jitterSeed[i] - 0.5) * Math.min(40, innerH * 0.6);
    const py = cy + jitter;

    // 어느 계급에 속하는가?
    let classIdx = -1;
    for (let k = 0; k < dist.classes.length; k++) {
      if (dist.classes[k].items.includes(i)) { classIdx = k; break; }
    }
    const inClass = classIdx >= 0;

    // stage 2 진행시: 점이 자기 계급 중심으로 이동
    let drawX = px, drawY = py;
    if (stage >= 2 && inClass) {
      const c = dist.classes[classIdx];
      const tMid = (c.mid - lo) / (hi - lo);
      const targetX = padL + innerW * tMid;
      const targetY = cy;
      const k = stage === 2 ? sp : 1.0;
      drawX = px + (targetX - px) * k;
      drawY = py + (targetY - py) * k;
    }

    // 색상: 계급별 alternating accent (stage 0부터 계급 색 노출 → 슬라이더 변화 즉시 시각화)
    let fill = COLORS.inkSoft;
    if (inClass) {
      const palette = [COLORS.accent, COLORS.sage, COLORS.accentSoft, COLORS.bar, COLORS.inkSoft, COLORS.muted];
      fill = palette[classIdx % palette.length];
    }
    ctx.fillStyle = fill;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(drawX, drawY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 평균선
  const stats = computeStats();
  if (stats) {
    const tMean = (stats.mean - lo) / (hi - lo);
    const mx = padL + innerW * tMean;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mx, padT);
    ctx.lineTo(mx, h - padB);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.accent;
    ctx.font = "10px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`x̄ = ${stats.mean.toFixed(2)}`, mx + 4, padT + 10);
  }

  // 우상단 큰 라벨 (슬라이더 변화 시각 즉시 반영 보강)
  const wNow = currentWidth();
  ctx.save();
  ctx.fillStyle = COLORS.accent;
  ctx.font = "bold 22px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(`w=${wNow}`, w - padR - 4, padT - 18);
  ctx.font = "11px D2Coding, monospace";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(`start=${classStart()}`, w - padR - 4, padT + 6);
  ctx.restore();

  rawMeta.textContent = `n = ${state.data.length} · 단위: ${state.unit}`;
}

// === 렌더: 히스토그램 + 다각형 ===
function renderHistogram() {
  const { w, h } = fitCanvas(histCanvas, histCtx);
  const ctx = histCtx;
  ctx.clearRect(0, 0, w, h);

  const dist = buildDistribution();
  if (dist.classes.length === 0) return;

  const padL = 44, padR = 24, padT = 28, padB = 44;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const x0 = padL;
  const x1 = w - padR;
  const y0 = h - padB;
  const y1 = padT;

  const maxCount = Math.max(1, ...dist.classes.map((c) => c.count));
  const yMax = Math.ceil(maxCount * 1.15);

  // 그리드 (가로선)
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const yTicks = Math.min(yMax, 6);
  for (let i = 0; i <= yTicks; i++) {
    const y = y0 + (y1 - y0) * (i / yTicks);
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.stroke();

  // y축 눈금
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= yTicks; i++) {
    const v = (yMax * i) / yTicks;
    const y = y0 + (y1 - y0) * (i / yTicks);
    ctx.fillText(Math.round(v).toString(), x0 - 4, y);
  }

  // 막대 위치 (각 계급 lo→hi가 x축 차지)
  const startX = dist.start;
  const endX = dist.start + dist.classes.length * dist.width;
  const xToPx = (xv) => x0 + ((xv - startX) / (endX - startX)) * innerW;

  // 막대 높이 보간 처리
  const targets = dist.classes.map((c) => c.count);
  if (state.curBarHeights.length !== targets.length) {
    state.prevBarHeights = targets.slice();
    state.curBarHeights = targets.slice();
    state.barLerp = 1.0;
  }
  const drawn = state.curBarHeights.map((cur, i) => cur + (targets[i] - cur) * state.barLerp);

  // 단계별 막대 솟아오름
  const stage = state.stage;
  const sp = state.stageProgress;
  const barReveal = stage >= 3 ? (stage === 3 ? sp : 1.0) : (stage === 0 ? 1.0 : 0);

  // 막대 그리기
  for (let i = 0; i < dist.classes.length; i++) {
    const c = dist.classes[i];
    const bx0 = xToPx(c.lo);
    const bx1 = xToPx(c.hi);
    const cnt = drawn[i] * barReveal;
    const bh = (cnt / yMax) * innerH;
    const by = y0 - bh;

    // 채우기
    ctx.fillStyle = COLORS.bar;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(bx0, by, bx1 - bx0, bh);
    ctx.globalAlpha = 1;

    // 보더
    ctx.strokeStyle = COLORS.barEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx0 + 0.5, by + 0.5, bx1 - bx0 - 1, bh);

    // 도수 라벨 (막대 위)
    if (c.count > 0 && barReveal > 0.6) {
      ctx.fillStyle = COLORS.ink;
      ctx.font = "10px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(c.count.toString(), (bx0 + bx1) / 2, by - 4);
    }
  }

  // x축 라벨 (계급 경계)
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= dist.classes.length; i++) {
    const xv = dist.start + i * dist.width;
    const px = xToPx(xv);
    ctx.strokeStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(px, y0);
    ctx.lineTo(px, y0 + 4);
    ctx.stroke();
    const label = Number.isInteger(xv) ? xv.toFixed(0) : xv.toFixed(1);
    ctx.fillText(label, px, y0 + 6);
  }

  // x축 단위
  ctx.textAlign = "right";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(`(${state.unit})`, x1, y0 + 22);

  // y축 라벨
  ctx.save();
  ctx.translate(12, padT + innerH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("도수 (frequency)", 0, 0);
  ctx.restore();

  // 도수분포다각형 (점선, stage 4 또는 정적+토글)
  const polyShow = state.showPolygon && (stage === 0 || stage >= 4);
  const polyReveal = stage === 4 ? sp : (stage === 0 ? 1.0 : 0);
  if (polyShow && polyReveal > 0) {
    const pts = [];
    // 시작: 첫 계급 좌측에 도수 0 점
    pts.push({ x: dist.start - dist.width / 2, y: 0 });
    for (const c of dist.classes) {
      pts.push({ x: c.mid, y: c.count });
    }
    // 끝: 마지막 계급 우측에 도수 0 점
    pts.push({ x: endX + dist.width / 2, y: 0 });

    // 부분 reveal
    const total = pts.length;
    const showCount = Math.max(2, Math.ceil(total * polyReveal));

    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    for (let i = 0; i < showCount; i++) {
      const p = pts[i];
      const px = xToPx(p.x);
      const py = y0 - (p.y / yMax) * innerH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 다각형 점
    ctx.fillStyle = COLORS.accent;
    for (let i = 0; i < showCount; i++) {
      const p = pts[i];
      const px = xToPx(p.x);
      const py = y0 - (p.y / yMax) * innerH;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 표준편차 띠 (선택)
  if (state.showSd) {
    const stats = computeStats();
    if (stats) {
      const lx = xToPx(stats.mean - stats.sd);
      const rx = xToPx(stats.mean + stats.sd);
      const mx = xToPx(stats.mean);
      ctx.fillStyle = "rgba(184, 90, 44, 0.10)";
      if (rx > x0 && lx < x1) {
        ctx.fillRect(Math.max(x0, lx), y1, Math.min(x1, rx) - Math.max(x0, lx), y0 - y1);
      }
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(mx, y0); ctx.lineTo(mx, y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.accent;
      ctx.font = '10px D2Coding, monospace';
      ctx.textAlign = 'center';
      // μ−σ, μ, μ+σ 각각 라벨
      if (lx > x0) ctx.fillText('μ−σ=' + (stats.mean - stats.sd).toFixed(1), lx, y1 + 12);
      ctx.fillText('μ=' + stats.mean.toFixed(1), mx, y1 + 12);
      if (rx < x1) ctx.fillText('μ+σ=' + (stats.mean + stats.sd).toFixed(1), rx, y1 + 12);
    }
  }

  histMeta.textContent = `계급 폭 ${dist.width} · ${dist.classes.length}계급 · 시작 ${dist.start}`;
}

// === 도수분포표 ===
function renderTable() {
  const dist = buildDistribution();
  let html = "";
  for (const c of dist.classes) {
    const lo = Number.isInteger(c.lo) ? c.lo.toFixed(0) : c.lo.toFixed(1);
    const hi = Number.isInteger(c.hi) ? c.hi.toFixed(0) : c.hi.toFixed(1);
    html += `<tr>
      <td class="cls">${lo} ~ ${hi}</td>
      <td>${c.count}</td>
      <td>${c.cum}</td>
      <td>${c.rel.toFixed(3)}</td>
    </tr>`;
  }
  html += `<tr class="total">
    <td class="cls">합계</td>
    <td>${dist.total}</td>
    <td>${dist.total}</td>
    <td>1.000</td>
  </tr>`;
  distBody.innerHTML = html;
  tableMeta.textContent = `${dist.classes.length}개 계급 · 합계 ${dist.total}`;
}

// === 통계 카드 (KaTeX) ===
function renderStats() {
  const stats = computeStats();
  if (!stats) return;

  const fmt = (v, d = 2) => (v == null ? "—" : v.toFixed(d));

  // 수식 (KaTeX)
  if (window.katex) {
    try {
      katex.render(String.raw`\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i`,
        document.getElementById("eqMean"), { throwOnError: false });
      katex.render(String.raw`\text{med}(\{x_i\})`,
        document.getElementById("eqMedian"), { throwOnError: false });
      katex.render(String.raw`\text{mode} = \arg\max_c f_c`,
        document.getElementById("eqMode"), { throwOnError: false });
      katex.render(String.raw`R = x_{\max} - x_{\min}`,
        document.getElementById("eqRange"), { throwOnError: false });
      katex.render(String.raw`\sigma = \sqrt{\tfrac{1}{n}\sum (x_i - \bar{x})^2}`,
        document.getElementById("eqSd"), { throwOnError: false });
    } catch (e) {}
  }

  document.getElementById("valMean").textContent = fmt(stats.mean, 2);
  document.getElementById("valMedian").textContent = fmt(stats.median, 2);
  document.getElementById("valMode").textContent = stats.mode != null ? fmt(stats.mode, 1) : "—";
  document.getElementById("valRange").textContent = fmt(stats.range, 2);
  document.getElementById("valSd").textContent = fmt(stats.sd, 3);
}

// === 전체 렌더 ===
function render() {
  renderRaw();
  renderTable();
  renderHistogram();
  renderStats();
}

// === 데이터 소스 변경 ===
function setSource(src) {
  state.source = src;
  if (src === "csv") {
    csvInput.classList.add("show");
    parseCsv();
  } else {
    csvInput.classList.remove("show");
    const sample = SAMPLES[src];
    if (sample) {
      state.data = sample.data.slice();
      state.unit = sample.unit;
      // 기본 계급 폭 인덱스
      const opts = WIDTH_OPTIONS[src];
      const defaultW = sample.suggestedWidth;
      let idx = opts.indexOf(defaultW);
      if (idx < 0) idx = Math.floor(opts.length / 2);
      state.widthIdx = idx;
      widthSlider.value = String(idx);
    }
  }
  state.startOffset = 0;
  startSlider.value = "0";
  regenerateJitter();
  // 막대 보간 리셋
  state.prevBarHeights = [];
  state.curBarHeights = [];
  state.barLerp = 1.0;

  updateLabels();
  syncSourceButtons();
  saveState();
  render();
}

function parseCsv() {
  const txt = csvInput.value.trim();
  if (!txt) {
    state.data = [];
    state.unit = "값";
  } else {
    const nums = txt.split(/[,\s\n\t]+/).map((s) => parseFloat(s)).filter((v) => !isNaN(v));
    state.data = nums;
    state.unit = "값";
  }
  regenerateJitter();
}

function syncSourceButtons() {
  const btns = sourceRow.querySelectorAll(".source-btn");
  btns.forEach((b) => b.classList.toggle("active", b.dataset.src === state.source));
}

function updateLabels() {
  const w = currentWidth();
  widthVal.textContent = String(w);
  startVal.textContent = String(classStart());
}

// === 막대 부드러운 보간 ===
function startBarLerp() {
  const dist = buildDistribution();
  const targets = dist.classes.map((c) => c.count);
  state.prevBarHeights = state.curBarHeights.slice();
  if (state.prevBarHeights.length !== targets.length) {
    state.prevBarHeights = targets.slice();
  }
  state.curBarHeights = state.prevBarHeights.slice();
  state.barLerp = 0;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  const t0 = performance.now();
  const dur = 200;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    state.barLerp = t;
    if (t < 1) {
      state.rafId = requestAnimationFrame(step);
    } else {
      state.curBarHeights = targets.slice();
      state.barLerp = 1;
      state.rafId = null;
    }
    render();
  };
  state.rafId = requestAnimationFrame(step);
}

// === 단계별 만들기 ===
let playRafId = null;
function playStaged() {
  if (playRafId) {
    cancelAnimationFrame(playRafId);
    playRafId = null;
  }
  state.stage = 1;
  state.stageProgress = 0;
  const stages = [
    { stage: 1, dur: 700 },  // 점 등장
    { stage: 2, dur: 900 },  // 분류 (점 이동)
    { stage: 3, dur: 700 },  // 막대 솟아오름
    { stage: 4, dur: 700 },  // 다각형
  ];
  let idx = 0;
  let t0 = performance.now();
  const tick = (now) => {
    const cur = stages[idx];
    const t = Math.min(1, (now - t0) / cur.dur);
    state.stage = cur.stage;
    state.stageProgress = t;
    render();
    if (t < 1) {
      playRafId = requestAnimationFrame(tick);
    } else {
      idx++;
      if (idx >= stages.length) {
        state.stage = 0;
        state.stageProgress = 1;
        playRafId = null;
        render();
      } else {
        t0 = performance.now();
        playRafId = requestAnimationFrame(tick);
      }
    }
  };
  playRafId = requestAnimationFrame(tick);
}

// === 저장 ===
async function saveState() {
  try {
    if (window.tame && window.tame.storage) {
      await window.tame.storage.set("state", {
        source: state.source,
        widthIdx: state.widthIdx,
        startOffset: state.startOffset,
        showPolygon: state.showPolygon,
        showSd: state.showSd,
        csv: csvInput.value,
      });
    }
  } catch (e) {}
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage) {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.csv === "string") csvInput.value = s.csv;
        if (typeof s.showPolygon === "boolean") {
          state.showPolygon = s.showPolygon;
          polyToggle.checked = s.showPolygon;
        }
        if (typeof s.showSd === "boolean") {
          state.showSd = s.showSd;
          sdToggle.checked = s.showSd;
        }
        if (typeof s.source === "string" && (SAMPLES[s.source] || s.source === "csv")) {
          setSource(s.source);
          if (typeof s.widthIdx === "number") {
            state.widthIdx = s.widthIdx;
            widthSlider.value = String(s.widthIdx);
          }
          if (typeof s.startOffset === "number") {
            state.startOffset = s.startOffset;
            startSlider.value = String(s.startOffset);
          }
          updateLabels();
          render();
          return true;
        }
      }
    }
  } catch (e) {}
  return false;
}

// === 이벤트 ===
sourceRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".source-btn");
  if (!btn) return;
  setSource(btn.dataset.src);
});

csvInput.addEventListener("input", () => {
  parseCsv();
  updateLabels();
  startBarLerp();
  saveState();
});

widthSlider.addEventListener("input", () => {
  state.widthIdx = parseInt(widthSlider.value, 10);
  state.startOffset = 0;
  startSlider.value = "0";
  // jitter 재생성으로 시각 변화 보강 (raw 점 위치 흔들림)
  state.jitterSeedTick = (state.jitterSeedTick || 0) + 1;
  regenerateJitter();
  updateLabels();
  startBarLerp();
  saveState();
  render();
});

startSlider.addEventListener("input", () => {
  state.startOffset = parseInt(startSlider.value, 10);
  updateLabels();
  startBarLerp();
  saveState();
});

polyToggle.addEventListener("change", () => {
  state.showPolygon = polyToggle.checked;
  saveState();
  render();
});

sdToggle.addEventListener("change", () => {
  state.showSd = sdToggle.checked;
  saveState();
  render();
});

playBtn.addEventListener("click", playStaged);

window.addEventListener("resize", render);

document.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  const map = { "1": "scores", "2": "run100", "3": "height", "4": "reading" };
  if (map[e.key]) {
    setSource(map[e.key]);
  } else if (e.key === "[") {
    if (state.widthIdx > 0) {
      state.widthIdx--;
      widthSlider.value = String(state.widthIdx);
      updateLabels(); startBarLerp(); saveState();
    }
  } else if (e.key === "]") {
    const opts = WIDTH_OPTIONS[state.source] || WIDTH_OPTIONS.scores;
    if (state.widthIdx < opts.length - 1) {
      state.widthIdx++;
      widthSlider.value = String(state.widthIdx);
      updateLabels(); startBarLerp(); saveState();
    }
  } else if (e.key === " ") {
    e.preventDefault();
    playStaged();
  } else if (e.key === "p" || e.key === "P") {
    state.showPolygon = !state.showPolygon;
    polyToggle.checked = state.showPolygon;
    saveState();
    render();
  }
});

// === 초기화 ===
async function init() {
  regenerateJitter();
  updateLabels();
  syncSourceButtons();

  const restored = await loadState();
  if (!restored) {
    render();
  }

  // KaTeX defer 로드 후 통계 수식 다시 렌더
  setTimeout(renderStats, 50);
  setTimeout(renderStats, 250);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
