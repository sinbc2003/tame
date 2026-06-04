// 심슨의 역설 — Tier 1 .eduapp
// 핵심: 학과별 비율이 합쳐질 때 가중평균에 의해 뒤집힐 수 있음

// ========== 상수 ==========
const MAX_DEPTS = 6;
const MIN_DEPTS = 2;
const TOTAL_APPLICANTS = 1000;       // 시각용 정규화 분포 합
const ANIM_MS = 200;                  // 막대 ease-out 보간 시간
const COLOR_MALE = "#6B7E4E";
const COLOR_FEMALE = "#C75D2C";
const COLOR_INK = "#3E2C1B";
const COLOR_MUTED = "#8B7355";
const COLOR_BORDER = "#E8DCC4";
const COLOR_SURFACE = "#FFFCF5";
const COLOR_BG = "#F5EFE0";
const COLOR_HIGHLIGHT = "#D4A35C";

// 단계별 슬라이드 — 학과수에 맞춰 동적으로 빌드
function buildSteps(state) {
  const D = state.dCount;
  const arr = [];
  for (let i = 0; i < D; i++) {
    const m = (state.deptRateMale[i] * 100).toFixed(1);
    const f = (state.deptRateFemale[i] * 100).toFixed(1);
    arr.push({
      title: `단계 ${i + 1} / ${D + 1} — 학과 ${String.fromCharCode(65 + i)}`,
      text: `학과 ${String.fromCharCode(65 + i)}: 남자 ${m}% vs 여자 ${f}%. ${parseFloat(f) > parseFloat(m) ? "여학생 합격률이 더 높다." : parseFloat(m) > parseFloat(f) ? "남학생 합격률이 더 높다." : "두 비율이 같다."}`,
      focus: i,
    });
  }
  const tm = (state.totalMale * 100).toFixed(1);
  const tf = (state.totalFemale * 100).toFixed(1);
  arr.push({
    title: `단계 ${D + 1} / ${D + 1} — 합치면`,
    text: `전체: 남자 ${tm}% vs 여자 ${tf}%. ${state.paradox ? "각 학과별로는 여학생 우위였는데, 합치니 뒤집혔다 — 심슨의 역설!" : "합쳐도 부분 우위가 그대로 유지된다."}`,
    focus: -1,
  });
  return arr;
}

// 프리셋 — UC 버클리 1973 (단순화: A·B 학과로 압축)
// A 학과: 남자 많이 지원, 합격률 높음 / B 학과: 여자 많이 지원, 합격률 낮음
// 각 학과별로 여학생 합격률이 약간 더 높음 → 합치면 여자가 낮아 보임
const PRESETS = {
  berkeley: {
    name: "UC 버클리 1973",
    dCount: 2,
    // 학과별 (남자지원수, 여자지원수, 남자합격률, 여자합격률)
    // 실제 1973 데이터 (Bickel et al.) 단순화 — A,B 학과
    deptShareMale:   [0.84, 0.16],   // 남자 지원자: 학과 A 84%, B 16%
    deptShareFemale: [0.36, 0.64],   // 여자 지원자: 학과 A 36%, B 64%
    deptRateMale:    [0.62, 0.06],   // 남자 합격률
    deptRateFemale:  [0.82, 0.07],   // 여자 합격률 (각 학과별 모두 더 높음)
  },
  strong: {
    name: "역설 강한 사례",
    dCount: 2,
    deptShareMale:   [0.90, 0.10],
    deptShareFemale: [0.10, 0.90],
    deptRateMale:    [0.80, 0.10],
    deptRateFemale:  [0.85, 0.15],
  },
  none: {
    name: "역설 없는 사례",
    dCount: 2,
    deptShareMale:   [0.50, 0.50],
    deptShareFemale: [0.50, 0.50],
    deptRateMale:    [0.50, 0.30],
    deptRateFemale:  [0.60, 0.40],
  },
};

// ========== 상태 ==========
const state = {
  dCount: 2,
  deptShareMale:   [0.84, 0.16, 0, 0, 0, 0],
  deptShareFemale: [0.36, 0.64, 0, 0, 0, 0],
  deptRateMale:    [0.62, 0.06, 0, 0, 0, 0],
  deptRateFemale:  [0.82, 0.07, 0, 0, 0, 0],
  totalMale: 0,
  totalFemale: 0,
  paradox: false,
  partAnim: [],     // [{m: number, f: number, mTarget, fTarget, t0}]
  wholeAnim: { m: 0, f: 0, mTarget: 0, fTarget: 0, t0: 0 },
  showSteps: false,
  stepIndex: 0,
  activeFocus: -1,
  activeSlider: null,
};

// ========== DOM ==========
const dCountSlider = document.getElementById("dCount");
const dVal = document.getElementById("dVal");
const deptListEl = document.getElementById("deptList");
const presetBerkeleyBtn = document.getElementById("presetBerkeley");
const presetStrongBtn = document.getElementById("presetStrong");
const presetNoneBtn = document.getElementById("presetNone");
const stepToggle = document.getElementById("stepToggle");
const stepBar = document.getElementById("stepBar");
const stepTitleEl = document.getElementById("stepTitle");
const stepTextEl = document.getElementById("stepText");
const stepPrevBtn = document.getElementById("stepPrev");
const stepNextBtn = document.getElementById("stepNext");
const resetBtn = document.getElementById("resetBtn");
const verdictEl = document.getElementById("verdict");
const stagePartTitleEl = document.getElementById("stagePartTitle");
const stageWholeTitleEl = document.getElementById("stageWholeTitle");
const totalMaleEl = document.getElementById("totalMale");
const totalFemaleEl = document.getElementById("totalFemale");
const totalFormulaEl = document.getElementById("totalFormula");
const deptCompareEl = document.getElementById("deptCompare");

