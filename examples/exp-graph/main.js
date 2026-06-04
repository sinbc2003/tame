// 지수함수 변환 시연 — Tier 1 .eduapp
// y = a · b^(x - p) + q

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const pSlider = document.getElementById("p");
const qSlider = document.getElementById("q");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const pVal = document.getElementById("pVal");
const qVal = document.getElementById("qVal");
const bWarn = document.getElementById("bWarn");
const showBase = document.getElementById("showBase");
const showAsymptote = document.getElementById("showAsymptote");
const showAnchor = document.getElementById("showAnchor");
const invertBtn = document.getElementById("invertBtn");
const resetBtn = document.getElementById("resetBtn");
const formulaMain = document.getElementById("formula-main");
const legendCurve = document.getElementById("legend-curve");
const nowBox = document.getElementById("now");

const VIEW = { xMin: -6, xMax: 6, yMin: -4, yMax: 8 };
const DEFAULTS = { a: 1, b: 2, p: 0, q: 0, showBase: true, showAsymptote: true, showAnchor: true };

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

// --- Colors ---------------------------------------------------
function curveColorFor(b) {
  if (Math.abs(b - 1) < 0.005) return "#8B7355";   // 상수: muted
  if (b < 1) return "#6B7E4E";                      // 감소: success(soft sage)
  return "#6B4F2E";                                  // 증가: curve
}

// --- Drawing --------------------------------------------------
function drawGrid() {
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = "#EFE7D2";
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

  ctx.strokeStyle = "#8B7355";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0));
  ctx.lineTo(cw, fromY(0));
  ctx.moveTo(fromX(0), 0);
  ctx.lineTo(fromX(0), ch);
  ctx.stroke();

  ctx.fillStyle = "#6B4F2E";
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
  ctx.fillStyle = "#8B7355";
  ctx.fillText("O", fromX(0) - 4, fromY(0) + 13);
}

function drawAsymptote(q) {
  ctx.strokeStyle = "rgba(199, 93, 44, 0.65)";
  ctx.setLineDash([8, 5]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, fromY(q));
  ctx.lineTo(cw, fromY(q));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#C75D2C";
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText(`y = ${formatNumber(q)}`, cw - 8, fromY(q) - 4);
}

function drawCurve(fn, color, lineWidth, dashed) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 4]);
  ctx.beginPath();
  let first = true;
  const yLo = VIEW.yMin - 50;
  const yHi = VIEW.yMax + 50;
  for (let px = 0; px <= cw; px++) {
    const x = toX(px);
    const y = fn(x);
    if (!isFinite(y) || y < yLo || y > yHi) {
      first = true;
      continue;
    }
    const py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  if (dashed) ctx.setLineDash([]);
}

function drawAnchor(p, anchorY) {
  if (anchorY < VIEW.yMin - 1 || anchorY > VIEW.yMax + 1) return;
  const cx = fromX(p);
  const cy = fromY(anchorY);
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#3E2C1B";
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`(${formatNumber(p)}, ${formatNumber(anchorY)})`, cx + 9, cy - 8);
}

// --- State ----------------------------------------------------
function getState() {
  return {
    a: parseFloat(aSlider.value),
    b: parseFloat(bSlider.value),
    p: parseFloat(pSlider.value),
    q: parseFloat(qSlider.value),
    showBase: showBase.checked,
    showAsymptote: showAsymptote.checked,
    showAnchor: showAnchor.checked,
  };
}

function formatNumber(n, digits) {
  const d = digits ?? (Math.abs(n) < 10 ? 1 : 0);
  return n.toFixed(d).replace(/\.0+$/, "").replace(/(\.[0-9]*[1-9])0+$/, "$1");
}

