// 평균만 보는 함정 — Anscombe quartet (Tier 1 .eduapp)
// Archetype A — Soft Card. audience: teacher.
// 4개 데이터셋이 평균·분산·상관·회귀가 거의 동일하지만 산점도는 완전히 다름.

// ---- COLOR TOKENS ----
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
  d1: "#6B7E4E",
  d2: "#C75D2C",
  d3: "#A57F4C",
  d4: "#6B4F2E",
};

// ---- ANSCOMBE QUARTET (1973) — 정확값 ----
const ANSCOMBE = {
  1: {
    label: "데이터셋 1 — 일반 선형",
    color: COLORS.d1,
    x: [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
    y: [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68],
    note: "기본형 — 회귀선이 데이터 전체를 잘 설명한다",
    outliers: [],
  },
  2: {
    label: "데이터셋 2 — 곡선(이차)",
    color: COLORS.d2,
    x: [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
    y: [9.14, 8.14, 8.74, 8.77, 9.26, 8.10, 6.13, 3.10, 9.13, 7.26, 4.74],
    note: "관계는 곡선(이차) — 직선 회귀가 맞지 않다",
    outliers: [],
  },
  3: {
    label: "데이터셋 3 — 직선 + 이상치",
    color: COLORS.d3,
    x: [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5],
    y: [7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73],
    note: "한 이상치(13, 12.74) 때문에 회귀선이 비뚤어졌다",
    outliers: [2], // index 2 (x=13, y=12.74)
  },
  4: {
    label: "데이터셋 4 — 한 점이 결정",
    color: COLORS.d4,
    x: [8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8],
    y: [6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.50, 5.56, 7.91, 6.89],
    note: "10점은 x=8에 모임 — 한 점(x=19)이 회귀선을 결정한다",
    outliers: [7], // index 7 (x=19, y=12.50)
  },
};

// 이론값(Anscombe 1973): x̄=9, ȳ≈7.50, sx²=11, sy²≈4.125, r≈0.816, ŷ=3.0+0.5x
// (아래 통계 계산 함수가 정확값을 그대로 산출)

// ---- DOM ----
const stage = document.getElementById("stage");
const grid2 = document.getElementById("grid2");
const grid1 = document.getElementById("grid1");
const singleCanvas = document.getElementById("singleCanvas");
const singleTitle = document.getElementById("singleTitle");
const singleMeta = document.getElementById("singleMeta");
const modeBadge = document.getElementById("modeBadge");
const bannerHint = document.getElementById("bannerHint");

const modeSeg = document.getElementById("modeSeg");
const dsRow = document.getElementById("dsRow");
const showRegress = document.getElementById("showRegress");
const showBox = document.getElementById("showBox");
const showOutlier = document.getElementById("showOutlier");
const statsOnly = document.getElementById("statsOnly");
const d4drop = document.getElementById("d4drop");
const seqBtn = document.getElementById("seqBtn");
const resetBtn = document.getElementById("resetBtn");

const statBody = document.getElementById("statBody");
const bigStatsBody = document.getElementById("bigStatsBody");

// ---- STATE ----
const state = {
  mode: "all", // "all" | "single"
  selected: 1, // 1..4
  showRegress: true,
  showBox: false,
  showOutlier: false,
  statsOnly: false,
  d4drop: false,
  seqStep: -1, // -1: idle
  seqTimer: null,
};

// ---- CANVAS REGISTRY ----
const canvases = {}; // {1: {canvas, ctx}}
for (const id of [1, 2, 3, 4]) {
  const c = grid2.querySelector(`canvas[data-canvas="${id}"]`);
  canvases[id] = { canvas: c, ctx: c.getContext("2d") };
}
const singleCtx = singleCanvas.getContext("2d");

// ---- UTIL ----
function fitCanvas(c, ctx) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(2, Math.floor(rect.width));
  const h = Math.max(2, Math.floor(rect.height));
  if (c.width !== w * dpr || c.height !== h * dpr) {
    c.width = w * dpr;
    c.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

function mean(arr) {
  let s = 0;
  for (const v of arr) s += v;
  return s / arr.length;
}
function variance(arr, sample = true) {
  const m = mean(arr);
  let s = 0;
  for (const v of arr) s += (v - m) * (v - m);
  return s / (sample ? arr.length - 1 : arr.length);
}
function correlation(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i] - mx, b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  return num / Math.sqrt(dx * dy);
}
function regression(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i] - mx, b = ys[i] - my;
    num += a * b;
    den += a * a;
  }
  const slope = num / den;
  const intercept = my - slope * mx;
  return { slope, intercept };
}
function quantile(sortedArr, p) {
  const n = sortedArr.length;
  const idx = (n - 1) * p;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return sortedArr[lo];
  return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
}
function fiveNumber(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  return {
    min: s[0],
    q1: quantile(s, 0.25),
    median: quantile(s, 0.5),
    q3: quantile(s, 0.75),
    max: s[s.length - 1],
  };
}

