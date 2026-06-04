// 작도 시뮬레이터 — 자와 컴퍼스의 약속 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 모드 0: 수직이등분선 — 두 점 A, B → 양 끝 같은 반지름 호 → 두 교점 → 잇기
// 모드 1: 각의 이등분선 — 한 꼭지점 + 두 변 점 → 호로 두 변 위 점 만남 → 양 호 교점 → 이등분선
// 모드 2: 삼각형 작도 (SSS) — 세 변 길이 입력 → 한 변 → 양 끝에서 호 → 셋째 꼭짓점
// 모드 3: 삼각형 작도 (SAS) — 두 변 + 끼인각 → 한 변 → 끼인각 → 다른 변 → 셋째 변

// ---------- 색 상수 ----------
const C = {
  bg: "#FFFFFF",
  ink: "#2A2520",
  given: "#2A2520",
  arc: "#6B4F2E",
  aux: "#A57F4C",
  result: "#C75D2C",
  bad: "#B83A3A",
  point: "#2A2520",
  pointResult: "#C75D2C",
  label: "#3E2C1B",
  faint: "#E6DCC4",
};

const ANIM_MS = 200;
const AUTO_INTERVAL = 1100;

// ---------- 합동 조건 정의 (KaTeX) ----------
const CONGRUENCE_DEFS = {
  sss: "\\text{세 변}\\;\\;a=a',\\,b=b',\\,c=c'",
  sas: "\\text{두 변과 끼인각}\\;\\;a=a',\\,b=b',\\,\\angle C=\\angle C'",
  asa: "\\text{한 변과 양끝각}\\;\\;c=c',\\,\\angle A=\\angle A',\\,\\angle B=\\angle B'",
  aas: "\\text{두 각과 한 변}\\;\\;\\angle A=\\angle A',\\,\\angle B=\\angle B',\\,a=a'",
  rha: "\\text{직각·빗변·한 예각}\\;\\;\\angle C{=}\\angle C'{=}90^\\circ,\\,c=c',\\,\\angle A=\\angle A'",
};

