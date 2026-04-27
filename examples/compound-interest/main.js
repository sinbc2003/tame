// 단리·복리 — 시간이 만드는 차이 (Tier 1 .eduapp, Archetype A Soft Card)
// 단리: A_n = P(1 + rn)
// 복리: A_n = P(1 + r/m)^(mn)  — m: 연 복리 횟수
// 연속복리: A = P e^{rt}

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const pSlider = document.getElementById("p");
const rSlider = document.getElementById("r");
const nSlider = document.getElementById("n");
const pVal = document.getElementById("pVal");
const rVal = document.getElementById("rVal");
const nVal = document.getElementById("nVal");
const mVal = document.getElementById("mVal");
const periodSeg = document.getElementById("periodSeg");
const displaySeg = document.getElementById("displaySeg");
const show72 = document.getElementById("show72");
const showGuide = document.getElementById("showGuide");
const resetBtn = document.getElementById("resetBtn");
const subtitleEl = document.getElementById("subtitle");
const formulaMain = document.getElementById("formula-main");
const captionExtra = document.getElementById("captionExtra");
const legendCont = document.getElementById("legend-cont");

const simpleAmtEl = document.getElementById("simpleAmt");
const compoundAmtEl = document.getElementById("compoundAmt");
const gapAmtEl = document.getElementById("gapAmt");
const rule72El = document.getElementById("rule72Val");
const nLabel1 = document.getElementById("nLabel1");
const nLabel2 = document.getElementById("nLabel2");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",
};

// 원금 슬라이더 단계 — 1만원, 5만원, 10만원, ..., 1억원 (로그 스케일 비슷한 단계)
// index 0 ~ 60
const P_STEPS = (() => {
  const arr = [];
  // 만원 단위 단계 — 1, 2, 3, 5, 7 × 10^k
  const tens = [1, 2, 3, 5, 7];
  for (let k = 0; k <= 5; k++) {
    for (const t of tens) {
      const v = t * Math.pow(10, k); // 만원 단위
      arr.push(v * 10000);            // 원 단위
    }
  }
  arr.push(100000000); // 1억
  return arr;
})();

const DEFAULTS = {
  pIdx: 20,        // 100만원 근처
  r: 5.0,
  n: 30,
  m: 1,            // 1=연, 12=월, 365=일, 0=연속
  display: "all",  // all | simple | compound
  show72: true,
  showGuide: true,
};

let state = { ...DEFAULTS };

// --- Canvas + DPR -----------------------------------------------
let cw = 0, ch = 0;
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
  cw = rect.width;
  ch = rect.height;
}

// --- Math -------------------------------------------------------
function principal() {
  return P_STEPS[Math.max(0, Math.min(P_STEPS.length - 1, state.pIdx))];
}

function simpleAt(t) {
  // 단리 — 연속 시간 t (년)
  const P = principal();
  const r = state.r / 100;
  return P * (1 + r * t);
}

function compoundAt(t) {
  // 복리 — m회/년 복리. m=0이면 연속복리.
  const P = principal();
  const r = state.r / 100;
  if (state.m === 0) return P * Math.exp(r * t);
  const m = state.m;
  return P * Math.pow(1 + r / m, m * t);
}

function continuousAt(t) {
  const P = principal();
  const r = state.r / 100;
  return P * Math.exp(r * t);
}

// 두 배 되는 시점 (복리, 현재 주기 기준)
function doublingTimeExact() {
  const r = state.r / 100;
  if (r <= 0) return Infinity;
  if (state.m === 0) return Math.log(2) / r;
  const m = state.m;
  // (1 + r/m)^{m t} = 2  →  t = ln 2 / (m ln(1 + r/m))
  return Math.log(2) / (m * Math.log(1 + r / m));
}
function doublingTime72() {
  const r = state.r;
  if (r <= 0) return Infinity;
  return 72 / r;
}

// --- Formatting -------------------------------------------------
function formatKRW(n) {
  // 한국식 단위 — 원/만원/억원
  if (!isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 1e8) {
    const eok = abs / 1e8;
    return sign + (eok >= 100 ? eok.toFixed(0) : eok.toFixed(eok >= 10 ? 1 : 2)) + "억원";
  }
  if (abs >= 1e4) {
    const man = abs / 1e4;
    return sign + (man >= 1000 ? Math.round(man).toLocaleString("ko-KR") : man.toFixed(man >= 100 ? 0 : 1)) + "만원";
  }
  return sign + Math.round(abs).toLocaleString("ko-KR") + "원";
}

