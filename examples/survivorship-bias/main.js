// 생존자 편향 — 보이지 않는 데이터 (Tier 1 .eduapp)
// Archetype B (Neo-Brutalist)
// 핵심: Abraham Wald(1943) — 돌아온 폭격기 자국이 아니라 돌아오지 못한 비행기가
//       맞은 부위(엔진·조종석)를 보강해야 한다.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const stepListEl = document.getElementById("stepList");
const stepPill = document.getElementById("stepPill");
const stepNumLabel = document.getElementById("stepNumLabel");
const stepMsg = document.getElementById("stepMsg");
const coreCard = document.getElementById("coreCard");

const nSlider = document.getElementById("nSlider");
const nValEl = document.getElementById("nVal");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");
const reseedBtn = document.getElementById("reseedBtn");

const tagSurvivors = document.getElementById("tagSurvivors");
const tagDowned = document.getElementById("tagDowned");

const caseCard = document.getElementById("caseCard");
const caseTagEl = document.getElementById("caseTag");
const caseBody = document.getElementById("caseBody");
const caseDotsEl = document.getElementById("caseDots");
const casePrev = document.getElementById("casePrev");
const caseNext = document.getElementById("caseNext");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
  gray: "#6B6B6B",
  fuselage: "#D8CFB8",
  fuselageDark: "#B8AC92",
};

const STEPS = [
  {
    label: "관찰: 돌아온 비행기",
    msg: "돌아온 폭격기들의 총탄 자국을 표시합니다. 자국은 주로 날개와 꼬리에 분포합니다.",
    core: "보이는 데이터만 보고 있다.",
    showSurvivor: true,
    showDowned: false,
    showWrongArrows: false,
    showRightArrows: false,
  },
  {
    label: "처음 결론: 자국 많은 곳 보강",
    msg: "직관적으로 자국이 많이 찍힌 날개·꼬리를 보강하자고 제안합니다. 빨간 화살표가 그곳을 가리킵니다.",
    core: "직관: 자국 많은 곳 = 약점? — 정말 그럴까?",
    showSurvivor: true,
    showDowned: false,
    showWrongArrows: true,
    showRightArrows: false,
  },
  {
    label: "비판적 관점: 돌아오지 못한 비행기는?",
    msg: "Wald의 질문 — 우리는 '돌아온' 비행기만 보고 있다. 추락한 비행기들은 어디를 맞았기에 돌아오지 못했을까?",
    core: "표본은 모집단의 부분집합 — 누락된 데이터를 보라.",
    showSurvivor: true,
    showDowned: false,
    showWrongArrows: false,
    showRightArrows: false,
    showQuestion: true,
  },
  {
    label: "추가 데이터: 추락기",
    msg: "추락한 비행기의 피탄 부위를 회색 점으로 추가합니다. 회색 점은 엔진·조종석에 집중되어 있습니다.",
    core: "엔진·조종석 피탄 = 추락 — 그래서 데이터에서 빠진 것.",
    showSurvivor: true,
    showDowned: true,
    showWrongArrows: false,
    showRightArrows: false,
  },
  {
    label: "올바른 결론: 보이지 않는 자국 부위 보강",
    msg: "보강해야 할 곳은 자국이 '없는' 부위 — 엔진과 조종석. 거기에 맞으면 돌아오지 못하기 때문입니다.",
    core: "보이는 데이터 ≠ 모집단. 빠진 자료가 결론을 뒤집는다.",
    showSurvivor: true,
    showDowned: true,
    showWrongArrows: false,
    showRightArrows: true,
  },
];

