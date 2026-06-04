// 테셀레이션 — 평면을 채우는 도형
// Archetype B (브루탈리즘). DPR 캔버스 + rAF dirty.
// 모드 0..4: 5가지 표준 테셀레이션. 모드 5: 정n각형 단일 시도(n=3..12).

const patternCanvas = document.getElementById("patternCanvas");
const vertexCanvas = document.getElementById("vertexCanvas");
const pCtx = patternCanvas.getContext("2d");
const vCtx = vertexCanvas.getContext("2d");

const tabs = Array.from(document.querySelectorAll(".ea-tab"));
const nSlider = document.getElementById("nSlider");
const nVal = document.getElementById("nVal");
const tryPanel = document.getElementById("tryPanel");
const tryFormula = document.getElementById("tryFormula");
const toggleFill = document.getElementById("toggleFill");
const toggleGrid = document.getElementById("toggleGrid");
const toggleEscher = document.getElementById("toggleEscher");
const btnReset = document.getElementById("btnReset");
const btnHelp = document.getElementById("btnHelp");
const statusPill = document.getElementById("statusPill");
const patternName = document.getElementById("patternName");
const sumEq = document.getElementById("sumEq");
const verdictPill = document.getElementById("verdictPill");

const COLORS = {
  ink: "#1A1A1A",
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
  warn: "#E6B62C",
  // 도형 컬러 (브루탈 솔리드)
  tri: "#D4A35C",
  sq: "#B85A2C",
  hex: "#6B7E4E",
  oct: "#A57F4C",
};

// 패턴 정의: pattern[i] = { name, vertexFigure, polygonsAtVertex: [n, n, ...] }
const PATTERNS = [
  { id: 0, name: "정삼각형", vf: "{3.3.3.3.3.3}", verts: [3, 3, 3, 3, 3, 3] },
  { id: 1, name: "정사각형", vf: "{4.4.4.4}", verts: [4, 4, 4, 4] },
  { id: 2, name: "정육각형", vf: "{6.6.6}", verts: [6, 6, 6] },
  { id: 3, name: "준정다각형 3.6.3.6", vf: "{3.6.3.6}", verts: [3, 6, 3, 6] },
  { id: 4, name: "준정다각형 4.8.8", vf: "{4.8.8}", verts: [4, 8, 8] },
  { id: 5, name: "정n각형 단일 시도", vf: "{n^k}", verts: null },
];

let mode = 0;
let tryN = 5;
let dirty = true;

// ======================== 유틸 ========================
function interiorAngleDeg(n) { return ((n - 2) * 180) / n; }

function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = canvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 480;
    if (ch < 10) ch = 480;
  }
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width: cw, height: ch, left: rect.left, top: rect.top };
}

function clear(ctx, w, h, color) {
  ctx.fillStyle = color || COLORS.paper;
  ctx.fillRect(0, 0, w, h);
}

function strokePoly(ctx, pts, lw) {
  ctx.lineWidth = lw;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  ctx.strokeStyle = COLORS.ink;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
}

function fillPoly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function regularPoly(cx, cy, r, n, rot) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i * 2 * Math.PI) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

// ======================== 패턴 렌더 (전체 평면) ========================

function drawGridAxes(ctx, w, h) {
  if (!toggleGrid.checked) return;
  ctx.strokeStyle = "rgba(26, 26, 26, 0.10)";
  ctx.lineWidth = 1;
  const step = 24;
  for (let x = 0; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}

// 정삼각형 격자 (3.3.3.3.3.3) — 옵션: 에셔 변형 (변에 sin bump cut-and-paste)
function renderTriangles(ctx, w, h) {
  const s = 56; // 변
  const hRow = (Math.sqrt(3) / 2) * s;
  const fill = toggleFill.checked;
  const escher = toggleEscher.checked;
  const lw = 3;
  const cols = Math.ceil(w / s) + 2;
  const rows = Math.ceil(h / hRow) + 2;
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const xOff = (r % 2 === 0) ? 0 : s / 2;
      const x0 = c * s + xOff;
      const y0 = r * hRow;
      // 위 향한 삼각형
      const upPts = [[x0, y0 + hRow], [x0 + s, y0 + hRow], [x0 + s / 2, y0]];
      // 아래 향한 삼각형
      const dnPts = [[x0 + s / 2, y0], [x0 + s + s / 2, y0], [x0 + s, y0 + hRow]];
      if (escher) {
        drawEscherTriTile(ctx, upPts, COLORS.tri, fill, lw);
        drawEscherTriTile(ctx, dnPts, COLORS.mustard, fill, lw);
      } else {
        if (fill) {
          fillPoly(ctx, upPts, COLORS.tri);
          fillPoly(ctx, dnPts, COLORS.mustard);
        }
        strokePoly(ctx, upPts, lw);
        strokePoly(ctx, dnPts, lw);
      }
    }
  }
}

