// 근과 계수의 관계 — 비에트 정리 (Tier 2)
// 실수 모드: 수직선 위 두 근 α, β 드래그 → ax²+bx+c 자동 갱신
// 복소수 모드: 복소평면에서 켤레쌍 α=p+qi, β=p-qi 드래그

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const alphaSlider = document.getElementById("alpha");
const betaSlider = document.getElementById("beta");
const qSlider = document.getElementById("q");
const aSlider = document.getElementById("a");
const alphaVal = document.getElementById("alphaVal");
const betaVal = document.getElementById("betaVal");
const qVal = document.getElementById("qVal");
const aVal = document.getElementById("aVal");
const formulaEl = document.getElementById("formula");
// KaTeX 렌더 헬퍼
function rTeX(el, tex) {
  if (!el) return;
  let t = String(tex).trim();
  if (t.startsWith("$") && t.endsWith("$")) t = t.slice(1, -1);
  if (window.katex) {
    try { el.innerHTML = katex.renderToString(t, { throwOnError: false, displayMode: false }); return; }
    catch (_) {}
  }
  el.textContent = t;
}
function rTeXDisplay(el, tex) {
  if (!el) return;
  let t = String(tex).trim();
  if (t.startsWith("$") && t.endsWith("$")) t = t.slice(1, -1);
  if (window.katex) {
    try { el.innerHTML = katex.renderToString(t, { throwOnError: false, displayMode: true }); return; }
    catch (_) {}
  }
  el.textContent = t;
}

const sumDirect = document.getElementById("sumDirect");
const sumCoeff = document.getElementById("sumCoeff");
const prodDirect = document.getElementById("prodDirect");
const prodCoeff = document.getElementById("prodCoeff");
const aShow = document.getElementById("aShow");
const bShow = document.getElementById("bShow");
const cShow = document.getElementById("cShow");
const alphaLabel = document.getElementById("alphaLabel");
const betaLabel = document.getElementById("betaLabel");
const qGroup = document.getElementById("qGroup");
const modeReal = document.getElementById("modeReal");
const modeComplex = document.getElementById("modeComplex");
const resetBtn = document.getElementById("reset");

const VIEW_REAL = { xMin: -7, xMax: 7, yMin: -10, yMax: 10 };
const VIEW_COMPLEX = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };

let mode = "real";
let dragging = null;

// 모드별 view state 분리 — 전환 시 점 위치 초기화 방지
const viewState = {
  real: { alpha: -1, beta: 3, a: 1 },
  complex: { p: 1, q: 2, a: 1 },
};

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getView() { return mode === "real" ? VIEW_REAL : VIEW_COMPLEX; }
function fromX(x, w) { const v = getView(); return ((x - v.xMin) / (v.xMax - v.xMin)) * w; }
function fromY(y, h) { const v = getView(); return h - ((y - v.yMin) / (v.yMax - v.yMin)) * h; }
function toX(px, w) { const v = getView(); return v.xMin + (px / w) * (v.xMax - v.xMin); }
function toY(py, h) { const v = getView(); return v.yMin + ((h - py) / h) * (v.yMax - v.yMin); }

function format(n, d) {
  d = d == null ? 2 : d;
  if (!isFinite(n)) return "—";
  return Number(n).toFixed(d).replace(/\.?0+$/, "");
}

function drawGrid(w, h) {
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  const v = getView();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(v.xMin); x <= v.xMax; x++) {
    const px = fromX(x, w);
    ctx.moveTo(px, 0); ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(v.yMin); y <= v.yMax; y++) {
    const py = fromY(y, h);
    ctx.moveTo(0, py); ctx.lineTo(w, py);
  }
  ctx.stroke();

  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0, h)); ctx.lineTo(w, fromY(0, h));
  ctx.moveTo(fromX(0, w), 0); ctx.lineTo(fromX(0, w), h);
  ctx.stroke();

  ctx.fillStyle = "#475569";
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = Math.ceil(v.xMin); x <= v.xMax; x++) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x, w), fromY(0, h) + 14);
  }
  ctx.textAlign = "left";
  for (let y = Math.ceil(v.yMin); y <= v.yMax; y++) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0, w) + 4, fromY(y, h) + 4);
  }

  if (mode === "complex") {
    ctx.fillStyle = "#64748B";
    ctx.font = "13px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Re(z)", w - 60, fromY(0, h) - 6);
    ctx.textAlign = "left";
    ctx.fillText("Im(z)", fromX(0, w) + 8, 16);
  }
}