const CASES = [
  {
    tag: "성공자 인터뷰",
    body: "베스트셀러 자기계발서 \"성공한 CEO 100명 인터뷰\" — 그들의 공통 습관이 성공의 비결로 소개된다. 하지만 같은 습관을 가진 채 실패한 수많은 사람은 인터뷰되지 않았다.",
  },
  {
    tag: "살아남은 펀드",
    body: "최근 10년 평균 수익률 상위 펀드 광고. 그 기간 동안 청산되어 사라진 펀드들은 통계에서 빠져 있다 (생존편향 효과: 연 수익률 1~2%p 부풀려짐).",
  },
  {
    tag: "고양이 낙하 역설",
    body: "수의사 보고: 7층 이상에서 떨어진 고양이가 더 적게 다친다. 실제로는 즉사한 고양이는 병원에 오지 않아 통계에서 사라졌을 뿐.",
  },
  {
    tag: "오래된 건물의 미신",
    body: "\"옛날 건물이 더 튼튼하다\" — 약한 옛 건물은 이미 무너져 사라졌고, 살아남은 튼튼한 옛 건물만 우리 눈에 보인다.",
  },
  {
    tag: "전쟁터 헬멧 통계",
    body: "헬멧 도입 후 머리 부상 환자가 늘었다. 헬멧이 위험해진 게 아니라, 헬멧 없으면 사망(통계 제외)했을 사람이 부상으로 살아 통계에 잡힌 것.",
  },
];

const FORMULAS = {
  f1: "\\text{모집단 } \\Omega \\supseteq \\text{표본 } S \\;\\;(|S| < |\\Omega|)",
  f2: "P_{\\text{단순}}(\\omega \\in S) = \\frac{1}{|\\Omega|} \\;\\;\\text{vs}\\;\\; P_{\\text{편향}}(\\omega \\in S \\mid \\text{생존})",
  f3: "P(\\text{관측}) = \\sum_{\\omega} P(\\text{관측} \\mid \\omega)\\, P(\\omega)",
  f4: "\\text{생존자 편향: } P(\\text{관측} \\mid \\text{생존}) \\gg P(\\text{관측} \\mid \\text{탈락})",
  f5: "\\text{보강 부위} = \\arg\\max_x P(\\text{피탄}_x \\mid \\text{추락}) \\;\\;\\ne\\; \\arg\\max_x P(\\text{피탄}_x \\mid \\text{생존})",
};

const state = {
  step: 0,
  N: 80,
  seed: 20260427,
  caseIdx: 0,
  auto: false,
  autoTimer: null,
};

// ---------- seeded random ----------
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// ---------- canvas / coords ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// 비행기 평면도 좌표계 (정규화: -1..1)
// (0, 0) = 비행기 중심
function planeBounds(layout) {
  const { w, h } = layout;
  const margin = 40;
  const aspect = 1.6; // 가로 더 길게
  const availW = w - margin * 2;
  const availH = h - margin * 2;
  let pw = availW;
  let ph = pw / aspect;
  if (ph > availH) {
    ph = availH;
    pw = ph * aspect;
  }
  const cx = w / 2;
  const cy = h / 2;
  return { cx, cy, pw, ph };
}

function pToScreen(px, py, b) {
  return [b.cx + px * b.pw / 2, b.cy + py * b.ph / 2];
}

// 비행기 부위 정의 (정규화 좌표)
// 부위: nose(조종석), fuselage(동체), wings(좌·우 날개), engines(좌·우 엔진), tail(꼬리)
const PLANE_REGIONS = {
  cockpit: { name: "조종석", color: COLOR.fuselageDark }, // 앞 동체
  fuselage: { name: "동체", color: COLOR.fuselage },
  leftWing: { name: "좌측 날개", color: COLOR.fuselage },
  rightWing: { name: "우측 날개", color: COLOR.fuselage },
  leftEngine: { name: "좌측 엔진", color: COLOR.fuselageDark },
  rightEngine: { name: "우측 엔진", color: COLOR.fuselageDark },
  tail: { name: "꼬리", color: COLOR.fuselage },
  hStab: { name: "수평 안정판", color: COLOR.fuselage },
};

// 부위별 점 분포 가중치
// 돌아온 비행기 (생존자): 자국이 날개·꼬리·동체에 많이; 엔진·조종석에는 적음
const WEIGHTS_SURVIVOR = {
  leftWing: 0.22, rightWing: 0.22,
  fuselage: 0.18,
  tail: 0.12, hStab: 0.12,
  leftEngine: 0.04, rightEngine: 0.04,
  cockpit: 0.06,
};
// 추락 비행기: 엔진·조종석 위주
const WEIGHTS_DOWNED = {
  leftEngine: 0.28, rightEngine: 0.28,
  cockpit: 0.30,
  fuselage: 0.06,
  leftWing: 0.03, rightWing: 0.03,
  tail: 0.01, hStab: 0.01,
};