// 정삼각형용 에셔 변형:
// 한 변을 sin bump 곡선으로 변형하되, 인접 변과 정합되도록 회전/대칭 처리.
// 정삼각형 → 한 꼭짓점 회전축 기반: 변 1을 곡선화하면 변 2, 3는 자동으로 회전 정합.
function drawEscherTriTile(ctx, pts, color, fill, lw) {
  const seg = 16;
  // 변 길이
  const sLen = Math.hypot(pts[1][0]-pts[0][0], pts[1][1]-pts[0][1]);
  const amp = sLen * 0.13;
  const out = [];
  for (let i = 0; i < 3; i++) {
    const A = pts[i];
    const B = pts[(i+1)%3];
    const dx = B[0]-A[0], dy = B[1]-A[1];
    // 외향 normal (clockwise: (dy, -dx) 또는 (-dy, dx) — 폴리 방향에 따름)
    // pts가 시계방향(downward triangle 첫 변이 위)이면 외향은 -dy, dx
    const nx = -dy / sLen, ny = dx / sLen;
    // 변마다 부호 교차로 정합 안 됨. 정삼각형은 회전대칭 → 같은 형태 적용.
    // 안전한 정합: 변의 절반은 외향 bump, 절반은 내향 bump (S-curve).
    for (let j = 0; j < seg; j++) {
      const t = j / seg;
      const px = A[0] + t * dx;
      const py = A[1] + t * dy;
      // S-curve: sin(2πt) → 절반은 +, 절반은 -
      const off = amp * Math.sin(2 * Math.PI * t);
      out.push([px + nx * off, py + ny * off]);
    }
  }
  if (fill) fillPoly(ctx, out, color);
  strokePoly(ctx, out, lw);
}

// 정사각형 격자 (4.4.4.4) — 옵션: 에셔 변형
function renderSquares(ctx, w, h) {
  const s = 60;
  const fill = toggleFill.checked;
  const escher = toggleEscher.checked;
  const lw = 3;
  const cols = Math.ceil(w / s) + 2;
  const rows = Math.ceil(h / s) + 2;
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const x0 = c * s, y0 = r * s;
      const color = ((r + c) % 2 === 0) ? COLORS.sq : COLORS.mustard;
      if (escher) drawEscherTile(ctx, x0, y0, s, color, fill, lw);
      else {
        const pts = [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]];
        if (fill) fillPoly(ctx, pts, color);
        strokePoly(ctx, pts, lw);
      }
    }
  }
}

// 에셔 풍 변형: 사각형의 위쪽 변에 sin bump를 더하고, 아래쪽 변은 동일한 bump를 빼는 cut-and-paste.
// 좌우는 그대로. 결과 타일은 평면을 빈틈 없이 채운다 (위·아래가 정합).
function drawEscherTile(ctx, x0, y0, s, color, fill, lw) {
  const seg = 24;
  const amp = s * 0.18;
  const pts = [];
  // top: x0,y0 → x0+s,y0 with sin bump (위로 amp)
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const x = x0 + t * s;
    const y = y0 - amp * Math.sin(Math.PI * t); // bump up
    pts.push([x, y]);
  }
  // right: 직선
  pts.push([x0 + s, y0 + s]);
  // bottom: x0+s,y0+s → x0,y0+s with same bump (위로 amp = 본체 안쪽으로 들어감)
  // 즉, 같은 형태를 아래쪽 변에서도 위로 빼야 두 타일이 정합
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const x = x0 + s - t * s;
    const y = y0 + s - amp * Math.sin(Math.PI * t);
    pts.push([x, y]);
  }
  // left: 자동 close
  if (fill) fillPoly(ctx, pts, color);
  strokePoly(ctx, pts, lw);
}

// 정육각형 격자 (6.6.6) — 옵션: 에셔 변형
function renderHexagons(ctx, w, h) {
  const r = 36;
  const dx = Math.sqrt(3) * r;
  const dy = 1.5 * r;
  const fill = toggleFill.checked;
  const escher = toggleEscher.checked;
  const lw = 3;
  const cols = Math.ceil(w / dx) + 2;
  const rows = Math.ceil(h / dy) + 2;
  for (let row = -1; row < rows; row++) {
    for (let col = -1; col < cols; col++) {
      const xOff = (row % 2 === 0) ? 0 : dx / 2;
      const cx = col * dx + xOff;
      const cy = row * dy;
      const pts = regularPoly(cx, cy, r, 6, -Math.PI / 2);
      if (escher) drawEscherHexTile(ctx, pts, COLORS.hex, fill, lw);
      else {
        if (fill) fillPoly(ctx, pts, COLORS.hex);
        strokePoly(ctx, pts, lw);
      }
    }
  }
}

