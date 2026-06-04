// 복소수 평면 — Tier 1 .eduapp
// 두 복소수 z1, z2의 합·차·곱·나눗셈·켤레를 시각화

const COLORS = {
  bg: "#FBF8F0",
  board: "#FFFFFF",
  line: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  accent: "#C75D2C",
  muted: "#8B7355",
  softLine: "#E6DEC9",
  grid: "#EFE7D2",
  z1: "#C75D2C",
  z2: "#6B7E4E",
  result: "#2A2520",
  ghost: "rgba(184, 154, 111, 0.45)",
};

const canvas = document.getElementById("plane");
const ctx = canvas.getContext("2d");
const stageSub = document.getElementById("stageSub");

const z1aInput = document.getElementById("z1a");
const z1bInput = document.getElementById("z1b");
const z2aInput = document.getElementById("z2a");
const z2bInput = document.getElementById("z2b");

const vZ1 = document.getElementById("vZ1");
const vZ2 = document.getElementById("vZ2");
const vRes = document.getElementById("vRes");
const vAbs = document.getElementById("vAbs");
const vArg = document.getElementById("vArg");

const opGrid = document.getElementById("opGrid");
const playBtn = document.getElementById("playBtn");
const resetBtn = document.getElementById("resetBtn");

const DEFAULT_STATE = {
  z1: { a: 2, b: 1 },
  z2: { a: 1, b: 2 },
  op: "add",
};

const state = {
  z1: { ...DEFAULT_STATE.z1 },
  z2: { ...DEFAULT_STATE.z2 },
  op: DEFAULT_STATE.op,
  drag: null,
  anim: null, // { kind, t0, dur }
};

// ---------- 복소수 산술 ----------
function cAdd(a, b) { return { a: a.a + b.a, b: a.b + b.b }; }
function cSub(a, b) { return { a: a.a - b.a, b: a.b - b.b }; }
function cMul(a, b) {
  return { a: a.a * b.a - a.b * b.b, b: a.a * b.b + a.b * b.a };
}
function cDiv(a, b) {
  const d = b.a * b.a + b.b * b.b;
  if (d < 1e-12) return { a: NaN, b: NaN };
  return {
    a: (a.a * b.a + a.b * b.b) / d,
    b: (a.b * b.a - a.a * b.b) / d,
  };
}
function cConj(a) { return { a: a.a, b: -a.b }; }
function cAbs(a) { return Math.sqrt(a.a * a.a + a.b * a.b); }
function cArg(a) { return Math.atan2(a.b, a.a); }
function cFromPolar(r, t) { return { a: r * Math.cos(t), b: r * Math.sin(t) }; }

function computeResult() {
  const { z1, z2, op } = state;
  switch (op) {
    case "add": return cAdd(z1, z2);
    case "sub": return cSub(z1, z2);
    case "mul": return cMul(z1, z2);
    case "div": return cDiv(z1, z2);
    case "conj": return cConj(z1);
  }
}

function fmtNum(n, d = 2) {
  if (!isFinite(n)) return "—";
  const r = Math.round(n * 10 ** d) / 10 ** d;
  if (Math.abs(r) < 1e-9) return "0";
  return r.toFixed(d).replace(/\.?0+$/, "") || "0";
}

function fmtZ(z) {
  if (!isFinite(z.a) || !isFinite(z.b)) return "정의되지 않음";
  const a = fmtNum(z.a);
  const b = fmtNum(Math.abs(z.b));
  if (Math.abs(z.b) < 1e-9) return a;
  if (Math.abs(z.a) < 1e-9) return (z.b < 0 ? "-" : "") + (b === "1" ? "" : b) + "i";
  const sign = z.b < 0 ? " - " : " + ";
  return a + sign + (b === "1" ? "" : b) + "i";
}

function fmtZTeX(z) {
  if (!isFinite(z.a) || !isFinite(z.b)) return "\\text{정의되지 않음}";
  const a = fmtNum(z.a);
  const b = fmtNum(Math.abs(z.b));
  if (Math.abs(z.b) < 1e-9) return a;
  if (Math.abs(z.a) < 1e-9) return (z.b < 0 ? "-" : "") + (b === "1" ? "" : b) + "i";
  const sign = z.b < 0 ? " - " : " + ";
  return a + sign + (b === "1" ? "" : b) + "i";
}

