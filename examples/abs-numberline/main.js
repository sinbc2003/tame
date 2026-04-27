// 절댓값과 수직선 — 거리로 만나는 |x| (Tier 1 .eduapp)
// Archetype B (Neo-Brutalist)
// 핵심: 절댓값 = 0으로부터의 거리, |a−b| = a와 b 사이 거리

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const kSlider = document.getElementById("k");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const kVal = document.getElementById("kVal");

const absAEl = document.getElementById("absA");
const absBEl = document.getElementById("absB");
const absABEl = document.getElementById("absAB");
const lhsAEl = document.getElementById("lhsA");
const lhsBEl = document.getElementById("lhsB");
const lhsABEl = document.getElementById("lhsAB");

const modeGrid = document.getElementById("modeGrid");
const modePill = document.getElementById("modePill");
const ineqDisplay = document.getElementById("ineqDisplay");
const ineqSolution = document.getElementById("ineqSolution");
const regionToggle = document.getElementById("regionToggle");
const defBlock = document.getElementById("defBlock");
const identitiesBlock = document.getElementById("identitiesBlock");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
  line: "#1A1A1A",
};

const MODES = [
  { id: 0, label: "|x| ≤ k",      pill: "|X| ≤ K" },
  { id: 1, label: "|x| ≥ k",      pill: "|X| ≥ K" },
  { id: 2, label: "|x − a| ≤ k",  pill: "|X−A| ≤ K" },
  { id: 3, label: "|x − a| ≥ k",  pill: "|X−A| ≥ K" },
];

const state = {
  a: 3,
  b: -5,
  k: 3,
  mode: 0,
  showRegion: true,
};

// ---------- canvas / coords ----------

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const VIEW = { xMin: -10.6, xMax: 10.6 };

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const padX = 36;
  const yLine = h * 0.46;
  const yIneq = h * 0.78;
  return { w, h, padX, yLine, yIneq };
}

function fromX(x, layout) {
  const { w, padX } = layout;
  const inner = w - padX * 2;
  return padX + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * inner;
}

function toX(px, layout) {
  const { w, padX } = layout;
  const inner = w - padX * 2;
  let v = VIEW.xMin + ((px - padX) / inner) * (VIEW.xMax - VIEW.xMin);
  return v;
}

// ---------- drawing ----------

function clearBg(layout) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.w, layout.h);

  // negative-region tint
  const xZero = fromX(0, layout);
  ctx.fillStyle = "rgba(26,26,26,0.07)";
  ctx.fillRect(0, 0, xZero, layout.h);

  // positive region (slightly brighter)
  ctx.fillStyle = "rgba(212, 163, 92, 0.06)";
  ctx.fillRect(xZero, 0, layout.w - xZero, layout.h);

  // labels
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.globalAlpha = 0.55;
  ctx.fillText("음수 영역  (x < 0)", 12, 10);
  ctx.textAlign = "right";
  ctx.fillText("양수 영역  (x > 0)", layout.w - 12, 10);
  ctx.globalAlpha = 1;
}

function drawNumberline(layout) {
  const { yLine } = layout;

  // axis line (thick brutalist)
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(fromX(VIEW.xMin + 0.2, layout), yLine);
  ctx.lineTo(fromX(VIEW.xMax - 0.2, layout), yLine);
  ctx.stroke();

  // arrowheads
  drawArrow(fromX(VIEW.xMax - 0.2, layout), yLine, 1);
  drawArrow(fromX(VIEW.xMin + 0.2, layout), yLine, -1);

  // ticks & numbers
  for (let i = -10; i <= 10; i++) {
    const x = fromX(i, layout);
    const isZero = i === 0;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = isZero ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, yLine - (isZero ? 14 : 8));
    ctx.lineTo(x, yLine + (isZero ? 14 : 8));
    ctx.stroke();

    ctx.fillStyle = COLOR.ink;
    ctx.font = isZero
      ? "800 16px D2Coding, monospace"
      : "700 12px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(String(i), x, yLine + 18);
  }
}

function drawArrow(x, y, dir) {
  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 14 * dir, y - 7);
  ctx.lineTo(x - 14 * dir, y + 7);
  ctx.closePath();
  ctx.fill();
}

