// 일차부등식 — 해는 영역으로 (Tier 1 .eduapp, Archetype C — Whiteboard)
// 핵심: 해는 점이 아닌 영역. 음수 곱셈/나눗셈 시 부등호 방향 뒤집힘 강조.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const COLOR = {
  board: "#FFFFFF",
  bg: "#FBF8F0",
  paper: "#FFFFFF",
  paper2: "#F5EFE0",
  line: "#2A2520",
  chalk: "#4A413A",
  hint: "#B89A6F",
  border: "#E8DCC4",
  accent: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  warn: "#C75D2C",
  soft: "#B89A6F",
  primary: "#3B6B7E",
};

// ---------- state ----------

const state = {
  mode: 0,          // 0=single, 1=system, 2=problem
  // primary inequality:  a*x + b  OP  c
  a: -3, b: 3, c: 7, op: "le" /* F3:default-a */,   // ≤
  // secondary inequality (system mode): a2*x + b2  OP2  c2
  a2: -1, b2: 2, c2: -3, op2: "le",
  showSteps: true,
  problemIdx: 0,
  flipDurMs: 800,   // 부등호 뒤집힘 애니메이션 지속시간 (ms)
  flipPlayingUntil: 0, // performance.now() 기준
  problemStep: 0,    // 활용 문제 모드: 단계별 공개 (0 = 미공개, n = n단계까지)
};

// ---------- problems ----------
const PROBLEMS = [
  {
    text: "한 자루에 <span class='han'>500원</span>인 연필을 가능한 많이 사고, <span class='han'>1000원</span>짜리 노트 한 권도 함께 사려 한다. 가진 돈이 <span class='han'>5000원</span>일 때, 연필은 최대 몇 자루까지 살 수 있는가?",
    setup: "연필 x자루의 값 + 노트 한 권 ≤ 5000",
    ineq: { a: 500, b: 1000, op: "le", c: 5000 },
    var: "x",
    steps: [
      "$500x + 1000 \\le 5000$",
      "양변에서 1000을 빼면",
      "$500x \\le 4000$",
      "양변을 양수 500으로 나누면 (방향 유지)",
      "$x \\le 8$",
    ],
    answer: "최대 8자루",
    domain: "x는 자연수",
  },
  {
    text: "어떤 수의 <span class='han'>3배에서 4를 뺀 값</span>이 <span class='han'>2배에 5를 더한 값</span>보다 크지 않다. 이 수의 범위를 구하시오.",
    setup: "3x − 4 ≤ 2x + 5",
    ineq: { a: 1, b: -9, op: "le", c: 0 },
    var: "x",
    steps: [
      "$3x - 4 \\le 2x + 5$",
      "양변에서 $2x$를 빼면",
      "$x - 4 \\le 5$",
      "양변에 4를 더하면",
      "$x \\le 9$",
    ],
    answer: "x ≤ 9",
    domain: "",
  },
  {
    text: "어떤 수에 <span class='han'>−2를 곱한 값</span>이 <span class='han'>10보다 작다</span>. 이 수의 범위를 구하시오. (음수 곱셈에 주목)",
    setup: "−2x < 10",
    ineq: { a: -2, b: 0, op: "lt", c: 10 },
    var: "x",
    steps: [
      "$-2x < 10$",
      "양변을 음수 −2로 나누면 부등호 방향이 뒤집힘",
      "$x > -5$",
    ],
    answer: "x > −5",
    domain: "",
    flip: true,
  },
  {
    text: "어떤 수의 <span class='han'>2배에 3을 더한 값</span>이 <span class='han'>1보다 크고 11 미만</span>이다. 이 수의 범위를 구하시오.",
    setup: "1 < 2x + 3 < 11",
    ineq: null, // composite
    composite: true,
    var: "x",
    steps: [
      "$1 < 2x + 3 < 11$",
      "각 변에서 3을 빼면",
      "$-2 < 2x < 8$",
      "각 변을 양수 2로 나누면 (방향 유지)",
      "$-1 < x < 4$",
    ],
    answer: "−1 < x < 4",
    domain: "",
  },
  {
    text: "한 변의 길이가 <span class='han'>x cm</span>인 정사각형의 둘레가 <span class='han'>20 cm 이상 32 cm 이하</span>가 되도록 하는 x의 범위를 구하시오.",
    setup: "20 ≤ 4x ≤ 32",
    ineq: null,
    composite: true,
    var: "x",
    steps: [
      "$20 \\le 4x \\le 32$",
      "각 변을 양수 4로 나누면",
      "$5 \\le x \\le 8$",
    ],
    answer: "5 ≤ x ≤ 8",
    domain: "",
  },
];

// ---------- canvas / coords ----------

