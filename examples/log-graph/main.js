// 로그함수와 지수함수의 대칭 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 핵심 메시지: 로그함수 y = log_a x 는 지수함수 y = a^x 의 역함수.
// → 직선 y = x 에 대해 거울처럼 대칭.
//
// 인터랙션:
//   - a 슬라이더(밑)
//   - a < 1 모드 토글
//   - a 점프 버튼 (2, e, 10)
//   - y = x 대칭선 토글
//   - 로그 정의 카드 토글
//   - 캔버스 위 점 드래그 → 대응 대칭점 깜빡임

// ---------- 상수 ----------

const E_VAL = Math.E; // 2.718281828...

// 보기 영역(좌표 단위) — let 으로 변경하여 a 따라 자동 조정
let VIEW = { xMin: -2.5, xMax: 6.5, yMin: -2.5, yMax: 6.5 };

// 밑 a에 따라 적절한 뷰포트 계산
function computeViewForA(a) {
  if (a >= 8) {
    // 큰 a: x를 -1~3, y를 -1~6 (a^x가 빠르게 커짐)
    return { xMin: -1.5, xMax: 4.5, yMin: -1.5, yMax: 8 };
  }
  if (a >= 1.5) {
    return { xMin: -2.5, xMax: 6.5, yMin: -2.5, yMax: 6.5 };
  }
  if (a >= 1.05) {
    // a 가 1에 가까움: 천천히 자라므로 x 범위 확장
    return { xMin: -3, xMax: 12, yMin: -2, yMax: 6 };
  }
  // a < 1: 좌측 영역(x < 0)에서 곡선이 큼 → 동일 대칭
  if (a > 0.7) {
    return { xMin: -3, xMax: 12, yMin: -2, yMax: 6 };
  }
  // 0 < a ≤ 0.7
  return { xMin: -2.5, xMax: 6.5, yMin: -2.5, yMax: 6.5 };
}

const POINT_HIT_RADIUS = 14; // px

// ---------- 상태 ----------

const state = {
  a: 2.0,
  aLessThan1: false,        // a < 1 모드
  showSym: true,             // y = x 대칭선
  showDef: true,             // 로그 정의 카드 — 기본 ON
  // 드래그 점: 지수곡선 위의 x 좌표 (점 P = (px, a^px))
  px: 1.0,
  flashTimer: 0,             // 0~1, 1이면 막 클릭됨, 시간 따라 감소
  isDragging: false,
  symAnimTimer: 0,           // y=x 대칭 강조 애니메이션 (0~1, 1=막 시작)
};

// ---------- DOM 참조 ----------

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a-slider");
const aVal = document.getElementById("a-val");
const aLessChk = document.getElementById("a-lt-1");
const showSymChk = document.getElementById("show-sym");
const showDefChk = document.getElementById("show-def");
const symLegend = document.getElementById("sym-legend");
const defModal = document.getElementById("def-modal");
const defClose = document.getElementById("def-close");
const pointMap = document.getElementById("point-map");
const jumpBtns = Array.from(document.querySelectorAll("[data-jump]"));

// 공식 출력 대상
const eqTargets = {
  def: document.getElementById("eq-def"),
  prod: document.getElementById("eq-prod"),
  pow: document.getElementById("eq-pow"),
  base: document.getElementById("eq-base"),
  id: document.getElementById("eq-id"),
  warn: document.getElementById("eq-warn"),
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

function renderFormulas() {
  renderTeX(eqTargets.def, "y = \\log_a x \\iff a^y = x", true);
  renderTeX(eqTargets.prod, "\\log_a (xy) = \\log_a x + \\log_a y");
  renderTeX(eqTargets.pow, "\\log_a x^n = n \\log_a x");
  renderTeX(eqTargets.base, "\\log_a x = \\dfrac{\\log_b x}{\\log_b a}");
  renderTeX(eqTargets.id, "\\log_a 1 = 0,\\quad \\log_a a = 1");
  renderTeX(
    eqTargets.warn,
    "\\log_a (x+y) \\neq \\log_a x + \\log_a y",
  );
}

function renderDefModal() {
  renderTeX(
    document.getElementById("def-eq-1"),
    `y = \\log_${formatAForTeX(state.a)} x \\iff ${formatAForTeX(state.a)}^y = x`,
    true,
  );
  renderTeX(
    document.getElementById("def-eq-2"),
    `\\text{현재 } a = ${formatA(state.a)}`,
    false,
  );
}

function formatAForTeX(a) {
  // KaTeX에서 밑 영역 표시용
  if (Math.abs(a - E_VAL) < 0.001) return "e";
  if (Math.abs(a - 10) < 0.001) return "{10}";
  if (Math.abs(a - 2) < 0.001) return "2";
  return `{${a.toFixed(2)}}`;
}

function formatA(a) {
  if (Math.abs(a - E_VAL) < 0.001) return "e ≈ 2.718";
  return a.toFixed(2);
}

// ---------- DPR 캔버스 ----------

let cssW = 800;
let cssH = 600;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cssW = Math.max(200, rect.width);
  cssH = Math.max(200, rect.height);
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  markDirty();
}

