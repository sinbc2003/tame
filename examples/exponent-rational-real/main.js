// 지수의 확장 — 유리수와 실수 지수 (kr.edushin.exponent-rational-real)
// 5개 모드: 정수 / 거듭제곱근 / 유리수 지수 / 실수 지수 / 통합 그래프

const COLORS = {
  bg: "#FBF8F0",
  board: "#FFFFFF",
  line: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  muted: "#8B7355",
  softLine: "#E6DEC9",
  grid: "#EFE7D2",
  integer: "#1F3A5F",
  integerFill: "rgba(31,58,95,0.18)",
  rational: "#5C7A2E",
  rationalFill: "rgba(92,122,46,0.20)",
  real: "#C75D2C",
  realFill: "rgba(199,93,44,0.20)",
  root: "#5E4B8C",
  rootFill: "rgba(94,75,140,0.18)",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const stageTitle = document.getElementById("stageTitle");
const stageSub = document.getElementById("stageSub");
const bigEq = document.getElementById("bigEq");
const sliderArea = document.getElementById("sliderArea");
const insightBody = document.getElementById("insightBody");
const modeGrid = document.getElementById("modeGrid");

const MODES = ["int", "root", "rat", "real", "unify"];
const MODE_LABELS = {
  int:   { title: "1. 정수 지수 복습", sub: "$a^x\\ \\text{for}\\ x \\in \\mathbb{Z}$" },
  root:  { title: "2. 거듭제곱근 $\\sqrt[n]{a}$", sub: "$x^n = a$ 의 양의 해" },
  rat:   { title: "3. 유리수 지수 $a^{m/n}$", sub: "지수법칙으로부터 강제됨" },
  real:  { title: "4. 실수 지수 — 무리수 지수", sub: "유리수 근사의 극한" },
  unify: { title: "5. 통합 그래프 $y = a^x$", sub: "정수 $\\to$ 유리수 $\\to$ 실수" },
};

const state = {
  mode: "int",
  a: 2,
  // root mode: ⁿ√a, slider n, slider value-of-a
  rootN: 3,
  rootA: 8,
  // rational mode: a^(m/n)
  m: 2,
  n: 3,
  // real mode: precision of √2 approximation (0..7)
  prec: 3,
  // unify mode: granularity (1=integer, 2=halves, 3=quarters, 4=eighths, 5=dense)
  gran: 1,
  granPrev: 0,
  granAt: 0,
};

function renderTex(el, tex, display) {
  if (!el) return;
  if (window.katex) {
    try {
      katex.render(tex, el, { displayMode: !!display, throwOnError: false });
      return;
    } catch (_) {}
  }
  el.textContent = tex;
}
function renderInline(el, tex) {
  if (!el) return;
  if (window.katex) {
    try {
      el.innerHTML = katex.renderToString(tex, { displayMode: false, throwOnError: false });
      return;
    } catch (_) {}
  }
  el.textContent = tex;
}

function fitCanvas() {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(r.width * dpr));
  canvas.height = Math.max(1, Math.floor(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return r;
}

function clearStage() {
  const r = canvas.getBoundingClientRect();
  ctx.fillStyle = COLORS.board;
  ctx.fillRect(0, 0, r.width, r.height);
  return r;
}

function caption(text, x, y, color, size, align) {
  ctx.fillStyle = color || COLORS.muted;
  ctx.font = `${size || 13}px 'Pretendard', 'Malgun Gothic', sans-serif`;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

function eqLabel(text, x, y, color, size, align) {
  ctx.fillStyle = color || COLORS.line;
  ctx.font = `${size || 16}px 'D2Coding', 'Consolas', monospace`;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function drawDot(x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

// ========================================================================
// MODE 1: 정수 지수 복습
// ========================================================================
function renderInt(r) {
  const a = state.a;
  const padX = 36, padY = 56;
  const tableW = r.width - padX * 2;
  const xs = [-3, -2, -1, 0, 1, 2, 3];

  caption(`a = ${a}, 정수 지수 a^x  (x ∈ Z)`, padX, 28, COLORS.muted, 13);

  // 표
  const cols = xs.length;
  const cellW = Math.min(120, tableW / cols);
  for (let i = 0; i < cols; i++) {
    const cx = padX + i * cellW;
    const cy = padY;
    const xv = xs[i];
    const isZero = xv === 0;
    const isNeg = xv < 0;
    const color = isNeg ? COLORS.real : (isZero ? COLORS.rational : COLORS.integer);
    const fill = isNeg ? COLORS.realFill : (isZero ? COLORS.rationalFill : COLORS.integerFill);
    ctx.fillStyle = fill;
    ctx.fillRect(cx, cy, cellW - 4, 70);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx, cy, cellW - 4, 70);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(`x = ${xv}`, cx + (cellW - 4) / 2, cy + 18);
    ctx.fillStyle = color;
    ctx.font = "16px 'D2Coding', monospace";
    let lbl;
    if (xv >= 0) lbl = String(Math.pow(a, xv));
    else lbl = `1/${Math.pow(a, -xv)}`;
    ctx.fillText(lbl, cx + (cellW - 4) / 2, cy + 50);
  }

  // 그래프
  const gx0 = padX, gy0 = padY + 100;
  const gw = tableW, gh = r.height - gy0 - 36;
  if (gh < 80) return;
  drawAxes(gx0, gy0, gw, gh, -3.5, 3.5, -1, Math.pow(a, 3) + 1);
  // 정수 지수 점들만
  for (let i = 0; i < cols; i++) {
    const xv = xs[i];
    const yv = Math.pow(a, xv);
    const px = mapX(xv, gx0, gw, -3.5, 3.5);
    const py = mapY(yv, gy0, gh, -1, Math.pow(a, 3) + 1);
    const color = xv < 0 ? COLORS.real : (xv === 0 ? COLORS.rational : COLORS.integer);
    drawDot(px, py, 5, color, "#FFFFFF");
  }
  caption("정수 지수만 사용 → 점 7개. 사이의 빈틈은 어떻게 채울까?", gx0, gy0 + gh + 22, COLORS.muted, 12);
}

function drawAxes(gx, gy, gw, gh, xMin, xMax, yMin, yMax) {
  // 격자
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x++) {
    const px = mapX(x, gx, gw, xMin, xMax);
    ctx.moveTo(px, gy);
    ctx.lineTo(px, gy + gh);
  }
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y++) {
    const py = mapY(y, gy, gh, yMin, yMax);
    ctx.moveTo(gx, py);
    ctx.lineTo(gx + gw, py);
  }
  ctx.stroke();
  // x=0, y=0 축
  ctx.strokeStyle = COLORS.softLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (xMin <= 0 && xMax >= 0) {
    const p0 = mapX(0, gx, gw, xMin, xMax);
    ctx.moveTo(p0, gy);
    ctx.lineTo(p0, gy + gh);
  }
  if (yMin <= 0 && yMax >= 0) {
    const p0 = mapY(0, gy, gh, yMin, yMax);
    ctx.moveTo(gx, p0);
    ctx.lineTo(gx + gw, p0);
  }
  ctx.stroke();
  // bbox
  ctx.strokeStyle = COLORS.softLine;
  ctx.strokeRect(gx, gy, gw, gh);
  // tick labels
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px 'Pretendard', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x++) {
    const px = mapX(x, gx, gw, xMin, xMax);
    ctx.fillText(String(x), px, gy + gh + 4);
  }
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y += Math.max(1, Math.floor((yMax - yMin) / 8))) {
    const py = mapY(y, gy, gh, yMin, yMax);
    ctx.fillText(String(y), gx - 4, py);
  }
}
function mapX(x, gx, gw, xMin, xMax) { return gx + ((x - xMin) / (xMax - xMin)) * gw; }
function mapY(y, gy, gh, yMin, yMax) { return gy + gh - ((y - yMin) / (yMax - yMin)) * gh; }

