// 0.999... = 1 — 세 가지 증명 (Tier 1 .eduapp, Archetype C 화이트보드)
//
// 탭 0: 분수 일치법    — 1/3 = 0.333... → 양변에 ×3
// 탭 1: 대수적 증명    — x = 0.999..., 10x − x = 9, x = 1
// 탭 2: 등비급수 합    — a/(1−r) = 0.9/0.9 = 1
// 탭 3: 직관 — 두 수 사이에 다른 수가 없으면 같다

// ---------- 증명 데이터 ----------

const PROOFS = [
  {
    title: "분수 일치법",
    steps: [
      {
        label: "Step 1. 1/3을 소수로 쓰면?",
        narration: "초등학교 때 배운 사실. 1을 3으로 나누면 0.333...이 끝없이 이어진다.",
        eq: "\\frac{1}{3} = 0.333\\ldots = 0.\\overline{3}",
      },
      {
        label: "Step 2. 양변에 3을 곱하자",
        narration: "등식의 양변에 같은 수를 곱해도 등식은 성립한다.",
        eq: "3 \\times \\frac{1}{3} = 3 \\times 0.\\overline{3}",
      },
      {
        label: "Step 3. 양변을 정리하면",
        narration: "왼쪽은 1, 오른쪽은 각 자리에 3을 곱한 0.999...이 된다.",
        eq: "1 = 0.999\\ldots = 0.\\overline{9}",
      },
      {
        label: "Step 4. 결론",
        narration: "1/3 = 0.333... 을 인정한다면, 0.999... = 1 도 받아들여야 한다.",
        eq: "\\therefore \\; 0.\\overline{9} = 1",
        conclusion: true,
      },
    ],
    visualKind: "fractionThird",
  },
  {
    title: "대수적 증명",
    steps: [
      {
        label: "Step 1. 0.999...을 x로 두자",
        narration: "이름을 붙이면 다루기 쉽다.",
        eq: "x = 0.\\overline{9}",
      },
      {
        label: "Step 2. 양변에 10을 곱하면",
        narration: "소수점 한 칸 이동.",
        eq: "10x = 9.\\overline{9}",
      },
      {
        label: "Step 3. 위에서 아래를 빼자",
        narration: "오른쪽의 0.999... 부분이 깔끔하게 사라진다.",
        eq: "10x - x = 9.\\overline{9} - 0.\\overline{9} = 9",
      },
      {
        label: "Step 4. 결론",
        narration: "9x = 9 이므로 x = 1. 즉 처음 둔 0.999... 가 1과 같다.",
        eq: "9x = 9 \\;\\Rightarrow\\; x = 1 \\;\\Rightarrow\\; 0.\\overline{9} = 1",
        conclusion: true,
      },
    ],
    visualKind: "algebraSubtract",
  },
  {
    title: "등비급수 합",
    steps: [
      {
        label: "Step 1. 0.999...을 자릿값으로 풀자",
        narration: "각 9를 0.9, 0.09, 0.009, ... 로 쪼갠다.",
        eq: "0.\\overline{9} = 0.9 + 0.09 + 0.009 + \\cdots",
      },
      {
        label: "Step 2. 등비급수로 인식",
        narration: "첫째항 a = 0.9, 공비 r = 0.1 인 무한등비급수.",
        eq: "\\sum_{n=1}^{\\infty} 0.9 \\cdot (0.1)^{n-1} \\quad (a = 0.9,\\; r = 0.1)",
      },
      {
        label: "Step 3. 합의 공식 적용",
        narration: "|r| < 1 이므로 무한등비급수의 합 공식을 쓸 수 있다.",
        eq: "S = \\frac{a}{1-r} = \\frac{0.9}{1 - 0.1} = \\frac{0.9}{0.9} = 1",
      },
      {
        label: "Step 4. 결론",
        narration: "0.999... 은 무한히 많은 항을 더한 극한이고, 그 값은 정확히 1이다.",
        eq: "0.\\overline{9} = \\sum_{n=1}^{\\infty} \\frac{9}{10^n} = 1",
        conclusion: true,
      },
    ],
    visualKind: "geometricBars",
  },
  {
    title: "사이의 수가 없다면",
    steps: [
      {
        label: "Step 1. 실수의 조밀성",
        narration: "서로 다른 두 실수 사이에는 반드시 또 다른 실수가 무수히 많이 존재한다.",
        eq: "a \\neq b \\;\\Rightarrow\\; \\exists\\, c \\text{ such that } a < c < b \\text{ or } b < c < a",
      },
      {
        label: "Step 2. 사이에 끼울 수가 있는가?",
        narration: "0.999...과 1 사이에 들어갈 수가 있을까? '0.999...5' 같은 수는 정의 자체가 모순이다 — 9 가 무한히 이어진 뒤에 또 어떤 자릿수가 올 수 없다.",
        eq: "\\not\\exists\\, c : 0.\\overline{9} < c < 1",
      },
      {
        label: "Step 3. ε-논법으로 차이가 0",
        narration: "임의의 양수 ε > 0 에 대해, 충분히 많은 9를 모으면 1 − 0.999...9 < ε 이 된다. 차이가 0보다 작은 어떤 양수보다도 작으므로 차이는 정확히 0이다.",
        eq: "\\forall\\, \\varepsilon > 0,\\; \\exists\\, n : 1 - 0.\\underbrace{99\\cdots 9}_{n} < \\varepsilon",
      },
      {
        label: "Step 4. 결론",
        narration: "사이에 어떤 수도 끼울 수 없고, 차이가 0이므로 두 표기는 같은 수다.",
        eq: "1 - 0.\\overline{9} = 0 \\;\\Longleftrightarrow\\; 0.\\overline{9} = 1",
        conclusion: true,
      },
    ],
    visualKind: "intuition",
  },
];

