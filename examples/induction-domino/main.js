// 수학적 귀납법 — 도미노로 보는 무한 증명 (Tier 1, Archetype B Brutalist)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const scenarioTabs = document.getElementById("scenarioTabs");
const scenarioPill = document.getElementById("scenarioPill");
const exampleRadio = document.getElementById("exampleRadio");
const nSlider = document.getElementById("nSlider");
const nVal = document.getElementById("nVal");
const knockBtn = document.getElementById("knockBtn");
const resetBtn = document.getElementById("resetBtn");
const restartBtn = document.getElementById("restartBtn");
const proofToggle = document.getElementById("proofToggle");
const proofCard = document.getElementById("proofCard");
const currentPropEl = document.getElementById("currentProp");
const substitutedEl = document.getElementById("substituted");
const proofBasisEl = document.getElementById("proofBasis");
const proofInductiveEl = document.getElementById("proofInductive");
const proofConclusionEl = document.getElementById("proofConclusion");
const statusFallenEl = document.getElementById("statusFallen");
const statusPropEl = document.getElementById("statusProp");
const statusVerdictEl = document.getElementById("statusVerdict");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
};

const SCN = { BOTH: 0, NO_BASIS: 1, NO_STEP: 2, GAP_VAR: 3 };
const SCN_LABEL = ["둘 다 만족", "기초 누락", "귀납 누락", "간격 변동"];

const EXAMPLES = [
  {
    id: 0,
    short: "P(n): 1+2+⋯+n = n(n+1)/2",
    tex: "P(n):\\ 1+2+\\cdots+n = \\dfrac{n(n+1)}{2}",
    basisTex: "P(1):\\ 1 = \\dfrac{1\\cdot 2}{2} = 1\\ \\checkmark",
    inductiveTex: "1+2+\\cdots+k+(k+1) = \\dfrac{k(k+1)}{2}+(k+1) = \\dfrac{(k+1)(k+2)}{2}",
    conclusionTex: "\\therefore\\ \\forall n\\ge 1,\\ 1+2+\\cdots+n = \\dfrac{n(n+1)}{2}",
    fnLeft: (n) => { let s = 0; for (let i = 1; i <= n; i++) s += i; return s; },
    fnRight: (n) => n * (n + 1) / 2,
  },
  {
    id: 1,
    short: "P(n): 1+3+⋯+(2n−1) = n²",
    tex: "P(n):\\ 1+3+\\cdots+(2n-1) = n^2",
    basisTex: "P(1):\\ 1 = 1^2 = 1\\ \\checkmark",
    inductiveTex: "1+3+\\cdots+(2k-1)+(2k+1) = k^2+(2k+1) = (k+1)^2",
    conclusionTex: "\\therefore\\ \\forall n\\ge 1,\\ 1+3+\\cdots+(2n-1) = n^2",
    fnLeft: (n) => { let s = 0; for (let i = 1; i <= n; i++) s += (2 * i - 1); return s; },
    fnRight: (n) => n * n,
  },
  {
    id: 2,
    short: "P(n): 1²+2²+⋯+n² = n(n+1)(2n+1)/6",
    tex: "P(n):\\ 1^2+2^2+\\cdots+n^2 = \\dfrac{n(n+1)(2n+1)}{6}",
    basisTex: "P(1):\\ 1^2 = \\dfrac{1\\cdot 2\\cdot 3}{6} = 1\\ \\checkmark",
    inductiveTex: "\\sum_{i=1}^{k+1} i^2 = \\dfrac{k(k+1)(2k+1)}{6}+(k+1)^2 = \\dfrac{(k+1)(k+2)(2k+3)}{6}",
    conclusionTex: "\\therefore\\ \\forall n\\ge 1,\\ \\sum_{i=1}^{n} i^2 = \\dfrac{n(n+1)(2n+1)}{6}",
    fnLeft: (n) => { let s = 0; for (let i = 1; i <= n; i++) s += i * i; return s; },
    fnRight: (n) => n * (n + 1) * (2 * n + 1) / 6,
  },
  {
    id: 3,
    short: "P(n): 2ⁿ > n (n ≥ 1)",
    tex: "P(n):\\ 2^n > n\\ \\ (n\\ge 1)",
    basisTex: "P(1):\\ 2^1 = 2 > 1\\ \\checkmark",
    inductiveTex: "2^{k+1} = 2\\cdot 2^k > 2k \\ge k+1\\ (k\\ge 1)",
    conclusionTex: "\\therefore\\ \\forall n\\ge 1,\\ 2^n > n",
    fnLeft: (n) => Math.pow(2, n),
    fnRight: (n) => n,
  },
];

