// 확률 시뮬레이터 — 큰 수의 법칙 (Tier 1 .eduapp)
// 3 modes: coin / dice / pi (Monte-Carlo)

const COLORS = {
  bg: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",
};

const DICE_PALETTE = [
  "#D4A35C",
  "#C99A4F",
  "#BB8B40",
  "#A57F4C",
  "#8E6A38",
  "#6B4F2E",
];

const titleEl = document.getElementById("title");
const ctrlTitleEl = document.getElementById("ctrlTitle");
const ctrlLeadEl = document.getElementById("ctrlLead");
const totalNEl = document.getElementById("totalN");
const statsEl = document.getElementById("stats");
const mainTitleEl = document.getElementById("mainTitle");
const subTitleEl = document.getElementById("subTitle");
const subPanel = document.getElementById("subPanel");
const canvasesEl = document.getElementById("canvases");
const mainCanvas = document.getElementById("mainCanvas");
const subCanvas = document.getElementById("subCanvas");
const mainCtx = mainCanvas.getContext("2d");
const subCtx = subCanvas.getContext("2d");

const speedSlider = document.getElementById("speed");
const speedVal = document.getElementById("speedVal");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("reset");
const tabBtns = document.querySelectorAll(".tabs button");
const addBtns = document.querySelectorAll("[data-add]");

const MODES = {
  coin: {
    title: "동전 던지기 — 앞면이 정말 절반 나올까?",
    name: "동전 던지기",
    lead: "시행을 늘릴수록 앞면 비율이 $0.5$에 가까워지는지 직접 확인해 보세요.",
    twoRow: true,
  },
  dice: {
    title: "주사위 던지기 — 각 눈이 $\\frac{1}{6}$ 가까이 나올까?",
    name: "주사위 던지기",
    lead: "1부터 6까지 각 눈의 빈도가 이론값 $\\frac{1}{6} \\approx 0.1667$에 수렴하는지 살펴보세요.",
    twoRow: true,
  },
  pi: {
    title: "몬테카를로로 $\\pi$를 추정한다",
    name: "$\\pi$ 추정 (몬테카를로)",
    lead: "$1\\times 1$ 정사각형에 무작위 점을 찍고 사분원 안에 들어간 비율 $\\times\\, 4 \\approx \\pi$. 점이 쌓일수록 추정값이 $\\pi$에 다가갑니다.",
    twoRow: false,
  },
};

let mode = "pi";

const state = {
  coin: {
    n: 0,
    counts: [0, 0],   // 0=앞면, 1=뒷면
    history: [],      // {n, p} (앞면 비율) — 표본 추출
    sampleEvery: 1,
  },
  dice: {
    n: 0,
    counts: [0, 0, 0, 0, 0, 0],
    history: [],
    sampleEvery: 1,
  },
  pi: {
    n: 0,
    inside: 0,
    points: [],       // {x, y, in} (캔버스 좌표 0..1)
    history: [],      // {n, est}
    sampleEvery: 1,
    maxPoints: 8000,  // 점 누적 상한 (시각화용)
  },
};

let autoOn = false;
let rafId = null;
let frameAcc = 0;
let logXAxis = false;     // 시간그래프 x축 로그 스케일
let soundOn = false;
let audioCtx = null;

// --- Sound (Web Audio API) ---
function ensureAudio() {
  if (!soundOn) return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (_) { return null; }
  }
  return audioCtx;
}

function playClick(freq, dur) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq || 440, ctx.currentTime);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (dur || 0.06));
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + (dur || 0.06) + 0.02);
}

// --- KaTeX rendering for $...$ tokens ---
function renderTexInString(html) {
  // 단순 토큰 치환 — $...$ 사이를 KaTeX 인라인으로
  if (typeof window.katex === "undefined") return html;
  return html.replace(/\$([^$]+)\$/g, (_, tex) => {
    try {
      return window.katex.renderToString(tex, { throwOnError: false, strict: "ignore" });
    } catch (_) {
      return tex;
    }
  });
}

function trialsPerFrame() {
  const v = parseInt(speedSlider.value, 10);
  return Math.max(1, Math.round(v / 60));
}

function speedLabel() {
  const v = parseInt(speedSlider.value, 10);
  return `초당 약 ${v}회`;
}

// --- DPR fitting ---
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

