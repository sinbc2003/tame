// 삼각형의 중심 — 외심·내심·무게중심·수심 — Tier 1 .eduapp
// 좌표평면 + 드래그 가능 삼각형 + 4가지 중심 토글 시각화

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const tCircum = document.getElementById("tCircum");
const tIncenter = document.getElementById("tIncenter");
const tCentroid = document.getElementById("tCentroid");
const tOrthocenter = document.getElementById("tOrthocenter");
const tCircles = document.getElementById("tCircles");
const tRatioMark = document.getElementById("tRatioMark");
const tEulerLine = document.getElementById("tEulerLine");

const btnAll = document.getElementById("btnAll");
const btnNone = document.getElementById("btnNone");
const btnReset = document.getElementById("btnReset");

const triangleTypeEl = document.getElementById("triangleType");
const coordCircumEl = document.getElementById("coordCircum");
const coordIncenterEl = document.getElementById("coordIncenter");
const coordCentroidEl = document.getElementById("coordCentroid");
const coordOrthoEl = document.getElementById("coordOrtho");
const vertexCoordsEl = document.getElementById("vertexCoords");
const selVertexEl = document.getElementById("selVertex");

const COLOR = {
  bg: "#FFFCF5",
  ink: "#3E2C1B",
  muted: "#8B7355",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  surface2: "#EFE7D2",
  primary: "#A57F4C",
  accent: "#C75D2C",

  triFill: "rgba(165, 127, 76, 0.10)",
  triStroke: "#3E2C1B",

  circ: "#6B7E4E",   // 외심 — 세이지
  incc: "#D4A35C",   // 내심 — 머스타드
  cent: "#C75D2C",   // 무게중심 — 테라코타
  orth: "#6B4F2E",   // 수심 — curve
  euler: "#8B7355",  // 오일러 직선
};

const STATE_KEY = "state";

const PRESETS = [
  { name: "equilateral", label: "정삼각형",
    A: { x: 0, y: 4 }, B: { x: -3.464, y: -2 }, C: { x: 3.464, y: -2 } },
  { name: "right", label: "직각 3:4:5",
    A: { x: -3, y: -2 }, B: { x: 1, y: -2 }, C: { x: -3, y: 1 } },
  { name: "obtuse", label: "둔각",
    A: { x: -5, y: -2 }, B: { x: 5, y: -2 }, C: { x: 4, y: 1.5 } },
  { name: "isoceles", label: "이등변",
    A: { x: 0, y: 4 }, B: { x: -3, y: -2 }, C: { x: 3, y: -2 } },
];

let triangle = {
  A: { x: -4, y: -2 },
  B: { x: 4, y: -2 },
  C: { x: 1, y: 4 },
};

let dragVertex = null;          // 'A' | 'B' | 'C' | null (drag in progress)
let selectedVertex = "A";        // for keyboard control
let presetIdx = 0;
let dirty = true;

const VIEW = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function markDirty() { dirty = true; }

function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// World ↔ Screen mapping with uniform scale (preserves geometry)
let _proj = null;
function rebuildProjection(w, h) {
  const vw = VIEW.xMax - VIEW.xMin;
  const vh = VIEW.yMax - VIEW.yMin;
  const scale = Math.min(w / vw, h / vh);
  const offsetX = (w - vw * scale) / 2 - VIEW.xMin * scale;
  const offsetY = (h + vh * scale) / 2 + VIEW.yMin * scale;
  _proj = {
    scale,
    project(p) { return { x: p.x * scale + offsetX, y: -p.y * scale + offsetY }; },
    unproject(px, py) { return { x: (px - offsetX) / scale, y: -(py - offsetY) / scale }; },
  };
  return _proj;
}

// ---------- Geometry helpers ----------

function dist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }

function midpoint(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }

function lineFromTwoPoints(p, q) {
  // ax + by = c (normalized direction not required)
  return { a: q.y - p.y, b: -(q.x - p.x), c: (q.y - p.y) * p.x - (q.x - p.x) * p.y };
}

function intersectLines(L1, L2) {
  const det = L1.a * L2.b - L2.a * L1.b;
  if (Math.abs(det) < 1e-9) return null;
  return {
    x: (L1.c * L2.b - L2.c * L1.b) / det,
    y: (L1.a * L2.c - L2.a * L1.c) / det,
  };
}

