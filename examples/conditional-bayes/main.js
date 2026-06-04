// 조건부 확률과 베이즈 — Tier 1 .eduapp
// Archetype B (Neo-Brutalist)
// 핵심: P(A|B) ≠ P(B|A), 사전→사후 갱신 시각

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// ---------- 상수 ----------
const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
  line: "#1A1A1A",
  sick: "#C75D2C",
  healthy: "#B89A6F",
  pos: "#1A1A1A",          // 양성 강조 굵은 테두리
};

const POPULATION = 1000;   // 시각용 점 개수
const PREV_MIN = 0.001, PREV_MAX = 0.30;

// ---------- 상태 ----------
const state = {
  mode: 0,                 // 0: 희귀병, 1: 몬티홀, 2: 스팸
  // 시나리오 1
  prevalence: 0.01,        // 0.001 ~ 0.30
  sensitivity: 0.99,
  specificity: 0.99,
  diseaseActive: "prev",   // 활성 슬라이더 키 (←/→ 대응)
  // 시나리오 2
  doors: 3,
  trials: 1000,
  montyAuto: false,
  montyStartTs: 0,
  montyDone: 0,
  montySwitchWins: 0,
  montyStayWins: 0,
  // 시나리오 3
  prior: 0.30,
  pWordSpam: 0.80,
  pWordHam: 0.05,
  spamActive: "prior",
};

// ---------- DOM ----------
const tabs = Array.from(document.querySelectorAll(".ea-tab"));
const panels = [0, 1, 2].map((i) => document.getElementById(`panel-${i}`));

const prevSlider = document.getElementById("prevSlider");
const prevVal = document.getElementById("prevVal");
const sensSlider = document.getElementById("sensSlider");
const sensVal = document.getElementById("sensVal");
const specSlider = document.getElementById("specSlider");
const specVal = document.getElementById("specVal");

const doorSlider = document.getElementById("doorSlider");
const doorVal = document.getElementById("doorVal");
const trialSlider = document.getElementById("trialSlider");
const trialVal = document.getElementById("trialVal");
const autoMontyBtn = document.getElementById("autoMonty");
const resetMontyBtn = document.getElementById("resetMonty");

const priorSlider = document.getElementById("priorSlider");
const priorValEl = document.getElementById("priorVal");
const pwsSlider = document.getElementById("pwsSlider");
const pwsVal = document.getElementById("pwsVal");
const pwhSlider = document.getElementById("pwhSlider");
const pwhVal = document.getElementById("pwhVal");

const resetAllBtn = document.getElementById("resetAll");

const resultLabel = document.getElementById("resultLabel");
const resultVal = document.getElementById("resultVal");
const resultSub = document.getElementById("resultSub");
const liveFormula = document.getElementById("liveFormula");
const priorBox = document.getElementById("priorBox");
const posteriorBox = document.getElementById("posteriorBox");
const shockPill = document.getElementById("shockPill");
const coreFormulas = document.getElementById("coreFormulas");

// ---------- 헬퍼 ----------
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function fmtPct(p) {
  if (p == null || isNaN(p)) return "—";
  if (p >= 0.995) return "99.5%+";
  if (p >= 0.1) return (p * 100).toFixed(1) + "%";
  if (p >= 0.001) return (p * 100).toFixed(2) + "%";
  return (p * 100).toFixed(3) + "%";
}

function fmtPctShort(p) {
  if (p == null || isNaN(p)) return "—";
  return (p * 100).toFixed(1) + "%";
}

function fmtFrac(num, den) {
  if (den === 0) return "—";
  return `${num} / ${den}`;
}

// 유병률 슬라이더 매핑: 1..300 → 0.001..0.30 (로그)
function sliderToPrev(v) {
  const t = (v - 1) / 299;
  const lo = Math.log(PREV_MIN), hi = Math.log(PREV_MAX);
  return Math.exp(lo + t * (hi - lo));
}
function prevToSlider(p) {
  const lo = Math.log(PREV_MIN), hi = Math.log(PREV_MAX);
  const t = (Math.log(p) - lo) / (hi - lo);
  return Math.round(1 + t * 299);
}

// 시드 PRNG (재현 가능)
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// ---------- 캔버스 ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  return { w: rect.width, h: rect.height };
}

function clearBg(layout) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, layout.w, layout.h);
}