const VIEW = { xMin: -15.5, xMax: 15.5 };

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const padX = 36;
  const yLine = h * 0.50;
  const yLabel = h * 0.18;
  return { w, h, padX, yLine, yLabel };
}

function fromX(x, layout) {
  const { w, padX } = layout;
  const inner = w - padX * 2;
  return padX + ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * inner;
}

// ---------- inequality solver ----------
// Solve a*x + b OP c  →  returns { lo, hi, openLo, openHi, empty, all }
//   lo/hi: numerical bounds (-Infinity / Infinity if unbounded)
//   openLo/openHi: true if endpoint is excluded (strict)
function solve(a, b, c, op) {
  // a*x ? (c-b)
  const rhs = c - b;
  if (a === 0) {
    // 0 ? rhs
    let ok;
    if (op === "le") ok = 0 <= rhs;
    else if (op === "lt") ok = 0 < rhs;
    else if (op === "ge") ok = 0 >= rhs;
    else ok = 0 > rhs;
    return ok
      ? { lo: -Infinity, hi: Infinity, openLo: true, openHi: true, all: true }
      : { empty: true };
  }
  let lo = -Infinity, hi = Infinity;
  let openLo = true, openHi = true;
  let bound = rhs / a;
  // determine direction; if a<0, flip op
  let effOp = op;
  if (a < 0) {
    effOp = flipOp(op);
  }
  if (effOp === "le") { hi = bound; openHi = false; }
  else if (effOp === "lt") { hi = bound; openHi = true; }
  else if (effOp === "ge") { lo = bound; openLo = false; }
  else if (effOp === "gt") { lo = bound; openLo = true; }
  return { lo, hi, openLo, openHi };
}

function flipOp(op) {
  if (op === "le") return "ge";
  if (op === "lt") return "gt";
  if (op === "ge") return "le";
  if (op === "gt") return "lt";
  return op;
}

function intersect(s1, s2) {
  if (s1.empty || s2.empty) return { empty: true };
  // [lo, hi] intersect
  let lo, hi, openLo, openHi;
  if (s1.lo > s2.lo) { lo = s1.lo; openLo = s1.openLo; }
  else if (s1.lo < s2.lo) { lo = s2.lo; openLo = s2.openLo; }
  else { lo = s1.lo; openLo = s1.openLo || s2.openLo; }
  if (s1.hi < s2.hi) { hi = s1.hi; openHi = s1.openHi; }
  else if (s1.hi > s2.hi) { hi = s2.hi; openHi = s2.openHi; }
  else { hi = s1.hi; openHi = s1.openHi || s2.openHi; }
  if (lo > hi) return { empty: true };
  if (lo === hi && (openLo || openHi)) return { empty: true };
  return { lo, hi, openLo, openHi };
}

// ---------- formatting ----------
function fmt(n) {
  if (n === Infinity) return "∞";
  if (n === -Infinity) return "-∞";
  return Math.abs(n - Math.round(n)) < 0.001 ? String(Math.round(n)) : n.toFixed(2);
}

function fmtTeX(n) {
  if (n === Infinity) return "\\infty";
  if (n === -Infinity) return "-\\infty";
  if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
  // try fraction
  const denom = 100;
  const numer = Math.round(n * denom);
  const g = gcd(Math.abs(numer), denom);
  if (g > 1) {
    const top = numer / g, bot = denom / g;
    if (bot === 1) return String(top);
    return `\\dfrac{${top}}{${bot}}`;
  }
  return n.toFixed(2);
}

function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }

function termTex(coef, sym) {
  if (coef === 0) return "";
  if (sym === "") return String(coef);
  if (coef === 1) return sym;
  if (coef === -1) return "-" + sym;
  return coef + sym;
}

function ineqLhsTex(a, b) {
  let t = "";
  if (a !== 0) {
    if (a === 1) t = "x";
    else if (a === -1) t = "-x";
    else t = `${a}x`;
  }
  if (b !== 0) {
    if (t === "") t = String(b);
    else t += b > 0 ? ` + ${b}` : ` - ${Math.abs(b)}`;
  }
  if (t === "") t = "0";
  return t;
}

function opTex(op) {
  return { le: "\\le", lt: "<", ge: "\\ge", gt: ">" }[op];
}

function ineqFullTex(a, b, c, op) {
  return `${ineqLhsTex(a, b)} ${opTex(op)} ${c}`;
}