function formatKRWLong(n) {
  // 콤마 + 한국식 단위 병기
  if (!isFinite(n)) return "—";
  const rounded = Math.round(n);
  return rounded.toLocaleString("ko-KR") + "원 (" + formatKRW(n) + ")";
}

function formatYears(t) {
  if (!isFinite(t)) return "∞";
  if (t >= 100) return t.toFixed(0) + "년";
  if (t >= 10) return t.toFixed(1) + "년";
  return t.toFixed(2) + "년";
}

// --- Drawing ----------------------------------------------------
function buildPlot() {
  const padL = 78, padR = 28, padT = 22, padB = 38;
  const w = Math.max(1, cw - padL - padR);
  const h = Math.max(1, ch - padT - padB);
  const xMin = 0;
  const xMax = Math.max(state.n + 2, 6);

  // y 범위 — 50년 끝까지의 max를 본다 (시연 일관성)
  const tEnd = Math.min(50, xMax);
  const candidates = [
    simpleAt(tEnd),
    compoundAt(tEnd),
    continuousAt(tEnd),
    principal() * 1.1,
  ];
  let yMax = Math.max(...candidates);
  if (!isFinite(yMax) || yMax <= 0) yMax = principal() * 2;
  // 약간 위로 여유
  yMax *= 1.06;
  const yMin = 0;
  return { x0: padL, y0: padT, w, h, xMin, xMax, yMin, yMax };
}

function mapX(x, plot) {
  return plot.x0 + ((x - plot.xMin) / (plot.xMax - plot.xMin)) * plot.w;
}
function mapY(y, plot) {
  return plot.y0 + plot.h - ((y - plot.yMin) / (plot.yMax - plot.yMin)) * plot.h;
}

function niceStep(span, target) {
  if (span <= 0) return 1;
  const rough = span / (target || 6);
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  let nice = 1;
  if (norm < 1.5) nice = 1;
  else if (norm < 3) nice = 2;
  else if (norm < 7) nice = 5;
  else nice = 10;
  return nice * mag;
}

function drawGridAndAxes(plot) {
  // background
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, cw, ch);

  // grid lines
  ctx.strokeStyle = COLOR.paper2;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const xStep = niceStep(plot.xMax - plot.xMin, 8);
  for (let x = 0; x <= plot.xMax; x += xStep) {
    const px = Math.round(mapX(x, plot)) + 0.5;
    ctx.moveTo(px, plot.y0);
    ctx.lineTo(px, plot.y0 + plot.h);
  }
  const yStep = niceStep(plot.yMax - plot.yMin, 6);
  for (let y = 0; y <= plot.yMax; y += yStep) {
    const py = Math.round(mapY(y, plot)) + 0.5;
    ctx.moveTo(plot.x0, py);
    ctx.lineTo(plot.x0 + plot.w, py);
  }
  ctx.stroke();

  // border
  ctx.strokeStyle = COLOR.border;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(plot.x0 + 0.5, plot.y0 + 0.5, plot.w, plot.h);

  // x-axis tick labels
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = 0; x <= plot.xMax; x += xStep) {
    const px = mapX(x, plot);
    ctx.fillText(String(Math.round(x)), px, plot.y0 + plot.h + 6);
  }
  ctx.fillStyle = COLOR.curve;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText("기간 (년)", plot.x0 + plot.w, plot.y0 + plot.h + 22);

  // y-axis tick labels
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = 0; y <= plot.yMax; y += yStep) {
    const py = mapY(y, plot);
    ctx.fillText(formatKRW(y), plot.x0 - 6, py);
  }
  ctx.fillStyle = COLOR.curve;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("잔액", plot.x0 - 8, plot.y0 - 6);
}

function drawCurve(plot, fn, color, lineWidth, dashed) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  let first = true;
  // 픽셀 단위 샘플
  for (let px = 0; px <= plot.w; px += 1) {
    const t = plot.xMin + (px / plot.w) * (plot.xMax - plot.xMin);
    const y = fn(t);
    if (!isFinite(y)) { first = true; continue; }
    if (y < plot.yMin || y > plot.yMax) {
      // 화면 밖이면 클립
      const clamped = Math.max(plot.yMin, Math.min(plot.yMax, y));
      const sy = mapY(clamped, plot);
      const sx = plot.x0 + px;
      if (first) { ctx.moveTo(sx, sy); first = false; }
      else ctx.lineTo(sx, sy);
      // 화면 위로 나가면 그 다음 점부터 끊는 게 맞지만, 시각적 연결을 위해 클램프
      continue;
    }
    const sx = plot.x0 + px;
    const sy = mapY(y, plot);
    if (first) { ctx.moveTo(sx, sy); first = false; }
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  if (dashed) ctx.setLineDash([]);
}

