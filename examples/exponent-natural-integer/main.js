// 지수법칙 — 자연수에서 정수로 (kr.edushin.exponent-natural-integer)
// 5개 모드: 정의 / 곱셈 / 나눗셈 / 0 지수 / 음의 지수

const COLORS = {
  bg: "#FBF8F0",
  board: "#FFFFFF",
  line: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  muted: "#8B7355",
  softLine: "#E6DEC9",
  grid: "#EFE7D2",
  nat: "#1F3A5F",
  natFill: "rgba(31,58,95,0.18)",
  zero: "#B8860B",
  zeroFill: "rgba(184,134,11,0.22)",
  neg: "#C75D2C",
  negFill: "rgba(199,93,44,0.20)",
  ghost: "rgba(184,154,111,0.45)",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const stageTitle = document.getElementById("stageTitle");
const stageSub = document.getElementById("stageSub");
const bigEq = document.getElementById("bigEq");
const sliderArea = document.getElementById("sliderArea");
const insightBody = document.getElementById("insightBody");
const modeGrid = document.getElementById("modeGrid");

const MODES = ["def", "mul", "div", "zero", "neg"];
const MODE_LABELS = {
  def:  { title: "1. 자연수 지수의 정의", sub: "$a$를 $n$번 곱한 것" },
  mul:  { title: "2. 곱셈 법칙", sub: "$a^m \\cdot a^n = a^{m+n}$" },
  div:  { title: "3. 나눗셈 법칙", sub: "$a^m \\div a^n = a^{m-n}$" },
  zero: { title: "4. 0 지수의 발견", sub: "$a^m \\div a^m = ?$" },
  neg:  { title: "5. 음의 지수의 발견", sub: "$a^m \\div a^n\\ (m < n)$" },
};

const state = {
  mode: "def",
  a: 2,
  n: 3,
  m: 2,
  e: 3,
  t: 0,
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

// $..$ 마커가 포함된 HTML을 KaTeX 렌더링 후 innerHTML로 주입
function renderHTMLWithKatex(el, html) {
  if (!el) return;
  if (window.katex) {
    try {
      const rendered = html.replace(/\$([^$]+)\$/g, (_, tex) => {
        try { return katex.renderToString(tex, { displayMode: false, throwOnError: false }); }
        catch(_) { return tex; }
      });
      el.innerHTML = rendered;
      return;
    } catch (_) {}
  }
  el.innerHTML = html;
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

function drawCellRow(x, y, n, cellW, color, fillColor, label) {
  for (let i = 0; i < n; i++) {
    const cx = x + i * (cellW + 4);
    ctx.fillStyle = fillColor;
    ctx.fillRect(cx, y, cellW, cellW);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, y, cellW, cellW);
    ctx.fillStyle = color;
    ctx.font = `${Math.floor(cellW * 0.4)}px 'D2Coding', 'Consolas', monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx + cellW / 2, y + cellW / 2);
  }
}

function caption(text, x, y, color, size) {
  ctx.fillStyle = color || COLORS.muted;
  ctx.font = `${size || 13}px 'Pretendard', 'Malgun Gothic', sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
}

function eqLabel(text, x, y, color, size) {
  ctx.fillStyle = color || COLORS.line;
  ctx.font = `${size || 18}px 'D2Coding', 'Consolas', monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function renderDef(r) {
  const a = state.a, n = state.n;
  const padX = 32, padY = 60;
  const w = r.width - padX * 2;
  const cellW = Math.min(54, Math.max(24, (w - 60) / Math.max(6, n)));
  caption(`a = ${a}, n = ${n}`, padX, 28, COLORS.muted, 13);
  caption(`a^${n} 의 정의:`, padX, padY - 16, COLORS.line, 14);
  drawCellRow(padX, padY, n, cellW, COLORS.nat, COLORS.natFill, String(a));
  const expandY = padY + cellW + 56;
  let expand = "";
  for (let i = 0; i < n; i++) expand += (i ? " · " : "") + a;
  expand += "  =  " + Math.pow(a, n);
  eqLabel(`a^${n} = ${expand}`, padX, expandY, COLORS.line, 18);
  const tableY = expandY + 60;
  caption("표: a 를 고정하고 n 을 늘려가면", padX, tableY, COLORS.muted, 12);
  const cols = 6;
  const cellTW = Math.min(110, (r.width - padX * 2) / cols);
  for (let i = 1; i <= cols; i++) {
    const cx = padX + (i - 1) * cellTW;
    const cy = tableY + 16;
    const isCur = i === n;
    ctx.fillStyle = isCur ? COLORS.natFill : "transparent";
    ctx.fillRect(cx, cy, cellTW - 4, 56);
    ctx.strokeStyle = isCur ? COLORS.nat : COLORS.softLine;
    ctx.lineWidth = isCur ? 2 : 1;
    ctx.strokeRect(cx, cy, cellTW - 4, 56);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`n=${i}`, cx + (cellTW - 4) / 2, cy + 16);
    ctx.fillStyle = isCur ? COLORS.nat : COLORS.line;
    ctx.font = `${isCur ? "16px" : "14px"} 'D2Coding', monospace`;
    ctx.fillText(String(Math.pow(a, i)), cx + (cellTW - 4) / 2, cy + 40);
  }
}

function renderMul(r) {
  const a = state.a, m = state.m, n = state.n;
  const padX = 32, padY = 56;
  const total = m + n;
  const w = r.width - padX * 2;
  const cellW = Math.min(46, Math.max(20, (w - 80) / Math.max(8, total)));
  caption(`a = ${a}, m = ${m}, n = ${n}`, padX, 28, COLORS.muted, 13);

  caption(`a^${m}`, padX, padY - 14, COLORS.nat, 14);
  drawCellRow(padX, padY, m, cellW, COLORS.nat, COLORS.natFill, String(a));
  const xAfterM = padX + m * (cellW + 4);

  ctx.fillStyle = COLORS.line;
  ctx.font = "20px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("·", xAfterM + 8, padY + cellW / 2);

  caption(`a^${n}`, xAfterM + 18, padY - 14, COLORS.nat, 14);
  drawCellRow(xAfterM + 18, padY, n, cellW, COLORS.nat, COLORS.natFill, String(a));

  const arrowY = padY + cellW + 36;
  ctx.strokeStyle = COLORS.muted;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX + 20, arrowY);
  ctx.lineTo(padX + 20, arrowY + 16);
  ctx.stroke();
  caption("두 묶음을 합치면 = 자연수 지수의 정의에 의해", padX + 32, arrowY + 12, COLORS.muted, 12);

  const combY = arrowY + 36;
  caption(`a^${m + n}  (= a^{${m}+${n}})`, padX, combY - 8, COLORS.neg, 14);
  drawCellRow(padX, combY, total, cellW, COLORS.nat, COLORS.natFill, String(a));

  const valM = Math.pow(a, m), valN = Math.pow(a, n);
  const eqY = combY + cellW + 50;
  eqLabel(`${a}^${m} · ${a}^${n}  =  ${valM} · ${valN}  =  ${valM * valN}  =  ${a}^${total}`, padX, eqY, COLORS.line, 16);
}

function renderDiv(r) {
  const a = state.a;
  let mEff = state.m, n = state.n;
  if (mEff <= n) mEff = n + 1;
  const padX = 32, padY = 56;
  const w = r.width - padX * 2;
  const cellW = Math.min(46, Math.max(20, (w - 100) / Math.max(8, mEff + 2)));
  caption(`a = ${a}, m = ${mEff}, n = ${n}  (m > n)`, padX, 28, COLORS.muted, 13);

  caption(`분자: a^${mEff}`, padX, padY - 14, COLORS.nat, 13);
  for (let i = 0; i < mEff; i++) {
    const cx = padX + i * (cellW + 4);
    const willCancel = i < n;
    ctx.fillStyle = willCancel ? "rgba(184,134,11,0.18)" : COLORS.natFill;
    ctx.fillRect(cx, padY, cellW, cellW);
    ctx.strokeStyle = willCancel ? COLORS.zero : COLORS.nat;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, padY, cellW, cellW);
    ctx.fillStyle = willCancel ? COLORS.zero : COLORS.nat;
    ctx.font = `${Math.floor(cellW * 0.4)}px 'D2Coding', monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a), cx + cellW / 2, padY + cellW / 2);
    if (willCancel) {
      ctx.strokeStyle = COLORS.zero;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 4, padY + cellW - 4);
      ctx.lineTo(cx + cellW - 4, padY + 4);
      ctx.stroke();
    }
  }

  const lineY = padY + cellW + 18;
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, lineY);
  ctx.lineTo(padX + Math.max(mEff, n) * (cellW + 4) + 8, lineY);
  ctx.stroke();

  const denY = lineY + 18;
  for (let i = 0; i < n; i++) {
    const cx = padX + i * (cellW + 4);
    ctx.fillStyle = "rgba(184,134,11,0.18)";
    ctx.fillRect(cx, denY, cellW, cellW);
    ctx.strokeStyle = COLORS.zero;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, denY, cellW, cellW);
    ctx.fillStyle = COLORS.zero;
    ctx.font = `${Math.floor(cellW * 0.4)}px 'D2Coding', monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a), cx + cellW / 2, denY + cellW / 2);
    ctx.strokeStyle = COLORS.zero;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 4, denY + cellW - 4);
    ctx.lineTo(cx + cellW - 4, denY + 4);
    ctx.stroke();
  }
  caption(`분모: a^${n}`, padX, denY + cellW + 16, COLORS.zero, 13);

  const resY = denY + cellW + 56;
  const remain = mEff - n;
  caption("약분 후 남는 것:", padX, resY - 14, COLORS.muted, 12);
  if (remain > 0) {
    drawCellRow(padX, resY, remain, cellW, COLORS.nat, COLORS.natFill, String(a));
  } else {
    eqLabel("(아무것도 안 남음 → 모드 4·5에서 다룸)", padX, resY + cellW / 2, COLORS.muted, 13);
  }

  const eqY = resY + cellW + 36;
  if (remain > 0) {
    const val = Math.pow(a, remain);
    eqLabel(`${a}^${mEff} ÷ ${a}^${n}  =  a^{${mEff}-${n}}  =  ${a}^${remain}  =  ${val}`, padX, eqY, COLORS.line, 16);
  }
}

function renderZero(r) {
  const a = state.a, e = state.e;
  const padX = 32, padY = 50;
  caption(`a = ${a}, m = n = ${e}  →  a^${e} ÷ a^${e}`, padX, 28, COLORS.muted, 13);

  const colW = (r.width - padX * 2 - 24) / 2;
  caption("[ 방법 1 ] 직접 약분 (애니메이션)", padX, padY, COLORS.muted, 12);

  // 약분 애니메이션: e개 셀이 위·아래에 그려지고, 슬래시로 약분
  const animCellW = Math.min(28, (colW - 20) / Math.max(4, e));
  const numY = padY + 18;
  const denY = numY + animCellW + 14;
  const baseX = padX + 20;
  // 분자
  for (let i = 0; i < e; i++) {
    const cx = baseX + i * (animCellW + 3);
    ctx.fillStyle = COLORS.natFill;
    ctx.fillRect(cx, numY, animCellW, animCellW);
    ctx.strokeStyle = COLORS.nat;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx, numY, animCellW, animCellW);
    ctx.fillStyle = COLORS.nat;
    ctx.font = `${Math.floor(animCellW * 0.5)}px 'D2Coding', monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a), cx + animCellW / 2, numY + animCellW / 2);
    // cancellation slash
    const phase = (performance.now() / 600 + i * 0.15) % 1;
    const alpha = 0.45 + 0.55 * Math.abs(Math.sin(phase * Math.PI));
    ctx.strokeStyle = `rgba(199,93,44,${alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 3, numY + animCellW - 3);
    ctx.lineTo(cx + animCellW - 3, numY + 3);
    ctx.stroke();
  }
  // 분수선
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(baseX - 6, numY + animCellW + 6);
  ctx.lineTo(baseX + e * (animCellW + 3) + 2, numY + animCellW + 6);
  ctx.stroke();
  // 분모
  for (let i = 0; i < e; i++) {
    const cx = baseX + i * (animCellW + 3);
    ctx.fillStyle = "rgba(184,134,11,0.18)";
    ctx.fillRect(cx, denY, animCellW, animCellW);
    ctx.strokeStyle = COLORS.zero;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx, denY, animCellW, animCellW);
    ctx.fillStyle = COLORS.zero;
    ctx.font = `${Math.floor(animCellW * 0.5)}px 'D2Coding', monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(a), cx + animCellW / 2, denY + animCellW / 2);
    const phase = (performance.now() / 600 + i * 0.15) % 1;
    const alpha = 0.45 + 0.55 * Math.abs(Math.sin(phase * Math.PI));
    ctx.strokeStyle = `rgba(199,93,44,${alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 3, denY + animCellW - 3);
    ctx.lineTo(cx + animCellW - 3, denY + 3);
    ctx.stroke();
  }
  // 결과 = 1
  ctx.fillStyle = COLORS.line;
  ctx.font = "20px 'D2Coding', monospace";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("=  1", baseX + e * (animCellW + 3) + 16, numY + animCellW + 6);

  caption("[ 방법 2 ] 지수법칙 적용", padX + colW + 24, padY, COLORS.muted, 12);
  ctx.fillStyle = COLORS.line;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`(a^${e}) / (a^${e})  =  a^{${e}-${e}}  =  a^0`) : `(a^${e}) / (a^${e})  =  a^{${e}-${e}}  =  a^0`), padX + colW + 24, padY + 28);

  const meetY = padY + 80;
  ctx.strokeStyle = COLORS.zero;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX + colW * 0.4, padY + 40);
  ctx.lineTo(r.width / 2, meetY);
  ctx.moveTo(padX + colW + 24 + colW * 0.6, padY + 40);
  ctx.lineTo(r.width / 2, meetY);
  ctx.stroke();

  const concY = meetY + 24;
  ctx.fillStyle = "rgba(184,134,11,0.12)";
  const boxW = Math.min(620, r.width - padX * 2);
  const boxX = (r.width - boxW) / 2;
  ctx.fillRect(boxX, concY, boxW, 110);
  ctx.strokeStyle = COLORS.zero;
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, concY, boxW, 110);
  ctx.fillStyle = COLORS.zero;
  ctx.font = "13px 'Pretendard', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText("두 결과가 일관되려면…", r.width / 2, concY + 26);
  ctx.fillStyle = COLORS.line;
  ctx.font = "26px 'D2Coding', monospace";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^0 = 1`) : `a^0 = 1`), r.width / 2, concY + 64);
