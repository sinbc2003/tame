// 연립일차방정식 — 두 직선의 교점 (Tier 1 .eduapp)
// a1·x + b1·y = c1
// a2·x + b2·y = c2

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const sliders = {
  a1: document.getElementById("a1"),
  b1: document.getElementById("b1"),
  c1: document.getElementById("c1"),
  a2: document.getElementById("a2"),
  b2: document.getElementById("b2"),
  c2: document.getElementById("c2"),
};
const vals = {
  a1: document.getElementById("a1Val"),
  b1: document.getElementById("b1Val"),
  c1: document.getElementById("c1Val"),
  a2: document.getElementById("a2Val"),
  b2: document.getElementById("b2Val"),
  c2: document.getElementById("c2Val"),
};
const eq1Text = document.getElementById("eq1Text");
const eq2Text = document.getElementById("eq2Text");
const solText = document.getElementById("solText");
const verdict = document.getElementById("verdict");
const dVal = document.getElementById("dVal");
const elimBtn = document.getElementById("elimBtn");
const elimBox = document.getElementById("elimBox");
const elimSteps = document.getElementById("elimSteps");
const resetBtn = document.getElementById("resetBtn");

const VIEW = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0, h));
  ctx.lineTo(w, fromY(0, h));
  ctx.moveTo(fromX(0, w), 0);
  ctx.lineTo(fromX(0, w), h);
  ctx.stroke();

  ctx.fillStyle = "#475569";
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x += 2) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x, w), fromY(0, h) + 4);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y += 2) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0, w) + 4, fromY(y, h));
  }
}

// Draw line ax + by = c clipped to view
function drawLine(a, b, c, color, lw, w, h) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  const pts = [];
  if (Math.abs(b) > 1e-9) {
    // Find y at xMin and xMax
    const y1 = (c - a * VIEW.xMin) / b;
    const y2 = (c - a * VIEW.xMax) / b;
    pts.push([VIEW.xMin, y1], [VIEW.xMax, y2]);
  } else if (Math.abs(a) > 1e-9) {
    const x = c / a;
    pts.push([x, VIEW.yMin], [x, VIEW.yMax]);
  } else {
    return; // 0=0 or 0=c (no line)
  }
  ctx.moveTo(fromX(pts[0][0], w), fromY(pts[0][1], h));
  ctx.lineTo(fromX(pts[1][0], w), fromY(pts[1][1], h));
  ctx.stroke();
}

function drawIntersection(x, y, w, h) {
  if (x < VIEW.xMin - 1 || x > VIEW.xMax + 1 || y < VIEW.yMin - 1 || y > VIEW.yMax + 1) return;
  const px = fromX(x, w), py = fromY(y, h);
  ctx.fillStyle = "#0E9F6E";
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#0F172A";
  ctx.font = "13px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`(${fmt(x)}, ${fmt(y)})`, px + 10, py - 8);
}

function fmt(n) {
  if (Math.abs(n) < 1e-9) return "0";
  if (!isFinite(n)) return "∞";
  if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
  return n.toFixed(2);
}

// 분수로 표현 (정수가 아니면 dfrac), denom 까지 시도
function fracTex(n) {
  if (Math.abs(n) < 1e-9) return "0";
  if (!isFinite(n)) return "\\infty";
  if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
  // 슬라이더 step 0.5 → 분모 2로 표현 가능
  const denomCandidates = [2, 3, 4, 5, 6, 10];
  for (const d of denomCandidates) {
    const num = Math.round(n * d);
    if (Math.abs(num / d - n) < 1e-6) {
      const g = gcdAbs(Math.abs(num), d);
      const top = num / g, bot = d / g;
      if (bot === 1) return String(top);
      return `\\dfrac{${top}}{${bot}}`;
    }
  }
  return n.toFixed(2);
}

function gcdAbs(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a || 1;
}

function eqString(a, b, c) {
  const parts = [];
  if (a !== 0) parts.push(`${a === 1 ? "" : a === -1 ? "−" : fmt(a)}x`);
  if (b !== 0) {
    const sign = parts.length === 0 ? (b < 0 ? "−" : "") : (b < 0 ? " − " : " + ");
    const av = Math.abs(b);
    parts.push(`${sign}${av === 1 ? "" : fmt(av)}y`);
  }
  if (parts.length === 0) parts.push("0");
  return `${parts.join("")} = ${fmt(c)}`;
}

function eqTex(a, b, c) {
  const parts = [];
  if (a !== 0) {
    if (a === 1) parts.push("x");
    else if (a === -1) parts.push("-x");
    else parts.push(`${fmt(a)}x`);
  }
  if (b !== 0) {
    const sign = parts.length === 0 ? (b < 0 ? "-" : "") : (b < 0 ? " - " : " + ");
    const av = Math.abs(b);
    parts.push(`${sign}${av === 1 ? "" : fmt(av)}y`);
  }
  if (parts.length === 0) parts.push("0");
  return `${parts.join("")} = ${fmt(c)}`;
}