// ---------- 상태 ----------

let currentTab = 0;
let currentStep = 0;
let geomTimer = null;
let geomFrame = 0; // 0..N, 누적 항 개수

// ---------- DOM 참조 ----------

const stepsEl = document.getElementById("steps");
const visualBody = document.getElementById("visual-body");
const visualTitle = document.getElementById("visual-title");
const visualEl = document.getElementById("visual");
const proofTitle = document.getElementById("proof-title");
const proofMeta = document.getElementById("proof-meta");
const stepCurEl = document.getElementById("step-cur");
const stepTotalEl = document.getElementById("step-total");
const prevBtn = document.getElementById("prev-step");
const nextBtn = document.getElementById("next-step");
const resetBtn = document.getElementById("reset-step");
const tabBtns = Array.from(document.querySelectorAll(".tab"));

// ---------- KaTeX 헬퍼 (지연 로딩 대비) ----------

function renderTeX(target, tex, displayMode = true) {
  function tryRender() {
    if (typeof katex === "undefined") {
      // KaTeX 아직 로드 안 됨 — 다시 시도
      requestAnimationFrame(tryRender);
      return;
    }
    try {
      katex.render(tex, target, {
        displayMode,
        throwOnError: false,
        strict: "ignore",
      });
    } catch (e) {
      target.textContent = tex;
    }
  }
  tryRender();
}

// ---------- 탭/스텝 렌더 ----------

function renderTabs() {
  tabBtns.forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.tab, 10) === currentTab);
  });
}

