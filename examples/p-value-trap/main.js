// p-value 함정 — 5%의 의미 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 핵심: 공정 동전(p₀ = 0.5, H₀ 참)을 매번 n번 던짐 → 양측 p-value 계산
// 100번 실험 누적 → 'p < α' 비율 ≈ α (H₀ 참인데도)
// 학생 오개념 분리: p-value = Pr(데이터 | H₀ 참), ≠ Pr(H₀ 참 | 데이터)

// ---------- 상수 ----------
const P0 = 0.5;          // 귀무가설 모수
const MAX_BARS = 100;    // 최근 100실험만 표시 (롤링)
const MAX_HISTORY = 5000;
const MAX_COINS = 200;   // n 최대값과 일치

const COLOR = {
  bg: "#FBF8F0",
  board: "#FFFFFF",
  ink: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  hintSoft: "#E6DCC4",
  paperWarm: "#FFFCF1",
  accent: "#C75D2C",     // reject (빨강 톤)
  mustard: "#D4A35C",
  sage: "#6B7E4E",       // keep
  muted: "#8B7355",
};

// ---------- 상태 ----------
const state = {
  n: 30,
  alpha: 0.05,
  total: 0,           // 누적 실험 수
  rejectCount: 0,     // p < α 횟수
  recent: [],         // 최근 100실험의 p-value (롤링)
  recentDecisions: [],
  lastP: null,
  lastK: null,        // 가장 최근 시행의 앞면 수
  lastFlips: null,    // 최근 시행 동전 결과 배열 (0=T, 1=H)
  autoOn: false,
  autoLastTs: 0,
};

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const nSlider = $("nSlider");
const nVal = $("nVal");
const alphaVal = $("alphaVal");
const alphaSeg = $("alphaSeg");
const run1Btn = $("run1");
const run10Btn = $("run10");
const run100Btn = $("run100");
const autoBtn = $("autoBtn");
const resetBtn = $("resetBtn");

const totalEl = $("totalVal");
const rejectEl = $("rejectVal");
const rateEl = $("rateVal");
const theoryEl = $("theoryVal");
const recentEl = $("recentVal");
const footN = $("footN");
const footAlpha = $("footAlpha");
const footRatio = $("footRatio");
const meterBar = $("meterBar");
const meterTarget = $("meterTarget");
const meterCenter = $("meterCenter");

const coinCanvas = $("coinCanvas");
const coinSub = $("coinSub");
const distSub = $("distSub");
const distCanvas = $("distCanvas");
const expCanvas = $("expCanvas");
const mythBanner = $("myth-banner");
const mythBannerClose = $("mythBannerClose");
const eaRoot = document.querySelector(".ea-root");

// 배너 사용자 닫음 여부 — 스토리지로도 영구 저장
let mythBannerDismissed = false;

// ---------- 수학 헬퍼 ----------

// 표준정규 CDF (Abramowitz & Stegun 26.2.17)
function normalCDF(z) {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  // erf via rational approximation
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1.0 + sign * y);
}