function renderTex(target, tex, displayMode) {
  if (!target) return;
  if (typeof window.katex === "undefined") {
    target.textContent = tex.replace(/\\dfrac/g, "").replace(/\\/g, "");
    return;
  }
  try {
    window.katex.render(tex, target, { displayMode: !!displayMode, throwOnError: false, strict: "ignore" });
  } catch (_) { target.textContent = tex; }
}

function solve(a1, b1, c1, a2, b2, c2) {
  const D = a1 * b2 - a2 * b1;
  if (Math.abs(D) < 1e-9) {
    // Parallel or same. Check b1·c2 - b2·c1 etc.
    const sameRatio = Math.abs(a1 * c2 - a2 * c1) < 1e-9 && Math.abs(b1 * c2 - b2 * c1) < 1e-9;
    return { type: sameRatio ? "same" : "parallel", D };
  }
  const x = (c1 * b2 - c2 * b1) / D;
  const y = (a1 * c2 - a2 * c1) / D;
  return { type: "unique", D, x, y };
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;

  const a1 = parseFloat(sliders.a1.value);
  const b1 = parseFloat(sliders.b1.value);
  const c1 = parseFloat(sliders.c1.value);
  const a2 = parseFloat(sliders.a2.value);
  const b2 = parseFloat(sliders.b2.value);
  const c2 = parseFloat(sliders.c2.value);

  drawGrid(w, h);
  drawLine(a1, b1, c1, "#1F3A5F", 3, w, h);
  drawLine(a2, b2, c2, "#C9302C", 3, w, h);

  const r = solve(a1, b1, c1, a2, b2, c2);
  if (r.type === "unique") drawIntersection(r.x, r.y, w, h);

  // Update side text
  Object.keys(sliders).forEach((k) => (vals[k].textContent = fmt(parseFloat(sliders[k].value))));
  renderTex(eq1Text, eqTex(a1, b1, c1), false);
  renderTex(eq2Text, eqTex(a2, b2, c2), false);
  dVal.textContent = fmt(r.D);

  verdict.classList.remove("unique", "parallel", "same");
  if (r.type === "unique") {
    verdict.classList.add("unique");
    const xT = fracTex(r.x), yT = fracTex(r.y);
    verdict.innerHTML = `판정: <strong>유일해</strong><br/><span class="vcard-eq" id="vc-D"></span><br/><span class="vcard-eq" id="vc-XY"></span>`;
    const vcD = document.getElementById("vc-D");
    const vcXY = document.getElementById("vc-XY");
    if (vcD) renderTex(vcD, `D = a_1 b_2 - a_2 b_1 = ${fmt(r.D)} \\ne 0`, false);
    if (vcXY) renderTex(vcXY, `(x, y) = \\left(${xT},\\; ${yT}\\right)`, false);
    renderTex(solText, `\\text{교점: } \\left(${xT},\\; ${yT}\\right)`, false);
    solText.style.color = "#0E9F6E";
  } else if (r.type === "parallel") {
    verdict.classList.add("parallel");
    verdict.innerHTML = `판정: <strong>해 없음 (평행)</strong><br/>D = <strong>0</strong> 이고 비례식이 성립하지 않음`;
    solText.textContent = "두 직선이 평행 — 해 없음";
    solText.style.color = "#C9302C";
  } else {
    verdict.classList.add("same");
    verdict.innerHTML = `판정: <strong>무수히 많은 해 (일치)</strong><br/>D = <strong>0</strong> 이고 두 식이 비례 관계`;
    solText.textContent = "두 직선이 일치 — 무한 해";
    solText.style.color = "#B45309";
  }
}

// 소거법 단계: 0=닫힘, 1..N=단계별 공개
let elimStep = 0;
let elimAllSteps = [];

function buildElimSteps() {
  const a1 = parseFloat(sliders.a1.value);
  const b1 = parseFloat(sliders.b1.value);
  const c1 = parseFloat(sliders.c1.value);
  const a2 = parseFloat(sliders.a2.value);
  const b2 = parseFloat(sliders.b2.value);
  const c2 = parseFloat(sliders.c2.value);

  const A = a1 * b2 - a2 * b1;
  const C = c1 * b2 - c2 * b1;
  const steps = [];
  steps.push({ kind: "tex", tex: `\\text{①}\\;\\; ${eqTex(a1, b1, c1)}` });
  steps.push({ kind: "tex", tex: `\\text{②}\\;\\; ${eqTex(a2, b2, c2)}` });
  steps.push({ kind: "text", html: `① × ${fmt(b2)} − ② × ${fmt(b1)} → <em>y 소거</em>` });
  steps.push({ kind: "tex", tex: `(${fmt(a1 * b2)} - ${fmt(a2 * b1)})x = ${fmt(c1 * b2)} - ${fmt(c2 * b1)}` });
  steps.push({ kind: "tex", tex: `${A === 1 ? "" : A === -1 ? "-" : fmt(A)}x = ${fmt(C)}` });
  if (Math.abs(A) > 1e-9) {
    const x = C / A;
    steps.push({ kind: "tex", tex: `x = \\dfrac{${fmt(C)}}{${fmt(A)}} = ${fracTex(x)}` });
    if (Math.abs(b1) > 1e-9) {
      const y = (c1 - a1 * x) / b1;
      steps.push({ kind: "tex", tex: `y = \\dfrac{${fmt(c1)} - ${fmt(a1)} \\cdot ${fracTex(x)}}{${fmt(b1)}} = ${fracTex(y)}` });
    } else if (Math.abs(b2) > 1e-9) {
      const y = (c2 - a2 * x) / b2;
      steps.push({ kind: "tex", tex: `y = \\dfrac{${fmt(c2)} - ${fmt(a2)} \\cdot ${fracTex(x)}}{${fmt(b2)}} = ${fracTex(y)}` });
    }
  } else {
    steps.push({
      kind: "text",
      html: `A = 0 이므로 ${Math.abs(C) < 1e-9 ? "두 식이 일치 (무한 해)" : "해가 존재하지 않음 (평행)"}`
    });
  }
  return steps;
}