// ---------- step-by-step solving ----------
function buildSteps(a, b, c, op) {
  const steps = [];
  steps.push({
    op: "원래 부등식",
    tex: ineqFullTex(a, b, c, op),
    flip: false,
  });
  let curA = a, curB = b, curC = c, curOp = op;

  if (curB !== 0) {
    const sub = curB;
    const sign = sub > 0 ? "양변에서" : "양변에";
    const word = sub > 0 ? `${sub}을(를) 빼면` : `${-sub}을(를) 더하면`;
    curB = 0;
    curC = c - sub;
    steps.push({
      op: `${sign} ${word}`,
      tex: ineqFullTex(curA, curB, curC, curOp),
      flip: false,
    });
  }

  if (curA !== 0 && curA !== 1) {
    const div = curA;
    if (div > 0) {
      curC = curC / div;
      curA = 1;
      steps.push({
        op: `양변을 양수 ${div}로 나누면 (방향 유지)`,
        tex: ineqFullTex(curA, curB, curC, curOp),
        flip: false,
      });
    } else {
      // negative — flip
      curC = curC / div;
      curA = 1;
      curOp = flipOp(curOp);
      steps.push({
        op: `양변을 음수 ${div}로 나누면 (방향 ↔)`,
        tex: ineqFullTex(curA, curB, curC, curOp),
        flip: true,
      });
    }
  }
  return steps;
}

// ---------- KaTeX ----------
let katexReady = false;

function renderTex(target, tex, displayMode) {
  if (!target) return;
  if (!katexReady || typeof window.katex === "undefined") {
    target.textContent = tex;
    return;
  }
  try {
    target.innerHTML = window.katex.renderToString(tex, {
      throwOnError: false,
      displayMode: !!displayMode,
    });
  } catch (e) {
    target.textContent = tex;
  }
}

// ---------- drawing ----------

function clearBg(layout) {
  ctx.fillStyle = COLOR.board;
  ctx.fillRect(0, 0, layout.w, layout.h);

  // top label area: current inequality
  ctx.fillStyle = COLOR.hint;
  ctx.font = "11px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("수직선 위 해 영역  ·  -15 ≤ x ≤ 15", 14, 12);
  ctx.textAlign = "right";
  ctx.fillText("닫힌점 ●  열린점 ○", layout.w - 14, 12);
}

function drawNumberline(layout) {
  const { yLine } = layout;
  ctx.strokeStyle = COLOR.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fromX(VIEW.xMin + 0.2, layout), yLine);
  ctx.lineTo(fromX(VIEW.xMax - 0.2, layout), yLine);
  ctx.stroke();

  drawArrow(fromX(VIEW.xMax - 0.2, layout), yLine, 1);
  drawArrow(fromX(VIEW.xMin + 0.2, layout), yLine, -1);

  for (let i = -15; i <= 15; i++) {
    const x = fromX(i, layout);
    const isMajor = i % 5 === 0;
    const isZero = i === 0;
    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = isZero ? 2.5 : (isMajor ? 1.5 : 0.8);
    ctx.beginPath();
    ctx.moveTo(x, yLine - (isMajor ? 8 : 4));
    ctx.lineTo(x, yLine + (isMajor ? 8 : 4));
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = COLOR.line;
      ctx.font = isZero
        ? "700 14px D2Coding, monospace"
        : "600 11px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(String(i), x, yLine + 12);
    }
  }
}

function drawArrow(x, y, dir) {
  ctx.fillStyle = COLOR.line;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 10 * dir, y - 5);
  ctx.lineTo(x - 10 * dir, y + 5);
  ctx.closePath();
  ctx.fill();
}

// Draw a solution band (mustard strip) above the numberline at offset
function drawSolutionBand(layout, sol, opts) {
  const { yLine } = layout;
  const off = opts.yOffset || 0;
  const y = yLine + off;
  const thick = opts.thickness || 14;
  const color = opts.color || COLOR.mustard;
  const stroke = opts.stroke || COLOR.line;

  if (sol.empty) {
    ctx.fillStyle = COLOR.warn;
    ctx.font = "700 13px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("해 없음", layout.w / 2, y);
    return;
  }

  let lo = sol.lo, hi = sol.hi;
  // clamp visible
  const visLo = Math.max(lo, VIEW.xMin);
  const visHi = Math.min(hi, VIEW.xMax);
  if (visHi <= visLo) return;
  const xs = fromX(visLo, layout);
  const xe = fromX(visHi, layout);

  // band
  ctx.fillStyle = color;
  ctx.globalAlpha = opts.alpha != null ? opts.alpha : 0.85;
  ctx.fillRect(xs, y - thick / 2, xe - xs, thick);
  ctx.globalAlpha = 1;
  // border
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(xs, y - thick / 2, xe - xs, thick);

  // arrowhead if extending to infinity
  if (lo === -Infinity) {
    drawBandArrow(xs, y, -1, color, stroke);
  }
  if (hi === Infinity) {
    drawBandArrow(xe, y, 1, color, stroke);
  }

  // endpoints
  if (lo > -Infinity && lo >= VIEW.xMin - 0.01) {
    drawEndpoint(fromX(lo, layout), y, sol.openLo, stroke);
  }
  if (hi < Infinity && hi <= VIEW.xMax + 0.01) {
    drawEndpoint(fromX(hi, layout), y, sol.openHi, stroke);
  }

  if (opts.label) {
    ctx.fillStyle = COLOR.line;
    ctx.font = "700 12px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(opts.label, Math.max(xs, layout.padX), y - thick / 2 - 4);
  }
}

