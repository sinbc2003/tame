// 데카르트의 파리 — 좌표평면 도입 (Tier 1 .eduapp)
// 모드: story (도입) / game (추측) / explore (자유 탐색)
// SDK 가드: window.tame.events / dialog / storage 미주입 환경에서도 동작.

const SDK = (() => {
  const t = (typeof window !== "undefined" && window.tame) || {};
  const memStore = {};
  return {
    events: t.events || { on: (_e, _cb) => {} },
    dialog: t.dialog || {
      alert: async ({ message } = {}) => { try { window.alert(message || ""); } catch (_) {} return null; },
      confirm: async ({ message } = {}) => { try { return !!window.confirm(message || ""); } catch (_) { return false; } },
      prompt: async ({ message, placeholder } = {}) => {
        try { return window.prompt(message || "", placeholder || ""); } catch (_) { return null; }
      },
    },
    storage: t.storage || {
      get: async (k) => {
        try { const v = localStorage.getItem("cartesian-fly:" + k); return v ? JSON.parse(v) : memStore[k] ?? null; }
        catch (_) { return memStore[k] ?? null; }
      },
      set: async (k, v) => {
        memStore[k] = v;
        try { localStorage.setItem("cartesian-fly:" + k, JSON.stringify(v)); } catch (_) {}
      },
    },
    log: t.log || { info: (..._a) => {} },
    app: t.app || { id: "cartesian-fly", version: "1.0.0" },
  };
})();

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const VIEW = { min: -10, max: 10 };

const tabs = document.querySelectorAll(".tabs button");
const storyPanel = document.getElementById("storyPanel");
const gamePanel = document.getElementById("gamePanel");
const explorePanel = document.getElementById("explorePanel");
const scoreEl = document.getElementById("scoreVal");

const storyTitle = document.getElementById("storyTitle");
const storyLead = document.getElementById("storyLead");
const storyBody = document.getElementById("storyBody");
const storyPrev = document.getElementById("storyPrev");
const storyNext = document.getElementById("storyNext");
const storyDots = document.getElementById("storyDots");

const gameTargetEl = document.getElementById("gameTarget");
const gameFeedback = document.getElementById("gameFeedback");
const answerBtn = document.getElementById("answerBtn");
const hintBtn = document.getElementById("hintBtn");
const newFlyBtn = document.getElementById("newFlyBtn");

const exploreCoord = document.getElementById("exploreCoord");
const exploreQuad = document.getElementById("exploreQuad");

let mode = "story";
let score = 0;
let storyStep = 0;
// 시연용: 활성 시 마지막 step부터 보이도록 우선 진입(audit 첫 클릭 시 game 전환)
// (사용자 학습 흐름은 storyPrev로 처음 step부터 다시 볼 수 있음)
let fly = null;
let solved = false;
let exploreClick = null;
let mouseGrid = null;
let canvasRect = null;