function formatN(v, d = 2) {
  if (!isFinite(v)) return "—";
  // 통계표 소수 포맷 통일: d 자리로 고정 (round-half-up)
  if (Object.is(v, -0)) v = 0;
  const rounded = Number(v.toFixed(d));
  return rounded.toFixed(d);
}

// ---- STATS PER DATASET ----
function statsFor(id) {
  let { x, y, outliers } = ANSCOMBE[id];
  if (id === 4 && state.d4drop) {
    // 이상치(인덱스 7) 제거 후 계산
    x = x.filter((_, i) => !outliers.includes(i));
    y = y.filter((_, i) => !outliers.includes(i));
  }
  const xMean = mean(x);
  const yMean = mean(y);
  const xVar = variance(x);
  const yVar = variance(y);
  const r = correlation(x, y);
  const reg = regression(x, y);
  const fy = fiveNumber(y);
  return { x, y, xMean, yMean, xVar, yVar, r, reg, fy, n: x.length };
}

// ---- VIEW BOX FOR ALL DATASETS (공통 뷰포트) ----
const VIEW = { xMin: 2, xMax: 20, yMin: 2.5, yMax: 14 };

// ---- DRAW ----
function drawScatter(ctx, c, id, focused) {
  const { w, h } = fitCanvas(c, ctx);
  const ds = ANSCOMBE[id];
  const stats = statsFor(id);

  // padding
  const pad = { l: 36, r: 12, t: 8, b: 28 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);

  // background
  ctx.fillStyle = COLORS.surface;
  ctx.fillRect(pad.l, pad.t, innerW, innerH);

  // grid
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 4; x <= 20; x += 4) {
    const px = pad.l + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * innerW;
    ctx.moveTo(px, pad.t);
    ctx.lineTo(px, pad.t + innerH);
  }
  for (let y = 4; y <= 14; y += 2) {
    const py = pad.t + innerH - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * innerH;
    ctx.moveTo(pad.l, py);
    ctx.lineTo(pad.l + innerW, py);
  }
  ctx.stroke();

  // axes
  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + innerH);
  ctx.lineTo(pad.l + innerW, pad.t + innerH);
  ctx.stroke();

  // axis labels
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = 4; x <= 20; x += 4) {
    const px = pad.l + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * innerW;
    ctx.fillText(String(x), px, pad.t + innerH + 4);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = 4; y <= 14; y += 2) {
    const py = pad.t + innerH - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * innerH;
    ctx.fillText(String(y), pad.l - 4, py);
  }

  // helpers
  const toPx = (vx) => pad.l + ((vx - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * innerW;
  const toPy = (vy) => pad.t + innerH - ((vy - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * innerH;

  // regression line ŷ = a + bx
  if (state.showRegress) {
    const { slope, intercept } = stats.reg;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = (state.regWidth || (focused ? 2.4 : 1.8));
    ctx.setLineDash([6, 3]);
    ctx.beginPath();
    const x1 = VIEW.xMin, x2 = VIEW.xMax;
    ctx.moveTo(toPx(x1), toPy(intercept + slope * x1));
    ctx.lineTo(toPx(x2), toPy(intercept + slope * x2));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // box plot (vertical, on right side)
  if (state.showBox) {
    const fy = stats.fy;
    const boxX = toPx(VIEW.xMax) - 18;
    const boxW = 14;
    const yMin = toPy(fy.min), yMax = toPy(fy.max);
    const yQ1 = toPy(fy.q1), yQ3 = toPy(fy.q3), yMed = toPy(fy.median);
    // whisker
    ctx.strokeStyle = ds.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(boxX + boxW / 2, yMin);
    ctx.lineTo(boxX + boxW / 2, yMax);
    ctx.stroke();
    // caps
    ctx.beginPath();
    ctx.moveTo(boxX + 3, yMin); ctx.lineTo(boxX + boxW - 3, yMin);
    ctx.moveTo(boxX + 3, yMax); ctx.lineTo(boxX + boxW - 3, yMax);
    ctx.stroke();
    // box
    ctx.fillStyle = "rgba(212, 163, 92, 0.5)";
    ctx.fillRect(boxX, yQ3, boxW, yQ1 - yQ3);
    ctx.strokeStyle = ds.color;
    ctx.strokeRect(boxX, yQ3, boxW, yQ1 - yQ3);
    // median
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(boxX, yMed); ctx.lineTo(boxX + boxW, yMed);
    ctx.stroke();
  }

  // points
  let xs = ds.x, ys = ds.y, outliers = ds.outliers;
  if (id === 4 && state.d4drop) {
    xs = xs.filter((_, i) => !outliers.includes(i));
    ys = ys.filter((_, i) => !outliers.includes(i));
    outliers = [];
  }
  for (let i = 0; i < xs.length; i++) {
    const px = toPx(xs[i]);
    const py = toPy(ys[i]);
    const isOut = outliers.includes(i);
    ctx.beginPath();
    ctx.arc(px, py, focused ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = ds.color;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (isOut && state.showOutlier) {
      ctx.beginPath();
      ctx.arc(px, py, focused ? 11 : 9, 0, Math.PI * 2);
      ctx.strokeStyle = "#D43C2A";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// ---- RENDER ----
let dirty = true;
function markDirty() { dirty = true; }

function render() {
  // 모드별 표시
  if (state.statsOnly) {
    stage.classList.add("stats-only");
    grid2.style.display = "none";
    grid1.style.display = "none";
    modeBadge.textContent = "통계만 보기";
    if (state.countdown && state.countdown > 0) {
      bannerHint.innerHTML = `4 데이터셋의 통계가 거의 같다 — <span class="accent">${state.countdownLabel || "공개까지"}: ${state.countdown}</span>`;
    } else {
      bannerHint.innerHTML = '4 데이터셋의 통계가 거의 같다는 사실에 충격을 — <span class="accent">그래프를 켜면 진실이 보인다</span>';
    }
  } else {
    stage.classList.remove("stats-only");
    if (state.mode === "all") {
      grid2.style.display = "grid";
      grid1.style.display = "none";
      modeBadge.textContent = "2 × 2 모두 보기";
      bannerHint.innerHTML = '네 데이터셋 모두 회귀식 <span class="accent">$\\hat{y} = 3.0 + 0.5\\, x$</span> · 상관 <span class="accent">$r \\approx 0.816$</span> 으로 거의 동일';
      // dim/focus 처리
      for (const id of [1, 2, 3, 4]) {
        const card = grid2.querySelector(`.scatter-card[data-id="${id}"]`);
        card.classList.remove("dim", "focus");
      }
      drawAll();
    } else {
      grid2.style.display = "none";
      grid1.style.display = "grid";
      const ds = ANSCOMBE[state.selected];
      singleTitle.textContent = ds.label;
      singleMeta.textContent = `n = ${ds.x.length}${(state.selected === 4 && state.d4drop) ? " → 10 (이상치 제거)" : ""}`;
      modeBadge.textContent = `데이터셋 ${state.selected} — 한 개씩 보기`;
      bannerHint.innerHTML = `<span class="accent">${ds.label}</span> · ${ds.note}`;
      drawSingle();
    }
  }

  // 라디오/세그 active 상태
  modeSeg.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === state.mode);
  });
  dsRow.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", parseInt(b.dataset.id, 10) === state.selected);
  });

  // 통계 표 갱신
  renderStatsTable();
}

function drawAll() {
  for (const id of [1, 2, 3, 4]) {
    const { canvas, ctx } = canvases[id];
    drawScatter(ctx, canvas, id, false);
    document.getElementById(`meta${id}`).textContent =
      `n = ${ANSCOMBE[id].x.length}`;
  }
}
function drawSingle() {
  drawScatter(singleCtx, singleCanvas, state.selected, true);
}

// ---- STATS TABLE ----
function renderStatsTable() {
  const stats = [1, 2, 3, 4].map(statsFor);
  const rows = [
    { label: "표본 수 $n$", key: "n", d: 0 },
    { label: "평균 $\\bar{x}$", key: "xMean", d: 2, hl: true },
    { label: "평균 $\\bar{y}$", key: "yMean", d: 2, hl: true },
    { label: "분산 $s_x^2$", key: "xVar", d: 2, hl: true },
    { label: "분산 $s_y^2$", key: "yVar", d: 2, hl: true },
    { label: "상관계수 $r$", key: "r", d: 3, hl: true },
    { label: "회귀 절편 $a$", key: "a", d: 2, hl: true },
    { label: "회귀 기울기 $b$", key: "b", d: 2, hl: true },
  ];
  const get = (s, key) => {
    if (key === "a") return s.reg.intercept;
    if (key === "b") return s.reg.slope;
    return s[key];
  };
  let html = "";
  for (const row of rows) {
    html += `<tr${row.hl ? ' class="hl"' : ""}>`;
    html += `<td class="label">${row.label}</td>`;
    for (let i = 0; i < 4; i++) {
      const v = get(stats[i], row.key);
      html += `<td class="col-d${i + 1}">${formatN(v, row.d)}</td>`;
    }
    html += `</tr>`;
  }
  statBody.innerHTML = html;

  // 통계만 보기 — 큰 표
  const bigRows = [
    { label: "표본 수 $n$", key: "n", d: 0 },
    { label: "평균 $\\bar{x}$", key: "xMean", d: 4, hl: true },
    { label: "평균 $\\bar{y}$", key: "yMean", d: 4, hl: true },
    { label: "분산 $s_x^2$", key: "xVar", d: 4, hl: true },
    { label: "분산 $s_y^2$", key: "yVar", d: 4, hl: true },
    { label: "상관계수 $r$", key: "r", d: 4, hl: true },
    { label: "회귀 절편 $a$", key: "a", d: 4, hl: true },
    { label: "회귀 기울기 $b$", key: "b", d: 4, hl: true },
    { label: "최솟값", key: "fyMin", d: 2 },
    { label: "$Q_1$ (1사분위)", key: "fyQ1", d: 2 },
    { label: "중앙값 $Q_2$", key: "fyMed", d: 2 },
    { label: "$Q_3$ (3사분위)", key: "fyQ3", d: 2 },
    { label: "최댓값", key: "fyMax", d: 2 },
    { label: "$\\mathrm{IQR} = Q_3 - Q_1$", key: "fyIQR", d: 2 },
  ];
  const getBig = (s, key) => {
    if (key === "a") return s.reg.intercept;
    if (key === "b") return s.reg.slope;
    if (key === "fyMin") return s.fy.min;
    if (key === "fyQ1") return s.fy.q1;
    if (key === "fyMed") return s.fy.median;
    if (key === "fyQ3") return s.fy.q3;
    if (key === "fyMax") return s.fy.max;
    if (key === "fyIQR") return s.fy.q3 - s.fy.q1;
    return s[key];
  };
  let bigHtml = "";
  for (const row of bigRows) {
    bigHtml += `<tr${row.hl ? ' class="hl"' : ""}>`;
    bigHtml += `<td class="label">${row.label}</td>`;
    for (let i = 0; i < 4; i++) {
      const v = getBig(stats[i], row.key);
      bigHtml += `<td class="col-d${i + 1}">${formatN(v, row.d)}</td>`;
    }
    bigHtml += `</tr>`;
  }
  bigStatsBody.innerHTML = bigHtml;
}

// ---- KaTeX FORMULAS (학습지) ----
function renderKatex() {
  const K = (id, latex, display) => {
    const el = document.getElementById(id);
    if (!el || !window.katex) return;
    try {
      window.katex.render(latex, el, { throwOnError: false, displayMode: !!display });
    } catch (e) {
      el.textContent = latex;
    }
  };

  const myth = document.getElementById("mythLine");
  myth.textContent = "두 데이터셋의 평균이 같으면 같은 모양이고, 분산까지 같으면 거의 비슷할 것이다.";
  const truth = document.getElementById("truthLine");
  truth.textContent =
    "Anscombe(1973) 4 데이터셋은 평균·분산·상관계수·회귀식이 모두 거의 같다. 하지만 산점도는 선형·곡선·이상치·한 점 결정 — 완전히 다르다.";

  K("fmlMean", "\\bar{x} = \\dfrac{1}{n}\\sum_{i=1}^{n} x_i, \\quad \\bar{y} = \\dfrac{1}{n}\\sum_{i=1}^{n} y_i");
  K("fmlVar", "s_x^{\\,2} = \\dfrac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2");
  K("fmlR", "r = \\dfrac{\\sum (x_i-\\bar{x})(y_i-\\bar{y})}{\\sqrt{\\sum (x_i-\\bar{x})^2}\\,\\sqrt{\\sum (y_i-\\bar{y})^2}}");
  K("fmlReg", "\\hat{y} = a + b\\,x, \\;\\; b = \\dfrac{S_{xy}}{S_{xx}}, \\;\\; a = \\bar{y} - b\\,\\bar{x}");
  K("fmlQ", "Q_1,\\, Q_2,\\, Q_3,\\;\\; \\mathrm{IQR} = Q_3 - Q_1");
  K("fmlBox", "\\text{5수치 요약} = (\\min,\\, Q_1,\\, Q_2,\\, Q_3,\\, \\max)");
  const concl = document.getElementById("fmlConcl");
  concl.innerHTML = '<span style="color: var(--accent); font-weight: 700;">평균·분산·상관계수·회귀선만으로는 데이터의 본 모습을 알 수 없다 — 반드시 그래프를 보라.</span>';
}

// ---- INTERACTION ----
function selectDataset(id) {
  state.selected = id;
  // 단일 모드가 아니면 자동 전환 안 함 — 다만 라디오 강조용
  if (state.mode === "single") {
    markDirty();
  } else {
    markDirty();
  }
  saveState();
}
function setMode(m) {
  state.mode = m;
  markDirty();
  saveState();
}

modeSeg.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-mode]");
  if (!b) return;
  setMode(b.dataset.mode);
});
dsRow.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  const id = parseInt(b.dataset.id, 10);
  selectDataset(id);
  if (state.mode === "all") setMode("single");
});

