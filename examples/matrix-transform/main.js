// 행렬 변환 — Tier 1 .eduapp (Archetype D 모노 그리드)
// 공통수학1 / 행렬 / 행렬과 일차변환
// 모드 1: 단일 행렬 A — a, b, c, d 슬라이더 + 6개 프리셋
// 모드 2: 합성 — A, B 두 행렬 입력 → BA, AB 동시 시각화 (비가환성)

// === 색상 (Archetype D) ===
const COLORS = {
  paper: "#FCF8EB",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.22)",
  gridWarp: "rgba(184, 90, 44, 0.32)",
  axis: "#3D2F1E",
  orig: "#7A6A52",
  origFill: "rgba(122, 106, 82, 0.10)",
  xform: "#B85A2C",
  xformFill: "rgba(184, 90, 44, 0.18)",
  xformA: "#1F4870",
  xformAFill: "rgba(31, 72, 112, 0.18)",
  xformB: "#8C2C5C",
  xformBFill: "rgba(140, 44, 92, 0.18)",
  e1: "#B85A2C",
  e2: "#6B7E4E",
  hot: "#C75D2C",
  flip: "#C75D2C",
  singular: "#8C2C5C",
};

// === 좌표계 ===
const VIEW = { xMin: -6, xMax: 6, yMin: -4.2, yMax: 4.2 };

// === DOM ===
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const modeTabs = document.getElementById("modeTabs");
const panelSingle = document.getElementById("panel-single");
const panelCompose = document.getElementById("panel-compose");

