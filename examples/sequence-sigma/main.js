// 등차·등비수열과 시그마 — Tier 1 .eduapp (Archetype B Brutalist)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("aSlider");
const dSlider = document.getElementById("dSlider");
const rSlider = document.getElementById("rSlider");
const nSlider = document.getElementById("nSlider");
const aVal = document.getElementById("aVal");
const dVal = document.getElementById("dVal");
const rVal = document.getElementById("rVal");
const nVal = document.getElementById("nVal");
const aLbl = document.getElementById("aLbl");
const dGroup = document.getElementById("dGroup");
const rGroup = document.getElementById("rGroup");
const modeTabs = document.getElementById("modeTabs");
const modePill = document.getElementById("modePill");
const sumToggle = document.getElementById("sumToggle");
const sigmaExpandToggle = document.getElementById("sigmaExpandToggle");
const gaussPlayBtn = document.getElementById("gaussPlay");
const currentFormulaEl = document.getElementById("currentFormula");
const currentSumFormulaEl = document.getElementById("currentSumFormula");
const substitutedEl = document.getElementById("substituted");
const sumKEl = document.getElementById("sumK");
const sumK2El = document.getElementById("sumK2");
const statusGeneral = document.getElementById("statusGeneral");
const statusSum = document.getElementById("statusSum");
const statusN = document.getElementById("statusN");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
};

const MODE = { ARITH: 0, GEOM: 1, SIGMA: 2 };
const MODE_LABEL = ["등차수열", "등비수열", "시그마 (합)"];

let state = {
  mode: MODE.ARITH,
  a: 1,
  d: 2,
  r: 2,
  n: 10,
  showSum: true,
  sigmaExpanded: false,
};

let dirty = true;
let gauss = {
  playing: false,
  startedAt: 0,
  duration: 10000,
  pairIdx: 0,
};

function markDirty() { dirty = true; }

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// --- Sequence math ---
function arithTerm(a, d, k) { return a + (k - 1) * d; }
function arithSum(a, d, n) {
  const an = arithTerm(a, d, n);
  return n * (a + an) / 2;
}
function geomTerm(a, r, k) { return a * Math.pow(r, k - 1); }
function geomSum(a, r, n) {
  if (Math.abs(r - 1) < 1e-9) return a * n;
  return a * (Math.pow(r, n) - 1) / (r - 1);
}

function currentTerms() {
  const N = state.n;
  const arr = new Array(N);
  for (let k = 1; k <= N; k++) {
    if (state.mode === MODE.ARITH) arr[k - 1] = arithTerm(state.a, state.d, k);
    else if (state.mode === MODE.GEOM) arr[k - 1] = geomTerm(state.a, state.r, k);
    else arr[k - 1] = k; // sigma mode default = sum of k
  }
  return arr;
}

function currentSum() {
  const N = state.n;
  if (state.mode === MODE.ARITH) return arithSum(state.a, state.d, N);
  if (state.mode === MODE.GEOM) return geomSum(state.a, state.r, N);
  return N * (N + 1) / 2;
}

// --- Drawing ---
function clearCanvas(w, h) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, w, h);
}

function drawAxesAndGrid(plot) {
  const { x0, y0, w, h, xMin, xMax, yMin, yMax } = plot;
  // background grid
  ctx.strokeStyle = "rgba(26,26,26,0.08)";
  ctx.lineWidth = 1;
  const xStep = niceStep(xMax - xMin);
  for (let gx = Math.ceil(xMin / xStep) * xStep; gx <= xMax; gx += xStep) {
    const px = mapX(gx, plot);
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + h); ctx.stroke();
  }
  const yStep = niceStep(yMax - yMin);
  for (let gy = Math.ceil(yMin / yStep) * yStep; gy <= yMax; gy += yStep) {
    const py = mapY(gy, plot);
    ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 + w, py); ctx.stroke();
  }
  // axes (zero lines)
  ctx.strokeStyle = COLOR.soft;
  ctx.lineWidth = 2;
  if (yMin <= 0 && yMax >= 0) {
    const py = mapY(0, plot);
    ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 + w, py); ctx.stroke();
  }
  if (xMin <= 0 && xMax >= 0) {
    const px = mapX(0, plot);
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + h); ctx.stroke();
  }
  // border
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, w, h);
}