let state = {
  scn: SCN.BOTH,
  exIdx: 0,
  N: 40,
  showProof: true,
};

let dominoes = [];     // each: { angle, falling, fellAt, x }
let knock = {
  active: false,
  startedAt: 0,
  perDomino: 80,        // ms between successive dominos
  fallDuration: 320,    // ms for one domino to complete its fall
  failedAt: -1,         // index where chain broke (for SCN 2/3/4)
  scheduled: null,      // for scn 1 (no basis): immediate halt indicator
};
let dirty = true;
function markDirty() { dirty = true; }

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// --- Domino layout ---
function layoutDominoes() {
  const N = state.N;
  dominoes = new Array(N);
  for (let i = 0; i < N; i++) {
    dominoes[i] = {
      idx: i + 1,
      angle: 0,        // 0 = upright, +π/2 = fully fallen forward (right)
      falling: false,
      fellStartedAt: 0,
      stuck: false,    // for gap-variation scenario
    };
  }
  // gap variation: mark certain indices as having extra-large gaps that "stop" the chain
  if (state.scn === SCN.GAP_VAR) {
    // place a "wide gap" at roughly 40% of N — chain will stop just before
    knock.failedAt = Math.max(2, Math.floor(N * 0.45));
  } else {
    knock.failedAt = -1;
  }
}

function dominoSpacing(plotW, N) {
  // spacing between dominos (centers), with margins
  const margin = 30;
  const span = plotW - margin * 2;
  return { gap: span / Math.max(1, N - 1), x0: margin };
}

function dominoSize(gap) {
  // height proportional to gap so dominos can plausibly hit the next one
  // Domino dimensions: thin tall rectangles. Height ~ gap*1.6 (slightly taller than gap)
  const h = Math.min(140, Math.max(40, gap * 1.7));
  const w = Math.max(7, Math.min(22, gap * 0.32));
  return { w, h };
}

// --- Knock animation ---
function startKnock() {
  if (knock.active) return;
  // reset domino angles
  for (const d of dominoes) {
    d.angle = 0;
    d.falling = false;
    d.fellStartedAt = 0;
  }
  knock.active = true;
  knock.startedAt = performance.now();

  // Special: scenario 1 (no basis) — first domino does NOT fall
  if (state.scn === SCN.NO_BASIS) {
    // we leave knock.active true but no dominos fall; we'll show "기초 누락" verdict
  }
  markDirty();
}

function stopKnock() {
  knock.active = false;
  markDirty();
}

function resetDominoes() {
  layoutDominoes();
  knock.active = false;
  markDirty();
  updateStatus();
}