function renderProof() {
  const proof = PROOFS[currentTab];
  proofTitle.textContent = proof.title;

  if (currentTab === 3) {
    // 직관 패널: steps가 채워져 있으면 단계 카드 + 직관 시각 모두 표시
    proofMeta.textContent = `직관적 논거 ${proof.steps && proof.steps.length ? `${currentStep + 1} / ${proof.steps.length}단계` : ""}`;
    stepsEl.innerHTML = "";
    visualEl.classList.add("hidden");
    if (proof.steps && proof.steps.length > 0) {
      // 단계 카드들 (다른 탭과 같은 형식)
      proof.steps.slice(0, currentStep + 1).forEach((step, i) => {
        const card = document.createElement("article");
        card.className = "step-card" + (step.conclusion ? " conclusion" : "");
        if (i === currentStep) card.classList.add("current");
        const lbl = document.createElement("div");
        lbl.className = "step-label";
        lbl.textContent = step.label;
        const eq = document.createElement("div");
        eq.className = "step-eq";
        renderTeX(eq, step.eq, true);
        const nar = document.createElement("div");
        nar.className = "step-narration";
        nar.textContent = step.narration;
        card.appendChild(lbl);
        card.appendChild(eq);
        card.appendChild(nar);
        stepsEl.appendChild(card);
      });
      stepCurEl.textContent = String(currentStep + 1);
      stepTotalEl.textContent = String(proof.steps.length);
      prevBtn.disabled = currentStep <= 0;
      nextBtn.disabled = currentStep >= proof.steps.length - 1;
      resetBtn.disabled = false;
    } else {
      stepCurEl.textContent = "—";
      stepTotalEl.textContent = "—";
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      resetBtn.disabled = true;
    }
    renderIntuition();
    return;
  }

  visualEl.classList.remove("hidden");
  proofMeta.textContent = `증명 ${currentTab + 1} / ${proof.steps.length}단계`;
  stepTotalEl.textContent = String(proof.steps.length);
  stepCurEl.textContent = String(currentStep + 1);

  // 직관 패널 잔여 정리
  const oldIntuition = stepsEl.querySelector(".intuition");
  if (oldIntuition) oldIntuition.remove();

  // 단계 카드들
  stepsEl.innerHTML = "";
  proof.steps.forEach((step, idx) => {
    const card = document.createElement("div");
    card.className = "wb-card";
    if (idx === currentStep) card.classList.add("current");
    if (idx > currentStep) card.classList.add("dim");

    const stepNo = document.createElement("div");
    stepNo.className = "step-no";
    stepNo.textContent = `STEP ${String(idx + 1).padStart(2, "0")}`;
    card.appendChild(stepNo);

    const label = document.createElement("div");
    label.className = "label";
    label.textContent = step.label;
    card.appendChild(label);

    const narration = document.createElement("div");
    narration.className = "narration";
    narration.textContent = step.narration;
    card.appendChild(narration);

    const eqBlock = document.createElement("div");
    eqBlock.className = "eq-block center";
    card.appendChild(eqBlock);
    renderTeX(eqBlock, step.eq, true);

    if (step.conclusion) {
      const concl = document.createElement("div");
      concl.className = "conclusion";
      concl.textContent = "→ 결론";
      card.appendChild(concl);
    }

    stepsEl.appendChild(card);
  });

  prevBtn.disabled = currentStep === 0;
  nextBtn.disabled = currentStep >= proof.steps.length - 1;
  resetBtn.disabled = currentStep === 0;

  renderVisual();
}

// ---------- 시각 영역 ----------

function renderVisual() {
  const proof = PROOFS[currentTab];
  visualBody.innerHTML = "";
  stopGeomAnimation();

  if (proof.visualKind === "fractionThird") {
    visualTitle.textContent = "시각 — 1/3을 셋으로 나눈 부채꼴";
    renderFractionThirdVisual();
  } else if (proof.visualKind === "algebraSubtract") {
    visualTitle.textContent = "시각 — 정렬된 두 식의 빼기";
    renderAlgebraVisual();
  } else if (proof.visualKind === "geometricBars") {
    visualTitle.textContent = "시각 — 0.9 + 0.09 + 0.009 + … 누적";
    renderGeometricVisual();
  }
}

// 증명 1 시각: 원의 1/3 부채꼴 + 긴 나눗셈
function renderFractionThirdVisual() {
  const wrap = document.createElement("div");
  wrap.className = "vis-row";

  const left = document.createElement("div");
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 220;
  canvas.style.height = "220px";
  canvas.style.width = "100%";
  canvas.style.maxWidth = "320px";
  left.appendChild(canvas);

  const right = document.createElement("div");
  right.style.fontFamily = "'D2Coding', monospace";
  right.style.fontSize = "14px";
  right.style.lineHeight = "1.6";
  right.style.color = "var(--line)";
  right.innerHTML = `
    <div style="color: var(--muted); font-size: 11px; letter-spacing: 0.5px; margin-bottom: 6px;">긴 나눗셈</div>
    <div>$1 \div 3 = 0.333\ldots$</div>
    <div style="margin-top: 8px; padding-left: 4px;">
      &nbsp;&nbsp;0.3 3 3 …<br>
      &nbsp;&nbsp;<span style="border-top: 1px solid var(--line); padding-top: 2px; display: inline-block; min-width: 90px;">3 ) 1.0 0 0</span><br>
      &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;0.9<br>
      &nbsp;&nbsp;&nbsp;&nbsp;<span style="border-top: 1px solid var(--line); display: inline-block; min-width: 70px;">&nbsp;</span><br>
      &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;0.10<br>
      &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;0.09<br>
      &nbsp;&nbsp;&nbsp;&nbsp;<span style="border-top: 1px solid var(--line); display: inline-block; min-width: 70px;">&nbsp;</span><br>
      &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span style="color: var(--accent);">0.010 …</span><br>
    </div>
    <div style="margin-top: 12px; color: var(--muted); font-size: 12px; font-family: inherit;">나머지가 끝없이 1로 반복됨 → 3이 무한히 이어짐.</div>
  `;

  wrap.appendChild(left);
  wrap.appendChild(right);
  visualBody.appendChild(wrap);

  drawThirdPie(canvas);
}

