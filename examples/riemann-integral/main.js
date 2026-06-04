// 리만합과 정적분 (Tier 1 .eduapp) — Archetype D 모노 그리드
// 분할 수 n을 키우면 리만합이 정적분으로 수렴함을 시연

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
  barNeg: "#6B7E4E",
  barEdge: "#2D2317",
  curve: "#6B4F2E",
  grid: "rgba(45, 35, 23, 0.10)",
  gridSoft: "rgba(45, 35, 23, 0.06)",
  shade: "rgba(184, 90, 44, 0.12)",
};

// === 함수 정의 ===
// 각 함수는 f, F(부정적분), 권장 구간, 라벨, KaTeX 식
const FUNCS = {
  sq: {
    label: "f(x) = x²",
    katex: "f(x) = x^2",
    f: (x) => x * x,
    F: (x) => (x * x * x) / 3,
    domain: { aMin: -2, aMax: 6, bMin: -2, bMax: 6 },
    defaultA: 0,
    defaultB: 2,
    yPad: 0.5,
    safe: () => true,
  },
  sin: {
    label: "f(x) = sin x",
    katex: "f(x) = \\sin x",
    f: (x) => Math.sin(x),
    F: (x) => -Math.cos(x),
    domain: { aMin: -2, aMax: 6, bMin: -2, bMax: 6 },
    defaultA: 0,
    defaultB: Math.PI,
    yPad: 0.4,
    safe: () => true,
  },
  sqrt: {
    label: "f(x) = √x",
    katex: "f(x) = \\sqrt{x}",
    f: (x) => (x < 0 ? 0 : Math.sqrt(x)),
    F: (x) => (x < 0 ? 0 : (2 / 3) * Math.pow(x, 1.5)),
    domain: { aMin: 0, aMax: 6, bMin: 0, bMax: 6 },
    defaultA: 0,
    defaultB: 4,
    yPad: 0.4,
    safe: (a, b) => a >= 0 && b >= 0,
  },
  inv: {
    label: "f(x) = 1/x",
    katex: "f(x) = \\dfrac{1}{x}",
    f: (x) => (Math.abs(x) < 1e-9 ? 0 : 1 / x),
    F: (x) => Math.log(Math.abs(x)),
    domain: { aMin: 0.5, aMax: 6, bMin: 0.5, bMax: 6 },
    defaultA: 1,
    defaultB: Math.E,
    yPad: 0.4,
    safe: (a, b) => a > 0 && b > 0,
  },
  parab: {
    label: "f(x) = −x² + 4",
    katex: "f(x) = -x^2 + 4",
    f: (x) => -x * x + 4,
    F: (x) => -(x * x * x) / 3 + 4 * x,
    domain: { aMin: -3, aMax: 6, bMin: -3, bMax: 6 },
    defaultA: -1,
    defaultB: 3,
    yPad: 0.4,
    safe: () => true,
  },
};

const FUNC_ORDER = ["sq", "sin", "sqrt", "inv", "parab"];
const MODES = ["left", "right", "mid", "trap"];
const MODE_LABEL = {
  left: "좌끝점 (좌리만합)",
  right: "우끝점 (우리만합)",
  mid: "중점",
  trap: "사다리꼴",
};
const MODE_KATEX = {
  left: "S_n^{L} = \\sum_{k=1}^{n} f(x_{k-1})\\,\\Delta x",
  right: "S_n^{R} = \\sum_{k=1}^{n} f(x_{k})\\,\\Delta x",
  mid: "S_n^{M} = \\sum_{k=1}^{n} f\\!\\left(\\tfrac{x_{k-1}+x_k}{2}\\right)\\Delta x",
  trap: "S_n^{T} = \\sum_{k=1}^{n} \\tfrac{f(x_{k-1})+f(x_{k})}{2}\\Delta x",
};

