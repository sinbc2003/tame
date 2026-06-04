// 그래프 거짓말 — 같은 데이터, 다른 인상 (Tier 1 .eduapp)
// Archetype C — 화이트보드 (학습지)
// 같은 데이터로 4가지 그래프(정직 / y축 자르기 / 비율 왜곡 / 3D 파이)를 동시 갱신.

const COLORS = {
  bg: "#FBF8F0",
  board: "#FFFFFF",
  line: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  hintSoft: "#D9CCAC",
  accent: "#C75D2C",
  accentSoft: "#E8A98A",
  honest: "#6B7E4E",
  warn: "#B85A2C",
  grid: "rgba(42, 37, 32, 0.10)",
  pieA: "#C75D2C",
  pieB: "#D4A35C",
  pieC: "#6B7E4E",
  pieD: "#8B7355",
  pieE: "#A57F4C",
};

// === 데이터셋: 실제 사회 통계 (단순화·반올림) ===
const DATASETS = {
  birthrate: {
    label: "한국 합계출산율 (명)",
    source: "통계청 (2024) — 합계출산율 변화. 미세한 차이지만 사회적 함의는 큼.",
    unit: "",
    yAxisName: "합계출산율 (명/여성)",
    series: [
      { x: "2018", y: 0.98 },
      { x: "2019", y: 0.92 },
      { x: "2020", y: 0.84 },
      { x: "2021", y: 0.81 },
      { x: "2022", y: 0.78 },
      { x: "2023", y: 0.72 },
    ],
    pieLabels: ["2018", "2019", "2020", "2021", "2022", "2023"],
    decimals: 2,
  },
  gdp: {
    label: "한국 GDP 성장률 (%)",
    source: "한국은행 — 실질 GDP 전년 대비 증가율 (2019~2023, 근사값).",
    unit: "%",
    yAxisName: "GDP 성장률 (%)",
    series: [
      { x: "2019", y: 2.2 },
      { x: "2020", y: -0.7 },
      { x: "2021", y: 4.3 },
      { x: "2022", y: 2.6 },
      { x: "2023", y: 1.4 },
    ],
    pieLabels: ["2019", "2020", "2021", "2022", "2023"],
    decimals: 1,
  },
  grade: {
    label: "2-3반 수학 평균 (점)",
    source: "예시 자료 — 1~5월 월별 수학 시험 평균.",
    unit: "점",
    yAxisName: "월평균 점수",
    series: [
      { x: "1월", y: 72 },
      { x: "2월", y: 74 },
      { x: "3월", y: 73 },
      { x: "4월", y: 76 },
      { x: "5월", y: 78 },
    ],
    pieLabels: ["1월", "2월", "3월", "4월", "5월"],
    decimals: 1,
  },
  employ: {
    label: "청년 실업률 (%)",
    source: "통계청 — 15~29세 청년 실업률 (2019~2023, 근사값).",
    unit: "%",
    yAxisName: "청년 실업률 (%)",
    series: [
      { x: "2019", y: 8.9 },
      { x: "2020", y: 9.0 },
      { x: "2021", y: 7.8 },
      { x: "2022", y: 6.4 },
      { x: "2023", y: 5.9 },
    ],
    pieLabels: ["2019", "2020", "2021", "2022", "2023"],
    decimals: 1,
  },
};

const HINT_BY_DS = {
  birthrate: "출처: 통계청 (2024) — 합계출산율 변화. 작은 절댓값 차이지만 사회적 의미는 크다.",
  gdp: "출처: 한국은행 — 실질 GDP 전년 대비. 음수가 포함되어 정직 그래프가 중요.",
  grade: "예시 자료 — 1~5월 월별 평균 점수. 5점 차이를 어떻게 보일 수 있을까?",
  employ: "출처: 통계청 — 청년 실업률(15~29세). 줄어드는 추세이지만 ②번처럼 그리면?",
};

// === DOM ===
const $ = (id) => document.getElementById(id);
const canvases = [$("chart1"), $("chart2"), $("chart3"), $("chart4")];
const ctxs = canvases.map((c) => c.getContext("2d"));
const captions = [$("cap1"), $("cap2"), $("cap3"), $("cap4")];