// 정육각형용 에셔 변형: 마주보는 변끼리 평행이동 정합 (3쌍)
// 변 i와 변 i+3을 동일한 곡선으로 변형 → 한 타일을 평행이동했을 때 정합.
function drawEscherHexTile(ctx, pts, color, fill, lw) {
  const seg = 14;
  const sLen = Math.hypot(pts[1][0]-pts[0][0], pts[1][1]-pts[0][1]);
  const amp = sLen * 0.20;
  const out = [];
  // 6변 중 0,1,2번 변에는 외향 bump, 3,4,5번 변(마주보는 변)에는 동일한 형태로 내향 bump
  // 즉, 인접 타일과 정합되도록 +amp / -amp 부호를 마주보는 변끼리 반전.
  for (let i = 0; i < 6; i++) {
    const A = pts[i];
    const B = pts[(i+1)%6];
    const dx = B[0]-A[0], dy = B[1]-A[1];
    const nx = -dy / sLen, ny = dx / sLen; // 외향 normal
    const sign = (i < 3) ? 1 : -1;
    for (let j = 0; j < seg; j++) {
      const t = j / seg;
      const px = A[0] + t * dx;
      const py = A[1] + t * dy;
      const off = sign * amp * Math.sin(Math.PI * t);
      out.push([px + nx * off, py + ny * off]);
    }
  }
  if (fill) fillPoly(ctx, out, color);
  strokePoly(ctx, out, lw);
}

