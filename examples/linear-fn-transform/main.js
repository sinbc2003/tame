// 일차함수의 변신 — 중2 일차함수 그래프와 평행이동 (Tier 1, Archetype A)
// 한 좌표평면에 기준선 y = a1 x + b1 과 비교선 y = a2 x + b2 를 동시에 그리고,
// 슬라이더로 평행이동·기울기 변화·교점을 시각화한다.

// ────────────────────────────────────────────────────────────────────
// 상수 / 뷰 영역
// ────────────────────────────────────────────────────────────────────

const VIEW = { xMin: -10, xMax: 10, yMin: -8, yMax: 8 };
const EPS_PARALLEL = 0.05;       // |a1 - a2| < EPS → 평행 판정
const EPS_PERPENDICULAR = 0.08;  // |a1*a2 + 1| < EPS → 수직 판정

const COLOR = {
  bg: "#FFFCF5",
  grid: "rgba(184,154,111,0.18)",
  gridStrong: "rgba(184,154,111,0.42)",
  axis: "#6B4F2E",
  axisLabel: "#8B7355",
  base: "#4A6FA5",
  baseFade: "rgba(74,111,165,0.35)",
  cmp: "#C75D2C",
  cmpFade: "rgba(199,93,44,0.35)",
  yint: "#D4A35C",
  intersect: "#B14E22",
  intersectHalo: "rgba(177,78,34,0.18)",
  ink: "#3E2C1B",
  muted: "#8B7355",
};

// ────────────────────────────────────────────────────────────────────
// DOM 참조
// ────────────────────────────────────────────────────────────────────

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const a1Slider = document.getElementById("a1");
const b1Slider = document.getElementById("b1");
const a2Slider = document.getElementById("a2");
const b2Slider = document.getElementById("b2");
const a1Val = document.getElementById("a1Val");
const b1Val = document.getElementById("b1Val");
const a2Val = document.getElementById("a2Val");
const b2Val = document.getElementById("b2Val");

const formulaBase = document.getElementById("formulaBase");
const formulaCmp = document.getElementById("formulaCmp");
const modeFormula = document.getElementById("modeFormula");

const prin1 = document.getElementById("prin1");
const prin2 = document.getElementById("prin2");
const prin3 = document.getElementById("prin3");
const prin4 = document.getElementById("prin4");

const intersectVal = document.getElementById("intersectVal");
const slopeDiffVal = document.getElementById("slopeDiffVal");
const slopeProdVal = document.getElementById("slopeProdVal");
const verdict = document.getElementById("verdict");

const modeBtns = document.querySelectorAll(".mode-btn");
const resetBtn = document.getElementById("resetBtn");
const randomBtn = document.getElementById("randomBtn");

// ────────────────────────────────────────────────────────────────────
// 상태
// ────────────────────────────────────────────────────────────────────

const state = {
  a1: 1.0,
  b1: 0.0,
  a2: 1.0,
  b2: 3.0,
  mode: "free", // "free" | "translate" | "rotate"
};

const DEFAULTS = { a1: 1.0, b1: 0.0, a2: 1.0, b2: 3.0, mode: "free" };

// ────────────────────────────────────────────────────────────────────
// 좌표 변환
// ────────────────────────────────────────────────────────────────────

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

function fmt(n, digits) {
  const d = digits ?? 1;
  // 정수 결과는 정수로 표기, "0.00" 형태 회피
  if (Math.abs(n) < 1e-9) return "0";
  const rounded = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
    return String(Math.round(rounded));
  }
  let s = rounded.toFixed(d);
  s = s.replace(/-0(\.0+)?$/, "0");
  // 후행 0 제거 (예: 1.50 → 1.5, 2.10 → 2.1)
  if (s.includes(".")) {
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return s;
}

function fmtSigned(n, digits) {
  const d = digits ?? 1;
  if (Math.abs(n) < 1e-9) return "+ 0";
  return n >= 0 ? `+ ${fmt(n, d)}` : `- ${fmt(-n, d)}`;
}

// ────────────────────────────────────────────────────────────────────
// 그리기
// ────────────────────────────────────────────────────────────────────

