// 직선과 원의 방정식 — Tier 1 .eduapp (Archetype D 모노 그리드)
// 모드 1: 직선 (두 점 드래그·기울기·일반형)
// 모드 2: 원 (중심·반지름·표준형↔일반형 완전제곱)
// 모드 3: 직선과 원 (위치관계: d vs r, 교점)
// + 도형의 이동: 평행이동(p, q), 대칭(x축·y축·y=x·원점)

// === 색상 (Archetype D) ===
const COLORS = {
  paper: "#FCF8EB",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.22)",
  axis: "#3D2F1E",
  line: "#1F4870",
  lineGhost: "rgba(31, 72, 112, 0.32)",
  circle: "#8C2C5C",
  circleGhost: "rgba(140, 44, 92, 0.32)",
  dist: "#B85A2C",
  point: "#B85A2C",
  pointActive: "#1F4870",
  intersect: "#6B7E4E",
  centerDot: "#8C2C5C",
};

// === 좌표계 ===
const VIEW = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };
const VIEW_BASE = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

// 자동 줌: 원/직선이 화면 밖으로 나가지 않도록 VIEW 조정
function adjustView() {
  // gather points/extents
  const pts = [];
  if (state.mode === "circle" || state.mode === "both") {
    // current circle bounding (after possible translation/symmetry)
    const tCenter = currentCircleCenter ? currentCircleCenter() : { a: state.a, b: state.b };
    const r = state.r;
    pts.push({ x: tCenter.a - r, y: tCenter.b - r });
    pts.push({ x: tCenter.a + r, y: tCenter.b + r });
  }
  if (state.mode === "line" || state.mode === "both") {
    pts.push({ x: state.x1, y: state.y1 });
    pts.push({ x: state.x2, y: state.y2 });
  }
  if (pts.length === 0) {
    Object.assign(VIEW, VIEW_BASE);
    return;
  }
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const p of pts) {
    if (p.x < xMin) xMin = p.x;
    if (p.x > xMax) xMax = p.x;
    if (p.y < yMin) yMin = p.y;
    if (p.y > yMax) yMax = p.y;
  }
  // pad
  const padX = Math.max(2, (xMax - xMin) * 0.15);
  const padY = Math.max(2, (yMax - yMin) * 0.15);
  xMin -= padX; xMax += padX; yMin -= padY; yMax += padY;
  // ensure base view is included
  xMin = Math.min(xMin, VIEW_BASE.xMin);
  xMax = Math.max(xMax, VIEW_BASE.xMax);
  yMin = Math.min(yMin, VIEW_BASE.yMin);
  yMax = Math.max(yMax, VIEW_BASE.yMax);
  VIEW.xMin = xMin; VIEW.xMax = xMax; VIEW.yMin = yMin; VIEW.yMax = yMax;
}

// helper that may be defined later — guarded
let currentCircleCenter = null;

// === DOM ===
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const modeTabs = document.getElementById("modeTabs");
const panelLine = document.getElementById("panel-line");
const panelCircle = document.getElementById("panel-circle");
const panelBoth = document.getElementById("panel-both");

// 직선
const x1In = document.getElementById("x1");
const y1In = document.getElementById("y1");
const x2In = document.getElementById("x2");
const y2In = document.getElementById("y2");
const mSlider = document.getElementById("mSlider");
const nSlider = document.getElementById("nSlider");
const mVal = document.getElementById("mVal");
const nVal = document.getElementById("nVal");

// 원
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const rSlider = document.getElementById("rSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const rVal = document.getElementById("rVal");
const generalToggle = document.getElementById("generalToggle");
const genSteps = document.getElementById("genSteps");

// 이동
const pSlider = document.getElementById("pSlider");
const qSlider = document.getElementById("qSlider");
const pVal = document.getElementById("pVal");
const qVal = document.getElementById("qVal");

// 대칭
const symX = document.getElementById("symX");
const symY = document.getElementById("symY");
const symYX = document.getElementById("symYX");
const symO = document.getElementById("symO");

const resetBtn = document.getElementById("resetBtn");

// 상태/UI
const statusEq = document.getElementById("status-eq");
const statusExtra = document.getElementById("status-extra");
const statusExtraLabel = document.getElementById("status-extra-label");
const relationBadge = document.getElementById("relationBadge");
const lgLine = document.getElementById("lg-line");
const lgCircle = document.getElementById("lg-circle");
const lgDist = document.getElementById("lg-dist");

// === 상태 ===
const DEFAULTS = {
  mode: "line",
  x1: -3, y1: -1, x2: 3, y2: 2,
  a: 0, b: 0, r: 3,
  p: 0, q: 0,
  symFlags: { x: false, y: false, yx: false, o: false },
  generalForm: false,
};

const state = {
  mode: DEFAULTS.mode,
  x1: DEFAULTS.x1, y1: DEFAULTS.y1, x2: DEFAULTS.x2, y2: DEFAULTS.y2,
  a: DEFAULTS.a, b: DEFAULTS.b, r: DEFAULTS.r,
  p: DEFAULTS.p, q: DEFAULTS.q,
  symFlags: { ...DEFAULTS.symFlags },
  generalForm: DEFAULTS.generalForm,
  activePoint: "p1", // p1, p2, center (방향키 대상)
  dragging: null,
};

// === 캔버스 보정 ===
let cw = 0, ch = 0;
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width; ch = rect.height;
}

