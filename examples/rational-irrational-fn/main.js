// 유리함수와 무리함수 그래프 — Tier 1 .eduapp
// 유리함수: y = k/(x - p) + q
// 무리함수: y = a√(x - p) + q

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const kSlider = document.getElementById("k");
const aSlider = document.getElementById("a");
const pSlider = document.getElementById("p");
const qSlider = document.getElementById("q");
const kVal = document.getElementById("kVal");
const aVal = document.getElementById("aVal");
const pVal = document.getElementById("pVal");
const qVal = document.getElementById("qVal");
const kWarn = document.getElementById("kWarn");
const aWarn = document.getElementById("aWarn");
const grpK = document.getElementById("grp-k");
const grpA = document.getElementById("grp-a");
const showBase = document.getElementById("showBase");
const showDomain = document.getElementById("showDomain");
const resetBtn = document.getElementById("resetBtn");
const formulaMain = document.getElementById("formula-main");
const subtitleEq = document.getElementById("subtitleEq");
const nowBox = document.getElementById("now");
const modeTabs = document.getElementById("modeTabs");
const modeRadios = modeTabs.querySelectorAll('input[name="mode"]');
const modeLabels = modeTabs.querySelectorAll("label");
const legendRat = document.getElementById("legend-rat");
const legendIrr = document.getElementById("legend-irr");

const VIEW = { xMin: -8, xMax: 8, yMin: -6, yMax: 6 };
// p, q에 따라 동적으로 시야창 확장
function updateView() {
  const ap = Math.abs(state.p) + 2;
  const aq = Math.abs(state.q) + 2;
  const xR = Math.max(8, ap + 6);
  const yR = Math.max(6, aq + 4);
  VIEW.xMin = -xR; VIEW.xMax = xR;
  VIEW.yMin = -yR; VIEW.yMax = yR;
}
const DEFAULTS = {
  mode: "rat",
  k: 2,
  a: 1,
  p: 0,
  q: 0,
  showBase: true,
  showDomain: true,
};

const COLOR = {
  rat: "#6B4F2E",      // curve — 유리함수
  irr: "#6B7E4E",      // success — 무리함수
  base: "#B89A6F",     // soft — 기본곡선
  asym: "#C75D2C",     // accent — 점근선
  domain: "rgba(107, 126, 78, 0.15)",   // 무리함수 정의역 영역
  startPt: "#C75D2C",
  axis: "#8B7355",
  grid: "#EFE7D2",
  paper: "#FFFCF5",
  ink: "#3E2C1B",
};

let state = { ...DEFAULTS };

// === ghost(이전 값) 추적 — 슬라이더 변화 시각 강조 ===
const ghost = {
  k: null, a: null, p: null, q: null,
  triggeredAt: 0, // performance.now()
  ttl: 700,       // ms
};
function setGhost(prevSnapshot) {
  ghost.k = prevSnapshot.k;
  ghost.a = prevSnapshot.a;
  ghost.p = prevSnapshot.p;
  ghost.q = prevSnapshot.q;
  ghost.triggeredAt = performance.now();
  // 잠시 뒤 깜박임 끝나면 다시 그리기
  setTimeout(() => render(), ghost.ttl + 30);
}

// --- Canvas + DPR ---------------------------------------------
let cw = 0, ch = 0;
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width;
  ch = rect.height;
}

function fromX(x) { return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * cw; }
function fromY(y) { return ch - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * ch; }
function toX(px) { return VIEW.xMin + (px / cw) * (VIEW.xMax - VIEW.xMin); }

// --- Drawing --------------------------------------------------
function drawGrid() {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const px = Math.round(fromX(x)) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, ch);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    const py = Math.round(fromY(y)) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(cw, py);
  }
  ctx.stroke();

  ctx.strokeStyle = COLOR.axis;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0));
  ctx.lineTo(cw, fromY(0));
  ctx.moveTo(fromX(0), 0);
  ctx.lineTo(fromX(0), ch);
  ctx.stroke();

  ctx.fillStyle = COLOR.curve;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x), fromY(0) + 13);
  }
  ctx.textAlign = "left";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0) + 4, fromY(y) - 2);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = COLOR.axis;
  ctx.fillText("O", fromX(0) - 4, fromY(0) + 13);
}

