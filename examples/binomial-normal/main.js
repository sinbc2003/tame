// 이항분포 → 정규분포 — n이 커지면 (Tier 1 .eduapp)
// Archetype B (Neo-Brutalist)
// 핵심: B(n,p) 막대 + N(np, np(1-p)) 곡선 동시 표시 → n 커지면 곡선과 일치 → 표준화로 N(0,1) 통일

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const nSlider = document.getElementById("n");
const pSlider = document.getElementById("p");
const nVal = document.getElementById("nVal");
const pVal = document.getElementById("pVal");

const muValEl = document.getElementById("muVal");
const varValEl = document.getElementById("varVal");
const sigValEl = document.getElementById("sigVal");
const diffValEl = document.getElementById("diffVal");

const stdToggle = document.getElementById("stdToggle");
const barsToggle = document.getElementById("barsToggle");
const curveToggle = document.getElementById("curveToggle");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");

const modePill = document.getElementById("modePill");
const formulaBlock = document.getElementById("formulaBlock");
const liveFormula = document.getElementById("liveFormula");
const inlineNP = document.getElementById("inlineNP");
const approxNote = document.getElementById("approxNote");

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

const N_MIN = 5;
const N_MAX = 500;

const state = {
  n: 30,
  p: 0.5,
  showBars: true,
  showCurve: true,
  // standardization animation: 0 = X 척도, 1 = Z 척도
  stdProgress: 0,
  stdTarget: 0,
  autoOn: false,
  autoStart: 0,
};

// ---------- math helpers ----------

// log gamma (Lanczos) — for binomial PMF with large n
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
  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  }
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

function logBinomCoeff(n, k) {
  return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
}

function binomialPMF(n, k, p) {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  const logP = logBinomCoeff(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(logP);
}

function normalPDF(x, mu, sigma) {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

// log-scale slider mapping: slider 0..1000 → n 5..500
function sliderToN(v) {
  const t = v / 1000;
  const ln = Math.log(N_MIN) + t * (Math.log(N_MAX) - Math.log(N_MIN));
  return Math.max(N_MIN, Math.min(N_MAX, Math.round(Math.exp(ln))));
}
function nToSlider(n) {
  const t = (Math.log(n) - Math.log(N_MIN)) / (Math.log(N_MAX) - Math.log(N_MIN));
  return Math.max(0, Math.min(1000, Math.round(t * 1000)));
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ---------- canvas / coords ----------

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  return {
    w: rect.width,
    h: rect.height,
    padL: 60,
    padR: 30,
    padT: 36,
    padB: 56,
  };
}

// X-axis: blends between X-scale [xMinX, xMaxX] and Z-scale [-4, 4] depending on stdProgress
function getViewRange(n, p) {
  const mu = n * p;
  const sigma = Math.sqrt(n * p * (1 - p));
  // X domain: extend ±4σ around μ but clip to [0, n]
  let xMin = Math.max(0, mu - 4 * sigma);
  let xMax = Math.min(n, mu + 4 * sigma);
  // ensure visible width
  if (xMax - xMin < 4) {
    xMin = Math.max(0, mu - 2);
    xMax = Math.min(n, mu + 2);
  }
  // Z domain
  const zMin = -4, zMax = 4;
  // Blend
  const t = state.stdProgress;
  // In Z space, every X coord maps to (X - mu) / sigma. To draw same visual axis blending,
  // we map data x via blendedTransform.
  return { xMin, xMax, zMin, zMax, mu, sigma, t };
}

// Map a data X (raw integer or continuous) to canvas pixel
function mapX(xRaw, layout, view) {
  const { padL, padR, w } = layout;
  const inner = w - padL - padR;
  // Compute X-scale position
  const xPos = (xRaw - view.xMin) / (view.xMax - view.xMin);
  // Compute Z-scale position
  const z = view.sigma > 0 ? (xRaw - view.mu) / view.sigma : 0;
  const zPos = (z - view.zMin) / (view.zMax - view.zMin);
  // Blend
  const pos = xPos * (1 - view.t) + zPos * view.t;
  return padL + pos * inner;
}

// Inverse for tick generation: given a "normalized position" in [0,1] of axis,
// what raw data X does it represent (under blended axis)?
// We just need to draw ticks from each scale, fading by t.

function mapY(prob, layout, maxY) {
  const { padT, padB, h } = layout;
  const innerH = h - padT - padB;
  return padT + innerH * (1 - prob / maxY);
}

// ---------- drawing ----------

function clearBg(layout) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.w, layout.h);
}

