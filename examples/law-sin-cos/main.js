// 사인법칙·코사인법칙 — 일반 삼각형 풀기 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 핵심 메시지:
//   ① 사인법칙: a/sinA = b/sinB = c/sinC = 2R (외접원 지름)
//   ② 코사인법칙: a² = b² + c² − 2bc·cosA (3개 대칭형)
//   ③ 넓이 3종: ½ab·sinC = abc/(4R) = 헤론 (모두 같음)
//   ④ 피타고라스 환원: A=90° → cos A = 0 → a² = b² + c²
//
// 인터랙션:
//   - 세 꼭짓점 A·B·C 드래그 (마우스/터치)
//   - 키보드: 1·2·3·4 모드, Tab 활성 꼭짓점, ←→↑↓ 이동, O/H/P 토글, R 리셋
//   - 모드 2 입력: b, c, A → 코사인법칙으로 a 계산 → 삼각형 재구성
//   - 모드 4 토글: A=90° 강제 → 피타고라스 환원 시각

// ---------- 상수 ----------

const STATE_KEY = "state";
const VIEW = { xMin: -8.5, xMax: 8.5, yMin: -5.5, yMax: 5.5 };
const PICK_THRESHOLD_PX = 18;

const COLOR = {
  board: "#FFFFFF",
  ink: "#2A2520",
  chalk: "#4A413A",
  muted: "#8B7355",
  hint: "#B89A6F",
  hintSoft: "#E6DCC4",
  accent: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",

  triFill: "rgba(165, 127, 76, 0.06)",
  triStroke: "#2A2520",

  sideA: "#C75D2C",     // BC
  sideB: "#6B7E4E",     // CA
  sideC: "#A57F4C",     // AB
  circ:  "#8B7355",
  foot:  "#6B4F2E",
  vertex: "#2A2520",
  vertexSel: "#C75D2C",
};

const PRESETS = {
  acute:  { A: { x: -3.6, y: -1.8 }, B: { x:  3.4, y: -1.8 }, C: { x:  0.4, y:  3.0 } },
  right:  { A: { x: -3.0, y: -1.5 }, B: { x:  3.0, y: -1.5 }, C: { x: -3.0, y:  2.5 } },
  obtuse: { A: { x: -4.5, y: -1.5 }, B: { x:  4.5, y: -1.5 }, C: { x:  3.6, y:  1.4 } },
  iso:    { A: { x: -3.0, y: -1.8 }, B: { x:  3.0, y: -1.8 }, C: { x:  0.0, y:  3.6 } },
};

// ---------- 상태 ----------

const state = {
  mode: 1,
  triangle: { A: { x: -3.6, y: -1.8 }, B: { x: 3.4, y: -1.8 }, C: { x: 0.4, y: 3.0 } },
  selectedVertex: "A",
  showCircle: true,
  showAltitude: false,
  rightAngleA: false,   // mode 4 토글
  dragVertex: null,
};

// ---------- DOM ----------

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const modeList = document.getElementById("mode-list");
const modeTag = document.getElementById("mode-tag");
const selVertexEl = document.getElementById("sel-vertex");

const tCircle = document.getElementById("t-circle");
const tAlt = document.getElementById("t-altitude");
const tRightA = document.getElementById("t-rightA");
const tRightARow = document.getElementById("t-rightA-row");

const inB = document.getElementById("in-b");
const inC = document.getElementById("in-c");
const inA = document.getElementById("in-A");
const btnApply = document.getElementById("btn-apply");
const btnFill = document.getElementById("btn-fill");
const btnReset = document.getElementById("btn-reset");

const triType = document.getElementById("tri-type");
const mA = document.getElementById("m-a");
const mB = document.getElementById("m-b");
const mC = document.getElementById("m-c");
const mAngA = document.getElementById("m-A");
const mAngB = document.getElementById("m-B");
const mAngC = document.getElementById("m-C");
const m2R = document.getElementById("m-2R");
const mS1 = document.getElementById("m-S1");
const mS2 = document.getElementById("m-S2");
const mS3 = document.getElementById("m-S3");
const mR = document.getElementById("m-R");
const mAsinA = document.getElementById("m-asinA");

const eqTargets = {
  sin: document.getElementById("eq-sin"),
  cos: document.getElementById("eq-cos"),
  area: document.getElementById("eq-area"),
  pyth: document.getElementById("eq-pyth"),
  now: document.getElementById("eq-now"),
};
const formulaRows = {
  sin: document.getElementById("row-sin"),
  cos: document.getElementById("row-cos"),
  area: document.getElementById("row-area"),
  pyth: document.getElementById("row-pyth"),
  now: document.getElementById("row-now"),
};

// ---------- KaTeX ----------

function renderTeX(target, tex, displayMode = false) {
  function tryRender() {
    if (typeof katex === "undefined") {
      requestAnimationFrame(tryRender);
      return;
    }
    try {
      katex.render(tex, target, {
        displayMode,
        throwOnError: false,
        strict: "ignore",
      });
    } catch (e) {
      target.textContent = tex;
    }
  }
  tryRender();
}

function renderStaticFormulas() {
  renderTeX(eqTargets.sin,
    "\\dfrac{a}{\\sin A} = \\dfrac{b}{\\sin B} = \\dfrac{c}{\\sin C} = 2R",
    true);
  renderTeX(eqTargets.cos,
    "a^2 = b^2 + c^2 - 2bc\\cos A",
    true);
  renderTeX(eqTargets.area,
    "S = \\tfrac{1}{2}ab\\sin C = \\dfrac{abc}{4R} = \\sqrt{s(s-a)(s-b)(s-c)}",
    true);
  renderTeX(eqTargets.pyth,
    "A = 90^\\circ \\Rightarrow \\cos A = 0 \\Rightarrow a^2 = b^2 + c^2",
    true);
}

