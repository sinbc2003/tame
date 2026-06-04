// 함수의 극한 — ε-δ로 만나는 lim (Tier 1 .eduapp, Archetype C)
//
// 시연 핵심:
//   - 좌·우에서 동적 점이 a로 진동 접근 → y값 추적 → 두 화살표가 모두 L로 수렴
//   - ε 슬라이더(허용오차) → δ 자동 산출 → 가로 ε 띠 + 세로 δ 띠
//   - 4개 함수: 정의 안 됨/좌우 다름/특수/유리화

// ---------- 함수 정의 ----------
// approachable: a에 정의되지 않거나 단지 jump면 false
// 좌극한·우극한 별도, fAt(x) 함수값(없으면 NaN)

const FNS = [
  {
    id: 1,
    label: "다항 ÷ 다항 (정의 안 됨)",
    tex: "f(x) = \\dfrac{x^2 - 1}{x - 1}",
    transformTex:
      "\\dfrac{x^2-1}{x-1} = \\dfrac{(x-1)(x+1)}{x-1} = x+1 \\;(x\\neq 1)",
    aDefault: 1,
    aMin: -3,
    aMax: 3,
    aStep: 0.05,
    view: { xMin: -3, xMax: 5, yMin: -2, yMax: 6 },
    holes: [1],
    fAt(x) {
      if (Math.abs(x - 1) < 1e-10) return NaN;
      return (x * x - 1) / (x - 1);
    },
    leftLimit(a) { return a + 1; },
    rightLimit(a) { return a + 1; },
    sample(x) {
      if (Math.abs(x - 1) < 1e-9) return null;
      return (x * x - 1) / (x - 1);
    },
  },
  {
    id: 2,
    label: "|x| / x (좌우 다름)",
    tex: "f(x) = \\dfrac{|x|}{x}",
    transformTex:
      "\\dfrac{|x|}{x} = \\begin{cases} 1 & (x>0) \\\\ -1 & (x<0) \\end{cases}",
    aDefault: 0,
    aMin: -3,
    aMax: 3,
    aStep: 0.05,
    view: { xMin: -3, xMax: 3, yMin: -2.4, yMax: 2.4 },
    holes: [0],
    fAt(x) {
      if (Math.abs(x) < 1e-10) return NaN;
      return Math.abs(x) / x;
    },
    leftLimit(a) {
      if (Math.abs(a) < 1e-9) return -1;
      return a > 0 ? 1 : -1;
    },
    rightLimit(a) {
      if (Math.abs(a) < 1e-9) return 1;
      return a > 0 ? 1 : -1;
    },
    sample(x) {
      if (Math.abs(x) < 1e-9) return null;
      return x > 0 ? 1 : -1;
    },
  },
  {
    id: 3,
    label: "sin(x) / x",
    tex: "f(x) = \\dfrac{\\sin x}{x}",
    transformTex: "\\lim_{x\\to 0} \\dfrac{\\sin x}{x} = 1 \\;(\\text{기본 극한})",
    aDefault: 0,
    aMin: -6.5,
    aMax: 6.5,
    aStep: 0.1,
    view: { xMin: -7, xMax: 7, yMin: -0.5, yMax: 1.4 },
    holes: [0],
    fAt(x) {
      if (Math.abs(x) < 1e-10) return NaN;
      return Math.sin(x) / x;
    },
    leftLimit(a) { return Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a; },
    rightLimit(a) { return Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a; },
    sample(x) {
      if (Math.abs(x) < 1e-12) return 1;
      return Math.sin(x) / x;
    },
  },
  {
    id: 4,
    label: "(√(x+1) − 1) / x",
    tex: "f(x) = \\dfrac{\\sqrt{x+1}-1}{x}",
    transformTex:
      "\\dfrac{\\sqrt{x+1}-1}{x} \\cdot \\dfrac{\\sqrt{x+1}+1}{\\sqrt{x+1}+1} = \\dfrac{1}{\\sqrt{x+1}+1}",
    aDefault: 0,
    aMin: -0.95,
    aMax: 3,
    aStep: 0.05,
    view: { xMin: -1, xMax: 3, yMin: -0.2, yMax: 2.2 },
    holes: [0],
    fAt(x) {
      if (Math.abs(x) < 1e-10) return NaN;
      if (x + 1 < 0) return NaN;
      return (Math.sqrt(x + 1) - 1) / x;
    },
    leftLimit(a) {
      if (Math.abs(a) < 1e-9) return 0.5;
      return (Math.sqrt(a + 1) - 1) / a;
    },
    rightLimit(a) {
      if (Math.abs(a) < 1e-9) return 0.5;
      return (Math.sqrt(a + 1) - 1) / a;
    },
    sample(x) {
      if (x + 1 < 0) return null;
      if (Math.abs(x) < 1e-12) return 0.5;
      return (Math.sqrt(x + 1) - 1) / x;
    },
  },
];