// === 좌표 변환 ===
function fromX(x) { return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * cw; }
function fromY(y) { return ch - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * ch; }
function toX(px) { return VIEW.xMin + (px / cw) * (VIEW.xMax - VIEW.xMin); }
function toY(py) { return VIEW.yMin + ((ch - py) / ch) * (VIEW.yMax - VIEW.yMin); }

// === 숫자 포맷 ===
function fmt(n, digits) {
  const d = digits ?? 2;
  let s = n.toFixed(d);
  s = s.replace(/\.?0+$/, "");
  if (s === "-0") s = "0";
  return s;
}
function fmtSigned(n, digits) {
  const v = fmt(Math.abs(n), digits);
  return n >= 0 ? `+ ${v}` : `- ${v}`;
}

// === 대칭이동 적용 ===
// state의 직선·원 원본값 → 대칭 + 평행이동(p, q) 적용한 "표시용" 도형
function applyTransform(shape) {
  let s = { ...shape };
  // 대칭이동 (각 토글 순서대로 적용)
  if (state.symFlags.x) {
    if (s.kind === "line") {
      s.y1 = -s.y1; s.y2 = -s.y2;
    } else {
      s.b = -s.b;
    }
  }
  if (state.symFlags.y) {
    if (s.kind === "line") {
      s.x1 = -s.x1; s.x2 = -s.x2;
    } else {
      s.a = -s.a;
    }
  }
  if (state.symFlags.yx) {
    if (s.kind === "line") {
      [s.x1, s.y1] = [s.y1, s.x1];
      [s.x2, s.y2] = [s.y2, s.x2];
    } else {
      [s.a, s.b] = [s.b, s.a];
    }
  }
  if (state.symFlags.o) {
    if (s.kind === "line") {
      s.x1 = -s.x1; s.y1 = -s.y1; s.x2 = -s.x2; s.y2 = -s.y2;
    } else {
      s.a = -s.a; s.b = -s.b;
    }
  }
  // 평행이동
  if (s.kind === "line") {
    s.x1 += state.p; s.y1 += state.q;
    s.x2 += state.p; s.y2 += state.q;
  } else {
    s.a += state.p; s.b += state.q;
  }
  return s;
}

// 직선 → ax + by + c = 0 형태 (정규화: |gcd| 정수 만들 시도, 하지만 부동소수라 그냥 둠)
function lineCoeffs(x1, y1, x2, y2) {
  // (y2-y1)(x - x1) - (x2-x1)(y - y1) = 0
  // (y2-y1)x - (x2-x1)y + ((x2-x1)y1 - (y2-y1)x1) = 0
  const A = y2 - y1;
  const B = -(x2 - x1);
  const C = (x2 - x1) * y1 - (y2 - y1) * x1;
  return { A, B, C };
}

function lineSlope(x1, y1, x2, y2) {
  if (Math.abs(x2 - x1) < 1e-9) return null; // 수직선
  return (y2 - y1) / (x2 - x1);
}

// === 그리기 ===
function drawAxes() {
  // 배경(반투명) + 격자(메인 격자는 body 배경, 여기선 좌표 단위 격자)
  ctx.fillStyle = "rgba(252, 248, 235, 0.55)";
  ctx.fillRect(0, 0, cw, ch);

  // 단위 격자(1단위)
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    const px = Math.round(fromX(x)) + 0.5;
    ctx.moveTo(px, 0); ctx.lineTo(px, ch);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    const py = Math.round(fromY(y)) + 0.5;
    ctx.moveTo(0, py); ctx.lineTo(cw, py);
  }
  ctx.stroke();

  // 좌표축
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0)); ctx.lineTo(cw, fromY(0));
  ctx.moveTo(fromX(0), 0); ctx.lineTo(fromX(0), ch);
  ctx.stroke();

  // 라벨
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10.5px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= VIEW.xMax; x++) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x), fromY(0) + 12);
  }
  ctx.textAlign = "left";
  for (let y = Math.ceil(VIEW.yMin); y <= VIEW.yMax; y++) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0) + 4, fromY(y) - 2);
  }
  ctx.textAlign = "right";
  ctx.fillText("O", fromX(0) - 4, fromY(0) + 12);

  // 축 화살표
  ctx.fillStyle = COLORS.axis;
  ctx.beginPath();
  ctx.moveTo(cw - 6, fromY(0));
  ctx.lineTo(cw - 12, fromY(0) - 4);
  ctx.lineTo(cw - 12, fromY(0) + 4);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(fromX(0), 6);
  ctx.lineTo(fromX(0) - 4, 12);
  ctx.lineTo(fromX(0) + 4, 12);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("x", cw - 12, fromY(0) - 6);
  ctx.fillText("y", fromX(0) + 6, 12);
}