function drawAxes(layout, view, maxY) {
  const { padL, padR, padT, padB, w, h } = layout;
  const x0 = padL, x1 = w - padR;
  const y0 = h - padB, y1 = padT;

  // grid (light)
  ctx.strokeStyle = COLOR.paper2;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (y1 - y0) * (i / 4);
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.stroke();

  // y axis line
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1);
  ctx.stroke();

  // y tick labels
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (y1 - y0) * (i / 4);
    const v = (maxY * i) / 4;
    ctx.fillText(v.toFixed(3), x0 - 8, y);
  }
  // y-axis title
  ctx.save();
  ctx.translate(x0 - 44, (y0 + y1) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.font = "800 11px D2Coding, monospace";
  ctx.fillText("확률 / 밀도", 0, 0);
  ctx.restore();

  // x axis line (thick brutalist)
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.stroke();

  // x ticks: show both X-scale ticks (fade out as t→1) and Z-scale ticks (fade in)
  drawXTicks(layout, view, y0);
}

function drawXTicks(layout, view, y0) {
  const { mu, sigma, t } = view;
  const aX = 1 - t;
  const aZ = t;

  ctx.font = "700 11px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "center";

  // X-scale ticks (integers near mu range) — fade out
  if (aX > 0.02) {
    const span = view.xMax - view.xMin;
    const stepRaw = span / 8;
    const niceSteps = [1, 2, 5, 10, 20, 50, 100];
    let step = niceSteps[0];
    for (const s of niceSteps) if (s <= stepRaw * 1.5) step = s;
    const start = Math.ceil(view.xMin / step) * step;
    for (let xv = start; xv <= view.xMax + 1e-9; xv += step) {
      const px = mapX(xv, layout, view);
      ctx.strokeStyle = COLOR.ink;
      ctx.globalAlpha = aX * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, y0);
      ctx.lineTo(px, y0 + 6);
      ctx.stroke();
      ctx.fillStyle = COLOR.ink;
      ctx.globalAlpha = aX;
      ctx.fillText(String(Math.round(xv)), px, y0 + 8);
    }
  }
  ctx.globalAlpha = 1;

  // Z-scale ticks (-4..4 by 1) — fade in
  if (aZ > 0.02) {
    for (let z = -4; z <= 4; z++) {
      const xv = mu + z * sigma; // raw X equivalent of this z
      const px = mapX(xv, layout, view);
      ctx.strokeStyle = COLOR.ink;
      ctx.globalAlpha = aZ * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, y0 + 18);
      ctx.lineTo(px, y0 + 24);
      ctx.stroke();
      ctx.fillStyle = COLOR.hot;
      ctx.globalAlpha = aZ;
      ctx.fillText(z >= 0 ? `+${z}` : String(z), px, y0 + 26);
    }
  }
  ctx.globalAlpha = 1;

  // axis labels
  ctx.font = "800 12px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillStyle = COLOR.ink;
  ctx.globalAlpha = aX;
  ctx.fillText("X (성공 횟수)", layout.w - layout.padR, y0 + 22);
  ctx.fillStyle = COLOR.hot;
  ctx.globalAlpha = aZ;
  ctx.fillText("Z = (X − μ) / σ", layout.w - layout.padR, y0 + 38);
  ctx.globalAlpha = 1;
}