// ---------- 상태 ----------

let fnIdx = 0;
let aVal = FNS[0].aDefault;
let epsVal = 0.5;
let mode = "both"; // 'left' | 'right' | 'both'
let zoomFactor = 1;
let playing = false;
let animPhase = 0; // 진동 위상 (rAF 누적)
let pointAmplitudeLeft = 0;
let pointAmplitudeRight = 0;
let dirty = true;

// ---------- DOM ----------

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const fnPicker = document.getElementById("fn-picker");
const aSlider = document.getElementById("aSlider");
const aValEl = document.getElementById("aVal");
const epsSlider = document.getElementById("epsSlider");
const epsValEl = document.getElementById("epsVal");
const deltaValEl = document.getElementById("deltaVal");
const modeTabs = document.querySelectorAll("#mode-tabs .ea-tab");
const playBtn = document.getElementById("playBtn");
const zoomBtn = document.getElementById("zoomBtn");
const resetBtn = document.getElementById("resetBtn");
const headFormulaEl = document.getElementById("head-formula");
const eqEpsDeltaEl = document.getElementById("eq-epsdelta");
const eqFnEl = document.getElementById("eq-fn");
const eqTransEl = document.getElementById("eq-trans");
const statLeft = document.getElementById("stat-left");
const statRight = document.getElementById("stat-right");
const statFa = document.getElementById("stat-fa");
const statVerdict = document.getElementById("stat-verdict");

// ---------- KaTeX 헬퍼 ----------