function perpendicularBisector(p, q) {
  const m = midpoint(p, q);
  // line through m, perpendicular to pq. pq direction: (q - p). perpendicular normal = (q.x-p.x, q.y-p.y)
  const dx = q.x - p.x, dy = q.y - p.y;
  // line: dx*(x - m.x) + dy*(y - m.y) = 0  =>  dx*x + dy*y = dx*m.x + dy*m.y
  return { a: dx, b: dy, c: dx * m.x + dy * m.y };
}

function altitudeLine(P, Q, R) {
  // altitude from P, perpendicular to QR
  const dx = R.x - Q.x, dy = R.y - Q.y;
  // line through P perpendicular to QR: dx*x + dy*y = dx*P.x + dy*P.y
  return { a: dx, b: dy, c: dx * P.x + dy * P.y };
}

function footOfPerpendicular(P, Q, R) {
  // foot of perpendicular from P onto line QR
  const dx = R.x - Q.x, dy = R.y - Q.y;
  const len2 = dx * dx + dy * dy;
  const t = ((P.x - Q.x) * dx + (P.y - Q.y) * dy) / len2;
  return { x: Q.x + t * dx, y: Q.y + t * dy };
}

function angleBisector(A, B, C) {
  // bisector at vertex A, between rays AB and AC
  const u = unitVec(A, B);
  const v = unitVec(A, C);
  const dir = { x: u.x + v.x, y: u.y + v.y };
  // line through A in direction dir => normal is (-dir.y, dir.x)
  const a = -dir.y, b = dir.x;
  return { a, b, c: a * A.x + b * A.y };
}

function unitVec(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function circumcenter(A, B, C) {
  const L1 = perpendicularBisector(A, B);
  const L2 = perpendicularBisector(B, C);
  return intersectLines(L1, L2);
}

function incenter(A, B, C) {
  const a = dist(B, C);
  const b = dist(C, A);
  const c = dist(A, B);
  const s = a + b + c;
  return {
    x: (a * A.x + b * B.x + c * C.x) / s,
    y: (a * A.y + b * B.y + c * C.y) / s,
  };
}

function centroid(A, B, C) {
  return { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
}

function orthocenter(A, B, C) {
  const L1 = altitudeLine(A, B, C);
  const L2 = altitudeLine(B, C, A);
  return intersectLines(L1, L2);
}

function triangleArea(A, B, C) {
  return Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
}

function classifyTriangle(A, B, C) {
  const a = dist(B, C), b = dist(C, A), c = dist(A, B);
  const sides = [a, b, c].sort((x, y) => x - y);
  const [s1, s2, s3] = sides;

  // Equilateral / isoceles by side comparison
  const eq = (x, y) => Math.abs(x - y) < 1e-3;
  let shape;
  if (eq(s1, s2) && eq(s2, s3)) shape = "정삼각형";
  else if (eq(s1, s2) || eq(s2, s3)) shape = "이등변삼각형";
  else shape = "부등변삼각형";

  // Acute / right / obtuse by largest angle (compare s3² vs s1² + s2²)
  let angleType;
  const lhs = s3 * s3;
  const rhs = s1 * s1 + s2 * s2;
  if (Math.abs(lhs - rhs) < 1e-3) angleType = "직각";
  else if (lhs < rhs) angleType = "예각";
  else angleType = "둔각";

  // Combine
  if (shape === "정삼각형") return "정삼각형";
  if (angleType === "직각") return shape === "이등변삼각형" ? "직각이등변삼각형" : "직각삼각형";
  return `${angleType}${shape === "이등변삼각형" ? "이등변" : ""}삼각형`;
}

function clipLineToView(L) {
  // L: ax + by = c. Returns two points on the line clipped roughly to VIEW
  const pts = [];
  const margin = 1.2;
  const xMin = VIEW.xMin * margin, xMax = VIEW.xMax * margin;
  const yMin = VIEW.yMin * margin, yMax = VIEW.yMax * margin;
  if (Math.abs(L.b) > 1e-6) {
    pts.push({ x: xMin, y: (L.c - L.a * xMin) / L.b });
    pts.push({ x: xMax, y: (L.c - L.a * xMax) / L.b });
  } else {
    // vertical-ish line: ax = c
    const x = L.c / L.a;
    pts.push({ x, y: yMin });
    pts.push({ x, y: yMax });
  }
  return pts;
}

// ---------- Drawing ----------

function drawGrid(proj, w, h) {
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, w, h);

  // grid lines
  ctx.strokeStyle = "rgba(139, 115, 85, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const p1 = proj.project({ x, y: VIEW.yMin });
    const p2 = proj.project({ x, y: VIEW.yMax });
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    const p1 = proj.project({ x: VIEW.xMin, y });
    const p2 = proj.project({ x: VIEW.xMax, y });
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  }
  ctx.stroke();

  // axes
  ctx.strokeStyle = "rgba(62, 44, 27, 0.5)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const yAx0 = proj.project({ x: VIEW.xMin, y: 0 });
  const yAx1 = proj.project({ x: VIEW.xMax, y: 0 });
  ctx.moveTo(yAx0.x, yAx0.y);
  ctx.lineTo(yAx1.x, yAx1.y);
  const xAx0 = proj.project({ x: 0, y: VIEW.yMin });
  const xAx1 = proj.project({ x: 0, y: VIEW.yMax });
  ctx.moveTo(xAx0.x, xAx0.y);
  ctx.lineTo(xAx1.x, xAx1.y);
  ctx.stroke();

  // axis labels
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x += 2) {
    if (x === 0) continue;
    const p = proj.project({ x, y: 0 });
    ctx.fillText(String(x), p.x, p.y + 12);
  }
  ctx.textAlign = "left";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y += 2) {
    if (y === 0) continue;
    const p = proj.project({ x: 0, y });
    ctx.fillText(String(y), p.x + 4, p.y + 4);
  }
}