;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "12px 'Pretendard', sans-serif";
  ctx.fillText("(단, a ≠ 0)  ← 새로운 약속", r.width / 2, concY + 92);

  const tabY = concY + 140;
  caption(`패턴: a = ${a} 일 때 a^n 의 값`, padX, tabY, COLORS.muted, 12);
  const ns = [4, 3, 2, 1, 0];
  const cols = ns.length;
  const cellTW = Math.min(110, (r.width - padX * 2) / cols);
  for (let i = 0; i < cols; i++) {
    const cx = padX + i * cellTW;
    const cy = tabY + 16;
    const ni = ns[i];
    const isZero = ni === 0;
    ctx.fillStyle = isZero ? "rgba(184,134,11,0.20)" : COLORS.natFill;
    ctx.fillRect(cx, cy, cellTW - 4, 60);
    ctx.strokeStyle = isZero ? COLORS.zero : COLORS.nat;
    ctx.lineWidth = isZero ? 2 : 1;
    ctx.strokeRect(cx, cy, cellTW - 4, 60);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(`n = ${ni}`, cx + (cellTW - 4) / 2, cy + 18);
    ctx.fillStyle = isZero ? COLORS.zero : COLORS.line;
    ctx.font = `${isZero ? "20px" : "16px"} 'D2Coding', monospace`;
    ctx.fillText(String(Math.pow(a, ni)), cx + (cellTW - 4) / 2, cy + 46);
    if (i < cols - 1) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px 'Pretendard', sans-serif";
      ctx.fillText(`÷${a}`, cx + cellTW - 6, cy + 30);
    }
  }
}