// ========================================================================
// MODE 2: 거듭제곱근 — y = x^n 그래프와 y = a 의 교점
// ========================================================================
function renderRoot(r) {
  const n = state.rootN, A = state.rootA;
  const padX = 36, padY = 50;
  const tableW = r.width - padX * 2;

  caption(`정의: ⁿ√a 는 x^n = a 의 양의 해 (a > 0). 현재 n = ${n}, a = ${A}`, padX, 28, COLORS.muted, 13);

  const gx0 = padX, gy0 = padY;
  const gw = tableW, gh = r.height - gy0 - 60;
  if (gh < 80) return;

  // 좌표 범위
  const xMin = 0, xMax = Math.pow(A, 1 / n) * 1.6 + 0.5;
  const yMin = -1, yMax = A * 1.4;

  drawAxes(gx0, gy0, gw, gh, xMin, xMax, yMin, yMax);

  // y = a 가로선
  ctx.strokeStyle = COLORS.real;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  const yA = mapY(A, gy0, gh, yMin, yMax);
  ctx.moveTo(gx0, yA);
  ctx.lineTo(gx0 + gw, yA);
  ctx.stroke();
  ctx.setLineDash([]);
  caption(`y = ${A}`, gx0 + gw - 12, yA - 6, COLORS.real, 12, "right");

  // y = x^n 곡선
  ctx.strokeStyle = COLORS.integer;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  let first = true;
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const xv = xMin + ((xMax - xMin) * i) / N;
    const yv = Math.pow(xv, n);
    if (yv > yMax * 1.2 || yv < yMin) continue;
    const px = mapX(xv, gx0, gw, xMin, xMax);
    const py = mapY(yv, gy0, gh, yMin, yMax);
    if (first) { ctx.moveTo(px, py); first = false; }
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  caption(`y = x^${n}`, gx0 + 12, gy0 + 18, COLORS.integer, 12);

  // 교점
  const sol = Math.pow(A, 1 / n);
  const psx = mapX(sol, gx0, gw, xMin, xMax);
  const psy = mapY(A, gy0, gh, yMin, yMax);
  drawDot(psx, psy, 7, COLORS.root, "#FFFFFF");
  // dropdown 점선
  ctx.strokeStyle = COLORS.root;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(psx, psy);
  ctx.lineTo(psx, gy0 + gh);
  ctx.stroke();
  ctx.setLineDash([]);
  caption(`x = ⁿ√a ≈ ${sol.toFixed(4)}`, psx + 10, psy - 8, COLORS.root, 13);

  // 식
  caption(`교점: x^${n} = ${A}  ⇒  x = ${A}^{1/${n}} = ⁿ√${A} ≈ ${sol.toFixed(4)}`, padX, gy0 + gh + 28, COLORS.line, 13);
  caption(`검산: x^${n} = ${Math.pow(sol, n).toFixed(4)} ≈ ${A}`, padX, gy0 + gh + 50, COLORS.muted, 12);
}