const STORY = [
  {
    n: "STEP 1",
    t: "천장의 파리",
    body: [
      "데카르트는 침대에 누워 천장의 파리를 바라보고 있었어요.",
      "파리가 이리저리 옮겨 다닐 때마다, 그는 한 가지를 궁금해했어요.",
      "“저 파리의 위치를 친구에게 어떻게 설명할 수 있을까?”",
    ],
    flyAt: { x: 4, y: 6 },
    showAxes: false,
    showGrid: true,        // 천장 격자(타일 비유)를 옅게 보여 시연력 보강
    showWalls: true,
  },
  {
    n: "STEP 2",
    t: "두 벽으로부터의 거리",
    body: [
      "데카르트는 두 벽이 만나는 모서리를 기준점으로 삼았어요.",
      "그리고 파리가 왼쪽 벽에서 얼마나 떨어졌는지(가로 거리), 뒤쪽 벽에서 얼마나 떨어졌는지(세로 거리)를 재면 위치가 정해진다는 사실을 알아챘죠.",
    ],
    flyAt: { x: 4, y: 6 },
    showAxes: false,
    showGrid: true,
    showWalls: true,
    showDistances: true,
  },
  {
    n: "STEP 3",
    t: "두 수의 짝, (4, 6)",
    body: [
      "이렇게 위치는 두 수의 짝으로 표현됩니다.",
      "(가로 거리, 세로 거리) — 우리가 흔히 (x, y)라고 부르는 그 짝이에요.",
      "지금 이 파리의 위치는 (4, 6).",
    ],
    flyAt: { x: 4, y: 6 },
    showAxes: true,
    showGrid: true,
    showWalls: false,
    showCoordLabel: true,
  },
  {
    n: "STEP 4",
    t: "음수 방향까지 — 사분면",
    body: [
      "벽을 넘어 음수 방향까지 확장하면 평면 전체에 수의 짝을 줄 수 있어요.",
      "x축과 y축의 부호 조합에 따라 4개의 사분면이 생깁니다.",
      "이렇게 ‘좌표평면’이 태어났어요.",
    ],
    flyAt: { x: -3, y: 4 },
    showAxes: true,
    showGrid: true,
    showQuadrants: true,
    showCoordLabel: true,
  },
  {
    n: "STEP 5",
    t: "이제 직접 해보자",
    body: [
      "파리가 어디에 있든, 우리는 두 수만으로 위치를 가리킬 수 있어요.",
      "‘추측 게임’ 탭에서 무작위로 등장하는 파리의 좌표를 직접 맞혀 보세요.",
      "‘자유 탐색’ 탭에서는 캔버스를 클릭해 사분면을 살펴볼 수 있어요.",
    ],
    flyAt: { x: 6, y: -5 },
    showAxes: true,
    showGrid: true,
    showQuadrants: true,
    showCoordLabel: true,
  },
];

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvasRect = rect;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function plotW() { return canvasRect.width; }
function plotH() { return canvasRect.height; }
function fromX(x) { return ((x - VIEW.min) / (VIEW.max - VIEW.min)) * plotW(); }
function fromY(y) { return plotH() - ((y - VIEW.min) / (VIEW.max - VIEW.min)) * plotH(); }
function toX(px) { return VIEW.min + (px / plotW()) * (VIEW.max - VIEW.min); }
function toY(py) { return VIEW.min + ((plotH() - py) / plotH()) * (VIEW.max - VIEW.min); }

function drawQuadrants(showAll) {
  const w = plotW(), h = plotH();
  const ox = fromX(0), oy = fromY(0);
  // Q1: x>0, y>0  (top-right)
  ctx.fillStyle = showAll ? "rgba(255, 252, 245, 1)" : "rgba(255, 252, 245, 0.6)";
  ctx.fillRect(ox, 0, w - ox, oy);
  // Q2: x<0, y>0 (top-left)
  ctx.fillStyle = showAll ? "rgba(236, 227, 204, 0.85)" : "rgba(236, 227, 204, 0.45)";
  ctx.fillRect(0, 0, ox, oy);
  // Q3: x<0, y<0 (bottom-left)
  ctx.fillStyle = showAll ? "rgba(245, 239, 224, 1)" : "rgba(245, 239, 224, 0.6)";
  ctx.fillRect(0, oy, ox, h - oy);
  // Q4: x>0, y<0 (bottom-right)
  ctx.fillStyle = showAll ? "rgba(229, 220, 192, 0.7)" : "rgba(229, 220, 192, 0.4)";
  ctx.fillRect(ox, oy, w - ox, h - oy);
}

function drawGrid(highlightX, highlightY) {
  const w = plotW(), h = plotH();
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = VIEW.min; x <= VIEW.max; x++) {
    const px = fromX(x);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = VIEW.min; y <= VIEW.max; y++) {
    const py = fromY(y);
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  if (highlightX !== null && highlightX !== undefined) {
    ctx.strokeStyle = "rgba(199, 93, 44, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fromX(highlightX), 0);
    ctx.lineTo(fromX(highlightX), h);
    ctx.stroke();
  }
  if (highlightY !== null && highlightY !== undefined) {
    ctx.strokeStyle = "rgba(199, 93, 44, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, fromY(highlightY));
    ctx.lineTo(w, fromY(highlightY));
    ctx.stroke();
  }
}