// 단일 모드
const aIn = document.getElementById("a");
const bIn = document.getElementById("b");
const cIn = document.getElementById("c");
const dIn = document.getElementById("d");
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const cSlider = document.getElementById("cSlider");
const dSlider = document.getElementById("dSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const dVal = document.getElementById("dVal");

// 프리셋
const presetButtons = document.querySelectorAll("[data-preset]");
const presetParamRow = document.getElementById("presetParamRow");
const paramSlider = document.getElementById("paramSlider");
const paramLabel = document.getElementById("paramLabel");
const paramVal = document.getElementById("paramVal");

// 합성 모드
const A11In = document.getElementById("A11");
const A12In = document.getElementById("A12");
const A21In = document.getElementById("A21");
const A22In = document.getElementById("A22");
const B11In = document.getElementById("B11");
const B12In = document.getElementById("B12");
const B21In = document.getElementById("B21");
const B22In = document.getElementById("B22");
const composeReset = document.getElementById("composeReset");

// 표시 옵션
const showOrigCb = document.getElementById("showOrig");
const showBasisCb = document.getElementById("showBasis");
const showWarpGridCb = document.getElementById("showWarpGrid");
const showHouseCb = document.getElementById("showHouse");

const resetBtn = document.getElementById("resetBtn");

// 상태 표시
const statusEq = document.getElementById("status-eq");
const statusExtra = document.getElementById("status-extra");
const statusExtraLabel = document.getElementById("status-extra-label");
const detBadge = document.getElementById("detBadge");
const lgOrig = document.getElementById("lg-orig");
const lgXform = document.getElementById("lg-xform");
const lgAB = document.getElementById("lg-ab");
const lgBA = document.getElementById("lg-ba");

// === 상태 ===
const DEFAULTS = {
  mode: "single",
  a: 1.2, b: 0.4, c: -0.3, d: 1.0,
  preset: null,
  presetParam: 30, // 회전각·확대k·전단s 등
  A: [[0, -1], [1, 0]],   // 회전 90°
  B: [[1, 0], [0, -1]],   // x축 반사
  showOrig: true,
  showBasis: true,
  showWarpGrid: true,
  showHouse: false,
};

const state = {
  mode: DEFAULTS.mode,
  a: DEFAULTS.a, b: DEFAULTS.b, c: DEFAULTS.c, d: DEFAULTS.d,
  preset: DEFAULTS.preset,
  presetParam: DEFAULTS.presetParam,
  A: DEFAULTS.A.map((r) => [...r]),
  B: DEFAULTS.B.map((r) => [...r]),
  showOrig: DEFAULTS.showOrig,
  showBasis: DEFAULTS.showBasis,
  showWarpGrid: DEFAULTS.showWarpGrid,
  showHouse: DEFAULTS.showHouse,
  // 합성 모드 — BA/AB 한 번에 하나씩 토글
  composeShow: "both",       // "BA" | "AB" | "both"
  // 특이행렬 붕괴 애니메이션 timer (0~1)
  collapseTimer: 0,
  prevDetSign: 1,
};

// === 격자 OffscreenCanvas 캐시 ===
let gridCache = {
  canvas: null,
  ctx: null,
  M: null,        // 직전 행렬
  color: null,
  cw: 0,
  ch: 0,
};

function getGridCache(M, color) {
  // 동일 M·색상·크기면 재사용
  const key = JSON.stringify(M) + "|" + color + "|" + cw + "|" + ch;
  if (gridCache.key === key) return gridCache.canvas;

  // 캐시 갱신
  const off = (typeof OffscreenCanvas !== "undefined")
    ? new OffscreenCanvas(Math.max(1, cw), Math.max(1, ch))
    : Object.assign(document.createElement("canvas"), { width: Math.max(1, cw), height: Math.max(1, ch) });
  const octx = off.getContext("2d");
  octx.strokeStyle = color;
  octx.lineWidth = 1;
  octx.beginPath();
  for (let k = Math.ceil(VIEW.xMin); k <= VIEW.xMax; k++) {
    const p1 = matVec(M, [k, VIEW.yMin]);
    const p2 = matVec(M, [k, VIEW.yMax]);
    octx.moveTo(fromX(p1[0]), fromY(p1[1]));
    octx.lineTo(fromX(p2[0]), fromY(p2[1]));
  }
  for (let k = Math.ceil(VIEW.yMin); k <= VIEW.yMax; k++) {
    const p1 = matVec(M, [VIEW.xMin, k]);
    const p2 = matVec(M, [VIEW.xMax, k]);
    octx.moveTo(fromX(p1[0]), fromY(p1[1]));
    octx.lineTo(fromX(p2[0]), fromY(p2[1]));
  }
  octx.stroke();
  gridCache = { canvas: off, key };
  return off;
}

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

// === 좌표 변환 (수학 좌표 → 픽셀) ===
// 정사각 단위 보장: y축이 x축과 동일 픽셀 비율을 갖도록
function units() {
  const sx = cw / (VIEW.xMax - VIEW.xMin);
  const sy = ch / (VIEW.yMax - VIEW.yMin);
  return { sx, sy };
}
function fromX(x) {
  return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * cw;
}
function fromY(y) {
  return ch - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * ch;
}

// === 행렬·벡터 연산 ===
function matVec(M, v) {
  return [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
}
function matMul(M, N) {
  return [
    [M[0][0] * N[0][0] + M[0][1] * N[1][0], M[0][0] * N[0][1] + M[0][1] * N[1][1]],
    [M[1][0] * N[0][0] + M[1][1] * N[1][0], M[1][0] * N[0][1] + M[1][1] * N[1][1]],
  ];
}
function det(M) {
  return M[0][0] * M[1][1] - M[0][1] * M[1][0];
}

function currentMatrix() {
  return [[state.a, state.b], [state.c, state.d]];
}

// === 숫자 포맷 ===
function fmt(n, digits) {
  const d = digits ?? 2;
  let s = n.toFixed(d);
  s = s.replace(/\.?0+$/, "");
  if (s === "-0") s = "0";
  return s;
}

// === 그리기 ===
function drawAxes() {
  // 배경 채움 (격자 위에 살짝 흐리게)
  ctx.fillStyle = "rgba(252, 248, 235, 0.55)";
  ctx.fillRect(0, 0, cw, ch);

  // 단위 격자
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

  // 좌표 라벨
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

  // 축 라벨
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("x", cw - 12, fromY(0) - 6);
  ctx.fillText("y", fromX(0) + 6, 12);
}

// 변환된 격자선 그리기 (M·격자) — OffscreenCanvas 캐시 사용
function drawWarpedGrid(M, color) {
  // 특이행렬 근처면 그리기 비효율적이므로 직접 그리기 (선이 겹쳐서)
  const D = Math.abs(det(M));
  if (D < 0.05) {
    // 특이/근접 — 직접 그리되 짧게
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = Math.ceil(VIEW.xMin); k <= VIEW.xMax; k++) {
      const p1 = matVec(M, [k, VIEW.yMin]);
      const p2 = matVec(M, [k, VIEW.yMax]);
      ctx.moveTo(fromX(p1[0]), fromY(p1[1]));
      ctx.lineTo(fromX(p2[0]), fromY(p2[1]));
    }
    for (let k = Math.ceil(VIEW.yMin); k <= VIEW.yMax; k++) {
      const p1 = matVec(M, [VIEW.xMin, k]);
      const p2 = matVec(M, [VIEW.xMax, k]);
      ctx.moveTo(fromX(p1[0]), fromY(p1[1]));
      ctx.lineTo(fromX(p2[0]), fromY(p2[1]));
    }
    ctx.stroke();
    return;
  }
  const off = getGridCache(M, color);
  if (off) ctx.drawImage(off, 0, 0);
}

// 단위 정사각형 (꼭짓점 시계 반대방향)
const UNIT_SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]];

