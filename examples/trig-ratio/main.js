// 삼각비 — 직각삼각형의 sin·cos·tan (Tier 1 .eduapp · Archetype D 모노 그리드)
// 좌측: 직각삼각형 (DPR 보정 캔버스), 우측: KaTeX 정의·특수각·항등식 검증

const COLORS = {
  paper: "#FCF8EB",
  ink: "#2D2317",
  inkSoft: "#5A4A35",
  muted: "#8B7355",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.20)",
  baseline: "#2D2317", // 빗변
  accent: "#B85A2C",   // 대변 (opposite)
  mustard: "#C49A48",  // 밑변 (adjacent)
  sage: "#6B7E4E",
};

const triCanvas = document.getElementById("triangle");
const tctx = triCanvas.getContext("2d");

const thetaSlider = document.getElementById("theta");
const hypSlider = document.getElementById("hyp");
const thetaVal = document.getElementById("thetaVal");
const hypVal = document.getElementById("hypVal");
const lenC = document.getElementById("lenC");
const lenA = document.getElementById("lenA");
const lenB = document.getElementById("lenB");
const valSin = document.getElementById("valSin");
const valCos = document.getElementById("valCos");
const valTan = document.getElementById("valTan");
const currentVal = document.getElementById("currentVal");
const idValue = document.getElementById("idValue");
const idStatus = document.getElementById("idStatus");
const topMeta = document.getElementById("topMeta");
const jumps = document.getElementById("jumps");

const state = {
  thetaDeg: 30,
  hypotenuse: 6,
};

// ---------- 유틸 ----------
function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function fmt(n, d = 3) {
  if (!isFinite(n)) return "정의되지 않음";
  return n.toFixed(d);
}

