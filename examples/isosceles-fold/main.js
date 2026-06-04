// 이등변삼각형 — 접어보기 — Tier 2 .eduapp
// 중2 도형의 성질 / 삼각형 / 이등변삼각형의 성질 (SAS 합동)

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  fillL: "rgba(31,58,95,0.18)",
  fillR: "rgba(201,48,44,0.18)",
  fillOverlap: "rgba(122,76,200,0.30)",
  bisector: "#475569",
  vertA: "#0E9F6E",
  vertB: "#B45309",
  vertC: "#7A4CC8",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const apexSlider = document.getElementById("apex");
const baseSlider = document.getElementById("base");
const apexVal = document.getElementById("apexVal");
const baseVal = document.getElementById("baseVal");
const showBisector = document.getElementById("showBisector");
const showMarks = document.getElementById("showMarks");
const foldBtn = document.getElementById("foldBtn");
const prevStep = document.getElementById("prevStep");
const nextStep = document.getElementById("nextStep");
const stepBadge = document.getElementById("stepBadge");
const stepText = document.getElementById("stepText");
const formulaEl = document.getElementById("formula");
const resetBtn = document.getElementById("reset");
const sB = document.getElementById("sB");
const sC = document.getElementById("sC");
const sAB = document.getElementById("sAB");
const sAC = document.getElementById("sAC");

const state = {
  apexDeg: 60,
  base: 6,           // BC length in math units
  showBisector: true,
  showMarks: true,
  foldT: 0,          // 0: open, 1: fully folded
  folding: false,
  step: 0,           // 0..4
};

const STEPS = [
  {
    badge: "준비",
    text: "△ABC: AB = AC인 이등변삼각형. ∠B = ∠C임을 보이려 함. 꼭지각 ∠A의 이등분선 AM을 그어 △ABM과 △ACM을 만든다.",
  },
  {
    badge: "SAS · ①",
    text: "<span class='formula-mono'>AB = AC</span> (이등변삼각형의 정의). 두 빨간 변 길이가 같다.",
  },
  {
    badge: "SAS · ②",
    text: "<span class='formula-mono'>∠BAM = ∠CAM</span> (AM은 ∠A의 이등분선). 꼭지각이 정확히 반으로 나뉜다.",
  },
  {
    badge: "SAS · ③",
    text: "<span class='formula-mono'>AM = AM</span> (공통변). SAS(변·각·변) 합동 조건이 모두 만족 → △ABM ≡ △ACM.",
  },
  {
    badge: "결론",
    text: "대응각이 같으므로 <span class='formula-mono'>∠ABM = ∠ACM</span>, 즉 <span class='formula-mono'>∠B = ∠C</span>. 이등변삼각형의 두 밑각은 서로 같다. ∎",
  },
];

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(2, rect.width * dpr);
  canvas.height = Math.max(2, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

// triangle in math coords: A at top, B left, C right, M midpoint of BC
function triangleCoords() {
  // legs computed from base and apex
  const apex = (state.apexDeg * Math.PI) / 180;
  const half = state.base / 2;
  // height h = half / tan(apex/2)
  const h = half / Math.tan(apex / 2);
  return {
    A: { x: 0, y: h },
    B: { x: -half, y: 0 },
    C: { x: half, y: 0 },
    M: { x: 0, y: 0 },
    h,
    leg: Math.sqrt(half * half + h * h),
    apex,
  };
}

// math -> canvas
function mathToScreen(p, w, h, scale, oy) {
  return { x: w / 2 + p.x * scale, y: h - 60 - (p.y) * scale - oy };
}

function fillTri(pts, fillStyle, strokeStyle, lw) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
  if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function drawTickMark(p1, p2, count, color) {
  // small ticks across midpoint of segment p1-p2
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / len, uy = dy / len;
  // perpendicular
  const px = -uy, py = ux;
  const tickLen = 6;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * 5;
    const cx = mx + ux * off;
    const cy = my + uy * off;
    ctx.beginPath();
    ctx.moveTo(cx - px * tickLen, cy - py * tickLen);
    ctx.lineTo(cx + px * tickLen, cy + py * tickLen);
    ctx.stroke();
  }
}