// ---------- Canvas DPR + Projection ----------

let cssW = 800;
let cssH = 600;
let _proj = null;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cssW = Math.max(200, rect.width);
  cssH = Math.max(200, rect.height);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rebuildProjection(cssW, cssH);
}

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

// ---------- rAF + dirty ----------

let dirty = true;
function markDirty() { dirty = true; }
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- Geometry ----------

function dist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }

function midpoint(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }

function unitVec(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function triangleArea(A, B, C) {
  return Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
}

// 외접원: 세 점에서 통과하는 원의 중심 & 반지름
// 표준 공식: 행렬식 기반
function circumcenter(A, B, C) {
  const D = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
  if (Math.abs(D) < 1e-9) return null;
  const Ax2 = A.x * A.x + A.y * A.y;
  const Bx2 = B.x * B.x + B.y * B.y;
  const Cx2 = C.x * C.x + C.y * C.y;
  const ux = (Ax2 * (B.y - C.y) + Bx2 * (C.y - A.y) + Cx2 * (A.y - B.y)) / D;
  const uy = (Ax2 * (C.x - B.x) + Bx2 * (A.x - C.x) + Cx2 * (B.x - A.x)) / D;
  return { x: ux, y: uy };
}

function circumradius(A, B, C) {
  const O = circumcenter(A, B, C);
  if (!O) return 0;
  return dist(O, A);
}

// 정점 V에서의 내각 (V를 가운데로, P·Q를 양 변의 끝점으로)
function angleAt(V, P, Q) {
  const v1 = { x: P.x - V.x, y: P.y - V.y };
  const v2 = { x: Q.x - V.x, y: Q.y - V.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m1 = Math.hypot(v1.x, v1.y);
  const m2 = Math.hypot(v2.x, v2.y);
  if (m1 < 1e-6 || m2 < 1e-6) return 0;
  const cos = Math.max(-1, Math.min(1, dot / (m1 * m2)));
  return Math.acos(cos); // 0..π
}

// 세 변·세 각 동시 계산
function measure(T) {
  const { A, B, C } = T;
  const a = dist(B, C);  // BC = a
  const b = dist(C, A);  // CA = b
  const c = dist(A, B);  // AB = c
  const angA = angleAt(A, B, C);
  const angB = angleAt(B, C, A);
  const angC = angleAt(C, A, B);
  const R = circumradius(A, B, C);
  const O = circumcenter(A, B, C);
  const S = triangleArea(A, B, C);
  return { a, b, c, angA, angB, angC, R, O, S };
}

function classifyTri(M) {
  const { a, b, c, angA, angB, angC } = M;
  const angles = [angA, angB, angC].map((r) => r * 180 / Math.PI);
  const maxAng = Math.max(...angles);
  const sides = [a, b, c].slice().sort((x, y) => x - y);
  const eq = (x, y) => Math.abs(x - y) < 1e-3;
  let shape;
  if (eq(sides[0], sides[1]) && eq(sides[1], sides[2])) shape = "정삼각형";
  else if (eq(sides[0], sides[1]) || eq(sides[1], sides[2])) shape = "이등변삼각형";
  else shape = "부등변삼각형";

  let angType;
  if (Math.abs(maxAng - 90) < 0.5) angType = "직각";
  else if (maxAng < 90) angType = "예각";
  else angType = "둔각";

  if (shape === "정삼각형") return "정삼각형";
  if (angType === "직각") return shape === "이등변삼각형" ? "직각이등변삼각형" : "직각삼각형";
  return `${angType}${shape === "이등변삼각형" ? "이등변" : ""}삼각형`;
}

function rad2deg(r) { return r * 180 / Math.PI; }
function deg2rad(d) { return d * Math.PI / 180; }

// 점 P에서 직선 QR로 내린 수선의 발
function footOfPerpendicular(P, Q, R) {
  const dx = R.x - Q.x, dy = R.y - Q.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return { ...Q };
  const t = ((P.x - Q.x) * dx + (P.y - Q.y) * dy) / len2;
  return { x: Q.x + t * dx, y: Q.y + t * dy };
}

// 헤론 공식
function heron(a, b, c) {
  const s = (a + b + c) / 2;
  const v = s * (s - a) * (s - b) * (s - c);
  return v > 0 ? Math.sqrt(v) : 0;
}

// ---------- Drawing helpers ----------

function clearBg() {
  ctx.fillStyle = COLOR.board;
  ctx.fillRect(0, 0, cssW, cssH);
}

function drawGrid(proj) {
  ctx.strokeStyle = "rgba(184, 154, 111, 0.18)";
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
}

function drawSegment(proj, P, Q, color, width, dash) {
  const a = proj.project(P), b = proj.project(Q);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTriangleSides(proj, T) {
  const { A, B, C } = T;
  // 색깔 별 변
  drawSegment(proj, B, C, COLOR.sideA, 2.4);
  drawSegment(proj, C, A, COLOR.sideB, 2.4);
  drawSegment(proj, A, B, COLOR.sideC, 2.4);
  // 옅은 fill
  const pA = proj.project(A), pB = proj.project(B), pC = proj.project(C);
  ctx.fillStyle = COLOR.triFill;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.lineTo(pC.x, pC.y);
  ctx.closePath();
  ctx.fill();
}

function drawCircle(proj, center, radius, stroke, fill, lineWidth, dash) {
  if (!center) return;
  const c = proj.project(center);
  const r = radius * proj.scale;
  // 캔버스 viewport 자동 클리핑 — 외접원이 화면 밖으로 매우 크면 일부만 그림
  const cw = canvas.width / (window.devicePixelRatio || 1);
  const ch = canvas.height / (window.devicePixelRatio || 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, cw, ch);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1.4;
    if (dash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  // 외접원이 viewport보다 크면 경고 마커
  if (r > Math.max(cw, ch) * 0.8) {
    ctx.fillStyle = 'rgba(201,48,44,0.85)';
    ctx.font = '700 11px D2Coding, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('외접원 일부만 표시 (R=' + radius.toFixed(2) + ')', cw - 12, 8);
  }
}

function drawDot(proj, P, color, r, label) {
  if (!P) return;
  const p = proj.project(P);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r || 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.board;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = color;
    ctx.font = "bold 12px 'D2Coding', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, p.x + 8, p.y - 8);
  }
}

function drawVertex(proj, T, key) {
  const P = T[key];
  const isSel = state.selectedVertex === key;
  const isDrag = state.dragVertex === key;
  const p = proj.project(P);
  const r = isSel || isDrag ? 8 : 6;
  ctx.fillStyle = isSel ? COLOR.vertexSel : COLOR.vertex;
  ctx.strokeStyle = COLOR.board;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 라벨 (삼각형 중심 반대편으로 오프셋)
  const cen = {
    x: (T.A.x + T.B.x + T.C.x) / 3,
    y: (T.A.y + T.B.y + T.C.y) / 3,
  };
  const u = unitVec(cen, P);
  const lp = proj.project({ x: P.x + u.x * 0.55, y: P.y + u.y * 0.55 });
  ctx.fillStyle = COLOR.ink;
  ctx.font = "bold 16px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(key, lp.x, lp.y);
}

// 변 라벨 (변 이름 + 길이)
function drawSideLabel(proj, P, Q, name, length, color, T) {
  const m = midpoint(P, Q);
  // 삼각형 중심 반대 방향으로 오프셋
  const cen = {
    x: (T.A.x + T.B.x + T.C.x) / 3,
    y: (T.A.y + T.B.y + T.C.y) / 3,
  };
  const u = unitVec(cen, m);
  const off = 0.45;
  const lp = proj.project({ x: m.x + u.x * off, y: m.y + u.y * off });
  ctx.font = "bold 12.5px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // 배경 박스
  const text = `${name} = ${length.toFixed(2)}`;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fillRect(lp.x - tw / 2 - 4, lp.y - 9, tw + 8, 18);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(lp.x - tw / 2 - 4, lp.y - 9, tw + 8, 18);
  ctx.fillStyle = color;
  ctx.fillText(text, lp.x, lp.y);
}

// 각 호 그리기 + 라벨
function drawAngleArcAt(proj, V, P, Q, name, deg, color, radiusWorld) {
  const pV = proj.project(V);
  const pP = proj.project(P);
  const pQ = proj.project(Q);
  const a1 = Math.atan2(pP.y - pV.y, pP.x - pV.x);
  const a2 = Math.atan2(pQ.y - pV.y, pQ.x - pV.x);
  // 작은 호
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const start = a1;
  const end = a1 + d;
  const arcR = radiusWorld * proj.scale;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pV.x, pV.y, arcR, Math.min(start, end), Math.max(start, end), false);
  ctx.stroke();

  // 라벨
  const mid = a1 + d / 2;
  const lx = pV.x + Math.cos(mid) * (arcR + 18);
  const ly = pV.y + Math.sin(mid) * (arcR + 18);
  ctx.fillStyle = color;
  ctx.font = "bold 11.5px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${name}=${deg.toFixed(1)}°`, lx, ly);
}

// 직각 표시 (작은 사각형)
function drawRightAngleTick(proj, V, P, Q, color) {
  const pV = proj.project(V);
  const pP = proj.project(P);
  const pQ = proj.project(Q);
  const sz = 12;
  const va = { x: pP.x - pV.x, y: pP.y - pV.y };
  const vb = { x: pQ.x - pV.x, y: pQ.y - pV.y };
  const ma = Math.hypot(va.x, va.y);
  const mb = Math.hypot(vb.x, vb.y);
  if (ma < 1 || mb < 1) return;
  const ua = { x: va.x / ma * sz, y: va.y / ma * sz };
  const ub = { x: vb.x / mb * sz, y: vb.y / mb * sz };
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pV.x + ua.x, pV.y + ua.y);
  ctx.lineTo(pV.x + ua.x + ub.x, pV.y + ua.y + ub.y);
  ctx.lineTo(pV.x + ub.x, pV.y + ub.y);
  ctx.stroke();
}

function drawAnnotation(text, color) {
  ctx.fillStyle = color || COLOR.chalk;
  ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(text, cssW / 2, cssH - 12);
}

// ---------- 모드별 부속 시각 ----------

function renderMode1(proj, T, M) {
  // 사인법칙 — 외접원 강제 표시
  if (state.showCircle && M.O) {
    drawCircle(proj, M.O, M.R, COLOR.circ, "rgba(139, 115, 85, 0.04)", 1.6);
    drawDot(proj, M.O, COLOR.circ, 4, "O");
    // 외접원 지름 가이드 (수평 가이드선)
    const left = { x: M.O.x - M.R, y: M.O.y };
    const right = { x: M.O.x + M.R, y: M.O.y };
    drawSegment(proj, left, right, COLOR.circ, 1, [3, 4]);
    // 2R 라벨
    const lp = proj.project({ x: M.O.x, y: M.O.y - 0.45 });
    ctx.fillStyle = COLOR.circ;
    ctx.font = "bold 11.5px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`2R = ${(2 * M.R).toFixed(2)}`, lp.x, lp.y);
  }
  // 비율 박스 (중앙 상단)
  const ratioBoxX = 14;
  const ratioBoxY = 50;
  const aSinA = M.angA > 1e-3 ? M.a / Math.sin(M.angA) : 0;
  const bSinB = M.angB > 1e-3 ? M.b / Math.sin(M.angB) : 0;
  const cSinC = M.angC > 1e-3 ? M.c / Math.sin(M.angC) : 0;
  const _2R = 2 * M.R;
  ctx.fillStyle = "rgba(255, 252, 241, 0.94)";
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1;
  ctx.fillRect(ratioBoxX, ratioBoxY, 215, 92);
  ctx.strokeRect(ratioBoxX, ratioBoxY, 215, 92);
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("a/sinA = b/sinB = c/sinC = 2R", ratioBoxX + 8, ratioBoxY + 6);
  ctx.font = "bold 12px 'D2Coding', monospace";
  ctx.fillStyle = COLOR.sideA;
  ctx.fillText(`a/sinA = ${aSinA.toFixed(3)}`, ratioBoxX + 8, ratioBoxY + 22);
  ctx.fillStyle = COLOR.sideB;
  ctx.fillText(`b/sinB = ${bSinB.toFixed(3)}`, ratioBoxX + 8, ratioBoxY + 38);
  ctx.fillStyle = COLOR.sideC;
  ctx.fillText(`c/sinC = ${cSinC.toFixed(3)}`, ratioBoxX + 8, ratioBoxY + 54);
  ctx.fillStyle = COLOR.circ;
  ctx.fillText(`2R     = ${_2R.toFixed(3)}`, ratioBoxX + 8, ratioBoxY + 70);

  drawAnnotation("세 비가 모두 같다 → 외접원 지름 2R");
}

function renderMode2(proj, T, M) {
  // 코사인법칙 — 끼인각 A 강조 + 수선 옵션
  // ∠A 강조 호
  drawAngleArcAt(proj, T.A, T.B, T.C, "A", rad2deg(M.angA), COLOR.accent, 0.7);

  if (state.showAltitude) {
    // C에서 AB에 내린 수선 (코사인법칙 유도용)
    const F = footOfPerpendicular(T.C, T.A, T.B);
    drawSegment(proj, T.C, F, COLOR.foot, 1.4, [4, 4]);
    drawRightAngleTick(proj, F, T.C, T.A, COLOR.foot);
    // h 라벨
    const m = midpoint(T.C, F);
    const lp = proj.project({ x: m.x + 0.28, y: m.y });
    ctx.fillStyle = COLOR.foot;
    ctx.font = "bold 12px 'D2Coding', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("h", lp.x, lp.y);
  }

  // 코사인법칙 3개 박스
  const x0 = 14, y0 = 50;
  ctx.fillStyle = "rgba(255, 252, 241, 0.94)";
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, 290, 88);
  ctx.strokeRect(x0, y0, 290, 88);
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("코사인법칙 — 세 식 (대칭)", x0 + 8, y0 + 6);

  ctx.font = "bold 11.5px 'D2Coding', monospace";
  const a2 = M.b * M.b + M.c * M.c - 2 * M.b * M.c * Math.cos(M.angA);
  const b2 = M.c * M.c + M.a * M.a - 2 * M.c * M.a * Math.cos(M.angB);
  const c2 = M.a * M.a + M.b * M.b - 2 * M.a * M.b * Math.cos(M.angC);
  ctx.fillStyle = COLOR.sideA;
  ctx.fillText(`a² = b²+c²−2bc·cosA = ${a2.toFixed(2)} (≈ ${(M.a * M.a).toFixed(2)})`, x0 + 8, y0 + 24);
  ctx.fillStyle = COLOR.sideB;
  ctx.fillText(`b² = c²+a²−2ca·cosB = ${b2.toFixed(2)} (≈ ${(M.b * M.b).toFixed(2)})`, x0 + 8, y0 + 42);
  ctx.fillStyle = COLOR.sideC;
  ctx.fillText(`c² = a²+b²−2ab·cosC = ${c2.toFixed(2)} (≈ ${(M.c * M.c).toFixed(2)})`, x0 + 8, y0 + 60);

  drawAnnotation("두 변과 끼인각 → 나머지 변의 제곱 (SAS / SSS)");
}

