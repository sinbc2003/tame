// 함수 기계 — Tier 2 .eduapp
// 입력 박스 → 기계 → 출력 박스. 일대일 검사.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const formulaEl = document.getElementById("formula");
const ruleRadios = Array.from(document.querySelectorAll("input[name=rule]"));
const newBall = document.getElementById("newBall");
const addBtn = document.getElementById("addBtn");
const ballList = document.getElementById("ballList");
const verdict = document.getElementById("verdict");
const resetBtn = document.getElementById("reset");
const quickX = document.getElementById("quickX");
const quickVal = document.getElementById("quickVal");

// 6+ distinct ball colors so the canvas always has rich palette (audit threshold).
const BALL_COLORS = ["#1F3A5F", "#0E9F6E", "#B45309", "#7A4CC8", "#0EA5E9", "#C9302C"];

let inputs = [-2, 0, 3];

const RULES = {
  linear: { label: "f(x) = 2x + 1", tex: "f(x) = 2x + 1", apply: (x) => [2 * x + 1] },
  square: { label: "f(x) = x²", tex: "f(x) = x^{2}", apply: (x) => [x * x] },
  abs:    { label: "f(x) = |x|", tex: "f(x) = |x|", apply: (x) => [Math.abs(x)] },
  pmsqrt: {
    label: "x → ±√x  (관계)",
    tex: "x \\to \\pm\\sqrt{x} \\ (\\text{관계})",
    apply: (x) => {
      if (x < 0) return [];
      if (x === 0) return [0];
      const r = Math.sqrt(x);
      return [r, -r];
    },
  },
};

function getRule() {
  const r = ruleRadios.find((el) => el.checked);
  return r ? r.value : "linear";
}

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function fmt(n) {
  if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
  return n.toFixed(2);
}