function drawThirdPie(canvas) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * dpr || 320 * dpr;
  canvas.height = 220 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 16;

  // 원 외곽
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "#2A2520";
  ctx.fillStyle = "#FFFCF1";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 단계별 시각:
  //   step 0: 한 조각만 강조 (=1/3 = 0.333...)
  //   step 1: 양변에 ×3을 시각화 — 강조 조각이 점점 채워짐
  //   step 2: 세 조각 모두 강조 (=3 × 1/3)
  //   step 3: 원 전체 = 1 강조 (= 0.999... = 1)
  const highlight = "#C75D2C";
  const step = Math.max(0, Math.min(3, currentStep));

  // 분할선
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.strokeStyle = "#2A2520";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // step 별 채우기
  let fillCount;
  if (step === 0) fillCount = 1;
  else if (step === 1) fillCount = 1; // 강조 + 화살표
  else fillCount = 3;
  for (let i = 0; i < fillCount; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = step >= 3
      ? "rgba(199, 93, 44, 0.55)"
      : (step === 2 ? "rgba(199, 93, 44, 0.32)" : "rgba(199, 93, 44, 0.18)");
    ctx.fill();
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // step 1: ×3 라벨/화살표
  if (step === 1) {
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, -Math.PI / 2 + 0.2, -Math.PI / 2 + Math.PI * 1.4, false);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = highlight;
    ctx.font = "bold 13px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.fillText("× 3", cx, cy - r - 4);
  }

  // step 3: '1' 강조 라벨
  if (step >= 3) {
    ctx.fillStyle = "#FBE3CC";
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = highlight;
    ctx.font = "bold 16px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("1", cx, cy);
  } else {
    // 라벨: 1/3 (강조 조각 위)
    ctx.fillStyle = "#2A2520";
    ctx.font = "bold 16px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lx = cx + Math.cos(-Math.PI / 2 + Math.PI / 3) * (r * 0.55);
    const ly = cy + Math.sin(-Math.PI / 2 + Math.PI / 3) * (r * 0.55);
    ctx.fillText("1/3", lx, ly);
  }

  // 캡션
  ctx.fillStyle = "#8B7355";
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  const captions = [
    "1/3 — 한 조각 (= 0.333...)",
    "각 조각에 ×3 → 한 조각이 1/3 → 0.999... 의 한 자리",
    "셋 모두 채우면 = 3 × 1/3",
    "= 원 하나 = 1 = 0.999...",
  ];
  ctx.fillText(captions[step] || captions[0], cx, h - 8);
}

// 증명 2 시각: 두 식 정렬 빼기
function renderAlgebraVisual() {
  const box = document.createElement("div");
  box.className = "algebra-vis";

  // 동적: 현재 단계에 따라 다른 행을 보여줌
  const lines = [
    { lead: "x =", val: "0.9999999999..." },
    { lead: "10x =", val: "9.9999999999..." },
    { lead: "−)", val: "(위에서 아래를 뺀다)", op: true },
    { lead: "9x =", val: "9.0000000000... = 9", sub: true },
    { lead: "x =", val: "1", final: true },
  ];

  // 단계 0~3에 맞춰 점진 노출
  const showCount = Math.min(lines.length, currentStep + 2);

  lines.slice(0, showCount).forEach((ln, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const lead = document.createElement("div");
    lead.style.textAlign = "right";
    lead.style.color = ln.final ? "var(--accent)" : "var(--line)";
    lead.style.fontWeight = ln.final ? "700" : "500";
    lead.textContent = ln.lead;

    const val = document.createElement("div");
    val.textContent = ln.val;
    if (ln.op) val.classList.add("op");
    if (ln.sub) val.classList.add("sub");
    if (ln.final) {
      val.style.color = "var(--accent)";
      val.style.fontWeight = "800";
      val.style.fontSize = "20px";
    }
    row.appendChild(lead);
    row.appendChild(val);
    box.appendChild(row);

    if (i === 1 && showCount > 2) {
      const hr = document.createElement("hr");
      box.appendChild(hr);
    }
    if (i === 2 && showCount > 3) {
      const hr = document.createElement("hr");
      box.appendChild(hr);
    }
  });

  visualBody.appendChild(box);

  if (currentStep < 3) {
    const hint = document.createElement("div");
    hint.style.fontSize = "12px";
    hint.style.color = "var(--muted)";
    hint.style.fontFamily = "'Pretendard', sans-serif";
    hint.style.padding = "0 16px";
    hint.textContent = "다음 단계 → 누르면 빼기가 진행됩니다.";
    visualBody.appendChild(hint);
  }
}