function renderMode3(proj, T, M) {
  // 넓이 3종 비교
  // 끼인각 C 강조 (½ ab sinC)
  drawAngleArcAt(proj, T.C, T.A, T.B, "C", rad2deg(M.angC), COLOR.accent, 0.7);
  if (state.showCircle && M.O) {
    drawCircle(proj, M.O, M.R, COLOR.circ, null, 1.2, [3, 4]);
  }

  const x0 = 14, y0 = 50;
  const S1 = 0.5 * M.a * M.b * Math.sin(M.angC);
  const S2 = M.R > 1e-6 ? (M.a * M.b * M.c) / (4 * M.R) : 0;
  const S3 = heron(M.a, M.b, M.c);
  ctx.fillStyle = "rgba(255, 252, 241, 0.94)";
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, 270, 92);
  ctx.strokeRect(x0, y0, 270, 92);
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("넓이 — 세 공식 (모두 같음)", x0 + 8, y0 + 6);
  ctx.font = "bold 12px 'D2Coding', monospace";
  ctx.fillStyle = COLOR.accent;
  ctx.fillText(`½·a·b·sinC = ${S1.toFixed(3)}`, x0 + 8, y0 + 24);
  ctx.fillStyle = COLOR.sage;
  ctx.fillText(`abc/(4R)   = ${S2.toFixed(3)}`, x0 + 8, y0 + 42);
  ctx.fillStyle = COLOR.foot;
  ctx.fillText(`헤론 √...    = ${S3.toFixed(3)}`, x0 + 8, y0 + 60);
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px 'D2Coding', monospace";
  ctx.fillText(`s = (a+b+c)/2 = ${((M.a + M.b + M.c) / 2).toFixed(3)}`, x0 + 8, y0 + 76);

  drawAnnotation("세 공식 모두 같은 값 → 넓이는 어떻게 계산해도 동일");
}