function drawCurrentGuide(plot) {
  if (!state.showGuide) return;
  const x = state.n;
  const px = mapX(x, plot);
  ctx.strokeStyle = "rgba(165, 127, 76, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, plot.y0);
  ctx.lineTo(px, plot.y0 + plot.h);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = COLOR.primary;
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`n=${state.n}`, px + 4, plot.y0 + 2);
}

function drawDoublingMarkers(plot) {
  if (!state.show72) return;
  const tExact = doublingTimeExact();
  const t72 = doublingTime72();
  const P2 = 2 * principal();

  // 2P 가로선
  if (P2 >= plot.yMin && P2 <= plot.yMax) {
    const py = mapY(P2, plot);
    ctx.strokeStyle = "rgba(212, 163, 92, 0.55)";
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(plot.x0, py);
    ctx.lineTo(plot.x0 + plot.w, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLOR.highlight;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("2P", plot.x0 + 4, py - 2);
  }

  // 실제 두 배 시점 마커
  if (isFinite(tExact) && tExact >= plot.xMin && tExact <= plot.xMax) {
    const px = mapX(tExact, plot);
    const py = mapY(P2, plot);
    ctx.strokeStyle = COLOR.curve;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, plot.y0 + plot.h);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = COLOR.curve;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOR.curve;
    ctx.font = "10.5px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`실제 ${formatYears(tExact)}`, px, plot.y0 + plot.h + 4);
  }

  // 72의 법칙 추정 마커
  if (isFinite(t72) && t72 >= plot.xMin && t72 <= plot.xMax) {
    const px = mapX(t72, plot);
    ctx.strokeStyle = "rgba(199, 93, 44, 0.65)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, plot.y0);
    ctx.lineTo(px, plot.y0 + plot.h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLOR.accent;
    ctx.font = "10.5px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`72/r=${formatYears(t72)}`, px, plot.y0 + 2);
  }
}

function drawCurrentDots(plot) {
  const t = state.n;
  const sVal = simpleAt(t);
  const cVal = compoundAt(t);

  if (state.display !== "compound") {
    if (sVal >= plot.yMin && sVal <= plot.yMax) {
      const px = mapX(t, plot);
      const py = mapY(sVal, plot);
      ctx.fillStyle = COLOR.success;
      ctx.strokeStyle = COLOR.paper;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (state.display !== "simple") {
    if (cVal >= plot.yMin && cVal <= plot.yMax) {
      const px = mapX(t, plot);
      const py = mapY(cVal, plot);
      ctx.fillStyle = COLOR.curve;
      ctx.strokeStyle = COLOR.paper;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

// --- Render -----------------------------------------------------
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const plot = buildPlot();
  drawGridAndAxes(plot);

  if (state.show72) drawDoublingMarkers(plot);
  if (state.showGuide) drawCurrentGuide(plot);

  // 단리 직선
  if (state.display !== "compound") {
    drawCurve(plot, simpleAt, COLOR.success, 2.6, false);
  }
  // 복리 곡선
  if (state.display !== "simple") {
    drawCurve(plot, compoundAt, COLOR.curve, 3.2, false);
  }
  // 연속복리 — 별도 곡선 (m이 0이 아닐 때만)
  if (state.display === "all" && state.m !== 0) {
    drawCurve(plot, continuousAt, COLOR.accent, 1.8, true);
    legendCont.style.display = "";
  } else if (state.m === 0) {
    // m=0이면 복리 곡선 자체가 연속복리 — 별도 점선 의미 없음
    legendCont.style.display = "none";
  } else {
    legendCont.style.display = state.display === "all" ? "" : "none";
  }

  drawCurrentDots(plot);

  updateStatusValues();
  renderDynamicFormulas();
}

function updateStatusValues() {
  const t = state.n;
  const sVal = simpleAt(t);
  const cVal = compoundAt(t);
  const gap = cVal - sVal;
  const ratio = sVal > 0 ? cVal / sVal : 0;

  pVal.textContent = formatKRW(principal());
  rVal.textContent = state.r.toFixed(1) + "%";
  nVal.textContent = state.n + "년";
  mVal.textContent = state.m === 1 ? "연 1회" : state.m === 12 ? "월 1회" : state.m === 365 ? "일 1회" : "연속";

  nLabel1.textContent = state.n;
  nLabel2.textContent = state.n;

  simpleAmtEl.textContent = formatKRW(sVal);
  simpleAmtEl.title = formatKRWLong(sVal);
  compoundAmtEl.textContent = formatKRW(cVal);
  compoundAmtEl.title = formatKRWLong(cVal);

  if (gap >= 0) {
    gapAmtEl.textContent = `+${formatKRW(gap)} (×${ratio.toFixed(2)})`;
  } else {
    gapAmtEl.textContent = `${formatKRW(gap)} (×${ratio.toFixed(2)})`;
  }
  gapAmtEl.title = `복리 − 단리 = ${formatKRWLong(gap)}, 비율 ${ratio.toFixed(3)}`;

  const tExact = doublingTimeExact();
  const t72 = doublingTime72();
  if (isFinite(tExact) && isFinite(t72)) {
    rule72El.textContent = `72/r=${formatYears(t72)} · 실제=${formatYears(tExact)}`;
  } else {
    rule72El.textContent = "이자율 0";
  }
  rule72El.title = `72의 법칙 추정 ${formatYears(t72)} vs 실제 ${formatYears(tExact)}`;

  // caption extra — 복리 우위 코멘트
  if (state.r > 0) {
    captionExtra.textContent = `복리가 단리보다 ${formatKRW(gap)} 더 많음`;
  } else {
    captionExtra.textContent = "";
  }
}

// --- KaTeX ------------------------------------------------------
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) {
      katexReady = true;
      clearInterval(t);
      cb();
    }
  }, 30);
}

function renderStaticFormulas() {
  if (!katexReady) return;
  const law1 = document.getElementById("law-1");
  const law2 = document.getElementById("law-2");
  const law3 = document.getElementById("law-3");
  const law4 = document.getElementById("law-4");
  const law5 = document.getElementById("law-5");
  katex.render("\\text{단리: } A_n = P(1 + rn)", law1, { throwOnError: false });
  katex.render("\\text{복리: } A_n = P\\left(1 + \\dfrac{r}{m}\\right)^{mn}", law2, { throwOnError: false });
  katex.render("\\text{연속복리: } A = P\\,e^{rt}", law3, { throwOnError: false });
  katex.render("e = \\lim_{n\\to\\infty}\\left(1 + \\dfrac{1}{n}\\right)^{n}", law4, { throwOnError: false });
  katex.render("T_2 \\approx \\dfrac{72}{r\\,(\\%)} \\quad (\\text{72의 법칙})", law5, { throwOnError: false });

  // 부제 인라인 — 등비수열·복리 식 표기
  if (subtitleEl) {
    subtitleEl.innerHTML = "";
    const span = document.createElement("span");
    katex.render("\\text{등비수열 } A_n = P(1+r)^n \\text{ — 시간이 만드는 격차의 폭발}", span, { throwOnError: false });
    subtitleEl.appendChild(span);
  }
}

function renderDynamicFormulas() {
  if (!katexReady) return;
  // 헤더 메인 — 현재 슬라이더 값 대입
  const P = principal();
  const r = state.r / 100;
  const n = state.n;
  const Pman = (P / 10000).toFixed(0);
  let tex;
  if (state.m === 0) {
    tex = `A = ${Pman}\\text{만} \\cdot e^{${r.toFixed(3)} \\cdot ${n}}`;
  } else if (state.m === 1) {
    tex = `A_{${n}} = ${Pman}\\text{만} \\cdot (1 + ${r.toFixed(3)})^{${n}}`;
  } else {
    const m = state.m;
    tex = `A_{${n}} = ${Pman}\\text{만} \\cdot \\left(1 + \\dfrac{${r.toFixed(3)}}{${m}}\\right)^{${m}\\cdot ${n}}`;
  }
  katex.render(tex, formulaMain, { displayMode: false, throwOnError: false });
}

// --- Events -----------------------------------------------------
pSlider.addEventListener("input", () => {
  state.pIdx = parseInt(pSlider.value, 10);
  render();
  saveStateDebounced();
});
rSlider.addEventListener("input", () => {
  state.r = parseFloat(rSlider.value);
  render();
  saveStateDebounced();
});
nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  render();
  saveStateDebounced();
});

periodSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-m]");
  if (!btn) return;
  setPeriod(parseInt(btn.dataset.m, 10));
});

displaySeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-d]");
  if (!btn) return;
  setDisplay(btn.dataset.d);
});

show72.addEventListener("change", () => {
  state.show72 = show72.checked;
  render();
  saveStateDebounced();
});

showGuide.addEventListener("change", () => {
  state.showGuide = showGuide.checked;
  render();
  saveStateDebounced();
});

resetBtn.addEventListener("click", () => {
  state = { ...DEFAULTS };
  syncControls();
  render();
  saveStateDebounced();
});

// 시나리오 카드
document.querySelectorAll(".scenario-card").forEach((btn) => {
  btn.addEventListener("click", () => {
    const scn = btn.dataset.scn;
    if (scn === "basic") {
      state.pIdx = findClosestPIdx(100000);   // 10만원
      state.r = 5; state.n = 30; state.m = 1;
    } else if (scn === "explosive") {
      state.pIdx = findClosestPIdx(1000000);  // 100만원
      state.r = 10; state.n = 50; state.m = 1;
    } else if (scn === "rule72") {
      state.r = 6; state.n = 12; state.m = 1;
      state.show72 = true;
    } else if (scn === "continuous") {
      state.pIdx = findClosestPIdx(1000000);
      state.r = 8; state.n = 30; state.m = 0;
    }
    state.display = "all";
    syncControls();
    render();
    saveStateDebounced();
  });
});