showRegress.addEventListener("change", () => {
  state.showRegress = showRegress.checked;
  markDirty(); saveState();
});
showBox.addEventListener("change", () => {
  state.showBox = showBox.checked;
  markDirty(); saveState();
});
showOutlier.addEventListener("change", () => {
  state.showOutlier = showOutlier.checked;
  markDirty(); saveState();
});
statsOnly.addEventListener("change", () => {
  state.statsOnly = statsOnly.checked;
  markDirty(); saveState();
});
d4drop.addEventListener("change", () => {
  state.d4drop = d4drop.checked;
  markDirty(); saveState();
});

// 자동 시연 시퀀스 — 카운트다운 포함
function startSequence() {
  cancelSequence();
  state.seqStep = 0;
  state.statsOnly = true; statsOnly.checked = true;
  state.showBox = false; showBox.checked = false;
  state.mode = "all";
  state.countdown = 3;
  state.countdownLabel = "그래프 공개까지";
  markDirty();
  // 카운트다운 (3 → 1)
  function countTick(n, then) {
    state.countdown = n;
    markDirty();
    state.seqTimer = setTimeout(() => {
      if (n > 1) countTick(n - 1, then);
      else then();
    }, 1000);
  }
  countTick(3, () => {
    state.statsOnly = false; statsOnly.checked = false;
    state.seqStep = 1;
    state.countdown = 0;
    state.countdownLabel = "박스플롯 공개까지";
    markDirty();
    state.countdown = 3;
    countTick(3, () => {
      state.showBox = true; showBox.checked = true;
      state.seqStep = 2;
      state.countdown = 0;
      markDirty();
      state.seqTimer = setTimeout(() => {
        state.seqStep = -1;
      }, 200);
    });
  });
}
function cancelSequence() {
  if (state.seqTimer) clearTimeout(state.seqTimer);
  state.seqTimer = null;
  state.seqStep = -1;
}
seqBtn.addEventListener("click", startSequence);
resetBtn.addEventListener("click", () => {
  cancelSequence();
  state.mode = "all";
  state.selected = 1;
  state.showRegress = true;
  state.showBox = false;
  state.showOutlier = false;
  state.statsOnly = false;
  state.d4drop = false;
  showRegress.checked = true;
  showBox.checked = false;
  showOutlier.checked = false;
  statsOnly.checked = false;
  d4drop.checked = false;
  markDirty();
  saveState();
});

