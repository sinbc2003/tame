
function checkDiverge() {
  const warn = document.getElementById('divergeWarn');
  if (!warn) return;
  const L = state.trace.length ? state.trace[state.trace.length-1].L : 0;
  const diverging = !isFinite(state.a) || !isFinite(L) || Math.abs(state.a) > 30 || L > 1e5;
  warn.hidden = !diverging;
}
// 경사하강법 — 손실함수 산을 굴러내려 (Tier 1 .eduapp)

const canvasTop = document.getElementById("canvasTop");
const canvasBot = document.getElementById("canvasBot");
const ctxTop = canvasTop.getContext("2d", { willReadFrequently: false });
const ctxBot = canvasBot.getContext("2d", { willReadFrequently: false });

const a0Slider = document.getElementById("a0");
const b0Slider = document.getElementById("b0");
const etaSlider = document.getElementById("eta");
const a0Val = document.getElementById("a0Val");
const b0Val = document.getElementById("b0Val");
const etaVal = document.getElementById("etaVal");
const stepBtn = document.getElementById("stepBtn");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");
const modeSeg = document.getElementById("modeSeg");
const b0Wrap = document.getElementById("b0Wrap");
const topTitle = document.getElementById("topTitle");
const statBWrap = document.getElementById("statBWrap");
const statStep = document.getElementById("statStep");
const statA = document.getElementById("statA");
const statB = document.getElementById("statB");
const statL = document.getElementById("statL");
const statGrad = document.getElementById("statGrad");
const presetRow = document.getElementById("presetRow");

const state = {
  mode: "1d",       // "1d" | "2d"
  data: [],         // [{x,y}]
  a: 3.0,
  b: 0.0,           // 2d only (1d에서는 b=0 고정)
  step: 0,
  trace: [],        // [{a,b,L}]
  auto: false,
  autoTimer: null,
};

const PRESETS = {
  line: () => {
    const arr = [];
    for (let i = 0; i < 8; i++) {
      const x = -3 + i * (6 / 7);
      arr.push({ x, y: 2 * x });
    }
    return arr;
  },
  noisy: () => {
    const arr = [];
    const seed = [0.31, -0.47, 0.22, -0.18, 0.51, -0.33, 0.09, 0.41, -0.27, 0.18];
    for (let i = 0; i < 10; i++) {
      const x = -3 + i * (6 / 9);
      arr.push({ x, y: 1.5 * x + seed[i] * 1.2 });
    }
    return arr;
  },
  bias: () => {
    const arr = [];
    for (let i = 0; i < 8; i++) {
      const x = -3 + i * (6 / 7);
      arr.push({ x, y: 1.2 * x + 1.5 });
    }
    return arr;
  },
  few: () => [
    { x: -2, y: -3.5 }, { x: -0.5, y: -1.0 }, { x: 1, y: 1.8 }, { x: 2.5, y: 5.0 },
  ],
};

function setData(arr) {
  state.data = arr.map((p) => ({ x: p.x, y: p.y }));
  resetTrace();
  drawAll();
}

function resetTrace() {
  state.step = 0;
  state.trace = [{ a: state.a, b: state.b, L: lossAt(state.a, state.b) }];
}

function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

// === 손실/기울기 ===
function lossAt(a, b) {
  if (state.data.length === 0) return 0;
  let s = 0;
  for (const p of state.data) {
    const r = p.y - (a * p.x + b);
    s += r * r;
  }
  return s / state.data.length;
}
function gradAt(a, b) {
  // dL/da = -2 * mean(x * (y - ax - b))
  // dL/db = -2 * mean(y - ax - b)
  if (state.data.length === 0) return { ga: 0, gb: 0 };
  let ga = 0, gb = 0;
  for (const p of state.data) {
    const r = p.y - (a * p.x + b);
    ga += -2 * p.x * r;
    gb += -2 * r;
  }
  ga /= state.data.length;
  gb /= state.data.length;
  return { ga, gb };
}

