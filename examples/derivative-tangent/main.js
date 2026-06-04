// 미분계수에서 도함수로 — 접선의 기울기
// Tier 1 .eduapp / Archetype A 소프트 카드
// 모드 1: 할선→접선 / 모드 2: 접선 슬라이더 / 모드 3: 도함수 그래프

const canvasF = document.getElementById("canvasF");
const ctxF = canvasF.getContext("2d");
const canvasD = document.getElementById("canvasD");
const ctxD = canvasD.getContext("2d");
const rightCard = document.getElementById("rightCard");

const aSlider = document.getElementById("aSlider");
const hSlider = document.getElementById("hSlider");
const aVal = document.getElementById("aVal");
const hVal = document.getElementById("hVal");
const hGroup = document.getElementById("hGroup");
const playBtn = document.getElementById("playBtn");
const zoomBtn = document.getElementById("zoomBtn");
const showDeriv = document.getElementById("showDeriv");
const showCritical = document.getElementById("showCritical");
const derivToggleGroup = document.getElementById("derivToggleGroup");
const resetBtn = document.getElementById("resetBtn");
const funcToggle = document.getElementById("funcToggle");
const tangentEqBox = document.getElementById("tangentEqBox");
const leftLabel = document.getElementById("leftLabel");

const modeStat = document.getElementById("modeStat");
const avgStat = document.getElementById("avgStat");
const dStat = document.getElementById("dStat");
const aStat = document.getElementById("aStat");
const hStat = document.getElementById("hStat");

const tabs = document.querySelectorAll(".ea-tab");

// ---- 상태 ----
const state = {
  mode: 1,
  fn: "square",
  a: 1,
  h: 1,
  showDeriv: false,
  showCritical: true,
  zoom: 1,        // 줌인 단계 (1 = 기본)
  zoomTarget: 1,  // 부드러운 보간용 목표
  playing: false,
};

// ---- 함수 정의 ----
const FUNCTIONS = {
  square: {
    f: (x) => x * x,
    df: (x) => 2 * x,
    label: "x^2",
    derivLabel: "2x",
    derivFormula: "(x^2)' = 2x",
    yMin: -2, yMax: 9,
    xMin: -3.2, xMax: 3.2,
  },
  cube: {
    f: (x) => x * x * x,
    df: (x) => 3 * x * x,
    label: "x^3",
    derivLabel: "3x^2",
    derivFormula: "(x^3)' = 3x^2",
    yMin: -8, yMax: 8,
    xMin: -2.2, xMax: 2.2,
  },
  sin: {
    f: (x) => Math.sin(x),
    df: (x) => Math.cos(x),
    label: "\\sin x",
    derivLabel: "\\cos x",
    derivFormula: "(\\sin x)' = \\cos x",
    yMin: -1.5, yMax: 1.5,
    xMin: -Math.PI * 1.2, xMax: Math.PI * 1.2,
  },
};

function f(x) { return FUNCTIONS[state.fn].f(x); }
function df(x) { return FUNCTIONS[state.fn].df(x); }

// ---- 뷰포트 (줌 적용) ----
function getView(forDeriv) {
  const F = FUNCTIONS[state.fn];
  const cx = state.mode >= 2 ? state.a : 0;
  const baseW = (F.xMax - F.xMin);
  const baseH = (F.yMax - F.yMin);
  // 줌인은 모드 1에서만 의미 있음. 모드 2,3은 zoom=1
  const z = state.mode === 1 ? state.zoom : 1;
  const w = baseW / z;
  const h = baseH / z;
  let xMin, xMax, yMin, yMax;
  if (state.mode === 1) {
    xMin = state.a - w / 2;
    xMax = state.a + w / 2;
    const fa = f(state.a);
    yMin = fa - h / 2;
    yMax = fa + h / 2;
  } else {
    xMin = F.xMin;
    xMax = F.xMax;
    yMin = F.yMin;
    yMax = F.yMax;
  }
  if (forDeriv) {
    // 도함수 그래프는 항상 기본 뷰 유지 (줌 미적용)
    xMin = F.xMin; xMax = F.xMax;
    // y 범위는 도함수 범위 자동 추정
    let dMin = Infinity, dMax = -Infinity;
    for (let i = 0; i <= 200; i++) {
      const x = F.xMin + (F.xMax - F.xMin) * (i / 200);
      const v = df(x);
      if (v < dMin) dMin = v;
      if (v > dMax) dMax = v;
    }
    const pad = (dMax - dMin) * 0.15 || 1;
    yMin = dMin - pad;
    yMax = dMax + pad;
  }
  return { xMin, xMax, yMin, yMax };
}

