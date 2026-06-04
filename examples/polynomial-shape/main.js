// 다항함수 그래프 개형 — Tier 1 .eduapp
// 미적분Ⅰ / 미분 / 그래프의 개형
// 3차: f(x) = ax³ + bx² + cx + d
// 4차: f(x) = ax⁴ + bx³ + cx² + dx + e

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  curve: "#1F3A5F",
  deriv: "#1F7A4D",
  extMax: "#C9302C",
  extMin: "#1F7A4D",
  signPos: "rgba(31,122,77,0.18)",
  signNeg: "rgba(201,48,44,0.18)",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const formulaEl = document.getElementById("formula");

const degSeg = document.getElementById("degSeg");
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const cSlider = document.getElementById("cSlider");
const dSlider = document.getElementById("dSlider");
const eSlider = document.getElementById("eSlider");
const eGroup = document.getElementById("eGroup");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const dVal = document.getElementById("dVal");
const eVal = document.getElementById("eVal");
const tConnect = document.getElementById("tConnect");
const tSign = document.getElementById("tSign");
const tDeriv = document.getElementById("tDeriv");
const resetBtn = document.getElementById("reset");
const extremaTable = document.getElementById("extremaTable");

const state = {
  deg: 3,
  a: 1.0,    // /100
  b: 0.0,
  c: -3.0,   // /100 (c slider /100)
  d: 0.0,
  e: 0.0,
  showConnect: true,
  showSign: true,
  showDeriv: true,
};

function f(x) {
  if (state.deg === 3) return state.a * x * x * x + state.b * x * x + state.c * x + state.d;
  return state.a * x * x * x * x + state.b * x * x * x + state.c * x * x + state.d * x + state.e;
}
function df(x) {
  if (state.deg === 3) return 3 * state.a * x * x + 2 * state.b * x + state.c;
  return 4 * state.a * x * x * x + 3 * state.b * x * x + 2 * state.c * x + state.d;
}
function ddf(x) {
  if (state.deg === 3) return 6 * state.a * x + 2 * state.b;
  return 12 * state.a * x * x + 6 * state.b * x + 2 * state.c;
}

function fmt(x, p = 3) {
  if (!Number.isFinite(x)) return "—";
  return Number(x.toFixed(p)).toString();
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

// 일반화된 근찾기: fn 이 부호를 바꾸는 지점을 bisection으로 찾음
function findRoots(fn, xMin, xMax) {
  const cs = [];
  const samples = 800;
  let prevX = xMin;
  let prev = fn(xMin);
  for (let i = 1; i <= samples; i++) {
    const x = xMin + (i / samples) * (xMax - xMin);
    const cur = fn(x);
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur < 0) {
      let lo = prevX, hi = x, lv = prev;
      for (let k = 0; k < 60; k++) {
        const mid = 0.5 * (lo + hi);
        const mv = fn(mid);
        if (lv * mv < 0) { hi = mid; } else { lo = mid; lv = mv; }
        if (Math.abs(hi - lo) < 1e-10) break;
      }
      cs.push(0.5 * (lo + hi));
    } else if (Math.abs(cur) < 1e-12) {
      cs.push(x);
    }
    prev = cur; prevX = x;
  }
  cs.sort((a, b) => a - b);
  const dedup = [];
  for (const c of cs) {
    if (!dedup.length || Math.abs(c - dedup[dedup.length - 1]) > 1e-4) dedup.push(c);
  }
  return dedup;
}

// find roots of f' (극값 후보)
function findExtrema(xMin, xMax) {
  const roots = findRoots(df, xMin, xMax);
  return roots.map((x) => ({ x, y: f(x), kind: ddf(x) > 1e-9 ? "min" : (ddf(x) < -1e-9 ? "max" : "saddle") }));
}

// find roots of f'' (변곡점)
function findInflections(xMin, xMax) {
  const roots = findRoots(ddf, xMin, xMax);
  return roots.map((x) => ({ x, y: f(x) }));
}

