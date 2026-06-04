// 시어핀스키 삼각형 — Tier 1 .eduapp
// 두 모드: 결정론적 분할 (재귀 fade-in 보간) / 카오스 게임 (점 누적)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const stepSlider = document.getElementById("step");
const stepVal = document.getElementById("stepVal");
const chaosSpeedSlider = document.getElementById("chaosSpeed");
const chaosSpeedVal = document.getElementById("chaosSpeedVal");
const playBtn = document.getElementById("play");
const resetBtn = document.getElementById("reset");
const maxBtn = document.getElementById("max");
const modeDetermBtn = document.getElementById("modeDeterm");
const modeChaosBtn = document.getElementById("modeChaos");
const sideLenEl = document.getElementById("sideLen");
const sNEl = document.getElementById("sN");
const sCountEl = document.getElementById("sCount");
const sAreaEl = document.getElementById("sArea");
const sPerimEl = document.getElementById("sPerim");
const sPerimRow = document.getElementById("sPerimRow");
const sChaosPtsEl = document.getElementById("sChaosPts");
const sChaosRow = document.getElementById("sChaosRow");
const sCountRow = document.getElementById("sCountRow");
const sAreaRow = document.getElementById("sAreaRow");
const stepField = document.getElementById("stepField");
const chaosField = document.getElementById("chaosField");
const modeNote = document.getElementById("modeNote");

const MAX_STEP = 8;
const STEP_DURATION_MS = 800;

const STAGE_COLORS = [
  "#6B4F2E",
  "#7A5C36",
  "#8B6E40",
  "#A57F4C",
  "#B89A6F",
  "#C9B084",
  "#D4A35C",
  "#DCB477",
  "#E5C894",
];

let mode = "determ";
let currentStep = 0;
let renderedStep = 0;
let stepProgress = 1;
let playAnim = null;
let isPlaying = false;

let chaosPoints = [];
let chaosVertices = null;
let chaosCurrent = null;
let chaosLoop = null;
let chaosRunning = false;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const size = Math.min(rect.width, rect.height);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return size;
}

function getTriangleVertices(size) {
  const padding = Math.max(20, size * 0.06);
  const w = size - padding * 2;
  const h = (Math.sqrt(3) / 2) * w;
  const cx = size / 2;
  const cyTop = (size - h) / 2;
  return [
    { x: cx, y: cyTop },                         // top
    { x: cx - w / 2, y: cyTop + h },             // bottom-left
    { x: cx + w / 2, y: cyTop + h },             // bottom-right
  ];
}

function fillTriangle(v, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(v[0].x, v[0].y);
  ctx.lineTo(v[1].x, v[1].y);
  ctx.lineTo(v[2].x, v[2].y);
  ctx.closePath();
  ctx.fill();
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// 결정론적 분할: 단계 n까지 채우기 (정수 n)
function drawSierpinski(v, depth, color) {
  if (depth === 0) {
    fillTriangle(v, color);
    return;
  }
  const m01 = midpoint(v[0], v[1]);
  const m12 = midpoint(v[1], v[2]);
  const m20 = midpoint(v[2], v[0]);
  drawSierpinski([v[0], m01, m20], depth - 1, color);
  drawSierpinski([m01, v[1], m12], depth - 1, color);
  drawSierpinski([m20, m12, v[2]], depth - 1, color);
}

// 보간 단계 n + t (0<=t<=1) 렌더
// 베이스로 (n)단계 채우고, (n→n+1) 전이로 가운데 삼각형들이 fade-out 되며 사라지는 식으로 표현
function drawDeterministicInterpolated(size, n, t) {
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, size, size);

  const v = getTriangleVertices(size);

  if (n === 0 && t === 0) {
    fillTriangle(v, STAGE_COLORS[0]);
    return;
  }

  // 단계 n까지 완성형 그리기
  drawSierpinski(v, n, STAGE_COLORS[Math.min(n, MAX_STEP)]);

  if (t > 0 && n < MAX_STEP) {
    // n→n+1 전이: depth=n인 모든 작은 삼각형의 가운데 부분이 베이지 배경으로 사라진다
    // 새로 드러나는 3 sub-triangles는 다음 단계 색으로 fade-in
    const nextColor = STAGE_COLORS[Math.min(n + 1, MAX_STEP)];
    drawCarveStep(v, n, t, nextColor);
  }
}