// ---- 캔버스 헬퍼 ----
function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function makeMap(view, w, h) {
  const sx = (x) => ((x - view.xMin) / (view.xMax - view.xMin)) * w;
  const sy = (y) => h - ((y - view.yMin) / (view.yMax - view.yMin)) * h;
  return { sx, sy };
}

// ---- 그리기: 그리드 + 축 ----
function drawGrid(ctx, view, w, h) {
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);

  const { sx, sy } = makeMap(view, w, h);

  // 그리드 간격 자동
  const xRange = view.xMax - view.xMin;
  const yRange = view.yMax - view.yMin;
  const stepX = niceStep(xRange);
  const stepY = niceStep(yRange);

  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const startX = Math.ceil(view.xMin / stepX) * stepX;
  for (let x = startX; x <= view.xMax; x += stepX) {
    const px = sx(x);
    ctx.moveTo(px, 0); ctx.lineTo(px, h);
  }
  const startY = Math.ceil(view.yMin / stepY) * stepY;
  for (let y = startY; y <= view.yMax; y += stepY) {
    const py = sy(y);
    ctx.moveTo(0, py); ctx.lineTo(w, py);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = "#8B7355";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (view.yMin <= 0 && view.yMax >= 0) {
    ctx.moveTo(0, sy(0)); ctx.lineTo(w, sy(0));
  }
  if (view.xMin <= 0 && view.xMax >= 0) {
    ctx.moveTo(sx(0), 0); ctx.lineTo(sx(0), h);
  }
  ctx.stroke();

  // 축 라벨
  ctx.fillStyle = "#8B7355";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = startX; x <= view.xMax; x += stepX) {
    if (Math.abs(x) < 1e-9) continue;
    const px = sx(x);
    const py = view.yMin <= 0 && view.yMax >= 0 ? sy(0) + 12 : 12;
    ctx.fillText(formatTick(x), px, py);
  }
  ctx.textAlign = "left";
  for (let y = startY; y <= view.yMax; y += stepY) {
    if (Math.abs(y) < 1e-9) continue;
    const px = view.xMin <= 0 && view.xMax >= 0 ? sx(0) + 4 : 4;
    ctx.fillText(formatTick(y), px, sy(y) + 4);
  }
}

function niceStep(range) {
  const candidates = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20];
  const target = range / 10;
  for (const c of candidates) if (c >= target) return c;
  return Math.pow(10, Math.ceil(Math.log10(target)));
}