// === DOM ===
const funcRow = document.getElementById("funcRow");
const modeRow = document.getElementById("modeRow");
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const nSlider = document.getElementById("nSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const nVal = document.getElementById("nVal");
const playBtn = document.getElementById("playBtn");
const signToggle = document.getElementById("signToggle");
const exactToggle = document.getElementById("exactToggle");
const compareToggle = document.getElementById("compareToggle");

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const stageMeta = document.getElementById("stageMeta");

// 상태
const state = {
  fn: "sq",
  mode: "left",
  a: 0,
  b: 2,
  nSliderRaw: 252, // 0~1000 (log scale) — 252→n≈8 (작은 분할로 시작해 변화가 잘 보임)
  showSign: true,
  showExact: true,
  compare: false,
  playing: false,
  playT0: 0,
  playRafId: null,
};

// === n 변환 (log scale 4 → 1000) ===
const N_MIN = 4;
const N_MAX = 1000;
function rawToN(raw) {
  // raw 0..1000 → log scale 4..1000
  const t = Math.max(0, Math.min(1, raw / 1000));
  const lnA = Math.log(N_MIN);
  const lnB = Math.log(N_MAX);
  return Math.max(N_MIN, Math.round(Math.exp(lnA + (lnB - lnA) * t)));
}
function nToRaw(n) {
  const lnA = Math.log(N_MIN);
  const lnB = Math.log(N_MAX);
  const t = (Math.log(n) - lnA) / (lnB - lnA);
  return Math.round(t * 1000);
}
function currentN() {
  return rawToN(state.nSliderRaw);
}

// === 캔버스 ===
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(2, Math.floor(rect.width));
  const h = Math.max(2, Math.floor(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

// === 좌표 변환 ===
function getView() {
  const fn = FUNCS[state.fn];
  let a = Math.min(state.a, state.b);
  let b = Math.max(state.a, state.b);
  if (b - a < 1e-3) b = a + 1e-3;

  // y 범위 추정 (구간 + 약간 여유 샘플)
  const samples = 100;
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i <= samples; i++) {
    const x = a + (b - a) * (i / samples);
    let y;
    try { y = fn.f(x); } catch (e) { y = 0; }
    if (Number.isFinite(y)) {
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  if (!Number.isFinite(yMin)) yMin = 0;
  if (!Number.isFinite(yMax)) yMax = 1;
  if (yMin > 0) yMin = 0; // 0 포함 (넓이 시각화)
  if (yMax < 0) yMax = 0;
  const yPad = Math.max(0.3, (yMax - yMin) * fn.yPad);

  // 시각 영역 — 구간 좌우로 약간 여유
  const xPad = (b - a) * 0.12;
  return {
    xMin: a - xPad,
    xMax: b + xPad,
    yMin: yMin - yPad,
    yMax: yMax + yPad,
    a, b,
  };
}

// === 리만합 계산 ===
function computeRiemann(mode, n) {
  const fn = FUNCS[state.fn];
  const a = Math.min(state.a, state.b);
  const b = Math.max(state.a, state.b);
  const dx = (b - a) / n;
  let sum = 0;
  if (mode === "left") {
    for (let k = 0; k < n; k++) sum += fn.f(a + k * dx);
  } else if (mode === "right") {
    for (let k = 1; k <= n; k++) sum += fn.f(a + k * dx);
  } else if (mode === "mid") {
    for (let k = 0; k < n; k++) sum += fn.f(a + (k + 0.5) * dx);
  } else if (mode === "trap") {
    for (let k = 0; k < n; k++) {
      sum += (fn.f(a + k * dx) + fn.f(a + (k + 1) * dx)) / 2;
    }
  }
  // 부호 반영: a > b이면 부호 반전
  const signed = state.a > state.b ? -sum * dx : sum * dx;
  return signed;
}

function computeExact() {
  const fn = FUNCS[state.fn];
  const a = state.a, b = state.b;
  if (!fn.safe(Math.min(a, b), Math.max(a, b))) return NaN;
  return fn.F(b) - fn.F(a);
}

// === 렌더 ===
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  const { w, h } = fitCanvas();
  const v = getView();
  const fn = FUNCS[state.fn];

  ctx.clearRect(0, 0, w, h);

  const padL = 48, padR = 24, padT = 18, padB = 32;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const xToPx = (x) => padL + ((x - v.xMin) / (v.xMax - v.xMin)) * innerW;
  const yToPy = (y) => padT + innerH - ((y - v.yMin) / (v.yMax - v.yMin)) * innerH;

  // === 격자 (보조) ===
  ctx.strokeStyle = COLORS.gridSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  // 정수 단위 격자
  const xStep = chooseStep(v.xMax - v.xMin);
  const yStep = chooseStep(v.yMax - v.yMin);
  for (let x = Math.ceil(v.xMin / xStep) * xStep; x <= v.xMax; x += xStep) {
    const px = xToPx(x);
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + innerH);
  }
  for (let y = Math.ceil(v.yMin / yStep) * yStep; y <= v.yMax; y += yStep) {
    const py = yToPy(y);
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + innerW, py);
  }
  ctx.stroke();

  // === 축 ===
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  // x축 (y=0)
  if (v.yMin <= 0 && 0 <= v.yMax) {
    const py0 = yToPy(0);
    ctx.beginPath();
    ctx.moveTo(padL, py0);
    ctx.lineTo(padL + innerW, py0);
    ctx.stroke();
  }
  // y축 (x=0)
  if (v.xMin <= 0 && 0 <= v.xMax) {
    const px0 = xToPx(0);
    ctx.beginPath();
    ctx.moveTo(px0, padT);
    ctx.lineTo(px0, padT + innerH);
    ctx.stroke();
  }

  // 외곽
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(padL + 0.5, padT + 0.5, innerW - 1, innerH - 1);

  // === 정확값 음영 (곡선 아래) ===
  if (state.showExact && fn.safe(Math.min(v.a, v.b), Math.max(v.a, v.b))) {
    drawExactShade(v, xToPx, yToPy, padT, innerH);
  }

  // === 막대 (리만합) ===
  const n = currentN();
  drawBars(state.mode, n, v, xToPx, yToPy, false);

  // === 비교 모드 (4종 윤곽) ===
  if (state.compare) {
    const others = MODES.filter((m) => m !== state.mode);
    for (const m of others) {
      drawBars(m, n, v, xToPx, yToPy, true);
    }
  }

  // === 함수 곡선 ===
  drawCurve(fn, v, xToPx, yToPy);

  // === 구간 a, b 라벨 ===
  drawIntervalLabels(v, xToPx, yToPy, h, padB);

  // === 눈금 라벨 ===
  drawAxisLabels(v, xToPx, yToPy, padL, padT, innerH, w, padR, h, padB, xStep, yStep);

  // === 메타 ===
  const dx = (v.b - v.a) / n;
  stageMeta.textContent = `$n = ${n}$  ·  $\\Delta x = ${dx.toFixed(4)}$  ·  ${MODE_LABEL[state.mode]}  ·  $[${state.a.toFixed(2)}, ${state.b.toFixed(2)}]$`;

  // 상태 카드
  updateStatus(n, dx);
}

function chooseStep(range) {
  // 6~10개의 격자선이 되도록
  const target = range / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  const norm = target / pow;
  let step;
  if (norm < 1.5) step = 1;
  else if (norm < 3.5) step = 2;
  else if (norm < 7.5) step = 5;
  else step = 10;
  return step * pow;
}

function drawCurve(fn, v, xToPx, yToPy) {
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let started = false;
  const samples = 400;
  for (let i = 0; i <= samples; i++) {
    const x = v.xMin + (v.xMax - v.xMin) * (i / samples);
    let y;
    try { y = fn.f(x); } catch (e) { y = NaN; }
    if (!Number.isFinite(y) || y < v.yMin - 1 || y > v.yMax + 1) {
      started = false;
      continue;
    }
    const px = xToPx(x);
    const py = yToPy(y);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawExactShade(v, xToPx, yToPy, padT, innerH) {
  const fn = FUNCS[state.fn];
  const a = Math.min(v.a, v.b);
  const b = Math.max(v.a, v.b);
  const samples = 200;

  ctx.fillStyle = COLORS.shade;
  ctx.beginPath();
  const py0 = yToPy(0);
  ctx.moveTo(xToPx(a), py0);
  for (let i = 0; i <= samples; i++) {
    const x = a + (b - a) * (i / samples);
    let y;
    try { y = fn.f(x); } catch (e) { y = 0; }
    if (!Number.isFinite(y)) y = 0;
    ctx.lineTo(xToPx(x), yToPy(y));
  }
  ctx.lineTo(xToPx(b), py0);
  ctx.closePath();
  ctx.fill();
}

function drawBars(mode, n, v, xToPx, yToPy, outlineOnly) {
  const fn = FUNCS[state.fn];
  const a = Math.min(v.a, v.b);
  const b = Math.max(v.a, v.b);
  // safe-domain 검사: 함수가 현재 [a, b] 구간에서 정의되지 않으면 막대를 그리지 않음
  if (typeof fn.safe === "function" && !fn.safe(a, b)) return;
  const dx = (b - a) / n;
  const py0 = yToPy(0);

  const simplified = n > 200; // 성능: 두꺼운 막대 채우기 비활성
  const lineWidth = outlineOnly ? 0.7 : (simplified ? 0 : 1);

  if (mode === "trap") {
    // 사다리꼴: 막대 대신 폴리곤 (윗변이 두 끝점)
    if (!outlineOnly) {
      for (let k = 0; k < n; k++) {
        const x0 = a + k * dx;
        const x1 = x0 + dx;
        const y0v = fn.f(x0);
        const y1v = fn.f(x1);
        if (!Number.isFinite(y0v) || !Number.isFinite(y1v)) continue;
        // 발산 cap (1/x 등)
        const yMax = Math.max(Math.abs(v.yMax), Math.abs(v.yMin)) * 4;
        if (Math.abs(y0v) > yMax || Math.abs(y1v) > yMax) continue;
        const px0 = xToPx(x0);
        const px1 = xToPx(x1);
        const py_y0 = yToPy(y0v);
        const py_y1 = yToPy(y1v);

        // 부호 색상
        const meanY = (y0v + y1v) / 2;
        const isNeg = state.showSign && meanY < 0;
        ctx.fillStyle = isNeg ? "rgba(107,126,78,0.55)" : "rgba(212,163,92,0.55)";
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px0, py_y0);
        ctx.lineTo(px1, py_y1);
        ctx.lineTo(px1, py0);
        ctx.closePath();
        ctx.fill();
        if (!simplified) {
          ctx.strokeStyle = COLORS.barEdge;
          ctx.lineWidth = lineWidth;
          ctx.stroke();
        }
      }
    } else {
      // outline only — 사다리꼴 윗변 라인만
      ctx.strokeStyle = "rgba(45,35,23,0.55)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= n; k++) {
        const x = a + k * dx;
        const y = fn.f(x);
        if (!Number.isFinite(y)) { started = false; continue; }
        const px = xToPx(x);
        const py = yToPy(y);
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    return;
  }

  // left / right / mid 막대
  for (let k = 0; k < n; k++) {
    let xSample;
    if (mode === "left") xSample = a + k * dx;
    else if (mode === "right") xSample = a + (k + 1) * dx;
    else xSample = a + (k + 0.5) * dx; // mid

    const yv = fn.f(xSample);
    if (!Number.isFinite(yv)) continue;
    // 1/x 같은 함수에서 0 부근 발산 막대 → 시야창 위로 cap
    if (Math.abs(yv) > Math.max(Math.abs(v.yMax), Math.abs(v.yMin)) * 4) continue;
    const x0 = a + k * dx;
    const x1 = x0 + dx;
    const px0 = xToPx(x0);
    const px1 = xToPx(x1);
    const pyv = yToPy(yv);

    const isNeg = state.showSign && yv < 0;

    if (outlineOnly) {
      ctx.strokeStyle = "rgba(45,35,23,0.45)";
      ctx.lineWidth = 0.7;
      const top = isNeg ? Math.max(pyv, py0) : Math.min(pyv, py0);
      const bot = isNeg ? Math.min(pyv, py0) : Math.max(pyv, py0);
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px0, pyv);
      ctx.lineTo(px1, pyv);
      ctx.lineTo(px1, py0);
      ctx.stroke();
      continue;
    }

    // 채우기
    ctx.fillStyle = isNeg ? "rgba(107,126,78,0.55)" : "rgba(212,163,92,0.55)";
    const yTop = Math.min(pyv, py0);
    const height = Math.abs(pyv - py0);
    ctx.fillRect(px0, yTop, px1 - px0, height);

    // 보더: n이 작을 때만
    if (!simplified) {
      ctx.strokeStyle = COLORS.barEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px0 + 0.5, yTop + 0.5, px1 - px0 - 1, Math.max(0, height - 1));
    }
  }
}

function drawIntervalLabels(v, xToPx, yToPy, h, padB) {
  const py = yToPy(Math.max(0, v.yMin));
  const baseY = py + 14;
  ctx.fillStyle = COLORS.accent;
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 1;
  ctx.font = "11px D2Coding, monospace";
  ctx.textBaseline = "top";

  // a
  const pxa = xToPx(state.a);
  ctx.beginPath();
  ctx.moveTo(pxa, py - 6);
  ctx.lineTo(pxa, py + 6);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillText(`a=${state.a.toFixed(2)}`, pxa, py + 8);

  // b
  const pxb = xToPx(state.b);
  ctx.beginPath();
  ctx.moveTo(pxb, py - 6);
  ctx.lineTo(pxb, py + 6);
  ctx.stroke();
  ctx.fillText(`b=${state.b.toFixed(2)}`, pxb, py + 8);
}

function drawAxisLabels(v, xToPx, yToPy, padL, padT, innerH, w, padR, h, padB, xStep, yStep) {
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  // x 라벨
  const py0 = (v.yMin <= 0 && 0 <= v.yMax) ? yToPy(0) : padT + innerH;
  for (let x = Math.ceil(v.xMin / xStep) * xStep; x <= v.xMax; x += xStep) {
    if (Math.abs(x) < 1e-9) continue;
    const px = xToPx(x);
    const lab = formatNum(x);
    ctx.fillText(lab, px, py0 + 3);
  }
  // y 라벨
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const px0 = (v.xMin <= 0 && 0 <= v.xMax) ? xToPx(0) : padL;
  for (let y = Math.ceil(v.yMin / yStep) * yStep; y <= v.yMax; y += yStep) {
    if (Math.abs(y) < 1e-9) continue;
    const py = yToPy(y);
    ctx.fillText(formatNum(y), px0 - 3, py);
  }
}

function formatNum(v) {
  if (Math.abs(v) < 1e-9) return "0";
  if (Math.abs(v - Math.round(v)) < 1e-6) return Math.round(v).toString();
  return v.toFixed(1);
}

// === 상태 카드 + KaTeX 갱신 ===
function updateStatus(n, dx) {
  const sum = computeRiemann(state.mode, n);
  const exact = computeExact();
  const err = Number.isFinite(exact) ? Math.abs(sum - exact) : NaN;

  setText("valN", n.toString());
  setText("valDx", dx.toFixed(4));
  setText("valSum", sum.toFixed(5));
  setText("valExact", Number.isFinite(exact) ? exact.toFixed(5) : "—");
  setText("valErr", Number.isFinite(err) ? err.toExponential(2) : "—");
}

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}