// 직선을 캔버스 영역까지 연장해서 그리기
function drawLineExtended(x1, y1, x2, y2, color, lw, dash) {
  const { A, B, C } = lineCoeffs(x1, y1, x2, y2);
  const pts = [];
  if (Math.abs(B) > 1e-9) {
    // y = -(A x + C)/B
    const yL = -(A * VIEW.xMin + C) / B;
    const yR = -(A * VIEW.xMax + C) / B;
    pts.push({ x: VIEW.xMin, y: yL });
    pts.push({ x: VIEW.xMax, y: yR });
  } else if (Math.abs(A) > 1e-9) {
    // 수직선 x = -C/A
    const xv = -C / A;
    pts.push({ x: xv, y: VIEW.yMin });
    pts.push({ x: xv, y: VIEW.yMax });
  } else {
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(fromX(pts[0].x), fromY(pts[0].y));
  ctx.lineTo(fromX(pts[1].x), fromY(pts[1].y));
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawCircleShape(a, b, r, color, lw, dash, fillAlpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  // 좌표비율: x축 단위 px / y축 단위 px가 다르므로 타원 변환 필요
  // 간단히: x축 1단위 = sxPx, y축 1단위 = syPx → ellipse(...,r*sxPx, r*syPx)
  const sxPx = cw / (VIEW.xMax - VIEW.xMin);
  const syPx = ch / (VIEW.yMax - VIEW.yMin);
  ctx.ellipse(fromX(a), fromY(b), r * sxPx, r * syPx, 0, 0, Math.PI * 2);
  if (fillAlpha) {
    ctx.fillStyle = color.replace(")", `,${fillAlpha})`).replace("rgb", "rgba");
    // 위 변환은 #hex일 때 안 통하므로 별도:
  }
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawPoint(x, y, color, label, active) {
  const cx = fromX(x), cy = fromY(y);
  ctx.fillStyle = active ? COLORS.pointActive : color;
  ctx.beginPath();
  ctx.arc(cx, cy, active ? 7 : 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = COLORS.ink;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, cx + 9, cy - 8);
  }
}

// 점-직선 거리 (수선의 발 포함)
function pointLineDistance(px, py, A, B, C) {
  const denom = Math.sqrt(A * A + B * B);
  if (denom < 1e-9) return { d: Infinity, fx: px, fy: py };
  const d = Math.abs(A * px + B * py + C) / denom;
  // 수선의 발: P - ((Ax+By+C)/(A²+B²))*(A, B)
  const t = (A * px + B * py + C) / (A * A + B * B);
  const fx = px - A * t;
  const fy = py - B * t;
  return { d, fx, fy };
}

// 직선·원 교점
function lineCircleIntersect(A, B, C, a, b, r) {
  // (x-a)² + (y-b)² = r²
  // 직선 위 점: 매개변수화
  // 방향벡터 d=(B, -A)/|...|, 점 P0 = 직선 위 한 점
  const denom = A * A + B * B;
  if (denom < 1e-9) return [];
  // 직선 위 가장 가까운 점(수선의 발 from 원중심)
  const t0 = (A * a + B * b + C) / denom;
  const x0 = a - A * t0;
  const y0 = b - B * t0;
  const dist = Math.abs(A * a + B * b + C) / Math.sqrt(denom);
  if (dist > r + 1e-9) return [];
  const half = Math.sqrt(Math.max(0, r * r - dist * dist));
  const dx = B / Math.sqrt(denom);
  const dy = -A / Math.sqrt(denom);
  if (half < 1e-6) {
    return [{ x: x0, y: y0 }];
  }
  return [
    { x: x0 + dx * half, y: y0 + dy * half },
    { x: x0 - dx * half, y: y0 - dy * half },
  ];
}

function drawDistance(px, py, fx, fy) {
  ctx.strokeStyle = COLORS.dist;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(fromX(px), fromY(py));
  ctx.lineTo(fromX(fx), fromY(fy));
  ctx.stroke();
  ctx.setLineDash([]);

  // 수선의 발 점
  ctx.fillStyle = COLORS.dist;
  ctx.beginPath();
  ctx.arc(fromX(fx), fromY(fy), 3.5, 0, Math.PI * 2);
  ctx.fill();
}

// === 메인 렌더 ===
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  // attach helper used by adjustView
  currentCircleCenter = () => {
    try {
      const Tc = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
      return { a: Tc.a, b: Tc.b };
    } catch { return { a: state.a, b: state.b }; }
  };
  adjustView();
  drawAxes();

  const showLine = state.mode === "line" || state.mode === "both";
  const showCircle = state.mode === "circle" || state.mode === "both";

  // ghost(원본) 표시: 평행/대칭이 있으면 원본을 옅게
  const hasTransform = state.p !== 0 || state.q !== 0 ||
    state.symFlags.x || state.symFlags.y || state.symFlags.yx || state.symFlags.o;

  if (showLine) {
    if (hasTransform) {
      drawLineExtended(state.x1, state.y1, state.x2, state.y2, COLORS.lineGhost, 1.5, [3, 4]);
    }
    const T = applyTransform({ kind: "line", x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2 });
    drawLineExtended(T.x1, T.y1, T.x2, T.y2, COLORS.line, 2.4, null);
    // 두 점
    drawPoint(T.x1, T.y1, COLORS.point, `P₁(${fmt(T.x1, 1)}, ${fmt(T.y1, 1)})`, state.activePoint === "p1");
    drawPoint(T.x2, T.y2, COLORS.point, `P₂(${fmt(T.x2, 1)}, ${fmt(T.y2, 1)})`, state.activePoint === "p2");
  }

  if (showCircle) {
    if (hasTransform) {
      drawCircleShape(state.a, state.b, state.r, COLORS.circleGhost, 1.5, [3, 4]);
    }
    const Tc = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
    drawCircleShape(Tc.a, Tc.b, Tc.r, COLORS.circle, 2.4, null);
    drawPoint(Tc.a, Tc.b, COLORS.centerDot, `C(${fmt(Tc.a, 1)}, ${fmt(Tc.b, 1)})`, state.activePoint === "center");
  }

  // 모드 3: 거리 + 위치관계
  if (state.mode === "both") {
    const Tl = applyTransform({ kind: "line", x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2 });
    const Tc = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
    const { A, B, C } = lineCoeffs(Tl.x1, Tl.y1, Tl.x2, Tl.y2);
    const { d, fx, fy } = pointLineDistance(Tc.a, Tc.b, A, B, C);
    drawDistance(Tc.a, Tc.b, fx, fy);
    // 거리 라벨
    const mx = (Tc.a + fx) / 2, my = (Tc.b + fy) / 2;
    ctx.fillStyle = COLORS.dist;
    ctx.font = "11.5px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`d = ${fmt(d, 2)}`, fromX(mx) + 8, fromY(my) + 4);
    // 교점
    const pts = lineCircleIntersect(A, B, C, Tc.a, Tc.b, Tc.r);
    pts.forEach((pt) => {
      drawPoint(pt.x, pt.y, COLORS.intersect, `(${fmt(pt.x, 2)}, ${fmt(pt.y, 2)})`, false);
    });
  }

  // === 텍스트/수식 갱신 ===
  updateTextOutputs();
}

// === 텍스트 / KaTeX ===
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) { katexReady = true; clearInterval(t); cb(); }
  }, 30);
}