function drawBandArrow(x, y, dir, color, stroke) {
  ctx.fillStyle = color;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + dir * 10, y);
  ctx.lineTo(x, y - 10);
  ctx.lineTo(x, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawEndpoint(px, py, open, stroke) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = open ? COLOR.board : COLOR.accent;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// Flip arrow animation (when negative coefficient)
function drawFlipBadge(layout) {
  const { mode, a, op } = state;
  const showFlip = (mode === 0 || mode === 2) && a < 0 && state.showSteps;
  if (!showFlip) return;

  // 재생 중이면 펄스, 아니면 정적 표시
  const now = (typeof performance !== "undefined") ? performance.now() : Date.now();
  const playing = state.flipPlayingUntil > now;
  let scale = 1;
  if (playing && state.flipDurMs > 0) {
    const t = 1 - (state.flipPlayingUntil - now) / state.flipDurMs;
    // 0→1→0 펄스 (sin)
    scale = 1 + 0.18 * Math.sin(Math.PI * t);
    markDirty(); // 다음 프레임 계속 그림
  }

  const cx = layout.w / 2;
  const cy = layout.h * 0.30;

  // chip
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = COLOR.warn;
  ctx.strokeStyle = COLOR.line;
  ctx.lineWidth = 1.5;
  const txt = `음수 ${a} 곱·나눗 → 부등호 방향 ${opSym(op)} ⇄ ${opSym(flipOp(op))}`;
  ctx.font = "700 12px Pretendard, sans-serif";
  const tw = ctx.measureText(txt).width;
  const padW = 12, padH = 6;
  const bw = tw + padW * 2, bh = 22 + padH * 2;
  const bx = -bw / 2, by = -bh / 2;
  roundRect(ctx, bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOR.board;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, 0, 0);
  ctx.restore();

  // arrow (chip 아래쪽)
  const arrowTop = cy + (bh / 2) * scale + 4;
  const arrowBot = arrowTop + 26;
  ctx.strokeStyle = COLOR.warn;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, arrowTop);
  ctx.lineTo(cx, arrowBot);
  ctx.stroke();
  ctx.fillStyle = COLOR.warn;
  ctx.beginPath();
  ctx.moveTo(cx, arrowBot + 8);
  ctx.lineTo(cx - 6, arrowBot);
  ctx.lineTo(cx + 6, arrowBot);
  ctx.closePath();
  ctx.fill();
}

function opSym(op) {
  return { le: "≤", lt: "<", ge: "≥", gt: ">" }[op];
}

function drawEdgeCaseBanner(layout, sol) {
  const cx = layout.w / 2;
  const cy = layout.h - 30;
  let txt;
  if (sol && sol.all) txt = "a = 0 → 모든 실수가 해 (항상 참)";
  else if (sol && sol.empty) txt = "a = 0 → 해 없음 (항상 거짓)";
  else txt = "a = 0 → 부등식이 항상 참 또는 거짓";
  ctx.fillStyle = "rgba(199,93,44,0.16)";
  ctx.strokeStyle = COLOR.warn;
  ctx.lineWidth = 1.4;
  ctx.font = "700 13px Pretendard, sans-serif";
  const tw = ctx.measureText(txt).width;
  const bw = tw + 24, bh = 26;
  const bx = cx - bw / 2, by = cy - bh / 2;
  roundRect(ctx, bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOR.warn;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, cx, cy);
}