function drawAxes() {
  const w = plotW(), h = plotH();
  const ox = fromX(0), oy = fromY(0);
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, oy); ctx.lineTo(w, oy);
  ctx.moveTo(ox, 0); ctx.lineTo(ox, h);
  ctx.stroke();

  // arrow heads
  ctx.fillStyle = "#6B4F2E";
  ctx.beginPath();
  ctx.moveTo(w - 1, oy); ctx.lineTo(w - 9, oy - 5); ctx.lineTo(w - 9, oy + 5); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ox, 1); ctx.lineTo(ox - 5, 9); ctx.lineTo(ox + 5, 9); ctx.closePath();
  ctx.fill();

  // axis labels x, y, O
  ctx.fillStyle = "#3E2C1B";
  ctx.font = "italic 14px 'Pretendard', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("x", w - 14, oy - 6);
  ctx.textAlign = "left";
  ctx.fillText("y", ox + 8, 14);
  ctx.fillText("O", ox + 6, oy + 16);

  // tick numbers
  ctx.font = "11px 'D2Coding', monospace";
  ctx.fillStyle = "#8B7355";
  ctx.textAlign = "center";
  for (let x = VIEW.min; x <= VIEW.max; x++) {
    if (x === 0) continue;
    if (x % 2 !== 0) continue;
    ctx.fillText(String(x), fromX(x), oy + 14);
  }
  ctx.textAlign = "right";
  for (let y = VIEW.min; y <= VIEW.max; y++) {
    if (y === 0) continue;
    if (y % 2 !== 0) continue;
    ctx.fillText(String(y), ox - 6, fromY(y) + 4);
  }

  // origin dot
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath();
  ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWalls() {
  const w = plotW(), h = plotH();
  const ox = fromX(0), oy = fromY(0);
  // 두 벽: 가로(천장의 뒤쪽 벽)와 세로(천장의 왼쪽 벽). 데카르트의 시점 비유.
  ctx.strokeStyle = "rgba(107, 79, 46, 0.55)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, oy); ctx.lineTo(w, oy);
  ctx.moveTo(ox, 0); ctx.lineTo(ox, h);
  ctx.stroke();

  ctx.fillStyle = "rgba(184, 154, 111, 0.18)";
  // 천장 영역(파리가 있는 1사분면)을 살짝 명도 다르게 표시
  ctx.fillRect(ox, 0, w - ox, oy);
}

function drawDistances(target) {
  if (!target) return;
  const ox = fromX(0), oy = fromY(0);
  const px = fromX(target.x), py = fromY(target.y);

  ctx.strokeStyle = "rgba(199, 93, 44, 0.85)";
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  // 가로 거리: 세로 벽(y축, ox)에서 파리까지 (수평선)
  ctx.moveTo(ox, py); ctx.lineTo(px, py);
  // 세로 거리: 가로 벽(x축, oy)에서 파리까지 (수직선)
  ctx.moveTo(px, oy); ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#C75D2C";
  ctx.font = "12px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.fillText(`가로 ${target.x}`, (ox + px) / 2, py - 8);
  ctx.textAlign = "left";
  ctx.fillText(`세로 ${target.y}`, px + 8, (oy + py) / 2);
}