function renderNeg(r) {
  const a = state.a;
  const padX = 32, padY = 50;
  const t = state.t;

  const m = 2, n = 5;
  caption(`예시: a = ${a}, a^${m} ÷ a^${n}  (m < n)`, padX, 28, COLORS.muted, 13);

  const colW = (r.width - padX * 2 - 24) / 2;

  caption("[ 방법 1 ] 직접 약분", padX, padY, COLORS.muted, 12);
  ctx.fillStyle = COLORS.line;
  ctx.font = "15px 'D2Coding', monospace";
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^${m} / a^${n} = (a·a)/(a·a·a·a·a)`) : `a^${m} / a^${n} = (a·a)/(a·a·a·a·a)`), padX, padY + 26);
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`        = 1/(a·a·a) = 1/a^${n - m}`) : `        = 1/(a·a·a) = 1/a^${n - m}`), padX, padY + 50);
  ctx.fillStyle = COLORS.neg;
  ctx.fillText(`        = 1/${Math.pow(a, n - m)}`, padX, padY + 74);

  caption("[ 방법 2 ] 지수법칙", padX + colW + 24, padY, COLORS.muted, 12);
  ctx.fillStyle = COLORS.line;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^${m} / a^${n} = a^{${m} - ${n}}`) : `a^${m} / a^${n} = a^{${m} - ${n}}`), padX + colW + 24, padY + 26);
  ctx.fillStyle = COLORS.neg;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`        = a^{-${n - m}}`) : `        = a^{-${n - m}}`), padX + colW + 24, padY + 50);

  const concY = padY + 110;
  ctx.fillStyle = "rgba(199,93,44,0.10)";
  const boxW = Math.min(680, r.width - padX * 2);
  const boxX = (r.width - boxW) / 2;
  ctx.fillRect(boxX, concY, boxW, 86);
  ctx.strokeStyle = COLORS.neg;
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, concY, boxW, 86);
  ctx.fillStyle = COLORS.line;
  ctx.font = "22px 'D2Coding', monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^{-n} = 1 / a^n`) : `a^{-n} = 1 / a^n`), r.width / 2, concY + 36);
