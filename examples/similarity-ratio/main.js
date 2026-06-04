// 도형의 닮음 — 닮음비, 넓이비, 부피비 — Tier 1 .eduapp
// 중2 도형의 닮음
// 닮음비 k → 둘레비 k, 넓이비 k², 부피비 k³
// 학생 오개념: "k=1.5면 넓이도 1.5배"를 격자/큐브로 분쇄

const COLORS = {
  bg: "#F5EFE0",
  surface: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",

  orig: "#6B7E4E",
  origFill: "rgba(107, 126, 78, 0.32)",
  origGrid: "rgba(107, 126, 78, 0.55)",
  similar: "#C75D2C",
  similarFill: "rgba(199, 93, 44, 0.28)",
  similarGrid: "rgba(199, 93, 44, 0.55)",

  perim: "#6B4F2E",
  area: "#D4A35C",
  vol: "#A57F4C",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const shapeSeg = document.getElementById("shapeSeg");
const kSlider = document.getElementById("k");
const kVal = document.getElementById("kVal");
const modeGroup = document.getElementById("modeGroup");
const tOverlay = document.getElementById("tOverlay");
const tGrid = document.getElementById("tGrid");
const tBars = document.getElementById("tBars");
const resetBtn = document.getElementById("resetBtn");
const formulaMain = document.getElementById("formula-main");
const modeVolumeLabel = document.getElementById("modeVolumeLabel");

const vPerim = document.getElementById("vPerim");
const vArea = document.getElementById("vArea");
const vVol = document.getElementById("vVol");
const eqPerim = document.getElementById("eqPerim");
const eqArea = document.getElementById("eqArea");
const eqVol = document.getElementById("eqVol");

const STATE_KEY = "state";
const DEFAULTS = {
  shape: "rect",
  k: 1.5,
  mode: "area",
  overlay: false,
  grid: true,
  bars: true,
};

const state = {
  shape: DEFAULTS.shape,
  k: DEFAULTS.k,
  mode: DEFAULTS.mode,
  overlay: DEFAULTS.overlay,
  grid: DEFAULTS.grid,
  bars: DEFAULTS.bars,
};

const SHAPES = ["rect", "triangle", "cuboid"];
const MODES = ["perimeter", "area", "volume"];

// 기본 도형의 단위 크기 (격자 단위)
// 원본의 변 길이 = base, 닮음꼴 = base * k
const BASE = {
  rect: { w: 2, h: 2 },          // 사각형: 2×2
  triangle: { b: 3, h: 2 },       // 삼각형: 밑 3, 높이 2 (정수 격자 친화)
  cuboid: { w: 2, h: 2, d: 2 },   // 정육면체 2×2×2 (단순화)
};

let cw = 0, ch = 0;
let dirty = true;
function markDirty() { dirty = true; }

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width;
  ch = rect.height;
}

function fmt(n, d = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(d);
}

// ---------- 측정 함수 ----------
function metrics(shape, k) {
  const m = { perimOrig: 0, perimSim: 0, areaOrig: 0, areaSim: 0, volOrig: 0, volSim: 0 };
  if (shape === "rect") {
    const { w, h } = BASE.rect;
    m.perimOrig = 2 * (w + h);
    m.perimSim = m.perimOrig * k;
    m.areaOrig = w * h;
    m.areaSim = m.areaOrig * k * k;
  } else if (shape === "triangle") {
    const { b, h } = BASE.triangle;
    // 직각삼각형 (b, h, sqrt(b²+h²))
    const hyp = Math.hypot(b, h);
    m.perimOrig = b + h + hyp;
    m.perimSim = m.perimOrig * k;
    m.areaOrig = 0.5 * b * h;
    m.areaSim = m.areaOrig * k * k;
  } else if (shape === "cuboid") {
    const { w, h, d } = BASE.cuboid;
    // 모서리 합 = 4(w+h+d) — 둘레의 3D 대응
    m.perimOrig = 4 * (w + h + d);
    m.perimSim = m.perimOrig * k;
    // 겉넓이
    m.areaOrig = 2 * (w * h + h * d + w * d);
    m.areaSim = m.areaOrig * k * k;
    // 부피
    m.volOrig = w * h * d;
    m.volSim = m.volOrig * k * k * k;
  }
  return m;
}

