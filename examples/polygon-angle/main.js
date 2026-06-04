// 다각형 내각·외각의 합 — Tier 1 .eduapp
// 중2 도형의 성질 / 다각형
// 내각의 합 = 180°(n-2),  외각의 합 = 360°

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  curve: "#1F3A5F",
  base: "#94A3B8",
  fillTri: "rgba(31,58,95,0.08)",
  fillOuter: "rgba(201,48,44,0.18)",
};

const canvasL = document.getElementById("canvasLeft");
const canvasR = document.getElementById("canvasRight");
const ctxL = canvasL.getContext("2d");
const ctxR = canvasR.getContext("2d");

const nSlider = document.getElementById("n");
const nVal = document.getElementById("nVal");
const formulaEl = document.getElementById("formula");
const modeSeg = document.getElementById("modeSeg");
const showAngles = document.getElementById("showAngles");
const showLabels = document.getElementById("showLabels");
const playBtn = document.getElementById("playBtn");
const resetBtn = document.getElementById("reset");
const sN = document.getElementById("sN");
const sTri = document.getElementById("sTri");
const sInner = document.getElementById("sInner");
const sInnerEach = document.getElementById("sInnerEach");
const sOuter = document.getElementById("sOuter");
const sOuterEach = document.getElementById("sOuterEach");
const leftTitle = document.getElementById("leftTitle");
const rightTitle = document.getElementById("rightTitle");

const state = {
  n: 5,
  mode: "both",      // both | inner | outer
  showAngles: true,
  showLabels: true,
  triProgress: 1,    // 0~1, 삼각형 분할 애니메이션 진행
  outerProgress: 1,  // 0~1, 외각 모이기 애니메이션 진행
  playing: false,
};