// ---------- 시나리오 1: 희귀병 검사 ----------
function computeDisease() {
  const { prevalence: prv, sensitivity: sn, specificity: sp } = state;
  // P(+) = sn*prv + (1-sp)*(1-prv)
  const pPosGivenSick = sn;
  const pPosGivenHealthy = 1 - sp;
  const pPos = pPosGivenSick * prv + pPosGivenHealthy * (1 - prv);
  // P(병|+) = sn*prv / P(+)
  const posterior = pPos > 0 ? (sn * prv) / pPos : 0;
  // 카운트 (1000명)
  const N = POPULATION;
  const sickN = Math.round(prv * N);
  const healthyN = N - sickN;
  // true positive
  const tpN = Math.round(sn * sickN);
  const fnN = sickN - tpN;
  // false positive
  const fpN = Math.round((1 - sp) * healthyN);
  const tnN = healthyN - fpN;
  return { pPos, posterior, sickN, healthyN, tpN, fnN, fpN, tnN, N };
}

function drawDisease(layout) {
  const { w, h } = layout;
  clearBg(layout);

  const r = computeDisease();
  // 격자 배치: 50 cols × 20 rows = 1000 점
  const cols = 50, rows = 20;
  const padL = 28, padR = 28, padT = 60, padB = 80;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const cellW = innerW / cols;
  const cellH = innerH / rows;
  const dotSize = Math.max(4, Math.min(cellW, cellH) * 0.62);

  // 제목
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`인구 1000명 · 환자 ${r.sickN}명 (빨강) · 정상 ${r.healthyN}명 (회색)`, padL, 14);
  ctx.font = "700 12px D2Coding, monospace";
  ctx.fillStyle = COLOR.pos;
  ctx.fillText(`양성 ${r.tpN + r.fpN}명 (굵은 테두리) — 그 중 진짜 환자는 ${r.tpN}명`, padL, 34);

  // 점 그리기 — 처음 sickN개는 환자(빨강)
  // 결정론적 분산: 환자를 격자에 균일 분포 (보기 좋게)
  // 우선 모든 점을 healthy로 그린 뒤, sickN개를 결정론적 위치로 sick 표시
  for (let i = 0; i < r.N; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padL + col * cellW + cellW / 2;
    const y = padT + row * cellH + cellH / 2;

    // 환자/정상 결정 — 환자를 균일하게 흩뿌리기
    // i가 sick에 속하는지: round(i * sickN/N) - round((i-1)*sickN/N) === 1
    const isSick = (Math.floor(((i + 1) * r.sickN) / r.N) - Math.floor((i * r.sickN) / r.N)) === 1;

    // 양성 여부 — 각 그룹의 처음 일부는 양성
    let isPos = false;
    if (isSick) {
      // 환자 중 sn 비율은 양성
      const sickIdx = i; // 대략의 인덱스
      // 결정론적: sick 점들 중 처음 (tp/sick) 비율
      // 더 정확히: sick 카운터를 사용
    }
    // 별도 카운터로 처리하기 위해 두 단계로
    drawDot(x, y, dotSize, isSick ? COLOR.sick : COLOR.healthy, false);
  }

  // 양성 강조 — 환자 그룹 중 tpN개 + 정상 그룹 중 fpN개에 굵은 테두리
  let sickCount = 0, healthyCount = 0;
  for (let i = 0; i < r.N; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padL + col * cellW + cellW / 2;
    const y = padT + row * cellH + cellH / 2;
    const isSick = (Math.floor(((i + 1) * r.sickN) / r.N) - Math.floor((i * r.sickN) / r.N)) === 1;

    let isPos = false;
    if (isSick) {
      sickCount++;
      isPos = sickCount <= r.tpN;
    } else {
      healthyCount++;
      isPos = healthyCount <= r.fpN;
    }

    if (isPos) {
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x - dotSize / 2 - 1, y - dotSize / 2 - 1, dotSize + 2, dotSize + 2);
    }
  }

  // 하단 요약 박스
  const summY = h - padB + 10;
  const totalPos = r.tpN + r.fpN;
  ctx.font = "800 13px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = COLOR.ink;
  ctx.fillText("양성 결과 분해:", padL, summY);

  // 막대: TP vs FP 비율
  const barX = padL, barY = summY + 24, barW = w - padL - padR, barH = 28;
  ctx.fillStyle = COLOR.paper2;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(barX, barY, barW, barH);

  if (totalPos > 0) {
    const tpW = barW * (r.tpN / totalPos);
    ctx.fillStyle = COLOR.sick;
    ctx.fillRect(barX, barY, tpW, barH);
    ctx.fillStyle = COLOR.healthy;
    ctx.fillRect(barX + tpW, barY, barW - tpW, barH);
    // 라벨
    ctx.fillStyle = COLOR.paper;
    ctx.font = "800 12px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (tpW > 60) ctx.fillText(`진짜 환자 ${r.tpN}명`, barX + 8, barY + barH / 2);
    ctx.fillStyle = COLOR.ink;
    if (barW - tpW > 60) ctx.fillText(`거짓 양성 ${r.fpN}명`, barX + tpW + 8, barY + barH / 2);

    // 위 텍스트
    ctx.fillStyle = COLOR.ink;
    ctx.font = "700 12px D2Coding, monospace";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`P(병 | +) = ${r.tpN} / ${totalPos} = ${fmtPct(r.posterior)}`, barX, barY - 4);
  }
}