// ---------- 모드 데이터 ----------
// 각 모드는 steps 배열을 가진다. 각 step은 어느 시점에 어떤 도형이 그려지는지 결정.
const MODES = [
  {
    id: 0,
    title: "수직이등분선",
    subtitle: "두 점에서 같은 반지름 호 → 교점 잇기",
    needPoints: 2,
    pointHints: ["점 A 를 클릭", "점 B 를 클릭"],
    steps: [
      {
        label: "Step 1. 선분 AB 그리기",
        narration: "자로 두 점 A, B 를 잇는다. 이 선분의 수직이등분선을 작도할 것이다.",
        eq: "\\overline{AB}",
        principle: "출발 도형: 선분 하나.",
      },
      {
        label: "Step 2. 점 A에서 호 그리기",
        narration: "컴퍼스를 \\(\\overline{AB}\\) 보다 큰 폭으로 잡고, A를 중심으로 호를 그린다.",
        eq: "\\text{원 } C_A: \\text{ 중심 } A, \\text{ 반지름 } r",
        principle: "반지름 r: 임의로 잡지만 한 번 잡으면 변경 금지.",
      },
      {
        label: "Step 3. 점 B에서 같은 반지름 호 그리기",
        narration: "컴퍼스 폭을 그대로 둔 채 B를 중심으로 호를 그린다. 두 호가 두 점 P, Q 에서 만난다.",
        eq: "\\overline{AP}=\\overline{BP}=\\overline{AQ}=\\overline{BQ}=r",
        principle: "두 호의 반지름이 같다는 사실이 핵심.",
      },
      {
        label: "Step 4. 두 교점 P, Q 잇기",
        narration: "자로 P 와 Q 를 잇는다. 이 직선이 \\(\\overline{AB}\\) 의 수직이등분선이다.",
        eq: "\\overleftrightarrow{PQ} \\perp \\overline{AB},\\;\\;\\overleftrightarrow{PQ}\\text{ 가 } \\overline{AB}\\text{ 의 중점을 지난다}",
        principle: "왜? — 마름모 APBQ 의 대각선은 서로 수직이등분.",
      },
      {
        label: "Step 5. 합동으로 증명하기",
        narration: "\\(\\triangle APQ \\equiv \\triangle BPQ\\) 가 SSS로 보장된다. M 을 교점이라 하면 \\(\\triangle APM\\equiv\\triangle BPM\\) (SSS).",
        eq: "\\overline{AP}=\\overline{BP},\\;\\overline{AQ}=\\overline{BQ},\\;\\overline{PQ}=\\overline{PQ}\\;\\Rightarrow\\;\\triangle APQ\\equiv\\triangle BPQ",
        principle: "결론: \\(\\overline{AM}=\\overline{BM}\\), \\(\\angle AMP=\\angle BMP=90^\\circ\\). 작도 보장 완료.",
        conclusion: true,
      },
    ],
  },
  {
    id: 1,
    title: "각의 이등분선",
    subtitle: "꼭짓점 호 → 두 변 위 점 → 양 호 교점 잇기",
    needPoints: 3,
    pointHints: [
      "꼭짓점 O 를 클릭",
      "한 변 위의 점 X 를 클릭 (반직선 OX)",
      "다른 변 위의 점 Y 를 클릭 (반직선 OY)",
    ],
    steps: [
      {
        label: "Step 1. 각 ∠XOY 준비",
        narration: "꼭짓점 O 와 두 변 OX, OY 가 주어졌다. 이 각의 이등분선을 작도한다.",
        eq: "\\angle XOY",
        principle: "출발 도형: 한 점에서 출발하는 두 반직선.",
      },
      {
        label: "Step 2. 꼭짓점 O 중심으로 호",
        narration: "O 를 중심으로 컴퍼스 호를 그려 두 변과의 교점 A, B 를 표시한다.",
        eq: "\\overline{OA}=\\overline{OB}=r_1",
        principle: "두 변까지 같은 거리에 있는 점 두 개를 만든다.",
      },
      {
        label: "Step 3. 점 A에서 호",
        narration: "A 를 중심으로 또 다른 반지름 \\(r_2\\) 의 호를 그린다.",
        eq: "\\text{원 } C_A: \\text{ 중심 } A, \\text{ 반지름 } r_2",
        principle: "반지름 \\(r_2\\) 도 한 번 잡으면 그대로.",
      },
      {
        label: "Step 4. 점 B에서 같은 반지름 호",
        narration: "B 를 중심으로 같은 반지름 \\(r_2\\) 호를 그린다. 각의 내부에서 만나는 교점을 P 라 하자.",
        eq: "\\overline{AP}=\\overline{BP}=r_2",
        principle: "마찬가지로 두 호의 반지름이 같다.",
      },
      {
        label: "Step 5. 반직선 OP 잇기 — 이등분선!",
        narration: "자로 O 와 P 를 잇는다. 반직선 OP 가 \\(\\angle XOY\\) 의 이등분선이다.",
        eq: "\\angle XOP = \\angle YOP",
        principle: "왜? — \\(\\triangle OAP\\equiv\\triangle OBP\\) (SSS).",
      },
      {
        label: "Step 6. 합동으로 증명하기",
        narration: "\\(\\overline{OA}=\\overline{OB}\\), \\(\\overline{AP}=\\overline{BP}\\), \\(\\overline{OP}=\\overline{OP}\\) 이므로 SSS 합동. 대응각이 같다.",
        eq: "\\triangle OAP\\equiv\\triangle OBP\\;\\Rightarrow\\;\\angle AOP=\\angle BOP",
        principle: "두 호의 반지름이 같다는 약속이 합동의 근거.",
        conclusion: true,
      },
    ],
  },
  {
    id: 2,
    title: "삼각형 작도 (SSS)",
    subtitle: "세 변 길이 → 한 변 → 양 끝 호 → 교점",
    needPoints: 0,
    inputs: [
      { key: "a", label: "BC = a", default: 5, min: 1, max: 10 },
      { key: "b", label: "CA = b", default: 4, min: 1, max: 10 },
      { key: "c", label: "AB = c", default: 6, min: 1, max: 10 },
    ],
    steps: [
      {
        label: "Step 1. 한 변을 그린다 — \\(\\overline{BC}=a\\)",
        narration: "자로 길이 a 의 선분 BC 를 그린다. 이것이 기본 변.",
        eq: "\\overline{BC}=a",
        principle: "어느 변을 먼저 그리든 결과는 합동이다.",
      },
      {
        label: "Step 2. 점 B에서 반지름 c 호",
        narration: "컴퍼스로 B 를 중심, 반지름 c 인 호를 그린다.",
        eq: "C_B: \\text{ 중심 } B, \\text{ 반지름 } \\overline{AB}=c",
        principle: "A 가 있을 곳: B 로부터 거리가 c 인 점.",
      },
      {
        label: "Step 3. 점 C에서 반지름 b 호",
        narration: "컴퍼스로 C 를 중심, 반지름 b 인 호를 그린다.",
        eq: "C_C: \\text{ 중심 } C, \\text{ 반지름 } \\overline{CA}=b",
        principle: "A 가 있을 곳: C 로부터 거리가 b 인 점.",
      },
      {
        label: "Step 4. 두 호의 교점이 A",
        narration: "두 호의 교점이 \\(\\overline{AB}=c, \\overline{CA}=b\\) 를 동시에 만족한다.",
        eq: "A = C_B \\cap C_C",
        principle: "두 조건을 동시에 만족하는 유일한 점(같은 쪽).",
      },
      {
        label: "Step 5. 자로 \\(\\overline{AB}, \\overline{CA}\\) 잇기",
        narration: "삼각형 \\(\\triangle ABC\\) 완성.",
        eq: "\\triangle ABC\\;:\\;\\overline{AB}=c,\\,\\overline{BC}=a,\\,\\overline{CA}=b",
        principle: "세 변의 길이만 정해지면 모양이 하나로 결정 (SSS 합동).",
        conclusion: true,
      },
    ],
  },
  {
    id: 3,
    title: "삼각형 작도 (SAS)",
    subtitle: "두 변과 끼인각 → 변 → 각 복사 → 변",
    needPoints: 0,
    inputs: [
      { key: "c", label: "AB = c", default: 6, min: 1, max: 10 },
      { key: "b", label: "AC = b", default: 5, min: 1, max: 10 },
      { key: "A", label: "∠A (도)", default: 60, min: 10, max: 150 },
    ],
    steps: [
      {
        label: "Step 1. 변 \\(\\overline{AB}=c\\) 를 그린다",
        narration: "자로 길이 c 의 선분 AB 를 그린다.",
        eq: "\\overline{AB}=c",
        principle: "기준이 되는 변 하나.",
      },
      {
        label: "Step 2. 점 A에서 보조 호",
        narration: "끼인각 \\(\\angle A\\) 를 작도하기 위해 A 를 중심으로 보조 호를 그려 \\(\\overline{AB}\\) 위에 점 P 를 잡는다.",
        eq: "\\text{호 중심 } A, \\text{ 반지름 } r",
        principle: "각도를 옮길 때는 호 두 개 (각의 복사).",
      },
      {
        label: "Step 3. 끼인각 ∠A 작도",
        narration: "주어진 \\(\\angle A\\) 만큼 회전된 반직선을 자로 그린다. 이 반직선이 변 b 의 방향.",
        eq: "\\angle BAQ = \\angle A",
        principle: "각이 정해지면 반직선의 방향이 정해진다.",
      },
      {
        label: "Step 4. 반직선 위에 길이 b 인 점 C",
        narration: "A 를 중심, 반지름 b 인 컴퍼스로 반직선 위에 점 C 를 표시한다.",
        eq: "\\overline{AC}=b",
        principle: "두 변 c, b 와 끼인각 \\(\\angle A\\) 가 모두 정해졌다.",
      },
      {
        label: "Step 5. 자로 \\(\\overline{BC}\\) 잇기",
        narration: "삼각형 \\(\\triangle ABC\\) 완성.",
        eq: "\\triangle ABC\\;:\\;\\overline{AB}=c,\\,\\overline{AC}=b,\\,\\angle A",
        principle: "두 변과 끼인각이 정해지면 삼각형이 하나로 결정 (SAS 합동).",
        conclusion: true,
      },
    ],
  },
];

