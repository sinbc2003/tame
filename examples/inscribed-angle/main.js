// 원주각 정리 — 호에 대한 각의 비밀 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 핵심 메시지:
//   ① 원주각의 일정성: 같은 호에 대한 원주각은 위치 무관하게 같다
//   ② 중심각 = 2 × 원주각 (같은 호)
//   ③ 반원의 원주각 = 90°
//   ④ 원에 내접하는 사각형의 마주보는 각의 합 = 180°
//
// 인터랙션:
//   - A, B 드래그 (원 위) → 호 변경
//   - P 드래그 (원 위, A·B 반대 호) → 위치 변경
//   - 모드 1~4 라디오 토글
//   - "여러 점 동시 표시" — 모드 1에서 P를 5개 자동 분포
//   - "각도 트레이스" — P가 호를 따라 움직이며 각도 그래프 기록
//   - 키보드: 1~4 모드 / ←→ P 이동 / ↑↓ 호 길이 / Space 트레이스 / R 리셋

// ---------- 상수 ----------

const POINT_HIT_RADIUS = 16; // px
const TRACE_MAX = 240;       // 트레이스 샘플 한계

// ---------- 상태 ----------
//
// 점들은 원 중심 O 기준 각도(라디안)로 표현. 화면 좌표는 fromAng()로 변환.
// 각 모드에 대해:
//   mode 1·2: A, B는 자유, P는 (A,B) 반대 호 위
//   mode 3: A, B는 지름의 양 끝 (B = A + π 자동 유지). P 자유
//   mode 4: 내접사각형 — A, B, C, D 네 점 (자유), 사각형 ABCD

const state = {
  mode: 1,                  // 1·2·3·4
  // 원의 중심·반지름은 화면에 자동 fitting
  // 각도 (라디안, 표준 수학 좌표 — 0=오른쪽, 반시계 양)
  angA: Math.PI * 0.78,     // A 각
  angB: Math.PI * 0.22,     // B 각 (호 AB는 angA→angB 반시계 방향이 "호" — 작은 호 쪽이 P가 있는 반대편)
  angP: -Math.PI / 2,       // P 각 (큰 호 쪽)
  // 모드 4 사각형 4점
  quadA: Math.PI * 0.95,
  quadB: Math.PI * 0.45,
  quadC: -Math.PI * 0.10,
  quadD: -Math.PI * 0.65,
  // 옵션
  multi: false,             // 모드 1: 5개 점 동시 표시
  trace: false,             // 각도 트레이스 모드
  // 드래그
  dragging: null,           // null | "A" | "B" | "P" | "qA"··"qD"
  // 트레이스 데이터
  traceData: [],            // [{t, insc, center}]
  tracePlaying: false,
  tracePhase: 0,
};

// ---------- DOM 참조 ----------

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const tracePanel = document.getElementById("trace-panel");
const traceCanvas = document.getElementById("trace-canvas");
const traceLegend = document.getElementById("trace-legend");
const modeList = document.getElementById("mode-list");
const modeTag = document.getElementById("mode-tag");
const multiToggle = document.getElementById("multi-toggle");
const multiToggleRow = document.getElementById("multi-toggle-row");
const traceToggle = document.getElementById("trace-toggle");
const resetBtn = document.getElementById("reset-btn");

const statCenter = document.getElementById("stat-center");
const statInsc = document.getElementById("stat-insc");
const statRatio = document.getElementById("stat-ratio");
const statusHint = document.getElementById("status-hint");

const eqTargets = {
  thm: document.getElementById("eq-thm"),
  eq: document.getElementById("eq-eq"),
  semi: document.getElementById("eq-semi"),
  quad: document.getElementById("eq-quad"),
  now: document.getElementById("eq-now"),
};
const formulaRows = {
  thm: document.getElementById("row-thm"),
  eq: document.getElementById("row-eq"),
  semi: document.getElementById("row-semi"),
  quad: document.getElementById("row-quad"),
  now: document.getElementById("row-now"),
};

// ---------- KaTeX 헬퍼 ----------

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
  renderTeX(eqTargets.thm, "\\angle APB = \\tfrac{1}{2}\\, \\angle AOB", true);
  renderTeX(eqTargets.eq, "\\angle AP_1B = \\angle AP_2B = \\angle AP_3B", true);
  renderTeX(
    eqTargets.semi,
    "\\overline{AB}\\ \\text{지름} \\;\\Rightarrow\\; \\angle APB = 90^\\circ",
    true,
  );
  renderTeX(eqTargets.quad, "\\angle A + \\angle C = \\angle B + \\angle D = 180^\\circ", true);
}

// ---------- DPR 캔버스 ----------

let cssW = 800;
let cssH = 600;
let center = { x: 400, y: 300 };
let radius = 240;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cssW = Math.max(200, rect.width);
  cssH = Math.max(200, rect.height);
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 원의 중심·반지름 재계산
  center = { x: cssW / 2, y: cssH / 2 };
  radius = Math.min(cssW, cssH) * 0.36;
  markDirty();
}