// Compute target falling state based on time and scenario
function tickDominoes(now) {
  if (!knock.active) return;
  const elapsed = now - knock.startedAt;

  // Scenario 1: 기초 누락 — 아무 도미노도 쓰러지지 않음.
  if (state.scn === SCN.NO_BASIS) {
    return;
  }

  // For all other scenarios, the chain begins from index 0 ("기초"): P(1) 참 → 첫 도미노 쓰러짐.
  // perDomino: time between successive dominoes starting to fall.
  const N = dominoes.length;
  let chainLimit = N; // how many dominoes are allowed to fall total

  if (state.scn === SCN.NO_STEP) {
    // 귀납 누락: 첫 도미노만 쓰러지고 다음에 닿지 못함
    chainLimit = 1;
  } else if (state.scn === SCN.GAP_VAR) {
    // 간격 변동: failedAt index까지만 (failedAt 자체도 쓰러지고 그 다음으로 안 넘어감)
    chainLimit = Math.max(1, knock.failedAt);
  }

  for (let i = 0; i < N; i++) {
    if (i >= chainLimit) {
      dominoes[i].falling = false;
      dominoes[i].angle = 0;
      continue;
    }
    const startTime = i * knock.perDomino;
    if (elapsed >= startTime) {
      const localT = (elapsed - startTime) / knock.fallDuration;
      const u = Math.min(1, Math.max(0, localT));
      // ease out for natural fall
      const eased = 1 - Math.pow(1 - u, 2);
      dominoes[i].angle = eased * (Math.PI / 2);
      dominoes[i].falling = u < 1;
    }
  }

  // continue animation while there might be motion
  const totalDuration = chainLimit * knock.perDomino + knock.fallDuration + 1500;
  if (elapsed > totalDuration) {
    knock.active = false;
  }
  updateStatus();
}

function fallenCount() {
  let c = 0;
  for (const d of dominoes) {
    if (d.angle >= Math.PI / 2 - 0.02) c++;
  }
  return c;
}

// --- Rendering ---
function clearCanvas(w, h) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, w, h);
}

function drawDomino(cx, baseY, angle, w, h, idx, isFallen, hot) {
  // Rotate around the bottom-front pivot (cx + w/2 baseY) so domino tips forward.
  // We rotate around the bottom-right corner of the upright rectangle (the "front" foot).
  const pivotX = cx + w / 2;
  const pivotY = baseY;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  // After rotation, draw rectangle with bottom-right at origin: x in [-w, 0], y in [-h, 0]
  ctx.fillStyle = isFallen ? COLOR.hot : COLOR.mustard;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.fillRect(-w, -h, w, h);
  ctx.strokeRect(-w, -h, w, h);

  // Mid-line decoration on domino front face
  ctx.strokeStyle = "rgba(26,26,26,0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-w + 3, -h / 2);
  ctx.lineTo(-3, -h / 2);
  ctx.stroke();

  ctx.restore();

  // Label: $P(idx)$ — drawn upright in canvas space, positioned just above the domino top
  // We compute the actual top position by transforming (-w/2, -h) through the same rotation.
  const cosA = Math.cos(angle), sinA = Math.sin(angle);
  const lx = (-w / 2) * cosA - (-h) * sinA + pivotX;
  const ly = (-w / 2) * sinA + (-h) * cosA + pivotY;

  // Draw label only if domino is mostly upright (avoids label clutter on fallen)
  if (angle < Math.PI / 4 || hot) {
    const opacity = angle < Math.PI / 4 ? 1 : Math.max(0, 1 - (angle - Math.PI / 4) / (Math.PI / 4));
    ctx.fillStyle = `rgba(26,26,26,${opacity.toFixed(2)})`;
    ctx.font = "700 11px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const labelText = `P(${idx})`;
    ctx.fillText(labelText, lx, ly - 6);
  }
}