function drawDot(x, y, size, color, _stroked) {
  ctx.fillStyle = color;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

// ---------- 시나리오 2: 몬티 홀 ----------
function drawMonty(layout) {
  const { w, h } = layout;
  clearBg(layout);

  // 상단: N개 문 시각
  const N = state.doors;
  const padL = 30, padR = 30, padT = 50;
  const doorAreaH = Math.min(180, h * 0.36);
  const doorW = Math.min(110, (w - padL - padR) / N - 12);
  const doorH = doorAreaH;
  const totalW = N * doorW + (N - 1) * 12;
  const startX = padL + ((w - padL - padR) - totalW) / 2;
  const doorY = padT;

  // 제목
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`몬티 홀: ${N}개 문 중 1개 자동차 — 사회자가 빈 문 1개 공개 후, 바꾸기 vs 그대로`, padL, 14);

  // 문 그리기
  for (let i = 0; i < N; i++) {
    const dx = startX + i * (doorW + 12);
    // 그림자
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(dx + 6, doorY + 6, doorW, doorH);
    // 문 본체
    ctx.fillStyle = COLOR.mustard;
    ctx.fillRect(dx, doorY, doorW, doorH);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(dx, doorY, doorW, doorH);
    // 손잡이
    ctx.fillStyle = COLOR.ink;
    ctx.beginPath();
    ctx.arc(dx + doorW - 14, doorY + doorH / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // 번호
    ctx.fillStyle = COLOR.ink;
    ctx.font = "800 24px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), dx + doorW / 2, doorY + doorH / 2);
  }

  // 막대 영역 (하단)
  const barTop = doorY + doorH + 40;
  const barAreaW = w - padL - padR;
  const barAreaH = h - barTop - 50;
  const barW = Math.min(180, barAreaW / 2 - 30);
  const totalRuns = state.montyDone;
  const switchRate = totalRuns > 0 ? state.montySwitchWins / totalRuns : 0;
  const stayRate = totalRuns > 0 ? state.montyStayWins / totalRuns : 0;
  const theoSwitch = (N - 1) / N;     // 바꾸기 이론 승률
  const theoStay = 1 / N;             // 그대로 이론 승률

  const cx = padL + (w - padL - padR) / 2;
  const switchX = cx - barW - 30;
  const stayX = cx + 30;
  const baseY = barTop + barAreaH;

  function drawBar(x, label, rate, theo, color) {
    // 빈 박스
    ctx.fillStyle = COLOR.paper2;
    ctx.fillRect(x, barTop, barW, barAreaH);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, barTop, barW, barAreaH);
    // 채우기
    const fillH = barAreaH * rate;
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - fillH, barW, fillH);
    // 이론선
    const theoY = baseY - barAreaH * theo;
    ctx.strokeStyle = COLOR.ink;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 6, theoY);
    ctx.lineTo(x + barW + 6, theoY);
    ctx.stroke();
    ctx.setLineDash([]);
    // 이론값 라벨
    ctx.fillStyle = COLOR.ink;
    ctx.font = "700 11px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`이론 ${(theo * 100).toFixed(1)}%`, x + barW + 10, theoY);
    // 라벨
    ctx.font = "800 14px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = COLOR.ink;
    ctx.fillText(label, x + barW / 2, baseY + 8);
    // 실측 비율
    ctx.font = "800 22px D2Coding, monospace";
    ctx.fillStyle = color;
    ctx.fillText(`${(rate * 100).toFixed(1)}%`, x + barW / 2, barTop - 26);
  }

  drawBar(switchX, "바꾸기 (Switch)", switchRate, theoSwitch, COLOR.hot);
  drawBar(stayX, "그대로 (Stay)", stayRate, theoStay, COLOR.sage);

  // 진행 표시
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`시뮬 ${totalRuns} / ${state.trials} 회 · 직관: 50/50? · 실제: ${(theoSwitch*100).toFixed(0)}/${(theoStay*100).toFixed(0)}`, w / 2, h - 14);
}