function renderMode4(proj, T, M) {
  // 피타고라스 환원 — A 각 강조 + 직각 표시(필요시)
  const aDeg = rad2deg(M.angA);
  const isRight = Math.abs(aDeg - 90) < 0.5;
  if (isRight) {
    drawRightAngleTick(proj, T.A, T.B, T.C, COLOR.accent);
  }
  drawAngleArcAt(proj, T.A, T.B, T.C, "A", aDeg, COLOR.accent, 0.7);

  // 코사인법칙 → 환원 박스
  const x0 = 14, y0 = 50;
  const cosA = Math.cos(M.angA);
  const a2 = M.b * M.b + M.c * M.c - 2 * M.b * M.c * cosA;
  const b2c2 = M.b * M.b + M.c * M.c;
  const reducedTerm = -2 * M.b * M.c * cosA;
  ctx.fillStyle = "rgba(255, 252, 241, 0.94)";
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, 320, 110);
  ctx.strokeRect(x0, y0, 320, 110);
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("코사인법칙 → 피타고라스 환원", x0 + 8, y0 + 6);
  ctx.font = "bold 11.5px 'D2Coding', monospace";
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(`a² = b² + c² − 2bc·cos A`, x0 + 8, y0 + 24);
  ctx.fillStyle = isRight ? COLOR.sage : COLOR.muted;
  ctx.fillText(`cos A = cos(${aDeg.toFixed(1)}°) = ${cosA.toFixed(3)}`, x0 + 8, y0 + 42);
  ctx.fillStyle = COLOR.muted;
  ctx.fillText(`b²+c² = ${b2c2.toFixed(2)} ,  −2bc·cosA = ${reducedTerm.toFixed(2)}`, x0 + 8, y0 + 60);
  ctx.fillStyle = COLOR.accent;
  ctx.fillText(`→ a² = ${a2.toFixed(2)}  ( a = ${Math.sqrt(Math.max(0, a2)).toFixed(3)} )`, x0 + 8, y0 + 78);
  if (isRight) {
    ctx.fillStyle = COLOR.sage;
    ctx.font = "bold 11.5px 'D2Coding', monospace";
    ctx.fillText(`A=90° → cos A=0 → a² = b²+c² (피타고라스)`, x0 + 8, y0 + 94);
  } else {
    ctx.fillStyle = COLOR.muted;
    ctx.font = "10.5px 'D2Coding', monospace";
    ctx.fillText(`각 A를 90°에 맞춰 보세요 (P 키 또는 토글)`, x0 + 8, y0 + 94);
  }

  drawAnnotation(isRight
    ? "각 A = 90° → 코사인법칙이 피타고라스로 환원!"
    : "각 A를 90°로 → cos A = 0 → 피타고라스");
}

