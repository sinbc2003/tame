// 신뢰구간 착각 — 95%는 무엇의 95%인가 (Tier 1 .eduapp)
// Archetype B (Neo-Brutalist)
// 핵심: 모수 μ는 고정 상수. CI는 표본의 함수.
//   "한 번 만든 CI에 μ가 95% 확률로 들어 있다" = 흔한 오해
//   "같은 절차를 무한 반복할 때 95%가 μ를 포함" = 올바른 해석

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const muSlider = document.getElementById("mu");
const sigSlider = document.getElementById("sig");
const nSlider = document.getElementById("n");
const muVal = document.getElementById("muVal");
const sigVal = document.getElementById("sigVal");
const nVal = document.getElementById("nVal");

const alphaGrid = document.getElementById("alphaGrid");

const add1Btn = document.getElementById("add1Btn");
const add10Btn = document.getElementById("add10Btn");
const add100Btn = document.getElementById("add100Btn");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");

const totalEl = document.getElementById("totalVal");
const hitEl = document.getElementById("hitVal");
const missEl = document.getElementById("missVal");
const theoryEl = document.getElementById("theoryVal");
const approxNote = document.getElementById("approxNote");
const ratioPill = document.getElementById("ratioPill");

const formulaBlock = document.getElementById("formulaBlock");
const liveStats = document.getElementById("liveStats");
const interpStack = document.getElementById("interpStack");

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

const Z_TABLE = {
  "0.90": 1.645,
  "0.95": 1.960,
  "0.99": 2.576,
};

const MAX_BANDS = 1000;
const VISIBLE_BANDS = 100; // primary visible window in stage
const X_PAD_FACTOR = 0.55; // domain extent around μ in σ units (will be derived from z * largest band)

const state = {
  mu: 50,
  sigma: 10,
  n: 30,
  level: "0.95",
  bands: [],          // { center, half, hit, age }  age=오래된 순서로 fade
  hitCount: 0,
  missCount: 0,
  autoOn: false,
  autoAccum: 0,
  showInterp: true,   // toggled by Space
  // animation: each band has dropProgress 0..1
  // global drop ticker
  dropAnim: 0,
};

// ---------- math helpers ----------

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Standard normal random sample (Box-Muller)
let _spareGauss = null;
function randn() {
  if (_spareGauss !== null) {
    const v = _spareGauss;
    _spareGauss = null;
    return v;
  }
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const mag = Math.sqrt(-2 * Math.log(u));
  const z0 = mag * Math.cos(2 * Math.PI * v);
  const z1 = mag * Math.sin(2 * Math.PI * v);
  _spareGauss = z1;
  return z0;
}

// ---------- audio (hit/miss feedback) ----------
let _audioCtx = null;
function _ensureAudio(){
  if (_audioCtx) return _audioCtx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    _audioCtx = new AC();
  } catch(_) { _audioCtx = null; }
  return _audioCtx;
}
function playTone(freq, durMs, type){
  const ac = _ensureAudio(); if (!ac) return;
  if (ac.state === 'suspended') { try { ac.resume(); } catch(_){} }
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(0.08, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs/1000);
  osc.connect(gain); gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + durMs/1000 + 0.02);
}
let _soundEnabled = true;
function playHit(){ if (_soundEnabled) playTone(880, 90, 'sine'); }
function playMiss(){ if (_soundEnabled) playTone(330, 140, 'square'); }


// Draw one CI: sample mean from N(mu, sigma/sqrt(n)), half-width = z * sigma/sqrt(n)
function drawOneCI() {
  const { mu, sigma, n, level } = state;
  const se = sigma / Math.sqrt(n);
  const xbar = mu + se * randn();
  const z = Z_TABLE[level];
  const half = z * se;
  const lo = xbar - half;
  const hi = xbar + half;
  const hit = (mu >= lo && mu <= hi);
  return { center: xbar, half, hit, born: performance.now() };
}

function pushBand(b, opts) {
  state.bands.push(b);
  if (b.hit) state.hitCount++;
  else state.missCount++;
  if (state.bands.length > MAX_BANDS) {
    const removed = state.bands.shift();
    if (removed.hit) state.hitCount--;
    else state.missCount--;
  }
  if (opts && opts.sound) {
    if (b.hit) playHit(); else playMiss();
  }
}