// ---------- 그리기 ----------
function clearBg() {
  ctx.fillStyle = COLORS.surface;
  ctx.fillRect(0, 0, cw, ch);
}

function drawScene() {
  clearBg();

  const k = state.k;
  // 화면을 좌(원본) / 우(닮음꼴)로 분할 또는 overlay
  // 막대 영역은 하단(높이의 22%)
  const barH = state.bars ? Math.max(110, ch * 0.22) : 0;
  const shapeAreaH = ch - barH - 16;
  const shapeAreaY = 8;

  if (state.shape === "rect") {
    drawRectScene(shapeAreaY, shapeAreaH, k);
  } else if (state.shape === "triangle") {
    drawTriangleScene(shapeAreaY, shapeAreaH, k);
  } else if (state.shape === "cuboid") {
    drawCuboidScene(shapeAreaY, shapeAreaH, k);
  }

  if (state.bars) {
    drawBars(ch - barH + 8, barH - 8);
  }
}

// 화면 픽셀당 단위 길이 (모든 도형이 화면에 적당히 들어가도록)
// 원본+닮음꼴이 모두 보이는 최대 픽셀/단위
function unitPx(shape, k, areaW, areaH) {
  // 원본 + 닮음꼴 가로/세로 합 추정
  let totalW = 0, totalH = 0;
  if (shape === "rect") {
    const { w, h } = BASE.rect;
    totalW = state.overlay ? Math.max(w, w * k) : w + w * k + 2; // gap 2
    totalH = Math.max(h, h * k);
  } else if (shape === "triangle") {
    const { b, h } = BASE.triangle;
    totalW = state.overlay ? Math.max(b, b * k) : b + b * k + 2;
    totalH = Math.max(h, h * k);
  } else if (shape === "cuboid") {
    const { w, h, d } = BASE.cuboid;
    // pseudo-3D: 가로 w + d*0.6, 세로 h + d*0.6
    const projW = w + d * 0.6, projH = h + d * 0.6;
    const pw = w * k + d * k * 0.6;
    totalW = state.overlay ? Math.max(projW, pw) : projW + pw + 2;
    totalH = Math.max(projH, projH * k);
  }
  // 여백
  const padX = 80, padY = 80;
  const sx = (areaW - padX) / totalW;
  const sy = (areaH - padY) / totalH;
  return Math.max(8, Math.min(sx, sy));
}

// ---------- 사각형 ----------
function drawRectScene(y0, h, k) {
  const { w, h: H } = BASE.rect;
  const u = unitPx("rect", k, cw, h);

  const wOrigPx = w * u, hOrigPx = H * u;
  const wSimPx = w * k * u, hSimPx = H * k * u;

  let xOrig, yOrig, xSim, ySim;
  const cy = y0 + h / 2;

  if (state.overlay) {
    // 원본을 닮음꼴 좌측-하단 정렬
    const cx = cw / 2;
    const baseY = cy + Math.max(hOrigPx, hSimPx) / 2;
    xSim = cx - wSimPx / 2;
    ySim = baseY - hSimPx;
    xOrig = xSim;
    yOrig = baseY - hOrigPx;
  } else {
    const gap = 40;
    const total = wOrigPx + wSimPx + gap;
    const startX = (cw - total) / 2;
    const baseY = cy + Math.max(hOrigPx, hSimPx) / 2;
    xOrig = startX;
    yOrig = baseY - hOrigPx;
    xSim = startX + wOrigPx + gap;
    ySim = baseY - hSimPx;
  }

  // 닮음꼴 (먼저 그려서 원본이 위에)
  drawRectShape(xSim, ySim, wSimPx, hSimPx, COLORS.similarFill, COLORS.similar, "닮음꼴", `k·${w}=${fmt(w * k, 2)}`, `k·${H}=${fmt(H * k, 2)}`, u, k, true);
  drawRectShape(xOrig, yOrig, wOrigPx, hOrigPx, COLORS.origFill, COLORS.orig, "원본", `${w}`, `${H}`, u, 1, false);

  // 모드별 강조
  if (state.mode === "area" && state.grid) {
    drawAreaCount(xSim, ySim, wSimPx, hSimPx, w * k, H * k, u, COLORS.similar);
    drawAreaCount(xOrig, yOrig, wOrigPx, hOrigPx, w, H, u, COLORS.orig);
  }
}