function fromAng(a, r) {
  // 표준 수학 각도 → 화면 좌표 (y는 뒤집기)
  const rr = r === undefined ? radius : r;
  return {
    x: center.x + Math.cos(a) * rr,
    y: center.y - Math.sin(a) * rr,
  };
}

function angFromXY(x, y) {
  return Math.atan2(-(y - center.y), x - center.x);
}

// ---------- rAF + dirty ----------

let dirty = true;
let lastFrameTs = 0;

function markDirty() { dirty = true; }

function loop(ts) {
  // 트레이스 자동 재생: P를 호 따라 움직임
  if (state.tracePlaying && (state.mode === 1 || state.mode === 3)) {
    const dt = lastFrameTs ? Math.min(40, ts - lastFrameTs) : 16;
    advanceTracePhase(dt);
    dirty = true;
  }
  lastFrameTs = ts;
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 호·각 유틸 ----------

// 두 각도 a→b를 반시계 방향으로 가는 길이 (0..2π)
function ccwLen(a, b) {
  let d = (b - a) % (2 * Math.PI);
  if (d < 0) d += 2 * Math.PI;
  return d;
}

// 점 P가 호 (A→B 반시계 짧은 호) 위에 있는지 — false면 큰 호
// 여기서는 작은 호 = "원주각 대상 호" 로 정의. P는 그 반대 호 위.
function shorterArcRange(angA, angB) {
  // 반시계 a→b 길이와 b→a 길이 중 짧은 것
  const ab = ccwLen(angA, angB);
  if (ab <= Math.PI) return { from: angA, to: angB, ccwLen: ab, isShort: true };
  return { from: angB, to: angA, ccwLen: ccwLen(angB, angA), isShort: true };
}

// 원의 중심에서 호 AB를 보는 중심각 (작은 호 기준, 0..π)
function centralAngle(angA, angB) {
  const ab = ccwLen(angA, angB);
  return Math.min(ab, 2 * Math.PI - ab);
}

// 점 P에서 두 점 A, B를 본 각 ∠APB (라디안, 0..π)
function angleAtP(angA, angB, angP) {
  const A = fromAng(angA);
  const B = fromAng(angB);
  const P = fromAng(angP);
  const v1 = { x: A.x - P.x, y: A.y - P.y };
  const v2 = { x: B.x - P.x, y: B.y - P.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
  const m2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);
  if (m1 < 1e-6 || m2 < 1e-6) return 0;
  const cos = Math.max(-1, Math.min(1, dot / (m1 * m2)));
  return Math.acos(cos);
}

function rad2deg(r) { return r * 180 / Math.PI; }

// ---------- 렌더 ----------

function render() {
  ctx.clearRect(0, 0, cssW, cssH);
  drawCircleBg();

  if (state.mode === 1) renderMode1();
  else if (state.mode === 2) renderMode2();
  else if (state.mode === 3) renderMode3();
  else if (state.mode === 4) renderMode4();

  if (state.trace) renderTrace();
  updateStatus();
}

function drawCircleBg() {
  // 원
  ctx.fillStyle = "#FFFCF1";
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 중심 O
  ctx.fillStyle = "#8B7355";
  ctx.beginPath();
  ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4A413A";
  ctx.font = "12px 'D2Coding', monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("O", center.x - 5, center.y - 4);
}

// 호를 굵게 강조 그리기 (작은 호)
function drawHighlightArc(angA, angB, color, width) {
  const ab = ccwLen(angA, angB);
  let from, to;
  if (ab <= Math.PI) {
    from = angA;
    to = angA + ab;
  } else {
    from = angB;
    to = angB + ccwLen(angB, angA);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  // canvas arc는 시계 방향 표준 — y 뒤집힘 좌표계라 -from..-to
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, -to, -from, false);
  ctx.stroke();
}

// 작은 각도 호 그리기 (꼭짓점 vx,vy 에서 두 점 a, b를 향한 각도 표시)
function drawAngleArc(vx, vy, ax, ay, bx, by, label, color, arcR, opts = {}) {
  const a1 = Math.atan2(ay - vy, ax - vx);
  const a2 = Math.atan2(by - vy, bx - vx);
  // 작은 쪽 호
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const start = a1;
  const end = a1 + d;
  ctx.strokeStyle = color;
  ctx.lineWidth = opts.thick ? 3 : 2;
  ctx.beginPath();
  ctx.arc(vx, vy, arcR, Math.min(start, end), Math.max(start, end), false);
  ctx.stroke();

  // 라벨
  if (label) {
    const mid = a1 + d / 2;
    const lx = vx + Math.cos(mid) * (arcR + 16);
    const ly = vy + Math.sin(mid) * (arcR + 16);
    ctx.fillStyle = color;
    ctx.font = opts.bold ? "bold 13px 'D2Coding', monospace" : "12px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, lx, ly);
  }
}

// 점 그리기 (라벨 포함)
function drawPoint(angle, label, color, opts = {}) {
  const p = fromAng(angle);
  // 외부 라벨 위치 (원 바깥쪽으로 살짝)
  const lx = center.x + Math.cos(angle) * (radius + 18);
  const ly = center.y - Math.sin(angle) * (radius + 18);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, opts.r || 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = color;
    ctx.font = "bold 14px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, lx, ly);
  }
  return p;
}