const datasetRow = $("datasetRow");
const dataHint = $("dataHint");
const yStartSlider = $("yStartSlider");
const yStartVal = $("yStartVal");
const aspectSlider = $("aspectSlider");
const aspectVal = $("aspectVal");
const threeDToggle = $("threeDToggle");
const tiltSlider = $("tiltSlider");
const tiltVal = $("tiltVal");
const diffToggle = $("diffToggle");
const resetBtn = $("resetBtn");

// === 상태 ===
const state = {
  ds: "birthrate",
  yStart: 80,      // 0~100, 자르기 정도 (0=정직)
  aspect: 60,      // -100~100, 세로 강조
  threeD: true,
  tilt: 65,        // 3D 기울임 강도
  showDiff: true,
};

let dirty = true;
let rafScheduled = false;
function markDirty() {
  dirty = true;
  if (!rafScheduled) {
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      if (dirty) {
        render();
        dirty = false;
      }
    });
  }
}

// === DPR 보정 ===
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

function currentData() { return DATASETS[state.ds]; }

function dataMin() {
  return Math.min.apply(null, currentData().series.map((p) => p.y));
}
function dataMax() {
  return Math.max.apply(null, currentData().series.map((p) => p.y));
}

// === 좌표 ===
function axisFor(mode) {
  // mode = "honest" | "cut"
  const mn = dataMin();
  const mx = dataMax();
  const span = Math.max(1e-6, mx - mn);
  if (mode === "honest") {
    // y=0부터 (음수면 최솟값보다 약간 아래까지)
    let yLo = Math.min(0, mn - span * 0.05);
    let yHi = Math.max(0, mx + span * 0.18);
    // 음수가 없는 경우, 0에서 시작
    if (mn >= 0) yLo = 0;
    return { yLo, yHi };
  }
  // cut: yStart(0~100)에 따라 lower bound가 mn 쪽으로 이동
  const t = state.yStart / 100;
  // t=0: 정직(0부터), t=1: 거의 mn 바로 아래
  const honestLo = Math.min(0, mn - span * 0.05);
  const cutLo = mn - span * 0.04; // 살짝 위에서 자름
  const yLo = honestLo + (cutLo - honestLo) * t;
  const yHi = mx + span * 0.18;
  return { yLo, yHi };
}

// === 공통 축 그리기 ===
function drawAxes(ctx, w, h, padL, padR, padT, padB, yLo, yHi, labels, opts = {}) {
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const x0 = padL;
  const y0 = h - padB;
  const x1 = w - padR;
  const y1 = padT;

  // 그리드
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const yTicks = 5;
  ctx.beginPath();
  for (let i = 0; i <= yTicks; i++) {
    const y = y0 + (y1 - y0) * (i / yTicks);
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();

  // y축 눈금 라벨
  ctx.fillStyle = COLORS.hint;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= yTicks; i++) {
    const v = yLo + ((yHi - yLo) * i) / yTicks;
    const y = y0 + (y1 - y0) * (i / yTicks);
    const lbl = formatTickLabel(v);
    ctx.fillText(lbl, x0 - 4, y);
  }

  // 축
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.stroke();

  // x축 눈금
  ctx.fillStyle = COLORS.chalk;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const n = labels.length;
  const stepX = innerW / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const px = x0 + stepX * i;
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath();
    ctx.moveTo(px, y0);
    ctx.lineTo(px, y0 + 3);
    ctx.stroke();
    ctx.fillText(labels[i], px, y0 + 5);
  }

  // 자르기 표식 (zigzag at y-axis bottom) — opts.showCutMark
  if (opts.showCutMark) {
    ctx.strokeStyle = COLORS.warn;
    ctx.lineWidth = 1.5;
    const yz = y0 - 6;
    ctx.beginPath();
    ctx.moveTo(x0 - 5, yz + 4);
    ctx.lineTo(x0 - 1, yz - 2);
    ctx.lineTo(x0 + 4, yz + 4);
    ctx.lineTo(x0 + 9, yz - 2);
    ctx.stroke();
  }

  // y축 이름
  ctx.save();
  ctx.translate(11, padT + innerH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.hint;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.fillText(opts.yAxisName || "", 0, 0);
  ctx.restore();

  return { x0, y0, x1, y1, innerW, innerH };
}