function fitCanvas(c) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(2, rect.width * dpr);
  c.height = Math.max(2, rect.height * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function regularPolygon(n, cx, cy, r) {
  const pts = [];
  // 짝수 n에서는 평평한 변이 위·아래로 가도록 시작각 조정
  // 홀수 n: 꼭짓점이 위쪽 (-π/2)
  // 짝수 n: 변의 중심이 위쪽 → -π/2 - π/n 회전
  const start = (n % 2 === 0) ? (-Math.PI / 2 - Math.PI / n) : (-Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const a = start + (2 * Math.PI * i) / n;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}

function drawPolygon(ctx, pts, fillStyle, strokeStyle, lw) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
  if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function drawArcAngle(ctx, cx, cy, fromX, fromY, toX, toY, radius, color, fill) {
  const a1 = Math.atan2(fromY - cy, fromX - cx);
  const a2 = Math.atan2(toY - cy, toX - cx);
  let d = a2 - a1;
  // normalize to [-π, π]
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  ctx.beginPath();
  if (fill) {
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, a1, a1 + d, d < 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, radius, a1, a1 + d, d < 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawLeft() {
  const { w, h } = fitCanvas(canvasL);
  ctxL.fillStyle = "white";
  ctxL.fillRect(0, 0, w, h);

  const n = state.n;
  const cx = w / 2;
  const cy = h / 2 + 8;
  const r = Math.min(w, h) * 0.36;
  const pts = regularPolygon(n, cx, cy, r);

  // Polygon outline
  drawPolygon(ctxL, pts, "rgba(31,58,95,0.04)", COLORS.primary, 2.5);

  // Triangulation from vertex 0
  const triCount = n - 2;
  const reveal = Math.min(triCount, state.triProgress * triCount);
  for (let k = 0; k < triCount; k++) {
    const fadeT = Math.max(0, Math.min(1, reveal - k));
    if (fadeT <= 0) continue;
    const a = pts[0];
    const b = pts[k + 1];
    const c = pts[k + 2];
    ctxL.globalAlpha = fadeT;
    drawPolygon(ctxL, [a, b, c], COLORS.fillTri, "rgba(31,58,95,0.55)", 1.2);
    ctxL.globalAlpha = 1;
    if (state.showAngles && fadeT > 0.6) {
      const cxT = (a.x + b.x + c.x) / 3;
      const cyT = (a.y + b.y + c.y) / 3;
      ctxL.fillStyle = COLORS.muted;
      ctxL.font = "12px D2Coding, monospace";
      ctxL.textAlign = "center";
      ctxL.fillText("180°", cxT, cyT + 4);
    }
  }

  // Vertex markers + labels
  pts.forEach((p, i) => {
    ctxL.beginPath();
    ctxL.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctxL.fillStyle = i === 0 ? COLORS.accent : COLORS.primary;
    ctxL.fill();
    if (state.showLabels) {
      const dirX = p.x - cx;
      const dirY = p.y - cy;
      const dl = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
      const lx = p.x + (dirX / dl) * 14;
      const ly = p.y + (dirY / dl) * 14 + 4;
      ctxL.fillStyle = COLORS.muted;
      ctxL.font = "12px D2Coding, monospace";
      ctxL.textAlign = "center";
      ctxL.fillText(String.fromCharCode(65 + i), lx, ly);
    }
  });

  // Sum label
  const sumDeg = 180 * (n - 2);
  ctxL.fillStyle = COLORS.primary;
  ctxL.font = "600 16px Pretendard, -apple-system, sans-serif";
  ctxL.textAlign = "center";
  ctxL.fillText(`내각의 합 = 180° × (${n}−2) = ${sumDeg}°`, cx, h - 16);
}

function drawRight() {
  const { w, h } = fitCanvas(canvasR);
  ctxR.fillStyle = "white";
  ctxR.fillRect(0, 0, w, h);

  const n = state.n;
  const cx = w / 2;
  const cy = h / 2 + 8;
  const polyR = Math.min(w, h) * 0.30;
  const pts = regularPolygon(n, cx, cy, polyR);

  // exterior angle at each vertex
  // direction of side i: pts[(i+1)%n] - pts[i]
  // exterior angle = π - interior angle, drawn between continuation of incoming side and outgoing side
  const t = state.outerProgress; // 0: at vertex, 1: at center

  // Draw faded polygon
  ctxR.globalAlpha = 0.4 + 0.4 * (1 - t);
  drawPolygon(ctxR, pts, "rgba(31,58,95,0.03)", COLORS.primary, 2);
  ctxR.globalAlpha = 1;

  // For each vertex compute exterior wedge
  // interior angle = (n-2)/n * π   (regular polygon)
  // exterior = π - interior = 2π/n
  const extAngle = (2 * Math.PI) / n;
  const wedgeR = Math.min(w, h) * 0.10;

  // Center destination wedge starts at angle 0 (right), goes ccw
  // Each vertex wedge slides toward center, rotating to align consecutively
  let centerCursor = -Math.PI / 2; // start pointing up at center

  for (let i = 0; i < n; i++) {
    const v = pts[i];
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];

    // outgoing side direction (from v to next)
    const outDx = next.x - v.x, outDy = next.y - v.y;
    const outAng = Math.atan2(outDy, outDx);
    // continuation of incoming side at v: same direction as prev->v
    const inDx = v.x - prev.x, inDy = v.y - prev.y;
    const inAng = Math.atan2(inDy, inDx);

    // exterior wedge at v: from outgoing side direction to continuation of incoming (rotate ccw or cw to next side)
    // For convex CCW polygon traversed clockwise (top vertex first w/ +i ccw), we need consistent orientation.
    // We'll fill wedge between inAng (continuation) and outAng going through the smaller angle.
    const a1Vertex = inAng;       // continuation direction
    const a2Vertex = outAng;      // outgoing direction
    // Vertex position
    const vx = v.x, vy = v.y;

    // Center target: wedge from centerCursor to centerCursor + extAngle
    const a1Center = centerCursor;
    const a2Center = centerCursor + extAngle;
    const targetX = cx;
    const targetY = cy;

    // interpolate position and rotation
    const px = (1 - t) * vx + t * targetX;
    const py = (1 - t) * vy + t * targetY;

    // For rotation, interpolate the start angle
    // unwrap angle delta
    let da1 = a1Center - a1Vertex;
    while (da1 > Math.PI) da1 -= 2 * Math.PI;
    while (da1 < -Math.PI) da1 += 2 * Math.PI;
    const a1Now = a1Vertex + da1 * t;

    // Draw wedge: from px,py with radius wedgeR, sweep extAngle starting from a1Now
    ctxR.beginPath();
    ctxR.moveTo(px, py);
    ctxR.arc(px, py, wedgeR, a1Now, a1Now + extAngle, false);
    ctxR.closePath();
    ctxR.fillStyle = COLORS.fillOuter;
    ctxR.fill();
    ctxR.strokeStyle = COLORS.accent;
    ctxR.lineWidth = 1.4;
    ctxR.stroke();

    centerCursor += extAngle;
  }

  // central dot
  if (t > 0.6) {
    ctxR.beginPath();
    ctxR.arc(cx, cy, 3, 0, Math.PI * 2);
    ctxR.fillStyle = COLORS.accent;
    ctxR.fill();
  }

  // Sum label
  ctxR.fillStyle = COLORS.primary;
  ctxR.font = "600 16px Pretendard, -apple-system, sans-serif";
  ctxR.textAlign = "center";
  ctxR.fillText(`외각의 합 = 360° (n에 무관)`, cx, h - 16);
}

function render() {
  // honor mode visibility
  const showL = state.mode === "inner" || state.mode === "both";
  const showR = state.mode === "outer" || state.mode === "both";
  canvasL.parentElement.style.display = showL ? "" : "none";
  canvasR.parentElement.style.display = showR ? "" : "none";
  if (showL) drawLeft();
  if (showR) drawRight();

  // stats
  const n = state.n;
  const innerSum = 180 * (n - 2);
  const innerEach = innerSum / n;
  const outerEach = 360 / n;
  nVal.textContent = String(n);
  sN.textContent = String(n);
  sTri.textContent = String(n - 2);
  sInner.textContent = `${innerSum}°`;
  sInnerEach.textContent = `${innerEach.toFixed(1).replace(/\.0$/,"")}°`;
  sOuter.textContent = `360°`;
  sOuterEach.textContent = `${outerEach.toFixed(1).replace(/\.0$/,"")}°`;
  // KaTeX 적용: n 변경 시마다 재렌더
  if (window.katex) {
    try {
      const tex = `\\text{정 } ${n}\\text{각형} \\quad 180°(n-2) = ${innerSum}°, \\quad 360°`;
      formulaEl.innerHTML = "";
      window.katex.render(tex, formulaEl, { throwOnError: false, displayMode: false });
    } catch (_) {
      formulaEl.textContent = `정${n}각형 — 내각합 ${innerSum}°, 외각합 360°`;
    }
  } else {
    formulaEl.textContent = `정${n}각형 — 내각합 ${innerSum}°, 외각합 360°`;
  }
}

function easeInOut(t) { return t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; }

function play() {
  if (state.playing) return;
  state.playing = true;
  // reset progress
  state.triProgress = 0;
  state.outerProgress = 0;
  const dur1 = 900;
  const dur2 = 900;
  const t0 = performance.now();
  function step(now) {
    const e = now - t0;
    if (e < dur1) {
      state.triProgress = easeInOut(e / dur1);
      state.outerProgress = 0;
    } else if (e < dur1 + 200) {
      state.triProgress = 1;
      state.outerProgress = 0;
    } else if (e < dur1 + 200 + dur2) {
      state.triProgress = 1;
      state.outerProgress = easeInOut((e - dur1 - 200) / dur2);
    } else {
      state.triProgress = 1;
      state.outerProgress = 1;
      state.playing = false;
      render();
      return;
    }
    render();
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  render();
  saveState();
});

modeSeg.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    modeSeg.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.mode = btn.dataset.mode;
    render();
    saveState();
  });
});