function drawEmptyIntersectionBanner(layout) {
  const cx = layout.w / 2;
  const cy = layout.yLine + 60;
  const txt = "두 부등식의 공통 영역이 없습니다 (해 없음)";
  ctx.fillStyle = "rgba(199,93,44,0.16)";
  ctx.strokeStyle = COLOR.warn;
  ctx.lineWidth = 1.4;
  ctx.font = "700 13px Pretendard, sans-serif";
  const tw = ctx.measureText(txt).width;
  const bw = tw + 24, bh = 28;
  const bx = cx - bw / 2, by = cy - bh / 2;
  roundRect(ctx, bx, by, bw, bh, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOR.warn;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, cx, cy);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

function drawCurrentIneqOverlay(layout) {
  // Draw current inequality text up top centered
  const { mode } = state;
  ctx.font = "700 18px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = COLOR.line;
  let text = "";
  if (mode === 0) {
    text = ineqFullTex(state.a, state.b, state.c, state.op).replace("\\le", "≤").replace("\\ge", "≥");
    ctx.fillText(text, layout.w / 2, layout.yLabel - 10);
  } else if (mode === 1) {
    const t1 = ineqFullTex(state.a, state.b, state.c, state.op).replace("\\le", "≤").replace("\\ge", "≥");
    const t2 = ineqFullTex(state.a2, state.b2, state.c2, state.op2).replace("\\le", "≤").replace("\\ge", "≥");
    ctx.fillText(`① ${t1}      ② ${t2}`, layout.w / 2, layout.yLabel - 10);
  } else if (mode === 2) {
    const p = PROBLEMS[state.problemIdx];
    ctx.fillText(p.setup, layout.w / 2, layout.yLabel - 10);
  }
}

// ---------- main render ----------

let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const layout = getLayout();
  clearBg(layout);
  drawNumberline(layout);

  if (state.mode === 0) {
    // Single
    const sol = solve(state.a, state.b, state.c, state.op);
    drawSolutionBand(layout, sol, {
      yOffset: -34,
      thickness: 16,
      color: COLOR.mustard,
      label: "해 영역",
    });
    drawCurrentIneqOverlay(layout);
    drawFlipBadge(layout);
    // a=0 엣지케이스 안내
    if (state.a === 0) {
      drawEdgeCaseBanner(layout, sol);
    }
  } else if (state.mode === 1) {
    // System: two bands + intersection
    const s1 = solve(state.a, state.b, state.c, state.op);
    const s2 = solve(state.a2, state.b2, state.c2, state.op2);
    const inter = intersect(s1, s2);
    drawSolutionBand(layout, s1, {
      yOffset: -54,
      thickness: 12,
      color: "rgba(212, 163, 92, 0.55)",
      stroke: COLOR.soft,
      label: "① 해",
    });
    drawSolutionBand(layout, s2, {
      yOffset: -34,
      thickness: 12,
      color: "rgba(107, 126, 78, 0.55)",
      stroke: COLOR.sage,
      label: "② 해",
    });
    drawSolutionBand(layout, inter, {
      yOffset: 30,
      thickness: 18,
      color: COLOR.mustard,
      label: "교집합 (연립의 해)",
    });
    drawCurrentIneqOverlay(layout);
    // 교집합 공집합 시 명시적 피드백
    if (inter.empty) {
      drawEmptyIntersectionBanner(layout);
    }
    if (state.a === 0 || state.a2 === 0) {
      drawEdgeCaseBanner(layout, null);
    }
  } else if (state.mode === 2) {
    // Problem
    const p = PROBLEMS[state.problemIdx];
    let sol;
    if (p.composite) {
      // parse the composite by index — hardcode
      if (state.problemIdx === 3) {
        // -1 < x < 4
        sol = { lo: -1, hi: 4, openLo: true, openHi: true };
      } else if (state.problemIdx === 4) {
        // 5 ≤ x ≤ 8
        sol = { lo: 5, hi: 8, openLo: false, openHi: false };
      }
    } else {
      sol = solve(p.ineq.a, p.ineq.b, p.ineq.c, p.ineq.op);
    }
    drawSolutionBand(layout, sol, {
      yOffset: -34,
      thickness: 16,
      color: COLOR.mustard,
      label: "해 영역",
    });
    drawCurrentIneqOverlay(layout);
  }
}

// rAF loop
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- DOM updates ----------

const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const cSlider = document.getElementById("cSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const a2Slider = document.getElementById("a2Slider");
const b2Slider = document.getElementById("b2Slider");
const c2Slider = document.getElementById("c2Slider");
const a2Val = document.getElementById("a2Val");
const b2Val = document.getElementById("b2Val");
const c2Val = document.getElementById("c2Val");
const opRow = document.getElementById("opRow");
const opRow2 = document.getElementById("opRow2");
const modeRow = document.getElementById("modeRow");
const modePill = document.getElementById("modePill");
const ineq2Wrap = document.getElementById("ineq2Wrap");
const sliderArea = document.getElementById("sliderArea");
const probArea = document.getElementById("probArea");
const probRadio = document.getElementById("probRadio");
const probText = document.getElementById("probText");
const probSoln = document.getElementById("probSoln");
const stepTrace = document.getElementById("stepTrace");
const stepToggle = document.getElementById("stepToggle");
const curIneq = document.getElementById("curIneq");
const curSoln = document.getElementById("curSoln");
const paramTitle = document.getElementById("paramTitle");

function syncSliders() {
  aSlider.value = String(state.a); aVal.textContent = state.a;
  bSlider.value = String(state.b); bVal.textContent = state.b;
  cSlider.value = String(state.c); cVal.textContent = state.c;
  a2Slider.value = String(state.a2); a2Val.textContent = state.a2;
  b2Slider.value = String(state.b2); b2Val.textContent = state.b2;
  c2Slider.value = String(state.c2); c2Val.textContent = state.c2;

  // op highlight
  opRow.querySelectorAll(".op-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.op === state.op);
  });
  opRow2.querySelectorAll(".op-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.op2 === state.op2);
  });

  // mode buttons
  modeRow.querySelectorAll(".mode-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.mode, 10) === state.mode);
  });
  // problem buttons
  probRadio.querySelectorAll(".prob-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.prob, 10) === state.problemIdx);
  });

  modePill.textContent =
    state.mode === 0 ? "단일 부등식" :
    state.mode === 1 ? "연립 부등식" : "활용 문제";

  // toggle visibility
  if (state.mode === 2) {
    sliderArea.classList.add("hidden");
    probArea.classList.remove("hidden");
    paramTitle.textContent = "문제 선택";
  } else {
    sliderArea.classList.remove("hidden");
    probArea.classList.add("hidden");
    paramTitle.textContent = state.mode === 1 ? "두 부등식 계수" : "계수와 부등호";
    ineq2Wrap.classList.toggle("hidden", state.mode !== 1);
  }
}