function drawRectShape(x, y, w, h, fill, stroke, label, wLabel, hLabel, u, k, isSim) {
  // 격자
  if (state.grid) {
    drawGridRect(x, y, w, h, u, isSim ? COLORS.similarGrid : COLORS.origGrid);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, w, h);

  // 라벨
  ctx.fillStyle = stroke;
  ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(label, x + w / 2, y - 6);

  // 변 길이 라벨
  ctx.fillStyle = COLORS.ink;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(wLabel, x + w / 2, y + h + 4);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(hLabel, x - 6, y + h / 2);
}

function drawGridRect(x, y, w, h, u, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  // 단위 간격으로 라인
  const steps = Math.round(w / u);
  for (let i = 1; i < steps; i++) {
    const px = x + i * u;
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + h);
  }
  const stepsY = Math.round(h / u);
  for (let j = 1; j < stepsY; j++) {
    const py = y + j * u;
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
  }
  ctx.stroke();
}

function drawAreaCount(x, y, w, h, wUnits, hUnits, u, color) {
  const cells = wUnits * hUnits;
  ctx.fillStyle = "rgba(255, 252, 245, 0.94)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  const text = `${fmt(wUnits, 1)} × ${fmt(hUnits, 1)} = ${fmt(cells, 2)} 칸`;
  ctx.font = "bold 12px D2Coding, monospace";
  const tw = ctx.measureText(text).width;
  const tx = x + w / 2, ty = y + h / 2;
  ctx.fillRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.strokeRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, ty);
}

// ---------- 삼각형 ----------
function drawTriangleScene(y0, h, k) {
  const { b, h: H } = BASE.triangle;
  const u = unitPx("triangle", k, cw, h);

  const bOrigPx = b * u, hOrigPx = H * u;
  const bSimPx = b * k * u, hSimPx = H * k * u;

  let xOrig, yBaseOrig, xSim, yBaseSim;
  const cy = y0 + h / 2;

  if (state.overlay) {
    const cx = cw / 2;
    const baseY = cy + Math.max(hOrigPx, hSimPx) / 2;
    xSim = cx - bSimPx / 2;
    yBaseSim = baseY;
    xOrig = xSim;
    yBaseOrig = baseY;
  } else {
    const gap = 40;
    const total = bOrigPx + bSimPx + gap;
    const startX = (cw - total) / 2;
    const baseY = cy + Math.max(hOrigPx, hSimPx) / 2;
    xOrig = startX;
    yBaseOrig = baseY;
    xSim = startX + bOrigPx + gap;
    yBaseSim = baseY;
  }

  drawTriangleShape(xSim, yBaseSim, bSimPx, hSimPx, COLORS.similarFill, COLORS.similar, "닮음꼴", k, u, true);
  drawTriangleShape(xOrig, yBaseOrig, bOrigPx, hOrigPx, COLORS.origFill, COLORS.orig, "원본", 1, u, false);

  if (state.mode === "area" && state.grid) {
    // 삼각형 넓이 라벨
    drawTriangleAreaLabel(xSim, yBaseSim, bSimPx, hSimPx, b * k, H * k, COLORS.similar);
    drawTriangleAreaLabel(xOrig, yBaseOrig, bOrigPx, hOrigPx, b, H, COLORS.orig);
  }
}

function drawTriangleShape(x, yBase, w, h, fill, stroke, label, k, u, isSim) {
  // 직각삼각형: 좌하단 직각
  if (state.grid) {
    // 밑변·높이 격자
    ctx.strokeStyle = isSim ? COLORS.similarGrid : COLORS.origGrid;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const stepsW = Math.round(w / u);
    for (let i = 0; i <= stepsW; i++) {
      const px = x + i * u;
      ctx.moveTo(px, yBase);
      ctx.lineTo(px, yBase - h);
    }
    const stepsH = Math.round(h / u);
    for (let j = 0; j <= stepsH; j++) {
      const py = yBase - j * u;
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
    }
    ctx.stroke();
  }

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, yBase);
  ctx.lineTo(x + w, yBase);
  ctx.lineTo(x, yBase - h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 라벨
  ctx.fillStyle = stroke;
  ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(label, x + w / 2, yBase - h - 6);

  // 변 길이
  ctx.fillStyle = COLORS.ink;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const b = BASE.triangle.b * k, hUnit = BASE.triangle.h * k;
  ctx.fillText(`밑 ${fmt(b, 2)}`, x + w / 2, yBase + 4);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`높이 ${fmt(hUnit, 2)}`, x - 6, yBase - h / 2);
}