// === KaTeX 갱신 ===
function renderKatex() {
  if (!window.katex) return;
  const fn = FUNCS[state.fn];
  const n = currentN();
  const a = state.a, b = state.b;
  const dx = (Math.max(a, b) - Math.min(a, b)) / n;

  safeKatex("eqFunc", fn.katex);
  safeKatex(
    "eqRiemann",
    "\\displaystyle\\sum_{k=1}^{n} f(x_k)\\,\\Delta x",
    true
  );
  safeKatex(
    "eqInt",
    `\\displaystyle\\int_{a}^{b} f(x)\\,dx \\;=\\; \\lim_{n\\to\\infty}\\sum_{k=1}^{n} f(x_k)\\,\\Delta x`,
    true
  );

  safeKatex("eqN", `n = ${n}`);
  safeKatex("eqDx", `\\Delta x = \\frac{b-a}{n} = ${dx.toFixed(4)}`);
  safeKatex("eqMode", MODE_KATEX[state.mode]);
  safeKatex(
    "eqFTC",
    `\\displaystyle\\int_{a}^{b}\\! f = F(b)-F(a)`
  );
  safeKatex(
    "eqProp",
    `\\displaystyle\\int_a^b c\\,f = c\\!\\int_a^b f`
  );
  safeKatex(
    "eqLim",
    `\\displaystyle\\lim_{n\\to\\infty} S_n = \\!\\int_a^b\\! f`
  );
}

