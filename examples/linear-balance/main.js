// 일차방정식 — 균형 저울로 풀어보기 (Tier 1 .eduapp, Archetype A)
// 등식 ax + b = cx + d 를 정수 계수로만 다룬다 (단, ÷2는 짝수일 때만 모두 정수 유지).
// 분수 포함 문제(x/2 + 3 = 7)는 lhs={a:1,b:6}, rhs={a:0,b:14} 식의 "사전에 ×2된 형태"로 시작.

const PROBLEMS = [
  {
    id: 1,
    label: "2x + 3 = 11",
    display: "2x + 3 = 11",
    lhs: { a: 2, b: 3 },
    rhs: { a: 0, b: 11 },
  },
  {
    id: 2,
    label: "3x − 5 = 16",
    display: "3x - 5 = 16",
    lhs: { a: 3, b: -5 },
    rhs: { a: 0, b: 16 },
  },
  {
    id: 3,
    label: "5x + 2 = 2x + 11",
    display: "5x + 2 = 2x + 11",
    lhs: { a: 5, b: 2 },
    rhs: { a: 2, b: 11 },
  },
  {
    id: 4,
    label: "2(x + 3) = 14",
    display: "2(x + 3) = 14",
    // 전개된 형태: 2x + 6 = 14
    lhs: { a: 2, b: 6 },
    rhs: { a: 0, b: 14 },
  },
  {
    id: 5,
    label: "x + 6 = 14  (원식: x/2 + 3 = 7 양변 ×2)",
    display: "x + 6 = 14",
    note: "원식 x/2 + 3 = 7 의 양변에 2를 곱한 형태",
    lhs: { a: 1, b: 6 },
    rhs: { a: 0, b: 14 },
  },
];

// ─────────────────────────────────────────────────────────────────────
// 상태
// ─────────────────────────────────────────────────────────────────────

const state = {
  problemIdx: 0,
  // 현재 식: lhs.a · x + lhs.b = rhs.a · x + rhs.b
  lhs: { a: 0, b: 0 },
  rhs: { a: 0, b: 0 },
  history: [], // [{ op: "+1", lhs, rhs, solved }]
  solved: false,
  // 시각 애니메이션 (좌우 무게의 즉시값과 보정값)
  visTilt: 0, // -1 (왼쪽 무거움) ~ 1 (오른쪽 무거움)
  visTargetTilt: 0,
  shake: 0, // 잘못된 조작 시 0→1로 set
};

// 무게: x블록은 X_WEIGHT (시각용), 정수는 1당 1단위.
// 단, x블록의 "실제 무게"는 풀이 진행에 따라 모르는 채로 동작해야 하므로,
// 시각용으로는 정답 x값을 사용해 균형/불균형을 표현.
// (수학적으로 등식이 맞으면 저울도 균형이어야 하니까!)

function currentX(problem) {
  // 정답 x 값 계산 (a1·x + b1 = a2·x + b2 → x = (b2 - b1) / (a1 - a2))
  const da = problem.lhs.a - problem.rhs.a;
  if (da === 0) return null;
  return (problem.rhs.b - problem.lhs.b) / da;
}

function evalSide(side, xVal) {
  return side.a * xVal + side.b;
}

function isBalanced() {
  // 현재 식이 등식으로 성립하는지 = 변형이 올바르게 됐는지
  const xVal = currentX(PROBLEMS[state.problemIdx]);
  if (xVal === null) return true;
  return Math.abs(evalSide(state.lhs, xVal) - evalSide(state.rhs, xVal)) < 1e-9;
}

function isSolved() {
  // x = 어떤 수 형태인지: lhs = {a:1, b:0}, rhs = {a:0, b:k} (또는 그 반대)
  const L = state.lhs, R = state.rhs;
  if (L.a === 1 && L.b === 0 && R.a === 0) return { x: R.b };
  if (R.a === 1 && R.b === 0 && L.a === 0) return { x: L.b };
  return null;
}

// ─────────────────────────────────────────────────────────────────────
// 식 → KaTeX
// ─────────────────────────────────────────────────────────────────────