// 몬티 홀 한 라운드 (시드 PRNG 사용)
const montyRng = seededRandom(20260427);
function runMontyRound() {
  const N = state.doors;
  const car = Math.floor(montyRng() * N);
  const pick = Math.floor(montyRng() * N);
  // 사회자가 자동차 아닌 다른 문 1개 공개 — switch는 사회자가 공개하지 않은 다른 문 중 무작위 1개를 선택
  // 결과:
  //  - stay 승: pick === car
  //  - switch 승: 그 외 (사회자가 공개하지 않은 비-자동차 문이 1개 이상 있고, 결국 switch는 자동차 문으로 향함 — 표준 몬티 홀)
  // 단, N>3에서는 사회자가 무작위로 비-자동차 문 1개를 공개, switch는 남은 비공개 (N-2)개 중 하나로 무작위 변경 → 공식: P(switch win) = (N-1)/(N*(N-2))? — 표준 정의는 사회자가 공개한 것을 제외한 모든 문 중 하나로 변경.
  // 여기서는 표준 정의: switch는 무작위로 다른 비공개 문 1개로 변경
  const stayWin = (pick === car);
  // switch: 비공개·비픽 문들 중 자동차가 있을 확률 = (1 - stay)
  // 사회자가 비-자동차 문 1개 공개 후, 남은 (N-2)개 비공개 문 중 무작위 1개로 변경 → switch가 자동차일 확률은 (N-1) / (N*(N-2)) ... 이지만 더 직관적으로 시뮬레이션:
  let switchWin;
  if (stayWin) {
    // 자동차가 픽이면 사회자는 비-자동차 문 (N-1)개 중 1개 공개. 변경하면 (N-2)개 중 무작위 → 모두 비-자동차이므로 switch 패.
    switchWin = false;
  } else {
    // 자동차가 아닌 다른 문에 있음. 사회자는 자동차도 픽도 아닌 (N-2)개 중 1개 공개. 변경 시 남은 (N-2)개 중 1개 무작위. 그 중 1개가 자동차 → 1/(N-2) 확률
    switchWin = montyRng() < 1 / (N - 2);
  }
  if (stayWin) state.montyStayWins++;
  if (switchWin) state.montySwitchWins++;
  state.montyDone++;
}

// ---------- 시나리오 3: 스팸 필터 ----------
function computeSpam() {
  const { prior: pr, pWordSpam: pws, pWordHam: pwh } = state;
  // P(word) = pws*pr + pwh*(1-pr)
  const pWord = pws * pr + pwh * (1 - pr);
  // posterior = pws * pr / pWord
  const posterior = pWord > 0 ? (pws * pr) / pWord : 0;
  // likelihood ratio
  const lr = pwh > 0 ? pws / pwh : Infinity;
  return { pWord, posterior, lr };
}

function drawSpam(layout) {
  const { w, h } = layout;
  clearBg(layout);

  const r = computeSpam();
  const padL = 40, padR = 40, padT = 50;

  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`스팸 필터: 단어 등장 → 사전 P(스팸) 갱신`, padL, 14);

  // 두 막대: 사전 vs 사후 (큰 시각)
  const barW = Math.min(140, (w - padL - padR) / 5);
  const barAreaH = Math.min(380, h - 200);
  const barTop = padT + 40;
  const baseY = barTop + barAreaH;

  // 1) 사전 P(스팸)
  // 2) 사후 P(스팸 | 단어)
  // 시각: 가운데 큰 화살표
  const cx = w / 2;
  const x1 = cx - 180;
  const x2 = cx + 40;

  function drawProbBar(x, label, p, color) {
    ctx.fillStyle = COLOR.paper2;
    ctx.fillRect(x, barTop, barW, barAreaH);
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, barTop, barW, barAreaH);
    const fillH = barAreaH * p;
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - fillH, barW, fillH);
    // 그림자 효과 — 박스 우하단
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(x + barW, barTop + 4, 6, barAreaH);
    ctx.fillRect(x + 4, baseY, barW + 2, 6);

    // 위 라벨
    ctx.fillStyle = COLOR.ink;
    ctx.font = "800 13px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(label, x + barW / 2, barTop - 30);
    ctx.font = "800 22px D2Coding, monospace";
    ctx.fillStyle = color;
    ctx.fillText(`${(p * 100).toFixed(1)}%`, x + barW / 2, barTop - 8);

    // 아래 라벨
    ctx.fillStyle = COLOR.ink;
    ctx.font = "700 11px D2Coding, monospace";
    ctx.fillText("스팸일 확률", x + barW / 2, baseY + 18);
  }

  drawProbBar(x1, "사전 P(스팸)", state.prior, COLOR.soft);
  drawProbBar(x2, "사후 P(스팸|단어)", r.posterior, COLOR.hot);

  // 화살표
  const arrY = barTop + barAreaH / 2;
  const arrX1 = x1 + barW + 18;
  const arrX2 = x2 - 18;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(arrX1, arrY);
  ctx.lineTo(arrX2 - 12, arrY);
  ctx.stroke();
  // 화살표 머리
  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  ctx.moveTo(arrX2, arrY);
  ctx.lineTo(arrX2 - 14, arrY - 10);
  ctx.lineTo(arrX2 - 14, arrY + 10);
  ctx.closePath();
  ctx.fill();

  // 화살표 라벨 (likelihood ratio)
  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const lrTxt = isFinite(r.lr) ? `LR = ${r.lr.toFixed(2)}` : "LR = ∞";
  ctx.fillText(lrTxt, (arrX1 + arrX2) / 2, arrY - 14);
  ctx.font = "700 10px D2Coding, monospace";
  ctx.fillText("(우도비)", (arrX1 + arrX2) / 2, arrY + 24);

  // 하단 분해
  const sumY = baseY + 50;
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`P(단어) = P(단어|스팸)·P(스팸) + P(단어|햄)·P(햄)`, padL, sumY);
  ctx.fillText(`        = ${fmtPctShort(state.pWordSpam)} × ${fmtPctShort(state.prior)} + ${fmtPctShort(state.pWordHam)} × ${fmtPctShort(1 - state.prior)} = ${fmtPctShort(r.pWord)}`, padL, sumY + 18);
}