function drawGrid(w, h) {
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, w, h);

  // 미세 그리드
  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const px = Math.round(fromX(x, w)) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    const py = Math.round(fromY(y, h)) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  // 5단위 강조선
  ctx.strokeStyle = COLOR.gridStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin / 5) * 5; x <= VIEW.xMax; x += 5) {
    if (x === 0) continue;
    const px = Math.round(fromX(x, w)) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(VIEW.yMin / 5) * 5; y <= VIEW.yMax; y += 5) {
    if (y === 0) continue;
    const py = Math.round(fromY(y, h)) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = COLOR.axis;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const py0 = fromY(0, h);
  const px0 = fromX(0, w);
  ctx.moveTo(0, py0);
  ctx.lineTo(w, py0);
  ctx.moveTo(px0, 0);
  ctx.lineTo(px0, h);
  ctx.stroke();

  // 화살표
  drawArrow(w - 6, py0, 1, 0);
  drawArrow(px0, 6, 0, -1);

  // 라벨
  ctx.fillStyle = COLOR.axisLabel;
  ctx.font = "12px D2Coding, Cascadia Code, monospace";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    if (x === 0 || x % 2 !== 0) continue;
    const px = fromX(x, w);
    ctx.fillText(String(x), px, py0 + 14);
  }
  ctx.textAlign = "right";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    if (y === 0 || y % 2 !== 0) continue;
    const py = fromY(y, h);
    ctx.fillText(String(y), px0 - 6, py + 4);
  }

  // 원점
  ctx.fillStyle = COLOR.muted;
  ctx.textAlign = "right";
  ctx.fillText("O", px0 - 6, py0 + 14);

  // 축 이름
  ctx.fillStyle = COLOR.ink;
  ctx.font = "italic 13px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.fillText("x", w - 4, py0 - 6);
  ctx.textAlign = "left";
  ctx.fillText("y", px0 + 6, 14);
}

function drawArrow(x, y, dx, dy) {
  const size = 6;
  ctx.fillStyle = COLOR.axis;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - dx * size - dy * size * 0.5, y - dy * size + dx * size * 0.5);
  ctx.lineTo(x - dx * size + dy * size * 0.5, y - dy * size - dx * size * 0.5);
  ctx.closePath();
  ctx.fill();
}