// 표적 집 도형 (2D)
const HOUSE = [
  [0.2, 0.2], [0.8, 0.2], [0.8, 0.7],
  [0.5, 1.0], [0.2, 0.7],
];

function drawPolygon(verts, M, stroke, fill, lw, dash) {
  if (verts.length === 0) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash(dash);
  if (fill) ctx.fillStyle = fill;
  ctx.beginPath();
  const tv = M ? verts.map((v) => matVec(M, v)) : verts;
  ctx.moveTo(fromX(tv[0][0]), fromY(tv[0][1]));
  for (let i = 1; i < tv.length; i++) {
    ctx.lineTo(fromX(tv[i][0]), fromY(tv[i][1]));
  }
  ctx.closePath();
  if (fill) ctx.fill();
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawArrow(x1, y1, x2, y2, color, lw, label) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(fromX(x1), fromY(y1));
  ctx.lineTo(fromX(x2), fromY(y2));
  ctx.stroke();
  // 화살촉
  const dx = fromX(x2) - fromX(x1);
  const dy = fromY(y2) - fromY(y1);
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ux = dx / len, uy = dy / len;
  const headLen = 9, headW = 5;
  const bx = fromX(x2) - ux * headLen;
  const by = fromY(y2) - uy * headLen;
  ctx.beginPath();
  ctx.moveTo(fromX(x2), fromY(y2));
  ctx.lineTo(bx - uy * headW, by + ux * headW);
  ctx.lineTo(bx + uy * headW, by - ux * headW);
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.font = "11.5px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, fromX(x2) + 6, fromY(y2) - 4);
  }
}