function drawAsymptotes(p, q) {
  ctx.strokeStyle = "rgba(199, 93, 44, 0.65)";
  ctx.setLineDash([8, 5]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  // 수직 점근선 x = p
  ctx.moveTo(fromX(p), 0);
  ctx.lineTo(fromX(p), ch);
  // 수평 점근선 y = q
  ctx.moveTo(0, fromY(q));
  ctx.lineTo(cw, fromY(q));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = COLOR.asym;
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`x = ${formatNumber(p, 1)}`, fromX(p) + 5, 14);
  ctx.textAlign = "right";
  ctx.fillText(`y = ${formatNumber(q, 1)}`, cw - 8, fromY(q) - 4);
}

// 유리함수 그리기 (분기 두 개로 나눠서)
function drawRational(k, p, q, color, lineWidth, dashed) {
  if (Math.abs(k) < 0.001) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 4]);

  // 좌측 분기 (x < p)
  drawRationalBranch(k, p, q, "left");
  // 우측 분기 (x > p)
  drawRationalBranch(k, p, q, "right");

  if (dashed) ctx.setLineDash([]);
}

function drawRationalBranch(k, p, q, side) {
  const yLo = VIEW.yMin - 50;
  const yHi = VIEW.yMax + 50;
  const px_p = fromX(p);
  const buf = 1.2; // 점근선에서 약간 떨어진 픽셀
  const startPx = side === "left" ? 0 : Math.max(0, Math.ceil(px_p + buf));
  const endPx = side === "left" ? Math.min(cw, Math.floor(px_p - buf)) : cw;
  if (startPx >= endPx) return;

  ctx.beginPath();
  let first = true;
  for (let px = startPx; px <= endPx; px++) {
    const x = toX(px);
    const denom = x - p;
    if (Math.abs(denom) < 1e-6) { first = true; continue; }
    const y = k / denom + q;
    if (!isFinite(y) || y < yLo || y > yHi) { first = true; continue; }
    const py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// 무리함수 정의역 영역 (음영)
function drawIrrationalDomain(a, p) {
  if (Math.abs(a) < 0.001) return;
  // a > 0 이면 x ≥ p, a < 0 이면 x ≥ p (정의역은 같음 — a 부호는 반사 방향)
  // 사실: y = a√(x-p) + q 의 정의역은 a 부호와 관계없이 x ≥ p
  ctx.fillStyle = COLOR.domain;
  const px = fromX(p);
  ctx.fillRect(Math.max(0, px), 0, Math.max(0, cw - Math.max(0, px)), ch);

  // 정의역 경계선
  ctx.strokeStyle = "rgba(107, 126, 78, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px, 0);
  ctx.lineTo(px, ch);
  ctx.stroke();
}

function drawIrrational(a, p, q, color, lineWidth, dashed) {
  if (Math.abs(a) < 0.001) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 4]);

  const yLo = VIEW.yMin - 50;
  const yHi = VIEW.yMax + 50;
  const startPx = Math.max(0, Math.ceil(fromX(p)));

  ctx.beginPath();
  let first = true;
  for (let px = startPx; px <= cw; px++) {
    const x = toX(px);
    const t = x - p;
    if (t < 0) continue;
    const y = a * Math.sqrt(t) + q;
    if (!isFinite(y) || y < yLo || y > yHi) { first = true; continue; }
    const py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  if (dashed) ctx.setLineDash([]);
}

function drawStartPoint(p, q) {
  if (p < VIEW.xMin - 0.5 || p > VIEW.xMax + 0.5) return;
  if (q < VIEW.yMin - 0.5 || q > VIEW.yMax + 0.5) return;
  const cx = fromX(p);
  const cy = fromY(q);
  ctx.fillStyle = COLOR.startPt;
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = COLOR.ink;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`(${formatNumber(p, 1)}, ${formatNumber(q, 1)})`, cx + 9, cy - 8);
}

function drawAsymCenter(p, q) {
  // 유리함수 중심점 표시 (점근선 교차점)
  const cx = fromX(p);
  const cy = fromY(q);
  ctx.strokeStyle = COLOR.asym;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.stroke();
}

// --- Format / Tex ---------------------------------------------
function formatNumber(n, digits) {
  const d = digits ?? (Math.abs(n) < 10 ? 1 : 0);
  return n.toFixed(d).replace(/\.0+$/, "").replace(/(\.[0-9]*[1-9])0+$/, "$1");
}