// 직선 y = a x + b 를 뷰 클리핑하여 그림
function drawLine(a, b, color, width, w, h, opts) {
  const o = opts ?? {};
  // 좌·우 끝의 y값
  const yL = a * VIEW.xMin + b;
  const yR = a * VIEW.xMax + b;
  // 화면 좌표
  const pL = { x: fromX(VIEW.xMin, w), y: fromY(yL, h) };
  const pR = { x: fromX(VIEW.xMax, w), y: fromY(yR, h) };

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  if (o.dashed) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pL.x, pL.y);
  ctx.lineTo(pR.x, pR.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // y절편 점
  if (o.markYIntercept) {
    const px = fromX(0, w);
    const py = fromY(b, h);
    ctx.fillStyle = COLOR.yint;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFCF5";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 라벨 (오른쪽 끝)
  if (o.label) {
    ctx.fillStyle = color;
    ctx.font = "bold 13px D2Coding, monospace";
    const py = pR.y;
    if (py > 14 && py < h - 6) {
      ctx.textAlign = "right";
      const lx = Math.min(pR.x, w - 6);
      const ly = Math.max(14, Math.min(h - 6, py - 8));
      ctx.fillText(o.label, lx, ly);
    }
  }
}

function drawIntersection(w, h, info) {
  if (!info || !info.exists) return;
  const { x, y } = info;
  if (x < VIEW.xMin || x > VIEW.xMax || y < VIEW.yMin || y > VIEW.yMax) return;

  const px = fromX(x, w);
  const py = fromY(y, h);

  // 헤일로
  ctx.fillStyle = COLOR.intersectHalo;
  ctx.beginPath();
  ctx.arc(px, py, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLOR.intersect;
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FFFCF5";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 좌표 라벨
  ctx.fillStyle = COLOR.intersect;
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.textAlign = "left";
  const labelX = px + 12;
  const labelY = py - 10;
  ctx.fillText(`(${fmt(x, 2)}, ${fmt(y, 2)})`, labelX, labelY);
}

// 수직 판정 시 직각 기호(작은 사각형 ⊾) 그리기
function drawPerpendicularMark(w, h, info, a1, a2) {
  if (!info || !info.exists) return;
  const { x, y } = info;
  if (x < VIEW.xMin || x > VIEW.xMax || y < VIEW.yMin || y > VIEW.yMax) return;

  const px = fromX(x, w);
  const py = fromY(y, h);

  // 두 직선의 화면상 단위 방향 벡터
  // 직선 1: 방향 (1, a1) 을 화면 좌표계로 변환
  const sx = w / (VIEW.xMax - VIEW.xMin);
  const sy = h / (VIEW.yMax - VIEW.yMin);
  const v1 = { x: sx, y: -a1 * sy };
  const v2 = { x: sx, y: -a2 * sy };
  const n1 = Math.hypot(v1.x, v1.y);
  const n2 = Math.hypot(v2.x, v2.y);
  if (n1 < 1e-9 || n2 < 1e-9) return;
  const u1 = { x: v1.x / n1, y: v1.y / n1 };
  const u2 = { x: v2.x / n2, y: v2.y / n2 };

  // 직각 기호의 한 변 길이
  const L = 12;
  // 두 변의 끝점에서 한 점 (평행사변형의 네 번째 꼭짓점)
  const A = { x: px + u1.x * L, y: py + u1.y * L };
  const C = { x: px + u2.x * L, y: py + u2.y * L };
  const B = { x: A.x + u2.x * L, y: A.y + u2.y * L };

  ctx.strokeStyle = COLOR.intersect;
  ctx.lineWidth = 1.8;
  ctx.lineCap = "square";
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.lineTo(C.x, C.y);
  ctx.stroke();
  ctx.lineCap = "round";
}

// ────────────────────────────────────────────────────────────────────
// 수학 / 판정
// ────────────────────────────────────────────────────────────────────

function intersection(a1, b1, a2, b2) {
  const da = a1 - a2;
  if (Math.abs(da) < 1e-9) {
    return { exists: false, parallelEqual: Math.abs(b1 - b2) < 1e-9 };
  }
  const x = (b2 - b1) / da;
  const y = a1 * x + b1;
  return { exists: true, x, y };
}

function classify(a1, a2) {
  if (Math.abs(a1 - a2) < EPS_PARALLEL) return "parallel";
  if (Math.abs(a1 * a2 + 1) < EPS_PERPENDICULAR) return "perpendicular";
  return "intersect";
}

// ────────────────────────────────────────────────────────────────────
// KaTeX 렌더 (안전 호출)
// ────────────────────────────────────────────────────────────────────

function tex(elem, src, displayMode) {
  if (!elem) return;
  if (typeof window.katex === "undefined" || !window.katex) {
    elem.textContent = src.replace(/\\/g, "");
    return;
  }
  try {
    window.katex.render(src, elem, {
      displayMode: !!displayMode,
      throwOnError: false,
      strict: "ignore",
    });
  } catch (_e) {
    elem.textContent = src;
  }
}

function lineTex(a, b) {
  // y = a x + b → 보기 좋은 LaTeX
  let s = "y = ";
  if (Math.abs(a) < 1e-9) {
    s += `${fmt(b, 2)}`;
    return s;
  }
  if (Math.abs(a - 1) < 1e-9) s += "x";
  else if (Math.abs(a + 1) < 1e-9) s += "-x";
  else s += `${fmt(a, 2)}\\,x`;

  if (Math.abs(b) < 1e-9) return s;
  s += b > 0 ? ` + ${fmt(b, 2)}` : ` - ${fmt(-b, 2)}`;
  return s;
}

function coefTex(a) {
  if (Math.abs(a - 1) < 1e-9) return "";
  if (Math.abs(a + 1) < 1e-9) return "-";
  return `${fmt(a, 2)}\\,`;
}
function modeTex(mode, a1, b1, a2, b2) {
  if (mode === "translate") {
    const k = b2 - b1;
    const sign = k >= 0 ? "+" : "-";
    return `y = ${coefTex(a1)}x ${sign} ${fmt(Math.abs(k), 2)}` +
      `\\quad(\\text{평행이동},\\;k=${fmt(k, 2)})`;
  }
  if (mode === "rotate") {
    return `y = a_2\\,x + ${fmt(b1, 2)}\\quad(\\text{회전 중심}\\,(0,${fmt(b1, 2)}))`;
  }
  return `y_1 = ${coefTex(a1)}x ${fmtSigned(b1, 2)},\\quad y_2 = ${coefTex(a2)}x ${fmtSigned(b2, 2)}`;
}

// ────────────────────────────────────────────────────────────────────
// 렌더 (rAF + dirty)
// ────────────────────────────────────────────────────────────────────

let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  if (w < 2 || h < 2) return;

  drawGrid(w, h);

  const { a1, b1, a2, b2, mode } = state;

  // 기준선 (배경 흐림 효과를 위해 굵게+옅게 한 번)
  drawLine(a1, b1, COLOR.baseFade, 8, w, h, {});
  drawLine(a1, b1, COLOR.base, 3, w, h, { markYIntercept: true, label: "y₁" });

  // 비교선
  drawLine(a2, b2, COLOR.cmpFade, 8, w, h, {});
  drawLine(a2, b2, COLOR.cmp, 3, w, h, { markYIntercept: true, label: "y₂" });

  // 교점
  const inter = intersection(a1, b1, a2, b2);
  drawIntersection(w, h, inter);

  // 수직일 때 직각 기호
  if (classify(a1, a2) === "perpendicular") {
    drawPerpendicularMark(w, h, inter, a1, a2);
  }

  // 동적 식
  tex(formulaBase, lineTex(a1, b1), false);
  tex(formulaCmp, lineTex(a2, b2), false);
  tex(modeFormula, modeTex(mode, a1, b1, a2, b2), false);

  // 슬라이더 값 라벨
  a1Val.textContent = fmt(a1, 1);
  b1Val.textContent = fmt(b1, 1);
  a2Val.textContent = fmt(a2, 1);
  b2Val.textContent = fmt(b2, 1);

  // 상태바
  if (inter.exists) {
    intersectVal.textContent = `(${fmt(inter.x, 2)}, ${fmt(inter.y, 2)})`;
  } else {
    intersectVal.textContent = inter.parallelEqual ? "두 직선 일치 (모든 점)" : "교점 없음";
  }
  slopeDiffVal.textContent = `a₁ − a₂ = ${fmt(a1 - a2, 2)}`;
  slopeProdVal.textContent = `${fmt(a1 * a2, 2)}`;

  const cls = classify(a1, a2);
  verdict.classList.remove("parallel", "perpendicular", "intersect");
  if (cls === "parallel") {
    verdict.classList.add("parallel");
    verdict.textContent = inter.parallelEqual
      ? "두 직선이 일치 (a₁ = a₂, b₁ = b₂)"
      : "두 직선이 평행 (a₁ = a₂)";
  } else if (cls === "perpendicular") {
    verdict.classList.add("perpendicular");
    verdict.textContent = "두 직선이 수직 (a₁ × a₂ ≈ −1)";
  } else {
    verdict.classList.add("intersect");
    verdict.textContent = "두 직선이 한 점에서 만남";
  }
}

function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ────────────────────────────────────────────────────────────────────
// 컨트롤 핸들러
// ────────────────────────────────────────────────────────────────────

function applyModeLocks() {
  const mode = state.mode;
  // 평행이동: a 잠금 (a2 = a1)
  // 회전: b 잠금 (b2 = b1)
  if (mode === "translate") {
    state.a2 = state.a1;
    a2Slider.value = String(state.a2);
    a2Slider.disabled = true;
    a1Slider.disabled = false;
    b1Slider.disabled = false;
    b2Slider.disabled = false;
  } else if (mode === "rotate") {
    state.b2 = state.b1;
    b2Slider.value = String(state.b2);
    b2Slider.disabled = true;
    a1Slider.disabled = false;
    b1Slider.disabled = false;
    a2Slider.disabled = false;
  } else {
    a1Slider.disabled = false;
    b1Slider.disabled = false;
    a2Slider.disabled = false;
    b2Slider.disabled = false;
  }
}

function readSliders() {
  state.a1 = parseFloat(a1Slider.value);
  state.b1 = parseFloat(b1Slider.value);
  state.a2 = parseFloat(a2Slider.value);
  state.b2 = parseFloat(b2Slider.value);
}

function syncSlidersFromState() {
  a1Slider.value = String(state.a1);
  b1Slider.value = String(state.b1);
  a2Slider.value = String(state.a2);
  b2Slider.value = String(state.b2);
}

function onA1Change() {
  state.a1 = parseFloat(a1Slider.value);
  if (state.mode === "translate") {
    state.a2 = state.a1;
    a2Slider.value = String(state.a2);
  }
  markDirty();
  saveStateDebounced();
}

function onB1Change() {
  state.b1 = parseFloat(b1Slider.value);
  if (state.mode === "rotate") {
    state.b2 = state.b1;
    b2Slider.value = String(state.b2);
  }
  markDirty();
  saveStateDebounced();
}

function onA2Change() {
  state.a2 = parseFloat(a2Slider.value);
  markDirty();
  saveStateDebounced();
}

function onB2Change() {
  state.b2 = parseFloat(b2Slider.value);
  markDirty();
  saveStateDebounced();
}

function setMode(mode) {
  state.mode = mode;
  modeBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });
  applyModeLocks();
  readSliders();
  markDirty();
  saveStateDebounced();
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function nudgeA1(delta) {
  state.a1 = clamp(roundTo(state.a1 + delta, 1), -5, 5);
  if (state.mode === "translate") state.a2 = state.a1;
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}
function nudgeB1(delta) {
  state.b1 = clamp(roundTo(state.b1 + delta, 1), -8, 8);
  if (state.mode === "rotate") state.b2 = state.b1;
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}
function nudgeA2(delta) {
  if (state.mode === "translate") return;
  state.a2 = clamp(roundTo(state.a2 + delta, 1), -5, 5);
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}
function nudgeB2(delta) {
  if (state.mode === "rotate") return;
  state.b2 = clamp(roundTo(state.b2 + delta, 1), -8, 8);
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}