function drawTriangleAreaLabel(x, yBase, w, h, b, hh, color) {
  const area = 0.5 * b * hh;
  ctx.fillStyle = "rgba(255, 252, 245, 0.94)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  const text = `½·${fmt(b, 1)}·${fmt(hh, 1)} = ${fmt(area, 2)}`;
  ctx.font = "bold 12px D2Coding, monospace";
  const tw = ctx.measureText(text).width;
  const tx = x + w / 3, ty = yBase - h / 3;
  ctx.fillRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.strokeRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, ty);
}

// ---------- 직육면체 (pseudo-3D) ----------
// 등각투영 비슷 (실제로는 cabinet projection: y axis offset 0.6)
function drawCuboidScene(y0, h, k) {
  const { w, h: H, d } = BASE.cuboid;
  const u = unitPx("cuboid", k, cw, h);

  let xOrig, yOrig, xSim, ySim;
  const projW = w * u + d * u * 0.6;
  const projH = H * u + d * u * 0.6;
  const projWk = w * k * u + d * k * u * 0.6;
  const projHk = H * k * u + d * k * u * 0.6;
  const cy = y0 + h / 2;

  if (state.overlay) {
    const cx = cw / 2;
    const baseY = cy + Math.max(projH, projHk) / 2;
    xSim = cx - projWk / 2;
    ySim = baseY - projHk;
    xOrig = xSim;
    yOrig = baseY - projH;
  } else {
    const gap = 50;
    const total = projW + projWk + gap;
    const startX = (cw - total) / 2;
    const baseY = cy + Math.max(projH, projHk) / 2;
    xOrig = startX;
    yOrig = baseY - projH;
    xSim = startX + projW + gap;
    ySim = baseY - projHk;
  }

  drawCuboidShape(xSim, ySim, w * k, H * k, d * k, u, COLORS.similarFill, COLORS.similar, "닮음꼴", k, true);
  drawCuboidShape(xOrig, yOrig, w, H, d, u, COLORS.origFill, COLORS.orig, "원본", 1, false);

  if (state.mode === "volume" && state.grid) {
    drawVolumeLabel(xSim, ySim, w * k, H * k, d * k, u, COLORS.similar);
    drawVolumeLabel(xOrig, yOrig, w, H, d, u, COLORS.orig);
  }
}

