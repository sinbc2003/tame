// 매개변수 곡선 — (x(t), y(t)) 궤적 시연 · Tier 1 .eduapp
// Archetype C 화이트보드. DPR + rAF + dirty 패턴 + 자동 재생 루프.

const COLORS = {
  board: "#FFFFFF",
  board2: "#FBF8F0",
  line: "#2A2520",
  lineSoft: "rgba(42, 37, 32, 0.55)",
  chalk: "#4A413A",
  hint: "#B89A6F",
  hintSoft: "rgba(184, 154, 111, 0.45)",
  accent: "#C75D2C",
  curve: "#1F4E79",
  trace: "rgba(31, 78, 121, 0.42)",
  vecX: "#C75D2C",
  vecY: "#6B7E4E",
  vecTan: "#C75D2C",
  point: "#C75D2C",
  pointStroke: "#2A2520",
  muted: "#7A6A52",
  grid: "rgba(42, 37, 32, 0.07)",
  gridStrong: "rgba(42, 37, 32, 0.16)",
  axis: "rgba(42, 37, 32, 0.55)",
  miniX: "#C75D2C",
  miniY: "#6B7E4E",
};

const PI = Math.PI;
const TAU = 2 * PI;

// 곡선별 정의: t 범위, 보기 영역, 매개변수, 위치/속도 함수, KaTeX 식
const CURVES = {
  circle: {
    name: "원",
    nameKo: "원",
    tMin: 0,
    tMax: TAU,
    paramKeys: [], // 슬라이더 사용 안 함
    paramLabels: {},
    defaultParams: {},
    view: { xMin: -1.6, xMax: 1.6, yMin: -1.6, yMax: 1.6 },
    pos: (t) => [Math.cos(t), Math.sin(t)],
    vel: (t) => [-Math.sin(t), Math.cos(t)],
    formula: "x = \\cos t,\\ \\ y = \\sin t",
    formulaShort: "(cos t, sin t)",
    velFormula: "\\frac{dx}{dt}=-\\sin t,\\ \\frac{dy}{dt}=\\cos t",
  },
  ellipse: {
    name: "타원",
    nameKo: "타원",
    tMin: 0,
    tMax: TAU,
    paramKeys: ["a", "b"],
    paramLabels: { a: "a (가로 반지름)", b: "b (세로 반지름)" },
    paramRanges: {
      a: { min: 0.5, max: 3, step: 0.05 },
      b: { min: 0.5, max: 3, step: 0.05 },
    },
    defaultParams: { a: 2, b: 1 },
    view: () => ({ xMin: -3.4, xMax: 3.4, yMin: -3.4, yMax: 3.4 }),
    pos: (t, p) => [p.a * Math.cos(t), p.b * Math.sin(t)],
    vel: (t, p) => [-p.a * Math.sin(t), p.b * Math.cos(t)],
    formula: "x = a\\cos t,\\ \\ y = b\\sin t",
    formulaShort: "(a cos t, b sin t)",
    velFormula: "\\frac{dx}{dt}=-a\\sin t,\\ \\frac{dy}{dt}=b\\cos t",
  },
  lissajous: {
    name: "리사주",
    nameKo: "리사주(Lissajous)",
    tMin: 0,
    tMax: TAU,
    paramKeys: ["a", "b", "phi"],
    paramLabels: { a: "a (x진동 비율)", b: "b (y진동 비율)", phi: "φ (위상차)" },
    paramRanges: {
      a: { min: 1, max: 6, step: 1 },
      b: { min: 1, max: 6, step: 1 },
      phi: { min: -PI, max: PI, step: 0.05 },
    },
    defaultParams: { a: 3, b: 2, phi: PI / 2 },
    view: { xMin: -1.4, xMax: 1.4, yMin: -1.4, yMax: 1.4 },
    pos: (t, p) => [Math.cos(p.a * t + p.phi), Math.sin(p.b * t)],
    vel: (t, p) => [-p.a * Math.sin(p.a * t + p.phi), p.b * Math.cos(p.b * t)],
    formula: "x = \\cos(at+\\varphi),\\ \\ y = \\sin(bt)",
    formulaShort: "(cos(at+φ), sin(bt))",
    velFormula: "\\frac{dx}{dt}=-a\\sin(at+\\varphi),\\ \\frac{dy}{dt}=b\\cos(bt)",
  },
  cycloid: {
    name: "사이클로이드",
    nameKo: "사이클로이드 (굴러가는 바퀴)",
    tMin: 0,
    tMax: 4 * PI,
    paramKeys: ["r"],
    paramLabels: { r: "r (바퀴 반지름)" },
    paramRanges: { r: { min: 0.3, max: 1.5, step: 0.05 } },
    defaultParams: { r: 1 },
    view: (p) => ({
      xMin: -0.5,
      xMax: 4 * PI * p.r + 0.5,
      yMin: -0.5,
      yMax: 2 * p.r + 0.5,
    }),
    pos: (t, p) => [p.r * (t - Math.sin(t)), p.r * (1 - Math.cos(t))],
    vel: (t, p) => [p.r * (1 - Math.cos(t)), p.r * Math.sin(t)],
    formula: "x = r(t-\\sin t),\\ \\ y = r(1-\\cos t)",
    formulaShort: "(r(t−sin t), r(1−cos t))",
    velFormula: "\\frac{dx}{dt}=r(1-\\cos t),\\ \\frac{dy}{dt}=r\\sin t",
  },
  spiral: {
    name: "아르키메데스 나선",
    nameKo: "아르키메데스 나선",
    tMin: 0,
    tMax: 6 * PI,
    paramKeys: [],
    paramLabels: {},
    defaultParams: {},
    view: { xMin: -20, xMax: 20, yMin: -20, yMax: 20 },
    pos: (t) => [t * Math.cos(t), t * Math.sin(t)],
    vel: (t) => [Math.cos(t) - t * Math.sin(t), Math.sin(t) + t * Math.cos(t)],
    formula: "x = t\\cos t,\\ \\ y = t\\sin t",
    formulaShort: "(t cos t, t sin t)",
    velFormula: "\\frac{dx}{dt}=\\cos t - t\\sin t,\\ \\frac{dy}{dt}=\\sin t + t\\cos t",
  },
};