function addSamples(k) {
  if (k === 1) {
    pushBand(drawOneCI(), { sound: true });
  } else {
    for (let i = 0; i < k; i++) pushBand(drawOneCI());
  }
  markDirty();
  saveStateDebounced();
}

function resetSim() {
  state.bands = [];
  state.hitCount = 0;
  state.missCount = 0;
  markDirty();
}

// ---------- canvas ----------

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
    padL: 64,
    padR: 28,
    padT: 36,
    padB: 36,
  };
}

// X-domain: μ ± k·σ for visualization. k chosen so that even widest CI fits.
function getDomain() {
  const { mu, sigma, n, level } = state;
  const z = Z_TABLE[level];
  const se = sigma / Math.sqrt(n);
  // band center is N(mu, se), 4 std spread of mean = 4*se. plus half-width z*se on each side.
  const reach = Math.max(4 * se + z * se, 3 * sigma * 0.6);
  // also enforce a sensible minimum span proportional to sigma
  const minSpan = 3 * sigma;
  const half = Math.max(reach, minSpan / 2);
  return { xMin: mu - half, xMax: mu + half };
}

function mapX(x, layout, dom) {
  const inner = layout.w - layout.padL - layout.padR;
  return layout.padL + ((x - dom.xMin) / (dom.xMax - dom.xMin)) * inner;
}

// ---------- drawing ----------

function clearBg(layout) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.w, layout.h);
}

function drawAxis(layout, dom) {
  const { padL, padR, padT, padB, w, h } = layout;
  const x0 = padL, x1 = w - padR;
  const y0 = padT;
  const y1 = h - padB;

  // top axis label box (X scale)
  ctx.font = "800 12px D2Coding, monospace";
  ctx.fillStyle = COLOR.ink;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("X (모수 추정값)", x0, 8);
  ctx.textAlign = "right";
  ctx.fillText(`표본별 신뢰구간 (최근 ${Math.min(state.bands.length, VISIBLE_BANDS)} / 누적 ${state.bands.length})`, x1, 8);

  // top axis line
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.stroke();

  // ticks: nice steps
  const span = dom.xMax - dom.xMin;
  const niceSteps = [0.5, 1, 2, 5, 10, 20, 50, 100];
  let step = niceSteps[0];
  const targetTicks = 8;
  for (const s of niceSteps) {
    if (s <= span / 4) step = s;
  }
  const start = Math.ceil(dom.xMin / step) * step;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  for (let xv = start; xv <= dom.xMax + 1e-9; xv += step) {
    const px = mapX(xv, layout, dom);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, y0 - 6);
    ctx.lineTo(px, y0);
    ctx.stroke();
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(fmtTick(xv), px, y0 - 22);
  }

  // bottom axis line
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y1);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // bottom side labels
  ctx.font = "800 11px D2Coding, monospace";
  ctx.fillStyle = COLOR.ink;
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  ctx.fillText("← 모수 추정값 작음", x0 + 70, y1 + 12);
  ctx.fillText("모수 추정값 큼 →", x1 - 70, y1 + 12);
}

function fmtTick(v) {
  if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
  return v.toFixed(1);
}

function drawMuLine(layout, dom) {
  const { padT, padB, h } = layout;
  const y0 = padT;
  const y1 = h - padB;
  const muPx = mapX(state.mu, layout, dom);

  // outer black plate behind dashed line for contrast
  ctx.strokeStyle = COLOR.hot;
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(muPx, y0);
  ctx.lineTo(muPx, y1);
  ctx.stroke();
  ctx.setLineDash([]);

  // mu marker tag (top)
  const tag = `μ = ${fmt(state.mu)} (고정)`;
  ctx.font = "800 13px D2Coding, monospace";
  const tw = ctx.measureText(tag).width;
  const padW = 8, padH = 4;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(muPx - tw / 2 - padW, y0 + 2, tw + padW * 2, 18 + padH);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(muPx - tw / 2 - padW, y0 + 2, tw + padW * 2, 18 + padH);
  ctx.fillStyle = COLOR.hot;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(tag, muPx, y0 + 6);

  // bottom μ marker
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(muPx - 12, y1 - 22, 24, 22);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(muPx - 12, y1 - 22, 24, 22);
  ctx.fillStyle = COLOR.hot;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("μ", muPx, y1 - 11);
}