function safeKatex(id, src, displayMode = false) {
  const el = document.getElementById(id);
  if (!el) return;
  try {
    katex.render(src, el, { displayMode, throwOnError: false });
  } catch (e) {
    el.textContent = src;
  }
}

// === 컨트롤 갱신 ===
function syncFuncButtons() {
  funcRow.querySelectorAll(".ea-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.fn === state.fn);
  });
}
function syncModeButtons() {
  modeRow.querySelectorAll(".ea-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === state.mode);
  });
}

function updateLabels() {
  aVal.textContent = state.a.toFixed(2);
  bVal.textContent = state.b.toFixed(2);
  nVal.textContent = currentN().toString();
}

function setFunction(fnKey) {
  if (!FUNCS[fnKey]) return;
  const sameFn = (state.fn === fnKey);
  // 함수 전환 시 자동 재생 강제 중단 (경쟁 조건 방지)
  if (!sameFn && state.playing) {
    stopPlay();
  }
  state.fn = fnKey;
  const fn = FUNCS[fnKey];
  if (!sameFn) {
    // 권장 구간으로 reset (다른 함수로 전환할 때만)
    state.a = fn.defaultA;
    state.b = fn.defaultB;
  }
  // 슬라이더 범위 갱신
  aSlider.min = String(fn.domain.aMin);
  aSlider.max = String(fn.domain.aMax);
  bSlider.min = String(fn.domain.bMin);
  bSlider.max = String(fn.domain.bMax);
  aSlider.value = String(state.a);
  bSlider.value = String(state.b);
  syncFuncButtons();
  updateLabels();
  renderKatex();
  saveState();
  markDirty();
}