function drawSegment(p1, p2, color, width = 1.6, dash = null) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- 모드별 렌더 ----------

// 모드 1: 원주각의 일정성
function renderMode1() {
  const { angA, angB, angP } = state;
  const A = fromAng(angA);
  const B = fromAng(angB);

  drawHighlightArc(angA, angB, "#C75D2C", 4);

  drawSegment(A, B, "#8B7355", 1.4, [4, 4]);

  // P 점들
  const ps = state.multi ? generateMultiPs() : [angP];
  ps.forEach((aP, idx) => {
    const P = fromAng(aP);
    drawSegment(A, P, "#C75D2C", 1.8);
    drawSegment(B, P, "#C75D2C", 1.8);

    // 각도 호
    const ang = angleAtP(angA, angB, aP);
    drawAngleArc(P.x, P.y, A.x, A.y, B.x, B.y,
      idx === 0 || !state.multi ? `${rad2deg(ang).toFixed(1)}°` : null,
      "#C75D2C", 22, { thick: idx === 0, bold: idx === 0 });

    drawPoint(aP, idx === 0 ? "P" : `P${idx + 1}`, "#C75D2C",
      { r: idx === 0 ? 7 : 5 });
  });

  drawPoint(angA, "A", "#6B4F2E", { r: 7 });
  drawPoint(angB, "B", "#6B4F2E", { r: 7 });

  // 강조 메시지
  drawAnnotation(state.multi
    ? "5개 P 모두 같은 각도! → 원주각의 일정성"
    : "P를 드래그해도 ∠APB 는 일정합니다");
}

// 모드 2: 중심각 vs 원주각
function renderMode2() {
  const { angA, angB, angP } = state;
  const A = fromAng(angA);
  const B = fromAng(angB);
  const P = fromAng(angP);
  const O = center;

  drawHighlightArc(angA, angB, "#C75D2C", 4);

  // OA, OB (중심각)
  drawSegment(O, A, "#6B7E4E", 1.8);
  drawSegment(O, B, "#6B7E4E", 1.8);

  // PA, PB (원주각)
  drawSegment(A, P, "#C75D2C", 1.8);
  drawSegment(B, P, "#C75D2C", 1.8);

  drawSegment(A, B, "#8B7355", 1.2, [3, 3]);

  // 중심각 호
  const cAng = centralAngle(angA, angB);
  drawAngleArc(O.x, O.y, A.x, A.y, B.x, B.y,
    `${rad2deg(cAng).toFixed(1)}°`, "#6B7E4E", 30, { thick: true, bold: true });

  // 원주각 호
  const insc = angleAtP(angA, angB, angP);
  drawAngleArc(P.x, P.y, A.x, A.y, B.x, B.y,
    `${rad2deg(insc).toFixed(1)}°`, "#C75D2C", 22, { thick: true, bold: true });

  drawPoint(angA, "A", "#6B4F2E", { r: 7 });
  drawPoint(angB, "B", "#6B4F2E", { r: 7 });
  drawPoint(angP, "P", "#C75D2C", { r: 7 });

  drawAnnotation("∠AOB : ∠APB = 2 : 1 — 항상 성립");
}

// 모드 3: 반원 = 직각
function renderMode3() {
  const { angA, angP } = state;
  const angB = angA + Math.PI;
  const A = fromAng(angA);
  const B = fromAng(angB);
  const P = fromAng(angP);
  const O = center;

  // 지름 (강조)
  drawSegment(A, B, "#C75D2C", 2.4);

  // PA, PB
  drawSegment(A, P, "#6B4F2E", 1.8);
  drawSegment(B, P, "#6B4F2E", 1.8);

  // 직각 표시 (작은 사각형)
  const insc = angleAtP(angA, angB, angP);
  drawAngleArc(P.x, P.y, A.x, A.y, B.x, B.y,
    `${rad2deg(insc).toFixed(1)}°`, "#C75D2C", 22, { thick: true, bold: true });

  drawSquareCorner(P, A, B, "#C75D2C");

  drawPoint(angA, "A", "#6B4F2E", { r: 7 });
  drawPoint(angB, "B", "#6B4F2E", { r: 7 });
  drawPoint(angP, "P", "#C75D2C", { r: 7 });
  drawPoint(0, "", "#8B7355", { r: 0 });

  // 중심 O 강조 (지름 위)
  ctx.strokeStyle = "#8B7355";
  ctx.lineWidth = 1.0;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.stroke();
  ctx.setLineDash([]);

  drawAnnotation("AB = 지름 → ∠APB = 90° (P 어디에 있든)");
}

