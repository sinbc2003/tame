// 평면벡터 — 합·내적·정사영 (Tier 1 .eduapp)
// Archetype B (Neo-Brutalist), audience: teacher
// 핵심: (1) 화살표 직관 ↔ 좌표 표현 연결, (2) 내적 = 스칼라, (3) 정사영 = 그림자

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const a1In = document.getElementById("a1");
const a2In = document.getElementById("a2");
const b1In = document.getElementById("b1");
const b2In = document.getElementById("b2");
const kSlider = document.getElementById("kSlider");
const kVal = document.getElementById("kVal");
const cardA = document.getElementById("cardA");
const cardB = document.getElementById("cardB");
const modeGrid = document.getElementById("modeGrid");
const modePill = document.getElementById("modePill");
const numToggle = document.getElementById("numToggle");
const angleToggle = document.getElementById("angleToggle");
const resetBtn = document.getElementById("resetBtn");
const defBlock = document.getElementById("defBlock");
const formulaBlock = document.getElementById("formulaBlock");

const statA = document.getElementById("statA");
const statB = document.getElementById("statB");
const statMagA = document.getElementById("statMagA");
const statMagB = document.getElementById("statMagB");
const statTheta = document.getElementById("statTheta");
const statDot = document.getElementById("statDot");
const statDot2 = document.getElementById("statDot2");
const statProj = document.getElementById("statProj");
const statPerp = document.getElementById("statPerp");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
  line: "#1A1A1A",
  gridLight: "rgba(26,26,26,0.08)",
  gridStrong: "rgba(26,26,26,0.18)",
};

const MODES = [
  { id: 0, label: "합·차·실수배",  pill: "합·차·실수배" },
  { id: 1, label: "내적",           pill: "내적" },
  { id: 2, label: "정사영",         pill: "정사영" },
  { id: 3, label: "수직 조건",      pill: "수직 조건" },
];

const DEFAULT_STATE = {
  a1: 4, a2: 3,
  b1: 5, b2: -2,
  k: 1.0,
  mode: 0,
  active: "a",
  showNum: true,
  showAngle: true,
};

const state = { ...DEFAULT_STATE };

// ---------- canvas / coords ----------

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const VIEW = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  // keep equal scaling x:y for vectors not to look distorted
  const padX = 28, padY = 28;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  // pick scale that fits
  const sx = innerW / (VIEW.xMax - VIEW.xMin);
  const sy = innerH / (VIEW.yMax - VIEW.yMin);
  const s = Math.min(sx, sy);
  const ox = padX + (innerW - s * (VIEW.xMax - VIEW.xMin)) / 2;
  const oy = padY + (innerH - s * (VIEW.yMax - VIEW.yMin)) / 2;
  return { w, h, s, ox, oy };
}

function fromX(x, L) { return L.ox + (x - VIEW.xMin) * L.s; }
function fromY(y, L) { return L.oy + (VIEW.yMax - y) * L.s; }
function toX(px, L) { return VIEW.xMin + (px - L.ox) / L.s; }
function toY(py, L) { return VIEW.yMax - (py - L.oy) / L.s; }

// ---------- drawing primitives ----------

function clearBg(L) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, L.w, L.h);
}

function drawGrid(L) {
  // light grid 1-step
  ctx.strokeStyle = COLOR.gridLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    if (x === 0) continue;
    const px = fromX(x, L);
    ctx.moveTo(px, fromY(VIEW.yMax, L));
    ctx.lineTo(px, fromY(VIEW.yMin, L));
  }
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y++) {
    if (y === 0) continue;
    const py = fromY(y, L);
    ctx.moveTo(fromX(VIEW.xMin, L), py);
    ctx.lineTo(fromX(VIEW.xMax, L), py);
  }
  ctx.stroke();

  // axes
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fromX(VIEW.xMin, L), fromY(0, L));
  ctx.lineTo(fromX(VIEW.xMax, L), fromY(0, L));
  ctx.moveTo(fromX(0, L), fromY(VIEW.yMin, L));
  ctx.lineTo(fromX(0, L), fromY(VIEW.yMax, L));
  ctx.stroke();

  // axis arrows
  drawAxisArrow(fromX(VIEW.xMax, L), fromY(0, L), 1, 0);
  drawAxisArrow(fromX(0, L), fromY(VIEW.yMax, L), 0, -1);

  // tick numbers
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    if (x === 0) continue;
    const px = fromX(x, L);
    const py = fromY(0, L);
    ctx.beginPath();
    ctx.moveTo(px, py - 4);
    ctx.lineTo(px, py + 4);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(String(x), px, py + 6);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y++) {
    if (y === 0) continue;
    const px = fromX(0, L);
    const py = fromY(y, L);
    ctx.beginPath();
    ctx.moveTo(px - 4, py);
    ctx.lineTo(px + 4, py);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(String(y), px - 6, py);
  }

  // origin label O
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("O", fromX(0, L) - 5, fromY(0, L) + 5);

  // axis labels
  ctx.font = "800 13px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("x", fromX(VIEW.xMax, L) - 4, fromY(0, L) - 6);
  ctx.textAlign = "left";
  ctx.fillText("y", fromX(0, L) + 6, fromY(VIEW.yMax, L) + 4);
}