// ---------- 메인 렌더 ----------

function render() {
  fitCanvas();
  const proj = _proj;
  clearBg();
  drawGrid(proj);

  const T = state.triangle;
  const M = measure(T);

  // 외접원 (모드 1 외에서도 토글로 표시 가능)
  if (state.mode !== 1 && state.showCircle && M.O) {
    drawCircle(proj, M.O, M.R, COLOR.circ, null, 1.2, [3, 4]);
    drawDot(proj, M.O, COLOR.circ, 3, null);
  }

  drawTriangleSides(proj, T);

  // 변 라벨
  drawSideLabel(proj, T.B, T.C, "a", M.a, COLOR.sideA, T);
  drawSideLabel(proj, T.C, T.A, "b", M.b, COLOR.sideB, T);
  drawSideLabel(proj, T.A, T.B, "c", M.c, COLOR.sideC, T);

  // 각 호 (모드 1에서는 세 각 모두, 다른 모드에서는 강조 각만)
  if (state.mode === 1) {
    drawAngleArcAt(proj, T.A, T.B, T.C, "A", rad2deg(M.angA), COLOR.sideA, 0.55);
    drawAngleArcAt(proj, T.B, T.C, T.A, "B", rad2deg(M.angB), COLOR.sideB, 0.55);
    drawAngleArcAt(proj, T.C, T.A, T.B, "C", rad2deg(M.angC), COLOR.sideC, 0.55);
  }

  // 모드별 추가
  if (state.mode === 1) renderMode1(proj, T, M);
  else if (state.mode === 2) renderMode2(proj, T, M);
  else if (state.mode === 3) renderMode3(proj, T, M);
  else if (state.mode === 4) renderMode4(proj, T, M);

  // 수선 (모드 무관 토글, 단 모드 2에서는 자체 그림)
  if (state.showAltitude && state.mode !== 2) {
    // 활성 꼭짓점에서 대변에 수선
    const v = state.selectedVertex;
    let P, Q, R;
    if (v === "A") { P = T.A; Q = T.B; R = T.C; }
    else if (v === "B") { P = T.B; Q = T.C; R = T.A; }
    else { P = T.C; Q = T.A; R = T.B; }
    const F = footOfPerpendicular(P, Q, R);
    drawSegment(proj, P, F, COLOR.foot, 1.4, [4, 4]);
    drawRightAngleTick(proj, F, P, Q, COLOR.foot);
  }

  // 꼭짓점 (제일 위)
  drawVertex(proj, T, "A");
  drawVertex(proj, T, "B");
  drawVertex(proj, T, "C");

  updateStatus(M);
}