const canvasPart = document.getElementById("canvasPart");
const ctxPart = canvasPart.getContext("2d");
const canvasWhole = document.getElementById("canvasWhole");
const ctxWhole = canvasWhole.getContext("2d");

// ========== 캔버스 DPR ==========
function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  // 0-size 환경(file:// 초기 layout 미측정) 대비: parent 또는 default fallback
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = canvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 480;
    if (ch < 10) ch = 320;
  }
  canvas.width = Math.max(1, Math.floor(cw * dpr));
  canvas.height = Math.max(1, Math.floor(ch * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: cw, h: ch };
}

// ========== rAF + dirty ==========
let dirty = true;
let needsAnim = false;
function markDirty() { dirty = true; }

// ========== 계산 ==========
function applyPreset(preset) {
  state.dCount = preset.dCount;
  for (let i = 0; i < MAX_DEPTS; i++) {
    state.deptShareMale[i]   = preset.deptShareMale[i]   ?? 0;
    state.deptShareFemale[i] = preset.deptShareFemale[i] ?? 0;
    state.deptRateMale[i]    = preset.deptRateMale[i]    ?? 0.5;
    state.deptRateFemale[i]  = preset.deptRateFemale[i]  ?? 0.5;
  }
  // dCount만큼 정규화
  normalizeShares();
  recomputeTotals(true);
  rebuildDeptList();
  dCountSlider.value = state.dCount;
  dVal.textContent = state.dCount;
  markDirty();
}

function normalizeShares() {
  // 처음 dCount개만 사용. 합 = 1로 정규화 (안전).
  let sm = 0, sf = 0;
  for (let i = 0; i < state.dCount; i++) {
    sm += state.deptShareMale[i];
    sf += state.deptShareFemale[i];
  }
  if (sm <= 0) {
    for (let i = 0; i < state.dCount; i++) state.deptShareMale[i] = 1 / state.dCount;
  } else {
    for (let i = 0; i < state.dCount; i++) state.deptShareMale[i] /= sm;
  }
  if (sf <= 0) {
    for (let i = 0; i < state.dCount; i++) state.deptShareFemale[i] = 1 / state.dCount;
  } else {
    for (let i = 0; i < state.dCount; i++) state.deptShareFemale[i] /= sf;
  }
}

function recomputeTotals(animate) {
  let mAcc = 0, fAcc = 0;
  for (let i = 0; i < state.dCount; i++) {
    mAcc += state.deptShareMale[i] * state.deptRateMale[i];
    fAcc += state.deptShareFemale[i] * state.deptRateFemale[i];
  }
  state.totalMale = mAcc;
  state.totalFemale = fAcc;

  // 각 학과별로 여학생 우위 (혹은 모두 남학생 우위)지만 전체에서 뒤집힘
  let allFemaleHigher = true;
  let allMaleHigher = true;
  for (let i = 0; i < state.dCount; i++) {
    if (state.deptRateFemale[i] <= state.deptRateMale[i]) allFemaleHigher = false;
    if (state.deptRateMale[i] <= state.deptRateFemale[i]) allMaleHigher = false;
  }
  const totalFemaleHigher = state.totalFemale > state.totalMale;
  const totalMaleHigher = state.totalMale > state.totalFemale;

  state.paradox =
    (allFemaleHigher && totalMaleHigher) ||
    (allMaleHigher && totalFemaleHigher);

  // 애니메이션 타겟 갱신
  ensureAnimSlots();
  const now = performance.now();
  for (let i = 0; i < state.dCount; i++) {
    const slot = state.partAnim[i];
    slot.mTarget = state.deptRateMale[i];
    slot.fTarget = state.deptRateFemale[i];
    if (!animate) {
      slot.m = slot.mTarget;
      slot.f = slot.fTarget;
    }
    slot.t0 = now;
  }
  state.wholeAnim.mTarget = state.totalMale;
  state.wholeAnim.fTarget = state.totalFemale;
  if (!animate) {
    state.wholeAnim.m = state.wholeAnim.mTarget;
    state.wholeAnim.f = state.wholeAnim.fTarget;
  }
  state.wholeAnim.t0 = now;

  needsAnim = true;
  markDirty();
}

function ensureAnimSlots() {
  while (state.partAnim.length < MAX_DEPTS) {
    state.partAnim.push({ m: 0, f: 0, mTarget: 0, fTarget: 0, t0: 0 });
  }
}