// 특이행렬: 평면이 직선으로 무너지는 모습 강조
function drawSingularCollapse(M) {
  // 영공간이 아닌 행렬 — Ae1 또는 Ae2 가 영벡터일 가능성
  const ae1 = [M[0][0], M[1][0]];
  const ae2 = [M[0][1], M[1][1]];
  const n1 = Math.hypot(ae1[0], ae1[1]);
  const n2 = Math.hypot(ae2[0], ae2[1]);
  let dir = null;
  if (n1 > 1e-6) dir = [ae1[0] / n1, ae1[1] / n1];
  else if (n2 > 1e-6) dir = [ae2[0] / n2, ae2[1] / n2];
  if (!dir) {
    // 영행렬 — 점으로 붕괴 표시
    ctx.fillStyle = COLORS.singular;
    ctx.beginPath();
    ctx.arc(fromX(0), fromY(0), 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.paper;
    ctx.font = "bold 12px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.fillText("0", fromX(0), fromY(0) + 4);
    return;
  }
  // 영공간 방향이 아닌 dir 직선을 강조 — 화면 끝까지 그리기
  const L = Math.max(VIEW.xMax - VIEW.xMin, VIEW.yMax - VIEW.yMin) * 1.4;
  ctx.strokeStyle = COLORS.singular;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  // 펄스 효과
  const tNow = (typeof performance !== "undefined") ? performance.now() : Date.now();
  const pulse = 0.7 + 0.3 * Math.abs(Math.sin(tNow / 350));
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.moveTo(fromX(-dir[0] * L), fromY(-dir[1] * L));
  ctx.lineTo(fromX(dir[0] * L), fromY(dir[1] * L));
  ctx.stroke();
  ctx.globalAlpha = 1;
  // 라벨
  ctx.fillStyle = COLORS.singular;
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("det = 0 (직선으로 붕괴)", fromX(dir[0] * 1.2) + 6, fromY(dir[1] * 1.2) - 6);
  markDirty(); // 펄스 다음 프레임
}

// === 메인 렌더 ===
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  drawAxes();

  if (state.mode === "single") {
    renderSingle();
  } else {
    renderCompose();
  }

  updateTextOutputs();
}

function renderSingle() {
  const M = currentMatrix();
  const D = det(M);
  const isSingular = Math.abs(D) < 1e-3;

  // 1) 변환 격자선
  if (state.showWarpGrid) {
    drawWarpedGrid(M, COLORS.gridWarp);
  }

  // 2) 원본 단위 정사각형 (점선)
  if (state.showOrig) {
    drawPolygon(UNIT_SQUARE, null, COLORS.orig, COLORS.origFill, 1.5, [4, 4]);
    if (state.showHouse) {
      drawPolygon(HOUSE, null, COLORS.orig, COLORS.origFill, 1.2, [3, 3]);
    }
  }

  // 3) 변환된 단위 정사각형
  drawPolygon(UNIT_SQUARE, M, COLORS.xform, COLORS.xformFill, 2.4, null);
  if (state.showHouse) {
    drawPolygon(HOUSE, M, COLORS.xform, COLORS.xformFill, 1.8, null);
  }

  // 4) 특이행렬 시 직선 붕괴 강조 (det = 0)
  if (isSingular) {
    drawSingularCollapse(M);
  }

  // 4) 기저벡터 화살표
  if (state.showBasis) {
    // 원본 e1, e2
    if (state.showOrig) {
      drawArrow(0, 0, 1, 0, COLORS.muted, 1.5, "e₁");
      drawArrow(0, 0, 0, 1, COLORS.muted, 1.5, "e₂");
    }
    // 변환된 A·e1, A·e2 (행렬의 1열, 2열)
    const ae1 = [M[0][0], M[1][0]];
    const ae2 = [M[0][1], M[1][1]];
    drawArrow(0, 0, ae1[0], ae1[1], COLORS.e1, 2.4, `Ae₁=(${fmt(ae1[0], 2)}, ${fmt(ae1[1], 2)})`);
    drawArrow(0, 0, ae2[0], ae2[1], COLORS.e2, 2.4, `Ae₂=(${fmt(ae2[0], 2)}, ${fmt(ae2[1], 2)})`);
  }
}