function drawAxisArrow(x, y, dx, dy) {
  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 10 * dx + 5 * dy, y - 10 * dy + 5 * dx);
  ctx.lineTo(x - 10 * dx - 5 * dy, y - 10 * dy - 5 * dx);
  ctx.closePath();
  ctx.fill();
}

// brutalist arrow: thick line with offset shadow + filled arrow head
function drawArrow(L, x0, y0, x1, y1, color, opts = {}) {
  const px0 = fromX(x0, L), py0 = fromY(y0, L);
  const px1 = fromX(x1, L), py1 = fromY(y1, L);
  const dx = px1 - px0, dy = py1 - py0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len;
  const headSize = opts.headSize || 14;
  const lineW = opts.lineWidth || 6;
  // ensure head doesn't overshoot
  const lx = px1 - ux * headSize * 0.85;
  const ly = py1 - uy * headSize * 0.85;

  // outer black "shadow" border by drawing thicker stroke first
  if (!opts.dashed) {
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = lineW + 4;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(px0, py0);
    ctx.lineTo(lx, ly);
    ctx.stroke();
  }

  // inner colored line
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  if (opts.dashed) {
    ctx.setLineDash([7, 5]);
  } else {
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.moveTo(px0, py0);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.setLineDash([]);

  // arrow head: outer black + inner color (brutalist)
  const hx = px1, hy = py1;
  const bx = hx - ux * headSize;
  const by = hy - uy * headSize;
  const wnx = -uy, wny = ux;
  const wHalf = headSize * 0.6;

  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  ctx.moveTo(hx + ux * 2, hy + uy * 2);
  ctx.lineTo(bx + wnx * (wHalf + 2), by + wny * (wHalf + 2));
  ctx.lineTo(bx - wnx * (wHalf + 2), by - wny * (wHalf + 2));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(bx + wnx * wHalf, by + wny * wHalf);
  ctx.lineTo(bx - wnx * wHalf, by - wny * wHalf);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawDashedSegment(L, x0, y0, x1, y1, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(fromX(x0, L), fromY(y0, L));
  ctx.lineTo(fromX(x1, L), fromY(y1, L));
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTipLabel(L, x, y, text, fill) {
  if (!state.showNum) return;
  const px = fromX(x, L);
  const py = fromY(y, L);
  ctx.font = "800 13px D2Coding, monospace";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const tw = ctx.measureText(text).width;
  const padW = 6, padH = 4;
  const lx = px + 10, ly = py - 10;
  ctx.fillStyle = fill;
  ctx.fillRect(lx, ly - 9 - padH, tw + padW * 2, 18 + padH * 2);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(lx, ly - 9 - padH, tw + padW * 2, 18 + padH * 2);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(text, lx + padW, ly);
}

function drawEndDot(L, x, y, fill, isActive) {
  const px = fromX(x, L), py = fromY(y, L);
  const r = isActive ? 9 : 7;
  // shadow
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(px - r + 3, py - r + 3, r * 2, r * 2);
  // body
  ctx.fillStyle = fill;
  ctx.fillRect(px - r, py - r, r * 2, r * 2);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = isActive ? 3 : 2;
  ctx.strokeRect(px - r, py - r, r * 2, r * 2);
  if (isActive) {
    ctx.strokeStyle = COLOR.hot;
    ctx.lineWidth = 2;
    ctx.strokeRect(px - r - 4, py - r - 4, r * 2 + 8, r * 2 + 8);
  }
}

function drawParallelogramFill(L, x1, y1, x2, y2, fill) {
  // parallelogram with vertices O, a, a+b, b
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(fromX(0, L), fromY(0, L));
  ctx.lineTo(fromX(x1, L), fromY(y1, L));
  ctx.lineTo(fromX(x1 + x2, L), fromY(y1 + y2, L));
  ctx.lineTo(fromX(x2, L), fromY(y2, L));
  ctx.closePath();
  ctx.fill();
  // light boundary
  ctx.strokeStyle = "rgba(26,26,26,0.45)";
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawAngleArc(L, x1, y1, x2, y2, color) {
  if (!state.showAngle) return;
  const cx = fromX(0, L), cy = fromY(0, L);
  // canvas y is inverted
  const ang1 = Math.atan2(-y1, x1);
  const ang2 = Math.atan2(-y2, x2);
  const r = 30;
  let start = ang1, end = ang2;
  // pick shorter sweep
  let diff = end - start;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const ccw = diff < 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + diff, ccw);
  ctx.stroke();

  // theta label at mid angle
  const midAng = start + diff / 2;
  const lx = cx + Math.cos(midAng) * (r + 14);
  const ly = cy + Math.sin(midAng) * (r + 14);
  const theta = Math.abs((Math.acos(clampDot(cosTheta())) * 180) / Math.PI);
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 13px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const txt = `θ=${theta.toFixed(1)}°`;
  const tw = ctx.measureText(txt).width;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(lx - tw / 2 - 5, ly - 10, tw + 10, 20);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - tw / 2 - 5, ly - 10, tw + 10, 20);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(txt, lx, ly);
}

function drawRightAngleMark(L, x1, y1, x2, y2) {
  // mark at origin between two perpendicular vectors
  const sz = 14;
  const m1 = unit(x1, y1);
  const m2 = unit(x2, y2);
  if (!m1 || !m2) return;
  const cx = fromX(0, L), cy = fromY(0, L);
  // need pixel directions
  const px1 = fromX(m1.x, L) - cx;
  const py1 = fromY(m1.y, L) - cy;
  const px2 = fromX(m2.x, L) - cx;
  const py2 = fromY(m2.y, L) - cy;
  const lx1 = Math.hypot(px1, py1) || 1;
  const lx2 = Math.hypot(px2, py2) || 1;
  const ux1 = px1 / lx1, uy1 = py1 / lx1;
  const ux2 = px2 / lx2, uy2 = py2 / lx2;

  ctx.strokeStyle = COLOR.sage;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + ux1 * sz, cy + uy1 * sz);
  ctx.lineTo(cx + ux1 * sz + ux2 * sz, cy + uy1 * sz + uy2 * sz);
  ctx.lineTo(cx + ux2 * sz, cy + uy2 * sz);
  ctx.stroke();
}

// ---------- math helpers ----------

function dot() { return state.a1 * state.b1 + state.a2 * state.b2; }
function magA() { return Math.hypot(state.a1, state.a2); }
function magB() { return Math.hypot(state.b1, state.b2); }
function cosTheta() {
  const m = magA() * magB();
  if (m < 1e-9) return 0;
  return dot() / m;
}
function clampDot(v) { return Math.max(-1, Math.min(1, v)); }
function unit(x, y) {
  const m = Math.hypot(x, y);
  if (m < 1e-9) return null;
  return { x: x / m, y: y / m };
}
function projVec() {
  // projection of a onto b = ((a·b)/|b|^2) * b
  const m2 = state.b1 * state.b1 + state.b2 * state.b2;
  if (m2 < 1e-9) return { x: 0, y: 0, scalar: 0 };
  const t = dot() / m2;
  return { x: t * state.b1, y: t * state.b2, scalar: dot() / Math.hypot(state.b1, state.b2) };
}

function fmt(n, d = 2) {
  if (Math.abs(n - Math.round(n)) < 0.005) return String(Math.round(n));
  return n.toFixed(d);
}

// ---------- mode-specific overlays ----------

function drawModeSum(L) {
  const a1 = state.a1, a2 = state.a2;
  const b1 = state.b1, b2 = state.b2;
  const k = state.k;

  // parallelogram fill (a + b)
  drawParallelogramFill(L, a1, a2, b1, b2, "rgba(199,93,44,0.10)");

  // dashed copies that close the parallelogram
  drawDashedSegment(L, a1, a2, a1 + b1, a2 + b2, "rgba(107,126,78,0.7)");
  drawDashedSegment(L, b1, b2, a1 + b1, a2 + b2, "rgba(212,163,92,0.85)");

  // ka (scalar multiple of a) — under everything
  if (Math.abs(k) > 0.01) {
    drawArrow(L, 0, 0, k * a1, k * a2, COLOR.soft, { lineWidth: 4 });
    drawTipLabel(L, k * a1, k * a2, `${fmt(k,1)}a`, COLOR.paper2);
  } else {
    // k = 0: 영벡터 — 화살표 정의 불가, 안내 텍스트만 표시
    const cx = fromX(0, L);
    const cy = fromY(0, L);
    ctx.save();
    ctx.fillStyle = "rgba(199, 93, 44, 0.85)";
    ctx.font = "bold 11px 'D2Coding', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("k = 0 → 0a = 영벡터 (방향 정의 불가)", cx + 10, cy + 6);
    ctx.restore();
  }

  // a, b
  drawArrow(L, 0, 0, a1, a2, COLOR.mustard);
  drawArrow(L, 0, 0, b1, b2, COLOR.sage);

  // a + b (resultant)
  drawArrow(L, 0, 0, a1 + b1, a2 + b2, COLOR.hot);

  // a − b (triangle law: from b to a)
  drawArrow(L, b1, b2, a1, a2, COLOR.ink, { lineWidth: 4 });

  // tip labels
  drawTipLabel(L, a1, a2, `a (${fmt(a1)}, ${fmt(a2)})`, COLOR.mustard);
  drawTipLabel(L, b1, b2, `b (${fmt(b1)}, ${fmt(b2)})`, COLOR.sage);
  drawTipLabel(L, a1 + b1, a2 + b2, `a+b (${fmt(a1+b1)}, ${fmt(a2+b2)})`, "rgba(199,93,44,0.5)");

  // a-b mid label
  if (state.showNum) {
    const mx = (a1 + b1) / 2, my = (a2 + b2) / 2;
    drawTipLabel(L, mx, my, `a−b`, COLOR.paper2);
  }

  drawEndDot(L, a1, a2, COLOR.mustard, state.active === "a");
  drawEndDot(L, b1, b2, COLOR.sage, state.active === "b");
}

function drawModeDot(L) {
  // angle arc + a, b vectors
  drawArrow(L, 0, 0, state.a1, state.a2, COLOR.mustard);
  drawArrow(L, 0, 0, state.b1, state.b2, COLOR.sage);

  // 내적 부호별 호 색: 양수=파랑(예각), 음수=빨강(둔각), 0=회색(직각)
  const cosV = cosTheta();
  let arcCol;
  if (Math.abs(cosV) < 0.02) arcCol = "#94A3B8";
  else if (cosV > 0) arcCol = "#1F4E79";
  else arcCol = "#C9302C";
  drawAngleArc(L, state.a1, state.a2, state.b1, state.b2, arcCol);

  drawTipLabel(L, state.a1, state.a2, `a (${fmt(state.a1)}, ${fmt(state.a2)})`, COLOR.mustard);
  drawTipLabel(L, state.b1, state.b2, `b (${fmt(state.b1)}, ${fmt(state.b2)})`, COLOR.sage);

  drawEndDot(L, state.a1, state.a2, COLOR.mustard, state.active === "a");
  drawEndDot(L, state.b1, state.b2, COLOR.sage, state.active === "b");

  if (state.showNum) {
    // floating box: dot product values
    const cx = fromX(0, L);
    const cy = fromY(0, L);
    const tx = cx + 24, ty = cy + 36;
    const lines = [
      `a · b = ${fmt(state.a1)}·${fmt(state.b1)} + ${fmt(state.a2)}·${fmt(state.b2)} = ${fmt(dot())}`,
      `|a||b|cosθ = ${fmt(magA())}·${fmt(magB())}·${fmt(cosTheta(),3)} = ${fmt(magA() * magB() * cosTheta())}`,
    ];
    drawFloatingNote(tx, ty, lines);
  }
}

function drawModeProj(L) {
  // proj_b(a)
  const u = unit(state.b1, state.b2);
  const p = projVec();

  // b line (thin, extended) for visual reference
  if (u) {
    const tBig = 12;
    ctx.strokeStyle = "rgba(107,126,78,0.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(fromX(-u.x * tBig, L), fromY(-u.y * tBig, L));
    ctx.lineTo(fromX(u.x * tBig, L), fromY(u.y * tBig, L));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // dashed perpendicular from a to projection foot
  drawDashedSegment(L, state.a1, state.a2, p.x, p.y, COLOR.hot);

  // b vector
  drawArrow(L, 0, 0, state.b1, state.b2, COLOR.sage);
  // a vector
  drawArrow(L, 0, 0, state.a1, state.a2, COLOR.mustard);
  // projection vector (red brutalist arrow)
  drawArrow(L, 0, 0, p.x, p.y, COLOR.hot, { lineWidth: 7 });

  // angle arc
  drawAngleArc(L, state.a1, state.a2, state.b1, state.b2, "rgba(199,93,44,0.7)");

  drawTipLabel(L, state.a1, state.a2, `a (${fmt(state.a1)}, ${fmt(state.a2)})`, COLOR.mustard);
  drawTipLabel(L, state.b1, state.b2, `b (${fmt(state.b1)}, ${fmt(state.b2)})`, COLOR.sage);
  drawTipLabel(L, p.x, p.y, `proj_b(a)`, "rgba(199,93,44,0.5)");

  drawEndDot(L, state.a1, state.a2, COLOR.mustard, state.active === "a");
  drawEndDot(L, state.b1, state.b2, COLOR.sage, state.active === "b");

  if (state.showNum) {
    const cx = fromX(0, L);
    const cy = fromY(0, L);
    const lines = [
      `proj_b(a) = ((a·b)/|b|²) b`,
      `         = (${fmt(dot())}/${fmt(magB() * magB())}) b`,
      `정사영 길이 = (a·b)/|b| = ${fmt(p.scalar, 2)}`,
    ];
    drawFloatingNote(cx + 24, cy + 36, lines);
  }
}

// 수직 달성 플래시 상태 (mode 3 진입 시 한 번만)
let perpFlashLevel = 0;     // 0..1
let perpWasPerp = false;
let perpLastTs = 0;

function drawModePerp(L) {
  drawArrow(L, 0, 0, state.a1, state.a2, COLOR.mustard);
  drawArrow(L, 0, 0, state.b1, state.b2, COLOR.sage);

  drawAngleArc(L, state.a1, state.a2, state.b1, state.b2, COLOR.hot);

  // when nearly perpendicular, draw small square mark
  const d = dot();
  const isPerp = Math.abs(d) < 0.5 && magA() > 0.1 && magB() > 0.1;
  if (isPerp) drawRightAngleMark(L, state.a1, state.a2, state.b1, state.b2);

  // 수직 달성 시 1회 녹색 플래시 트리거
  if (isPerp && !perpWasPerp) {
    perpFlashLevel = 1;
    perpLastTs = performance.now();
  }
  perpWasPerp = isPerp;

  // 플래시 감쇠
  if (perpFlashLevel > 0) {
    const now = performance.now();
    const dt = (now - perpLastTs) / 1000;
    perpLastTs = now;
    perpFlashLevel = Math.max(0, perpFlashLevel - dt * 1.2);
    if (perpFlashLevel > 0) {
      // 캔버스 외곽 글로우
      const cw = L.w, ch = L.h;
      ctx.save();
      ctx.strokeStyle = `rgba(107, 126, 78, ${0.65 * perpFlashLevel})`;
      ctx.lineWidth = 6 * perpFlashLevel + 2;
      ctx.strokeRect(2, 2, cw - 4, ch - 4);
      ctx.restore();
      // 감쇠 애니메이션을 위해 다음 프레임 예약
      requestAnimationFrame(() => render());
    }
  }

  drawTipLabel(L, state.a1, state.a2, `a (${fmt(state.a1)}, ${fmt(state.a2)})`, COLOR.mustard);
  drawTipLabel(L, state.b1, state.b2, `b (${fmt(state.b1)}, ${fmt(state.b2)})`, COLOR.sage);

  drawEndDot(L, state.a1, state.a2, COLOR.mustard, state.active === "a");
  drawEndDot(L, state.b1, state.b2, COLOR.sage, state.active === "b");

  // ✓ 배지 (캔버스 우상단)
  if (isPerp) {
    const bx = L.w - 80, by = 16;
    ctx.save();
    ctx.fillStyle = COLOR.sage;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(bx, by, 64, 28, 4);
    else ctx.rect(bx, by, 64, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✓ a⊥b", bx + 32, by + 14);
    ctx.restore();
  }

  if (state.showNum) {
    const cx = fromX(0, L), cy = fromY(0, L);
    const lines = [
      `a · b = ${fmt(dot())}`,
      isPerp
        ? `→ a · b ≈ 0 :  a ⊥ b`
        : `→ a · b ≠ 0 :  수직 아님`,
    ];
    drawFloatingNote(cx + 24, cy + 36, lines);
  }
}

function drawFloatingNote(x, y, lines) {
  ctx.font = "800 12px D2Coding, monospace";
  let maxW = 0;
  for (const ln of lines) {
    const w = ctx.measureText(ln).width;
    if (w > maxW) maxW = w;
  }
  const padW = 8, padH = 6;
  const lineH = 18;
  const totalH = lineH * lines.length + padH * 2;
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(x + 4, y + 4, maxW + padW * 2, totalH);
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(x, y, maxW + padW * 2, totalH);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, maxW + padW * 2, totalH);
  ctx.fillStyle = COLOR.ink;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x + padW, y + padH + i * lineH + 1);
  }
}