// --- Sampling helper for history (cap to ~600 points) ---
function pushHistory(arr, datum, opts) {
  arr.push(datum);
  // thinning: when over MAX, drop every other entry
  const MAX = 600;
  if (arr.length > MAX) {
    for (let i = 1, j = 1; i < arr.length; i += 2, j++) {
      arr[j] = arr[i];
    }
    arr.length = Math.ceil(arr.length / 2);
    opts.sampleEvery *= 2;
  }
}

// --- Trials ---
function trialCoin(k) {
  const s = state.coin;
  for (let i = 0; i < k; i++) {
    const r = Math.random() < 0.5 ? 0 : 1;
    s.counts[r]++;
    s.n++;
    if (s.n % s.sampleEvery === 0) {
      pushHistory(s.history, { n: s.n, p: s.counts[0] / s.n }, s);
    }
  }
}

function trialDice(k) {
  const s = state.dice;
  for (let i = 0; i < k; i++) {
    const r = (Math.random() * 6) | 0;
    s.counts[r]++;
    s.n++;
    if (s.n % s.sampleEvery === 0) {
      // store all 6 ratios as a snapshot
      const snap = s.counts.map((c) => c / s.n);
      pushHistory(s.history, { n: s.n, p: snap }, s);
    }
  }
}

function trialPi(k) {
  const s = state.pi;
  for (let i = 0; i < k; i++) {
    const x = Math.random();
    const y = Math.random();
    const inside = x * x + y * y <= 1;
    if (inside) s.inside++;
    s.n++;
    // 누적 점 표시 — 상한
    if (s.points.length < s.maxPoints) {
      s.points.push({ x, y, inside });
    }
    if (s.n % s.sampleEvery === 0) {
      pushHistory(s.history, { n: s.n, est: (s.inside / s.n) * 4 }, s);
    }
  }
}

function addTrials(k) {
  if (mode === "coin") trialCoin(k);
  else if (mode === "dice") trialDice(k);
  else if (mode === "pi") trialPi(k);
  render();
}

function resetCurrent() {
  if (mode === "coin") {
    state.coin = { n: 0, counts: [0, 0], history: [], sampleEvery: 1 };
  } else if (mode === "dice") {
    state.dice = { n: 0, counts: [0, 0, 0, 0, 0, 0], history: [], sampleEvery: 1 };
  } else if (mode === "pi") {
    state.pi = { n: 0, inside: 0, points: [], history: [], sampleEvery: 1, maxPoints: 8000 };
  }
  render();
}

// --- Drawing helpers ---
function drawBackground(ctx, w, h) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);
}

function drawAxes(ctx, w, h, padL, padR, padT, padB, yTicks, yMax, xLabel) {
  const x0 = padL;
  const x1 = w - padR;
  const y0 = h - padB;
  const y1 = padT;

  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= yTicks; i++) {
    const y = y0 + (y1 - y0) * (i / yTicks);
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();

  ctx.strokeStyle = COLORS.muted;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.stroke();

  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= yTicks; i++) {
    const v = (yMax * i) / yTicks;
    const y = y0 + (y1 - y0) * (i / yTicks);
    ctx.fillText(v.toFixed(2), x0 - 6, y);
  }
  if (xLabel) {
    ctx.textAlign = "right";
    ctx.fillText(xLabel, x1, y0 + 16);
  }

  return { x0, x1, y0, y1 };
}

function drawDashedLine(ctx, x0, x1, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.restore();
}