// ---------- 메인 렌더 ----------
function render() {
  fitCanvas();
  const layout = getLayout();
  if (state.mode === 0) drawDisease(layout);
  else if (state.mode === 1) drawMonty(layout);
  else drawSpam(layout);
  updateStatus();
}

// ---------- KaTeX ----------
let katexReady = false;

function k(tex, dm) {
  if (!katexReady || typeof window.katex === "undefined") return tex;
  try {
    return window.katex.renderToString(tex, { throwOnError: false, displayMode: !!dm });
  } catch (_) { return tex; }
}

function renderCoreFormulas() {
  if (!katexReady) return;
  coreFormulas.innerHTML = `
    <div class="h">조건부확률 정의</div>
    <div>${k("P(A \\mid B) = \\dfrac{P(A \\cap B)}{P(B)}", false)}</div>
    <div class="h">곱셈정리</div>
    <div>${k("P(A \\cap B) = P(A \\mid B) \\cdot P(B) = P(B \\mid A) \\cdot P(A)", false)}</div>
    <div class="h">베이즈 정리</div>
    <div>${k("P(A \\mid B) = \\dfrac{P(B \\mid A) \\, P(A)}{P(B)}", true)}</div>
    <div class="h">전확률 정리</div>
    <div>${k("P(B) = P(B \\mid A) P(A) + P(B \\mid A^c) P(A^c)", false)}</div>
    <div class="h">독립</div>
    <div>${k("A,B \\text{ 독립} \\iff P(A \\cap B) = P(A) P(B)", false)}</div>
  `;
}