// ---------- 좌표 변환 ----------
const VIEW = { range: 5 }; // -range..+range
let CW = 0, CH = 0;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  CW = rect.width;
  CH = rect.height;
}

function plotScale() {
  const margin = 40;
  return Math.min(CW - margin * 2, CH - margin * 2) / (2 * VIEW.range);
}
function ox() { return CW / 2; }
function oy() { return CH / 2; }
function toPx(re) { return ox() + re * plotScale(); }
function toPy(im) { return oy() - im * plotScale(); }
function fromPx(px) { return (px - ox()) / plotScale(); }
function fromPy(py) { return -(py - oy()) / plotScale(); }

// ---------- 그리기 ----------
function drawGrid() {
  const s = plotScale();
  const xL = ox() - VIEW.range * s;
  const xR = ox() + VIEW.range * s;
  const yT = oy() - VIEW.range * s;
  const yB = oy() + VIEW.range * s;

  // 배경
  ctx.fillStyle = COLORS.board;
  ctx.fillRect(0, 0, CW, CH);

  // 격자
  ctx.strokeStyle = COLORS.softLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -VIEW.range; i <= VIEW.range; i++) {
    if (i === 0) continue;
    const xp = toPx(i);
    const yp = toPy(i);
    ctx.moveTo(xp, yT);
    ctx.lineTo(xp, yB);
    ctx.moveTo(xL, yp);
    ctx.lineTo(xR, yp);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(xL, oy());
  ctx.lineTo(xR, oy());
  ctx.moveTo(ox(), yT);
  ctx.lineTo(ox(), yB);
  ctx.stroke();

  // 축 화살표
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.moveTo(xR, oy());
  ctx.lineTo(xR - 8, oy() - 4);
  ctx.lineTo(xR - 8, oy() + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ox(), yT);
  ctx.lineTo(ox() - 4, yT + 8);
  ctx.lineTo(ox() + 4, yT + 8);
  ctx.closePath();
  ctx.fill();

  // 축 라벨
  ctx.font = "bold 13px 'Pretendard', sans-serif";
  ctx.fillStyle = COLORS.chalk;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Re", xR + 6, oy() + 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("Im", ox(), yT - 6);

  // 단위 눈금
  ctx.font = "10px 'D2Coding', monospace";
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = -VIEW.range; i <= VIEW.range; i++) {
    if (i === 0) continue;
    ctx.fillText(String(i), toPx(i), oy() + 4);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = -VIEW.range; i <= VIEW.range; i++) {
    if (i === 0) continue;
    ctx.fillText(`${i}i`, ox() - 4, toPy(i));
  }

  // 원점 라벨
  ctx.font = "11px 'D2Coding', monospace";
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("O", ox() - 4, oy() + 4);
}

function drawArrow(z, color, opts = {}) {
  const px = toPx(z.a);
  const py = toPy(z.b);
  const ox0 = toPx(opts.fromA ?? 0);
  const oy0 = toPy(opts.fromB ?? 0);

  ctx.strokeStyle = color;
  ctx.lineWidth = opts.dashed ? 1.5 : 2;
  if (opts.dashed) ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(ox0, oy0);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);

  // 화살촉
  if (!opts.noHead) {
    const dx = px - ox0;
    const dy = py - oy0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 4) {
      const ux = dx / len, uy = dy / len;
      const headLen = 9;
      const headW = 5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - ux * headLen + uy * headW, py - uy * headLen - ux * headW);
      ctx.lineTo(px - ux * headLen - uy * headW, py - uy * headLen + ux * headW);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawArc(z, color) {
  // arg z 호 (양의 실축에서 z 방향까지)
  const r = 30;
  const ang = -cArg(z); // canvas y 반전
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ox(), oy(), r, 0, ang, ang < 0 ? false : true);
  ctx.stroke();
}