// ---------- 삼각형 그리기 ----------
function drawTriangle() {
  const { w, h } = fitCanvas(triCanvas, tctx);

  // 페이퍼 배경 (살짝 채워서 그리드와 구분)
  tctx.fillStyle = COLORS.paper;
  tctx.fillRect(0, 0, w, h);

  // 캔버스 내부에도 모노 그리드 추가 (10px / 50px)
  tctx.save();
  tctx.strokeStyle = COLORS.grid;
  tctx.lineWidth = 1;
  tctx.beginPath();
  for (let x = 0; x <= w; x += 10) {
    tctx.moveTo(x + 0.5, 0);
    tctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += 10) {
    tctx.moveTo(0, y + 0.5);
    tctx.lineTo(w, y + 0.5);
  }
  tctx.stroke();
  tctx.strokeStyle = COLORS.gridStrong;
  tctx.beginPath();
  for (let x = 0; x <= w; x += 50) {
    tctx.moveTo(x + 0.5, 0);
    tctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += 50) {
    tctx.moveTo(0, y + 0.5);
    tctx.lineTo(w, y + 0.5);
  }
  tctx.stroke();
  tctx.restore();

  const theta = (state.thetaDeg * Math.PI) / 180;
  const c = state.hypotenuse;
  const a = c * Math.sin(theta); // 대변 (opposite)
  const b = c * Math.cos(theta); // 밑변 (adjacent)

  // 적정 스케일 — 빗변이 캔버스의 65%를 차지하도록
  const padding = 80;
  const availW = w - padding * 2;
  const availH = h - padding * 2;
  // 직각삼각형 외접 박스: 너비 b, 높이 a
  const scale = Math.min(availW / b, availH / a) * 0.95;

  // 정점 좌표 (직각: 우하단 C, 빗변 끝: 좌하단 A(=원점), 위: B)
  // 그림 배치: A는 좌하단, C는 우하단(직각), B는 우상단
  // θ는 A에 위치한 예각
  const pxScale = scale;
  const triW = b * pxScale;
  const triH = a * pxScale;

  const ox = (w - triW) / 2;          // A.x (좌하단)
  const oy = (h + triH) / 2 - 10;     // A.y (좌하단, 약간 위로 보정)
  const A = { x: ox, y: oy };
  const C = { x: ox + triW, y: oy };  // 직각 꼭짓점
  const B = { x: ox + triW, y: oy - triH };

  // 채움 (옅은 잉크 워시)
  tctx.fillStyle = "rgba(45, 35, 23, 0.04)";
  tctx.beginPath();
  tctx.moveTo(A.x, A.y);
  tctx.lineTo(C.x, C.y);
  tctx.lineTo(B.x, B.y);
  tctx.closePath();
  tctx.fill();

  // 변 그리기 — 색 구분
  // 밑변 (b, adjacent) — A → C
  tctx.strokeStyle = COLORS.mustard;
  tctx.lineWidth = 3.5;
  tctx.beginPath();
  tctx.moveTo(A.x, A.y);
  tctx.lineTo(C.x, C.y);
  tctx.stroke();

  // 대변 (a, opposite) — C → B
  tctx.strokeStyle = COLORS.accent;
  tctx.lineWidth = 3.5;
  tctx.beginPath();
  tctx.moveTo(C.x, C.y);
  tctx.lineTo(B.x, B.y);
  tctx.stroke();

  // 빗변 (c) — A → B
  tctx.strokeStyle = COLORS.baseline;
  tctx.lineWidth = 3.5;
  tctx.beginPath();
  tctx.moveTo(A.x, A.y);
  tctx.lineTo(B.x, B.y);
  tctx.stroke();

  // 직각 표시 (작은 정사각형) — C 모서리
  const sq = 12;
  tctx.strokeStyle = COLORS.ink;
  tctx.fillStyle = COLORS.paper;
  tctx.lineWidth = 1.5;
  tctx.beginPath();
  tctx.rect(C.x - sq, C.y - sq, sq, sq);
  tctx.fill();
  tctx.stroke();
  // 직각 점
  tctx.fillStyle = COLORS.ink;
  tctx.beginPath();
  tctx.arc(C.x - sq / 2, C.y - sq / 2, 1.5, 0, Math.PI * 2);
  tctx.fill();

  // θ 호 (A 꼭짓점) — 빗변과 밑변 사이
  const arcR = Math.min(48, Math.max(20, triW * 0.18));
  tctx.strokeStyle = COLORS.ink;
  tctx.lineWidth = 1.5;
  tctx.beginPath();
  tctx.arc(A.x, A.y, arcR, -theta, 0);
  tctx.stroke();

  // θ 라벨
  const labelAngle = -theta / 2;
  const labelR = arcR + 16;
  tctx.fillStyle = COLORS.ink;
  tctx.font = "bold 14px D2Coding, monospace";
  tctx.textAlign = "left";
  tctx.textBaseline = "middle";
  tctx.fillText("θ", A.x + Math.cos(labelAngle) * labelR, A.y + Math.sin(labelAngle) * labelR);

  // 정점 라벨 (A, B, C)
  tctx.fillStyle = COLORS.ink;
  tctx.font = "bold 13px D2Coding, monospace";
  tctx.textAlign = "right";
  tctx.textBaseline = "top";
  tctx.fillText("A", A.x - 6, A.y + 6);
  tctx.textAlign = "left";
  tctx.textBaseline = "top";
  tctx.fillText("C", C.x + 6, C.y + 6);
  tctx.textAlign = "left";
  tctx.textBaseline = "bottom";
  tctx.fillText("B", B.x + 6, B.y - 6);

  // 변 길이 라벨 (정중앙, 모노)
  tctx.font = "bold 12px D2Coding, monospace";

  // 밑변 (b) — A → C 중간, 아래쪽
  tctx.fillStyle = COLORS.mustard;
  tctx.textAlign = "center";
  tctx.textBaseline = "top";
  tctx.fillText(`b = ${fmt(b, 3)}  (밑변)`, (A.x + C.x) / 2, A.y + 18);

  // 대변 (a) — C → B 중간, 오른쪽
  tctx.fillStyle = COLORS.accent;
  tctx.textAlign = "left";
  tctx.textBaseline = "middle";
  tctx.fillText(`a = ${fmt(a, 3)}`, C.x + 12, (C.y + B.y) / 2);
  tctx.fillText(`(대변)`, C.x + 12, (C.y + B.y) / 2 + 16);

  // 빗변 (c) — A → B 중간, 좌상단
  tctx.fillStyle = COLORS.baseline;
  // 빗변 중점에서 법선 방향(좌상단)으로 라벨 띄우기
  const midX = (A.x + B.x) / 2;
  const midY = (A.y + B.y) / 2;
  // 법선 (좌상단 쪽)
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len; // perpendicular outward (좌상)
  const ny = dx / len;
  // 좌상단 방향이 되도록 부호 결정 (캔버스에서 위는 -y)
  const sign = (nx < 0 || ny < 0) ? 1 : -1;
  const labelX = midX + nx * sign * 22;
  const labelY = midY + ny * sign * 22;
  tctx.textAlign = "center";
  tctx.textBaseline = "middle";
  tctx.fillText(`c = ${fmt(c, 3)}  (빗변)`, labelX, labelY);

  // 꼭짓점 점
  [A, B, C].forEach((p) => {
    tctx.fillStyle = COLORS.ink;
    tctx.beginPath();
    tctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = COLORS.paper;
    tctx.beginPath();
    tctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
    tctx.fill();
  });
}