function drawTriangle(proj, A, B, C) {
  const pA = proj.project(A), pB = proj.project(B), pC = proj.project(C);
  ctx.fillStyle = COLOR.triFill;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.lineTo(pC.x, pC.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLOR.triStroke;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.stroke();

  // vertex dots + labels
  drawVertexDot(proj, A, "A");
  drawVertexDot(proj, B, "B");
  drawVertexDot(proj, C, "C");
}

function drawVertexDot(proj, P, label) {
  const isSel = selectedVertex === label;
  const isHover = dragVertex === label;
  const p = proj.project(P);
  const r = isSel || isHover ? 9 : 7;
  ctx.fillStyle = isSel ? COLOR.accent : COLOR.curve;
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // label offset away from triangle centroid for clarity
  const cen = centroid(triangle.A, triangle.B, triangle.C);
  const u = unitVec(cen, P);
  const lp = proj.project({ x: P.x + u.x * 0.5, y: P.y + u.y * 0.5 });
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 16px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, lp.x, lp.y);
}

function drawClippedLine(proj, L, color, lineWidth, dashed) {
  const pts = clipLineToView(L);
  if (pts.length < 2) return;
  const p0 = proj.project(pts[0]);
  const p1 = proj.project(pts[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash(dashed); else ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSegment(proj, P, Q, color, lineWidth, dashed) {
  const a = proj.project(P), b = proj.project(Q);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash(dashed); else ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCircle(proj, center, radius, stroke, fill, lineWidth) {
  const c = proj.project(center);
  const r = radius * proj.scale;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 2;
    ctx.stroke();
  }
}

function drawCenterPoint(proj, P, color, label) {
  if (!P) return;
  const p = proj.project(P);
  ctx.fillStyle = color;
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // label background
  ctx.font = "700 13px Pretendard, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const text = label;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(255, 252, 245, 0.92)";
  const x = p.x + 9, y = p.y - 12;
  ctx.fillRect(x - 3, y - 8, tw + 6, 16);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - 3, y - 8, tw + 6, 16);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawRatioMark(proj, A, B, C, G) {
  // G splits each median 2:1 from vertex.
  // Show small ticks on segment from A (vertex) to midpoint of BC (M_a).
  const pairs = [
    [A, midpoint(B, C)],
    [B, midpoint(C, A)],
    [C, midpoint(A, B)],
  ];
  ctx.font = "600 11px D2Coding, monospace";
  ctx.fillStyle = COLOR.cent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [V, M] of pairs) {
    // Label "2" near V-G segment center, "1" near G-M segment center
    const VG = { x: (V.x + G.x) / 2, y: (V.y + G.y) / 2 };
    const GM = { x: (G.x + M.x) / 2, y: (G.y + M.y) / 2 };
    // Offset perpendicular to segment for legibility
    const dir = unitVec(V, M);
    const nrm = { x: -dir.y, y: dir.x };
    const off = 0.32;
    const p1 = proj.project({ x: VG.x + nrm.x * off, y: VG.y + nrm.y * off });
    const p2 = proj.project({ x: GM.x + nrm.x * off, y: GM.y + nrm.y * off });
    drawTextChip("2", p1.x, p1.y, COLOR.cent);
    drawTextChip("1", p2.x, p2.y, COLOR.cent);
    // Midpoint dot
    const pm = proj.project(M);
    ctx.fillStyle = COLOR.cent;
    ctx.beginPath();
    ctx.arc(pm.x, pm.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTextChip(text, x, y, color) {
  ctx.font = "700 11px D2Coding, monospace";
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(255, 252, 245, 0.92)";
  ctx.fillRect(x - tw / 2 - 3, y - 8, tw + 6, 16);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - tw / 2 - 3, y - 8, tw + 6, 16);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

// ---------- Layers ----------

function drawCircumLayer(proj, A, B, C, O) {
  if (!O) return;
  // 세 변의 수직이등분선 (전체 라인)
  drawClippedLine(proj, perpendicularBisector(A, B), COLOR.circ, 1.4, [5, 4]);
  drawClippedLine(proj, perpendicularBisector(B, C), COLOR.circ, 1.4, [5, 4]);
  drawClippedLine(proj, perpendicularBisector(C, A), COLOR.circ, 1.4, [5, 4]);
  // 변의 중점에 작은 표시
  for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
    const m = midpoint(P, Q);
    const pm = proj.project(m);
    ctx.fillStyle = COLOR.circ;
    ctx.beginPath();
    ctx.arc(pm.x, pm.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // 외접원
  if (tCircles.checked) {
    const R = dist(O, A);
    drawCircle(proj, O, R, COLOR.circ, "rgba(107, 126, 78, 0.06)", 1.8);
  }
}

function drawIncenterLayer(proj, A, B, C, I) {
  if (!I) return;
  drawClippedLine(proj, angleBisector(A, B, C), COLOR.incc, 1.4, [5, 4]);
  drawClippedLine(proj, angleBisector(B, C, A), COLOR.incc, 1.4, [5, 4]);
  drawClippedLine(proj, angleBisector(C, A, B), COLOR.incc, 1.4, [5, 4]);
  if (tCircles.checked) {
    // 내접원 반지름 = 면적 * 2 / 둘레
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const s = (a + b + c) / 2;
    const area = triangleArea(A, B, C);
    const r = area / s;
    drawCircle(proj, I, r, COLOR.incc, "rgba(212, 163, 92, 0.10)", 1.8);
  }
}

function drawCentroidLayer(proj, A, B, C, G) {
  if (!G) return;
  // 세 중선 (꼭짓점 ↔ 대변 중점)
  drawSegment(proj, A, midpoint(B, C), COLOR.cent, 1.6);
  drawSegment(proj, B, midpoint(C, A), COLOR.cent, 1.6);
  drawSegment(proj, C, midpoint(A, B), COLOR.cent, 1.6);
  if (tRatioMark.checked) {
    drawRatioMark(proj, A, B, C, G);
  }
}

function drawOrthoLayer(proj, A, B, C, H) {
  if (!H) return;
  // 세 수선: 각 꼭짓점에서 대변까지
  for (const [P, Q, R] of [[A, B, C], [B, C, A], [C, A, B]]) {
    const F = footOfPerpendicular(P, Q, R);
    drawSegment(proj, P, F, COLOR.orth, 1.6, [4, 3]);
    // 발 점
    const pf = proj.project(F);
    ctx.fillStyle = COLOR.orth;
    ctx.beginPath();
    ctx.arc(pf.x, pf.y, 3, 0, Math.PI * 2);
    ctx.fill();
    // 직각 표시 (작은 사각형)
    drawRightAngleTick(proj, F, P, Q, R);
  }
}

function drawRightAngleTick(proj, F, P, Q, R) {
  // Right angle at F formed by F→P and F→Q (or F→R, both along QR)
  const u1 = unitVec(F, P);
  const u2 = unitVec(F, Q);
  const sz = 0.22;
  const p1 = { x: F.x + u1.x * sz, y: F.y + u1.y * sz };
  const p2 = { x: F.x + u1.x * sz + u2.x * sz, y: F.y + u1.y * sz + u2.y * sz };
  const p3 = { x: F.x + u2.x * sz, y: F.y + u2.y * sz };
  const a = proj.project(p1), b = proj.project(p2), c = proj.project(p3);
  ctx.strokeStyle = COLOR.orth;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function drawEulerLine(proj, O, G, H) {
  if (!O || !G || !H) return;
  // Line through O, G, H (when not equilateral)
  if (dist(O, H) < 1e-3) return;
  const L = lineFromTwoPoints(O, H);
  drawClippedLine(proj, L, COLOR.euler, 1.2, [2, 4]);
  // small dots already drawn separately as centers
}

// ---------- KaTeX setup ----------

function renderKaTeX() {
  if (typeof katex === "undefined") {
    setTimeout(renderKaTeX, 50);
    return;
  }
  const opts = { throwOnError: false };
  katex.render("\\text{외심 } O = \\text{세 변의 수직이등분선의 교점}", document.getElementById("kaCircum"), opts);
  katex.render("\\text{내심 } I = \\text{세 각의 이등분선의 교점}", document.getElementById("kaIncenter"), opts);
  katex.render("G = \\dfrac{A + B + C}{3}", document.getElementById("kaCentroid"), opts);
  katex.render("\\text{수심 } H = \\text{세 수선의 교점}", document.getElementById("kaOrtho"), opts);
  katex.render("\\overline{AG} : \\overline{GM_a} = 2 : 1", document.getElementById("kaRatio"), opts);
  katex.render("\\text{정삼각형}: O = I = G = H", document.getElementById("kaEqui"), opts);
}

// ---------- Main render ----------

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const proj = rebuildProjection(w, h);

  drawGrid(proj, w, h);

  const { A, B, C } = triangle;

  // Compute centers (memoize-on-call)
  const O = circumcenter(A, B, C);
  const I = incenter(A, B, C);
  const G = centroid(A, B, C);
  const H = orthocenter(A, B, C);

  // Layers in back-to-front order: aux lines first, then triangle, then center markers
  if (tCircum.checked) drawCircumLayer(proj, A, B, C, O);
  if (tIncenter.checked) drawIncenterLayer(proj, A, B, C, I);
  if (tCentroid.checked) drawCentroidLayer(proj, A, B, C, G);
  if (tOrthocenter.checked) drawOrthoLayer(proj, A, B, C, H);
  if (tEulerLine.checked) drawEulerLine(proj, O, G, H);

  drawTriangle(proj, A, B, C);

  if (tCircum.checked) drawCenterPoint(proj, O, COLOR.circ, "외심 O");
  if (tIncenter.checked) drawCenterPoint(proj, I, COLOR.incc, "내심 I");
  if (tCentroid.checked) drawCenterPoint(proj, G, COLOR.cent, "무게중심 G");
  if (tOrthocenter.checked) drawCenterPoint(proj, H, COLOR.orth, "수심 H");

  // Status
  triangleTypeEl.textContent = classifyTriangle(A, B, C);
  coordCircumEl.textContent = O ? fmtPt(O) : "—";
  coordIncenterEl.textContent = I ? fmtPt(I) : "—";
  // 무게중심: 좌표 + AG:GM 비율 수치 (A→BC 중선 기준)
  if (G) {
    const Ma = midpoint(B, C);
    const AG = dist(A, G);
    const GM = dist(G, Ma);
    coordCentroidEl.textContent = `${fmtPt(G)}  AG:GM = ${AG.toFixed(2)} : ${GM.toFixed(2)}`;
  } else {
    coordCentroidEl.textContent = "—";
  }
  // 수심: 직각삼각형이면 꼭짓점에 위치 → 강조
  if (H) {
    const triType = classifyTriangle(A, B, C);
    if (triType.indexOf("직각") >= 0) {
      // 어느 꼭짓점인지 찾기
      let atVertex = "";
      const eps = 0.05;
      if (dist(H, A) < eps) atVertex = "A";
      else if (dist(H, B) < eps) atVertex = "B";
      else if (dist(H, C) < eps) atVertex = "C";
      if (atVertex) {
        coordOrthoEl.innerHTML = `${fmtPt(H)}  <strong style="color:#C75D2C">⚠ 수심 = 꼭짓점 ${atVertex}</strong>`;
      } else {
        coordOrthoEl.textContent = fmtPt(H);
      }
    } else {
      coordOrthoEl.textContent = fmtPt(H);
    }
  } else {
    coordOrthoEl.textContent = "—";
  }
  vertexCoordsEl.textContent = `A${fmtPt(A)} · B${fmtPt(B)} · C${fmtPt(C)}`;
  selVertexEl.textContent = selectedVertex;
}

function fmtPt(p) {
  return `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
}

// ---------- Mouse / keyboard interaction ----------

function pickVertex(world) {
  const threshold = 0.6;
  let best = null, bestD = threshold;
  for (const k of ["A", "B", "C"]) {
    const d = dist(triangle[k], world);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

function clampWorld(p) {
  return {
    x: Math.max(VIEW.xMin + 0.5, Math.min(VIEW.xMax - 0.5, p.x)),
    y: Math.max(VIEW.yMin + 0.5, Math.min(VIEW.yMax - 0.5, p.y)),
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (!_proj) return;
  const rect = canvas.getBoundingClientRect();
  const w = _proj.unproject(e.clientX - rect.left, e.clientY - rect.top);
  const v = pickVertex(w);
  if (v) {
    dragVertex = v;
    selectedVertex = v;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(e.pointerId);
    markDirty();
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!dragVertex || !_proj) return;
  const rect = canvas.getBoundingClientRect();
  const w = _proj.unproject(e.clientX - rect.left, e.clientY - rect.top);
  triangle[dragVertex] = clampWorld(w);
  // ensure triangle stays non-degenerate (zero area)
  if (triangleArea(triangle.A, triangle.B, triangle.C) < 0.05) {
    // nudge slightly along y
    triangle[dragVertex].y += 0.05;
  }
  markDirty();
});

canvas.addEventListener("pointerup", (e) => {
  if (dragVertex) {
    canvas.releasePointerCapture(e.pointerId);
    dragVertex = null;
    canvas.classList.remove("dragging");
    saveState();
    markDirty();
  }
});

canvas.addEventListener("pointercancel", () => {
  dragVertex = null;
  canvas.classList.remove("dragging");
});

// ---------- Toggles & buttons ----------

const toggles = [tCircum, tIncenter, tCentroid, tOrthocenter, tCircles, tRatioMark, tEulerLine];
toggles.forEach((el) => el.addEventListener("change", () => { markDirty(); saveState(); }));

btnAll.addEventListener("click", () => {
  tCircum.checked = true;
  tIncenter.checked = true;
  tCentroid.checked = true;
  tOrthocenter.checked = true;
  markDirty();
  saveState();
});
btnNone.addEventListener("click", () => {
  tCircum.checked = false;
  tIncenter.checked = false;
  tCentroid.checked = false;
  tOrthocenter.checked = false;
  markDirty();
  saveState();
});
btnReset.addEventListener("click", () => resetAll());

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.getAttribute("data-preset")));
});

function applyPreset(name) {
  const p = PRESETS.find((x) => x.name === name);
  if (!p) return;
  triangle.A = { ...p.A };
  triangle.B = { ...p.B };
  triangle.C = { ...p.C };
  presetIdx = PRESETS.findIndex((x) => x.name === name);
  markDirty();
  saveState();
}

function cyclePreset() {
  presetIdx = (presetIdx + 1) % PRESETS.length;
  applyPreset(PRESETS[presetIdx].name);
}

function resetAll() {
  triangle.A = { x: -4, y: -2 };
  triangle.B = { x: 4, y: -2 };
  triangle.C = { x: 1, y: 4 };
  selectedVertex = "A";
  tCircum.checked = true;
  tIncenter.checked = false;
  tCentroid.checked = false;
  tOrthocenter.checked = false;
  tCircles.checked = true;
  tRatioMark.checked = true;
  tEulerLine.checked = false;
  markDirty();
  saveState();
}

// ---------- Keyboard ----------

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;

  // Vertex selection (1·2·3) — if all toggles off intent unclear, but spec says
  // "1/2/3 키로 꼭짓점 선택", "1~4 보조선 토글". Resolve: select via 1/2/3 always set
  // selectedVertex; toggles 1~4 happen when no arrow key follows. We adopt:
  // 1·2·3 → vertex select, 4 → orthocenter toggle.
  // Boolean toggles for 1~4 require Shift modifier to avoid clash.
  if (!e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.key === "1") { selectedVertex = "A"; markDirty(); return; }
    if (e.key === "2") { selectedVertex = "B"; markDirty(); return; }
    if (e.key === "3") { selectedVertex = "C"; markDirty(); return; }
    if (e.key === "4") {
      tOrthocenter.checked = !tOrthocenter.checked;
      markDirty(); saveState();
      return;
    }
  }
  // Shift+1~4 toggles
  if (e.shiftKey) {
    if (e.key === "!" || e.code === "Digit1") { tCircum.checked = !tCircum.checked; markDirty(); saveState(); return; }
    if (e.key === "@" || e.code === "Digit2") { tIncenter.checked = !tIncenter.checked; markDirty(); saveState(); return; }
    if (e.key === "#" || e.code === "Digit3") { tCentroid.checked = !tCentroid.checked; markDirty(); saveState(); return; }
    if (e.key === "$" || e.code === "Digit4") { tOrthocenter.checked = !tOrthocenter.checked; markDirty(); saveState(); return; }
  }

  // Arrow keys move selected vertex
  const step = e.shiftKey ? 0.5 : 0.2;
  let moved = false;
  if (e.key === "ArrowLeft")  { triangle[selectedVertex].x -= step; moved = true; }
  if (e.key === "ArrowRight") { triangle[selectedVertex].x += step; moved = true; }
  if (e.key === "ArrowUp")    { triangle[selectedVertex].y += step; moved = true; }
  if (e.key === "ArrowDown")  { triangle[selectedVertex].y -= step; moved = true; }
  if (moved) {
    e.preventDefault();
    triangle[selectedVertex] = clampWorld(triangle[selectedVertex]);
    if (triangleArea(triangle.A, triangle.B, triangle.C) < 0.05) {
      triangle[selectedVertex].y += 0.05;
    }
    markDirty(); saveState();
    return;
  }

  if (e.key === "p" || e.key === "P") { e.preventDefault(); cyclePreset(); return; }
  if (e.key === "r" || e.key === "R") { e.preventDefault(); resetAll(); return; }
});

window.addEventListener("resize", markDirty);

// ---------- Persistence ----------

let saveTimer = null;
function saveState() {
  if (typeof window.tame === "undefined") return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame.storage.set(STATE_KEY, {
        triangle,
        selectedVertex,
        toggles: {
          circum: tCircum.checked,
          incenter: tIncenter.checked,
          centroid: tCentroid.checked,
          ortho: tOrthocenter.checked,
          circles: tCircles.checked,
          ratio: tRatioMark.checked,
          euler: tEulerLine.checked,
        },
      });
    } catch (e) { /* ignore */ }
  }, 200);
}

async function restoreState() {
  if (typeof window.tame === "undefined") return;
  try {
    const s = await window.tame.storage.get(STATE_KEY);
    if (s && typeof s === "object") {
      if (s.triangle && s.triangle.A && s.triangle.B && s.triangle.C) {
        triangle = {
          A: { ...s.triangle.A },
          B: { ...s.triangle.B },
          C: { ...s.triangle.C },
        };
      }
      if (typeof s.selectedVertex === "string") selectedVertex = s.selectedVertex;
      if (s.toggles) {
        tCircum.checked = !!s.toggles.circum;
        tIncenter.checked = !!s.toggles.incenter;
        tCentroid.checked = !!s.toggles.centroid;
        tOrthocenter.checked = !!s.toggles.ortho;
        tCircles.checked = !!s.toggles.circles;
        tRatioMark.checked = !!s.toggles.ratio;
        tEulerLine.checked = !!s.toggles.euler;
      }
    }
  } catch (e) { /* ignore */ }
}

if (typeof window.tame !== "undefined" && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (e) {}
    await restoreState();
    markDirty();
  });
}

// ---------- Boot ----------

renderKaTeX();
markDirty();
loop();