function texSignedLinear(p) {
  // (x - p) 표현 (p의 부호 자연스럽게)
  if (Math.abs(p) < 0.05) return "x";
  if (p > 0) return `x - ${formatNumber(p, 1)}`;
  return `x + ${formatNumber(-p, 1)}`;
}

function texSignedConst(q) {
  if (Math.abs(q) < 0.05) return "";
  return q > 0 ? ` + ${formatNumber(q, 1)}` : ` - ${formatNumber(-q, 1)}`;
}

function buildRationalTex(k, p, q) {
  const numStr = k === 1 ? "1" : k === -1 ? "-1" : formatNumber(k, 1);
  return `y = \\dfrac{${numStr}}{${texSignedLinear(p)}}${texSignedConst(q)}`;
}

function buildIrrationalTex(a, p, q) {
  let s = "y = ";
  if (Math.abs(a - 1) < 0.05) s += "";
  else if (Math.abs(a + 1) < 0.05) s += "-";
  else s += formatNumber(a, 1);
  s += `\\sqrt{${texSignedLinear(p)}}`;
  s += texSignedConst(q);
  return s;
}

// --- KaTeX rendering ------------------------------------------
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

function renderHeaderFormula(mode, k, a, p, q) {
  if (!katexReady) return;
  let tex = "";
  if (mode === "rat") tex = buildRationalTex(k, p, q);
  else if (mode === "irr") tex = buildIrrationalTex(a, p, q);
  else tex = `\\begin{aligned}&${buildRationalTex(k, p, q)} \\\\ &${buildIrrationalTex(a, p, q)}\\end{aligned}`;
  katex.render(tex, formulaMain, { displayMode: true, throwOnError: false });
}

function renderSubtitleEq(mode) {
  if (!katexReady) return;
  let html = "";
  if (mode === "rat") {
    html = katex.renderToString("y = \\dfrac{k}{x-p} + q", { throwOnError: false });
  } else if (mode === "irr") {
    html = katex.renderToString("y = a\\sqrt{x-p} + q", { throwOnError: false });
  } else {
    html = katex.renderToString("y = \\dfrac{k}{x-p} + q", { throwOnError: false }) +
           " &nbsp; · &nbsp; " +
           katex.renderToString("y = a\\sqrt{x-p} + q", { throwOnError: false });
  }
  subtitleEq.innerHTML = html + " &nbsp;— 슬라이더로 점근선·정의역을 시연";
}

function renderStaticInfo() {
  if (!katexReady) return;
  // 정의 카드
  const defRat = document.getElementById("def-rat");
  const defIrr = document.getElementById("def-irr");
  const defShift = document.getElementById("def-shift");
  defRat.innerHTML = "유리: " + katex.renderToString(
    "y = \\dfrac{k}{x-p} + q,\\ \\ x \\ne p,\\ \\ \\text{점근선}\\ x=p,\\ y=q",
    { throwOnError: false }
  );
  defIrr.innerHTML = "무리: " + katex.renderToString(
    "y = a\\sqrt{x-p} + q,\\ \\ x \\ge p,\\ \\ \\text{시작점}\\ (p,\\,q)",
    { throwOnError: false }
  );
  defShift.innerHTML = "이동: " + katex.renderToString(
    "(x-p)\\Rightarrow\\ \\text{오른쪽}\\ p,\\ \\ +q\\Rightarrow\\ \\text{위로}\\ q",
    { throwOnError: false }
  );
}

function renderNow(mode, k, a, p, q) {
  let parts = [`모드: ${modeLabelText(mode)}`];
  if (mode === "rat" || mode === "both") {
    parts.push(`유리: 정의역 $x \\ne ${formatNumber(p, 1)}$, 치역 $y \\ne ${formatNumber(q, 1)}$, 점근선 $x=${formatNumber(p, 1)}$ · $y=${formatNumber(q, 1)}$`);
  }
  if (mode === "irr" || mode === "both") {
    let dom, ran;
    if (Math.abs(a) < 0.001) {
      dom = `$x \\ge ${formatNumber(p, 1)}$`;
      ran = `$y = ${formatNumber(q, 1)}$`;
    } else if (a > 0) {
      dom = `$x \\ge ${formatNumber(p, 1)}$`;
      ran = `$y \\ge ${formatNumber(q, 1)}$`;
    } else {
      dom = `$x \\ge ${formatNumber(p, 1)}$`;
      ran = `$y \\le ${formatNumber(q, 1)}$`;
    }
    parts.push(`무리: 정의역 ${dom}, 치역 ${ran}, 시작점 $(${formatNumber(p, 1)}, ${formatNumber(q, 1)})$`);
  }
  nowBox.textContent = parts.join("  ·  ");
}