// 준정다각형 3.6.3.6 (트라이헥사고날)
// 정육각 변 r. 두 인접 정육각의 중심 거리 = 2r (정삼각형 1개를 사이에 둠).
// 격자 벡터 (60° 각도):
//   u = (r√3, -r)
//   v = (r√3,  r)
// 한 단위셀에 정육각 1개 + 정삼각 2개.
function renderTriHex(ctx, w, h) {
  const r = 32;
  const fill = toggleFill.checked;
  const lw = 3;
  const sqrt3 = Math.sqrt(3);
  const ux = r * sqrt3, uy = -r;
  const vx = r * sqrt3, vy = r;
  const cols = Math.ceil(w / (r * sqrt3)) + 4;
  const rows = Math.ceil(h / r) + 4;

  // 격자 점 (p, q) where p+q even. Hex center = (r√3 · p, r · q).
  // p 범위: 0..w/(r√3). q 범위: 0..h/r.
  const hexSpacingX = r * sqrt3;
  const pMax = Math.ceil(w / hexSpacingX) + 2;
  const qMax = Math.ceil(h / r) + 2;

  // 1) 정육각 그리기
  for (let p = -2; p < pMax; p++) {
    for (let q = -2; q < qMax; q++) {
      if (((p + q) & 1) !== 0) continue;
      const cx = hexSpacingX * p;
      const cy = r * q;
      if (cx < -hexSpacingX * 2 || cx > w + hexSpacingX * 2) continue;
      if (cy < -r * 2 || cy > h + r * 2) continue;
      const pts = regularPoly(cx, cy, r, 6, -Math.PI / 2);
      if (fill) fillPoly(ctx, pts, COLORS.hex);
      strokePoly(ctx, pts, lw);
    }
  }

  // 2) 정삼각 — (p, q) where p+q odd is a "triangle center" position. 그러나 단순화:
  // 각 정육각 옆 6 정삼각을, 중복 방지 위해 인접 (p+1, q-1)·(p+1, q+1)·(p+2, q) 세 방향으로만.
  // 그러나 안전하게: 모든 후보 정삼각을 거리 검증으로 필터 → tryDrawTri.
  // 정삼각 위치: 정육각 정점 3개로 만들어진다. 한 정삼각의 정점 3개는 서로 다른 3 정육각 중심에서 r 떨어진 곳.
  // 단순한 안전 구현: 모든 정육각의 6 정점을 모은 뒤, 거리 r인 정점쌍을 찾아 정삼각 형성.
  const allHexVerts = [];
  for (let p = -2; p < pMax; p++) {
    for (let q = -2; q < qMax; q++) {
      if (((p + q) & 1) !== 0) continue;
      const cx = hexSpacingX * p;
      const cy = r * q;
      if (cx < -hexSpacingX * 2 || cx > w + hexSpacingX * 2) continue;
      if (cy < -r * 2 || cy > h + r * 2) continue;
      const v = regularPoly(cx, cy, r, 6, -Math.PI / 2);
      for (const pt of v) allHexVerts.push(pt);
    }
  }
  // 그리드로 인덱싱 (해시) — O(N) 검색
  const grid = new Map();
  function ckey(x, y) { return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`; }
  for (const pt of allHexVerts) {
    const k = ckey(pt[0], pt[1]);
    if (!grid.has(k)) grid.set(k, pt);
  }
  // 각 정점 주변에서 정삼각 찾기. 한 정점에서 길이 r 떨어진 다른 정점 후보 = 6방향
  // 6방향: 0°, 60°, ..., 300°. 정삼각의 세 번째 정점은 두 정점에서 모두 r.
  const drawnTri = new Set();
  // 12개 방향 (30° 간격) — 다양한 정점 위치에서 입사하는 변 모두 포함
  const dirAngles = [];
  for (let d = 0; d < 360; d += 30) dirAngles.push(d * Math.PI / 180);
  for (const A of grid.values()) {
    if (A[0] < -hexSpacingX || A[0] > w + hexSpacingX || A[1] < -r || A[1] > h + r) continue;
    for (let i = 0; i < dirAngles.length; i++) {
      const Bx = A[0] + r * Math.cos(dirAngles[i]);
      const By = A[1] + r * Math.sin(dirAngles[i]);
      const B = grid.get(ckey(Bx, By));
      if (!B) continue;
      // 정삼각 정점 C: A,B를 한 변으로 정삼각 두 개. 위/아래 시도.
      for (const sign of [1, -1]) {
        const mx = (A[0] + B[0]) / 2;
        const my = (A[1] + B[1]) / 2;
        const dx = B[0] - A[0], dy = B[1] - A[1];
        const Cx = mx + sign * dy * sqrt3 / 2;
        const Cy = my - sign * dx * sqrt3 / 2;
        const C = grid.get(ckey(Cx, Cy));
        if (!C) continue;
        const tid = [ckey(A[0], A[1]), ckey(B[0], B[1]), ckey(C[0], C[1])].sort().join("|");
        if (drawnTri.has(tid)) continue;
        drawnTri.add(tid);
        const pts = [A, B, C];
        // 모든 정삼각이 정확히 하나의 트라이앵글이지만, 위/아래 방향에 따라 색 분류
        // 더 안정적 분류: y-값 분산. 가장 높은 점이 위면 'up' = COLORS.tri
        const ys = [A[1], B[1], C[1]];
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const oneAtTop = ys.filter(y => y === minY).length === 1;
        const color = oneAtTop ? COLORS.tri : COLORS.mustard;
        if (fill) fillPoly(ctx, pts, color);
        strokePoly(ctx, pts, lw);
      }
    }
  }
}

function distSq(a, b) { const dx = a[0] - b[0], dy = a[1] - b[1]; return dx * dx + dy * dy; }

// 변 길이가 모두 r에 가까울 때만 정삼각으로 그림 (안전장치)
function tryDrawTri(ctx, A, B, C, r, fill, lw, color) {
  const target = r * r;
  const tol = target * 0.05;
  if (Math.abs(distSq(A, B) - target) > tol) return;
  if (Math.abs(distSq(B, C) - target) > tol) return;
  if (Math.abs(distSq(C, A) - target) > tol) return;
  if (fill) fillPoly(ctx, [A, B, C], color);
  strokePoly(ctx, [A, B, C], lw);
}

// 준정다각형 4.8.8 — 정사각·정팔각 격자
// 정팔각의 한 변 = a. 정팔각 격자 간격 d = a(1+√2) (정팔각의 외접 박스 한 변).
// 박스 내부 옵셋 t = (d-a)/2 = a/√2. 정팔각 8 정점은 박스 변 위에 2개씩.
// 정사각형(변=a)은 정팔각 사이 모서리에 정확히 끼워짐 — 두 정팔각의 비스듬 변(길이 a) 사이.
function renderSqOct(ctx, w, h) {
  const a = 36;
  const fill = toggleFill.checked;
  const lw = 3;
  const d = a * (1 + Math.SQRT2);
  const t = (d - a) / 2; // = a/√2
  const cols = Math.ceil(w / d) + 2;
  const rows = Math.ceil(h / d) + 2;

  // 1) 정팔각 격자
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const X = c * d, Y = r * d;
      const oct = [
        [X + t, Y],
        [X + t + a, Y],
        [X + d, Y + t],
        [X + d, Y + t + a],
        [X + t + a, Y + d],
        [X + t, Y + d],
        [X, Y + t + a],
        [X, Y + t],
      ];
      if (fill) fillPoly(ctx, oct, COLORS.oct);
      strokePoly(ctx, oct, lw);
    }
  }

  // 2) 정사각형 — 각 박스의 우상 코너에 한 개. 변 1 = (X+t+a, Y) → (X+d, Y+t) (= 정팔각의 비스듬 변과 공유).
  // 외부 방향(박스 밖)으로 90° 회전한 변으로 정사각 완성.
  for (let r = -1; r < rows; r++) {
    for (let c = -1; c < cols; c++) {
      const X = c * d, Y = r * d;
      const p1 = [X + t + a, Y];
      const p2 = [X + d, Y + t];
      const ex = p2[1] - p1[1];   // 외부 회전 (dy, -dx)
      const ey = -(p2[0] - p1[0]);
      const p3 = [p2[0] + ex, p2[1] + ey];
      const p4 = [p1[0] + ex, p1[1] + ey];
      const sq = [p1, p2, p3, p4];
      if (fill) fillPoly(ctx, sq, COLORS.sq);
      strokePoly(ctx, sq, lw);
    }
  }
}

// 정n각형 단일 시도 (모드 5)
// n=3,4,6은 평면 채움. 그외는 빈틈/겹침을 노란색으로 표시.
function renderTryPolygons(ctx, w, h) {
  const fill = toggleFill.checked;
  const lw = 3;
  const n = tryN;
  // 한 꼭짓점 둘레에 정n각형 k개를 끼워보기
  const angleEach = (n - 2) * 180 / n;
  const k = 360 / angleEach; // 가능한 개수 (정수면 평면 채움 가능)
  const r = 56; // 외접반지름
  // 화면 중앙
  const cx0 = w / 2, cy0 = h / 2;
  // 한 꼭짓점에 모은 시도
  const numTry = Math.floor(360 / angleEach);
  const remainDeg = 360 - numTry * angleEach;

  // 빈틈/겹침 영역 표시 (배경 옐로 wedge)
  if (Math.abs(remainDeg) > 0.01) {
    ctx.fillStyle = COLORS.warn;
    ctx.beginPath();
    ctx.moveTo(cx0, cy0);
    const startA = -Math.PI / 2 + (numTry * angleEach * Math.PI / 180);
    const endA = -Math.PI / 2 + 2 * Math.PI; // 360° 까지
    ctx.arc(cx0, cy0, r * 1.6, startA, endA, false);
    ctx.closePath();
    ctx.fill();
  }

  // numTry개의 정n각형 끼워 그리기 (한 꼭짓점 = cx0, cy0)
  // 정n각형 한 내각의 두 변이 만나는 정점이 (cx0, cy0). 변 길이 = s.
  const s = 50; // 한 변 길이 (시각적)
  const ang = angleEach * Math.PI / 180;
  let theta0 = -Math.PI / 2; // 첫 변의 방향
  for (let i = 0; i < numTry; i++) {
    // 이 정n각형의 정점 리스트 — (cx0,cy0) 중심으로 한 정점이 위치, 두 변이 ang 각으로 벌어짐
    const pts = polygonAtVertex(cx0, cy0, n, s, theta0);
    const c = (i % 2 === 0) ? COLORS.hot : COLORS.mustard;
    if (fill) fillPoly(ctx, pts, c);
    strokePoly(ctx, pts, lw);
    theta0 += ang;
  }

  // 라벨
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 14px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.fillText(`정 ${n} 각형 × ${numTry}`, cx0, cy0 + r * 2.3);
  if (Math.abs(remainDeg) > 0.01) {
    ctx.fillStyle = COLORS.hot;
    ctx.fillText(`잔여각 ${remainDeg.toFixed(1)}° → 빈틈/겹침`, cx0, cy0 + r * 2.6);
  } else {
    ctx.fillStyle = COLORS.sage;
    ctx.fillText(`360° 정확히 채움 → 평면 가능`, cx0, cy0 + r * 2.6);
  }
}

// 한 정점이 (vx,vy)에 있는 정n각형 (한 변 = s, 한 변의 시작 방향 theta0)
function polygonAtVertex(vx, vy, n, s, theta0) {
  const interior = (n - 2) * Math.PI / n;
  const turn = Math.PI - interior; // 외각
  const pts = [[vx, vy]];
  let x = vx, y = vy, dir = theta0;
  for (let i = 0; i < n; i++) {
    const nx = x + s * Math.cos(dir);
    const ny = y + s * Math.sin(dir);
    pts.push([nx, ny]);
    x = nx; y = ny;
    dir += turn;
  }
  pts.pop(); // 마지막 점이 시작점과 같아야 하므로 제거
  return pts;
}

// ======================== 한 꼭짓점 클로즈업 (vertex canvas) ========================

function renderVertexClose(ctx, w, h) {
  clear(ctx, w, h, COLORS.paper);
  // 격자 옅은 배경
  drawGridAxes(ctx, w, h);

  const cx = w / 2, cy = h / 2;
  const r = Math.min(w, h) * 0.36;

  // 360° 외곽 원 표시
  ctx.strokeStyle = "rgba(26,26,26,0.18)";
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.15, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);

  // 현재 패턴 vertex figure 가져오기
  let verts;
  if (mode === 5) {
    const angle = (tryN - 2) * 180 / tryN;
    const k = Math.floor(360 / angle);
    verts = new Array(k).fill(tryN);
  } else {
    verts = PATTERNS[mode].verts;
  }

  // 각 정다각형의 한 정점을 (cx,cy)에 모음. 시계 반대로 둘러놓기.
  const s = r * 0.85;
  let theta = -Math.PI / 2; // 첫 변 위쪽
  let totalAngle = 0;
  const palette = [COLORS.hot, COLORS.mustard, COLORS.sage, COLORS.oct, COLORS.soft];
  const fill = toggleFill.checked;

  for (let i = 0; i < verts.length; i++) {
    const n = verts[i];
    const interior = (n - 2) * Math.PI / n;
    const interiorDeg = (n - 2) * 180 / n;
    if (totalAngle + interiorDeg > 360 + 0.5) {
      // 겹침이 발생하는 경우 — 빨간색 표시
      ctx.fillStyle = "rgba(199, 93, 44, 0.30)";
      const startA = theta;
      const endA = theta + interior;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, startA, endA);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.hot;
      ctx.lineWidth = 3;
      ctx.stroke();
      theta = endA;
      totalAngle += interiorDeg;
      continue;
    }
    const pts = polygonAtVertex(cx, cy, n, s, theta);
    if (fill) fillPoly(ctx, pts, palette[i % palette.length]);
    strokePoly(ctx, pts, 3);
    // 내각 라벨
    const midA = theta + interior / 2;
    const lx = cx + Math.cos(midA) * r * 0.42;
    const ly = cy + Math.sin(midA) * r * 0.42;
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 11px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${interiorDeg.toFixed(0)}°`, lx, ly);
    theta += interior;
    totalAngle += interiorDeg;
  }

  // 빈틈 (남은 각)
  const remain = 360 - totalAngle;
  if (Math.abs(remain) > 0.5 && remain > 0) {
    ctx.fillStyle = COLORS.warn;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, theta, theta + remain * Math.PI / 180);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    // 라벨
    const midA = theta + (remain * Math.PI / 180) / 2;
    const lx = cx + Math.cos(midA) * r * 0.55;
    const ly = cy + Math.sin(midA) * r * 0.55;
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 11px 'D2Coding', monospace";
    ctx.fillText(`빈틈 ${remain.toFixed(1)}°`, lx, ly);
  }

  // 중심점
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, 2 * Math.PI);
  ctx.fill();
}