// === 1D 그래프 (위) — 데이터 + 회귀선 ===
function drawDataAndLine(w, h) {
  const ctx = ctxTop;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  // 좌표축 영역 (margin)
  const m = 30;
  const xMin = -4, xMax = 4, yMin = -8, yMax = 8;
  function tx(x) { return m + ((x - xMin) / (xMax - xMin)) * (w - 2 * m); }
  function ty(y) { return h - m - ((y - yMin) / (yMax - yMin)) * (h - 2 * m); }

  // 그리드
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = xMin; x <= xMax; x++) { ctx.moveTo(tx(x), m); ctx.lineTo(tx(x), h - m); }
  for (let y = yMin; y <= yMax; y += 2) { ctx.moveTo(m, ty(y)); ctx.lineTo(w - m, ty(y)); }
  ctx.stroke();

  // 축
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(m, ty(0)); ctx.lineTo(w - m, ty(0));
  ctx.moveTo(tx(0), m); ctx.lineTo(tx(0), h - m);
  ctx.stroke();

  ctx.fillStyle = "#475569";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = xMin; x <= xMax; x++) {
    if (x === 0) continue;
    ctx.fillText(String(x), tx(x), ty(0) + 12);
  }
  ctx.textAlign = "left";
  for (let y = yMin; y <= yMax; y += 2) {
    if (y === 0) continue;
    ctx.fillText(String(y), tx(0) + 4, ty(y) + 4);
  }

  // 회귀선 y = ax + b
  ctx.strokeStyle = "#1F3A5F";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(tx(xMin), ty(state.a * xMin + state.b));
  ctx.lineTo(tx(xMax), ty(state.a * xMax + state.b));
  ctx.stroke();

  // 데이터 점
  for (const p of state.data) {
    ctx.fillStyle = "#2563EB";
    ctx.beginPath();
    ctx.arc(tx(p.x), ty(p.y), 5, 0, Math.PI * 2);
    ctx.fill();
    // residual line
    ctx.strokeStyle = "rgba(37,99,235,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx(p.x), ty(p.y));
    ctx.lineTo(tx(p.x), ty(state.a * p.x + state.b));
    ctx.stroke();
  }

  // 클릭 안내 + 식
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 13px D2Coding, monospace";
  ctx.textAlign = "left";
  const aStr = Math.abs(state.a - 1) < 1e-9 ? "" : Math.abs(state.a + 1) < 1e-9 ? "−" : fmt(state.a, 2);
  const eq = state.mode === "1d"
    ? `y = ${aStr}x`
    : `y = ${aStr}x ${state.b >= 0 ? "+" : "−"} ${fmt(Math.abs(state.b), 2)}`;
  ctx.fillText(eq, m + 6, m + 14);

  // 캔버스 좌표 → 데이터 좌표 변환을 위해 저장
  canvasTop._coord = { tx, ty, m, xMin, xMax, yMin, yMax };
}

// === 손실함수 그래프 (아래) ===
function drawLossView(w, h) {
  const ctx = ctxBot;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  if (state.mode === "1d") drawLoss1D(w, h, ctx);
  else drawLoss2D(w, h, ctx);
}