// 모드 4: 내접사각형
function renderMode4() {
  const { quadA, quadB, quadC, quadD } = state;
  // 정렬 (반시계 순) — 사용자가 어긋나도 정상 표시되도록
  const angles = [quadA, quadB, quadC, quadD];
  const sorted = sortQuadAngles(angles);
  const labels = ["A", "B", "C", "D"];
  const points = sorted.map((a) => fromAng(a));

  // 사각형 변
  for (let i = 0; i < 4; i++) {
    drawSegment(points[i], points[(i + 1) % 4], "#6B4F2E", 1.8);
  }

  // 대각선 (옅게)
  drawSegment(points[0], points[2], "#B89A6F", 1.0, [3, 3]);
  drawSegment(points[1], points[3], "#B89A6F", 1.0, [3, 3]);

  // 네 각 표시
  const colors = ["#C75D2C", "#6B7E4E", "#C75D2C", "#6B7E4E"];
  const angVals = [];
  for (let i = 0; i < 4; i++) {
    const v = points[i];
    const prev = points[(i + 3) % 4];
    const next = points[(i + 1) % 4];
    // 사각형 내각
    const a1 = Math.atan2(prev.y - v.y, prev.x - v.x);
    const a2 = Math.atan2(next.y - v.y, next.x - v.x);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ang = Math.abs(d);
    angVals.push(ang);

    drawAngleArc(v.x, v.y, prev.x, prev.y, next.x, next.y,
      `${rad2deg(ang).toFixed(1)}°`, colors[i], 22, { thick: true, bold: true });
  }

  // 점
  for (let i = 0; i < 4; i++) {
    drawPoint(sorted[i], labels[i], "#6B4F2E", { r: 7 });
  }

  // 결과 표시
  const sumAC = rad2deg(angVals[0] + angVals[2]).toFixed(1);
  const sumBD = rad2deg(angVals[1] + angVals[3]).toFixed(1);
  // 정렬 차이가 큰 경우 (사용자가 점을 크게 어긋나게 옮김) 경고 텍스트
  let reordered = false;
  for (let i = 0; i < 4; i++) {
    if (Math.abs(angles[i] - sorted[i]) > 1e-6) { reordered = true; break; }
  }
  if (reordered) {
    drawAnnotation(`(점 순서 자동 재정렬됨) ∠A + ∠C = ${sumAC}° , ∠B + ∠D = ${sumBD}° → 180°`);
  } else {
    drawAnnotation(`∠A + ∠C = ${sumAC}° ,  ∠B + ∠D = ${sumBD}°  →  각각 180°`);
  }
}

function sortQuadAngles(arr) {
  // 사각형 4점을 반시계로 정렬 (단순 정렬)
  return arr.slice().sort((a, b) => {
    const aa = (a + 2 * Math.PI) % (2 * Math.PI);
    const bb = (b + 2 * Math.PI) % (2 * Math.PI);
    return aa - bb;
  });
}

function drawSquareCorner(P, A, B, color) {
  // 직각 표시 마크 (작은 사각형)
  const sz = 12;
  const va = { x: A.x - P.x, y: A.y - P.y };
  const vb = { x: B.x - P.x, y: B.y - P.y };
  const ma = Math.hypot(va.x, va.y);
  const mb = Math.hypot(vb.x, vb.y);
  if (ma < 1 || mb < 1) return;
  const ua = { x: va.x / ma * sz, y: va.y / ma * sz };
  const ub = { x: vb.x / mb * sz, y: vb.y / mb * sz };
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(P.x + ua.x, P.y + ua.y);
  ctx.lineTo(P.x + ua.x + ub.x, P.y + ua.y + ub.y);
  ctx.lineTo(P.x + ub.x, P.y + ub.y);
  ctx.stroke();
}

function drawAnnotation(text) {
  ctx.fillStyle = "#4A413A";
  ctx.font = "13px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(text, center.x, cssH - 14);
}

// ---------- 모드 1 보조: 5개 점 분포 ----------

function generateMultiPs() {
  // P가 있는 호(큰 호)에 균등 분포
  const { angA, angB } = state;
  // 큰 호 시작·끝
  const ab = ccwLen(angA, angB);
  let from, len;
  if (ab > Math.PI) {
    from = angA;
    len = ab;
  } else {
    from = angB;
    len = 2 * Math.PI - ab;
  }
  const N = 5;
  const result = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 1) / (N + 1);
    result.push(from + t * len);
  }
  return result;
}

// ---------- 트레이스 ----------