// ---------- 상태 ----------
const state = {
  mode: 0,
  step: 0, // 현재 보여주는 단계 (0..total)
  points: [], // 사용자가 클릭한 점 [{x,y}]
  inputs: {}, // SSS/SAS 입력 값
  bad: false, // 잘못된 작도 시연 토글
  autoTimer: null,
  geometry: null, // 계산된 도형 데이터 (캐시)
  animProgress: 1, // 0..1 — 현재 단계의 그어지는 진행도
  animTimer: null,
  dirty: true,
};

// ---------- DOM ----------
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const stageEl = document.getElementById("stage");
const stageHint = document.getElementById("stage-hint");
const stageOverlay = document.getElementById("stage-overlay");
const badBanner = document.getElementById("bad-banner");
const modeTitle = document.getElementById("mode-title");
const modeMeta = document.getElementById("mode-meta");
const stepLabel = document.getElementById("step-label");
const stepNarration = document.getElementById("step-narration");
const stepEq = document.getElementById("step-eq");
const stepPrinciple = document.getElementById("step-principle");
const stepCurEl = document.getElementById("step-cur");
const stepTotalEl = document.getElementById("step-total");
const principleLine = document.getElementById("principle-line");
const inputCard = document.getElementById("input-card");
const inputGrid = document.getElementById("input-grid");
const applyInput = document.getElementById("apply-input");
const tabBtns = Array.from(document.querySelectorAll(".ea-tab"));
const prevBtn = document.getElementById("prev-step");
const nextBtn = document.getElementById("next-step");
const autoBtn = document.getElementById("auto-step");
const resetBtn = document.getElementById("reset-step");
const finishBtn = document.getElementById("finish-step");
const badToggle = document.getElementById("bad-toggle");

// ---------- KaTeX 헬퍼 ----------
function renderTeX(target, tex, displayMode = true) {
  function tryRender() {
    if (typeof katex === "undefined") {
      requestAnimationFrame(tryRender);
      return;
    }
    try {
      katex.render(tex, target, { displayMode, throwOnError: false, strict: "ignore" });
    } catch (e) {
      target.textContent = tex;
    }
  }
  tryRender();
}

// 합동 정의 카드
function renderCongruenceDefs() {
  renderTeX(document.getElementById("def-sss"), CONGRUENCE_DEFS.sss, false);
  renderTeX(document.getElementById("def-sas"), CONGRUENCE_DEFS.sas, false);
  renderTeX(document.getElementById("def-asa"), CONGRUENCE_DEFS.asa, false);
  renderTeX(document.getElementById("def-aas"), CONGRUENCE_DEFS.aas, false);
  renderTeX(document.getElementById("def-rha"), CONGRUENCE_DEFS.rha, false);
}