// ========================================================================
// MODE 3: 유리수 지수 a^(m/n) = ⁿ√(a^m)
// ========================================================================
function renderRat(r) {
  const a = state.a, m = state.m, n = state.n;
  const padX = 36, padY = 50;

  caption(`a = ${a}, m = ${m}, n = ${n}  →  a^(m/n)`, padX, 28, COLORS.muted, 13);

  // 도출 단계 박스
  const stepY = padY;
  const stepW = Math.min(680, r.width - padX * 2);
  const stepX = (r.width - stepW) / 2;
  ctx.fillStyle = "#FBF8F0";
  ctx.strokeStyle = COLORS.rational;
  ctx.lineWidth = 2;
  ctx.fillRect(stepX, stepY, stepW, 230);
  ctx.strokeRect(stepX, stepY, stepW, 230);

  caption("도출: 지수법칙이 유리수에서도 성립한다고 가정하면…", stepX + 14, stepY + 22, COLORS.muted, 12);
  ctx.fillStyle = COLORS.line;
  ctx.font = "16px 'D2Coding', 'Consolas', monospace";
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`(a^(1/${n}))^${n}  =  a^(${n}·1/${n})  =  a^1  =  a`) : `(a^(1/${n}))^${n}  =  a^(${n}·1/${n})  =  a^1  =  a`), stepX + 14, stepY + 56);
  ctx.fillStyle = COLORS.rational;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`즉 a^(1/${n})  은  ${n}제곱하면 a 가 되는 수  =  ⁿ√a`) : `즉 a^(1/${n})  은  ${n}제곱하면 a 가 되는 수  =  ⁿ√a`), stepX + 14, stepY + 84);
  ctx.fillStyle = COLORS.line;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`따라서  a^(${m}/${n})  =  (a^(1/${n}))^${m}  =  (ⁿ√a)^${m}`) : `따라서  a^(${m}/${n})  =  (a^(1/${n}))^${m}  =  (ⁿ√a)^${m}`), stepX + 14, stepY + 116);
  ctx.fillStyle = COLORS.line;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`             또는  =  ⁿ√(a^${m})`) : `             또는  =  ⁿ√(a^${m})`), stepX + 14, stepY + 144);

  const val = Math.pow(a, m / n);
  const aPowM = Math.pow(a, m);
  ctx.fillStyle = COLORS.real;
  ctx.font = "18px 'D2Coding', monospace";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`수치 검증: ${a}^(${m}/${n})  =  ⁿ√(${aPowM})  ≈  ${val.toFixed(6)}`) : `수치 검증: ${a}^(${m}/${n})  =  ⁿ√(${aPowM})  ≈  ${val.toFixed(6)}`), stepX + 14, stepY + 184);

  // 검증: val^n
  ctx.fillStyle = COLORS.muted;
  ctx.font = "13px 'Pretendard', sans-serif";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`검산: (${val.toFixed(4)})^${n} = ${Math.pow(val, n).toFixed(4)} ≈ ${aPowM}`) : `검산: (${val.toFixed(4)})^${n} = ${Math.pow(val, n).toFixed(4)} ≈ ${aPowM}`), stepX + 14, stepY + 212);

  // 표: 같은 a 에 대해 다양한 m/n
  const tabY = stepY + 260;
  if (tabY + 80 < r.height) {
    caption(`표: a = ${a} 에 대한 유리수 지수`, padX, tabY, COLORS.muted, 12);
    const examples = [
      { m: 1, n: 2, label: "1/2" },
      { m: 1, n: 3, label: "1/3" },
      { m: 2, n: 3, label: "2/3" },
      { m: 3, n: 2, label: "3/2" },
      { m: -1, n: 2, label: "-1/2" },
    ];
    const cellW = Math.min(150, (r.width - padX * 2) / examples.length);
    for (let i = 0; i < examples.length; i++) {
      const cx = padX + i * cellW;
      const cy = tabY + 16;
      const ex = examples[i];
      const isCur = (ex.m === m && ex.n === n);
      ctx.fillStyle = isCur ? COLORS.rationalFill : "transparent";
      ctx.fillRect(cx, cy, cellW - 4, 60);
      ctx.strokeStyle = isCur ? COLORS.rational : COLORS.softLine;
      ctx.lineWidth = isCur ? 2 : 1;
      ctx.strokeRect(cx, cy, cellW - 4, 60);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px 'Pretendard', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^(${ex.label})`) : `a^(${ex.label})`), cx + (cellW - 4) / 2, cy + 18);
      ctx.fillStyle = isCur ? COLORS.rational : COLORS.line;
      ctx.font = "14px 'D2Coding', monospace";
      ctx.fillText(Math.pow(a, ex.m / ex.n).toFixed(4), cx + (cellW - 4) / 2, cy + 46);
    }
  }
}

// ========================================================================
// MODE 4: 실수 지수 — 무리수 지수 (2^√2)
// ========================================================================
const SQRT2_APPROX = [1, 1.4, 1.41, 1.414, 1.4142, 1.41421, 1.414213, 1.4142135];
function renderReal(r) {
  const a = state.a;
  const prec = Math.max(0, Math.min(SQRT2_APPROX.length - 1, state.prec));
  const padX = 36, padY = 48;
  const target = Math.sqrt(2);
  const targetVal = Math.pow(a, target);

  caption(`a = ${a}, x = √2 = 1.41421356...  의 유리수 근사`, padX, 28, COLORS.muted, 13);

  // 좌측: 근사 수열 표
  const colW = (r.width - padX * 2 - 32) / 2;
  const tableX = padX, tableY = padY;
  caption("유리수 근사 r → a^r", tableX, tableY, COLORS.muted, 12);
  for (let i = 0; i <= prec; i++) {
    const cy = tableY + 22 + i * 26;
    const r0 = SQRT2_APPROX[i];
    const v = Math.pow(a, r0);
    const isLast = i === prec;
    if (isLast) {
      ctx.fillStyle = COLORS.realFill;
      ctx.fillRect(tableX, cy - 4, colW, 24);
    }
    ctx.fillStyle = isLast ? COLORS.real : COLORS.line;
    ctx.font = "13px 'D2Coding', monospace";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`r = ${r0.toFixed(7).padEnd(9)}  →  ${a}^r ≈ ${v.toFixed(8)}`) : `r = ${r0.toFixed(7).padEnd(9)}  →  ${a}^r ≈ ${v.toFixed(8)}`), tableX + 6, cy + 8);
  }

  // 우측: 수직선 시각화
  const lineX0 = padX + colW + 32;
  const lineY = padY + 110;
  const lineW = colW;
  // 범위: targetVal ± δ
  const allVals = SQRT2_APPROX.slice(0, prec + 1).map((rr) => Math.pow(a, rr));
  let vMin = Math.min(...allVals, targetVal);
  let vMax = Math.max(...allVals, targetVal);
  const pad = (vMax - vMin) * 0.25 + 0.1;
  vMin -= pad; vMax += pad;

  caption(`수직선 위 a^r 의 위치 (수렴)`, lineX0, padY + 80, COLORS.muted, 12);

  // 축
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lineX0, lineY);
  ctx.lineTo(lineX0 + lineW, lineY);
  ctx.stroke();
  // 양 끝 텍스트
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px 'D2Coding', monospace";
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillText(vMin.toFixed(4), lineX0, lineY + 16);
  ctx.textAlign = "right";
  ctx.fillText(vMax.toFixed(4), lineX0 + lineW, lineY + 16);

  // 정확값 마커
  const xt = lineX0 + ((targetVal - vMin) / (vMax - vMin)) * lineW;
  ctx.strokeStyle = COLORS.real;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xt, lineY - 14);
  ctx.lineTo(xt, lineY + 6);
  ctx.stroke();
  ctx.fillStyle = COLORS.real;
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`${a}^√2 ≈ ${targetVal.toFixed(6)}`) : `${a}^√2 ≈ ${targetVal.toFixed(6)}`), xt, lineY - 18);

  // 점들
  for (let i = 0; i <= prec; i++) {
    const r0 = SQRT2_APPROX[i];
    const v = Math.pow(a, r0);
    const xx = lineX0 + ((v - vMin) / (vMax - vMin)) * lineW;
    const opacity = 0.3 + (0.7 * i) / Math.max(1, prec);
    drawDot(xx, lineY, 4 + i * 0.4, `rgba(199,93,44,${opacity})`, "#FFFFFF");
  }

  // 결론 박스
  const concY = padY + 240;
  if (concY + 80 < r.height) {
    const boxW = Math.min(700, r.width - padX * 2);
    const boxX = (r.width - boxW) / 2;
    ctx.fillStyle = COLORS.realFill;
    ctx.fillRect(boxX, concY, boxW, 80);
    ctx.strokeStyle = COLORS.real;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, concY, boxW, 80);
    ctx.fillStyle = COLORS.line;
    ctx.font = "18px 'D2Coding', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`${a}^√2  =  lim (r→√2, r 유리수)  ${a}^r`) : `${a}^√2  =  lim (r→√2, r 유리수)  ${a}^r`), r.width / 2, concY + 32);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "12px 'Pretendard', sans-serif";
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath("정의: 유리수 근사가 만든 수열 a^r 의 극한값으로 a^√2 를 약속한다.") : "정의: 유리수 근사가 만든 수열 a^r 의 극한값으로 a^√2 를 약속한다."), r.width / 2, concY + 58);
;
  }
}

// ========================================================================
// MODE 5: 통합 그래프 — y = a^x
// ========================================================================
function renderUnify(r) {
  const a = state.a;
  const gran = state.gran;
  // 단계 변경 직후 새로운 점들에 fade-in 적용 (350ms)
  const fadeDur = 350;
  const tElapsed = performance.now() - state.granAt;
  const fade = state.granAt > 0 && state.gran > state.granPrev
    ? Math.min(1, tElapsed / fadeDur)
    : 1;
  // gran이 prev보다 크면 추가된 단계만 fade
  const newLevel = (state.granAt > 0 && state.gran > state.granPrev) ? state.gran : -1;
  if (fade < 1) requestAnimationFrame(() => requestRender());

  const padX = 36, padY = 50;
  const gx0 = padX, gy0 = padY;
  const gw = r.width - padX * 2;
  const gh = r.height - gy0 - 90;
  if (gh < 100) return;

  const xMin = -3, xMax = 3;
  const yMin = -0.5, yMax = Math.pow(a, 3) + 1;

  caption(`y = ${a}^x   (단계: ${["정수만", "1/2 단위", "1/4 단위", "1/8 단위", "촘촘하게(실수)"][gran - 1]})`, padX, 28, COLORS.muted, 13);

  drawAxes(gx0, gy0, gw, gh, xMin, xMax, yMin, yMax);

  // 단계별로 점 찍기
  if (gran >= 5) {
    // 실수 — 곡선
    ctx.strokeStyle = COLORS.real;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    let first = true;
    const N = 360;
    for (let i = 0; i <= N; i++) {
      const xv = xMin + ((xMax - xMin) * i) / N;
      const yv = Math.pow(a, xv);
      if (yv > yMax * 1.2) continue;
      const px = mapX(xv, gx0, gw, xMin, xMax);
      const py = mapY(yv, gy0, gh, yMin, yMax);
      if (first) { ctx.moveTo(px, py); first = false; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 점들 — 단계별로 누적 노출
  // gran=1: 정수
  for (let xv = xMin; xv <= xMax; xv++) {
    const yv = Math.pow(a, xv);
    if (yv > yMax) continue;
    const px = mapX(xv, gx0, gw, xMin, xMax);
    const py = mapY(yv, gy0, gh, yMin, yMax);
    drawDot(px, py, 5.5, COLORS.integer, "#FFFFFF");
  }

  if (gran >= 2) {
    const alpha = (newLevel === 2) ? fade : 1;
    if (alpha < 1) ctx.globalAlpha = alpha;
    for (let i = -6; i <= 6; i++) {
      const xv = i / 2;
      if (xv === Math.trunc(xv)) continue; // skip integers (already drawn)
      const yv = Math.pow(a, xv);
      if (yv > yMax) continue;
      const px = mapX(xv, gx0, gw, xMin, xMax);
      const py = mapY(yv, gy0, gh, yMin, yMax);
      drawDot(px, py, 4, COLORS.rational, "#FFFFFF");
    }
    if (alpha < 1) ctx.globalAlpha = 1;
  }

  if (gran >= 3) {
    const alpha = (newLevel === 3) ? fade : 1;
    if (alpha < 1) ctx.globalAlpha = alpha;
    for (let i = -12; i <= 12; i++) {
      const xv = i / 4;
      if (Math.abs(xv * 2 - Math.round(xv * 2)) < 1e-9) continue;
      const yv = Math.pow(a, xv);
      if (yv > yMax) continue;
      const px = mapX(xv, gx0, gw, xMin, xMax);
      const py = mapY(yv, gy0, gh, yMin, yMax);
      drawDot(px, py, 3, COLORS.rational, null);
    }
    if (alpha < 1) ctx.globalAlpha = 1;
  }
  if (gran >= 4) {
    const alpha = (newLevel === 4) ? fade : 1;
    if (alpha < 1) ctx.globalAlpha = alpha;
    for (let i = -24; i <= 24; i++) {
      const xv = i / 8;
      if (Math.abs(xv * 4 - Math.round(xv * 4)) < 1e-9) continue;
      const yv = Math.pow(a, xv);
      if (yv > yMax) continue;
      const px = mapX(xv, gx0, gw, xMin, xMax);
      const py = mapY(yv, gy0, gh, yMin, yMax);
      drawDot(px, py, 2.2, COLORS.rational, null);
    }
    if (alpha < 1) ctx.globalAlpha = 1;
  }

  // 범례 / 설명
  const txtY = gy0 + gh + 28;
  caption("• 파랑 = 정수 지수   • 초록 = 유리수 지수   • 주황 = 실수 지수 (연속 곡선)", padX, txtY, COLORS.muted, 12);
  if (gran === 5) {
    caption("→ 빈틈이 사라져 연속함수가 됨. 이것이 지수함수 y = a^x.", padX, txtY + 22, COLORS.real, 13);
  } else {
    caption(`→ 슬라이더를 더 올려 ${["", "유리수를 더 채우거나", "더 촘촘히", "더 촘촘히", ""][Math.max(0, gran - 1)]} 실수까지 이어가 보세요.`,
      padX, txtY + 22, COLORS.muted, 12);
  }
}

// ========================================================================
// formula bar
// ========================================================================
function updateFormulaBar() {
  let tex = "";
  switch (state.mode) {
    case "int":
      tex = `a^x \\ (x \\in \\mathbb{Z})`;
      break;
    case "root":
      tex = `\\sqrt[${state.rootN}]{${state.rootA}} \\approx ${Math.pow(state.rootA, 1 / state.rootN).toFixed(4)}`;
      break;
    case "rat":
      tex = `a^{${state.m}/${state.n}} = \\sqrt[${state.n}]{a^{${state.m}}} = (\\sqrt[${state.n}]{a})^{${state.m}}`;
      break;
    case "real":
      tex = `${state.a}^{\\sqrt{2}} = \\lim_{r \\to \\sqrt{2},\\ r \\in \\mathbb{Q}} ${state.a}^{r}`;
      break;
    case "unify":
      tex = `y = ${state.a}^{x},\\ x \\in \\mathbb{R}`;
      break;
  }
  renderTex(bigEq, tex, true);
}

// ========================================================================
// sliders
// ========================================================================
function setSliderHTML(html) {
  sliderArea.innerHTML = html;
  Array.from(sliderArea.querySelectorAll("input[type=range]")).forEach((el) => {
    el.addEventListener("input", () => {
      const k = el.dataset.key;
      const v = parseFloat(el.value);
      // gran 변경 시 fade-in 애니메이션을 위해 이전 값과 변경 시점 기록
      if (k === "gran" && state.gran !== v) {
        state.granPrev = state.gran;
        state.granAt = performance.now();
      }
      state[k] = v;
      const valEl = sliderArea.querySelector(`[data-val="${k}"]`);
      if (valEl) valEl.textContent = v;
      // rational mode: m can be negative; n must be ≥ 1
      if (state.mode === "rat") {
        if (state.n < 1) state.n = 1;
        if (state.n === 0) state.n = 1;
      }
      requestRender();
    });
  });
}

function buildSliders() {
  const aRow = `
    <div class="slider-group">
      <div class="row"><span class="label">밑 a</span><span class="val" data-val="a">${state.a}</span></div>
      <input type="range" min="2" max="5" step="1" data-key="a" value="${state.a}"/>
    </div>`;
  switch (state.mode) {
    case "int":
      setSliderHTML(aRow);
      break;
    case "root":
      setSliderHTML(`
        <div class="slider-group">
          <div class="row"><span class="label">근차 n</span><span class="val" data-val="rootN">${state.rootN}</span></div>
          <input type="range" min="2" max="6" step="1" data-key="rootN" value="${state.rootN}"/>
        </div>
        <div class="slider-group">
          <div class="row"><span class="label">a (양수)</span><span class="val" data-val="rootA">${state.rootA}</span></div>
          <input type="range" min="2" max="32" step="1" data-key="rootA" value="${state.rootA}"/>
        </div>`);
      break;
    case "rat":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">분자 m</span><span class="val" data-val="m">${state.m}</span></div>
          <input type="range" min="-3" max="5" step="1" data-key="m" value="${state.m}"/>
        </div>
        <div class="slider-group">
          <div class="row"><span class="label">분모 n (≥ 1)</span><span class="val" data-val="n">${state.n}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="n" value="${state.n}"/>
        </div>`);
      break;
    case "real":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">근사 정밀도 prec</span><span class="val" data-val="prec">${state.prec}</span></div>
          <input type="range" min="0" max="7" step="1" data-key="prec" value="${state.prec}"/>
        </div>`);
      break;
    case "unify":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">단계 (1정수 → 5실수)</span><span class="val" data-val="gran">${state.gran}</span></div>
          <input type="range" min="1" max="5" step="1" data-key="gran" value="${state.gran}"/>
        </div>`);
      break;
  }
}