function renderTrace() {
  if (!traceCanvas) return;
  const tctx = traceCanvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const tW = traceCanvas.clientWidth || 220;
  const tH = traceCanvas.clientHeight || 80;
  traceCanvas.width = tW * dpr;
  traceCanvas.height = tH * dpr;
  tctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  tctx.clearRect(0, 0, tW, tH);

  // 배경
  tctx.fillStyle = "#FBF6E8";
  tctx.fillRect(0, 0, tW, tH);
  tctx.strokeStyle = "#B89A6F";
  tctx.lineWidth = 1;
  tctx.strokeRect(0.5, 0.5, tW - 1, tH - 1);

  // 180° 가이드
  for (let deg of [45, 90, 135]) {
    const y = tH - (deg / 180) * tH;
    tctx.strokeStyle = "rgba(184, 154, 111, 0.4)";
    tctx.setLineDash([2, 3]);
    tctx.beginPath();
    tctx.moveTo(0, y);
    tctx.lineTo(tW, y);
    tctx.stroke();
    tctx.setLineDash([]);
    tctx.fillStyle = "#8B7355";
    tctx.font = "9px 'D2Coding', monospace";
    tctx.textAlign = "left";
    tctx.fillText(`${deg}°`, 4, y - 2);
  }

  // 데이터 그리기
  const data = state.traceData;
  if (data.length < 2) return;

  // 원주각 (테라코타)
  tctx.strokeStyle = "#C75D2C";
  tctx.lineWidth = 1.8;
  tctx.beginPath();
  data.forEach((d, i) => {
    const x = (i / (TRACE_MAX - 1)) * tW;
    const y = tH - (d.insc / 180) * tH;
    if (i === 0) tctx.moveTo(x, y);
    else tctx.lineTo(x, y);
  });
  tctx.stroke();

  // 모드 2일 때 중심각도
  if (state.mode === 2) {
    tctx.strokeStyle = "#6B7E4E";
    tctx.lineWidth = 1.5;
    tctx.beginPath();
    data.forEach((d, i) => {
      const x = (i / (TRACE_MAX - 1)) * tW;
      const y = tH - (d.center / 180) * tH;
      if (i === 0) tctx.moveTo(x, y);
      else tctx.lineTo(x, y);
    });
    tctx.stroke();
    traceLegend.innerHTML = '<span style="color:#C75D2C;">∠APB</span> · <span style="color:#6B7E4E;">∠AOB</span>';
  } else {
    traceLegend.innerHTML = '<span style="color:#C75D2C;">∠APB</span>';
  }
}

function pushTrace() {
  let insc = 0;
  let cent = 0;
  if (state.mode === 1 || state.mode === 2) {
    insc = rad2deg(angleAtP(state.angA, state.angB, state.angP));
    cent = rad2deg(centralAngle(state.angA, state.angB));
  } else if (state.mode === 3) {
    const angB = state.angA + Math.PI;
    insc = rad2deg(angleAtP(state.angA, angB, state.angP));
    cent = 180;
  }
  state.traceData.push({ insc, center: cent });
  if (state.traceData.length > TRACE_MAX) state.traceData.shift();
}

function clearTrace() {
  state.traceData = [];
  state.tracePhase = 0;
}

function advanceTracePhase(dtMs) {
  // P를 큰 호 위에서 일정 속도로 이동
  if (state.mode === 1) {
    const { angA, angB } = state;
    const ab = ccwLen(angA, angB);
    let from, len;
    if (ab > Math.PI) { from = angA; len = ab; }
    else { from = angB; len = 2 * Math.PI - ab; }
    state.tracePhase = (state.tracePhase + dtMs / 4000) % 1;
    state.angP = from + 0.05 * len + 0.9 * len * state.tracePhase;
  } else if (state.mode === 3) {
    state.tracePhase = (state.tracePhase + dtMs / 4000) % 1;
    state.angP = state.angA + Math.PI + 0.05 * Math.PI + 0.9 * Math.PI * state.tracePhase;
  }
  pushTrace();
}

// ---------- 상태 표시 ----------