// ---------- 캔버스 DPR + rAF ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  markDirty();
}
function markDirty() { state.dirty = true; }
function loop() {
  if (state.dirty) {
    render();
    state.dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 모드 진입 ----------
function setMode(idx) {
  if (idx < 0 || idx >= MODES.length) return;
  state.mode = idx;
  state.step = 0;
  state.points = [];
  state.geometry = null;
  state.animProgress = 1;
  stopAuto();
  initInputsForMode();
  renderUI();
  saveState();
  markDirty();
}

function initInputsForMode() {
  const mode = MODES[state.mode];
  state.inputs = {};
  inputGrid.innerHTML = "";
  if (mode.inputs && mode.inputs.length) {
    inputCard.style.display = "";
    mode.inputs.forEach((inp) => {
      state.inputs[inp.key] = inp.default;
      const lbl = document.createElement("label");
      lbl.textContent = inp.label;
      const input = document.createElement("input");
      input.type = "number";
      input.min = inp.min;
      input.max = inp.max;
      input.step = inp.key === "A" ? 1 : 0.5;
      input.value = inp.default;
      input.dataset.key = inp.key;
      input.addEventListener("input", () => {
        const v = parseFloat(input.value);
        if (!isNaN(v)) state.inputs[inp.key] = v;
      });
      inputGrid.appendChild(lbl);
      inputGrid.appendChild(input);
    });
  } else {
    inputCard.style.display = "none";
  }
}

// ---------- 단계 컨트롤 ----------
function ready() {
  const mode = MODES[state.mode];
  if (mode.needPoints && state.points.length < mode.needPoints) return false;
  return true;
}

function nextStep() {
  if (!ready()) return;
  ensureGeometry();
  const total = MODES[state.mode].steps.length;
  if (state.step < total) {
    state.step++;
    state.animProgress = 0;
    runStepAnim();
    saveState();
    renderUI();
    markDirty();
  }
}

function prevStep() {
  if (state.step > 0) {
    state.step--;
    state.animProgress = 1;
    saveState();
    renderUI();
    markDirty();
  }
}

function resetSteps() {
  state.step = 0;
  state.animProgress = 1;
  stopAuto();
  saveState();
  renderUI();
  markDirty();
}

function finishSteps() {
  if (!ready()) return;
  ensureGeometry();
  state.step = MODES[state.mode].steps.length;
  state.animProgress = 1;
  saveState();
  renderUI();
  markDirty();
}

function toggleAuto() {
  if (state.autoTimer) {
    stopAuto();
    return;
  }
  if (!ready()) return;
  ensureGeometry();
  if (state.step >= MODES[state.mode].steps.length) {
    state.step = 0;
  }
  state.autoTimer = setInterval(() => {
    const total = MODES[state.mode].steps.length;
    if (state.step >= total) {
      stopAuto();
      return;
    }
    state.step++;
    state.animProgress = 0;
    runStepAnim();
    renderUI();
    markDirty();
  }, AUTO_INTERVAL);
  autoBtn.textContent = "정지 (Space)";
}

function stopAuto() {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
  autoBtn.textContent = "자동 진행 (Space)";
}

function runStepAnim() {
  if (state.animTimer) clearInterval(state.animTimer);
  const start = performance.now();
  state.animTimer = setInterval(() => {
    const t = (performance.now() - start) / ANIM_MS;
    state.animProgress = Math.min(1, t);
    markDirty();
    if (state.animProgress >= 1) {
      clearInterval(state.animTimer);
      state.animTimer = null;
    }
  }, 16);
}

// ---------- 기하 계산 ----------
function ensureGeometry() {
  state.geometry = computeGeometry();
}

function computeGeometry() {
  const mode = MODES[state.mode];
  const W = canvas.clientWidth || 600;
  const H = canvas.clientHeight || 400;
  const cx = W / 2;
  const cy = H / 2;

  if (mode.id === 0) {
    // 수직이등분선
    let A, B;
    if (state.points.length >= 2) {
      A = state.points[0];
      B = state.points[1];
    } else {
      A = { x: cx - 140, y: cy + 30 };
      B = { x: cx + 140, y: cy - 10 };
    }
    const dist = Math.hypot(B.x - A.x, B.y - A.y);
    let r = dist * 0.7;
    if (state.bad) r = dist * 0.7; // A 호
    let rB = state.bad ? dist * 0.55 : r; // B 호 (잘못된 작도면 다르게)
    // 두 원 교점 (반지름 같다는 가정 하의 정상 작도)
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const baseLen = dist;
    // 중간점에서 수직 방향 거리
    const hSquared = r * r - (baseLen / 2) ** 2;
    const h = hSquared > 0 ? Math.sqrt(hSquared) : 0;
    const dx = (B.x - A.x) / baseLen;
    const dy = (B.y - A.y) / baseLen;
    const nx = -dy, ny = dx; // 수직 방향
    const P = { x: M.x + nx * h, y: M.y + ny * h };
    const Q = { x: M.x - nx * h, y: M.y - ny * h };
    return { A, B, M, P, Q, r, rB, dist };
  }

  if (mode.id === 1) {
    // 각의 이등분선
    let O, X, Y;
    if (state.points.length >= 3) {
      O = state.points[0];
      X = state.points[1];
      Y = state.points[2];
    } else {
      O = { x: cx - 60, y: cy + 80 };
      X = { x: cx + 200, y: cy - 30 };
      Y = { x: cx + 100, y: cy - 130 };
    }
    const r1 = Math.min(Math.hypot(X.x - O.x, X.y - O.y), Math.hypot(Y.x - O.x, Y.y - O.y)) * 0.55;
    // 변 위 점 A, B (O 호와 만남)
    const dirX = { x: X.x - O.x, y: X.y - O.y };
    const lenX = Math.hypot(dirX.x, dirX.y);
    const A = { x: O.x + (dirX.x / lenX) * r1, y: O.y + (dirX.y / lenX) * r1 };
    const dirY = { x: Y.x - O.x, y: Y.y - O.y };
    const lenY = Math.hypot(dirY.x, dirY.y);
    const B = { x: O.x + (dirY.x / lenY) * r1, y: O.y + (dirY.y / lenY) * r1 };
    // r2: AB의 절반보다 큰 값
    const ab = Math.hypot(A.x - B.x, A.y - B.y);
    const r2 = state.bad ? ab * 0.45 : ab * 0.65;
    const r2B = state.bad ? ab * 0.7 : r2;
    // A, B 호의 교점 (각의 내부쪽)
    const M2 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const baseLen2 = ab;
    const hSq = r2 * r2 - (baseLen2 / 2) ** 2;
    const h2 = hSq > 0 ? Math.sqrt(hSq) : 0;
    const dx2 = (B.x - A.x) / baseLen2;
    const dy2 = (B.y - A.y) / baseLen2;
    const nx2 = -dy2, ny2 = dx2;
    // 각의 내부 = O 에서 반대 방향
    const test1 = { x: M2.x + nx2 * h2, y: M2.y + ny2 * h2 };
    const test2 = { x: M2.x - nx2 * h2, y: M2.y - ny2 * h2 };
    const d1 = Math.hypot(test1.x - O.x, test1.y - O.y);
    const d2 = Math.hypot(test2.x - O.x, test2.y - O.y);
    const P = d1 > d2 ? test1 : test2;
    return { O, X, Y, A, B, P, r1, r2, r2B };
  }

  if (mode.id === 2) {
    // SSS — 입력 a, b, c
    let a = state.inputs.a || 5;
    let b = state.inputs.b || 4;
    let c = state.inputs.c || 6;
    // 삼각부등식 검사
    const valid = a + b > c && b + c > a && a + c > b;
    // 스케일: 호(반지름 c, b)가 캔버스 밖으로 나가지 않도록 동적 계산
    // BC 가로폭 = a, 호의 좌우 확장 = max(b, c). 세로 = 호 반지름 max(b, c).
    const horizExtent = a + 2 * Math.max(b, c);
    const vertExtent = Math.max(b, c) * 1.2 + 1;
    const margin = 80;
    const scaleH = (W - 2 * margin) / horizExtent;
    const scaleV = (H - 2 * margin) / vertExtent;
    const scale = Math.min(scaleH, scaleV) * 0.95;
    // 실제 BC 그리기 (수평)
    const Bp = { x: cx - (a * scale) / 2, y: cy + 60 };
    const Cp = { x: cx + (a * scale) / 2, y: cy + 60 };
    let A;
    if (valid) {
      // 코사인 법칙으로 ∠B 계산 (BC=a, AB=c, CA=b)
      // cos B = (a^2 + c^2 - b^2) / (2ac)
      const cosB = (a * a + c * c - b * b) / (2 * a * c);
      const angB = Math.acos(Math.max(-1, Math.min(1, cosB)));
      // A 위치 (B에서 c거리, 각도 angB 위쪽)
      A = { x: Bp.x + Math.cos(-angB) * c * scale, y: Bp.y + Math.sin(-angB) * c * scale };
    } else {
      A = { x: cx, y: cy }; // 무효
    }
    return { B: Bp, C: Cp, A, a, b, c, scale, valid };
  }

  if (mode.id === 3) {
    // SAS — 입력 c, b, A°
    const c = state.inputs.c || 6;
    const b = state.inputs.b || 5;
    const Adeg = state.inputs.A || 60;
    const Arad = (Adeg * Math.PI) / 180;
    // SAS: AB(=c)와 AC(=b)를 포함, 각도에 따라 b는 위쪽으로 sin(A) * b 만큼 솟음
    const horizExtent = c + Math.max(b * Math.abs(Math.cos(Arad)), 0);
    const vertExtent = Math.abs(b * Math.sin(Arad)) + 1;
    const margin = 80;
    const scaleH = (W - 2 * margin) / horizExtent;
    const scaleV = (H - 2 * margin) / vertExtent;
    const scale = Math.min(scaleH, scaleV) * 0.9;
    const Ap = { x: cx - (c * scale) / 2, y: cy + 60 };
    const Bp = { x: Ap.x + c * scale, y: Ap.y };
    const Cp = { x: Ap.x + Math.cos(-Arad) * b * scale, y: Ap.y + Math.sin(-Arad) * b * scale };
    return { A: Ap, B: Bp, C: Cp, b, c, Adeg, Arad, scale };
  }

  return null;
}

// ---------- 렌더 ----------
function render() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // 격자(아주 옅은) — 화이트보드 분위기
  drawFaintGrid(W, H);

  const mode = MODES[state.mode];

  // 점 입력 단계
  if (mode.needPoints && state.points.length < mode.needPoints) {
    drawHelperDots();
    drawClickHint();
    return;
  }

  if (!state.geometry) {
    state.geometry = computeGeometry();
  }
  const g = state.geometry;
  if (!g) return;

  const step = state.step; // 0 = 초기 상태, total = 완료
  const p = state.animProgress;

  if (mode.id === 0) renderPerpendicularBisector(g, step, p);
  else if (mode.id === 1) renderAngleBisector(g, step, p);
  else if (mode.id === 2) renderSSS(g, step, p);
  else if (mode.id === 3) renderSAS(g, step, p);
}

function drawFaintGrid(W, H) {
  ctx.strokeStyle = C.faint;
  ctx.lineWidth = 0.5;
  const gap = 24;
  ctx.beginPath();
  for (let x = 0; x <= W; x += gap) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y <= H; y += gap) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();
}