;
  ctx.fillStyle = COLORS.muted;
  ctx.font = "12px 'Pretendard', sans-serif";
  ctx.fillText("(단, a ≠ 0)  ← 음의 지수의 정의", r.width / 2, concY + 64);

  const tabY = concY + 110;
  caption(`패턴: a = ${a} · n 이 1 줄 때마다 값에 1/${a} 곱`, padX, tabY, COLORS.muted, 12);
  const ns = [3, 2, 1, 0, -1, -2, -3];
  const cols = ns.length;
  const cellTW = Math.min(110, (r.width - padX * 2) / cols);
  const hi = Math.max(0, Math.min(cols - 1, t));

  for (let i = 0; i < cols; i++) {
    const cx = padX + i * cellTW;
    const cy = tabY + 16;
    const ni = ns[i];
    let color, fill;
    if (ni > 0) { color = COLORS.nat; fill = COLORS.natFill; }
    else if (ni === 0) { color = COLORS.zero; fill = COLORS.zeroFill; }
    else { color = COLORS.neg; fill = COLORS.negFill; }
    const strong = i === hi;
    ctx.fillStyle = strong ? fill : "transparent";
    ctx.fillRect(cx, cy, cellTW - 4, 60);
    ctx.strokeStyle = color;
    ctx.lineWidth = strong ? 2 : 1;
    ctx.strokeRect(cx, cy, cellTW - 4, 60);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(`n = ${ni}`, cx + (cellTW - 4) / 2, cy + 18);
    ctx.fillStyle = color;
    ctx.font = `${strong ? "16px" : "14px"} 'D2Coding', monospace`;
    let lbl;
    if (ni >= 0) lbl = String(Math.pow(a, ni));
    else lbl = `1/${Math.pow(a, -ni)}`;
    ctx.fillText(lbl, cx + (cellTW - 4) / 2, cy + 46);
  }

  // 분수 탑: a^{-1}, a^{-2}, a^{-3}을 분수 형태로 강조 시각화
  const towerY = tabY + 100;
  caption("분수 탑: 음의 지수 = 분수의 차수", padX, towerY, COLORS.muted, 12);
  const towers = [-1, -2, -3];
  const towerW = Math.min(120, (r.width - padX * 2) / 3);
  const pulse = 0.7 + 0.3 * Math.abs(Math.sin(performance.now() / 500));
  for (let i = 0; i < towers.length; i++) {
    const ni = towers[i];
    const cx = padX + i * towerW + towerW / 2;
    const cy = towerY + 30;
    // 분자: 1
    ctx.fillStyle = COLORS.line;
    ctx.font = "16px 'D2Coding', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("1", cx, cy);
    // 분수선
    ctx.strokeStyle = COLORS.neg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 12);
    ctx.lineTo(cx + 22, cy + 12);
    ctx.stroke();
    // 분모: a^{|n|}
    ctx.fillStyle = COLORS.neg;
    const isHi = (hi >= 0 && ns[hi] === ni);
    ctx.font = `${isHi ? Math.round(18 * pulse) : 16}px 'D2Coding', monospace`;
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`a^${-ni}`) : `a^${-ni}`), cx, cy + 26);
    // 라벨
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Pretendard', sans-serif";
    ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`= a^{${ni}} = 1/${Math.pow(a, -ni)}`) : `= a^{${ni}} = 1/${Math.pow(a, -ni)}`), cx, cy + 50);
  }
}