function sideToTex(side) {
  const { a, b } = side;
  let parts = [];
  if (a !== 0) {
    if (a === 1) parts.push("x");
    else if (a === -1) parts.push("-x");
    else parts.push(`${a}x`);
  }
  if (b !== 0 || a === 0) {
    if (parts.length === 0) parts.push(String(b));
    else if (b > 0) parts.push(`+ ${b}`);
    else parts.push(`- ${Math.abs(b)}`);
  }
  if (parts.length === 0) return "0";
  return parts.join(" ");
}

function eqToTex(lhs, rhs) {
  return `${sideToTex(lhs)} = ${sideToTex(rhs)}`;
}

// ─────────────────────────────────────────────────────────────────────
// 조작
// ─────────────────────────────────────────────────────────────────────

function applyOp(op) {
  if (state.solved) return;
  const before = { lhs: { ...state.lhs }, rhs: { ...state.rhs } };
  let label = "";

  switch (op) {
    case "add1":
      state.lhs.b += 1; state.rhs.b += 1; label = "+1 to both";
      break;
    case "sub1":
      state.lhs.b -= 1; state.rhs.b -= 1; label = "-1 from both";
      break;
    case "addX":
      state.lhs.a += 1; state.rhs.a += 1; label = "+x to both";
      break;
    case "subX":
      state.lhs.a -= 1; state.rhs.a -= 1; label = "-x from both";
      break;
    case "mul2":
      state.lhs.a *= 2; state.lhs.b *= 2;
      state.rhs.a *= 2; state.rhs.b *= 2;
      label = "x2 both sides";
      break;
    case "div2":
      // 양변 모두 2로 나뉘는지 확인
      if ([state.lhs.a, state.lhs.b, state.rhs.a, state.rhs.b].some((v) => v % 2 !== 0)) {
        showToast("2로 나눌 수 없어요 — 모든 항이 짝수가 아닙니다", true);
        triggerShake();
        return;
      }
      state.lhs.a /= 2; state.lhs.b /= 2;
      state.rhs.a /= 2; state.rhs.b /= 2;
      label = "/2 both sides";
      break;
    case "tidy":
      // 동류항 정리: 이미 a·x + b 형태로 저장되므로 변화 없음.
      // 단, "x를 한쪽으로, 상수를 한쪽으로" 정리하는 게 의미가 있는데,
      // 본 시뮬에선 a, b가 항상 정리된 상태라 단순히 시각적으로 강조만.
      showToast("이미 정리된 형태입니다", false);
      return;
    case "reset":
      resetCurrentProblem();
      return;
  }

  // 변형 후 등식 균형 확인
  const balanced = isBalanced();
  state.history.push({
    op: label,
    lhs: { ...state.lhs },
    rhs: { ...state.rhs },
    balanced,
  });

  // 정답 도달 검사
  const sol = isSolved();
  if (sol) {
    state.solved = true;
    state.history[state.history.length - 1].solved = true;
    showToast(`정답!  x = ${sol.x}`, false);
  }

  state.visTargetTilt = computeTilt();
  renderTrace();
  saveState();
}

function computeTilt() {
  // 현재 식의 시각적 무게 차이
  const xVal = currentX(PROBLEMS[state.problemIdx]) ?? 1;
  const lWeight = evalSide(state.lhs, xVal);
  const rWeight = evalSide(state.rhs, xVal);
  const diff = lWeight - rWeight;
  // 정규화: tilt는 -1~1, 차이 클수록 1에 가까움
  return Math.max(-1, Math.min(1, diff / Math.max(8, Math.abs(lWeight) + Math.abs(rWeight))));
}

function triggerShake() {
  state.shake = 1;
}

// ─────────────────────────────────────────────────────────────────────
// 문제 로드/네비
// ─────────────────────────────────────────────────────────────────────

function loadProblem(idx) {
  state.problemIdx = ((idx % PROBLEMS.length) + PROBLEMS.length) % PROBLEMS.length;
  resetCurrentProblem();
}

function resetCurrentProblem() {
  const p = PROBLEMS[state.problemIdx];
  state.lhs = { ...p.lhs };
  state.rhs = { ...p.rhs };
  state.history = [{
    op: "시작",
    lhs: { ...state.lhs },
    rhs: { ...state.rhs },
    balanced: true,
  }];
  state.solved = false;
  state.visTargetTilt = 0;
  document.getElementById("probIndex").textContent = state.problemIdx + 1;
  document.getElementById("probTotal").textContent = PROBLEMS.length;
  document.getElementById("probLabel").textContent = p.display;
  document.getElementById("progFill").style.width = `${((state.problemIdx + 1) / PROBLEMS.length) * 100}%`;
  document.getElementById("progText").textContent = `${state.problemIdx + 1}/${PROBLEMS.length}`;
  renderTrace();
  saveState();
}