// --- Mode renderers ---
function renderCoinBars() {
  const { w, h } = fitCanvas(mainCanvas, mainCtx);
  const ctx = mainCtx;
  drawBackground(ctx, w, h);

  const padL = 60, padR = 40, padT = 30, padB = 50;
  const { x0, x1, y0, y1 } = drawAxes(ctx, w, h, padL, padR, padT, padB, 5, 1, "결과");

  drawDashedLine(ctx, x0, x1, y0 + (y1 - y0) * 0.5, COLORS.accent);
  ctx.fillStyle = COLORS.accent;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("이론값 0.5", x1 - 80, y0 + (y1 - y0) * 0.5 - 6);

  const s = state.coin;
  const labels = ["앞면 (H)", "뒷면 (T)"];
  const colors = [COLORS.primary, COLORS.accent];
  const ratios = s.n > 0 ? [s.counts[0] / s.n, s.counts[1] / s.n] : [0, 0];

  const innerW = x1 - x0;
  const barW = Math.min(180, innerW * 0.32);
  const gap = (innerW - barW * 2) / 3;

  for (let i = 0; i < 2; i++) {
    const bx = x0 + gap + i * (barW + gap);
    const r = ratios[i];
    const bh = (y0 - y1) * r;
    const by = y0 - bh;

    ctx.fillStyle = colors[i] + "33";
    ctx.fillRect(bx, y1, barW, y0 - y1);

    ctx.fillStyle = colors[i];
    ctx.fillRect(bx, by, barW, bh);

    ctx.fillStyle = COLORS.curve;
    ctx.font = "13px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.fillText(labels[i], bx + barW / 2, y0 + 18);
    ctx.font = "16px D2Coding, monospace";
    ctx.fillStyle = COLORS.curve;
    ctx.fillText(r.toFixed(4), bx + barW / 2, by - 8);
    ctx.font = "11px D2Coding, monospace";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`${s.counts[i]}회`, bx + barW / 2, y0 + 34);
  }
}

function renderCoinTime() {
  const { w, h } = fitCanvas(subCanvas, subCtx);
  const ctx = subCtx;
  drawBackground(ctx, w, h);

  const padL = 60, padR = 40, padT = 24, padB = 40;
  const { x0, x1, y0, y1 } = drawAxes(ctx, w, h, padL, padR, padT, padB, 4, 1, "시행 횟수 →");

  drawDashedLine(ctx, x0, x1, y0 + (y1 - y0) * 0.5, COLORS.accent);

  const s = state.coin;
  if (s.history.length < 2) return;
  const maxN = s.history[s.history.length - 1].n;

  ctx.strokeStyle = COLORS.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < s.history.length; i++) {
    const pt = s.history[i];
    const px = x0 + (x1 - x0) * mapXAxis(pt.n, maxN);
    const py = y0 + (y1 - y0) * pt.p;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`N = ${maxN}${logXAxis ? " (log x)" : ""}`, x1, y0 + 16);
}

function mapXAxis(n, maxN) {
  if (!logXAxis || maxN <= 1) return n / maxN;
  return Math.log(n + 1) / Math.log(maxN + 1);
}

function renderDiceBars() {
  const { w, h } = fitCanvas(mainCanvas, mainCtx);
  const ctx = mainCtx;
  drawBackground(ctx, w, h);

  const padL = 60, padR = 40, padT = 30, padB = 50;
  const yMax = 0.4;
  const { x0, x1, y0, y1 } = drawAxes(ctx, w, h, padL, padR, padT, padB, 4, yMax, "주사위 눈");

  const theoryY = y0 + (y1 - y0) * (1 / 6 / yMax);
  drawDashedLine(ctx, x0, x1, theoryY, COLORS.accent);
  ctx.fillStyle = COLORS.accent;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("이론값 1/6 ≈ 0.1667", x1 - 150, theoryY - 6);

  const s = state.dice;
  const innerW = x1 - x0;
  const barW = (innerW * 0.85) / 6;
  const gap = (innerW - barW * 6) / 7;

  for (let i = 0; i < 6; i++) {
    const r = s.n > 0 ? s.counts[i] / s.n : 0;
    const bx = x0 + gap + i * (barW + gap);
    const bh = (y0 - y1) * (r / yMax);
    const by = y0 - bh;
    const c = DICE_PALETTE[i];

    ctx.fillStyle = c + "26";
    ctx.fillRect(bx, y1, barW, y0 - y1);

    ctx.fillStyle = c;
    ctx.fillRect(bx, by, barW, bh);

    ctx.fillStyle = COLORS.curve;
    ctx.font = "13px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), bx + barW / 2, y0 + 18);
    ctx.font = "12px D2Coding, monospace";
    ctx.fillText(r.toFixed(4), bx + barW / 2, by - 6);
    ctx.font = "10px D2Coding, monospace";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`${s.counts[i]}`, bx + barW / 2, y0 + 32);
  }
}