function normalPDF(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

// 양측 검정 p-value (정규 근사)
// z = (p̂ − p₀) / √(p₀(1−p₀)/n), p = 2 · min[Φ(z), 1−Φ(z)] = 2(1 − Φ(|z|))
function twoSidedPValue(k, n) {
  const phat = k / n;
  const se = Math.sqrt(P0 * (1 - P0) / n);
  if (se === 0) return 1;
  const z = (phat - P0) / se;
  const p = 2 * (1 - normalCDF(Math.abs(z)));
  return { p: Math.max(0, Math.min(1, p)), z };
}

// 임계 z (양측, α): z_crit = Φ⁻¹(1 − α/2) — 근사 (역 erf)
// Beasley-Springer 1977 근사
function inverseNormalCDF(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  // Acklam approximation
  const a = [-3.969683028665376e+01,  2.209460984245205e+02,
             -2.759285104469687e+02,  1.383577518672690e+02,
             -3.066479806614716e+01,  2.506628277459239e+00];
  const b = [-5.447609879822406e+01,  1.615858368580409e+02,
             -1.556989798598866e+02,  6.680131188771972e+01,
             -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01,
             -2.400758277161838e+00, -2.549732539343734e+00,
              4.374664141464968e+00,  2.938163982698783e+00];
  const d = [ 7.784695709041462e-03,  3.224671290700398e-01,
              2.445134137142996e+00,  3.754408661907416e+00];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q, r, x;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
        ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  } else if (p <= phigh) {
    q = p - 0.5;
    r = q*q;
    x = (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q /
        (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
         ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
  return x;
}

function criticalZ(alpha) {
  return inverseNormalCDF(1 - alpha / 2);
}

// ---------- 동전 한 시행: n번 던지고 k(앞면) 카운트 ----------
function flipOnce(n) {
  let k = 0;
  // 마지막 시행만 시각화 위해 기록 — 큰 n도 200까지만
  const flips = new Array(n);
  for (let i = 0; i < n; i++) {
    const r = Math.random() < P0 ? 1 : 0;
    flips[i] = r;
    k += r;
  }
  return { k, flips };
}

// ---------- 시뮬레이션 단일 실험 ----------
function runOne() {
  const { k, flips } = flipOnce(state.n);
  const { p, z } = twoSidedPValue(k, state.n);
  const reject = p < state.alpha;

  state.total++;
  if (reject) state.rejectCount++;
  state.lastP = p;
  state.lastK = k;
  state.lastZ = z;
  state.lastFlips = flips;

  state.recent.push({ p, reject });
  if (state.recent.length > MAX_BARS) state.recent.shift();
}

function runMany(count) {
  for (let i = 0; i < count; i++) runOne();
  refresh();
  saveState();
}

function reset() {
  state.total = 0;
  state.rejectCount = 0;
  state.recent.length = 0;
  state.lastP = null;
  state.lastK = null;
  state.lastFlips = null;
  refresh();
  saveState();
}

// ---------- DPR 캔버스 ----------
function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: rect.width, h: rect.height };
}

// ---------- 표본분포 그리기 (정규근사) ----------
function drawDist() {
  const { ctx, w, h } = fitCanvas(distCanvas);
  ctx.clearRect(0, 0, w, h);

  const padL = 36, padR = 16, padT = 14, padB = 32;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  if (innerW < 10 || innerH < 10) return;

  // x축: z 척도 [-4, 4]
  const zMin = -4, zMax = 4;
  const xToPx = (z) => padL + ((z - zMin) / (zMax - zMin)) * innerW;
  // y축: pdf max ≈ 0.4
  const yMax = 0.45;
  const yToPx = (y) => padT + innerH * (1 - y / yMax);

  const zCrit = criticalZ(state.alpha);

  // 양측 기각역 음영
  ctx.fillStyle = "rgba(199, 93, 44, 0.12)";
  // 좌측: z < -zCrit
  ctx.beginPath();
  ctx.moveTo(xToPx(zMin), yToPx(0));
  for (let z = zMin; z <= -zCrit; z += 0.05) {
    ctx.lineTo(xToPx(z), yToPx(normalPDF(z)));
  }
  ctx.lineTo(xToPx(-zCrit), yToPx(0));
  ctx.closePath();
  ctx.fill();
  // 우측: z > zCrit
  ctx.beginPath();
  ctx.moveTo(xToPx(zCrit), yToPx(0));
  for (let z = zCrit; z <= zMax; z += 0.05) {
    ctx.lineTo(xToPx(z), yToPx(normalPDF(z)));
  }
  ctx.lineTo(xToPx(zMax), yToPx(0));
  ctx.closePath();
  ctx.fill();

  // 정규 곡선
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  let started = false;
  for (let z = zMin; z <= zMax; z += 0.04) {
    const px = xToPx(z);
    const py = yToPx(normalPDF(z));
    if (!started) { ctx.moveTo(px, py); started = true; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // x축
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, yToPx(0));
  ctx.lineTo(w - padR, yToPx(0));
  ctx.stroke();

  // x축 눈금 (-3, -2, -1, 0, 1, 2, 3)
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let z = -3; z <= 3; z++) {
    const px = xToPx(z);
    ctx.beginPath();
    ctx.moveTo(px, yToPx(0));
    ctx.lineTo(px, yToPx(0) + 4);
    ctx.stroke();
    ctx.fillText(String(z), px, yToPx(0) + 6);
  }

  // 임계선 (수직)
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  for (const sign of [-1, 1]) {
    const px = xToPx(sign * zCrit);
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, yToPx(0));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 임계 라벨
  ctx.fillStyle = COLOR.accent;
  ctx.font = "bold 11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`+z = ${zCrit.toFixed(2)}`, xToPx(zCrit), padT + 12);
  ctx.fillText(`−z = ${(-zCrit).toFixed(2)}`, xToPx(-zCrit), padT + 12);

  // 최근 z 표시
  if (state.lastP !== null && state.lastZ !== undefined) {
    const z = Math.max(zMin, Math.min(zMax, state.lastZ));
    const px = xToPx(z);
    const py = yToPx(normalPDF(z));
    const reject = state.lastP < state.alpha;
    ctx.fillStyle = reject ? COLOR.accent : COLOR.sage;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    // drop line
    ctx.strokeStyle = reject ? COLOR.accent : COLOR.sage;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, yToPx(0));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = reject ? COLOR.accent : COLOR.sage;
    ctx.font = "bold 11px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(`z = ${state.lastZ.toFixed(2)}`, px, py - 8);
  }

  // y축 라벨
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("φ(z)", padL - 6, padT + 6);

  // 캡션
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText("z 척도 (표준정규)", padL, h - 6);
}