// ======================== 메인 렌더 ========================

function renderAll() {
  const pRect = fitCanvas(patternCanvas, pCtx);
  const vRect = fitCanvas(vertexCanvas, vCtx);
  clear(pCtx, pRect.width, pRect.height, COLORS.paper);
  drawGridAxes(pCtx, pRect.width, pRect.height);

  if (mode === 0) renderTriangles(pCtx, pRect.width, pRect.height);
  else if (mode === 1) renderSquares(pCtx, pRect.width, pRect.height);
  else if (mode === 2) renderHexagons(pCtx, pRect.width, pRect.height);
  else if (mode === 3) renderTriHex(pCtx, pRect.width, pRect.height);
  else if (mode === 4) renderSqOct(pCtx, pRect.width, pRect.height);
  else if (mode === 5) renderTryPolygons(pCtx, pRect.width, pRect.height);

  // 한국어 발문 — 패턴별 학습 안내 (좌상단)
  pCtx.save();
  const Q = [
    "정삼각형 6개로 360° = 60°×6 — 평면을 빈틈없이 채운다",
    "정사각형 4개로 360° = 90°×4 — 가장 흔한 타일 패턴",
    "정육각형 3개로 360° = 120°×3 — 벌집 구조",
    "준정 {3.6.3.6}: 60°+120°+60°+120° = 360° — 두 종류 혼합",
    "준정 {4.8.8}: 90°+135°+135° = 360° — 트럭 타일",
    "정n각형 단일: (n−2)·180°/n 가 360°를 정확히 나눠야 가능",
  ];
  const qText = Q[mode] || "";
  pCtx.font = "bold 12px 'D2Coding', monospace";
  const tw = pCtx.measureText(qText).width;
  pCtx.fillStyle = "rgba(26,26,26,0.85)";
  pCtx.fillRect(8, 8, Math.min(pRect.width - 16, tw + 18), 24);
  pCtx.fillStyle = COLORS.paper;
  pCtx.textAlign = "left";
  pCtx.textBaseline = "middle";
  pCtx.fillText(qText, 17, 20);
  pCtx.restore();

  renderVertexClose(vCtx, vRect.width, vRect.height);
  updateStatusAndKaTeX();
}