function pickRegion(rng, weights) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (const k of Object.keys(weights)) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return Object.keys(weights)[0];
}

// 부위별 점 샘플 — 부위 영역 안에서 균일에 가까운 점 추출 (정규화 좌표)
function sampleInRegion(rng, region) {
  // 부위별 직사각형/타원 정의 (정규화 좌표 -1..1, x=가로, y=세로)
  // 비행기는 가로로 길게 (코=왼쪽, 꼬리=오른쪽)
  const R = {
    cockpit:     { type: "ellipse", cx: -0.78, cy: 0,    rx: 0.08, ry: 0.05 },
    fuselage:    { type: "rect",    x0: -0.72, y0: -0.06, x1: 0.45, y1: 0.06 },
    leftWing:    { type: "rect",    x0: -0.2,  y0: -0.55, x1: 0.18, y1: -0.07 },
    rightWing:   { type: "rect",    x0: -0.2,  y0:  0.07, x1: 0.18, y1: 0.55 },
    leftEngine:  { type: "ellipse", cx: -0.05, cy: -0.34, rx: 0.06, ry: 0.07 },
    rightEngine: { type: "ellipse", cx: -0.05, cy:  0.34, rx: 0.06, ry: 0.07 },
    tail:        { type: "rect",    x0:  0.45, y0: -0.05, x1: 0.78, y1: 0.05 },
    hStab:       { type: "rect",    x0:  0.62, y0: -0.22, x1: 0.85, y1: 0.22 },
  };
  const r = R[region];
  if (!r) return [0, 0];
  if (r.type === "rect") {
    return [r.x0 + rng() * (r.x1 - r.x0), r.y0 + rng() * (r.y1 - r.y0)];
  }
  // ellipse — rejection-free: polar
  const t = rng() * Math.PI * 2;
  const u = Math.sqrt(rng()) * 0.92;
  return [r.cx + u * Math.cos(t) * r.rx, r.cy + u * Math.sin(t) * r.ry];
}

// 점 캐시
let survivorPoints = [];
let downedPoints = [];

function regenerate() {
  const rng = makeRng(state.seed);
  survivorPoints = [];
  downedPoints = [];
  // 자국은 비행기당 평균 ~3개
  const totalSurvivorHits = state.N * 3;
  for (let i = 0; i < totalSurvivorHits; i++) {
    const region = pickRegion(rng, WEIGHTS_SURVIVOR);
    const [x, y] = sampleInRegion(rng, region);
    survivorPoints.push({ x, y, region });
  }
  // 추락 비행기 — 표본 N의 약 40% (생존율 직관)
  const downedCount = Math.round(state.N * 0.4);
  const totalDownedHits = downedCount * 3;
  for (let i = 0; i < totalDownedHits; i++) {
    const region = pickRegion(rng, WEIGHTS_DOWNED);
    const [x, y] = sampleInRegion(rng, region);
    downedPoints.push({ x, y, region });
  }
}

// ---------- drawing ----------
function clearBg(layout) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.w, layout.h);
  // 격자 (옅게)
  ctx.strokeStyle = "rgba(26,26,26,0.05)";
  ctx.lineWidth = 1;
  for (let x = 0; x < layout.w; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, layout.h); ctx.stroke();
  }
  for (let y = 0; y < layout.h; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(layout.w, y); ctx.stroke();
  }
}

