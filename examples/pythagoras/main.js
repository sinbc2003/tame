// 피타고라스 정리 시각 증명 — Tier 1 .eduapp
// 직각삼각형 + 세 변 위 정사각형 + 유클리드 재배치 애니메이션

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const aSqEl = document.getElementById("aSq");
const bSqEl = document.getElementById("bSq");
const cSqEl = document.getElementById("cSq");
const aSqCard = document.getElementById("aSqCard");
const bSqCard = document.getElementById("bSqCard");
const cSqCard = document.getElementById("cSqCard");
const playBtn = document.getElementById("play");
const pauseBtn = document.getElementById("pause");
const resetBtn = document.getElementById("reset");
const stepDisplay = document.getElementById("stepDisplay");

const COLOR = {
  bg: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  soft: "#B89A6F",
  triFill: "rgba(165, 127, 76, 0.12)",
  aFill: "rgba(212, 163, 92, 0.45)",
  bFill: "rgba(184, 154, 111, 0.55)",
  cFill: "rgba(199, 93, 44, 0.32)",
  aStroke: "#B5862E",
  bStroke: "#8E6B3F",
  cStroke: "#A8451E",
};

const STEPS = [
  { id: 0, label: "초기 배치", desc: "직각삼각형과 세 정사각형" },
  { id: 1, label: "1단계", desc: "a² 정사각형이 분리됩니다" },
  { id: 2, label: "2단계", desc: "a²가 회전하며 빗변 위로 이동" },
  { id: 3, label: "3단계", desc: "b² 정사각형이 분리됩니다" },
  { id: 4, label: "4단계", desc: "b²가 회전하며 빗변 위로 이동" },
  { id: 5, label: "5단계", desc: "두 사각형이 c²를 정확히 채웁니다" },
];
const STEP_DURATION = 1100;

let anim = {
  playing: false,
  step: 0,
  t: 0,
  startedAt: 0,
  rafId: null,
};

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a, b, t) { return a + (b - a) * t; }

function fmtNum(n) {
  return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(2);
}

function geometry(a, b) {
  const c = Math.sqrt(a * a + b * b);
  // World coords (math units). Triangle vertices:
  //   A = right angle (origin), B = along +x at distance b, C = along +y at distance a
  const A = { x: 0, y: 0 };
  const B = { x: b, y: 0 };
  const C = { x: 0, y: a };

  // Square on side a (vertical leg AC) — extends to the LEFT
  const sqA = [
    { x: 0, y: 0 },
    { x: -a, y: 0 },
    { x: -a, y: a },
    { x: 0, y: a },
  ];
  // Square on side b (horizontal leg AB) — extends DOWN
  const sqB = [
    { x: 0, y: 0 },
    { x: b, y: 0 },
    { x: b, y: -b },
    { x: 0, y: -b },
  ];
  // Square on hypotenuse BC — outward (away from A)
  // BC direction: from B to C = (-b, a)/c. Outward normal (rotate -90°): (a, b)/c
  const nx = a / c, ny = b / c;
  const sqC = [
    { x: B.x, y: B.y },
    { x: C.x, y: C.y },
    { x: C.x + nx * c, y: C.y + ny * c },
    { x: B.x + nx * c, y: B.y + ny * c },
  ];

  // Euclid-style decomposition target inside hypotenuse square:
  // Split the c-square by the foot of the altitude from A onto BC.
  // Foot H on BC: projection. With A=origin, B=(b,0), C=(0,a):
  //   BC vector = C - B = (-b, a), |BC|=c
  //   AH along BC from B: t = (A - B)·(C - B) / c² = (-b,0)·(-b,a)/c² = b²/c²
  // H = B + t*(C-B) = (b - b³/c², a*b²/c²)
  const t = (b * b) / (c * c);
  const H = { x: B.x + t * (-b), y: B.y + t * a };

  // Inside the c-square, the segment perpendicular to BC at H going outward
  // splits c-square into two rectangles of widths (along BC) BH and HC, both with depth c.
  // BH length = |B - H| = sqrt((b³/c²)² + (a*b²/c²)²) = b²/c
  // HC length = a²/c
  // Outward point H' = H + n*c
  const Hp = { x: H.x + nx * c, y: H.y + ny * c };

  // Sub-quad on B side (corresponds to b² square):
  const bRect = [
    { x: B.x, y: B.y },
    { x: H.x, y: H.y },
    { x: Hp.x, y: Hp.y },
    { x: B.x + nx * c, y: B.y + ny * c },
  ];
  // Sub-quad on C side (corresponds to a² square):
  const aRect = [
    { x: H.x, y: H.y },
    { x: C.x, y: C.y },
    { x: C.x + nx * c, y: C.y + ny * c },
    { x: Hp.x, y: Hp.y },
  ];

  return { a, b, c, A, B, C, sqA, sqB, sqC, aRect, bRect, H, Hp, n: { x: nx, y: ny } };
}

