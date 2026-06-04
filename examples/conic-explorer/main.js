// 이차곡선 — 포물선·타원·쌍곡선 (Tier 1, Archetype D 모노 그리드)
// 정의(거리 조건) 시각화: 점 P를 드래그 → 정의의 합/차/같음이 일정함을 확인.

// === 색상 ===
const COLORS = {
  paper: "#FCF8EB",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.22)",
  axis: "#3D2F1E",
  curve: "#1F4870",
  focus: "#8C2C5C",
  directrix: "#6B7E4E",
  asymp: "#B85A2C",
  pointP: "#B85A2C",
  pointPActive: "#1F4870",
  dist1: "#1F4870",
  dist2: "#8C2C5C",
};

// === 좌표계 ===
const VIEW = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

// === DOM ===
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const modeTabs = document.getElementById("modeTabs");
const panelP = document.getElementById("panel-parabola");
const panelE = document.getElementById("panel-ellipse");
const panelH = document.getElementById("panel-hyperbola");

const pSlider = document.getElementById("pSlider");
const pValEl = document.getElementById("pVal");

const eaSlider = document.getElementById("eaSlider");
const ebSlider = document.getElementById("ebSlider");
const eaValEl = document.getElementById("eaVal");
const ebValEl = document.getElementById("ebVal");

const haSlider = document.getElementById("haSlider");
const hbSlider = document.getElementById("hbSlider");
const haValEl = document.getElementById("haVal");
const hbValEl = document.getElementById("hbVal");
const asympToggle = document.getElementById("asympToggle");

const defToggle = document.getElementById("defToggle");
const focusToggle = document.getElementById("focusToggle");
const snapToggle = document.getElementById("snapToggle");
const resetBtn = document.getElementById("resetBtn");

const defBadge = document.getElementById("defBadge");
const lgDirectrix = document.getElementById("lg-directrix");
const lgAsymp = document.getElementById("lg-asymp");

const statusStd = document.getElementById("status-std");
const statusFocus = document.getElementById("status-focus");
const statusExtra = document.getElementById("status-extra");
const statusExtraLabel = document.getElementById("status-extra-label");
const statusEcc = document.getElementById("status-ecc");

// === 상태 ===
const DEFAULTS = {
  mode: "parabola",
  p: 1,
  ea: 4, eb: 2.5,
  ha: 2, hb: 2,
  asymp: true,
  defOn: true,
  focusOn: true,
  snap: false,
  // 점 P 위치 (각 모드별 별도)
  pp_x: 4, pp_y: 4,            // 포물선 점
  pe_x: 4, pe_y: 1.5,          // 타원 점
  ph_x: 3, ph_y: 1.7,          // 쌍곡선 점
};

const state = {
  mode: DEFAULTS.mode,
  p: DEFAULTS.p,
  ea: DEFAULTS.ea, eb: DEFAULTS.eb,
  ha: DEFAULTS.ha, hb: DEFAULTS.hb,
  asymp: DEFAULTS.asymp,
  defOn: DEFAULTS.defOn,
  focusOn: DEFAULTS.focusOn,
  snap: DEFAULTS.snap,
  pp_x: DEFAULTS.pp_x, pp_y: DEFAULTS.pp_y,
  pe_x: DEFAULTS.pe_x, pe_y: DEFAULTS.pe_y,
  ph_x: DEFAULTS.ph_x, ph_y: DEFAULTS.ph_y,
  dragging: false,
  // 통합 이심률 슬라이더 값 (0..3); a=4 고정 기준
  eUnified: 0.7,
};

// 이심률 e (0..3)에 따라 모드/파라미터 자동 조정
// e < 0.95 → 타원 (a=4, b = a*sqrt(1-e^2))
// 0.95 <= e <= 1.05 → 포물선 (p = 1)
// e > 1.05 → 쌍곡선 (a=2, b = a*sqrt(e^2-1))
function applyUnifiedEccentricity(e) {
  state.eUnified = Math.max(0, Math.min(3, e));
  if (state.eUnified < 0.95) {
    const a = 4;
    const b = a * Math.sqrt(Math.max(0, 1 - state.eUnified * state.eUnified));
    state.ea = a;
    state.eb = Math.max(0.5, b);
    setMode('ellipse');
  } else if (state.eUnified <= 1.05) {
    state.p = 1;
    setMode('parabola');
  } else {
    const a = 2;
    const b = a * Math.sqrt(Math.max(0, state.eUnified * state.eUnified - 1));
    state.ha = a;
    state.hb = Math.max(0.5, Math.min(6, b));
    setMode('hyperbola');
  }
  markDirty();
}