function renderProperties() {
  if (!katexReady) return;
  const props = [
    ["prop1", "a < b \\Rightarrow a + c < b + c"],
    ["prop2", "a < b \\Rightarrow a - c < b - c"],
    ["prop3", "a < b,\\; c > 0 \\Rightarrow ac < bc"],
    ["prop4", "a < b,\\; c < 0 \\Rightarrow ac > bc"],
  ];
  for (const [id, tex] of props) {
    const el = document.getElementById(id);
    renderTex(el, tex, false);
  }
}

function renderStatus() {
  // current inequality KaTeX
  const { mode } = state;
  if (mode === 0) {
    const lhsTex = ineqFullTex(state.a, state.b, state.c, state.op);
    renderTex(curIneq, lhsTex, false);
    const sol = solve(state.a, state.b, state.c, state.op);
    renderTex(curSoln, solnTex(sol), false);
  } else if (mode === 1) {
    const t1 = ineqFullTex(state.a, state.b, state.c, state.op);
    const t2 = ineqFullTex(state.a2, state.b2, state.c2, state.op2);
    renderTex(curIneq, `\\begin{cases} ${t1} \\\\ ${t2} \\end{cases}`, false);
    const s1 = solve(state.a, state.b, state.c, state.op);
    const s2 = solve(state.a2, state.b2, state.c2, state.op2);
    const inter = intersect(s1, s2);
    renderTex(curSoln, `${solnTex(s1)} \\;\\cap\\; ${solnTex(s2)} = ${solnTex(inter)}`, false);
  } else {
    const p = PROBLEMS[state.problemIdx];
    renderTex(curIneq, p.setup.replace(/≤/g, "\\le").replace(/≥/g, "\\ge").replace(/×/g, "\\cdot"), false);
    renderTex(curSoln, "x: " + p.answer.replace(/≤/g, "\\le").replace(/≥/g, "\\ge"), false);
  }
}

function solnTex(sol) {
  if (sol.empty) return "\\text{해 없음}";
  if (sol.all || (sol.lo === -Infinity && sol.hi === Infinity)) return "\\text{모든 실수}";
  if (sol.lo === -Infinity) {
    return `\\{x \\mid x ${sol.openHi ? "<" : "\\le"} ${fmtTeX(sol.hi)}\\}`;
  }
  if (sol.hi === Infinity) {
    return `\\{x \\mid x ${sol.openLo ? ">" : "\\ge"} ${fmtTeX(sol.lo)}\\}`;
  }
  return `\\{x \\mid ${fmtTeX(sol.lo)} ${sol.openLo ? "<" : "\\le"} x ${sol.openHi ? "<" : "\\le"} ${fmtTeX(sol.hi)}\\}`;
}

