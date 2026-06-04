
// Fibonacci 테이블 자동 스크롤 (step 변경 시 활성 row를 보이게)
function scrollToActiveRow() {
  try {
    const tbody = document.getElementById('ratioBody');
    if (!tbody) return;
    const active = tbody.querySelector('tr.active') || tbody.querySelector('tr.current');
    if (active && active.scrollIntoView) {
      active.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } catch (e) {}
}
const __golden_origRender = (typeof rerender === 'function') ? rerender : null;
// 황금비와 피보나치 나선 — Tier 1 .eduapp
// 황금 직사각형을 정사각형으로 재귀 분할하고, 사분원호로 황금 나선을 그린다.

const PHI = (1 + Math.sqrt(5)) / 2;
const INV_PHI = 1 / PHI; // = PHI - 1 = 0.6180339887...
const MAX_STEPS = 16;

const FIB = [1, 1];
for (let i = 2; i <= MAX_STEPS + 4; i++) FIB.push(FIB[i - 1] + FIB[i - 2]);

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const stepSlider = document.getElementById("step");
const stepVal = document.getElementById("stepVal");
const autoBtn = document.getElementById("auto");
const resetBtn = document.getElementById("reset");
const showSpiral = document.getElementById("showSpiral");
const showFib = document.getElementById("showFib");
const footStage = document.getElementById("footStage");
const footRect = document.getElementById("footRect");
const ratioNow = document.getElementById("ratioNow");
const ratioBody = document.getElementById("ratioBody");
const quizBtn = document.getElementById("quiz");
const quizResult = document.getElementById("quizResult");

let autoTimer = null;
let animProgress = 1; // 0~1, fade-in for the latest square in step
let animTarget = 0;
let animPrev = 0;
let animStart = 0;
const ANIM_MS = 700;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return rect;
}

// 분할 데이터: 단계 i (1-based)에서 떼어내는 정사각형의 (x, y, size, dir, fibIndex)
// dir: 사분원호의 방향 — 호가 그려지는 코너
// 황금 직사각형을 시계반대방향으로 회전하며 정사각형을 떼는 표준 구성:
//   초기: 가로 W, 세로 H = W/PHI. 큰 직사각형의 좌상단 = (x0, y0).
//   첫 정사각형: 왼쪽 변 = H. 오른쪽에 남은 직사각형은 새 황금 직사각형.
//   그 다음은 위쪽 변에서 정사각형 떼기, 오른쪽, 아래, 왼쪽... 순환.
function buildSquares(x0, y0, W, H) {
  // W : H = PHI : 1 가정
  const squares = [];
  let rx = x0, ry = y0, rw = W, rh = H;
  // 회전 패턴: left, top, right, bottom, left, top, right, bottom, ...
  // 각 단계에서 정사각형 변 = min(rw, rh)
  const patterns = ["left", "top", "right", "bottom"];
  for (let i = 0; i < MAX_STEPS; i++) {
    const side = Math.min(rw, rh);
    const p = patterns[i % 4];
    let sx, sy, arcCorner;
    if (p === "left") {
      sx = rx; sy = ry;
      // 호: 사각형의 우하단 코너 중심, 시작 (sx+side, sy) → (sx, sy+side)
      arcCorner = "br"; // bottom-right corner of square is the arc center
      rx = rx + side; rw = rw - side;
    } else if (p === "top") {
      sx = rx; sy = ry;
      arcCorner = "bl";
      ry = ry + side; rh = rh - side;
    } else if (p === "right") {
      sx = rx + rw - side; sy = ry;
      arcCorner = "tl";
      rw = rw - side;
    } else { // bottom
      sx = rx; sy = ry + rh - side;
      arcCorner = "tr";
      rh = rh - side;
    }
    squares.push({
      x: sx, y: sy, size: side,
      arcCorner,
      fib: FIB[MAX_STEPS - 1 - i] // 큰 정사각형이 큰 피보나치 수
    });
  }
  return squares;
}

function colorForStep(i, total) {
  // 단계 0: 진한 curve, 단계가 클수록 highlight 톤으로 밝게
  const t = total <= 1 ? 0 : i / (total - 1);
  // 보간: curve(#6B4F2E) → highlight(#D4A35C)
  const c0 = [0x6B, 0x4F, 0x2E];
  const c1 = [0xD4, 0xA3, 0x5C];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * t);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * t);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function fillForStep(i, total, alpha = 0.18) {
  const t = total <= 1 ? 0 : i / (total - 1);
  const c0 = [0x6B, 0x4F, 0x2E];
  const c1 = [0xD4, 0xA3, 0x5C];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * t);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * t);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * t);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawArc(sq) {
  // 정사각형 (x,y,size)에서 arcCorner에 해당하는 코너 중심으로 사분원호.
  // 사분원호는 size 반지름으로 정사각형의 두 인접 변에 끊김 없이 닿는다.
  const { x, y, size, arcCorner } = sq;
  let cx, cy, start, end;
  switch (arcCorner) {
    case "br": cx = x + size; cy = y + size; start = Math.PI; end = 1.5 * Math.PI; break;
    case "bl": cx = x;        cy = y + size; start = 1.5 * Math.PI; end = 2 * Math.PI; break;
    case "tl": cx = x;        cy = y;        start = 0; end = 0.5 * Math.PI; break;
    case "tr": cx = x + size; cy = y;        start = 0.5 * Math.PI; end = Math.PI; break;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, size, start, end, false);
  ctx.stroke();
}