function drawCarveStep(v, depth, t, nextColor) {
  if (depth === 0) {
    // v를 4등분: 가운데(역삼각)는 사라지고, 3개 코너는 nextColor로 색이 바뀐다
    const m01 = midpoint(v[0], v[1]);
    const m12 = midpoint(v[1], v[2]);
    const m20 = midpoint(v[2], v[0]);

    // 3 corner triangles fade their color from currentColor → nextColor
    // (실제로는 currentColor 위에 nextColor를 alpha=t로 덮어쓰면 됨)
    ctx.globalAlpha = t;
    fillTriangle([v[0], m01, m20], nextColor);
    fillTriangle([m01, v[1], m12], nextColor);
    fillTriangle([m20, m12, v[2]], nextColor);
    ctx.globalAlpha = 1;

    // 가운데 삼각형은 배경색으로 fade-in (구멍 만들기)
    ctx.globalAlpha = t;
    fillTriangle([m01, m12, m20], "#FFFCF5");
    ctx.globalAlpha = 1;
    return;
  }
  const m01 = midpoint(v[0], v[1]);
  const m12 = midpoint(v[1], v[2]);
  const m20 = midpoint(v[2], v[0]);
  drawCarveStep([v[0], m01, m20], depth - 1, t, nextColor);
  drawCarveStep([m01, v[1], m12], depth - 1, t, nextColor);
  drawCarveStep([m20, m12, v[2]], depth - 1, t, nextColor);
}

// 카오스 게임 모드
function startChaosLoop(size) {
  stopChaosLoop();
  chaosVertices = getTriangleVertices(size);
  if (!chaosCurrent) {
    chaosCurrent = {
      x: chaosVertices[0].x,
      y: (chaosVertices[1].y + chaosVertices[0].y) / 2,
    };
  }
  chaosRunning = true;
  chaosLoop = requestAnimationFrame(chaosTick);
}

function stopChaosLoop() {
  chaosRunning = false;
  if (chaosLoop) cancelAnimationFrame(chaosLoop);
  chaosLoop = null;
}

function chaosTick() {
  if (!chaosRunning) return;
  const speed = parseInt(chaosSpeedSlider.value, 10);
  for (let i = 0; i < speed; i++) {
    const vIdx = Math.floor(Math.random() * 3);
    const target = chaosVertices[vIdx];
    chaosCurrent = {
      x: (chaosCurrent.x + target.x) / 2,
      y: (chaosCurrent.y + target.y) / 2,
    };
    // store which vertex was used so we can color the dot accordingly
    chaosPoints.push({ x: chaosCurrent.x, y: chaosCurrent.y, v: vIdx });
    if (chaosPoints.length > 30000) chaosPoints.shift();
  }
  drawChaosFrame();
  if (chaosRunning) chaosLoop = requestAnimationFrame(chaosTick);
}

