// 삼각함수 그래프 — y = A sin(B(x−C)) + D · Tier 1 .eduapp
// Archetype D 모노 그리드. DPR + rAF + dirty 패턴.

const COLORS = {
  paper: "#FCF8EB",
  paper2: "#F3EBD2",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  grid: "rgba(45, 35, 23, 0.10)",
  gridStrong: "rgba(45, 35, 23, 0.20)",
  axis: "rgba(45, 35, 23, 0.55)",
  accent: "#B85A2C",
  accentSoft: "#D4A35C",
  base: "rgba(122, 106, 82, 0.55)",
  baseFill: "rgba(122, 106, 82, 0.10)",
  band: "rgba(184, 90, 44, 0.10)",
  bandEdge: "rgba(184, 90, 44, 0.45)",
  dline: "rgba(139, 90, 140, 0.85)",
  shift: "#6B7E4E",
  asym: "rgba(45, 35, 23, 0.30)",
};

const PI = Math.PI;
const TAU = 2 * PI;

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const sliderA = document.getElementById("A");
const sliderB = document.getElementById("B");
const sliderC = document.getElementById("C");
const sliderD = document.getElementById("D");
const vA = document.getElementById("vA");
const vB = document.getElementById("vB");
const vC = document.getElementById("vC");
const vD = document.getElementById("vD");

const slotA = document.getElementById("slotA");
const slotB = document.getElementById("slotB");
const slotC = document.getElementById("slotC");
const slotD = document.getElementById("slotD");

const fnSeg = document.getElementById("fnSeg");
const unitSeg = document.getElementById("unitSeg");
const jumps = document.getElementById("jumps");

const optBase = document.getElementById("optBase");
const optAmpBand = document.getElementById("optAmpBand");
const optD = document.getElementById("optD");
const optShift = document.getElementById("optShift");

const isolateBtn = document.getElementById("isolateBtn");
const resetBtn = document.getElementById("resetBtn");

const sFn = document.getElementById("sFn");
const sFnV = document.getElementById("sFnV");
const sT = document.getElementById("sT");
const sAmp = document.getElementById("sAmp");
const sD = document.getElementById("sD");
const sC = document.getElementById("sC");
const stageMeta = document.getElementById("stageMeta");

const fHeader = document.getElementById("fHeader");
const fNow = document.getElementById("fNow");
const fPeriod = document.getElementById("fPeriod");
const fIdent = document.getElementById("fIdent");
const fPeriodic = document.getElementById("fPeriodic");
const fTan = document.getElementById("fTan");
const fDeg2Rad = document.getElementById("fDeg2Rad");

const state = {
  A: 1,
  B: 1,
  C: 0,
  D: 0,
  fn: "sin",
  unit: "rad",
  optBase: true,
  optAmpBand: true,
  optD: true,
  optShift: true,
  isolate: false,
  active: "A",
};

// 보기 영역
const VIEW = { xMin: -2 * PI, xMax: 4 * PI, yMin: -4, yMax: 4 };

let dirty = true;
let katexReady = false;

function markDirty() { dirty = true; }

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function fmt(n, d = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(d);
}

function rad2deg(r) { return (r * 180) / PI; }

// 매개변수 함수
function evalFn(x) {
  const inner = state.B * (x - state.C);
  let base;
  if (state.fn === "sin") base = Math.sin(inner);
  else if (state.fn === "cos") base = Math.cos(inner);
  else base = Math.tan(inner);
  return state.A * base + state.D;
}

function evalBase(x) {
  if (state.fn === "sin") return Math.sin(x);
  if (state.fn === "cos") return Math.cos(x);
  return Math.tan(x);
}