// ---------- KaTeX rendering ----------

let katexReady = false;

function K(tex, displayMode = false) {
  if (!katexReady || typeof window.katex === "undefined") return tex;
  try {
    return window.katex.renderToString(tex, { throwOnError: false, displayMode });
  } catch (_) {
    return tex;
  }
}

function renderDefinitions() {
  // KaTeX 1: 정의 (벡터 = 크기·방향)
  const defTex = `\\vec{a} = (a_1,\\, a_2),\\;\\; |\\vec{a}| = \\sqrt{a_1^2 + a_2^2}`;
  // KaTeX 2: 현재 좌표·크기
  const curTex = `\\vec{a} = (${fmt(state.a1)},\\, ${fmt(state.a2)}),\\;\\; |\\vec{a}| = ${fmt(magA())}`;
  const curTexB = `\\vec{b} = (${fmt(state.b1)},\\, ${fmt(state.b2)}),\\;\\; |\\vec{b}| = ${fmt(magB())}`;
  defBlock.innerHTML =
    `<div style="margin-bottom:6px">벡터 = 크기와 방향. 시점→종점 화살표.</div>` +
    `<div>${K(defTex, true)}</div>` +
    `<div style="margin-top:6px; font-family:'D2Coding',monospace; font-size:12px; line-height:1.6">` +
      `<div>${K(curTex)}</div>` +
      `<div>${K(curTexB)}</div>` +
    `</div>`;
}

