// 정규분포와 t분포 — n에 따라 변하는 곡선 (Tier 1 .eduapp)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: false });

const nSlider = document.getElementById("nSlider");
const tSlider = document.getElementById("tSlider");
const nVal = document.getElementById("nVal");
const tVal = document.getElementById("tVal");
const showTails = document.getElementById("showTails");
const showNormal = document.getElementById("showNormal");
const showTdist = document.getElementById("showTdist");
const overlayChk = document.getElementById("overlay");
const statN = document.getElementById("statN");
const statNu = document.getElementById("statNu");
const statT = document.getElementById("statT");
const statTailT = document.getElementById("statTailT");
const statTailN = document.getElementById("statTailN");
const resetBtn = document.getElementById("resetBtn");

const state = {
  n: 10,
  tStar: 2.00,
};

const VIEW = { xMin: -5, xMax: 5, yMin: 0, yMax: 0.45 };

// === 수학 함수 ===
function logGamma(z) {
  // Lanczos
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function normalPDF(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function tPDF(x, nu) {
  const lc = logGamma((nu + 1) / 2) - logGamma(nu / 2) - 0.5 * Math.log(nu * Math.PI);
  const lp = -((nu + 1) / 2) * Math.log(1 + (x * x) / nu);
  return Math.exp(lc + lp);
}

// 누적분포: 수치적분 (사다리꼴)
function integratePDF(pdf, a, b, steps) {
  const h = (b - a) / steps;
  let s = 0.5 * (pdf(a) + pdf(b));
  for (let i = 1; i < steps; i++) s += pdf(a + i * h);
  return s * h;
}

function tailAreaT(tStar, nu) {
  // P(|X| > tStar)
  if (tStar <= 0) return 1;
  const upper = Math.max(20, tStar + 10);
  const a = integratePDF((x) => tPDF(x, nu), tStar, upper, 600);
  return 2 * a;
}

function tailAreaN(tStar) {
  if (tStar <= 0) return 1;
  const upper = Math.max(8, tStar + 4);
  const a = integratePDF((x) => normalPDF(x), tStar, upper, 600);
  return 2 * a;
}

// === 그리기 ===
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function draw() {
  const { w, h } = fitCanvas();
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  const m = 36;
  const tStar = state.tStar;
  const nu = state.n - 1;
  // overlay 모드: t분포 peak가 정규보다 낮음 → yMax를 양 곡선 peak max로 줄여 꼬리 영역 강조
  let yMax = 0.45;
  if (overlayChk.checked || showTdist.checked) {
    const peakT = tPDF(0, nu);
    const peakN = normalPDF(0);
    yMax = Math.min(0.45, Math.max(peakT, peakN) * 1.15);
  }
  // local view (mirror VIEW but with adjustable yMax)
  const VIEW_LOCAL = { xMin: VIEW.xMin, xMax: VIEW.xMax, yMin: 0, yMax };

  // 그리드
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = VIEW.xMin; x <= VIEW.xMax; x++) {
    const px = m + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * (w - 2 * m);
    ctx.moveTo(px, m); ctx.lineTo(px, h - m);
  }
  for (let y = 0; y <= yMax; y += Math.max(0.01, yMax / 9)) {
    const py = h - m - (y / yMax) * (h - 2 * m);
    ctx.moveTo(m, py); ctx.lineTo(w - m, py);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(m, h - m); ctx.lineTo(w - m, h - m);
  ctx.moveTo(m, m); ctx.lineTo(m, h - m);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let x = VIEW.xMin; x <= VIEW.xMax; x++) {
    const px = m + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * (w - 2 * m);
    ctx.fillText(String(x), px, h - m + 14);
  }
  ctx.textAlign = "right";
  const yLabelStep = yMax / 4;
  for (let y = 0; y <= yMax + 1e-6; y += yLabelStep) {
    const py = h - m - (y / yMax) * (h - 2 * m);
    ctx.fillText(y.toFixed(2), m - 4, py + 4);
  }

  function tx(x) { return m + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * (w - 2 * m); }
  function ty(y) { return h - m - (y / yMax) * (h - 2 * m); }

  // 꼬리 음영 (t분포)
  if (showTails.checked && showTdist.checked) {
    drawTail(tx, ty, h, m, (x) => tPDF(x, nu), tStar, "rgba(201, 48, 44, 0.22)", yMax);
  }
  // 꼬리 음영 (정규)
  if (showTails.checked && showNormal.checked) {
    drawTail(tx, ty, h, m, normalPDF, tStar, "rgba(31, 58, 95, 0.13)", yMax);
  }

  // 정규
  if (showNormal.checked) {
    drawCurve(tx, ty, normalPDF, "#1F3A5F", 2.5, yMax);
  }
  // t분포
  if (showTdist.checked) {
    drawCurve(tx, ty, (x) => tPDF(x, nu), "#C9302C", 2.5, yMax);
  }
  // 정규분포 오버레이 (t분포 위에 비교용으로 겹쳐 그리기)
  if (overlayChk.checked && showTdist.checked && !showNormal.checked) {
    ctx.save();
    ctx.setLineDash([4, 3]);
    drawCurve(tx, ty, normalPDF, "#1F3A5F", 1.5, yMax);
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 임계값 수직선
  if (showTails.checked) {
    ctx.strokeStyle = "rgba(201, 48, 44, 0.6)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(tx(tStar), m); ctx.lineTo(tx(tStar), h - m);
    ctx.moveTo(tx(-tStar), m); ctx.lineTo(tx(-tStar), h - m);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 12px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`t* = ${state.tStar.toFixed(2)}`, tx(tStar), m - 6);
    ctx.fillText(`-t*`, tx(-tStar), m - 6);
  }

  // 라벨
  ctx.fillStyle = "#1F3A5F";
  ctx.font = "12px Pretendard, sans-serif";
  ctx.textAlign = "left";
  if (showNormal.checked) ctx.fillText("N(0, 1)", tx(2.5), ty(normalPDF(2.5)) - 6);
  if (showTdist.checked) ctx.fillStyle = "#C9302C";
  if (showTdist.checked) ctx.fillText(`t (ν=${nu})`, tx(-3.4), ty(tPDF(-3.4, nu)) - 6);

  // 통계 갱신
  statN.textContent = String(state.n);
  statNu.textContent = String(nu);
  statT.textContent = state.tStar.toFixed(3);
  // p-value: 소수 4자리까지 표시 (꼬리가 매우 작을 때 가시성 향상)
  statTailT.textContent = (tailAreaT(state.tStar, nu) * 100).toFixed(4) + "%";
  statTailN.textContent = (tailAreaN(state.tStar) * 100).toFixed(4) + "%";
}

function drawCurve(tx, ty, pdf, color, lw, yMax) {
  yMax = yMax ?? VIEW.yMax;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  let first = true;
  const steps = 480;
  for (let i = 0; i <= steps; i++) {
    const x = VIEW.xMin + (i / steps) * (VIEW.xMax - VIEW.xMin);
    const y = pdf(x);
    const px = tx(x), py = ty(Math.min(y, yMax));
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawTail(tx, ty, h, m, pdf, tStar, color, yMax) {
  yMax = yMax ?? VIEW.yMax;
  const baseY = h - m;
  const steps = 200;
  // 우측 꼬리
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tx(tStar), baseY);
  for (let i = 0; i <= steps; i++) {
    const x = tStar + (i / steps) * (VIEW.xMax - tStar);
    const px = tx(x), py = ty(Math.min(pdf(x), yMax));
    ctx.lineTo(px, py);
  }
  ctx.lineTo(tx(VIEW.xMax), baseY);
  ctx.closePath();
  ctx.fill();
  // 좌측 꼬리
  ctx.beginPath();
  ctx.moveTo(tx(VIEW.xMin), baseY);
  for (let i = 0; i <= steps; i++) {
    const x = VIEW.xMin + (i / steps) * (-tStar - VIEW.xMin);
    const px = tx(x), py = ty(Math.min(pdf(x), yMax));
    ctx.lineTo(px, py);
  }
  ctx.lineTo(tx(-tStar), baseY);
  ctx.closePath();
  ctx.fill();
}

// === 이벤트 ===
nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  nVal.textContent = String(state.n);
  draw();
  saveState();
});
tSlider.addEventListener("input", () => {
  state.tStar = parseFloat(tSlider.value);
  tVal.textContent = state.tStar.toFixed(2);
  draw();
  saveState();
});
[showTails, showNormal, showTdist, overlayChk].forEach((el) => {
  el.addEventListener("change", () => { draw(); saveState(); });
});
document.querySelectorAll(".preset button").forEach((b) => {
  b.addEventListener("click", () => {
    state.n = parseInt(b.dataset.n, 10);
    nSlider.value = String(state.n);
    nVal.textContent = String(state.n);
    draw();
    saveState();
  });
});
resetBtn.addEventListener("click", () => {
  state.n = 10; state.tStar = 2.00;
  nSlider.value = "10"; tSlider.value = "2.00";
  nVal.textContent = "10"; tVal.textContent = "2.00";
  showTails.checked = true; showNormal.checked = true; showTdist.checked = true; overlayChk.checked = false;
  draw(); saveState();
});