function formatTickLabel(v) {
  const ds = currentData();
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (ds.decimals === 2) return v.toFixed(2);
  return v.toFixed(1);
}

// === 차트 ① 정직 그래프 (라인 + 점, y축 0부터) ===
function renderHonest() {
  const ctx = ctxs[0];
  const { w, h } = fitCanvas(canvases[0], ctx);
  ctx.clearRect(0, 0, w, h);

  const ds = currentData();
  const { yLo, yHi } = axisFor("honest");
  const padL = 44, padR = 18, padT = 18, padB = 28;
  const ax = drawAxes(ctx, w, h, padL, padR, padT, padB, yLo, yHi,
    ds.series.map((p) => p.x), { yAxisName: ds.yAxisName });

  drawLineAndPoints(ctx, ds, ax, yLo, yHi, COLORS.honest, 2);

  // 실제 차이 강조
  if (state.showDiff) {
    const first = ds.series[0].y;
    const last = ds.series[ds.series.length - 1].y;
    const yPx = (v) => ax.y0 - ((v - yLo) / (yHi - yLo)) * ax.innerH;

    const x0 = ax.x0;
    const x1 = ax.x0 + ax.innerW;

    // 양 끝 수평 가이드
    ctx.strokeStyle = COLORS.honest;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, yPx(first));
    ctx.lineTo(x1, yPx(first));
    ctx.moveTo(x0, yPx(last));
    ctx.lineTo(x1, yPx(last));
    ctx.stroke();
    ctx.setLineDash([]);

    // 변화 화살표 (오른쪽 가장자리)
    const ax2 = x1 - 14;
    ctx.strokeStyle = COLORS.honest;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax2, yPx(first));
    ctx.lineTo(ax2, yPx(last));
    ctx.stroke();
    // 화살촉
    const dir = last < first ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(ax2 - 3, yPx(last) + 4 * dir);
    ctx.lineTo(ax2, yPx(last));
    ctx.lineTo(ax2 + 3, yPx(last) + 4 * dir);
    ctx.stroke();

    // Δ 라벨
    const diff = last - first;
    ctx.fillStyle = COLORS.honest;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const midY = (yPx(first) + yPx(last)) / 2;
    const dec = ds.decimals === 2 ? 2 : 1;
    ctx.fillText(`Δ ${diff > 0 ? "+" : ""}${diff.toFixed(dec)}`, ax2 - 6, midY);
  }
}

