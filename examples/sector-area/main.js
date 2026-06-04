// 부채꼴의 호와 넓이 — Tier 1 .eduapp
// 중1 평면도형 / 원과 부채꼴
// ℓ = 2πr · θ/360 = rθ(rad)   S = πr² · θ/360 = (1/2)r²θ = (1/2)rℓ

const COLORS = {
  bg: "#F5EFE0",
  surface: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const rSlider = document.getElementById("r");
const thetaSlider = document.getElementById("theta");
const rVal = document.getElementById("rVal");
const thetaVal = document.getElementById("thetaVal");
const thetaDesc = document.getElementById("thetaDesc");
const unitSeg = document.getElementById("unitSeg");
const jumps = document.getElementById("jumps");
const unrollBtn = document.getElementById("unrollBtn");
const rectBtn = document.getElementById("rectBtn");
const resetBtn = document.getElementById("resetBtn");
const formulaMain = document.getElementById("formula-main");

const sArc = document.getElementById("sArc");
const sArea = document.getElementById("sArea");
const sRatio = document.getElementById("sRatio");
const sRad = document.getElementById("sRad");

const DEFAULTS = { r: 5, theta: 90, unit: "deg" };

const state = {
  r: 5,
  theta: 90, // 항상 도(°) 단위로 보관
  unit: "deg",
  unrollT: 0,   // 0 → 호 그대로, 1 → 직선으로 완전히 펼침
  rectT: 0,     // 0 → 부채꼴, 1 → 직사각형
  unrollDir: 0, // 0 정지, 1 펼치기, -1 되감기
  rectDir: 0,
};

let cw = 0, ch = 0;
let dirty = true;
function markDirty() { dirty = true; }

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width;
  ch = rect.height;
}

function fmt(n, d = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(d).replace(/\.?0+$/, (m) => (m.startsWith(".") ? "" : m));
}

// 부드러운 애니메이션 곡선
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

// ----- 그리기 ------------------------------------------------------------
function drawScene() {
  // 배경
  ctx.fillStyle = COLORS.surface;
  ctx.fillRect(0, 0, cw, ch);

  const r = state.r;
  const thetaDeg = state.theta;
  const thetaRad = (thetaDeg * Math.PI) / 180;

  // 부채꼴 → 직사각형 변환이 진행 중이거나 완료면 그쪽 모드
  const rectE = easeInOut(state.rectT);
  const unrollE = easeInOut(state.unrollT);

  if (rectE > 0.001) {
    drawRectMode(r, thetaRad, rectE);
  } else {
    drawSectorMode(r, thetaRad, unrollE);
  }
}

function drawSectorMode(r, thetaRad, unrollE) {
  // 화면 중심 (호 펼치기 시 약간 위로 올림)
  const cx = cw / 2;
  const cy = ch / 2 + (unrollE > 0 ? -ch * 0.06 : 0);

  // 표시할 r은 화면 픽셀로 환산
  // r 값에 따라 부채꼴 크기가 바뀌도록 (학습 직관: r 커지면 부채꼴도 커짐)
  const rPx = Math.max(20, Math.min(cw, ch) * 0.32 * (r / 5));

  // 좌표 라벨 도움
  ctx.font = "12px D2Coding, monospace";

  // θ ≈ 360° 풀원 전용 분기: 반지름 겹침/호=원전체 처리
  const isFullCircle = thetaRad >= Math.PI * 2 - 1e-3;

  // 1) 원 전체 (얇게) — 풀원일 때는 점선 안 그림 (실선 원 자체가 호)
  if (!isFullCircle) {
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2) 부채꼴 음영
  if (isFullCircle) {
    // 풀원: 원 전체 채움
    ctx.fillStyle = "rgba(212, 163, 92, 0.55)";
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fill();
  } else if (thetaRad > 0.0001) {
    ctx.fillStyle = "rgba(212, 163, 92, 0.55)";
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rPx, 0, -thetaRad, true);
    ctx.closePath();
    ctx.fill();
  }

  // 3) 반지름 라인 — 풀원일 때는 단 하나만 (겹치는 두 개 그리지 않음)
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + rPx, cy);
  if (!isFullCircle) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + rPx * Math.cos(thetaRad), cy - rPx * Math.sin(thetaRad));
  }
  ctx.stroke();

  // 4) 호 — 풀원이면 원 전체 굵게, 아니면 일반 호
  if (isFullCircle) {
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    drawArcOrUnroll(cx, cy, rPx, thetaRad, unrollE);
  }

  // 5) 중심각 호 표시 (작은 곡선) + θ 라벨
  if (thetaRad > 0.001) {
    const arcR = rPx * 0.22;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, arcR, 0, -thetaRad, true);
    ctx.stroke();

    const labelAng = -thetaRad / 2;
    const labelR = arcR + 16;
    ctx.fillStyle = COLORS.accent;
    ctx.font = "bold 13px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const angText = state.unit === "deg"
      ? `${fmt(state.theta, 0)}°`
      : `${fmt((state.theta * Math.PI) / 180, 3)}`;
    ctx.fillText("θ = " + angText,
      cx + Math.cos(labelAng) * labelR,
      cy + Math.sin(labelAng) * labelR);
  }

  // 6) 반지름 라벨 r
  ctx.fillStyle = COLORS.curve;
  ctx.font = "12.5px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`r = ${fmt(state.r, 1)}`, cx + rPx / 2, cy - 6);

  // 7) 중심점 O
  ctx.fillStyle = COLORS.curve;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = "11.5px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("O", cx - 6, cy + 4);

  // 8) 호 끝점 라벨 A, B
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("A", cx + rPx + 8, cy);
  if (thetaRad > 0.05) {
    const bx = cx + rPx * Math.cos(thetaRad);
    const by = cy - rPx * Math.sin(thetaRad);
    ctx.textAlign = Math.cos(thetaRad) >= 0 ? "left" : "right";
    ctx.textBaseline = Math.sin(thetaRad) >= 0 ? "bottom" : "top";
    ctx.fillText("B",
      bx + (Math.cos(thetaRad) >= 0 ? 8 : -8),
      by + (Math.sin(thetaRad) >= 0 ? -6 : 8));
  }

  // 9) 호 펼치기 시: 직선 띠 (호 길이) 아래쪽에 표시
  if (unrollE > 0.001) {
    drawUnrolledStrip(cx, cy, rPx, thetaRad, unrollE);
  }
}