function drawCuboidShape(x, y, w, h, d, u, fill, stroke, label, k, isSim) {
  const wPx = w * u, hPx = h * u, dPx = d * u;
  const dx = dPx * 0.6, dy = -dPx * 0.6; // cabinet (위쪽 뒤로)
  // 8 점
  // 앞면 좌상 = (x, y + (-dy)) ... 일반화 위해 명시 좌표
  // 앞면: (x, y+|dy|), (x+wPx, y+|dy|), (x+wPx, y+hPx+|dy|), (x, y+hPx+|dy|)
  const ay = y + Math.abs(dy);
  const front = [
    { x: x, y: ay },
    { x: x + wPx, y: ay },
    { x: x + wPx, y: ay + hPx },
    { x: x, y: ay + hPx },
  ];
  const back = front.map((p) => ({ x: p.x + dx, y: p.y + dy }));

  // 단위 큐브 격자 표현 (앞면+윗면+우측면)
  if (state.grid) {
    drawCuboidGrid(x, ay, wPx, hPx, dx, dy, w, h, d, u, isSim ? COLORS.similarGrid : COLORS.origGrid);
  }

  // 윗면
  ctx.fillStyle = fill;
  fillPoly([front[0], front[1], back[1], back[0]]);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  strokePoly([front[0], front[1], back[1], back[0]]);

  // 우측면
  ctx.fillStyle = fill;
  fillPoly([front[1], front[2], back[2], back[1]]);
  strokePoly([front[1], front[2], back[2], back[1]]);

  // 앞면
  ctx.fillStyle = fill;
  fillPoly(front);
  ctx.lineWidth = 2.4;
  strokePoly(front);

  // 라벨
  ctx.fillStyle = stroke;
  ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(label, x + wPx / 2 + dx / 2, y - 4);

  // 변 길이
  ctx.fillStyle = COLORS.ink;
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`${fmt(w, 1)}`, x + wPx / 2, ay + hPx + 4);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`${fmt(h, 1)}`, x - 6, ay + hPx / 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${fmt(d, 1)}`, x + wPx + dx + 4, ay + dy + 8);
}

function fillPoly(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}
function strokePoly(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
}

function drawCuboidGrid(x, ay, wPx, hPx, dx, dy, w, h, d, u, color) {
  // w/h/d are in unit-cube units (already scaled by k for similar shape)
  // Grid step = u (one unit cube edge in pixels). Use ceil to render partial cells too.
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.6;
  ctx.beginPath();

  const fwSteps = Math.max(1, Math.ceil(w));
  const fhSteps = Math.max(1, Math.ceil(h));
  const ddSteps = Math.max(1, Math.ceil(d));

  // 앞면 격자: vertical lines (i=1..fwSteps-1) and horizontal lines (j=1..fhSteps-1)
  for (let i = 1; i < fwSteps; i++) {
    const px = x + Math.min(i, w) * u;
    ctx.moveTo(px, ay);
    ctx.lineTo(px, ay + hPx);
  }
  for (let j = 1; j < fhSteps; j++) {
    const py = ay + Math.min(j, h) * u;
    ctx.moveTo(x, py);
    ctx.lineTo(x + wPx, py);
  }

  // 윗면 격자: top face spans dx,dy diagonally, divided by ddSteps along depth
  for (let i = 1; i < fwSteps; i++) {
    const px = x + Math.min(i, w) * u;
    ctx.moveTo(px, ay);
    ctx.lineTo(px + dx, ay + dy);
  }
  for (let j = 1; j < ddSteps; j++) {
    const t = Math.min(j / d, 1);
    ctx.moveTo(x + t * dx, ay + t * dy);
    ctx.lineTo(x + wPx + t * dx, ay + t * dy);
  }

  // 우측면 격자
  for (let i = 1; i < ddSteps; i++) {
    const t = Math.min(i / d, 1);
    ctx.moveTo(x + wPx + t * dx, ay + t * dy);
    ctx.lineTo(x + wPx + t * dx, ay + hPx + t * dy);
  }
  for (let j = 1; j < fhSteps; j++) {
    const py = ay + Math.min(j, h) * u;
    ctx.moveTo(x + wPx, py);
    ctx.lineTo(x + wPx + dx, py + dy);
  }
  ctx.stroke();
}

function drawVolumeLabel(x, y, w, h, d, u, color) {
  const v = w * h * d;
  ctx.fillStyle = "rgba(255, 252, 245, 0.94)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  // Show integer cube count when k makes dimensions integer (e.g. k=2: 8 cubes; k=3: 27)
  const allInt = Math.abs(w - Math.round(w)) < 1e-6 && Math.abs(h - Math.round(h)) < 1e-6 && Math.abs(d - Math.round(d)) < 1e-6;
  const cubeStr = allInt ? `${Math.round(w * h * d)} 단위큐브` : `${fmt(v, 2)} 단위큐브`;
  const text = `${fmt(w, 1)}×${fmt(h, 1)}×${fmt(d, 1)} = ${cubeStr}`;
  ctx.font = "bold 12px D2Coding, monospace";
  const tw = ctx.measureText(text).width;
  const wPx = w * u, hPx = h * u, dPx = d * u;
  const dx = dPx * 0.6, dy = -dPx * 0.6;
  const ay = y + Math.abs(dy);
  const tx = x + wPx / 2 + dx / 2;
  const ty = ay + hPx + 24;
  ctx.fillRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.strokeRect(tx - tw / 2 - 6, ty - 10, tw + 12, 20);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, ty);
}

// ---------- 막대그래프 ----------
function drawBars(y0, h) {
  const k = state.k;
  const k2 = k * k;
  const k3 = k * k * k;

  // 패널
  const padX = 24;
  ctx.fillStyle = COLORS.surface2;
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  roundRect(padX, y0, cw - padX * 2, h, 10);
  ctx.fill();
  ctx.stroke();

  // 제목
  ctx.fillStyle = COLORS.muted;
  ctx.font = "bold 11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("비율 비교 — 둘레비 k : 넓이비 k² : 부피비 k³", padX + 14, y0 + 8);

  const bars = [
    { label: "둘레", subLabel: "k", value: k, color: COLORS.perim },
    { label: "넓이", subLabel: "k²", value: k2, color: COLORS.area },
    { label: "부피", subLabel: "k³", value: k3, color: COLORS.vol },
  ];
  const maxVal = Math.max(k, k2, k3, 1);
  const barAreaY = y0 + 28;
  const barAreaH = h - 40;
  const groupW = (cw - padX * 2 - 28) / 3;
  const barW = Math.min(70, groupW * 0.55);

  bars.forEach((b, i) => {
    const cx = padX + 14 + groupW * i + groupW / 2;
    const barH = (b.value / maxVal) * (barAreaH - 24);
    const bx = cx - barW / 2;
    const by = barAreaY + barAreaH - barH - 14;

    // 막대
    ctx.fillStyle = b.color;
    roundRect(bx, by, barW, barH, 4);
    ctx.fill();

    // 값 라벨
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 13px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(fmt(b.value, 2), cx, by - 4);

    // 라벨
    ctx.fillStyle = COLORS.curve;
    ctx.font = "bold 12px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${b.label} (${b.subLabel})`, cx, barAreaY + barAreaH - 10);

    // 강조 (현재 모드와 일치하면 외곽선)
    const m = MODES[i] || null;
    let highlight = false;
    if (state.mode === "perimeter" && b.label === "둘레") highlight = true;
    if (state.mode === "area" && b.label === "넓이") highlight = true;
    if (state.mode === "volume" && b.label === "부피") highlight = true;
    if (highlight) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      roundRect(bx - 2, by - 2, barW + 4, barH + 4, 5);
      ctx.stroke();
    }
  });
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---------- UI 갱신 ----------
function updateUI() {
  const k = state.k;
  kVal.textContent = fmt(k, 2);

  const m = metrics(state.shape, k);
  vPerim.textContent = fmt(k, 2);
  vArea.textContent = fmt(k * k, 2);
  vVol.textContent = state.shape === "cuboid" ? fmt(k * k * k, 2) : "—";

  // 식 라벨 (현재 도형의 실제 둘레/넓이/부피)
  if (state.shape === "rect") {
    eqPerim.textContent = `$\\frac{${fmt(m.perimSim, 2)}}{${fmt(m.perimOrig, 2)}}$`;
    eqArea.textContent = `$\\frac{${fmt(m.areaSim, 2)}}{${fmt(m.areaOrig, 2)}}$`;
    eqVol.textContent = "(2D 도형)";
  } else if (state.shape === "triangle") {
    eqPerim.textContent = `$\\frac{${fmt(m.perimSim, 2)}}{${fmt(m.perimOrig, 2)}}$`;
    eqArea.textContent = `$\\frac{${fmt(m.areaSim, 2)}}{${fmt(m.areaOrig, 2)}}$`;
    eqVol.textContent = "(2D 도형)";
  } else {
    eqPerim.textContent = `모서리 $\\frac{${fmt(m.perimSim, 1)}}{${fmt(m.perimOrig, 1)}}$`;
    eqArea.textContent = `겉넓이 $\\frac{${fmt(m.areaSim, 1)}}{${fmt(m.areaOrig, 1)}}$`;
    eqVol.textContent = `$\\frac{${fmt(m.volSim, 2)}}{${fmt(m.volOrig, 2)}}$`;
  }

  // 부피 모드는 직육면체일 때만 활성
  modeVolumeLabel.style.opacity = state.shape === "cuboid" ? "1" : "0.5";

  // 도형 세그
  shapeSeg.querySelectorAll("button").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.shape === state.shape);
  });
  // 모드 라디오
  modeGroup.querySelectorAll("label").forEach((lbl) => {
    lbl.classList.toggle("on", lbl.dataset.mode === state.mode);
    const inp = lbl.querySelector("input");
    if (inp) inp.checked = (lbl.dataset.mode === state.mode);
  });

  tOverlay.checked = state.overlay;
  tGrid.checked = state.grid;
  tBars.checked = state.bars;
}