// ---------- 100실험 누적 막대 ----------
function drawExperiments() {
  const { ctx, w, h } = fitCanvas(expCanvas);
  ctx.clearRect(0, 0, w, h);

  const padL = 36, padR = 14, padT = 14, padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  if (innerW < 10 || innerH < 10) return;

  // y: p-value 0..1, log-ish 으로 0..0.2 강조 (실제로 대부분 작음)
  // 깔끔하게 0..1 선형 + 보조선 α
  const yMax = 1.0;
  const yToPx = (p) => padT + innerH * (1 - p / yMax);

  // 배경 격자 (0.05, 0.1, 0.2, 0.5, 1.0)
  ctx.strokeStyle = COLOR.hintSoft;
  ctx.lineWidth = 1;
  const ticks = [0.0, 0.05, 0.1, 0.2, 0.5, 1.0];
  for (const t of ticks) {
    const py = yToPx(t);
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(w - padR, py);
    ctx.stroke();
  }
  // y축 라벨
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10px 'D2Coding', monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const t of ticks) {
    ctx.fillText(t.toFixed(2), padL - 4, yToPx(t));
  }

  // α 임계선
  ctx.strokeStyle = COLOR.accent;
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, yToPx(state.alpha));
  ctx.lineTo(w - padR, yToPx(state.alpha));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLOR.accent;
  ctx.font = "bold 11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`α = ${state.alpha}`, padL + 4, yToPx(state.alpha) - 2);

  // 막대들
  const N = state.recent.length;
  if (N === 0) {
    ctx.fillStyle = COLOR.muted;
    ctx.font = "12px 'Pretendard', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("아직 시행 없음 — '+1 시행' 버튼을 눌러보세요", w / 2, h / 2);
  } else {
    const slot = innerW / MAX_BARS;
    const barW = Math.max(1.5, slot * 0.78);
    for (let i = 0; i < N; i++) {
      const r = state.recent[i];
      const cx = padL + (i + 0.5) * slot;
      const py = yToPx(r.p);
      const baseY = yToPx(0);
      ctx.fillStyle = r.reject ? COLOR.accent : COLOR.sage;
      ctx.fillRect(cx - barW / 2, py, barW, baseY - py);
    }
  }

  // x축
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, yToPx(0));
  ctx.lineTo(w - padR, yToPx(0));
  ctx.stroke();

  // x 캡션
  ctx.fillStyle = COLOR.muted;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(`최근 ${Math.min(state.total, MAX_BARS)} 실험 (총 누적 ${state.total})`, padL, h - 6);
}