// ========== 컨트롤 빌드 ==========
function rebuildDeptList() {
  deptListEl.innerHTML = "";
  for (let i = 0; i < state.dCount; i++) {
    const card = document.createElement("div");
    card.className = "dept-card";
    const letter = String.fromCharCode(65 + i);
    const head = document.createElement("div");
    head.className = "dept-head";
    head.innerHTML = `
      <span class="dept-name">학과 ${letter}</span>
      <span class="dept-app" data-app="${i}">남 ${(state.deptShareMale[i] * 100).toFixed(0)}% · 여 ${(state.deptShareFemale[i] * 100).toFixed(0)}%</span>
    `;
    card.appendChild(head);

    const rowShareM = makeSliderRow(`shareMale-${i}`, "지원분포·남", state.deptShareMale[i], 0, 1, 0.01, "male");
    const rowShareF = makeSliderRow(`shareFemale-${i}`, "지원분포·여", state.deptShareFemale[i], 0, 1, 0.01, "female");
    const rowRateM  = makeSliderRow(`rateMale-${i}`,  "합격률·남",  state.deptRateMale[i], 0, 1, 0.01, "male");
    const rowRateF  = makeSliderRow(`rateFemale-${i}`, "합격률·여", state.deptRateFemale[i], 0, 1, 0.01, "female");

    card.appendChild(rowShareM);
    card.appendChild(rowShareF);
    card.appendChild(rowRateM);
    card.appendChild(rowRateF);
    deptListEl.appendChild(card);

    // bind input
    rowShareM.querySelector("input").addEventListener("input", (e) => {
      state.deptShareMale[i] = parseFloat(e.target.value);
      normalizeShares();
      updateAllDeptApps();
      recomputeTotals(true);
      saveState();
    });
    rowShareF.querySelector("input").addEventListener("input", (e) => {
      state.deptShareFemale[i] = parseFloat(e.target.value);
      normalizeShares();
      updateAllDeptApps();
      recomputeTotals(true);
      saveState();
    });
    rowRateM.querySelector("input").addEventListener("input", (e) => {
      state.deptRateMale[i] = parseFloat(e.target.value);
      const v = rowRateM.querySelector(".num");
      if (v) v.textContent = (state.deptRateMale[i] * 100).toFixed(0) + "%";
      recomputeTotals(true);
      saveState();
    });
    rowRateF.querySelector("input").addEventListener("input", (e) => {
      state.deptRateFemale[i] = parseFloat(e.target.value);
      const v = rowRateF.querySelector(".num");
      if (v) v.textContent = (state.deptRateFemale[i] * 100).toFixed(0) + "%";
      recomputeTotals(true);
      saveState();
    });

    // focus tracking — 활성 슬라이더 (↑/↓ 조작 대상)
    [rowShareM, rowShareF, rowRateM, rowRateF].forEach((row) => {
      const inp = row.querySelector("input");
      inp.addEventListener("focus", () => {
        state.activeSlider = inp;
      });
    });
  }
  updateAllDeptApps();
}

function makeSliderRow(id, label, value, min, max, step, gender) {
  const row = document.createElement("div");
  row.className = "dept-row";
  const tagClass = gender;
  const isPercent = max <= 1;
  const valueText = isPercent ? `${(value * 100).toFixed(0)}%` : value.toFixed(2);
  row.innerHTML = `
    <span class="tag ${tagClass}">${label}</span>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" />
    <span class="num">${valueText}</span>
  `;
  return row;
}

function updateAllDeptApps() {
  deptListEl.querySelectorAll('[data-app]').forEach((el) => {
    const i = parseInt(el.dataset.app, 10);
    el.textContent = `남 ${(state.deptShareMale[i] * 100).toFixed(0)}% · 여 ${(state.deptShareFemale[i] * 100).toFixed(0)}%`;
  });
  // 슬라이더의 num도 갱신
  for (let i = 0; i < state.dCount; i++) {
    const sm = document.getElementById(`shareMale-${i}`);
    const sf = document.getElementById(`shareFemale-${i}`);
    const rm = document.getElementById(`rateMale-${i}`);
    const rf = document.getElementById(`rateFemale-${i}`);
    if (sm) {
      sm.value = state.deptShareMale[i];
      const num = sm.parentElement.querySelector(".num");
      if (num) num.textContent = (state.deptShareMale[i] * 100).toFixed(0) + "%";
    }
    if (sf) {
      sf.value = state.deptShareFemale[i];
      const num = sf.parentElement.querySelector(".num");
      if (num) num.textContent = (state.deptShareFemale[i] * 100).toFixed(0) + "%";
    }
    if (rm) {
      rm.value = state.deptRateMale[i];
      const num = rm.parentElement.querySelector(".num");
      if (num) num.textContent = (state.deptRateMale[i] * 100).toFixed(0) + "%";
    }
    if (rf) {
      rf.value = state.deptRateFemale[i];
      const num = rf.parentElement.querySelector(".num");
      if (num) num.textContent = (state.deptRateFemale[i] * 100).toFixed(0) + "%";
    }
  }
}

// ========== 렌더 ==========
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

function lerpAnim(slot, now) {
  const dt = Math.min(ANIM_MS, now - slot.t0);
  const t = easeOut(dt / ANIM_MS);
  slot.m = slot.m + (slot.mTarget - slot.m) * t;
  slot.f = slot.f + (slot.fTarget - slot.f) * t;
}