// 호의 일부 또는 전체를 그리는데, unrollE에 따라 끝부분이 직선으로 펼쳐진다.
// 단순 시각화를 위해 호는 항상 두껍게 그리고, unrollE가 양수이면
// 별도의 "펼친 직선 띠"를 추가로 표시한다(아래 함수에서 처리).
function drawArcOrUnroll(cx, cy, rPx, thetaRad, _unrollE) {
  // 두꺼운 호 (테라코타)
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, -thetaRad, true);
  ctx.stroke();
  ctx.lineCap = "butt";
}

function drawUnrolledStrip(cx, cy, rPx, thetaRad, e) {
  // 화면 아래쪽에 호 길이를 직선으로 펼쳐서 표시
  // 길이는 rPx * theta (라디안). 화면 폭을 넘으면 스케일 다운
  const arcLenPx = rPx * thetaRad;
  const yBase = cy + rPx + 60;
  const maxW = cw - 80;
  const scale = arcLenPx > maxW ? maxW / arcLenPx : 1;
  const drawLen = arcLenPx * scale;
  const x0 = cx - drawLen / 2;

  // 펼치는 길이 (애니메이션)
  const curLen = drawLen * e;

  // 가이드 받침선
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 - 6, yBase);
  ctx.lineTo(x0 + drawLen + 6, yBase);
  ctx.stroke();

  // 펼친 호 직선 (테라코타)
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, yBase);
  ctx.lineTo(x0 + curLen, yBase);
  ctx.stroke();
  ctx.lineCap = "butt";

  // 양 끝 마커
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(x0, yBase, 3.5, 0, Math.PI * 2);
  ctx.arc(x0 + curLen, yBase, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 길이 라벨
  ctx.fillStyle = COLORS.ink;
  ctx.font = "bold 13px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const arcLenReal = state.r * thetaRad;
  ctx.fillText(`ℓ = rθ = ${fmt(arcLenReal, 2)}`, x0 + drawLen / 2, yBase + 8);

  // 안내 캡션
  if (e > 0.6) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11.5px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("호를 직선으로 펼친 길이 = 호의 길이 ℓ",
      x0 + drawLen / 2, yBase + 26);
  }
}