function autoYRange(xMin, xMax, fn, samples = 200) {
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i <= samples; i++) {
    const x = xMin + (i / samples) * (xMax - xMin);
    const y = fn(x);
    if (Number.isFinite(y)) {
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  if (!isFinite(yMin) || !isFinite(yMax) || yMin === yMax) { yMin = -1; yMax = 1; }
  const pad = (yMax - yMin) * 0.15 || 0.5;
  return { yMin: yMin - pad, yMax: yMax + pad };
}

function render() {
  const { w, h } = fitCanvas(canvas);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  // 극값 x좌표 기준 자동 줌 — 극값들이 화면 안에 충분히 들어오게 xMin/xMax 결정
  let xMin = -4, xMax = 4;
  // 1차 시도로 표준 범위에서 극값/변곡점 찾기
  const probeExt = findExtrema(-4, 4);
  const probeInf = findInflections(-4, 4);
  const allInterest = [...probeExt.map(e => e.x), ...probeInf.map(p => p.x)];
  if (allInterest.length > 0) {
    const xLo = Math.min(...allInterest);
    const xHi = Math.max(...allInterest);
    const span = Math.max(2, (xHi - xLo) * 1.6);
    const center = (xLo + xHi) / 2;
    xMin = center - span / 2;
    xMax = center + span / 2;
    // 너무 좁아지지 않도록 최소 폭 보장
    if (xMax - xMin < 4) {
      const c = (xMin + xMax) / 2;
      xMin = c - 2; xMax = c + 2;
    }
  }
  const ext = findExtrema(xMin, xMax);
  const inflections = findInflections(xMin, xMax);
  const top = autoYRange(xMin, xMax, f);
  const bot = autoYRange(xMin, xMax, df);

  const padL = 50, padR = 16, padT = 14, padB = 32;
  const totalH = h - padT - padB;
  const gapMid = 22;
  const ghTop = (totalH - gapMid) * 0.58;
  const ghBot = (totalH - gapMid) - ghTop;

  const gx = padL;
  const gw = w - padL - padR;
  const gyTop = padT;
  const gyBot = padT + ghTop + gapMid;

  const xAt = (x) => gx + ((x - xMin) / (xMax - xMin)) * gw;
  const yTopAt = (y) => gyTop + (1 - (y - top.yMin) / (top.yMax - top.yMin)) * ghTop;
  const yBotAt = (y) => gyBot + (1 - (y - bot.yMin) / (bot.yMax - bot.yMin)) * ghBot;

  // grid (vertical lines span both panels)
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const xx = gx + (i / 8) * gw;
    ctx.beginPath();
    ctx.moveTo(xx, gyTop);
    ctx.lineTo(xx, gyTop + ghTop);
    ctx.stroke();
    if (state.showDeriv) {
      ctx.beginPath();
      ctx.moveTo(xx, gyBot);
      ctx.lineTo(xx, gyBot + ghBot);
      ctx.stroke();
    }
  }
  for (let i = 0; i <= 4; i++) {
    const yy = gyTop + (i / 4) * ghTop;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
  }
  if (state.showDeriv) {
    for (let i = 0; i <= 4; i++) {
      const yy = gyBot + (i / 4) * ghBot;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
    }
  }

  // sign band (top of upper panel)
  if (state.showSign) {
    const bandH = 8;
    const bandY = gyTop;
    const segs = 200;
    for (let i = 0; i < segs; i++) {
      const x1 = xMin + (i / segs) * (xMax - xMin);
      const dv = df(x1);
      ctx.fillStyle = dv >= 0 ? COLORS.signPos : COLORS.signNeg;
      ctx.fillRect(xAt(x1), bandY, gw / segs + 1, bandH);
    }
  }

  // top: x-axis (y=0)
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.4;
  if (0 >= top.yMin && 0 <= top.yMax) {
    const y0 = yTopAt(0);
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
  }
  if (state.showDeriv && 0 >= bot.yMin && 0 <= bot.yMax) {
    const y0 = yBotAt(0);
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
  }
  // y-axis x=0
  if (0 >= xMin && 0 <= xMax) {
    const x0 = xAt(0);
    ctx.beginPath(); ctx.moveTo(x0, gyTop); ctx.lineTo(x0, gyTop + ghTop); ctx.stroke();
    if (state.showDeriv) { ctx.beginPath(); ctx.moveTo(x0, gyBot); ctx.lineTo(x0, gyBot + ghBot); ctx.stroke(); }
  }

  // x ticks
  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 8; i++) {
    const xv = xMin + (i / 8) * (xMax - xMin);
    const refY = state.showDeriv ? (gyBot + ghBot) : (gyTop + ghTop);
    ctx.fillText(fmt(xv, 1), gx + (i / 8) * gw, refY + 4);
  }
  // y ticks (top)
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const yv = top.yMin + (i / 4) * (top.yMax - top.yMin);
    ctx.fillText(fmt(yv, 1), gx - 6, gyTop + (1 - i / 4) * ghTop);
  }
  if (state.showDeriv) {
    for (let i = 0; i <= 4; i++) {
      const yv = bot.yMin + (i / 4) * (bot.yMax - bot.yMin);
      ctx.fillText(fmt(yv, 1), gx - 6, gyBot + (1 - i / 4) * ghBot);
    }
  }
  // panel labels
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.curve;
  ctx.font = "600 12px Pretendard, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("f(x)", gx + 6, gyTop + 12);
  if (state.showDeriv) {
    ctx.fillStyle = COLORS.deriv;
    ctx.fillText("f '(x)", gx + 6, gyBot + 4);
  }

  // top curve
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  let started = false;
  const samples = 400;
  for (let i = 0; i <= samples; i++) {
    const x = xMin + (i / samples) * (xMax - xMin);
    const y = f(x);
    if (!Number.isFinite(y)) { started = false; continue; }
    const px = xAt(x);
    const py = yTopAt(y);
    if (py < gyTop - 200 || py > gyTop + ghTop + 200) { started = false; continue; }
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // derivative curve
  if (state.showDeriv) {
    ctx.strokeStyle = COLORS.deriv;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    started = false;
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const y = df(x);
      if (!Number.isFinite(y)) { started = false; continue; }
      const px = xAt(x);
      const py = yBotAt(y);
      if (py < gyBot - 200 || py > gyBot + ghBot + 200) { started = false; continue; }
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // extrema markers + connect lines
  ext.forEach((ex) => {
    const px = xAt(ex.x);
    const pyT = yTopAt(ex.y);
    const pyB = yBotAt(0);
    const color = ex.kind === "max" ? COLORS.extMax : (ex.kind === "min" ? COLORS.extMin : COLORS.muted);
    if (state.showConnect && state.showDeriv) {
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, pyT);
      ctx.lineTo(px, pyB);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // top dot (extremum on f)
    ctx.beginPath();
    ctx.arc(px, pyT, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // bottom dot (zero of f')
    if (state.showDeriv) {
      ctx.beginPath();
      ctx.arc(px, pyB, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  });

  // 변곡점 마커 (속이 빈 보라 동그라미 — 극값과 시각 구분)
  inflections.forEach((p) => {
    const px = xAt(p.x);
    const pyT = yTopAt(p.y);
    ctx.beginPath();
    ctx.arc(px, pyT, 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#7C3AED";
    ctx.lineWidth = 2;
    ctx.fillStyle = "white";
    ctx.fill();
    ctx.stroke();
  });

  // formula
  let s = "";
  const aN = state.a, bN = state.b, cN = state.c, dN = state.d, eN = state.e;
  const term = (coef, label) => {
    if (Math.abs(coef) < 1e-9) return "";
    const sgn = coef >= 0 ? " + " : " − ";
    const absC = Math.abs(coef);
    const cs = Number(absC.toFixed(2)).toString();
    return sgn + (cs === "1" ? "" : cs) + label;
  };
  const leadStr = (() => {
    const r = Number(aN.toFixed(2));
    if (r === 1) return "";
    if (r === -1) return "−";
    return aN.toFixed(2);
  })();
  if (state.deg === 3) {
    s = `f(x) = ${leadStr}x³` + term(bN, "x²") + term(cN, "x") + term(dN, "");
  } else {
    s = `f(x) = ${leadStr}x⁴` + term(bN, "x³") + term(cN, "x²") + term(dN, "x") + term(eN, "");
  }
  s = s.replace("+ −", "−").replace(/\s+\+\s+0\b/, "");
  formulaEl.textContent = s;

  // extrema + inflections table
  const rows = [`<div class="row head"><span>#</span><span>x</span><span>f(x)</span><span>종류</span></div>`];
  if (ext.length === 0 && inflections.length === 0) {
    rows.push(`<div class="row"><span>—</span><span>—</span><span>—</span><span>극값/변곡 없음</span></div>`);
  } else {
    let idx = 1;
    ext.forEach((e) => {
      const cls = e.kind === "max" ? "max" : (e.kind === "min" ? "min" : "");
      const k = e.kind === "max" ? "극대" : (e.kind === "min" ? "극소" : "수평변곡");
      rows.push(`<div class="row ${cls}"><span>${idx++}</span><span>${fmt(e.x, 3)}</span><span>${fmt(e.y, 3)}</span><span>${k}</span></div>`);
    });
    // 변곡점 행 — 극값 좌표와 매우 가까운 것은 중복 제거
    inflections.forEach((p) => {
      const dup = ext.some((e) => Math.abs(e.x - p.x) < 1e-3 && e.kind === "saddle");
      if (dup) return;
      rows.push(`<div class="row infl"><span>${idx++}</span><span>${fmt(p.x, 3)}</span><span>${fmt(p.y, 3)}</span><span>변곡 (f''=0)</span></div>`);
    });
  }
  extremaTable.innerHTML = rows.join("");

  // slider value labels
  aVal.textContent = state.a.toFixed(2);
  bVal.textContent = state.b.toFixed(2);
  cVal.textContent = state.c.toFixed(2);
  dVal.textContent = state.d.toFixed(2);
  eVal.textContent = state.e.toFixed(2);
}

// ---------- events ----------
degSeg.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const newDeg = parseInt(btn.dataset.deg, 10);
    const degChanged = newDeg !== state.deg;
    degSeg.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.deg = newDeg;
    eGroup.style.display = state.deg === 4 ? "" : "none";
    // 같은 차수 버튼 재클릭 시: 흥미로운 프리셋으로 순환 (각 클릭마다 시각이 변해야 함)
    if (!degChanged) {
      cyclePreset();
    } else if (state.deg === 4) {
      // sensible default for quartic: 0.1x⁴ - 0.6x²
      state.a = 0.1; state.b = 0.0; state.c = -0.6; state.d = 0.0; state.e = 0.0;
      aSlider.value = 10; bSlider.value = 0; cSlider.value = -60; dSlider.value = 0; eSlider.value = 0;
    } else {
      state.a = 1.0; state.b = 0.0; state.c = -3.0; state.d = 0.0;
      aSlider.value = 100; bSlider.value = 0; cSlider.value = -300; dSlider.value = 0;
    }
    render(); saveState();
  });
});

// 차수별 프리셋 사이클: 같은 버튼을 다시 누르면 다음 프리셋으로 순환
const PRESETS_DEG3 = [
  { a: 1.0, b: 0.0, c: -3.0, d: 0.0 },     // x³ − 3x
  { a: 0.5, b: 0.0, c: -1.5, d: 1.0 },     // 0.5x³ − 1.5x + 1
  { a: 1.0, b: -1.5, c: 0.0, d: 0.0 },     // x³ − 1.5x²
  { a: -1.0, b: 0.0, c: 3.0, d: 0.0 },     // 음의 최고차
  { a: 1.0, b: 0.0, c: 0.0, d: 0.0 },      // 단순 x³ (변곡)
];
const PRESETS_DEG4 = [
  { a: 0.1, b: 0.0, c: -0.6, d: 0.0, e: 0.0 },  // 0.1(x⁴ − 6x²) — 쌍봉
  { a: 0.1, b: 0.0, c: 0.0, d: 0.0, e: 0.0 },   // 단순 0.1x⁴
  { a: 0.1, b: -0.4, c: 0.0, d: 1.0, e: 0.0 },
  { a: -0.1, b: 0.0, c: 0.6, d: 0.0, e: 0.0 },
];
let _presetIdx = 0;
function cyclePreset() {
  _presetIdx = (_presetIdx + 1) % (state.deg === 3 ? PRESETS_DEG3.length : PRESETS_DEG4.length);
  const p = state.deg === 3 ? PRESETS_DEG3[_presetIdx] : PRESETS_DEG4[_presetIdx];
  state.a = p.a; state.b = p.b; state.c = p.c; state.d = p.d;
  if (state.deg === 4) state.e = p.e;
  aSlider.value = Math.round(state.a * 100);
  bSlider.value = Math.round(state.b * 100);
  cSlider.value = Math.round(state.c * 100);
  dSlider.value = Math.round(state.d * 100);
  if (state.deg === 4) eSlider.value = Math.round(state.e * 100);
}

function bindSlider(el, key, scale) {
  el.addEventListener("input", () => {
    state[key] = parseInt(el.value, 10) / scale;
    render(); saveState();
  });
}
bindSlider(aSlider, "a", 100);
bindSlider(bSlider, "b", 100);
bindSlider(cSlider, "c", 100);
bindSlider(dSlider, "d", 100);
bindSlider(eSlider, "e", 100);

tConnect.addEventListener("input", () => { state.showConnect = tConnect.checked; render(); saveState(); });
tSign.addEventListener("input", () => { state.showSign = tSign.checked; render(); saveState(); });
tDeriv.addEventListener("input", () => { state.showDeriv = tDeriv.checked; render(); saveState(); });

resetBtn.addEventListener("click", () => {
  state.deg = 3;
  state.a = 1.0; state.b = 0.0; state.c = -3.0; state.d = 0.0; state.e = 0.0;
  state.showConnect = true; state.showSign = true; state.showDeriv = true;
  degSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.deg === "3"));
  eGroup.style.display = "none";
  aSlider.value = 100; bSlider.value = 0; cSlider.value = -300; dSlider.value = 0; eSlider.value = 0;
  tConnect.checked = true; tSign.checked = true; tDeriv.checked = true;
  render(); saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", { ...state });
    }
  } catch (_) {}
}
async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        Object.assign(state, s);
        degSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.deg,10) === state.deg));
        eGroup.style.display = state.deg === 4 ? "" : "none";
        aSlider.value = Math.round(state.a * 100);
        bSlider.value = Math.round(state.b * 100);
        cSlider.value = Math.round(state.c * 100);
        dSlider.value = Math.round(state.d * 100);
        eSlider.value = Math.round(state.e * 100);
        tConnect.checked = !!state.showConnect;
        tSign.checked = !!state.showSign;
        tDeriv.checked = !!state.showDeriv;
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