function renderCompose() {
  const A = state.A;
  const B = state.B;
  const BA = matMul(B, A); // 합성: 먼저 A, 그다음 B  →  (BA)v = B(Av)
  const AB = matMul(A, B); // 먼저 B, 그다음 A

  const showBA = state.composeShow === "BA" || state.composeShow === "both";
  const showAB = state.composeShow === "AB" || state.composeShow === "both";

  // 변환된 격자
  if (state.showWarpGrid) {
    ctx.globalAlpha = 0.5;
    if (showBA) drawWarpedGrid(BA, "rgba(31, 72, 112, 0.32)");
    if (showAB) drawWarpedGrid(AB, "rgba(140, 44, 92, 0.32)");
    ctx.globalAlpha = 1;
  }

  // 원본
  if (state.showOrig) {
    drawPolygon(UNIT_SQUARE, null, COLORS.orig, COLORS.origFill, 1.5, [4, 4]);
    if (state.showHouse) {
      drawPolygon(HOUSE, null, COLORS.orig, COLORS.origFill, 1.2, [3, 3]);
    }
  }

  // BA (파랑)
  if (showBA) drawPolygon(UNIT_SQUARE, BA, COLORS.xformA, COLORS.xformAFill, 2.4, null);
  // AB (자홍)
  if (showAB) drawPolygon(UNIT_SQUARE, AB, COLORS.xformB, COLORS.xformBFill, 2.4, [6, 4]);

  if (state.showHouse) {
    if (showBA) drawPolygon(HOUSE, BA, COLORS.xformA, COLORS.xformAFill, 1.8, null);
    if (showAB) drawPolygon(HOUSE, AB, COLORS.xformB, COLORS.xformBFill, 1.4, [4, 3]);
  }

  if (state.showBasis) {
    if (showBA) {
      drawArrow(0, 0, BA[0][0], BA[1][0], COLORS.xformA, 2.2, `BA·e₁`);
      drawArrow(0, 0, BA[0][1], BA[1][1], COLORS.xformA, 2.2, `BA·e₂`);
    }
    if (showAB) {
      drawArrow(0, 0, AB[0][0], AB[1][0], COLORS.xformB, 2.2, `AB·e₁`);
      drawArrow(0, 0, AB[0][1], AB[1][1], COLORS.xformB, 2.2, `AB·e₂`);
    }
  }
}

// === 텍스트 / KaTeX ===
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) { katexReady = true; clearInterval(t); cb(); }
  }, 30);
}

function matrixTex(M) {
  return `\\begin{pmatrix} ${fmt(M[0][0], 2)} & ${fmt(M[0][1], 2)} \\\\ ${fmt(M[1][0], 2)} & ${fmt(M[1][1], 2)} \\end{pmatrix}`;
}

function updateTextOutputs() {
  // 슬라이더 라벨
  aVal.textContent = fmt(state.a, 2);
  bVal.textContent = fmt(state.b, 2);
  cVal.textContent = fmt(state.c, 2);
  dVal.textContent = fmt(state.d, 2);

  // 입력 박스
  aIn.value = fmt(state.a, 2);
  bIn.value = fmt(state.b, 2);
  cIn.value = fmt(state.c, 2);
  dIn.value = fmt(state.d, 2);

  // 합성 모드 입력
  if (state.mode === "compose") {
    A11In.value = fmt(state.A[0][0], 2);
    A12In.value = fmt(state.A[0][1], 2);
    A21In.value = fmt(state.A[1][0], 2);
    A22In.value = fmt(state.A[1][1], 2);
    B11In.value = fmt(state.B[0][0], 2);
    B12In.value = fmt(state.B[0][1], 2);
    B21In.value = fmt(state.B[1][0], 2);
    B22In.value = fmt(state.B[1][1], 2);
  }

  // 프리셋 active
  presetButtons.forEach((b) => {
    b.classList.toggle("active", b.dataset.preset === state.preset);
  });

  // 옵션 체크박스
  showOrigCb.checked = state.showOrig;
  showBasisCb.checked = state.showBasis;
  showWarpGridCb.checked = state.showWarpGrid;
  showHouseCb.checked = state.showHouse;

  // 범례 표시
  const single = state.mode === "single";
  lgXform.style.display = single ? "" : "none";
  lgAB.style.display = single ? "none" : "";
  lgBA.style.display = single ? "none" : "";

  // 행렬식 배지
  if (state.mode === "single") {
    const D = det(currentMatrix());
    const absD = Math.abs(D);
    if (absD < 1e-6) {
      detBadge.textContent = `$\\det A = 0$  (특이행렬: 평면이 직선·점으로 찌그러짐)`;
      detBadge.className = "det-badge singular";
    } else if (D < 0) {
      detBadge.textContent = `$\\det A = ${fmt(D, 3)}$  (음수: 방향 반전, $|\\text{면적}|=${fmt(absD, 3)}$)`;
      detBadge.className = "det-badge flipped";
    } else {
      detBadge.textContent = `$\\det A = ${fmt(D, 3)}$  (단위정사각형 $\\to$ 면적 ${fmt(absD, 3)})`;
      detBadge.className = "det-badge";
    }
  } else {
    const dBA = det(matMul(state.B, state.A));
    const dAB = det(matMul(state.A, state.B));
    detBadge.textContent = `$\\det(BA) = ${fmt(dBA, 3)}$  ·  $\\det(AB) = ${fmt(dAB, 3)}$`;
    detBadge.className = "det-badge";
  }

  if (!katexReady) return;
  renderStatusFormulas();
}

