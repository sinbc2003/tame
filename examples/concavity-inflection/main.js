// 변곡점과 이계도함수 — Tier 2 .eduapp
// f, f', f'' 동시 시각화 + 볼록 영역 음영 + 변곡점 자동 검출(이분법)

const state = {
  expr: "x*x*x - 3*x",
  fn: x => x * x * x - 3 * x,
  xmin: -3, xmax: 3,
  xt: 0,
  shade: true,
  showInfl: true,
};

const els = {
  fexpr: document.getElementById("fexpr"),
  applyExpr: document.getElementById("apply-expr"),
  xtrack: document.getElementById("xtrack"),
  xVal: document.getElementById("xVal"),
  xmin: document.getElementById("xmin"),
  xmax: document.getElementById("xmax"),
  aVal: document.getElementById("aVal"),
  bVal: document.getElementById("bVal"),
  togShade: document.getElementById("tog-shade"),
  togInfl: document.getElementById("tog-infl"),
  cardX: document.getElementById("card-x"),
  cardF: document.getElementById("card-f"),
  cardFp: document.getElementById("card-fp"),
  cardFpp: document.getElementById("card-fpp"),
  cardInfl: document.getElementById("card-infl"),
  verdict: document.getElementById("verdict"),
  status: document.getElementById("status-info"),
  fc: document.getElementById("fcanvas"),
  fpc: document.getElementById("fpcanvas"),
  fppc: document.getElementById("fppcanvas"),
};

const ctxF = els.fc.getContext("2d");
const ctxFp = els.fpc.getContext("2d");
const ctxFpp = els.fppc.getContext("2d");

const COLOR = {
  ink: "#3E2C1B",
  muted: "#8B7355",
  border: "#E8DCC4",
  surface: "#FFFCF5",
  f: "#6B4F2E",
  fp: "#2E6B9E",
  fpp: "#9B3F8E",
  up: "rgba(46,107,158,0.18)",     // 아래로 볼록 = f''>0 = 파랑
  down: "rgba(199,93,44,0.18)",   // 위로 볼록 = f''<0 = 빨강
  infl: "#C75D2C",
  track: "#9B3F8E",
};

const PRESETS = {
  cubic: { expr: "x*x*x - 3*x", xmin: -3, xmax: 3 },
  quartic: { expr: "x*x*x*x - 4*x*x", xmin: -3, xmax: 3 },
  sin: { expr: "sin(x)", xmin: -6.28, xmax: 6.28 },
  bell: { expr: "exp(-x*x)", xmin: -3, xmax: 3 },
  cubic2: { expr: "x*x*x - x", xmin: -2, xmax: 2 },
};

// allowed Math identifiers — whitelist for safety
const MATH_ALLOWED = new Set([
  "abs", "acos", "acosh", "asin", "asinh", "atan", "atan2", "atanh",
  "cbrt", "ceil", "cos", "cosh", "exp", "expm1", "floor", "hypot",
  "log", "log10", "log1p", "log2", "max", "min", "pow", "round",
  "sign", "sin", "sinh", "sqrt", "tan", "tanh", "trunc",
  "PI", "E", "LN2", "LN10", "LOG2E", "LOG10E", "SQRT2", "SQRT1_2",
]);

function compileExpr(expr) {
  // Replace ^ with **; allow `pi` and `e` literals.
  let safe = expr.replace(/\^/g, "**");
  // Strip Math. prefix (we use `with (Math)` so identifiers expose Math members directly)
  safe = safe.replace(/Math\./g, "");
  // Reject any non-allowed identifier (sequence of word chars not preceded by . and not a number)
  const idents = safe.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
  for (const id of idents) {
    if (id === "x") continue;
    if (id === "pi") continue;        // alias for PI
    if (id === "e") continue;         // alias for E
    if (MATH_ALLOWED.has(id)) continue;
    return null; // unknown identifier rejected
  }
  // Reject any forbidden character (letters/digits/operators/parens/whitespace/dot/comma allowed)
  if (/[^A-Za-z0-9_+\-*/().,\s%<>=&|!?:]/.test(safe)) return null;
  // alias pi -> PI, e (standalone) -> E
  safe = safe.replace(/\bpi\b/g, "PI");
  // for `e`, only when not part of identifier — already handled by token check above; map literal e to E
  safe = safe.replace(/\be\b/g, "E");
  try {
    // eslint-disable-next-line no-new-func
    const fn = new Function("x", `"use strict"; with (Math) { return (${safe}); }`);
    const test = fn(0);
    if (typeof test !== "number") return null;
    return fn;
  } catch (e) {
    return null;
  }
}

