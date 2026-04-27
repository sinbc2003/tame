// 인수분해 시각화 — Tier 1 .eduapp
// 4가지 패턴: 공통인수 / 완전제곱식 / 합차공식 / 이차식

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const tabs = Array.from(document.querySelectorAll(".tab"));
const patternTitle = document.getElementById("patternTitle");
const generalForm = document.getElementById("generalForm");
const currentForm = document.getElementById("currentForm");
const factoredForm = document.getElementById("factoredForm");
const verifyForm = document.getElementById("verifyForm");
const coefControls = document.getElementById("coefControls");
const stepSlider = document.getElementById("step");
const stepVal = document.getElementById("stepVal");
const toggleBtn = document.getElementById("toggleBtn");
const resetBtn = document.getElementById("resetBtn");

// ---------- pattern definitions ----------
const PATTERNS = [
  {
    id: 0,
    name: "공통인수",
    general: "ax^2 + bx \\;=\\; x\\,(ax + b)",
    coefs: [
      { key: "a", label: "계수 a", min: 1, max: 8, step: 1, value: 6 },
      { key: "b", label: "계수 b", min: 1, max: 12, step: 1, value: 9 },
    ],
    initial: { a: 6, b: 9 },
  },
  {
    id: 1,
    name: "완전제곱식",
    general: "x^2 + 2bx + b^2 \\;=\\; (x + b)^2",
    coefs: [
      { key: "b", label: "값 b", min: 1, max: 8, step: 1, value: 3 },
    ],
    initial: { b: 3 },
  },
  {
    id: 2,
    name: "합차공식",
    general: "x^2 - a^2 \\;=\\; (x + a)(x - a)",
    coefs: [
      { key: "a", label: "값 a", min: 1, max: 9, step: 1, value: 5 },
    ],
    initial: { a: 5 },
  },
  {
    id: 3,
    name: "이차식 ax² + bx + c",
    general: "x^2 + (p+q)x + pq \\;=\\; (x + p)(x + q)",
    coefs: [
      { key: "p", label: "값 p", min: 1, max: 7, step: 1, value: 2 },
      { key: "q", label: "값 q", min: 1, max: 7, step: 1, value: 3 },
    ],
    initial: { p: 2, q: 3 },
  },
];

const state = {
  pattern: 0,
  step: 0,            // 0 .. 3 분해 진행도
  playing: false,
  direction: 1,       // 1: 인수분해 진행(0→3), -1: 전개 진행(3→0)
  coefs: { a: 6, b: 9 },
  rafId: 0,
};

// ---------- KaTeX helpers ----------
function texInline(target, tex) {
  if (typeof katex === "undefined") {
    target.textContent = tex;
    return;
  }
  katex.render(tex, target, { displayMode: false, throwOnError: false });
}
function texBlock(target, tex) {
  if (typeof katex === "undefined") {
    target.textContent = tex;
    return;
  }
  katex.render(tex, target, { displayMode: true, throwOnError: false });
}