function renderStatusFormulas() {
  if (state.mode === "single") {
    const M = currentMatrix();
    katex.render(`A = ${matrixTex(M)}`, statusEq, { throwOnError: false });
    statusExtraLabel.textContent = "행렬식";
    katex.render(
      `\\det A = ad - bc = (${fmt(state.a, 2)})(${fmt(state.d, 2)}) - (${fmt(state.b, 2)})(${fmt(state.c, 2)}) = ${fmt(det(M), 3)}`,
      statusExtra, { throwOnError: false }
    );
  } else {
    const A = state.A, B = state.B;
    const BA = matMul(B, A);
    const AB = matMul(A, B);
    katex.render(`BA = ${matrixTex(BA)}`, statusEq, { throwOnError: false });
    statusExtraLabel.textContent = "AB";
    katex.render(`AB = ${matrixTex(AB)}`, statusExtra, { throwOnError: false });
  }
}

// === 모드 전환 ===
function setMode(mode) {
  state.mode = mode;
  modeTabs.querySelectorAll(".mode-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  panelSingle.classList.toggle("hidden", mode !== "single");
  panelCompose.classList.toggle("hidden", mode !== "compose");
  markDirty();
}

modeTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-tab");
  if (!btn) return;
  setMode(btn.dataset.mode);
  saveStateDebounced();
});

// === 슬라이더 / 입력 동기화 (단일) ===
function syncSlidersFromState() {
  aSlider.value = clamp(state.a, -3, 3);
  bSlider.value = clamp(state.b, -3, 3);
  cSlider.value = clamp(state.c, -3, 3);
  dSlider.value = clamp(state.d, -3, 3);
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

[aSlider, bSlider, cSlider, dSlider].forEach((el, i) => {
  el.addEventListener("input", () => {
    const v = parseFloat(el.value);
    if (i === 0) state.a = v;
    else if (i === 1) state.b = v;
    else if (i === 2) state.c = v;
    else state.d = v;
    state.preset = null;
    presetParamRow.style.display = "none";
    markDirty();
    saveStateDebounced();
  });
});

[aIn, bIn, cIn, dIn].forEach((el, i) => {
  el.addEventListener("change", () => {
    const v = parseFloat(el.value);
    if (Number.isNaN(v)) return;
    if (i === 0) state.a = v;
    else if (i === 1) state.b = v;
    else if (i === 2) state.c = v;
    else state.d = v;
    state.preset = null;
    presetParamRow.style.display = "none";
    syncSlidersFromState();
    markDirty();
    saveStateDebounced();
  });
});

// === 프리셋 ===
function applyPreset(name) {
  state.preset = name;
  if (name === "identity") {
    state.a = 1; state.b = 0; state.c = 0; state.d = 1;
    presetParamRow.style.display = "none";
  } else if (name === "rotate") {
    paramLabel.innerHTML = `θ <span class="desc">회전각도</span>`;
    paramSlider.min = 0; paramSlider.max = 360; paramSlider.step = 1;
    paramSlider.value = state.presetParam || 30;
    presetParamRow.style.display = "";
    applyPresetParam();
    return;
  } else if (name === "scale") {
    paramLabel.innerHTML = `k <span class="desc">확대계수</span>`;
    paramSlider.min = -3; paramSlider.max = 3; paramSlider.step = 0.1;
    paramSlider.value = 1.5;
    presetParamRow.style.display = "";
    applyPresetParam();
    return;
  } else if (name === "reflectX") {
    state.a = 1; state.b = 0; state.c = 0; state.d = -1;
    presetParamRow.style.display = "none";
  } else if (name === "shear") {
    paramLabel.innerHTML = `s <span class="desc">전단계수</span>`;
    paramSlider.min = -3; paramSlider.max = 3; paramSlider.step = 0.05;
    paramSlider.value = 1;
    presetParamRow.style.display = "";
    applyPresetParam();
    return;
  } else if (name === "singular") {
    // 특이행렬: 두 열이 평행 (det=0)
    state.a = 1; state.b = 2; state.c = 0.5; state.d = 1;
    presetParamRow.style.display = "none";
  }
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}

function applyPresetParam() {
  const v = parseFloat(paramSlider.value);
  state.presetParam = v;
  if (state.preset === "rotate") {
    const t = (v * Math.PI) / 180;
    state.a = Math.cos(t); state.b = -Math.sin(t);
    state.c = Math.sin(t); state.d = Math.cos(t);
    paramVal.textContent = `${fmt(v, 0)}°`;
  } else if (state.preset === "scale") {
    state.a = v; state.b = 0; state.c = 0; state.d = v;
    paramVal.textContent = fmt(v, 2);
  } else if (state.preset === "shear") {
    state.a = 1; state.b = v; state.c = 0; state.d = 1;
    paramVal.textContent = fmt(v, 2);
  }
  syncSlidersFromState();
  markDirty();
  saveStateDebounced();
}

presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
});
paramSlider.addEventListener("input", applyPresetParam);