// 증명 3 시각: 누적 막대
function renderGeometricVisual() {
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "10px";

  const canvas = document.createElement("canvas");
  canvas.style.width = "100%";
  canvas.style.height = "180px";
  wrap.appendChild(canvas);

  const ctrls = document.createElement("div");
  ctrls.className = "vis-controls";
  const playBtn = document.createElement("button");
  playBtn.className = "wb-btn";
  playBtn.id = "geom-play";
  playBtn.textContent = "재생 (Space)";
  const resetGeom = document.createElement("button");
  resetGeom.className = "wb-btn";
  resetGeom.textContent = "처음부터";
  const sumLabel = document.createElement("span");
  sumLabel.id = "geom-sum";
  sumLabel.style.fontFamily = "'D2Coding', monospace";
  sumLabel.style.color = "var(--accent)";
  sumLabel.style.marginLeft = "auto";

  ctrls.appendChild(playBtn);
  ctrls.appendChild(resetGeom);
  ctrls.appendChild(sumLabel);
  wrap.appendChild(ctrls);
  visualBody.appendChild(wrap);

  geomFrame = currentStep >= 3 ? 12 : Math.min(3, currentStep + 1);
  drawGeometricBars(canvas);

  playBtn.addEventListener("click", () => toggleGeomAnimation(canvas, playBtn));
  resetGeom.addEventListener("click", () => {
    stopGeomAnimation();
    geomFrame = 1;
    drawGeometricBars(canvas);
    playBtn.textContent = "재생 (Space)";
  });
}

function drawGeometricBars(canvas) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 600;
  const cssH = 180;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padL = 50;
  const padR = 80;
  const padT = 22;
  const padB = 32;
  const w = cssW - padL - padR;
  const h = cssH - padT - padB;
  const x0 = padL;
  const y0 = padT;

  // 배경 트랙 (1까지)
  ctx.fillStyle = "#FBF6E8";
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = "#B89A6F";
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, w, h);

  // 목표선 1.0
  ctx.strokeStyle = "#C75D2C";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x0 + w, y0 - 4);
  ctx.lineTo(x0 + w, y0 + h + 4);
  ctx.stroke();
  ctx.setLineDash([]);

  // 누적 막대 (각 항: 0.9, 0.09, 0.009, ...)
  let cumulative = 0;
  const N = Math.max(0, Math.min(geomFrame, 12));
  const palette = ["#C75D2C", "#D4A35C", "#6B7E4E", "#A57F4C", "#B89A6F"];
  for (let i = 1; i <= N; i++) {
    const term = 0.9 * Math.pow(0.1, i - 1);
    const startFrac = cumulative;
    const endFrac = cumulative + term;
    const sx = x0 + startFrac * w;
    const ex = x0 + endFrac * w;
    ctx.fillStyle = palette[(i - 1) % palette.length];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(sx, y0 + 2, Math.max(1, ex - sx), h - 4);
    ctx.globalAlpha = 1;

    // 첫 4개 항만 라벨
    if (i <= 4 && (ex - sx) > 14) {
      ctx.fillStyle = "white";
      ctx.font = "bold 11px 'D2Coding', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const labels = ["0.9", "0.09", "0.009", "0.0009"];
      ctx.fillText(labels[i - 1], (sx + ex) / 2, y0 + h / 2);
    }
    cumulative = endFrac;
  }

  // 0과 1 눈금
  ctx.fillStyle = "#2A2520";
  ctx.font = "12px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.fillText("0", x0, y0 + h + 18);
  ctx.fillStyle = "#C75D2C";
  ctx.fillText("1", x0 + w, y0 + h + 18);

  // 누적 합 표시
  ctx.fillStyle = "#2A2520";
  ctx.font = "13px 'D2Coding', monospace";
  ctx.textAlign = "left";
  const sumText = formatGeomSum(N);
  ctx.fillText(`S₍${N}₎ = ${sumText}`, x0 + w + 8, y0 + h / 2 + 5);

  const sumLabel = document.getElementById("geom-sum");
  if (sumLabel) {
    if (N === 0) sumLabel.textContent = "S = 0";
    else sumLabel.textContent = `n = ${N}, S = ${sumText}${N >= 12 ? "  → 1" : ""}`;
  }
}

