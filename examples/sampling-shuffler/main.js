// 표본 셔플러 — Tier 1 .eduapp
// 모집단 1000개 점 (가우시안 + 한쪽 편향 혼합) 위에서
// 임의·편의·계통·층화 4가지 추출 방식의 표본평균을 누적 비교.

const popCanvas = document.getElementById("popCanvas");
const popCtx = popCanvas.getContext("2d");
const histCanvas = document.getElementById("histCanvas");
const histCtx = histCanvas.getContext("2d");

const nSlider = document.getElementById("n");
const nVal = document.getElementById("nVal");
const sampleOnce = document.getElementById("sampleOnce");
const sample100 = document.getElementById("sample100");
const resetHist = document.getElementById("resetHist");
const newPop = document.getElementById("newPop");
const popMeta = document.getElementById("popMeta");
const histMeta = document.getElementById("histMeta");
const summary = document.getElementById("summary");
const methodLabels = document.querySelectorAll("#methods label");

const METHOD_COLORS = {
  random: "#1F3A5F",
  convenience: "#C9302C",
  systematic: "#16A34A",
  stratified: "#F97316",
};
const METHOD_NAMES = {
  random: "임의",
  convenience: "편의",
  systematic: "계통",
  stratified: "층화",
};

let pop = [];        // {x:0..1, y:0..1, value: number}
let popMean = 0;
let popMin = 0, popMax = 1;
let highlight = null; // indices currently highlighted
let history = { random: [], convenience: [], systematic: [], stratified: [] };

const POP_SIZE = 1000;

function fitCanvas(canv, ctx) {
  const rect = canv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canv.width = Math.max(1, Math.floor(rect.width * dpr));
  canv.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return rect;
}

function format(n, d) {
  d = d == null ? 2 : d;
  if (!isFinite(n)) return "—";
  return Number(n).toFixed(d).replace(/\.?0+$/, "");
}

// Box-Muller for gaussian
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function generatePopulation() {
  pop = [];
  // bimodal-ish: gaussian centered at (0.45, 0.5) plus a biased cluster on the right (0.8, 0.5)
  // Make 'value' follow a clear pattern with right-side higher → convenience picks at end will biased.
  for (let i = 0; i < POP_SIZE; i++) {
    let x, y, value;
    if (Math.random() < 0.7) {
      x = 0.45 + randn() * 0.13;
      value = 50 + randn() * 8;
    } else {
      x = 0.8 + randn() * 0.07;
      value = 70 + randn() * 6;
    }
    y = 0.5 + randn() * 0.18;
    x = Math.max(0.02, Math.min(0.98, x));
    y = Math.max(0.05, Math.min(0.95, y));
    pop.push({ x, y, value });
  }
  // sort population by x so 'convenience' / 'systematic' are along x-axis (mimicking list order)
  pop.sort((a, b) => a.x - b.x);
  popMean = pop.reduce((s, p) => s + p.value, 0) / pop.length;
  const values = pop.map(p => p.value);
  popMin = Math.min(...values);
  popMax = Math.max(...values);
  popMeta.innerHTML = `$\\mu$ = ${format(popMean, 2)}`;
}

function drawPop() {
  const rect = fitCanvas(popCanvas, popCtx);
  const w = rect.width, h = rect.height;
  popCtx.fillStyle = "#FAFBFD";
  popCtx.fillRect(0, 0, w, h);

  const pad = 8;
  const range = popMax - popMin || 1;
  for (let i = 0; i < pop.length; i++) {
    const p = pop[i];
    const px = pad + p.x * (w - 2*pad);
    const py = pad + p.y * (h - 2*pad);
    // color by value (continuous)
    const t = (p.value - popMin) / range;
    const r = Math.round(31 + t * (201 - 31));
    const g = Math.round(58 + t * (48 - 58));
    const b = Math.round(95 + t * (44 - 95));
    popCtx.fillStyle = `rgb(${r},${g},${b})`;
    popCtx.globalAlpha = 0.55;
    popCtx.beginPath();
    popCtx.arc(px, py, 2.2, 0, Math.PI*2);
    popCtx.fill();
  }
  popCtx.globalAlpha = 1;

  // highlight
  if (highlight) {
    popCtx.strokeStyle = METHOD_COLORS[highlight.method] || "#F97316";
    popCtx.lineWidth = 2;
    for (const idx of highlight.indices) {
      const p = pop[idx];
      const px = pad + p.x * (w - 2*pad);
      const py = pad + p.y * (h - 2*pad);
      popCtx.beginPath();
      popCtx.arc(px, py, 5, 0, Math.PI*2);
      popCtx.stroke();
    }
  }

  // mean line as marker (vertical hint at value-space — show average value in legend instead)
  popCtx.fillStyle = "#475569";
  popCtx.font = "11px D2Coding, monospace";
  popCtx.textAlign = "right";
  popCtx.fillText(`min ${format(popMin,1)} → max ${format(popMax,1)}`, w - pad, h - 6);
}