// --- Render ---------------------------------------------------
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const { a, b, p, q } = getState();

  drawGrid();

  if (showAsymptote.checked) drawAsymptote(q);

  if (showBase.checked && Math.abs(b - 1) > 0.001) {
    drawCurve((x) => Math.pow(b, x), "#B89A6F", 2, true);
  }

  const color = curveColorFor(b);
  drawCurve((x) => a * Math.pow(b, x - p) + q, color, 3, false);
  legendCurve.style.background = color;

  if (showAnchor.checked) drawAnchor(p, a + q);

  // text values
  aVal.textContent = formatNumber(a, 1);
  bVal.textContent = formatNumber(b, 2);
  pVal.textContent = formatNumber(p, 1);
  qVal.textContent = formatNumber(q, 1);

  if (Math.abs(b - 1) < 0.005) bWarn.classList.remove("hidden");
  else bWarn.classList.add("hidden");

  renderFormulas(a, b, p, q);
  renderNow(a, b, p, q);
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

function buildExprTex(a, b, p, q) {
  // y = a · b^{x-p} + q  형태로 (값 대입)
  const aStr = a === 1 ? "" : a === -1 ? "-" : formatNumber(a, 1);
  const bStr = formatNumber(b, 2);
  let expBody;
  if (Math.abs(p) < 0.05) expBody = "x";
  else if (p > 0) expBody = `x - ${formatNumber(p, 1)}`;
  else expBody = `x + ${formatNumber(-p, 1)}`;
  let s = `y = `;
  if (aStr === "") s += `${bStr}^{${expBody}}`;
  else if (aStr === "-") s += `-${bStr}^{${expBody}}`;
  else s += `${aStr} \\cdot ${bStr}^{${expBody}}`;
  if (Math.abs(q) >= 0.05) {
    s += q > 0 ? ` + ${formatNumber(q, 1)}` : ` - ${formatNumber(-q, 1)}`;
  }
  return s;
}

function renderFormulas(a, b, p, q) {
  if (!katexReady) return;
  // 헤더 메인 식
  katex.render(buildExprTex(a, b, p, q), formulaMain, { displayMode: true, throwOnError: false });
}

function renderStaticFormulas() {
  if (!katexReady) return;
  katex.render("b^0 = 1", document.getElementById("law-1"), { throwOnError: false });
  katex.render("b^{-x} = \\dfrac{1}{b^x}", document.getElementById("law-2"), { throwOnError: false });
  katex.render("b^{1/2} = \\sqrt{b}", document.getElementById("law-3"), { throwOnError: false });
  katex.render("b^{m+n} = b^m \\cdot b^n", document.getElementById("law-4"), { throwOnError: false });

  // 헤더 부제 안의 인라인 식
  const sub = document.querySelector(".ea-subtitle");
  if (sub) {
    sub.innerHTML = "";
    const span1 = document.createElement("span");
    katex.render("y = a \\cdot b^{x-p} + q", span1, { throwOnError: false });
    sub.appendChild(span1);
    const tail = document.createTextNode(" — 슬라이더로 형태·평행이동·대칭을 시연");
    sub.appendChild(tail);
  }
}

function renderNow(a, b, p, q) {
  const trend = Math.abs(b - 1) < 0.005 ? "상수" : (b > 1 ? "증가" : "감소");
  const sign = a >= 0 ? "위로" : "아래로";
  const asymY = formatNumber(q, 1);
  nowBox.textContent =
    `현재: $a=${formatNumber(a, 1)}, b=${formatNumber(b, 2)}$ (${trend}), $p=${formatNumber(p, 1)}, q=${formatNumber(q, 1)}$` +
    `  ·  점근선 $y=${asymY}$  ·  계수 $a$가 ${sign}  ·  기준점 $(${formatNumber(p, 1)}, ${formatNumber(a + q, 1)})$`;
}

// --- Events ---------------------------------------------------
[aSlider, bSlider, pSlider, qSlider, showBase, showAsymptote, showAnchor].forEach((el) => {
  el.addEventListener("input", () => {
    render();
    saveStateDebounced();
  });
});

