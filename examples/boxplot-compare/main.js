// 상자그림 비교 — Tier 1 .eduapp
// 중3 자료의 정리와 해석 / 상자그림

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  A: "#1F3A5F",
  B: "#C9302C",
  Aalpha: "rgba(31,58,95,0.18)",
  Balpha: "rgba(201,48,44,0.18)",
  outlier: "#C9302C",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const presets = document.getElementById("presets");
const dataA = document.getElementById("dataA");
const dataB = document.getElementById("dataB");
const stepRow = document.getElementById("stepRow");
const formulaEl = document.getElementById("formula");
const resetBtn = document.getElementById("reset");

const PRESETS = {
  height: {
    label: "키 (cm) — A 학급 vs B 학급",
    A: [158, 161, 162, 165, 167, 168, 170, 171, 172, 173, 174, 176, 177, 178, 180, 182, 184, 188],
    B: [152, 156, 159, 161, 163, 164, 165, 166, 167, 168, 168, 169, 170, 171, 172, 174, 176, 192],
    unit: "cm",
  },
  score: {
    label: "시험점수 — A 반 vs B 반",
    A: [42, 55, 60, 62, 65, 68, 70, 72, 74, 75, 78, 80, 82, 85, 88, 92, 95, 98],
    B: [55, 60, 62, 65, 67, 68, 70, 71, 72, 73, 74, 75, 76, 77, 78, 80, 82, 85],
    unit: "점",
  },
  commute: {
    label: "통학시간 (분) — A 동네 vs B 동네",
    A: [5, 8, 10, 12, 14, 15, 17, 18, 20, 22, 24, 25, 28, 30, 35, 40, 45, 75],
    B: [10, 15, 18, 20, 22, 24, 25, 26, 28, 29, 30, 32, 33, 35, 38, 40, 42, 45],
    unit: "분",
  },
};

const state = {
  preset: "height",
  step: 4,        // 0..4
  unit: "cm",
};

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(2, rect.width * dpr);
  canvas.height = Math.max(2, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

// quartiles via linear interpolation (inclusive method)
function quantile(sorted, q) {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function computeStats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const q1 = quantile(sorted, 0.25);
  const med = quantile(sorted, 0.50);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const loFence = q1 - 1.5 * iqr;
  const hiFence = q3 + 1.5 * iqr;
  const outliers = sorted.filter((v) => v < loFence || v > hiFence);
  const inliers = sorted.filter((v) => v >= loFence && v <= hiFence);
  const whiskerLo = inliers.length ? Math.min(...inliers) : sorted[0];
  const whiskerHi = inliers.length ? Math.max(...inliers) : sorted[sorted.length - 1];
  return {
    sorted, min: sorted[0], max: sorted[sorted.length - 1],
    q1, med, q3, iqr, loFence, hiFence, outliers, whiskerLo, whiskerHi,
  };
}

function parseInput(text) {
  return text.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean).map(Number).filter((v) => !isNaN(v));
}

function fmt(v, d) { return Number.isFinite(v) ? v.toFixed(d ?? 1).replace(/\.0$/,"") : "-"; }