function setMode(m) {
  if (!MODES.includes(m)) return;
  state.mode = m;
  syncModeButtons();
  renderKatex();
  saveState();
  markDirty();
}

// === 자동 증가 재생 ===
const PLAY_DURATION = 5000; // 5초에 4 → 1000
function startPlay() {
  if (state.playing) {
    stopPlay();
    return;
  }
  state.playing = true;
  playBtn.textContent = "■ 정지";
  state.playT0 = performance.now();
  // 시작 n=4
  state.nSliderRaw = nToRaw(N_MIN);
  nSlider.value = String(state.nSliderRaw);
  updateLabels();
  markDirty();

  const tick = (now) => {
    if (!state.playing) return;
    const t = Math.min(1, (now - state.playT0) / PLAY_DURATION);
    // ease: 약간 가속하다 감속
    const eased = t * t * (3 - 2 * t);
    state.nSliderRaw = Math.round(eased * 1000);
    nSlider.value = String(state.nSliderRaw);
    updateLabels();
    markDirty();
    if (t < 1) {
      state.playRafId = requestAnimationFrame(tick);
    } else {
      stopPlay();
    }
  };
  state.playRafId = requestAnimationFrame(tick);
}

function stopPlay() {
  state.playing = false;
  if (state.playRafId) {
    cancelAnimationFrame(state.playRafId);
    state.playRafId = null;
  }
  playBtn.textContent = "▶ $n$ 자동 증가 ($4 \\to 1000$)";
}