// ---------- 상태 업데이트 ----------
function updateStatus() {
  if (!katexReady) return;

  if (state.mode === 0) {
    const r = computeDisease();
    resultLabel.textContent = "$P(\\text{병} \\mid +)$ — 양성일 때 실제 병일 확률";
    resultVal.textContent = fmtPct(r.posterior);
    resultSub.innerHTML = `진짜 환자 ${r.tpN} / 양성 ${r.tpN + r.fpN}명`;
    priorBox.textContent = fmtPct(state.prevalence);
    posteriorBox.textContent = fmtPct(r.posterior);
    const sn = state.sensitivity, sp = state.specificity, prv = state.prevalence;
    const pPos = r.pPos;
    liveFormula.innerHTML = `
      <span class="lbl">단계별 베이즈 계산</span>
      <div class="step">${k(`P(+) = P(+|\\text{병})P(\\text{병}) + P(+|\\text{정상})P(\\text{정상})`, false)}</div>
      <div class="step">${k(`\\quad = ${sn.toFixed(2)} \\cdot ${prv.toFixed(4)} + ${(1 - sp).toFixed(2)} \\cdot ${(1 - prv).toFixed(4)} = ${pPos.toFixed(4)}`, false)}</div>
      <div class="step">${k(`P(\\text{병}|+) = \\dfrac{P(+|\\text{병}) P(\\text{병})}{P(+)} = \\dfrac{${(sn * prv).toFixed(5)}}{${pPos.toFixed(4)}} = ${(r.posterior).toFixed(4)}`, false)}</div>
    `;

    const ratio = state.prevalence > 0 ? r.posterior / state.prevalence : 1;
    if (r.posterior < 0.5 && state.prevalence < 0.05) {
      shockPill.textContent = `사후 / 사전 = ${ratio.toFixed(1)}배 — 직관 충격!`;
      shockPill.className = "pill shock";
    } else {
      shockPill.textContent = `사후 / 사전 = ${ratio.toFixed(2)}배`;
      shockPill.className = "pill";
    }

  } else if (state.mode === 1) {
    const N = state.doors;
    const theoSwitch = (N - 1) / N;
    const switchRate = state.montyDone > 0 ? state.montySwitchWins / state.montyDone : 0;
    resultLabel.textContent = "$P(\\text{자동차} \\mid \\text{바꾸기})$";
    resultVal.textContent = fmtPct(theoSwitch);
    resultSub.innerHTML = `이론 ${(theoSwitch * 100).toFixed(1)}% · 실측 ${(switchRate * 100).toFixed(1)}% (n=${state.montyDone})`;
    priorBox.textContent = fmtPct(1 / N);
    posteriorBox.textContent = fmtPct(theoSwitch);
    liveFormula.innerHTML = `
      <span class="lbl">몬티 홀 베이즈</span>
      <div class="step">${k(`P(\\text{차}|\\text{내문}) = \\dfrac{1}{${N}}, \\quad P(\\text{차}|\\text{바꿈}) = \\dfrac{${N - 1}}{${N}}`, false)}</div>
      <div class="step">${k(`\\text{사회자 정보} \\Rightarrow \\text{표본공간 갱신}`, false)}</div>
      <div class="step">${k(`P(A|B) = \\dfrac{P(B|A)P(A)}{P(B)} \\quad (\\text{조건} = \\text{빈 문 공개})`, false)}</div>
    `;
    if (N === 3) {
      shockPill.textContent = `직관 50% vs 실제 67% — 충격!`;
      shockPill.className = "pill shock";
    } else {
      shockPill.textContent = `${N}문: 1/${N} → ${N - 1}/${N}`;
      shockPill.className = "pill shock";
    }

  } else {
    const r = computeSpam();
    resultLabel.textContent = "$P(\\text{스팸} \\mid \\text{단어})$";
    resultVal.textContent = fmtPct(r.posterior);
    resultSub.innerHTML = `사전 ${fmtPctShort(state.prior)} → 사후 ${fmtPctShort(r.posterior)}`;
    priorBox.textContent = fmtPct(state.prior);
    posteriorBox.textContent = fmtPct(r.posterior);
    const pr = state.prior, pws = state.pWordSpam, pwh = state.pWordHam;
    liveFormula.innerHTML = `
      <span class="lbl">단계별 베이즈 계산</span>
      <div class="step">${k(`P(\\text{단어}) = ${pws.toFixed(2)} \\cdot ${pr.toFixed(2)} + ${pwh.toFixed(2)} \\cdot ${(1 - pr).toFixed(2)} = ${r.pWord.toFixed(4)}`, false)}</div>
      <div class="step">${k(`P(\\text{스팸}|\\text{단어}) = \\dfrac{${pws.toFixed(2)} \\cdot ${pr.toFixed(2)}}{${r.pWord.toFixed(4)}} = ${r.posterior.toFixed(4)}`, false)}</div>
      <div class="step">${k(`A,B \\text{ 독립이라면 } P(A|B) = P(A) \\text{ — 그러나 여기는 종속}`, false)}</div>
    `;
    const delta = r.posterior - state.prior;
    if (Math.abs(delta) > 0.3) {
      shockPill.textContent = `갱신 폭 ${(delta * 100).toFixed(1)}%p — 큰 증거`;
      shockPill.className = "pill shock";
    } else {
      shockPill.textContent = `갱신 폭 ${(delta * 100).toFixed(1)}%p`;
      shockPill.className = "pill";
    }
  }
}

// ---------- rAF dirty 패턴 ----------
let dirty = true;
function markDirty() { dirty = true; }

function loop(ts) {
  // 몬티 홀 자동 시뮬: 매 프레임 일정 횟수 진행
  if (state.montyAuto && state.mode === 1) {
    const remaining = state.trials - state.montyDone;
    const perFrame = Math.max(1, Math.ceil(state.trials / 90));  // 약 1.5초
    const n = Math.min(remaining, perFrame);
    for (let i = 0; i < n; i++) runMontyRound();
    markDirty();
    if (state.montyDone >= state.trials) stopMonty();
  }

  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 입력 ----------
function setMode(m) {
  state.mode = m;
  tabs.forEach((t, i) => t.classList.toggle("active", i === m));
  panels.forEach((p, i) => p.classList.toggle("show", i === m));
  saveState();
  markDirty();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => setMode(parseInt(tab.dataset.mode, 10)));
});