function drawBands(layout, dom) {
  const { padT, padB, h, padL, padR, w } = layout;
  const innerH = h - padT - padB - 50; // leave room for top tag
  const top = padT + 36;
  const totalVisible = Math.min(state.bands.length, VISIBLE_BANDS);
  if (totalVisible === 0) return;

  // Each visible band gets one row.
  const rowH = innerH / VISIBLE_BANDS;
  const bandThickness = Math.max(1.5, Math.min(rowH * 0.78, 6));

  // Show last VISIBLE_BANDS bands; oldest at top.
  const startIdx = state.bands.length - totalVisible;
  const now = performance.now();
  for (let i = 0; i < totalVisible; i++) {
    const b = state.bands[startIdx + i];
    const rowY = top + i * rowH + rowH / 2;
    const lo = b.center - b.half;
    const hi = b.center + b.half;
    const xL = mapX(Math.max(lo, dom.xMin), layout, dom);
    const xR = mapX(Math.min(hi, dom.xMax), layout, dom);

    // drop animation: bands born within last 350ms drop in from above
    const age = now - b.born;
    const dropMs = 320;
    let dropOffset = 0;
    if (age < dropMs) {
      const t = age / dropMs;
      const e = 1 - Math.pow(1 - t, 3); // ease-out cubic
      dropOffset = (1 - e) * -40;
    }

    if (xR <= xL) continue;

    // outer black plate (brutalist)
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(xL - 1, rowY - bandThickness / 2 - 1 + dropOffset, (xR - xL) + 2, bandThickness + 2);

    // band body
    ctx.fillStyle = b.hit ? COLOR.mustard : COLOR.hot;
    ctx.fillRect(xL, rowY - bandThickness / 2 + dropOffset, xR - xL, bandThickness);

    // center dot for x̄
    if (rowH > 4) {
      const cx = mapX(b.center, layout, dom);
      if (cx >= padL && cx <= w - padR) {
        ctx.fillStyle = COLOR.ink;
        const r = Math.max(1.2, Math.min(2.5, bandThickness * 0.5));
        ctx.beginPath();
        ctx.arc(cx, rowY + dropOffset, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hit/Miss summary brackets at right edge for visible window
  drawWindowSummary(layout, top, innerH, totalVisible, startIdx);
}

function drawWindowSummary(layout, top, innerH, totalVisible, startIdx) {
  if (totalVisible === 0) return;
  let visHit = 0, visMiss = 0;
  for (let i = 0; i < totalVisible; i++) {
    const b = state.bands[startIdx + i];
    if (b.hit) visHit++;
    else visMiss++;
  }

  const x = layout.padL + 6;
  ctx.font = "700 10px D2Coding, monospace";
  ctx.fillStyle = COLOR.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.globalAlpha = 0.55;
  ctx.fillText(`최근 ${totalVisible}개 창`, x, top - 14);
  ctx.fillText(`머스타드 ${visHit}  ·  테라코타 ${visMiss}`, x, top - 2);
  ctx.globalAlpha = 1;
}

// ---------- formatting ----------

function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  if (Math.abs(n) >= 100) return n.toFixed(1);
  if (Math.abs(n - Math.round(n)) < 0.05) return String(Math.round(n));
  return n.toFixed(2);
}

function pct(num, den) {
  if (den <= 0) return "—";
  return ((num / den) * 100).toFixed(1) + "%";
}

// ---------- KaTeX ----------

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
    `<div style="font-weight:700; margin-bottom:4px">표본평균의 분포</div>` +
    `<div>${r("\\bar{X} \\sim N\\!\\left(\\mu,\\ \\dfrac{\\sigma^{2}}{n}\\right)", true)}</div>` +
    `<div style="margin-top:8px; font-weight:700">신뢰구간 (σ 알려진 경우)</div>` +
    `<div>${r("\\bar{X} \\pm z_{\\alpha/2} \\cdot \\dfrac{\\sigma}{\\sqrt{n}}", true)}</div>` +
    `<div style="margin-top:8px; font-weight:700">표준오차</div>` +
    `<div>${r("\\mathrm{SE}(\\bar{X}) = \\dfrac{\\sigma}{\\sqrt{n}}", false)}</div>` +
    `<div style="margin-top:8px; font-weight:700">신뢰수준의 정의 (long-run)</div>` +
    `<div style="margin-top:4px; line-height:1.6">${r("\\Pr\\!\\bigl(\\mathrm{CI}_{i} \\ni \\mu\\bigr) = 1 - \\alpha", false)} &nbsp; (절차의 확률)</div>` +
    `<div style="margin-top:8px; font-weight:700">임계값 z<sub>α/2</sub></div>` +
    `<div style="margin-top:4px; font-family:'D2Coding',monospace; font-size:12px">` +
      `90% → ${r("z_{0.05} = 1.645", false)}<br/>` +
      `95% → ${r("z_{0.025} = 1.960", false)}<br/>` +
      `99% → ${r("z_{0.005} = 2.576", false)}` +
    `</div>`;
}

function renderInterpCards() {
  if (!katexReady) return;
  const k = window.katex;
  const r = (tex, dm) => k.renderToString(tex, { throwOnError: false, displayMode: !!dm });

  if (state.showInterp) {
    interpStack.innerHTML =
      `<div class="interp-card misread">` +
        `<span class="tag">흔한 오해</span>` +
        `<div>"한 번 만들어진 이 95% 신뢰구간 안에 모수 μ가 95% 확률로 들어 있다."</div>` +
        `<div class="formula-line">${r("\\Pr\\bigl(\\mu \\in \\mathrm{CI}\\bigr) = 0.95 \\quad \\text{(틀림)}", false)}</div>` +
        `<div style="margin-top:6px; font-size:11px; opacity:0.85; font-family:'D2Coding',monospace">μ는 고정 상수. 한 번 만든 CI는 μ를 포함하거나 안 하거나 둘 중 하나 (확률 0 또는 1).</div>` +
      `</div>` +
      `<div class="interp-card correct">` +
        `<span class="tag">올바른 해석</span>` +
        `<div>"같은 절차로 표본을 무한히 반복 추출하면, 그렇게 만든 CI들 중 95%가 μ를 포함한다."</div>` +
        `<div class="formula-line">${r("\\Pr\\bigl(\\mathrm{CI}_{i} \\ni \\mu\\bigr) = 0.95 \\quad \\text{(절차의 확률)}", false)}</div>` +
        `<div style="margin-top:6px; font-size:11px; opacity:0.85; font-family:'D2Coding',monospace">확률은 μ가 아니라 표본의 함수인 CI에 있다. 위 시뮬레이션이 그 장기 비율을 보여준다.</div>` +
      `</div>`;
  } else {
    interpStack.innerHTML =
      `<div class="interp-card correct">` +
        `<span class="tag">요약</span>` +
        `<div>모수 μ는 빨간 점선의 위치에 고정. 띠는 매번 다른 표본으로 만들어진다.</div>` +
        `<div class="formula-line">${r("\\bar{X} \\pm z_{\\alpha/2}\\,\\sigma / \\sqrt{n}", false)}</div>` +
        `<div style="margin-top:6px; font-size:11px; opacity:0.85; font-family:'D2Coding',monospace">신뢰수준 = 띠 만드는 절차의 적중률. 실측 비율은 표본 수가 늘수록 이론값에 수렴한다.</div>` +
      `</div>`;
  }
}

function renderLiveStats() {
  if (!katexReady) return;
  const k = window.katex;
  const r = (tex, dm) => k.renderToString(tex, { throwOnError: false, displayMode: !!dm });

  const { mu, sigma, n, level } = state;
  const z = Z_TABLE[level];
  const se = sigma / Math.sqrt(n);
  const half = z * se;

  liveStats.innerHTML =
    `<div style="display:flex; flex-direction:column; gap:6px; font-family:'D2Coding',monospace; font-size:12px">` +
      `<div>${r(`\\mu = ${fmt(mu)}, \\quad \\sigma = ${fmt(sigma)}, \\quad n = ${n}`, false)}</div>` +
      `<div>${r(`\\mathrm{SE} = \\sigma/\\sqrt{n} = ${fmt(se)}`, false)}</div>` +
      `<div>${r(`\\text{반폭} = z_{\\alpha/2}\\,\\mathrm{SE} = ${fmt(z)} \\cdot ${fmt(se)} = ${fmt(half)}`, false)}</div>` +
      `<div>${r(`\\text{평균 CI 폭} = ${fmt(2 * half)}`, false)}</div>` +
    `</div>`;
}

// ---------- stats UI ----------

function updateStatsUI() {
  const total = state.bands.length;
  const hit = state.hitCount;
  const miss = state.missCount;
  totalEl.textContent = String(total);
  hitEl.textContent = String(hit);
  missEl.textContent = String(miss);
  const lvlPct = (parseFloat(state.level) * 100).toFixed(0) + "%";
  if (total === 0) {
    theoryEl.textContent = `— / ${lvlPct}`;
    ratioPill.textContent = `0 / 0`;
  } else {
    theoryEl.textContent = `${pct(hit, total)} / ${lvlPct}`;
    ratioPill.textContent = `${hit} / ${total}  (${pct(hit, total)})`;
  }
}

function updateAlphaButtons() {
  alphaGrid.querySelectorAll(".alpha-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.level === state.level);
  });
}

// ---------- render loop ----------

let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const layout = getLayout();
  const dom = getDomain();
  clearBg(layout);
  drawAxis(layout, dom);
  drawBands(layout, dom);
  drawMuLine(layout, dom);
  updateStatsUI();
  renderLiveStats();
}