function renderFormulas() {
  // KaTeX 3-9: 합·차·실수배·내적 두 형식·정사영·수직
  const sum = `\\vec{a} + \\vec{b} = (a_1 + b_1,\\, a_2 + b_2)`;
  const diff = `\\vec{a} - \\vec{b} = (a_1 - b_1,\\, a_2 - b_2)`;
  const ksc = `k\\vec{a} = (k a_1,\\, k a_2)`;
  const dotGeom = `\\vec{a} \\cdot \\vec{b} = |\\vec{a}|\\,|\\vec{b}|\\cos\\theta`;
  const dotCoord = `\\vec{a} \\cdot \\vec{b} = a_1 b_1 + a_2 b_2`;
  const proj = `\\text{proj}_{\\vec{b}}\\,\\vec{a} = \\frac{\\vec{a}\\cdot\\vec{b}}{|\\vec{b}|^2}\\,\\vec{b},\\;\\;\\;|\\text{proj}| = \\frac{\\vec{a}\\cdot\\vec{b}}{|\\vec{b}|}`;
  const perp = `\\vec{a} \\perp \\vec{b} \\;\\Longleftrightarrow\\; \\vec{a} \\cdot \\vec{b} = 0`;

  // KaTeX 10: 현재 내적값
  const curDot = `\\vec{a}\\cdot\\vec{b} = ${fmt(state.a1)}\\cdot ${fmt(state.b1)} + ${fmt(state.a2)}\\cdot ${fmt(state.b2)} = ${fmt(dot())}`;

  formulaBlock.innerHTML =
    `<div class="row-eq"><span class="eq-tag">합</span>${K(sum)}</div>` +
    `<div class="row-eq"><span class="eq-tag">차</span>${K(diff)}</div>` +
    `<div class="row-eq"><span class="eq-tag">실수배</span>${K(ksc)}</div>` +
    `<div class="row-eq"><span class="eq-tag">내적·기하</span>${K(dotGeom)}</div>` +
    `<div class="row-eq"><span class="eq-tag">내적·좌표</span>${K(dotCoord)}</div>` +
    `<div class="row-eq"><span class="eq-tag">정사영</span>${K(proj)}</div>` +
    `<div class="row-eq"><span class="eq-tag">수직</span>${K(perp)}</div>` +
    `<div class="row-eq" style="margin-top:6px"><span class="eq-tag">현재</span>${K(curDot)}</div>`;
}