// 시나리오 1 슬라이더
prevSlider.addEventListener("input", () => {
  state.prevalence = sliderToPrev(parseInt(prevSlider.value, 10));
  state.diseaseActive = "prev";
  syncDiseaseUI();
  saveState();
  markDirty();
});
sensSlider.addEventListener("input", () => {
  state.sensitivity = parseInt(sensSlider.value, 10) / 100;
  state.diseaseActive = "sens";
  syncDiseaseUI();
  saveState();
  markDirty();
});
specSlider.addEventListener("input", () => {
  state.specificity = parseInt(specSlider.value, 10) / 100;
  state.diseaseActive = "spec";
  syncDiseaseUI();
  saveState();
  markDirty();
});
document.querySelectorAll("[data-preset-disease]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = btn.dataset.presetDisease;
    if (p === "rare") { state.prevalence = 0.001; state.sensitivity = 0.99; state.specificity = 0.99; }
    else if (p === "common") { state.prevalence = 0.10; state.sensitivity = 0.95; state.specificity = 0.95; }
    syncDiseaseUI();
    saveState();
    markDirty();
  });
});

// 시나리오 2
doorSlider.addEventListener("input", () => {
  state.doors = parseInt(doorSlider.value, 10);
  doorVal.textContent = String(state.doors);
  resetMontyStats();
  saveState();
  markDirty();
});
trialSlider.addEventListener("input", () => {
  state.trials = parseInt(trialSlider.value, 10);
  trialVal.textContent = String(state.trials);
  saveState();
});
autoMontyBtn.addEventListener("click", toggleMonty);
resetMontyBtn.addEventListener("click", () => {
  resetMontyStats();
  markDirty();
});

// 시나리오 3
priorSlider.addEventListener("input", () => {
  state.prior = parseInt(priorSlider.value, 10) / 100;
  state.spamActive = "prior";
  syncSpamUI();
  saveState();
  markDirty();
});
pwsSlider.addEventListener("input", () => {
  state.pWordSpam = parseInt(pwsSlider.value, 10) / 100;
  state.spamActive = "pws";
  syncSpamUI();
  saveState();
  markDirty();
});
pwhSlider.addEventListener("input", () => {
  state.pWordHam = parseInt(pwhSlider.value, 10) / 100;
  state.spamActive = "pwh";
  syncSpamUI();
  saveState();
  markDirty();
});
document.querySelectorAll("[data-preset-spam]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = btn.dataset.presetSpam;
    if (p === "strong") { state.prior = 0.30; state.pWordSpam = 0.90; state.pWordHam = 0.02; }
    else if (p === "weak") { state.prior = 0.30; state.pWordSpam = 0.50; state.pWordHam = 0.30; }
    syncSpamUI();
    saveState();
    markDirty();
  });
});

// 리셋
resetAllBtn.addEventListener("click", () => {
  resetAll();
});

function resetAll() {
  stopMonty();
  state.prevalence = 0.01;
  state.sensitivity = 0.99;
  state.specificity = 0.99;
  state.doors = 3;
  state.trials = 1000;
  state.prior = 0.30;
  state.pWordSpam = 0.80;
  state.pWordHam = 0.05;
  resetMontyStats();
  syncDiseaseUI();
  syncMontyUI();
  syncSpamUI();
  saveState();
  markDirty();
}

function resetMontyStats() {
  state.montyDone = 0;
  state.montySwitchWins = 0;
  state.montyStayWins = 0;
}

function startMonty() {
  resetMontyStats();
  state.montyAuto = true;
  state.montyStartTs = performance.now();
  autoMontyBtn.textContent = "■ 정지";
  autoMontyBtn.classList.add("active");
  markDirty();
}
function stopMonty() {
  state.montyAuto = false;
  autoMontyBtn.textContent = "▶ 자동 시뮬 (A)";
  autoMontyBtn.classList.remove("active");
}
function toggleMonty() {
  if (state.montyAuto) stopMonty();
  else startMonty();
}