function renderDiceTime() {
  const { w, h } = fitCanvas(subCanvas, subCtx);
  const ctx = subCtx;
  drawBackground(ctx, w, h);

  const padL = 60, padR = 40, padT = 24, padB = 40;
  const yMax = 0.4;
  const { x0, x1, y0, y1 } = drawAxes(ctx, w, h, padL, padR, padT, padB, 4, yMax, "시행 횟수 →");

  const theoryY = y0 + (y1 - y0) * (1 / 6 / yMax);
  drawDashedLine(ctx, x0, x1, theoryY, COLORS.accent);

  const s = state.dice;
  if (s.history.length < 2) return;
  const maxN = s.history[s.history.length - 1].n;

  for (let face = 0; face < 6; face++) {
    ctx.strokeStyle = DICE_PALETTE[face];
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < s.history.length; i++) {
      const pt = s.history[i];
      const px = x0 + (x1 - x0) * mapXAxis(pt.n, maxN);
      const py = y0 + (y1 - y0) * (pt.p[face] / yMax);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`N = ${maxN}`, x1, y0 + 16);
}

function renderPi() {
  const { w, h } = fitCanvas(mainCanvas, mainCtx);
  const ctx = mainCtx;
  drawBackground(ctx, w, h);

  // 좌측: 점 누적 캔버스(정사각형 영역) / 우측: 추정값 시간그래프
  const margin = 24;
  const sqSize = Math.min(w * 0.55, h - margin * 2);
  const sqX = margin;
  const sqY = (h - sqSize) / 2;

  // 정사각형 배경
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1.5;
  ctx.fillRect(sqX, sqY, sqSize, sqSize);
  ctx.strokeRect(sqX, sqY, sqSize, sqSize);

  // 사분원 채우기 (중심 좌하단, 반지름 sqSize)
  ctx.save();
  ctx.fillStyle = COLORS.success + "22";
  ctx.beginPath();
  ctx.moveTo(sqX, sqY + sqSize);
  ctx.arc(sqX, sqY + sqSize, sqSize, -Math.PI / 2, 0, false);
  ctx.lineTo(sqX, sqY + sqSize);
  ctx.fill();
  ctx.strokeStyle = COLORS.success;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sqX, sqY + sqSize, sqSize, -Math.PI / 2, 0, false);
  ctx.stroke();
  ctx.restore();

  // 점들
  const s = state.pi;
  for (let i = 0; i < s.points.length; i++) {
    const p = s.points[i];
    const px = sqX + p.x * sqSize;
    const py = sqY + sqSize - p.y * sqSize;
    ctx.fillStyle = p.inside ? COLORS.accent : COLORS.muted;
    ctx.globalAlpha = p.inside ? 0.7 : 0.45;
    ctx.fillRect(px - 1, py - 1, 2, 2);
  }
  ctx.globalAlpha = 1;

  // 라벨
  ctx.fillStyle = COLORS.curve;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("1×1 정사각형", sqX + 8, sqY + 18);
  ctx.fillStyle = COLORS.success;
  ctx.fillText("사분원 (반지름 1)", sqX + 8, sqY + 36);

  // 우측 시간그래프 영역
  const gx0 = sqX + sqSize + margin * 1.2;
  const gx1 = w - margin;
  const gy0 = sqY + sqSize - 10;
  const gy1 = sqY + 60;

  // y축 범위: π를 중심으로 ±0.6 표시
  const yMin = Math.PI - 0.8;
  const yMax = Math.PI + 0.8;

  // 그리드
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const y = gy0 + (gy1 - gy0) * (i / 4);
    ctx.moveTo(gx0, y);
    ctx.lineTo(gx1, y);
  }
  ctx.stroke();

  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const v = yMin + (yMax - yMin) * (1 - i / 4);
    const y = gy0 + (gy1 - gy0) * (i / 4);
    ctx.fillText(v.toFixed(3), gx0 - 6, y + 4);
  }

  ctx.strokeStyle = COLORS.muted;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(gx0, gy0);
  ctx.lineTo(gx1, gy0);
  ctx.moveTo(gx0, gy0);
  ctx.lineTo(gx0, gy1);
  ctx.stroke();

  // π 가이드선
  const piY = gy0 + (gy1 - gy0) * (1 - (Math.PI - yMin) / (yMax - yMin));
  drawDashedLine(ctx, gx0, gx1, piY, COLORS.accent);
  ctx.fillStyle = COLORS.accent;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`π ≈ ${Math.PI.toFixed(6)}`, gx0 + 8, piY - 6);

  // 추정 곡선
  if (s.history.length >= 2) {
    const maxN = s.history[s.history.length - 1].n;
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < s.history.length; i++) {
      const pt = s.history[i];
      const px = gx0 + (gx1 - gx0) * mapXAxis(pt.n, maxN);
      let v = pt.est;
      if (v < yMin) v = yMin;
      if (v > yMax) v = yMax;
      const py = gy0 + (gy1 - gy0) * (1 - (v - yMin) / (yMax - yMin));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 우측 큰 추정값 표시
  const est = s.n > 0 ? (s.inside / s.n) * 4 : 0;
  ctx.fillStyle = COLORS.curve;
  ctx.font = "bold 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("추정 π", gx0, sqY + 24);
  ctx.font = "bold 28px D2Coding, monospace";
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(s.n > 0 ? est.toFixed(6) : "—", gx0, sqY + 52);
}