// ─────────────────────────────────────────────────────────────────────
// 렌더 — 트레이스 (KaTeX)
// ─────────────────────────────────────────────────────────────────────

function renderTrace() {
  const el = document.getElementById("trace");
  // 라벨은 유지, 라인만 새로 그림
  el.innerHTML = '<div class="label">변형 이력</div>';
  state.history.forEach((h) => {
    const line = document.createElement("div");
    line.className = "trace-line" + (h.solved ? " solved" : "");
    const op = document.createElement("span");
    op.className = "op";
    op.textContent = h.op;
    const eq = document.createElement("span");
    eq.className = "eq";
    if (window.katex) {
      try {
        eq.innerHTML = window.katex.renderToString(eqToTex(h.lhs, h.rhs), { throwOnError: false });
      } catch {
        eq.textContent = eqToTex(h.lhs, h.rhs);
      }
    } else {
      eq.textContent = eqToTex(h.lhs, h.rhs);
    }
    line.appendChild(op);
    line.appendChild(eq);
    el.appendChild(line);
  });
  el.scrollTop = el.scrollHeight;
}

// ─────────────────────────────────────────────────────────────────────
// 저울 그리기 (Canvas)
// ─────────────────────────────────────────────────────────────────────

const canvas = document.getElementById("balance");
const ctx = canvas.getContext("2d");

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawBalance() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const W = rect.width, H = rect.height;

  // 시각 보간
  const tiltLerp = 0.18;
  state.visTilt += (state.visTargetTilt - state.visTilt) * tiltLerp;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.06);

  ctx.clearRect(0, 0, W, H);

  const cx = W / 2;
  const baseY = H * 0.78;
  const armY = H * 0.40;
  const armLen = Math.min(W * 0.36, 360);

  // 흔들림(잘못된 조작)
  const shakeOffset = state.shake > 0 ? Math.sin(performance.now() / 30) * 6 * state.shake : 0;

  // 각도 (radians) — tilt -1=왼쪽 다운(왼쪽 무거움)
  const angle = state.visTilt * 0.22 + (state.shake > 0 ? Math.sin(performance.now() / 25) * 0.05 * state.shake : 0);

  // ─── 받침대 (사다리꼴) ───
  ctx.fillStyle = "#B89A6F";
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 70, baseY + 50);
  ctx.lineTo(cx + 70, baseY + 50);
  ctx.lineTo(cx + 30, baseY);
  ctx.lineTo(cx - 30, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 바닥 그림자
  ctx.fillStyle = "rgba(62,44,27,0.08)";
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 56, 100, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // ─── 기둥 ───
  ctx.fillStyle = "#A57F4C";
  ctx.strokeStyle = "#6B4F2E";
  ctx.fillRect(cx - 6, armY, 12, baseY - armY);
  ctx.strokeRect(cx - 6, armY, 12, baseY - armY);

  // 기둥 꼭대기 피벗
  ctx.fillStyle = "#6B4F2E";
  ctx.beginPath();
  ctx.arc(cx, armY, 7, 0, Math.PI * 2);
  ctx.fill();

  // ─── 가로 막대 (회전) ───
  ctx.save();
  ctx.translate(cx + shakeOffset, armY);
  ctx.rotate(angle);

  // 막대
  ctx.fillStyle = "#C9A47A";
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.5;
  ctx.fillRect(-armLen, -5, armLen * 2, 10);
  ctx.strokeRect(-armLen, -5, armLen * 2, 10);

  // 양 끝 매달림 끈 + 접시
  drawDish(-armLen, "left");
  drawDish(armLen, "right");

  ctx.restore();
}

function drawDish(x, side) {
  // 끈 (막대 끝에서 접시까지)
  const dishLen = 90;
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 25, 0);
  ctx.lineTo(x, dishLen - 6);
  ctx.moveTo(x + 25, 0);
  ctx.lineTo(x, dishLen - 6);
  ctx.stroke();

  // 접시 (얕은 그릇)
  ctx.fillStyle = "#EFE7D2";
  ctx.strokeStyle = "#8B7355";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, dishLen, 70, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 접시 위 내용물 그리기
  drawDishContents(x, dishLen - 8, side === "left" ? state.lhs : state.rhs);
}