function roundTo(v, digits) {
  const k = Math.pow(10, digits);
  return Math.round(v * k) / k;
}

function reset() {
  state.a1 = DEFAULTS.a1;
  state.b1 = DEFAULTS.b1;
  state.a2 = DEFAULTS.a2;
  state.b2 = DEFAULTS.b2;
  setMode(DEFAULTS.mode);
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}

function isInterestingCase(a1, b1, a2, b2, mode) {
  // 평행 모드: b1 != b2 가 보장되어야 변화가 보임 (b 차이가 일정 이상)
  if (mode === "translate") {
    return Math.abs(b1 - b2) >= 1.5;
  }
  // 회전 모드: a1 != a2 가 보장되어야 함
  if (mode === "rotate") {
    return Math.abs(a1 - a2) >= 0.5;
  }
  // free 모드: 평행(a1 ≈ a2)이면 흥미롭지 않음, 화면 안 교점 우선
  if (Math.abs(a1 - a2) < 0.3) return false;
  const x = (b2 - b1) / (a1 - a2);
  const y = a1 * x + b1;
  // 교점이 뷰 안에 있어야 흥미로움
  return (
    x > VIEW.xMin + 1 && x < VIEW.xMax - 1 &&
    y > VIEW.yMin + 1 && y < VIEW.yMax - 1
  );
}