// UI 동기화
function syncDiseaseUI() {
  prevSlider.value = String(prevToSlider(state.prevalence));
  sensSlider.value = String(Math.round(state.sensitivity * 100));
  specSlider.value = String(Math.round(state.specificity * 100));
  prevVal.textContent = fmtPct(state.prevalence);
  sensVal.textContent = fmtPctShort(state.sensitivity);
  specVal.textContent = fmtPctShort(state.specificity);
  // 활성 라벨 강조
  document.querySelectorAll('#panel-0 .label').forEach((el) => {
    el.classList.toggle("active", el.dataset.active === state.diseaseActive);
  });
}
function syncMontyUI() {
  doorSlider.value = String(state.doors);
  doorVal.textContent = String(state.doors);
  trialSlider.value = String(state.trials);
  trialVal.textContent = String(state.trials);
}
function syncSpamUI() {
  priorSlider.value = String(Math.round(state.prior * 100));
  pwsSlider.value = String(Math.round(state.pWordSpam * 100));
  pwhSlider.value = String(Math.round(state.pWordHam * 100));
  priorValEl.textContent = fmtPctShort(state.prior);
  pwsVal.textContent = fmtPctShort(state.pWordSpam);
  pwhVal.textContent = fmtPctShort(state.pWordHam);
  document.querySelectorAll('#panel-2 .label').forEach((el) => {
    el.classList.toggle("active", el.dataset.active === state.spamActive);
  });
}

// 키보드
window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.target instanceof HTMLTextAreaElement) return;
  let handled = true;
  if (e.key === "1") setMode(0);
  else if (e.key === "2") setMode(1);
  else if (e.key === "3") setMode(2);
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const big = e.shiftKey ? 5 : 1;
    bumpActive(dir * big);
  } else if (e.key === "a" || e.key === "A") {
    if (state.mode === 1) toggleMonty();
  } else if (e.key === "r" || e.key === "R") {
    resetAll();
  } else {
    handled = false;
  }
  if (handled) e.preventDefault();
});

function bumpActive(delta) {
  if (state.mode === 0) {
    if (state.diseaseActive === "prev") {
      const cur = parseInt(prevSlider.value, 10);
      prevSlider.value = String(clamp(cur + delta, 1, 300));
      state.prevalence = sliderToPrev(parseInt(prevSlider.value, 10));
    } else if (state.diseaseActive === "sens") {
      state.sensitivity = clamp(state.sensitivity + delta * 0.01, 0.50, 1.0);
    } else if (state.diseaseActive === "spec") {
      state.specificity = clamp(state.specificity + delta * 0.01, 0.50, 1.0);
    }
    syncDiseaseUI();
  } else if (state.mode === 1) {
    state.doors = clamp(state.doors + delta, 3, 10);
    resetMontyStats();
    syncMontyUI();
  } else {
    if (state.spamActive === "prior") state.prior = clamp(state.prior + delta * 0.01, 0.01, 0.99);
    else if (state.spamActive === "pws") state.pWordSpam = clamp(state.pWordSpam + delta * 0.01, 0.01, 0.99);
    else if (state.spamActive === "pwh") state.pWordHam = clamp(state.pWordHam + delta * 0.01, 0.01, 0.99);
    syncSpamUI();
  }
  saveState();
  markDirty();
}

window.addEventListener("resize", markDirty);

// ---------- 영속화 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      mode: state.mode,
      prevalence: state.prevalence,
      sensitivity: state.sensitivity,
      specificity: state.specificity,
      doors: state.doors,
      trials: state.trials,
      prior: state.prior,
      pWordSpam: state.pWordSpam,
      pWordHam: state.pWordHam,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.mode === "number") state.mode = clamp(Math.round(s.mode), 0, 2);
      if (typeof s.prevalence === "number") state.prevalence = clamp(s.prevalence, PREV_MIN, PREV_MAX);
      if (typeof s.sensitivity === "number") state.sensitivity = clamp(s.sensitivity, 0.5, 1.0);
      if (typeof s.specificity === "number") state.specificity = clamp(s.specificity, 0.5, 1.0);
      if (typeof s.doors === "number") state.doors = clamp(Math.round(s.doors), 3, 10);
      if (typeof s.trials === "number") state.trials = clamp(Math.round(s.trials), 100, 3000);
      if (typeof s.prior === "number") state.prior = clamp(s.prior, 0.01, 0.99);
      if (typeof s.pWordSpam === "number") state.pWordSpam = clamp(s.pWordSpam, 0.01, 0.99);
      if (typeof s.pWordHam === "number") state.pWordHam = clamp(s.pWordHam, 0.01, 0.99);
    }
  } catch (_) {}
}

// ---------- 부트스트랩 ----------
function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderCoreFormulas();
    markDirty();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      renderCoreFormulas();
      markDirty();
    } else if (tries > 60) {
      clearInterval(t);
      markDirty();
    }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    setMode(state.mode);
    syncDiseaseUI();
    syncMontyUI();
    syncSpamUI();
    ensureKatex();
  });
} else {
  setMode(state.mode);
  syncDiseaseUI();
  syncMontyUI();
  syncSpamUI();
  ensureKatex();
}

// 초기
syncDiseaseUI();
syncMontyUI();
syncSpamUI();
markDirty();
requestAnimationFrame(loop);