function drawDishContents(cx, topY, side) {
  // x 블록 |a|개와 정수 추 |b|개 (부호는 색으로 구분)
  const xCount = Math.abs(side.a);
  const xSign = Math.sign(side.a);
  const bCount = Math.abs(side.b);
  const bSign = Math.sign(side.b);

  // x 블록: 사각형, 너비 28 높이 36
  const xW = 28, xH = 36;
  const wSize = 14; // 정수 추 지름

  // 배치: 접시 위에 좌→우로, 접시 폭 ~120px 이내
  const margin = 60;
  const spacing = 4;

  // x 블록부터 (왼쪽 정렬)
  let curX = cx - margin + 4;
  for (let i = 0; i < xCount; i++) {
    const blockY = topY - xH;
    if (xSign > 0) {
      ctx.fillStyle = "#A57F4C";
      ctx.strokeStyle = "#6B4F2E";
    } else {
      // 음수 x: 빗금 패턴 같은 느낌으로 다른 톤
      ctx.fillStyle = "#D4A35C";
      ctx.strokeStyle = "#8B6A2E";
    }
    ctx.lineWidth = 1.2;
    roundRect(ctx, curX, blockY, xW, xH, 4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = xSign > 0 ? "#FFFCF5" : "#3E2C1B";
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(xSign > 0 ? "x" : "-x", curX + xW / 2, blockY + xH / 2);
    curX += xW + spacing;
  }

  // 정수 추: 작은 원 (스택)
  // 접시 위 오른쪽 영역에 가로로 놓고, 너무 많으면 위로 쌓기
  if (bCount > 0) {
    const startX = curX + 8;
    let col = 0, row = 0;
    const maxCols = Math.max(1, Math.floor(((cx + margin) - startX) / (wSize + 2)));
    for (let i = 0; i < bCount; i++) {
      const wx = startX + col * (wSize + 2) + wSize / 2;
      const wy = topY - wSize / 2 - row * (wSize + 2);
      if (bSign > 0) {
        ctx.fillStyle = "#C75D2C";
        ctx.strokeStyle = "#8B3D1A";
      } else {
        ctx.fillStyle = "#FFFCF5";
        ctx.strokeStyle = "#C75D2C";
      }
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(wx, wy, wSize / 2, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      col++;
      if (col >= maxCols) { col = 0; row++; }
    }
  }

  // 빈 접시
  if (xCount === 0 && bCount === 0) {
    ctx.fillStyle = "#8B7355";
    ctx.font = "12px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("(비어있음)", cx, topY - 14);
  }

  // 측면 라벨 (식 표현)
  ctx.fillStyle = "#3E2C1B";
  ctx.font = "bold 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.fillText(formatSide(side), cx, topY + 24);
}

function formatSide(side) {
  const { a, b } = side;
  let parts = [];
  if (a !== 0) {
    if (a === 1) parts.push("x");
    else if (a === -1) parts.push("-x");
    else parts.push(`${a}x`);
  }
  if (b !== 0 || a === 0) {
    if (parts.length === 0) parts.push(String(b));
    else if (b > 0) parts.push(`+ ${b}`);
    else parts.push(`- ${Math.abs(b)}`);
  }
  if (parts.length === 0) return "0";
  return parts.join(" ");
}

function roundRect(ctx, x, y, w, h, r) {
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
}

// ─────────────────────────────────────────────────────────────────────
// 토스트
// ─────────────────────────────────────────────────────────────────────

let toastTimer = null;
function showToast(msg, isWarn) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.toggle("warn", !!isWarn);
  t.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

// ─────────────────────────────────────────────────────────────────────
// 사이드바 KaTeX 학습 카드
// ─────────────────────────────────────────────────────────────────────

function renderPrinciples() {
  if (!window.katex) return;
  const ps = [
    ["prin1", "a = b \\;\\Rightarrow\\; a + c = b + c"],
    ["prin2", "a = b \\;\\Rightarrow\\; a - c = b - c"],
    ["prin3", "a = b \\;\\Rightarrow\\; ac = bc"],
    ["prin4", "a = b,\\; c \\neq 0 \\;\\Rightarrow\\; \\dfrac{a}{c} = \\dfrac{b}{c}"],
  ];
  ps.forEach(([id, tex]) => {
    const el = document.getElementById(id);
    if (el) {
      try { el.innerHTML = window.katex.renderToString(tex, { displayMode: false, throwOnError: false }); }
      catch { el.textContent = tex; }
    }
  });
}

// ─────────────────────────────────────────────────────────────────────
// 입력 바인딩
// ─────────────────────────────────────────────────────────────────────

document.querySelectorAll(".op-btn").forEach((btn) => {
  btn.addEventListener("click", () => applyOp(btn.dataset.op));
});

document.getElementById("prevBtn").addEventListener("click", () => loadProblem(state.problemIdx - 1));
document.getElementById("nextBtn").addEventListener("click", () => loadProblem(state.problemIdx + 1));

let xToggle = 1; // +x / -x 토글 (키보드 X)
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  switch (e.key) {
    case "+": case "=": applyOp("add1"); break;
    case "-": case "_": applyOp("sub1"); break;
    case "*": applyOp("mul2"); break;
    case "/": applyOp("div2"); break;
    case "x": case "X":
      applyOp(xToggle > 0 ? "addX" : "subX");
      xToggle *= -1;
      break;
    case "t": case "T": applyOp("tidy"); break;
    case "Enter": loadProblem(state.problemIdx + 1); break;
    case "r": case "R": resetCurrentProblem(); break;
    case "ArrowLeft": loadProblem(state.problemIdx - 1); break;
    case "ArrowRight": loadProblem(state.problemIdx + 1); break;
  }
});