function loop(ts) {
  // auto sim — add bands gradually
  if (state.autoOn) {
    if (!state._lastAuto) state._lastAuto = ts;
    const dt = ts - state._lastAuto;
    state._lastAuto = ts;
    state.autoAccum += dt;
    // 60ms per sample
    const stride = 60;
    while (state.autoAccum >= stride) {
      pushBand(drawOneCI());
      state.autoAccum -= stride;
    }
    markDirty();
  } else {
    state._lastAuto = 0;
  }

  // continuous redraw while drop animation is recent
  if (state.bands.length > 0) {
    const last = state.bands[state.bands.length - 1];
    if (performance.now() - last.born < 360) markDirty();
  }

  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- input ----------

function syncSliders() {
  muSlider.value = String(state.mu);
  sigSlider.value = String(state.sigma);
  nSlider.value = String(state.n);
  muVal.textContent = fmt(state.mu);
  sigVal.textContent = fmt(state.sigma);
  nVal.textContent = String(state.n);
}

function refreshAll() {
  syncSliders();
  updateAlphaButtons();
  renderInterpCards();
  saveStateDebounced();
  markDirty();
}

// 슬라이더 변경 → 새 모수로 시뮬레이션 다발(50개)을 즉시 보강해
// 시각적 변화를 즉시 확인할 수 있게 한다.
function reseedAfterParamChange() {
  // 모수 변경 시 자동 초기화 + 새 분포 결과 즉시 반영
  resetSim();
  for (let i = 0; i < 50; i++) pushBand(drawOneCI());
  showToast('모수 변경 → 자동 초기화');
  markDirty();
}

let _toastTimer = null;
function showToast(msg) {
  let el = document.getElementById('reseed-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'reseed-toast';
    el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1A1A1A;color:#FFFCF5;padding:8px 14px;font-family:D2Coding,monospace;font-size:12px;border:3px solid #1A1A1A;box-shadow:4px 4px 0 #C75D2C;z-index:9999;letter-spacing:0.05em;pointer-events:none;opacity:0;transition:opacity 180ms';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 1100);
}

muSlider.addEventListener("input", () => {
  state.mu = parseInt(muSlider.value, 10);
  reseedAfterParamChange();
  refreshAll();
});
sigSlider.addEventListener("input", () => {
  state.sigma = parseInt(sigSlider.value, 10);
  reseedAfterParamChange();
  refreshAll();
});
nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  reseedAfterParamChange();
  refreshAll();
});

alphaGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".alpha-btn");
  if (!btn) return;
  state.level = btn.dataset.level;
  reseedAfterParamChange();
  refreshAll();
});

add1Btn.addEventListener("click", () => addSamples(1));
add10Btn.addEventListener("click", () => addSamples(10));
add100Btn.addEventListener("click", () => addSamples(100));

function setAuto(on) {
  state.autoOn = on;
  state.autoAccum = 0;
  state._lastAuto = 0;
  autoBtn.classList.toggle("on", on);
  autoBtn.textContent = `자동 시뮬레이션 (A): ${on ? "ON" : "OFF"}`;
  if (on) markDirty();
  saveStateDebounced();
}

autoBtn.addEventListener("click", () => setAuto(!state.autoOn));

resetBtn.addEventListener("click", () => {
  setAuto(false);
  resetSim();
  saveStateDebounced();
});

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  let handled = true;
  if (e.key === "ArrowLeft") {
    state.mu = clamp(state.mu - (e.shiftKey ? 5 : 1), 20, 80);
    refreshAll();
  } else if (e.key === "ArrowRight") {
    state.mu = clamp(state.mu + (e.shiftKey ? 5 : 1), 20, 80);
    refreshAll();
  } else if (e.key === "ArrowUp") {
    state.sigma = clamp(state.sigma + (e.shiftKey ? 5 : 1), 2, 25);
    refreshAll();
  } else if (e.key === "ArrowDown") {
    state.sigma = clamp(state.sigma - (e.shiftKey ? 5 : 1), 2, 25);
    refreshAll();
  } else if (e.key === "+" || e.key === "=") {
    state.n = clamp(state.n + (e.shiftKey ? 10 : 1), 5, 200);
    refreshAll();
  } else if (e.key === "-" || e.key === "_") {
    state.n = clamp(state.n - (e.shiftKey ? 10 : 1), 5, 200);
    refreshAll();
  } else if (e.key === "a" || e.key === "A") {
    setAuto(!state.autoOn);
  } else if (e.key === "r" || e.key === "R") {
    setAuto(false);
    resetSim();
  } else if (e.key === "t" || e.key === "T") {
    addSamples(100);
  } else if (e.code === "Space") {
    state.showInterp = !state.showInterp;
    renderInterpCards();
    saveStateDebounced();
  } else if (e.key === "1") {
    state.level = "0.90"; refreshAll();
  } else if (e.key === "2") {
    state.level = "0.95"; refreshAll();
  } else if (e.key === "3") {
    state.level = "0.99"; refreshAll();
  } else {
    handled = false;
  }
  if (handled) e.preventDefault();
});