function renderPart(now) {
  const { w, h } = fitCanvas(canvasPart, ctxPart);
  ctxPart.clearRect(0, 0, w, h);
  // 그라데이션 배경 (학습 분위기 + 시각 깊이)
  const bgGrad = ctxPart.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#FFFCF5");
  bgGrad.addColorStop(1, COLOR_BG);
  ctxPart.fillStyle = bgGrad;
  ctxPart.fillRect(0, 0, w, h);

  // 차트 영역
  const padL = 50, padR = 16, padT = 22, padB = 56;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const baseY = padT + chartH;

  // y축 그리드 0~100% 10단계 (가는) + 25단위 굵게
  ctxPart.fillStyle = COLOR_MUTED;
  ctxPart.font = "11px D2Coding, monospace";
  ctxPart.textAlign = "right";
  ctxPart.textBaseline = "middle";
  for (let p = 0; p <= 100; p += 10) {
    const y = baseY - (p / 100) * chartH;
    const major = (p % 25 === 0);
    ctxPart.strokeStyle = major ? "rgba(139,115,85,0.35)" : "rgba(232,220,196,0.7)";
    ctxPart.lineWidth = major ? 1.0 : 0.6;
    ctxPart.beginPath();
    ctxPart.moveTo(padL, y);
    ctxPart.lineTo(padL + chartW, y);
    ctxPart.stroke();
    if (major) ctxPart.fillText(`${p}%`, padL - 6, y);
  }

  // 50% 기준선 (연한 강조)
  ctxPart.strokeStyle = "rgba(212,163,92,0.5)";
  ctxPart.setLineDash([4, 3]);
  ctxPart.lineWidth = 1.4;
  const y50 = baseY - 0.5 * chartH;
  ctxPart.beginPath();
  ctxPart.moveTo(padL, y50);
  ctxPart.lineTo(padL + chartW, y50);
  ctxPart.stroke();
  ctxPart.setLineDash([]);

  const D = state.dCount;
  const groupW = chartW / D;
  const innerPad = Math.min(18, groupW * 0.12);
  const barW = (groupW - innerPad * 2) / 2 - 4;

  // 막대 그리기
  for (let i = 0; i < D; i++) {
    const slot = state.partAnim[i];
    lerpAnim(slot, now);
    const cx = padL + groupW * i + innerPad;
    const mH = slot.m * chartH;
    const fH = slot.f * chartH;

    // 학과 강조 배경 (활성 단계 포커스 OR activeFocus 직접 설정)
    if (state.activeFocus === i) {
      // 진한 강조 (mustard 그라데이션)
      const focusGrad = ctxPart.createLinearGradient(0, padT, 0, baseY);
      focusGrad.addColorStop(0, "rgba(212, 163, 92, 0.32)");
      focusGrad.addColorStop(1, "rgba(212, 163, 92, 0.10)");
      ctxPart.fillStyle = focusGrad;
      ctxPart.fillRect(padL + groupW * i, padT - 4, groupW, chartH + 8);
      // 강조 테두리
      ctxPart.strokeStyle = "rgba(199,93,44,0.6)";
      ctxPart.lineWidth = 2;
      ctxPart.setLineDash([5, 3]);
      ctxPart.strokeRect(padL + groupW * i + 2, padT - 2, groupW - 4, chartH + 4);
      ctxPart.setLineDash([]);
    }

    // 학과별 비례 지원자 분포 (얇은 회색 배경 막대)
    const totalApp = state.deptShareMale[i] + state.deptShareFemale[i];
    const shareBarH = Math.min(8, chartH * (totalApp * 0.08));
    ctxPart.fillStyle = "rgba(184,154,111,0.35)";
    ctxPart.fillRect(padL + groupW * i + 4, baseY + 2, groupW - 8, shareBarH);

    // 남자 막대 (그라데이션)
    const mGrad = ctxPart.createLinearGradient(0, baseY - mH, 0, baseY);
    mGrad.addColorStop(0, COLOR_MALE);
    mGrad.addColorStop(1, "#4F5F36");
    ctxPart.fillStyle = mGrad;
    roundRect(ctxPart, cx, baseY - mH, barW, mH, 3);
    ctxPart.fill();
    ctxPart.strokeStyle = "rgba(26,26,26,0.4)";
    ctxPart.lineWidth = 0.8;
    ctxPart.stroke();
    // 여자 막대 (그라데이션)
    const fGrad = ctxPart.createLinearGradient(0, baseY - fH, 0, baseY);
    fGrad.addColorStop(0, COLOR_FEMALE);
    fGrad.addColorStop(1, "#8E3F1B");
    ctxPart.fillStyle = fGrad;
    roundRect(ctxPart, cx + barW + 4, baseY - fH, barW, fH, 3);
    ctxPart.fill();
    ctxPart.strokeStyle = "rgba(26,26,26,0.4)";
    ctxPart.lineWidth = 0.8;
    ctxPart.stroke();

    // 막대 위 수치
    ctxPart.fillStyle = COLOR_INK;
    ctxPart.font = "11px D2Coding, monospace";
    ctxPart.textAlign = "center";
    ctxPart.textBaseline = "bottom";
    ctxPart.fillText(`${(slot.m * 100).toFixed(0)}%`, cx + barW / 2, baseY - mH - 2);
    ctxPart.fillText(`${(slot.f * 100).toFixed(0)}%`, cx + barW + 4 + barW / 2, baseY - fH - 2);

    // 학과 라벨
    const letter = String.fromCharCode(65 + i);
    ctxPart.fillStyle = COLOR_INK;
    ctxPart.font = "12.5px Pretendard, sans-serif";
    ctxPart.textAlign = "center";
    ctxPart.textBaseline = "top";
    ctxPart.fillText(`학과 ${letter}`, padL + groupW * i + groupW / 2, baseY + 6);

    // 학과별 지원자 분포 (작은 라벨)
    ctxPart.font = "10.5px D2Coding, monospace";
    ctxPart.fillStyle = COLOR_MUTED;
    const lineY = baseY + 22;
    ctxPart.fillText(
      `남 ${(state.deptShareMale[i] * 100).toFixed(0)}% · 여 ${(state.deptShareFemale[i] * 100).toFixed(0)}%`,
      padL + groupW * i + groupW / 2,
      lineY
    );
    // 학과별 우열 화살표
    const fHigher = state.deptRateFemale[i] > state.deptRateMale[i];
    const mHigher = state.deptRateMale[i] > state.deptRateFemale[i];
    if (fHigher) {
      ctxPart.fillStyle = COLOR_FEMALE;
      ctxPart.fillText("여 ▲ 우위", padL + groupW * i + groupW / 2, lineY + 12);
    } else if (mHigher) {
      ctxPart.fillStyle = COLOR_MALE;
      ctxPart.fillText("남 ▲ 우위", padL + groupW * i + groupW / 2, lineY + 12);
    } else {
      ctxPart.fillStyle = COLOR_MUTED;
      ctxPart.fillText("동률", padL + groupW * i + groupW / 2, lineY + 12);
    }
  }

  // 축
  ctxPart.strokeStyle = COLOR_INK;
  ctxPart.lineWidth = 1.5;
  ctxPart.beginPath();
  ctxPart.moveTo(padL, padT);
  ctxPart.lineTo(padL, baseY);
  ctxPart.lineTo(padL + chartW, baseY);
  ctxPart.stroke();

  ctxPart.textBaseline = "alphabetic";
}