invertBtn.addEventListener("click", () => {
  const b = parseFloat(bSlider.value);
  if (Math.abs(b - 1) < 0.005) return;
  const inv = 1 / b;
  // 슬라이더 범위 안에 들어오게 클램프
  bSlider.value = Math.max(parseFloat(bSlider.min), Math.min(parseFloat(bSlider.max), inv));
  render();
  saveStateDebounced();
});

// 자동 플레이: b 값 점진 증감 (1.1 → 4 → 0.3 → ...)
let _autoPlayTimer = null;
let _autoPlayDir = 1;
function autoPlayTick() {
  const cur = parseFloat(bSlider.value);
  const min = parseFloat(bSlider.min);
  const max = parseFloat(bSlider.max);
  const step = 0.05;
  let next = cur + _autoPlayDir * step;
  if (next >= max) { next = max; _autoPlayDir = -1; }
  else if (next <= min) { next = min; _autoPlayDir = 1; }
  // 1 부근은 점프 (지수함수가 의미 없음)
  if (Math.abs(next - 1) < 0.04) {
    next = (_autoPlayDir > 0) ? 1.05 : 0.95;
  }
  bSlider.value = next;
  render();
  saveStateDebounced();
}
function setAutoPlay(on) {
  if (_autoPlayTimer) { clearInterval(_autoPlayTimer); _autoPlayTimer = null; }
  if (on) _autoPlayTimer = setInterval(autoPlayTick, 90);
  const btn = document.getElementById("autoPlayBtn");
  if (btn) btn.textContent = on ? "자동 ⏸" : "자동 ▶";
}
{
  const apBtn = document.getElementById("autoPlayBtn");
  if (apBtn) apBtn.addEventListener("click", () => setAutoPlay(_autoPlayTimer === null));
}

resetBtn.addEventListener("click", () => {
  setAutoPlay(false);
  aSlider.value = DEFAULTS.a;
  bSlider.value = DEFAULTS.b;
  pSlider.value = DEFAULTS.p;
  qSlider.value = DEFAULTS.q;
  showBase.checked = DEFAULTS.showBase;
  showAsymptote.checked = DEFAULTS.showAsymptote;
  showAnchor.checked = DEFAULTS.showAnchor;
  render();
  saveStateDebounced();
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  const step = e.shiftKey ? 0.5 : 0.1;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    if (e.shiftKey) shiftSlider(pSlider, -0.5);
    else shiftSlider(bSlider, -0.05);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    if (e.shiftKey) shiftSlider(pSlider, 0.5);
    else shiftSlider(bSlider, 0.05);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    shiftSlider(qSlider, 0.5);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    shiftSlider(qSlider, -0.5);
  } else if (e.key === "r" || e.key === "R") {
    resetBtn.click();
  } else if (e.key === " ") {
    e.preventDefault();
    showBase.checked = !showBase.checked;
    render();
    saveStateDebounced();
  }
});

function shiftSlider(slider, delta) {
  const v = parseFloat(slider.value) + delta;
  const min = parseFloat(slider.min);
  const max = parseFloat(slider.max);
  slider.value = Math.max(min, Math.min(max, v));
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
    await window.tame.storage.set("state", getState());
  }, 200);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.a === "number") aSlider.value = s.a;
        if (typeof s.b === "number") bSlider.value = s.b;
        if (typeof s.p === "number") pSlider.value = s.p;
        if (typeof s.q === "number") qSlider.value = s.q;
        if (typeof s.showBase === "boolean") showBase.checked = s.showBase;
        if (typeof s.showAsymptote === "boolean") showAsymptote.checked = s.showAsymptote;
        if (typeof s.showAnchor === "boolean") showAnchor.checked = s.showAnchor;
      }
    } catch (_) { /* ignore */ }
    render();
  });
}

// --- Boot -----------------------------------------------------
whenKatex(() => {
  renderStaticFormulas();
  render();
});

// 첫 그리기는 KaTeX와 무관하게 즉시 (수식만 비어있음)
render();