function modeLabelText(mode) {
  if (mode === "rat") return "유리함수";
  if (mode === "irr") return "무리함수";
  return "둘 다";
}

// --- Render ---------------------------------------------------
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  updateView();
  const { mode, k, a, p, q } = state;

  drawGrid();

  // 무리함수 정의역 영역 (배경)
  if ((mode === "irr" || mode === "both") && showDomain.checked) {
    drawIrrationalDomain(a, p);
  }

  // 점근선 (유리)
  if (mode === "rat" || mode === "both") {
    drawAsymptotes(p, q);
  }

  // 기본 그래프 동시 표시 (p=q=0)
  if (showBase.checked) {
    if (mode === "rat" || mode === "both") {
      drawRational(k, 0, 0, COLOR.base, 1.6, true);
    }
    if (mode === "irr" || mode === "both") {
      drawIrrational(a, 0, 0, COLOR.base, 1.6, true);
    }
  }

  // 잔상(ghost) 곡선 — 직전 값을 흐리게 잠시 보여줌
  const now = performance.now();
  const elapsed = now - ghost.triggeredAt;
  if (ghost.k !== null && elapsed < ghost.ttl) {
    const fade = 1 - elapsed / ghost.ttl; // 1 → 0
    ctx.save();
    ctx.globalAlpha = 0.45 * fade;
    if (mode === "rat" || mode === "both") {
      drawRational(ghost.k, ghost.p, ghost.q, COLOR.accent, 2.4, true);
    }
    if (mode === "irr" || mode === "both") {
      drawIrrational(ghost.a, ghost.p, ghost.q, COLOR.accent, 2.4, true);
    }
    ctx.restore();
    if (elapsed < ghost.ttl) requestAnimationFrame(render);
  }

  // 본 곡선
  if (mode === "rat" || mode === "both") {
    drawRational(k, p, q, COLOR.rat, 3, false);
    drawAsymCenter(p, q);
  }
  if (mode === "irr" || mode === "both") {
    drawIrrational(a, p, q, COLOR.irr, 3, false);
    drawStartPoint(p, q);
  }

  // 텍스트 값
  kVal.textContent = formatNumber(k, 1);
  aVal.textContent = formatNumber(a, 1);
  pVal.textContent = formatNumber(p, 1);
  qVal.textContent = formatNumber(q, 1);

  if (Math.abs(k) < 0.05) kWarn.classList.remove("hidden");
  else kWarn.classList.add("hidden");
  if (Math.abs(a) < 0.05) aWarn.classList.remove("hidden");
  else aWarn.classList.add("hidden");

  // 모드별 슬라이더 활성/비활성 시각
  applyModeUI(mode);

  renderHeaderFormula(mode, k, a, p, q);
  renderSubtitleEq(mode);
  renderNow(mode, k, a, p, q);
}

function applyModeUI(mode) {
  // k는 유리/둘다에서 활성, a는 무리/둘다에서 활성
  if (mode === "rat") {
    grpK.classList.remove("disabled");
    grpA.classList.add("disabled");
  } else if (mode === "irr") {
    grpK.classList.add("disabled");
    grpA.classList.remove("disabled");
  } else {
    grpK.classList.remove("disabled");
    grpA.classList.remove("disabled");
  }

  // 탭 활성 표시
  modeLabels.forEach((lbl) => {
    if (lbl.dataset.mode === mode) lbl.classList.add("active");
    else lbl.classList.remove("active");
  });

  // 범례 표시
  if (mode === "rat") {
    legendRat.parentElement.style.display = "";
    legendIrr.parentElement.style.display = "none";
  } else if (mode === "irr") {
    legendRat.parentElement.style.display = "none";
    legendIrr.parentElement.style.display = "";
  } else {
    legendRat.parentElement.style.display = "";
    legendIrr.parentElement.style.display = "";
  }
}

// --- Events ---------------------------------------------------
function syncStateFromInputs() {
  state.k = parseFloat(kSlider.value);
  state.a = parseFloat(aSlider.value);
  state.p = parseFloat(pSlider.value);
  state.q = parseFloat(qSlider.value);
  state.showBase = showBase.checked;
  state.showDomain = showDomain.checked;
  modeRadios.forEach((r) => { if (r.checked) state.mode = r.value; });
}