function drawBars(layout, view, n, p, maxY) {
  if (!state.showBars) return 0;
  const { padT, padB, h } = layout;
  const y0 = h - padB;

  // Width per bar in current view: spacing between consecutive integer k positions
  let prevPx = mapX(0, layout, view);
  let unitWidth = Math.abs(mapX(1, layout, view) - prevPx);

  // determine which k to draw (those visible)
  let kMin = 0, kMax = n;
  if (view.t < 1) {
    kMin = Math.max(0, Math.floor(view.xMin));
    kMax = Math.min(n, Math.ceil(view.xMax));
  }

  // Group bars when n is large to reduce visual clutter.
  // group size scales so that ~100 bars max are drawn.
  const visibleCount = kMax - kMin + 1;
  const groupSize = visibleCount > 100 ? Math.ceil(visibleCount / 80) : 1;
  let barW = Math.max(1, unitWidth * groupSize * 0.86);

  let maxBarErr = 0;
  const sigma = view.sigma, mu = view.mu;

  for (let kStart = kMin; kStart <= kMax; kStart += groupSize) {
    const kEnd = Math.min(kMax, kStart + groupSize - 1);
    let prob = 0;
    for (let k = kStart; k <= kEnd; k++) prob += binomialPMF(n, k, p);
    // height represents per-unit density to keep comparable with normal curve
    const probPerUnit = prob / groupSize;
    if (probPerUnit < 1e-14) continue;
    const kCenter = (kStart + kEnd) / 2;
    const px = mapX(kCenter, layout, view);
    const py = mapY(probPerUnit, layout, maxY);

    const left = px - barW / 2;
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(left - 1.5, py - 1.5, barW + 3, y0 - py + 1.5);
    ctx.fillStyle = COLOR.mustard;
    ctx.fillRect(left, py, barW, y0 - py);

    if (sigma > 0 && groupSize === 1) {
      const dens = normalPDF(kCenter, mu, sigma);
      const err = Math.abs(probPerUnit - dens);
      if (err > maxBarErr) maxBarErr = err;
    }
  }
  return maxBarErr;
}