function niceStep(span) {
  if (span <= 0) return 1;
  const rough = span / 10;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  let nice = 1;
  if (norm < 1.5) nice = 1;
  else if (norm < 3) nice = 2;
  else if (norm < 7) nice = 5;
  else nice = 10;
  return nice * mag;
}

function mapX(x, plot) {
  return plot.x0 + ((x - plot.xMin) / (plot.xMax - plot.xMin)) * plot.w;
}
function mapY(y, plot) {
  return plot.y0 + plot.h - ((y - plot.yMin) / (plot.yMax - plot.yMin)) * plot.h;
}

function drawTickLabel(text, px, py, color, align, baseline) {
  ctx.fillStyle = color || COLOR.ink;
  ctx.font = "600 11px D2Coding, monospace";
  ctx.textAlign = align || "center";
  ctx.textBaseline = baseline || "top";
  ctx.fillText(text, px, py);
}

function buildPlot(w, h, terms) {
  const padL = 56, padR = 24, padT = 24, padB = 40;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const N = state.n;
  const xMin = 0;
  const xMax = N + 1;
  let yMinData = 0, yMaxData = 0;
  for (let i = 0; i < terms.length; i++) {
    yMinData = Math.min(yMinData, terms[i]);
    yMaxData = Math.max(yMaxData, terms[i]);
  }
  if (state.showSum) {
    let s = 0;
    for (let i = 0; i < terms.length; i++) {
      s += terms[i];
      yMinData = Math.min(yMinData, s);
      yMaxData = Math.max(yMaxData, s);
    }
  }
  if (yMaxData === yMinData) { yMaxData += 1; yMinData -= 1; }
  const yPad = (yMaxData - yMinData) * 0.15 + 1;
  const yMin = yMinData - yPad;
  const yMax = yMaxData + yPad;
  return { x0: padL, y0: padT, w: plotW, h: plotH, xMin, xMax, yMin, yMax };
}

function drawAxisLabels(plot) {
  // x ticks at 1, ..., N (limited density)
  const N = state.n;
  const step = N > 20 ? 5 : N > 10 ? 2 : 1;
  for (let k = 1; k <= N; k++) {
    if (k !== 1 && k !== N && k % step !== 0) continue;
    const px = mapX(k, plot);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, plot.y0 + plot.h);
    ctx.lineTo(px, plot.y0 + plot.h + 4);
    ctx.stroke();
    drawTickLabel(String(k), px, plot.y0 + plot.h + 6, COLOR.ink, "center", "top");
  }
  // x axis title
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("n", plot.x0 + plot.w - 4, plot.y0 + plot.h + 28);

  // y ticks
  const yStep = niceStep(plot.yMax - plot.yMin);
  for (let gy = Math.ceil(plot.yMin / yStep) * yStep; gy <= plot.yMax; gy += yStep) {
    const py = mapY(gy, plot);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(plot.x0 - 4, py); ctx.lineTo(plot.x0, py);
    ctx.stroke();
    const txt = formatNumber(gy);
    drawTickLabel(txt, plot.x0 - 6, py, COLOR.ink, "right", "middle");
  }
}

function formatNumber(v) {
  if (!isFinite(v)) return "—";
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
  return v.toFixed(2);
}

function drawSumBars(plot, terms) {
  if (!state.showSum) return;
  let s = 0;
  for (let i = 0; i < terms.length; i++) {
    const k = i + 1;
    s += terms[i];
    const cx = mapX(k, plot);
    const barW = Math.max(4, plot.w / (state.n + 1) * 0.55);
    const yTop = mapY(Math.max(0, s), plot);
    const yBase = mapY(Math.min(0, s), plot);
    const yZero = mapY(0, plot);
    // bar from 0 to s
    const top = Math.min(yTop, yZero);
    const bottom = Math.max(yBase, yZero);
    ctx.fillStyle = "rgba(199,93,44,0.35)";
    ctx.strokeStyle = COLOR.hot;
    ctx.lineWidth = 2;
    ctx.fillRect(cx - barW / 2, top, barW, bottom - top);
    ctx.strokeRect(cx - barW / 2, top, barW, bottom - top);
  }
}