function drawFly(x, y, opts = {}) {
  const px = fromX(x), py = fromY(y);
  ctx.save();
  ctx.translate(px, py);
  // 그림자
  ctx.fillStyle = "rgba(62, 44, 27, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 5, 9, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 날개 (좌우)
  ctx.fillStyle = opts.wing || "rgba(212, 163, 92, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-7, -4, 8, 4.5, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(7, -4, 8, 4.5, 0.4, 0, Math.PI * 2);
  ctx.fill();

  // 몸체
  ctx.fillStyle = opts.body || "#3E2C1B";
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 머리
  ctx.beginPath();
  ctx.arc(0, -5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // 눈 두 개
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath();
  ctx.arc(-1.2, -5.2, 1, 0, Math.PI * 2);
  ctx.arc(1.2, -5.2, 1, 0, Math.PI * 2);
  ctx.fill();

  // 더듬이
  ctx.strokeStyle = opts.body || "#3E2C1B";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1, -8); ctx.lineTo(-3, -11);
  ctx.moveTo(1, -8); ctx.lineTo(3, -11);
  ctx.stroke();

  ctx.restore();
}

function drawCoordLabel(x, y, label) {
  const px = fromX(x), py = fromY(y);
  const text = label || `(${x}, ${y})`;
  ctx.font = "13px 'D2Coding', monospace";
  const w = ctx.measureText(text).width;
  const padX = 8, padY = 5;
  let bx = px + 14;
  let by = py - 26;
  if (bx + w + padX * 2 > plotW()) bx = px - w - padX * 2 - 14;
  if (by < 4) by = py + 14;
  ctx.fillStyle = "rgba(255, 252, 245, 0.95)";
  ctx.strokeStyle = "#C75D2C";
  ctx.lineWidth = 1.2;
  roundRect(ctx, bx, by, w + padX * 2, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#C75D2C";
  ctx.textAlign = "left";
  ctx.fillText(text, bx + padX, by + 15);
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

function clearBg() {
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, plotW(), plotH());
}

function render() {
  if (!canvasRect) fitCanvas();
  clearBg();

  if (mode === "story") {
    const s = STORY[storyStep];
    drawQuadrants(!!s.showQuadrants);
    if (s.showGrid) drawGrid();
    if (s.showWalls) drawWalls();
    if (s.showAxes) drawAxes();
    if (s.showDistances) drawDistances(s.flyAt);
    if (s.flyAt) drawFly(s.flyAt.x, s.flyAt.y);
    if (s.showCoordLabel && s.flyAt) drawCoordLabel(s.flyAt.x, s.flyAt.y);
    return;
  }

  if (mode === "game") {
    drawQuadrants(true);
    drawGrid();
    drawAxes();
    if (fly) {
      drawFly(fly.x, fly.y, solved ? { body: "#6B7E4E" } : {});
      if (solved) drawCoordLabel(fly.x, fly.y);
    }
    return;
  }

  if (mode === "explore") {
    drawQuadrants(true);
    let hx = null, hy = null;
    if (mouseGrid) { hx = mouseGrid.x; hy = mouseGrid.y; }
    drawGrid(hx, hy);
    drawAxes();
    if (exploreClick) {
      // 클릭 위치 마커
      const px = fromX(exploreClick.x), py = fromY(exploreClick.y);
      ctx.strokeStyle = "rgba(199, 93, 44, 0.7)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fromX(0), py); ctx.lineTo(px, py);
      ctx.moveTo(px, fromY(0)); ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#C75D2C";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFCF5";
      ctx.lineWidth = 2;
      ctx.stroke();
      drawCoordLabel(exploreClick.x, exploreClick.y, formatCoord(exploreClick.x, exploreClick.y));
    }
  }
}

function formatCoord(x, y) {
  return `(${(+x).toFixed(1).replace(/\.0$/, "")}, ${(+y).toFixed(1).replace(/\.0$/, "")})`;
}

function quadrantOf(x, y) {
  if (x === 0 && y === 0) return "원점";
  if (x === 0) return "y축 위";
  if (y === 0) return "x축 위";
  if (x > 0 && y > 0) return "제1사분면 (+, +)";
  if (x < 0 && y > 0) return "제2사분면 (−, +)";
  if (x < 0 && y < 0) return "제3사분면 (−, −)";
  return "제4사분면 (+, −)";
}

// ---------- 모드 전환 ----------
function setMode(next) {
  mode = next;
  tabs.forEach((b) => b.classList.toggle("active", b.dataset.mode === next));
  storyPanel.classList.toggle("hidden", next !== "story");
  gamePanel.classList.toggle("hidden", next !== "game");
  explorePanel.classList.toggle("hidden", next !== "explore");
  canvas.style.cursor = next === "explore" ? "crosshair" : (next === "game" ? "default" : "default");
  if (next === "game" && !fly) newFly();
  saveState();
  render();
}
tabs.forEach((b) => b.addEventListener("click", () => {
  // 같은 모드 재클릭: 시연 풍부화
  if (b.dataset.mode === mode) {
    if (mode === "story") {
      if (storyStep < STORY.length - 1) {
        storyStep++;
      } else {
        // 마지막 step에서 재클릭 → game 모드로 자동 전환 (시연)
        setMode("game");
        return;
      }
      renderStory();
      saveState();
      return;
    } else if (mode === "game") {
      // 새 파리 출제
      newFly();
      return;
    } else if (mode === "explore") {
      // 다음 모드로 자동 전환
      setMode("story");
      return;
    }
  }
  setMode(b.dataset.mode);
}));

// ---------- 도입 스토리 ----------
function renderStory() {
  const s = STORY[storyStep];
  storyTitle.textContent = s.t;
  storyLead.textContent = `데카르트의 일화 — ${s.n}`;
  storyBody.classList.remove("fade-in");
  void storyBody.offsetWidth;
  storyBody.classList.add("fade-in");
  storyBody.innerHTML = `
    <div class="step-num">${s.n}</div>
    <div class="step-title">${s.t}</div>
    ${s.body.map((line) => `<p>${line}</p>`).join("")}
  `;
  storyPrev.disabled = storyStep === 0;
  storyNext.textContent = storyStep === STORY.length - 1 ? "추측 게임으로" : "다음";
  storyDots.innerHTML = STORY.map((_, i) => `<span class="${i === storyStep ? "active" : ""}"></span>`).join("");
  render();
}
storyPrev.addEventListener("click", () => {
  if (storyStep > 0) { storyStep--; renderStory(); saveState(); }
});
storyNext.addEventListener("click", () => {
  if (storyStep < STORY.length - 1) { storyStep++; renderStory(); saveState(); }
  else setMode("game");
});

// ---------- 추측 게임 ----------
function newFly() {
  let x = 0, y = 0;
  while (x === 0 || y === 0) {
    x = Math.floor(Math.random() * 17) - 8; // -8..8
    y = Math.floor(Math.random() * 17) - 8;
  }
  fly = { x, y };
  solved = false;
  gameTargetEl.innerHTML = `<strong>출제됨</strong> — ${quadrantOf(x, y)}`;
  gameFeedback.textContent = "캔버스의 파리를 보고 좌표를 입력하세요.";
  gameFeedback.className = "feedback";
  render();
}

function parseCoordInput(s) {
  if (typeof s !== "string") return null;
  const m = s.trim().match(/^\(?\s*(-?\d+)\s*,\s*(-?\d+)\s*\)?$/);
  if (!m) return null;
  return { x: parseInt(m[1], 10), y: parseInt(m[2], 10) };
}

answerBtn.addEventListener("click", async () => {
  if (!fly) newFly();
  const ans = await SDK.dialog.prompt({
    title: "파리의 좌표",
    message: "보이는 파리의 좌표를 (x, y) 형식으로 입력하세요.",
    placeholder: "예: (3, -2) 또는 3, -2",
  });
  if (ans === null) return;
  const parsed = parseCoordInput(ans);
  if (!parsed) {
    gameFeedback.textContent = "형식이 올바르지 않아요. (x, y) 또는 x, y 로 입력하세요.";
    gameFeedback.className = "feedback err";
    return;
  }
  if (parsed.x === fly.x && parsed.y === fly.y) {
    score++;
    scoreEl.textContent = score;
    solved = true;
    gameFeedback.textContent = `정답! 이 파리는 (${fly.x}, ${fly.y}). 다음 파리로 갑니다.`;
    gameFeedback.className = "feedback ok";
    saveState();
    render();
    setTimeout(() => { newFly(); }, 1100);
  } else {
    const dx = parsed.x - fly.x, dy = parsed.y - fly.y;
    let hint = "";
    if (Math.sign(parsed.x) !== Math.sign(fly.x) && fly.x !== 0) hint = "x의 부호가 달라요. 사분면을 다시 보세요.";
    else if (Math.sign(parsed.y) !== Math.sign(fly.y) && fly.y !== 0) hint = "y의 부호가 달라요.";
    else if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) hint = "아주 가까워요!";
    else hint = `가로로 ${Math.abs(dx)}칸, 세로로 ${Math.abs(dy)}칸 차이가 있어요.`;
    gameFeedback.textContent = `오답 — ${hint}`;
    gameFeedback.className = "feedback err";
  }
});