// ─────────────────────────────────────────────────────────────────────
// 저장/복원
// ─────────────────────────────────────────────────────────────────────

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      problemIdx: state.problemIdx,
      lhs: state.lhs,
      rhs: state.rhs,
      history: state.history.slice(-30),
      solved: state.solved,
    });
  } catch {}
}

async function restoreState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s || typeof s !== "object") return;
    if (typeof s.problemIdx === "number" && PROBLEMS[s.problemIdx]) {
      state.problemIdx = s.problemIdx;
    }
    if (s.lhs && s.rhs) {
      state.lhs = { ...s.lhs };
      state.rhs = { ...s.rhs };
    }
    if (Array.isArray(s.history)) state.history = s.history;
    state.solved = !!s.solved;
  } catch {}
}

// ─────────────────────────────────────────────────────────────────────
// 메인 루프
// ─────────────────────────────────────────────────────────────────────

function loop() {
  drawBalance();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", () => {
  // 캔버스 사이즈 재조정만
});

// activate 이벤트로 초기화
function init() {
  renderPrinciples();
  loadProblem(state.problemIdx);
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app && window.tame.app.id });
    await restoreState();
    renderPrinciples();
    document.getElementById("probIndex").textContent = state.problemIdx + 1;
    document.getElementById("probTotal").textContent = PROBLEMS.length;
    document.getElementById("probLabel").textContent = PROBLEMS[state.problemIdx].display;
    document.getElementById("progFill").style.width = `${((state.problemIdx + 1) / PROBLEMS.length) * 100}%`;
    document.getElementById("progText").textContent = `${state.problemIdx + 1}/${PROBLEMS.length}`;
    if (!state.history || state.history.length === 0) {
      resetCurrentProblem();
    } else {
      renderTrace();
    }
    loop();
  });
} else {
  // 셸 외부에서 직접 열렸을 때 (개발용)
  document.addEventListener("DOMContentLoaded", init);
  if (document.readyState !== "loading") init();
}

// KaTeX가 defer로 늦게 로드되더라도 사이드바 다시 렌더
window.addEventListener("load", () => {
  renderPrinciples();
  renderTrace();
});

// 동류항 정리 버튼 — 본 시뮬에서는 항상 정리된 상태이므로 비활성화
(function() {
  function disableTidy() {
    const btn = document.querySelector('button.op-btn[data-op="tidy"]');
    if (btn) {
      btn.disabled = true;
      btn.style.opacity = '0.45';
      btn.style.cursor = 'not-allowed';
      btn.title = '본 시뮬은 항상 정리된 형태로 작동 (불필요)';
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', disableTidy);
  } else {
    disableTidy();
  }
})();