// ---------- 캔버스 그리기 ----------
function render() {
  const { w, h } = fitCanvas();

  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, w, h);

  const padL = 56, padR = 16, padT = 20, padB = 36;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const { xMin, xMax, yMin, yMax } = VIEW;

  const toPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const toPy = (y) => padT + (1 - (y - yMin) / (yMax - yMin)) * plotH;

  // 플롯 박스
  ctx.fillStyle = "rgba(252, 248, 235, 0.6)";
  ctx.fillRect(padL, padT, plotW, plotH);

  // === 그리드 ===
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  // y 그리드 (1 단위)
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y++) {
    if (y === 0) continue;
    const py = toPy(y);
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + plotW, py);
  }
  // x 그리드 (π/2 간격)
  const stepX = PI / 2;
  const startK = Math.ceil(xMin / stepX);
  const endK = Math.floor(xMax / stepX);
  for (let k = startK; k <= endK; k++) {
    const x = k * stepX;
    if (Math.abs(x) < 1e-9) continue;
    const px = toPx(x);
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + plotH);
  }
  ctx.stroke();

  // === 진폭 영역 띠 ±|A| (D 평형선 기준) ===
  if (state.optAmpBand) {
    const ampTop = state.D + Math.abs(state.A);
    const ampBot = state.D - Math.abs(state.A);
    const yt = Math.max(yMin, Math.min(yMax, ampTop));
    const yb = Math.max(yMin, Math.min(yMax, ampBot));
    ctx.fillStyle = COLORS.band;
    ctx.fillRect(padL, toPy(yt), plotW, toPy(yb) - toPy(yt));
    ctx.strokeStyle = COLORS.bandEdge;
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, toPy(yt));
    ctx.lineTo(padL + plotW, toPy(yt));
    ctx.moveTo(padL, toPy(yb));
    ctx.lineTo(padL + plotW, toPy(yb));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // === D 평형선 ===
  if (state.optD && Math.abs(state.D) > 1e-9) {
    ctx.strokeStyle = COLORS.dline;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, toPy(state.D));
    ctx.lineTo(padL + plotW, toPy(state.D));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.dline;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`y = D = ${fmt(state.D, 2)}`, padL + plotW - 6, toPy(state.D) - 8);
  }

  // === tan 점근선 ===
  if (state.fn === "tan") {
    ctx.strokeStyle = COLORS.asym;
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    // 변형 함수의 점근선: B(x − C) = π/2 + nπ → x = C + (π/2 + nπ)/B
    const asymXs = [];
    if (Math.abs(state.B) > 1e-6) {
      const nMin = Math.floor(state.B * (xMin - state.C) / PI - 0.5) - 1;
      const nMax = Math.ceil(state.B * (xMax - state.C) / PI + 0.5) + 1;
      for (let n = nMin; n <= nMax; n++) {
        const x = state.C + (PI / 2 + n * PI) / state.B;
        if (x >= xMin && x <= xMax) {
          ctx.moveTo(toPx(x), padT);
          ctx.lineTo(toPx(x), padT + plotH);
          asymXs.push({ n, x });
        }
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 점근선 라벨: x = π/2 + nπ (B=1, C=0의 기본형). 변형 시 좌표값 함께 표기.
    ctx.fillStyle = COLORS.asym;
    ctx.font = "bold 10px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    // 너무 많으면 1~2개만 라벨링 (범위에서 가운데 위치)
    if (asymXs.length > 0) {
      const sample = asymXs.length <= 4
        ? asymXs
        : [asymXs[Math.floor(asymXs.length * 0.25)], asymXs[Math.floor(asymXs.length * 0.75)]];
      for (const it of sample) {
        const isUnit = (Math.abs(state.B - 1) < 1e-6 && Math.abs(state.C) < 1e-6);
        const lab = isUnit
          ? (it.n === 0 ? "x = π/2" : `x = π/2 ${it.n > 0 ? "+" : "−"} ${Math.abs(it.n)}π`)
          : `x ≈ ${it.x.toFixed(2)}`;
        ctx.fillText(lab, toPx(it.x), padT + 2);
      }
    }
  }

  // === 축 ===
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // x축 (y=0)
  if (yMin <= 0 && yMax >= 0) {
    ctx.moveTo(padL, toPy(0));
    ctx.lineTo(padL + plotW, toPy(0));
  }
  // y축 (x=0)
  if (xMin <= 0 && xMax >= 0) {
    ctx.moveTo(toPx(0), padT);
    ctx.lineTo(toPx(0), padT + plotH);
  }
  ctx.stroke();

  // 축 라벨
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let k = startK; k <= endK; k++) {
    const x = k * stepX;
    const px = toPx(x);
    let label;
    if (state.unit === "deg") {
      const deg = Math.round(rad2deg(x));
      label = `${deg}°`;
    } else {
      if (k === 0) label = "0";
      else if (k % 2 === 0) {
        const nPi = k / 2;
        if (nPi === 1) label = "π";
        else if (nPi === -1) label = "−π";
        else label = `${nPi}π`;
      } else {
        if (k === 1) label = "π/2";
        else if (k === -1) label = "−π/2";
        else label = `${k}π/2`;
      }
    }
    ctx.fillText(label, px, padT + plotH + 4);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y++) {
    if (y === 0) continue;
    ctx.fillText(`${y}`, padL - 6, toPy(y));
  }
  // 0 라벨
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("0", padL - 6, toPy(0) + 2);

  // === 기준 곡선 y = sin x (회색) ===
  if (state.optBase) {
    drawCurve((x) => evalBase(x), COLORS.base, 1.5, state.fn === "tan", true);
  }

  // === 위상 이동 화살표 ===
  if (state.optShift && Math.abs(state.C) > 1e-9) {
    drawShiftArrow(toPx, toPy, padT, plotH);
  }

  // === 변형 곡선 ===
  drawCurve((x) => evalFn(x), COLORS.accent, 2.4, state.fn === "tan", false);

  // 플롯 외곽
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, plotW, plotH);

  // 함수명 라벨 (좌상단)
  ctx.fillStyle = "rgba(252, 248, 235, 0.92)";
  ctx.fillRect(padL + 6, padT + 6, 200, 36);
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(padL + 6, padT + 6, 200, 36);
  ctx.fillStyle = COLORS.accent;
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`y = ${fmt(state.A, 2)} ${state.fn}(${fmt(state.B, 2)}(x − ${fmt(state.C, 2)}))`, padL + 12, padT + 12);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText(`     + ${fmt(state.D, 2)}`, padL + 12, padT + 26);

  // 캔버스 좌표 헬퍼 저장 (호출 후)
  function drawShiftArrow(toPx, toPy, padT, plotH) {
    const y0 = toPy(state.D);
    const xFrom = toPx(0);
    const xTo = toPx(state.C);
    if (Math.abs(xFrom - xTo) < 4) return;
    ctx.strokeStyle = COLORS.shift;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xFrom, y0 - 14);
    ctx.lineTo(xTo, y0 - 14);
    ctx.stroke();
    // arrow head
    const dir = xTo > xFrom ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(xTo, y0 - 14);
    ctx.lineTo(xTo - 6 * dir, y0 - 18);
    ctx.lineTo(xTo - 6 * dir, y0 - 10);
    ctx.closePath();
    ctx.fillStyle = COLORS.shift;
    ctx.fill();
    // 라벨
    ctx.fillStyle = COLORS.shift;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(`C = ${fmt(state.C, 3)}`, (xFrom + xTo) / 2, y0 - 18);
  }
}