function updateFormulaBar() {
  let tex = "";
  switch (state.mode) {
    case "def":
      tex = `a^{${state.n}} = \\underbrace{a \\cdot a \\cdots a}_{${state.n}\\text{개}}`;
      break;
    case "mul":
      tex = `a^{${state.m}} \\cdot a^{${state.n}} = a^{${state.m + state.n}}`;
      break;
    case "div": {
      let mEff = state.m, n = state.n;
      if (mEff <= n) mEff = n + 1;
      tex = `\\dfrac{a^{${mEff}}}{a^{${n}}} = a^{${mEff}-${n}} = a^{${mEff - n}}`;
      break;
    }
    case "zero":
      tex = `\\dfrac{a^{${state.e}}}{a^{${state.e}}} = a^{${state.e}-${state.e}} = a^{0} = 1`;
      break;
    case "neg":
      tex = `a^{-n} = \\dfrac{1}{a^{n}}`;
      break;
  }
  renderTex(bigEq, tex, true);
}

function setSliderHTML(html) {
  sliderArea.innerHTML = html;
  Array.from(sliderArea.querySelectorAll("input[type=range]")).forEach((el) => {
    el.addEventListener("input", () => {
      const k = el.dataset.key;
      const v = parseInt(el.value, 10);
      state[k] = v;
      const valEl = sliderArea.querySelector(`[data-val="${k}"]`);
      if (valEl) valEl.textContent = v;
      if (state.mode === "mul") {
        if (state.m + state.n > 9) {
          if (k === "m") state.n = 9 - state.m;
          else state.m = 9 - state.n;
          syncRanges();
        }
      }
      if (state.mode === "div") {
        if (state.m <= state.n) {
          if (k === "m") state.n = state.m - 1;
          else state.m = state.n + 1;
          state.n = Math.max(1, state.n);
          state.m = Math.max(2, state.m);
          syncRanges();
        }
      }
      requestRender();
    });
  });
}