// P2 (pass4): 캔버스 전체에 부드러운 색 그러데이션 + 사분위 세로 밴드 — 어느 단계에서도 시각적 풍부함을 유지
function drawThemeBackground(w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#FCFDFE');
  g.addColorStop(0.5, '#F1F5F9');
  g.addColorStop(1, '#E8EEF5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 가로 매 100px마다 베이스 라인 (--base 기반)
  ctx.save();
  ctx.strokeStyle = COLORS.base || '#94A3B8';
  ctx.globalAlpha = 0.10;
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.restore();
}
function drawQuartileBands(stats, color, w, xMin, xMax, h, alpha) {
  if (!stats) return;
  const x1 = scaleX(stats.q1, w, xMin, xMax);
  const x3 = scaleX(stats.q3, w, xMin, xMax);
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fillRect(x1, 0, x3 - x1, h);
  ctx.restore();
  // 중앙값 세로선
  const xMed = scaleX(stats.med, w, xMin, xMax);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(xMed, 0); ctx.lineTo(xMed, h); ctx.stroke();
  ctx.restore();
}

function drawAxis(w, h, xMin, xMax, midY) {
  // P2: 테마 배경을 유지하기 위해 흰색 덮어쓰기 제거 (drawThemeBackground이 이미 그렸음)
  // ctx.fillStyle = "white";
  // ctx.fillRect(0, 0, w, h);

  // grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const tickStep = niceStep((xMax - xMin) / 8);
  ctx.beginPath();
  for (let v = Math.ceil(xMin / tickStep) * tickStep; v <= xMax; v += tickStep) {
    const x = scaleX(v, w, xMin, xMax);
    ctx.moveTo(x, 30); ctx.lineTo(x, h - 30);
  }
  ctx.stroke();

  // axis line
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(40, midY); ctx.lineTo(w - 40, midY);
  ctx.stroke();

  // tick labels
  ctx.fillStyle = COLORS.muted;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "center";
  for (let v = Math.ceil(xMin / tickStep) * tickStep; v <= xMax; v += tickStep) {
    const x = scaleX(v, w, xMin, xMax);
    ctx.fillText(String(Math.round(v * 100) / 100), x, midY + 16);
  }
}

function niceStep(raw) {
  const exp = Math.floor(Math.log10(raw));
  const base = raw / Math.pow(10, exp);
  let nice = 10;
  if (base < 1.5) nice = 1;
  else if (base < 3) nice = 2;
  else if (base < 7) nice = 5;
  return nice * Math.pow(10, exp);
}

function scaleX(v, w, xMin, xMax) {
  return 40 + ((v - xMin) / (xMax - xMin)) * (w - 80);
}

function drawDots(values, y, color, w, xMin, xMax) {
  // jitter slightly
  values.forEach((v, i) => {
    const x = scaleX(v, w, xMin, xMax);
    const jy = y + (i % 5 - 2) * 1.5;
    ctx.beginPath();
    ctx.arc(x, jy, 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

function drawBox(stats, y, height, fill, stroke, w, xMin, xMax, step) {
  if (!stats) return;
  const { q1, med, q3, whiskerLo, whiskerHi, outliers } = stats;

  if (step <= 0) {
    // 단계 0: 박스가 만들어질 위치 미리보기 (점선 윤곽 + Q1·Q3 마커)
    const x1 = scaleX(q1, w, xMin, xMax);
    const x3 = scaleX(q3, w, xMin, xMax);
    const xMed = scaleX(med, w, xMin, xMax);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = stroke;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x1, y - height / 2, x3 - x1, height);
    // 중앙값 가이드(아주 흐리게)
    ctx.beginPath();
    ctx.moveTo(xMed, y - height / 2);
    ctx.lineTo(xMed, y + height / 2);
    ctx.stroke();
    ctx.restore();
    // Q1·Q3 작은 점 (위치 표시)
    ctx.fillStyle = stroke;
    ctx.beginPath(); ctx.arc(x1, y, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x3, y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  if (step >= 1) {
    // median tick (always show as guide)
    const xMed = scaleX(med, w, xMin, xMax);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(xMed, y - height / 2);
    ctx.lineTo(xMed, y + height / 2);
    ctx.stroke();
  }

  if (step >= 2) {
    // box Q1..Q3
    const x1 = scaleX(q1, w, xMin, xMax);
    const x3 = scaleX(q3, w, xMin, xMax);
    ctx.fillStyle = fill;
    ctx.fillRect(x1, y - height / 2, x3 - x1, height);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x1, y - height / 2, x3 - x1, height);
    // re-emphasize median tick over box
    const xMed = scaleX(med, w, xMin, xMax);
    ctx.beginPath();
    ctx.moveTo(xMed, y - height / 2);
    ctx.lineTo(xMed, y + height / 2);
    ctx.stroke();
  }

  if (step >= 3) {
    // whiskers
    const x1 = scaleX(q1, w, xMin, xMax);
    const x3 = scaleX(q3, w, xMin, xMax);
    const xLo = scaleX(whiskerLo, w, xMin, xMax);
    const xHi = scaleX(whiskerHi, w, xMin, xMax);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xLo, y); ctx.lineTo(x1, y);
    ctx.moveTo(x3, y); ctx.lineTo(xHi, y);
    // caps
    ctx.moveTo(xLo, y - height / 3); ctx.lineTo(xLo, y + height / 3);
    ctx.moveTo(xHi, y - height / 3); ctx.lineTo(xHi, y + height / 3);
    ctx.stroke();
  }

  if (step >= 4) {
    // outliers — pulse halo
    const pulse = 4 + 3 * Math.sin(Date.now() / 200);
    outliers.forEach((v) => {
      const x = scaleX(v, w, xMin, xMax);
      // halo
      ctx.fillStyle = "rgba(201,48,44,0.20)";
      ctx.beginPath();
      ctx.arc(x, y, 7 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.outlier;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5);
      ctx.moveTo(x - 5, y + 5); ctx.lineTo(x + 5, y - 5);
      ctx.stroke();
    });
    if (outliers.length > 0) state._hasOutliers = true;
  }
}


// P2: 항상 표시되는 히스토그램 띠 (step과 무관). 데이터 분포의 직관 + 캔버스 색 다양성 확보
function drawHistogramStrip(values, y, color, w, xMin, xMax, height) {
  if (!values || values.length === 0) return;
  const bins = 24;
  const binW = (xMax - xMin) / bins;
  const counts = new Array(bins).fill(0);
  for (const v of values) {
    let b = Math.floor((v - xMin) / binW);
    if (b < 0) b = 0; if (b >= bins) b = bins - 1;
    counts[b]++;
  }
  const maxC = Math.max(...counts) || 1;
  for (let i = 0; i < bins; i++) {
    const c = counts[i];
    if (c === 0) continue;
    const x1 = scaleX(xMin + i * binW, w, xMin, xMax);
    const x2 = scaleX(xMin + (i + 1) * binW, w, xMin, xMax);
    const h = (c / maxC) * height;
    const alpha = 0.10 + 0.45 * (c / maxC);
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x1, y - h, Math.max(1, x2 - x1 - 1), h);
    ctx.restore();
  }
}

function render() {
  const { w, h } = fitCanvas();
  const A = parseInput(dataA.value);
  const B = parseInput(dataB.value);
  const sA = computeStats(A);
  const sB = computeStats(B);

  const all = [...A, ...B];
  if (all.length === 0) {
    drawThemeBackground(w, h);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("데이터를 입력하거나 프리셋을 선택하세요.", w / 2, h / 2);
    return;
  }

  const xMin0 = Math.min(...all);
  const xMax0 = Math.max(...all);
  const pad = (xMax0 - xMin0) * 0.08 + 1;
  const xMin = xMin0 - pad;
  const xMax = xMax0 + pad;

  const midY = h / 2;
  // P2 (pass5): 테마 배경 + Q1-Q3 세로 밴드 (어느 단계에서도 색상 다양성 확보)
  drawThemeBackground(w, h);
  if (sA) drawQuartileBands(sA, COLORS.A, w, xMin, xMax, h, 0.10);
  if (sB) drawQuartileBands(sB, COLORS.B, w, xMin, xMax, h, 0.10);
  drawAxis(w, h, xMin, xMax, midY);

  // P2: 히스토그램 띠 (분포 텍스처) — A는 축 위, B는 축 아래
  drawHistogramStrip(A, midY - 6, COLORS.A, w, xMin, xMax, 22);
  // B 띠는 축 아래로 그리기 위해 flip
  (function(){
    const values = B; const y = midY + 6 + 22; const color = COLORS.B; const height = 22;
    if (values && values.length) {
      const bins = 24;
      const binW = (xMax - xMin) / bins;
      const counts = new Array(bins).fill(0);
      for (const v of values) { let b = Math.floor((v - xMin) / binW); if (b<0)b=0; if (b>=bins)b=bins-1; counts[b]++; }
      const maxC = Math.max(...counts) || 1;
      for (let i = 0; i < bins; i++) {
        const c = counts[i]; if (!c) continue;
        const x1 = scaleX(xMin + i*binW, w, xMin, xMax);
        const x2 = scaleX(xMin + (i+1)*binW, w, xMin, xMax);
        const hh = (c/maxC) * height;
        const alpha = 0.10 + 0.45 * (c/maxC);
        ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
        ctx.fillRect(x1, y - hh, Math.max(1, x2 - x1 - 1), hh);
        ctx.restore();
      }
    }
  })();

  // Group A: above axis
  const yA = midY - 70;
  // Group B: below axis
  const yB = midY + 70;
  const boxH = 50;

  // dots first (when step <= 1, prominent)
  const dotsAlpha = state.step >= 2 ? 0.35 : 0.85;
  ctx.globalAlpha = dotsAlpha;
  drawDots(A, yA + boxH / 2 + 14, COLORS.A, w, xMin, xMax);
  drawDots(B, yB - boxH / 2 - 14, COLORS.B, w, xMin, xMax);
  ctx.globalAlpha = 1;

  // labels
  ctx.fillStyle = COLORS.A;
  ctx.font = "600 13px Pretendard, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("집단 A", 50, yA - boxH / 2 - 8);
  ctx.fillStyle = COLORS.B;
  ctx.fillText("집단 B", 50, yB + boxH / 2 + 18);

  // boxes (depending on step)
  // 단계 0 이상: drawBox는 step==0이면 미리보기 점선만, step>=1이면 점진 빌드
  if (state.step >= 0) {
    drawBox(sA, yA, boxH, COLORS.Aalpha, COLORS.A, w, xMin, xMax, state.step);
    drawBox(sB, yB, boxH, COLORS.Balpha, COLORS.B, w, xMin, xMax, state.step);
  }

  // formula caption — KaTeX-rendered
  const stepNames = ["정렬·점플롯", "중앙값(Q_2)", "Q_1\\cdot Q_3 상자", "수염 추가", "이상치 표시"];
  const tex = `\\text{현재 단계: ${stepNames[state.step]}} \\quad | \\quad Q_1,\\, Q_3,\\, IQR = Q_3 - Q_1,\\, \\text{이상치 경계 } Q_1 - 1.5\\,IQR,\\, Q_3 + 1.5\\,IQR`;
  if (typeof window.katex !== "undefined") {
    try {
      formulaEl.innerHTML = window.katex.renderToString(tex, { throwOnError: false, strict: "ignore" });
    } catch { formulaEl.textContent = `현재 단계: ${stepNames[state.step]} — ${PRESETS[state.preset].label}`; }
  } else {
    formulaEl.textContent = `현재 단계: ${stepNames[state.step]} — ${PRESETS[state.preset].label}`;
  }

  // stats panel
  function setText(id, v) { document.getElementById(id).textContent = v; }
  if (sA) {
    setText("aMin", fmt(sA.min, 1));
    setText("aQ1", fmt(sA.q1, 1));
    setText("aMed", fmt(sA.med, 1));
    setText("aQ3", fmt(sA.q3, 1));
    setText("aMax", fmt(sA.max, 1));
    setText("aIQR", fmt(sA.iqr, 1));
    setText("aOut", `${sA.outliers.length}개`);
  }
  if (sB) {
    setText("bMin", fmt(sB.min, 1));
    setText("bQ1", fmt(sB.q1, 1));
    setText("bMed", fmt(sB.med, 1));
    setText("bQ3", fmt(sB.q3, 1));
    setText("bMax", fmt(sB.max, 1));
    setText("bIQR", fmt(sB.iqr, 1));
    setText("bOut", `${sB.outliers.length}개`);
  }
}

function applyPreset(key) {
  const p = PRESETS[key];
  if (!p) return;
  state.preset = key;
  state.unit = p.unit;
  dataA.value = p.A.join(", ");
  dataB.value = p.B.join(", ");
  presets.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.key === key));
  render();
}

function setStep(s) {
  state.step = Math.max(0, Math.min(4, s));
  stepRow.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.step, 10) === state.step));
  render();
}