function drawNormalCurve(layout, view, n, p, maxY) {
  if (!state.showCurve) return;
  const { padL, padR, padT, padB, w, h } = layout;
  const x0 = padL, x1 = w - padR;
  const y0 = h - padB;
  const mu = view.mu, sigma = view.sigma;
  if (sigma <= 0) return;

  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  let started = false;
  const samples = 240;
  for (let i = 0; i <= samples; i++) {
    const px = x0 + (x1 - x0) * (i / samples);
    // recover raw X from blended pixel position via inverse:
    // pos = (px - x0) / inner = xPos*(1-t) + zPos*t
    // xPos = (xRaw - xMin)/(xMax-xMin), zPos = ((xRaw-mu)/sigma - zMin)/(zMax-zMin)
    // Solve for xRaw:
    const inner = w - padL - padR;
    const pos = (px - x0) / inner;
    const t = view.t;
    // xPos * (xMax - xMin) + xMin = xRaw
    // Combined: pos = (xRaw - xMin)/(xMax-xMin)*(1-t) + ((xRaw-mu)/sigma - zMin)/(zMax-zMin) * t
    // Let A = (1-t)/(xMax-xMin), B = t/(sigma * (zMax-zMin))
    // pos = A*(xRaw - xMin) + B*(xRaw - mu) - B*sigma*zMin
    // pos = xRaw*(A+B) - A*xMin - B*mu - B*sigma*zMin
    // xRaw = (pos + A*xMin + B*mu + B*sigma*zMin) / (A+B)
    const A = (1 - t) / (view.xMax - view.xMin);
    const B = t / (sigma * (view.zMax - view.zMin));
    const denom = A + B;
    if (denom === 0) continue;
    const xRaw = (pos + A * view.xMin + B * view.mu + B * sigma * view.zMin) / denom;
    const dens = normalPDF(xRaw, mu, sigma);
    const py = mapY(dens, layout, maxY);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // mu vertical line
  const muPx = mapX(mu, layout, view);
  ctx.strokeStyle = COLOR.hot;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(muPx, padT);
  ctx.lineTo(muPx, y0);
  ctx.stroke();
  ctx.setLineDash([]);

  // mu label tag
  ctx.font = "800 11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const tag = view.t > 0.5 ? "Z = 0" : `μ = ${fmt(mu)}`;
  const tw = ctx.measureText(tag).width;
  const padW = 6, padH = 3;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(muPx - tw / 2 - padW, padT - 16, tw + padW * 2, 16);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(muPx - tw / 2 - padW, padT - 16, tw + padW * 2, 16);
  ctx.fillStyle = COLOR.hot;
  ctx.fillText(tag, muPx, padT - 4);

  // ±σ markers
  if (sigma > 0) {
    for (const s of [-1, 1]) {
      const xv = mu + s * sigma;
      const px = mapX(xv, layout, view);
      ctx.strokeStyle = COLOR.sage;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, padT + 20);
      ctx.lineTo(px, y0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLOR.sage;
      ctx.font = "700 10px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.fillText(s > 0 ? "+σ" : "−σ", px, padT + 14);
    }
  }
}

function drawTitle(layout, n, p) {
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 13px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.globalAlpha = 0.85;
  const txt = `B(n=${n}, p=${p.toFixed(2)})  vs  N(np, np(1−p))`;
  ctx.fillText(txt, layout.padL, 8);
  ctx.globalAlpha = 1;
}

// ---------- formatting ----------

function fmt(n) {
  if (Math.abs(n) >= 100) return n.toFixed(1);
  if (Math.abs(n - Math.round(n)) < 0.05) return String(Math.round(n));
  return n.toFixed(2);
}

// ---------- KaTeX rendering ----------

let katexReady = false;

function safeRender(target, tex, displayMode) {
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

function renderFormulas() {
  if (!katexReady) return;
  const k = window.katex;
  const r = (tex, dm) => k.renderToString(tex, { throwOnError: false, displayMode: !!dm });

  formulaBlock.innerHTML =
    `<div style="margin-bottom:6px; font-weight:700">이항분포 PMF</div>` +
    `<div>${r("P(X = k) = \\binom{n}{k} p^{k} (1-p)^{n-k}", true)}</div>` +
    `<div style="margin-top:8px">${r("\\binom{n}{k} = \\dfrac{n!}{k!(n-k)!}", true)}</div>` +
    `<div style="margin-top:8px; font-weight:700">이항: 평균 · 분산</div>` +
    `<div style="margin-top:4px">${r("E(X) = np, \\quad V(X) = np(1-p)", false)}</div>` +
    `<div style="margin-top:8px; font-weight:700">정규분포 PDF</div>` +
    `<div>${r("f(x) = \\dfrac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^{2}}{2\\sigma^{2}}}", true)}</div>` +
    `<div style="margin-top:8px; font-weight:700">표준화</div>` +
    `<div style="margin-top:4px">${r("Z = \\dfrac{X - \\mu}{\\sigma}", false)}</div>` +
    `<div style="margin-top:6px">${r("\\phi(z) = \\dfrac{1}{\\sqrt{2\\pi}} e^{-z^{2}/2}", true)}</div>` +
    `<div style="margin-top:8px; font-weight:700">정규근사 (CLT)</div>` +
    `<div style="margin-top:4px; line-height:1.6">${r("np \\ge 5,\\ n(1-p) \\ge 5", false)}` +
    ` &nbsp;⇒&nbsp; ${r("B(n,p) \\approx N(np, np(1-p))", false)}</div>`;

  renderLiveFormula();
}

function renderLiveFormula() {
  if (!katexReady) return;
  const { n, p } = state;
  const mu = n * p;
  const sigma2 = n * p * (1 - p);
  const sigma = Math.sqrt(sigma2);
  const k = window.katex;
  const r = (tex, dm) => k.renderToString(tex, { throwOnError: false, displayMode: !!dm });

  liveFormula.innerHTML =
    `<div style="display:flex; flex-direction:column; gap:4px">` +
      `<div>${r(`X \\sim B(${n},\\ ${p.toFixed(2)})`, false)} &nbsp; → &nbsp; ${r(`N(${fmt(mu)},\\ ${fmt(sigma2)})`, false)}</div>` +
      `<div style="margin-top:2px">${r(`\\mu = np = ${fmt(mu)}, \\quad \\sigma = \\sqrt{np(1-p)} = ${fmt(sigma)}`, false)}</div>` +
    `</div>`;

  inlineNP.innerHTML =
    `n = <b>${n}</b><br/>` +
    `p = <b>${p.toFixed(2)}</b><br/>` +
    `np = <b>${fmt(mu)}</b><br/>` +
    `n(1−p) = <b>${fmt(n * (1 - p))}</b>`;
}

// ---------- main render ----------

function render() {
  fitCanvas();
  const layout = getLayout();
  clearBg(layout);

  const view = getViewRange(state.n, state.p);

  // Determine maxY for current chart:
  // X-scale: max of binomial PMF or peak of normal density
  // Z-scale: peak of phi(0) = 1/sqrt(2π) ≈ 0.399
  const { mu, sigma } = view;
  const peakBin = binomialPMF(state.n, Math.round(mu), state.p);
  const peakNormX = sigma > 0 ? 1 / (sigma * Math.sqrt(2 * Math.PI)) : 0;
  // In Z (t=1), bars represent prob mass; their heights stay the same in y axis. But normal is plotted using x raw → z, so peak of pdf in raw stays peakNormX. We keep maxY consistent with peakBin.
  let maxY = Math.max(peakBin, peakNormX) * 1.18;
  if (maxY < 0.02) maxY = 0.02;

  drawAxes(layout, view, maxY);
  drawTitle(layout, state.n, state.p);

  const maxErr = drawBars(layout, view, state.n, state.p, maxY);
  drawNormalCurve(layout, view, state.n, state.p, maxY);

  // status updates
  updateStats(maxErr);
}

function updateStats(maxBarErr) {
  const { n, p } = state;
  const mu = n * p;
  const sigma2 = n * p * (1 - p);
  const sigma = Math.sqrt(sigma2);
  muValEl.textContent = state.stdProgress > 0.5 ? "0" : fmt(mu);
  varValEl.textContent = state.stdProgress > 0.5 ? "1" : fmt(sigma2);
  sigValEl.textContent = state.stdProgress > 0.5 ? "1" : fmt(sigma);
  diffValEl.textContent = (state.showBars && state.showCurve)
    ? maxBarErr.toFixed(4)
    : "—";

  // approx note
  const np = n * p, n1p = n * (1 - p);
  const ok = np >= 5 && n1p >= 5;
  approxNote.textContent = ok
    ? `✓ 정규근사 OK · np = ${fmt(np)} ≥ 5, n(1−p) = ${fmt(n1p)} ≥ 5`
    : `⚠ 정규근사 조건 불만족 · np = ${fmt(np)}, n(1−p) = ${fmt(n1p)} (둘 다 ≥ 5 필요)`;
  approxNote.classList.toggle("ok", ok);
  approxNote.classList.toggle("bad", !ok);

  modePill.textContent = state.stdProgress > 0.5 ? "Z 척도" : "X 척도";
  modePill.classList.toggle("std-on", state.stdProgress > 0.5);

  renderLiveFormula();
}

// ---------- rAF dirty pattern ----------

let dirty = true;
function markDirty() { dirty = true; }

function loop(ts) {
  // animate stdProgress toward stdTarget
  if (state.stdProgress !== state.stdTarget) {
    const speed = 0.08; // per frame
    if (state.stdProgress < state.stdTarget) {
      state.stdProgress = Math.min(state.stdTarget, state.stdProgress + speed);
    } else {
      state.stdProgress = Math.max(state.stdTarget, state.stdProgress - speed);
    }
    markDirty();
  }

  // animate auto-play of n
  if (state.autoOn) {
    if (!state.autoStart) state.autoStart = ts;
    const elapsed = (ts - state.autoStart) / 1000;
    // 0..6초에 걸쳐 n: 10 → 200
    const tt = Math.min(1, elapsed / 6);
    const newN = Math.round(10 + (200 - 10) * tt);
    if (newN !== state.n) {
      state.n = newN;
      syncSliders();
      markDirty();
    }
    if (tt >= 1) {
      stopAuto();
    }
  }

  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- input handling ----------

function syncSliders() {
  nSlider.value = String(nToSlider(state.n));
  pSlider.value = String(Math.round(state.p * 100));
  nVal.textContent = String(state.n);
  pVal.textContent = state.p.toFixed(2);
}

function refreshAll() {
  syncSliders();
  saveState();
  markDirty();
}

nSlider.addEventListener("input", () => {
  state.n = sliderToN(parseInt(nSlider.value, 10));
  refreshAll();
});
pSlider.addEventListener("input", () => {
  state.p = parseInt(pSlider.value, 10) / 100;
  refreshAll();
});

document.querySelectorAll("[data-pjump]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.p = parseFloat(btn.dataset.pjump);
    refreshAll();
  });
});

