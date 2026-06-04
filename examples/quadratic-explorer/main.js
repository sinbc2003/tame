// 이차함수 변환 슬라이더 — Tier 1 .eduapp
// y = a(x - p)² + q

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const pSlider = document.getElementById("p");
const qSlider = document.getElementById("q");
const aVal = document.getElementById("aVal");
const pVal = document.getElementById("pVal");
const qVal = document.getElementById("qVal");
const formulaEl = document.getElementById("formula");
const vertexBox = document.getElementById("vertexBox");
const showBase = document.getElementById("showBase");
const showVertex = document.getElementById("showVertex");
const showAxis = document.getElementById("showAxis");
const expand = document.getElementById("expand");
const resetBtn = document.getElementById("reset");

const VIEW = { xMin: -8, xMax: 8, yMin: -6, yMax: 10 };

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toX(px, w) {
  return VIEW.xMin + (px / w) * (VIEW.xMax - VIEW.xMin);
}
function fromX(x, w) {
  return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * w;
}
function fromY(y, h) {
  return h - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * h;
}

function drawGrid(w, h) {
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const px = fromX(x, w);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    const py = fromY(y, h);
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  // axes
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0, h));
  ctx.lineTo(w, fromY(0, h));
  ctx.moveTo(fromX(0, w), 0);
  ctx.lineTo(fromX(0, w), h);
  ctx.stroke();

  // axis labels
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

function drawCurve(a, p, q, w, h, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  let first = true;
  for (let px = 0; px <= w; px++) {
    const x = toX(px, w);
    const y = a * (x - p) ** 2 + q;
    if (y < VIEW.yMin - 5 || y > VIEW.yMax + 5) {
      first = true;
      continue;
    }
    const py = fromY(y, h);
    if (first) {
      ctx.moveTo(px, py);
      first = false;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
}

function drawVertexAndAxis(p, q, w, h, drawAxis, drawVertex) {
  if (drawAxis) {
    ctx.strokeStyle = "rgba(201,48,44,0.4)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fromX(p, w), 0);
    ctx.lineTo(fromX(p, w), h);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (drawVertex) {
    ctx.fillStyle = "#C9302C";
    ctx.beginPath();
    ctx.arc(fromX(p, w), fromY(q, h), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0F172A";
    ctx.font = "13px D2Coding, monospace";
    ctx.textAlign = "left";
    const label = `(${formatNumber(p)}, ${formatNumber(q)})`;
    ctx.fillText(label, fromX(p, w) + 10, fromY(q, h) - 8);
  }
}

function formatNumber(n, digits) {
  const d = digits ?? (Math.abs(n) < 10 ? 1 : 0);
  return n.toFixed(d).replace(/\.0$/, "");
}

function buildFormula(a, p, q, asExpanded) {
  if (asExpanded) {
    // y = ax² - 2apx + (ap² + q)
    const b = -2 * a * p;
    const c = a * p * p + q;
    let s = "y = ";
    s += a === 1 ? "" : a === -1 ? "-" : `${formatNumber(a, 2)}`;
    s += "x^2";
    if (b !== 0) s += b > 0 ? ` + ${b === 1 ? "" : formatNumber(b, 2)}x` : ` - ${b === -1 ? "" : formatNumber(-b, 2)}x`;
    if (c !== 0) s += c > 0 ? ` + ${formatNumber(c, 2)}` : ` - ${formatNumber(-c, 2)}`;
    return s;
  }
  let s = "y = ";
  if (a === 1) s += "";
  else if (a === -1) s += "-";
  else s += `${formatNumber(a, 2)}`;
  if (p === 0) s += "x^2";
  else s += `(x ${p > 0 ? "-" : "+"} ${formatNumber(Math.abs(p))})^2`;
  if (q !== 0) s += q > 0 ? ` + ${formatNumber(q)}` : ` - ${formatNumber(-q)}`;
  return s;
}

function renderTeX(target, tex, displayMode) {
  function tryRender() {
    if (typeof katex === "undefined") {
      requestAnimationFrame(tryRender);
      return;
    }
    try {
      katex.render(tex, target, {
        displayMode: !!displayMode,
        throwOnError: false,
        strict: "ignore",
      });
    } catch (e) {
      target.textContent = tex;
    }
  }
  tryRender();
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;

  const a = parseFloat(aSlider.value);
  const p = parseFloat(pSlider.value);
  const q = parseFloat(qSlider.value);

  drawGrid(w, h);
  if (showBase.checked) drawCurve(1, 0, 0, w, h, "#94A3B8", 2);
  drawCurve(a, p, q, w, h, "#1F3A5F", 3);
  drawVertexAndAxis(p, q, w, h, showAxis.checked, showVertex.checked);

  aVal.textContent = formatNumber(a, 2);
  pVal.textContent = formatNumber(p);
  qVal.textContent = formatNumber(q);
  // KaTeX 렌더 (실패 시 plain text로 폴백)
  renderTeX(formulaEl, buildFormula(a, p, q, expand.checked), false);
  // a≈0 가이드
  if (Math.abs(a) < 0.05) {
    vertexBox.innerHTML = `<span style="color:#C9302C">⚠ a≈0이면 이차함수가 아닌 직선 y = ${formatNumber(q)}</span>`;
  } else {
    vertexBox.innerHTML = `꼭짓점: <strong>(${formatNumber(p)}, ${formatNumber(q)})</strong>`;
  }
}

[aSlider, pSlider, qSlider, showBase, showVertex, showAxis, expand].forEach((el) =>
  el.addEventListener("input", () => {
    render();
    saveState();
  })
);

resetBtn.addEventListener("click", () => {
  aSlider.value = 1;
  pSlider.value = 0;
  qSlider.value = 0;
  showBase.checked = true;
  showVertex.checked = true;
  showAxis.checked = true;
  expand.checked = false;
  render();
  saveState();
});

window.addEventListener("resize", render);

async function saveState() {
  await window.tame.storage.set("state", {
    a: parseFloat(aSlider.value),
    p: parseFloat(pSlider.value),
    q: parseFloat(qSlider.value),
    showBase: showBase.checked,
    showVertex: showVertex.checked,
    showAxis: showAxis.checked,
    expand: expand.checked,
  });
}

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  const s = await window.tame.storage.get("state");
  if (s && typeof s === "object") {
    if (typeof s.a === "number") aSlider.value = s.a;
    if (typeof s.p === "number") pSlider.value = s.p;
    if (typeof s.q === "number") qSlider.value = s.q;
    if (typeof s.showBase === "boolean") showBase.checked = s.showBase;
    if (typeof s.showVertex === "boolean") showVertex.checked = s.showVertex;
    if (typeof s.showAxis === "boolean") showAxis.checked = s.showAxis;
    if (typeof s.expand === "boolean") expand.checked = s.expand;
  }
  render();
});

render();