presets.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => { applyPreset(btn.dataset.key); saveState(); });
});
stepRow.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => { setStep(parseInt(btn.dataset.step, 10)); saveState(); });
});
dataA.addEventListener("input", () => { render(); saveState(); });
dataB.addEventListener("input", () => { render(); saveState(); });

resetBtn.addEventListener("click", () => {
  state.step = 4;
  setStep(4);
  applyPreset("height");
  saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

// keyboard shortcuts
window.addEventListener("keydown", (e) => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") {
    setStep(state.step + 1); saveState(); e.preventDefault();
  } else if (e.key === "ArrowLeft") {
    setStep(state.step - 1); saveState(); e.preventDefault();
  } else if (e.key === "p" || e.key === "P") {
    const keys = Object.keys(PRESETS);
    const idx = keys.indexOf(state.preset);
    const next = keys[(idx + 1) % keys.length];
    applyPreset(next); saveState(); e.preventDefault();
  } else if (e.key === "r" || e.key === "R") {
    setStep(4); applyPreset("height"); saveState(); e.preventDefault();
  }
});

// re-render after KaTeX is ready
function tryRenderWhenKatexReady() {
  if (typeof window.katex !== "undefined") render();
  else setTimeout(tryRenderWhenKatexReady, 100);
}
tryRenderWhenKatexReady();

// pulse animation loop — only re-renders when outliers were drawn
let lastPulse = 0;
function pulseLoop(now) {
  if (state._hasOutliers && now - lastPulse > 60) {
    lastPulse = now;
    render();
  }
  requestAnimationFrame(pulseLoop);
}
requestAnimationFrame(pulseLoop);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        preset: state.preset, step: state.step,
        A: dataA.value, B: dataB.value,
      });
    }
  } catch (_) {}
}
async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.preset === "string" && PRESETS[s.preset]) state.preset = s.preset;
        if (typeof s.step === "number") state.step = s.step;
        if (typeof s.A === "string") dataA.value = s.A;
        if (typeof s.B === "string") dataB.value = s.B;
      }
    }
  } catch (_) {}
}

(async () => {
  // initialize defaults
  applyPreset("height");
  setStep(4);
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => render());
  }
  // ensure step buttons reflect state
  stepRow.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.step, 10) === state.step));
  presets.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.key === state.preset));
  render();
})();