// ---------- 동전 결과 시각 (canvas) ----------
function drawCoins() {
  if (!coinCanvas) return;
  const { ctx, w, h } = fitCanvas(coinCanvas);
  ctx.clearRect(0, 0, w, h);

  if (!state.lastFlips) {
    ctx.fillStyle = COLOR.muted;
    ctx.font = "12px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("버튼을 눌러 시뮬레이션을 시작하세요.", w / 2, h / 2);
    return;
  }

  const flips = state.lastFlips;
  const N = Math.min(flips.length, MAX_COINS);
  if (N === 0) return;

  // 격자 배치: 가로/세로 비율에 맞게 cols/rows 계산
  const padX = 6, padY = 6;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  // 셀 크기를 가용 공간에 맞춰 결정
  // cols ≈ sqrt(N * innerW / innerH) — 셀이 정사각형이 되도록
  const ratio = innerW / Math.max(1, innerH);
  let cols = Math.max(1, Math.round(Math.sqrt(N * ratio)));
  let rows = Math.ceil(N / cols);
  // cell size 결정 (정사각형, 최대 22)
  let cell = Math.min(innerW / cols, innerH / rows, 22);
  if (cell < 6) {
    // 너무 작으면 더 많은 cols로
    cols = Math.max(1, Math.floor(innerW / 6));
    rows = Math.ceil(N / cols);
    cell = Math.min(innerW / cols, innerH / rows);
  }
  const gap = Math.max(1, cell * 0.12);
  const r = (cell - gap) / 2;

  // 시작 위치 — 중앙 정렬
  const totalW = cols * cell;
  const totalH = rows * cell;
  const startX = padX + (innerW - totalW) / 2;
  const startY = padY + (innerH - totalH) / 2;

  for (let i = 0; i < N; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = startX + col * cell + cell / 2;
    const cy = startY + row * cell + cell / 2;
    const isH = flips[i] === 1;

    ctx.fillStyle = isH ? COLOR.mustard : COLOR.paperWarm;
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = Math.max(0.6, cell * 0.06);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 라벨 (셀이 충분히 클 때만)
    if (cell >= 14) {
      ctx.fillStyle = isH ? COLOR.ink : COLOR.chalk;
      ctx.font = `bold ${Math.floor(cell * 0.55)}px 'D2Coding', monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isH ? "H" : "T", cx, cy + 0.5);
    }
  }
}

// 5실험 도달 시 오개념 배너 토글
function updateMythBanner() {
  if (!mythBanner || !eaRoot) return;
  const shouldShow = state.total >= 5 && !mythBannerDismissed;
  if (shouldShow && mythBanner.style.display === "none") {
    mythBanner.style.display = "flex";
    eaRoot.classList.remove("no-banner");
    // KaTeX 다시 렌더 (배너 안 수식)
    if (katexReady && window.renderMathInElement) {
      try {
        window.renderMathInElement(mythBanner, {
          delimiters: [{ left: "$", right: "$", display: false }],
          throwOnError: false,
        });
      } catch (_) {}
    }
  } else if (!shouldShow && mythBanner.style.display !== "none") {
    mythBanner.style.display = "none";
    eaRoot.classList.add("no-banner");
  }
}

// ---------- 통계 갱신 ----------
function updateStatus() {
  totalEl.textContent = String(state.total);
  rejectEl.textContent = String(state.rejectCount);
  const rate = state.total === 0 ? null : state.rejectCount / state.total;
  rateEl.textContent = rate === null ? "—" : rate.toFixed(3);
  theoryEl.textContent = state.alpha.toFixed(2);

  if (state.lastP !== null) {
    const reject = state.lastP < state.alpha;
    recentEl.innerHTML =
      `<span class="${reject ? 'reject' : 'keep'}">$p = ${state.lastP.toFixed(4)}$ · ${reject ? '기각 ($p<\\alpha$)' : '유지 ($p\\ge\\alpha$)'}</span>`;
  } else {
    recentEl.textContent = "—";
  }

  // 동전 라벨
  if (state.lastK !== null) {
    const phat = state.lastK / state.n;
    coinSub.textContent = `$n = ${state.n}$, 앞면 $= ${state.lastK}$, $\\hat{p} = ${phat.toFixed(3)}$`;
  } else {
    coinSub.textContent = `$n = ${state.n}$, 앞면 $= -$, $\\hat{p} = -$`;
  }

  // 표본분포 캡션
  const se = Math.sqrt(P0 * (1 - P0) / state.n);
  distSub.textContent = `정규근사 $N(0, 1)$ · $\\mathrm{SE} = ${se.toFixed(4)}$ · 임계 $z = \\pm${criticalZ(state.alpha).toFixed(2)}$`;

  // footer
  footN.textContent = `$n = ${state.n}$`;
  footAlpha.textContent = `$\\alpha = ${state.alpha}$`;
  footRatio.textContent = rate === null
    ? `— / ${state.alpha.toFixed(3)}`
    : `${rate.toFixed(3)} / ${state.alpha.toFixed(3)}`;

  // meter (0..0.20 범위)
  const METER_MAX = 0.20;
  const obsW = rate === null ? 0 : Math.min(1, rate / METER_MAX);
  const tgtW = Math.min(1, state.alpha / METER_MAX);
  meterBar.style.width = `${obsW * 100}%`;
  meterTarget.style.left = `${tgtW * 100}%`;
  meterCenter.textContent = `목표선 $= \\alpha\\,(${(state.alpha * 100).toFixed(0)}\\%)$`;
}

// ---------- KaTeX 학습지 카드 ----------
let katexReady = false;

function r(tex, dm) {
  if (!katexReady || typeof window.katex === "undefined") return tex;
  try {
    return window.katex.renderToString(tex, { throwOnError: false, displayMode: !!dm, strict: "ignore" });
  } catch (e) {
    return tex;
  }
}

function renderFormulas() {
  if (!katexReady) return;
  $("mythLine").innerHTML =
    `${r("\\Pr(H_{0}\\text{ 참} \\mid \\text{데이터}) = p")}` +
    ` <span style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">— 이건 베이즈 사후확률, p-value 아님!</span>`;
  $("truthLine").innerHTML =
    r("p = \\Pr(\\text{데이터 또는 더 극단} \\mid H_{0}\\text{ 참})");
  $("zLine").innerHTML =
    `<b style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">표준화 :</b> ` +
    r("z = \\dfrac{\\hat{p} - p_{0}}{\\sqrt{p_{0}(1-p_{0})/n}}, \\quad p_{0} = 0.5");
  $("pTwoTail").innerHTML =
    `<b style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">양측 :</b> ` +
    r("p = 2 \\cdot \\min[\\,\\Phi(z),\\; 1 - \\Phi(z)\\,] = 2(1 - \\Phi(|z|))");
  $("alphaDef").innerHTML =
    `<b style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">유의수준 :</b> ` +
    r("\\alpha = \\Pr(\\text{Type I 오류}) = \\Pr(p < \\alpha \\mid H_{0}\\text{ 참})");
  $("freqInterp").innerHTML =
    `<b style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">결론 :</b> ` +
    r("H_{0}\\text{ 참} \\Rightarrow \\Pr(\\text{기각}) = \\alpha") +
    ` <span style="color:var(--muted); font-family:'D2Coding',monospace; font-size:11px">— 즉 약 ${(state.alpha*100).toFixed(0)}% 비율로 잘못 기각된다.</span>`;
}

// ---------- KaTeX 부트 ----------
function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderFormulas();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      renderFormulas();
    } else if (tries > 80) {
      clearInterval(t);
    }
  }, 50);
}