// ---------- KaTeX 렌더 ----------
function renderKatexAll() {
  if (typeof katex === "undefined") return;

  // 정의 (한국어 분수)
  katex.render(
    "\\sin\\theta \\;=\\; \\dfrac{\\text{대변}}{\\text{빗변}} \\;=\\; \\dfrac{a}{c}",
    document.getElementById("defSin"),
    { throwOnError: false }
  );
  katex.render(
    "\\cos\\theta \\;=\\; \\dfrac{\\text{밑변}}{\\text{빗변}} \\;=\\; \\dfrac{b}{c}",
    document.getElementById("defCos"),
    { throwOnError: false }
  );
  katex.render(
    "\\tan\\theta \\;=\\; \\dfrac{\\text{대변}}{\\text{밑변}} \\;=\\; \\dfrac{a}{b}",
    document.getElementById("defTan"),
    { throwOnError: false }
  );

  // 항등식
  katex.render(
    "\\sin^{2}\\theta + \\cos^{2}\\theta",
    document.getElementById("idFormula"),
    { throwOnError: false }
  );

  // 특수각 표 (블록)
  const tableTex =
    "\\begin{array}{c|ccc}" +
    "\\theta & 30^{\\circ} & 45^{\\circ} & 60^{\\circ} \\\\\\hline" +
    "\\sin\\theta & \\dfrac{1}{2} & \\dfrac{\\sqrt{2}}{2} & \\dfrac{\\sqrt{3}}{2} \\\\[4pt]" +
    "\\cos\\theta & \\dfrac{\\sqrt{3}}{2} & \\dfrac{\\sqrt{2}}{2} & \\dfrac{1}{2} \\\\[4pt]" +
    "\\tan\\theta & \\dfrac{\\sqrt{3}}{3} & 1 & \\sqrt{3}" +
    "\\end{array}";
  katex.render(tableTex, document.getElementById("specialTable"), {
    throwOnError: false,
    displayMode: true,
  });
}

function renderCurrentInline() {
  if (typeof katex === "undefined") return;
  const t = state.thetaDeg;
  const tex =
    `\\sin ${t}^{\\circ},\\; \\cos ${t}^{\\circ},\\; \\tan ${t}^{\\circ}`;
  katex.render(tex, document.getElementById("currentLatex"), {
    throwOnError: false,
  });
}