// --- Stats panel ---
function setStatsHtml(html) {
  statsEl.innerHTML = renderTexInString(html);
}
function renderStats() {
  if (mode === "coin") {
    const s = state.coin;
    const r0 = s.n > 0 ? s.counts[0] / s.n : 0;
    const r1 = s.n > 0 ? s.counts[1] / s.n : 0;
    const err = s.n > 0 ? Math.abs(r0 - 0.5) : 0;
    setStatsHtml(`
      <div class="row"><span class="k">총 시행</span><span class="v">${s.n.toLocaleString()}</span></div>
      <hr>
      <div class="row"><span class="k">앞면 (H)</span><span class="v">${s.counts[0].toLocaleString()}</span></div>
      <div class="row"><span class="k">앞면 비율</span><span class="v acc">${r0.toFixed(6)}</span></div>
      <div class="row"><span class="k">뒷면 비율</span><span class="v">${r1.toFixed(6)}</span></div>
      <hr>
      <div class="row"><span class="k">$|p - 0.5|$</span><span class="v suc">${err.toFixed(6)}</span></div>
    `);
  } else if (mode === "dice") {
    const s = state.dice;
    let lines = `<div class="row"><span class="k">총 시행</span><span class="v">${s.n.toLocaleString()}</span></div><hr>`;
    let maxErr = 0;
    for (let i = 0; i < 6; i++) {
      const r = s.n > 0 ? s.counts[i] / s.n : 0;
      const err = Math.abs(r - 1 / 6);
      if (err > maxErr) maxErr = err;
      lines += `<div class="row"><span class="k">눈 ${i + 1}</span><span class="v">${r.toFixed(4)} (${s.counts[i]})</span></div>`;
    }
    lines += `<hr><div class="row"><span class="k">최대 오차</span><span class="v suc">${s.n > 0 ? maxErr.toFixed(6) : "—"}</span></div>`;
    setStatsHtml(lines);
  } else if (mode === "pi") {
    const s = state.pi;
    const est = s.n > 0 ? (s.inside / s.n) * 4 : 0;
    const err = s.n > 0 ? Math.abs(est - Math.PI) : 0;
    setStatsHtml(`
      <div class="row"><span class="k">총 시행</span><span class="v">${s.n.toLocaleString()}</span></div>
      <div class="row"><span class="k">사분원 안</span><span class="v">${s.inside.toLocaleString()}</span></div>
      <hr>
      <div class="row"><span class="k">추정 $\\pi$</span><span class="v acc">${s.n > 0 ? est.toFixed(6) : "—"}</span></div>
      <div class="row"><span class="k">실제 $\\pi$</span><span class="v">${Math.PI.toFixed(6)}</span></div>
      <div class="row"><span class="k">오차</span><span class="v suc">${s.n > 0 ? err.toFixed(6) : "—"}</span></div>
    `);
  }
  totalNEl.textContent = state[mode].n.toLocaleString();
}

function render() {
  if (mode === "coin") {
    renderCoinBars();
    renderCoinTime();
  } else if (mode === "dice") {
    renderDiceBars();
    renderDiceTime();
  } else if (mode === "pi") {
    renderPi();
  }
  renderStats();
}