function drawTermPoints(plot, terms) {
  // connecting line (light)
  ctx.strokeStyle = COLOR.soft;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  for (let i = 0; i < terms.length; i++) {
    const px = mapX(i + 1, plot);
    const py = mapY(terms[i], plot);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // points
  for (let i = 0; i < terms.length; i++) {
    const px = mapX(i + 1, plot);
    const py = mapY(terms[i], plot);
    ctx.fillStyle = COLOR.mustard;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2.5;
    const r = 6;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // last point label
  if (terms.length > 0) {
    const last = terms.length - 1;
    const px = mapX(last + 1, plot);
    const py = mapY(terms[last], plot);
    const txt = `a_${last+1} = ${formatNumber(terms[last])}`;
    ctx.fillStyle = COLOR.paper;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.font = "700 12px D2Coding, monospace";
    const w = ctx.measureText(txt).width + 12;
    const h = 22;
    const bx = Math.min(plot.x0 + plot.w - w - 4, px + 8);
    const by = Math.max(plot.y0 + 4, py - h - 6);
    ctx.fillRect(bx, by, w, h);
    ctx.strokeRect(bx, by, w, h);
    ctx.fillStyle = COLOR.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(txt, bx + 6, by + h / 2);
  }
}

// --- Sigma mode special: bars from 1 to n with k or k^2 values ---
function renderSigma(w, h) {
  // For sigma mode show 1+2+...+n with bars and total sum on top
  const terms = currentTerms();
  const plot = buildPlot(w, h, terms);
  drawAxesAndGrid(plot);
  drawAxisLabels(plot);
  drawSumBars(plot, terms);
  drawTermPoints(plot, terms);

  // Big sigma symbol overlay
  const total = currentSum();
  const overlay = state.sigmaExpanded
    ? buildExpandedString(terms)
    : `Σ k = ${formatNumber(total)}  (k = 1..${state.n})`;
  drawCaption(plot, overlay);
}

function buildExpandedString(terms) {
  const N = terms.length;
  if (N <= 7) {
    return terms.map((_, i) => i + 1).join(" + ") + " = " + formatNumber(currentSum());
  }
  return `1 + 2 + 3 + ⋯ + ${N - 1} + ${N} = ${formatNumber(currentSum())}`;
}

function drawCaption(plot, text) {
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const padX = 10, padY = 6;
  const tw = ctx.measureText(text).width + padX * 2;
  const th = 24;
  const bx = plot.x0 + 8, by = plot.y0 + 8;
  ctx.fillStyle = COLOR.mustard;
  ctx.fillRect(bx, by, tw, th);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(bx, by, tw, th);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(text, bx + padX, by + padY);
}

// --- Gauss pairing animation ---
function drawGaussAnimation(w, h) {
  const N = 100;
  const padL = 40, padR = 24, padT = 60, padB = 40;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  // Lay 100 dots on a single horizontal line
  const y = padT + plotH / 2;
  const xStep = plotW / (N + 1);

  // Title
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 18px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("가우스의 1+2+⋯+100", w / 2, 30);

  // Animation progress
  const elapsed = performance.now() - gauss.startedAt;
  const t = Math.min(1, elapsed / gauss.duration);
  // 50 pairs, animate revealing pairs one by one
  const pairsRevealed = Math.floor(t * 50);
  const subProgress = (t * 50) - pairsRevealed; // 0..1 for current pair

  // Draw all dots
  for (let k = 1; k <= N; k++) {
    const px = padL + k * xStep;
    let color = COLOR.soft;
    let radius = 4;
    // Determine pair index for this dot
    const pairIdx = k <= 50 ? (k - 1) : (N - k);
    if (pairIdx < pairsRevealed) {
      color = COLOR.sage;
      radius = 5;
    } else if (pairIdx === pairsRevealed && t < 1) {
      color = COLOR.hot;
      radius = 6 + 2 * Math.sin(subProgress * Math.PI);
    }
    ctx.fillStyle = color;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // labels for first/last and current pair
    if (k === 1 || k === N || k === 50 || k === 51 || (pairIdx === pairsRevealed && t < 1 && (k <= 50))) {
      ctx.fillStyle = COLOR.ink;
      ctx.font = "600 10px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(String(k), px, y + 12);
    }
  }

  // Draw pairing arcs (above the line)
  for (let p = 0; p <= Math.min(pairsRevealed, 49); p++) {
    const k1 = p + 1;
    const k2 = N - p;
    const x1 = padL + k1 * xStep;
    const x2 = padL + k2 * xStep;
    const cx = (x1 + x2) / 2;
    const arcH = 18 + p * 0.4;
    const finalArcY = y - arcH;
    const isCurrent = (p === pairsRevealed && t < 1);
    const animY = isCurrent ? y - arcH * subProgress : finalArcY;
    ctx.strokeStyle = isCurrent ? COLOR.hot : "rgba(107,126,78,0.45)";
    ctx.lineWidth = isCurrent ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y - 6);
    ctx.quadraticCurveTo(cx, animY - 12, x2, y - 6);
    ctx.stroke();
    if (isCurrent) {
      ctx.fillStyle = COLOR.ink;
      ctx.font = "700 13px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(`${k1} + ${k2} = 101`, cx, animY - 16);
    }
  }

  // counter at bottom
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 16px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const totalShown = pairsRevealed * 101;
  const phase2 = t >= 1;
  ctx.fillText(
    phase2 ? `50 × 101 = 5050` : `${pairsRevealed}쌍 × 101 = ${totalShown}`,
    w / 2, h - 22
  );

  if (t < 1 && gauss.playing) {
    requestAnimationFrame(() => { markDirty(); });
  } else if (t >= 1 && gauss.playing) {
    gauss.playing = false;
    gaussPlayBtn.textContent = "▶ 짝짓기 애니메이션";
  }
}

// --- Main render ---
function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  clearCanvas(w, h);

  if (gauss.playing) {
    drawGaussAnimation(w, h);
    return;
  }

  if (state.mode === MODE.SIGMA) {
    renderSigma(w, h);
    return;
  }

  const terms = currentTerms();
  const plot = buildPlot(w, h, terms);
  drawAxesAndGrid(plot);
  drawAxisLabels(plot);
  drawSumBars(plot, terms);
  drawTermPoints(plot, terms);

  // Big formula caption
  const sumVal = formatNumber(currentSum());
  const lastTerm = terms[terms.length - 1];
  const cap = state.mode === MODE.ARITH
    ? `등차: a=${state.a}, d=${state.d}, n=${state.n}, S_n=${sumVal}`
    : `등비: a=${state.a}, r=${state.r}, n=${state.n}, S_n=${sumVal}`;
  drawCaption(plot, cap);
}