function drawHist() {
  const rect = fitCanvas(histCanvas, histCtx);
  const w = rect.width, h = rect.height;
  histCtx.fillStyle = "#FAFBFD";
  histCtx.fillRect(0, 0, w, h);

  // x range: 표본평균 분포의 min/max로 동적 재설정 (popMin/popMax 고정이 아님)
  // 표본평균은 모평균 부근에 분포하므로 그 범위에 맞춰 줌인하면 변동 차이가 잘 드러남.
  let allMeans = [];
  for (const m of Object.keys(history)) allMeans = allMeans.concat(history[m]);
  let xMin, xMax;
  if (allMeans.length >= 2) {
    let mn = Math.min(...allMeans);
    let mx = Math.max(...allMeans);
    // popMean도 화면에 들어오게 보장 + 약간 padding
    mn = Math.min(mn, popMean);
    mx = Math.max(mx, popMean);
    const span = Math.max(0.5, mx - mn);
    xMin = mn - span * 0.15;
    xMax = mx + span * 0.15;
  } else {
    // 표본 거의 없을 때만 popMin/popMax (초기 화면용)
    xMin = popMin;
    xMax = popMax;
  }
  const range = xMax - xMin || 1;
  const pad = { l: 36, r: 12, t: 14, b: 28 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  // axes
  histCtx.strokeStyle = "#94A3B8";
  histCtx.lineWidth = 1;
  histCtx.beginPath();
  histCtx.moveTo(pad.l, pad.t);
  histCtx.lineTo(pad.l, pad.t + plotH);
  histCtx.lineTo(pad.l + plotW, pad.t + plotH);
  histCtx.stroke();

  // x ticks
  histCtx.fillStyle = "#475569";
  histCtx.font = "11px D2Coding, monospace";
  histCtx.textAlign = "center";
  for (let t = 0; t <= 4; t++) {
    const x = pad.l + (t / 4) * plotW;
    const v = xMin + (t / 4) * range;
    histCtx.fillText(format(v, 1), x, pad.t + plotH + 14);
  }

  // popMean reference line
  const meanX = pad.l + ((popMean - xMin) / range) * plotW;
  histCtx.strokeStyle = "rgba(15,23,42,0.55)";
  histCtx.setLineDash([4, 4]);
  histCtx.lineWidth = 2;
  histCtx.beginPath();
  histCtx.moveTo(meanX, pad.t);
  histCtx.lineTo(meanX, pad.t + plotH);
  histCtx.stroke();
  histCtx.setLineDash([]);
  histCtx.fillStyle = "#0F172A";
  histCtx.textAlign = "left";
  histCtx.fillText(`μ=${format(popMean,1)}`, meanX + 4, pad.t + 12);

  // bins
  const BINS = 30;
  const binW = plotW / BINS;
  // accumulate bin counts per method
  const byMethod = {};
  let maxCount = 1;
  for (const m of Object.keys(history)) {
    const counts = new Array(BINS).fill(0);
    for (const v of history[m]) {
      let idx = Math.floor(((v - xMin) / range) * BINS);
      if (idx < 0) idx = 0;
      if (idx >= BINS) idx = BINS - 1;
      counts[idx]++;
    }
    byMethod[m] = counts;
    for (const c of counts) if (c > maxCount) maxCount = c;
  }

  // render: 4 stacked offset bars per bin
  const methodOrder = ["random", "convenience", "systematic", "stratified"];
  for (let i = 0; i < BINS; i++) {
    let yOff = pad.t + plotH;
    for (const m of methodOrder) {
      const c = byMethod[m][i];
      if (c <= 0) continue;
      const hh = (c / maxCount) * plotH * 0.9;
      const subW = binW * 0.9 / methodOrder.length;
      const idx = methodOrder.indexOf(m);
      const x = pad.l + i * binW + binW * 0.05 + idx * subW;
      histCtx.fillStyle = METHOD_COLORS[m];
      histCtx.globalAlpha = 0.85;
      histCtx.fillRect(x, pad.t + plotH - hh, subW - 1, hh);
      histCtx.globalAlpha = 1;
    }
  }

  // current sample mean markers (top)
  let total = 0;
  for (const m of methodOrder) total += history[m].length;
  histMeta.textContent = total > 0 ? `누적 ${total}회 (방식별)` : "반복 0회";
}

// ----- sampling methods -----
function sampleRandom(n) {
  const indices = [];
  const used = new Set();
  while (indices.length < n) {
    const k = Math.floor(Math.random() * pop.length);
    if (!used.has(k)) { used.add(k); indices.push(k); }
  }
  return indices;
}
function sampleConvenience(n) {
  // first n in sorted-by-x order (mimics 'first 100 in list')
  const indices = [];
  for (let i = 0; i < Math.min(n, pop.length); i++) indices.push(i);
  return indices;
}
function sampleSystematic(n) {
  const step = Math.floor(pop.length / n);
  const offset = Math.floor(Math.random() * step);
  const indices = [];
  for (let i = 0; i < n; i++) {
    indices.push(Math.min(pop.length - 1, offset + i * step));
  }
  return indices;
}
function sampleStratified(n) {
  // 4 strata along x
  const strata = 4;
  const indices = [];
  const perStratum = Math.floor(n / strata);
  let extra = n - perStratum * strata;
  const stratumSize = Math.floor(pop.length / strata);
  for (let s = 0; s < strata; s++) {
    const start = s * stratumSize;
    const end = (s === strata - 1) ? pop.length : start + stratumSize;
    let need = perStratum + (extra > 0 ? 1 : 0);
    if (extra > 0) extra--;
    const used = new Set();
    while (need > 0) {
      const k = start + Math.floor(Math.random() * (end - start));
      if (!used.has(k)) { used.add(k); indices.push(k); need--; }
    }
  }
  return indices;
}

function meanOf(indices) {
  let s = 0;
  for (const i of indices) s += pop[i].value;
  return s / indices.length;
}

function getMethod() {
  const r = document.querySelector('#methods input[name=method]:checked');
  return r ? r.value : "random";
}

function doOne() {
  const n = parseInt(nSlider.value, 10);
  const m = getMethod();
  let idx;
  if (m === "random") idx = sampleRandom(n);
  else if (m === "convenience") idx = sampleConvenience(n);
  else if (m === "systematic") idx = sampleSystematic(n);
  else idx = sampleStratified(n);
  const mean = meanOf(idx);
  history[m].push(mean);
  highlight = { method: m, indices: idx };
  drawPop();
  drawHist();
  updateSummary(m, mean);
}

function doMany() {
  const n = parseInt(nSlider.value, 10);
  const m = getMethod();
  // run 100 reps without highlighting individual samples (only last)
  sample100.disabled = true;
  let i = 0;
  let lastIdx = null;
  function chunk() {
    const end = Math.min(i + 20, 100);
    for (; i < end; i++) {
      let idx;
      if (m === "random") idx = sampleRandom(n);
      else if (m === "convenience") idx = sampleConvenience(n);
      else if (m === "systematic") idx = sampleSystematic(n);
      else idx = sampleStratified(n);
      history[m].push(meanOf(idx));
      lastIdx = idx;
    }
    drawHist();
    if (i < 100) requestAnimationFrame(chunk);
    else {
      highlight = { method: m, indices: lastIdx };
      drawPop();
      sample100.disabled = false;
      const arr = history[m];
      const last100 = arr.slice(-100);
      const avg = last100.reduce((s, v) => s + v, 0) / last100.length;
      updateSummary(m, avg, true);
    }
  }
  chunk();
}

function updateSummary(method, mean, isMany) {
  const name = METHOD_NAMES[method] || method;
  const bias = mean - popMean;
  summary.innerHTML = isMany
    ? `<strong>${name}추출 100회</strong> 평균의 평균 = <strong>${format(mean,2)}</strong> ($\\mu$=${format(popMean,2)} 와 차이 ${format(bias, 2)})`
    : `<strong>${name}추출</strong> 한 번 표본평균 = <strong>${format(mean,2)}</strong> ($\\mu$=${format(popMean,2)} 와 차이 ${format(bias, 2)})`;
}

// inputs
nSlider.addEventListener("input", () => {
  nVal.textContent = String(nSlider.value);
  saveState();
});
methodLabels.forEach(label => {
  label.addEventListener("click", () => {
    methodLabels.forEach(l => l.classList.remove("checked"));
    label.classList.add("checked");
    saveState();
  });
});

sampleOnce.addEventListener("click", doOne);
sample100.addEventListener("click", doMany);
resetHist.addEventListener("click", () => {
  history = { random: [], convenience: [], systematic: [], stratified: [] };
  highlight = null;
  drawPop();
  drawHist();
  summary.innerHTML = "분포가 초기화되었습니다. 다시 추출해 보세요.";
});
newPop.addEventListener("click", () => {
  generatePopulation();
  history = { random: [], convenience: [], systematic: [], stratified: [] };
  highlight = null;
  drawPop();
  drawHist();
});

window.addEventListener("resize", () => { drawPop(); drawHist(); });

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("sampling-shuffler:state", {
      n: parseInt(nSlider.value, 10),
      method: getMethod(),
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("sampling-shuffler:state");
    if (!s || typeof s !== "object") return;
    if (typeof s.n === "number") { nSlider.value = s.n; nVal.textContent = String(s.n); }
    if (typeof s.method === "string") {
      const r = document.querySelector(`#methods input[value="${s.method}"]`);
      if (r) {
        r.checked = true;
        methodLabels.forEach(l => l.classList.toggle("checked", l.dataset.v === s.method));
      }
    }
  } catch (_) {}
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log && window.tame.log.info("activated", { id: window.tame.app && window.tame.app.id }); } catch (_) {}
    await loadState();
    drawPop(); drawHist();
  });
}

generatePopulation();
loadState().then(() => { drawPop(); drawHist(); });
drawPop(); drawHist();