// ---------- KaTeX ----------
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) {
      katexReady = true;
      clearInterval(t);
      cb();
    }
  }, 30);
}

function renderStaticFormulas() {
  if (!katexReady) return;
  const tex = (s, id, opts) => {
    const el = document.getElementById(id);
    if (el) katex.render(s, el, Object.assign({ throwOnError: false }, opts || {}));
  };
  tex("\\text{닮음비 } k = \\dfrac{\\text{대응 변}}{\\text{원본 변}}", "f-def");
  tex("\\dfrac{P'}{P} = k", "f-perim");
  tex("\\dfrac{S'}{S} = k^2", "f-area");
  tex("\\dfrac{V'}{V} = k^3", "f-vol");
  tex("\\mathrm{SSS} \\cdot \\mathrm{SAS} \\cdot \\mathrm{AA}", "f-cond");
}

function updateTriangleCondition() {
  const el = document.getElementById("cond-active");
  if (!el) return;
  if (state.shape !== "triangle") {
    el.textContent = "";
    return;
  }
  // For our scaled right triangle: all 3 sides scale by k => SSS holds.
  // The included right angle (90°) is preserved + 2 sides scale => SAS also holds.
  // Two angles preserved => AA also holds.
  // We highlight the most "directly visible" condition based on k:
  //  - k = 1 : 합동 (모두 동일)
  //  - k != 1: SSS (모든 변이 같은 비율로 늘어남) — 슬라이더 조작과 가장 직접 연동
  const k = state.k;
  if (Math.abs(k - 1) < 1e-3) {
    el.textContent = "→ 합동 (k=1)";
  } else {
    el.textContent = `→ SSS 자동 성립 (세 변 모두 ${fmt(k, 2)}배)`;
  }
}