stdToggle.addEventListener("click", () => {
  state.stdTarget = state.stdTarget > 0.5 ? 0 : 1;
  stdToggle.classList.toggle("on", state.stdTarget > 0.5);
  stdToggle.textContent = `표준화 Z: ${state.stdTarget > 0.5 ? "ON" : "OFF"}`;
  saveState();
  markDirty();
});

barsToggle.addEventListener("click", () => {
  state.showBars = !state.showBars;
  barsToggle.classList.toggle("on", state.showBars);
  barsToggle.textContent = `이항 막대: ${state.showBars ? "ON" : "OFF"}`;
  saveState();
  markDirty();
});

curveToggle.addEventListener("click", () => {
  state.showCurve = !state.showCurve;
  curveToggle.classList.toggle("on", state.showCurve);
  curveToggle.textContent = `정규 곡선: ${state.showCurve ? "ON" : "OFF"}`;
  saveState();
  markDirty();
});

function startAuto() {
  state.autoOn = true;
  state.autoStart = 0;
  state.n = 10;
  syncSliders();
  autoBtn.textContent = "■ 정지";
  autoBtn.classList.add("active");
  markDirty();
}

function stopAuto() {
  state.autoOn = false;
  state.autoStart = 0;
  autoBtn.textContent = "▶ 자동 재생 (T)";
  autoBtn.classList.remove("active");
}