function renderSteps() {
  if (!state.showSteps) {
    stepTrace.innerHTML = "<div style='color:var(--hint); font-size:11px'>(단계별 풀이 끔)</div>";
    return;
  }
  stepTrace.innerHTML = "";

  if (state.mode === 0) {
    const steps = buildSteps(state.a, state.b, state.c, state.op);
    appendSteps(steps);
  } else if (state.mode === 1) {
    appendDivider("① 첫 부등식");
    appendSteps(buildSteps(state.a, state.b, state.c, state.op));
    appendDivider("② 둘째 부등식");
    appendSteps(buildSteps(state.a2, state.b2, state.c2, state.op2));
    appendDivider("③ 교집합");
    const s1 = solve(state.a, state.b, state.c, state.op);
    const s2 = solve(state.a2, state.b2, state.c2, state.op2);
    const inter = intersect(s1, s2);
    const line = document.createElement("div");
    line.className = "step-line";
    const op = document.createElement("span"); op.className = "op"; op.textContent = "교집합";
    const eq = document.createElement("span"); eq.className = "eq";
    renderTex(eq, solnTex(inter), false);
    line.appendChild(op); line.appendChild(eq);
    stepTrace.appendChild(line);
  } else if (state.mode === 2) {
    const p = PROBLEMS[state.problemIdx];
    const limit = state.problemStep > 0 ? state.problemStep : p.steps.length;
    p.steps.slice(0, limit).forEach((s, i) => {
      const line = document.createElement("div");
      const isFlip = p.flip && /방향/.test(s);
      line.className = "step-line" + (isFlip ? " flip" : "");
      const op = document.createElement("span"); op.className = "op"; op.textContent = `[${i + 1}]`;
      const eq = document.createElement("span"); eq.className = "eq";
      // detect tex (starts with $)
      if (/^\$/.test(s)) {
        const tex = s.slice(1, -1);
        renderTex(eq, tex, false);
      } else {
        eq.textContent = s;
      }
      line.appendChild(op); line.appendChild(eq);
      stepTrace.appendChild(line);
    });
    // 단계 공개 안내
    if (state.problemStep < p.steps.length) {
      const hint = document.createElement("div");
      hint.style.cssText = "color:var(--hint); font-size:11px; padding:4px 6px; font-family:'D2Coding', monospace;";
      hint.textContent = `다음 단계 공개 (${state.problemStep}/${p.steps.length}) — 우측 [다음 단계] 버튼`;
      stepTrace.appendChild(hint);
    }
  }
}

function appendDivider(label) {
  const div = document.createElement("div");
  div.style.cssText = "font-family: D2Coding, monospace; font-size: 10px; color: var(--hint); margin-top: 6px; letter-spacing: 0.04em;";
  div.textContent = label;
  stepTrace.appendChild(div);
}

function appendSteps(steps) {
  steps.forEach((s) => {
    const line = document.createElement("div");
    line.className = "step-line" + (s.flip ? " flip" : "");
    const op = document.createElement("span"); op.className = "op"; op.textContent = s.op;
    const eq = document.createElement("span"); eq.className = "eq";
    renderTex(eq, s.tex, false);
    line.appendChild(op); line.appendChild(eq);
    stepTrace.appendChild(line);
  });
}

function renderProblem() {
  const p = PROBLEMS[state.problemIdx];
  probText.innerHTML = p.text;
  // problem-side solution summary
  const ans = p.answer;
  const dom = p.domain ? `<div class="step" style="color:var(--hint)">${p.domain}</div>` : "";
  probSoln.innerHTML = `<div class="step">기본식: <span class="mono">${p.setup}</span></div>` + dom +
    `<div class="ans">∴ ${ans}</div>`;
}

// ---------- refresh ----------

function refresh() {
  syncSliders();
  renderStatus();
  renderSteps();
  if (state.mode === 2) renderProblem();
  markDirty();
  saveState();
}

// ---------- input ----------

aSlider.addEventListener("input", () => {
  const prev = state.a;
  state.a = parseInt(aSlider.value, 10);
  // 부호가 바뀌면 (양수↔음수) 자동 재생
  if (Math.sign(prev) !== Math.sign(state.a) && state.a !== 0 && prev !== 0) {
    triggerFlipAnim();
  }
  refresh();
});
bSlider.addEventListener("input", () => { state.b = parseInt(bSlider.value, 10); refresh(); });
cSlider.addEventListener("input", () => { state.c = parseInt(cSlider.value, 10); refresh(); });
a2Slider.addEventListener("input", () => { state.a2 = parseInt(a2Slider.value, 10); refresh(); });
b2Slider.addEventListener("input", () => { state.b2 = parseInt(b2Slider.value, 10); refresh(); });
c2Slider.addEventListener("input", () => { state.c2 = parseInt(c2Slider.value, 10); refresh(); });

opRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".op-btn");
  if (!btn) return;
  state.op = btn.dataset.op;
  refresh();
});
opRow2.addEventListener("click", (e) => {
  const btn = e.target.closest(".op-btn");
  if (!btn) return;
  state.op2 = btn.dataset.op2;
  refresh();
});

modeRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  state.mode = parseInt(btn.dataset.mode, 10);
  refresh();
});

probRadio.addEventListener("click", (e) => {
  const btn = e.target.closest(".prob-btn");
  if (!btn) return;
  state.problemIdx = parseInt(btn.dataset.prob, 10);
  state.problemStep = 0; // 새 문제 선택 시 단계 초기화
  refresh();
});

stepToggle.addEventListener("click", () => {
  state.showSteps = !state.showSteps;
  stepToggle.classList.toggle("on", state.showSteps);
  stepToggle.textContent = `단계별 풀이: ${state.showSteps ? "ON" : "OFF"}`;
  refresh();
});

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function triggerFlipAnim() {
  const now = (typeof performance !== "undefined") ? performance.now() : Date.now();
  state.flipPlayingUntil = now + state.flipDurMs;
  markDirty();
}