[kSlider, aSlider, pSlider, qSlider, showBase, showDomain].forEach((el) => {
  el.addEventListener("input", () => {
    // 슬라이더 시작 시점 한 번만 ghost 잡기 (연속 input은 무시)
    if (el.tagName === "INPUT" && el.type === "range") {
      const sinceTrigger = performance.now() - ghost.triggeredAt;
      if (sinceTrigger > 250) {
        setGhost({ k: state.k, a: state.a, p: state.p, q: state.q });
      }
    }
    syncStateFromInputs();
    render();
    saveStateDebounced();
  });
});

modeRadios.forEach((r) => {
  r.addEventListener("change", () => {
    // 즉시 라벨 active 동기화 (빠른 클릭 시 두 탭 동시 active 버그 방지)
    modeLabels.forEach((lbl) => {
      lbl.classList.toggle("active", lbl.dataset.mode === r.value && r.checked);
    });
    syncStateFromInputs();
    render();
    saveStateDebounced();
  });
});

// 라벨 클릭도 즉시 동기화 (라디오 change 이벤트 전에 시각 갱신)
modeLabels.forEach((lbl) => {
  lbl.addEventListener("click", () => {
    modeLabels.forEach((l) => l.classList.toggle("active", l === lbl));
  });
});

resetBtn.addEventListener("click", () => {
  setMode(DEFAULTS.mode);
  kSlider.value = DEFAULTS.k;
  aSlider.value = DEFAULTS.a;
  pSlider.value = DEFAULTS.p;
  qSlider.value = DEFAULTS.q;
  showBase.checked = DEFAULTS.showBase;
  showDomain.checked = DEFAULTS.showDomain;
  syncStateFromInputs();
  render();
  saveStateDebounced();
});

function setMode(mode) {
  modeRadios.forEach((r) => { r.checked = (r.value === mode); });
  state.mode = mode;
}

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") {
    setMode("rat"); render(); saveStateDebounced();
  } else if (e.key === "2") {
    setMode("irr"); render(); saveStateDebounced();
  } else if (e.key === "3") {
    setMode("both"); render(); saveStateDebounced();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    shiftSlider(pSlider, e.shiftKey ? -0.5 : -0.1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    shiftSlider(pSlider, e.shiftKey ? 0.5 : 0.1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    shiftSlider(qSlider, e.shiftKey ? 0.5 : 0.1);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    shiftSlider(qSlider, e.shiftKey ? -0.5 : -0.1);
  } else if (e.key === "k" || e.key === "K") {
    e.preventDefault();
    setGhost({ k: state.k, a: state.a, p: state.p, q: state.q });
    shiftSlider(kSlider, e.shiftKey ? -1.0 : 1.0);
  } else if (e.key === "a" || e.key === "A") {
    e.preventDefault();
    setGhost({ k: state.k, a: state.a, p: state.p, q: state.q });
    shiftSlider(aSlider, e.shiftKey ? -0.5 : 0.5);
  } else if (e.key === "r" || e.key === "R") {
    resetBtn.click();
  }
});

function shiftSlider(slider, delta) {
  const v = parseFloat(slider.value) + delta;
  const min = parseFloat(slider.min);
  const max = parseFloat(slider.max);
  slider.value = Math.max(min, Math.min(max, v));
  syncStateFromInputs();
  render();
  saveStateDebounced();
}

window.addEventListener("resize", render);

// --- Persistence ----------------------------------------------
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
        if (typeof s.k === "number") kSlider.value = s.k;
        if (typeof s.a === "number") aSlider.value = s.a;
        if (typeof s.p === "number") pSlider.value = s.p;
        if (typeof s.q === "number") qSlider.value = s.q;
        if (typeof s.showBase === "boolean") showBase.checked = s.showBase;
        if (typeof s.showDomain === "boolean") showDomain.checked = s.showDomain;
        if (typeof s.mode === "string" && ["rat", "irr", "both"].includes(s.mode)) {
          setMode(s.mode);
        }
      }
    } catch (_) { /* ignore */ }
    syncStateFromInputs();
    render();
  });
}

// --- Boot -----------------------------------------------------
syncStateFromInputs();

whenKatex(() => {
  renderStaticInfo();
  render();
});

// 첫 그리기는 KaTeX 로딩 전에도 즉시
render();