// --- Mode switching ---
function switchMode(m) {
  if (!MODES[m]) return;
  mode = m;
  const meta = MODES[m];
  titleEl.textContent = meta.title;
  ctrlTitleEl.textContent = meta.name;
  ctrlLeadEl.textContent = meta.lead;
  tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.mode === m));

  if (meta.twoRow) {
    canvasesEl.classList.remove("single");
    canvasesEl.classList.add("two-row");
    subPanel.style.display = "";
    mainTitleEl.textContent = m === "coin" ? "앞·뒤 빈도 분포" : "1~6 눈 빈도 분포";
    subTitleEl.textContent = m === "coin" ? "앞면 비율의 누적 추이" : "각 눈 비율의 누적 추이";
  } else {
    canvasesEl.classList.remove("two-row");
    canvasesEl.classList.add("single");
    subPanel.style.display = "none";
    mainTitleEl.textContent = "사분원 점 누적 + π 추정 추이";
  }

  saveMode();
  render();
}

async function saveMode() {
  try {
    if (window.tame && window.tame.storage) {
      await window.tame.storage.set("mode", mode);
    }
  } catch {}
}

// --- Animation loop ---
function tick() {
  if (!autoOn) return;
  const k = trialsPerFrame();
  addTrials(k);
  rafId = requestAnimationFrame(tick);
}

function startAuto() {
  if (autoOn) return;
  autoOn = true;
  autoBtn.textContent = "자동 정지";
  autoBtn.classList.remove("stopped");
  rafId = requestAnimationFrame(tick);
}

function stopAuto() {
  autoOn = false;
  autoBtn.textContent = "자동 시작";
  autoBtn.classList.add("stopped");
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function toggleAuto() {
  if (autoOn) stopAuto();
  else startAuto();
}

// --- Wire up ---
tabBtns.forEach((b) => {
  b.addEventListener("click", () => switchMode(b.dataset.mode));
});

addBtns.forEach((b) => {
  b.addEventListener("click", () => {
    const k = parseInt(b.dataset.add, 10);
    addTrials(k);
    // 클릭 효과음 (모드별 다른 소리)
    if (mode === "coin") playClick(660, 0.04);
    else if (mode === "dice") playClick(440 + Math.random() * 200, 0.05);
    else if (mode === "pi") playClick(880, 0.03);
  });
});

const logXToggle = document.getElementById("logXToggle");
if (logXToggle) {
  logXToggle.addEventListener("change", () => {
    logXAxis = logXToggle.checked;
    render();
  });
}
const soundToggle = document.getElementById("soundToggle");
if (soundToggle) {
  soundToggle.addEventListener("change", () => {
    soundOn = soundToggle.checked;
    if (soundOn) ensureAudio(); // 사용자 제스처 후 오디오 컨텍스트 시작
  });
}

speedSlider.addEventListener("input", () => {
  speedVal.textContent = speedLabel();
  // 슬라이더 조작만으로도 즉시 표본 추가 → 시각적 변화 보장
  // (자동 시행이 꺼진 상태일 때 한정. 자동 중에는 루프가 처리)
  if (!autoOn) {
    addTrials(Math.max(1, Math.round(parseInt(speedSlider.value, 10) / 30)));
  }
});

autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", () => {
  stopAuto();
  resetCurrent();
});

window.addEventListener("resize", render);

document.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.key === "1") switchMode("coin");
  else if (e.key === "2") switchMode("dice");
  else if (e.key === "3") switchMode("pi");
  else if (e.key === " ") {
    e.preventDefault();
    toggleAuto();
  } else if (e.key === "r" || e.key === "R") {
    stopAuto();
    resetCurrent();
  }
});

// --- Activate ---
async function init() {
  speedVal.textContent = speedLabel();
  if (window.tame && window.tame.storage) {
    try {
      const m = await window.tame.storage.get("mode");
      if (typeof m === "string" && MODES[m]) {
        switchMode(m);
        return;
      }
    } catch {}
  }
  switchMode(mode);
  // π 모드 첫 표시: 빈 정사각형 대신 즉시 표본을 시드 → 점 분포 시각화 명확
  if (mode === "pi" && state.pi.n === 0) {
    trialPi(200);
    render();
  }
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();

// 캔버스 리사이즈 자동 재렌더 (P2 패치)
(function(){
  try {
    const __cs = document.querySelectorAll('canvas');
    if (typeof ResizeObserver === 'undefined' || !__cs.length) return;
    const __redraw = () => {
      try { if (typeof render === 'function') render(); else if (typeof draw === 'function') draw(); else if (typeof redraw === 'function') redraw(); } catch (_) {}
    };
    const __ro = new ResizeObserver(__redraw);
    __cs.forEach(c => __ro.observe(c));
  } catch (_) {}
})();