function texLineEq() {
  const T = applyTransform({ kind: "line", x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2 });
  const m = lineSlope(T.x1, T.y1, T.x2, T.y2);
  if (m === null) {
    return `x = ${fmt(T.x1, 2)}`;
  }
  // y = mx + n
  const n = T.y1 - m * T.x1;
  let s = "y = ";
  if (Math.abs(m - 1) < 1e-9) s += "x";
  else if (Math.abs(m + 1) < 1e-9) s += "-x";
  else if (Math.abs(m) < 1e-9) s += "0";
  else s += `${fmt(m, 2)}x`;
  if (Math.abs(n) > 1e-9) {
    s += n > 0 ? ` + ${fmt(n, 2)}` : ` - ${fmt(-n, 2)}`;
  }
  // 일반형
  const { A, B, C } = lineCoeffs(T.x1, T.y1, T.x2, T.y2);
  let gen = "";
  const aLead = (Math.abs(A - 1) < 1e-9) ? "" : (Math.abs(A + 1) < 1e-9) ? "-" : fmt(A, 2);
  const bMid = (Math.abs(Math.abs(B) - 1) < 1e-9) ? "" : fmt(Math.abs(B), 2);
  gen = `${aLead}x ${B >= 0 ? "+" : "-"} ${bMid}y ${C >= 0 ? "+" : "-"} ${fmt(Math.abs(C), 2)} = 0`;
  return { slope: s, gen, m, n, A, B, C, T };
}

function texCircleStandard() {
  const T = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
  const xPart = Math.abs(T.a) < 1e-9 ? "x^2" : `(x ${T.a > 0 ? "-" : "+"} ${fmt(Math.abs(T.a), 2)})^2`;
  const yPart = Math.abs(T.b) < 1e-9 ? "y^2" : `(y ${T.b > 0 ? "-" : "+"} ${fmt(Math.abs(T.b), 2)})^2`;
  const std = `${xPart} + ${yPart} = ${fmt(T.r * T.r, 2)}`;
  // 일반형: x²+y² + Dx + Ey + F = 0, D=-2a, E=-2b, F=a²+b²-r²
  const D = -2 * T.a;
  const E = -2 * T.b;
  const F = T.a * T.a + T.b * T.b - T.r * T.r;
  let gen = "x^2 + y^2";
  if (Math.abs(D) > 1e-9) gen += D > 0 ? ` + ${Math.abs(D - 1) < 1e-9 ? "" : fmt(D, 2)}x` : ` - ${Math.abs(D + 1) < 1e-9 ? "" : fmt(-D, 2)}x`;
  if (Math.abs(E) > 1e-9) gen += E > 0 ? ` + ${Math.abs(E - 1) < 1e-9 ? "" : fmt(E, 2)}y` : ` - ${Math.abs(E + 1) < 1e-9 ? "" : fmt(-E, 2)}y`;
  if (Math.abs(F) > 1e-9) gen += F > 0 ? ` + ${fmt(F, 2)}` : ` - ${fmt(-F, 2)}`;
  gen += " = 0";
  return { std, gen, T, D, E, F };
}