// ---------- 좌표 변환 ----------

function fromX(x) {
  return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * cssW;
}
function fromY(y) {
  return cssH - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * cssH;
}
function toX(px) {
  return VIEW.xMin + (px / cssW) * (VIEW.xMax - VIEW.xMin);
}
function toY(py) {
  return VIEW.yMin + ((cssH - py) / cssH) * (VIEW.yMax - VIEW.yMin);
}

// ---------- rAF + dirty 루프 ----------

let dirty = true;
let needsAnim = false;

function markDirty() {
  dirty = true;
}

function loop() {
  if (state.flashTimer > 0) {
    state.flashTimer = Math.max(0, state.flashTimer - 0.025);
    dirty = true;
    needsAnim = state.flashTimer > 0;
  }
  if (state.symAnimTimer > 0) {
    state.symAnimTimer = Math.max(0, state.symAnimTimer - 0.012);
    dirty = true;
  }
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 렌더 ----------


// P2 (pass7): 상단 x축 컬러 띠 — 정수 위치마다 색 마커. 학생이 좌표를 시각적으로 인식하기 쉽게.
function drawXAxisColorBand() {
  if (typeof cssW !== 'number' || typeof cssH !== 'number') return;
  if (typeof VIEW === 'undefined' || !VIEW) return;
  const cols = ['#1F3A5F','#C75D2C','#6B7E4E','#D4A35C','#B89A6F','#475569','#94A3B8','#0E9F6E'];
  ctx.save();
  ctx.lineWidth = 4;
  ctx.lineCap = 'butt';
  let i = 0;
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    const px = fromX(x);
    ctx.strokeStyle = cols[Math.abs(x) % cols.length];
    ctx.beginPath();
    ctx.moveTo(px - 7, 6);
    ctx.lineTo(px + 7, 6);
    ctx.stroke();
    i++;
  }
  // 좌측 라벨
  ctx.fillStyle = '#8B7355';
  ctx.font = '11px D2Coding, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('x축 색 마커', 8, 14);
  ctx.restore();
}


// P2 (pass8): 가로 8색 부드러운 띠 (배수/십진 척도의 시각적 은유) — 로그함수 학습 보조
function drawDecadeBg() {
  if (typeof cssW !== 'number' || typeof cssH !== 'number') return;
  const cols = ['rgba(31,58,95,0.06)','rgba(199,93,44,0.05)','rgba(107,126,78,0.06)','rgba(212,163,92,0.05)',
                'rgba(184,154,111,0.05)','rgba(71,85,105,0.05)','rgba(148,163,184,0.06)','rgba(14,159,110,0.05)'];
  const rows = 8;
  const rowH = cssH / rows;
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(0, i * rowH, cssW, rowH);
  }
}

function render() {
  ctx.clearRect(0, 0, cssW, cssH);

  drawDecadeBg();
  drawGrid();
  drawAxes();
  if (state.showSym) drawSymmetryLine();
  drawExpCurve();
  drawLogCurve();
  drawAxisLabels();
  drawPointAndMirror();
}

function drawGrid() {
  ctx.strokeStyle = "#EFE7D2";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    if (x === 0) continue;
    const px = fromX(x);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, cssH);
  }
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y++) {
    if (y === 0) continue;
    const py = fromY(y);
    ctx.moveTo(0, py);
    ctx.lineTo(cssW, py);
  }
  ctx.stroke();
}