function diff1(f, x, h) {
  return (f(x + h) - f(x - h)) / (2 * h);
}
function diff2(f, x, h) {
  return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
}

function findInflection(f, a, b, samples = 800) {
  const h = 1e-3;
  const xs = [], fpps = [];
  const dx = (b - a) / samples;
  for (let i = 0; i <= samples; i++) {
    const x = a + i * dx;
    xs.push(x); fpps.push(diff2(f, x, h));
  }
  const roots = [];
  for (let i = 1; i < xs.length; i++) {
    const y0 = fpps[i - 1], y1 = fpps[i];
    if (!isFinite(y0) || !isFinite(y1)) continue;
    if (y0 === 0) { roots.push(xs[i - 1]); continue; }
    if (y0 * y1 < 0) {
      // bisection
      let lo = xs[i - 1], hi = xs[i];
      let flo = y0, fhi = y1;
      for (let k = 0; k < 50; k++) {
        const mid = (lo + hi) / 2;
        const fm = diff2(f, mid, h);
        if (!isFinite(fm)) break;
        if (fm * flo < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
        if (Math.abs(hi - lo) < 1e-7) break;
      }
      roots.push((lo + hi) / 2);
    }
  }
  // dedupe
  const out = [];
  for (const r of roots) {
    if (!out.some(p => Math.abs(p - r) < 1e-3)) out.push(r);
  }
  return out;
}

function setupCanvas(canvas, ctx) {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(r.width * dpr));
  canvas.height = Math.max(1, Math.floor(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function fmt(n, d=3) {
  if (!isFinite(n)) return "—";
  return (Math.abs(n) < 1e-12 ? 0 : n).toFixed(d);
}

function drawAxes(ctx, r, xmin, xmax, ymin, ymax) {
  const xToPx = x => ((x - xmin) / (xmax - xmin)) * r.width;
  const yToPx = y => r.height - ((y - ymin) / (ymax - ymin)) * r.height;
  ctx.strokeStyle = COLOR.border;
  ctx.lineWidth = 1;
  // y=0
  if (ymin < 0 && ymax > 0) {
    const y0 = yToPx(0);
    ctx.beginPath();
    ctx.moveTo(0, y0); ctx.lineTo(r.width, y0); ctx.stroke();
  }
  // x=0
  if (xmin < 0 && xmax > 0) {
    const x0 = xToPx(0);
    ctx.beginPath();
    ctx.moveTo(x0, 0); ctx.lineTo(x0, r.height); ctx.stroke();
  }
  // ticks
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let xt = Math.ceil(xmin); xt <= Math.floor(xmax); xt++) {
    if (xt === 0) continue;
    const x = xToPx(xt);
    ctx.fillText(String(xt), x, r.height - 4);
  }
  return { xToPx, yToPx };
}

function drawCurve(ctx, fn, r, xmin, xmax, ymin, ymax, color, lineW=2) {
  const { xToPx, yToPx } = { xToPx: x => ((x - xmin) / (xmax - xmin)) * r.width, yToPx: y => r.height - ((y - ymin) / (ymax - ymin)) * r.height };
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  let started = false;
  const N = 600;
  for (let i = 0; i <= N; i++) {
    const x = xmin + (xmax - xmin) * i / N;
    const y = fn(x);
    if (!isFinite(y)) { started = false; continue; }
    const px = xToPx(x), py = yToPx(y);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function sampleRange(fn, xmin, xmax) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= 240; i++) {
    const x = xmin + (xmax - xmin) * i / 240;
    const y = fn(x);
    if (isFinite(y)) { if (y < lo) lo = y; if (y > hi) hi = y; }
  }
  if (!isFinite(lo) || !isFinite(hi)) return [-1, 1];
  if (Math.abs(hi - lo) < 1e-6) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.15;
  return [lo - pad, hi + pad];
}

function drawF() {
  setupCanvas(els.fc, ctxF);
  const r = els.fc.getBoundingClientRect();
  const fn = state.fn;
  const xmin = state.xmin, xmax = state.xmax;
  const [ymin, ymax] = sampleRange(fn, xmin, xmax);

  ctxF.clearRect(0, 0, r.width, r.height);

  // shade convex regions
  if (state.shade) {
    const N = 360;
    const h = 1e-3;
    let prevSign = 0;
    let segStart = xmin;
    const xToPx = x => ((x - xmin) / (xmax - xmin)) * r.width;
    for (let i = 0; i <= N; i++) {
      const x = xmin + (xmax - xmin) * i / N;
      const fpp = diff2(fn, x, h);
      const sgn = isFinite(fpp) ? Math.sign(fpp) : 0;
      if (sgn !== prevSign || i === N) {
        if (prevSign !== 0) {
          ctxF.fillStyle = prevSign > 0 ? COLOR.up : COLOR.down;
          const x0 = xToPx(segStart);
          const x1 = xToPx(x);
          ctxF.fillRect(x0, 0, x1 - x0, r.height);
        }
        segStart = x;
        prevSign = sgn;
      }
    }
  }

  drawAxes(ctxF, r, xmin, xmax, ymin, ymax);
  drawCurve(ctxF, fn, r, xmin, xmax, ymin, ymax, COLOR.f, 2.5);

  // inflection points
  const inflRoots = state.showInfl ? findInflection(fn, xmin, xmax) : [];
  const proxThreshold = (xmax - xmin) * 0.02;
  for (const xr of inflRoots) {
    const yr = fn(xr);
    const px = ((xr - xmin) / (xmax - xmin)) * r.width;
    const py = r.height - ((yr - ymin) / (ymax - ymin)) * r.height;
    const near = Math.abs(state.xt - xr) < proxThreshold;
    // pulse halo when current x is close
    if (near) {
      const pulseR = 12 + 4 * Math.sin(Date.now() / 220);
      ctxF.fillStyle = "rgba(199,93,44,0.20)";
      ctxF.beginPath();
      ctxF.arc(px, py, pulseR, 0, Math.PI * 2);
      ctxF.fill();
    }
    ctxF.fillStyle = near ? "#FF6B2C" : COLOR.infl;
    ctxF.strokeStyle = near ? "#FF6B2C" : COLOR.infl;
    ctxF.beginPath();
    ctxF.arc(px, py, near ? 8 : 6, 0, Math.PI * 2);
    ctxF.fill();
    // vertical hint
    ctxF.setLineDash([3, 3]);
    ctxF.lineWidth = near ? 1.6 : 1.2;
    ctxF.beginPath();
    ctxF.moveTo(px, 0); ctxF.lineTo(px, r.height); ctxF.stroke();
    ctxF.setLineDash([]);
  }
  // request animation when near an inflection point (for pulse)
  state._nearInfl = inflRoots.some(xr => Math.abs(state.xt - xr) < proxThreshold);

  // tracker
  drawTracker(ctxF, r, fn, xmin, xmax, ymin, ymax, COLOR.f);
  els.cardInfl.textContent = `${inflRoots.length}개`;
  return inflRoots;
}

function drawDeriv(ctx, canvas, mapper, color) {
  setupCanvas(canvas, ctx);
  const r = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);
  const xmin = state.xmin, xmax = state.xmax;
  const [ymin, ymax] = sampleRange(mapper, xmin, xmax);
  drawAxes(ctx, r, xmin, xmax, ymin, ymax);
  drawCurve(ctx, mapper, r, xmin, xmax, ymin, ymax, color, 2);
  drawTracker(ctx, r, mapper, xmin, xmax, ymin, ymax, color);
}

function drawTracker(ctx, r, fn, xmin, xmax, ymin, ymax, color) {
  const x = state.xt;
  if (x < xmin || x > xmax) return;
  const y = fn(x);
  const px = ((x - xmin) / (xmax - xmin)) * r.width;
  ctx.strokeStyle = COLOR.track;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, r.height); ctx.stroke();
  ctx.setLineDash([]);
  if (isFinite(y)) {
    const py = r.height - ((y - ymin) / (ymax - ymin)) * r.height;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function rerender() {
  // sync sliders
  state.xt = parseFloat(els.xtrack.value);
  state.xmin = parseFloat(els.xmin.value);
  state.xmax = parseFloat(els.xmax.value);
  if (state.xmax <= state.xmin) state.xmax = state.xmin + 0.5;
  els.xtrack.min = state.xmin; els.xtrack.max = state.xmax;
  els.xVal.textContent = state.xt.toFixed(2);
  els.aVal.textContent = state.xmin.toFixed(1).replace("-", "−");
  els.bVal.textContent = state.xmax.toFixed(1);

  const fn = state.fn;
  const fp = x => diff1(fn, x, 1e-3);
  const fpp = x => diff2(fn, x, 1e-3);

  els.cardX.textContent = state.xt.toFixed(2);
  els.cardF.textContent = fmt(fn(state.xt));
  els.cardFp.textContent = fmt(fp(state.xt));
  els.cardFpp.textContent = fmt(fpp(state.xt));

  const inflRoots = drawF();
  drawDeriv(ctxFp, els.fpc, fp, COLOR.fp);
  drawDeriv(ctxFpp, els.fppc, fpp, COLOR.fpp);

  const at = fpp(state.xt);
  let v;
  if (at > 0.01) v = "현재 점: $f'' > 0 \\Rightarrow$ 아래로 볼록 (파랑 음영)";
  else if (at < -0.01) v = "현재 점: $f'' < 0 \\Rightarrow$ 위로 볼록 (빨강 음영)";
  else v = "현재 점: $f'' \\approx 0 \\Rightarrow$ 변곡점 인근 가능";
  els.verdict.textContent = v;
}

function applyExpr(expr) {
  const fn = compileExpr(expr);
  if (!fn) {
    els.status.textContent = "수식 오류";
    return;
  }
  state.expr = expr;
  state.fn = fn;
  els.fexpr.value = expr;
  els.status.textContent = "f(x) = " + expr;
  rerender();
}

function applyPreset(p) {
  const def = PRESETS[p];
  if (!def) return;
  document.querySelectorAll("[data-preset]").forEach(b => b.classList.toggle("active", b.dataset.preset === p));
  els.xmin.value = def.xmin;
  els.xmax.value = def.xmax;
  applyExpr(def.expr);
}

els.applyExpr.addEventListener("click", () => applyExpr(els.fexpr.value));
els.fexpr.addEventListener("keydown", e => { if (e.key === "Enter") applyExpr(els.fexpr.value); });
document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
els.xtrack.addEventListener("input", rerender);
els.xmin.addEventListener("input", rerender);
els.xmax.addEventListener("input", rerender);

// keyboard shortcuts: ArrowLeft/ArrowRight move x tracker
window.addEventListener("keydown", (e) => {
  if (e.target && /input|textarea/i.test(e.target.tagName) && e.target !== els.xtrack) return;
  const fineStep = e.shiftKey ? 0.001 : 0.01;
  const coarseStep = (state.xmax - state.xmin) / 100;
  const step = e.shiftKey ? fineStep : coarseStep;
  if (e.key === "ArrowLeft") {
    const v = Math.max(state.xmin, parseFloat(els.xtrack.value) - step);
    els.xtrack.value = v;
    rerender();
    e.preventDefault();
  } else if (e.key === "ArrowRight") {
    const v = Math.min(state.xmax, parseFloat(els.xtrack.value) + step);
    els.xtrack.value = v;
    rerender();
    e.preventDefault();
  } else if (e.key === "r" || e.key === "R") {
    els.xtrack.value = 0;
    rerender();
    e.preventDefault();
  }
});
els.togShade.addEventListener("click", () => {
  state.shade = !state.shade;
  els.togShade.classList.toggle("active", state.shade);
  rerender();
});
els.togInfl.addEventListener("click", () => {
  state.showInfl = !state.showInfl;
  els.togInfl.classList.toggle("active", state.showInfl);
  rerender();
});

window.addEventListener("resize", rerender);
const ro = new ResizeObserver(rerender);
ro.observe(els.fc); ro.observe(els.fpc); ro.observe(els.fppc);
rerender();

// pulse animation when current x is close to an inflection point
function animate() {
  if (state._nearInfl) drawF();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