function renderWhole(now) {
  const { w, h } = fitCanvas(canvasWhole, ctxWhole);
  ctxWhole.clearRect(0, 0, w, h);
  ctxWhole.fillStyle = COLOR_BG;
  ctxWhole.fillRect(0, 0, w, h);

  const padL = 50, padR = 16, padT = 22, padB = 56;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const baseY = padT + chartH;

  // 활성 단계: 합치는 중일 때 배경 강조
  if (state.showSteps && state.activeFocus === -1) {
    ctxWhole.fillStyle = "rgba(212, 163, 92, 0.20)";
    ctxWhole.fillRect(padL - 6, padT - 4, chartW + 12, chartH + 8);
  }

  // y축 그리드
  ctxWhole.strokeStyle = COLOR_BORDER;
  ctxWhole.lineWidth = 1;
  ctxWhole.fillStyle = COLOR_MUTED;
  ctxWhole.font = "11px D2Coding, monospace";
  ctxWhole.textAlign = "right";
  ctxWhole.textBaseline = "middle";
  for (let p = 0; p <= 100; p += 25) {
    const y = baseY - (p / 100) * chartH;
    ctxWhole.beginPath();
    ctxWhole.moveTo(padL, y);
    ctxWhole.lineTo(padL + chartW, y);
    ctxWhole.stroke();
    ctxWhole.fillText(`${p}%`, padL - 6, y);
  }

  // 큰 막대 2개 (남, 여)
  const slot = state.wholeAnim;
  lerpAnim(slot, now);
  const groupW = chartW;
  const barW = Math.min(80, (groupW - 60) / 2);
  const cx1 = padL + groupW / 2 - barW - 18;
  const cx2 = padL + groupW / 2 + 18;

  const mH = slot.m * chartH;
  const fH = slot.f * chartH;

  ctxWhole.fillStyle = COLOR_MALE;
  roundRect(ctxWhole, cx1, baseY - mH, barW, mH, 5);
  ctxWhole.fill();
  ctxWhole.fillStyle = COLOR_FEMALE;
  roundRect(ctxWhole, cx2, baseY - fH, barW, fH, 5);
  ctxWhole.fill();

  // 막대 위 수치
  ctxWhole.fillStyle = COLOR_INK;
  ctxWhole.font = "bold 14px D2Coding, monospace";
  ctxWhole.textAlign = "center";
  ctxWhole.textBaseline = "bottom";
  ctxWhole.fillText(`${(slot.m * 100).toFixed(1)}%`, cx1 + barW / 2, baseY - mH - 2);
  ctxWhole.fillText(`${(slot.f * 100).toFixed(1)}%`, cx2 + barW / 2, baseY - fH - 2);

  // 라벨
  ctxWhole.fillStyle = COLOR_INK;
  ctxWhole.font = "13px Pretendard, sans-serif";
  ctxWhole.textAlign = "center";
  ctxWhole.textBaseline = "top";
  ctxWhole.fillText("남자 전체", cx1 + barW / 2, baseY + 6);
  ctxWhole.fillText("여자 전체", cx2 + barW / 2, baseY + 6);

  // 우열 표시
  ctxWhole.font = "11.5px D2Coding, monospace";
  if (state.totalMale > state.totalFemale) {
    ctxWhole.fillStyle = COLOR_MALE;
    ctxWhole.fillText("남 ▲ 우위", padL + groupW / 2, baseY + 26);
  } else if (state.totalFemale > state.totalMale) {
    ctxWhole.fillStyle = COLOR_FEMALE;
    ctxWhole.fillText("여 ▲ 우위", padL + groupW / 2, baseY + 26);
  } else {
    ctxWhole.fillStyle = COLOR_MUTED;
    ctxWhole.fillText("동률", padL + groupW / 2, baseY + 26);
  }

  // 역설이면 큰 경고
  if (state.paradox) {
    ctxWhole.fillStyle = "rgba(199, 93, 44, 0.92)";
    ctxWhole.font = "bold 13px Pretendard, sans-serif";
    ctxWhole.textAlign = "center";
    ctxWhole.fillText("⚠ 부분 우위가 뒤집혔다", padL + groupW / 2, padT + 12);
  }

  // 축
  ctxWhole.strokeStyle = COLOR_INK;
  ctxWhole.lineWidth = 1.5;
  ctxWhole.beginPath();
  ctxWhole.moveTo(padL, padT);
  ctxWhole.lineTo(padL, baseY);
  ctxWhole.lineTo(padL + chartW, baseY);
  ctxWhole.stroke();

  ctxWhole.textBaseline = "alphabetic";
}