// 부채꼴 → 직사각형 변환 시각.
// 이상화된 모식: 반지름 r × 호길이 ℓ 의 절반(=½ℓ)을 가로로, r을 세로로 한 직사각형
// (실제 무한 분할 후 재배치는 시각만 핵심: 두 변이 r과 ½ℓ)
function drawRectMode(r, thetaRad, e) {
  const rPx = Math.max(20, Math.min(cw, ch) * 0.32 * (r / 5));
  const arcLenPx = rPx * thetaRad;

  const cx = cw / 2;
  const cy = ch / 2;

  // 1) 부채꼴 잔상 (왼쪽 위로 이동) — e가 작을 때만 보임
  if (e < 0.95) {
    const fadeAlpha = (1 - e);
    const sx = cx - cw * 0.18;
    const sy = cy - ch * 0.05;
    ctx.save();
    ctx.globalAlpha = 0.35 * fadeAlpha;
    ctx.fillStyle = "rgba(212, 163, 92, 0.6)";
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, rPx * 0.85, 0, -thetaRad, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2) 분할 조각들 → 재배치 (간단한 모식: n=12)
  const n = 12;
  const segAngle = thetaRad / n;
  // 직사각형 목표 크기
  const rectW = Math.min(cw * 0.55, arcLenPx); // 절반 호 길이가 가로이지만,
  // 시각 단순화를 위해 전체 호 길이의 너비로 펼친 뒤 절반 표시
  // 더 의도된 표준 시각: 가로 = ½ ℓ, 세로 = r
  const targetW = (arcLenPx / 2);
  const targetH = rPx;

  // 직사각형의 위치 (화면 우/하단)
  const rectX = cx + cw * 0.05 - targetW / 2;
  const rectY = cy + 30;

  // 조각들의 출발 (부채꼴 중심)
  const sx = cx - cw * 0.18;
  const sy = cy - ch * 0.05;

  // 각 조각: 시작에서는 부채꼴 모양 (얇은 삼각형 근사), 끝에서는 직사각형 위에 폭 targetW/n, 높이 r
  const stripW = targetW / n;
  for (let i = 0; i < n; i++) {
    // 짝수 조각은 위쪽으로, 홀수 조각은 아래쪽으로 끼워 맞춰서 직사각형이 됨
    const flip = (i % 2 === 1);
    // 출발 각도 (조각 i 의 중앙)
    const a0 = -segAngle * i;
    const a1 = -segAngle * (i + 1);
    // 시작 도형: 부채꼴 조각
    // 끝 도형: 직사각형 한 칸
    // 보간

    const sxA = sx, syA = sy;
    const sxB = sx + rPx * 0.85 * Math.cos(a0);
    const syB = sy + rPx * 0.85 * Math.sin(a0);
    const sxC = sx + rPx * 0.85 * Math.cos(a1);
    const syC = sy + rPx * 0.85 * Math.sin(a1);

    // 끝 모양 (직사각형 칸): 4점
    const ex0 = rectX + i * stripW;
    const ey0 = flip ? rectY : rectY;
    const ex1 = ex0 + stripW;
    const ey1 = ey0 + targetH;
    // 사각형의 4점 (반시계)
    let pts = [
      [ex0, ey0],
      [ex1, ey0],
      [ex1, ey1],
      [ex0, ey1],
    ];
    if (flip) {
      // 거꾸로 끼워 맞춰 보이도록 살짝 색만 다르게 (모식)
    }

    // 시작 도형은 삼각형 근사 (점 3개) — 4번째는 중심점 반복
    let starts = [
      [sxA, syA],
      [sxB, syB],
      [sxC, syC],
      [sxA, syA],
    ];

    ctx.fillStyle = (i % 2 === 0)
      ? "rgba(212, 163, 92, 0.85)"  // highlight
      : "rgba(199, 93, 44, 0.55)";   // accent (소프트)
    ctx.strokeStyle = COLORS.curve;
    ctx.lineWidth = 0.8;

    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const ix = starts[k][0] + (pts[k][0] - starts[k][0]) * e;
      const iy = starts[k][1] + (pts[k][1] - starts[k][1]) * e;
      if (k === 0) ctx.moveTo(ix, iy); else ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3) 직사각형 외곽선 (e ≈ 1 일 때 강조)
  if (e > 0.85) {
    const a = (e - 0.85) / 0.15;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rectX, rectY, targetW, targetH);

    // 변 라벨
    ctx.fillStyle = COLORS.ink;
    ctx.font = "bold 13px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const arcLenReal = state.r * thetaRad;
    ctx.fillText(`½ℓ = ${fmt(arcLenReal / 2, 2)}`,
      rectX + targetW / 2, rectY + targetH + 8);

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`r = ${fmt(state.r, 1)}`, rectX - 6, rectY + targetH / 2);

    // 넓이 강조 식
    ctx.fillStyle = COLORS.accent;
    ctx.font = "bold 14px D2Coding, monospace";
    ctx.textAlign = "center";
    const areaReal = 0.5 * state.r * arcLenReal;
    ctx.fillText(`S = ½ · r · ℓ = ${fmt(areaReal, 2)}`,
      rectX + targetW / 2, rectY - 18);
    ctx.restore();
  }
}