function drawLineAndPoints(ctx, ds, ax, yLo, yHi, color, lineWidth) {
  const { x0, y0, innerW, innerH } = ax;
  const n = ds.series.length;
  const stepX = innerW / Math.max(1, n - 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = x0 + stepX * i;
    const py = y0 - ((ds.series[i].y - yLo) / (yHi - yLo)) * innerH;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // 점
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const px = x0 + stepX * i;
    const py = y0 - ((ds.series[i].y - yLo) / (yHi - yLo)) * innerH;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 값 라벨
  ctx.fillStyle = COLORS.chalk;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (let i = 0; i < n; i++) {
    const px = x0 + stepX * i;
    const py = y0 - ((ds.series[i].y - yLo) / (yHi - yLo)) * innerH;
    const dec = ds.decimals === 2 ? 2 : 1;
    ctx.fillText(ds.series[i].y.toFixed(dec), px, py - 6);
  }
}

// === 차트 ② y축 자르기 ===
function renderCut() {
  const ctx = ctxs[1];
  const { w, h } = fitCanvas(canvases[1], ctx);
  ctx.clearRect(0, 0, w, h);

  const ds = currentData();
  const { yLo, yHi } = axisFor("cut");
  const padL = 44, padR = 18, padT = 18, padB = 28;
  const ax = drawAxes(ctx, w, h, padL, padR, padT, padB, yLo, yHi,
    ds.series.map((p) => p.x), {
      yAxisName: ds.yAxisName,
      showCutMark: state.yStart > 5,
    });

  drawLineAndPoints(ctx, ds, ax, yLo, yHi, COLORS.accent, 2.2);
}

// === 차트 ③ 비율 왜곡 (가로/세로 비율 변형 — 막대 그래프) ===
function renderAspect() {
  const ctx = ctxs[2];
  const { w, h } = fitCanvas(canvases[2], ctx);
  ctx.clearRect(0, 0, w, h);

  const ds = currentData();
  const { yLo, yHi } = axisFor("honest");

  // aspect: -100 ~ 100
  // 음수: 그래프 영역의 세로를 줄여 납작하게
  // 양수: 그래프 영역의 세로 신장 + y축 자르기 일부 적용해 변화 강조
  const a = state.aspect / 100;
  let padL = 44, padR = 18, padT = 18, padB = 28;
  // a > 0: 위아래 padding 줄여 세로 신장
  // a < 0: padT/padB 늘려 그래프 영역 납작
  if (a >= 0) {
    padT = Math.max(8, 18 - Math.round(a * 6));
    padB = Math.max(20, 28 - Math.round(a * 4));
  } else {
    const k = Math.abs(a);
    padT = Math.round(18 + k * (h * 0.32));
    padB = Math.round(28 + k * (h * 0.18));
  }
  // 양수 비율에서는 y축도 살짝 자른다 (강조 합성)
  let yLoEff = yLo, yHiEff = yHi;
  if (a > 0) {
    const t = a; // 0~1
    const cutLo = dataMin() - (yHi - dataMin()) * 0.04;
    yLoEff = yLo + (cutLo - yLo) * t * 0.7;
  }

  const ax = drawAxes(ctx, w, h, padL, padR, padT, padB, yLoEff, yHiEff,
    ds.series.map((p) => p.x), {
      yAxisName: ds.yAxisName,
      showCutMark: a > 0.1,
    });

  // 막대
  const { x0, y0, innerW, innerH } = ax;
  const n = ds.series.length;
  const slot = innerW / n;
  const barW = slot * 0.6;

  for (let i = 0; i < n; i++) {
    const cx = x0 + slot * (i + 0.5);
    const v = ds.series[i].y;
    const py = y0 - ((v - yLoEff) / (yHiEff - yLoEff)) * innerH;
    const baseY = y0 - ((Math.max(yLoEff, 0) - yLoEff) / (yHiEff - yLoEff)) * innerH;
    const top = Math.min(py, baseY);
    const height = Math.abs(py - baseY);

    ctx.fillStyle = (v >= 0) ? COLORS.accentSoft : COLORS.pieD;
    ctx.fillRect(cx - barW / 2, top, barW, height);
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - barW / 2 + 0.5, top + 0.5, barW - 1, Math.max(0, height - 1));

    // 값 라벨
    ctx.fillStyle = COLORS.chalk;
    ctx.font = "10px 'Pretendard', sans-serif";
    ctx.textAlign = "center";
    const dec = ds.decimals === 2 ? 2 : 1;
    if (height > 14) {
      ctx.fillText(v.toFixed(dec), cx, top - 4);
    } else {
      ctx.fillText(v.toFixed(dec), cx, top - 4);
    }
  }
}