function drawHelperDots() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  state.points.forEach((p, i) => {
    drawPoint(p, ["A", "B", "C", "D"][i] || String(i + 1), C.point);
  });
}

function drawClickHint() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const mode = MODES[state.mode];
  const next = state.points.length;
  const hint = mode.pointHints[next] || "다음 점을 클릭";
  ctx.fillStyle = C.label;
  ctx.font = "bold 14px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${hint}`, W / 2, H / 2);
  ctx.fillStyle = "#8B7355";
  ctx.font = "12px 'D2Coding', monospace";
  ctx.fillText(`(${next + 1}/${mode.needPoints})`, W / 2, H / 2 + 22);
}

// ---------- 점·선·호 그리기 헬퍼 ----------
function drawPoint(p, label, color = C.point) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (label) {
    ctx.fillStyle = C.label;
    ctx.font = "bold 13px 'Pretendard', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, p.x + 7, p.y - 7);
  }
}

function drawSegment(A, B, color, width = 1.6, dash = null) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash); else ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSegmentPartial(A, B, t, color, width = 1.6) {
  const x = A.x + (B.x - A.x) * t;
  const y = A.y + (B.y - A.y) * t;
  drawSegment(A, { x, y }, color, width);
}

function drawCircleArc(cx, cy, r, a0, a1, color, width = 1.2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1);
  ctx.stroke();
}