function drawLoss1D(w, h, ctx) {
  const m = 30;
  const aMin = -6, aMax = 6;
  // L(a) 샘플
  let lMin = Infinity, lMax = -Infinity;
  const samples = 240;
  const xs = [], ys = [];
  for (let i = 0; i <= samples; i++) {
    const a = aMin + (i / samples) * (aMax - aMin);
    const L = lossAt(a, 0);
    xs.push(a); ys.push(L);
    if (L < lMin) lMin = L;
    if (L > lMax) lMax = L;
  }
  if (lMax === lMin) lMax = lMin + 1;
  const yPad = (lMax - lMin) * 0.1;
  const yLo = Math.max(0, lMin - yPad), yHi = lMax + yPad;
  function tx(a) { return m + ((a - aMin) / (aMax - aMin)) * (w - 2 * m); }
  function ty(L) { return h - m - ((L - yLo) / (yHi - yLo)) * (h - 2 * m); }

  // 축
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(m, h - m); ctx.lineTo(w - m, h - m);
  ctx.moveTo(m, m); ctx.lineTo(m, h - m);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let a = aMin; a <= aMax; a += 2) ctx.fillText(String(a), tx(a), h - m + 12);
  ctx.textAlign = "right";
  ctx.fillText("a", w - m - 4, h - m - 4);
  ctx.fillText("L(a)", m + 24, m + 12);

  // 곡선
  ctx.strokeStyle = "#1F3A5F";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const x = tx(xs[i]), y = ty(ys[i]);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 자취
  ctx.strokeStyle = "rgba(201,48,44,0.55)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  state.trace.forEach((p, i) => {
    const x = tx(p.a), y = ty(p.L);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // 자취 점
  ctx.fillStyle = "rgba(201,48,44,0.5)";
  for (const p of state.trace) {
    ctx.beginPath();
    ctx.arc(tx(p.a), ty(p.L), 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 현재 공
  const cx = tx(state.a), cy = ty(lossAt(state.a, 0));
  ctx.fillStyle = "#C9302C";
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 접선 (기울기 시각화)
  const { ga } = gradAt(state.a, 0);
  const dx = (aMax - aMin) * 0.12;
  const x1 = state.a - dx, x2 = state.a + dx;
  const y1 = lossAt(state.a, 0) + ga * (x1 - state.a);
  const y2 = lossAt(state.a, 0) + ga * (x2 - state.a);
  ctx.strokeStyle = "#C9302C";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tx(x1), ty(y1));
  ctx.lineTo(tx(x2), ty(y2));
  ctx.stroke();
}