// 재생 / 단계공개 / 지속시간 슬라이더 옵션 DOM 훅
const flipPlayBtn = document.getElementById("flipPlayBtn");
const flipDurSlider = document.getElementById("flipDurSlider");
const flipDurVal = document.getElementById("flipDurVal");
const probStepBtn = document.getElementById("probStepBtn");
const probStepResetBtn = document.getElementById("probStepResetBtn");

if (flipPlayBtn) {
  flipPlayBtn.addEventListener("click", () => triggerFlipAnim());
}
if (flipDurSlider) {
  flipDurSlider.addEventListener("input", () => {
    state.flipDurMs = parseInt(flipDurSlider.value, 10);
    if (flipDurVal) flipDurVal.textContent = `${state.flipDurMs} ms`;
  });
}
if (probStepBtn) {
  probStepBtn.addEventListener("click", () => {
    const p = PROBLEMS[state.problemIdx];
    if (state.problemStep < p.steps.length) {
      state.problemStep++;
      renderSteps();
    }
  });
}
if (probStepResetBtn) {
  probStepResetBtn.addEventListener("click", () => {
    state.problemStep = 0;
    renderSteps();
  });
}

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target.matches && e.target.matches("input, textarea, select")) return;
  let handled = true;
  if (e.key === "1") { state.mode = 0; }
  else if (e.key === "2") { state.mode = 1; }
  else if (e.key === "3") { state.mode = 2; }
  else if (e.key === "ArrowLeft") { state.a = clamp(state.a - 1, -5, 5); }
  else if (e.key === "ArrowRight") { state.a = clamp(state.a + 1, -5, 5); }
  else if (e.key === "ArrowUp") { state.b = clamp(state.b + 1, -10, 10); }
  else if (e.key === "ArrowDown") { state.b = clamp(state.b - 1, -10, 10); }
  else if (e.key === "r" || e.key === "R") {
    state.a = 2; state.b = 3; state.c = 7; state.op = "le";
    state.a2 = -1; state.b2 = 2; state.c2 = -3; state.op2 = "le";
  }
  else if (e.key === "<" || e.key === ",") { state.op = "lt"; }
  else if (e.key === ">" || e.key === ".") { state.op = "gt"; }
  else if (e.key === "[" || e.key === "(") { state.op = "le"; }
  else if (e.key === "]" || e.key === ")") { state.op = "ge"; }
  else if (e.key === "=" ) { state.op = state.op === "le" ? "ge" : "le"; }
  else { handled = false; }
  if (handled) { e.preventDefault(); refresh(); }
});

window.addEventListener("resize", markDirty);

// ---------- storage ----------

async function saveState() {
  if (!window.tame?.storage) return;
  try {
    await window.tame.storage.set("state", {
      mode: state.mode,
      a: state.a, b: state.b, c: state.c, op: state.op,
      a2: state.a2, b2: state.b2, c2: state.c2, op2: state.op2,
      showSteps: state.showSteps,
      problemIdx: state.problemIdx,
    });
  } catch {}
}

async function loadState() {
  if (!window.tame?.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s || typeof s !== "object") return;
    if (typeof s.mode === "number") state.mode = clamp(s.mode | 0, 0, 2);
    if (typeof s.a === "number") state.a = clamp(s.a | 0, -5, 5);
    if (typeof s.b === "number") state.b = clamp(s.b | 0, -10, 10);
    if (typeof s.c === "number") state.c = clamp(s.c | 0, -10, 10);
    if (typeof s.a2 === "number") state.a2 = clamp(s.a2 | 0, -5, 5);
    if (typeof s.b2 === "number") state.b2 = clamp(s.b2 | 0, -10, 10);
    if (typeof s.c2 === "number") state.c2 = clamp(s.c2 | 0, -10, 10);
    if (typeof s.op === "string") state.op = s.op;
    if (typeof s.op2 === "string") state.op2 = s.op2;
    if (typeof s.showSteps === "boolean") state.showSteps = s.showSteps;
    if (typeof s.problemIdx === "number") state.problemIdx = clamp(s.problemIdx | 0, 0, PROBLEMS.length - 1);
  } catch {}
}

// ---------- bootstrap ----------

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderProperties();
    refresh();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      renderProperties();
      refresh();
    } else if (tries > 60) {
      clearInterval(t);
      refresh();
    }
  }, 50);
}

function init() {
  stepToggle.classList.toggle("on", state.showSteps);
  stepToggle.textContent = `단계별 풀이: ${state.showSteps ? "ON" : "OFF"}`;
  ensureKatex();
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch {}
    await loadState();
    init();
  });
} else {
  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
}

// initial sync (before katex)
syncSliders();
markDirty();