function syncRanges() {
  ["a", "m", "n", "e", "t"].forEach((k) => {
    const r = sliderArea.querySelector(`input[data-key="${k}"]`);
    const vEl = sliderArea.querySelector(`[data-val="${k}"]`);
    if (r) r.value = state[k];
    if (vEl) vEl.textContent = state[k];
  });
}

function buildSliders() {
  const aRow = `
    <div class="slider-group">
      <div class="row"><span class="label">밑 a</span><span class="val" data-val="a">${state.a}</span></div>
      <input type="range" min="2" max="5" step="1" data-key="a" value="${state.a}"/>
    </div>`;
  switch (state.mode) {
    case "def":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">지수 n</span><span class="val" data-val="n">${state.n}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="n" value="${state.n}"/>
        </div>`);
      break;
    case "mul":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">m</span><span class="val" data-val="m">${state.m}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="m" value="${state.m}"/>
        </div>
        <div class="slider-group">
          <div class="row"><span class="label">n</span><span class="val" data-val="n">${state.n}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="n" value="${state.n}"/>
        </div>`);
      break;
    case "div":
      if (state.m <= state.n) state.m = state.n + 1;
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">m (분자 지수)</span><span class="val" data-val="m">${state.m}</span></div>
          <input type="range" min="2" max="7" step="1" data-key="m" value="${state.m}"/>
        </div>
        <div class="slider-group">
          <div class="row"><span class="label">n (분모 지수, n &lt; m)</span><span class="val" data-val="n">${state.n}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="n" value="${state.n}"/>
        </div>`);
      break;
    case "zero":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">e (= m = n)</span><span class="val" data-val="e">${state.e}</span></div>
          <input type="range" min="1" max="6" step="1" data-key="e" value="${state.e}"/>
        </div>`);
      break;
    case "neg":
      setSliderHTML(aRow + `
        <div class="slider-group">
          <div class="row"><span class="label">표 강조 위치 t</span><span class="val" data-val="t">${state.t}</span></div>
          <input type="range" min="0" max="6" step="1" data-key="t" value="${state.t}"/>
        </div>`);
      break;
  }
}