// strap = thick strip drawn on/above number line
function drawStrap(layout, x1, x2, opts) {
  const y = layout.yLine + (opts.yOffset || 0);
  const xa = fromX(x1, layout);
  const xb = fromX(x2, layout);
  const left = Math.min(xa, xb), right = Math.max(xa, xb);
  const thickness = opts.thickness || 12;

  // outer black border for brutalism
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(left - 2, y - thickness / 2 - 2, (right - left) + 4, thickness + 4);
  // inner color
  ctx.fillStyle = opts.color;
  ctx.fillRect(left, y - thickness / 2, right - left, thickness);

  // length label
  if (opts.label) {
    ctx.fillStyle = COLOR.ink;
    ctx.font = "800 14px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const lx = (left + right) / 2;
    const ly = y - thickness / 2 - 6;
    // label background plate (brutalist)
    const tw = ctx.measureText(opts.label).width;
    const padW = 8, padH = 4;
    ctx.fillStyle = COLOR.paper;
    ctx.fillRect(lx - tw / 2 - padW, ly - 14 - padH, tw + padW * 2, 14 + padH * 2);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - tw / 2 - padW, ly - 14 - padH, tw + padW * 2, 14 + padH * 2);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(opts.label, lx, ly + padH);
  }
}

function drawPoint(layout, x, label, fill) {
  const px = fromX(x, layout);
  const py = layout.yLine;
  // brutalist square marker with offset shadow
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(px - 9 + 4, py - 9 + 4, 18, 18);
  ctx.fillStyle = fill;
  ctx.fillRect(px - 9, py - 9, 18, 18);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(px - 9, py - 9, 18, 18);

  // label tag below
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const ly = py + 38;
  const txt = `${label} = ${fmt(x)}`;
  const tw = ctx.measureText(txt).width;
  const padW = 8, padH = 4;
  ctx.fillStyle = fill;
  ctx.fillRect(px - tw / 2 - padW, ly - padH, tw + padW * 2, 18 + padH);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(px - tw / 2 - padW, ly - padH, tw + padW * 2, 18 + padH);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(txt, px, ly + 1);
}

function drawSolutionRegion(layout) {
  if (!state.showRegion) return;
  const { yIneq } = layout;
  const { mode, k, a } = state;

  // baseline of inequality numberline
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fromX(VIEW.xMin + 0.2, layout), yIneq);
  ctx.lineTo(fromX(VIEW.xMax - 0.2, layout), yIneq);
  ctx.stroke();

  // ticks (light)
  for (let i = -10; i <= 10; i++) {
    const x = fromX(i, layout);
    const isZero = i === 0;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = isZero ? 3 : 1;
    ctx.beginPath();
    ctx.moveTo(x, yIneq - (isZero ? 8 : 5));
    ctx.lineTo(x, yIneq + (isZero ? 8 : 5));
    ctx.stroke();
  }

  // compute solution segment(s)
  let segments = [];
  let inclusive = true;
  let centerX = 0;
  if (mode === 0) {
    // |x| <= k  ->  [-k, k]
    centerX = 0;
    segments = [[-k, k]];
    inclusive = true;
  } else if (mode === 1) {
    // |x| >= k  ->  (-inf,-k] U [k,inf)
    centerX = 0;
    segments = [[VIEW.xMin, -k], [k, VIEW.xMax]];
    inclusive = true;
  } else if (mode === 2) {
    // |x-a| <= k -> [a-k, a+k]
    centerX = a;
    segments = [[a - k, a + k]];
    inclusive = true;
  } else if (mode === 3) {
    // |x-a| >= k -> (-inf,a-k] U [a+k,inf)
    centerX = a;
    segments = [[VIEW.xMin, a - k], [a + k, VIEW.xMax]];
    inclusive = true;
  }

  // shade region — thick mustard band
  for (const [s, e] of segments) {
    if (e <= s) continue;
    const xs = fromX(Math.max(s, VIEW.xMin), layout);
    const xe = fromX(Math.min(e, VIEW.xMax), layout);
    if (xe - xs < 1) continue;
    // outer black plate
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(xs - 2, yIneq - 12 - 2, (xe - xs) + 4, 24 + 4);
    // mustard band
    ctx.fillStyle = COLOR.mustard;
    ctx.fillRect(xs, yIneq - 12, xe - xs, 24);
  }

  // endpoint markers (filled = inclusive, hollow = exclusive)
  function endpointMarker(xv, exposed) {
    if (xv < VIEW.xMin || xv > VIEW.xMax) return;
    const px = fromX(xv, layout);
    const py = yIneq;
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLOR.ink;
    ctx.fillStyle = exposed ? COLOR.hot : COLOR.paper;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (mode === 0 || mode === 2) {
    endpointMarker(segments[0][0], true);
    endpointMarker(segments[0][1], true);
  } else {
    // disjoint: mark inner endpoints (the k-distance ones)
    if (mode === 1) { endpointMarker(-k, true); endpointMarker(k, true); }
    if (mode === 3) { endpointMarker(a - k, true); endpointMarker(a + k, true); }
  }

  // center marker
  const cx = fromX(centerX, layout);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, yIneq - 18);
  ctx.lineTo(cx, yIneq + 18);
  ctx.stroke();

  // center label
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(centerX === 0 ? "중심 0" : `중심 a=${fmt(a)}`, cx, yIneq + 22);

  // k-distance arrows from center
  drawDistArrow(layout, centerX, k, yIneq - 36);
}