function drawLoss2D(w, h, ctx) {
  const m = 30;
  const aMin = -6, aMax = 6, bMin = -6, bMax = 6;
  function tx(a) { return m + ((a - aMin) / (aMax - aMin)) * (w - 2 * m); }
  function ty(b) { return h - m - ((b - bMin) / (bMax - bMin)) * (h - 2 * m); }

  // 등고선 — 그리드 샘플
  const N = 70;
  const grid = new Array(N + 1);
  let lMin = Infinity, lMax = -Infinity;
  for (let i = 0; i <= N; i++) {
    grid[i] = new Array(N + 1);
    for (let j = 0; j <= N; j++) {
      const a = aMin + (i / N) * (aMax - aMin);
      const b = bMin + (j / N) * (bMax - bMin);
      const L = lossAt(a, b);
      grid[i][j] = L;
      if (L < lMin) lMin = L;
      if (L > lMax) lMax = L;
    }
  }
  if (lMax === lMin) lMax = lMin + 1;
  // 색칠 (히트맵)
  const cell = (w - 2 * m) / N;
  const cellH = (h - 2 * m) / N;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const v = (grid[i][j] - lMin) / (lMax - lMin);
      const t = Math.min(1, Math.pow(v, 0.4));
      const r = Math.floor(255 * t + 240 * (1 - t));
      const g = Math.floor(245 * (1 - t));
      const bC = Math.floor(220 * (1 - t) + 60 * t);
      ctx.fillStyle = `rgb(${r},${g},${bC})`;
      ctx.fillRect(m + i * cell, h - m - (j + 1) * cellH, cell + 1, cellH + 1);
    }
  }

  // 등고선 (간단 — 등치선 격자)
  const levels = 8;
  for (let lvIdx = 1; lvIdx <= levels; lvIdx++) {
    const lv = lMin + (lvIdx / (levels + 1)) * (lMax - lMin);
    ctx.strokeStyle = "rgba(31,58,95,0.35)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const v00 = grid[i][j], v10 = grid[i+1][j], v01 = grid[i][j+1], v11 = grid[i+1][j+1];
        const above = (v) => v > lv;
        const c = (above(v00) ? 1:0) + (above(v10)?2:0) + (above(v11)?4:0) + (above(v01)?8:0);
        if (c === 0 || c === 15) continue;
        const x0 = m + i*cell, y0 = h - m - (j+1)*cellH;
        const lerp = (a, b) => (lv - a) / (b - a);
        // 단순화: 두 변 교차만
        const segs = [];
        if ((c & 1) !== (c & 2)) { segs.push([x0 + cell*lerp(v00,v10), y0 + cellH]); }
        if ((c & 2) !== (c & 4)) { segs.push([x0 + cell, y0 + cellH*(1 - lerp(v10,v11))]); }
        if ((c & 4) !== (c & 8)) { segs.push([x0 + cell*(1 - lerp(v01,v11)), y0]); }
        if ((c & 8) !== (c & 1)) { segs.push([x0, y0 + cellH*(1 - lerp(v00,v01))]); }
        if (segs.length >= 2) {
          ctx.moveTo(segs[0][0], segs[0][1]);
          ctx.lineTo(segs[1][0], segs[1][1]);
        }
      }
    }
    ctx.stroke();
  }

  // 축
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(m, ty(0)); ctx.lineTo(w - m, ty(0));
  ctx.moveTo(tx(0), m); ctx.lineTo(tx(0), h - m);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.fillText("a", w - m - 6, ty(0) - 6);
  ctx.fillText("b", tx(0) + 8, m + 12);

  // 자취
  ctx.strokeStyle = "rgba(201,48,44,0.7)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  state.trace.forEach((p, i) => {
    const x = tx(p.a), y = ty(p.b);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  // 화살표 머리
  for (let i = 1; i < state.trace.length; i++) {
    const a = state.trace[i-1], b = state.trace[i];
    const x1 = tx(a.a), y1 = ty(a.b), x2 = tx(b.a), y2 = ty(b.b);
    drawArrowHead(ctx, x1, y1, x2, y2, "#C9302C");
  }

  // 현재 공
  ctx.fillStyle = "#C9302C";
  ctx.beginPath();
  ctx.arc(tx(state.a), ty(state.b), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawArrowHead(ctx, x1, y1, x2, y2, color) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const len = 7;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - len * Math.cos(ang - 0.4), y2 - len * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - len * Math.cos(ang + 0.4), y2 - len * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

// === 한 스텝 ===
function gdStep() {
  const eta = parseFloat(etaSlider.value);
  const { ga, gb } = gradAt(state.a, state.b);
  state.a = clamp(state.a - eta * ga, -50, 50);
  if (state.mode === "2d") state.b = clamp(state.b - eta * gb, -50, 50);
  state.step++;
  state.trace.push({ a: state.a, b: state.b, L: lossAt(state.a, state.b) });
  if (state.trace.length > 400) state.trace.shift();
  drawAll();
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function fmt(n, d) { return Number(n.toFixed(d)).toString(); }

function drawAll() {
  const t = fitCanvas(canvasTop, ctxTop);
  const b = fitCanvas(canvasBot, ctxBot);
  drawDataAndLine(t.w, t.h);
  drawLossView(b.w, b.h);
  // 통계
  statStep.textContent = String(state.step);
  statA.textContent = fmt(state.a, 3);
  if (state.mode === "2d") statB.textContent = fmt(state.b, 3);
  const L = lossAt(state.a, state.b);
  statL.textContent = fmt(L, 4);
  const { ga, gb } = gradAt(state.a, state.b);
  if (state.mode === "1d") statGrad.textContent = fmt(ga, 4);
  else statGrad.textContent = `(${fmt(ga,3)}, ${fmt(gb,3)})`;
}
function __drawAllPostHook(){ try{checkDiverge();}catch(_){}};const __origDrawAll = drawAll; drawAll = function(){__origDrawAll(); __drawAllPostHook();};

// === 이벤트 ===
function refreshLabels() {
  a0Val.textContent = fmt(parseFloat(a0Slider.value), 1);
  b0Val.textContent = fmt(parseFloat(b0Slider.value), 1);
  etaVal.textContent = fmt(parseFloat(etaSlider.value), 3);
}

a0Slider.addEventListener("input", () => {
  state.a = parseFloat(a0Slider.value);
  resetTrace();
  refreshLabels();
  drawAll();
  saveState();
});
b0Slider.addEventListener("input", () => {
  state.b = parseFloat(b0Slider.value);
  resetTrace();
  refreshLabels();
  drawAll();
  saveState();
});
etaSlider.addEventListener("input", () => {
  refreshLabels();
  saveState();
});

stepBtn.addEventListener("click", () => { gdStep(); });
autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", () => {
  state.a = parseFloat(a0Slider.value);
  state.b = parseFloat(b0Slider.value);
  resetTrace();
  drawAll();
});