function buildInsight() {
  const a = state.a;
  let html = "";
  switch (state.mode) {
    case "def":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">정의</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">예</div>
          <div class="def-eq" id="ins2"></div>
        </div>
      </div>`;
      renderHTMLWithKatex(insightBody, html);
      renderInline(document.getElementById("ins1"), `a^n = \\underbrace{a \\cdot a \\cdots a}_{n\\text{개}}\\ (n \\in \\mathbb{N})`);
      renderInline(document.getElementById("ins2"), `${a}^{${state.n}} = ${Math.pow(a, state.n)}`);
      break;
    case "mul":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">곱셈 법칙</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">왜?</div>
          <div class="def-eq" style="font-size:12px;color:var(--muted)">$a^m$ 은 $a$ 가 $m$ 번, $a^n$ 은 $a$ 가 $n$ 번 곱해진 것. 두 묶음을 합치면 $a$ 가 $m+n$ 번.</div>
        </div>
      </div>`;
      renderHTMLWithKatex(insightBody, html);
      renderInline(document.getElementById("ins1"), `a^{m} \\cdot a^{n} = a^{m+n}`);
      break;
    case "div":
      html = `<div class="def-list">
        <div class="def-item">
          <div class="def-name">나눗셈 법칙 ($m > n$)</div>
          <div class="def-eq" id="ins1"></div>
        </div>
        <div class="def-item">
          <div class="def-name">왜?</div>
          <div class="def-eq" style="font-size:12px;color:var(--muted)">분자에서 $a$ 가 $m$ 번 곱해진 것 중, 분모의 $a$ 와 차례로 약분하면 $m-n$ 개가 남는다.</div>
        </div>
      </div>`;
      renderHTMLWithKatex(insightBody, html);
      renderInline(document.getElementById("ins1"), `\\dfrac{a^{m}}{a^{n}} = a^{m-n}`);
      break;
    case "zero":
      html = `<div class="insight">
        <div style="font-weight:600;margin-bottom:6px;">$a^0$ 은 정의에 없는데 어떻게?</div>
        같은 식을 두 가지로 계산해도 답이 같아야 합니다.<br>
        직접 약분: <strong>$1$</strong>, 지수법칙: <strong>$a^0$</strong>.<br>
        일관성을 유지하려면 <strong>$a^0 = 1$</strong> 로 약속해야 합니다.<br>
        <em style="color:var(--muted)">이 정의는 강제된 것이지, 임의의 약속이 아닙니다.</em>
      </div>`;
      renderHTMLWithKatex(insightBody, html);
      break;
    case "neg":
      html = `<div class="insight neg">
        <div style="font-weight:600;margin-bottom:6px;">음의 지수도 같은 논리!</div>
        $a^2 \\div a^5$ 을 두 가지로 계산:<br>
        직접: <strong>$\\dfrac{1}{a^3}$</strong>, 지수법칙: <strong>$a^{-3}$</strong>.<br>
        같아야 하므로 <strong>$a^{-n} = \\dfrac{1}{a^n}$</strong>.<br>
        <em style="color:var(--muted)">패턴 표에서 한 칸 옮길 때마다 $\\times \\dfrac{1}{a}$ 가 일정하게 유지됨을 확인하세요.</em>
      </div>`;
      renderHTMLWithKatex(insightBody, html);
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

let _animActive = false;
function render() {
  const r = clearStage();
  switch (state.mode) {
    case "def": renderDef(r); break;
    case "mul": renderMul(r); break;
    case "div": renderDiv(r); break;
    case "zero": renderZero(r); break;
    case "neg": renderNeg(r); break;
  }
  updateFormulaBar();
  // zero / neg 모드: 약분/분수 탑 애니메이션 위해 지속 redraw
  const needAnim = (state.mode === "zero" || state.mode === "neg");
  if (needAnim && !_animActive) {
    _animActive = true;
    const tick = () => {
      if (state.mode !== "zero" && state.mode !== "neg") {
        _animActive = false;
        return;
      }
      const r2 = clearStage();
      if (state.mode === "zero") renderZero(r2);
      else renderNeg(r2);
      updateFormulaBar();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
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
  Object.assign(state, { mode: "def", a: 2, n: 3, m: 2, e: 3, t: 0 });
  applyMode("def");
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
      const v = parseInt(r0.value, 10) + dir;
      const min = parseInt(r0.min, 10), max = parseInt(r0.max, 10);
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
    await window.tame.storage.set("state", {
      mode: state.mode, a: state.a, n: state.n, m: state.m, e: state.e, t: state.t,
    });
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