// ---------- rAF dirty ----------
let dirty = true;
function markDirty() { dirty = true; }

function refresh() {
  updateStatus();
  drawCoins();
  updateMythBanner();
  markDirty();
  renderFormulas();
}

function loop(ts) {
  // 자동 시뮬레이션: 약 6 fps (6 실험/초)
  if (state.autoOn) {
    if (!state.autoLastTs) state.autoLastTs = ts;
    if (ts - state.autoLastTs > 160) {
      runOne();
      state.autoLastTs = ts;
      updateStatus();
      drawCoins();
      markDirty();
    }
  }

  if (dirty) {
    drawDist();
    drawExperiments();
    drawCoins();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 입력 ----------
function setN(n) {
  state.n = Math.max(10, Math.min(200, Math.round(n)));
  nSlider.value = String(state.n);
  nVal.textContent = String(state.n);
  // n 변경 시 누적 결과는 유지하지만, 척도(SE) 의미가 달라지므로 안내 텍스트만 갱신
  refresh();
  saveState();
}

function setAlpha(a) {
  state.alpha = a;
  alphaVal.textContent = a.toFixed(2);
  Array.from(alphaSeg.querySelectorAll("button")).forEach((b) => {
    b.classList.toggle("active", parseFloat(b.dataset.a) === a);
  });
  // recent의 reject 분류는 alpha 의존이므로 재분류 + 누적 카운트 즉시 재집계
  // recent(최근 MAX_BARS) 기준으로 reject 분류·집계 → 누적 total/rejectCount 동기화
  let recentRejects = 0;
  for (const r of state.recent) {
    r.reject = r.p < state.alpha;
    if (r.reject) recentRejects++;
  }
  // 누적 카운트를 recent 기준으로 일관되게 재집계 (total은 recent 길이로 reset)
  // 사용자에게는 "최근 N실험 누적"이라는 일관된 의미 제공
  state.total = state.recent.length;
  state.rejectCount = recentRejects;
  // 마지막 시행 reject 분류도 갱신
  if (state.lastP !== null) {
    // (별도 저장 변수 없이 recent의 마지막 항목 일치)
  }
  refresh();
  saveState();
}

function startAuto() {
  state.autoOn = true;
  state.autoLastTs = 0;
  autoBtn.textContent = "■ 정지 (A)";
  autoBtn.classList.add("active");
}

function stopAuto() {
  state.autoOn = false;
  state.autoLastTs = 0;
  autoBtn.textContent = "▶ 자동 (A)";
  autoBtn.classList.remove("active");
}

function toggleAuto() {
  if (state.autoOn) stopAuto();
  else startAuto();
}

nSlider.addEventListener("input", () => setN(parseInt(nSlider.value, 10)));

Array.from(alphaSeg.querySelectorAll("button")).forEach((b) => {
  b.addEventListener("click", () => setAlpha(parseFloat(b.dataset.a)));
});

run1Btn.addEventListener("click", () => runMany(1));
run10Btn.addEventListener("click", () => runMany(10));
run100Btn.addEventListener("click", () => runMany(100));
autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", () => { stopAuto(); reset(); });

if (mythBannerClose) {
  mythBannerClose.addEventListener("click", () => {
    mythBannerDismissed = true;
    updateMythBanner();
    saveState();
  });
}

window.addEventListener("resize", markDirty);

// ---------- 키보드 ----------
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  let handled = true;
  if (e.key === "ArrowLeft") {
    setN(state.n - (e.shiftKey ? 10 : 1));
  } else if (e.key === "ArrowRight") {
    setN(state.n + (e.shiftKey ? 10 : 1));
  } else if (e.key === "ArrowUp") {
    const order = [0.01, 0.05, 0.10];
    const idx = order.indexOf(state.alpha);
    setAlpha(order[Math.min(order.length - 1, idx + 1)]);
  } else if (e.key === "ArrowDown") {
    const order = [0.01, 0.05, 0.10];
    const idx = order.indexOf(state.alpha);
    setAlpha(order[Math.max(0, idx - 1)]);
  } else if (e.key === "+" || e.key === "=") {
    runMany(1);
  } else if (e.key === "-") {
    runMany(10);
  } else if (e.key === '"' || e.key === "'") {
    runMany(100);
  } else if (e.key === "a" || e.key === "A") {
    toggleAuto();
  } else if (e.key === "r" || e.key === "R") {
    stopAuto();
    reset();
  } else {
    handled = false;
  }
  if (handled) e.preventDefault();
});