function drawDistArrow(layout, c, k, y) {
  if (k <= 0) return;
  const cx = fromX(c, layout);
  const rx = fromX(c + k, layout);
  ctx.strokeStyle = COLOR.hot;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(rx, y);
  ctx.stroke();
  // small tick at right
  ctx.beginPath();
  ctx.moveTo(rx, y - 4);
  ctx.lineTo(rx, y + 4);
  ctx.stroke();

  ctx.fillStyle = COLOR.hot;
  ctx.font = "800 11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`k=${fmt(k)}`, (cx + rx) / 2, y - 4);
}

// ---------- formatting ----------

function fmt(n) {
  return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
}

function fmtSigned(n) {
  if (n >= 0) return `+${fmt(n)}`;
  return fmt(n); // already has minus
}

// ---------- KaTeX rendering ----------

let katexReady = false;

function renderKatex(target, tex, displayMode) {
  if (!katexReady || typeof window.katex === "undefined") {
    target.textContent = tex;
    return;
  }
  try {
    target.innerHTML = window.katex.renderToString(tex, {
      throwOnError: false,
      displayMode: !!displayMode,
    });
  } catch (e) {
    target.textContent = tex;
  }
}

function renderInequality() {
  const { mode, k, a } = state;
  // build LHS text
  let lhsTex, solnTex, solnPlain;
  if (mode === 0) {
    lhsTex = `|x| \\le ${k}`;
    solnTex = `\\Leftrightarrow -${k} \\le x \\le ${k}`;
    solnPlain = `해 :  -${k} ≤ x ≤ ${k}`;
  } else if (mode === 1) {
    lhsTex = `|x| \\ge ${k}`;
    solnTex = `\\Leftrightarrow x \\le -${k} \\;\\;\\text{또는}\\;\\; x \\ge ${k}`;
    solnPlain = `해 :  x ≤ -${k}  또는  x ≥ ${k}`;
  } else if (mode === 2) {
    const aSign = a >= 0 ? `- ${a}` : `+ ${-a}`;
    lhsTex = `|x ${aSign}| \\le ${k}`;
    solnTex = `\\Leftrightarrow ${a - k} \\le x \\le ${a + k}`;
    solnPlain = `해 :  ${a - k} ≤ x ≤ ${a + k}`;
  } else {
    const aSign = a >= 0 ? `- ${a}` : `+ ${-a}`;
    lhsTex = `|x ${aSign}| \\ge ${k}`;
    solnTex = `\\Leftrightarrow x \\le ${a - k} \\;\\;\\text{또는}\\;\\; x \\ge ${a + k}`;
    solnPlain = `해 :  x ≤ ${a - k}  또는  x ≥ ${a + k}`;
  }
  renderKatex(ineqDisplay, lhsTex, true);

  // solution: try katex inline; fallback plain
  if (katexReady) {
    ineqSolution.innerHTML =
      `<span class="arrow">⇔</span> &nbsp;` +
      window.katex.renderToString(solnTex.replace(/^\\Leftrightarrow\s*/, ""), {
        throwOnError: false,
        displayMode: false,
      });
  } else {
    ineqSolution.textContent = solnPlain;
  }

  modePill.textContent = MODES[mode].pill;
}