// ---------- main render ----------

function render() {
  fitCanvas();
  const L = getLayout();
  clearBg(L);
  drawGrid(L);

  switch (state.mode) {
    case 0: drawModeSum(L); break;
    case 1: drawModeDot(L); break;
    case 2: drawModeProj(L); break;
    case 3: drawModePerp(L); break;
  }
}

// ---------- input handling ----------

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function syncStatus() {
  const mA = magA(), mB = magB(), d = dot();
  const cosT = cosTheta();
  const thetaDeg = (Math.acos(clampDot(cosT)) * 180) / Math.PI;
  const p = projVec();
  const isPerp = Math.abs(d) < 0.001 && mA > 1e-6 && mB > 1e-6;

  statA.textContent = `(${fmt(state.a1)}, ${fmt(state.a2)})`;
  statB.textContent = `(${fmt(state.b1)}, ${fmt(state.b2)})`;
  statMagA.textContent = fmt(mA);
  statMagB.textContent = fmt(mB);
  statTheta.textContent = (mA > 1e-6 && mB > 1e-6) ? `${thetaDeg.toFixed(1)}°` : "—";
  statDot.textContent = fmt(d);
  statDot2.textContent = fmt(mA * mB * cosT);
  statProj.textContent = (mB > 1e-6) ? fmt(p.scalar) : "—";
  statPerp.textContent = isPerp ? "YES" : (Math.abs(d) < 0.5 ? "≈ 0" : "NO");
  statPerp.classList.toggle("yes", isPerp);
  statPerp.classList.toggle("no", !isPerp);
}