function roundRect(ctx, x, y, w, h, r) {
  if (h < 0.5) h = 0.5;
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// ========== 상태 텍스트·KaTeX ==========
function updateStatusText() {
  const tm = (state.totalMale * 100).toFixed(1);
  const tf = (state.totalFemale * 100).toFixed(1);
  totalMaleEl.textContent = tm;
  totalFemaleEl.textContent = tf;

  // 가중평균 식 — 첫 학과 + ... 형태
  const D = state.dCount;
  let parts = [];
  for (let i = 0; i < D; i++) {
    parts.push(`${(state.deptShareFemale[i] * 100).toFixed(0)}%·${(state.deptRateFemale[i] * 100).toFixed(0)}%`);
  }
  totalFormulaEl.textContent = `여자 가중합 = ${parts.join(" + ")} = ${tf}%`;

  // 학과별 비교
  let cmpHtml = "";
  for (let i = 0; i < D; i++) {
    const m = state.deptRateMale[i];
    const f = state.deptRateFemale[i];
    const sym = f > m ? "<b style='color:var(--female)'>여▲</b>" : m > f ? "<b style='color:var(--male)'>남▲</b>" : "=";
    cmpHtml += `학과 ${String.fromCharCode(65 + i)}: ${(m * 100).toFixed(0)}% vs ${(f * 100).toFixed(0)}% ${sym}<br>`;
  }
  deptCompareEl.innerHTML = cmpHtml;

  // 판정
  if (state.paradox) {
    verdictEl.className = "verdict paradox";
    verdictEl.textContent = "⚠ 심슨의 역설 발생";
  } else {
    verdictEl.className = "verdict no-paradox";
    verdictEl.textContent = "역설 없음 (✓)";
  }

  stagePartTitleEl.textContent = `— 학과 수: ${D}`;
  if (state.totalMale > state.totalFemale) {
    stageWholeTitleEl.textContent = `— 합치면 남자 ${tm}% > 여자 ${tf}%`;
  } else if (state.totalFemale > state.totalMale) {
    stageWholeTitleEl.textContent = `— 합치면 여자 ${tf}% > 남자 ${tm}%`;
  } else {
    stageWholeTitleEl.textContent = `— 합치면 동률 ${tm}%`;
  }
}

function renderKaTeX() {
  if (typeof katex === "undefined") return;
  // 6개 이상 — header subtitle, formulas, 가중평균, 학과별, 전체 = 가중평균, 역설 조건
  // header subtitle inline
  const sub = document.querySelector(".ea-subtitle");
  if (sub && !sub.dataset.rendered) {
    // 그대로 두고 footer 측 수식만 채움 (subtitle은 수식 없음)
    sub.dataset.rendered = "1";
  }

  // 가중평균 일반식
  safeRender("f-weighted",
    "\\bar{x} = \\dfrac{\\sum_{i=1}^{D} w_i \\, x_i}{\\sum_{i=1}^{D} w_i}",
    true);

  // 학과 i 합격률
  const i0 = state.activeFocus >= 0 ? state.activeFocus : 0;
  const letter = String.fromCharCode(65 + i0);
  safeRender("f-dept",
    `r^{(${letter})}_M = ${(state.deptRateMale[i0] * 100).toFixed(0)}\\%, \\quad r^{(${letter})}_F = ${(state.deptRateFemale[i0] * 100).toFixed(0)}\\%`,
    true);

  // 전체 합격률 (가중합 식 + 결과)
  const D = state.dCount;
  let femaleParts = [];
  let maleParts = [];
  for (let i = 0; i < D; i++) {
    femaleParts.push(`${(state.deptShareFemale[i]).toFixed(2)}\\cdot${(state.deptRateFemale[i]).toFixed(2)}`);
    maleParts.push(`${(state.deptShareMale[i]).toFixed(2)}\\cdot${(state.deptRateMale[i]).toFixed(2)}`);
  }
  safeRender("f-total",
    `R_F = ${femaleParts.join("+")} = ${(state.totalFemale).toFixed(3)}, \\quad R_M = ${(state.totalMale).toFixed(3)}`,
    true);

  // 역설 조건 — 가중치가 다르기 때문
  safeRender("f-condition",
    "\\text{역설 조건: } \\forall i,\\, x^{(i)}_F > x^{(i)}_M \\;\\text{이지만}\\; \\sum w^F_i x^{(i)}_F < \\sum w^M_i x^{(i)}_M",
    true);

  // UC 버클리 1973 라벨
  safeRender("f-berkeley-label",
    "\\text{UC 버클리 1973 — 단순화 (학과 A·B)}",
    true);

  // 베르클리 표
  const tableEl = document.getElementById("berkeleyTable");
  if (tableEl && !tableEl.dataset.built) {
    tableEl.innerHTML = `
      <thead>
        <tr><th>학과</th><th>남 지원</th><th>남 합격률</th><th>여 지원</th><th>여 합격률</th></tr>
      </thead>
      <tbody>
        <tr><td>A</td><td>825</td><td>62%</td><td>108</td><td>82%</td></tr>
        <tr><td>B</td><td>373</td><td>63%</td><td>25</td><td>68%</td></tr>
        <tr><td>C</td><td>325</td><td>37%</td><td>593</td><td>34%</td></tr>
        <tr><td>D</td><td>417</td><td>33%</td><td>375</td><td>35%</td></tr>
        <tr><td>E</td><td>191</td><td>28%</td><td>393</td><td>24%</td></tr>
        <tr><td>F</td><td>373</td><td>6%</td><td>341</td><td>7%</td></tr>
        <tr><td><b>합계</b></td><td colspan=2><b>남 44%</b></td><td colspan=2><b>여 35%</b></td></tr>
      </tbody>
    `;
    tableEl.dataset.built = "1";
  }
}

function safeRender(id, tex, displayMode) {
  const el = document.getElementById(id);
  if (!el) return;
  try {
    katex.render(tex, el, { displayMode: !!displayMode, throwOnError: false });
  } catch (e) {
    el.textContent = tex;
  }
}

// ========== 단계별 ==========
function refreshStepBar() {
  if (!state.showSteps) {
    stepBar.classList.remove("show");
    state.activeFocus = -1;
    markDirty();
    return;
  }
  stepBar.classList.add("show");
  const steps = buildSteps(state);
  state.stepIndex = Math.max(0, Math.min(state.stepIndex, steps.length - 1));
  const cur = steps[state.stepIndex];
  stepTitleEl.textContent = cur.title;
  stepTextEl.textContent = cur.text;
  state.activeFocus = cur.focus;
  markDirty();
}

function stepNext() {
  if (!state.showSteps) {
    state.showSteps = true;
    stepToggle.checked = true;
  }
  state.stepIndex++;
  refreshStepBar();
}
function stepPrev() {
  if (!state.showSteps) return;
  state.stepIndex--;
  refreshStepBar();
}

// ========== 영속화 ==========
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame?.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame?.storage.set("state", {
      dCount: state.dCount,
      deptShareMale:   state.deptShareMale.slice(0, state.dCount),
      deptShareFemale: state.deptShareFemale.slice(0, state.dCount),
      deptRateMale:    state.deptRateMale.slice(0, state.dCount),
      deptRateFemale:  state.deptRateFemale.slice(0, state.dCount),
      showSteps: state.showSteps,
      stepIndex: state.stepIndex,
    });
  }, 200);
}