function updateStatus() {
  let cent = 0, insc = 0, ratio = "—";
  let ratioOk = false;

  if (state.mode === 1 || state.mode === 2) {
    cent = rad2deg(centralAngle(state.angA, state.angB));
    insc = rad2deg(angleAtP(state.angA, state.angB, state.angP));
    if (insc > 0.1) {
      const r = cent / insc;
      ratio = `${r.toFixed(2)} : 1`;
      if (Math.abs(r - 2) < 0.05) {
        ratio = "2 : 1 ✓";
        ratioOk = true;
      }
    }
  } else if (state.mode === 3) {
    const angB = state.angA + Math.PI;
    cent = 180;
    insc = rad2deg(angleAtP(state.angA, angB, state.angP));
    ratio = Math.abs(insc - 90) < 0.5 ? "= 90° ✓" : `${insc.toFixed(1)}°`;
    ratioOk = Math.abs(insc - 90) < 0.5;
  } else if (state.mode === 4) {
    // ∠A + ∠C 와 ∠B + ∠D 표시
    const angles = sortQuadAngles([state.quadA, state.quadB, state.quadC, state.quadD]);
    const points = angles.map((a) => fromAng(a));
    const angVals = [];
    for (let i = 0; i < 4; i++) {
      const v = points[i];
      const prev = points[(i + 3) % 4];
      const next = points[(i + 1) % 4];
      const a1 = Math.atan2(prev.y - v.y, prev.x - v.x);
      const a2 = Math.atan2(next.y - v.y, next.x - v.x);
      let d = a2 - a1;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      angVals.push(Math.abs(d));
    }
    cent = rad2deg(angVals[0] + angVals[2]);
    insc = rad2deg(angVals[1] + angVals[3]);
    ratio = (Math.abs(cent - 180) < 0.5 && Math.abs(insc - 180) < 0.5) ? "180° ✓" : "확인";
    ratioOk = Math.abs(cent - 180) < 0.5 && Math.abs(insc - 180) < 0.5;
  }

  if (state.mode === 4) {
    statCenter.textContent = `${cent.toFixed(1)}°`;
    statCenter.previousElementSibling.textContent = "∠A+∠C";
    statInsc.textContent = `${insc.toFixed(1)}°`;
    statInsc.previousElementSibling.textContent = "∠B+∠D";
  } else {
    statCenter.previousElementSibling.textContent = state.mode === 3 ? "지름각" : "∠AOB";
    statInsc.previousElementSibling.textContent = "∠APB";
    statCenter.textContent = `${cent.toFixed(1)}°`;
    statInsc.textContent = `${insc.toFixed(1)}°`;
  }
  statRatio.textContent = ratio;
  statRatio.classList.toggle("match", ratioOk);

  // 지금 이 순간 KaTeX
  let nowTeX;
  if (state.mode === 1) {
    nowTeX = `\\angle APB = ${insc.toFixed(1)}^\\circ \\quad (\\text{호 } AB \\text{ 고정})`;
  } else if (state.mode === 2) {
    nowTeX = `\\angle AOB = ${cent.toFixed(1)}^\\circ ,\\; \\angle APB = ${insc.toFixed(1)}^\\circ`;
  } else if (state.mode === 3) {
    nowTeX = `\\angle APB = ${insc.toFixed(1)}^\\circ \\;(\\overline{AB}\\text{는 지름})`;
  } else {
    nowTeX = `\\angle A + \\angle C = ${cent.toFixed(1)}^\\circ ,\\; \\angle B + \\angle D = ${insc.toFixed(1)}^\\circ`;
  }
  renderTeX(eqTargets.now, nowTeX, true);

  // 활성 행 표시
  Object.values(formulaRows).forEach((r) => r.classList.remove("active"));
  if (state.mode === 1) formulaRows.eq.classList.add("active");
  else if (state.mode === 2) formulaRows.thm.classList.add("active");
  else if (state.mode === 3) formulaRows.semi.classList.add("active");
  else formulaRows.quad.classList.add("active");
  formulaRows.now.classList.add("active");
}

// ---------- 인터랙션 ----------

function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX !== undefined ? e.clientX : e.touches[0].clientX) - rect.left;
  const y = (e.clientY !== undefined ? e.clientY : e.touches[0].clientY) - rect.top;
  return { x, y };
}