function drawPoint(z, color, label, isDrag = false) {
  if (!isFinite(z.a) || !isFinite(z.b)) return;
  const px = toPx(z.a);
  const py = toPy(z.b);

  // 점
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px, py, isDrag ? 8 : 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.board;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 라벨
  ctx.font = "bold 14px 'Pretendard', sans-serif";
  ctx.fillStyle = COLORS.line;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // 라벨 위치 (점에서 살짝 떨어짐)
  const offX = z.a >= 0 ? 12 : -12;
  const offY = z.b >= 0 ? -14 : 14;
  ctx.textAlign = z.a >= 0 ? "left" : "right";
  ctx.fillText(label, px + offX, py + offY);

  // 좌표 라벨
  ctx.font = "10px 'D2Coding', monospace";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(`(${fmtNum(z.a)}, ${fmtNum(z.b)})`, px + offX, py + offY + 14);
}

function drawAbsLine(z, color) {
  // 원점에서 z까지 점선 (절댓값 = 길이)
  const px = toPx(z.a);
  const py = toPy(z.b);
  const midX = (ox() + px) / 2;
  const midY = (oy() + py) / 2;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const r = cAbs(z);
  // 살짝 수직 이격
  const dx = px - ox();
  const dy = py - oy();
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len * 12;
  const ny = dx / len * 12;
  ctx.fillText(`|z|=${fmtNum(r, 2)}`, midX + nx, midY + ny);
}