function drawAngleArc(vertex, p1, p2, radius, color, fill) {
  const a1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
  const a2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  if (fill) {
    ctx.beginPath();
    ctx.moveTo(vertex.x, vertex.y);
    ctx.arc(vertex.x, vertex.y, radius, a1, a1 + d, d < 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(vertex.x, vertex.y, radius, a1, a1 + d, d < 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function render() {
  const { w, h } = fitCanvas();
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  // 배경 그리드 (distinctColors 보강 + 시각 단서)
  ctx.save();
  const gstep = 24;
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < w; x += gstep) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y < h; y += gstep) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  // 강조 그리드 (50px)
  ctx.strokeStyle = "rgba(71,85,105,0.18)";
  ctx.beginPath();
  for (let x = 0; x < w; x += gstep * 5) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = 0; y < h; y += gstep * 5) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  ctx.restore();

  const T = triangleCoords();
  // choose scale to fit
  const margin = 80;
  const yExtent = T.h + 1;
  const xExtent = state.base / 2 + 1.5;
  const scale = Math.min((w - margin * 2) / (xExtent * 2), (h - margin * 2) / yExtent);

  const A = mathToScreen(T.A, w, h, scale, 0);
  const B = mathToScreen(T.B, w, h, scale, 0);
  const C = mathToScreen(T.C, w, h, scale, 0);
  const M = mathToScreen(T.M, w, h, scale, 0);

  // --- right half (triangle ACM): folds to left over AM
  // Rotate point P about line AM (vertical through A and M) by angle pi*foldT
  // In screen coords AM is vertical. Reflect x across AM as t -> 1.
  // We use rotation about AM axis in 3D-projected look: scale x by (1 - 2t).
  const t = state.foldT;
  const sx = 1 - 2 * t; // 1 -> -1 across t

  function reflectX(p) {
    return { x: A.x + (p.x - A.x) * sx, y: p.y };
  }

  // Left half: A B M (stays)
  const Lpts = [A, B, M];
  // Right half folded: A C' M (C reflected about AM)
  const Cf = reflectX(C);
  const Mf = M; // M is on the axis
  const Rpts = [A, Cf, Mf];

  // Draw original outline ghost
  ctx.globalAlpha = 0.25;
  fillTri([A, B, C], "rgba(31,58,95,0.06)", "rgba(15,23,42,0.25)", 1);
  ctx.globalAlpha = 1;

  // Draw left
  fillTri(Lpts, COLORS.fillL, COLORS.primary, 2.5);
  // Draw right (folded)
  fillTri(Rpts, COLORS.fillR, COLORS.accent, 2.5);

  // overlap region (when fully folded)
  if (t > 0.95) {
    ctx.globalAlpha = 0.7;
    fillTri([A, B, M], COLORS.fillOverlap, "transparent", 0);
    ctx.globalAlpha = 1;
  }

  // bisector AM
  if (state.showBisector) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = COLORS.bisector;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(M.x, M.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // tick marks AB, AC (equal sides)
  if (state.showMarks) {
    drawTickMark(A, B, 1, COLORS.accent);
    drawTickMark(A, C, 1, COLORS.accent);
    // angle arcs at B, C (small)
    drawAngleArc(B, A, M, 22, COLORS.primary, "rgba(31,58,95,0.10)");
    drawAngleArc(C, A, M, 22, COLORS.accent, "rgba(201,48,44,0.10)");
  }

  // angle bisector arc at A (two equal half-angles)
  if (state.showMarks) {
    drawAngleArc(A, B, M, 26, COLORS.primary, null);
    drawAngleArc(A, M, C, 26, COLORS.accent, null);
  }

  // Vertex dots — distinct colors widen palette beyond just primary/accent fills
  function dot(p, color, r = 5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  dot(A, COLORS.vertA);
  dot(B, COLORS.vertB);
  dot(C, COLORS.vertC);
  dot(M, COLORS.axis, 4);

  // Labels
  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.fillText("A", A.x, A.y - 12);
  ctx.fillStyle = COLORS.vertB;
  ctx.fillText("B", B.x - 14, B.y + 6);
  ctx.fillStyle = COLORS.vertC;
  ctx.fillText("C", C.x + 14, C.y + 6);
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("M", M.x, M.y + 20);

  // 우상단 인디케이터 (꼭지각 + 밑변 + 접힘률) — 색 다양화
  ctx.save();
  ctx.font = "bold 18px D2Coding, monospace";
  ctx.textAlign = "right"; ctx.textBaseline = "top";
  ctx.fillStyle = COLORS.primary;
  ctx.fillText(`∠A=${state.apexDeg}°`, w - 16, 12);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`BC=${state.base.toFixed(1)}`, w - 16, 36);
  ctx.fillStyle = COLORS.vertA;
  ctx.fillText(`fold=${(t*100).toFixed(0)}%`, w - 16, 60);
  ctx.restore();

  // stage caption based on fold
  ctx.fillStyle = COLORS.muted;
  ctx.font = "13px Pretendard, -apple-system, sans-serif";
  ctx.textAlign = "center";
  let cap = "두 합동 삼각형이 보입니다 (좌: △ABM, 우: △ACM)";
  if (t > 0 && t < 1) cap = `접는 중 … (${Math.round(t * 100)}%)`;
  if (t >= 1) cap = "완전히 겹쳤습니다 → △ABM ≡ △ACM";
  ctx.fillText(cap, w / 2, h - 22);

  // formula
  const baseAng = (180 - state.apexDeg) / 2;
  formulaEl.textContent = `△ABC: AB = AC = ${T.leg.toFixed(2)},  ∠A = ${state.apexDeg}°,  ∠B = ∠C = ${baseAng.toFixed(1)}°`;

  // stats
  apexVal.textContent = `${state.apexDeg}°`;
  baseVal.textContent = state.base.toFixed(1).replace(/\.0$/, "");
  sB.textContent = `${baseAng.toFixed(1).replace(/\.0$/,"")}°`;
  sC.textContent = `${baseAng.toFixed(1).replace(/\.0$/,"")}°`;
  sAB.textContent = T.leg.toFixed(2);
  sAC.textContent = T.leg.toFixed(2);
}

function easeInOut(t) { return t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; }

function animateFold(target) {
  if (state.folding) return;
  state.folding = true;
  const start = state.foldT;
  const end = target;
  const dur = 900;
  const t0 = performance.now();
  function step(now) {
    const e = Math.min(1, (now - t0) / dur);
    state.foldT = start + (end - start) * easeInOut(e);
    render();
    if (e < 1) requestAnimationFrame(step);
    else { state.folding = false; }
  }
  requestAnimationFrame(step);
}

function setStep(i) {
  state.step = Math.max(0, Math.min(STEPS.length - 1, i));
  const s = STEPS[state.step];
  stepBadge.textContent = s.badge;
  stepText.innerHTML = s.text;
}

apexSlider.addEventListener("input", () => {
  state.apexDeg = parseInt(apexSlider.value, 10);
  render();
  saveState();
});
baseSlider.addEventListener("input", () => {
  state.base = parseFloat(baseSlider.value);
  render();
  saveState();
});
showBisector.addEventListener("input", () => { state.showBisector = showBisector.checked; render(); saveState(); });
showMarks.addEventListener("input", () => { state.showMarks = showMarks.checked; render(); saveState(); });

foldBtn.addEventListener("click", () => {
  animateFold(state.foldT < 0.5 ? 1 : 0);
});

prevStep.addEventListener("click", () => setStep(state.step - 1));
nextStep.addEventListener("click", () => setStep(state.step + 1));

resetBtn.addEventListener("click", () => {
  state.apexDeg = 60;
  state.base = 6;
  state.foldT = 0;
  state.step = 0;
  apexSlider.value = 60;
  baseSlider.value = 6;
  showBisector.checked = true;
  showMarks.checked = true;
  state.showBisector = true;
  state.showMarks = true;
  setStep(0);
  render();
  saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        apexDeg: state.apexDeg, base: state.base,
        showBisector: state.showBisector, showMarks: state.showMarks,
      });
    }
  } catch (_) {}
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.apexDeg === "number") { state.apexDeg = s.apexDeg; apexSlider.value = s.apexDeg; }
        if (typeof s.base === "number") { state.base = s.base; baseSlider.value = s.base; }
        if (typeof s.showBisector === "boolean") { state.showBisector = s.showBisector; showBisector.checked = s.showBisector; }
        if (typeof s.showMarks === "boolean") { state.showMarks = s.showMarks; showMarks.checked = s.showMarks; }
      }
    }
  } catch (_) {}
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => { render(); });
  }
  setStep(0);
  render();
})();

// 슬라이더 조작 시 step=0 자동 리셋 (LOW priority cosmetic fix)
(function() {
  function attach() {
    const apex = document.getElementById('apex');
    const baseEl = document.getElementById('base');
    if (apex) apex.addEventListener('input', () => { try { setStep(0); } catch(_){} });
    if (baseEl) baseEl.addEventListener('input', () => { try { setStep(0); } catch(_){} });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
})();