// ---------- 상태 표시 ----------

function updateStatus(M) {
  triType.textContent = classifyTri(M);
  mA.textContent = M.a.toFixed(3);
  mB.textContent = M.b.toFixed(3);
  mC.textContent = M.c.toFixed(3);
  mAngA.textContent = `${rad2deg(M.angA).toFixed(1)}°`;
  mAngB.textContent = `${rad2deg(M.angB).toFixed(1)}°`;
  mAngC.textContent = `${rad2deg(M.angC).toFixed(1)}°`;
  m2R.textContent = (2 * M.R).toFixed(3);
  mR.textContent = M.R.toFixed(3);
  const aSinA = M.angA > 1e-3 ? M.a / Math.sin(M.angA) : 0;
  mAsinA.textContent = aSinA.toFixed(3);
  const S1 = 0.5 * M.a * M.b * Math.sin(M.angC);
  const S2 = M.R > 1e-6 ? (M.a * M.b * M.c) / (4 * M.R) : 0;
  const S3 = heron(M.a, M.b, M.c);
  mS1.textContent = S1.toFixed(3);
  mS2.textContent = S2.toFixed(3);
  mS3.textContent = S3.toFixed(3);
  selVertexEl.textContent = state.selectedVertex;

  // 활성 행
  Object.values(formulaRows).forEach((r) => r.classList.remove("active"));
  if (state.mode === 1) formulaRows.sin.classList.add("active");
  else if (state.mode === 2) formulaRows.cos.classList.add("active");
  else if (state.mode === 3) formulaRows.area.classList.add("active");
  else formulaRows.pyth.classList.add("active");
  formulaRows.now.classList.add("active");

  // "지금 이 순간" 식
  let nowTeX;
  if (state.mode === 1) {
    nowTeX = `\\dfrac{a}{\\sin A} = ${aSinA.toFixed(3)} ,\\ \\ 2R = ${(2 * M.R).toFixed(3)}`;
  } else if (state.mode === 2) {
    const cosA = Math.cos(M.angA);
    nowTeX = `a^2 = ${M.b.toFixed(2)}^2 + ${M.c.toFixed(2)}^2 - 2(${M.b.toFixed(2)})(${M.c.toFixed(2)})\\cos ${rad2deg(M.angA).toFixed(1)}^\\circ = ${(M.a * M.a).toFixed(2)}`;
  } else if (state.mode === 3) {
    nowTeX = `S = ${S1.toFixed(3)} = ${S2.toFixed(3)} = ${S3.toFixed(3)}`;
  } else {
    const cosA = Math.cos(M.angA);
    const isRight = Math.abs(rad2deg(M.angA) - 90) < 0.5;
    if (isRight) {
      nowTeX = `\\cos A = 0 \\Rightarrow a^2 = b^2 + c^2 = ${(M.b * M.b + M.c * M.c).toFixed(2)}`;
    } else {
      nowTeX = `\\cos A = ${cosA.toFixed(3)} \\;(\\text{not } 90^\\circ)`;
    }
  }
  renderTeX(eqTargets.now, nowTeX, true);
}

// ---------- 인터랙션 ----------

function pickVertex(worldP) {
  // 화면 픽셀 거리 비교
  if (!_proj) return null;
  let best = null, bestD = PICK_THRESHOLD_PX;
  const wpx = _proj.project(worldP);
  for (const k of ["A", "B", "C"]) {
    const vp = _proj.project(state.triangle[k]);
    const d = Math.hypot(vp.x - wpx.x, vp.y - wpx.y);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

function clampWorld(p) {
  return {
    x: Math.max(VIEW.xMin + 0.4, Math.min(VIEW.xMax - 0.4, p.x)),
    y: Math.max(VIEW.yMin + 0.4, Math.min(VIEW.yMax - 0.4, p.y)),
  };
}

function ensureNonDegenerate(key) {
  // 면적 너무 작으면 살짝 밀어내기
  if (triangleArea(state.triangle.A, state.triangle.B, state.triangle.C) < 0.08) {
    state.triangle[key].y += 0.1;
  }
}

function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] && e.touches[0].clientX)) - rect.left;
  const y = (e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0] && e.touches[0].clientY)) - rect.top;
  return { x, y };
}