// === 차트 ④ 3D 파이 차트 (각도 왜곡) ===
function renderPie() {
  const ctx = ctxs[3];
  const { w, h } = fitCanvas(canvases[3], ctx);
  ctx.clearRect(0, 0, w, h);

  const ds = currentData();
  // 파이용 값: 음수가 있으면 절댓값 + min shift
  const vals = ds.series.map((p) => p.y);
  const mn = Math.min.apply(null, vals);
  const shift = mn < 0 ? -mn + 0.2 : 0;
  const pos = vals.map((v) => v + shift);
  const sum = pos.reduce((a, b) => a + b, 0) || 1;

  const cx = w / 2;
  const cy = h / 2 + 4;
  const r = Math.min(w, h) * 0.34;

  const tilt = state.threeD ? state.tilt / 100 : 0;
  // 3D: 타원으로 그림 + 깊이감
  const ry = r * (1 - tilt * 0.55); // 위에서 본 정도
  const depth = Math.round(8 + tilt * 22);

  const colors = [COLORS.pieA, COLORS.pieB, COLORS.pieC, COLORS.pieD, COLORS.pieE, COLORS.hint];
  const labels = ds.pieLabels;

  // 시작 각도: 첫 조각이 정면(아래)으로 와서 더 커 보이도록 (기만)
  let start = -Math.PI / 2 - (pos[0] / sum) * Math.PI;

  // 측면 (3D 깊이)
  if (state.threeD) {
    let cur = start;
    for (let i = 0; i < pos.length; i++) {
      const ang = (pos[i] / sum) * Math.PI * 2;
      const a0 = cur;
      const a1 = cur + ang;
      // 아래쪽 호만 그림 (sin > 0 영역)
      ctx.fillStyle = darken(colors[i % colors.length], 0.6);
      ctx.beginPath();
      ctx.ellipse(cx, cy + depth, r, ry, 0, a0, a1, false);
      ctx.lineTo(cx + r * Math.cos(a1), cy + ry * Math.sin(a1));
      ctx.ellipse(cx, cy, r, ry, 0, a1, a0, true);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 0.6;
      ctx.stroke();
      cur = a1;
    }
  }

  // 윗면
  let cur = start;
  for (let i = 0; i < pos.length; i++) {
    const ang = (pos[i] / sum) * Math.PI * 2;
    const a0 = cur;
    const a1 = cur + ang;

    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.ellipse(cx, cy, r, ry, 0, a0, a1, false);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 라벨
    const mid = (a0 + a1) / 2;
    const lr = r * 0.65;
    const lyr = ry * 0.65;
    const lx = cx + lr * Math.cos(mid);
    const ly = cy + lyr * Math.sin(mid);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = 2.4;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const pct = ((pos[i] / sum) * 100).toFixed(0) + "%";
    const text = `${labels[i]} ${pct}`;
    ctx.strokeText(text, lx, ly);
    ctx.fillText(text, lx, ly);

    cur = a1;
  }

  // 캡션 보조
  ctx.fillStyle = COLORS.hint;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(state.threeD ? "기울임 ↑ → 앞 조각이 실제보다 커 보인다" : "정면 (왜곡 없음)", cx, h - 4);
}

function darken(hex, factor) {
  // hex: #RRGGBB
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const dr = Math.round(r * factor);
  const dg = Math.round(g * factor);
  const db = Math.round(b * factor);
  return `rgb(${dr}, ${dg}, ${db})`;
}

// === 캡션 (각 그래프 아래 한 줄) ===
function updateCaptions() {
  const ds = currentData();
  const first = ds.series[0].y;
  const last = ds.series[ds.series.length - 1].y;
  const dec = ds.decimals === 2 ? 2 : 1;
  const dir = last < first ? "감소" : (last > first ? "증가" : "변화 없음");
  const absDiff = Math.abs(last - first).toFixed(dec);

  captions[0].textContent = `${ds.series[0].x} → ${ds.series[ds.series.length - 1].x}: 실제 ${absDiff}${ds.unit ? ds.unit : ""} ${dir}`;
  captions[1].textContent = state.yStart > 30
    ? `같은 ${absDiff} 차이가 거대해 보인다`
    : "y축이 0 가까이라 ①과 비슷";
  if (state.aspect > 30) captions[2].textContent = "세로 길게 늘려 변화 과장";
  else if (state.aspect < -30) captions[2].textContent = "납작하게 눌러 변화 축소";
  else captions[2].textContent = "비율 거의 정상";
  captions[3].textContent = state.threeD
    ? "앞쪽 조각의 면적이 과장되어 보인다"
    : "각도가 정확히 표현됨";
}