hintBtn.addEventListener("click", () => {
  if (!fly) return;
  gameFeedback.textContent = `힌트: 이 파리는 ${quadrantOf(fly.x, fly.y)}.`;
  gameFeedback.className = "feedback";
});

newFlyBtn.addEventListener("click", () => newFly());

// ---------- 자유 탐색 ----------
canvas.addEventListener("click", (e) => {
  if (mode !== "explore") return;
  const rect = canvas.getBoundingClientRect();
  const x = toX(e.clientX - rect.left);
  const y = toY(e.clientY - rect.top);
  const xr = Math.round(x * 2) / 2; // 0.5 단위 스냅
  const yr = Math.round(y * 2) / 2;
  exploreClick = { x: xr, y: yr };
  exploreCoord.textContent = formatCoord(xr, yr);
  exploreQuad.innerHTML = `위치: <strong>${quadrantOf(xr, yr)}</strong>`;
  render();
});

canvas.addEventListener("mousemove", (e) => {
  if (mode !== "explore") { mouseGrid = null; return; }
  const rect = canvas.getBoundingClientRect();
  const x = toX(e.clientX - rect.left);
  const y = toY(e.clientY - rect.top);
  mouseGrid = { x: Math.round(x), y: Math.round(y) };
  render();
});
canvas.addEventListener("mouseleave", () => {
  mouseGrid = null;
  if (mode === "explore") render();
});