function renderTeX(target, tex, displayMode = false) {
  function tryRender() {
    if (typeof katex === "undefined") {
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

// 헤더 부제목·라벨 안의 KaTeX (HTML 안의 $...$를 변환)
function renderInlineMath(root) {
  if (typeof katex === "undefined") {
    requestAnimationFrame(() => renderInlineMath(root));
    return;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const texts = [];
  let n;
  while ((n = walker.nextNode())) texts.push(n);
  texts.forEach((tn) => {
    const text = tn.nodeValue;
    if (!text.includes("$")) return;
    const re = /\$([^$]+)\$/g;
    let m;
    let last = 0;
    let frag = document.createDocumentFragment();
    let found = false;
    while ((m = re.exec(text)) !== null) {
      found = true;
      if (m.index > last) {
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      }
      const span = document.createElement("span");
      try {
        katex.render(m[1], span, { throwOnError: false, strict: "ignore" });
      } catch (_) {
        span.textContent = m[1];
      }
      frag.appendChild(span);
      last = m.index + m[0].length;
    }
    if (!found) return;
    if (last < text.length) {
      frag.appendChild(document.createTextNode(text.slice(last)));
    }
    tn.parentNode.replaceChild(frag, tn);
  });
}

// ---------- 함수 선택 UI ----------

function buildFnPicker() {
  fnPicker.innerHTML = "";
  FNS.forEach((fn, i) => {
    const btn = document.createElement("button");
    btn.className = "fn-btn" + (i === fnIdx ? " active" : "");
    btn.dataset.idx = String(i);
    const num = document.createElement("span");
    num.className = "num";
    num.textContent = `[${fn.id}]`;
    const ttl = document.createElement("span");
    ttl.className = "ttl";
    ttl.textContent = fn.label;
    btn.appendChild(num);
    btn.appendChild(ttl);
    btn.addEventListener("click", () => selectFn(i));
    fnPicker.appendChild(btn);
  });
}

function selectFn(i) {
  if (i < 0 || i >= FNS.length) return;
  fnIdx = i;
  const fn = FNS[i];
  aVal = fn.aDefault;
  zoomFactor = 1;
  pointAmplitudeLeft = 0;
  pointAmplitudeRight = 0;
  // 슬라이더 동기화
  aSlider.min = String(fn.aMin);
  aSlider.max = String(fn.aMax);
  aSlider.step = String(fn.aStep);
  aSlider.value = String(aVal);
  aValEl.textContent = aVal.toFixed(2);
  // UI 갱신
  document.querySelectorAll(".fn-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.idx, 10) === i);
  });
  refreshFormulas();
  saveState();
  markDirty();
}

// ---------- 좌표 변환 ----------

function getView() {
  const fn = FNS[fnIdx];
  const v = fn.view;
  if (zoomFactor === 1) return v;
  const cx = aVal;
  const cy = (fn.leftLimit(aVal) + fn.rightLimit(aVal)) / 2;
  const wHalf = (v.xMax - v.xMin) / 2 / zoomFactor;
  const hHalf = (v.yMax - v.yMin) / 2 / zoomFactor;
  return {
    xMin: cx - wHalf,
    xMax: cx + wHalf,
    yMin: cy - hHalf,
    yMax: cy + hHalf,
  };
}

function fromX(x, w, view) {
  return ((x - view.xMin) / (view.xMax - view.xMin)) * w;
}
function fromY(y, h, view) {
  return h - ((y - view.yMin) / (view.yMax - view.yMin)) * h;
}

// ---------- δ 자동 계산 ----------
// ε이 정해지면, |f(x) - L| < ε 을 만족하는 a 근방의 최대 δ를 수치 탐색.
// 양쪽에서 표본 추출 → 처음으로 |f(x)-L| ≥ ε 가 되는 거리.

function computeDelta(eps) {
  const fn = FNS[fnIdx];
  const Lleft = fn.leftLimit(aVal);
  const Lright = fn.rightLimit(aVal);
  if (!isFinite(Lleft) || !isFinite(Lright)) return null;
  // 좌우 극한이 다르면 δ 의미 없음 → null
  if (Math.abs(Lleft - Lright) > 1e-7) return null;
  const L = Lleft;

  const view = fn.view;
  const range = (view.xMax - view.xMin) / 2;
  const steps = 400;
  let deltaL = range;
  let deltaR = range;
  // 우측 탐색
  for (let i = 1; i <= steps; i++) {
    const dx = (i / steps) * range;
    const x = aVal + dx;
    const y = fn.sample(x);
    if (y == null || !isFinite(y)) continue;
    if (Math.abs(y - L) >= eps) {
      deltaR = dx;
      break;
    }
  }
  // 좌측 탐색
  for (let i = 1; i <= steps; i++) {
    const dx = (i / steps) * range;
    const x = aVal - dx;
    const y = fn.sample(x);
    if (y == null || !isFinite(y)) continue;
    if (Math.abs(y - L) >= eps) {
      deltaL = dx;
      break;
    }
  }
  return Math.max(0.001, Math.min(deltaL, deltaR));
}

// ---------- 캔버스 그리기 ----------

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(100, rect.width) * dpr;
  canvas.height = Math.max(100, rect.height) * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clear(w, h) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
}

function drawAxes(w, h, view) {
  ctx.save();
  // 격자 — 매우 옅게
  ctx.strokeStyle = "#F1ECDA";
  ctx.lineWidth = 1;
  const xStep = niceStep(view.xMax - view.xMin);
  const yStep = niceStep(view.yMax - view.yMin);
  ctx.beginPath();
  for (let x = Math.ceil(view.xMin / xStep) * xStep; x <= view.xMax; x += xStep) {
    const px = fromX(x, w, view);
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = Math.ceil(view.yMin / yStep) * yStep; y <= view.yMax; y += yStep) {
    const py = fromY(y, h, view);
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = "#B89A6F";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (view.yMin <= 0 && view.yMax >= 0) {
    const py0 = fromY(0, h, view);
    ctx.moveTo(0, py0);
    ctx.lineTo(w, py0);
  }
  if (view.xMin <= 0 && view.xMax >= 0) {
    const px0 = fromX(0, w, view);
    ctx.moveTo(px0, 0);
    ctx.lineTo(px0, h);
  }
  ctx.stroke();

  // 축 눈금 라벨
  ctx.fillStyle = "#8B7355";
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = Math.ceil(view.xMin / xStep) * xStep; x <= view.xMax; x += xStep) {
    if (Math.abs(x) < 1e-9) continue;
    const px = fromX(x, w, view);
    let py = fromY(0, h, view);
    if (py < 6 || py > h - 6) py = h - 14;
    ctx.fillText(formatNum(x), px, py + 3);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(view.yMin / yStep) * yStep; y <= view.yMax; y += yStep) {
    if (Math.abs(y) < 1e-9) continue;
    const py = fromY(y, h, view);
    let px = fromX(0, w, view);
    if (px < 16) px = 18;
    if (px > w - 16) px = w - 4;
    ctx.fillText(formatNum(y), px - 3, py);
  }
  ctx.restore();
}

function niceStep(range) {
  const target = range / 10;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  const norm = target / pow;
  let mult;
  if (norm < 1.5) mult = 1;
  else if (norm < 3) mult = 2;
  else if (norm < 7) mult = 5;
  else mult = 10;
  return mult * pow;
}

function formatNum(x) {
  const a = Math.abs(x);
  if (a < 0.001) return "0";
  if (a >= 100) return x.toFixed(0);
  if (a >= 10) return x.toFixed(1);
  return Number(x.toFixed(2)).toString();
}

function drawEpsBand(w, h, view, L, eps) {
  if (!isFinite(L)) return;
  const yTop = fromY(L + eps, h, view);
  const yBot = fromY(L - eps, h, view);
  ctx.save();
  ctx.fillStyle = "var(--eps-band)";
  ctx.fillStyle = "rgba(199, 93, 44, 0.10)";
  ctx.fillRect(0, Math.min(yTop, yBot), w, Math.abs(yBot - yTop));
  ctx.strokeStyle = "rgba(199, 93, 44, 0.5)";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, yTop);
  ctx.lineTo(w, yTop);
  ctx.moveTo(0, yBot);
  ctx.lineTo(w, yBot);
  ctx.stroke();
  ctx.setLineDash([]);
  // 라벨
  ctx.fillStyle = "#C75D2C";
  ctx.font = "bold 11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`L+ε = ${formatNum(L + eps)}`, 8, yTop - 8);
  ctx.fillText(`L−ε = ${formatNum(L - eps)}`, 8, yBot + 8);
  ctx.restore();
}

function drawDeltaBand(w, h, view, a, delta) {
  if (delta == null) return;
  const xL = fromX(a - delta, w, view);
  const xR = fromX(a + delta, w, view);
  ctx.save();
  ctx.fillStyle = "rgba(107, 126, 78, 0.12)";
  ctx.fillRect(Math.min(xL, xR), 0, Math.abs(xR - xL), h);
  ctx.strokeStyle = "rgba(107, 126, 78, 0.5)";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xL, 0);
  ctx.lineTo(xL, h);
  ctx.moveTo(xR, 0);
  ctx.lineTo(xR, h);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#6B7E4E";
  ctx.font = "bold 11px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.fillText(`a−δ`, xL, h - 4);
  ctx.fillText(`a+δ`, xR, h - 4);
  ctx.restore();
}