function renderHeaderFormula() {
  if (!katexReady) return;
  const k = state.k;
  const k2 = k * k;
  const k3 = k * k * k;
  let body;
  if (state.shape === "cuboid") {
    body = `k=${fmt(k, 2)} \\;\\Rightarrow\\; k=${fmt(k, 2)},\\ k^2=${fmt(k2, 2)},\\ k^3=${fmt(k3, 2)}`;
  } else {
    body = `k=${fmt(k, 2)} \\;\\Rightarrow\\; \\text{둘레비}=${fmt(k, 2)},\\ \\text{넓이비}=${fmt(k2, 2)}`;
  }
  katex.render(body, formulaMain, { throwOnError: false });

  // 인라인 현재 값도 갱신
  const fNow = document.getElementById("f-now");
  if (fNow) {
    katex.render(
      `k=${fmt(k, 2)},\\ k^2=${fmt(k2, 2)},\\ k^3=${fmt(k3, 2)}`,
      fNow,
      { throwOnError: false }
    );
  }
}

// ---------- 루프 ----------
function loop() {
  if (dirty) {
    fitCanvas();
    drawScene();
    updateUI();
    renderHeaderFormula();
    updateTriangleCondition();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 이벤트 ----------
shapeSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  setShape(btn.dataset.shape);
});

function setShape(s) {
  if (!SHAPES.includes(s)) return;
  state.shape = s;
  // 사각형/삼각형이면 부피 모드는 강제로 area로
  if (s !== "cuboid" && state.mode === "volume") state.mode = "area";
  markDirty();
  saveStateDebounced();
}

kSlider.addEventListener("input", () => {
  state.k = parseFloat(kSlider.value);
  markDirty();
  saveStateDebounced();
});

const kPresets = document.getElementById("kPresets");
if (kPresets) {
  kPresets.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-k]");
    if (!btn) return;
    const v = parseFloat(btn.dataset.k);
    if (!isFinite(v)) return;
    state.k = Math.max(parseFloat(kSlider.min), Math.min(parseFloat(kSlider.max), v));
    kSlider.value = state.k;
    markDirty();
    saveStateDebounced();
  });
}