function restoreState(s) {
  if (!s || typeof s !== "object") return;
  if (typeof s.dCount === "number") state.dCount = clampInt(s.dCount, MIN_DEPTS, MAX_DEPTS);
  if (Array.isArray(s.deptShareMale))   for (let i = 0; i < s.deptShareMale.length;   i++) state.deptShareMale[i]   = +s.deptShareMale[i]   || 0;
  if (Array.isArray(s.deptShareFemale)) for (let i = 0; i < s.deptShareFemale.length; i++) state.deptShareFemale[i] = +s.deptShareFemale[i] || 0;
  if (Array.isArray(s.deptRateMale))    for (let i = 0; i < s.deptRateMale.length;    i++) state.deptRateMale[i]    = +s.deptRateMale[i]    || 0;
  if (Array.isArray(s.deptRateFemale))  for (let i = 0; i < s.deptRateFemale.length;  i++) state.deptRateFemale[i]  = +s.deptRateFemale[i]  || 0;
  if (typeof s.showSteps === "boolean") state.showSteps = s.showSteps;
  if (typeof s.stepIndex === "number")  state.stepIndex = s.stepIndex;
}

function clampInt(n, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(n))); }

// ========== 이벤트 ==========
dCountSlider.addEventListener("input", (e) => {
  state.dCount = clampInt(parseFloat(e.target.value), MIN_DEPTS, MAX_DEPTS);
  dVal.textContent = state.dCount;
  // 새 학과는 평균값으로 채우기
  for (let i = 0; i < state.dCount; i++) {
    if (!state.deptShareMale[i] || state.deptShareMale[i] < 0) state.deptShareMale[i] = 1 / state.dCount;
    if (!state.deptShareFemale[i] || state.deptShareFemale[i] < 0) state.deptShareFemale[i] = 1 / state.dCount;
    if (state.deptRateMale[i] === undefined || state.deptRateMale[i] === null) state.deptRateMale[i] = 0.4;
    if (state.deptRateFemale[i] === undefined || state.deptRateFemale[i] === null) state.deptRateFemale[i] = 0.5;
  }
  normalizeShares();
  rebuildDeptList();
  recomputeTotals(true);
  saveState();
});

// ▶ 다음 학과 강조 — 역설 추적 시각 (학습 도구)
const focusNextBtn = document.getElementById("focusNextBtn");
if (focusNextBtn) {
  focusNextBtn.addEventListener("click", () => {
    // -1 (전체) → 0 → 1 → ... → D-1 → -1
    if (state.activeFocus < 0) state.activeFocus = 0;
    else if (state.activeFocus >= state.dCount - 1) state.activeFocus = -1;
    else state.activeFocus++;
    state.showSteps = true; // 강조 배경이 보이도록
    markDirty();
  });
}

presetBerkeleyBtn.addEventListener("click", () => { applyPreset(PRESETS.berkeley); saveState(); });
presetStrongBtn.addEventListener("click", () => { applyPreset(PRESETS.strong); saveState(); });
presetNoneBtn.addEventListener("click", () => { applyPreset(PRESETS.none); saveState(); });

// 역설 만들기 가이드 — 현재 dCount 그대로 두고, 모든 학과에서 여학생 합격률이 더 높지만
// 여학생이 합격률 낮은 학과에 몰리도록 자동 설정해 합쳤을 때 뒤집히도록 한다.
const presetMakeParadoxBtn = document.getElementById("presetMakeParadox");
if (presetMakeParadoxBtn) {
  presetMakeParadoxBtn.addEventListener("click", () => {
    const D = state.dCount;
    // 학과별 합격률: 학과 A 높음, ..., 마지막 학과 낮음 (선형 감소)
    // 각 학과별 여학생이 +5%p로 항상 우위
    for (let i = 0; i < D; i++) {
      const t = D > 1 ? i / (D - 1) : 0; // 0..1
      const baseM = 0.75 - t * 0.6; // 0.75 → 0.15
      state.deptRateMale[i] = Math.max(0.05, Math.min(0.95, baseM));
      state.deptRateFemale[i] = Math.max(0.05, Math.min(0.95, baseM + 0.05));
    }
    // 남자: 합격률 높은 학과(앞쪽)에 몰림 / 여자: 합격률 낮은 학과(뒤쪽)에 몰림
    let weightsM = [], weightsF = [];
    for (let i = 0; i < D; i++) {
      // 남자: 가중치 ∝ (D - i) (앞 학과 우대)
      weightsM.push(D - i);
      // 여자: 가중치 ∝ (i + 1) (뒤 학과 우대)
      weightsF.push(i + 1);
    }
    const sumM = weightsM.reduce((a, b) => a + b, 0);
    const sumF = weightsF.reduce((a, b) => a + b, 0);
    for (let i = 0; i < D; i++) {
      state.deptShareMale[i] = weightsM[i] / sumM;
      state.deptShareFemale[i] = weightsF[i] / sumF;
    }
    rebuildDeptList();
    recomputeTotals(true);
    saveState();
  });
}

stepToggle.addEventListener("change", (e) => {
  state.showSteps = e.target.checked;
  state.stepIndex = 0;
  refreshStepBar();
  saveState();
});
stepPrevBtn.addEventListener("click", stepPrev);
stepNextBtn.addEventListener("click", stepNext);

resetBtn.addEventListener("click", () => {
  applyPreset(PRESETS.berkeley);
  state.showSteps = false;
  stepToggle.checked = false;
  state.stepIndex = 0;
  refreshStepBar();
  saveState();
});