function drawOperationVisual(z1, z2, op, result) {
  switch (op) {
    case "add": {
      // 평행사변형 점선
      ctx.strokeStyle = COLORS.ghost;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(toPx(z1.a), toPy(z1.b));
      ctx.lineTo(toPx(result.a), toPy(result.b));
      ctx.moveTo(toPx(z2.a), toPy(z2.b));
      ctx.lineTo(toPx(result.a), toPy(result.b));
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case "sub": {
      // z1에서 z1-z2 화살표
      drawArrow(result, COLORS.result, { dashed: true });
      // -z2 보조 표시
      ctx.font = "10px 'D2Coding', monospace";
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = "left";
      ctx.fillText("z₁ − z₂", toPx(result.a) + 10, toPy(result.b) + 18);
      break;
    }
    case "mul":
    case "div": {
      // 나눗셈에서 z2 → 0 인 경우: 정의되지 않음 텍스트 오버레이
      if (op === "div" && cAbs(z2) < 1e-9) {
        ctx.save();
        ctx.fillStyle = "rgba(199, 93, 44, 0.92)";
        ctx.font = "bold 22px 'Pretendard', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("z₂ = 0 → 정의되지 않음", ox(), oy() - 24);
        ctx.font = "13px 'Pretendard', sans-serif";
        ctx.fillStyle = "rgba(112, 84, 56, 0.9)";
        ctx.fillText("0으로 나눌 수 없습니다.", ox(), oy());
        ctx.restore();
        break;
      }
      // 회전 가이드: z1→result 호
      ctx.strokeStyle = COLORS.ghost;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 4]);
      const r1 = cAbs(z1);
      const rr = cAbs(result);
      if (isFinite(rr)) {
        ctx.beginPath();
        ctx.arc(ox(), oy(), r1 * plotScale(), -cArg(z1), -cArg(result), cArg(result) > cArg(z1));
        ctx.stroke();
        // 결과 반지름 원 가이드
        ctx.strokeStyle = "rgba(184, 154, 111, 0.25)";
        ctx.beginPath();
        ctx.arc(ox(), oy(), rr * plotScale(), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    case "conj": {
      // z1과 z̄을 잇는 점선 (실축에 대칭)
      ctx.strokeStyle = COLORS.ghost;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(toPx(z1.a), toPy(z1.b));
      ctx.lineTo(toPx(result.a), toPy(result.b));
      ctx.stroke();
      ctx.setLineDash([]);
      // 실축 강조
      ctx.strokeStyle = "rgba(199, 93, 44, 0.25)";
      ctx.lineWidth = 2;
      const minA = Math.min(z1.a, result.a);
      const maxA = Math.max(z1.a, result.a);
      ctx.beginPath();
      ctx.moveTo(toPx(minA), oy());
      ctx.lineTo(toPx(maxA), oy());
      ctx.stroke();
      break;
    }
  }
}

function render() {
  fitCanvas();
  drawGrid();

  // 애니메이션이 진행 중이면 보간
  let drawZ1 = state.z1;
  let drawResult = computeResult();
  let animProgress = 1;

  if (state.anim) {
    const t = (performance.now() - state.anim.t0) / state.anim.dur;
    animProgress = Math.min(1, Math.max(0, t));
    if (animProgress < 1) {
      const easeT = 1 - (1 - animProgress) ** 3;
      if (state.anim.kind === "conj") {
        // 실수축 대칭 보간: z1.b → -z1.b
        drawResult = { a: state.z1.a, b: state.z1.b * (1 - 2 * easeT) };
      } else {
        // 곱셈/나눗셈 보간: z1에서 result로
        const r1 = cAbs(state.z1);
        const a1 = cArg(state.z1);
        const rr = cAbs(drawResult);
        const ar = cArg(drawResult);
        const r = r1 + (rr - r1) * easeT;
        const a = a1 + (ar - a1) * easeT;
        drawResult = cFromPolar(r, a);
      }
      requestAnimationFrame(render);
    } else {
      state.anim = null;
    }
  }

  const op = state.op;

  // 연산 시각화 (먼저 → 그 위에 화살표/점)
  drawOperationVisual(state.z1, state.z2, op, drawResult);

  // arg 호
  if (op !== "conj") drawArc(state.z1, "rgba(199, 93, 44, 0.45)");
  if (op !== "conj") drawArc(state.z2, "rgba(107, 126, 78, 0.45)");

  // 화살표 (원점 → z1, z2)
  drawArrow(state.z1, COLORS.z1);
  if (op !== "conj") drawArrow(state.z2, COLORS.z2);

  // 결과 화살표 (점선)
  if (op === "add" || op === "mul" || op === "div") {
    drawArrow(drawResult, COLORS.result, { dashed: false });
  } else if (op === "sub") {
    drawArrow(drawResult, COLORS.result);
  } else if (op === "conj") {
    drawArrow(drawResult, COLORS.result);
  }

  // 절댓값 라벨 (캔버스 혼잡 방지: 결과만)
  // drawAbsLine 호출은 우측 패널과 중복이므로 생략

  // 점들
  drawPoint(state.z1, COLORS.z1, "z₁", state.drag === "z1");
  if (op !== "conj") drawPoint(state.z2, COLORS.z2, "z₂", state.drag === "z2");
  drawPoint(drawResult, COLORS.result, opLabel(op));
}

function opLabel(op) {
  switch (op) {
    case "add": return "z₁+z₂";
    case "sub": return "z₁−z₂";
    case "mul": return "z₁·z₂";
    case "div": return "z₁/z₂";
    case "conj": return "z̄₁";
  }
  return "";
}

// ---------- 우측 패널 ----------
function renderKaTeX(elId, tex, display = false) {
  const el = document.getElementById(elId);
  if (!el || !window.katex) return;
  try {
    katex.render(tex, el, { displayMode: display, throwOnError: false });
  } catch (_) {
    el.textContent = tex;
  }
}

function renderInlineHTML(elId, tex) {
  const el = document.getElementById(elId);
  if (!el || !window.katex) {
    if (el) el.textContent = tex;
    return;
  }
  try {
    el.innerHTML = katex.renderToString(tex, { displayMode: false, throwOnError: false });
  } catch (_) {
    el.textContent = tex;
  }
}

function updatePanel() {
  const result = computeResult();

  // z1, z2 식
  renderInlineHTML("vZ1", `z_1 = ${fmtZTeX(state.z1)}`);
  renderInlineHTML("vZ2", `z_2 = ${fmtZTeX(state.z2)}`);

  // 결과
  let opSym = "";
  switch (state.op) {
    case "add": opSym = "z_1 + z_2"; break;
    case "sub": opSym = "z_1 - z_2"; break;
    case "mul": opSym = "z_1 \\cdot z_2"; break;
    case "div": opSym = "\\dfrac{z_1}{z_2}"; break;
    case "conj": opSym = "\\overline{z_1}"; break;
  }
  renderInlineHTML("vRes", `${opSym} = ${fmtZTeX(result)}`);

  // |z|, arg
  const absZ = cAbs(result);
  const argZ = cArg(result);
  renderInlineHTML("vAbs", `|\\,${state.op === "conj" ? "\\overline{z_1}" : "z"}\\,| = ${fmtNum(absZ, 3)}`);
  const argDeg = (argZ * 180) / Math.PI;
  renderInlineHTML("vArg", `\\arg = ${fmtNum(argDeg, 1)}^\\circ \\;(${fmtNum(argZ, 3)}\\text{ rad})`);
  if (isFinite(absZ) && isFinite(argZ)) {
    renderInlineHTML("vPolar", `${fmtNum(absZ, 3)}\\,e^{i\\,${fmtNum(argZ, 3)}} = ${fmtNum(absZ, 3)}\\,(\\cos ${fmtNum(argDeg, 1)}^\\circ + i\\sin ${fmtNum(argDeg, 1)}^\\circ)`);
  } else {
    renderInlineHTML("vPolar", `\\text{정의되지 않음}`);
  }

  // 인풋 동기화 (드래그 중이 아닐 때)
  if (state.drag !== "z1" && document.activeElement !== z1aInput && document.activeElement !== z1bInput) {
    z1aInput.value = state.z1.a.toFixed(2);
    z1bInput.value = state.z1.b.toFixed(2);
  }
  if (state.drag !== "z2" && document.activeElement !== z2aInput && document.activeElement !== z2bInput) {
    z2aInput.value = state.z2.a.toFixed(2);
    z2bInput.value = state.z2.b.toFixed(2);
  }

  // 토글 상태
  opGrid.querySelectorAll(".op-btn").forEach((b) => {
    b.classList.toggle("on", b.dataset.op === state.op);
  });

  // 부제
  stageSub.textContent = state.op === "conj"
    ? "z₁의 켤레는 실축 대칭"
    : `드래그 또는 좌표 입력 · 연산: ${opLabel(state.op)}`;
}

function renderDefinitions() {
  renderKaTeX("defI", "i^2 = -1");
  renderKaTeX("defZ", "z = a + bi \\;\\;(a, b \\in \\mathbb{R})");
  renderKaTeX("defAbs", "|z| = \\sqrt{a^2 + b^2}");
  renderKaTeX("defArg", "\\arg z = \\theta,\\;\\; \\tan\\theta = \\dfrac{b}{a}");
  renderKaTeX("defConj", "\\overline{z} = a - bi");
  renderKaTeX("defMul", "z_1 z_2 = |z_1||z_2|\\,e^{i(\\theta_1+\\theta_2)}");
  renderKaTeX("defEuler", "e^{i\\pi} + 1 = 0");
}

// ---------- 인터랙션 ----------
function pickPoint(mx, my) {
  const r = 14;
  const z1px = toPx(state.z1.a), z1py = toPy(state.z1.b);
  const z2px = toPx(state.z2.a), z2py = toPy(state.z2.b);
  const d1 = Math.hypot(mx - z1px, my - z1py);
  const d2 = Math.hypot(mx - z2px, my - z2py);
  if (state.op === "conj") {
    return d1 <= r ? "z1" : null;
  }
  if (d1 <= r && d1 <= d2) return "z1";
  if (d2 <= r) return "z2";
  return null;
}

function snapVal(v) {
  // 0.1 단위 (Shift 안 누름) — 단순화: 그냥 0.1단위
  return Math.round(v * 10) / 10;
}

canvas.addEventListener("mousedown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const pick = pickPoint(mx, my);
  if (pick) {
    state.drag = pick;
    canvas.classList.add("grabbing");
  }
});

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  if (state.drag) {
    const a = snapVal(fromPx(mx));
    const b = snapVal(fromPy(my));
    const clamped = (v) => Math.max(-VIEW.range, Math.min(VIEW.range, v));
    state[state.drag] = { a: clamped(a), b: clamped(b) };
    render();
    updatePanel();
    saveState();
  } else {
    // 호버 커서
    const pick = pickPoint(mx, my);
    canvas.style.cursor = pick ? "grab" : "default";
  }
});