window.addEventListener("resize", markDirty);

// ---------- storage ----------

let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 240);
}

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      mu: state.mu,
      sigma: state.sigma,
      n: state.n,
      level: state.level,
      autoOn: state.autoOn,
      showInterp: state.showInterp,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.mu === "number") state.mu = clamp(Math.round(s.mu), 20, 80);
      if (typeof s.sigma === "number") state.sigma = clamp(Math.round(s.sigma), 2, 25);
      if (typeof s.n === "number") state.n = clamp(Math.round(s.n), 5, 200);
      if (typeof s.level === "string" && Z_TABLE[s.level]) state.level = s.level;
      if (typeof s.showInterp === "boolean") state.showInterp = s.showInterp;
      // do not restore autoOn — start paused
    }
  } catch (_) {}
}

// ---------- bootstrap ----------

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderFormulas();
    renderInterpCards();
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
      renderInterpCards();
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
    syncSliders();
    updateAlphaButtons();
    setAuto(false); // ensure off label
    ensureKatex();
  });
} else {
  syncSliders();
  updateAlphaButtons();
  setAuto(false);
  ensureKatex();
}

// initial
syncSliders();
updateAlphaButtons();
// 초기 데모 띠 50개 — 시각 시연 보장 (활성화 이벤트와 무관)
if (state.bands.length === 0) {
  for (let i = 0; i < 50; i++) pushBand(drawOneCI());
}
markDirty();
requestAnimationFrame(loop);