function renderDefinitions() {
  const { a, b } = state;
  // |a| with current value
  const absA = Math.abs(a);
  const absB = Math.abs(b);
  const absAB = Math.abs(a - b);

  const defTex =
    `|x| = \\begin{cases} x & (x \\ge 0) \\\\ -x & (x < 0) \\end{cases}`;
  if (katexReady) {
    defBlock.innerHTML =
      `<div style="margin-bottom:8px">절댓값의 정의:</div>` +
      `<div>${window.katex.renderToString(defTex, {throwOnError:false, displayMode:true})}</div>` +
      `<div style="margin-top:8px; font-family:'D2Coding',monospace; font-size:12px; line-height:1.6">` +
        `· |a| = |${fmt(a)}| = ${fmt(absA)}<br/>` +
        `· |b| = |${fmt(b)}| = ${fmt(absB)}` +
      `</div>`;
  } else {
    defBlock.textContent = `|x| = x  (x≥0),  -x  (x<0)`;
  }

  // identities block
  const idAB = `|a - b| = ${absAB} \\;\\;(\\text{a, b 사이의 거리})`;
  const idLE = `|x| \\le k \\;\\Leftrightarrow\\; -k \\le x \\le k`;
  const idGE = `|x| \\ge k \\;\\Leftrightarrow\\; x \\le -k \\,\\text{또는}\\, x \\ge k`;
  const idShift = `|x - a| \\le k \\;\\Leftrightarrow\\; a - k \\le x \\le a + k`;

  if (katexReady) {
    identitiesBlock.innerHTML =
      `<div style="display:flex; flex-direction:column; gap:6px">` +
        `<div>${window.katex.renderToString(idAB, {throwOnError:false, displayMode:true})}</div>` +
        `<div>${window.katex.renderToString(idLE, {throwOnError:false, displayMode:true})}</div>` +
        `<div>${window.katex.renderToString(idGE, {throwOnError:false, displayMode:true})}</div>` +
        `<div>${window.katex.renderToString(idShift, {throwOnError:false, displayMode:true})}</div>` +
      `</div>`;
  } else {
    identitiesBlock.textContent = "|a-b| = 거리 / |x|≤k ⇔ -k≤x≤k / |x-a|≤k ⇔ a-k≤x≤a+k";
  }
}

// ---------- main render ----------

function render() {
  fitCanvas();
  const layout = getLayout();
  clearBg(layout);

  // band drawing first (under axis ticks visually but above bg)
  // Draw |a| strap (mustard) — from 0 to a — placed above axis
  // Draw |b| strap (sage) — from 0 to b — placed slightly higher
  // Draw |a-b| strap (hot) — between a and b — placed below axis

  const aV = state.a, bV = state.b;

  if (Math.abs(aV) > 0.001) {
    drawStrap(layout, 0, aV, {
      color: COLOR.mustard,
      yOffset: -34,
      thickness: 14,
      label: `|a| = |${fmt(aV)}| = ${fmt(Math.abs(aV))}`,
    });
  }
  if (Math.abs(bV) > 0.001) {
    drawStrap(layout, 0, bV, {
      color: COLOR.sage,
      yOffset: -64,
      thickness: 14,
      label: `|b| = |${fmt(bV)}| = ${fmt(Math.abs(bV))}`,
    });
  }
  if (Math.abs(aV - bV) > 0.001) {
    drawStrap(layout, aV, bV, {
      color: COLOR.hot,
      yOffset: 38,
      thickness: 14,
      label: `|a − b| = ${fmt(Math.abs(aV - bV))}  (거리)`,
    });
  }

  drawNumberline(layout);

  // Points
  drawPoint(layout, aV, "a", COLOR.mustard);
  drawPoint(layout, bV, "b", COLOR.sage);

  // Solution region (lower numberline)
  drawSolutionRegion(layout);
}

// ---------- input handling ----------

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function syncSliders() {
  aSlider.value = String(state.a);
  bSlider.value = String(state.b);
  kSlider.value = String(state.k);
  aVal.textContent = fmt(state.a);
  bVal.textContent = fmt(state.b);
  kVal.textContent = fmt(state.k);

  const absA = Math.abs(state.a);
  const absB = Math.abs(state.b);
  const absAB = Math.abs(state.a - state.b);
  absAEl.textContent = fmt(absA);
  absBEl.textContent = fmt(absB);
  absABEl.textContent = fmt(absAB);
  // update lhs labels with current values
  lhsAEl.textContent = `|a| = |${fmt(state.a)}|`;
  lhsBEl.textContent = `|b| = |${fmt(state.b)}|`;
  lhsABEl.textContent = `|a − b| = |${fmt(state.a)} − (${fmt(state.b)})|`;
}