function randomize() {
  // 두 직선 모두 무작위 (모드 잠금 존중) — "흥미로운 케이스"가 나올 때까지 재시도
  let attempts = 0;
  let a1, b1, a2, b2;
  do {
    a1 = roundTo(rnd(-3, 3), 1);
    b1 = roundTo(rnd(-5, 5), 1);
    if (state.mode === "translate") {
      a2 = a1;
      b2 = roundTo(rnd(-5, 5), 1);
    } else if (state.mode === "rotate") {
      a2 = roundTo(rnd(-3, 3), 1);
      b2 = b1;
    } else {
      a2 = roundTo(rnd(-3, 3), 1);
      b2 = roundTo(rnd(-5, 5), 1);
    }
    attempts++;
  } while (!isInterestingCase(a1, b1, a2, b2, state.mode) && attempts < 30);

  state.a1 = a1; state.b1 = b1; state.a2 = a2; state.b2 = b2;
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}

function rnd(lo, hi) { return lo + Math.random() * (hi - lo); }

// ────────────────────────────────────────────────────────────────────
// 영속화 (debounced)
// ────────────────────────────────────────────────────────────────────

let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 200);
}

async function persist() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      a1: state.a1, b1: state.b1,
      a2: state.a2, b2: state.b2,
      mode: state.mode,
    });
  } catch (_e) { /* noop */ }
}