function drawChaosFrame() {
  const rect = canvas.getBoundingClientRect();
  const size = Math.min(rect.width, rect.height);
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, size, size);

  // 3 vertices markers
  ctx.fillStyle = "#A57F4C";
  for (const v of chaosVertices) {
    ctx.beginPath();
    ctx.arc(v.x, v.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // points - color by vertex index (3 distinct hues for "토끼 게임" / chaos game).
  // Three colors evoke the corner-attractor structure of the Sierpinski IFS.
  const VERTEX_COLORS = ["#C75D2C", "#6B7E4E", "#A57F4C"]; // top / bottom-left / bottom-right
  const total = chaosPoints.length;
  const dotR = 0.8;
  for (let i = 0; i < total; i++) {
    const p = chaosPoints[i];
    ctx.fillStyle = VERTEX_COLORS[(p.v ?? 0) % 3];
    ctx.fillRect(p.x - dotR, p.y - dotR, dotR * 2, dotR * 2);
  }

  if (sChaosPtsEl) sChaosPtsEl.textContent = total.toLocaleString();
}

// 메인 렌더
function render() {
  const size = fitCanvas();

  if (mode === "determ") {
    if (chaosRunning) stopChaosLoop();
    drawDeterministicInterpolated(size, renderedStep, stepProgress);
    updateStats();
  } else {
    if (!chaosRunning) startChaosLoop(size);
    updateStats();
  }
  // 한 변 px
  const v = getTriangleVertices(size);
  const sideLen = Math.round(Math.hypot(v[1].x - v[2].x, v[1].y - v[2].y));
  sideLenEl.textContent = String(sideLen);
}

function updateStats() {
  if (mode === "determ") {
    const n = currentStep;
    sNEl.textContent = String(n);
    sCountEl.textContent = Math.pow(3, n).toLocaleString();
    const ratio = Math.pow(3 / 4, n);
    sAreaEl.textContent = `${(ratio * 100).toFixed(4)}%`;
    // 둘레 비율: 매 단계마다 길이 합이 3/2배. n=8일 때 ~25.6배 → 2562.89%.
    const perim = Math.pow(3 / 2, n);
    if (sPerimEl) sPerimEl.textContent = `${(perim * 100).toFixed(2)}%`;
    sChaosRow.style.display = "none";
    sCountRow.style.display = "flex";
    sAreaRow.style.display = "flex";
    if (sPerimRow) sPerimRow.style.display = "flex";
  } else {
    sNEl.textContent = "—";
    sChaosRow.style.display = "flex";
    sCountRow.style.display = "none";
    sAreaRow.style.display = "none";
    if (sPerimRow) sPerimRow.style.display = "none";
  }
}

// 단계 애니메이션
function animateToStep(target) {
  if (playAnim) cancelAnimationFrame(playAnim);
  const start = renderedStep + stepProgress;
  const end = target;
  if (Math.abs(end - start) < 0.0001) {
    renderedStep = Math.floor(end);
    stepProgress = end - renderedStep;
    if (stepProgress >= 1 - 0.0001) { renderedStep = Math.round(end); stepProgress = 0; }
    render();
    return;
  }
  const direction = end > start ? 1 : -1;
  const steps = Math.abs(end - start);
  const duration = steps * STEP_DURATION_MS;
  const t0 = performance.now();

  function tick(now) {
    const elapsed = now - t0;
    const u = Math.min(1, elapsed / duration);
    // ease-in-out cubic
    const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const cur = start + (end - start) * eased;
    renderedStep = Math.floor(cur);
    stepProgress = cur - renderedStep;
    if (stepProgress < 0) { renderedStep -= 1; stepProgress += 1; }
    if (renderedStep > MAX_STEP) { renderedStep = MAX_STEP; stepProgress = 0; }
    render();
    if (u < 1) {
      playAnim = requestAnimationFrame(tick);
    } else {
      renderedStep = Math.round(end);
      stepProgress = 0;
      currentStep = renderedStep;
      stepSlider.value = String(currentStep);
      stepVal.textContent = String(currentStep);
      render();
      if (isPlaying) {
        if (currentStep >= MAX_STEP) {
          stopPlay();
        }
      }
      playAnim = null;
    }
  }
  playAnim = requestAnimationFrame(tick);
}

function startPlay() {
  if (mode !== "determ") return;
  isPlaying = true;
  playBtn.textContent = "일시정지";
  playBtn.classList.remove("primary");
  if (currentStep >= MAX_STEP) {
    currentStep = 0;
    renderedStep = 0;
    stepProgress = 0;
    stepSlider.value = "0";
    stepVal.textContent = "0";
  }
  animateToStep(MAX_STEP);
}

function stopPlay() {
  isPlaying = false;
  playBtn.textContent = "재생";
  playBtn.classList.add("primary");
  if (playAnim) {
    cancelAnimationFrame(playAnim);
    playAnim = null;
  }
}

// Mode 전환
function setMode(next) {
  if (mode === next) return;
  stopPlay();
  if (mode === "chaos") stopChaosLoop();
  mode = next;
  if (next === "determ") {
    modeDetermBtn.classList.add("active");
    modeChaosBtn.classList.remove("active");
    stepField.style.display = "";
    chaosField.style.display = "none";
    playBtn.disabled = false;
    maxBtn.disabled = false;
    modeNote.innerHTML = "<strong>결정론적 분할</strong> — 정삼각형을 같은 모양 3개로 나눠 가운데를 비우길 반복합니다. $n \\to \\infty$일 때 면적은 0에 수렴하지만 둘레는 무한대로 발산합니다.";
    renderedStep = currentStep;
    stepProgress = 0;
    render();
  } else {
    modeChaosBtn.classList.add("active");
    modeDetermBtn.classList.remove("active");
    stepField.style.display = "none";
    chaosField.style.display = "";
    playBtn.disabled = true;
    maxBtn.disabled = true;
    modeNote.innerHTML = "<strong>카오스 게임</strong> — 점 하나가 매번 세 꼭짓점 중 무작위 하나를 골라 절반 거리만큼 점프합니다. 같은 프랙탈이 점들의 누적으로 드러납니다.";
    chaosPoints = [];
    chaosCurrent = null;
    render();
  }
  saveState();
}

// 이벤트
stepSlider.addEventListener("input", () => {
  stopPlay();
  const v = parseInt(stepSlider.value, 10);
  currentStep = v;
  stepVal.textContent = String(v);
  // 즉시 점프
  if (playAnim) cancelAnimationFrame(playAnim);
  renderedStep = v;
  stepProgress = 0;
  render();
  saveState();
});

chaosSpeedSlider.addEventListener("input", () => {
  chaosSpeedVal.textContent = `${chaosSpeedSlider.value}/프레임`;
});

playBtn.addEventListener("click", () => {
  if (mode !== "determ") return;
  if (isPlaying) stopPlay();
  else startPlay();
});

resetBtn.addEventListener("click", () => {
  stopPlay();
  if (mode === "determ") {
    currentStep = 0;
    renderedStep = 0;
    stepProgress = 0;
    stepSlider.value = "0";
    stepVal.textContent = "0";
  } else {
    chaosPoints = [];
    chaosCurrent = null;
  }
  render();
  saveState();
});

maxBtn.addEventListener("click", () => {
  if (mode !== "determ") return;
  stopPlay();
  currentStep = MAX_STEP;
  renderedStep = MAX_STEP;
  stepProgress = 0;
  stepSlider.value = String(MAX_STEP);
  stepVal.textContent = String(MAX_STEP);
  render();
  saveState();
});

modeDetermBtn.addEventListener("click", () => setMode("determ"));
modeChaosBtn.addEventListener("click", () => setMode("chaos"));

window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" && e.target.type !== "range")) return;
  if (e.key === "ArrowLeft") {
    if (mode !== "determ") return;
    e.preventDefault();
    stopPlay();
    currentStep = Math.max(0, currentStep - 1);
    stepSlider.value = String(currentStep);
    stepVal.textContent = String(currentStep);
    animateToStep(currentStep);
    saveState();
  } else if (e.key === "ArrowRight") {
    if (mode !== "determ") return;
    e.preventDefault();
    stopPlay();
    currentStep = Math.min(MAX_STEP, currentStep + 1);
    stepSlider.value = String(currentStep);
    stepVal.textContent = String(currentStep);
    animateToStep(currentStep);
    saveState();
  } else if (e.key === " " || e.code === "Space") {
    if (mode !== "determ") return;
    e.preventDefault();
    if (isPlaying) stopPlay();
    else startPlay();
  }
});

window.addEventListener("resize", () => {
  if (mode === "chaos") {
    // 리사이즈 시 카오스 좌표계가 바뀌므로 점들 클리어
    chaosPoints = [];
    chaosCurrent = null;
    stopChaosLoop();
  }
  render();
});

async function saveState() {
  try {
    await window.tame.storage.set("state", {
      mode,
      step: currentStep,
    });
  } catch (e) { /* ignore */ }
}

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.step === "number" && s.step >= 0 && s.step <= MAX_STEP) {
        currentStep = s.step;
        renderedStep = s.step;
        stepSlider.value = String(s.step);
        stepVal.textContent = String(s.step);
      }
      if (s.mode === "chaos" || s.mode === "determ") {
        if (s.mode !== mode) setMode(s.mode);
      }
    }
  } catch (e) { /* ignore */ }
  render();
});

chaosSpeedVal.textContent = `${chaosSpeedSlider.value}/프레임`;
render();