canvas.addEventListener("pointerdown", (e) => {
  if (!_proj) return;
  const { x, y } = getMousePos(e);
  const w = _proj.unproject(x, y);
  const v = pickVertex(w);
  if (v) {
    state.dragVertex = v;
    state.selectedVertex = v;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(e.pointerId);
    markDirty();
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!state.dragVertex || !_proj) return;
  const { x, y } = getMousePos(e);
  const w = _proj.unproject(x, y);
  state.triangle[state.dragVertex] = clampWorld(w);
  ensureNonDegenerate(state.dragVertex);
  // 모드 4 right-angle 강제
  if (state.mode === 4 && state.rightAngleA) {
    enforceRightAngleAtA();
  }
  markDirty();
});

canvas.addEventListener("pointerup", (e) => {
  if (state.dragVertex) {
    canvas.releasePointerCapture(e.pointerId);
    state.dragVertex = null;
    canvas.classList.remove("dragging");
    saveState();
    markDirty();
  }
});

canvas.addEventListener("pointercancel", () => {
  state.dragVertex = null;
  canvas.classList.remove("dragging");
});

// ---------- 모드 4 — A=90° 강제 ----------

function enforceRightAngleAtA() {
  // C를 회전시켜 ∠BAC = 90° 만들기
  // 방향: A에서 B로 가는 단위벡터의 수직 방향에 C를 위치
  const A = state.triangle.A;
  const B = state.triangle.B;
  const C = state.triangle.C;
  const ab = unitVec(A, B);
  // 수직 방향 (왼쪽 회전 = (-y, x))
  // 현재 C가 AB 어느 쪽에 있는지 보고 그 쪽으로
  const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
  const sign = cross >= 0 ? 1 : -1;
  const perp = { x: -ab.y * sign, y: ab.x * sign };
  // 거리는 기존 |AC| 유지
  const acLen = dist(A, C) || 3;
  state.triangle.C = clampWorld({
    x: A.x + perp.x * acLen,
    y: A.y + perp.y * acLen,
  });
}

// ---------- 모드 / 토글 ----------

function setMode(m) {
  state.mode = m;
  Array.from(modeList.querySelectorAll("label")).forEach((lbl) => {
    const v = parseInt(lbl.dataset.mode, 10);
    lbl.classList.toggle("active", v === m);
    const input = lbl.querySelector("input");
    if (input) input.checked = v === m;
  });
  const tags = {
    1: "모드 1 — 사인법칙 (변과 외접원)",
    2: "모드 2 — 코사인법칙 (SAS · SSS)",
    3: "모드 3 — 넓이 공식 3종",
    4: "모드 4 — 피타고라스 환원",
  };
  modeTag.textContent = tags[m];
  // 모드 4에서 right-angle 토글 활성
  tRightARow.style.opacity = m === 4 ? "1" : "0.45";
  tRightA.disabled = m !== 4;
  if (m === 4 && state.rightAngleA) {
    enforceRightAngleAtA();
  }
  markDirty();
  saveState();
}

modeList.addEventListener("change", (e) => {
  if (e.target.matches('input[name="mode"]')) {
    setMode(parseInt(e.target.value, 10));
  }
});
modeList.addEventListener("click", (e) => {
  const lbl = e.target.closest("label[data-mode]");
  if (lbl) setMode(parseInt(lbl.dataset.mode, 10));
});

tCircle.addEventListener("change", () => {
  state.showCircle = tCircle.checked;
  markDirty();
  saveState();
});
tAlt.addEventListener("change", () => {
  state.showAltitude = tAlt.checked;
  markDirty();
  saveState();
});
tRightA.addEventListener("change", () => {
  state.rightAngleA = tRightA.checked;
  if (state.rightAngleA && state.mode === 4) enforceRightAngleAtA();
  markDirty();
  saveState();
});

// ---------- 입력 (b, c, A → a, 삼각형 재구성) ----------

function fillCurrent() {
  const M = measure(state.triangle);
  inB.value = M.b.toFixed(2);
  inC.value = M.c.toFixed(2);
  inA.value = rad2deg(M.angA).toFixed(0);
}

function applyInput() {
  const b = parseFloat(inB.value);
  const c = parseFloat(inC.value);
  const Adeg = parseFloat(inA.value);
  if (!isFinite(b) || !isFinite(c) || !isFinite(Adeg)) return;
  if (b < 0.5 || c < 0.5 || Adeg < 5 || Adeg > 175) {
    alert('입력 범위: b ≥ 0.5, c ≥ 0.5, 5° ≤ A ≤ 175°');
    return;
  }
  // 삼각형 부등식 사후 검증 — SAS는 항상 성립하지만, a 계산 후 a + b > c, a + c > b 검사
  const Arad_check = deg2rad(Adeg);
  const aCalc = Math.sqrt(b*b + c*c - 2*b*c*Math.cos(Arad_check));
  if (!isFinite(aCalc) || aCalc < 1e-6 || aCalc + b <= c + 1e-6 || aCalc + c <= b + 1e-6 || b + c <= aCalc + 1e-6) {
    alert('삼각형 부등식 위반: a≈' + aCalc.toFixed(2) + ', b=' + b + ', c=' + c + '. 입력값을 조정해 주세요.');
    return;
  }
  const Arad = deg2rad(Adeg);
  // SAS: A는 ∠BAC, b = CA, c = AB
  // 좌표 구성: A를 원점 기준 적당한 위치, AB는 +x 방향
  // A를 (-c/2, -1)에 두고 B = A + (c, 0), C = A + b * (cos A, sin A)
  // 화면 가운데 잘 보이도록 평행이동
  const cx = (b * Math.cos(Arad) + c) / 2;
  const cy = (b * Math.sin(Arad)) / 2;
  const A = { x: -cx, y: -cy };
  const B = { x: A.x + c, y: A.y };
  const C = { x: A.x + b * Math.cos(Arad), y: A.y + b * Math.sin(Arad) };
  state.triangle.A = clampWorld(A);
  state.triangle.B = clampWorld(B);
  state.triangle.C = clampWorld(C);
  // 모드를 2로 전환
  setMode(2);
  markDirty();
  saveState();
}