function formatGeomSum(n) {
  if (n <= 0) return "0";
  // 0.9, 0.99, 0.999, ...
  return "0." + "9".repeat(n);
}

function toggleGeomAnimation(canvas, btn) {
  if (geomTimer) {
    stopGeomAnimation();
    if (btn) btn.textContent = "재생 (Space)";
    return;
  }
  if (geomFrame >= 12) {
    geomFrame = 0;
    drawGeometricBars(canvas);
  }
  if (btn) btn.textContent = "정지";
  geomTimer = setInterval(() => {
    geomFrame++;
    drawGeometricBars(canvas);
    if (geomFrame >= 12) {
      stopGeomAnimation();
      const b = document.getElementById("geom-play");
      if (b) b.textContent = "재생 (Space)";
    }
  }, 480);
}

function stopGeomAnimation() {
  if (geomTimer) {
    clearInterval(geomTimer);
    geomTimer = null;
  }
}

// ---------- 직관 패널 ----------

function renderIntuition() {
  const box = document.createElement("div");
  box.className = "intuition";

  const h = document.createElement("h2");
  h.textContent = "두 수가 다르려면…";
  box.appendChild(h);

  const q = document.createElement("div");
  q.className = "quote";
  q.innerHTML = `
    "서로 다른 두 실수 사이에는 <b>반드시 무수히 많은 다른 수</b>가 있어야 한다.<br>
    그런데 1과 0.999... 사이에는 어떤 수도 들어갈 수 없다.<br>
    → 따라서 두 수는 <b style="color: var(--accent);">같은 수</b>이다."
  `;
  box.appendChild(q);

  // 수직선 시각
  const numLine = document.createElement("div");
  numLine.className = "number-line";
  const canvas = document.createElement("canvas");
  canvas.style.width = "100%";
  canvas.style.height = "120px";
  numLine.appendChild(canvas);
  box.appendChild(numLine);

  // KaTeX: 사이의 수가 없음
  const eq = document.createElement("div");
  eq.style.textAlign = "center";
  box.appendChild(eq);
  renderTeX(
    eq,
    "\\text{만약 } a \\neq b \\text{ 이라면 } \\;\\exists c : a < c < b \\;\\text{또는}\\; b < c < a",
    true,
  );

  const eq2 = document.createElement("div");
  eq2.style.textAlign = "center";
  box.appendChild(eq2);
  renderTeX(
    eq2,
    "\\text{그러나 } 1 - 0.\\overline{9} = 0 \\;\\Rightarrow\\; \\text{사이의 } c \\text{ 가 존재하지 않는다}",
    true,
  );

  // 학생 토론 질문
  const q1 = document.createElement("div");
  q1.className = "question";
  q1.innerHTML = `
    <b>★ 학생 토론용 질문</b><br>
    1. 0.999... 와 1 사이에 어떤 수를 끼워 넣을 수 있을까? 시도해 보자.<br>
    2. "0.000...0001 차이만큼 다르다"는 주장이 왜 성립하지 않는가?<br>
    3. 0.999... 의 9가 "유한한 자리"가 아니라 "무한한 자리"라는 사실이 왜 핵심인가?
  `;
  box.appendChild(q1);

  stepsEl.appendChild(box);

  // 수직선 그리기 (다음 프레임에 — clientWidth가 잡힌 뒤)
  requestAnimationFrame(() => drawNumberLine(canvas));
}