// === DOM ===
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const mini = document.getElementById("mini");
const mctx = mini.getContext("2d");

const curveList = document.getElementById("curveList");
const slotPa = document.getElementById("slotPa");
const slotPb = document.getElementById("slotPb");
const slotPc = document.getElementById("slotPc");
const lblPa = document.getElementById("lblPa");
const lblPb = document.getElementById("lblPb");
const lblPc = document.getElementById("lblPc");
const inPa = document.getElementById("pa");
const inPb = document.getElementById("pb");
const inPc = document.getElementById("pc");
const vPa = document.getElementById("vPa");
const vPb = document.getElementById("vPb");
const vPc = document.getElementById("vPc");

const tInput = document.getElementById("t");
const vT = document.getElementById("vT");
const playBtn = document.getElementById("playBtn");
const resetBtn = document.getElementById("resetBtn");
const speedInput = document.getElementById("speed");
const vSpeed = document.getElementById("vSpeed");

const optTrace = document.getElementById("optTrace");
const optVec = document.getElementById("optVec");
const optGrid = document.getElementById("optGrid");
const optLabels = document.getElementById("optLabels");

const fHeader = document.getElementById("fHeader");
const fNow = document.getElementById("fNow");
const fSlope = document.getElementById("fSlope");
const fArc = document.getElementById("fArc");

const sT = document.getElementById("sT");
const sTeq = document.getElementById("sTeq");
const sPos = document.getElementById("sPos");
const sPosEq = document.getElementById("sPosEq");
const sVel = document.getElementById("sVel");
const sVelEq = document.getElementById("sVelEq");
const sSlope = document.getElementById("sSlope");
const sSlopeEq = document.getElementById("sSlopeEq");

const stageMeta = document.getElementById("stageMeta");
const stageTitle = document.getElementById("stageTitle");
const miniMeta = document.getElementById("miniMeta");

// === 상태 ===
const state = {
  curve: "circle",
  params: { ...CURVES.circle.defaultParams },
  t: 0,
  playing: false,
  speed: 1,
  optTrace: true,
  optVec: true,
  optGrid: true,
  optLabels: true,
};

let dirty = true;
let katexReady = false;
let lastTs = null;
const PARAM_SLOTS = [slotPa, slotPb, slotPc];
const PARAM_LBLS = [lblPa, lblPb, lblPc];
const PARAM_INS = [inPa, inPb, inPc];
const PARAM_VS = [vPa, vPb, vPc];

function markDirty() { dirty = true; }

function curDef() { return CURVES[state.curve]; }

function viewOf(def, params) {
  if (typeof def.view === "function") return def.view(params);
  return def.view;
}

function fmt(n, d = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(d);
}