showAngles.addEventListener("input", () => { state.showAngles = showAngles.checked; render(); saveState(); });
showLabels.addEventListener("input", () => { state.showLabels = showLabels.checked; render(); saveState(); });

playBtn.addEventListener("click", play);

resetBtn.addEventListener("click", () => {
  state.n = 5;
  state.mode = "both";
  state.triProgress = 1;
  state.outerProgress = 1;
  nSlider.value = 5;
  modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === "both"));
  showAngles.checked = true;
  showLabels.checked = true;
  state.showAngles = true;
  state.showLabels = true;
  render();
  saveState();
});

// Resize handling
const ro = new ResizeObserver(() => render());
ro.observe(canvasL);
ro.observe(canvasR);
window.addEventListener("resize", render);

// Optional storage (guard: window.tame may be undefined in this env)
async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        n: state.n,
        mode: state.mode,
        showAngles: state.showAngles,
        showLabels: state.showLabels,
      });
    }
  } catch (_) { /* env without storage */ }
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.n === "number") { state.n = s.n; nSlider.value = s.n; }
        if (typeof s.mode === "string") {
          state.mode = s.mode;
          modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === s.mode));
        }
        if (typeof s.showAngles === "boolean") { state.showAngles = s.showAngles; showAngles.checked = s.showAngles; }
        if (typeof s.showLabels === "boolean") { state.showLabels = s.showLabels; showLabels.checked = s.showLabels; }
      }
    }
  } catch (_) {}
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => { render(); });
  }
  render();
})();