// === rAF 루프 (dirty) ===
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === 저장 ===
let saveTimer = null;
function saveState() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      if (window.tame && window.tame.storage) {
        await window.tame.storage.set("state", {
          fn: state.fn,
          mode: state.mode,
          a: state.a,
          b: state.b,
          nSliderRaw: state.nSliderRaw,
          showSign: state.showSign,
          showExact: state.showExact,
          compare: state.compare,
        });
      }
    } catch (e) {}
  }, 200);
}

async function loadState() {
  try {
    if (!(window.tame && window.tame.storage)) return false;
    const s = await window.tame.storage.get("state");
    if (!s || typeof s !== "object") return false;
    if (FUNCS[s.fn]) state.fn = s.fn;
    if (MODES.includes(s.mode)) state.mode = s.mode;
    if (typeof s.a === "number") state.a = s.a;
    if (typeof s.b === "number") state.b = s.b;
    if (typeof s.nSliderRaw === "number") state.nSliderRaw = s.nSliderRaw;
    if (typeof s.showSign === "boolean") state.showSign = s.showSign;
    if (typeof s.showExact === "boolean") state.showExact = s.showExact;
    if (typeof s.compare === "boolean") state.compare = s.compare;
    // UI 동기화
    const fn = FUNCS[state.fn];
    aSlider.min = String(fn.domain.aMin);
    aSlider.max = String(fn.domain.aMax);
    bSlider.min = String(fn.domain.bMin);
    bSlider.max = String(fn.domain.bMax);
    aSlider.value = String(state.a);
    bSlider.value = String(state.b);
    nSlider.value = String(state.nSliderRaw);
    signToggle.checked = state.showSign;
    exactToggle.checked = state.showExact;
    compareToggle.checked = state.compare;
    syncFuncButtons();
    syncModeButtons();
    updateLabels();
    return true;
  } catch (e) { return false; }
}