function drawCurve(fn, color, lineW, isTan, isBase) {
  const { xMin, xMax, yMin, yMax } = VIEW;
  const padL = 56, padR = 16, padT = 20, padB = 36;
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const toPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const toPy = (y) => padT + (1 - (y - yMin) / (yMax - yMin)) * plotH;

  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, plotW, plotH);
  ctx.clip();

  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (isBase) {
    ctx.setLineDash([5, 4]);
  } else {
    ctx.setLineDash([]);
  }
  ctx.beginPath();

  const samples = Math.max(800, Math.floor(plotW * 3));
  let started = false;
  let prevY = null;
  for (let i = 0; i <= samples; i++) {
    const x = xMin + ((xMax - xMin) * i) / samples;
    const y = fn(x);
    if (!isFinite(y)) {
      started = false;
      prevY = null;
      continue;
    }
    if (isTan) {
      // 점근선 끊기: 부호 바뀌고 큰 점프
      if (prevY !== null && Math.sign(y) !== Math.sign(prevY) && Math.abs(y - prevY) > 6) {
        started = false;
      }
      if (Math.abs(y) > yMax + 4) {
        started = false;
        prevY = y;
        continue;
      }
    }
    const px = toPx(x);
    const py = toPy(y);
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
    prevY = y;
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ---------- KaTeX 갱신 ----------
function tryRender(el, expr, opts) {
  if (!katexReady || !window.katex) return;
  try {
    window.katex.render(expr, el, opts || {});
  } catch (_) {}
}

function renderFormulas() {
  // 헤더 블록 식
  tryRender(fHeader, "y = A\\sin(B(x - C)) + D", { displayMode: false });

  // 현재 대입 식
  const fn = state.fn;
  const Astr = fmt(state.A, 2);
  const Bstr = fmt(state.B, 2);
  const Cstr = fmt(state.C, 2);
  const Dstr = fmt(state.D, 2);
  tryRender(fNow,
    `y = ${Astr}\\,\\${fn}\\!\\bigl(${Bstr}(x - ${Cstr})\\bigr) + ${Dstr}`,
    {});

  // 주기 T (현재 B 대입) — B<0이어도 |B| 사용
  const Babs = Math.abs(state.B);
  const BabsStr = fmt(Babs, 2);
  if (state.fn === "tan") {
    const Ttan = PI / Babs;
    tryRender(fPeriod, `T = \\dfrac{\\pi}{|B|} = \\dfrac{\\pi}{${BabsStr}} \\approx ${fmt(Ttan, 4)}`, {});
  } else {
    const T = TAU / Babs;
    tryRender(fPeriod, `T = \\dfrac{2\\pi}{|B|} = \\dfrac{2\\pi}{${BabsStr}} \\approx ${fmt(T, 4)}`, {});
  }

  // 항등식
  tryRender(fIdent, "\\sin^2 x + \\cos^2 x = 1", {});
  // 주기성
  tryRender(fPeriodic, "\\sin(x + 2\\pi) = \\sin x,\\ \\ \\tan(x + \\pi) = \\tan x", {});
  // tan 정의
  tryRender(fTan, "\\tan x = \\dfrac{\\sin x}{\\cos x}\\ \\ (\\cos x \\neq 0)", {});
  // 도→라디안
  tryRender(fDeg2Rad, "\\theta_{\\text{rad}} = \\theta_{\\text{deg}} \\cdot \\dfrac{\\pi}{180}", {});

  // status bar 의 식
  const eqMean = document.querySelector(".stat .stat-eq");
  // 위 단순 표시는 일반 텍스트 유지
}

// ---------- 라벨/상태 갱신 ----------
function updateUIValues() {
  vA.textContent = fmt(state.A, 2);
  vB.textContent = fmt(state.B, 2);
  vC.textContent = fmt(state.C, 2);
  vD.textContent = fmt(state.D, 2);

  sliderA.value = state.A;
  sliderB.value = state.B;
  sliderC.value = state.C;
  sliderD.value = state.D;

  const T = state.fn === "tan" ? PI / Math.abs(state.B) : TAU / Math.abs(state.B);
  sT.textContent = fmt(T, 4);
  sAmp.textContent = fmt(Math.abs(state.A), 2);
  sD.textContent = fmt(state.D, 2);
  sC.textContent = fmt(state.C, 4);
  sFn.textContent = state.fn;
  sFnV.innerHTML = `$y = ${state.A === 1 ? "" : state.A === -1 ? "-" : fmt(state.A, 2) + " "}\\${state.fn}(\\ldots)$`;

  stageMeta.innerHTML = state.optBase
    ? `기준 $y = \\${state.fn} x$ (회색) + 변형곡선 (오렌지)`
    : `변형곡선만 표시`;

  // 활성 슬라이더 강조
  [slotA, slotB, slotC, slotD].forEach((el) => el.classList.remove("active"));
  const map = { A: slotA, B: slotB, C: slotC, D: slotD };
  if (map[state.active]) map[state.active].classList.add("active");

  // fn 토글 active
  fnSeg.querySelectorAll("button").forEach((b) =>
    b.classList.toggle("on", b.dataset.fn === state.fn));
  unitSeg.querySelectorAll("button").forEach((b) =>
    b.classList.toggle("on", b.dataset.unit === state.unit));

  isolateBtn.classList.toggle("active", state.isolate);
  isolateBtn.textContent = state.isolate ? "효과 분리 모드: ON" : "효과 분리 모드";
}

function rerender() {
  updateUIValues();
  renderFormulas();
  markDirty();
}

// ---------- 효과 분리 모드 ----------
function applyIsolate(activeKey) {
  state.A = activeKey === "A" ? state.A : 1;
  state.B = activeKey === "B" ? state.B : 1;
  state.C = activeKey === "C" ? state.C : 0;
  state.D = activeKey === "D" ? state.D : 0;
  // 활성 슬라이더가 1(또는 0) 이면 살짝 변형하여 효과 보임 보장
  if (activeKey === "A" && state.A === 1) state.A = 2;
  if (activeKey === "B" && state.B === 1) state.B = 2;
  if (activeKey === "C" && Math.abs(state.C) < 0.01) state.C = PI / 2;
  if (activeKey === "D" && Math.abs(state.D) < 0.01) state.D = 1;
}

// ---------- 이벤트 ----------
function bindSlider(slider, key) {
  slider.addEventListener("input", () => {
    state[key] = parseFloat(slider.value);
    state.active = key;
    if (state.isolate) applyIsolate(key);
    rerender();
    saveState();
  });
  slider.addEventListener("focus", () => {
    state.active = key;
    rerender();
  });
}
bindSlider(sliderA, "A");
bindSlider(sliderB, "B");
bindSlider(sliderC, "C");
bindSlider(sliderD, "D");

fnSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.fn = btn.dataset.fn;
  rerender();
  saveState();
});

unitSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.unit = btn.dataset.unit;
  rerender();
  saveState();
});

jumps.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.C = parseFloat(btn.dataset.c);
  state.active = "C";
  if (state.isolate) applyIsolate("C");
  rerender();
  saveState();
});

[optBase, optAmpBand, optD, optShift].forEach((el) => {
  el.addEventListener("input", () => {
    state.optBase = optBase.checked;
    state.optAmpBand = optAmpBand.checked;
    state.optD = optD.checked;
    state.optShift = optShift.checked;
    rerender();
    saveState();
  });
});

isolateBtn.addEventListener("click", () => {
  state.isolate = !state.isolate;
  if (state.isolate) applyIsolate(state.active);
  rerender();
  saveState();
});

resetBtn.addEventListener("click", reset);

function reset() {
  state.A = 1;
  state.B = 1;
  state.C = 0;
  state.D = 0;
  state.fn = "sin";
  state.unit = "rad";
  state.isolate = false;
  state.active = "A";
  state.optBase = true;
  state.optAmpBand = true;
  state.optD = true;
  state.optShift = true;
  optBase.checked = true;
  optAmpBand.checked = true;
  optD.checked = true;
  optShift.checked = true;
  rerender();
  saveState();
}

// 키보드
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "ArrowLeft") {
    state.C = Math.max(-PI, state.C - (e.shiftKey ? 0.5 : 0.05));
    state.active = "C";
    if (state.isolate) applyIsolate("C");
    rerender(); saveState(); e.preventDefault();
  } else if (e.key === "ArrowRight") {
    state.C = Math.min(PI, state.C + (e.shiftKey ? 0.5 : 0.05));
    state.active = "C";
    if (state.isolate) applyIsolate("C");
    rerender(); saveState(); e.preventDefault();
  } else if (e.key === "ArrowUp") {
    state.A = Math.min(3, state.A + (e.shiftKey ? 0.5 : 0.05));
    state.active = "A";
    if (state.isolate) applyIsolate("A");
    rerender(); saveState(); e.preventDefault();
  } else if (e.key === "ArrowDown") {
    state.A = Math.max(-3, state.A - (e.shiftKey ? 0.5 : 0.05));
    state.active = "A";
    if (state.isolate) applyIsolate("A");
    rerender(); saveState(); e.preventDefault();
  } else if (e.key === " " || e.code === "Space") {
    const cycle = ["sin", "cos", "tan"];
    state.fn = cycle[(cycle.indexOf(state.fn) + 1) % 3];
    rerender(); saveState(); e.preventDefault();
  } else if (e.key === "r" || e.key === "R") {
    reset();
    e.preventDefault();
  } else if (["1", "2", "3", "4"].includes(e.key)) {
    state.active = ["A", "B", "C", "D"][parseInt(e.key, 10) - 1];
    if (state.isolate) applyIsolate(state.active);
    rerender(); saveState();
    e.preventDefault();
  }
});