function buildInsight() {
  let html = "";
  switch (state.mode) {
    case "int":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">정수 지수의 정의</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">정수 지수만으로는 빈틈</div>
          <div class="def-eq" style="font-size:12px;color:var(--muted)">$x$ 가 정수일 때만 $a^x$ 가 정의됨. $x = 1/2,\\ \\sqrt{2}$ 등은? $\\to$ 다음 모드로.</div>
        </div>
      </div>`;
      insightBody.innerHTML = html;
      renderInline(document.getElementById("ins1"), `a^{0}=1,\\ a^{n}=\\underbrace{a\\cdots a}_{n},\\ a^{-n}=\\dfrac{1}{a^{n}}`);
      break;
    case "root":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">정의</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">시각</div>
          <div class="def-eq" style="font-size:12px;color:var(--muted)">$y = x^n$ 곡선이 $y = a$ 와 만나는 양수 $x$ 가 $\\sqrt[n]{a}$.</div>
        </div>
      </div>`;
      insightBody.innerHTML = html;
      renderInline(document.getElementById("ins1"), `\\sqrt[n]{a} = a^{1/n}\\ (a > 0,\\ n \\in \\mathbb{N})`);
      break;
    case "rat":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">정의 (강제됨)</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">왜?</div>
          <div class="def-eq" style="font-size:12px;color:var(--muted)">지수법칙 $(a^p)^q = a^{pq}$ 가 유리수에서도 성립한다고 가정하면 $a^{1/n}$ 은 $\\sqrt[n]{a}$ 일 수밖에 없음.</div>
        </div>
      </div>`;
      insightBody.innerHTML = html;
      renderInline(document.getElementById("ins1"), `a^{m/n} = \\sqrt[n]{a^{m}} = (\\sqrt[n]{a})^{m}`);
      break;
    case "real":
      html = `<div class="insight real">
        <div style="font-weight:600;margin-bottom:6px;">$2^{\\sqrt{2}}$ 의 의미</div>
        $\\sqrt{2}$ 는 무리수라 $\\sqrt[n]{\\ }$, $m/n$ 으로 표현 불가.<br>
        대신 $\\sqrt{2}$ 의 유리수 근사 $1, 1.4, 1.41, 1.414, \\ldots$ 에 대응하는 $2^r$ 의 수열을 만들면, 이 수열이 한 값으로 <strong>수렴</strong>하므로 그 극한값을 <strong>$2^{\\sqrt{2}}$</strong> 로 정의함.<br>
        <em style="color:var(--muted)">슬라이더로 정밀도를 올리면 수직선 위 점들이 한 점으로 모이는 것을 확인.</em>
      </div>`;
      insightBody.innerHTML = html;
      break;
    case "unify":
      html = `<div class="insight">
        <div style="font-weight:600;margin-bottom:6px;">지수함수의 완성</div>
        정수 지수(파랑) $\\to$ 유리수 지수(초록) $\\to$ 실수 지수(주황 곡선) 순으로 점진적으로 채워가면, 빈틈 없이 연속한 함수 $y = a^x$ 가 완성됩니다.<br>
        <em style="color:var(--muted)">슬라이더 1$\\to$5 로 단계 전환.</em>
      </div>`;
      insightBody.innerHTML = html;
      break;
  }
}

let needRender = false;
function requestRender() {
  if (needRender) return;
  needRender = true;
  requestAnimationFrame(() => {
    needRender = false;
    render();
  });
}

function render() {
  const r = clearStage();
  switch (state.mode) {
    case "int": renderInt(r); break;
    case "root": renderRoot(r); break;
    case "rat": renderRat(r); break;
    case "real": renderReal(r); break;
    case "unify": renderUnify(r); break;
  }
  updateFormulaBar();
}

function applyMode(m) {
  if (!MODES.includes(m)) return;
  state.mode = m;
  Array.from(modeGrid.querySelectorAll(".mode-btn")).forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === m);
  });
  stageTitle.textContent = MODE_LABELS[m].title;
  stageSub.textContent = MODE_LABELS[m].sub;
  buildSliders();
  buildInsight();
  fitCanvas();
  requestRender();
}

modeGrid.addEventListener("click", (e) => {
  const b = e.target.closest(".mode-btn");
  if (!b) return;
  applyMode(b.dataset.mode);
});

document.getElementById("resetBtn").addEventListener("click", () => {
  Object.assign(state, {
    mode: "int", a: 2,
    rootN: 3, rootA: 8,
    m: 2, n: 3,
    prec: 3, gran: 1,
  });
  applyMode("int");
});

document.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.key >= "1" && e.key <= "5") {
    applyMode(MODES[parseInt(e.key, 10) - 1]);
    e.preventDefault();
    return;
  }
  if (e.key === "r" || e.key === "R") {
    document.getElementById("resetBtn").click();
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const ranges = sliderArea.querySelectorAll("input[type=range]");
    if (ranges.length > 0) {
      const r0 = ranges[ranges.length - 1];
      const dir = e.key === "ArrowLeft" ? -1 : 1;
      const step = parseFloat(r0.step) || 1;
      const v = parseFloat(r0.value) + dir * step;
      const min = parseFloat(r0.min), max = parseFloat(r0.max);
      r0.value = Math.max(min, Math.min(max, v));
      r0.dispatchEvent(new Event("input", { bubbles: true }));
      e.preventDefault();
    }
  }
});

const ro = new ResizeObserver(() => { fitCanvas(); requestRender(); });
ro.observe(canvas);

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      Object.assign(state, s);
    }
  } catch (_) {}
}
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", { ...state });
  } catch (_) {}
}
if (window.tame && window.tame.events) {
  try { window.tame.events.on("activate", () => {}); } catch (_) {}
}

function boot() {
  applyMode(state.mode);
  setInterval(saveState, 5000);
}

(async () => {
  await loadState();
  if (window.katex) { boot(); }
  else {
    const wait = setInterval(() => {
      if (window.katex) { clearInterval(wait); boot(); }
    }, 50);
    setTimeout(() => { clearInterval(wait); boot(); }, 2000);
  }
})();