// === 합성 모드 입력 ===
function bindComposeInputs(inputs, target) {
  inputs.forEach((el, i) => {
    const r = Math.floor(i / 2), c = i % 2;
    el.addEventListener("change", () => {
      const v = parseFloat(el.value);
      if (Number.isNaN(v)) return;
      target[r][c] = v;
      markDirty();
      saveStateDebounced();
    });
  });
}
bindComposeInputs([A11In, A12In, A21In, A22In], state.A);
bindComposeInputs([B11In, B12In, B21In, B22In], state.B);

composeReset.addEventListener("click", () => {
  state.A = [[0, -1], [1, 0]];
  state.B = [[1, 0], [0, -1]];
  markDirty();
  saveStateDebounced();
});

// 합성 모드: BA / AB / both 토글
const composeShowRow = document.getElementById("composeShowRow");
if (composeShowRow) {
  composeShowRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".compose-show-btn");
    if (!btn) return;
    state.composeShow = btn.dataset.show;
    composeShowRow.querySelectorAll(".compose-show-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.show === state.composeShow);
    });
    markDirty();
    saveStateDebounced();
  });
  // 초기 active 표시
  composeShowRow.querySelectorAll(".compose-show-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.show === state.composeShow);
  });
}

// === 표시 옵션 ===
showOrigCb.addEventListener("change", () => {
  state.showOrig = showOrigCb.checked; markDirty(); saveStateDebounced();
});
showBasisCb.addEventListener("change", () => {
  state.showBasis = showBasisCb.checked; markDirty(); saveStateDebounced();
});
showWarpGridCb.addEventListener("change", () => {
  state.showWarpGrid = showWarpGridCb.checked; markDirty(); saveStateDebounced();
});
showHouseCb.addEventListener("change", () => {
  state.showHouse = showHouseCb.checked; markDirty(); saveStateDebounced();
});

// === 리셋 ===
resetBtn.addEventListener("click", reset);

function reset() {
  state.mode = DEFAULTS.mode;
  state.a = DEFAULTS.a; state.b = DEFAULTS.b;
  state.c = DEFAULTS.c; state.d = DEFAULTS.d;
  state.preset = DEFAULTS.preset;
  state.presetParam = DEFAULTS.presetParam;
  state.A = DEFAULTS.A.map((r) => [...r]);
  state.B = DEFAULTS.B.map((r) => [...r]);
  state.showOrig = DEFAULTS.showOrig;
  state.showBasis = DEFAULTS.showBasis;
  state.showWarpGrid = DEFAULTS.showWarpGrid;
  state.showHouse = DEFAULTS.showHouse;
  presetParamRow.style.display = "none";
  syncSlidersFromState();
  setMode(DEFAULTS.mode);
  markDirty();
  saveStateDebounced();
}