// === 캔버스 ===
let cw = 0, ch = 0;
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width; ch = rect.height;
}

// === 변환 ===
function fromX(x) { return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * cw; }
function fromY(y) { return ch - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * ch; }
function toX(px) { return VIEW.xMin + (px / cw) * (VIEW.xMax - VIEW.xMin); }
function toY(py) { return VIEW.yMin + ((ch - py) / ch) * (VIEW.yMax - VIEW.yMin); }

// === 포맷 ===
function fmt(n, digits) {
  const d = digits ?? 2;
  let s = n.toFixed(d);
  s = s.replace(/\.?0+$/, "");
  if (s === "-0") s = "0";
  return s;
}

// === 점 P 접근 ===
function getP() {
  if (state.mode === "parabola") return { x: state.pp_x, y: state.pp_y };
  if (state.mode === "ellipse") return { x: state.pe_x, y: state.pe_y };
  return { x: state.ph_x, y: state.ph_y };
}
function setP(x, y) {
  if (state.mode === "parabola") { state.pp_x = x; state.pp_y = y; }
  else if (state.mode === "ellipse") { state.pe_x = x; state.pe_y = y; }
  else { state.ph_x = x; state.ph_y = y; }
}

// === 곡선 위로 스냅 ===
function snapToCurve(x, y) {
  if (state.mode === "parabola") {
    const p = state.p;
    if (Math.abs(p) < 1e-6) return { x, y };
    // y² = 4px → x = y²/(4p)
    return { x: (y * y) / (4 * p), y };
  }
  if (state.mode === "ellipse") {
    const a = state.ea, b = state.eb;
    // 원점 기준 가장 가까운 타원 위 점(근사: 같은 각도의 곡선 위 점)
    const t = Math.atan2(y / b, x / a);
    return { x: a * Math.cos(t), y: b * Math.sin(t) };
  }
  // hyperbola: x²/a² - y²/b² = 1
  const a = state.ha, b = state.hb;
  // y 고정하고 x를 곡선 위로
  const sign = x >= 0 ? 1 : -1;
  const xc = sign * a * Math.sqrt(1 + (y * y) / (b * b));
  return { x: xc, y };
}

// === 그리기 ===
function drawAxes() {
  ctx.fillStyle = "rgba(252, 248, 235, 0.55)";
  ctx.fillRect(0, 0, cw, ch);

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

  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, fromY(0)); ctx.lineTo(cw, fromY(0));
  ctx.moveTo(fromX(0), 0); ctx.lineTo(fromX(0), ch);
  ctx.stroke();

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

  // 화살표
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

  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = "left";
  ctx.fillText("x", cw - 12, fromY(0) - 6);
  ctx.fillText("y", fromX(0) + 6, 12);
}