// ----- 값 갱신 -----------------------------------------------------------
function updateUI() {
  const r = state.r;
  const thetaDeg = state.theta;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const arc = r * thetaRad;
  const area = 0.5 * r * r * thetaRad;
  const ratio = thetaDeg / 360;

  rVal.textContent = fmt(r, 1);
  thetaVal.textContent = state.unit === "deg"
    ? `${fmt(thetaDeg, 0)}°`
    : `${fmt(thetaRad, 4)} rad`;
  thetaDesc.textContent = state.unit === "deg" ? "중심각 (도)" : "중심각 (라디안)";

  sArc.textContent = fmt(arc, 2);
  sArea.textContent = fmt(area, 2);
  sRatio.textContent = fmt(ratio, 3);
  sRad.textContent = fmt(thetaRad, 4);

  // 각 단위 토글에 따라 슬라이더 라벨도 변경 (실제 값은 항상 도)
  unitSeg.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.unit === state.unit);
  });
}

// ----- KaTeX -------------------------------------------------------------
let katexReady = false;
function whenKatex(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) {
      katexReady = true;
      clearInterval(t);
      cb();
    }
  }, 30);
}

function renderStaticFormulas() {
  if (!katexReady) return;
  const tex = (s, id, opts) => {
    const el = document.getElementById(id);
    if (el) katex.render(s, el, Object.assign({ throwOnError: false }, opts || {}));
  };
  tex("\\ell = 2\\pi r \\cdot \\dfrac{\\theta}{360^\\circ}", "f-arc-deg");
  tex("\\ell = r\\theta \\quad (\\theta\\text{는 라디안})", "f-arc-rad");
  tex("S = \\pi r^2 \\cdot \\dfrac{\\theta}{360^\\circ}", "f-area-deg");
  tex("S = \\dfrac{1}{2} r^2 \\theta \\quad (\\theta\\text{는 라디안})", "f-area-rad");
  tex("S = \\dfrac{1}{2}\\, r\\, \\ell", "f-area-arc");
  tex("\\theta_{\\mathrm{rad}} = \\theta_{\\mathrm{deg}} \\cdot \\dfrac{\\pi}{180}", "f-deg2rad");
}

function renderHeaderFormula() {
  if (!katexReady) return;
  const r = state.r;
  const thetaDeg = state.theta;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const arc = r * thetaRad;
  const area = 0.5 * r * r * thetaRad;

  // 인라인: 현재 값을 대입한 식
  let body;
  if (state.unit === "deg") {
    body = `r=${fmt(r, 1)},\\ \\theta=${fmt(thetaDeg, 0)}^\\circ \\;\\Rightarrow\\; \\ell=${fmt(arc, 2)},\\ S=${fmt(area, 2)}`;
  } else {
    body = `r=${fmt(r, 1)},\\ \\theta=${fmt(thetaRad, 3)}\\;\\mathrm{rad} \\;\\Rightarrow\\; \\ell=${fmt(arc, 2)},\\ S=${fmt(area, 2)}`;
  }
  katex.render(body, formulaMain, { throwOnError: false });
}

// ----- 렌더 루프 ---------------------------------------------------------
function step(dt) {
  let changed = false;
  // unroll 애니메이션 (호 펼치기)
  if (state.unrollDir !== 0) {
    state.unrollT += state.unrollDir * dt * 1.4;
    if (state.unrollT >= 1) { state.unrollT = 1; state.unrollDir = 0; unrollBtn.classList.add("active"); }
    if (state.unrollT <= 0) { state.unrollT = 0; state.unrollDir = 0; unrollBtn.classList.remove("active"); }
    changed = true;
  }
  // rect 애니메이션
  if (state.rectDir !== 0) {
    state.rectT += state.rectDir * dt * 1.0;
    if (state.rectT >= 1) { state.rectT = 1; state.rectDir = 0; rectBtn.classList.add("active"); }
    if (state.rectT <= 0) { state.rectT = 0; state.rectDir = 0; rectBtn.classList.remove("active"); }
    changed = true;
  }
  return changed;
}