function syncControls() {
  a1In.value = String(state.a1);
  a2In.value = String(state.a2);
  b1In.value = String(state.b1);
  b2In.value = String(state.b2);
  kSlider.value = String(state.k);
  kVal.textContent = state.k.toFixed(1);

  cardA.classList.toggle("active", state.active === "a");
  cardB.classList.toggle("active", state.active === "b");

  modeGrid.querySelectorAll(".mode-btn").forEach((btn) => {
    const m = parseInt(btn.dataset.mode, 10);
    btn.classList.toggle("active", m === state.mode);
  });
  modePill.textContent = MODES[state.mode].pill;

  numToggle.classList.toggle("on", state.showNum);
  numToggle.textContent = `수치 ${state.showNum ? "ON" : "OFF"}`;
  angleToggle.classList.toggle("on", state.showAngle);
  angleToggle.textContent = `각도 ${state.showAngle ? "ON" : "OFF"}`;

  // show/hide k slider depending on mode
  document.getElementById("scalarRow").style.display = state.mode === 0 ? "flex" : "none";
}

function refreshAll() {
  syncControls();
  syncStatus();
  renderDefinitions();
  renderFormulas();
  render();
  saveState();
}

function clampVecComp(v) { return clamp(Math.round(v * 10) / 10, -10, 10); }