// ---- KEYBOARD ----
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key >= "1" && e.key <= "4") {
    selectDataset(parseInt(e.key, 10));
    if (state.mode === "all") setMode("single");
    e.preventDefault();
    return;
  }
  if (e.key === "a" || e.key === "A") {
    setMode("all");
    e.preventDefault();
  } else if (e.key === "s" || e.key === "S") {
    state.statsOnly = !state.statsOnly;
    statsOnly.checked = state.statsOnly;
    markDirty(); saveState();
    e.preventDefault();
  } else if (e.key === "b" || e.key === "B") {
    state.showBox = !state.showBox;
    showBox.checked = state.showBox;
    markDirty(); saveState();
    e.preventDefault();
  } else if (e.key === "o" || e.key === "O") {
    state.showOutlier = !state.showOutlier;
    showOutlier.checked = state.showOutlier;
    markDirty(); saveState();
    e.preventDefault();
  } else if (e.key === "d" || e.key === "D") {
    state.d4drop = !state.d4drop;
    d4drop.checked = state.d4drop;
    markDirty(); saveState();
    e.preventDefault();
  } else if (e.key === "r" || e.key === "R") {
    resetBtn.click();
    e.preventDefault();
  }
});

// ---- RESIZE ----
window.addEventListener("resize", () => markDirty());