function loop() {
  if (dirty) {
    renderAll();
    dirty = false;
  }
  requestAnimationFrame(loop);
}
function markDirty() { dirty = true; }

// ======================== 상태 / 수식 갱신 ========================

function buildSumExpr(verts) {
  // verts: [n1, n2, ...]. 같은 값을 묶음.
  const counts = new Map();
  for (const n of verts) counts.set(n, (counts.get(n) || 0) + 1);
  const parts = [];
  let totalDeg = 0;
  for (const [n, c] of counts) {
    const a = (n - 2) * 180 / n;
    totalDeg += a * c;
    if (c === 1) parts.push(`${a.toFixed(0)}^{\\circ}`);
    else parts.push(`${a.toFixed(0)}^{\\circ} \\times ${c}`);
  }
  return { latex: parts.join(" + ") + ` = ${totalDeg.toFixed(1)}^{\\circ}`, total: totalDeg };
}

function updateStatusAndKaTeX() {
  const p = PATTERNS[mode];
  patternName.textContent = p.vf;
  statusPill.textContent = p.name;

  let verts, total;
  if (mode === 5) {
    const ang = (tryN - 2) * 180 / tryN;
    const k = Math.floor(360 / ang);
    verts = new Array(k).fill(tryN);
    total = ang * k;
  } else {
    verts = p.verts;
    total = verts.reduce((s, n) => s + (n - 2) * 180 / n, 0);
  }

  const expr = buildSumExpr(verts);
  if (window.katex) {
    katex.render(expr.latex, sumEq, { displayMode: false, throwOnError: false });
  } else {
    sumEq.textContent = expr.latex;
  }

  if (Math.abs(total - 360) < 0.5) {
    verdictPill.textContent = "평면 채움 OK";
    verdictPill.className = "pill";
  } else if (total > 360) {
    verdictPill.textContent = `겹침 ($${(total - 360).toFixed(1)}°$ 초과)`;
    verdictPill.className = "pill fail";
  } else {
    verdictPill.textContent = `빈틈 ($${(360 - total).toFixed(1)}°$)`;
    verdictPill.className = "pill warn";
  }

  if (window.katex) {
    katex.render("\\text{한 내각} = \\frac{(n-2) \\cdot 180^{\\circ}}{n}",
      document.getElementById("formulaInterior"), { displayMode: true, throwOnError: false });
    katex.render("\\frac{(n-2) \\cdot 180^{\\circ}}{n} \\cdot k = 360^{\\circ}",
      document.getElementById("formulaSingle"), { displayMode: true, throwOnError: false });
    katex.render("\\sum_{i=1}^{m}\\!\\left(180^{\\circ} - \\tfrac{360^{\\circ}}{n_i}\\right) = 360^{\\circ}",
      document.getElementById("formulaMixed"), { displayMode: true, throwOnError: false });
  }

  if (mode === 5 && window.katex) {
    const ang = (tryN - 2) * 180 / tryN;
    const k = Math.floor(360 / ang);
    const remain = 360 - ang * k;
    const ratio = 360 / ang; // 정수면 가능
    const okFrac = (Math.abs(remain) < 0.001);
    // 360/내각 의 분수 표현 (정밀)
    // 내각 = (n-2)·180/n. 360/((n-2)·180/n) = 360n / ((n-2)·180) = 2n / (n-2)
    const num = 2 * tryN;
    const den = tryN - 2;
    const g = (function gcd(a,b){return b===0?a:gcd(b,a%b);})(num, den);
    const sn = num / g, sd = den / g;
    let tex;
    if (okFrac) {
      tex = `\\dfrac{(${tryN}-2)\\cdot 180^{\\circ}}{${tryN}} = ${ang.toFixed(2)}^{\\circ}, \\;\\; \\dfrac{360^{\\circ}}{${ang.toFixed(2)}^{\\circ}} = \\dfrac{2 \\cdot ${tryN}}{${tryN}-2} = ${sn}${sd===1?'':'/'+sd} \\;\\Rightarrow\\; \\text{가능}`;
    } else {
      tex = `\\dfrac{(${tryN}-2)\\cdot 180^{\\circ}}{${tryN}} = ${ang.toFixed(2)}^{\\circ}, \\;\\; \\dfrac{360^{\\circ}}{${ang.toFixed(2)}^{\\circ}} = \\dfrac{2 \\cdot ${tryN}}{${tryN}-2} = \\dfrac{${sn}}{${sd}} \\;(\\text{정수 아님}) \\Rightarrow \\text{불가능}`;
    }
    katex.render(tex, tryFormula, { displayMode: false, throwOnError: false });

    // 불가능 이유 텍스트 박스 (KaTeX 박스 아래)
    const reasonEl = document.getElementById("tryReason");
    if (reasonEl) {
      if (okFrac) {
        reasonEl.innerHTML = `<span style="color:#6B7E4E;font-weight:700;">가능</span>: 내각 ${ang.toFixed(2)}°, 360÷${ang.toFixed(2)} = ${sn}${sd===1?'':'/'+sd} (정수) → 한 꼭짓점에 ${k}개를 정확히 모음.`;
      } else {
        reasonEl.innerHTML = `<span style="color:#C75D2C;font-weight:700;">불가능</span>: 내각 ${ang.toFixed(2)}°, 360÷${ang.toFixed(2)} = ${sn}/${sd} (정수 아님) → 한 꼭짓점에 ${k}개를 모으면 ${(ang*k).toFixed(2)}° (잔여 ${remain.toFixed(2)}°).`;
      }
    }
  }
}