// === 이벤트 ===
funcRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".ea-btn");
  if (!btn) return;
  setFunction(btn.dataset.fn);
});

modeRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".ea-btn");
  if (!btn) return;
  setMode(btn.dataset.mode);
});

aSlider.addEventListener("input", () => {
  state.a = parseFloat(aSlider.value);
  updateLabels();
  renderKatex();
  saveState();
  markDirty();
});
bSlider.addEventListener("input", () => {
  state.b = parseFloat(bSlider.value);
  updateLabels();
  renderKatex();
  saveState();
  markDirty();
});
nSlider.addEventListener("input", () => {
  state.nSliderRaw = parseInt(nSlider.value, 10);
  if (state.playing) stopPlay();
  updateLabels();
  renderKatex();
  saveState();
  markDirty();
});

signToggle.addEventListener("change", () => {
  state.showSign = signToggle.checked;
  saveState();
  markDirty();
});
exactToggle.addEventListener("change", () => {
  state.showExact = exactToggle.checked;
  saveState();
  markDirty();
});
compareToggle.addEventListener("change", () => {
  state.compare = compareToggle.checked;
  saveState();
  markDirty();
});

playBtn.addEventListener("click", startPlay);

window.addEventListener("resize", markDirty);

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
  if (e.key === " ") {
    e.preventDefault();
    startPlay();
    return;
  }
  if (e.key === "r" || e.key === "R") {
    setFunction(state.fn); // 권장 구간 복원
    state.nSliderRaw = nToRaw(10);
    nSlider.value = String(state.nSliderRaw);
    updateLabels();
    renderKatex();
    saveState();
    markDirty();
    return;
  }
  // 1~4: 모드
  if (["1", "2", "3", "4"].includes(e.key)) {
    setMode(MODES[parseInt(e.key, 10) - 1]);
    return;
  }
  // ↑/↓: 함수 순환
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    const idx = FUNC_ORDER.indexOf(state.fn);
    const next = e.key === "ArrowUp"
      ? (idx + 1) % FUNC_ORDER.length
      : (idx - 1 + FUNC_ORDER.length) % FUNC_ORDER.length;
    setFunction(FUNC_ORDER[next]);
    return;
  }
  // ←/→: n 미세 조정
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const step = e.shiftKey ? 100 : 25; // 변화 가시성을 위해 키 한 번에 더 크게 이동
    state.nSliderRaw = Math.max(0, Math.min(1000, state.nSliderRaw + dir * step));
    nSlider.value = String(state.nSliderRaw);
    if (state.playing) stopPlay();
    updateLabels();
    renderKatex();
    saveState();
    markDirty();
  }
});

// === 초기화 ===
async function init() {
  // 기본 함수 슬라이더 범위
  const fn = FUNCS[state.fn];
  aSlider.min = String(fn.domain.aMin);
  aSlider.max = String(fn.domain.aMax);
  bSlider.min = String(fn.domain.bMin);
  bSlider.max = String(fn.domain.bMax);
  aSlider.value = String(state.a);
  bSlider.value = String(state.b);
  nSlider.value = String(state.nSliderRaw);

  await loadState();
  syncFuncButtons();
  syncModeButtons();
  updateLabels();
  renderKatex();
  markDirty();

  // KaTeX defer 로드 후 한 번 더
  setTimeout(renderKatex, 80);
  setTimeout(renderKatex, 300);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

loop();
init();
