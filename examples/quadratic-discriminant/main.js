// 이차방정식 판별식 D — Tier 1 .eduapp
// 포물선 y=ax²+bx+c 와 직선 y=mx+n 의 교점 개수 시각화.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const cSlider = document.getElementById("c");
const mSlider = document.getElementById("m");
const nSlider = document.getElementById("n");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const mVal = document.getElementById("mVal");
const nVal = document.getElementById("nVal");
const dcard = document.getElementById("dcard");
const dBig = document.getElementById("dBig");
const dSmall = document.getElementById("dSmall");
const formulaEl = document.getElementById("formula");
const summaryEl = document.getElementById("summary");
const findTangent = document.getElementById("findTangent");
const resetBtn = document.getElementById("reset");
const modeAll = document.getElementById("modeAll");
const modeShift = document.getElementById("modeShift");

const VIEW = { xMin: -8, xMax: 8, yMin: -8, yMax: 12 };

let mode = "all";

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function fromX(x, w) { return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * w; }
function fromY(y, h) { return h - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * h; }
function toX(px, w) { return VIEW.xMin + (px / w) * (VIEW.xMax - VIEW.xMin); }

function drawGrid(w, h) {
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const px = fromX(x, w);
    ctx.moveTo(px, 0); ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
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
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x, w), fromY(0, h) + 14);
  }
  ctx.textAlign = "left";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0, w) + 4, fromY(y, h) + 4);
  }
}