// ======================== 이벤트 ========================

function setMode(next) {
  if (next < 0 || next >= PATTERNS.length) return;
  mode = next;
  tabs.forEach((t, i) => t.classList.toggle("active", i === next));
  // F7: tryPanel은 항상 보이도록 한다 (n 슬라이더가 어느 모드에서나 즉시 mode 5로 진입시키는 진입점).
  tryPanel.style.display = "";
  markDirty();
  saveState();
}

tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => setMode(i));
});

nSlider.addEventListener("input", () => {
  tryN = parseInt(nSlider.value, 10);
  nVal.textContent = String(tryN);
  if (mode !== 5) setMode(5);
  markDirty();
  saveState();
});

[toggleFill, toggleGrid, toggleEscher].forEach((el) => {
  el.addEventListener("change", () => { markDirty(); saveState(); });
});

btnReset.addEventListener("click", () => {
  setMode(0);
  tryN = 5;
  nSlider.value = "5";
  nVal.textContent = "5";
  toggleFill.checked = true;
  toggleGrid.checked = false;
  toggleEscher.checked = false;
  markDirty();
  saveState();
});

btnHelp.addEventListener("click", () => {
  if (window.tame && window.tame?.dialog) {
    window.tame?.dialog.alert({
      title: "키보드 단축키",
      message: "1~5: 패턴 / 6: 시도 모드 / ←,→: n ±1 / G: 격자 / C: 색 / R: 리셋"
    });
  }
});