// 두 점 사이 각도 (atan2, x축 기준)
function ang(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function drawArcThroughPoint(center, throughLen, throughAng, sweep, t, color, width = 1.2) {
  // 중심에서 throughAng 방향으로 throughLen만큼 떨어진 위치를 호로 점진적 그리기
  const a0 = throughAng - sweep / 2;
  const a1 = throughAng + sweep / 2;
  const a1t = a0 + (a1 - a0) * t;
  drawCircleArc(center.x, center.y, throughLen, a0, a1t, color, width);
}

function drawFullCircle(cx, cy, r, color, width = 1.2, dash = [3, 3]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- 모드 0: 수직이등분선 렌더 ----------
function renderPerpendicularBisector(g, step, p) {
  const { A, B, M, P, Q, r, rB } = g;
  const aimAng = ang(A, B);
  const halfSweep = Math.PI * 0.45;

  // 선분 AB는 step >= 1 부터
  if (step >= 1) {
    const t = step === 1 ? p : 1;
    drawSegmentPartial(A, B, t, C.given, 1.8);
  }
  drawPoint(A, "A", C.point);
  drawPoint(B, "B", C.point);

  // step >= 2: A 호
  if (step >= 2) {
    const t = step === 2 ? p : 1;
    const a0 = aimAng - halfSweep;
    const a1 = aimAng + halfSweep;
    drawCircleArc(A.x, A.y, r, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
  }

  // step >= 3: B 호
  if (step >= 3) {
    const t = step === 3 ? p : 1;
    const baseAng = aimAng + Math.PI; // B에서 A 방향
    const a0 = baseAng - halfSweep;
    const a1 = baseAng + halfSweep;
    const useR = state.bad ? rB : r;
    const color = state.bad ? C.bad : C.arc;
    drawCircleArc(B.x, B.y, useR, a0, a0 + (a1 - a0) * t, color, 1.2);
  }

  // step >= 3 끝나면 교점 P, Q
  if (step >= 3 && !state.bad) {
    drawPoint(P, "P", C.aux);
    drawPoint(Q, "Q", C.aux);
  }

  // step >= 4: PQ 잇기
  if (step >= 4 && !state.bad) {
    const t = step === 4 ? p : 1;
    drawSegmentPartial(P, Q, t, C.result, 2.2);
    drawPoint(M, "M", C.pointResult);
  }

  // step >= 5: 합동 시각 — APQ, BPQ 음영
  if (step >= 5 && !state.bad) {
    drawTriangleFill(A, P, Q, "rgba(199, 93, 44, 0.10)");
    drawTriangleFill(B, P, Q, "rgba(107, 126, 78, 0.10)");
    drawSegment(A, P, C.aux, 1.4);
    drawSegment(A, Q, C.aux, 1.4);
    drawSegment(B, P, C.aux, 1.4);
    drawSegment(B, Q, C.aux, 1.4);
  }

  // 잘못된 작도 시 경고
  stageEl.classList.toggle("bad", state.bad && step >= 3);
}

function drawTriangleFill(A, B, C_, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.lineTo(C_.x, C_.y);
  ctx.closePath();
  ctx.fill();
}

// ---------- 모드 1: 각의 이등분선 렌더 ----------
function renderAngleBisector(g, step, p) {
  const { O, X, Y, A, B, P, r1, r2, r2B } = g;

  // step >= 1: 두 반직선
  if (step >= 1) {
    const t = step === 1 ? p : 1;
    drawSegmentPartial(O, X, t, C.given, 1.8);
    drawSegmentPartial(O, Y, t, C.given, 1.8);
    drawPoint(O, "O", C.point);
    drawPoint(X, "X", C.point);
    drawPoint(Y, "Y", C.point);
  } else {
    drawPoint(O, "O", C.point);
    drawPoint(X, "X", C.point);
    drawPoint(Y, "Y", C.point);
    drawSegment(O, X, "#C8B68A", 1.4, [3, 3]);
    drawSegment(O, Y, "#C8B68A", 1.4, [3, 3]);
  }

  // step >= 2: O 호 (A, B)
  if (step >= 2) {
    const t = step === 2 ? p : 1;
    const angX = ang(O, X);
    const angY = ang(O, Y);
    let a0 = Math.min(angX, angY) - 0.1;
    let a1 = Math.max(angX, angY) + 0.1;
    if (a1 - a0 > Math.PI) {
      // 각이 반시계 좁은 쪽
      a0 = Math.max(angX, angY) - 0.1;
      a1 = Math.min(angX, angY) + 2 * Math.PI + 0.1;
    }
    drawCircleArc(O.x, O.y, r1, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
    if (t > 0.99) {
      drawPoint(A, "A", C.aux);
      drawPoint(B, "B", C.aux);
    }
  }

  // step >= 3: A 호
  if (step >= 3) {
    const t = step === 3 ? p : 1;
    const aimAng = ang(A, B);
    const a0 = aimAng - 0.7;
    const a1 = aimAng + 0.7;
    drawCircleArc(A.x, A.y, r2, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
  }

  // step >= 4: B 호
  if (step >= 4) {
    const t = step === 4 ? p : 1;
    const aimAng = ang(B, A);
    const a0 = aimAng - 0.7;
    const a1 = aimAng + 0.7;
    const useR = state.bad ? r2B : r2;
    const color = state.bad ? C.bad : C.arc;
    drawCircleArc(B.x, B.y, useR, a0, a0 + (a1 - a0) * t, color, 1.2);
    if (t > 0.99 && !state.bad) {
      drawPoint(P, "P", C.aux);
    }
  }

  // step >= 5: OP 반직선
  if (step >= 5 && !state.bad) {
    const t = step === 5 ? p : 1;
    // 반직선 연장
    const dx = P.x - O.x, dy = P.y - O.y;
    const len = Math.hypot(dx, dy);
    const ext = 200;
    const tip = { x: O.x + (dx / len) * (len + ext), y: O.y + (dy / len) * (len + ext) };
    drawSegmentPartial(O, tip, t, C.result, 2.2);
  }

  // step >= 6: 삼각형 OAP, OBP
  if (step >= 6 && !state.bad) {
    drawTriangleFill(O, A, P, "rgba(199, 93, 44, 0.10)");
    drawTriangleFill(O, B, P, "rgba(107, 126, 78, 0.10)");
    drawSegment(O, A, C.aux, 1.4);
    drawSegment(O, B, C.aux, 1.4);
    drawSegment(A, P, C.aux, 1.4);
    drawSegment(B, P, C.aux, 1.4);
  }

  stageEl.classList.toggle("bad", state.bad && step >= 4);
}

// ---------- 모드 2: SSS 렌더 ----------
function renderSSS(g, step, p) {
  const { A, B, C: Cp, a, b, c, scale, valid } = g;

  if (!valid) {
    ctx.fillStyle = C.bad;
    ctx.font = "bold 16px 'Pretendard', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("삼각부등식 위배 — 세 변으로 삼각형을 만들 수 없습니다.", canvas.clientWidth / 2, canvas.clientHeight / 2);
    return;
  }

  // step >= 1: BC 그리기
  if (step >= 1) {
    const t = step === 1 ? p : 1;
    drawSegmentPartial(B, Cp, t, C.given, 1.8);
    drawPoint(B, "B", C.point);
    drawPoint(Cp, "C", C.point);
    // 라벨 a
    drawLengthLabel(B, Cp, `a = ${a}`, 14);
  }

  // step >= 2: B 호 (반지름 c)
  if (step >= 2) {
    const t = step === 2 ? p : 1;
    const a0 = -Math.PI * 0.95;
    const a1 = -Math.PI * 0.05;
    drawCircleArc(B.x, B.y, c * scale, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
  }

  // step >= 3: C 호 (반지름 b)
  if (step >= 3) {
    const t = step === 3 ? p : 1;
    const a0 = -Math.PI * 0.95;
    const a1 = -Math.PI * 0.05;
    drawCircleArc(Cp.x, Cp.y, b * scale, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
  }

  // step >= 4: A 점
  if (step >= 4) {
    drawPoint(A, "A", C.aux);
  }

  // step >= 5: AB, AC 잇기
  if (step >= 5) {
    const t = step === 5 ? p : 1;
    drawSegmentPartial(A, B, t, C.result, 2.0);
    drawSegmentPartial(A, Cp, t, C.result, 2.0);
    if (t > 0.99) {
      drawLengthLabel(A, B, `c = ${c}`, -16);
      drawLengthLabel(Cp, A, `b = ${b}`, -16);
    }
  }
}

// ---------- 모드 3: SAS 렌더 ----------
function renderSAS(g, step, p) {
  const { A, B, C: Cp, b, c, Adeg, Arad, scale } = g;

  // step >= 1: AB
  if (step >= 1) {
    const t = step === 1 ? p : 1;
    drawSegmentPartial(A, B, t, C.given, 1.8);
    drawPoint(A, "A", C.point);
    drawPoint(B, "B", C.point);
    drawLengthLabel(A, B, `c = ${c}`, 16);
  }

  // step >= 2: A 보조 호
  if (step >= 2) {
    const t = step === 2 ? p : 1;
    const r = Math.min(c, b) * scale * 0.35;
    const a0 = -Arad - 0.3;
    const a1 = 0.3;
    drawCircleArc(A.x, A.y, r, a0, a0 + (a1 - a0) * t, C.arc, 1.2);
  }

  // step >= 3: ∠A 작도된 반직선
  if (step >= 3) {
    const t = step === 3 ? p : 1;
    const ext = b * scale + 30;
    const tip = { x: A.x + Math.cos(-Arad) * ext, y: A.y + Math.sin(-Arad) * ext };
    drawSegmentPartial(A, tip, t, C.aux, 1.6);
    drawAngleArc(A, B, Cp, 28, C.aux);
    if (t > 0.99) {
      ctx.fillStyle = C.aux;
      ctx.font = "bold 12px 'Pretendard', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`∠A = ${Adeg}°`, A.x + 16, A.y + 4);
    }
  }

  // step >= 4: C 점
  if (step >= 4) {
    drawPoint(Cp, "C", C.aux);
    drawLengthLabel(A, Cp, `b = ${b}`, -16);
  }

  // step >= 5: BC
  if (step >= 5) {
    const t = step === 5 ? p : 1;
    drawSegmentPartial(B, Cp, t, C.result, 2.0);
    if (t > 0.99) {
      const dist = Math.hypot(B.x - Cp.x, B.y - Cp.y) / scale;
      drawLengthLabel(B, Cp, `a = ${dist.toFixed(1)}`, 16);
    }
  }
}

function drawAngleArc(vertex, p1, p2, r, color) {
  const a1 = ang(vertex, p1);
  const a2 = ang(vertex, p2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  // 짧은 호 방향
  let start = Math.min(a1, a2);
  let end = Math.max(a1, a2);
  if (end - start > Math.PI) { const t = start; start = end; end = t + 2 * Math.PI; }
  ctx.arc(vertex.x, vertex.y, r, start, end);
  ctx.stroke();
}

function drawLengthLabel(P, Q, text, offset = 14) {
  const mx = (P.x + Q.x) / 2;
  const my = (P.y + Q.y) / 2;
  const dx = Q.x - P.x, dy = Q.y - P.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  ctx.fillStyle = C.label;
  ctx.font = "12px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, mx + nx * offset, my + ny * offset);
}

// ---------- UI 갱신 ----------
function renderUI() {
  // 탭
  tabBtns.forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.mode, 10) === state.mode);
  });

  const mode = MODES[state.mode];
  modeTitle.textContent = mode.title;

  const total = mode.steps.length;
  stepTotalEl.textContent = String(total);
  stepCurEl.textContent = String(state.step);
  modeMeta.textContent = `모드 ${mode.id + 1} / ${state.step}/${total} 단계 — ${mode.subtitle}`;

  // 점 입력 필요 여부
  const needsClick = mode.needPoints && state.points.length < mode.needPoints;
  if (needsClick) {
    stageHint.style.display = "";
    stageHint.textContent = mode.pointHints[state.points.length] + ` (${state.points.length + 1}/${mode.needPoints})`;
    stageOverlay.textContent = `MODE ${mode.id + 1} — 점 입력 필요`;
  } else {
    stageHint.style.display = "none";
    stageOverlay.textContent = `MODE ${mode.id + 1} — ${mode.subtitle}`;
  }

  // 현재 단계 카드
  if (state.step === 0) {
    stepLabel.textContent = needsClick ? "점을 클릭하세요" : "다음 단계 → 를 눌러 작도 시작";
    stepNarration.textContent = needsClick
      ? mode.pointHints[state.points.length] + " — 캔버스 위 클릭."
      : "위 도형은 출발 도형입니다. '다음 단계'를 누르면 자/컴퍼스가 한 단계씩 그어집니다.";
    stepEq.innerHTML = "";
    stepPrinciple.classList.add("hidden");
    principleLine.textContent = "";
  } else {
    const s = mode.steps[state.step - 1];
    stepLabel.innerHTML = "";
    renderTeX(stepLabel, s.label.replace(/Step \d+\.\s*/, ""), false);
    stepLabel.insertAdjacentHTML("afterbegin", `<span style="color:var(--accent);font-family:'D2Coding',monospace;font-size:11px;letter-spacing:0.6px;">STEP ${String(state.step).padStart(2, "0")}</span><br>`);
    stepNarration.innerHTML = "";
    // narration 안의 \( ... \) 부분 KaTeX 처리
    renderNarration(stepNarration, s.narration);
    stepEq.innerHTML = "";
    renderTeX(stepEq, s.eq, true);
    if (s.principle) {
      stepPrinciple.classList.remove("hidden");
      stepPrinciple.textContent = s.principle.replace(/\\\(|\\\)/g, "");
      principleLine.textContent = s.principle.replace(/\\\(|\\\)/g, "");
    } else {
      stepPrinciple.classList.add("hidden");
      principleLine.textContent = "";
    }
    if (s.conclusion) {
      stepPrinciple.style.borderLeftColor = "var(--accent)";
      stepPrinciple.style.color = "var(--accent)";
    } else {
      stepPrinciple.style.borderLeftColor = "var(--sage)";
      stepPrinciple.style.color = "var(--sage)";
    }
  }

  // 버튼 enable/disable
  prevBtn.disabled = state.step === 0;
  nextBtn.disabled = needsClick || state.step >= total;
  resetBtn.disabled = state.step === 0;
  finishBtn.disabled = needsClick || state.step >= total;
}

// narration 안에 \( inline tex \) 가 있으면 KaTeX 렌더로 분할
function renderNarration(container, text) {
  const re = /\\\((.+?)\\\)/g;
  let last = 0;
  let m;
  container.innerHTML = "";
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      container.appendChild(document.createTextNode(text.slice(last, m.index)));
    }
    const span = document.createElement("span");
    container.appendChild(span);
    renderTeX(span, m[1], false);
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    container.appendChild(document.createTextNode(text.slice(last)));
  }
}

// ---------- 입력 (점 클릭) ----------
canvas.addEventListener("click", (e) => {
  const mode = MODES[state.mode];
  if (!mode.needPoints) return;
  if (state.points.length >= mode.needPoints) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  state.points.push({ x, y });
  if (state.points.length === mode.needPoints) {
    ensureGeometry();
  }
  saveState();
  renderUI();
  markDirty();
});

// ---------- 입력 적용 ----------
applyInput.addEventListener("click", () => {
  ensureGeometry();
  state.step = 0;
  state.animProgress = 1;
  saveState();
  renderUI();
  markDirty();
});

// ---------- 토글 ----------
badToggle.addEventListener("change", () => {
  state.bad = badToggle.checked;
  ensureGeometry();
  saveState();
  markDirty();
});

// ---------- 이벤트 바인딩 ----------
tabBtns.forEach((b) => {
  if (!b.dataset.mode) return; // 데모 버튼은 별도 처리
  b.addEventListener("click", () => setMode(parseInt(b.dataset.mode, 10)));
});

// 데모 버튼 — 예시 점 자동 배치 + 마지막 단계까지 진행 (강의·감사 가시성)
const demoBtn = document.getElementById("demo-load");
if (demoBtn) {
  demoBtn.addEventListener("click", () => {
    const mode = MODES[state.mode];
    if (!mode || !mode.needPoints) return;
    const rect = canvas.getBoundingClientRect();
    const cw = rect.width || 600, chh = rect.height || 400;
    state.points = [];
    if (mode.id === 0) {
      state.points.push({ x: cw * 0.30, y: chh * 0.55 });
      state.points.push({ x: cw * 0.70, y: chh * 0.50 });
    } else if (mode.id === 1) {
      state.points.push({ x: cw * 0.40, y: chh * 0.60 });
      state.points.push({ x: cw * 0.75, y: chh * 0.30 });
      state.points.push({ x: cw * 0.30, y: chh * 0.25 });
    } else {
      state.points.push({ x: cw * 0.30, y: chh * 0.65 });
      state.points.push({ x: cw * 0.70, y: chh * 0.65 });
      state.points.push({ x: cw * 0.50, y: chh * 0.30 });
    }
    ensureGeometry();
    state.step = MODES[state.mode].steps.length;
    state.animProgress = 1;
    saveState();
    renderUI();
    markDirty();
  });
}
prevBtn.addEventListener("click", prevStep);
nextBtn.addEventListener("click", nextStep);
autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", resetSteps);
finishBtn.addEventListener("click", finishSteps);

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") setMode(0);
  else if (e.key === "2") setMode(1);
  else if (e.key === "3") setMode(2);
  else if (e.key === "4") setMode(3);
  else if (e.key === "ArrowRight") { e.preventDefault(); nextStep(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); prevStep(); }
  else if (e.key === "r" || e.key === "R") resetSteps();
  else if (e.key === " ") { e.preventDefault(); toggleAuto(); }
});