function toggleAuto() {
  state.auto = !state.auto;
  autoBtn.textContent = state.auto ? "정지" : "자동";
  autoBtn.classList.toggle("primary", state.auto);
  if (state.auto) {
    state.autoTimer = setInterval(() => {
      gdStep();
      // 발산 가드
      if (Math.abs(state.a) > 40 || Math.abs(state.b) > 40) toggleAuto();
    }, 120);
  } else {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
}

modeSeg.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    modeSeg.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.mode = btn.dataset.mode;
    b0Wrap.hidden = state.mode !== "2d";
    statBWrap.hidden = state.mode !== "2d";
    topTitle.textContent = state.mode === "1d" ? "데이터와 회귀선 (1D 모드)" : "데이터와 회귀선 (2D 모드)";
    if (state.mode === "1d") state.b = 0;
    resetTrace();
    drawAll();
    saveState();
  });
});

presetRow.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    setData(PRESETS[btn.dataset.preset]());
  });
});

// 데이터 점 추가/제거 (위쪽 캔버스)
canvasTop.addEventListener("click", (e) => {
  const c = canvasTop._coord; if (!c) return;
  const rect = canvasTop.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  const x = c.xMin + ((px - c.m) / (rect.width - 2 * c.m)) * (c.xMax - c.xMin);
  const y = c.yMin + ((rect.height - c.m - py) / (rect.height - 2 * c.m)) * (c.yMax - c.yMin);
  if (e.shiftKey) {
    // 가까운 점 제거
    let best = -1, bestD = Infinity;
    state.data.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && bestD < 1.5) state.data.splice(best, 1);
  } else {
    if (Math.abs(x) > 4 || Math.abs(y) > 8) return;
    state.data.push({ x, y });
  }
  resetTrace();
  drawAll();
  saveState();
});

window.addEventListener("resize", drawAll);

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) return;
  if (e.key === "Enter") { e.preventDefault(); gdStep(); }
  else if (e.key === " ") { e.preventDefault(); toggleAuto(); }
  else if (e.key === "r" || e.key === "R") { resetBtn.click(); }
});

// === 저장/복원 ===
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("gradient-descent:state", {
      mode: state.mode,
      data: state.data,
      a: state.a, b: state.b,
      a0: parseFloat(a0Slider.value),
      b0: parseFloat(b0Slider.value),
      eta: parseFloat(etaSlider.value),
    });
  } catch (e) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return false;
  try {
    const s = await window.tame.storage.get("gradient-descent:state");
    if (!s || typeof s !== "object") return false;
    if (Array.isArray(s.data) && s.data.length > 0) state.data = s.data;
    if (typeof s.a === "number") state.a = s.a;
    if (typeof s.b === "number") state.b = s.b;
    if (s.mode === "1d" || s.mode === "2d") {
      state.mode = s.mode;
      modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === state.mode));
      b0Wrap.hidden = state.mode !== "2d";
      statBWrap.hidden = state.mode !== "2d";
    }
    if (typeof s.a0 === "number") a0Slider.value = String(s.a0);
    if (typeof s.b0 === "number") b0Slider.value = String(s.b0);
    if (typeof s.eta === "number") etaSlider.value = String(s.eta);
    return true;
  } catch (e) {}
  return false;
}

async function init() {
  await loadState();
  if (state.data.length === 0) state.data = PRESETS.line();
  refreshLabels();
  resetTrace();
  drawAll();
  setTimeout(drawAll, 80);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