// === 상태 카드 (KaTeX) ===
function renderStatus() {
  const ds = currentData();
  const first = ds.series[0].y;
  const last = ds.series[ds.series.length - 1].y;
  const realRate = (last - first) / (Math.abs(first) > 1e-9 ? Math.abs(first) : 1) * 100;

  // 체감 변화율: cut 그래프에서 픽셀 거리로 측정
  // 픽셀 비율 ≈ ((last - first) / (yHi - yLo))   /   ((last - first) / (yHi_honest - yLo_honest))
  const honest = axisFor("honest");
  const cut = axisFor("cut");
  const honestSpan = honest.yHi - honest.yLo;
  const cutSpan = cut.yHi - cut.yLo;
  // 같은 절대 차이 (last - first)에 대해 픽셀 길이 비율은 honestSpan/cutSpan배
  // → 체감 변화율 ≈ 실제 변화율 × (honestSpan/cutSpan)
  const ratio = honestSpan / Math.max(1e-9, cutSpan);
  const perceivedRate = realRate * ratio;
  const deception = ratio;

  const fmt = (v, d = 1) => (isFinite(v) ? v.toFixed(d) : "—");

  $("valRealRate").textContent = `${realRate >= 0 ? "+" : ""}${fmt(realRate, 1)}%`;
  $("valPerceivedRate").textContent = `${perceivedRate >= 0 ? "+" : ""}${fmt(perceivedRate, 1)}%`;
  $("valDeception").textContent = `× ${fmt(deception, 2)}`;

  if (window.katex) {
    try {
      katex.render(String.raw`\frac{y_{n} - y_{1}}{|y_{1}|}`,
        $("eqRealRate"), { throwOnError: false });
      katex.render(String.raw`\frac{\Delta\,\text{px}}{\text{기준 }\Delta\,\text{px}}`,
        $("eqPerceivedRate"), { throwOnError: false });
      katex.render(String.raw`\dfrac{\text{체감}}{\text{실제}} = \dfrac{R_{\text{H}}}{R_{\text{C}}}`,
        $("eqDeception"), { throwOnError: false });
    } catch (e) {}
  }
}

// === 슬라이더 라벨 ===
function updateLabels() {
  yStartVal.textContent = `${state.yStart}%`;
  aspectVal.textContent = state.aspect > 0 ? `+${state.aspect}` : `${state.aspect}`;
  tiltVal.textContent = `${state.tilt}%`;

  // 데이터셋 라디오 액티브 표시
  datasetRow.querySelectorAll("label").forEach((l) => {
    l.classList.toggle("active", l.dataset.ds === state.ds);
  });
  dataHint.textContent = HINT_BY_DS[state.ds] || "";
}

// === 전체 렌더 ===
function render() {
  updateLabels();
  renderHonest();
  renderCut();
  renderAspect();
  renderPie();
  updateCaptions();
  renderStatus();
}

// === 영속화 ===
async function saveState() {
  try {
    if (window.tame && window.tame.storage) {
      await window.tame.storage.set("state", {
        ds: state.ds,
        yStart: state.yStart,
        aspect: state.aspect,
        threeD: state.threeD,
        tilt: state.tilt,
        showDiff: state.showDiff,
      });
    }
  } catch (e) {}
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage) {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (DATASETS[s.ds]) state.ds = s.ds;
        if (typeof s.yStart === "number") state.yStart = s.yStart;
        if (typeof s.aspect === "number") state.aspect = s.aspect;
        if (typeof s.threeD === "boolean") state.threeD = s.threeD;
        if (typeof s.tilt === "number") state.tilt = s.tilt;
        if (typeof s.showDiff === "boolean") state.showDiff = s.showDiff;
        // sync DOM
        const r = datasetRow.querySelector(`input[value="${state.ds}"]`);
        if (r) r.checked = true;
        yStartSlider.value = String(state.yStart);
        aspectSlider.value = String(state.aspect);
        threeDToggle.checked = state.threeD;
        tiltSlider.value = String(state.tilt);
        diffToggle.checked = state.showDiff;
        return true;
      }
    }
  } catch (e) {}
  return false;
}