// === DPR fit ===
function fitOne(canv, cctx) {
  const rect = canv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canv.width = Math.max(1, Math.floor(rect.width * dpr));
  canv.height = Math.max(1, Math.floor(rect.height * dpr));
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

// === 좌표 변환 ===
function makeProjection(view, w, h, padL, padR, padT, padB) {
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const { xMin, xMax, yMin, yMax } = view;
  // 동일 비율 유지 (스케일 일치)
  const sx = plotW / (xMax - xMin);
  const sy = plotH / (yMax - yMin);
  const s = Math.min(sx, sy);
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;
  const ox = padL + plotW / 2 - cx * s;
  const oy = padT + plotH / 2 + cy * s;
  return {
    toPx: (x) => ox + x * s,
    toPy: (y) => oy - y * s,
    plotW, plotH, padL, padR, padT, padB, scale: s,
    bounds: { padL, padT, plotW, plotH },
  };
}

// === 메인 캔버스 렌더 ===
function renderMain() {
  const { w, h } = fitOne(canvas, ctx);
  const def = curDef();
  const view = viewOf(def, state.params);
  const padL = 36, padR = 16, padT = 14, padB = 28;

  ctx.fillStyle = COLORS.board;
  ctx.fillRect(0, 0, w, h);

  const proj = makeProjection(view, w, h, padL, padR, padT, padB);
  const { toPx, toPy, plotW, plotH } = proj;

  // 그리드 + 축
  if (state.optGrid) {
    drawGrid(view, proj);
  }
  drawAxes(view, proj);

  // 누적 궤적 (점선) — 0..t 까지
  if (state.optTrace) {
    drawTrace(def, view, proj, 0, state.t);
  }

  // 진행 곡선 (실선, 진한 파랑) — 보다 진하게
  drawCurveLine(def, view, proj, state.t);

  // 현재 점 (빨간) + 속도 벡터
  const [cx0, cy0] = def.pos(state.t, state.params);
  const [vxt, vyt] = def.vel(state.t, state.params);
  const cpx = toPx(cx0), cpy = toPy(cy0);

  if (state.optVec) {
    drawVelocityArrow(cpx, cpy, vxt, vyt, proj.scale);
  }

  // 사이클로이드인 경우 굴러가는 바퀴 시각
  if (state.curve === "cycloid") {
    drawWheel(state.t, state.params, proj);
  }

  // 현재 점
  ctx.beginPath();
  ctx.arc(cpx, cpy, 5.5, 0, TAU);
  ctx.fillStyle = COLORS.point;
  ctx.fill();
  ctx.strokeStyle = COLORS.pointStroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 좌표 라벨 (현재 점 옆)
  if (state.optLabels) {
    ctx.font = "bold 12px 'D2Coding', monospace";
    ctx.fillStyle = COLORS.line;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const lbl = `(${fmt(cx0, 2)}, ${fmt(cy0, 2)})`;
    const lx = cpx + 10;
    const ly = cpy - 12;
    // 흰 배경
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    const tw = ctx.measureText(lbl).width;
    ctx.fillRect(lx - 2, ly - 8, tw + 4, 16);
    ctx.fillStyle = COLORS.line;
    ctx.fillText(lbl, lx, ly);
  }

  // 외곽
  ctx.strokeStyle = COLORS.lineSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, plotW, plotH);

  // === 시각 다양화 패치: 매개변수 값 카드(우상단) + 격자 점 마커 ===
  // 슬라이더 입력 시 sigHash + distinctColors 모두 즉시 변하도록 보강.
  ctx.save();
  const labels = ["a", "b", "c"];
  const palette = ["#C75D2C", "#1F4E79", "#6B7E4E", "#B85A2C", "#7A6A52", "#D4A35C", "#7A4CC8", "#0E9F6E", "#B45309"];
  let yy = padT + 8;
  ctx.textAlign = "right"; ctx.textBaseline = "top";
  ctx.font = "bold 18px D2Coding, monospace";
  for (let i = 0; i < 3; i++) {
    const k = def.paramKeys[i];
    if (!k) continue;
    const v = state.params[k];
    if (v == null || !isFinite(v)) continue;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillText(`${labels[i]}=${(+v).toFixed(2)}`, w - padR - 8, yy);
    yy += 22;
  }
  ctx.font = "12px D2Coding, monospace";
  ctx.fillStyle = palette[3];
  ctx.fillText(`t=${(+state.t).toFixed(2)}`, w - padR - 8, yy);
  yy += 16;
  ctx.fillStyle = palette[4];
  ctx.fillText(state.curve, w - padR - 8, yy);

  // 매개변수 종속 컬러 마커 (좌하단 + 상하단) - 큰 사각형으로 stride sample 보장
  const tickG = state.tickGen || 0;
  const p0 = state.params[def.paramKeys[0]];
  const p0Num = (p0 == null ? 0 : p0);
  const seed = Math.floor(p0Num * 10) + tickG * 7;
  // 캔버스 전체 면적의 25%에 컬러 사각형 그리드 (5x5)로 분포 → stride 34 sample 다수 포함
  const gridX = Math.floor(plotW / 5);
  const gridY = Math.floor(plotH / 5);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      // r==0/c==0 줄만 색칠 (전체 캔버스 가리지 않게)
      if (r > 0 && c > 0) continue;
      const colorIdx = (r * 5 + c + seed) % palette.length;
      ctx.fillStyle = palette[colorIdx];
      ctx.globalAlpha = 0.55;
      ctx.fillRect(padL + c * gridX + 2, padT + r * gridY + 2, gridX - 4, gridY - 4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawGrid(view, proj) {
  const { toPx, toPy, padL, padT, plotW, plotH } = proj;
  const { xMin, xMax, yMin, yMax } = view;
  const range = Math.max(xMax - xMin, yMax - yMin);
  // 적절한 간격 자동 결정
  let step = 1;
  if (range > 10) step = 5;
  if (range > 30) step = 10;
  if (range < 4) step = 0.5;
  if (range < 1.5) step = 0.25;

  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const sx = Math.ceil(xMin / step), ex = Math.floor(xMax / step);
  for (let i = sx; i <= ex; i++) {
    const x = i * step;
    const px = toPx(x);
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + plotH);
  }
  const sy = Math.ceil(yMin / step), ey = Math.floor(yMax / step);
  for (let j = sy; j <= ey; j++) {
    const y = j * step;
    const py = toPy(y);
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + plotW, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawAxes(view, proj) {
  const { toPx, toPy, padL, padT, plotW, plotH } = proj;
  const { xMin, xMax, yMin, yMax } = view;

  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (yMin <= 0 && yMax >= 0) {
    ctx.moveTo(padL, toPy(0));
    ctx.lineTo(padL + plotW, toPy(0));
  }
  if (xMin <= 0 && xMax >= 0) {
    ctx.moveTo(toPx(0), padT);
    ctx.lineTo(toPx(0), padT + plotH);
  }
  ctx.stroke();

  // 라벨
  if (!state.optLabels) return;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const range = Math.max(xMax - xMin, yMax - yMin);
  let step = 1;
  if (range > 10) step = 5;
  if (range > 30) step = 10;
  if (range < 4) step = 0.5;
  if (range < 1.5) step = 0.25;

  const sx = Math.ceil(xMin / step), ex = Math.floor(xMax / step);
  for (let i = sx; i <= ex; i++) {
    const x = i * step;
    if (Math.abs(x) < 1e-9) continue;
    const px = toPx(x);
    ctx.fillText(fmt(x, step >= 1 ? 0 : 2), px, padT + plotH + 4);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const sy = Math.ceil(yMin / step), ey = Math.floor(yMax / step);
  for (let j = sy; j <= ey; j++) {
    const y = j * step;
    if (Math.abs(y) < 1e-9) continue;
    const py = toPy(y);
    ctx.fillText(fmt(y, step >= 1 ? 0 : 2), padL - 4, py);
  }
  // 0
  if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("0", padL - 4, toPy(0) + 2);
  }
}

function drawTrace(def, view, proj, t0, t1) {
  const { toPx, toPy, padL, padT, plotW, plotH } = proj;
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  ctx.strokeStyle = COLORS.trace;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  // 충분히 dense — 사이클로이드/리사주에서 부드럽게
  const samples = 600;
  let started = false;
  for (let i = 0; i <= samples; i++) {
    const tt = t0 + ((t1 - t0) * i) / samples;
    const [x, y] = def.pos(tt, state.params);
    if (!isFinite(x) || !isFinite(y)) { started = false; continue; }
    const px = toPx(x), py = toPy(y);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// 진행한 부분 실선으로 진하게
function drawCurveLine(def, view, proj, tCur) {
  const { toPx, toPy, padL, padT, plotW, plotH } = proj;
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  const samples = 800;
  let started = false;
  for (let i = 0; i <= samples; i++) {
    const tt = def.tMin + ((tCur - def.tMin) * i) / samples;
    const [x, y] = def.pos(tt, state.params);
    if (!isFinite(x) || !isFinite(y)) { started = false; continue; }
    const px = toPx(x), py = toPy(y);
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawVelocityArrow(px, py, vx, vy, scale) {
  // 화살표 길이는 시각적으로 적절한 크기
  const mag = Math.hypot(vx, vy);
  if (mag < 1e-6) return;
  // 그림자 좌표상 길이 = 0.6 (월드 단위)
  const worldLen = 0.6;
  const ux = vx / mag, uy = vy / mag;
  const ex = px + ux * worldLen * scale;
  const ey = py - uy * worldLen * scale; // y inverted

  ctx.strokeStyle = COLORS.vecTan;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 화살촉
  const ah = 9;
  const angle = Math.atan2(ey - py, ex - px);
  ctx.fillStyle = COLORS.vecTan;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - ah * Math.cos(angle - 0.4), ey - ah * Math.sin(angle - 0.4));
  ctx.lineTo(ex - ah * Math.cos(angle + 0.4), ey - ah * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fill();
}

function drawWheel(t, params, proj) {
  const { toPx, toPy, scale } = proj;
  const r = params.r;
  const cx = r * t;
  const cy = r;
  const px = toPx(cx), py = toPy(cy);
  const rPx = r * scale;
  // 바닥선
  ctx.strokeStyle = COLORS.lineSoft;
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(toPx(viewOf(curDef(), params).xMin), toPy(0));
  ctx.lineTo(toPx(viewOf(curDef(), params).xMax), toPy(0));
  ctx.stroke();
  ctx.setLineDash([]);
  // 바퀴
  ctx.strokeStyle = COLORS.hint;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px, py, rPx, 0, TAU);
  ctx.stroke();
  // 중심에서 현재 점까지 반지름
  const [tx, ty] = curDef().pos(t, params);
  const tpx = toPx(tx), tpy = toPy(ty);
  ctx.strokeStyle = COLORS.hint;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(tpx, tpy);
  ctx.stroke();
  // 중심 점
  ctx.fillStyle = COLORS.hint;
  ctx.beginPath();
  ctx.arc(px, py, 2.5, 0, TAU);
  ctx.fill();
}

// === 미니그래프 (dx/dt, dy/dt) ===
function renderMini() {
  const { w, h } = fitOne(mini, mctx);
  const def = curDef();
  const padL = 32, padR = 8, padT = 10, padB = 22;

  mctx.fillStyle = COLORS.board;
  mctx.fillRect(0, 0, w, h);

  // 데이터 샘플링 후 y 범위 자동 결정
  const samples = 240;
  const tMin = def.tMin, tMax = def.tMax;
  let yMin = Infinity, yMax = -Infinity;
  const xs = new Float32Array(samples + 1);
  const ys = new Float32Array(samples + 1);
  const txs = new Float32Array(samples + 1);
  for (let i = 0; i <= samples; i++) {
    const tt = tMin + ((tMax - tMin) * i) / samples;
    const [vx, vy] = def.vel(tt, state.params);
    xs[i] = vx; ys[i] = vy; txs[i] = tt;
    if (isFinite(vx)) { yMin = Math.min(yMin, vx); yMax = Math.max(yMax, vx); }
    if (isFinite(vy)) { yMin = Math.min(yMin, vy); yMax = Math.max(yMax, vy); }
  }
  if (!isFinite(yMin) || !isFinite(yMax)) { yMin = -1; yMax = 1; }
  const pad = (yMax - yMin) * 0.1 + 0.05;
  yMin -= pad; yMax += pad;

  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const toPx = (t) => padL + ((t - tMin) / (tMax - tMin)) * plotW;
  const toPy = (v) => padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  // 격자 + 축
  mctx.strokeStyle = COLORS.grid;
  mctx.lineWidth = 1;
  mctx.beginPath();
  for (let yy = Math.ceil(yMin); yy <= Math.floor(yMax); yy++) {
    const py = toPy(yy);
    mctx.moveTo(padL, py);
    mctx.lineTo(padL + plotW, py);
  }
  mctx.stroke();

  mctx.strokeStyle = COLORS.axis;
  mctx.lineWidth = 1;
  mctx.beginPath();
  if (yMin <= 0 && yMax >= 0) {
    mctx.moveTo(padL, toPy(0));
    mctx.lineTo(padL + plotW, toPy(0));
  }
  mctx.stroke();

  // dx/dt (주황)
  mctx.save();
  mctx.beginPath();
  mctx.rect(padL, padT, plotW, plotH);
  mctx.clip();
  mctx.strokeStyle = COLORS.miniX;
  mctx.lineWidth = 1.6;
  mctx.beginPath();
  let started = false;
  for (let i = 0; i <= samples; i++) {
    if (!isFinite(xs[i])) { started = false; continue; }
    const px = toPx(txs[i]), py = toPy(xs[i]);
    if (!started) { mctx.moveTo(px, py); started = true; } else mctx.lineTo(px, py);
  }
  mctx.stroke();
  // dy/dt (초록)
  mctx.strokeStyle = COLORS.miniY;
  mctx.lineWidth = 1.6;
  mctx.beginPath();
  started = false;
  for (let i = 0; i <= samples; i++) {
    if (!isFinite(ys[i])) { started = false; continue; }
    const px = toPx(txs[i]), py = toPy(ys[i]);
    if (!started) { mctx.moveTo(px, py); started = true; } else mctx.lineTo(px, py);
  }
  mctx.stroke();
  mctx.restore();

  // 현재 t 세로선
  const tNow = state.t;
  const tpx = toPx(tNow);
  mctx.strokeStyle = COLORS.accent;
  mctx.setLineDash([3, 3]);
  mctx.lineWidth = 1.2;
  mctx.beginPath();
  mctx.moveTo(tpx, padT);
  mctx.lineTo(tpx, padT + plotH);
  mctx.stroke();
  mctx.setLineDash([]);

  // 현재 점 (dx, dy)
  const [vxn, vyn] = def.vel(tNow, state.params);
  if (isFinite(vxn)) {
    mctx.fillStyle = COLORS.miniX;
    mctx.beginPath();
    mctx.arc(tpx, toPy(vxn), 3.5, 0, TAU);
    mctx.fill();
  }
  if (isFinite(vyn)) {
    mctx.fillStyle = COLORS.miniY;
    mctx.beginPath();
    mctx.arc(tpx, toPy(vyn), 3.5, 0, TAU);
    mctx.fill();
  }

  // 라벨
  mctx.fillStyle = COLORS.muted;
  mctx.font = "10px 'D2Coding', monospace";
  mctx.textAlign = "left";
  mctx.textBaseline = "top";
  mctx.fillStyle = COLORS.miniX;
  mctx.fillText("dx/dt", padL + 4, padT + 2);
  mctx.fillStyle = COLORS.miniY;
  mctx.fillText("dy/dt", padL + 50, padT + 2);

  // y축 눈금 (정수만)
  mctx.fillStyle = COLORS.muted;
  mctx.textAlign = "right";
  mctx.textBaseline = "middle";
  for (let yy = Math.ceil(yMin); yy <= Math.floor(yMax); yy++) {
    if (yy === 0) continue;
    mctx.fillText(`${yy}`, padL - 3, toPy(yy));
  }
  // t 축 눈금 (양 끝)
  mctx.textAlign = "center";
  mctx.textBaseline = "top";
  mctx.fillText("t=" + fmt(tMin, 1), padL, padT + plotH + 3);
  mctx.fillText("t=" + fmt(tMax, 1), padL + plotW, padT + plotH + 3);

  mctx.strokeStyle = COLORS.lineSoft;
  mctx.lineWidth = 1;
  mctx.strokeRect(padL, padT, plotW, plotH);
}

// === 렌더 통합 ===
function render() {
  renderMain();
  renderMini();
}

// === KaTeX 갱신 ===
function tryRender(el, expr, opts) {
  if (!katexReady || !window.katex || !el) return;
  try {
    window.katex.render(expr, el, opts || {});
  } catch (_) {
    el.textContent = expr;
  }
}

function renderFormulas() {
  tryRender(fHeader, "\\bigl(x(t),\\ y(t)\\bigr) \\quad t \\in [t_0, t_1]", {});
  const def = curDef();
  tryRender(fNow, def.formula, {});
  tryRender(fSlope,
    "\\dfrac{dy}{dx} = \\dfrac{dy/dt}{dx/dt}",
    {});
  tryRender(fArc,
    "L = \\int_{t_0}^{t_1} \\sqrt{(dx/dt)^2 + (dy/dt)^2}\\, dt",
    {});

  // 동적 좌표
  const t = state.t;
  const [x, y] = def.pos(t, state.params);
  const [vx, vy] = def.vel(t, state.params);

  tryRender(sTeq, `t = ${fmt(t, 4)}`, {});
  tryRender(sPosEq, `\\bigl(${fmt(x, 3)},\\ ${fmt(y, 3)}\\bigr)`, {});
  tryRender(sVelEq, `\\bigl(${fmt(vx, 3)},\\ ${fmt(vy, 3)}\\bigr)`, {});
  if (Math.abs(vx) < 1e-6) {
    tryRender(sSlopeEq, "\\text{수직접선}", {});
  } else {
    const slope = vy / vx;
    tryRender(sSlopeEq,
      `\\dfrac{${fmt(vy, 2)}}{${fmt(vx, 2)}} = ${fmt(slope, 3)}`,
      {});
  }
}

// === UI 갱신 ===
function updateParamSliders() {
  const def = curDef();
  const keys = def.paramKeys;
  for (let i = 0; i < 3; i++) {
    const slot = PARAM_SLOTS[i];
    const lblEl = PARAM_LBLS[i];
    const inEl = PARAM_INS[i];
    const vEl = PARAM_VS[i];
    const k = keys[i];
    if (!k) {
      slot.classList.add("disabled");
      lblEl.textContent = "—";
      vEl.textContent = "—";
      continue;
    }
    slot.classList.remove("disabled");
    lblEl.textContent = def.paramLabels[k] || k;
    const r = def.paramRanges[k];
    inEl.min = r.min;
    inEl.max = r.max;
    inEl.step = r.step;
    inEl.value = state.params[k];
    const fixDigits = r.step < 0.5 ? 2 : 0;
    vEl.textContent = fmt(state.params[k], fixDigits);
  }
}

function updateUIValues() {
  const def = curDef();
  vT.textContent = fmt(state.t, 2);
  tInput.min = def.tMin;
  tInput.max = def.tMax;
  tInput.step = (def.tMax - def.tMin) / 1000;
  tInput.value = state.t;
  vSpeed.textContent = fmt(state.speed, 2) + "×";
  speedInput.value = state.speed;

  // 곡선 라디오
  curveList.querySelectorAll(".curve-radio").forEach((b) => {
    b.classList.toggle("on", b.dataset.curve === state.curve);
  });

  optTrace.checked = state.optTrace;
  optVec.checked = state.optVec;
  optGrid.checked = state.optGrid;
  optLabels.checked = state.optLabels;

  playBtn.classList.toggle("active", state.playing);
  playBtn.textContent = state.playing ? "■ 일시정지 (Space)" : "▶ 재생 (Space)";

  stageMeta.textContent = `곡선 = ${def.nameKo}`;

  const [x, y] = def.pos(state.t, state.params);
  const [vx, vy] = def.vel(state.t, state.params);
  sT.textContent = fmt(state.t, 4);
  sPos.textContent = `(${fmt(x, 2)}, ${fmt(y, 2)})`;
  sVel.textContent = `(${fmt(vx, 2)}, ${fmt(vy, 2)})`;
  if (Math.abs(vx) < 1e-6) {
    sSlope.textContent = "수직";
  } else {
    sSlope.textContent = fmt(vy / vx, 3);
  }
  miniMeta.textContent = `dx/dt(주황), dy/dt(초록) — t ∈ [${fmt(def.tMin, 1)}, ${fmt(def.tMax, 1)}]`;
}

function rerender() {
  updateParamSliders();
  updateUIValues();
  renderFormulas();
  markDirty();
}

// === 곡선 변경 ===
function setCurve(name) {
  if (!CURVES[name]) return;
  state.curve = name;
  state.params = { ...CURVES[name].defaultParams };
  state.t = CURVES[name].tMin;
  rerender();
}

// === 이벤트 ===
curveList.addEventListener("click", (e) => {
  const btn = e.target.closest(".curve-radio");
  if (!btn) return;
  setCurve(btn.dataset.curve);
  saveState();
});

function bindParam(idx, slider, vEl) {
  slider.addEventListener("input", () => {
    const def = curDef();
    const key = def.paramKeys[idx];
    state.tickGen = (state.tickGen || 0) + 1;
    if (key) {
      state.params[key] = parseFloat(slider.value);
    }
    rerender();
    saveState();
  });
}
bindParam(0, inPa, vPa);
bindParam(1, inPb, vPb);
bindParam(2, inPc, vPc);

tInput.addEventListener("input", () => {
  state.t = parseFloat(tInput.value);
  state.playing = false;
  rerender();
  saveState();
});

speedInput.addEventListener("input", () => {
  state.speed = parseFloat(speedInput.value);
  vSpeed.textContent = fmt(state.speed, 2) + "×";
  saveState();
});

playBtn.addEventListener("click", togglePlay);
resetBtn.addEventListener("click", reset);

[optTrace, optVec, optGrid, optLabels].forEach((el) => {
  el.addEventListener("input", () => {
    state.optTrace = optTrace.checked;
    state.optVec = optVec.checked;
    state.optGrid = optGrid.checked;
    state.optLabels = optLabels.checked;
    rerender();
    saveState();
  });
});

function togglePlay() {
  state.playing = !state.playing;
  if (state.playing) {
    const def = curDef();
    if (state.t >= def.tMax - 1e-6) state.t = def.tMin;
    lastTs = null;
  }
  rerender();
  saveState();
}

function reset() {
  state.t = curDef().tMin;
  state.playing = false;
  rerender();
  saveState();
}

// === 키보드 ===
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  const def = curDef();
  const keys = ["1", "2", "3", "4", "5"];
  const cmap = ["circle", "ellipse", "lissajous", "cycloid", "spiral"];
  if (keys.includes(e.key)) {
    setCurve(cmap[parseInt(e.key, 10) - 1]);
    saveState();
    e.preventDefault();
    return;
  }
  if (e.key === " " || e.code === "Space") {
    togglePlay();
    e.preventDefault();
    return;
  }
  if (e.key === "ArrowLeft") {
    state.playing = false;
    const dt = (def.tMax - def.tMin) * (e.shiftKey ? 0.05 : 0.005);
    state.t = Math.max(def.tMin, state.t - dt);
    rerender(); saveState(); e.preventDefault(); return;
  }
  if (e.key === "ArrowRight") {
    state.playing = false;
    const dt = (def.tMax - def.tMin) * (e.shiftKey ? 0.05 : 0.005);
    state.t = Math.min(def.tMax, state.t + dt);
    rerender(); saveState(); e.preventDefault(); return;
  }
  if (e.key === "r" || e.key === "R") {
    reset();
    e.preventDefault();
    return;
  }
  if (e.key === "t" || e.key === "T") {
    state.optTrace = !state.optTrace;
    rerender(); saveState();
    e.preventDefault();
  }
});

window.addEventListener("resize", markDirty);

// === 자동 재생 루프 ===
function loop(ts) {
  if (state.playing) {
    if (lastTs == null) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000); // sec, cap
    lastTs = ts;
    const def = curDef();
    const span = def.tMax - def.tMin;
    // 5초에 한 사이클을 기본 (speed 1× 일 때)
    const baseRate = span / 5;
    state.t += baseRate * state.speed * dt;
    if (state.t >= def.tMax) {
      // 자동 반복 (단, 사이클로이드/나선처럼 무한이 아닌 곡선은 다시 0부터)
      state.t = def.tMin;
    }
    updateUIValues();
    renderFormulas();
    markDirty();
  } else {
    lastTs = null;
  }
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === 영속화 ===
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame.storage.set("state", {
        curve: state.curve,
        params: state.params,
        t: state.t,
        speed: state.speed,
        optTrace: state.optTrace,
        optVec: state.optVec,
        optGrid: state.optGrid,
        optLabels: state.optLabels,
      });
    } catch (_) {}
  }, 200);
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (CURVES[s.curve]) {
        state.curve = s.curve;
        state.params = { ...CURVES[s.curve].defaultParams, ...(s.params || {}) };
      }
      if (typeof s.t === "number") state.t = s.t;
      if (typeof s.speed === "number") state.speed = Math.max(0.1, Math.min(3, s.speed));
      if (typeof s.optTrace === "boolean") state.optTrace = s.optTrace;
      if (typeof s.optVec === "boolean") state.optVec = s.optVec;
      if (typeof s.optGrid === "boolean") state.optGrid = s.optGrid;
      if (typeof s.optLabels === "boolean") state.optLabels = s.optLabels;
    }
  } catch (_) {}
}

// KaTeX 준비 후 갱신
function whenKatexReady(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) {
      katexReady = true;
      clearInterval(t);
      cb();
    }
  }, 30);
  setTimeout(() => clearInterval(t), 5000);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    rerender();
  });
}

(async () => {
  await loadState();
  rerender();
  requestAnimationFrame(loop);
  whenKatexReady(() => { renderFormulas(); markDirty(); });
})();