function showElim(reveal) {
  // reveal: 1 = 다음 단계, 0 = 닫기, -1 = 모두
  elimAllSteps = buildElimSteps();
  if (reveal === 0) {
    elimStep = 0;
    elimBox.style.display = "none";
    return;
  }
  if (reveal === -1) {
    elimStep = elimAllSteps.length;
  } else {
    elimStep = Math.min(elimAllSteps.length, elimStep + 1);
  }

  elimSteps.innerHTML = "";
  for (let i = 0; i < elimStep; i++) {
    const s = elimAllSteps[i];
    const div = document.createElement("div");
    div.style.padding = "4px 0";
    if (s.kind === "tex") {
      renderTex(div, s.tex, false);
    } else {
      div.innerHTML = s.html;
      div.style.color = "var(--muted)";
      div.style.fontSize = "12px";
    }
    elimSteps.appendChild(div);
  }
  // 다음 단계 안내
  if (elimStep < elimAllSteps.length) {
    const hint = document.createElement("div");
    hint.style.cssText = "color:var(--muted); font-size:11px; margin-top:6px;";
    hint.innerHTML = `<strong>${elimStep}/${elimAllSteps.length}</strong> 단계 — [다음 단계 ▸] 클릭하여 진행`;
    elimSteps.appendChild(hint);
  } else {
    const done = document.createElement("div");
    done.style.cssText = "color:#0E9F6E; font-size:11px; margin-top:6px;";
    done.textContent = `완료 (${elimStep}/${elimAllSteps.length})`;
    elimSteps.appendChild(done);
  }
  elimBox.style.display = "block";
}

Object.values(sliders).forEach((el) =>
  el.addEventListener("input", () => {
    // 슬라이더 변경 시 소거법 단계 초기화 (재시연 유도)
    if (elimBox.style.display === "block") {
      elimStep = 0;
      elimBox.style.display = "none";
      elimBtn.textContent = "소거법 시연";
    }
    render();
    saveState();
  })
);
elimBtn.addEventListener("click", () => {
  if (elimBox.style.display === "block" && elimStep >= (elimAllSteps?.length || 0)) {
    // 모든 단계 공개 후 다시 누르면 닫음
    showElim(0);
  } else {
    showElim(1);
  }
  // 버튼 라벨 갱신
  if (elimBox.style.display === "block" && elimStep < elimAllSteps.length) {
    elimBtn.textContent = `다음 단계 ▸ (${elimStep}/${elimAllSteps.length})`;
  } else if (elimBox.style.display === "block") {
    elimBtn.textContent = "닫기";
  } else {
    elimBtn.textContent = "소거법 시연";
  }
});
resetBtn.addEventListener("click", () => {
  sliders.a1.value = 1; sliders.b1.value = 1; sliders.c1.value = 4;
  sliders.a2.value = 1; sliders.b2.value = -1; sliders.c2.value = -1;
  elimBox.style.display = "none";
  render();
  saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    await window?.tame?.storage?.set?.("state", {
      a1: parseFloat(sliders.a1.value),
      b1: parseFloat(sliders.b1.value),
      c1: parseFloat(sliders.c1.value),
      a2: parseFloat(sliders.a2.value),
      b2: parseFloat(sliders.b2.value),
      c2: parseFloat(sliders.c2.value),
    });
  } catch (_) {}
}

window?.tame?.events?.on?.("activate", async () => {
  try {
    window?.tame?.log?.info?.("activated", { id: window?.tame?.app?.id });
    const s = await window?.tame?.storage?.get?.("state");
    if (s && typeof s === "object") {
      ["a1","b1","c1","a2","b2","c2"].forEach((k) => {
        if (typeof s[k] === "number") sliders[k].value = s[k];
      });
    }
  } catch (_) {}
  render();
});

render();