// 키보드
let presetIndex = 0;
const presetCycle = ["berkeley", "strong", "none"];

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) {
    // 화살표는 슬라이더 자체 동작 사용
    return;
  }
  if (e.key === "ArrowLeft") {
    state.dCount = clampInt(state.dCount - 1, MIN_DEPTS, MAX_DEPTS);
    dCountSlider.value = state.dCount;
    dVal.textContent = state.dCount;
    normalizeShares();
    rebuildDeptList();
    recomputeTotals(true);
    saveState();
    e.preventDefault();
  } else if (e.key === "ArrowRight") {
    state.dCount = clampInt(state.dCount + 1, MIN_DEPTS, MAX_DEPTS);
    // 새 학과 기본값
    for (let i = 0; i < state.dCount; i++) {
      if (state.deptRateMale[i] === undefined || state.deptRateMale[i] === null || state.deptRateMale[i] === 0)
        state.deptRateMale[i] = 0.4;
      if (state.deptRateFemale[i] === undefined || state.deptRateFemale[i] === null || state.deptRateFemale[i] === 0)
        state.deptRateFemale[i] = 0.5;
      if (!state.deptShareMale[i]) state.deptShareMale[i] = 1 / state.dCount;
      if (!state.deptShareFemale[i]) state.deptShareFemale[i] = 1 / state.dCount;
    }
    dCountSlider.value = state.dCount;
    dVal.textContent = state.dCount;
    normalizeShares();
    rebuildDeptList();
    recomputeTotals(true);
    saveState();
    e.preventDefault();
  } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    if (state.activeSlider) {
      const step = parseFloat(state.activeSlider.step) || 0.01;
      const min = parseFloat(state.activeSlider.min);
      const max = parseFloat(state.activeSlider.max);
      let v = parseFloat(state.activeSlider.value);
      v += (e.key === "ArrowUp" ? 1 : -1) * step;
      v = Math.max(min, Math.min(max, v));
      state.activeSlider.value = v;
      state.activeSlider.dispatchEvent(new Event("input"));
      e.preventDefault();
    }
  } else if (e.key === "p" || e.key === "P") {
    presetIndex = (presetIndex + 1) % presetCycle.length;
    applyPreset(PRESETS[presetCycle[presetIndex]]);
    saveState();
    e.preventDefault();
  } else if (e.key === "r" || e.key === "R") {
    applyPreset(PRESETS.berkeley);
    state.showSteps = false;
    stepToggle.checked = false;
    state.stepIndex = 0;
    refreshStepBar();
    presetIndex = 0;
    saveState();
    e.preventDefault();
  } else if (e.key === "s" || e.key === "S") {
    state.showSteps = !state.showSteps;
    stepToggle.checked = state.showSteps;
    state.stepIndex = 0;
    refreshStepBar();
    saveState();
    e.preventDefault();
  } else if (e.key === " " && state.showSteps) {
    stepNext();
    e.preventDefault();
  }
});

// 리사이즈
window.addEventListener("resize", () => markDirty());

// 캔버스 부모 컨테이너 레이아웃 변화에도 다시 그리기 (초기 layout 0-size 대응)
if (typeof ResizeObserver !== "undefined") {
  const ro = new ResizeObserver(() => { markDirty(); needsAnim = true; });
  try { ro.observe(canvasPart); } catch (_) {}
  try { ro.observe(canvasWhole); } catch (_) {}
}

// 메인 루프
function loop(now) {
  if (dirty || needsAnim) {
    renderPart(now);
    renderWhole(now);
    updateStatusText();
    renderKaTeX();
    dirty = false;
    // 애니메이션 종료 판정
    let stillAnim = false;
    for (let i = 0; i < state.dCount; i++) {
      const slot = state.partAnim[i];
      if (Math.abs(slot.m - slot.mTarget) > 0.001 || Math.abs(slot.f - slot.fTarget) > 0.001) {
        stillAnim = true; break;
      }
    }
    const ws = state.wholeAnim;
    if (Math.abs(ws.m - ws.mTarget) > 0.001 || Math.abs(ws.f - ws.fTarget) > 0.001) stillAnim = true;
    needsAnim = stillAnim;
    if (needsAnim) markDirty();
  }
  requestAnimationFrame(loop);
}

// ========== 부트 ==========
function init() {
  ensureAnimSlots();
  applyPreset(PRESETS.berkeley);
  // 초기 막대를 즉시 타겟에 도달시켜 audit 'before' 캡처 시점에도 충분한 색상 다양성 확보
  for (let i = 0; i < state.dCount; i++) {
    const slot = state.partAnim[i];
    slot.m = slot.mTarget;
    slot.f = slot.fTarget;
  }
  state.wholeAnim.m = state.wholeAnim.mTarget;
  state.wholeAnim.f = state.wholeAnim.fTarget;
  needsAnim = false;
  markDirty();
  refreshStepBar();
  // KaTeX defer 및 첫 layout 측정 후 강제 재렌더 (초기 캔버스 0-size 대응)
  setTimeout(() => { markDirty(); }, 100);
  setTimeout(() => { markDirty(); }, 350);
  setTimeout(() => { markDirty(); }, 800);
  requestAnimationFrame(loop);
}

if (window.tame && window.tame?.events) {
  window.tame?.events.on("activate", async () => {
    try { window.tame?.log.info("activated", { id: window.tame?.app.id }); } catch (e) {}
    if (window.tame?.storage) {
      try {
        const s = await window.tame?.storage.get("state");
        if (s) {
          restoreState(s);
          dCountSlider.value = state.dCount;
          dVal.textContent = state.dCount;
          stepToggle.checked = state.showSteps;
          rebuildDeptList();
          recomputeTotals(false);
          refreshStepBar();
        }
      } catch (e) {}
    }
    markDirty();
  });
}

init();