window.addEventListener("mouseup", () => {
  if (state.drag) {
    state.drag = null;
    canvas.classList.remove("grabbing");
    render();
  }
});

// 좌표 인풋
function bindInput(input, getter, setter) {
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    if (!isFinite(v)) return;
    setter(Math.max(-VIEW.range, Math.min(VIEW.range, v)));
    render();
    updatePanel();
    saveState();
  });
}
bindInput(z1aInput, () => state.z1.a, (v) => { state.z1.a = v; });
bindInput(z1bInput, () => state.z1.b, (v) => { state.z1.b = v; });
bindInput(z2aInput, () => state.z2.a, (v) => { state.z2.a = v; });
bindInput(z2bInput, () => state.z2.b, (v) => { state.z2.b = v; });

// 연산 토글
opGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".op-btn");
  if (!btn) return;
  setOp(btn.dataset.op);
});

function setOp(op) {
  const prev = state.op;
  state.op = op;
  // conj 모드 진입 시 반사 애니메이션
  if (op === "conj" && prev !== "conj") {
    state.anim = { kind: "conj", t0: performance.now(), dur: 700 };
  }
  render();
  updatePanel();
  saveState();
}

// 특수점
document.querySelectorAll(".spec-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const k = btn.dataset.special;
    const map = {
      "i": { a: 0, b: 1 },
      "1": { a: 1, b: 0 },
      "-1": { a: -1, b: 0 },
      "1+i": { a: 1, b: 1 },
      "1-i": { a: 1, b: -1 },
      "-i": { a: 0, b: -1 },
    };
    if (map[k]) {
      state.z1 = { ...map[k] };
      render();
      updatePanel();
      saveState();
    }
  });
});