// number inputs
[a1In, a2In, b1In, b2In].forEach((el, i) => {
  el.addEventListener("input", () => {
    const raw = parseFloat(el.value);
    if (isNaN(raw)) return;
    const v = clampVecComp(raw);
    if (i === 0) state.a1 = v;
    if (i === 1) state.a2 = v;
    if (i === 2) state.b1 = v;
    if (i === 3) state.b2 = v;
    refreshAll();
  });
  el.addEventListener("focus", () => {
    state.active = (i < 2) ? "a" : "b";
    refreshAll();
  });
});

kSlider.addEventListener("input", () => {
  state.k = parseFloat(kSlider.value);
  refreshAll();
});

modeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  state.mode = parseInt(btn.dataset.mode, 10);
  refreshAll();
});

numToggle.addEventListener("click", () => {
  state.showNum = !state.showNum;
  refreshAll();
});
angleToggle.addEventListener("click", () => {
  state.showAngle = !state.showAngle;
  refreshAll();
});
resetBtn.addEventListener("click", () => {
  Object.assign(state, DEFAULT_STATE);
  refreshAll();
});

cardA.addEventListener("click", () => { state.active = "a"; refreshAll(); });
cardB.addEventListener("click", () => { state.active = "b"; refreshAll(); });

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  let handled = true;
  if (e.key === "1") state.mode = 0;
  else if (e.key === "2") state.mode = 1;
  else if (e.key === "3") state.mode = 2;
  else if (e.key === "4") state.mode = 3;
  else if (e.key === "Tab") {
    state.active = state.active === "a" ? "b" : "a";
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
    const step = e.shiftKey ? 1 : 1; // grid is integer-step friendly
    const dx = e.key === "ArrowLeft" ? -step : (e.key === "ArrowRight" ? step : 0);
    const dy = e.key === "ArrowUp" ? step : (e.key === "ArrowDown" ? -step : 0);
    if (state.active === "a") {
      state.a1 = clampVecComp(state.a1 + dx);
      state.a2 = clampVecComp(state.a2 + dy);
    } else {
      state.b1 = clampVecComp(state.b1 + dx);
      state.b2 = clampVecComp(state.b2 + dy);
    }
  } else if (e.key === "r" || e.key === "R") {
    Object.assign(state, DEFAULT_STATE);
  } else {
    handled = false;
  }
  if (handled) {
    e.preventDefault();
    refreshAll();
  }
});