// ---------- 값 갱신 ----------
function updateValuesUI() {
  const theta = (state.thetaDeg * Math.PI) / 180;
  const c = state.hypotenuse;
  const a = c * Math.sin(theta);
  const b = c * Math.cos(theta);

  const s = Math.sin(theta);
  const cs = Math.cos(theta);
  const tn = Math.tan(theta);

  thetaVal.textContent = `${state.thetaDeg.toFixed(1)}°`;
  hypVal.textContent = c.toFixed(2);
  lenC.textContent = c.toFixed(2);
  lenA.textContent = a.toFixed(3);
  lenB.textContent = b.toFixed(3);

  valSin.textContent = fmt(s, 3);
  valCos.textContent = fmt(cs, 3);
  valTan.textContent = fmt(tn, 3);

  currentVal.innerHTML = `$\\theta = ${state.thetaDeg}°$ → ${fmt(s, 3)} / ${fmt(cs, 3)} / ${fmt(tn, 3)}`;

  // 항등식 검증
  const idVal = s * s + cs * cs;
  idValue.textContent = idVal.toFixed(6);
  const err = Math.abs(idVal - 1);
  idStatus.textContent = `오차 ${err.toExponential(1)} — ${err < 1e-9 ? "OK" : "근사"}`;
  idStatus.classList.toggle("warn", err >= 1e-9);

  topMeta.innerHTML = `$\\theta = ${state.thetaDeg.toFixed(1)}°$ · 빗변 $c = ${c.toFixed(2)}$ · $a = ${a.toFixed(2)}$ · $b = ${b.toFixed(2)}$`;

  // 특수각 점프 버튼 활성화 표시
  jumps.querySelectorAll(".jump-btn").forEach((btn) => {
    btn.classList.toggle("active", Math.abs(parseFloat(btn.dataset.deg) - state.thetaDeg) < 0.01);
  });

  renderCurrentInline();
}

function render() {
  drawTriangle();
  updateValuesUI();
}

// ---------- 이벤트 ----------
thetaSlider.addEventListener("input", () => {
  state.thetaDeg = parseFloat(thetaSlider.value);
  render();
  saveState();
});

hypSlider.addEventListener("input", () => {
  state.hypotenuse = parseFloat(hypSlider.value);
  render();
  saveState();
});

jumps.addEventListener("click", (e) => {
  const btn = e.target.closest(".jump-btn");
  if (!btn) return;
  state.thetaDeg = parseFloat(btn.dataset.deg);
  thetaSlider.value = state.thetaDeg;
  render();
  saveState();
});

window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;

  let handled = false;
  const step = e.shiftKey ? 5 : 1;

  if (e.key === "ArrowLeft") {
    state.thetaDeg = Math.max(1, state.thetaDeg - step);
    handled = true;
  } else if (e.key === "ArrowRight") {
    state.thetaDeg = Math.min(89, state.thetaDeg + step);
    handled = true;
  } else if (e.key === "3") {
    state.thetaDeg = 30;
    handled = true;
  } else if (e.key === "4") {
    state.thetaDeg = 45;
    handled = true;
  } else if (e.key === "6") {
    state.thetaDeg = 60;
    handled = true;
  }

  if (handled) {
    thetaSlider.value = state.thetaDeg;
    render();
    saveState();
    e.preventDefault();
  }
});

window.addEventListener("resize", render);

// ---------- 영속화 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      thetaDeg: state.thetaDeg,
      hypotenuse: state.hypotenuse,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.thetaDeg === "number" && s.thetaDeg >= 1 && s.thetaDeg <= 89) {
        state.thetaDeg = Math.round(s.thetaDeg);
      }
      if (typeof s.hypotenuse === "number" && s.hypotenuse >= 2 && s.hypotenuse <= 10) {
        state.hypotenuse = s.hypotenuse;
      }
    }
  } catch (_) {}
  thetaSlider.value = state.thetaDeg;
  hypSlider.value = state.hypotenuse;
}

// ---------- 부트 ----------
function waitForKatex(maxMs = 2000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      if (typeof katex !== "undefined") return resolve(true);
      if (Date.now() - start > maxMs) return resolve(false);
      setTimeout(check, 30);
    };
    check();
  });
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    await waitForKatex();
    renderKatexAll();
    render();
  });
}

(async () => {
  await loadState();
  await waitForKatex();
  renderKatexAll();
  render();
})();