function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  if (gauss.playing) {
    dirty = true; // continuously redraw during animation
  }
  requestAnimationFrame(loop);
}

// --- KaTeX rendering for control panel ---
function renderFormulas() {
  if (typeof katex === "undefined") return;
  const a = state.a, d = state.d, r = state.r, n = state.n;

  // current general term formula
  let texGeneral = "", texSum = "";
  if (state.mode === MODE.ARITH) {
    texGeneral = "a_n = a + (n-1)d";
    texSum = "S_n = \\frac{n(a + a_n)}{2}";
  } else if (state.mode === MODE.GEOM) {
    texGeneral = "a_n = a \\cdot r^{n-1}";
    texSum = "S_n = \\frac{a(r^n - 1)}{r - 1} \\quad (r \\neq 1)";
  } else {
    texGeneral = "\\sum_{k=1}^{n} a_k = a_1 + a_2 + \\cdots + a_n";
    texSum = "\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}";
  }
  currentFormulaEl.innerHTML = "";
  katex.render(texGeneral, currentFormulaEl, { displayMode: true, throwOnError: false });
  currentSumFormulaEl.innerHTML = "";
  katex.render(texSum, currentSumFormulaEl, { displayMode: true, throwOnError: false });

  // substituted (current slider values)
  let html = "";
  if (state.mode === MODE.ARITH) {
    const an = arithTerm(a, d, n);
    const Sn = arithSum(a, d, n);
    html = `<span class="lhs">$a_{${n}} = ${a} + (${n}-1) \\cdot ${d} = ${formatNumber(an)}$</span><br/>` +
           `<span class="rhs">$S_{${n}} = ${n} \\cdot (${a} + ${formatNumber(an)})/2 = ${formatNumber(Sn)}$</span>`;
  } else if (state.mode === MODE.GEOM) {
    const an = geomTerm(a, r, n);
    const Sn = geomSum(a, r, n);
    html = `<span class="lhs">$a_{${n}} = ${a} \\cdot ${r}^{${n-1}} = ${formatNumber(an)}$</span><br/>` +
           `<span class="rhs">$S_{${n}} = ${a} \\cdot (${formatNumber(Math.pow(r,n))} - 1)/(${r} - 1) = ${formatNumber(Sn)}$</span>`;
  } else {
    const Sn = n * (n + 1) / 2;
    const Sn2 = n * (n + 1) * (2 * n + 1) / 6;
    html = `<span class="lhs">$\\sum_{k=1}^{${n}} k = ${n} \\cdot ${n+1}/2 = ${Sn}$</span><br/>` +
           `<span class="rhs">$\\sum_{k=1}^{${n}} k^2 = ${n} \\cdot ${n+1} \\cdot ${2*n+1}/6 = ${Sn2}$</span>`;
  }
  substitutedEl.innerHTML = html;

  // sigma formula cards
  sumKEl.innerHTML = "";
  katex.render("\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}", sumKEl, { displayMode: false, throwOnError: false });
  sumK2El.innerHTML = "";
  katex.render("\\sum_{k=1}^{n} k^2 = \\frac{n(n+1)(2n+1)}{6}", sumK2El, { displayMode: false, throwOnError: false });

  // status chips
  if (state.mode === MODE.ARITH) {
    const an = arithTerm(a, d, n);
    statusGeneral.innerHTML = `일반항 $a_n = a+(n-1)d$, $a_{${n}}$ = <strong>${formatNumber(an)}</strong>`;
  } else if (state.mode === MODE.GEOM) {
    const an = geomTerm(a, r, n);
    statusGeneral.innerHTML = `일반항 $a_n = a \\cdot r^{n-1}$, $a_{${n}}$ = <strong>${formatNumber(an)}</strong>`;
  } else {
    statusGeneral.innerHTML = `시그마 모드 — 1부터 $n$까지의 합`;
  }
  statusSum.innerHTML = `$S_{${n}}$ = <strong>${formatNumber(currentSum())}</strong>`;
  statusN.innerHTML = `$n$ = <strong>${n}</strong>`;
}