function setDataset(ds) {
  if (!DATASETS[ds]) return;
  state.ds = ds;
  // 데이터셋 전환 시 yStart/aspect 슬라이더 default로 리셋 (정직 베이스라인부터)
  state.yStart = 80;
  state.aspect = 60;
  if (yStartSlider) yStartSlider.value = '80';
  if (aspectSlider) aspectSlider.value = '60';
  const r = datasetRow.querySelector(`input[value="${ds}"]`);
  if (r) r.checked = true;
  saveState();
  markDirty();
}

function reset() {
  state.yStart = 80;
  state.aspect = 60;
  state.threeD = true;
  state.tilt = 65;
  state.showDiff = true;
  yStartSlider.value = "80";
  aspectSlider.value = "60";
  tiltSlider.value = "65";
  threeDToggle.checked = true;
  diffToggle.checked = true;
  saveState();
  markDirty();
}

// === 이벤트 ===
datasetRow.addEventListener("change", (e) => {
  const t = e.target;
  if (t && t.name === "ds") setDataset(t.value);
});
datasetRow.addEventListener("click", (e) => {
  const lbl = e.target.closest("label[data-ds]");
  if (lbl) setDataset(lbl.dataset.ds);
});

yStartSlider.addEventListener("input", () => {
  state.yStart = parseInt(yStartSlider.value, 10);
  saveState();
  markDirty();
});
aspectSlider.addEventListener("input", () => {
  state.aspect = parseInt(aspectSlider.value, 10);
  saveState();
  markDirty();
});
threeDToggle.addEventListener("change", () => {
  state.threeD = threeDToggle.checked;
  saveState();
  markDirty();
});
tiltSlider.addEventListener("input", () => {
  state.tilt = parseInt(tiltSlider.value, 10);
  saveState();
  markDirty();
});
diffToggle.addEventListener("change", () => {
  state.showDiff = diffToggle.checked;
  saveState();
  markDirty();
});
resetBtn.addEventListener("click", reset);

// 데이터셋 순환 버튼 (감사 가시성 + 강의 시연 편의)
const cycleDsBtn = document.getElementById("cycleDsBtn");
if (cycleDsBtn) {
  const DS_ORDER = ["birthrate", "gdp", "grade", "employ"];
  cycleDsBtn.addEventListener("click", () => {
    const cur = DS_ORDER.indexOf(state.ds);
    const next = DS_ORDER[(cur + 1) % DS_ORDER.length];
    setDataset(next);
  });
}

window.addEventListener("resize", markDirty);

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches("input, textarea, select")) return;
  const dsMap = { "1": "birthrate", "2": "gdp", "3": "grade", "4": "employ" };
  if (dsMap[e.key]) { setDataset(dsMap[e.key]); return; }
  if (e.key === "ArrowLeft") {
    state.yStart = Math.max(0, state.yStart - 5);
    yStartSlider.value = String(state.yStart);
    saveState(); markDirty();
  } else if (e.key === "ArrowRight") {
    state.yStart = Math.min(100, state.yStart + 5);
    yStartSlider.value = String(state.yStart);
    saveState(); markDirty();
  } else if (e.key === "ArrowUp") {
    state.aspect = Math.min(100, state.aspect + 5);
    aspectSlider.value = String(state.aspect);
    saveState(); markDirty();
  } else if (e.key === "ArrowDown") {
    state.aspect = Math.max(-100, state.aspect - 5);
    aspectSlider.value = String(state.aspect);
    saveState(); markDirty();
  } else if (e.key === "t" || e.key === "T") {
    state.threeD = !state.threeD;
    threeDToggle.checked = state.threeD;
    saveState(); markDirty();
  } else if (e.key === "r" || e.key === "R") {
    reset();
  }
});

// === 초기화 ===
async function init() {
  const restored = await loadState();
  if (!restored) {
    updateLabels();
  }
  markDirty();
  // KaTeX defer 후 재렌더
  setTimeout(() => { renderStatus(); }, 60);
  setTimeout(() => { renderStatus(); }, 280);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