let lastTs = 0;
function loop(ts) {
  const dt = lastTs === 0 ? 0 : (ts - lastTs) / 1000;
  lastTs = ts;
  const changed = step(Math.min(dt, 0.05));
  if (changed || dirty) {
    fitCanvas();
    drawScene();
    updateUI();
    renderHeaderFormula();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === 보강(P1): 슬라이더 즉시 동기 redraw ===
function forceRedrawNow() {
  try {
    if (typeof fitCanvas === 'function') fitCanvas();
    if (typeof drawScene === 'function') drawScene();
    if (typeof updateUI === 'function') updateUI();
    if (typeof renderHeaderFormula === 'function') renderHeaderFormula();
    dirty = false;
  } catch (_) {}
}

requestAnimationFrame(loop);

// ----- 이벤트 ------------------------------------------------------------
rSlider.addEventListener("input", () => {
  state.r = parseFloat(rSlider.value);
  markDirty();
  forceRedrawNow();
  saveStateDebounced();
});

thetaSlider.addEventListener("input", () => {
  state.theta = parseFloat(thetaSlider.value);
  markDirty();
  forceRedrawNow();
  saveStateDebounced();
});

unitSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.unit = btn.dataset.unit;
  markDirty();
  saveStateDebounced();
});

jumps.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.theta = parseFloat(btn.dataset.deg);
  thetaSlider.value = state.theta;
  markDirty();
  saveStateDebounced();
});

unrollBtn.addEventListener("click", () => {
  // 토글: 펼쳐있으면 되감기, 접혀있으면 펼치기
  if (state.unrollT >= 0.999) state.unrollDir = -1;
  else state.unrollDir = 1;
  // 상호 배제: 직사각형 변환 강제 0
  state.rectT = 0;
  state.rectDir = 0;
  rectBtn.classList.remove("active");
});

rectBtn.addEventListener("click", () => {
  if (state.rectT >= 0.999) state.rectDir = -1;
  else state.rectDir = 1;
  // 상호 배제: 호 펼치기 강제 0
  state.unrollT = 0;
  state.unrollDir = 0;
  unrollBtn.classList.remove("active");
});

resetBtn.addEventListener("click", () => {
  resetAll();
});

function resetAll() {
  state.r = DEFAULTS.r;
  state.theta = DEFAULTS.theta;
  state.unit = DEFAULTS.unit;
  state.unrollT = 0;
  state.rectT = 0;
  state.unrollDir = 0;
  state.rectDir = 0;
  rSlider.value = DEFAULTS.r;
  thetaSlider.value = DEFAULTS.theta;
  unrollBtn.classList.remove("active");
  rectBtn.classList.remove("active");
  markDirty();
  saveStateDebounced();
}

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    state.theta = Math.max(parseFloat(thetaSlider.min), state.theta - step);
    thetaSlider.value = state.theta;
    markDirty();
    saveStateDebounced();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    state.theta = Math.min(parseFloat(thetaSlider.max), state.theta + step);
    thetaSlider.value = state.theta;
    markDirty();
    saveStateDebounced();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    state.r = Math.min(parseFloat(rSlider.max), state.r + 0.5);
    rSlider.value = state.r;
    markDirty();
    saveStateDebounced();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    state.r = Math.max(parseFloat(rSlider.min), state.r - 0.5);
    rSlider.value = state.r;
    markDirty();
    saveStateDebounced();
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    unrollBtn.click();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAll();
  }
});

window.addEventListener("resize", markDirty);

// ----- 영속 -------------------------------------------------------------
let saveTimer = null;
function saveStateDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!window.tame || !window.tame.storage) return;
    try {
      await window.tame.storage.set("state", {
        r: state.r,
        theta: state.theta,
        unit: state.unit,
      });
    } catch (_) {}
  }, 200);
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.r === "number") { state.r = s.r; rSlider.value = s.r; }
      if (typeof s.theta === "number") { state.theta = s.theta; thetaSlider.value = s.theta; }
      if (s.unit === "deg" || s.unit === "rad") state.unit = s.unit;
    }
  } catch (_) {}
}

if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') {
  try {
    window.tame.events.on("activate", async () => {
      try { if (window.tame && window.tame.log && window.tame.log.info && window.tame.app) window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
      try { await loadState(); } catch (_) {}
      markDirty();
    });
  } catch (_) {}
}

// 부트
whenKatex(() => {
  renderStaticFormulas();
  renderHeaderFormula();
  markDirty();
});

(async () => {
  await loadState();
  markDirty();
})();

// === ResizeObserver for canvas wrapper ===
(function () {
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(() => { try { markDirty(); } catch (_) {} });
      const cv = document.querySelector('canvas');
      if (cv && cv.parentElement) ro.observe(cv.parentElement);
      const stage = document.getElementById('stage') || document.querySelector('.ea-stage');
      if (stage) ro.observe(stage);
    } catch (_) {}
  }
})();