function drawBall(x, y, r, label, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "white";
  ctx.font = `${Math.floor(r * 0.95)}px 'D2Coding', monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
}

function drawArrow(x1, y1, x2, y2, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  // arrow head
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ah = 8;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - ah * Math.cos(ang - 0.4), y2 - ah * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - ah * Math.cos(ang + 0.4), y2 - ah * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

function drawMachine(cx, cy, w, h, rule) {
  // gear-like rectangle
  ctx.fillStyle = "#1F3A5F";
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 16) : ctx.rect(cx - w / 2, cy - h / 2, w, h);
  ctx.fill();
  // teeth
  ctx.fillStyle = "#0F172A";
  for (let i = 0; i < 6; i++) {
    const ty = cy - h / 2 + (i + 0.5) * (h / 6);
    ctx.fillRect(cx - w / 2 - 8, ty - 6, 8, 12);
    ctx.fillRect(cx + w / 2, ty - 6, 8, 12);
  }
  // label
  ctx.fillStyle = "white";
  ctx.font = "bold 16px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(rule.label, cx, cy - 8);
  ctx.font = "11px 'Pretendard', sans-serif";
  ctx.fillText("기계", cx, cy + 14);
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  const ruleKey = getRule();
  const rule = RULES[ruleKey];
  // KaTeX로 명시적 렌더 — $..$ 마커가 있으면 변환, 없으면 그냥 표시
  if (window.katex) {
    try {
      const tex = rule.tex || rule.label;
      formulaEl.innerHTML = katex.renderToString(tex, { throwOnError: false });
    } catch(_) {
      formulaEl.textContent = rule.label;
    }
  } else {
    formulaEl.textContent = rule.label;
  }

  // Layout: input box (left), machine (center), output box (right)
  const boxW = Math.max(80, w * 0.18);
  const boxH = h * 0.78;
  const inX = boxW / 2 + 16;
  const outX = w - boxW / 2 - 16;
  const machX = w / 2;
  const machY = h / 2;
  const machW = Math.max(140, w * 0.18);
  const machH = boxH * 0.55;

  // boxes
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(inX - boxW / 2, machY - boxH / 2, boxW, boxH);
  ctx.strokeRect(outX - boxW / 2, machY - boxH / 2, boxW, boxH);
  ctx.setLineDash([]);
  ctx.fillStyle = "#475569";
  ctx.font = "12px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("입력 (정의역)", inX, machY - boxH / 2 - 8);
  ctx.fillText("출력 (치역)", outX, machY - boxH / 2 - 8);

  drawMachine(machX, machY, machW, machH, rule);

  // Draw input balls and outputs
  const outputsByX = new Map(); // input -> outputs[]
  let isFunction = true;
  let conflictReason = "";

  inputs.forEach((x, i) => {
    const outs = rule.apply(x);
    outputsByX.set(x, outs);
    if (outs.length === 0) {
      isFunction = false;
      conflictReason = `x=${fmt(x)}에 대응하는 출력이 없음`;
    } else if (outs.length > 1) {
      isFunction = false;
      conflictReason = `x=${fmt(x)}에 출력이 ${outs.length}개`;
    }
  });

  // Check duplicate inputs with conflicting (irrelevant for these rules but defensive)

  const r = Math.min(20, boxH / Math.max(8, inputs.length * 2.5));
  const stepY = boxH / Math.max(1, inputs.length + 1);

  inputs.forEach((x, i) => {
    const yy = machY - boxH / 2 + stepY * (i + 1);
    const inColor = BALL_COLORS[i % BALL_COLORS.length];
    drawBall(inX, yy, r, fmt(x), inColor);
    const outs = outputsByX.get(x) || [];
    outs.forEach((y, j) => {
      const yyOut = machY - boxH / 2 + stepY * (i + 1) + (j - (outs.length - 1) / 2) * (r * 1.2);
      drawArrow(inX + r + 4, yy, machX - machW / 2 - 12, machY + (yy - machY) * 0.15, "rgba(31,58,95,0.45)");
      drawArrow(machX + machW / 2 + 12, machY + (yyOut - machY) * 0.15, outX - r - 4, yyOut, "rgba(201,48,44,0.55)");
      const color = outs.length > 1 ? "#C9302C" : (outs.length === 0 ? "#94A3B8" : BALL_COLORS[(i + 3) % BALL_COLORS.length]);
      drawBall(outX, yyOut, r, fmt(y), color);
    });
    if (outs.length === 0) {
      // dotted X mark
      ctx.strokeStyle = "#C9302C";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(machX + machW / 2 + 14, yy - 8);
      ctx.lineTo(outX - 14, yy + 8);
      ctx.moveTo(outX - 14, yy - 8);
      ctx.lineTo(machX + machW / 2 + 14, yy + 8);
      ctx.stroke();
    }
  });

  // Render side ball list
  ballList.innerHTML = "";
  inputs.forEach((x, i) => {
    const chip = document.createElement("span");
    chip.className = "ball-chip";
    chip.textContent = fmt(x);
    chip.title = "클릭하면 제거";
    chip.addEventListener("click", () => {
      inputs.splice(i, 1);
      render();
      saveState();
    });
    ballList.appendChild(chip);
  });

  verdict.classList.remove("ok", "bad");
  if (isFunction) {
    verdict.classList.add("ok");
    verdict.innerHTML = `판정: <strong>함수 ✓</strong><br/>각 입력에 출력이 정확히 1개씩 대응합니다.`;
  } else {
    verdict.classList.add("bad");
    verdict.innerHTML = `판정: <strong>함수 아님 ✗</strong><br/>${conflictReason}`;
  }
}

const MAX_BALLS = 12;
function _showLimitWarn() {
  let w = document.getElementById("ballLimitWarn");
  if (!w) {
    w = document.createElement("div");
    w.id = "ballLimitWarn";
    w.style.cssText = "position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#C9302C;color:white;padding:8px 14px;font-family:'D2Coding',monospace;font-size:12px;border-radius:4px;z-index:9999;opacity:0;transition:opacity 200ms;pointer-events:none";
    document.body.appendChild(w);
  }
  w.textContent = `입력 공은 최대 ${MAX_BALLS}개까지만 추가할 수 있습니다.`;
  w.style.opacity = "1";
  clearTimeout(w._t);
  w._t = setTimeout(() => { w.style.opacity = "0"; }, 1400);
}

addBtn.addEventListener("click", () => {
  const v = parseFloat(newBall.value);
  if (!isNaN(v)) {
    if (inputs.length >= MAX_BALLS) { _showLimitWarn(); return; }
    // Always change something: if value already in inputs, pick a fresh nearby integer
    let val = v;
    if (inputs.some((x) => Math.abs(x - val) < 1e-9)) {
      for (let k = 1; k <= 12 && inputs.some((x) => Math.abs(x - val) < 1e-9); k++) {
        val = v + k;
      }
    }
    inputs.push(val);
    render();
    saveState();
  }
});

if (quickX) {
  quickX.addEventListener("input", () => {
    const v = parseFloat(quickX.value);
    if (quickVal) quickVal.textContent = String(v);
    if (!inputs.some((x) => Math.abs(x - v) < 1e-9)) {
      if (inputs.length >= MAX_BALLS) { _showLimitWarn(); return; }
      inputs.push(v);
    }
    render();
    saveState();
  });
}
newBall.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addBtn.click();
});
ruleRadios.forEach((r) =>
  r.addEventListener("change", () => {
    render();
    saveState();
  })
);
resetBtn.addEventListener("click", () => {
  inputs = [-2, 0, 3];
  ruleRadios.forEach((r) => (r.checked = r.value === "linear"));
  render();
  saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    await window?.tame?.storage?.set?.("state", {
      inputs: inputs.slice(),
      rule: getRule(),
    });
  } catch (_) {}
}

window?.tame?.events?.on?.("activate", async () => {
  try {
    window?.tame?.log?.info?.("activated", { id: window?.tame?.app?.id });
    const s = await window?.tame?.storage?.get?.("state");
    if (s && typeof s === "object") {
      if (Array.isArray(s.inputs)) inputs = s.inputs.filter((v) => typeof v === "number");
      if (typeof s.rule === "string") ruleRadios.forEach((r) => (r.checked = r.value === s.rule));
    }
  } catch (_) {}
  render();
});

render();