window.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) {
    if (e.target.type !== "range") return;
  }
  const k = e.key;
  if (k >= "1" && k <= "5") { e.preventDefault(); setMode(parseInt(k, 10) - 1); }
  else if (k === "6") { e.preventDefault(); setMode(5); }
  else if (k === "ArrowLeft") {
    e.preventDefault();
    if (mode !== 5) setMode(5);
    tryN = Math.max(3, tryN - 1);
    nSlider.value = String(tryN);
    nVal.textContent = String(tryN);
    markDirty(); saveState();
  } else if (k === "ArrowRight") {
    e.preventDefault();
    if (mode !== 5) setMode(5);
    tryN = Math.min(12, tryN + 1);
    nSlider.value = String(tryN);
    nVal.textContent = String(tryN);
    markDirty(); saveState();
  } else if (k === "g" || k === "G") {
    toggleGrid.checked = !toggleGrid.checked;
    markDirty(); saveState();
  } else if (k === "c" || k === "C") {
    toggleFill.checked = !toggleFill.checked;
    markDirty(); saveState();
  } else if (k === "r" || k === "R") {
    btnReset.click();
  }
});

window.addEventListener("resize", markDirty);

// F7:layout-settle — file:// 환경에서 초기 layout 0-size 또는 KaTeX defer 적재 후 재렌더 보장
if (typeof ResizeObserver !== "undefined") {
  const ro = new ResizeObserver(() => markDirty());
  ro.observe(patternCanvas);
  ro.observe(vertexCanvas);
}
setTimeout(markDirty, 60);
setTimeout(markDirty, 220);
setTimeout(markDirty, 600);

// ======================== 영속화 ========================

let saveTimer = null;
async function saveState() {
  if (!window.tame?.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame?.storage.set("state", {
        mode, tryN,
        fill: toggleFill.checked,
        grid: toggleGrid.checked,
        escher: toggleEscher.checked,
      });
    } catch (e) { /* ignore */ }
  }, 200);
}

if (window.tame?.events) {
  window.tame?.events.on("activate", async () => {
    try {
      window.tame?.log && window.tame?.log.info && window.tame?.log.info("activated", { id: window.tame?.app && window.tame?.app.id });
    } catch (e) { /* ignore */ }
    try {
      const s = await window.tame?.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.mode === "number" && s.mode >= 0 && s.mode < PATTERNS.length) mode = s.mode;
        if (typeof s.tryN === "number" && s.tryN >= 3 && s.tryN <= 12) tryN = s.tryN;
        if (typeof s.fill === "boolean") toggleFill.checked = s.fill;
        if (typeof s.grid === "boolean") toggleGrid.checked = s.grid;
        if (typeof s.escher === "boolean") toggleEscher.checked = s.escher;
        nSlider.value = String(tryN);
        nVal.textContent = String(tryN);
        tabs.forEach((t, i) => t.classList.toggle("active", i === mode));
        tryPanel.style.display = (mode === 5) ? "" : "none";
      }
    } catch (e) { /* ignore */ }
    markDirty();
  });
}

// 초기 렌더 — KaTeX가 defer라 DOMContentLoaded 후
window.addEventListener("DOMContentLoaded", markDirty);
loop();
markDirty();