function updateModeButtons() {
  modeGrid.querySelectorAll(".mode-btn").forEach((btn) => {
    const m = parseInt(btn.dataset.mode, 10);
    btn.classList.toggle("active", m === state.mode);
  });
}

function refreshAll() {
  syncSliders();
  updateModeButtons();
  renderInequality();
  renderDefinitions();
  render();
  saveState();
}

aSlider.addEventListener("input", () => {
  state.a = parseInt(aSlider.value, 10);
  refreshAll();
});
bSlider.addEventListener("input", () => {
  state.b = parseInt(bSlider.value, 10);
  refreshAll();
});
kSlider.addEventListener("input", () => {
  state.k = parseInt(kSlider.value, 10);
  refreshAll();
});

modeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  state.mode = parseInt(btn.dataset.mode, 10);
  refreshAll();
});

regionToggle.addEventListener("click", () => {
  state.showRegion = !state.showRegion;
  regionToggle.classList.toggle("on", state.showRegion);
  regionToggle.textContent = `해 영역 표시: ${state.showRegion ? "ON" : "OFF"}`;
  render();
  saveState();
});

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  let handled = true;
  if (e.key === "a" || e.key === "A") {
    state.a = clamp(state.a - 1, -10, 10);
  } else if (e.key === "d" || e.key === "D") {
    state.a = clamp(state.a + 1, -10, 10);
  } else if (e.key === "j" || e.key === "J") {
    state.b = clamp(state.b - 1, -10, 10);
  } else if (e.key === "l" || e.key === "L") {
    state.b = clamp(state.b + 1, -10, 10);
  } else if (e.key === "1") { state.mode = 0; }
  else if (e.key === "2") { state.mode = 1; }
  else if (e.key === "3") { state.mode = 2; }
  else if (e.key === "4") { state.mode = 3; }
  else if (e.code === "Space") {
    state.showRegion = !state.showRegion;
    regionToggle.classList.toggle("on", state.showRegion);
    regionToggle.textContent = `해 영역 표시: ${state.showRegion ? "ON" : "OFF"}`;
  } else {
    handled = false;
  }
  if (handled) {
    e.preventDefault();
    refreshAll();
  }
});

// canvas drag handling for points a, b
let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const layout = getLayout();
  if (Math.abs(py - layout.yLine) > 28) return;
  const xa = fromX(state.a, layout);
  const xb = fromX(state.b, layout);
  const dA = Math.abs(px - xa);
  const dB = Math.abs(px - xb);
  if (dA < dB && dA < 24) drag = "a";
  else if (dB < 24) drag = "b";
  else return;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const layout = getLayout();
  let v = toX(px, layout);
  v = clamp(Math.round(v), -10, 10);
  if (drag === "a") state.a = v;
  if (drag === "b") state.b = v;
  refreshAll();
});

canvas.addEventListener("pointerup", (e) => {
  drag = null;
  try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
});

window.addEventListener("resize", render);

// ---------- storage ----------

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      a: state.a, b: state.b, k: state.k,
      mode: state.mode, showRegion: state.showRegion,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.a === "number") state.a = clamp(Math.round(s.a), -10, 10);
      if (typeof s.b === "number") state.b = clamp(Math.round(s.b), -10, 10);
      if (typeof s.k === "number") state.k = clamp(Math.round(s.k), 0, 10);
      if (typeof s.mode === "number") state.mode = clamp(s.mode | 0, 0, 3);
      if (typeof s.showRegion === "boolean") state.showRegion = s.showRegion;
    }
  } catch (_) {}
}

// ---------- bootstrap ----------

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    refreshAll();
    return;
  }
  // poll until katex script (defer) finishes loading
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      refreshAll();
    } else if (tries > 60) {
      clearInterval(t); // give up; fall back to text
      refreshAll();
    }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    regionToggle.classList.toggle("on", state.showRegion);
    regionToggle.textContent = `해 영역 표시: ${state.showRegion ? "ON" : "OFF"}`;
    ensureKatex();
  });
} else {
  // standalone preview (no tame host)
  regionToggle.classList.toggle("on", state.showRegion);
  regionToggle.textContent = `해 영역 표시: ${state.showRegion ? "ON" : "OFF"}`;
  ensureKatex();
}

// initial sync (before katex loads)
syncSliders();
updateModeButtons();
render();