// ---------- storage ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      n: state.n,
      alpha: state.alpha,
      total: state.total,
      rejectCount: state.rejectCount,
      // recent 100만 저장
      recent: state.recent.slice(-MAX_BARS),
      lastP: state.lastP,
      lastK: state.lastK,
      lastZ: state.lastZ,
      mythBannerDismissed,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.n === "number") state.n = Math.max(10, Math.min(200, s.n));
      if (typeof s.alpha === "number" && [0.01, 0.05, 0.10].includes(s.alpha)) state.alpha = s.alpha;
      if (typeof s.total === "number") state.total = s.total;
      if (typeof s.rejectCount === "number") state.rejectCount = s.rejectCount;
      if (Array.isArray(s.recent)) state.recent = s.recent.slice(-MAX_BARS);
      if (typeof s.lastP === "number") state.lastP = s.lastP;
      if (typeof s.lastK === "number") state.lastK = s.lastK;
      if (typeof s.lastZ === "number") state.lastZ = s.lastZ;
      if (typeof s.mythBannerDismissed === "boolean") mythBannerDismissed = s.mythBannerDismissed;
    }
  } catch (_) {}
}

function syncControls() {
  nSlider.value = String(state.n);
  nVal.textContent = String(state.n);
  alphaVal.textContent = state.alpha.toFixed(2);
  Array.from(alphaSeg.querySelectorAll("button")).forEach((b) => {
    b.classList.toggle("active", parseFloat(b.dataset.a) === state.alpha);
  });
}

// ---------- 부트 ----------
async function boot() {
  await loadState();
  syncControls();
  refresh();
  ensureKatex();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await boot();
  });
} else {
  boot();
}

// 즉시 1차 렌더 시작
syncControls();
refresh();
ensureKatex();
requestAnimationFrame(loop);