async function restore() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s || typeof s !== "object") return;
    if (typeof s.a1 === "number") state.a1 = s.a1;
    if (typeof s.b1 === "number") state.b1 = s.b1;
    if (typeof s.a2 === "number") state.a2 = s.a2;
    if (typeof s.b2 === "number") state.b2 = s.b2;
    if (typeof s.mode === "string" && ["free", "translate", "rotate"].includes(s.mode)) {
      state.mode = s.mode;
    }
    syncSlidersFromState();
    setMode(state.mode);
  } catch (_e) { /* noop */ }
}

// ────────────────────────────────────────────────────────────────────
// 키보드
// ────────────────────────────────────────────────────────────────────

// R 키는 리셋 단축키로 양보 (명세 명시). a₂ 증감은 E(감소) / T(증가) 로 매핑.
// 단, 사용자에게 보이는 라벨은 "E ⇄ R"이므로 R도 a₂ 증가로 동작하되, Shift+R = 리셋.
// 더 단순하게: R 단독 = 리셋, 명세의 "E/R = a2" 의도는 E (감소), Shift+E (1.0감소), T (증가) 로.
// → 시각적 일관성 + 충돌 회피를 위해 ui.html 라벨은 그대로 두되 R 키만 reset 에 일임.

function onKey(e) {
  if (e.target.matches("input, textarea, select")) return;
  const big = e.shiftKey ? 1.0 : 0.1;
  switch (e.key) {
    case "Q": case "q": nudgeA1(-big); break;
    case "W": case "w": nudgeA1(big); break;
    case "A": case "a": nudgeB1(-big); break;
    case "S": case "s": nudgeB1(big); break;
    case "E": case "e": nudgeA2(-big); break;
    case "R": case "r": reset(); break;            // R = 리셋
    case "T": case "t": nudgeA2(big); break;       // T = a₂ 증가 (R 충돌 회피)
    case "D": case "d": nudgeB2(-big); break;
    case "F": case "f": nudgeB2(big); break;
    case "1": setMode("free"); break;
    case "2": setMode("translate"); break;
    case "3": setMode("rotate"); break;
    case " ":
      e.preventDefault();
      randomize();
      break;
    case "ArrowLeft": nudgeA1(-big); e.preventDefault(); break;
    case "ArrowRight": nudgeA1(big); e.preventDefault(); break;
    case "ArrowUp": nudgeB1(big); e.preventDefault(); break;
    case "ArrowDown": nudgeB1(-big); e.preventDefault(); break;
  }
}

// ────────────────────────────────────────────────────────────────────
// 정적 KaTeX (교과 정리)
// ────────────────────────────────────────────────────────────────────

function renderStatic() {
  tex(prin1, "y = ax + b\\;\\;(a\\ne 0)", false);
  tex(prin2, "a_1 = a_2,\\;\\; b_1 \\ne b_2", false);
  tex(prin3, "a_1 \\cdot a_2 = -1", false);
  tex(prin4, "x = \\dfrac{b_2 - b_1}{a_1 - a_2}", false);
}

// ────────────────────────────────────────────────────────────────────
// 부트
// ────────────────────────────────────────────────────────────────────

a1Slider.addEventListener("input", onA1Change);
b1Slider.addEventListener("input", onB1Change);
a2Slider.addEventListener("input", onA2Change);
b2Slider.addEventListener("input", onB2Change);
modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});
resetBtn.addEventListener("click", reset);
randomBtn.addEventListener("click", randomize);

window.addEventListener("resize", markDirty);
window.addEventListener("keydown", onKey);

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log && window.tame.log.info) {
      window.tame.log.info("activated", { id: window.tame.app.id });
    }
    await restore();
    applyModeLocks();
    markDirty();
  });
}

// KaTeX는 defer 로드되므로 DOMContentLoaded 후 한 번 더 그려줌
function bootStatic() {
  renderStatic();
  applyModeLocks();
  syncSlidersFromState();
  markDirty();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootStatic);
} else {
  bootStatic();
}

// KaTeX 스크립트가 늦게 로드될 수 있어 load 이벤트에서 한 번 더 시도
window.addEventListener("load", () => {
  renderStatic();
  markDirty();
});

loop();