window.addEventListener("resize", () => {
  fitCanvas();
  ensureGeometry();
  markDirty();
});

// ---------- 영속화 ----------
async function saveState() {
  if (window.tame && window.tame.storage) {
    try {
      await window.tame.storage.set("state", {
        mode: state.mode,
        step: state.step,
        points: state.points,
        inputs: state.inputs,
        bad: state.bad,
      });
    } catch (e) { /* ignore */ }
  }
}

async function restoreState() {
  if (window.tame && window.tame.storage) {
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s.mode === "number") {
        state.mode = Math.max(0, Math.min(MODES.length - 1, s.mode));
        state.points = Array.isArray(s.points) ? s.points : [];
        state.inputs = s.inputs || {};
        state.bad = !!s.bad;
        state.step = Math.max(0, Math.min(MODES[state.mode].steps.length, s.step || 0));
        badToggle.checked = state.bad;
      }
    } catch (e) { /* ignore */ }
  }
}

// ---------- 합동 조건 카드 토글 ----------
function setupCongruenceToggle() {
  const toggle = document.getElementById("cong-toggle");
  const list = document.getElementById("cong-def-list");
  const arrow = document.getElementById("cong-toggle-arrow");
  if (!toggle || !list) return;
  let collapsed = false;
  toggle.addEventListener("click", () => {
    collapsed = !collapsed;
    list.style.display = collapsed ? "none" : "";
    if (arrow) arrow.textContent = collapsed ? "▶" : "▼";
  });
}

// ---------- 부트 ----------
async function boot() {
  await restoreState();
  fitCanvas();
  initInputsForMode();
  renderCongruenceDefs();
  setupCongruenceToggle();
  renderUI();
  ensureGeometry();
  markDirty();
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await boot();
  });
} else {
  boot();
}