// === 키보드 ===
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  const big = e.shiftKey;
  const step = big ? 0.5 : 0.05;

  if (e.key === "1") { applyPreset("identity"); return; }
  if (e.key === "2") { applyPreset("rotate"); return; }
  if (e.key === "3") { applyPreset("scale"); return; }
  if (e.key === "4") { applyPreset("reflectX"); return; }
  if (e.key === "5") { applyPreset("shear"); return; }
  if (e.key === "6") { applyPreset("singular"); return; }
  if (e.key === "r" || e.key === "R") { reset(); return; }
  if (e.key === "c" || e.key === "C") {
    setMode(state.mode === "single" ? "compose" : "single");
    saveStateDebounced();
    return;
  }

  if (state.mode !== "single") return;

  let changed = false;
  if (e.key === "ArrowLeft") { state.a = clamp(state.a - step, -3, 3); changed = true; }
  else if (e.key === "ArrowRight") { state.a = clamp(state.a + step, -3, 3); changed = true; }
  else if (e.key === "ArrowDown") { state.d = clamp(state.d - step, -3, 3); changed = true; }
  else if (e.key === "ArrowUp") { state.d = clamp(state.d + step, -3, 3); changed = true; }

  if (changed) {
    e.preventDefault();
    state.preset = null;
    presetParamRow.style.display = "none";
    syncSlidersFromState();
    markDirty();
    saveStateDebounced();
  }
});

// === resize ===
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
      a: state.a, b: state.b, c: state.c, d: state.d,
      preset: state.preset,
      presetParam: state.presetParam,
      A: state.A, B: state.B,
      showOrig: state.showOrig,
      showBasis: state.showBasis,
      showWarpGrid: state.showWarpGrid,
      showHouse: state.showHouse,
    });
  }, 200);
}

if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') {
  try {
    window.tame.events.on("activate", async () => {
      try { if (window.tame?.log?.info && window.tame?.app?.id) window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
      try {
        const s = await window.tame.storage.get("state");
        if (s && typeof s === "object") {
          if (typeof s.mode === "string") state.mode = s.mode;
          if (typeof s.a === "number") state.a = s.a;
          if (typeof s.b === "number") state.b = s.b;
          if (typeof s.c === "number") state.c = s.c;
          if (typeof s.d === "number") state.d = s.d;
          if (typeof s.preset === "string" || s.preset === null) state.preset = s.preset;
          if (typeof s.presetParam === "number") state.presetParam = s.presetParam;
          if (Array.isArray(s.A) && s.A.length === 2) state.A = s.A.map((r) => [...r]);
          if (Array.isArray(s.B) && s.B.length === 2) state.B = s.B.map((r) => [...r]);
          if (typeof s.showOrig === "boolean") state.showOrig = s.showOrig;
          if (typeof s.showBasis === "boolean") state.showBasis = s.showBasis;
          if (typeof s.showWarpGrid === "boolean") state.showWarpGrid = s.showWarpGrid;
          if (typeof s.showHouse === "boolean") state.showHouse = s.showHouse;
        }
      } catch (_) { /* ignore */ }
      syncSlidersFromState();
      setMode(state.mode);
      markDirty();
    });
  } catch (e) { /* SDK absent */ }
}

// === 부트 ===
syncSlidersFromState();
setMode(state.mode);
loop();

whenKatex(() => { markDirty(); });

// === Resize: ensure redraw on container changes ===
(function () {
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(() => { try { if (typeof markDirty === 'function') markDirty(); } catch (_) {} });
      ['stage','controls','board','canvasWrap'].forEach(id => { const el = document.getElementById(id); if (el) ro.observe(el); });
      const cv = document.querySelector('canvas'); if (cv && cv.parentElement) ro.observe(cv.parentElement);
    } catch (_) {}
  }
})();