function drawParabolaCurve() {
  const p = state.p;
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (Math.abs(p) < 1e-6) {
    // p≈0이면 x=0 (퇴화)
    ctx.moveTo(fromX(0), 0); ctx.lineTo(fromX(0), ch);
    ctx.stroke();
    return;
  }
  // y² = 4px → 매개변수 y로 x = y²/(4p)
  const yMin = VIEW.yMin - 1, yMax = VIEW.yMax + 1;
  const N = 400;
  let first = true;
  for (let i = 0; i <= N; i++) {
    const y = yMin + (yMax - yMin) * (i / N);
    const x = (y * y) / (4 * p);
    if (x < VIEW.xMin - 5 || x > VIEW.xMax + 5) { first = true; continue; }
    const px = fromX(x), py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawEllipseCurve() {
  const a = state.ea, b = state.eb;
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  const N = 360;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const x = a * Math.cos(t);
    const y = b * Math.sin(t);
    const px = fromX(x), py = fromY(y);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawHyperbolaCurve() {
  const a = state.ha, b = state.hb;
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.4;
  // 두 가지: x = ±a cosh(t), y = b sinh(t)
  const tMax = 3.0;
  const N = 300;
  // 오른쪽 분기
  ctx.beginPath();
  let first = true;
  for (let i = -N; i <= N; i++) {
    const t = (i / N) * tMax;
    const x = a * Math.cosh(t);
    const y = b * Math.sinh(t);
    if (x > VIEW.xMax + 2 || x < VIEW.xMin - 2 || y > VIEW.yMax + 2 || y < VIEW.yMin - 2) {
      first = true; continue;
    }
    const px = fromX(x), py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // 왼쪽 분기
  ctx.beginPath();
  first = true;
  for (let i = -N; i <= N; i++) {
    const t = (i / N) * tMax;
    const x = -a * Math.cosh(t);
    const y = b * Math.sinh(t);
    if (x > VIEW.xMax + 2 || x < VIEW.xMin - 2 || y > VIEW.yMax + 2 || y < VIEW.yMin - 2) {
      first = true; continue;
    }
    const px = fromX(x), py = fromY(y);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawAsymptotes() {
  if (!state.asymp) return;
  const a = state.ha, b = state.hb;
  const k = b / a;
  ctx.strokeStyle = COLORS.asymp;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  // y = kx → 두 점 (xMin, k*xMin), (xMax, k*xMax)
  ctx.moveTo(fromX(VIEW.xMin), fromY(k * VIEW.xMin));
  ctx.lineTo(fromX(VIEW.xMax), fromY(k * VIEW.xMax));
  ctx.moveTo(fromX(VIEW.xMin), fromY(-k * VIEW.xMin));
  ctx.lineTo(fromX(VIEW.xMax), fromY(-k * VIEW.xMax));
  ctx.stroke();
  ctx.setLineDash([]);

  // 라벨
  ctx.fillStyle = COLORS.asymp;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  // y = kx (positive asymptote)
  const kPos = Math.abs(k - 1) < 1e-9 ? "x" : Math.abs(k + 1) < 1e-9 ? "-x" : `${fmt(k, 2)}x`;
  // y = -kx (negative asymptote)
  const kNeg = Math.abs(k - 1) < 1e-9 ? "-x" : Math.abs(k + 1) < 1e-9 ? "x" : `-${fmt(k, 2)}x`;
  ctx.fillText(`y = ${kPos}`, fromX(VIEW.xMax * 0.85), fromY(k * VIEW.xMax * 0.85) - 6);
  ctx.fillText(`y = ${kNeg}`, fromX(VIEW.xMax * 0.85), fromY(-k * VIEW.xMax * 0.85) + 14);
}

function drawDirectrix() {
  if (!state.focusOn) return;
  // x = -p
  const p = state.p;
  const xd = -p;
  ctx.strokeStyle = COLORS.directrix;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(fromX(xd), 0);
  ctx.lineTo(fromX(xd), ch);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.directrix;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`x = ${fmt(xd, 2)} (준선)`, fromX(xd) + 6, 16);
}

function drawFocus(x, y, label) {
  const cx = fromX(x), cy = fromY(y);
  ctx.fillStyle = COLORS.focus;
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = COLORS.focus;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, cx + 8, cy - 6);
  }
}

function drawPointP(x, y) {
  const cx = fromX(x), cy = fromY(y);
  ctx.fillStyle = COLORS.pointP;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`P(${fmt(x, 2)}, ${fmt(y, 2)})`, cx + 10, cy - 8);
}

function drawDistanceLine(x1, y1, x2, y2, color, dist, label) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(fromX(x1), fromY(y1));
  ctx.lineTo(fromX(x2), fromY(y2));
  ctx.stroke();
  ctx.setLineDash([]);
  if (label) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    ctx.fillStyle = color;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${label} = ${fmt(dist, 2)}`, fromX(mx) + 6, fromY(my) - 4);
  }
}

// === 메인 렌더 ===
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  drawAxes();

  if (state.mode === "parabola") renderParabola();
  else if (state.mode === "ellipse") renderEllipse();
  else renderHyperbola();

  updateOutputs();
}

function renderParabola() {
  const p = state.p;
  drawDirectrix();
  drawParabolaCurve();

  // 초점 (p, 0)
  if (state.focusOn) drawFocus(p, 0, `F(${fmt(p, 2)}, 0)`);

  // 점 P + 거리선
  const P = getP();
  if (state.defOn) {
    // PF
    const dPF = Math.hypot(P.x - p, P.y);
    drawDistanceLine(P.x, P.y, p, 0, COLORS.dist1, dPF, "PF");
    // 준선까지: 수선의 발 (-p, P.y)
    const dPD = Math.abs(P.x - (-p));
    drawDistanceLine(P.x, P.y, -p, P.y, COLORS.directrix, dPD, "PD");
    // 정의 메시지
    const eq = Math.abs(dPF - dPD) < 0.05;
    defBadge.innerHTML = texHtml(`<span class="em">$\\overline{PF} = \\overline{PD}$</span>: <strong>${fmt(dPF, 2)}</strong> vs <strong>${fmt(dPD, 2)}</strong>` +
      (eq ? "  ← 곡선 위" : `  (차 ${fmt(dPF - dPD, 2)})`));
  } else {
    defBadge.innerHTML = texHtml(`포물선: $\\overline{PF} = $ (점→준선 거리)`);
  }
  drawPointP(P.x, P.y);
}

function renderEllipse() {
  const a = state.ea, b = state.eb;
  const c = Math.sqrt(Math.max(0, a * a - b * b));
  drawEllipseCurve();

  // 초점 (±c, 0)
  if (state.focusOn) {
    drawFocus(c, 0, `F₂(${fmt(c, 2)}, 0)`);
    drawFocus(-c, 0, `F₁(${fmt(-c, 2)}, 0)`);
    // 장축·단축 표시
    ctx.strokeStyle = COLORS.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(fromX(-a), fromY(0)); ctx.lineTo(fromX(a), fromY(0));
    ctx.moveTo(fromX(0), fromY(-b)); ctx.lineTo(fromX(0), fromY(b));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const P = getP();
  if (state.defOn) {
    const d1 = Math.hypot(P.x - (-c), P.y);
    const d2 = Math.hypot(P.x - c, P.y);
    drawDistanceLine(P.x, P.y, -c, 0, COLORS.dist1, d1, "PF₁");
    drawDistanceLine(P.x, P.y, c, 0, COLORS.dist2, d2, "PF₂");
    const sum = d1 + d2;
    const eq = Math.abs(sum - 2 * a) < 0.08;
    defBadge.innerHTML = texHtml(`<span class="em">$\\overline{PF_1} + \\overline{PF_2} = ${fmt(sum, 2)}$</span> · $2a = ${fmt(2 * a, 2)}$` +
      (eq ? "  ← 곡선 위" : `  (차 ${fmt(sum - 2 * a, 2)})`));
  } else {
    defBadge.innerHTML = texHtml(`타원: $\\overline{PF_1} + \\overline{PF_2} = 2a$ (일정)`);
  }
  drawPointP(P.x, P.y);
}

function renderHyperbola() {
  const a = state.ha, b = state.hb;
  const c = Math.sqrt(a * a + b * b);
  drawAsymptotes();
  drawHyperbolaCurve();

  if (state.focusOn) {
    drawFocus(c, 0, `F₂(${fmt(c, 2)}, 0)`);
    drawFocus(-c, 0, `F₁(${fmt(-c, 2)}, 0)`);
    // 꼭짓점 표시
    ctx.fillStyle = COLORS.muted;
    ctx.font = "10.5px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`(${fmt(a, 1)}, 0)`, fromX(a), fromY(0) + 22);
    ctx.fillText(`(${fmt(-a, 1)}, 0)`, fromX(-a), fromY(0) + 22);
  }

  const P = getP();
  if (state.defOn) {
    const d1 = Math.hypot(P.x - (-c), P.y);
    const d2 = Math.hypot(P.x - c, P.y);
    drawDistanceLine(P.x, P.y, -c, 0, COLORS.dist1, d1, "PF₁");
    drawDistanceLine(P.x, P.y, c, 0, COLORS.dist2, d2, "PF₂");
    const diff = Math.abs(d1 - d2);
    const eq = Math.abs(diff - 2 * a) < 0.08;
    defBadge.innerHTML = texHtml(`<span class="em">$|\\overline{PF_1} - \\overline{PF_2}| = ${fmt(diff, 2)}$</span> · $2a = ${fmt(2 * a, 2)}$` +
      (eq ? "  ← 곡선 위" : `  (차 ${fmt(diff - 2 * a, 2)})`));
  } else {
    defBadge.innerHTML = texHtml(`쌍곡선: $|\\overline{PF_1} - \\overline{PF_2}| = 2a$ (일정)`);
  }
  drawPointP(P.x, P.y);
}


// === KaTeX 인라인 렌더 헬퍼: $..$ 마커 → renderToString ===
function texHtml(html) {
  if (!katexReady || !window.katex) return html;
  return html.replace(/\$([^$]+)\$/g, (_, tex) => {
    try { return window.katex.renderToString(tex, { throwOnError: false }); }
    catch(_) { return tex; }
  });
}

// === KaTeX 출력 ===
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) { katexReady = true; clearInterval(t); cb(); }
  }, 30);
}

function renderTex(elem, tex) {
  if (!katexReady) { elem.textContent = tex; return; }
  try { katex.render(tex, elem, { throwOnError: false }); }
  catch (_) { elem.textContent = tex; }
}

function updateOutputs() {
  // 슬라이더 라벨
  pValEl.textContent = fmt(state.p, 1);
  eaValEl.textContent = fmt(state.ea, 1);
  ebValEl.textContent = fmt(state.eb, 1);
  haValEl.textContent = fmt(state.ha, 1);
  hbValEl.textContent = fmt(state.hb, 1);

  // 범례
  lgDirectrix.style.display = (state.mode === "parabola" && state.focusOn) ? "" : "none";
  lgAsymp.style.display = (state.mode === "hyperbola" && state.asymp) ? "" : "none";

  // 상태 표
  if (state.mode === "parabola") {
    const p = state.p;
    {
      const fp = 4 * p;
      const lead = Math.abs(fp - 1) < 1e-9 ? "" : Math.abs(fp + 1) < 1e-9 ? "-" : `${fmt(fp, 2)}\\,`;
      renderTex(statusStd, `y^2 = ${lead}x`);
    }
    renderTex(statusFocus, `(${fmt(p, 2)},\\ 0)`);
    statusExtraLabel.textContent = "준선";
    renderTex(statusExtra, `x = ${fmt(-p, 2)}`);
    renderTex(statusEcc, `e = 1`);
  } else if (state.mode === "ellipse") {
    const a = state.ea, b = state.eb;
    // a > b 강제 표시 — 작은 쪽 swap 안 하고 식 그대로 쓰되 c² = |a² - b²|
    const aBig = Math.max(a, b), bSmall = Math.min(a, b);
    const c = Math.sqrt(aBig * aBig - bSmall * bSmall);
    renderTex(statusStd, `\\dfrac{x^2}{${fmt(a * a, 2)}} + \\dfrac{y^2}{${fmt(b * b, 2)}} = 1`);
    if (a >= b) {
      renderTex(statusFocus, `(\\pm ${fmt(c, 2)},\\ 0)`);
    } else {
      renderTex(statusFocus, `(0,\\ \\pm ${fmt(c, 2)})`);
    }
    statusExtraLabel.textContent = "장축 / 단축";
    renderTex(statusExtra, `2a = ${fmt(2 * aBig, 2)},\\ 2b = ${fmt(2 * bSmall, 2)}`);
    renderTex(statusEcc, `e = ${fmt(c / aBig, 3)}`);
  } else {
    const a = state.ha, b = state.hb;
    const c = Math.sqrt(a * a + b * b);
    renderTex(statusStd, `\\dfrac{x^2}{${fmt(a * a, 2)}} - \\dfrac{y^2}{${fmt(b * b, 2)}} = 1`);
    renderTex(statusFocus, `(\\pm ${fmt(c, 2)},\\ 0)`);
    statusExtraLabel.textContent = "점근선";
    {
      const k = b / a;
      const kStr = Math.abs(k - 1) < 1e-9 ? "" : `${fmt(k, 3)}\\,`;
      renderTex(statusExtra, `y = \\pm ${kStr}x`);
    }
    renderTex(statusEcc, `e = ${fmt(c / a, 3)}`);
  }
}

// === 모드 전환 ===
function setMode(mode) {
  state.mode = mode;
  modeTabs.querySelectorAll(".mode-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  panelP.classList.toggle("hidden", mode !== "parabola");
  panelE.classList.toggle("hidden", mode !== "ellipse");
  panelH.classList.toggle("hidden", mode !== "hyperbola");
  markDirty();
}

modeTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-tab");
  if (!btn) return;
  setMode(btn.dataset.mode);
  saveStateDebounced();
});

// === 슬라이더 ===
pSlider.addEventListener("input", () => {
  state.p = parseFloat(pSlider.value);
  if (Math.abs(state.p) < 0.05) state.p = state.p < 0 ? -0.1 : 0.1;
  markDirty(); saveStateDebounced();
});

eaSlider.addEventListener("input", () => {
  state.ea = parseFloat(eaSlider.value);
  markDirty(); saveStateDebounced();
});
ebSlider.addEventListener("input", () => {
  state.eb = parseFloat(ebSlider.value);
  markDirty(); saveStateDebounced();
});

haSlider.addEventListener("input", () => {
  state.ha = parseFloat(haSlider.value);
  markDirty(); saveStateDebounced();
});
hbSlider.addEventListener("input", () => {
  state.hb = parseFloat(hbSlider.value);
  markDirty(); saveStateDebounced();
});

asympToggle.addEventListener("change", () => {
  state.asymp = asympToggle.checked;
  markDirty(); saveStateDebounced();
});

defToggle.addEventListener("change", () => {
  state.defOn = defToggle.checked;
  markDirty(); saveStateDebounced();
});
focusToggle.addEventListener("change", () => {
  state.focusOn = focusToggle.checked;
  markDirty(); saveStateDebounced();
});
snapToggle.addEventListener("change", () => {
  state.snap = snapToggle.checked;
  if (state.snap) {
    const P = getP();
    const s = snapToCurve(P.x, P.y);
    setP(s.x, s.y);
  }
  markDirty(); saveStateDebounced();
});

// 통합 이심률 슬라이더
const eUniSlider = document.getElementById("eUniSlider");
const eUniValEl = document.getElementById("eUniVal");
if (eUniSlider) {
  eUniSlider.addEventListener("input", () => {
    const v = parseFloat(eUniSlider.value);
    if (eUniValEl) eUniValEl.textContent = fmt(v, 2);
    applyUnifiedEccentricity(v);
    saveStateDebounced();
  });
}

// === 리셋 ===
function reset() {
  Object.assign(state, {
    mode: DEFAULTS.mode,
    p: DEFAULTS.p,
    ea: DEFAULTS.ea, eb: DEFAULTS.eb,
    ha: DEFAULTS.ha, hb: DEFAULTS.hb,
    asymp: DEFAULTS.asymp,
    defOn: DEFAULTS.defOn,
    focusOn: DEFAULTS.focusOn,
    snap: DEFAULTS.snap,
    pp_x: DEFAULTS.pp_x, pp_y: DEFAULTS.pp_y,
    pe_x: DEFAULTS.pe_x, pe_y: DEFAULTS.pe_y,
    ph_x: DEFAULTS.ph_x, ph_y: DEFAULTS.ph_y,
  });
  pSlider.value = state.p;
  eaSlider.value = state.ea; ebSlider.value = state.eb;
  haSlider.value = state.ha; hbSlider.value = state.hb;
  asympToggle.checked = state.asymp;
  defToggle.checked = state.defOn;
  focusToggle.checked = state.focusOn;
  snapToggle.checked = state.snap;
  setMode(DEFAULTS.mode);
  markDirty(); saveStateDebounced();
}
resetBtn.addEventListener("click", reset);

// === 점 P 드래그 ===
function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX ?? (e.touches && e.touches[0].clientX)) - rect.left;
  const py = (e.clientY ?? (e.touches && e.touches[0].clientY)) - rect.top;
  return { px, py };
}
const HIT2 = 16 * 16;

canvas.addEventListener("mousedown", (e) => {
  const { px, py } = getMousePos(e);
  const P = getP();
  const dx = px - fromX(P.x), dy = py - fromY(P.y);
  if (dx * dx + dy * dy < HIT2) {
    state.dragging = true;
    canvas.classList.add("dragging");
    e.preventDefault();
  } else {
    // 빈 곳 클릭 → 점 P를 그 자리로 이동
    let wx = toX(px), wy = toY(py);
    if (state.snap) {
      const s = snapToCurve(wx, wy);
      wx = s.x; wy = s.y;
    }
    setP(wx, wy);
    markDirty(); saveStateDebounced();
  }
});

window.addEventListener("mousemove", (e) => {
  if (!state.dragging) return;
  const { px, py } = getMousePos(e);
  let wx = toX(px), wy = toY(py);
  if (state.snap) {
    const s = snapToCurve(wx, wy);
    wx = s.x; wy = s.y;
  }
  // 시야 안으로 클램프
  wx = Math.max(VIEW.xMin + 0.2, Math.min(VIEW.xMax - 0.2, wx));
  wy = Math.max(VIEW.yMin + 0.2, Math.min(VIEW.yMax - 0.2, wy));
  setP(wx, wy);
  markDirty();
});

window.addEventListener("mouseup", () => {
  if (state.dragging) {
    state.dragging = false;
    canvas.classList.remove("dragging");
    saveStateDebounced();
  }
});

// === 키보드 ===
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { setMode("parabola"); saveStateDebounced(); return; }
  if (e.key === "2") { setMode("ellipse"); saveStateDebounced(); return; }
  if (e.key === "3") { setMode("hyperbola"); saveStateDebounced(); return; }
  if (e.key === "r" || e.key === "R") { reset(); return; }
  if (e.key === " ") {
    e.preventDefault();
    defToggle.checked = !defToggle.checked;
    state.defOn = defToggle.checked;
    markDirty(); saveStateDebounced();
    return;
  }

  const big = e.shiftKey;
  const step = big ? 0.5 : 0.1;

  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const d = e.key === "ArrowLeft" ? -step : step;
    if (state.mode === "parabola") {
      state.p = Math.max(-3, Math.min(3, state.p + d));
      if (Math.abs(state.p) < 0.05) state.p = state.p < 0 ? -0.1 : 0.1;
      pSlider.value = state.p;
    } else if (state.mode === "ellipse") {
      state.ea = Math.max(1.5, Math.min(8, state.ea + d));
      eaSlider.value = state.ea;
    } else {
      state.ha = Math.max(0.5, Math.min(6, state.ha + d));
      haSlider.value = state.ha;
    }
    markDirty(); saveStateDebounced();
    return;
  }
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    e.preventDefault();
    const d = e.key === "ArrowDown" ? -step : step;
    if (state.mode === "ellipse") {
      state.eb = Math.max(0.5, Math.min(7, state.eb + d));
      ebSlider.value = state.eb;
    } else if (state.mode === "hyperbola") {
      state.hb = Math.max(0.5, Math.min(6, state.hb + d));
      hbSlider.value = state.hb;
    }
    markDirty(); saveStateDebounced();
  }
});

window.addEventListener("resize", () => markDirty());

// === rAF 루프 ===
function loop() {
  if (dirty) { render(); dirty = false; }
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
      p: state.p,
      ea: state.ea, eb: state.eb,
      ha: state.ha, hb: state.hb,
      asymp: state.asymp,
      defOn: state.defOn,
      focusOn: state.focusOn,
      snap: state.snap,
      pp_x: state.pp_x, pp_y: state.pp_y,
      pe_x: state.pe_x, pe_y: state.pe_y,
      ph_x: state.ph_x, ph_y: state.ph_y,
    });
  }, 200);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        const keys = ["mode","p","ea","eb","ha","hb","asymp","defOn","focusOn","snap",
                      "pp_x","pp_y","pe_x","pe_y","ph_x","ph_y"];
        for (const k of keys) if (s[k] !== undefined) state[k] = s[k];
      }
    } catch (_) {}
    pSlider.value = state.p;
    eaSlider.value = state.ea; ebSlider.value = state.eb;
    haSlider.value = state.ha; hbSlider.value = state.hb;
    asympToggle.checked = state.asymp;
    defToggle.checked = state.defOn;
    focusToggle.checked = state.focusOn;
    snapToggle.checked = state.snap;
    setMode(state.mode);
    markDirty();
  });
}

// === 부트 ===
setMode(state.mode);
loop();
whenKatex(() => { markDirty(); });