function drawAVerticalLine(w, h, view, a) {
  const px = fromX(a, w, view);
  ctx.save();
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(px, 0);
  ctx.lineTo(px, h);
  ctx.stroke();
  ctx.setLineDash([]);
  // a 라벨
  ctx.fillStyle = "#2A2520";
  ctx.font = "bold 12px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`a = ${formatNum(a)}`, px, 6);
  ctx.restore();
}

function drawCurve(w, h, view) {
  const fn = FNS[fnIdx];
  ctx.save();
  ctx.strokeStyle = "#2A2520";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const STEPS = Math.max(400, Math.floor(w * 1.2));
  let pendingMove = true;
  ctx.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const x = view.xMin + ((view.xMax - view.xMin) * i) / STEPS;
    // hole 근방은 끊기
    let nearHole = false;
    for (const xh of fn.holes) {
      if (Math.abs(x - xh) < (view.xMax - view.xMin) / STEPS * 1.5) {
        nearHole = true;
        break;
      }
    }
    if (nearHole) {
      pendingMove = true;
      continue;
    }
    const y = fn.sample(x);
    if (y == null || !isFinite(y)) {
      pendingMove = true;
      continue;
    }
    if (y < view.yMin - 1 || y > view.yMax + 1) {
      pendingMove = true;
      continue;
    }
    const px = fromX(x, w, view);
    const py = fromY(y, h, view);
    if (pendingMove) {
      ctx.moveTo(px, py);
      pendingMove = false;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.stroke();

  // 빈 점 (hole) 표시
  for (const xh of fn.holes) {
    if (xh < view.xMin || xh > view.xMax) continue;
    const Lleft = fn.leftLimit(xh);
    const Lright = fn.rightLimit(xh);
    // hole at limit (단일)
    const ys = [];
    if (isFinite(Lleft)) ys.push(Lleft);
    if (isFinite(Lright) && Math.abs(Lright - Lleft) > 1e-7) ys.push(Lright);
    for (const yh of ys) {
      const px = fromX(xh, w, view);
      const py = fromY(yh, h, view);
      ctx.beginPath();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#2A2520";
      ctx.lineWidth = 2;
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawApproachPoints(w, h, view) {
  const fn = FNS[fnIdx];
  const ampL = pointAmplitudeLeft;
  const ampR = pointAmplitudeRight;

  // 좌측 점: a - ampL
  if (mode === "left" || mode === "both") {
    const x = aVal - Math.max(0.0005, ampL);
    const y = fn.sample(x);
    if (y != null && isFinite(y)) drawDot(w, h, view, x, y, "#C75D2C", "L");
  }
  // 우측 점: a + ampR
  if (mode === "right" || mode === "both") {
    const x = aVal + Math.max(0.0005, ampR);
    const y = fn.sample(x);
    if (y != null && isFinite(y)) drawDot(w, h, view, x, y, "#6B7E4E", "R");
  }

  // 극한 위치 표시 (목표 화살표)
  const Lleft = fn.leftLimit(aVal);
  const Lright = fn.rightLimit(aVal);

  if (mode === "left" || mode === "both") {
    if (isFinite(Lleft)) drawTargetArrow(w, h, view, aVal, Lleft, "#C75D2C", "left");
  }
  if (mode === "right" || mode === "both") {
    if (isFinite(Lright)) drawTargetArrow(w, h, view, aVal, Lright, "#6B7E4E", "right");
  }
}

function drawDot(w, h, view, x, y, color, side) {
  const px = fromX(x, w, view);
  const py = fromY(y, h, view);
  ctx.save();
  // 잔상 원 (큰 반투명)
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // 본 점
  ctx.fillStyle = color;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 점선: x축까지 (현재 x값)
  ctx.strokeStyle = color;
  ctx.setLineDash([2, 3]);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const py0 = fromY(0, h, view);
  ctx.moveTo(px, py);
  ctx.lineTo(px, py0);
  // y값까지 가로 점선
  const px0 = view.xMin <= 0 && view.xMax >= 0 ? fromX(0, w, view) : 0;
  ctx.moveTo(px, py);
  ctx.lineTo(px0, py);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // y값 라벨
  ctx.fillStyle = color;
  ctx.font = "bold 10.5px 'D2Coding', monospace";
  ctx.textAlign = side === "left" ? "right" : "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${formatNum(y)}`, px + (side === "left" ? -8 : 8), py);
  ctx.restore();
}

function drawTargetArrow(w, h, view, a, L, color, side) {
  if (!(view.yMin <= L && L <= view.yMax)) return;
  const py = fromY(L, h, view);
  const pxA = fromX(a, w, view);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  // 짧은 가로 마커
  ctx.beginPath();
  if (side === "left") {
    ctx.moveTo(pxA - 2, py);
    ctx.lineTo(pxA - 14, py);
    // 화살촉
    ctx.lineTo(pxA - 9, py - 4);
    ctx.moveTo(pxA - 14, py);
    ctx.lineTo(pxA - 9, py + 4);
  } else {
    ctx.moveTo(pxA + 2, py);
    ctx.lineTo(pxA + 14, py);
    ctx.lineTo(pxA + 9, py - 4);
    ctx.moveTo(pxA + 14, py);
    ctx.lineTo(pxA + 9, py + 4);
  }
  ctx.stroke();
  // L 라벨 (한 번만)
  if (side === "right") {
    ctx.font = "bold 12px 'D2Coding', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`L = ${formatNum(L)}`, pxA + 18, py);
  }
  ctx.restore();
}

function render() {
  fitCanvas();
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  const view = getView();
  const fn = FNS[fnIdx];
  const Lleft = fn.leftLimit(aVal);
  const Lright = fn.rightLimit(aVal);
  const Lavg = (Lleft + Lright) / 2;
  const sameLR = isFinite(Lleft) && isFinite(Lright) && Math.abs(Lleft - Lright) < 1e-7;
  const Lvis = sameLR ? Lleft : Lavg;
  const delta = computeDelta(epsVal);

  clear(w, h);
  drawAxes(w, h, view);
  if (sameLR && isFinite(Lvis)) {
    drawEpsBand(w, h, view, Lvis, epsVal);
    drawDeltaBand(w, h, view, aVal, delta);
  }
  drawAVerticalLine(w, h, view, aVal);
  drawCurve(w, h, view);
  drawApproachPoints(w, h, view);

  // δ 표기 갱신
  if (delta == null) {
    deltaValEl.textContent = "—  (좌·우극한 다름: lim 부존재)";
    deltaValEl.style.color = "#C9302C";
  } else {
    deltaValEl.textContent = formatNum(delta);
    deltaValEl.style.color = "";
  }
}

function markDirty() { dirty = true; }

function loop() {
  if (playing) {
    animPhase += 0.035;
    // 양쪽 진폭이 점진적으로 0으로 수렴하다 다시 확장 (수업에서 반복 보여주기)
    const cycle = (Math.sin(animPhase * 0.7) + 1) / 2; // 0..1
    // reach: 점이 가깝게 다가갔다 다시 멀어지는 사이클
    const fn = FNS[fnIdx];
    const baseAmp = (fn.view.xMax - fn.view.xMin) * 0.18;
    pointAmplitudeLeft = baseAmp * cycle * (0.5 + 0.5 * Math.cos(animPhase * 1.3));
    pointAmplitudeRight = baseAmp * cycle * (0.5 + 0.5 * Math.sin(animPhase * 1.1));
    // 0에 수렴하도록 살짝 압축
    pointAmplitudeLeft = Math.max(0.0005, pointAmplitudeLeft * 0.9);
    pointAmplitudeRight = Math.max(0.0005, pointAmplitudeRight * 0.9);
    dirty = true;
  }
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 상태 표시 갱신 ----------

function refreshStatus() {
  const fn = FNS[fnIdx];
  const Lleft = fn.leftLimit(aVal);
  const Lright = fn.rightLimit(aVal);
  const fa = fn.fAt(aVal);

  statLeft.textContent = isFinite(Lleft) ? formatNum(Lleft) : "—";
  statRight.textContent = isFinite(Lright) ? formatNum(Lright) : "—";

  if (isNaN(fa)) {
    statFa.textContent = "정의되지 않음";
    statFa.className = "val warn";
  } else {
    statFa.textContent = formatNum(fa);
    statFa.className = "val";
  }

  const same = isFinite(Lleft) && isFinite(Lright) && Math.abs(Lleft - Lright) < 1e-7;
  if (same) {
    statVerdict.textContent = "극한 존재";
    statVerdict.className = "verdict exists";
  } else {
    statVerdict.textContent = "극한 존재하지 않음";
    statVerdict.className = "verdict dne";
  }
  // 색상
  statLeft.className = "val" + (same ? " ok" : " err");
  statRight.className = "val" + (same ? " ok" : " err");
}

// ---------- 수식 렌더 ----------

function refreshFormulas() {
  const fn = FNS[fnIdx];
  const Lleft = fn.leftLimit(aVal);
  const Lright = fn.rightLimit(aVal);
  const same = isFinite(Lleft) && isFinite(Lright) && Math.abs(Lleft - Lright) < 1e-7;
  const Lstr = same ? formatTeX(Lleft) : "L";

  // 헤더 식: lim_{x→a} f(x) = L
  renderTeX(
    headFormulaEl,
    `\\lim_{x \\to ${formatTeX(aVal)}} f(x) = ${Lstr}`,
    false,
  );

  // ε-δ 정의
  renderTeX(
    eqEpsDeltaEl,
    `|x - a| < \\delta \\;\\Rightarrow\\; |f(x) - L| < \\varepsilon`,
    true,
  );

  // 현재 함수
  renderTeX(eqFnEl, fn.tex, true);

  // 변형
  renderTeX(eqTransEl, fn.transformTex, true);

  // status row의 KaTeX 라벨
  renderInlineMath(document.querySelector(".ea-status"));
  renderInlineMath(document.querySelector(".ea-controls"));
  renderInlineMath(document.querySelector(".ea-subtitle"));

  refreshStatus();
}

function formatTeX(x) {
  const r = Math.round(x * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 1e-9) return String(Math.round(r));
  return r.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

// ---------- 컨트롤 이벤트 ----------

function onAChange() {
  aVal = parseFloat(aSlider.value);
  aValEl.textContent = aVal.toFixed(2);
  refreshFormulas();
  saveState();
  markDirty();
}
function onEpsChange() {
  epsVal = parseFloat(epsSlider.value);
  epsValEl.textContent = epsVal.toFixed(2);
  refreshFormulas();
  saveState();
  markDirty();
}
function setMode(m) {
  mode = m;
  modeTabs.forEach((t) => t.classList.toggle("active", t.dataset.mode === m));
  saveState();
  markDirty();
}
function togglePlay() {
  playing = !playing;
  playBtn.textContent = playing ? "정지" : "재생";
  playBtn.classList.toggle("primary", !playing);
  if (!playing) {
    pointAmplitudeLeft = 0.0005;
    pointAmplitudeRight = 0.0005;
  }
  markDirty();
}
function toggleZoom() {
  zoomFactor = zoomFactor === 1 ? 4 : 1;
  zoomBtn.textContent = zoomFactor === 1 ? "줌인" : "줌아웃";
  markDirty();
}
function resetAll() {
  selectFn(fnIdx);
  epsVal = 0.5;
  epsSlider.value = "0.5";
  epsValEl.textContent = "0.50";
  zoomFactor = 1;
  zoomBtn.textContent = "줌인";
  if (playing) togglePlay();
  setMode("both");
  refreshFormulas();
  markDirty();
}

aSlider.addEventListener("input", onAChange);
epsSlider.addEventListener("input", onEpsChange);
modeTabs.forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode)));
playBtn.addEventListener("click", togglePlay);
zoomBtn.addEventListener("click", toggleZoom);
resetBtn.addEventListener("click", resetAll);

window.addEventListener("resize", markDirty);

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === " ") {
    e.preventDefault();
    togglePlay();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    epsVal = Math.max(0.05, epsVal - (e.shiftKey ? 0.2 : 0.05));
    epsSlider.value = String(epsVal);
    epsValEl.textContent = epsVal.toFixed(2);
    refreshFormulas();
    saveState();
    markDirty();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    epsVal = Math.min(2, epsVal + (e.shiftKey ? 0.2 : 0.05));
    epsSlider.value = String(epsVal);
    epsValEl.textContent = epsVal.toFixed(2);
    refreshFormulas();
    saveState();
    markDirty();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    const fn = FNS[fnIdx];
    const step = e.shiftKey ? 0.5 : fn.aStep;
    aVal = Math.min(fn.aMax, aVal + step);
    aSlider.value = String(aVal);
    aValEl.textContent = aVal.toFixed(2);
    refreshFormulas();
    saveState();
    markDirty();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    const fn = FNS[fnIdx];
    const step = e.shiftKey ? 0.5 : fn.aStep;
    aVal = Math.max(fn.aMin, aVal - step);
    aSlider.value = String(aVal);
    aValEl.textContent = aVal.toFixed(2);
    refreshFormulas();
    saveState();
    markDirty();
  } else if (e.key === "1") selectFn(0);
  else if (e.key === "2") selectFn(1);
  else if (e.key === "3") selectFn(2);
  else if (e.key === "4") selectFn(3);
  else if (e.key === "r" || e.key === "R") resetAll();
});