function render() {
  const rect = fitCanvas();
  const w = rect.width, h = rect.height;

  // 배경
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);

  // 큰 황금 직사각형의 화면 내 배치 (여백 포함, 가운데)
  const pad = 36;
  const availW = w - pad * 2;
  const availH = h - pad * 2;
  // PHI : 1 비율을 availW/availH 안에 최대 크기로
  let W, H;
  if (availW / availH > PHI) {
    H = availH;
    W = H * PHI;
  } else {
    W = availW;
    H = W / PHI;
  }
  const x0 = (w - W) / 2;
  const y0 = (h - H) / 2;

  const squares = buildSquares(x0, y0, W, H);
  const stepRaw = parseInt(stepSlider.value, 10);
  const step = Math.max(0, Math.min(MAX_STEPS, stepRaw));

  // 외곽 큰 직사각형
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#6B4F2E";
  ctx.fillStyle = "rgba(184, 154, 111, 0.08)";
  ctx.beginPath();
  ctx.rect(x0, y0, W, H);
  ctx.fill();
  ctx.stroke();

  // 단계 0: 외곽만. 1..step: 정사각형 i개.
  for (let i = 0; i < step; i++) {
    const sq = squares[i];
    const isLatest = i === step - 1;
    const a = isLatest ? animProgress : 1;
    if (a <= 0) continue;

    // 채우기
    ctx.fillStyle = fillForStep(i, MAX_STEPS, 0.22 * a);
    ctx.fillRect(sq.x, sq.y, sq.size, sq.size);

    // 정사각형 테두리
    ctx.strokeStyle = withAlpha(colorForStep(i, MAX_STEPS), 0.55 * a + 0.45);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sq.x, sq.y, sq.size, sq.size);

    // 피보나치 수
    if (showFib.checked) {
      const fontPx = Math.max(11, Math.min(38, sq.size * 0.32));
      ctx.fillStyle = withAlpha(colorForStep(i, MAX_STEPS), 0.55 * a + 0.45);
      ctx.font = `600 ${fontPx}px 'D2Coding', 'Cascadia Code', monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(sq.fib), sq.x + sq.size / 2, sq.y + sq.size / 2);
    }

    // 사분원호 (나선)
    if (showSpiral.checked) {
      ctx.strokeStyle = withAlpha("#C75D2C", 0.9 * a + 0.1);
      ctx.lineWidth = Math.max(1.5, Math.min(3.5, sq.size * 0.018));
      ctx.lineCap = "round";
      drawArc(sq);
    }
  }

  // 단계 라벨/풋
  footStage.textContent = `단계 ${step} / ${MAX_STEPS}`;
  if (step === 0) {
    footRect.textContent = `큰 직사각형 비율 = ${PHI.toFixed(4)} : 1`;
  } else {
    // 단계 step 후 남은 황금 직사각형의 비율은 여전히 PHI:1 (이상적)
    const remaining = squares[step - 1];
    footRect.textContent = `이번 정사각형 한 변 길이 ≈ ${remaining.size.toFixed(1)}px (Fib: ${remaining.fib})`;
  }

  // 사이드 표시
  stepVal.textContent = String(step);
  ratioNow.textContent =
    step === 0
      ? `현재 단계 직사각형 크기 비율: φ : 1 = ${PHI.toFixed(6)} : 1`
      : `${step}단계 후 남은 직사각형 비율: φ : 1 (불변)`;
}

function withAlpha(color, alpha) {
  // 'rgb(r, g, b)' or '#RRGGBB' → rgba
  if (color.startsWith("#")) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
  }
  if (color.startsWith("rgb(")) {
    return color.replace("rgb(", "rgba(").replace(")", `, ${Math.max(0, Math.min(1, alpha))})`);
  }
  return color;
}

function buildRatioTable() {
  ratioBody.innerHTML = "";
  for (let n = 1; n <= 9; n++) {
    const fn = FIB[n];
    const fnp1 = FIB[n + 1];
    const ratio = fnp1 / fn;
    const err = Math.abs(ratio - PHI);
    const tr = document.createElement("tr");
    if (n >= 7) tr.classList.add("highlight");
    tr.innerHTML = `<td class="idx">${n}: ${fnp1}/${fn}</td><td>${ratio.toFixed(6)}</td><td>${err.toExponential(1)}</td>`;
    ratioBody.appendChild(tr);
  }
}

function startAnimTo(target) {
  const cur = parseInt(stepSlider.value, 10);
  if (target === cur) return;
  animPrev = cur;
  animTarget = target;
  animProgress = 0;
  animStart = performance.now();
  stepSlider.value = target;
  requestAnimationFrame(stepAnim);
}

function stepAnim(now) {
  const elapsed = now - animStart;
  animProgress = Math.min(1, elapsed / ANIM_MS);
  // ease-out
  animProgress = 1 - Math.pow(1 - animProgress, 3);
  render();
  if (animProgress < 1) {
    requestAnimationFrame(stepAnim);
  }
}

function startAuto() {
  if (autoTimer) return;
  autoBtn.textContent = "정지";
  autoBtn.classList.remove("primary");
  autoBtn.classList.add("accent");
  // 현재 단계가 최대면 0부터 다시
  if (parseInt(stepSlider.value, 10) >= MAX_STEPS) {
    stepSlider.value = 0;
    render();
  }
  autoTimer = setInterval(() => {
    const cur = parseInt(stepSlider.value, 10);
    if (cur >= MAX_STEPS) {
      stopAuto();
      return;
    }
    startAnimTo(cur + 1);
    saveState();
  }, ANIM_MS + 80);
}

function stopAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  autoBtn.textContent = "자동 재생";
  autoBtn.classList.remove("accent");
  autoBtn.classList.add("primary");
}

stepSlider.addEventListener("input", () => {
  animProgress = 1;
  render();
  saveState();
});

autoBtn.addEventListener("click", () => {
  if (autoTimer) stopAuto();
  else startAuto();
});

resetBtn.addEventListener("click", () => {
  stopAuto();
  stepSlider.value = 0;
  animProgress = 1;
  render();
  saveState();
});

[showSpiral, showFib].forEach((el) =>
  el.addEventListener("change", () => {
    render();
    saveState();
  })
);

window.addEventListener("resize", () => {
  animProgress = 1;
  render();
});

window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.key === "ArrowRight") {
    const cur = parseInt(stepSlider.value, 10);
    if (cur < MAX_STEPS) {
      stopAuto();
      startAnimTo(cur + 1);
      saveState();
    }
    e.preventDefault();
  } else if (e.key === "ArrowLeft") {
    const cur = parseInt(stepSlider.value, 10);
    if (cur > 0) {
      stopAuto();
      startAnimTo(cur - 1);
      saveState();
    }
    e.preventDefault();
  } else if (e.key === " " || e.code === "Space") {
    if (autoTimer) stopAuto();
    else startAuto();
    e.preventDefault();
  }
});

quizBtn.addEventListener("click", async () => {
  try {
    const ans = await window.tame.dialog.prompt({
      title: "황금비 미니 퀴즈",
      message: "한 변이 1인 황금 직사각형의 다른 변 길이는? (소수점 셋째 자리까지)",
      placeholder: "예: 1.618"
    });
    if (ans === null) return;
    const n = parseFloat(String(ans).trim());
    if (!isFinite(n)) {
      quizResult.textContent = "숫자를 입력해 주세요.";
      quizResult.classList.add("wrong");
      return;
    }
    if (Math.abs(n - PHI) <= 0.01) {
      quizResult.textContent = `정답! φ ≈ ${PHI.toFixed(6)}`;
      quizResult.classList.remove("wrong");
    } else {
      quizResult.textContent = `아쉬워요. 정답은 φ ≈ 1.618 (오차 ${Math.abs(n - PHI).toFixed(3)})`;
      quizResult.classList.add("wrong");
    }
  } catch (err) {
    window.tame.log.warn("quiz prompt failed", { err: String(err) });
  }
});

async function saveState() {
  try {
    await window.tame.storage.set("state", {
      step: parseInt(stepSlider.value, 10),
      showSpiral: showSpiral.checked,
      showFib: showFib.checked
    });
  } catch (e) { /* noop */ }
}

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.step === "number") stepSlider.value = Math.max(0, Math.min(MAX_STEPS, s.step | 0));
      if (typeof s.showSpiral === "boolean") showSpiral.checked = s.showSpiral;
      if (typeof s.showFib === "boolean") showFib.checked = s.showFib;
    }
  } catch (e) { /* noop */ }
  render();
});

buildRatioTable();
render();

// step slider 변경 시 자동 스크롤
(function(){
  const sl = document.getElementById('step');
  if (sl) sl.addEventListener('input', () => setTimeout(scrollToActiveRow, 50));
})();