function drawScene(w, h) {
  const padL = 20, padR = 20, padT = 60, padB = 80;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const baseY = padT + plotH * 0.85;

  // Floor strip
  ctx.fillStyle = COLOR.paper2;
  ctx.fillRect(padL, baseY, plotW, 6);
  ctx.strokeStyle = COLOR.soft;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(padL - 4, baseY + 3);
  ctx.lineTo(padL + plotW + 4, baseY + 3);
  ctx.stroke();

  const N = dominoes.length;
  if (N === 0) return;
  const { gap, x0 } = dominoSpacing(plotW, N);
  const { w: dw, h: dh } = dominoSize(gap);

  // Gap-variation scenario: visualize the broken gap
  if (state.scn === SCN.GAP_VAR && knock.failedAt > 0 && knock.failedAt < N) {
    const cx1 = padL + x0 + (knock.failedAt - 1) * gap;
    const cx2 = padL + x0 + (knock.failedAt) * gap;
    const midX = (cx1 + cx2) / 2;
    // dashed warning over the gap
    ctx.strokeStyle = COLOR.hot;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(cx1 + dw / 2 + 4, baseY - 8);
    ctx.lineTo(cx2 - dw / 2 - 4, baseY - 8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLOR.hot;
    ctx.font = "800 11px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("간격 ↑", midX, baseY - 12);
  }

  for (let i = 0; i < N; i++) {
    const cx = padL + x0 + i * gap;
    const d = dominoes[i];
    const isFallen = d.angle >= Math.PI / 2 - 0.05;
    drawDomino(cx, baseY, d.angle, dw, dh, d.idx, isFallen, false);
  }


  // Scenario 2 (NO_STEP) — 귀납 누락: 첫 도미노만 쓰러지고, 나머지는 "왜 안 쓰러질까?" 말풍선
  if (state.scn === SCN.NO_STEP && knock.active) {
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - knock.startedAt;
    if (elapsed > knock.fallDuration * 0.7 && N >= 2) {
      // 두번째 도미노 위쪽에 말풍선
      const bx = padL + x0 + 1 * gap;
      const by = baseY - dh - 30;
      const txt = '왜 안 쓰러질까?';
      ctx.font = '700 13px D2Coding, monospace';
      const tw = ctx.measureText(txt).width + 16;
      const th = 24;
      // 말풍선 박스
      ctx.fillStyle = '#FFF7E5';
      ctx.strokeStyle = '#C9302C';
      ctx.lineWidth = 1.5;
      const rr = 8;
      ctx.beginPath();
      ctx.moveTo(bx - tw/2 + rr, by - th);
      ctx.lineTo(bx + tw/2 - rr, by - th);
      ctx.quadraticCurveTo(bx + tw/2, by - th, bx + tw/2, by - th + rr);
      ctx.lineTo(bx + tw/2, by - rr);
      ctx.quadraticCurveTo(bx + tw/2, by, bx + tw/2 - rr, by);
      ctx.lineTo(bx + 6, by);
      ctx.lineTo(bx, by + 8);
      ctx.lineTo(bx - 6, by);
      ctx.lineTo(bx - tw/2 + rr, by);
      ctx.quadraticCurveTo(bx - tw/2, by, bx - tw/2, by - rr);
      ctx.lineTo(bx - tw/2, by - th + rr);
      ctx.quadraticCurveTo(bx - tw/2, by - th, bx - tw/2 + rr, by - th);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C9302C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx, by - th/2);
      // 화살표 ↘ 다음 도미노들
      ctx.strokeStyle = 'rgba(201,48,44,0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      for (let k = 2; k < Math.min(N, 6); k++) {
        const tx2 = padL + x0 + k * gap;
        ctx.beginPath();
        ctx.moveTo(bx, by + 8);
        ctx.quadraticCurveTo((bx + tx2)/2, by + 8 - 20, tx2, baseY - dh/2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  // Scenario verdict caption (top of canvas)
  drawCaption(w);
}

function drawCaption(w) {
  const fallen = fallenCount();
  const N = dominoes.length;
  let txt = "";
  let bg = COLOR.mustard;
  if (!knock.active && fallen === 0) {
    txt = `${SCN_LABEL[state.scn]} — 첫 도미노를 클릭하거나 [쓰러뜨리기] 버튼`;
    bg = COLOR.paper2;
  } else if (state.scn === SCN.NO_BASIS) {
    txt = "기초(P(1)) 미증명 → 첫 도미노가 안 쓰러진다";
    bg = COLOR.hot;
  } else if (state.scn === SCN.NO_STEP) {
    txt = "귀납 누락 → 첫 도미노만 쓰러지고 다음에 닿지 못함";
    bg = COLOR.hot;
  } else if (state.scn === SCN.GAP_VAR) {
    txt = `간격 변동 → P(${knock.failedAt})까지 쓰러지고 멈춤 (${fallen}/${N})`;
    bg = COLOR.hot;
  } else {
    if (fallen === N) {
      txt = `모든 P(n) 증명 — 두 단계 모두 만족 (${fallen}/${N})`;
      bg = COLOR.sage;
    } else {
      txt = `진행 중… (${fallen}/${N})`;
      bg = COLOR.mustard;
    }
  }

  ctx.fillStyle = COLOR.ink;
  ctx.font = "800 14px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const padX = 12, padY = 8;
  const tw = ctx.measureText(txt).width + padX * 2;
  const th = 28;
  const bx = 18, by = 18;
  ctx.fillStyle = bg;
  ctx.fillRect(bx, by, tw, th);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(bx, by, tw, th);
  const txtColor = (bg === COLOR.hot || bg === COLOR.sage) ? COLOR.paper : COLOR.ink;
  ctx.fillStyle = txtColor;
  ctx.fillText(txt, bx + padX, by + padY);
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  clearCanvas(w, h);
  drawScene(w, h);
}

function loop() {
  if (knock.active) {
    tickDominoes(performance.now());
    dirty = true;
  }
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// --- KaTeX rendering ---
function renderFormulas() {
  if (typeof katex === "undefined") return;
  const ex = EXAMPLES[state.exIdx];
  currentPropEl.innerHTML = "";
  katex.render(ex.tex, currentPropEl, { displayMode: true, throwOnError: false });

  // Substituted: show P(1), P(2), P(3) numeric checks
  const lhs1 = ex.fnLeft(1), rhs1 = ex.fnRight(1);
  const lhs2 = ex.fnLeft(2), rhs2 = ex.fnRight(2);
  const lhs3 = ex.fnLeft(3), rhs3 = ex.fnRight(3);
  const fmt = (v) => {
    if (!isFinite(v)) return "—";
    if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    return v.toFixed(2);
  };
  let cmpSym = state.exIdx === 3 ? ">" : "=";
  let html = `<span class="lhs">P(1): ${fmt(lhs1)} ${cmpSym} ${fmt(rhs1)} ✓</span><br/>` +
             `<span class="rhs">P(2): ${fmt(lhs2)} ${cmpSym} ${fmt(rhs2)} ✓</span><br/>` +
             `<span class="lhs">P(3): ${fmt(lhs3)} ${cmpSym} ${fmt(rhs3)} ✓</span>`;
  substitutedEl.innerHTML = html;

  // Proof card pieces
  proofBasisEl.innerHTML = "";
  katex.render(ex.basisTex, proofBasisEl, { displayMode: true, throwOnError: false });
  proofInductiveEl.innerHTML = "";
  katex.render(ex.inductiveTex, proofInductiveEl, { displayMode: true, throwOnError: false });
  proofConclusionEl.innerHTML = "";
  katex.render(ex.conclusionTex, proofConclusionEl, { displayMode: true, throwOnError: false });

  // Status chip
  statusPropEl.innerHTML = `P(n): <strong>${ex.short.replace("P(n): ", "")}</strong>`;
}

function updateStatus() {
  const N = dominoes.length;
  const c = fallenCount();
  statusFallenEl.innerHTML = `쓰러진 도미노: <strong>${c} / ${N}</strong>`;

  let verdict = "대기 중";
  let fail = false;
  if (knock.active || c > 0) {
    if (state.scn === SCN.BOTH) {
      verdict = (c === N) ? "모두 증명됨" : "진행 중";
      fail = false;
    } else if (state.scn === SCN.NO_BASIS) {
      verdict = "기초 누락";
      fail = true;
    } else if (state.scn === SCN.NO_STEP) {
      verdict = "귀납 누락";
      fail = true;
    } else {
      verdict = "간격 변동 — 멈춤";
      fail = true;
    }
  }
  statusVerdictEl.textContent = verdict;
  statusVerdictEl.classList.toggle("fail", fail);
}

// --- Scenario tabs ---
function setScenario(idx) {
  state.scn = ((idx % 4) + 4) % 4;
  scenarioPill.textContent = `SCN ${state.scn + 1} / 4 · ${SCN_LABEL[state.scn]}`;
  const tabs = scenarioTabs.querySelectorAll(".ea-tab");
  tabs.forEach((t, i) => t.classList.toggle("active", i === state.scn));
  resetDominoes();
  renderFormulas();
  saveState();
}

function setExample(idx) {
  state.exIdx = ((idx % EXAMPLES.length) + EXAMPLES.length) % EXAMPLES.length;
  const items = exampleRadio.querySelectorAll(".radio-item");
  items.forEach((it, i) => it.classList.toggle("on", i === state.exIdx));
  renderFormulas();
  saveState();
}

function setN(n) {
  state.N = Math.max(10, Math.min(80, n));
  nVal.textContent = state.N;
  nSlider.value = state.N;
  resetDominoes();
  saveState();
}

function setProofToggle(on) {
  state.showProof = on;
  proofToggle.classList.toggle("on", on);
  proofCard.style.display = on ? "" : "none";
  saveState();
}

// --- Listeners ---
nSlider.addEventListener("input", () => {
  setN(parseInt(nSlider.value, 10));
});

scenarioTabs.addEventListener("click", (e) => {
  const tab = e.target.closest(".ea-tab");
  if (!tab) return;
  setScenario(parseInt(tab.dataset.scn, 10));
});

exampleRadio.addEventListener("click", (e) => {
  const item = e.target.closest(".radio-item");
  if (!item) return;
  setExample(parseInt(item.dataset.ex, 10));
});

knockBtn.addEventListener("click", () => {
  if (knock.active) stopKnock();
  else startKnock();
});

resetBtn.addEventListener("click", () => {
  resetDominoes();
});

restartBtn.addEventListener("click", () => {
  resetDominoes();
  setTimeout(() => startKnock(), 100);
});

proofToggle.addEventListener("click", () => setProofToggle(!state.showProof));

// canvas click — click on first domino region to start knock
canvas.addEventListener("click", (e) => {
  if (knock.active) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  // Treat any click on left third of canvas as "knock first domino"
  if (x < rect.width * 0.5) {
    startKnock();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { e.preventDefault(); setScenario(0); }
  else if (e.key === "2") { e.preventDefault(); setScenario(1); }
  else if (e.key === "3") { e.preventDefault(); setScenario(2); }
  else if (e.key === "4") { e.preventDefault(); setScenario(3); }
  else if (e.key === "ArrowLeft") {
    e.preventDefault();
    setExample(state.exIdx - 1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    setExample(state.exIdx + 1);
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    if (knock.active) stopKnock(); else startKnock();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetDominoes();
  }
});

window.addEventListener("resize", () => { markDirty(); });

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  await window.tame.storage.set("induction-domino:state", {
    scn: state.scn, exIdx: state.exIdx, N: state.N, showProof: state.showProof,
  });
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    window.tame.log.info("activated", { id: window.tame.app.id });
    const saved = await window.tame.storage.get("induction-domino:state");
    if (saved && typeof saved === "object") {
      if (typeof saved.scn === "number") state.scn = saved.scn;
      if (typeof saved.exIdx === "number") state.exIdx = saved.exIdx;
      if (typeof saved.N === "number") state.N = saved.N;
      if (typeof saved.showProof === "boolean") state.showProof = saved.showProof;
    }
    nSlider.value = state.N;
    nVal.textContent = state.N;
    setProofToggle(state.showProof);
    setScenario(state.scn);
    setExample(state.exIdx);
  });
}

// Initial render
nSlider.value = state.N;
nVal.textContent = state.N;
setProofToggle(state.showProof);
setScenario(state.scn);
setExample(state.exIdx);
loop();
