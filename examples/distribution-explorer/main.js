// 분포 탐험기 — 6가지 분포 한눈에 (Tier 1 .eduapp)
// Archetype D — Mono Grid
// 6 distributions: binomial, normal, poisson, uniform, exponential, t
// Main canvas: PMF (bars) or PDF (curve) + multi-compare
// CDF canvas: cumulative distribution

// ===== DOM =====
const canvasMain = document.getElementById("canvasMain");
const ctxMain = canvasMain.getContext("2d");
const canvasCdf = document.getElementById("canvasCdf");
const ctxCdf = canvasCdf.getContext("2d");

const distGridPrimary = document.getElementById("distGridPrimary");
const distGridSecondary = document.getElementById("distGridSecondary");
const compareToggle = document.getElementById("compareToggle");
const stdToggle = document.getElementById("stdToggle");
const discreteToggle = document.getElementById("discreteToggle");
const resetBtn = document.getElementById("resetBtn");
const secondarySection = document.getElementById("secondarySection");

const param1Label = document.getElementById("param1Label");
const param2Label = document.getElementById("param2Label");
const param1Val = document.getElementById("param1Val");
const param2Val = document.getElementById("param2Val");
const param1 = document.getElementById("param1");
const param2 = document.getElementById("param2");

const meanVal = document.getElementById("meanVal");
const varVal = document.getElementById("varVal");
const sdVal = document.getElementById("sdVal");
const modeVal = document.getElementById("modeVal");
const medianVal = document.getElementById("medianVal");

const mainLabel = document.getElementById("mainLabel");
const formulaBlock = document.getElementById("formulaBlock");
const liveFormula = document.getElementById("liveFormula");

const COLOR = {
  paper: "#FCF8EB",
  paper2: "#F3EBD2",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.20)",
  accent: "#B85A2C",
  accentSoft: "#D4A35C",
  sage: "#6B7E4E",
  primaryCurve: "#B85A2C",
  secondaryCurve: "#6B7E4E",
  barFill: "#D4A35C",
  barEdge: "#2D2317",
  cdf: "#4A3A28",
};