window.addEventListener("resize", draw);
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) return;
  if (e.key === "ArrowRight") { state.n = Math.min(100, state.n + 1); nSlider.value = String(state.n); nVal.textContent = String(state.n); draw(); saveState(); }
  else if (e.key === "ArrowLeft") { state.n = Math.max(2, state.n - 1); nSlider.value = String(state.n); nVal.textContent = String(state.n); draw(); saveState(); }
});

// === 저장/복원 ===
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("tdist-explorer:state", {
      n: state.n, tStar: state.tStar,
      showTails: showTails.checked,
      showNormal: showNormal.checked,
      showTdist: showTdist.checked,
      overlay: overlayChk.checked,
    });
  } catch (e) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return false;
  try {
    const s = await window.tame.storage.get("tdist-explorer:state");
    if (s && typeof s === "object") {
      if (typeof s.n === "number") { state.n = s.n; nSlider.value = String(s.n); nVal.textContent = String(s.n); }
      if (typeof s.tStar === "number") { state.tStar = s.tStar; tSlider.value = String(s.tStar); tVal.textContent = s.tStar.toFixed(2); }
      if (typeof s.showTails === "boolean") showTails.checked = s.showTails;
      if (typeof s.showNormal === "boolean") showNormal.checked = s.showNormal;
      if (typeof s.showTdist === "boolean") showTdist.checked = s.showTdist;
      if (typeof s.overlay === "boolean") overlayChk.checked = s.overlay;
      return true;
    }
  } catch (e) {}
  return false;
}

async function init() {
  await loadState();
  draw();
  setTimeout(draw, 80);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