function drawAxes() {
  const x0 = fromX(0);
  const y0 = fromY(0);
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  // x축
  ctx.moveTo(0, y0);
  ctx.lineTo(cssW, y0);
  // y축
  ctx.moveTo(x0, 0);
  ctx.lineTo(x0, cssH);
  ctx.stroke();

  // 화살표
  ctx.fillStyle = "#2A2520";
  ctx.beginPath();
  ctx.moveTo(cssW - 2, y0);
  ctx.lineTo(cssW - 10, y0 - 5);
  ctx.lineTo(cssW - 10, y0 + 5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0, 2);
  ctx.lineTo(x0 - 5, 10);
  ctx.lineTo(x0 + 5, 10);
  ctx.closePath();
  ctx.fill();

  // 눈금
  ctx.strokeStyle = "#2A2520";
  ctx.fillStyle = "#4A413A";
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    if (x === 0) continue;
    const px = fromX(x);
    ctx.beginPath();
    ctx.moveTo(px, y0 - 3);
    ctx.lineTo(px, y0 + 3);
    ctx.stroke();
    ctx.fillText(String(x), px, y0 + 5);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y++) {
    if (y === 0) continue;
    const py = fromY(y);
    ctx.beginPath();
    ctx.moveTo(x0 - 3, py);
    ctx.lineTo(x0 + 3, py);
    ctx.stroke();
    ctx.fillText(String(y), x0 - 6, py);
  }

  // 원점 O
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("O", x0 - 6, y0 + 4);
}

function drawAxisLabels() {
  ctx.fillStyle = "#4A413A";
  ctx.font = "italic 13px 'Pretendard', sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("x", cssW - 6, fromY(0) + 6);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("y", fromX(0) + 6, 6);
}

function drawSymmetryLine() {
  const a = Math.min(VIEW.xMin, VIEW.yMin);
  const b = Math.max(VIEW.xMax, VIEW.yMax);
  ctx.strokeStyle = "#B89A6F";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(fromX(a), fromY(a));
  ctx.lineTo(fromX(b), fromY(b));
  ctx.stroke();
  ctx.setLineDash([]);

  // 라벨
  ctx.fillStyle = "#B89A6F";
  ctx.font = "italic 12px 'Pretendard', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  const lx = Math.min(VIEW.xMax - 0.4, 5.6);
  ctx.fillText("y = x", fromX(lx), fromY(lx) - 6);
}

function drawExpCurve() {
  ctx.strokeStyle = "#6B7E4E";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  let started = false;
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const x = VIEW.xMin + (i / steps) * (VIEW.xMax - VIEW.xMin);
    const y = Math.pow(state.a, x);
    if (!isFinite(y)) continue;
    const py = fromY(y);
    if (py < -50 || py > cssH + 50) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(fromX(x), py);
      started = true;
    } else {
      ctx.lineTo(fromX(x), py);
    }
  }
  ctx.stroke();

  // (0, 1) 강조
  const x0 = fromX(0);
  const y1 = fromY(1);
  ctx.fillStyle = "#6B7E4E";
  ctx.beginPath();
  ctx.arc(x0, y1, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 라벨 — 곡선 우상단
  let lx = 0, ly = 0;
  for (let xt = VIEW.xMax; xt > VIEW.xMin; xt -= 0.1) {
    const yt = Math.pow(state.a, xt);
    if (yt <= VIEW.yMax - 0.4 && yt >= VIEW.yMin) {
      lx = xt;
      ly = yt;
      break;
    }
  }
  if (lx !== 0) {
    ctx.fillStyle = "#6B7E4E";
    ctx.font = "bold 13px 'Pretendard', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath("y = a^x") : "y = a^x"), fromX(lx) + 6, fromY(ly) - 6);
;
  }
}