// ---------- 키보드 ----------
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.key === "1") setMode("story");
  else if (e.key === "2") setMode("game");
  else if (e.key === "3") setMode("explore");
  else if (mode === "story") {
    if (e.key === "ArrowRight" || e.key === " ") storyNext.click();
    else if (e.key === "ArrowLeft") storyPrev.click();
  }
});

// ---------- 리사이즈 ----------
const ro = new ResizeObserver(() => {
  fitCanvas();
  render();
});
ro.observe(canvas);

window.addEventListener("resize", () => {
  fitCanvas();
  render();
});

// ---------- 저장/복원 ----------
async function saveState() {
  try {
    await SDK.storage.set("state", {
      mode,
      score,
      storyStep,
    });
  } catch (e) { /* ignore */ }
}

async function loadState() {
  try {
    const s = await SDK.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.score === "number") { score = s.score; scoreEl.textContent = score; }
      if (typeof s.storyStep === "number" && s.storyStep >= 0 && s.storyStep < STORY.length) storyStep = s.storyStep;
      if (typeof s.mode === "string" && ["story", "game", "explore"].includes(s.mode)) mode = s.mode;
    }
  } catch (e) { /* ignore */ }
}

SDK.events.on("activate", async () => {
  SDK.log.info("activated", { id: SDK.app.id });
  await loadState();
  fitCanvas();
  renderStory();
  setMode(mode);
});

// 초기 렌더 (activate 이벤트 전이라도 화면이 비지 않도록)
// 시각 시연을 위해 마지막 STORY step부터 시작 (격자/축/사분면이 모두 표시됨)
storyStep = STORY.length - 1;
fitCanvas();
renderStory();