btnApply.addEventListener("click", applyInput);
btnFill.addEventListener("click", fillCurrent);

// ---------- 프리셋 / 리셋 ----------

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const name = btn.getAttribute("data-preset");
    const p = PRESETS[name];
    if (!p) return;
    state.triangle = {
      A: { ...p.A }, B: { ...p.B }, C: { ...p.C },
    };
    markDirty();
    saveState();
  });
});

function resetAll() {
  state.triangle = {
    A: { ...PRESETS.acute.A },
    B: { ...PRESETS.acute.B },
    C: { ...PRESETS.acute.C },
  };
  state.selectedVertex = "A";
  state.showCircle = true;
  state.showAltitude = false;
  state.rightAngleA = false;
  tCircle.checked = true;
  tAlt.checked = false;
  tRightA.checked = false;
  setMode(1);
  markDirty();
  saveState();
}

btnReset.addEventListener("click", resetAll);

// ---------- 키보드 ----------

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;

  // 1·2·3·4 — 모드
  if (!e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.key === "1") { setMode(1); return; }
    if (e.key === "2") { setMode(2); return; }
    if (e.key === "3") { setMode(3); return; }
    if (e.key === "4") { setMode(4); return; }
  }

  // Tab — 활성 꼭짓점 토글
  if (e.key === "Tab") {
    e.preventDefault();
    const order = ["A", "B", "C"];
    const idx = order.indexOf(state.selectedVertex);
    state.selectedVertex = order[(idx + 1) % 3];
    markDirty();
    saveState();
    return;
  }

  // 화살표 — 활성 꼭짓점 이동
  const step = e.shiftKey ? 0.5 : 0.18;
  let moved = false;
  if (e.key === "ArrowLeft")  { state.triangle[state.selectedVertex].x -= step; moved = true; }
  if (e.key === "ArrowRight") { state.triangle[state.selectedVertex].x += step; moved = true; }
  if (e.key === "ArrowUp")    { state.triangle[state.selectedVertex].y += step; moved = true; }
  if (e.key === "ArrowDown")  { state.triangle[state.selectedVertex].y -= step; moved = true; }
  if (moved) {
    e.preventDefault();
    state.triangle[state.selectedVertex] = clampWorld(state.triangle[state.selectedVertex]);
    ensureNonDegenerate(state.selectedVertex);
    if (state.mode === 4 && state.rightAngleA) enforceRightAngleAtA();
    markDirty();
    saveState();
    return;
  }

  // 토글 단축키
  if (e.key === "o" || e.key === "O") {
    tCircle.checked = !tCircle.checked;
    state.showCircle = tCircle.checked;
    markDirty(); saveState();
    return;
  }
  if (e.key === "h" || e.key === "H") {
    tAlt.checked = !tAlt.checked;
    state.showAltitude = tAlt.checked;
    markDirty(); saveState();
    return;
  }
  if (e.key === "p" || e.key === "P") {
    if (state.mode === 4) {
      tRightA.checked = !tRightA.checked;
      state.rightAngleA = tRightA.checked;
      if (state.rightAngleA) enforceRightAngleAtA();
      markDirty(); saveState();
    }
    return;
  }
  if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAll();
    return;
  }
});

// ---------- Resize ----------

window.addEventListener("resize", markDirty);

// ---------- 영속화 ----------

let saveTimer = null;
async function saveState() {
  if (typeof window.tame === "undefined" || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame.storage.set(STATE_KEY, {
        mode: state.mode,
        triangle: state.triangle,
        selectedVertex: state.selectedVertex,
        showCircle: state.showCircle,
        showAltitude: state.showAltitude,
        rightAngleA: state.rightAngleA,
      });
    } catch (e) { /* ignore */ }
  }, 200);
}

async function restoreState() {
  if (typeof window.tame === "undefined" || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get(STATE_KEY);
    if (!s || typeof s !== "object") return;
    if (typeof s.mode === "number") state.mode = s.mode;
    if (s.triangle && s.triangle.A && s.triangle.B && s.triangle.C) {
      state.triangle = {
        A: { ...s.triangle.A },
        B: { ...s.triangle.B },
        C: { ...s.triangle.C },
      };
    }
    if (typeof s.selectedVertex === "string") state.selectedVertex = s.selectedVertex;
    if (typeof s.showCircle === "boolean") state.showCircle = s.showCircle;
    if (typeof s.showAltitude === "boolean") state.showAltitude = s.showAltitude;
    if (typeof s.rightAngleA === "boolean") state.rightAngleA = s.rightAngleA;

    tCircle.checked = state.showCircle;
    tAlt.checked = state.showAltitude;
    tRightA.checked = state.rightAngleA;
  } catch (e) { /* ignore */ }
}

// ---------- 부팅 ----------

async function boot() {
  fitCanvas();
  renderStaticFormulas();
  fillCurrent();
  await restoreState();
  setMode(state.mode);
  markDirty();
  loop();
}

if (typeof window.tame !== "undefined" && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (e) {}
    await boot();
  });
} else {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}