function drawLogCurve() {
  ctx.strokeStyle = "#C75D2C";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  let started = false;
  const steps = 240;
  // x > 0 영역에서만
  for (let i = 0; i <= steps; i++) {
    const x = 0.001 + (i / steps) * (VIEW.xMax - 0.001);
    if (x <= 0) continue;
    const y = Math.log(x) / Math.log(state.a);
    if (!isFinite(y)) continue;
    const py = fromY(y);
    if (py < -50 || py > cssH + 50) {
      started = false;
      continue;
    }
    const px = fromX(x);
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  // (1, 0) 강조
  const x1 = fromX(1);
  const y0 = fromY(0);
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath();
  ctx.arc(x1, y0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 라벨
  let lx = 0, ly = 0;
  for (let xt = VIEW.xMax; xt > 0.01; xt -= 0.1) {
    const yt = Math.log(xt) / Math.log(state.a);
    if (yt <= VIEW.yMax - 0.4 && yt >= VIEW.yMin + 0.4) {
      lx = xt;
      ly = yt;
      break;
    }
  }
  if (lx !== 0) {
    ctx.fillStyle = "#C75D2C";
    ctx.font = "bold 13px 'Pretendard', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("y = log_a x", fromX(lx) + 6, fromY(ly) + 4);
  }
}

function drawPointAndMirror() {
  const px = state.px;
  const py = Math.pow(state.a, px);

  // 점 P 가 보기 영역 안에 있는지
  if (py < VIEW.yMin || py > VIEW.yMax) return;

  const sx = fromX(px);
  const sy = fromY(py);

  // 대칭점 P' = (a^x, x) — 로그곡선 위
  const mpx = py;
  const mpy = px;
  const msx = fromX(mpx);
  const msy = fromY(mpy);

  // 잇는 점선 (대칭) — y = x 에 직각으로 만나는 모습
  if (state.showSym) {
    ctx.strokeStyle = "rgba(184, 154, 111, 0.6)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(msx, msy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // y=x 대칭 강조 애니메이션: P→y=x 의 중점, P'→중점 으로 선분이 그려졌다 사라짐
  if (state.symAnimTimer > 0) {
    const t = 1 - state.symAnimTimer; // 0→1 (앞쪽)
    // P 와 P' 의 y=x 위 중점 = ( (px+py)/2, (px+py)/2 )
    const midX = (px + py) / 2;
    const mx = fromX(midX);
    const my = fromY(midX);
    // P → mid 까지 선분 (t 가 늘어날수록 더 길게)
    const grow = Math.min(1, t * 2); // 앞 절반에서 자람
    const fade = Math.min(1, Math.max(0, 2 * (1 - t))); // 뒤쪽에서 사라짐
    ctx.strokeStyle = `rgba(199, 93, 44, ${0.85 * fade})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([]);
    // P 에서 mid 로
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (mx - sx) * grow, sy + (my - sy) * grow);
    ctx.stroke();
    // P' 에서 mid 로
    if (mpx > 0 && mpx < VIEW.xMax) {
      ctx.beginPath();
      ctx.moveTo(msx, msy);
      ctx.lineTo(msx + (mx - msx) * grow, msy + (my - msy) * grow);
      ctx.stroke();
    }
  }

  // 대칭점 깜빡임
  const flashAlpha = state.isDragging ? 0.85 : 0.4 + 0.6 * state.flashTimer;
  if (mpx > 0 && mpx < VIEW.xMax) {
    // 펄스 링
    if (state.flashTimer > 0) {
      const ringR = 8 + 14 * (1 - state.flashTimer);
      ctx.strokeStyle = `rgba(199, 93, 44, ${state.flashTimer})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(msx, msy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 본 점
    ctx.fillStyle = `rgba(199, 93, 44, ${flashAlpha})`;
    ctx.beginPath();
    ctx.arc(msx, msy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2A2520";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 지수곡선 위 점 P (드래그 핸들)
  ctx.fillStyle = "#6B7E4E";
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 좌표 라벨
  ctx.fillStyle = "#2A2520";
  ctx.font = "12px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `P (${px.toFixed(2)}, ${py.toFixed(2)})`,
    sx + 10,
    sy - 8,
  );
  if (mpx > 0 && mpx < VIEW.xMax) {
    ctx.fillStyle = "#C75D2C";
    ctx.fillText(
      `P' (${mpx.toFixed(2)}, ${mpy.toFixed(2)})`,
      msx + 10,
      msy + 16,
    );
  }
}

// ---------- 인터랙션: 드래그 ----------

function pickPoint(mx, my) {
  const sx = fromX(state.px);
  const sy = fromY(Math.pow(state.a, state.px));
  const dx = mx - sx;
  const dy = my - sy;
  return Math.sqrt(dx * dx + dy * dy) <= POINT_HIT_RADIUS;
}

function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX !== undefined ? e.clientX : e.touches[0].clientX) - rect.left;
  const y = (e.clientY !== undefined ? e.clientY : e.touches[0].clientY) - rect.top;
  return { x, y };
}

function startDrag(e) {
  const { x, y } = getMousePos(e);
  if (pickPoint(x, y)) {
    state.isDragging = true;
    state.flashTimer = 1;
    state.symAnimTimer = 1;  // P 클릭 시 대칭 애니메이션 트리거
    canvas.classList.add("dragging");
    e.preventDefault();
  } else {
    // 캔버스 빈 곳 클릭 — 가까운 x로 점 이동
    const newX = toX(x);
    if (newX > VIEW.xMin + 0.2 && newX < VIEW.xMax - 0.2) {
      state.px = clampPx(newX);
      state.flashTimer = 1;
      updatePointMap();
      markDirty();
    }
  }
}

function moveDrag(e) {
  if (!state.isDragging) return;
  const { x, y } = getMousePos(e);
  // 드래그 시 x 좌표를 마우스 위치로 — y는 곡선이 결정
  const newX = toX(x);
  state.px = clampPx(newX);
  state.flashTimer = 1;
  updatePointMap();
  markDirty();
  e.preventDefault();
}

function endDrag() {
  if (state.isDragging) {
    state.isDragging = false;
    canvas.classList.remove("dragging");
    saveState();
  }
}

function clampPx(x) {
  // 점이 보기 영역 밖으로 나가지 않도록
  let lo = VIEW.xMin + 0.2;
  let hi = VIEW.xMax - 0.2;
  // 또한 a^x 가 [yMin+ε, yMax-ε] 안에 들어오도록
  // 그리고 대칭점 P' = (a^x, x) 의 x좌표 a^x > 0.05 (로그 미정의 영역 차단)
  const yMaxClip = VIEW.yMax - 0.3;
  const yMinClip = Math.max(0.05, 0.2); // a^x > 0 이지만 가시화 0.05 이상
  if (state.a > 1) {
    const xMaxFromY = Math.log(yMaxClip) / Math.log(state.a);
    const xMinFromY = Math.log(yMinClip) / Math.log(state.a);
    if (isFinite(xMaxFromY)) hi = Math.min(hi, xMaxFromY);
    if (isFinite(xMinFromY)) lo = Math.max(lo, xMinFromY);
  } else if (state.a < 1 && state.a > 0) {
    // a<1: log(a) < 0 → 부등호 뒤집힘
    const xMaxFromY = Math.log(yMinClip) / Math.log(state.a); // 작은 y 가 큰 x
    const xMinFromY = Math.log(yMaxClip) / Math.log(state.a); // 큰 y 가 작은 x
    if (isFinite(xMaxFromY)) hi = Math.min(hi, xMaxFromY);
    if (isFinite(xMinFromY)) lo = Math.max(lo, xMinFromY);
  }
  if (lo > hi) { lo = VIEW.xMin + 0.2; hi = VIEW.xMax - 0.2; }
  return Math.max(lo, Math.min(hi, x));
}

// ---------- 상태 표시 ----------

function updatePointMap() {
  const px = state.px;
  const py = Math.pow(state.a, px);
  pointMap.textContent =
    `(${px.toFixed(2)}, ${py.toFixed(2)}) ↦ (${py.toFixed(2)}, ${px.toFixed(2)})  |  a = ${formatA(state.a)}`;
}

// ---------- 컨트롤 핸들러 ----------

function setA(newA) {
  state.a = newA;
  aSlider.value = String(newA);
  aVal.textContent = formatA(newA);
  // 밑 a에 따라 VIEW 자동 조정
  VIEW = computeViewForA(newA);
  state.px = clampPx(state.px);
  updatePointMap();
  if (state.showDef) renderDefModal();
  jumpBtns.forEach((b) => {
    const tag = b.dataset.jump;
    let target = null;
    if (tag === "2") target = 2;
    else if (tag === "e") target = E_VAL;
    else if (tag === "10") target = 10;
    if (target !== null && Math.abs(newA - target) < 0.01) {
      b.classList.add("active");
    } else {
      b.classList.remove("active");
    }
  });
  markDirty();
  saveState();
}

function setALess1Mode(on) {
  state.aLessThan1 = on;
  aLessChk.checked = on;
  if (on) {
    aSlider.min = "0.10";
    aSlider.max = "0.90";
    aSlider.step = "0.05";
    if (state.a >= 1) setA(0.5);
  } else {
    aSlider.min = "1.10";
    aSlider.max = "5.00";
    aSlider.step = "0.05";
    if (state.a < 1) setA(2.0);
  }
  saveState();
}

function setShowSym(on) {
  state.showSym = on;
  showSymChk.checked = on;
  if (symLegend) symLegend.style.opacity = on ? "1" : "0.35";
  markDirty();
  saveState();
}

function setShowDef(on) {
  state.showDef = on;
  showDefChk.checked = on;
  defModal.classList.toggle("hidden", !on);
  if (on) renderDefModal();
  saveState();
}

function reset() {
  setALess1Mode(false);
  setA(2.0);
  state.px = 1.0;
  setShowSym(true);
  setShowDef(false);
  state.flashTimer = 1;
  updatePointMap();
  markDirty();
}

// ---------- 이벤트 ----------

function attachEvents() {
  aSlider.addEventListener("input", () => {
    setA(parseFloat(aSlider.value));
  });

  aLessChk.addEventListener("change", () => {
    setALess1Mode(aLessChk.checked);
  });

  showSymChk.addEventListener("change", () => setShowSym(showSymChk.checked));
  showDefChk.addEventListener("change", () => setShowDef(showDefChk.checked));
  defClose.addEventListener("click", () => setShowDef(false));

  jumpBtns.forEach((b) =>
    b.addEventListener("click", () => {
      const tag = b.dataset.jump;
      if (state.aLessThan1) setALess1Mode(false);
      if (tag === "2") {
        ensureSliderRange(2.0);
        setA(2.0);
      } else if (tag === "e") {
        ensureSliderRange(E_VAL);
        setA(E_VAL);
      } else if (tag === "10") {
        ensureSliderRange(10);
        setA(10);
      }
    }),
  );

  // 캔버스 드래그
  canvas.addEventListener("mousedown", startDrag);
  window.addEventListener("mousemove", moveDrag);
  window.addEventListener("mouseup", endDrag);
  canvas.addEventListener("touchstart", startDrag, { passive: false });
  window.addEventListener("touchmove", moveDrag, { passive: false });
  window.addEventListener("touchend", endDrag);

  // 키보드
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === " ") {
      e.preventDefault();
      setShowSym(!state.showSym);
    } else if (e.key === "r" || e.key === "R") {
      reset();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const step = e.shiftKey ? 0.5 : 0.05;
      const min = parseFloat(aSlider.min);
      setA(Math.max(min, +(state.a - step).toFixed(3)));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const step = e.shiftKey ? 0.5 : 0.05;
      const max = parseFloat(aSlider.max);
      setA(Math.min(max, +(state.a + step).toFixed(3)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      // 점 px를 0.1 증가
      state.px = clampPx(state.px + 0.1);
      state.flashTimer = 1;
      updatePointMap();
      markDirty();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      state.px = clampPx(state.px - 0.1);
      state.flashTimer = 1;
      updatePointMap();
      markDirty();
    } else if (e.key === "1") {
      if (state.aLessThan1) setALess1Mode(false);
      ensureSliderRange(2.0);
      setA(2.0);
    } else if (e.key === "2") {
      if (state.aLessThan1) setALess1Mode(false);
      ensureSliderRange(E_VAL);
      setA(E_VAL);
    } else if (e.key === "3") {
      if (state.aLessThan1) setALess1Mode(false);
      ensureSliderRange(10);
      setA(10);
    }
  });

  window.addEventListener("resize", () => {
    fitCanvas();
  });
}

// 슬라이더 범위가 a를 포함하도록 보장
function ensureSliderRange(a) {
  if (state.aLessThan1) return;
  const cur = parseFloat(aSlider.max);
  if (a > cur) aSlider.max = String(Math.max(10, a));
}

// ---------- 영속화 ----------

async function saveState() {
  if (window.tame && window.tame.storage) {
    try {
      await window.tame.storage.set("state", {
        a: state.a,
        aLessThan1: state.aLessThan1,
        showSym: state.showSym,
        showDef: state.showDef,
        px: state.px,
      });
    } catch (e) { /* ignore */ }
  }
}

async function restoreState() {
  if (window.tame && window.tame.storage) {
    try {
      const s = await window.tame.storage.get("state");
      if (s) {
        if (s.aLessThan1) setALess1Mode(true);
        if (typeof s.a === "number") setA(s.a);
        if (typeof s.showSym === "boolean") setShowSym(s.showSym);
        if (typeof s.showDef === "boolean") setShowDef(s.showDef);
        if (typeof s.px === "number") state.px = clampPx(s.px);
      }
    } catch (e) { /* ignore */ }
  }
}

// ---------- 부트 ----------

async function boot() {
  fitCanvas();
  renderFormulas();
  attachEvents();
  await restoreState();
  setA(state.a); // 슬라이더/라벨 동기화
  updatePointMap();
  setShowSym(state.showSym);
  setShowDef(state.showDef);
  markDirty();
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await boot();
  });
} else {
  // 셸 밖에서도 실행 가능 (개발 시)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}

// 캔버스 리사이즈 자동 재렌더 (P2 패치)
(function(){
  try {
    const __c = document.querySelector('canvas');
    if (typeof ResizeObserver !== 'undefined' && __c && typeof render === 'function') {
      new ResizeObserver(() => { try { render(); } catch (_) {} }).observe(__c);
    }
  } catch (_) {}
})();