function drawParabolaReal(a, b, c, w, h) {
  ctx.strokeStyle = "#1F3A5F";
  ctx.lineWidth = 3;
  ctx.beginPath();
  let first = true;
  for (let px = 0; px <= w; px++) {
    const x = toX(px, w);
    const y = a*x*x + b*x + c;
    if (y < VIEW_REAL.yMin - 8 || y > VIEW_REAL.yMax + 8) { first = true; continue; }
    const py = fromY(y, h);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 꼭짓점 x좌표 = -b/(2a) (= 두 근의 중점) 수직선 + 라벨
  if (Math.abs(a) > 1e-9) {
    const vx = -b / (2 * a);
    if (vx > VIEW_REAL.xMin && vx < VIEW_REAL.xMax) {
      const vy = a * vx * vx + b * vx + c;
      const px = fromX(vx, w);
      ctx.strokeStyle = "rgba(199,93,44,0.5)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, 0); ctx.lineTo(px, h);
      ctx.stroke();
      ctx.setLineDash([]);
      // 꼭짓점 표시
      const pyV = fromY(vy, h);
      if (pyV >= 0 && pyV <= h) {
        ctx.fillStyle = "#C75D2C";
        ctx.beginPath();
        ctx.arc(px, pyV, 5, 0, Math.PI*2);
        ctx.fill();
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // 라벨
      ctx.fillStyle = "#C75D2C";
      ctx.font = "600 11px D2Coding, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`x = −b/(2a) = ${vx.toFixed(2)}`, px + 6, 14);
    }
  }
}

function drawRootMarker(x, y, w, h, color, label, isDragging) {
  const px = fromX(x, w), py = fromY(y, h);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px, py, isDragging ? 12 : 10, 0, Math.PI*2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = "600 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(label, px, py - 16);
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  drawGrid(w, h);

  const a = parseFloat(aSlider.value) || 1;
  let alpha, beta, b, c;

  if (mode === "real") {
    alpha = parseFloat(alphaSlider.value);
    beta = parseFloat(betaSlider.value);
    // (x-α)(x-β) = x² - (α+β)x + αβ → multiplied by a
    const sum = alpha + beta;
    const prod = alpha * beta;
    b = -a * sum;
    c = a * prod;
    drawParabolaReal(a, b, c, w, h);

    // root markers on x-axis
    drawRootMarker(alpha, 0, w, h, "#C9302C", "α", dragging === "alpha");
    drawRootMarker(beta, 0, w, h, "#16A34A", "β", dragging === "beta");

    alphaVal.textContent = format(alpha, 2);
    betaVal.textContent = format(beta, 2);
    sumDirect.textContent = format(sum, 2);
    sumCoeff.textContent = format(-b/a, 2);
    prodDirect.textContent = format(prod, 2);
    prodCoeff.textContent = format(c/a, 2);

    {
      const lhs = `${a !== 1 ? format(a) : ""}(x ${alpha >= 0 ? "-" : "+"} ${format(Math.abs(alpha))})(x ${beta >= 0 ? "-" : "+"} ${format(Math.abs(beta))})`;
      const rhs = `${a === 1 ? "" : a === -1 ? "-" : format(a)}x^2 ${b >= 0 ? "+" : "-"} ${Math.abs(b) === 1 ? "" : format(Math.abs(b))}x ${c >= 0 ? "+" : "-"} ${format(Math.abs(c))}`;
      rTeXDisplay(formulaEl, `\\textcolor{#C9302C}{${lhs}} = \\textcolor{#1F3A5F}{${rhs}}`);
    }
  } else {
    // complex: α=p+qi, β=p-qi, p = alphaSlider value (real part), q = qSlider
    const p = parseFloat(alphaSlider.value);
    const q = parseFloat(qSlider.value);
    const sum = 2*p;
    const prod = p*p + q*q;
    b = -a * sum;
    c = a * prod;

    // mark conjugate pair on complex plane
    drawRootMarker(p, q, w, h, "#C9302C", "α = p+qi", dragging === "alpha");
    drawRootMarker(p, -q, w, h, "#16A34A", "β = p−qi", dragging === "beta");

    // line connecting them (vertical through Re=p)
    ctx.strokeStyle = "rgba(100,116,139,0.45)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(fromX(p, w), fromY(q, h));
    ctx.lineTo(fromX(p, w), fromY(-q, h));
    ctx.stroke();
    ctx.setLineDash([]);

    rTeX(alphaVal, `${format(p,2)}${q>=0?"+":"-"}${format(Math.abs(q),2)}i`);
    rTeX(betaVal, `${format(p,2)}${q>=0?"-":"+"}${format(Math.abs(q),2)}i`);
    qVal.textContent = format(q, 2);
    sumDirect.textContent = format(sum, 2);
    sumCoeff.textContent = format(-b/a, 2);
    prodDirect.textContent = format(prod, 2);
    prodCoeff.textContent = format(c/a, 2);

    {
      const lhs = `${a !== 1 ? format(a) : ""}(x - (${format(p)}+${format(q)}i))(x - (${format(p)}-${format(q)}i))`;
      const rhs = `${a === 1 ? "" : a === -1 ? "-" : format(a)}x^2 ${b >= 0 ? "+" : "-"} ${Math.abs(b) === 1 ? "" : format(Math.abs(b))}x ${c >= 0 ? "+" : "-"} ${format(Math.abs(c))}`;
      rTeXDisplay(formulaEl, `\\textcolor{#C9302C}{${lhs}} = \\textcolor{#1F3A5F}{${rhs}}`);
    }
  }

  aVal.textContent = format(a, 2);
  aShow.textContent = format(a, 2);
  bShow.textContent = format(b, 2);
  cShow.textContent = format(c, 2);
}

// drag handling
function pickRoot(px, py, w, h) {
  if (mode === "real") {
    const ax = fromX(parseFloat(alphaSlider.value), w);
    const bx = fromX(parseFloat(betaSlider.value), w);
    const ay = fromY(0, h);
    const distA = Math.hypot(px - ax, py - ay);
    const distB = Math.hypot(px - bx, py - ay);
    if (distA < 18 && distA <= distB) return "alpha";
    if (distB < 18) return "beta";
  } else {
    const p = parseFloat(alphaSlider.value);
    const q = parseFloat(qSlider.value);
    const ax = fromX(p, w), ay = fromY(q, h);
    const bx = fromX(p, w), by = fromY(-q, h);
    const distA = Math.hypot(px - ax, py - ay);
    const distB = Math.hypot(px - bx, py - by);
    if (distA < 18 && distA <= distB) return "alpha";
    if (distB < 18) return "beta";
  }
  return null;
}

canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  const w = rect.width, h = rect.height;
  const which = pickRoot(px, py, w, h);
  if (which) {
    dragging = which;
    canvas.classList.add("grabbing");
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  const w = rect.width, h = rect.height;
  const x = toX(px, w);
  const y = toY(py, h);
  if (mode === "real") {
    const clamped = Math.max(VIEW_REAL.xMin, Math.min(VIEW_REAL.xMax, x));
    if (dragging === "alpha") alphaSlider.value = clamped;
    else betaSlider.value = clamped;
  } else {
    // p = real part (shared), q = |imag|
    const p = Math.max(VIEW_COMPLEX.xMin, Math.min(VIEW_COMPLEX.xMax, x));
    const q = Math.max(0.1, Math.min(VIEW_COMPLEX.yMax, dragging === "alpha" ? Math.abs(y) : Math.abs(y)));
    alphaSlider.value = p;
    qSlider.value = q;
  }
  render();
  saveState();
});
canvas.addEventListener("pointerup", (e) => {
  dragging = null;
  canvas.classList.remove("grabbing");
  try { canvas.releasePointerCapture(e.pointerId); } catch(_) {}
});

[alphaSlider, betaSlider, qSlider, aSlider].forEach(el =>
  el.addEventListener("input", () => { render(); saveState(); })
);

modeReal.addEventListener("click", () => setMode("real"));
modeComplex.addEventListener("click", () => setMode("complex"));

function setMode(m) {
  // 1) 현재 모드의 view state를 캡처 (전환 전)
  if (mode === "real") {
    viewState.real.alpha = parseFloat(alphaSlider.value);
    viewState.real.beta = parseFloat(betaSlider.value);
    viewState.real.a = parseFloat(aSlider.value);
  } else {
    viewState.complex.p = parseFloat(alphaSlider.value);
    viewState.complex.q = parseFloat(qSlider.value);
    viewState.complex.a = parseFloat(aSlider.value);
  }

  mode = m;
  modeReal.classList.toggle("active", m === "real");
  modeComplex.classList.toggle("active", m === "complex");
  if (m === "real") {
    rTeX(alphaLabel, "\\alpha");
    alphaLabel.insertAdjacentText("beforeend", " (실수)");
    rTeX(betaLabel, "\\beta");
    betaLabel.insertAdjacentText("beforeend", " (실수)");
    qGroup.hidden = true;
    betaSlider.parentElement.hidden = false;
    // 보존된 real view 복원
    alphaSlider.value = viewState.real.alpha;
    betaSlider.value = viewState.real.beta;
    aSlider.value = viewState.real.a;
  } else {
    rTeX(alphaLabel, "p");
    alphaLabel.insertAdjacentText("beforeend", " (실수부)");
    rTeX(betaLabel, "\\beta");
    betaLabel.insertAdjacentText("beforeend", " (자동)");
    qGroup.hidden = false;
    // beta slider hidden in complex
    betaSlider.parentElement.hidden = true;
    // 보존된 complex view 복원
    alphaSlider.value = viewState.complex.p;
    qSlider.value = viewState.complex.q;
    aSlider.value = viewState.complex.a;
  }
  render();
  saveState();
}

resetBtn.addEventListener("click", () => {
  alphaSlider.value = -1;
  betaSlider.value = 3;
  qSlider.value = 2;
  aSlider.value = 1;
  setMode("real");
});

window.addEventListener("resize", render);

async function saveState() {
  if (!window.tame || !window.tame?.storage) return;
  try {
    await window.tame?.storage.set("vieta-roots:state", {
      alpha: parseFloat(alphaSlider.value),
      beta: parseFloat(betaSlider.value),
      q: parseFloat(qSlider.value),
      a: parseFloat(aSlider.value),
      mode,
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame?.storage) return;
  try {
    const s = await window.tame?.storage.get("vieta-roots:state");
    if (!s || typeof s !== "object") return;
    if (typeof s.alpha === "number") alphaSlider.value = s.alpha;
    if (typeof s.beta === "number") betaSlider.value = s.beta;
    if (typeof s.q === "number") qSlider.value = s.q;
    if (typeof s.a === "number") aSlider.value = s.a;
    if (s.mode === "real" || s.mode === "complex") setMode(s.mode);
  } catch (_) {}
}

if (window.tame && window.tame?.events) {
  window.tame?.events.on("activate", async () => {
    try { window.tame?.log && window.tame?.log.info("activated", { id: window.tame?.app && window.tame?.app.id }); } catch (_) {}
    await loadState();
    render();
  });
}

loadState().then(render);
render();


// === [P3 자동 보강] ResizeObserver: 윈도우/캔버스 사이즈 변경 시 재렌더 ===
(function(){
  if (typeof window === 'undefined') return;
  if (window.__p3_resize_attached) return;
  window.__p3_resize_attached = true;
  function _rerender(){ try { render(); } catch(_){} }
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(_rerender);
      document.querySelectorAll('canvas').forEach(c => ro.observe(c));
    } catch(_){}
  }
  window.addEventListener('resize', _rerender);
})();