// --- Mode tabs ---
function setMode(idx) {
  state.mode = ((idx % 3) + 3) % 3;
  // toggle which slider is visible
  if (state.mode === MODE.ARITH) {
    dGroup.style.display = "";
    rGroup.style.display = "none";
    aLbl.innerHTML = "첫째항 $a$";
    sigmaExpandToggle.style.display = "none";
  } else if (state.mode === MODE.GEOM) {
    dGroup.style.display = "none";
    rGroup.style.display = "";
    aLbl.innerHTML = "첫째항 $a$";
    sigmaExpandToggle.style.display = "none";
  } else {
    dGroup.style.display = "none";
    rGroup.style.display = "none";
    aLbl.innerHTML = "첫째항 $a$ (시그마: 미사용)";
    sigmaExpandToggle.style.display = "";
  }
  modePill.textContent = `MODE ${state.mode + 1} / 3 · ${MODE_LABEL[state.mode]}`;
  const tabs = modeTabs.querySelectorAll(".ea-tab");
  tabs.forEach((t, i) => t.classList.toggle("active", i === state.mode));
  renderFormulas();
  markDirty();
  saveState();
}

// --- Toggles ---
function setSumToggle(on) {
  state.showSum = on;
  sumToggle.classList.toggle("on", on);
  markDirty();
  saveState();
}
function setSigmaExpand(on) {
  state.sigmaExpanded = on;
  sigmaExpandToggle.classList.toggle("on", on);
  markDirty();
  saveState();
}