function drawParabola(a, b, c, w, h) {
  if (Math.abs(a) < 1e-6) {
    drawLine(b, c, w, h, "#1F3A5F", 3);
    return;
  }
  ctx.strokeStyle = "#1F3A5F";
  ctx.lineWidth = 3;
  ctx.beginPath();
  let first = true;
  for (let px = 0; px <= w; px++) {
    const x = toX(px, w);
    const y = a*x*x + b*x + c;
    if (y < VIEW.yMin - 8 || y > VIEW.yMax + 8) { first = true; continue; }
    const py = fromY(y, h);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawLine(m, n, w, h, color, lw) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  const x1 = VIEW.xMin, y1 = m*x1 + n;
  const x2 = VIEW.xMax, y2 = m*x2 + n;
  ctx.moveTo(fromX(x1, w), fromY(y1, h));
  ctx.lineTo(fromX(x2, w), fromY(y2, h));
  ctx.stroke();
}

function intersections(a, b, c, m, n) {
  // ax^2 + (b-m)x + (c-n) = 0
  const A = a, B = b - m, C = c - n;
  if (Math.abs(A) < 1e-9) {
    if (Math.abs(B) < 1e-9) return { D: 0, roots: [], degenerate: true };
    return { D: 1, roots: [-C/B], degenerate: true };
  }
  const D = B*B - 4*A*C;
  if (D < -1e-9) return { D, roots: [] };
  if (Math.abs(D) < 1e-6) return { D, roots: [-B/(2*A)] };
  const r = Math.sqrt(D);
  return { D, roots: [(-B - r)/(2*A), (-B + r)/(2*A)] };
}

function drawIntersections(roots, m, n, w, h, isTangent) {
  for (const x of roots) {
    const y = m*x + n;
    const px = fromX(x, w), py = fromY(y, h);
    ctx.fillStyle = isTangent ? "#F97316" : "#F97316";
    ctx.beginPath();
    ctx.arc(px, py, isTangent ? 8 : 7, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.font = "12px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`(${formatNum(x,2)}, ${formatNum(y,2)})`, px + 10, py - 10);
  }
}

function formatNum(n, d) {
  d = d == null ? 2 : d;
  if (!isFinite(n)) return "—";
  return Number(n).toFixed(d).replace(/\.?0+$/, "");
}

function buildFormula(a, b, c, m, n) {
  const parab = `$y = ${a === 1 ? "" : a === -1 ? "-" : formatNum(a)}x^2 ${b >= 0 ? "+" : "-"} ${Math.abs(b) === 1 ? "" : formatNum(Math.abs(b))}x ${c >= 0 ? "+" : "-"} ${formatNum(Math.abs(c))}$`;
  const line = `$y = ${m === 1 ? "" : m === -1 ? "-" : formatNum(m)}x ${n >= 0 ? "+" : "-"} ${formatNum(Math.abs(n))}$`;
  return `${parab} <span class="line">| ${line}</span>`;
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;

  const a = parseFloat(aSlider.value);
  const b = parseFloat(bSlider.value);
  const c = parseFloat(cSlider.value);
  const m = parseFloat(mSlider.value);
  const n = parseFloat(nSlider.value);

  drawGrid(w, h);
  drawParabola(a, b, c, w, h);
  drawLine(m, n, w, h, "#C9302C", 3);

  const { D, roots } = intersections(a, b, c, m, n);
  const isTangent = Math.abs(D) < 1e-6 && roots.length === 1;
  drawIntersections(roots, m, n, w, h, isTangent);

  aVal.textContent = formatNum(a, 2);
  bVal.textContent = formatNum(b, 1);
  cVal.textContent = formatNum(c, 1);
  mVal.textContent = formatNum(m, 1);
  nVal.textContent = formatNum(n, 1);
  formulaEl.innerHTML = buildFormula(a, b, c, m, n);

  // D card
  dcard.classList.remove("pos","zero","neg","disabled");
  if (Math.abs(a) < 1e-6) {
    // a≈0 → 이차함수가 아닌 직선. D는 정의되지 않음.
    dcard.classList.add("disabled");
    dBig.textContent = "D — 정의 없음";
    dSmall.textContent = "a = 0 이면 이차함수가 아닌 직선 y = bx + c 입니다";
  } else if (D > 1e-6) {
    dcard.classList.add("pos");
    dBig.textContent = `D = ${formatNum(D,2)}  (+)`;
    dSmall.textContent = "서로 다른 두 실근 → 교점 2개";
  } else if (D < -1e-6) {
    dcard.classList.add("neg");
    dBig.textContent = `D = ${formatNum(D,2)}  (−)`;
    dSmall.textContent = "허근 → 교점 0개";
  } else {
    dcard.classList.add("zero");
    dBig.textContent = `D = 0   (접선)`;
    dSmall.textContent = "중근 → 교점 1개 (접선)";
  }

  summaryEl.innerHTML =
    `$D = (b-m)^2 - 4a(c-n) = (${formatNum(b,1)}-${formatNum(m,1)})^2 - 4 \\cdot ${formatNum(a,2)} \\cdot (${formatNum(c,1)}-${formatNum(n,1)})$<br>` +
    `$= $ <strong>${formatNum(D,3)}</strong>`;
}

function setMode(m) {
  mode = m;
  modeAll.classList.toggle("active", m === "all");
  modeShift.classList.toggle("active", m === "shift");
  // shift mode: lock m (slope fixed), only n free for finding tangent
  mSlider.disabled = (mode === "shift");
  if (mode === "shift") {
    mSlider.classList.add("locked");
  } else {
    mSlider.classList.remove("locked");
  }
  saveState();
}

modeAll.addEventListener("click", () => setMode("all"));
modeShift.addEventListener("click", () => setMode("shift"));

[aSlider, bSlider, cSlider, mSlider, nSlider].forEach(el =>
  el.addEventListener("input", () => { render(); saveState(); })
);

findTangent.addEventListener("click", () => {
  // For current a, b, c, m: find n such that (b-m)^2 - 4a(c-n) = 0 → n = c - (b-m)^2/(4a)
  const a = parseFloat(aSlider.value);
  const b = parseFloat(bSlider.value);
  const c = parseFloat(cSlider.value);
  const m = parseFloat(mSlider.value);
  if (Math.abs(a) < 1e-6) { return; }
  const n = c - (b - m)*(b - m) / (4*a);
  // animate n slider toward target
  const start = parseFloat(nSlider.value);
  const t0 = performance.now();
  const dur = 700;
  function step(t) {
    const k = Math.min(1, (t - t0) / dur);
    const e = k < 0.5 ? 2*k*k : -1 + (4 - 2*k)*k;
    const v = Math.max(parseFloat(nSlider.min), Math.min(parseFloat(nSlider.max), start + (n - start) * e));
    nSlider.value = String(v);
    render();
    if (k < 1) requestAnimationFrame(step);
    else saveState();
  }
  requestAnimationFrame(step);
});

resetBtn.addEventListener("click", () => {
  aSlider.value = 1; bSlider.value = 0; cSlider.value = -2;
  mSlider.value = 1; nSlider.value = 0;
  render(); saveState();
});

window.addEventListener("resize", render);

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("quadratic-discriminant:state", {
      a: parseFloat(aSlider.value),
      b: parseFloat(bSlider.value),
      c: parseFloat(cSlider.value),
      m: parseFloat(mSlider.value),
      n: parseFloat(nSlider.value),
      mode,
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("quadratic-discriminant:state");
    if (!s || typeof s !== "object") return;
    if (typeof s.a === "number") aSlider.value = s.a;
    if (typeof s.b === "number") bSlider.value = s.b;
    if (typeof s.c === "number") cSlider.value = s.c;
    if (typeof s.m === "number") mSlider.value = s.m;
    if (typeof s.n === "number") nSlider.value = s.n;
    if (s.mode === "all" || s.mode === "shift") setMode(s.mode);
  } catch (_) {}
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log && window.tame.log.info("activated", { id: window.tame.app && window.tame.app.id }); } catch (_) {}
    await loadState();
    render();
  });
}

loadState().then(render);
render();