// ---- PERSISTENCE ----
let saveTimer = null;
function saveState() {
  if (!window.tame?.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame.storage.set("state", {
      mode: state.mode,
      selected: state.selected,
      showRegress: state.showRegress,
      showBox: state.showBox,
      showOutlier: state.showOutlier,
      statsOnly: state.statsOnly,
      d4drop: state.d4drop,
    });
  }, 200);
}
function restoreState(s) {
  if (!s) return;
  state.mode = s.mode || "all";
  state.selected = s.selected || 1;
  state.showRegress = s.showRegress !== false;
  state.showBox = !!s.showBox;
  state.showOutlier = !!s.showOutlier;
  state.statsOnly = !!s.statsOnly;
  state.d4drop = !!s.d4drop;
  showRegress.checked = state.showRegress;
  showBox.checked = state.showBox;
  showOutlier.checked = state.showOutlier;
  statsOnly.checked = state.statsOnly;
  d4drop.checked = state.d4drop;
  markDirty();
}

if (window.tame?.events) {
  window.tame.events.on("activate", async () => {
    try {
      const s = await window.tame.storage.get("state");
      if (s) restoreState(s);
    } catch (e) {}
    markDirty();
  });
}

// ---- LOOP ----
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---- BOOT ----
function boot() {
  renderKatex();
  // 첫 그리기
  markDirty();
  loop();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

// KaTeX 비동기 로드 대비
window.addEventListener("load", () => {
  if (window.katex) renderKatex();
  markDirty();
});


// F3:reg-width-hook — bind slider to render thickness.
(function attachRegWidth() {
  function init() {
    const sl = document.getElementById("regWidthSlider");
    const lbl = document.getElementById("regWidthVal");
    if (!sl) return;
    function apply() {
      const v = parseFloat(sl.value);
      state.regWidth = v;
      if (lbl) lbl.textContent = v.toFixed(1);
      markDirty();
    }
    sl.addEventListener("input", apply);
    state.regWidth = parseFloat(sl.value || "2");
    if (lbl) lbl.textContent = state.regWidth.toFixed(1);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