// --- Gauss animation ---
function playGauss() {
  gauss.playing = true;
  gauss.startedAt = performance.now();
  gaussPlayBtn.textContent = "재생 중…";
  markDirty();
}
function stopGauss() {
  gauss.playing = false;
  gaussPlayBtn.textContent = "▶ 짝짓기 애니메이션";
  markDirty();
}

// --- Reset ---
function resetAll() {
  state.a = 1; state.d = 2; state.r = 2; state.n = 10;
  state.showSum = true; state.sigmaExpanded = false;
  syncControls();
  setSumToggle(true);
  setSigmaExpand(false);
  setMode(MODE.ARITH);
  stopGauss();
}

function syncControls() {
  aSlider.value = state.a; aVal.textContent = state.a;
  dSlider.value = state.d; dVal.textContent = state.d;
  rSlider.value = state.r; rVal.textContent = state.r.toFixed(2);
  nSlider.value = state.n; nVal.textContent = state.n;
  sumToggle.classList.toggle("on", state.showSum);
  sigmaExpandToggle.classList.toggle("on", state.sigmaExpanded);
}

// --- Listeners ---
aSlider.addEventListener("input", () => {
  state.a = parseInt(aSlider.value, 10);
  aVal.textContent = state.a;
  renderFormulas(); markDirty(); saveState();
});
dSlider.addEventListener("input", () => {
  state.d = parseInt(dSlider.value, 10);
  dVal.textContent = state.d;
  renderFormulas(); markDirty(); saveState();
});
rSlider.addEventListener("input", () => {
  state.r = parseFloat(rSlider.value);
  rVal.textContent = state.r.toFixed(2);
  renderFormulas(); markDirty(); saveState();
});
nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  nVal.textContent = state.n;
  renderFormulas(); markDirty(); saveState();
});

modeTabs.addEventListener("click", (e) => {
  const tab = e.target.closest(".ea-tab");
  if (!tab) return;
  setMode(parseInt(tab.dataset.mode, 10));
});

sumToggle.addEventListener("click", () => setSumToggle(!state.showSum));
sigmaExpandToggle.addEventListener("click", () => setSigmaExpand(!state.sigmaExpanded));

gaussPlayBtn.addEventListener("click", () => {
  if (gauss.playing) stopGauss(); else playGauss();
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { e.preventDefault(); setMode(0); }
  else if (e.key === "2") { e.preventDefault(); setMode(1); }
  else if (e.key === "3") { e.preventDefault(); setMode(2); }
  else if (e.key === "ArrowLeft") {
    e.preventDefault();
    state.n = Math.max(1, state.n - 1);
    syncControls(); renderFormulas(); markDirty(); saveState();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    state.n = Math.min(30, state.n + 1);
    syncControls(); renderFormulas(); markDirty(); saveState();
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    setSumToggle(!state.showSum);
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAll();
  }
});

window.addEventListener("resize", () => { markDirty(); });

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  await window.tame.storage.set("sequence-sigma:state", {
    mode: state.mode, a: state.a, d: state.d, r: state.r, n: state.n,
    showSum: state.showSum, sigmaExpanded: state.sigmaExpanded,
  });
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    window.tame.log.info("activated", { id: window.tame.app.id });
    const saved = await window.tame.storage.get("sequence-sigma:state");
    if (saved && typeof saved === "object") {
      if (typeof saved.a === "number") state.a = saved.a;
      if (typeof saved.d === "number") state.d = saved.d;
      if (typeof saved.r === "number") state.r = saved.r;
      if (typeof saved.n === "number") state.n = saved.n;
      if (typeof saved.mode === "number") state.mode = saved.mode;
      if (typeof saved.showSum === "boolean") state.showSum = saved.showSum;
      if (typeof saved.sigmaExpanded === "boolean") state.sigmaExpanded = saved.sigmaExpanded;
    }
    syncControls();
    setMode(state.mode);
  });
}

// Initial render
syncControls();
setMode(state.mode);
loop();