function formatTick(v) {
  if (Math.abs(v) < 0.001) return "0";
  if (Math.abs(v) >= 10) return v.toFixed(0);
  if (Math.abs(v) >= 1) return v.toFixed(Math.abs(v) % 1 < 0.01 ? 0 : 1);
  return v.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

// ---- 그리기: 함수 곡선 ----
function drawCurve(ctx, view, w, h, fn, color, lineWidth) {
  const { sx, sy } = makeMap(view, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  let started = false;
  const N = Math.max(200, Math.floor(w));
  for (let i = 0; i <= N; i++) {
    const x = view.xMin + (view.xMax - view.xMin) * (i / N);
    const y = fn(x);
    if (!isFinite(y)) { started = false; continue; }
    const py = sy(y);
    if (py < -50 || py > h + 50) { started = false; continue; }
    if (!started) { ctx.moveTo(sx(x), py); started = true; }
    else ctx.lineTo(sx(x), py);
  }
  ctx.stroke();
}

function drawLine(ctx, view, w, h, slope, x0, y0, color, dashed) {
  const { sx, sy } = makeMap(view, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([6, 4]); else ctx.setLineDash([]);
  ctx.beginPath();
  const x1 = view.xMin, x2 = view.xMax;
  const yA = y0 + slope * (x1 - x0);
  const yB = y0 + slope * (x2 - x0);
  ctx.moveTo(sx(x1), sy(yA));
  ctx.lineTo(sx(x2), sy(yB));
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawDot(ctx, view, w, h, x, y, color, r) {
  const { sx, sy } = makeMap(view, w, h);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(sx(x), sy(y), r || 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---- 메인 렌더 ----
function renderLeft() {
  const { w, h } = fitCanvas(canvasF, ctxF);
  const view = getView(false);
  drawGrid(ctxF, view, w, h);
  // 곡선
  drawCurve(ctxF, view, w, h, f, "#6B4F2E", 2.5);

  const a = state.a;
  const h_ = state.h;
  const fa = f(a);

  if (state.mode === 1) {
    // 할선
    if (Math.abs(h_) > 1e-6) {
      const fb = f(a + h_);
      const slope = (fb - fa) / h_;
      drawLine(ctxF, view, w, h, slope, a, fa, "#C75D2C", false);
      // 두 번째 점
      drawDot(ctxF, view, w, h, a + h_, fb, "#C75D2C", 5);
      // 점선 가이드 (수직)
      ctxF.strokeStyle = "rgba(165, 127, 76, 0.4)";
      ctxF.setLineDash([3, 3]);
      ctxF.lineWidth = 1;
      const { sx, sy } = makeMap(view, w, h);
      ctxF.beginPath();
      ctxF.moveTo(sx(a + h_), sy(fa));
      ctxF.lineTo(sx(a + h_), sy(fb));
      ctxF.moveTo(sx(a), sy(fa));
      ctxF.lineTo(sx(a + h_), sy(fa));
      ctxF.stroke();
      ctxF.setLineDash([]);
    }
    // 접선 (참고용 — 부드러운 회색)
    drawLine(ctxF, view, w, h, df(a), a, fa, "rgba(107, 126, 78, 0.7)", true);
  } else if (state.mode === 2) {
    // 접선만
    drawLine(ctxF, view, w, h, df(a), a, fa, "#C75D2C", false);
  } else if (state.mode === 3) {
    // 접선 + 극값 표시
    drawLine(ctxF, view, w, h, df(a), a, fa, "#C75D2C", false);
    if (state.showCritical) {
      // f'(x) = 0인 자리 표시
      const F = FUNCTIONS[state.fn];
      const roots = findCriticalPoints(F, view.xMin, view.xMax);
      ctxF.strokeStyle = "rgba(107, 126, 78, 0.6)";
      ctxF.setLineDash([4, 4]);
      ctxF.lineWidth = 1.5;
      const { sx } = makeMap(view, w, h);
      ctxF.beginPath();
      for (const r of roots) {
        ctxF.moveTo(sx(r), 0);
        ctxF.lineTo(sx(r), h);
      }
      ctxF.stroke();
      ctxF.setLineDash([]);
    }
  }

  // 모드 3: x = a 동기화 가이드라인 (양쪽 캔버스에 일치)
  if (state.mode === 3) {
    const { sx } = makeMap(view, w, h);
    ctxF.strokeStyle = "rgba(199, 93, 44, 0.35)";
    ctxF.setLineDash([3, 4]);
    ctxF.lineWidth = 1.5;
    ctxF.beginPath();
    ctxF.moveTo(sx(a), 0);
    ctxF.lineTo(sx(a), h);
    ctxF.stroke();
    ctxF.setLineDash([]);
  }

  // 접점 표시 (모드 3에서는 펄스 효과로 동기화 강조)
  const dotR = state.mode === 3 ? 6 * (1 + 0.18 * Math.sin(performance.now() / 280)) : 6;
  drawDot(ctxF, view, w, h, a, fa, "#C75D2C", dotR);
}

function renderRight() {
  if (!state.showDeriv && state.mode !== 3) return;
  const { w, h } = fitCanvas(canvasD, ctxD);
  const view = getView(true);
  drawGrid(ctxD, view, w, h);
  drawCurve(ctxD, view, w, h, df, "#6B7E4E", 2.5);

  // 모드 3: x = a 동기화 가이드라인 (양쪽 캔버스에 일치)
  if (state.mode === 3) {
    const { sx } = makeMap(view, w, h);
    ctxD.strokeStyle = "rgba(199, 93, 44, 0.35)";
    ctxD.setLineDash([3, 4]);
    ctxD.lineWidth = 1.5;
    ctxD.beginPath();
    ctxD.moveTo(sx(state.a), 0);
    ctxD.lineTo(sx(state.a), h);
    ctxD.stroke();
    ctxD.setLineDash([]);
  }

  // (a, f'(a)) 점 — f의 접점과 동시 이동, 펄스 효과
  const pulse = 1 + 0.18 * Math.sin(performance.now() / 280);
  drawDot(ctxD, view, w, h, state.a, df(state.a), "#C75D2C", 6 * pulse);

  // 모드 3에서 f'(x)=0 라인
  if (state.mode === 3 && state.showCritical) {
    const F = FUNCTIONS[state.fn];
    const roots = findCriticalPoints(F, view.xMin, view.xMax);
    ctxD.strokeStyle = "rgba(107, 126, 78, 0.6)";
    ctxD.setLineDash([4, 4]);
    ctxD.lineWidth = 1.5;
    const { sx, sy } = makeMap(view, w, h);
    ctxD.beginPath();
    for (const r of roots) {
      ctxD.moveTo(sx(r), 0);
      ctxD.lineTo(sx(r), h);
    }
    // y=0 가로선 강조
    ctxD.moveTo(0, sy(0));
    ctxD.lineTo(w, sy(0));
    ctxD.stroke();
    ctxD.setLineDash([]);
  }
}

function findCriticalPoints(F, xMin, xMax) {
  // df 부호 변화 자리 (간단 샘플링)
  const roots = [];
  const N = 400;
  let prev = F.df(xMin);
  for (let i = 1; i <= N; i++) {
    const x = xMin + (xMax - xMin) * (i / N);
    const cur = F.df(x);
    if (prev === 0) { roots.push(x - (xMax - xMin) / N); prev = cur; continue; }
    if ((prev < 0 && cur > 0) || (prev > 0 && cur < 0)) {
      // 이분
      let lo = xMin + (xMax - xMin) * ((i - 1) / N);
      let hi = x;
      for (let k = 0; k < 30; k++) {
        const mid = (lo + hi) / 2;
        const v = F.df(mid);
        if ((F.df(lo) < 0 && v < 0) || (F.df(lo) > 0 && v > 0)) lo = mid; else hi = mid;
      }
      roots.push((lo + hi) / 2);
    }
    prev = cur;
  }
  return roots;
}

// ---- KaTeX 수식 ----
function renderFormulas() {
  const F = FUNCTIONS[state.fn];
  const a = state.a;
  const h_ = state.h;
  const fa = f(a);
  const dfa = df(a);
  const avg = Math.abs(h_) > 1e-9 ? (f(a + h_) - fa) / h_ : NaN;

  if (window.katex) {
    katex.render(
      `\\dfrac{f(a+h) - f(a)}{h} = ${isFinite(avg) ? avg.toFixed(3) : "\\text{정의되지 않음}"}`,
      document.getElementById("eqAvg"),
      { displayMode: true, throwOnError: false }
    );
    katex.render(
      `f'(a) = \\lim_{h \\to 0} \\dfrac{f(a+h) - f(a)}{h} = ${dfa.toFixed(3)}`,
      document.getElementById("eqDef"),
      { displayMode: true, throwOnError: false }
    );
    // 실시간 접선 방정식: y = f'(a)(x-a) + f(a)
    const slopeStr = dfa.toFixed(3);
    const aStr = a.toFixed(2);
    const faStr = fa.toFixed(3);
    katex.render(
      `\\begin{aligned} y &= f'(a)(x - a) + f(a) \\\\ &= ${slopeStr}\\,(x - ${aStr}) + ${faStr} \\end{aligned} \\\\[3pt] f(x) = ${F.label},\\ ${F.derivFormula}`,
      document.getElementById("eqTangent"),
      { displayMode: true, throwOnError: false }
    );
  }

  avgStat.textContent = isFinite(avg) ? avg.toFixed(3) : "—";
  dStat.textContent = dfa.toFixed(3);
  aStat.textContent = a.toFixed(2);
  hStat.textContent = h_.toFixed(2);
}

// ---- 모드 전환 ----
function setMode(m) {
  state.mode = m;
  tabs.forEach((t) => t.classList.toggle("active", parseInt(t.dataset.mode) === m));
  // 우측 캔버스
  const showRight = m === 3 || (m !== 3 && state.showDeriv);
  rightCard.classList.toggle("hidden", !showRight);
  // h 그룹은 모드 1에서만
  hGroup.style.display = m === 1 ? "flex" : "none";
  // 도함수 토글 그룹은 모드 2, 3에서
  derivToggleGroup.style.display = m === 1 ? "none" : "flex";
  // 줌 리셋 (모드 1 외)
  if (m !== 1) { state.zoom = 1; state.zoomTarget = 1; }

  modeStat.textContent =
    m === 1 ? "1 · 할선$\\to$접선" :
    m === 2 ? "2 · 접선 슬라이더" :
    "3 · 도함수 그래프";

  // 좌측 라벨
  leftLabel.textContent = "함수 $f(x)$" + (m === 3 ? " (좌)" : "");
  markDirty();
}

// ---- 렌더 루프 ----
let dirty = true;
function markDirty() { dirty = true; }

function loop() {
  // 줌 보간
  if (Math.abs(state.zoom - state.zoomTarget) > 0.001) {
    state.zoom += (state.zoomTarget - state.zoom) * 0.15;
    markDirty();
  } else if (state.zoom !== state.zoomTarget) {
    state.zoom = state.zoomTarget;
    markDirty();
  }
  // 자동 h 감소
  if (state.playing && state.mode === 1) {
    const sign = state.h >= 0 ? 1 : -1;
    const mag = Math.abs(state.h);
    const next = Math.max(0.001, mag * 0.97);
    state.h = sign * next;
    hSlider.value = state.h;
    markDirty();
    if (next <= 0.002) {
      state.playing = false;
      playBtn.textContent = "자동 감소 ▶";
    }
  }
  // 모드 3에서는 펄스 애니메이션을 위해 항상 redraw
  if (state.mode === 3) markDirty();
  if (dirty) {
    renderLeft();
    if (state.mode === 3 || state.showDeriv) renderRight();
    renderFormulas();
    aVal.textContent = state.a.toFixed(2);
    hVal.textContent = state.h.toFixed(2);
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---- 이벤트 ----
tabs.forEach((t) => {
  t.addEventListener("click", () => {
    setMode(parseInt(t.dataset.mode));
    saveState();
  });
});

funcToggle.querySelectorAll("button").forEach((b) => {
  b.addEventListener("click", () => {
    state.fn = b.dataset.fn;
    funcToggle.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    // 함수 바뀌면 a를 안전한 값으로
    const F = FUNCTIONS[state.fn];
    if (state.a < F.xMin || state.a > F.xMax) state.a = (F.xMin + F.xMax) / 2;
    aSlider.min = F.xMin.toFixed(2);
    aSlider.max = F.xMax.toFixed(2);
    aSlider.value = state.a;
    markDirty();
    saveState();
  });
});

aSlider.addEventListener("input", () => {
  state.a = parseFloat(aSlider.value);
  markDirty();
  saveState();
});
hSlider.addEventListener("input", () => {
  state.h = parseFloat(hSlider.value);
  markDirty();
  saveState();
});

playBtn.addEventListener("click", () => {
  state.playing = !state.playing;
  if (state.playing && Math.abs(state.h) < 0.01) state.h = state.h >= 0 ? 1 : -1;
  hSlider.value = state.h;
  playBtn.textContent = state.playing ? "■ 일시정지" : "자동 감소 ▶";
});

zoomBtn.addEventListener("click", () => {
  state.zoomTarget = Math.min(64, state.zoomTarget * 2);
  markDirty();
});

showDeriv.addEventListener("change", () => {
  state.showDeriv = showDeriv.checked;
  rightCard.classList.toggle("hidden", !(state.mode === 3 || state.showDeriv));
  markDirty();
  saveState();
});
showCritical.addEventListener("change", () => {
  state.showCritical = showCritical.checked;
  markDirty();
  saveState();
});

resetBtn.addEventListener("click", () => {
  resetAll();
  saveState();
});

function resetAll() {
  state.fn = "square";
  state.a = 1;
  state.h = 1;
  state.zoom = 1;
  state.zoomTarget = 1;
  state.playing = false;
  state.showDeriv = false;
  state.showCritical = true;
  funcToggle.querySelectorAll("button").forEach((b) =>
    b.classList.toggle("active", b.dataset.fn === "square"));
  const F = FUNCTIONS["square"];
  aSlider.min = F.xMin.toFixed(2);
  aSlider.max = F.xMax.toFixed(2);
  aSlider.value = 1;
  hSlider.value = 1;
  showDeriv.checked = false;
  showCritical.checked = true;
  playBtn.textContent = "자동 감소 ▶";
  setMode(1);
  markDirty();
}

// ---- 키보드 ----
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { setMode(1); saveState(); }
  else if (e.key === "2") { setMode(2); saveState(); }
  else if (e.key === "3") { setMode(3); saveState(); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const dir = e.key === "ArrowLeft" ? -1 : 1;
    const big = e.shiftKey ? 5 : 1;
    if (state.mode === 1) {
      // h 미세
      const step = parseFloat(hSlider.step) * big;
      state.h = Math.min(parseFloat(hSlider.max), Math.max(parseFloat(hSlider.min), state.h + dir * step));
      hSlider.value = state.h;
    } else {
      const step = parseFloat(aSlider.step) * big;
      state.a = Math.min(parseFloat(aSlider.max), Math.max(parseFloat(aSlider.min), state.a + dir * step));
      aSlider.value = state.a;
    }
    markDirty();
    saveState();
  }
  else if (e.key === " ") {
    e.preventDefault();
    if (state.mode === 1) {
      playBtn.click();
    }
  }
  else if (e.key === "r" || e.key === "R") {
    resetAll(); saveState();
  }
});

// ---- 영속화 ----
let saveTimer = null;
function saveState() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (window.tame && window.tame.storage) {
      await window.tame.storage.set("state", {
        mode: state.mode,
        fn: state.fn,
        a: state.a,
        h: state.h,
        showDeriv: state.showDeriv,
        showCritical: state.showCritical,
      });
    }
  }, 200);
}

async function restoreState() {
  if (!(window.tame && window.tame.storage)) return;
  const s = await window.tame.storage.get("state");
  if (!s || typeof s !== "object") return;
  if (s.fn && FUNCTIONS[s.fn]) {
    state.fn = s.fn;
    funcToggle.querySelectorAll("button").forEach((b) =>
      b.classList.toggle("active", b.dataset.fn === s.fn));
  }
  const F = FUNCTIONS[state.fn];
  aSlider.min = F.xMin.toFixed(2);
  aSlider.max = F.xMax.toFixed(2);
  if (typeof s.a === "number") { state.a = s.a; aSlider.value = s.a; }
  if (typeof s.h === "number") { state.h = s.h; hSlider.value = s.h; }
  if (typeof s.showDeriv === "boolean") { state.showDeriv = s.showDeriv; showDeriv.checked = s.showDeriv; }
  if (typeof s.showCritical === "boolean") { state.showCritical = s.showCritical; showCritical.checked = s.showCritical; }
  if (typeof s.mode === "number") setMode(s.mode);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await restoreState();
    markDirty();
  });
}

// ---- 부트 ----
window.addEventListener("resize", markDirty);
const F0 = FUNCTIONS[state.fn];
aSlider.min = F0.xMin.toFixed(2);
aSlider.max = F0.xMax.toFixed(2);
setMode(1);
loop();