function distPx(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pickHandle(mx, my) {
  // 모드별 핸들 후보
  const handles = [];
  if (state.mode === 1) {
    handles.push({ key: "P", p: fromAng(state.angP) });
    handles.push({ key: "A", p: fromAng(state.angA) });
    handles.push({ key: "B", p: fromAng(state.angB) });
  } else if (state.mode === 2) {
    handles.push({ key: "P", p: fromAng(state.angP) });
    handles.push({ key: "A", p: fromAng(state.angA) });
    handles.push({ key: "B", p: fromAng(state.angB) });
  } else if (state.mode === 3) {
    handles.push({ key: "P", p: fromAng(state.angP) });
    handles.push({ key: "A", p: fromAng(state.angA) });
  } else if (state.mode === 4) {
    handles.push({ key: "qA", p: fromAng(state.quadA) });
    handles.push({ key: "qB", p: fromAng(state.quadB) });
    handles.push({ key: "qC", p: fromAng(state.quadC) });
    handles.push({ key: "qD", p: fromAng(state.quadD) });
  }
  let best = null;
  let bestD = POINT_HIT_RADIUS;
  for (const h of handles) {
    const d = distPx({ x: mx, y: my }, h.p);
    if (d < bestD) { bestD = d; best = h.key; }
  }
  return best;
}

function startDrag(e) {
  const { x, y } = getMousePos(e);
  const key = pickHandle(x, y);
  if (key) {
    state.dragging = key;
    canvas.classList.add("dragging");
    e.preventDefault();
    if (state.tracePlaying) {
      state.tracePlaying = false;
    }
  }
}

function moveDrag(e) {
  if (!state.dragging) return;
  const { x, y } = getMousePos(e);
  const ang = angFromXY(x, y);
  const k = state.dragging;
  if (k === "A") state.angA = ang;
  else if (k === "B") state.angB = ang;
  else if (k === "P") {
    // P는 호 위 자유, 단 A·B와 거의 겹치지 않게
    const da = Math.abs(angDiff(ang, state.angA));
    const db = Math.abs(angDiff(ang, state.angB));
    if (da > 0.05 && db > 0.05) state.angP = ang;
  }
  else if (k === "qA") state.quadA = ang;
  else if (k === "qB") state.quadB = ang;
  else if (k === "qC") state.quadC = ang;
  else if (k === "qD") state.quadD = ang;

  if (state.trace && (state.mode === 1 || state.mode === 2 || state.mode === 3)) {
    pushTrace();
  }
  markDirty();
  e.preventDefault();
}

function endDrag() {
  if (state.dragging) {
    state.dragging = null;
    canvas.classList.remove("dragging");
    saveState();
  }
}

function angDiff(a, b) {
  let d = (a - b) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// ---------- 모드/옵션 핸들러 ----------

function setMode(m) {
  state.mode = m;
  // 모드 라디오 동기화
  Array.from(modeList.querySelectorAll('label')).forEach((lbl) => {
    const v = parseInt(lbl.dataset.mode, 10);
    lbl.classList.toggle("active", v === m);
    const input = lbl.querySelector("input");
    if (input) input.checked = v === m;
  });
  // 모드 태그 갱신
  const tags = {
    1: "모드 1 — 원주각의 일정성",
    2: "모드 2 — 중심각 vs 원주각 (2:1)",
    3: "모드 3 — 반원 = 직각",
    4: "모드 4 — 내접사각형 (마주각 합 180°)",
  };
  modeTag.textContent = tags[m];

  // 옵션 가시성
  const multiOk = (m === 1);
  multiToggleRow.classList.toggle("dim", !multiOk);
  multiToggle.disabled = !multiOk;
  if (!multiOk) multiToggle.checked = false;

  const traceOk = (m === 1 || m === 2 || m === 3);
  document.getElementById("trace-toggle-row").classList.toggle("dim", !traceOk);
  traceToggle.disabled = !traceOk;
  if (!traceOk) {
    traceToggle.checked = false;
    state.trace = false;
    state.tracePlaying = false;
    tracePanel.classList.add("hidden");
  }

  clearTrace();
  markDirty();
  saveState();
}

function setMulti(on) {
  state.multi = on && state.mode === 1;
  multiToggle.checked = state.multi;
  markDirty();
  saveState();
}

function setTrace(on) {
  state.trace = on;
  traceToggle.checked = on;
  tracePanel.classList.toggle("hidden", !on);
  if (!on) {
    state.tracePlaying = false;
    clearTrace();
  } else {
    clearTrace();
    pushTrace();
    state.tracePlaying = true;
  }
  markDirty();
  saveState();
}

function toggleTracePlay() {
  if (!state.trace) {
    setTrace(true);
    return;
  }
  state.tracePlaying = !state.tracePlaying;
  if (state.tracePlaying && state.traceData.length === 0) pushTrace();
  markDirty();
}

function reset() {
  state.angA = Math.PI * 0.78;
  state.angB = Math.PI * 0.22;
  state.angP = -Math.PI / 2;
  state.quadA = Math.PI * 0.95;
  state.quadB = Math.PI * 0.45;
  state.quadC = -Math.PI * 0.10;
  state.quadD = -Math.PI * 0.65;
  state.multi = false;
  state.trace = false;
  state.tracePlaying = false;
  multiToggle.checked = false;
  traceToggle.checked = false;
  tracePanel.classList.add("hidden");
  clearTrace();
  setMode(1);
  markDirty();
}

// ---------- 키보드 ----------

function attachKeyboard() {
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === "1") setMode(1);
    else if (e.key === "2") setMode(2);
    else if (e.key === "3") setMode(3);
    else if (e.key === "4") setMode(4);
    else if (e.key === "r" || e.key === "R") reset();
    else if (e.key === " ") {
      e.preventDefault();
      toggleTracePlay();
    }
    else if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveP(-(e.shiftKey ? 0.12 : 0.04));
    }
    else if (e.key === "ArrowRight") {
      e.preventDefault();
      moveP(+(e.shiftKey ? 0.12 : 0.04));
    }
    else if (e.key === "ArrowUp") {
      e.preventDefault();
      changeArcLen(+(e.shiftKey ? 0.12 : 0.04));
    }
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      changeArcLen(-(e.shiftKey ? 0.12 : 0.04));
    }
  });
}

function moveP(d) {
  if (state.mode === 4) return;
  state.angP += d;
  markDirty();
  saveState();
}