// canvas drag — pick nearer endpoint
let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const L = getLayout();
  const pax = fromX(state.a1, L), pay = fromY(state.a2, L);
  const pbx = fromX(state.b1, L), pby = fromY(state.b2, L);
  const dA = Math.hypot(px - pax, py - pay);
  const dB = Math.hypot(px - pbx, py - pby);
  const HIT = 26;
  if (dA < dB && dA < HIT) drag = "a";
  else if (dB < HIT) drag = "b";
  else return;
  state.active = drag;
  canvas.setPointerCapture(e.pointerId);
  refreshAll();
});

canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const L = getLayout();
  let vx = clampVecComp(toX(px, L));
  let vy = clampVecComp(toY(py, L));
  if (drag === "a") { state.a1 = vx; state.a2 = vy; }
  else { state.b1 = vx; state.b2 = vy; }
  refreshAll();
});

canvas.addEventListener("pointerup", (e) => {
  drag = null;
  try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
});

window.addEventListener("resize", render);

// ---------- storage ----------

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      a1: state.a1, a2: state.a2,
      b1: state.b1, b2: state.b2,
      k: state.k, mode: state.mode,
      active: state.active,
      showNum: state.showNum, showAngle: state.showAngle,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.a1 === "number") state.a1 = clampVecComp(s.a1);
      if (typeof s.a2 === "number") state.a2 = clampVecComp(s.a2);
      if (typeof s.b1 === "number") state.b1 = clampVecComp(s.b1);
      if (typeof s.b2 === "number") state.b2 = clampVecComp(s.b2);
      if (typeof s.k === "number") state.k = clamp(s.k, -3, 3);
      if (typeof s.mode === "number") state.mode = clamp(s.mode | 0, 0, 3);
      if (s.active === "a" || s.active === "b") state.active = s.active;
      if (typeof s.showNum === "boolean") state.showNum = s.showNum;
      if (typeof s.showAngle === "boolean") state.showAngle = s.showAngle;
    }
  } catch (_) {}
}

// ---------- bootstrap ----------

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    refreshAll();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      refreshAll();
    } else if (tries > 60) {
      clearInterval(t);
      refreshAll();
    }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    ensureKatex();
  });
} else {
  ensureKatex();
}

// initial sync (before katex)
syncControls();
syncStatus();
render();
