// 평균값 정리·롤의 정리 — Tier 1 .eduapp
// 미적분Ⅰ / 미분 / 평균값 정리
// MVT: f가 [a,b]에서 연속, (a,b)에서 미분가능이면, f'(c) = (f(b)-f(a))/(b-a) 인 c가 (a,b)에 존재
// Rolle: 추가로 f(a)=f(b)이면, f'(c)=0인 c가 존재

// 베이지/크림 팔레트 (다른 앱들과 일관성)
const COLORS = {
  bg: "#FFFCF5",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#6B4F2E",
  accent: "#C75D2C",
  grid: "rgba(184,154,111,0.20)",
  axis: "#6B4F2E",
  curve: "#4A6FA5",
  secant: "#A57F4C",
  tangent: "#C75D2C",
  cExplore: "#B14E22",
};

const PRESETS = {
  cubic:   { label: "x³ − 3x",         f: (x)=> x*x*x - 3*x,                df: (x)=> 3*x*x - 3,                xMin: -3,  xMax: 3,   yMin: -6,  yMax: 6 },
  quad:    { label: "0.5x²",            f: (x)=> 0.5*x*x,                    df: (x)=> x,                        xMin: -3,  xMax: 3,   yMin: -1,  yMax: 5 },
  sine:    { label: "sin x",            f: (x)=> Math.sin(x),                df: (x)=> Math.cos(x),              xMin: -Math.PI*1.2, xMax: Math.PI*1.2, yMin: -1.5, yMax: 1.5 },
  exp:     { label: "eˣ − 2",           f: (x)=> Math.exp(x) - 2,            df: (x)=> Math.exp(x),              xMin: -2,  xMax: 2,   yMin: -2.5, yMax: 6 },
  quartic: { label: "0.1(x⁴−6x²)",      f: (x)=> 0.1*(x*x*x*x - 6*x*x),      df: (x)=> 0.1*(4*x*x*x - 12*x),     xMin: -3,  xMax: 3,   yMin: -1.2, yMax: 3 },
  bumpy:   { label: "x + sin(2x)",      f: (x)=> x + Math.sin(2*x),          df: (x)=> 1 + 2*Math.cos(2*x),      xMin: -3,  xMax: 3,   yMin: -4.5, yMax: 4.5 },
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const formulaEl = document.getElementById("formula");
const cardTitle = document.getElementById("cardTitle");

const presetGrid = document.getElementById("presetGrid");
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const tRolle = document.getElementById("tRolle");
const tSecant = document.getElementById("tSecant");
const tTangent = document.getElementById("tTangent");
const tAllC = document.getElementById("tAllC");
const resetBtn = document.getElementById("reset");
const sFa = document.getElementById("sFa");
const sFb = document.getElementById("sFb");
const sAvg = document.getElementById("sAvg");
const sFpc = document.getElementById("sFpc");
const sC = document.getElementById("sC");
const sCN = document.getElementById("sCN");

const state = {
  presetKey: "cubic",
  a: -2.0,
  b: 2.0,
  rolle: false,
  showSecant: true,
  showTangent: true,
  showAllC: false,
  // 탐구 모드: 사용자가 c를 드래그해서 시도
  exploreMode: false,
  exploreC: null,    // 사용자가 끌고 있는 c
  exploreFound: false, // 정답에 충분히 근접했는지
};

function fmt(x, p = 3) {
  if (!Number.isFinite(x)) return "—";
  return Number(x.toFixed(p)).toString();
}

function preset() { return PRESETS[state.presetKey]; }

function fEffective(x) {
  const p = preset();
  if (state.rolle) {
    // shift f vertically so that f(b)=f(a): subtract a linear (slope * (x - a))
    // simpler: subtract (f(b)-f(a))/(b-a) * (x - a)
    const num = p.f(state.b) - p.f(state.a);
    const den = state.b - state.a;
    const slope = den !== 0 ? num / den : 0;
    return p.f(x) - slope * (x - state.a);
  }
  return p.f(x);
}

function dfEffective(x) {
  const p = preset();
  if (state.rolle) {
    const num = p.f(state.b) - p.f(state.a);
    const den = state.b - state.a;
    const slope = den !== 0 ? num / den : 0;
    return p.df(x) - slope;
  }
  return p.df(x);
}

function sliderToX(v) {
  // slider range -50..50 -> map to xMin..xMax of preset
  const p = preset();
  const t = (parseInt(v, 10) + 50) / 100;
  return p.xMin + t * (p.xMax - p.xMin);
}
function xToSlider(x) {
  const p = preset();
  const t = (x - p.xMin) / (p.xMax - p.xMin);
  return Math.round(t * 100 - 50);
}

function fitCanvas(c) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(2, rect.width * dpr);
  c.height = Math.max(2, rect.height * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

// Find all c in (a,b) where f'(c) = m (the average slope) using sign-change of g(x) = f'(x) - m
function findAllC(m, a, b, samples = 600) {
  const cs = [];
  if (a >= b) return cs;
  let prev = dfEffective(a) - m;
  let prevX = a;
  for (let i = 1; i <= samples; i++) {
    const x = a + (i / samples) * (b - a);
    const cur = dfEffective(x) - m;
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur < 0) {
      // bisection
      let lo = prevX, hi = x;
      let lv = prev, hv = cur;
      for (let k = 0; k < 60; k++) {
        const mid = 0.5 * (lo + hi);
        const mv = dfEffective(mid) - m;
        if (lv * mv < 0) { hi = mid; hv = mv; } else { lo = mid; lv = mv; }
        if (Math.abs(hi - lo) < 1e-9) break;
      }
      cs.push(0.5 * (lo + hi));
    } else if (Math.abs(cur) < 1e-9) {
      cs.push(x);
    }
    prev = cur; prevX = x;
  }
  return cs;
}

function viewBox() {
  const p = preset();
  const padX = (p.xMax - p.xMin) * 0.06;
  const padY = (p.yMax - p.yMin) * 0.10;
  return {
    xMin: p.xMin - padX, xMax: p.xMax + padX,
    yMin: p.yMin - padY, yMax: p.yMax + padY,
  };
}

let lastView = null;

function render() {
  const { w, h } = fitCanvas(canvas);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  const v = viewBox();
  lastView = { ...v, w, h };

  const padL = 50, padR = 16, padT = 14, padB = 36;
  const gx = padL, gy = padT, gw = w - padL - padR, gh = h - padT - padB;

  const xAt = (x) => gx + ((x - v.xMin) / (v.xMax - v.xMin)) * gw;
  const yAt = (y) => gy + (1 - (y - v.yMin) / (v.yMax - v.yMin)) * gh;
  lastView.xAt = xAt; lastView.yAt = yAt;

  // grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const xx = gx + (i / 8) * gw;
    ctx.beginPath(); ctx.moveTo(xx, gy); ctx.lineTo(xx, gy + gh); ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const yy = gy + (i / 6) * gh;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
  }

  // axes (x=0, y=0)
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.4;
  if (0 >= v.xMin && 0 <= v.xMax) {
    const x0 = xAt(0);
    ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0, gy + gh); ctx.stroke();
  }
  if (0 >= v.yMin && 0 <= v.yMax) {
    const y0 = yAt(0);
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
  }
  // tick labels
  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 8; i++) {
    const xv = v.xMin + (i / 8) * (v.xMax - v.xMin);
    ctx.fillText(fmt(xv, 2), gx + (i / 8) * gw, gy + gh + 4);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 6; i++) {
    const yv = v.yMin + (i / 6) * (v.yMax - v.yMin);
    ctx.fillText(fmt(yv, 2), gx - 6, gy + (1 - i / 6) * gh);
  }

  // [a,b] 구간 강조 배경 (옅은 노랑) — 시각 깊이 증가
  const aClipX1 = xAt(state.a), aClipX2 = xAt(state.b);
  if (Number.isFinite(aClipX1) && Number.isFinite(aClipX2)) {
    const x1 = Math.min(aClipX1, aClipX2), x2 = Math.max(aClipX1, aClipX2);
    const intervalGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    intervalGrad.addColorStop(0, "rgba(252, 211, 77, 0.12)");
    intervalGrad.addColorStop(1, "rgba(252, 211, 77, 0.04)");
    ctx.fillStyle = intervalGrad;
    ctx.fillRect(x1, gy, x2 - x1, gh);
    // 구간 경계 세로선 (점선)
    ctx.strokeStyle = "rgba(180, 83, 9, 0.4)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, gy); ctx.lineTo(x1, gy + gh);
    ctx.moveTo(x2, gy); ctx.lineTo(x2, gy + gh);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // curve (베이지 팔레트 그라디언트)
  const curveGrad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
  curveGrad.addColorStop(0, "#4A6FA5");
  curveGrad.addColorStop(0.5, "#6B7E4E");
  curveGrad.addColorStop(1, "#A57F4C");
  ctx.strokeStyle = curveGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  let started = false;
  const samples = 400;
  for (let i = 0; i <= samples; i++) {
    const x = v.xMin + (i / samples) * (v.xMax - v.xMin);
    const y = fEffective(x);
    if (!Number.isFinite(y)) { started = false; continue; }
    const px = xAt(x), py = yAt(y);
    if (py < gy - 1000 || py > gy + gh + 1000) { started = false; continue; }
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const a = state.a, b = state.b;
  const fa = fEffective(a), fb = fEffective(b);
  const m = (fb - fa) / (b - a);

  // secant
  if (state.showSecant && Number.isFinite(fa) && Number.isFinite(fb)) {
    ctx.strokeStyle = COLORS.secant;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(xAt(a), yAt(fa));
    ctx.lineTo(xAt(b), yAt(fb));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // a, b points
  ctx.fillStyle = COLORS.primary;
  ctx.beginPath(); ctx.arc(xAt(a), yAt(fa), 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(xAt(b), yAt(fb), 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "white";
  ctx.font = "600 11px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("a", xAt(a), yAt(fa));
  ctx.fillText("b", xAt(b), yAt(fb));

  // find c's
  let cs = [];
  if (Number.isFinite(m)) cs = findAllC(m, Math.min(a, b), Math.max(a, b));
  const c = cs.length ? cs[0] : null;

  // 탐구 모드: 사용자가 끌고 있는 c (정답 c와 비교)
  if (state.exploreMode && state.exploreC !== null && c !== null) {
    const ec = state.exploreC;
    const efc = fEffective(ec);
    const eslope = dfEffective(ec);
    // 사용자가 끌고 있는 c에서 접선 (ux 색)
    const span = (v.xMax - v.xMin) * 0.30;
    const ex1 = ec - span, ex2 = ec + span;
    const ey1 = efc + eslope * (ex1 - ec);
    const ey2 = efc + eslope * (ex2 - ec);
    ctx.strokeStyle = COLORS.cExplore;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(xAt(ex1), yAt(ey1));
    ctx.lineTo(xAt(ex2), yAt(ey2));
    ctx.stroke();
    ctx.setLineDash([]);
    // 정답 비교 — 기울기 차이
    const slopeDiff = Math.abs(eslope - m);
    state.exploreFound = slopeDiff < 0.05;
    // 점
    ctx.fillStyle = state.exploreFound ? "#6B7E4E" : COLORS.cExplore;
    ctx.beginPath(); ctx.arc(xAt(ec), yAt(efc), 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#FFFCF5"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = "white";
    ctx.font = "700 11px Pretendard, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(state.exploreFound ? "✓" : "?", xAt(ec), yAt(efc));
  }

  // tangent at c
  if (state.showTangent && !state.exploreMode) {
    const drawAt = state.showAllC ? cs : (c !== null ? [c] : []);
    drawAt.forEach((cx, idx) => {
      const fc = fEffective(cx);
      // tangent line: y = fc + m*(x - cx)
      const span = (v.xMax - v.xMin) * 0.30;
      const x1 = cx - span, x2 = cx + span;
      const y1 = fc + m * (x1 - cx);
      const y2 = fc + m * (x2 - cx);
      ctx.strokeStyle = COLORS.tangent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(xAt(x1), yAt(y1));
      ctx.lineTo(xAt(x2), yAt(y2));
      ctx.stroke();
      // marker
      ctx.fillStyle = COLORS.tangent;
      ctx.beginPath(); ctx.arc(xAt(cx), yAt(fc), 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "white";
      ctx.font = "600 10px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(state.showAllC ? `c${idx+1}` : "c", xAt(cx), yAt(fc));
    });
  }

  // formula
  formulaEl.textContent = state.rolle
    ? `Rolle: $f'(c) = 0$  ($a=${fmt(a,2)}, b=${fmt(b,2)}$)`
    : `$f'(c) = \\dfrac{f(b) - f(a)}{b - a} = ${fmt(m,3)}$`;
  cardTitle.textContent = state.rolle
    ? `롤의 정리: $f(a)=f(b)$이면 $f'(c)=0$인 $c$가 $(a, b)$에 존재`
    : `평균값 정리: 할선과 평행한 접선이 $[a, b]$에 반드시 존재`;

  // stats
  sFa.textContent = fmt(fa, 3);
  sFb.textContent = fmt(fb, 3);
  sAvg.textContent = fmt(m, 3);
  sFpc.textContent = c !== null ? fmt(dfEffective(c), 3) : "—";
  sC.textContent = c !== null ? fmt(c, 3) : "—";
  sCN.textContent = String(cs.length);
  aVal.textContent = fmt(a, 2);
  bVal.textContent = fmt(b, 2);
}

// ---------- events ----------
presetGrid.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.presetKey = btn.dataset.key;
    // re-center a,b in new range
    const p = preset();
    state.a = p.xMin + (p.xMax - p.xMin) * 0.20;
    state.b = p.xMin + (p.xMax - p.xMin) * 0.80;
    aSlider.value = xToSlider(state.a);
    bSlider.value = xToSlider(state.b);
    render(); saveState();
  });
});

aSlider.addEventListener("input", () => {
  let na = sliderToX(aSlider.value);
  if (na >= state.b) { na = state.b - (preset().xMax - preset().xMin) * 0.05; aSlider.value = xToSlider(na); }
  state.a = na;
  render(); saveState();
});
bSlider.addEventListener("input", () => {
  let nb = sliderToX(bSlider.value);
  if (nb <= state.a) { nb = state.a + (preset().xMax - preset().xMin) * 0.05; bSlider.value = xToSlider(nb); }
  state.b = nb;
  render(); saveState();
});

tRolle.addEventListener("input", () => {
  state.rolle = tRolle.checked;
  // Rolle 모드 활성화 시 의미 안내
  if (state.rolle) {
    showRolleTooltip();
  } else {
    hideRolleTooltip();
  }
  render(); saveState();
});

function showRolleTooltip() {
  let tt = document.getElementById("rolleTooltip");
  if (!tt) {
    tt = document.createElement("div");
    tt.id = "rolleTooltip";
    tt.style.cssText = "position:absolute; right:16px; top:60px; background:rgba(255,252,245,0.95); border:1px solid var(--accent, #C75D2C); border-radius:6px; padding:8px 12px; max-width:300px; font-size:12px; line-height:1.5; box-shadow:0 2px 8px rgba(0,0,0,0.1); z-index:10;";
    document.body.appendChild(tt);
  }
  tt.innerHTML = `<strong style="color:#C75D2C;">롤의 정리 모드 ON</strong><br>곡선이 자동 변형되어 <strong>f(a) = f(b)</strong> 가 되도록 평행 이동합니다.<br>이때 평균값 정리의 특별한 경우로 <strong>f'(c) = 0</strong> 인 c가 존재합니다.`;
  tt.style.display = "block";
  setTimeout(() => { if (tt) tt.style.opacity = "0.6"; }, 5000);
}
function hideRolleTooltip() {
  const tt = document.getElementById("rolleTooltip");
  if (tt) tt.style.display = "none";
}
tSecant.addEventListener("input", () => { state.showSecant = tSecant.checked; render(); saveState(); });
tTangent.addEventListener("input", () => { state.showTangent = tTangent.checked; render(); saveState(); });
tAllC.addEventListener("input", () => { state.showAllC = tAllC.checked; render(); saveState(); });

const tExplore = document.getElementById("tExplore");
if (tExplore) {
  tExplore.addEventListener("input", () => {
    state.exploreMode = tExplore.checked;
    if (!state.exploreMode) {
      state.exploreC = null;
      state.exploreFound = false;
    }
    render();
    saveState();
  });
}

resetBtn.addEventListener("click", () => {
  state.presetKey = "cubic"; state.rolle = false;
  state.showSecant = true; state.showTangent = true; state.showAllC = false;
  state.a = -2.0; state.b = 2.0;
  presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("on", b.dataset.key === "cubic"));
  aSlider.value = xToSlider(state.a); bSlider.value = xToSlider(state.b);
  tRolle.checked = false; tSecant.checked = true; tTangent.checked = true; tAllC.checked = false;
  render(); saveState();
});

// drag a/b on canvas (또는 탐구 모드의 c)
let dragging = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!lastView) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;

  // 탐구 모드: 캔버스 클릭하면 그 위치를 c로 설정
  if (state.exploreMode) {
    const padL = 50, padR = 16;
    const gw = lastView.w - padL - padR;
    const xv = lastView.xMin + ((px - padL) / gw) * (lastView.xMax - lastView.xMin);
    const v = preset();
    state.exploreC = Math.max(state.a + 0.01, Math.min(state.b - 0.01, xv));
    dragging = "explore";
    canvas.setPointerCapture(e.pointerId);
    render();
    return;
  }

  const ax = lastView.xAt(state.a), ay = lastView.yAt(fEffective(state.a));
  const bx = lastView.xAt(state.b), by = lastView.yAt(fEffective(state.b));
  const dA = Math.hypot(px - ax, py - ay);
  const dB = Math.hypot(px - bx, py - by);
  if (Math.min(dA, dB) < 14) {
    dragging = dA < dB ? "a" : "b";
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging || !lastView) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const v = preset();
  const padL = 50, padR = 16;
  const gw = lastView.w - padL - padR;
  let xv = lastView.xMin + ((px - padL) / gw) * (lastView.xMax - lastView.xMin);
  const minGap = (v.xMax - v.xMin) * 0.05;
  if (dragging === "explore") {
    state.exploreC = Math.max(state.a + 0.005, Math.min(state.b - 0.005, xv));
    render();
    return;
  }
  if (dragging === "a") {
    xv = Math.max(v.xMin, Math.min(state.b - minGap, xv));
    state.a = xv;
    aSlider.value = xToSlider(xv);
  } else {
    xv = Math.max(state.a + minGap, Math.min(v.xMax, xv));
    state.b = xv;
    bSlider.value = xToSlider(xv);
  }
  render();
});
canvas.addEventListener("pointerup", (e) => {
  if (dragging) { try { canvas.releasePointerCapture(e.pointerId); } catch(_){} }
  dragging = null; saveState();
});
canvas.addEventListener("pointercancel", () => { dragging = null; });

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        presetKey: state.presetKey, a: state.a, b: state.b,
        rolle: state.rolle, showSecant: state.showSecant, showTangent: state.showTangent, showAllC: state.showAllC,
      });
    }
  } catch (_) {}
}
async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (PRESETS[s.presetKey]) {
          state.presetKey = s.presetKey;
          presetGrid.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("on", b.dataset.key === s.presetKey));
        }
        if (typeof s.a === "number") { state.a = s.a; aSlider.value = xToSlider(s.a); }
        if (typeof s.b === "number") { state.b = s.b; bSlider.value = xToSlider(s.b); }
        if (typeof s.rolle === "boolean") { state.rolle = s.rolle; tRolle.checked = s.rolle; }
        if (typeof s.showSecant === "boolean") { state.showSecant = s.showSecant; tSecant.checked = s.showSecant; }
        if (typeof s.showTangent === "boolean") { state.showTangent = s.showTangent; tTangent.checked = s.showTangent; }
        if (typeof s.showAllC === "boolean") { state.showAllC = s.showAllC; tAllC.checked = s.showAllC; }
      }
    }
  } catch (_) {}
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => render());
  }
  render();
})();