// ---------- 영속화 ----------

let saveTimer = null;
function saveState() {
  if (!(window.tame?.storage)) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame.storage.set("state", {
      fnIdx,
      aVal,
      epsVal,
      mode,
    });
  }, 200);
}

async function restoreState() {
  if (!(window.tame?.storage)) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s) return;
    if (typeof s.fnIdx === "number" && s.fnIdx >= 0 && s.fnIdx < FNS.length) {
      fnIdx = s.fnIdx;
    }
    const fn = FNS[fnIdx];
    aVal = typeof s.aVal === "number" ? s.aVal : fn.aDefault;
    if (aVal < fn.aMin) aVal = fn.aMin;
    if (aVal > fn.aMax) aVal = fn.aMax;
    epsVal = typeof s.epsVal === "number" ? s.epsVal : 0.5;
    mode = s.mode || "both";
  } catch (_) {
    // ignore
  }
}

// ---------- 부트 ----------

async function boot() {
  await restoreState();
  buildFnPicker();
  const fn = FNS[fnIdx];
  aSlider.min = String(fn.aMin);
  aSlider.max = String(fn.aMax);
  aSlider.step = String(fn.aStep);
  aSlider.value = String(aVal);
  aValEl.textContent = aVal.toFixed(2);
  epsSlider.value = String(epsVal);
  epsValEl.textContent = epsVal.toFixed(2);
  setMode(mode);
  refreshFormulas();
  fitCanvas();
  markDirty();
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await boot();
  });
} else {
  boot();
}