function texCircleSteps(D, E, F) {
  // 완전제곱: x² + Dx → (x + D/2)² - D²/4
  // 결과: (x + D/2)² + (y + E/2)² = D²/4 + E²/4 - F
  const halfD = D / 2;
  const halfE = E / 2;
  const r2 = halfD * halfD + halfE * halfE - F;
  const lines = [];
  lines.push(`x^2 + y^2 ${D >= 0 ? "+" : "-"} ${Math.abs(Math.abs(D) - 1) < 1e-9 ? "" : fmt(Math.abs(D), 2)}x ${E >= 0 ? "+" : "-"} ${Math.abs(Math.abs(E) - 1) < 1e-9 ? "" : fmt(Math.abs(E), 2)}y ${F >= 0 ? "+" : "-"} ${fmt(Math.abs(F), 2)} = 0`);
  lines.push(`\\bigl(x ${halfD >= 0 ? "+" : "-"} ${fmt(Math.abs(halfD), 2)}\\bigr)^2 - ${fmt(halfD * halfD, 2)} + \\bigl(y ${halfE >= 0 ? "+" : "-"} ${fmt(Math.abs(halfE), 2)}\\bigr)^2 - ${fmt(halfE * halfE, 2)} ${F >= 0 ? "+" : "-"} ${fmt(Math.abs(F), 2)} = 0`);
  lines.push(`\\bigl(x ${halfD >= 0 ? "+" : "-"} ${fmt(Math.abs(halfD), 2)}\\bigr)^2 + \\bigl(y ${halfE >= 0 ? "+" : "-"} ${fmt(Math.abs(halfE), 2)}\\bigr)^2 = ${fmt(r2, 2)}`);
  return lines;
}

function updateTextOutputs() {
  // 슬라이더 값 라벨
  mVal.textContent = fmt(parseFloat(mSlider.value), 2);
  nVal.textContent = fmt(parseFloat(nSlider.value), 2);
  aVal.textContent = fmt(parseFloat(aSlider.value), 1);
  bVal.textContent = fmt(parseFloat(bSlider.value), 1);
  rVal.textContent = fmt(parseFloat(rSlider.value), 1);
  pVal.textContent = fmt(parseFloat(pSlider.value), 1);
  qVal.textContent = fmt(parseFloat(qSlider.value), 1);

  // 입력값
  x1In.value = fmt(state.x1, 1);
  y1In.value = fmt(state.y1, 1);
  x2In.value = fmt(state.x2, 1);
  y2In.value = fmt(state.y2, 1);

  // 대칭 토글 active
  symX.classList.toggle("active", state.symFlags.x);
  symY.classList.toggle("active", state.symFlags.y);
  symYX.classList.toggle("active", state.symFlags.yx);
  symO.classList.toggle("active", state.symFlags.o);

  // 범례 표시 제어
  lgLine.style.display = (state.mode === "line" || state.mode === "both") ? "" : "none";
  lgCircle.style.display = (state.mode === "circle" || state.mode === "both") ? "" : "none";
  lgDist.style.display = state.mode === "both" ? "" : "none";

  // 위치관계 배지
  if (state.mode === "both") {
    const Tl = applyTransform({ kind: "line", x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2 });
    const Tc = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
    const { A, B, C } = lineCoeffs(Tl.x1, Tl.y1, Tl.x2, Tl.y2);
    const { d } = pointLineDistance(Tc.a, Tc.b, A, B, C);
    const r = Tc.r;
    relationBadge.style.display = "";
    let newClass;
    if (Math.abs(d - r) < 0.05) {
      relationBadge.textContent = `접함 (d ≈ r = ${fmt(r, 2)})`;
      newClass = "relation-badge touching";
    } else if (d < r) {
      relationBadge.textContent = `두 점에서 만남 (d=${fmt(d, 2)} < r=${fmt(r, 2)})`;
      newClass = "relation-badge crossing";
    } else {
      relationBadge.textContent = `만나지 않음 (d=${fmt(d, 2)} > r=${fmt(r, 2)})`;
      newClass = "relation-badge apart";
    }
    // flash on class change
    if (state._lastRelClass !== newClass) {
      relationBadge.className = newClass + " flash";
      setTimeout(() => { relationBadge.className = newClass; }, 600);
      state._lastRelClass = newClass;
    } else {
      relationBadge.className = newClass;
    }
  } else {
    relationBadge.style.display = "none";
    state._lastRelClass = null;
  }

  // KaTeX 갱신
  if (!katexReady) return;
  renderStatusFormulas();
  renderCircleSteps();
}