// ---------- canvas DPR ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---------- drawing primitives ----------
function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawCard(x, y, w, h, opts = {}) {
  const fill = opts.fill ?? "#FFFCF5";
  const stroke = opts.stroke ?? "#E8DCC4";
  const strokeWidth = opts.strokeWidth ?? 1.5;
  const radius = opts.radius ?? 8;
  const shadow = opts.shadow ?? true;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(62, 44, 27, 0.10)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
  }
  roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = strokeWidth;
  roundRect(x, y, w, h, radius);
  ctx.stroke();

  if (opts.label) {
    ctx.fillStyle = opts.labelColor ?? "#3E2C1B";
    ctx.font = `${opts.labelWeight ?? 600} ${opts.labelSize ?? 22}px Pretendard, -apple-system, 'Malgun Gothic', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.label, x + w / 2, y + h / 2);
  }
}

function lerp(a, b, t) { return a + (b - a) * t; }
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

// ---------- pattern renderers ----------
// 모든 렌더러는 (w, h, t)를 받음. t는 0~3 단계.
//   0~1: 항/도형 등장
//   1~2: 공통 부분/축 정렬
//   2~3: 인수분해 형태로 묶기

function renderCommonFactor(w, h, t) {
  const { a, b } = state.coefs;
  // 6x² + 9x → 3x(2x + 3): 공통인수 = gcd(a, b) 중 x 포함
  const g = gcd(a, b);
  const a2 = a / g, b2 = b / g;

  const cy = h / 2;
  const cardH = 64;

  // 0->1: 두 항 등장 (좌측 6x², 우측 9x)
  const stage1 = clamp01(t);
  const opacity1 = stage1;

  // 1->2: 공통 인수 3x를 강조하고 항에서 분리
  const stage2 = clamp01(t - 1);
  // 2->3: 묶기
  const stage3 = clamp01(t - 2);

  ctx.globalAlpha = opacity1;

  // pattern: ax² + bx
  const cardW = 130;
  const gap = 28;
  const groupW = cardW * 2 + gap + 30;
  const startX = w / 2 - groupW / 2;

  // 항1: ax²
  drawCard(startX, cy - cardH / 2, cardW, cardH, {
    fill: "#FFFCF5", stroke: "#E8DCC4",
    label: `${a}x²`,
  });
  // +
  ctx.fillStyle = "#8B7355";
  ctx.font = "600 26px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("+", startX + cardW + 14, cy);
  // 항2: bx
  drawCard(startX + cardW + gap, cy - cardH / 2, cardW, cardH, {
    fill: "#FFFCF5", stroke: "#E8DCC4",
    label: `${b}x`,
  });

  ctx.globalAlpha = 1;

  // stage2: 공통인수 추출 — 두 카드 위에 각각 ${g}x 머스타드 카드 띄움
  if (stage2 > 0) {
    const liftY = lerp(0, -56, easeInOut(stage2));
    const subW = 60, subH = 36;
    const x1 = startX + cardW / 2 - subW / 2;
    const x2 = startX + cardW + gap + cardW / 2 - subW / 2;

    ctx.globalAlpha = easeInOut(stage2);
    drawCard(x1, cy + liftY - subH / 2, subW, subH, {
      fill: "#D4A35C", stroke: "#A57F4C",
      label: `${g}x`, labelColor: "#3E2C1B", labelSize: 16,
    });
    drawCard(x2, cy + liftY - subH / 2, subW, subH, {
      fill: "#D4A35C", stroke: "#A57F4C",
      label: `${g}x`, labelColor: "#3E2C1B", labelSize: 16,
    });

    // 본 카드 안의 라벨을 분해해 표시 (g·rest)
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "600 22px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // overlay labels: a/g·x, b/g
    // 페이드: 원래 라벨 위에 다시 그림
    drawCard(startX, cy - cardH / 2, cardW, cardH, {
      fill: "#FFFCF5", stroke: "#E8DCC4",
      label: `${a2}x`,
    });
    drawCard(startX + cardW + gap, cy - cardH / 2, cardW, cardH, {
      fill: "#FFFCF5", stroke: "#E8DCC4",
      label: `${b2}`,
    });
    // +
    ctx.fillStyle = "#8B7355";
    ctx.font = "600 26px Pretendard, sans-serif";
    ctx.fillText("+", startX + cardW + 14, cy);
  }

  // stage3: 묶음 — 테라코타 보더 박스로 (g·x)·(rest1+rest2)
  if (stage3 > 0) {
    const e = easeInOut(stage3);
    ctx.globalAlpha = e;
    // 테라코타 박스가 두 카드 + + 기호 전체를 감쌈
    const padX = 14, padY = 18;
    const boxX = startX - padX;
    const boxY = cy - cardH / 2 - padY;
    const boxW = cardW * 2 + gap + padX * 2;
    const boxH = cardH + padY * 2;
    ctx.strokeStyle = "#C75D2C";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // 좌측: g·x 카드 (머스타드)
    const factorW = 66, factorH = 50;
    const factorX = boxX - factorW - 20;
    const factorY = boxY + boxH / 2 - factorH / 2;
    drawCard(factorX, factorY, factorW, factorH, {
      fill: "#D4A35C", stroke: "#A57F4C",
      label: `${g}x`, labelColor: "#3E2C1B", labelSize: 18,
    });
    // 곱 표기 ·
    ctx.fillStyle = "#8B7355";
    ctx.font = "700 22px Pretendard, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("×", factorX + factorW + 10, boxY + boxH / 2);

    ctx.globalAlpha = 1;
  }
}

function renderPerfectSquare(w, h, t) {
  const { b } = state.coefs;
  // x² + 2bx + b² = (x + b)²
  // 시각: 한 변이 (x+b)인 정사각형이 4 영역으로 분할 → 인수분해는 합쳐 보임
  const cx = w / 2, cy = h / 2;
  const unit = Math.min(w, h) * 0.06;
  const xLen = unit * 4;
  const bLen = unit * Math.max(1, b);
  const total = xLen + bLen;

  const stage1 = clamp01(t);     // 정사각형 등장
  const stage2 = clamp01(t - 1); // 4영역 분할 라인
  const stage3 = clamp01(t - 2); // 외곽을 (x+b)² 보더로 묶음

  const x0 = cx - total / 2, y0 = cy - total / 2;

  // 베이지 외곽
  ctx.globalAlpha = easeInOut(stage1);
  drawCard(x0, y0, total, total, {
    fill: "#FFFCF5", stroke: "#E8DCC4", radius: 6,
  });
  ctx.globalAlpha = 1;

  // 4영역
  if (stage2 > 0) {
    const e = easeInOut(stage2);
    ctx.globalAlpha = e;
    // x² (좌상)
    drawCard(x0 + 4, y0 + 4, xLen - 8, xLen - 8, {
      fill: "#EFE7D2", stroke: "#B89A6F", radius: 4, shadow: false,
      label: "x²", labelColor: "#3E2C1B", labelSize: 22,
    });
    // bx (우상)
    drawCard(x0 + xLen + 4, y0 + 4, bLen - 8, xLen - 8, {
      fill: "#D4A35C", stroke: "#A57F4C", radius: 4, shadow: false,
      label: `${b}x`, labelColor: "#3E2C1B", labelSize: 18,
    });
    // bx (좌하)
    drawCard(x0 + 4, y0 + xLen + 4, xLen - 8, bLen - 8, {
      fill: "#D4A35C", stroke: "#A57F4C", radius: 4, shadow: false,
      label: `${b}x`, labelColor: "#3E2C1B", labelSize: 18,
    });
    // b² (우하)
    drawCard(x0 + xLen + 4, y0 + xLen + 4, bLen - 8, bLen - 8, {
      fill: "#C75D2C", stroke: "#A53F1C", radius: 4, shadow: false,
      label: `${b * b}`, labelColor: "#FFFCF5", labelSize: 18,
    });
    ctx.globalAlpha = 1;
  }

  // (x+b)² 묶음 보더
  if (stage3 > 0) {
    ctx.globalAlpha = easeInOut(stage3);
    ctx.strokeStyle = "#C75D2C";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    roundRect(x0 - 8, y0 - 8, total + 16, total + 16, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // 변 라벨 (x + b)
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "600 16px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("x", x0 + xLen / 2, y0 - 22);
    ctx.fillText(`${b}`, x0 + xLen + bLen / 2, y0 - 22);
    ctx.fillText("+", x0 + xLen, y0 - 22);
    ctx.save();
    ctx.translate(x0 - 22, y0 + total / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`x + ${b}`, 0, 0);
    ctx.restore();

    ctx.globalAlpha = 1;
  }
}

function renderSquareDiff(w, h, t) {
  const { a } = state.coefs;
  // x² - a² = (x+a)(x-a)
  // 시각: 큰 정사각형(x²)에서 작은 정사각형(a²)을 빼면 L자 → 직사각형 (x+a)·(x-a)로 변형
  const cx = w / 2, cy = h / 2;
  const unit = Math.min(w, h) * 0.05;
  const xLen = unit * 6;
  const aLen = unit * Math.max(1, a) * 0.5;
  // (x-a) > 0 보장: a < x
  const small = Math.min(aLen, xLen - unit);

  const stage1 = clamp01(t);
  const stage2 = clamp01(t - 1);
  const stage3 = clamp01(t - 2);

  // 큰 정사각형 (x²)
  const big = { x: cx - xLen / 2 - 60, y: cy - xLen / 2 };
  ctx.globalAlpha = easeInOut(stage1);
  drawCard(big.x, big.y, xLen, xLen, {
    fill: "#EFE7D2", stroke: "#B89A6F",
    label: "x²", labelSize: 22, radius: 6,
  });
  ctx.globalAlpha = 1;

  // 빼기: a² 사각형 (테라코타)이 우하단에 등장 후 떨어져 나감
  if (stage2 > 0) {
    const e = easeInOut(stage2);
    // L자 만들기: 우하단 a×a를 분리
    const cornerX = big.x + xLen - small;
    const cornerY = big.y + xLen - small;
    // L자 마스킹 — a² 영역을 베이지 카드로 덮음
    drawCard(cornerX, cornerY, small, small, {
      fill: "#F5EFE0", stroke: "#B89A6F",
      label: `${a}²`, labelColor: "#8B7355", labelSize: 14,
      shadow: false, radius: 4,
    });

    // 마이너스 기호
    ctx.fillStyle = "#C75D2C";
    ctx.font = "700 26px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("−", big.x + xLen + 30, cy);

    // 분리되어 나간 a² 카드
    const sepX = big.x + xLen + 60 + lerp(0, 0, e);
    drawCard(sepX, cy - small / 2, small, small, {
      fill: "#C75D2C", stroke: "#A53F1C",
      label: `${a * a}`, labelColor: "#FFFCF5", labelSize: 16,
      radius: 4,
    });
  }

  // (x+a)(x-a) 직사각형 변형: 우측에 결과 직사각형 표기
  if (stage3 > 0) {
    const e = easeInOut(stage3);
    ctx.globalAlpha = e;
    const recW = xLen + aLen, recH = xLen - aLen;
    const rx = cx + 80;
    const ry = cy - recH / 2;
    drawCard(rx, ry, recW, recH, {
      fill: "#FFFCF5", stroke: "#C75D2C", strokeWidth: 2.5, radius: 6,
    });
    // 변 라벨
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "600 14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`x + ${a}`, rx + recW / 2, ry - 16);
    ctx.save();
    ctx.translate(rx - 18, ry + recH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`x − ${a}`, 0, 0);
    ctx.restore();

    ctx.globalAlpha = 1;
  }
}

function renderQuadratic(w, h, t) {
  const { p, q } = state.coefs;
  // x² + (p+q)x + pq = (x+p)(x+q)
  const cx = w / 2, cy = h / 2;
  const unit = Math.min(w, h) * 0.05;
  const xLen = unit * 5;
  const pLen = unit * Math.max(1, p) * 0.7;
  const qLen = unit * Math.max(1, q) * 0.7;

  const total = xLen + pLen + qLen;

  const stage1 = clamp01(t);
  const stage2 = clamp01(t - 1);
  const stage3 = clamp01(t - 2);

  const x0 = cx - (xLen + qLen) / 2;
  const y0 = cy - (xLen + pLen) / 2;

  // 1단계: 큰 직사각형 등장
  ctx.globalAlpha = easeInOut(stage1);
  drawCard(x0, y0, xLen + qLen, xLen + pLen, {
    fill: "#FFFCF5", stroke: "#E8DCC4", radius: 6,
  });
  ctx.globalAlpha = 1;

  // 2단계: 4영역 분할
  if (stage2 > 0) {
    const e = easeInOut(stage2);
    ctx.globalAlpha = e;
    // x² (좌상)
    drawCard(x0 + 4, y0 + 4, xLen - 8, xLen - 8, {
      fill: "#EFE7D2", stroke: "#B89A6F", radius: 4, shadow: false,
      label: "x²", labelColor: "#3E2C1B", labelSize: 22,
    });
    // qx (우상)
    drawCard(x0 + xLen + 4, y0 + 4, qLen - 8, xLen - 8, {
      fill: "#D4A35C", stroke: "#A57F4C", radius: 4, shadow: false,
      label: `${q}x`, labelColor: "#3E2C1B", labelSize: 16,
    });
    // px (좌하)
    drawCard(x0 + 4, y0 + xLen + 4, xLen - 8, pLen - 8, {
      fill: "#D4A35C", stroke: "#A57F4C", radius: 4, shadow: false,
      label: `${p}x`, labelColor: "#3E2C1B", labelSize: 16,
    });
    // pq (우하)
    drawCard(x0 + xLen + 4, y0 + xLen + 4, qLen - 8, pLen - 8, {
      fill: "#C75D2C", stroke: "#A53F1C", radius: 4, shadow: false,
      label: `${p * q}`, labelColor: "#FFFCF5", labelSize: 16,
    });
    ctx.globalAlpha = 1;
  }

  // 3단계: (x+p)(x+q) 묶음
  if (stage3 > 0) {
    ctx.globalAlpha = easeInOut(stage3);
    ctx.strokeStyle = "#C75D2C";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    roundRect(x0 - 8, y0 - 8, xLen + qLen + 16, xLen + pLen + 16, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // 변 라벨 (가로: x + q)
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "600 14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`x + ${q}`, x0 + (xLen + qLen) / 2, y0 - 20);
    // 세로: x + p
    ctx.save();
    ctx.translate(x0 - 22, y0 + (xLen + pLen) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`x + ${p}`, 0, 0);
    ctx.restore();

    ctx.globalAlpha = 1;
  }
}

// ---------- top-level render ----------
function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;

  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);

  const t = state.step;
  switch (state.pattern) {
    case 0: renderCommonFactor(w, h, t); break;
    case 1: renderPerfectSquare(w, h, t); break;
    case 2: renderSquareDiff(w, h, t); break;
    case 3: renderQuadratic(w, h, t); break;
  }

  updateFormulas();
  stepVal.textContent = `${state.step.toFixed(2)} / 3`;
}

// ---------- formulas (KaTeX) ----------
function updateFormulas() {
  const p = PATTERNS[state.pattern];
  patternTitle.textContent = p.name;
  texBlock(generalForm, p.general);

  const c = state.coefs;
  let cur = "", fac = "", ver = "";
  switch (state.pattern) {
    case 0: {
      const g = gcd(c.a, c.b);
      const a2 = c.a / g, b2 = c.b / g;
      cur = `${c.a}x^2 + ${c.b}x`;
      fac = `${g}x\\,(${a2}x + ${b2})`;
      ver = `${g}x \\cdot ${a2}x + ${g}x \\cdot ${b2} = ${c.a}x^2 + ${c.b}x \\;\\checkmark`;
      break;
    }
    case 1: {
      cur = `x^2 + ${2 * c.b}x + ${c.b * c.b}`;
      fac = `(x + ${c.b})^2`;
      ver = `x^2 + 2 \\cdot ${c.b} \\cdot x + ${c.b}^2 = x^2 + ${2 * c.b}x + ${c.b * c.b} \\;\\checkmark`;
      break;
    }
    case 2: {
      cur = `x^2 - ${c.a * c.a}`;
      fac = `(x + ${c.a})(x - ${c.a})`;
      ver = `(x)^2 - (${c.a})^2 = x^2 - ${c.a * c.a} \\;\\checkmark`;
      break;
    }
    case 3: {
      const sum = c.p + c.q;
      const prod = c.p * c.q;
      cur = `x^2 + ${sum}x + ${prod}`;
      fac = `(x + ${c.p})(x + ${c.q})`;
      ver = `x^2 + (${c.p} + ${c.q})x + ${c.p}\\cdot${c.q} = x^2 + ${sum}x + ${prod} \\;\\checkmark`;
      break;
    }
  }
  texBlock(currentForm, cur);
  texBlock(factoredForm, fac);
  texInline(verifyForm, ver);
}

// ---------- coef controls ----------
function buildCoefControls() {
  const p = PATTERNS[state.pattern];
  coefControls.innerHTML = "";
  state.coefs = { ...p.initial };
  for (const c of p.coefs) {
    const wrap = document.createElement("div");
    wrap.className = "slider-group";
    const row = document.createElement("div");
    row.className = "row";
    const lbl = document.createElement("span");
    lbl.className = "label";
    lbl.textContent = c.label;
    const val = document.createElement("span");
    val.className = "val";
    val.textContent = String(c.value);
    row.appendChild(lbl);
    row.appendChild(val);
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(c.min);
    input.max = String(c.max);
    input.step = String(c.step);
    input.value = String(c.value);
    input.addEventListener("input", () => {
      state.coefs[c.key] = parseFloat(input.value);
      val.textContent = input.value;
      render();
      saveState();
    });
    wrap.appendChild(row);
    wrap.appendChild(input);
    coefControls.appendChild(wrap);
  }
}

// ---------- animation ----------
function play() {
  if (state.playing) return;
  state.playing = true;
  toggleBtn.textContent = state.direction > 0 ? "⏸ 인수분해 진행…" : "⏸ 전개 진행…";
  toggleBtn.classList.toggle("expanding", state.direction < 0);

  const start = performance.now();
  const fromT = state.step;
  const toT = state.direction > 0 ? 3 : 0;
  const duration = Math.abs(toT - fromT) * 700 + 200;

  const loop = (now) => {
    if (!state.playing) return;
    const k = Math.min(1, (now - start) / duration);
    state.step = lerp(fromT, toT, k);
    stepSlider.value = String(state.step);
    render();
    if (k < 1) {
      state.rafId = requestAnimationFrame(loop);
    } else {
      state.playing = false;
      state.direction = -state.direction;
      toggleBtn.textContent = state.direction > 0 ? "▶ 인수분해 재생" : "▶ 전개 재생";
      toggleBtn.classList.toggle("expanding", state.direction < 0);
      saveState();
    }
  };
  state.rafId = requestAnimationFrame(loop);
}

function stopPlay() {
  state.playing = false;
  cancelAnimationFrame(state.rafId);
  toggleBtn.textContent = state.direction > 0 ? "▶ 인수분해 재생" : "▶ 전개 재생";
  toggleBtn.classList.toggle("expanding", state.direction < 0);
}

// ---------- helpers ----------
function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a || 1;
}
function clamp01(x) { return Math.max(0, Math.min(1, x)); }

// ---------- events ----------
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const idx = parseInt(tab.dataset.pattern, 10);
    setPattern(idx);
  });
});

function setPattern(idx) {
  state.pattern = idx;
  tabs.forEach((tb, i) => tb.classList.toggle("active", i === idx));
  buildCoefControls();
  state.step = 0;
  state.direction = 1;
  stepSlider.value = "0";
  stopPlay();
  render();
  saveState();
}

stepSlider.addEventListener("input", () => {
  state.step = parseFloat(stepSlider.value);
  stopPlay();
  render();
  saveState();
});

toggleBtn.addEventListener("click", () => {
  if (state.playing) {
    stopPlay();
    return;
  }
  // 종단점에 있으면 방향 자동 결정
  if (state.step >= 2.99) state.direction = -1;
  else if (state.step <= 0.01) state.direction = 1;
  play();
});

resetBtn.addEventListener("click", () => {
  const p = PATTERNS[state.pattern];
  state.coefs = { ...p.initial };
  state.step = 0;
  state.direction = 1;
  stepSlider.value = "0";
  buildCoefControls();
  stopPlay();
  render();
  saveState();
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key >= "1" && e.key <= "4") {
    setPattern(parseInt(e.key, 10) - 1);
    e.preventDefault();
  } else if (e.key === " ") {
    e.preventDefault();
    if (state.playing) stopPlay();
    else {
      if (state.step >= 2.99) state.direction = -1;
      else if (state.step <= 0.01) state.direction = 1;
      play();
    }
  } else if (e.key === "ArrowLeft") {
    state.step = Math.max(0, state.step - 0.25);
    stepSlider.value = String(state.step);
    stopPlay();
    render();
    saveState();
  } else if (e.key === "ArrowRight") {
    state.step = Math.min(3, state.step + 0.25);
    stepSlider.value = String(state.step);
    stopPlay();
    render();
    saveState();
  }
});

window.addEventListener("resize", render);

// ---------- persistence ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  await window.tame.storage.set("state", {
    pattern: state.pattern,
    coefs: state.coefs,
    step: state.step,
    direction: state.direction,
  });
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  const s = await window.tame.storage.get("state");
  if (s && typeof s === "object") {
    if (typeof s.pattern === "number" && PATTERNS[s.pattern]) {
      state.pattern = s.pattern;
      tabs.forEach((tb, i) => tb.classList.toggle("active", i === s.pattern));
    }
    buildCoefControls();
    if (s.coefs && typeof s.coefs === "object") {
      const p = PATTERNS[state.pattern];
      for (const c of p.coefs) {
        if (typeof s.coefs[c.key] === "number") state.coefs[c.key] = s.coefs[c.key];
      }
      // 슬라이더 값 동기화
      const inputs = coefControls.querySelectorAll("input[type=range]");
      const valEls = coefControls.querySelectorAll(".val");
      p.coefs.forEach((c, i) => {
        if (inputs[i]) inputs[i].value = String(state.coefs[c.key]);
        if (valEls[i]) valEls[i].textContent = String(state.coefs[c.key]);
      });
    }
    if (typeof s.step === "number") {
      state.step = s.step;
      stepSlider.value = String(s.step);
    }
    if (typeof s.direction === "number") state.direction = s.direction;
  } else {
    buildCoefControls();
  }
}

// ---------- boot ----------
function start() {
  buildCoefControls();
  render();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    await loadState();
    render();
  });
}
start();
