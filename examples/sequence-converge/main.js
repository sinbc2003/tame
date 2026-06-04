// 수열의 수렴·발산 시각화 — Tier 1 .eduapp
// 미적분Ⅱ / 수열의 극한 / 수렴·발산
// L = lim a_n,  ε-띠 = [L-ε, L+ε], N = 띠 안에 처음 들어오는 n

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  bandFill: "rgba(100,116,139,0.16)",
  barIn: "#1F3A5F",
  barOut: "#C9302C",
  barAfterN: "#1F7A4D",
  limit: "#C9302C",
  converge: "#1F7A4D",
  diverge: "#C9302C",
};

const PRESETS = {
  inv_n:      { label: "$a_n = \\frac{1}{n}$",         fn: (n)=> 1/n,                  L: 0,    converges: true,  notation: "$a_n = \\frac{1}{n}$,  $L = 0$" },
  n_over_n1:  { label: "$a_n = \\frac{n}{n+1}$",     fn: (n)=> n/(n+1),              L: 1,    converges: true,  notation: "$a_n = \\frac{n}{n+1}$,  $L = 1$" },
  alt_inv:    { label: "$a_n = \\frac{(-1)^n}{n}$",  fn: (n)=> Math.pow(-1,n)/n,     L: 0,    converges: true,  notation: "$a_n = \\frac{(-1)^n}{n}$,  $L = 0$" },
  alt:        { label: "$a_n = (-1)^n$",      fn: (n)=> Math.pow(-1,n),       L: 0,    converges: false, notation: "$a_n = (-1)^n$,  발산(진동)" },
  geo_half:   { label: "$a_n = \\left(\\frac{1}{2}\\right)^n$",     fn: (n)=> Math.pow(0.5,n),      L: 0,    converges: true,  notation: "$a_n = \\left(\\frac{1}{2}\\right)^n$,  $L = 0$" },
  geo_2:      { label: "$a_n = 2^n$",         fn: (n)=> Math.pow(2,n),        L: null, converges: false, notation: "$a_n = 2^n$,  발산($+\\infty$)" },
  geo_neg:    { label: "$a_n = (-2)^n$",      fn: (n)=> Math.pow(-2,n),       L: null, converges: false, notation: "$a_n = (-2)^n$,  발산(진동)" },
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const formulaEl = document.getElementById("formula");
const seqTitle = document.getElementById("seqTitle");
const verdictEl = document.getElementById("verdict");

const divergeBanner = document.getElementById("divergeBanner");
const yaxisLabel = document.getElementById("yaxisLabel");
const presetGrid = document.getElementById("presetGrid");
const nMaxSlider = document.getElementById("nMaxSlider");
const nMaxVal = document.getElementById("nMaxVal");
const epsSlider = document.getElementById("epsSlider");
const epsVal = document.getElementById("epsVal");
const tBand = document.getElementById("tBand");
const tLimit = document.getElementById("tLimit");
const tHighlightN = document.getElementById("tHighlightN");
const resetBtn = document.getElementById("reset");
const sL = document.getElementById("sL");
const sN = document.getElementById("sN");
const sA1 = document.getElementById("sA1");
const sAN = document.getElementById("sAN");
const sVerdict = document.getElementById("sVerdict");
const sDist = document.getElementById("sDist");

const state = {
  presetKey: "inv_n",
  nMax: 60,
  eps: 0.10,
  showBand: true,
  showLimit: true,
  highlightAfterN: true,
};

function fmt(x) {
  if (!Number.isFinite(x)) return "∞";
  if (Math.abs(x) >= 1e6) return x.toExponential(2);
  if (Math.abs(x) < 1e-4 && x !== 0) return x.toExponential(2);
  return Number(x.toFixed(3)).toString();
}

function fitCanvas(c) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(2, rect.width * dpr);
  c.height = Math.max(2, rect.height * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function computeSequence() {
  const p = PRESETS[state.presetKey];
  const N = state.nMax;
  const arr = new Array(N);
  for (let n = 1; n <= N; n++) {
    let v = p.fn(n);
    if (!Number.isFinite(v)) v = NaN;
    arr[n - 1] = v;
  }
  return { arr, preset: p };
}

function findN(arr, L, eps) {
  if (L === null || !isFinite(L)) return null;
  for (let i = 0; i < arr.length; i++) {
    const ok = isFinite(arr[i]) && Math.abs(arr[i] - L) <= eps;
    if (!ok) continue;
    let stays = true;
    for (let j = i; j < arr.length; j++) {
      if (!isFinite(arr[j]) || Math.abs(arr[j] - L) > eps) { stays = false; break; }
    }
    if (stays) return i + 1;
  }
  return null;
}

function render() {
  const { w, h } = fitCanvas(canvas);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  const { arr, preset } = computeSequence();
  const N = arr.length;
  const L = preset.L;
  const eps = state.eps;

  // y range
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < N; i++) {
    const v = arr[i];
    if (!isFinite(v)) continue;
    if (v < yMin) yMin = v;
    if (v > yMax) yMax = v;
  }
  if (!isFinite(yMin) || !isFinite(yMax)) { yMin = -1; yMax = 1; }
  if (L !== null && isFinite(L)) {
    yMin = Math.min(yMin, L - eps * 2);
    yMax = Math.max(yMax, L + eps * 2);
  }
  // include 0
  yMin = Math.min(yMin, 0);
  yMax = Math.max(yMax, 0);
  // pad
  const pad = (yMax - yMin) * 0.08 || 0.5;
  yMin -= pad; yMax += pad;
  // For divergent geometric like 2^n, clip to a viewable range relative to first ~60% of terms.
  // Otherwise, late terms (e.g. 2^20) blow scale and early terms are off-screen.
  if (preset.converges === false && (yMax - yMin > 200)) {
    const finiteVals = arr.filter(isFinite).slice();
    if (finiteVals.length > 0) {
      // Use up to first 60% of finite terms by index, then take percentile bounds.
      const cutoff = Math.max(5, Math.floor(arr.length * 0.6));
      const earlyVals = [];
      for (let i = 0; i < arr.length && i < cutoff; i++) {
        if (isFinite(arr[i])) earlyVals.push(arr[i]);
      }
      const sorted = (earlyVals.length >= 4 ? earlyVals : finiteVals).slice().sort((a, b) => a - b);
      const lo = sorted[0];
      const hi = sorted[sorted.length - 1];
      if (isFinite(lo) && isFinite(hi)) {
        const span = Math.max(1e-9, hi - lo);
        // generous headroom above so later (off-screen) terms are visibly clipped, not invisible
        yMin = Math.min(lo - span * 0.2, 0);
        yMax = hi + span * 0.6;
      }
    }
  }

  // axes
  const padL = 60, padR = 16, padT = 24, padB = 38;
  const gx = padL, gy = padT, gw = w - padL - padR, gh = h - padT - padB;

  const xAt = (n) => gx + ((n - 1) / Math.max(1, N - 1)) * gw;
  const yAt = (v) => {
    const t = (v - yMin) / (yMax - yMin);
    return gy + (1 - t) * gh;
  };

  // band — only when sequence converges (auto-disable on divergent sequences)
  if (state.showBand && preset.converges && L !== null && isFinite(L)) {
    const yT = yAt(L + eps);
    const yB = yAt(L - eps);
    ctx.fillStyle = COLORS.bandFill;
    ctx.fillRect(gx, Math.min(yT, yB), gw, Math.abs(yB - yT));
    ctx.strokeStyle = "rgba(100,116,139,0.5)";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx, yT); ctx.lineTo(gx + gw, yT); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, yB); ctx.lineTo(gx + gw, yB); ctx.stroke();
    ctx.setLineDash([]);
  }

  // grid + axes
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  // y=0 line
  if (0 >= yMin && 0 <= yMax) {
    const y0 = yAt(0);
    ctx.strokeStyle = COLORS.axis;
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
  }
  // y ticks
  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const v = yMin + (i / ticks) * (yMax - yMin);
    const yy = yAt(v);
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
    ctx.fillText(fmt(v), gx - 6, yy);
  }
  // x ticks
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const xTickCount = 6;
  for (let i = 0; i <= xTickCount; i++) {
    const n = 1 + Math.round((i / xTickCount) * (N - 1));
    const x = xAt(n);
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(String(n), x, gy + gh + 6);
  }
  // axis labels (n only — y-axis label is rendered as KaTeX DOM overlay)
  ctx.fillStyle = COLORS.axis;
  ctx.fillText("n", gx + gw / 2, gy + gh + 22);

  // limit line — only when sequence converges
  if (state.showLimit && preset.converges && L !== null && isFinite(L)) {
    const yL = yAt(L);
    ctx.strokeStyle = COLORS.limit;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(gx, yL); ctx.lineTo(gx + gw, yL); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.limit;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "12px Pretendard, sans-serif";
    ctx.fillText(`L = ${fmt(L)}`, gx + gw - 64, yL - 10);
  }

  // bars / dots
  const Nval = preset.converges ? findN(arr, L, eps) : null;
  const barW = Math.max(1, Math.min(8, gw / N - 2));
  for (let i = 0; i < N; i++) {
    const n = i + 1;
    const v = arr[i];
    const x = xAt(n);
    if (!isFinite(v)) continue;
    // clamp to view
    const yV = Math.max(gy, Math.min(gy + gh, yAt(v)));
    const y0 = (0 >= yMin && 0 <= yMax) ? yAt(0) : (gy + gh);

    const inBand = L !== null && isFinite(L) && Math.abs(v - L) <= eps;
    let fill;
    if (state.highlightAfterN && Nval && n >= Nval && inBand) fill = COLORS.barAfterN;
    else if (inBand) fill = COLORS.barIn;
    else fill = COLORS.barOut;

    // bar from y0 to yV
    ctx.fillStyle = fill;
    const top = Math.min(yV, y0);
    const hgt = Math.abs(yV - y0);
    ctx.fillRect(x - barW / 2, top, barW, Math.max(1, hgt));

    // tip dot
    ctx.beginPath();
    ctx.arc(x, yV, Math.min(2.5, barW * 0.7), 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // N marker
  if (Nval && state.highlightAfterN) {
    const xN = xAt(Nval);
    ctx.strokeStyle = COLORS.barAfterN;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(xN, gy); ctx.lineTo(xN, gy + gh); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.barAfterN;
    ctx.font = "600 12px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`N = ${Nval}`, xN + 6, gy + 4);
  }

  // header text
  formulaEl.innerHTML = `${preset.notation},  $\\varepsilon = ${state.eps.toFixed(2)}$`;
  seqTitle.innerHTML = preset.label;

  // verdict
  const Lstr = L === null ? "—" : fmt(L);
  if (preset.converges) {
    verdictEl.innerHTML = `수렴 ($L = ${Lstr}$)`;
    verdictEl.className = "verdict converge";
    sVerdict.textContent = "수렴";
    if (divergeBanner) divergeBanner.classList.add("hidden");
  } else {
    verdictEl.textContent = "발산";
    verdictEl.className = "verdict diverge";
    sVerdict.textContent = "발산";
    if (divergeBanner) divergeBanner.classList.remove("hidden");
  }

  // stats
  sL.textContent = Lstr;
  sN.textContent = Nval ? String(Nval) : "—";
  sA1.textContent = isFinite(arr[0]) ? fmt(arr[0]) : "—";
  const last = arr[arr.length - 1];
  sAN.textContent = isFinite(last) ? fmt(last) : "—";
  if (L !== null && isFinite(L) && isFinite(last)) {
    sDist.textContent = fmt(Math.abs(last - L));
  } else {
    sDist.textContent = "—";
  }

  nMaxVal.textContent = String(state.nMax);
  epsVal.textContent = state.eps.toFixed(2);

  // re-render KaTeX in dynamic regions
  if (typeof window.renderMathInElement === "function") {
    try {
      window.renderMathInElement(formulaEl, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
      window.renderMathInElement(seqTitle, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
      window.renderMathInElement(verdictEl, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
      window.renderMathInElement(divergeBanner, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
    } catch (_) {}
  }
}

// ---------- events ----------
presetGrid.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.presetKey = btn.dataset.key;
    render(); saveState();
  });
});

nMaxSlider.addEventListener("input", () => {
  state.nMax = parseInt(nMaxSlider.value, 10);
  render(); saveState();
});

epsSlider.addEventListener("input", () => {
  state.eps = parseInt(epsSlider.value, 10) / 100;
  render(); saveState();
});

tBand.addEventListener("input", () => { state.showBand = tBand.checked; render(); saveState(); });
tLimit.addEventListener("input", () => { state.showLimit = tLimit.checked; render(); saveState(); });
tHighlightN.addEventListener("input", () => { state.highlightAfterN = tHighlightN.checked; render(); saveState(); });

resetBtn.addEventListener("click", () => {
  state.presetKey = "inv_n";
  state.nMax = 60;
  state.eps = 0.10;
  state.showBand = true; state.showLimit = true; state.highlightAfterN = true;
  presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("on", b.dataset.key === "inv_n"));
  nMaxSlider.value = 60; epsSlider.value = 10;
  tBand.checked = true; tLimit.checked = true; tHighlightN.checked = true;
  render(); saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        presetKey: state.presetKey,
        nMax: state.nMax,
        eps: state.eps,
        showBand: state.showBand,
        showLimit: state.showLimit,
        highlightAfterN: state.highlightAfterN,
      });
    }
  } catch (_) {}
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (PRESETS[s.presetKey]) {
          state.presetKey = s.presetKey;
          presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("on", b.dataset.key === s.presetKey));
        }
        if (typeof s.nMax === "number") { state.nMax = s.nMax; nMaxSlider.value = s.nMax; }
        if (typeof s.eps === "number") { state.eps = s.eps; epsSlider.value = Math.round(s.eps * 100); }
        if (typeof s.showBand === "boolean") { state.showBand = s.showBand; tBand.checked = s.showBand; }
        if (typeof s.showLimit === "boolean") { state.showLimit = s.showLimit; tLimit.checked = s.showLimit; }
        if (typeof s.highlightAfterN === "boolean") { state.highlightAfterN = s.highlightAfterN; tHighlightN.checked = s.highlightAfterN; }
      }
    }
  } catch (_) {}
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => render());
  }
  render();
})();