// ===== Math helpers =====
function logGamma(x) {
  const g = 7;
  const c = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function logBinomCoeff(n, k) {
  return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function fmt(n) {
  if (!isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toFixed(0);
  if (Math.abs(n) >= 100) return n.toFixed(1);
  if (Math.abs(n - Math.round(n)) < 0.005) return String(Math.round(n));
  return n.toFixed(2);
}

// erf approximation (Abramowitz & Stegun 7.1.26)
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}
function normalCdfStd(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }

// regularized incomplete beta — for t-distribution CDF
// Uses continued fraction (Numerical Recipes style)
function logBeta(a, b) { return logGamma(a) + logGamma(b) - logGamma(a + b); }
function betacf(a, b, x) {
  const fpmin = 1e-30;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-7) break;
  }
  return h;
}
function regIncompleteBeta(a, b, x) {
  if (x < 0 || x > 1) return 0;
  if (x === 0 || x === 1) return x;
  const bt = Math.exp(-logBeta(a, b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
  return 1 - bt * betacf(b, a, 1 - x) / b;
}

// ===== Distribution registry =====
// Each: {kind:"discrete"|"continuous", params:[{key,label,min,max,step,default,format}],
//        pmf/pdf, cdf, mean, variance, mode, support(p), kTexFormula, kTexMean, kTexVar, kTexCdf, isStandardizable}
const DISTS = {
  binomial: {
    name: "이항분포",
    kind: "discrete",
    params: [
      { key: "n", label: "n (시행 횟수)", min: 1, max: 200, step: 1, default: 30, format: (v) => String(Math.round(v)) },
      { key: "p", label: "p (성공 확률)", min: 0.01, max: 0.99, step: 0.01, default: 0.5, format: (v) => v.toFixed(2) },
    ],
    pmf(k, P) {
      const n = Math.round(P.n), p = P.p;
      if (k < 0 || k > n) return 0;
      if (k !== Math.round(k)) return 0;
      const lp = logBinomCoeff(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
      return Math.exp(lp);
    },
    cdf(x, P) {
      const n = Math.round(P.n), p = P.p;
      const k = Math.floor(x);
      if (k < 0) return 0; if (k >= n) return 1;
      // 1 - I_p(k+1, n-k) — but easier to sum directly for moderate n
      let s = 0;
      for (let i = 0; i <= k; i++) s += this.pmf(i, P);
      return Math.min(1, s);
    },
    mean: (P) => P.n * P.p,
    variance: (P) => P.n * P.p * (1 - P.p),
    mode: (P) => Math.floor((P.n + 1) * P.p),
    support: (P) => [0, Math.round(P.n)],
    formulaTex: "P(X=k) = \\binom{n}{k} p^{k} (1-p)^{n-k}",
    meanTex: "E(X) = np",
    varTex: "V(X) = np(1-p)",
  },

  normal: {
    name: "정규분포",
    kind: "continuous",
    params: [
      { key: "mu", label: "μ (평균)", min: -5, max: 5, step: 0.1, default: 0, format: (v) => v.toFixed(2) },
      { key: "sigma", label: "σ (표준편차)", min: 0.2, max: 4, step: 0.1, default: 1, format: (v) => v.toFixed(2) },
    ],
    pdf(x, P) {
      const z = (x - P.mu) / P.sigma;
      return Math.exp(-0.5 * z * z) / (P.sigma * Math.sqrt(2 * Math.PI));
    },
    cdf(x, P) { return normalCdfStd((x - P.mu) / P.sigma); },
    mean: (P) => P.mu,
    variance: (P) => P.sigma * P.sigma,
    mode: (P) => P.mu,
    support: (P) => [P.mu - 4 * P.sigma, P.mu + 4 * P.sigma],
    formulaTex: "f(x) = \\dfrac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^{2}}{2\\sigma^{2}}}",
    meanTex: "E(X) = \\mu",
    varTex: "V(X) = \\sigma^{2}",
  },

  poisson: {
    name: "포아송분포",
    kind: "discrete",
    params: [
      { key: "lambda", label: "λ (평균 발생 횟수)", min: 0.2, max: 30, step: 0.1, default: 4, format: (v) => v.toFixed(1) },
    ],
    pmf(k, P) {
      const lam = P.lambda;
      if (k < 0 || k !== Math.round(k)) return 0;
      // log form for stability
      const lp = k * Math.log(lam) - lam - logGamma(k + 1);
      return Math.exp(lp);
    },
    cdf(x, P) {
      const k = Math.floor(x);
      if (k < 0) return 0;
      let s = 0;
      const kCap = Math.min(k, 200);
      for (let i = 0; i <= kCap; i++) s += this.pmf(i, P);
      return Math.min(1, s);
    },
    mean: (P) => P.lambda,
    variance: (P) => P.lambda,
    mode: (P) => Math.floor(P.lambda),
    support: (P) => [0, Math.max(20, Math.ceil(P.lambda + 4 * Math.sqrt(P.lambda)))],
    formulaTex: "P(X=k) = \\dfrac{\\lambda^{k} e^{-\\lambda}}{k!}",
    meanTex: "E(X) = \\lambda",
    varTex: "V(X) = \\lambda",
  },

  uniform: {
    name: "균등분포",
    kind: "continuous",
    params: [
      { key: "a", label: "a (하한)", min: -5, max: 4, step: 0.1, default: 0, format: (v) => v.toFixed(1) },
      { key: "b", label: "b (상한)", min: -4, max: 5, step: 0.1, default: 1, format: (v) => v.toFixed(1) },
    ],
    pdf(x, P) {
      if (P.b <= P.a) return 0;
      return (x >= P.a && x <= P.b) ? 1 / (P.b - P.a) : 0;
    },
    cdf(x, P) {
      if (P.b <= P.a) return x < P.a ? 0 : 1;
      if (x <= P.a) return 0;
      if (x >= P.b) return 1;
      return (x - P.a) / (P.b - P.a);
    },
    mean: (P) => (P.a + P.b) / 2,
    variance: (P) => (P.b - P.a) * (P.b - P.a) / 12,
    mode: () => NaN, // any point — undefined
    support: (P) => [P.a - 0.4 * Math.max(0.5, P.b - P.a), P.b + 0.4 * Math.max(0.5, P.b - P.a)],
    formulaTex: "f(x) = \\begin{cases} \\dfrac{1}{b-a} & a \\le x \\le b \\\\ 0 & \\text{otherwise} \\end{cases}",
    meanTex: "E(X) = \\dfrac{a+b}{2}",
    varTex: "V(X) = \\dfrac{(b-a)^{2}}{12}",
  },

  exponential: {
    name: "지수분포",
    kind: "continuous",
    params: [
      { key: "lambda", label: "λ (비율)", min: 0.1, max: 5, step: 0.05, default: 1, format: (v) => v.toFixed(2) },
    ],
    pdf(x, P) {
      if (x < 0) return 0;
      return P.lambda * Math.exp(-P.lambda * x);
    },
    cdf(x, P) {
      if (x < 0) return 0;
      return 1 - Math.exp(-P.lambda * x);
    },
    mean: (P) => 1 / P.lambda,
    variance: (P) => 1 / (P.lambda * P.lambda),
    mode: () => 0,
    support: (P) => [0, Math.max(2, 5 / P.lambda)],
    formulaTex: "f(x) = \\lambda e^{-\\lambda x}, \\quad x \\ge 0",
    meanTex: "E(X) = \\dfrac{1}{\\lambda}",
    varTex: "V(X) = \\dfrac{1}{\\lambda^{2}}",
  },

  t: {
    name: "t-분포",
    kind: "continuous",
    params: [
      { key: "nu", label: "ν (자유도)", min: 1, max: 60, step: 1, default: 5, format: (v) => String(Math.round(v)) },
    ],
    pdf(x, P) {
      const nu = P.nu;
      const logC = logGamma((nu + 1) / 2) - logGamma(nu / 2) - 0.5 * Math.log(nu * Math.PI);
      const logVal = logC - ((nu + 1) / 2) * Math.log(1 + (x * x) / nu);
      return Math.exp(logVal);
    },
    cdf(x, P) {
      const nu = P.nu;
      const xt = nu / (nu + x * x);
      const Ix = regIncompleteBeta(nu / 2, 0.5, xt);
      return x >= 0 ? 1 - 0.5 * Ix : 0.5 * Ix;
    },
    mean: (P) => (P.nu > 1 ? 0 : NaN),
    variance: (P) => (P.nu > 2 ? P.nu / (P.nu - 2) : Infinity),
    mode: () => 0,
    support: () => [-5, 5],
    formulaTex:
      "f(x) = \\dfrac{\\Gamma\\!\\left(\\frac{\\nu+1}{2}\\right)}{\\sqrt{\\nu\\pi}\\,\\Gamma\\!\\left(\\frac{\\nu}{2}\\right)} \\left(1 + \\dfrac{x^{2}}{\\nu}\\right)^{-\\frac{\\nu+1}{2}}",
    meanTex: "E(X) = 0 \\quad (\\nu > 1)",
    varTex: "V(X) = \\dfrac{\\nu}{\\nu - 2} \\quad (\\nu > 2)",
  },
};

const DIST_KEYS = ["binomial", "normal", "poisson", "uniform", "exponential", "t"];

// ===== State =====
const state = {
  primaryKey: "normal",
  secondaryKey: "binomial",
  compare: false,
  standardize: false, // normal: z-score view; t: also center/normalize on standard scale
  discreteAsBars: true, // toggle visualizing discrete pmf as bars vs sticks
  // each distribution has its own current params; we store all so switching restores
  paramsByDist: {},
};

// initialize default params
for (const key of DIST_KEYS) {
  const D = DISTS[key];
  const P = {};
  for (const param of D.params) P[param.key] = param.default;
  state.paramsByDist[key] = P;
}

function getParams(key) { return state.paramsByDist[key]; }

// ===== Numeric stats: median by inversion of CDF =====
function findMedian(D, P) {
  if (D.kind === "discrete") {
    // smallest k such that CDF(k) >= 0.5
    const [lo, hi] = D.support(P);
    let s = 0;
    for (let k = lo; k <= hi; k++) {
      s += D.pmf(k, P);
      if (s >= 0.5) return k;
    }
    return hi;
  }
  // continuous: bisection
  let [lo, hi] = D.support(P);
  // expand if needed
  for (let i = 0; i < 6; i++) {
    if (D.cdf(lo, P) > 0.5) lo -= (hi - lo);
    if (D.cdf(hi, P) < 0.5) hi += (hi - lo);
  }
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const c = D.cdf(m, P);
    if (c < 0.5) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

// ===== View / range computation =====
function combinedSupport() {
  const D1 = DISTS[state.primaryKey];
  const P1 = getParams(state.primaryKey);
  let [a, b] = D1.support(P1);
  if (state.compare) {
    const D2 = DISTS[state.secondaryKey];
    const P2 = getParams(state.secondaryKey);
    const [a2, b2] = D2.support(P2);
    a = Math.min(a, a2); b = Math.max(b, b2);
  }
  // handle standardization: z-score domain
  if (state.standardize && D1.kind === "continuous") {
    if (state.primaryKey === "normal") {
      a = -4; b = 4;
    } else if (state.primaryKey === "t") {
      a = -5; b = 5;
    }
  }
  // ensure non-degenerate
  if (b - a < 1e-3) { b = a + 1; }
  return [a, b];
}

function maxYForView(view) {
  let maxY = 0;
  const D1 = DISTS[state.primaryKey];
  const P1 = getParams(state.primaryKey);
  if (D1.kind === "discrete") {
    const [lo, hi] = D1.support(P1);
    for (let k = lo; k <= hi; k++) {
      const v = D1.pmf(k, P1);
      if (v > maxY) maxY = v;
    }
  } else {
    // sample 200 points
    const samples = 200;
    for (let i = 0; i <= samples; i++) {
      const x = view[0] + (view[1] - view[0]) * (i / samples);
      const xData = state.standardize ? destandardize(D1, P1, x) : x;
      const v = D1.pdf(xData, P1);
      if (v > maxY) maxY = v;
    }
  }
  if (state.compare) {
    const D2 = DISTS[state.secondaryKey];
    const P2 = getParams(state.secondaryKey);
    if (D2.kind === "discrete") {
      const [lo, hi] = D2.support(P2);
      for (let k = lo; k <= hi; k++) {
        const v = D2.pmf(k, P2);
        if (v > maxY) maxY = v;
      }
    } else {
      const samples = 200;
      for (let i = 0; i <= samples; i++) {
        const x = view[0] + (view[1] - view[0]) * (i / samples);
        const v = D2.pdf(x, P2);
        if (v > maxY) maxY = v;
      }
    }
  }
  if (maxY < 0.02) maxY = 0.02;
  return maxY * 1.18;
}

// standardization: z = (x - mu)/sigma. We display on z axis but evaluate at original.
function destandardize(D, P, z) {
  if (state.primaryKey === "normal") return P.mu + z * P.sigma;
  if (state.primaryKey === "t") return z; // t already centered, identity
  return z;
}

// ===== Canvas helpers =====
function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getLayout(canvas) {
  const rect = canvas.getBoundingClientRect();
  return {
    w: rect.width, h: rect.height,
    padL: 50, padR: 22, padT: 28, padB: 36,
  };
}

function makeMapper(layout, view, maxY) {
  const innerW = layout.w - layout.padL - layout.padR;
  const innerH = layout.h - layout.padT - layout.padB;
  const span = view[1] - view[0];
  return {
    x: (xv) => layout.padL + ((xv - view[0]) / span) * innerW,
    y: (yv) => layout.padT + (1 - yv / maxY) * innerH,
    yCdf: (yv) => layout.padT + (1 - yv) * innerH,
    span, innerW, innerH,
  };
}

// ===== Drawing =====
function drawAxes(ctx, layout, view, maxY, opts = {}) {
  const { padL, padR, padT, padB, w, h } = layout;
  const x0 = padL, x1 = w - padR;
  const y0 = h - padB, y1 = padT;

  // background — let body grid show through (translucent)
  ctx.fillStyle = "rgba(252, 248, 235, 0.55)";
  ctx.fillRect(x0, y1, x1 - x0, y0 - y1);

  // light grid horizontals
  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i <= 4; i++) {
    const y = y0 + (y1 - y0) * (i / 5);
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();

  // axes lines
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
  ctx.moveTo(x0, y0); ctx.lineTo(x0, y1);
  ctx.stroke();

  // y tick labels
  ctx.fillStyle = COLOR.muted;
  ctx.font = "700 10px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const yMaxLabel = opts.cdf ? 1 : maxY;
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (y1 - y0) * (i / 4);
    const v = (yMaxLabel * i) / 4;
    ctx.fillText(opts.cdf ? v.toFixed(2) : v.toFixed(3), x0 - 6, y);
  }

  // x ticks — adaptive nice numbers
  const span = view[1] - view[0];
  const nice = niceStep(span / 6);
  const start = Math.ceil(view[0] / nice) * nice;
  ctx.font = "700 10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = COLOR.muted;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1;
  for (let xv = start; xv <= view[1] + 1e-9; xv += nice) {
    const px = padL + ((xv - view[0]) / span) * (w - padL - padR);
    ctx.beginPath();
    ctx.moveTo(px, y0); ctx.lineTo(px, y0 + 4);
    ctx.stroke();
    let label;
    if (Math.abs(xv) < 1e-9) label = "0";
    else if (Math.abs(xv - Math.round(xv)) < 1e-9) label = String(Math.round(xv));
    else label = xv.toFixed(nice < 0.1 ? 2 : 1);
    ctx.fillText(label, px, y0 + 6);
  }

  // axis label
  ctx.fillStyle = COLOR.muted;
  ctx.font = "700 9px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText(opts.xlabel || "x", x1 - 4, y0 - 12);
  if (!opts.cdf) {
    ctx.save();
    ctx.translate(x0 - 36, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("확률 / 밀도", 0, 0);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(x0 - 36, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("F(x)", 0, 0);
    ctx.restore();
  }
}

function niceStep(s) {
  if (s <= 0) return 1;
  const exp = Math.floor(Math.log10(s));
  const f = s / Math.pow(10, exp);
  let nf;
  if (f < 1.5) nf = 1; else if (f < 3.5) nf = 2; else if (f < 7.5) nf = 5; else nf = 10;
  return nf * Math.pow(10, exp);
}

function drawDiscretePmf(ctx, layout, view, maxY, D, P, color, opts = {}) {
  const M = makeMapper(layout, view, maxY);
  const [lo, hi] = D.support(P);
  // bar width = pixel between consecutive integers (in current view)
  const px0 = M.x(0), px1 = M.x(1);
  const unit = Math.abs(px1 - px0);
  const barW = Math.max(1.2, unit * (opts.alt ? 0.46 : 0.78));
  const barOffset = opts.alt ? barW * 0.55 : 0;
  const y0 = layout.h - layout.padB;

  ctx.lineWidth = 1.2;
  for (let k = lo; k <= hi; k++) {
    const prob = D.pmf(k, P);
    if (prob < 1e-9) continue;
    const px = M.x(k) + barOffset;
    const py = M.y(prob);
    if (state.discreteAsBars) {
      ctx.fillStyle = color;
      ctx.fillRect(px - barW / 2, py, barW, y0 - py);
      ctx.strokeStyle = COLOR.barEdge;
      ctx.strokeRect(px - barW / 2, py, barW, y0 - py);
    } else {
      // sticks + dots
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, y0); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = COLOR.ink;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawContinuousPdf(ctx, layout, view, maxY, D, P, color, opts = {}) {
  const M = makeMapper(layout, view, maxY);
  const samples = 360;
  ctx.strokeStyle = color;
  ctx.lineWidth = opts.thin ? 2 : 2.6;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= samples; i++) {
    const x = view[0] + (view[1] - view[0]) * (i / samples);
    const xData = (D === DISTS[state.primaryKey] && state.standardize)
      ? destandardize(D, P, x) : x;
    let y;
    if (D.kind === "continuous") y = D.pdf(xData, P);
    else y = D.pmf(Math.round(xData), P); // shouldn't be hit normally
    if (!isFinite(y)) continue;
    const px = M.x(x);
    const py = M.y(y);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawCdf(ctx, layout, view, D, P, color, opts = {}) {
  const M = makeMapper(layout, view, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = opts.thin ? 1.6 : 2.2;
  ctx.setLineDash(opts.dashed ? [5, 4] : []);
  ctx.beginPath();
  if (D.kind === "discrete") {
    const [lo, hi] = D.support(P);
    let cum = 0;
    let prevPx = M.x(view[0]);
    let prevPy = layout.h - layout.padB;
    ctx.moveTo(prevPx, prevPy);
    for (let k = lo; k <= hi; k++) {
      const px = M.x(k);
      // horizontal to the step
      ctx.lineTo(px, M.yCdf(cum));
      cum += D.pmf(k, P);
      // vertical jump
      ctx.lineTo(px, M.yCdf(cum));
    }
    ctx.lineTo(M.x(view[1]), M.yCdf(Math.min(1, cum)));
  } else {
    const samples = 360;
    let started = false;
    for (let i = 0; i <= samples; i++) {
      const x = view[0] + (view[1] - view[0]) * (i / samples);
      const xData = (D === DISTS[state.primaryKey] && state.standardize)
        ? destandardize(D, P, x) : x;
      const c = D.cdf(xData, P);
      const px = M.x(x);
      const py = M.yCdf(clamp(c, 0, 1));
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMeanLine(ctx, layout, view, maxY, mean, color) {
  if (!isFinite(mean)) return;
  const M = makeMapper(layout, view, maxY);
  const px = M.x(mean);
  if (px < layout.padL - 2 || px > layout.w - layout.padR + 2) return;
  const y0 = layout.h - layout.padB;
  const y1 = layout.padT;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(px, y1);
  ctx.lineTo(px, y0);
  ctx.stroke();
  ctx.setLineDash([]);

  // label
  ctx.font = "800 10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const tag = `μ=${fmt(mean)}`;
  const tw = ctx.measureText(tag).width;
  const padW = 4, padH = 2;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(px - tw / 2 - padW, y1 - 14, tw + padW * 2, 14);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(px - tw / 2 - padW, y1 - 14, tw + padW * 2, 14);
  ctx.fillStyle = color;
  ctx.fillText(tag, px, y1 - 3);
}

// Reference normal curve when standardizing t-dist
function drawReferenceNormal(ctx, layout, view, maxY) {
  const M = makeMapper(layout, view, maxY);
  ctx.strokeStyle = COLOR.muted;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  let started = false;
  const samples = 240;
  for (let i = 0; i <= samples; i++) {
    const x = view[0] + (view[1] - view[0]) * (i / samples);
    const v = Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
    const px = M.x(x), py = M.y(v);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // label
  ctx.fillStyle = COLOR.muted;
  ctx.font = "700 10px D2Coding, monospace";
  ctx.textAlign = "left";
  const px = M.x(2.2), py = M.y(Math.exp(-0.5 * 2.2 * 2.2) / Math.sqrt(2 * Math.PI));
  ctx.fillText("N(0,1)", px + 4, py);
}

// ===== Render =====
function renderMain() {
  fitCanvas(canvasMain, ctxMain);
  const layout = getLayout(canvasMain);
  const view = combinedSupport();
  const maxY = maxYForView(view);

  // background blank rect (paper) — we keep grid via body
  ctxMain.clearRect(0, 0, layout.w, layout.h);

  drawAxes(ctxMain, layout, view, maxY, {
    xlabel: state.standardize ? "z" : "x",
  });

  const D1 = DISTS[state.primaryKey], P1 = getParams(state.primaryKey);

  // standardized t — show reference N(0,1)
  if (state.standardize && state.primaryKey === "t") {
    drawReferenceNormal(ctxMain, layout, view, maxY);
  }
  if (state.standardize && state.primaryKey === "normal") {
    // overlay reference standard normal lightly
    drawReferenceNormal(ctxMain, layout, view, maxY);
  }

  // primary
  if (D1.kind === "discrete") {
    drawDiscretePmf(ctxMain, layout, view, maxY, D1, P1, COLOR.barFill);
  } else {
    drawContinuousPdf(ctxMain, layout, view, maxY, D1, P1, COLOR.primaryCurve);
  }

  // secondary
  if (state.compare) {
    const D2 = DISTS[state.secondaryKey], P2 = getParams(state.secondaryKey);
    if (D2.kind === "discrete") {
      drawDiscretePmf(ctxMain, layout, view, maxY, D2, P2, COLOR.sage, { alt: true });
    } else {
      drawContinuousPdf(ctxMain, layout, view, maxY, D2, P2, COLOR.secondaryCurve, { thin: true });
    }
  }

  // mean line
  const mean = state.standardize && state.primaryKey === "normal" ? 0 : D1.mean(P1);
  drawMeanLine(ctxMain, layout, view, maxY, mean, COLOR.accent);

  // header label
  mainLabel.textContent = D1.kind === "discrete"
    ? `PMF · ${D1.name}` : `PDF · ${D1.name}`;
}

function renderCdf() {
  fitCanvas(canvasCdf, ctxCdf);
  const layout = getLayout(canvasCdf);
  const view = combinedSupport();
  ctxCdf.clearRect(0, 0, layout.w, layout.h);
  drawAxes(ctxCdf, layout, view, 1, { cdf: true, xlabel: state.standardize ? "z" : "x" });

  const D1 = DISTS[state.primaryKey], P1 = getParams(state.primaryKey);
  drawCdf(ctxCdf, layout, view, D1, P1, COLOR.cdf);

  if (state.compare) {
    const D2 = DISTS[state.secondaryKey], P2 = getParams(state.secondaryKey);
    drawCdf(ctxCdf, layout, view, D2, P2, COLOR.sage, { dashed: true, thin: true });
  }
}

// ===== KaTeX =====
let katexReady = false;
function safeRender(target, tex, displayMode) {
  if (!katexReady || typeof window.katex === "undefined") {
    target.textContent = tex; return;
  }
  try {
    target.innerHTML = window.katex.renderToString(tex, {
      throwOnError: false, displayMode: !!displayMode,
    });
  } catch (e) { target.textContent = tex; }
}

function renderFormulas() {
  if (!katexReady) return;
  const k = window.katex;
  const r = (tex, dm) => k.renderToString(tex, { throwOnError: false, displayMode: !!dm });

  const D = DISTS[state.primaryKey];
  const P = getParams(state.primaryKey);

  let html = "";
  // Currently selected
  html += `<h3>${D.name} — 정의</h3>`;
  html += `<div class="row">${r(D.formulaTex, true)}</div>`;
  html += `<div class="row">${r(D.meanTex + ", \\quad " + D.varTex, false)}</div>`;

  // Current numeric
  const m = D.mean(P), v = D.variance(P);
  let paramsTex = "";
  if (state.primaryKey === "binomial") paramsTex = `n=${Math.round(P.n)},\\ p=${P.p.toFixed(2)}`;
  else if (state.primaryKey === "normal") paramsTex = `\\mu=${fmt(P.mu)},\\ \\sigma=${fmt(P.sigma)}`;
  else if (state.primaryKey === "poisson") paramsTex = `\\lambda=${fmt(P.lambda)}`;
  else if (state.primaryKey === "uniform") paramsTex = `a=${fmt(P.a)},\\ b=${fmt(P.b)}`;
  else if (state.primaryKey === "exponential") paramsTex = `\\lambda=${fmt(P.lambda)}`;
  else if (state.primaryKey === "t") paramsTex = `\\nu=${Math.round(P.nu)}`;
  html += `<h3>현재 매개변수</h3>`;
  html += `<div class="row">${r(paramsTex + " \\;\\Rightarrow\\; E(X)=" + fmt(m) + ",\\ V(X)=" + fmt(v), false)}</div>`;

  // Compare
  if (state.compare) {
    const D2 = DISTS[state.secondaryKey];
    const P2 = getParams(state.secondaryKey);
    html += `<h3>비교 분포 — ${D2.name}</h3>`;
    html += `<div class="row">${r(D2.formulaTex, true)}</div>`;
    html += `<div class="row">${r(D2.meanTex + ", \\quad " + D2.varTex, false)}</div>`;
  }

  // Standardization
  if (state.standardize) {
    if (state.primaryKey === "normal") {
      html += `<h3>표준화 Z</h3>`;
      html += `<div class="row">${r("Z = \\dfrac{X - \\mu}{\\sigma} \\sim N(0, 1)", false)}</div>`;
    } else if (state.primaryKey === "t") {
      html += `<h3>정규수렴</h3>`;
      html += `<div class="row">${r("\\nu \\to \\infty \\Rightarrow t(\\nu) \\to N(0, 1)", false)}</div>`;
    }
  }

  formulaBlock.innerHTML = html;

  // live formula
  liveFormula.innerHTML = `<span style="color:var(--accent); font-weight:700">${D.name}</span> &nbsp; ${r(paramsTex, false)}`;
}

// ===== Stats panel =====
function updateStats() {
  const D = DISTS[state.primaryKey], P = getParams(state.primaryKey);
  const m = D.mean(P);
  const v = D.variance(P);
  const sd = isFinite(v) ? Math.sqrt(v) : NaN;
  const mode = D.mode(P);
  const med = findMedian(D, P);

  meanVal.textContent = fmt(m);
  varVal.textContent = isFinite(v) ? fmt(v) : (state.primaryKey === "t" && P.nu <= 2 ? "발산" : "—");
  sdVal.textContent = isFinite(sd) ? fmt(sd) : "—";
  if (state.primaryKey === "uniform") modeVal.textContent = "$[a, b]$ 균등";
  else if (isFinite(mode)) modeVal.textContent = fmt(mode);
  else modeVal.textContent = "—";
  medianVal.textContent = fmt(med);
}

// ===== Param sliders =====
function syncParamUi() {
  const D = DISTS[state.primaryKey];
  const P = getParams(state.primaryKey);
  const params = D.params;

  const groups = document.querySelectorAll("#paramArea .ea-control-group");
  // ensure visibility
  groups.forEach((g, i) => {
    g.style.display = i < params.length ? "" : "none";
  });

  if (params.length >= 1) {
    const p = params[0];
    param1Label.textContent = p.label;
    param1.min = String(p.min);
    param1.max = String(p.max);
    param1.step = String(p.step);
    param1.value = String(P[p.key]);
    param1.disabled = false;
    param1Val.textContent = p.format(P[p.key]);
  }
  if (params.length >= 2) {
    const p = params[1];
    param2Label.textContent = p.label;
    param2.min = String(p.min);
    param2.max = String(p.max);
    param2.step = String(p.step);
    param2.value = String(P[p.key]);
    param2.disabled = false;
    param2Val.textContent = p.format(P[p.key]);
  } else {
    param2Label.textContent = "(없음)";
    param2Val.textContent = "—";
    param2.disabled = true;
  }
}

function onParamSliderInput(idx) {
  const D = DISTS[state.primaryKey];
  if (idx >= D.params.length) return;
  const p = D.params[idx];
  const slider = idx === 0 ? param1 : param2;
  let v = parseFloat(slider.value);
  // for uniform: keep a < b
  if (state.primaryKey === "uniform") {
    const P = getParams("uniform");
    if (p.key === "a" && v >= P.b - 0.05) v = P.b - 0.05;
    if (p.key === "b" && v <= P.a + 0.05) v = P.a + 0.05;
    slider.value = String(v);
  }
  getParams(state.primaryKey)[p.key] = v;
  (idx === 0 ? param1Val : param2Val).textContent = p.format(v);
  saveState();
  markDirty();
}

param1.addEventListener("input", () => onParamSliderInput(0));
param2.addEventListener("input", () => onParamSliderInput(1));

// ===== Distribution buttons =====
function syncDistButtons() {
  document.querySelectorAll("#distGridPrimary .dist-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.dist === state.primaryKey);
  });
  document.querySelectorAll("#distGridSecondary .dist-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.dist2 === state.secondaryKey);
  });
}

document.querySelectorAll("#distGridPrimary .dist-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.primaryKey = btn.dataset.dist;
    // standardize mostly meaningful for normal/t — keep state but auto-disable for others
    if (state.standardize && state.primaryKey !== "normal" && state.primaryKey !== "t") {
      state.standardize = false; syncToggleVisuals();
    }
    syncDistButtons();
    syncParamUi();
    saveState();
    markDirty();
  });
});

document.querySelectorAll("#distGridSecondary .dist-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.secondaryKey = btn.dataset.dist2;
    syncDistButtons();
    saveState();
    markDirty();
  });
});

// ===== Toggles =====
function syncToggleVisuals() {
  compareToggle.classList.toggle("on", state.compare);
  compareToggle.textContent = `[C] 다중 비교: ${state.compare ? "ON" : "OFF"}`;
  secondarySection.style.display = state.compare ? "" : "none";

  stdToggle.classList.toggle("on", state.standardize);
  const stdDisabled = !(state.primaryKey === "normal" || state.primaryKey === "t");
  stdToggle.disabled = stdDisabled;
  stdToggle.style.opacity = stdDisabled ? "0.4" : "";
  stdToggle.title = stdDisabled ? "정규분포(또는 t분포)에서만 표준화/Z변환을 적용할 수 있습니다." : "";
  if (state.primaryKey === "t") {
    stdToggle.textContent = `[S] 정규수렴 비교: ${state.standardize ? "ON" : "OFF"}`;
  } else {
    stdToggle.textContent = `[S] 표준화 Z: ${state.standardize ? "ON" : "OFF"}`;
  }

  discreteToggle.classList.toggle("on", state.discreteAsBars);
  discreteToggle.classList.toggle("sage-on", state.discreteAsBars);
  discreteToggle.textContent = `[D] 이산: ${state.discreteAsBars ? "막대" : "스틱+점"}`;
}

compareToggle.addEventListener("click", () => {
  state.compare = !state.compare; syncToggleVisuals();
  saveState(); markDirty();
});
stdToggle.addEventListener("click", () => {
  if (!(state.primaryKey === "normal" || state.primaryKey === "t")) return;
  state.standardize = !state.standardize; syncToggleVisuals();
  saveState(); markDirty();
});
discreteToggle.addEventListener("click", () => {
  state.discreteAsBars = !state.discreteAsBars; syncToggleVisuals();
  saveState(); markDirty();
});

resetBtn.addEventListener("click", () => {
  state.primaryKey = "normal";
  state.secondaryKey = "binomial";
  state.compare = false;
  state.standardize = false;
  state.discreteAsBars = true;
  for (const key of DIST_KEYS) {
    const D = DISTS[key];
    const P = state.paramsByDist[key];
    for (const param of D.params) P[param.key] = param.default;
  }
  syncDistButtons(); syncParamUi(); syncToggleVisuals();
  saveState(); markDirty();
});

// ===== Keyboard =====
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  let handled = true;
  if (e.key >= "1" && e.key <= "6") {
    const idx = parseInt(e.key, 10) - 1;
    state.primaryKey = DIST_KEYS[idx];
    if (state.standardize && state.primaryKey !== "normal" && state.primaryKey !== "t") {
      state.standardize = false;
    }
    syncDistButtons(); syncParamUi(); syncToggleVisuals();
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const D = DISTS[state.primaryKey];
    if (D.params.length >= 1) {
      const p = D.params[0];
      const P = getParams(state.primaryKey);
      const delta = (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? p.step * 5 : p.step);
      let v = clamp(P[p.key] + delta, p.min, p.max);
      // round to step grid
      v = Math.round(v / p.step) * p.step;
      if (state.primaryKey === "uniform") {
        if (p.key === "a" && v >= P.b - 0.05) v = P.b - 0.05;
        if (p.key === "b" && v <= P.a + 0.05) v = P.a + 0.05;
      }
      P[p.key] = v;
      param1.value = String(v);
      param1Val.textContent = p.format(v);
    }
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    const D = DISTS[state.primaryKey];
    if (D.params.length >= 2) {
      const p = D.params[1];
      const P = getParams(state.primaryKey);
      const delta = (e.key === "ArrowDown" ? -1 : 1) * (e.shiftKey ? p.step * 5 : p.step);
      let v = clamp(P[p.key] + delta, p.min, p.max);
      v = Math.round(v / p.step) * p.step;
      if (state.primaryKey === "uniform") {
        if (p.key === "a" && v >= P.b - 0.05) v = P.b - 0.05;
        if (p.key === "b" && v <= P.a + 0.05) v = P.a + 0.05;
      }
      P[p.key] = v;
      param2.value = String(v);
      param2Val.textContent = p.format(v);
    }
  } else if (e.key === "c" || e.key === "C") {
    state.compare = !state.compare; syncToggleVisuals();
  } else if (e.key === "s" || e.key === "S") {
    if (state.primaryKey === "normal" || state.primaryKey === "t") {
      state.standardize = !state.standardize; syncToggleVisuals();
    }
  } else if (e.key === "d" || e.key === "D") {
    state.discreteAsBars = !state.discreteAsBars; syncToggleVisuals();
  } else if (e.key === "r" || e.key === "R") {
    resetBtn.click(); return; // resetBtn handles state
  } else {
    handled = false;
  }
  if (handled) {
    e.preventDefault();
    saveState(); markDirty();
  }
});

window.addEventListener("resize", markDirty);

// ===== rAF dirty pattern =====
let dirty = true;
function markDirty() { dirty = true; }
function loop() {
  if (dirty) {
    renderMain();
    renderCdf();
    updateStats();
    renderFormulas();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ===== Storage =====
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      primaryKey: state.primaryKey,
      secondaryKey: state.secondaryKey,
      compare: state.compare,
      standardize: state.standardize,
      discreteAsBars: state.discreteAsBars,
      paramsByDist: state.paramsByDist,
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s || typeof s !== "object") return;
    if (DIST_KEYS.includes(s.primaryKey)) state.primaryKey = s.primaryKey;
    if (DIST_KEYS.includes(s.secondaryKey)) state.secondaryKey = s.secondaryKey;
    if (typeof s.compare === "boolean") state.compare = s.compare;
    if (typeof s.standardize === "boolean") state.standardize = s.standardize;
    if (typeof s.discreteAsBars === "boolean") state.discreteAsBars = s.discreteAsBars;
    if (s.paramsByDist && typeof s.paramsByDist === "object") {
      for (const key of DIST_KEYS) {
        const saved = s.paramsByDist[key];
        if (saved && typeof saved === "object") {
          const D = DISTS[key];
          for (const param of D.params) {
            const v = saved[param.key];
            if (typeof v === "number" && isFinite(v)) {
              state.paramsByDist[key][param.key] = clamp(v, param.min, param.max);
            }
          }
        }
      }
    }
  } catch (_) {}
}

// ===== Bootstrap =====
function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true; markDirty(); return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true; clearInterval(t); markDirty();
    } else if (tries > 60) { clearInterval(t); markDirty(); }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    syncDistButtons(); syncParamUi(); syncToggleVisuals();
    ensureKatex();
  });
} else {
  syncDistButtons(); syncParamUi(); syncToggleVisuals();
  ensureKatex();
}

// initial sync (in case activate doesn't fire)
syncDistButtons(); syncParamUi(); syncToggleVisuals();
markDirty();
requestAnimationFrame(loop);