function renderStatusFormulas() {
  if (state.mode === "line") {
    const L = texLineEq();
    if (typeof L === "string") {
      katex.render(L, statusEq, { throwOnError: false });
      statusExtraLabel.textContent = "일반형";
      statusExtra.textContent = "";
    } else {
      katex.render(L.slope, statusEq, { throwOnError: false });
      statusExtraLabel.textContent = "일반형";
      katex.render(L.gen, statusExtra, { throwOnError: false });
    }
  } else if (state.mode === "circle") {
    const C = texCircleStandard();
    katex.render(C.std, statusEq, { throwOnError: false });
    statusExtraLabel.textContent = state.generalForm ? "일반형" : "거리 공식";
    if (state.generalForm) {
      katex.render(C.gen, statusExtra, { throwOnError: false });
    } else {
      katex.render(`\\sqrt{(x-${fmt(C.T.a,1)})^2+(y-${fmt(C.T.b,1)})^2}=${fmt(C.T.r,1)}`, statusExtra, { throwOnError: false });
    }
  } else {
    // both: 직선 식 + 점-직선 거리식
    const L = texLineEq();
    const C = texCircleStandard();
    if (typeof L === "string") {
      katex.render(L + " \\ ;\\ " + C.std, statusEq, { throwOnError: false });
    } else {
      katex.render(L.slope + " \\ ;\\ " + C.std, statusEq, { throwOnError: false });
    }
    statusExtraLabel.textContent = "거리";
    if (typeof L !== "string") {
      const formula = `d = \\dfrac{|${fmt(L.A,2)}\\cdot ${fmt(C.T.a,1)} ${L.B>=0?"+":"-"} ${fmt(Math.abs(L.B),2)}\\cdot ${fmt(C.T.b,1)} ${L.C>=0?"+":"-"} ${fmt(Math.abs(L.C),2)}|}{\\sqrt{${fmt(L.A*L.A+L.B*L.B,2)}}}`;
      katex.render(formula, statusExtra, { throwOnError: false });
    }
  }
}

function renderCircleSteps() {
  if (state.mode !== "circle" || !genSteps) return;
  const C = texCircleStandard();
  genSteps.innerHTML = "";

  if (!state.generalForm) {
    // 표준형 모드: 거리 공식 + 표준형 자체 + 평행이동·대칭 안내
    const lines = [
      ["distance", `\\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}`],
      ["standard", C.std],
      ["translation", `(x, y) \\to (x + p, y + q)`],
      ["symmetry", `\\text{x축 대칭: }(x, y) \\to (x, -y)`],
    ];
    lines.forEach(([cls, tex]) => {
      const div = document.createElement("div");
      div.className = "step";
      const eq = document.createElement("span");
      katex.render(tex, eq, { throwOnError: false });
      div.appendChild(eq);
      genSteps.appendChild(div);
    });
  } else {
    // 일반형 모드: 완전제곱 단계
    const steps = texCircleSteps(C.D, C.E, C.F);
    const labels = ["일반형", "단계: x, y 각각 완전제곱식 분리", "표준형 정리"];
    steps.forEach((tex, i) => {
      const div = document.createElement("div");
      div.className = "step" + (i === 1 ? " muted" : "");
      const tag = document.createElement("div");
      tag.style.fontSize = "10px";
      tag.style.color = "var(--muted)";
      tag.textContent = labels[i];
      div.appendChild(tag);
      const eq = document.createElement("span");
      katex.render(tex, eq, { throwOnError: false });
      div.appendChild(eq);
      genSteps.appendChild(div);
    });
  }
}

// === 모드 전환 ===
function setMode(mode) {
  state.mode = mode;
  modeTabs.querySelectorAll(".mode-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  panelLine.classList.toggle("hidden", mode !== "line");
  panelCircle.classList.toggle("hidden", mode !== "circle");
  panelBoth.classList.toggle("hidden", mode !== "both");
  // 모드 3에서는 직선·원 두 패널을 동시에 보여줌
  if (mode === "both") {
    panelLine.classList.remove("hidden");
    panelCircle.classList.remove("hidden");
  }
  // 활성점 자동 조정
  if (mode === "circle") state.activePoint = "center";
  else state.activePoint = "p1";
  markDirty();
}

modeTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-tab");
  if (!btn) return;
  setMode(btn.dataset.mode);
  saveStateDebounced();
});

// === 직선 입력 ↔ 슬라이더 동기화 ===
function syncLineFromPoints() {
  const m = lineSlope(state.x1, state.y1, state.x2, state.y2);
  if (m === null) {
    mSlider.value = 5; // 시각적 표시 (수직선)
  } else {
    mSlider.value = Math.max(-5, Math.min(5, m));
  }
  const n = (m === null) ? 0 : (state.y1 - m * state.x1);
  nSlider.value = Math.max(-8, Math.min(8, n));
}

function syncPointsFromSliders() {
  const m = parseFloat(mSlider.value);
  const n = parseFloat(nSlider.value);
  state.x1 = 0; state.y1 = n;
  state.x2 = 1; state.y2 = m + n;
}