function drawNumberLine(canvas) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 600;
  const cssH = 120;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padL = 60;
  const padR = 60;
  const cy = cssH / 2;
  const w = cssW - padL - padR;
  const x0 = padL;
  const x1 = padL + w;

  // 수직선
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0 - 20, cy);
  ctx.lineTo(x1 + 20, cy);
  ctx.stroke();

  // 화살표
  ctx.beginPath();
  ctx.moveTo(x1 + 20, cy);
  ctx.lineTo(x1 + 12, cy - 5);
  ctx.lineTo(x1 + 12, cy + 5);
  ctx.closePath();
  ctx.fillStyle = "#2A2520";
  ctx.fill();

  // 0 눈금
  ctx.strokeStyle = "#2A2520";
  ctx.beginPath();
  ctx.moveTo(x0, cy - 6);
  ctx.lineTo(x0, cy + 6);
  ctx.stroke();
  ctx.fillStyle = "#2A2520";
  ctx.font = "13px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.fillText("0", x0, cy + 22);

  // 1 눈금 (강조: 0.999...과 같은 위치)
  ctx.strokeStyle = "#C75D2C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, cy - 12);
  ctx.lineTo(x1, cy + 12);
  ctx.stroke();
  ctx.fillStyle = "#C75D2C";
  ctx.font = "bold 14px 'D2Coding', monospace";
  ctx.fillText("1", x1, cy - 18);
  ctx.font = "11px 'Pretendard', sans-serif";
  ctx.fillText("0.999... = 같은 점", x1, cy + 28);

  // 점 표시 (1과 0.999... 가 정확히 겹친다는 시각)
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath();
  ctx.arc(x1, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // 캡션
  ctx.fillStyle = "#8B7355";
  ctx.font = "12px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("두 표기는 같은 한 점을 가리킨다", (x0 + x1) / 2, cssH - 6);
}

// ---------- 탭 / 단계 전환 ----------

function setTab(idx) {
  if (idx < 0 || idx >= PROOFS.length) return;
  if (idx !== currentTab) {
    currentTab = idx;
    currentStep = 0;
    saveState();
    renderTabs();
    renderProof();
  }
}

function nextStep() {
  const proof = PROOFS[currentTab];
  if (!proof.steps || proof.steps.length === 0) return;
  const total = proof.steps.length;
  if (currentStep < total - 1) {
    currentStep++;
    saveState();
    renderProof();
  }
}

function prevStep() {
  const proof = PROOFS[currentTab];
  if (!proof.steps || proof.steps.length === 0) return;
  if (currentStep > 0) {
    currentStep--;
    saveState();
    renderProof();
  }
}

function resetSteps() {
  currentStep = 0;
  saveState();
  renderProof();
}

// ---------- 이벤트 ----------

tabBtns.forEach((b) =>
  b.addEventListener("click", () => setTab(parseInt(b.dataset.tab, 10))),
);
prevBtn.addEventListener("click", prevStep);
nextBtn.addEventListener("click", nextStep);
resetBtn.addEventListener("click", resetSteps);

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") setTab(0);
  else if (e.key === "2") setTab(1);
  else if (e.key === "3") setTab(2);
  else if (e.key === "4") setTab(3);
  else if (e.key === "ArrowRight") {
    e.preventDefault();
    nextStep();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    prevStep();
  } else if (e.key === " ") {
    // 등비급수 탭에서 스페이스 → 애니메이션 토글
    if (currentTab === 2) {
      e.preventDefault();
      const canvas = visualBody.querySelector("canvas");
      const btn = document.getElementById("geom-play");
      if (canvas) toggleGeomAnimation(canvas, btn);
    }
  }
});

window.addEventListener("resize", () => {
  // 캔버스 재그리기
  if (currentTab === 0) {
    const c = visualBody.querySelector("canvas");
    if (c) drawThirdPie(c);
  } else if (currentTab === 2) {
    const c = visualBody.querySelector("canvas");
    if (c) drawGeometricBars(c);
  } else if (currentTab === 3) {
    const c = stepsEl.querySelector("canvas");
    if (c) drawNumberLine(c);
  }
});

// ---------- 영속화 ----------

async function saveState() {
  if (window.tame && window.tame.storage) {
    try {
      await window.tame.storage.set("state", {
        tab: currentTab,
        step: currentStep,
      });
    } catch (e) {
      // ignore
    }
  }
}

async function restoreState() {
  if (window.tame && window.tame.storage) {
    try {
      const s = await window.tame.storage.get("state");
      if (s && typeof s.tab === "number") {
        currentTab = Math.max(0, Math.min(3, s.tab));
        currentStep = Math.max(0, s.step || 0);
        if (currentTab < 3) {
          const t = PROOFS[currentTab].steps.length;
          if (currentStep >= t) currentStep = 0;
        }
      }
    } catch (e) {
      // ignore
    }
  }
}

// ---------- 부트 ----------

async function boot() {
  await restoreState();
  renderTabs();
  renderProof();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await boot();
  });
} else {
  boot();
}