modeGroup.addEventListener("change", (e) => {
  if (e.target && e.target.matches("input[type=radio]")) {
    setMode(e.target.value);
  }
});
modeGroup.addEventListener("click", (e) => {
  const lbl = e.target.closest("label[data-mode]");
  if (!lbl) return;
  // 부피 모드는 cuboid에서만
  if (lbl.dataset.mode === "volume" && state.shape !== "cuboid") {
    e.preventDefault();
    return;
  }
  setMode(lbl.dataset.mode);
});

function setMode(m) {
  if (!MODES.includes(m)) return;
  if (m === "volume" && state.shape !== "cuboid") return;
  state.mode = m;
  markDirty();
  saveStateDebounced();
}

function cycleMode() {
  const allowed = state.shape === "cuboid" ? MODES : MODES.filter((m) => m !== "volume");
  const idx = allowed.indexOf(state.mode);
  const next = allowed[(idx + 1) % allowed.length];
  setMode(next);
}

[tOverlay, tGrid, tBars].forEach((el) => {
  el.addEventListener("change", () => {
    state.overlay = tOverlay.checked;
    state.grid = tGrid.checked;
    state.bars = tBars.checked;
    markDirty();
    saveStateDebounced();
  });
});

resetBtn.addEventListener("click", () => resetAll());

function resetAll() {
  state.shape = DEFAULTS.shape;
  state.k = DEFAULTS.k;
  state.mode = DEFAULTS.mode;
  state.overlay = DEFAULTS.overlay;
  state.grid = DEFAULTS.grid;
  state.bars = DEFAULTS.bars;
  kSlider.value = DEFAULTS.k;
  markDirty();
  saveStateDebounced();
}

// ---------- 키보드 ----------
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;

  if (e.key === "1") { setShape("rect"); return; }
  if (e.key === "2") { setShape("triangle"); return; }
  if (e.key === "3") { setShape("cuboid"); return; }

  if (e.key === "ArrowLeft") {
    e.preventDefault();
    const step = e.shiftKey ? 0.25 : 0.05;
    state.k = Math.max(parseFloat(kSlider.min), state.k - step);
    state.k = Math.round(state.k * 100) / 100;
    kSlider.value = state.k;
    markDirty();
    saveStateDebounced();
    return;
  }
  if (e.key === "ArrowRight") {
    e.preventDefault();
    const step = e.shiftKey ? 0.25 : 0.05;
    state.k = Math.min(parseFloat(kSlider.max), state.k + step);
    state.k = Math.round(state.k * 100) / 100;
    kSlider.value = state.k;
    markDirty();
    saveStateDebounced();
    return;
  }
  if (e.key === "p" || e.key === "P") {
    e.preventDefault();
    cycleMode();
    return;
  }
  if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAll();
    return;
  }
});

window.addEventListener("resize", markDirty);

// ---------- 영속 ----------
let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!window.tame || !window.tame.storage) return;
    try {
      await window.tame.storage.set(STATE_KEY, {
        shape: state.shape,
        k: state.k,
        mode: state.mode,
        overlay: state.overlay,
        grid: state.grid,
        bars: state.bars,
      });
    } catch (_) {}
  }, 200);
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get(STATE_KEY);
    if (s && typeof s === "object") {
      if (SHAPES.includes(s.shape)) state.shape = s.shape;
      if (typeof s.k === "number" && s.k >= 0.3 && s.k <= 4) {
        state.k = s.k;
        kSlider.value = s.k;
      }
      if (MODES.includes(s.mode)) state.mode = s.mode;
      if (state.mode === "volume" && state.shape !== "cuboid") state.mode = "area";
      if (typeof s.overlay === "boolean") state.overlay = s.overlay;
      if (typeof s.grid === "boolean") state.grid = s.grid;
      if (typeof s.bars === "boolean") state.bars = s.bars;
    }
  } catch (_) {}
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    markDirty();
  });
}

// ---------- 부트 ----------
whenKatex(() => {
  renderStaticFormulas();
  renderHeaderFormula();
  markDirty();
});

(async () => {
  await loadState();
  markDirty();
})();

requestAnimationFrame(loop);