[x1In, y1In, x2In, y2In].forEach((el) => {
  el.addEventListener("input", () => {
    state.x1 = parseFloat(x1In.value) || 0;
    state.y1 = parseFloat(y1In.value) || 0;
    state.x2 = parseFloat(x2In.value) || 0;
    state.y2 = parseFloat(y2In.value) || 0;
    if (Math.abs(state.x2 - state.x1) < 1e-6 && Math.abs(state.y2 - state.y1) < 1e-6) {
      // 두 점이 너무 가까우면 약간 떨어뜨림
      state.x2 += 1;
    }
    syncLineFromPoints();
    markDirty();
    saveStateDebounced();
  });
});

[mSlider, nSlider].forEach((el) => {
  el.addEventListener("input", () => {
    syncPointsFromSliders();
    markDirty();
    saveStateDebounced();
  });
});

[aSlider, bSlider, rSlider].forEach((el) => {
  el.addEventListener("input", () => {
    state.a = parseFloat(aSlider.value);
    state.b = parseFloat(bSlider.value);
    state.r = parseFloat(rSlider.value);
    markDirty();
    saveStateDebounced();
  });
});

[pSlider, qSlider].forEach((el) => {
  el.addEventListener("input", () => {
    state.p = parseFloat(pSlider.value);
    state.q = parseFloat(qSlider.value);
    markDirty();
    saveStateDebounced();
  });
});

generalToggle.addEventListener("change", () => {
  state.generalForm = generalToggle.checked;
  markDirty();
  saveStateDebounced();
});

// 대칭 버튼
function toggleSym(key) {
  state.symFlags[key] = !state.symFlags[key];
  markDirty();
  saveStateDebounced();
}
symX.addEventListener("click", () => toggleSym("x"));
symY.addEventListener("click", () => toggleSym("y"));
symYX.addEventListener("click", () => toggleSym("yx"));
symO.addEventListener("click", () => toggleSym("o"));

resetBtn.addEventListener("click", reset);

function reset() {
  state.mode = DEFAULTS.mode;
  state.x1 = DEFAULTS.x1; state.y1 = DEFAULTS.y1;
  state.x2 = DEFAULTS.x2; state.y2 = DEFAULTS.y2;
  state.a = DEFAULTS.a; state.b = DEFAULTS.b; state.r = DEFAULTS.r;
  state.p = DEFAULTS.p; state.q = DEFAULTS.q;
  state.symFlags = { ...DEFAULTS.symFlags };
  state.generalForm = DEFAULTS.generalForm;
  state.activePoint = "p1";

  aSlider.value = DEFAULTS.a;
  bSlider.value = DEFAULTS.b;
  rSlider.value = DEFAULTS.r;
  pSlider.value = DEFAULTS.p;
  qSlider.value = DEFAULTS.q;
  generalToggle.checked = DEFAULTS.generalForm;
  syncLineFromPoints();
  setMode(DEFAULTS.mode);
  markDirty();
  saveStateDebounced();
}

// === 드래그 ===
function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX ?? (e.touches && e.touches[0].clientX)) - rect.left;
  const py = (e.clientY ?? (e.touches && e.touches[0].clientY)) - rect.top;
  return { px, py };
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

const HIT_RADIUS_PX2 = 14 * 14;

function findHandle(px, py) {
  // applyTransform된 표시 좌표로 히트 테스트
  const handles = [];
  if (state.mode === "line" || state.mode === "both") {
    const T = applyTransform({ kind: "line", x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2 });
    handles.push({ key: "p1", x: T.x1, y: T.y1 });
    handles.push({ key: "p2", x: T.x2, y: T.y2 });
  }
  if (state.mode === "circle" || state.mode === "both") {
    const Tc = applyTransform({ kind: "circle", a: state.a, b: state.b, r: state.r });
    handles.push({ key: "center", x: Tc.a, y: Tc.b });
  }
  let best = null, bestD = HIT_RADIUS_PX2;
  for (const h of handles) {
    const d = dist2(px, py, fromX(h.x), fromY(h.y));
    if (d < bestD) { best = h.key; bestD = d; }
  }
  return best;
}

// 드래그 시 표시좌표 → 원본좌표 역변환 (역대칭/역평행)
function inverseTransformPoint(x, y) {
  // 평행이동 역
  let nx = x - state.p;
  let ny = y - state.q;
  // 대칭 역(적용은 x→y→yx→o 순이므로 역은 o→yx→y→x)
  if (state.symFlags.o) { nx = -nx; ny = -ny; }
  if (state.symFlags.yx) { [nx, ny] = [ny, nx]; }
  if (state.symFlags.y) { nx = -nx; }
  if (state.symFlags.x) { ny = -ny; }
  return { x: nx, y: ny };
}

canvas.addEventListener("mousedown", (e) => {
  const { px, py } = getMousePos(e);
  const k = findHandle(px, py);
  if (k) {
    state.dragging = k;
    state.activePoint = k;
    canvas.classList.add("dragging");
    markDirty();
    e.preventDefault();
  }
});