// 재생 / 리셋
playBtn.addEventListener("click", () => playMulAnim());
resetBtn.addEventListener("click", () => reset());

function playMulAnim() {
  if (state.op !== "mul" && state.op !== "div") setOp(state.op === "div" ? "div" : "mul");
  state.anim = { kind: "muldiv", t0: performance.now(), dur: 1200 };
  render();
}

function reset() {
  state.z1 = { ...DEFAULT_STATE.z1 };
  state.z2 = { ...DEFAULT_STATE.z2 };
  state.op = DEFAULT_STATE.op;
  render();
  updatePanel();
  saveState();
}

// 키보드
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) return;
  if (e.key === "1") { setOp("add"); e.preventDefault(); }
  else if (e.key === "2") { setOp("sub"); e.preventDefault(); }
  else if (e.key === "3") { setOp("mul"); e.preventDefault(); }
  else if (e.key === "4") { setOp("div"); e.preventDefault(); }
  else if (e.key === "5") { setOp("conj"); e.preventDefault(); }
  else if (e.key === " " || e.code === "Space") { playMulAnim(); e.preventDefault(); }
  else if (e.key === "r" || e.key === "R") { reset(); e.preventDefault(); }
});

window.addEventListener("resize", () => {
  render();
});

// ---------- 저장 / 복원 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      z1: state.z1,
      z2: state.z2,
      op: state.op,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (s.z1 && typeof s.z1.a === "number" && typeof s.z1.b === "number") {
        state.z1 = { a: s.z1.a, b: s.z1.b };
      }
      if (s.z2 && typeof s.z2.a === "number" && typeof s.z2.b === "number") {
        state.z2 = { a: s.z2.a, b: s.z2.b };
      }
      if (typeof s.op === "string" && ["add", "sub", "mul", "div", "conj"].includes(s.op)) {
        state.op = s.op;
      }
    }
  } catch (_) {}
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    boot();
  });
}

function boot() {
  renderDefinitions();
  render();
  updatePanel();
}

(async () => {
  await loadState();
  // KaTeX이 defer로 로드되므로 약간 기다리기
  if (window.katex) {
    boot();
  } else {
    const wait = setInterval(() => {
      if (window.katex) {
        clearInterval(wait);
        boot();
      }
    }, 50);
    // 안전 타임아웃 (수식이 없어도 그래프는 그림)
    setTimeout(() => {
      clearInterval(wait);
      boot();
    }, 2000);
  }
})();