function toggleAuto() {
  if (state.autoOn) stopAuto();
  else startAuto();
}

autoBtn.addEventListener("click", toggleAuto);

resetBtn.addEventListener("click", () => {
  stopAuto();
  state.n = 30;
  state.p = 0.5;
  state.stdTarget = 0;
  state.showBars = true;
  state.showCurve = true;
  syncToggleVisuals();
  refreshAll();
});

function syncToggleVisuals() {
  stdToggle.classList.toggle("on", state.stdTarget > 0.5);
  stdToggle.textContent = `표준화 Z: ${state.stdTarget > 0.5 ? "ON" : "OFF"}`;
  barsToggle.classList.toggle("on", state.showBars);
  barsToggle.textContent = `이항 막대: ${state.showBars ? "ON" : "OFF"}`;
  curveToggle.classList.toggle("on", state.showCurve);
  curveToggle.textContent = `정규 곡선: ${state.showCurve ? "ON" : "OFF"}`;
}

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  let handled = true;
  if (e.key === "ArrowLeft") {
    state.p = clamp(Math.round((state.p - 0.01) * 100) / 100, 0.05, 0.95);
  } else if (e.key === "ArrowRight") {
    state.p = clamp(Math.round((state.p + 0.01) * 100) / 100, 0.05, 0.95);
  } else if (e.key === "ArrowUp") {
    if (e.shiftKey) state.n = clamp(state.n + 25, N_MIN, N_MAX);
    else state.n = clamp(state.n + 1, N_MIN, N_MAX);
  } else if (e.key === "ArrowDown") {
    if (e.shiftKey) state.n = clamp(state.n - 25, N_MIN, N_MAX);
    else state.n = clamp(state.n - 1, N_MIN, N_MAX);
  } else if (e.code === "Space") {
    state.stdTarget = state.stdTarget > 0.5 ? 0 : 1;
    syncToggleVisuals();
  } else if (e.key === "t" || e.key === "T") {
    toggleAuto();
  } else if (e.key === "r" || e.key === "R") {
    stopAuto();
    state.n = 30; state.p = 0.5; state.stdTarget = 0;
    state.showBars = true; state.showCurve = true;
    syncToggleVisuals();
  } else {
    handled = false;
  }
  if (handled) {
    e.preventDefault();
    refreshAll();
  }
});

window.addEventListener("resize", markDirty);

// ---------- storage ----------

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      n: state.n,
      p: state.p,
      showBars: state.showBars,
      showCurve: state.showCurve,
      stdTarget: state.stdTarget,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.n === "number") state.n = clamp(Math.round(s.n), N_MIN, N_MAX);
      if (typeof s.p === "number") state.p = clamp(s.p, 0.05, 0.95);
      if (typeof s.showBars === "boolean") state.showBars = s.showBars;
      if (typeof s.showCurve === "boolean") state.showCurve = s.showCurve;
      if (typeof s.stdTarget === "number") {
        state.stdTarget = s.stdTarget > 0.5 ? 1 : 0;
        state.stdProgress = state.stdTarget;
      }
    }
  } catch (_) {}
}

// ---------- bootstrap ----------

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderFormulas();
    markDirty();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      renderFormulas();
      markDirty();
    } else if (tries > 60) {
      clearInterval(t);
      markDirty();
    }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    syncToggleVisuals();
    syncSliders();
    ensureKatex();
  });
} else {
  syncToggleVisuals();
  syncSliders();
  ensureKatex();
}

// initial
syncSliders();
markDirty();
requestAnimationFrame(loop);