function drawPlane(b) {
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLOR.ink;

  // 동체 (가로 직사각형 + 코끝 둥글게)
  ctx.fillStyle = COLOR.fuselage;
  ctx.beginPath();
  // 동체 윤곽: 코(왼쪽 둥근) → 동체 → 꼬리 (오른쪽 좁아짐)
  const noseTipX = -0.92, noseEndX = -0.7;
  const tailStartX = 0.45, tailEndX = 0.85;
  const fuselageY = 0.06;
  // 위쪽
  ctx.moveTo(...pToScreen(noseTipX, 0, b)); // 코끝 중앙
  ctx.bezierCurveTo(
    ...pToScreen(noseTipX, -fuselageY * 0.7, b),
    ...pToScreen(noseEndX, -fuselageY, b),
    ...pToScreen(noseEndX + 0.05, -fuselageY, b)
  );
  ctx.lineTo(...pToScreen(tailStartX, -fuselageY, b));
  ctx.lineTo(...pToScreen(tailEndX, -0.02, b));
  ctx.lineTo(...pToScreen(tailEndX, 0.02, b));
  ctx.lineTo(...pToScreen(tailStartX, fuselageY, b));
  ctx.lineTo(...pToScreen(noseEndX + 0.05, fuselageY, b));
  ctx.bezierCurveTo(
    ...pToScreen(noseEndX, fuselageY, b),
    ...pToScreen(noseTipX, fuselageY * 0.7, b),
    ...pToScreen(noseTipX, 0, b)
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 좌측 날개 (위 — 화면 기준 위쪽 = y 음수)
  ctx.fillStyle = COLOR.fuselage;
  ctx.beginPath();
  ctx.moveTo(...pToScreen(-0.18, -0.06, b));
  ctx.lineTo(...pToScreen(-0.05, -0.6, b));
  ctx.lineTo(...pToScreen(0.18, -0.6, b));
  ctx.lineTo(...pToScreen(0.20, -0.06, b));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 우측 날개 (아래 — y 양수)
  ctx.beginPath();
  ctx.moveTo(...pToScreen(-0.18, 0.06, b));
  ctx.lineTo(...pToScreen(-0.05, 0.6, b));
  ctx.lineTo(...pToScreen(0.18, 0.6, b));
  ctx.lineTo(...pToScreen(0.20, 0.06, b));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 수평 안정판 (꼬리 양옆 작은 날개)
  ctx.beginPath();
  ctx.moveTo(...pToScreen(0.62, -0.04, b));
  ctx.lineTo(...pToScreen(0.66, -0.24, b));
  ctx.lineTo(...pToScreen(0.83, -0.22, b));
  ctx.lineTo(...pToScreen(0.84, -0.04, b));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(...pToScreen(0.62, 0.04, b));
  ctx.lineTo(...pToScreen(0.66, 0.24, b));
  ctx.lineTo(...pToScreen(0.83, 0.22, b));
  ctx.lineTo(...pToScreen(0.84, 0.04, b));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 엔진 (날개 안쪽 두 개)
  ctx.fillStyle = COLOR.fuselageDark;
  for (const [cx, cy] of [[-0.05, -0.34], [-0.05, 0.34]]) {
    const [sx, sy] = pToScreen(cx, cy, b);
    const rx = (b.pw / 2) * 0.07;
    const ry = (b.ph / 2) * 0.09;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 조종석 (캐노피, 코 근처)
  const [cpx, cpy] = pToScreen(-0.78, 0, b);
  const cprx = (b.pw / 2) * 0.085;
  const cpry = (b.ph / 2) * 0.06;
  ctx.fillStyle = "#7F8DA0";
  ctx.beginPath();
  ctx.ellipse(cpx, cpy, cprx, cpry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 부위 라벨 (작게)
  ctx.fillStyle = COLOR.ink;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelOffsets = [
    ["조종석", -0.78, -0.13],
    ["엔진", -0.05, -0.46],
    ["엔진", -0.05, 0.46],
    ["좌측 날개", 0.06, -0.66],
    ["우측 날개", 0.06, 0.66],
    ["동체", -0.3, 0],
    ["꼬리", 0.74, 0.0],
  ];
  for (const [t, lx, ly] of labelOffsets) {
    const [sx, sy] = pToScreen(lx, ly, b);
    // 배경 박스
    const tw = ctx.measureText(t).width + 8;
    ctx.fillStyle = "rgba(255,252,245,0.92)";
    ctx.fillRect(sx - tw / 2, sy - 8, tw, 16);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - tw / 2, sy - 8, tw, 16);
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(t, sx, sy);
  }
}

function drawPoints(b, points, color, max) {
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(26,26,26,0.6)";
  ctx.lineWidth = 0.8;
  const dotRadius = 3.5;
  const limit = Math.min(points.length, max);
  for (let i = 0; i < limit; i++) {
    const p = points[i];
    const [sx, sy] = pToScreen(p.x, p.y, b);
    ctx.beginPath();
    ctx.arc(sx, sy, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawArrow(b, from, to, color, label) {
  const [x1, y1] = pToScreen(from[0], from[1], b);
  const [x2, y2] = pToScreen(to[0], to[1], b);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  // 화살촉
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const ah = 12;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - ah * Math.cos(angle - Math.PI / 6), y2 - ah * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - ah * Math.cos(angle + Math.PI / 6), y2 - ah * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  // 라벨
  if (label) {
    ctx.font = "bold 12px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(label).width + 10;
    const lx = x1 + (x1 < x2 ? -tw - 8 : 8);
    const ly = y1;
    ctx.fillStyle = COLOR.paper;
    ctx.fillRect(lx, ly - 9, tw, 18);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, ly - 9, tw, 18);
    ctx.fillStyle = color;
    ctx.fillText(label, lx + 5, ly + 1);
  }
}

function drawQuestion(b) {
  // "?" 추락기를 향한 떠오르는 의문
  const [cx, cy] = pToScreen(0, 0.85, b);
  ctx.font = "bold 48px Pretendard, sans-serif";
  ctx.fillStyle = COLOR.hot;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", cx, cy);
  ctx.font = "bold 13px D2Coding, monospace";
  ctx.fillStyle = COLOR.ink;
  ctx.fillText("돌아오지 못한 비행기는 어디를 맞았을까?", cx, cy + 30);
}

function render() {
  const rect = canvas.getBoundingClientRect();
  const layout = { w: rect.width, h: rect.height };
  clearBg(layout);
  const b = planeBounds(layout);
  drawPlane(b);

  const cur = STEPS[state.step];
  const survivorMax = survivorPoints.length;
  const downedMax = downedPoints.length;

  if (cur.showSurvivor) {
    drawPoints(b, survivorPoints, COLOR.hot, survivorMax);
  }
  if (cur.showDowned) {
    drawPoints(b, downedPoints, COLOR.gray, downedMax);
  }
  if (cur.showQuestion) {
    drawQuestion(b);
  }
  if (cur.showWrongArrows) {
    // 잘못된 결론 — 자국 많은 곳
    drawArrow(b, [-0.4, -0.85], [0.0, -0.4], COLOR.hot, "보강?");
    drawArrow(b, [-0.4, 0.85], [0.0, 0.4], COLOR.hot, "보강?");
    drawArrow(b, [0.95, 0], [0.78, 0], COLOR.hot, "보강?");
  }
  if (cur.showRightArrows) {
    // 올바른 결론 — 엔진·조종석
    drawArrow(b, [-0.05, -0.85], [-0.05, -0.45], COLOR.sage, "보강!");
    drawArrow(b, [-0.05, 0.85], [-0.05, 0.45], COLOR.sage, "보강!");
    drawArrow(b, [-0.95, 0], [-0.7, 0], COLOR.sage, "보강!");
  }
}

let dirty = true;
function markDirty() { dirty = true; }
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- UI sync ----------
function syncStepUI() {
  const cur = STEPS[state.step];
  // step buttons
  for (const btn of stepListEl.querySelectorAll(".step-btn")) {
    const i = +btn.dataset.step;
    btn.classList.toggle("active", i === state.step);
  }
  stepPill.textContent = `단계 ${state.step + 1}/5`;
  stepNumLabel.textContent = `${state.step + 1} / 5`;
  stepMsg.textContent = cur.msg;
  coreCard.textContent = `핵심: ${cur.core}`;
  tagSurvivors.classList.toggle("dim", !cur.showSurvivor);
  tagDowned.classList.toggle("dim", !cur.showDowned);
}

function syncCaseUI() {
  const c = CASES[state.caseIdx];
  caseTagEl.textContent = c.tag;
  caseBody.textContent = c.body;
  caseDotsEl.innerHTML = "";
  for (let i = 0; i < CASES.length; i++) {
    const dot = document.createElement("span");
    dot.className = "dot" + (i === state.caseIdx ? " on" : "");
    caseDotsEl.appendChild(dot);
  }
}

function setStep(i) {
  state.step = ((i % STEPS.length) + STEPS.length) % STEPS.length;
  syncStepUI();
  markDirty();
  saveState();
}

function setN(n) {
  state.N = Math.max(10, Math.min(200, n));
  nValEl.textContent = state.N;
  nSlider.value = state.N;
  regenerate();
  markDirty();
  saveState();
}

function nextCase(d) {
  state.caseIdx = (state.caseIdx + d + CASES.length) % CASES.length;
  syncCaseUI();
  saveState();
}

function reseed() {
  state.seed = Math.floor(Math.random() * 1e9) >>> 0;
  regenerate();
  markDirty();
  saveState();
}

function reset() {
  state.step = 0;
  state.N = 80;
  state.seed = 20260427;
  state.caseIdx = 0;
  stopAuto();
  nValEl.textContent = state.N;
  nSlider.value = state.N;
  regenerate();
  syncStepUI();
  syncCaseUI();
  markDirty();
  saveState();
}

function toggleAuto() {
  if (state.auto) stopAuto(); else startAuto();
}
function startAuto() {
  state.auto = true;
  autoBtn.classList.add("on");
  autoBtn.textContent = "자동 정지";
  state.autoTimer = setInterval(() => {
    if (state.step >= STEPS.length - 1) {
      stopAuto();
    } else {
      setStep(state.step + 1);
    }
  }, 2400);
}
function stopAuto() {
  state.auto = false;
  autoBtn.classList.remove("on");
  autoBtn.textContent = "자동 진행";
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
}

// ---------- KaTeX render ----------
function renderFormulas() {
  if (typeof katex === "undefined") return;
  for (const [id, tex] of Object.entries(FORMULAS)) {
    const el = document.getElementById(id);
    if (el) {
      try {
        katex.render(tex, el, { displayMode: false, throwOnError: false });
      } catch (e) {
        el.textContent = tex;
      }
    }
  }
}

// ---------- Storage ----------
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame.storage.set("state", {
      step: state.step,
      N: state.N,
      seed: state.seed,
      caseIdx: state.caseIdx,
    }).catch(() => {});
  }, 200);
}

async function restoreState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (Number.isFinite(s.step)) state.step = Math.max(0, Math.min(STEPS.length - 1, s.step | 0));
      if (Number.isFinite(s.N)) state.N = Math.max(10, Math.min(200, s.N | 0));
      if (Number.isFinite(s.seed)) state.seed = s.seed >>> 0;
      if (Number.isFinite(s.caseIdx)) state.caseIdx = Math.max(0, Math.min(CASES.length - 1, s.caseIdx | 0));
      nValEl.textContent = state.N;
      nSlider.value = state.N;
      regenerate();
      syncStepUI();
      syncCaseUI();
      markDirty();
    }
  } catch (e) { /* ignore */ }
}