window.addEventListener("resize", markDirty);

// rAF 루프
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// 영속화
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame.storage.set("state", {
        A: state.A, B: state.B, C: state.C, D: state.D,
        fn: state.fn, unit: state.unit,
        optBase: state.optBase, optAmpBand: state.optAmpBand,
        optD: state.optD, optShift: state.optShift,
        isolate: state.isolate, active: state.active,
      });
    } catch (_) {}
  }, 200);
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.A === "number") state.A = s.A;
      if (typeof s.B === "number") state.B = s.B;
      if (typeof s.C === "number") state.C = s.C;
      if (typeof s.D === "number") state.D = s.D;
      if (s.fn === "sin" || s.fn === "cos" || s.fn === "tan") state.fn = s.fn;
      if (s.unit === "rad" || s.unit === "deg") state.unit = s.unit;
      if (typeof s.optBase === "boolean") state.optBase = s.optBase;
      if (typeof s.optAmpBand === "boolean") state.optAmpBand = s.optAmpBand;
      if (typeof s.optD === "boolean") state.optD = s.optD;
      if (typeof s.optShift === "boolean") state.optShift = s.optShift;
      if (typeof s.isolate === "boolean") state.isolate = s.isolate;
      if (["A","B","C","D"].includes(s.active)) state.active = s.active;
    }
  } catch (_) {}
  optBase.checked = state.optBase;
  optAmpBand.checked = state.optAmpBand;
  optD.checked = state.optD;
  optShift.checked = state.optShift;
}

// KaTeX 준비 후 첫 렌더
function whenKatexReady(cb) {
  if (window.katex) { katexReady = true; cb(); return; }
  const t = setInterval(() => {
    if (window.katex) {
      katexReady = true;
      clearInterval(t);
      cb();
    }
  }, 30);
  setTimeout(() => clearInterval(t), 5000);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    rerender();
  });
}

(async () => {
  await loadState();
  rerender();
  loop();
  whenKatexReady(() => { renderFormulas(); markDirty(); });
})();