function computeView(geo) {
  // Bounding box of the entire scene (triangle + 3 squares)
  const allPoints = [
    ...geo.sqA, ...geo.sqB, ...geo.sqC,
    geo.A, geo.B, geo.C,
  ];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of allPoints) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max((maxX - minX), (maxY - minY)) * 0.08;
  return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
}

function makeProjection(view, w, h) {
  const vw = view.maxX - view.minX;
  const vh = view.maxY - view.minY;
  const scale = Math.min(w / vw, h / vh);
  const offsetX = (w - vw * scale) / 2 - view.minX * scale;
  const offsetY = (h + vh * scale) / 2 + view.minY * scale; // y flipped
  return {
    scale,
    project(p) {
      return { x: p.x * scale + offsetX, y: -p.y * scale + offsetY };
    },
  };
}

function drawPolygon(proj, points, fill, stroke, lineWidth) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const q = proj.project(p);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 2;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

function polygonCenter(points) {
  let cx = 0, cy = 0;
  for (const p of points) { cx += p.x; cy += p.y; }
  return { x: cx / points.length, y: cy / points.length };
}

function drawAreaLabel(proj, points, text, color) {
  const c = polygonCenter(points);
  const q = proj.project(c);
  // Compute polygon size in screen units to scale font
  const a0 = proj.project(points[0]);
  const a1 = proj.project(points[1]);
  const sideLen = Math.hypot(a1.x - a0.x, a1.y - a0.y);
  const fontSize = Math.max(11, Math.min(28, sideLen * 0.28));
  ctx.fillStyle = color;
  ctx.font = `600 ${fontSize}px D2Coding, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, q.x, q.y);
}

function drawSideLabel(proj, p1, p2, label, color, offset) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len; // left-hand normal
  const off = offset || 0.18;
  const labelPos = { x: mx + nx * off, y: my + ny * off };
  const q = proj.project(labelPos);
  ctx.fillStyle = color;
  ctx.font = "600 14px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, q.x, q.y);
}

function drawRightAngleMark(proj, A, B, C, size) {
  // Mark at A, between rays A->B and A->C
  const sz = size || 0.22;
  const u1 = unit(B, A);
  const u2 = unit(C, A);
  const p1 = { x: A.x + u1.x * sz, y: A.y + u1.y * sz };
  const p2 = { x: A.x + u1.x * sz + u2.x * sz, y: A.y + u1.y * sz + u2.y * sz };
  const p3 = { x: A.x + u2.x * sz, y: A.y + u2.y * sz };
  ctx.beginPath();
  const q1 = proj.project(p1), q2 = proj.project(p2), q3 = proj.project(p3);
  ctx.moveTo(q1.x, q1.y);
  ctx.lineTo(q2.x, q2.y);
  ctx.lineTo(q3.x, q3.y);
  ctx.strokeStyle = COLOR.muted;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function unit(to, from) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

// Interpolate a polygon from src (4 points) to dst (4 points) at u in [0,1]
function lerpPoly(src, dst, u) {
  return src.map((p, i) => ({
    x: lerp(p.x, dst[i].x, u),
    y: lerp(p.y, dst[i].y, u),
  }));
}

function getStepInterp() {
  const total = STEPS.length;
  const s = anim.step;
  const u = easeInOut(Math.max(0, Math.min(1, anim.t)));
  // Returns flags indicating each shape's interpolation within hypotenuse-square
  // a-square animates during steps 1->2 (split & move)
  // b-square animates during steps 3->4
  let aProgress, bProgress;
  if (s < 1) { aProgress = -1; }
  else if (s === 1) { aProgress = 0; }
  else if (s === 2) { aProgress = u; }
  else { aProgress = 1; }

  if (s < 3) { bProgress = -1; }
  else if (s === 3) { bProgress = 0; }
  else if (s === 4) { bProgress = u; }
  else { bProgress = 1; }

  const showOriginalA = aProgress === -1;
  const showOriginalB = bProgress === -1;
  return { aProgress, bProgress, showOriginalA, showOriginalB, u };
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;

  const a = parseFloat(aSlider.value);
  const b = parseFloat(bSlider.value);
  const geo = geometry(a, b);
  const view = computeView(geo);
  const proj = makeProjection(view, w, h);

  // background
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, w, h);

  // c-square (always shown — hypotenuse square)
  drawPolygon(proj, geo.sqC, COLOR.cFill, COLOR.cStroke, 2);

  const step = getStepInterp();

  // a-square: original or animated into aRect
  if (step.showOriginalA) {
    drawPolygon(proj, geo.sqA, COLOR.aFill, COLOR.aStroke, 2);
  } else {
    // separation phase (step 1): lift slightly outward to indicate "detaching"
    let shown = geo.sqA;
    if (anim.step === 1) {
      // small outward shift to the left as a "detach" cue
      const shift = easeInOut(Math.min(1, anim.t)) * 0.18 * a;
      shown = geo.sqA.map((p) => ({ x: p.x - shift, y: p.y }));
    } else {
      // step 2..5: interpolate sqA -> aRect
      const u = step.aProgress;
      shown = lerpPoly(geo.sqA, geo.aRect, u);
    }
    drawPolygon(proj, shown, COLOR.aFill, COLOR.aStroke, 2);
  }

  // b-square: original or animated into bRect
  if (step.showOriginalB) {
    drawPolygon(proj, geo.sqB, COLOR.bFill, COLOR.bStroke, 2);
  } else {
    let shown = geo.sqB;
    if (anim.step === 3) {
      const shift = easeInOut(Math.min(1, anim.t)) * 0.18 * b;
      shown = geo.sqB.map((p) => ({ x: p.x, y: p.y - shift }));
    } else {
      const u = step.bProgress;
      shown = lerpPoly(geo.sqB, geo.bRect, u);
    }
    drawPolygon(proj, shown, COLOR.bFill, COLOR.bStroke, 2);
  }

  // Triangle (drawn over squares so it stays visible)
  drawPolygon(proj, [geo.A, geo.B, geo.C], COLOR.triFill, COLOR.curve, 2.5);
  drawRightAngleMark(proj, geo.A, geo.B, geo.C, Math.min(a, b) * 0.18);

  // Side labels
  drawSideLabel(proj, geo.A, geo.B, `b = ${fmtNum(b)}`, COLOR.muted, -0.28);
  drawSideLabel(proj, geo.C, geo.A, `a = ${fmtNum(a)}`, COLOR.muted, -0.28);
  drawSideLabel(proj, geo.B, geo.C, `c = ${fmtNum(geo.c)}`, COLOR.muted, 0.28);

  // Area labels (only when squares are in their original position to avoid clutter)
  if (step.showOriginalA) {
    drawAreaLabel(proj, geo.sqA, `a² = ${fmtNum(a * a)}`, COLOR.curve);
  }
  if (step.showOriginalB) {
    drawAreaLabel(proj, geo.sqB, `b² = ${fmtNum(b * b)}`, COLOR.curve);
  }
  drawAreaLabel(proj, geo.sqC, `c² = ${fmtNum(geo.c * geo.c)}`, COLOR.cStroke);

  // Update right-side numbers
  aSqEl.textContent = fmtNum(a * a);
  bSqEl.textContent = fmtNum(b * b);
  cSqEl.textContent = fmtNum(geo.c * geo.c);
  aSqCard.textContent = fmtNum(a * a);
  bSqCard.textContent = fmtNum(b * b);
  cSqCard.textContent = fmtNum(geo.c * geo.c);
  aVal.textContent = fmtNum(a);
  bVal.textContent = fmtNum(b);
}

function updateStepDisplay() {
  const s = STEPS[anim.step];
  stepDisplay.innerHTML = `<strong>${s.label}</strong> · ${s.desc}`;
}

function tick(now) {
  if (!anim.playing) return;
  const elapsed = now - anim.startedAt;
  anim.t = Math.min(1, elapsed / STEP_DURATION);
  render();
  if (anim.t >= 1) {
    if (anim.step < STEPS.length - 1) {
      anim.step++;
      anim.t = 0;
      anim.startedAt = now;
      updateStepDisplay();
      anim.rafId = requestAnimationFrame(tick);
    } else {
      // 5단계 도달
      const autoLoop = document.getElementById("autoLoop");
      if (autoLoop && autoLoop.checked) {
        // 1초 후 처음부터 다시 — anim.playing이 유지된 경우에만
        const expectedRaf = anim.rafId;
        setTimeout(() => {
          if (!anim.playing) return; // 사용자가 멈춘 경우
          anim.step = 0;
          anim.t = 0;
          anim.startedAt = performance.now();
          updateStepDisplay();
          anim.rafId = requestAnimationFrame(tick);
        }, 1000);
        // 루프 대기 중에는 더 이상 tick 호출하지 않음 (마지막 프레임 유지)
      } else {
        anim.playing = false;
        playBtn.textContent = "▶ 다시 재생";
        updateStepDisplay();
      }
    }
  } else {
    anim.rafId = requestAnimationFrame(tick);
  }
}

function play() {
  if (anim.step >= STEPS.length - 1 && anim.t >= 1) {
    // restart
    anim.step = 0;
    anim.t = 0;
  }
  anim.playing = true;
  anim.startedAt = performance.now() - anim.t * STEP_DURATION;
  playBtn.textContent = "‖ 일시정지";
  if (pauseBtn) pauseBtn.disabled = false;
  updateStepDisplay();
  anim.rafId = requestAnimationFrame(tick);
}

function pause() {
  anim.playing = false;
  if (anim.rafId) cancelAnimationFrame(anim.rafId);
  playBtn.textContent = "▶ 이어서 재생";
  if (pauseBtn) pauseBtn.disabled = true;
}

function togglePlayPause() {
  if (anim.playing) pause();
  else play();
}

function resetAnim() {
  anim.playing = false;
  if (anim.rafId) cancelAnimationFrame(anim.rafId);
  anim.step = 0;
  anim.t = 0;
  playBtn.textContent = "▶ 재생";
  if (pauseBtn) pauseBtn.disabled = true;
  updateStepDisplay();
  render();
}

// play/pause 단일 버튼 토글
playBtn.addEventListener("click", togglePlayPause);
if (pauseBtn) pauseBtn.addEventListener("click", pause);
resetBtn.addEventListener("click", resetAnim);

// 프리셋
const presetIso = document.getElementById("presetIso");
const preset345 = document.getElementById("preset345");
const preset512 = document.getElementById("preset512");
function applyPreset(a, b) {
  aSlider.value = a;
  bSlider.value = b;
  resetAnim();
  saveState();
}
if (presetIso) presetIso.addEventListener("click", () => applyPreset(4, 4));
if (preset345) preset345.addEventListener("click", () => applyPreset(3, 4));
if (preset512) preset512.addEventListener("click", () => applyPreset(5, 12));

[aSlider, bSlider].forEach((el) => {
  el.addEventListener("input", () => {
    render();
    saveState();
  });
});

window.addEventListener("resize", render);

window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === "Space") {
    e.preventDefault();
    togglePlayPause();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAnim();
  }
});

async function saveState() {
  await window.tame.storage.set("ab", {
    a: parseFloat(aSlider.value),
    b: parseFloat(bSlider.value),
  });
}

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  const saved = await window.tame.storage.get("ab");
  if (saved && typeof saved === "object") {
    if (typeof saved.a === "number") aSlider.value = saved.a;
    if (typeof saved.b === "number") bSlider.value = saved.b;
  }
  render();
  updateStepDisplay();
});

render();
updateStepDisplay();