// ---------- Events ----------
stepListEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".step-btn");
  if (!btn) return;
  stopAuto();
  setStep(+btn.dataset.step);
});

nSlider.addEventListener("input", () => setN(+nSlider.value));
autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", reset);
reseedBtn.addEventListener("click", reseed);
casePrev.addEventListener("click", () => nextCase(-1));
caseNext.addEventListener("click", () => nextCase(1));

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "ArrowLeft")  { e.preventDefault(); stopAuto(); setStep(state.step - 1); }
  else if (e.key === "ArrowRight") { e.preventDefault(); stopAuto(); setStep(state.step + 1); }
  else if (e.key === "ArrowUp")   { e.preventDefault(); setN(state.N + 5); }
  else if (e.key === "ArrowDown") { e.preventDefault(); setN(state.N - 5); }
  else if (e.key === "r" || e.key === "R") { e.preventDefault(); reset(); }
  else if (e.key === " ") { e.preventDefault(); toggleAuto(); }
  else if (e.key >= "1" && e.key <= "5") {
    e.preventDefault();
    stopAuto();
    setStep(+e.key - 1);
  }
});

window.addEventListener("resize", () => {
  fitCanvas();
  markDirty();
});

// ---------- Init ----------
function init() {
  fitCanvas();
  regenerate();
  syncStepUI();
  syncCaseUI();
  renderFormulas();
  loop();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// KaTeX loads via defer — render after window load too
window.addEventListener("load", () => {
  renderFormulas();
});

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: "kr.edushin.survivorship-bias" });
    await restoreState();
    renderFormulas();
    fitCanvas();
    markDirty();
  });
}