function findClosestPIdx(target) {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < P_STEPS.length; i++) {
    const d = Math.abs(P_STEPS[i] - target);
    if (d < bestDiff) { bestDiff = d; bestIdx = i; }
  }
  return bestIdx;
}

function setPeriod(m) {
  state.m = m;
  syncSegmentActive(periodSeg, "m", m);
  render();
  saveStateDebounced();
}
function setDisplay(d) {
  state.display = d;
  syncSegmentActive(displaySeg, "d", d);
  render();
  saveStateDebounced();
}
function syncSegmentActive(seg, attr, val) {
  seg.querySelectorAll("button").forEach((b) => {
    const v = attr === "m" ? parseInt(b.dataset.m, 10) : b.dataset.d;
    b.classList.toggle("active", v === val);
  });
}

function syncControls() {
  pSlider.value = state.pIdx;
  rSlider.value = state.r;
  nSlider.value = state.n;
  show72.checked = state.show72;
  showGuide.checked = state.showGuide;
  syncSegmentActive(periodSeg, "m", state.m);
  syncSegmentActive(displaySeg, "d", state.display);
}

// --- Keyboard ---------------------------------------------------
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    const step = e.shiftKey ? 5 : 1;
    state.n = Math.max(1, state.n - step);
    syncControls(); render(); saveStateDebounced();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    const step = e.shiftKey ? 5 : 1;
    state.n = Math.min(50, state.n + step);
    syncControls(); render(); saveStateDebounced();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    const step = e.shiftKey ? 1 : 0.1;
    state.r = Math.min(20, +(state.r + step).toFixed(2));
    syncControls(); render(); saveStateDebounced();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    const step = e.shiftKey ? 1 : 0.1;
    state.r = Math.max(0.5, +(state.r - step).toFixed(2));
    syncControls(); render(); saveStateDebounced();
  } else if (e.key === "p" || e.key === "P") {
    e.preventDefault();
    state.pIdx = (state.pIdx + 5) % P_STEPS.length;
    syncControls(); render(); saveStateDebounced();
  } else if (e.key === "m" || e.key === "M") {
    e.preventDefault();
    const order = [1, 12, 365, 0];
    const cur = order.indexOf(state.m);
    setPeriod(order[(cur + 1) % order.length]);
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetBtn.click();
  } else if (e.key === "1") { setDisplay("all"); }
  else if (e.key === "2") { setDisplay("simple"); }
  else if (e.key === "3") { setDisplay("compound"); }
});

window.addEventListener("resize", render);

// --- Persistence ------------------------------------------------
let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!window.tame || !window.tame.storage) return;
    await window.tame.storage.set("state", { ...state });
  }, 200);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.pIdx === "number") state.pIdx = s.pIdx;
        if (typeof s.r === "number") state.r = s.r;
        if (typeof s.n === "number") state.n = s.n;
        if (typeof s.m === "number") state.m = s.m;
        if (typeof s.display === "string") state.display = s.display;
        if (typeof s.show72 === "boolean") state.show72 = s.show72;
        if (typeof s.showGuide === "boolean") state.showGuide = s.showGuide;
      }
    } catch (_) { /* ignore */ }
    syncControls();
    render();
  });
}

// --- Boot -------------------------------------------------------
syncControls();
render();
whenKatex(() => {
  renderStaticFormulas();
  render();
});