window.addEventListener("mousemove", (e) => {
  if (!state.dragging) return;
  const { px, py } = getMousePos(e);
  const wx = toX(px), wy = toY(py);
  // snap to 0.5 grid
  const snap = (v) => Math.round(v * 2) / 2;
  const sx = snap(wx), sy = snap(wy);
  // 표시좌표 → 원본좌표
  const inv = inverseTransformPoint(sx, sy);
  if (state.dragging === "p1") {
    state.x1 = inv.x; state.y1 = inv.y;
    syncLineFromPoints();
  } else if (state.dragging === "p2") {
    state.x2 = inv.x; state.y2 = inv.y;
    syncLineFromPoints();
  } else if (state.dragging === "center") {
    state.a = Math.max(-8, Math.min(8, inv.x));
    state.b = Math.max(-6, Math.min(6, inv.y));
    aSlider.value = state.a;
    bSlider.value = state.b;
  }
  markDirty();
});

window.addEventListener("mouseup", () => {
  if (state.dragging) {
    state.dragging = null;
    canvas.classList.remove("dragging");
    saveStateDebounced();
  }
});

// === 키보드 ===
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  const big = e.shiftKey;
  const step = big ? 1 : 0.5;

  if (e.key === "1") { setMode("line"); saveStateDebounced(); return; }
  if (e.key === "2") { setMode("circle"); saveStateDebounced(); return; }
  if (e.key === "3") { setMode("both"); saveStateDebounced(); return; }
  if (e.key === "r" || e.key === "R") { reset(); return; }
  if (e.key === "s" || e.key === "S") {
    if (state.mode === "circle") {
      generalToggle.checked = !generalToggle.checked;
      state.generalForm = generalToggle.checked;
      markDirty(); saveStateDebounced();
    }
    return;
  }
  if (e.key === "x" || e.key === "X") { toggleSym("x"); return; }
  if (e.key === "y" || e.key === "Y") { toggleSym("y"); return; }
  if (e.key === "d" || e.key === "D") { toggleSym("yx"); return; }
  if (e.key === "o" || e.key === "O") { toggleSym("o"); return; }

  let dx = 0, dy = 0;
  if (e.key === "ArrowLeft") dx = -step;
  else if (e.key === "ArrowRight") dx = step;
  else if (e.key === "ArrowDown") dy = -step;
  else if (e.key === "ArrowUp") dy = step;
  else return;
  e.preventDefault();

  if (state.activePoint === "p1") {
    state.x1 += dx; state.y1 += dy;
    syncLineFromPoints();
  } else if (state.activePoint === "p2") {
    state.x2 += dx; state.y2 += dy;
    syncLineFromPoints();
  } else if (state.activePoint === "center") {
    state.a = Math.max(-8, Math.min(8, state.a + dx));
    state.b = Math.max(-6, Math.min(6, state.b + dy));
    aSlider.value = state.a;
    bSlider.value = state.b;
  }
  markDirty();
  saveStateDebounced();
});

// 활성점 토글: tab
canvas.addEventListener("click", (e) => {
  // 빈 영역 클릭 시 가까운 핸들로 활성점 변경
  const { px, py } = getMousePos(e);
  const k = findHandle(px, py);
  if (k) { state.activePoint = k; markDirty(); }
});

window.addEventListener("resize", () => markDirty());

// === rAF 루프 ===
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === 영속화 ===
let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!window.tame || !window.tame.storage) return;
    await window.tame.storage.set("state", {
      mode: state.mode,
      x1: state.x1, y1: state.y1, x2: state.x2, y2: state.y2,
      a: state.a, b: state.b, r: state.r,
      p: state.p, q: state.q,
      symFlags: { ...state.symFlags },
      generalForm: state.generalForm,
    });
  }, 200);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.mode === "string") state.mode = s.mode;
        if (typeof s.x1 === "number") state.x1 = s.x1;
        if (typeof s.y1 === "number") state.y1 = s.y1;
        if (typeof s.x2 === "number") state.x2 = s.x2;
        if (typeof s.y2 === "number") state.y2 = s.y2;
        if (typeof s.a === "number") state.a = s.a;
        if (typeof s.b === "number") state.b = s.b;
        if (typeof s.r === "number") state.r = s.r;
        if (typeof s.p === "number") state.p = s.p;
        if (typeof s.q === "number") state.q = s.q;
        if (s.symFlags) state.symFlags = { ...DEFAULTS.symFlags, ...s.symFlags };
        if (typeof s.generalForm === "boolean") state.generalForm = s.generalForm;
      }
    } catch (_) { /* ignore */ }
    aSlider.value = state.a; bSlider.value = state.b; rSlider.value = state.r;
    pSlider.value = state.p; qSlider.value = state.q;
    generalToggle.checked = state.generalForm;
    syncLineFromPoints();
    setMode(state.mode);
    markDirty();
  });
}

// === 부트 ===
syncLineFromPoints();
setMode(state.mode);
loop();

whenKatex(() => { markDirty(); });