function changeArcLen(d) {
  if (state.mode === 3) return; // 지름 고정
  if (state.mode === 4) return;
  state.angA += d;
  state.angB -= d;
  markDirty();
  saveState();
}

// ---------- 영속화 ----------

async function saveState() {
  if (window.tame && window.tame.storage) {
    try {
      await window.tame.storage.set("state", {
        mode: state.mode,
        angA: state.angA, angB: state.angB, angP: state.angP,
        quadA: state.quadA, quadB: state.quadB, quadC: state.quadC, quadD: state.quadD,
        multi: state.multi,
        trace: state.trace,
      });
    } catch (e) { /* ignore */ }
  }
}

async function restoreState() {
  if (window.tame && window.tame.storage) {
    try {
      const s = await window.tame.storage.get("state");
      if (s) {
        if (typeof s.angA === "number") state.angA = s.angA;
        if (typeof s.angB === "number") state.angB = s.angB;
        if (typeof s.angP === "number") state.angP = s.angP;
        if (typeof s.quadA === "number") state.quadA = s.quadA;
        if (typeof s.quadB === "number") state.quadB = s.quadB;
        if (typeof s.quadC === "number") state.quadC = s.quadC;
        if (typeof s.quadD === "number") state.quadD = s.quadD;
        if (typeof s.mode === "number") state.mode = s.mode;
        if (typeof s.multi === "boolean") state.multi = s.multi;
        if (typeof s.trace === "boolean") state.trace = s.trace;
      }
    } catch (e) { /* ignore */ }
  }
}

// ---------- 부트 ----------

function attachEvents() {
  // 모드 라디오
  modeList.addEventListener("change", (e) => {
    if (e.target.matches('input[name="mode"]')) {
      setMode(parseInt(e.target.value, 10));
    }
  });
  modeList.addEventListener("click", (e) => {
    const lbl = e.target.closest('label[data-mode]');
    if (lbl) setMode(parseInt(lbl.dataset.mode, 10));
  });

  multiToggle.addEventListener("change", () => setMulti(multiToggle.checked));
  traceToggle.addEventListener("change", () => setTrace(traceToggle.checked));
  resetBtn.addEventListener("click", reset);

  // 캔버스 드래그
  canvas.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", moveDrag);
  window.addEventListener("mouseup", endDrag);
  canvas.addEventListener("touchstart", startDrag, { passive: false });
  window.addEventListener("touchmove", moveDrag, { passive: false });
  window.addEventListener("touchend", endDrag);

  window.addEventListener("resize", () => {
    fitCanvas();
  });
}

async function boot() {
  fitCanvas();
  renderStaticFormulas();
  attachEvents();
  attachKeyboard();
  await restoreState();
  // 옵션 동기화
  multiToggle.checked = state.multi;
  traceToggle.checked = state.trace;
  if (state.trace) tracePanel.classList.remove("hidden");
  setMode(state.mode);
  if (state.multi) setMulti(true);
  if (state.trace) setTrace(true);
  markDirty();
  requestAnimationFrame(loop);
}

if (window.tame?.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame?.log?.info && window.tame.log.info("activated", { id: window.tame?.app?.id }); } catch(_) {}
    await boot();
  });
} else {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}


// F3:arc-len-hook — slider control for arc central angle / P position.
(function attachF3Sliders() {
  function init() {
    const arcSlider = document.getElementById("arc-len-slider");
    const arcVal = document.getElementById("arc-len-val");
    const pSlider = document.getElementById("p-pos-slider");
    const pVal = document.getElementById("p-pos-val");
    if (!arcSlider || !pSlider) return;

    function applyArc() {
      const deg = parseFloat(arcSlider.value);
      arcVal.textContent = deg.toFixed(0) + "°";
      // Symmetric arc around top of circle: center at PI/2.
      const half = (deg * Math.PI / 180) / 2;
      state.angA = Math.PI / 2 + half;
      state.angB = Math.PI / 2 - half;
      markDirty();
      try { saveState(); } catch (_) {}
    }
    function applyP() {
      const deg = parseFloat(pSlider.value);
      pVal.textContent = deg.toFixed(0) + "°";
      // P is on big arc — convert deg (0..360) to math radians.
      state.angP = (deg * Math.PI / 180);
      markDirty();
      try { saveState(); } catch (_) {}
    }
    arcSlider.addEventListener("input", applyArc);
    pSlider.addEventListener("input", applyP);
    // Initial sync from default state
    arcSlider.value = "120";
    pSlider.value = "270";
    arcVal.textContent = "120°";
    pVal.textContent = "270°";
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

// F3:cycle-mode-hook
(function attachCycleMode() {
  function init() {
    const b = document.getElementById("cycle-mode-btn");
    if (!b) return;
    b.addEventListener("click", () => {
      const next = ((state.mode || 1) % 4) + 1;
      setMode(next);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
