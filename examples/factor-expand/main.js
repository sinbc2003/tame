// 곱셈공식 면적증명 — Tier 1 .eduapp (Archetype B Brutalist)

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const cSlider = document.getElementById("c");
const cGroup = document.getElementById("cGroup");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const playBtn = document.getElementById("play");
const pauseBtn = document.getElementById("pause");
const resetBtn = document.getElementById("reset");
const stepPill = document.getElementById("stepPill");
const tabsEl = document.getElementById("tabs");
const currentFormulaEl = document.getElementById("currentFormula");
const substitutedEl = document.getElementById("substituted");
const formulasListEl = document.getElementById("formulasList");

const COLOR = {
  paper: "#FFFCF5",
  paper2: "#EFE7D2",
  ink: "#1A1A1A",
  hot: "#C75D2C",
  mustard: "#D4A35C",
  sage: "#6B7E4E",
  soft: "#B89A6F",
};

const PATTERNS = [
  {
    id: 0,
    label: "(a+b)² = a² + 2ab + b²",
    tex: "(a+b)^2 = a^2 + 2ab + b^2",
    showC: false,
  },
  {
    id: 1,
    label: "(a−b)² = a² − 2ab + b²",
    tex: "(a-b)^2 = a^2 - 2ab + b^2",
    showC: false,
  },
  {
    id: 2,
    label: "(a+b)(a−b) = a² − b²",
    tex: "(a+b)(a-b) = a^2 - b^2",
    showC: false,
  },
  {
    id: 3,
    label: "(x+a)(x+b) = x² + (a+b)x + ab",
    tex: "(x+a)(x+b) = x^2 + (a+b)x + ab",
    showC: false,
  },
  {
    id: 4,
    label: "(a+b+c)² 9분할 전개",
    tex: "(a+b+c)^2 = a^2+b^2+c^2+2ab+2bc+2ca",
    showC: true,
  },
];

const STEP_DURATION = 1200;

let state = {
  pattern: 0,
  a: 3,
  b: 5,
  c: 2,
};
let anim = {
  playing: false,
  t: 1,            // 기본값을 완전 분할(=1)로 시작 — 정지 상태에서도 면적증명이 즉시 보이도록
  startedAt: 0,
  rafId: null,
};

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerp(a, b, t) { return a + (b - a) * t; }

function makeProjection(view, w, h) {
  const vw = view.maxX - view.minX;
  const vh = view.maxY - view.minY;
  const scale = Math.min(w / vw, h / vh) * 0.92;
  const offsetX = (w - vw * scale) / 2 - view.minX * scale;
  const offsetY = (h + vh * scale) / 2 + view.minY * scale; // y flipped
  return {
    scale,
    project(p) {
      return { x: p.x * scale + offsetX, y: -p.y * scale + offsetY };
    },
  };
}

function drawRect(proj, x, y, w, h, fill, label, labelColor, labelAlpha) {
  const p1 = proj.project({ x, y });
  const p2 = proj.project({ x: x + w, y: y + h });
  const X = Math.min(p1.x, p2.x);
  const Y = Math.min(p1.y, p2.y);
  const W = Math.abs(p2.x - p1.x);
  const H = Math.abs(p2.y - p1.y);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(X, Y, W, H);
  }
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = "miter";
  ctx.strokeRect(X, Y, W, H);
  if (label) {
    const fs = Math.max(11, Math.min(28, Math.min(W, H) * 0.32));
    const la = (labelAlpha === undefined) ? 1 : Math.max(0, Math.min(1, labelAlpha));
    if (la < 1) ctx.globalAlpha = la;
    ctx.fillStyle = labelColor || COLOR.ink;
    ctx.font = `700 ${fs}px D2Coding, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, X + W / 2, Y + H / 2);
    if (la < 1) ctx.globalAlpha = 1;
  }
}

function drawSideLabel(proj, x1, y1, x2, y2, label, color, off) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const o = off || 0.4;
  const p = proj.project({ x: mx + nx * o, y: my + ny * o });
  ctx.fillStyle = color || COLOR.ink;
  ctx.font = "700 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, p.x, p.y);
}


// P2 (pass8): 캔버스 배경에 정수 격자 가이드 (면적 = 1×1 단위 사각의 합) — 면적증명을 격자와 함께 시각화
function drawAreaLatticeBg(w, h) {
  // 부드러운 8색 가로 띠 (페이지 디자인의 paper톤 위에 살짝 깔리는 형태)
  const cols = ['rgba(212,163,92,0.06)','rgba(199,93,44,0.05)','rgba(107,126,78,0.06)','rgba(184,154,111,0.05)',
                'rgba(31,58,95,0.05)','rgba(71,85,105,0.05)','rgba(148,163,184,0.06)','rgba(101,160,108,0.05)'];
  const rows = 8;
  const rowH = h / rows;
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(0, i * rowH, w, rowH);
  }
}

function clearCanvas(w, h) {
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, w, h);
  // P2 (pass8): 정수 격자 가이드 배경
  drawAreaLatticeBg(w, h);
}

function viewFor(size) {
  const pad = size * 0.18;
  return { minX: -pad, maxX: size + pad, minY: -pad, maxY: size + pad };
}

// --- Pattern renderers ---
// u in [0,1]: 0 = whole square, 1 = fully split into pieces with gap.

function renderP0(w, h, u) {
  // (a+b)² split into a², ab, ba, b²
  const a = state.a, b = state.b;
  const S = a + b;
  const view = { minX: -S * 0.18, maxX: S * 1.2, minY: -S * 0.18, maxY: S * 1.18 };
  const proj = makeProjection(view, w, h);
  const gap = u * Math.max(0.4, S * 0.04);

  // Origin (bottom-left). a along bottom, b on top portion.
  // Layout (math y up):
  // a² at [0..a] x [0..a]
  // ab  at [a..a+b] x [0..a]
  // ba  at [0..a] x [a..a+b]
  // b²  at [a..a+b] x [a..a+b]
  if (u < 0.001) {
    // single solid square
    drawRect(proj, 0, 0, S, S, COLOR.paper2, "(a+b)²", COLOR.ink);
  } else {
    // 레이블 fade-in: 분리 시작 직후에는 레이블이 흐릿하다가 진행될수록 진해짐
    const la = Math.min(1, Math.max(0, (u - 0.05) / 0.25));
    drawRect(proj, 0, 0, a, a, COLOR.mustard, `a² = ${a*a}`, COLOR.ink, la);
    drawRect(proj, a + gap, 0, b, a, COLOR.hot, `ab = ${a*b}`, COLOR.paper, la);
    drawRect(proj, 0, a + gap, a, b, COLOR.hot, `ab = ${a*b}`, COLOR.paper, la);
    drawRect(proj, a + gap, a + gap, b, b, COLOR.sage, `b² = ${b*b}`, COLOR.paper, la);
  }

  // Side labels (outer)
  drawSideLabel(proj, 0, 0, a, 0, `a=${a}`, COLOR.ink, -0.6);
  drawSideLabel(proj, a + gap, 0, a + gap + b, 0, `b=${b}`, COLOR.ink, -0.6);
  drawSideLabel(proj, 0, 0, 0, a, `a=${a}`, COLOR.ink, 0.6);
  drawSideLabel(proj, 0, a + gap, 0, a + gap + b, `b=${b}`, COLOR.ink, 0.6);
}

function renderP1(w, h, u) {
  // (a-b)² = a² - 2ab + b²
  // 큰 a×a 정사각형에서 b 폭 띠 두 개를 빼고, 겹친 b² 한 번 더하기 (중앙에 (a-b)² 영역)
  const a = state.a, b = state.b;
  const useB = Math.min(b, a - 1); // ensure a > b
  const view = viewFor(a);
  const proj = makeProjection(view, w, h);

  if (u < 0.001) {
    drawRect(proj, 0, 0, a, a, COLOR.paper2, `a² = ${a*a}`, COLOR.ink);
  } else {
    // Highlight (a-b)² block bottom-left
    const k = a - useB;
    const fade = Math.min(1, u * 1.4);
    // base a×a outline
    drawRect(proj, 0, 0, a, a, null, "", null);
    // (a-b)² central piece
    drawRect(proj, 0, 0, k, k, COLOR.mustard, `(a−b)²=${k*k}`, COLOR.ink);
    // ab strips that get subtracted (right strip and top strip)
    if (u > 0.2) {
      drawRect(proj, k, 0, useB, a, COLOR.hot, `ab=${a*useB}`, COLOR.paper);
      drawRect(proj, 0, k, a, useB, COLOR.hot, `ab=${a*useB}`, COLOR.paper);
    }
    // Overlap b² (top-right)
    if (u > 0.55) {
      drawRect(proj, k, k, useB, useB, COLOR.sage, `b²=${useB*useB}`, COLOR.paper);
    }
  }

  drawSideLabel(proj, 0, 0, a, 0, `a=${a}`, COLOR.ink, -0.6);
  drawSideLabel(proj, 0, 0, 0, a, `a=${a}`, COLOR.ink, 0.6);
  // Caption
  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 13px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("a² − 2ab + b² = (a−b)²  (겹친 b²을 더해 보정)", 12, 12);
}

function renderP2(w, h, u) {
  // (a+b)(a-b) = a² - b²
  // a×a 사각형에서 a×b 사각형을 잘라 회전 이동시켜 (a+b)×(a-b) 직사각형으로 재배치
  const a = state.a, b = state.b;
  const useB = Math.min(b, a - 1);
  const S = a + useB;
  const view = { minX: -S * 0.18, maxX: S * 1.2, minY: -S * 0.18, maxY: a * 1.18 };
  const proj = makeProjection(view, w, h);

  // Original a² with b² cut out (always shown on the left)
  // a² square at [0..a] x [0..a], b² piece at [a-b..a] x [a-b..a]
  // Animate: piece moves to right of a²-b² region, rotated to lay along bottom forming (a+b)×(a-b)

  const k = a - useB;
  // Left composite: original (a-b)×a + (a-b)×b stacked = a×(a-b) + (a-b)×b? Easier: draw a×a outline, then cut visualization.
  // We instead show: bottom strip a×(a-b) [the kept part after removing b² and the b strip], and translate b² + ab strip.

  // Simpler decomposition:
  //   a² = (a-b)*a (left rectangle, width a-b, height a) + b*a (right rectangle, width b, height a)
  // We move the top b×b portion of right rectangle down/right and form a horizontal rectangle (a+b)×(a-b).
  // Final rectangle position: place to the right of original at offset gapX.
  const gapX = u * (S * 0.08);

  // Source: left part [0..k] x [0..a], right part [k..a] x [0..a] split into bottom [k..a] x [0..k] (kept rect part) and top [k..a] x [k..a] (the b² to subtract)
  // After move: form rectangle of width (a+b) and height (a-b) starting at (a + gapX, 0)
  // bottom strip becomes left part of result, top b² flips to right of bottom strip.

  const dstX = a + gapX + 0.5;

  // bottom-left big rect (a-b) x a — stays
  drawRect(proj, 0, 0, k, a, COLOR.mustard, `(a−b)·a = ${k*a}`, COLOR.ink);

  // bottom-right rect [k..a] x [0..k] — the kept b×(a-b) piece (will translate)
  // when u=0: stays in place. when u=1: move to (dstX, 0)
  const sx1 = k, sy1 = 0, sw1 = useB, sh1 = k;
  const dx1 = lerp(sx1, dstX, u), dy1 = lerp(sy1, 0, u);
  drawRect(proj, dx1, dy1, sw1, sh1, COLOR.hot, `b·(a−b)=${useB*k}`, COLOR.paper);

  // top-right b² [k..a] x [k..a] — moves out (subtracted)
  const sx2 = k, sy2 = k, sw2 = useB, sh2 = useB;
  // when u=1: move far away (top right)
  const dx2 = lerp(sx2, dstX + useB + 0.5, u);
  const dy2 = lerp(sy2, k + 1.0, u);
  if (u < 0.999) {
    drawRect(proj, dx2, dy2, sw2, sh2, COLOR.sage, `b²=${useB*useB}`, COLOR.paper);
    if (u > 0.4) {
      // strikethrough cross to indicate subtraction
      const p1 = proj.project({ x: dx2, y: dy2 });
      const p2 = proj.project({ x: dx2 + sw2, y: dy2 + sh2 });
      ctx.strokeStyle = COLOR.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  // Side labels for original square
  drawSideLabel(proj, 0, 0, a, 0, `a=${a}`, COLOR.ink, -0.6);
  drawSideLabel(proj, 0, 0, 0, a, `a=${a}`, COLOR.ink, 0.6);

  if (u > 0.85) {
    // result label
    ctx.fillStyle = COLOR.ink;
    ctx.font = "700 13px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`결과: (a+b)(a−b) = a² − b² = ${a*a - useB*useB}`, 12, 12);
  }
}

function renderP3(w, h, u) {
  // (x+a)(x+b) = x² + (a+b)x + ab
  // x = state.a (treat a as x), inner a = something... we remap: use a as x baseline (4..10), b as 'a', and use a small extra for 'b'.
  // For clarity: let x = state.a, A = state.b, B = state.c (if available) — but P3 should show two rectangles. Use x = a, A = b, B = b+1? Simpler: keep x = a, A = b, B fixed integer derived.
  // Use: x = state.a, A = Math.max(1, Math.round(state.b/2)), B = state.b - A + 1? Stick to: x=a, A=b, B=2 fixed-ish. Actually we have c slider only on pattern 4. So use x=a, A=b, B = Math.max(1, Math.floor(state.b/2)+1) but that's messy. Use slider mapping: x=a, A=b, fixedB=2.
  const x = state.a, A = state.b, B = 2; // fixed B=2 for clarity
  const W = x + A, H = x + B;
  const view = { minX: -W * 0.18, maxX: W * 1.2, minY: -H * 0.2, maxY: H * 1.2 };
  const proj = makeProjection(view, w, h);
  const gap = u * 0.4;

  // four blocks: x²[0..x x 0..x], Ax[x..x+A x 0..x], Bx[0..x x x..x+B], AB[x..x+A x x..x+B]
  drawRect(proj, 0, 0, x, x, COLOR.mustard, `x²=${x*x}`, COLOR.ink);
  drawRect(proj, x + gap, 0, A, x, COLOR.hot, `ax=${A*x}`, COLOR.paper);
  drawRect(proj, 0, x + gap, x, B, COLOR.hot, `bx=${B*x}`, COLOR.paper);
  drawRect(proj, x + gap, x + gap, A, B, COLOR.sage, `ab=${A*B}`, COLOR.paper);

  drawSideLabel(proj, 0, 0, x, 0, `x=${x}`, COLOR.ink, -0.6);
  drawSideLabel(proj, x + gap, 0, x + gap + A, 0, `a=${A}`, COLOR.ink, -0.6);
  drawSideLabel(proj, 0, 0, 0, x, `x=${x}`, COLOR.ink, 0.6);
  drawSideLabel(proj, 0, x + gap, 0, x + gap + B, `b=${B}`, COLOR.ink, 0.6);

  ctx.fillStyle = COLOR.ink;
  ctx.font = "700 13px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`x² + (a+b)x + ab = ${x*x} + ${(A+B)*x} + ${A*B} = ${(x+A)*(x+B)}  (b는 2로 고정)`, 12, 12);
}

function renderP4(w, h, u) {
  // (a+b+c)² = a²+b²+c²+2ab+2bc+2ca, 9 영역 분할
  const a = state.a, b = state.b, c = state.c;
  const S = a + b + c;
  const view = { minX: -S * 0.15, maxX: S * 1.18, minY: -S * 0.15, maxY: S * 1.18 };
  const proj = makeProjection(view, w, h);
  const gap = u * Math.max(0.3, S * 0.025);

  // grid coordinates
  const xs = [0, a + gap, a + b + 2 * gap];
  const ys = [0, a + gap, a + b + 2 * gap];
  const widths = [a, b, c];
  const heights = [a, b, c];

  // colors per cell: diagonal squares (i==j) — mustard/sage/soft, off-diagonals — hot
  const labels = [
    [`a²=${a*a}`, `ab=${a*b}`, `ac=${a*c}`],
    [`ba=${a*b}`, `b²=${b*b}`, `bc=${b*c}`],
    [`ca=${a*c}`, `cb=${b*c}`, `c²=${c*c}`],
  ];
  const fills = [
    [COLOR.mustard, COLOR.hot, COLOR.hot],
    [COLOR.hot,     COLOR.sage, COLOR.hot],
    [COLOR.hot,     COLOR.hot,  COLOR.soft],
  ];
  const labelColors = [
    [COLOR.ink, COLOR.paper, COLOR.paper],
    [COLOR.paper, COLOR.paper, COLOR.paper],
    [COLOR.paper, COLOR.paper, COLOR.ink],
  ];

  if (u < 0.001) {
    drawRect(proj, 0, 0, S, S, COLOR.paper2, "(a+b+c)²", COLOR.ink);
  } else {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        drawRect(proj, xs[j], ys[i], widths[j], heights[i], fills[i][j], labels[i][j], labelColors[i][j]);
      }
    }
  }

  // outer side labels at bottom row
  drawSideLabel(proj, 0, 0, a, 0, `a=${a}`, COLOR.ink, -0.6);
  drawSideLabel(proj, xs[1], 0, xs[1] + b, 0, `b=${b}`, COLOR.ink, -0.6);
  drawSideLabel(proj, xs[2], 0, xs[2] + c, 0, `c=${c}`, COLOR.ink, -0.6);
  drawSideLabel(proj, 0, 0, 0, a, `a=${a}`, COLOR.ink, 0.6);
  drawSideLabel(proj, 0, ys[1], 0, ys[1] + b, `b=${b}`, COLOR.ink, 0.6);
  drawSideLabel(proj, 0, ys[2], 0, ys[2] + c, `c=${c}`, COLOR.ink, 0.6);
}


// P2 (pass7): 항상 표시되는 항등식 캡션 + 외곽 프레임 강조 — 면적증명을 식과 직접 연결
function drawIdentityLine(w, h, pattern, a, b, c) {
  ctx.save();
  ctx.font = "700 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // 좌측 라벨 (회색)
  ctx.fillStyle = "#475569";
  ctx.fillText("계산 :", 60, h - 16);
  // 패턴별 식 — 색을 분리해 시각 다양성 + 의미 확장
  const fmts = [
    () => { // (a+b)²
      ctx.fillStyle = "#0F172A"; ctx.fillText("("+a+"+"+b+")² =", 130, h - 16);
      ctx.fillStyle = "#D4A35C"; ctx.fillText(""+(a*a), 195, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 220, h - 16);
      ctx.fillStyle = "#C75D2C"; ctx.fillText(""+(2*a*b), 240, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 270, h - 16);
      ctx.fillStyle = "#6B7E4E"; ctx.fillText(""+(b*b), 290, h - 16);
      ctx.fillStyle = "#1F3A5F"; ctx.fillText("=", 320, h - 16);
      ctx.fillStyle = "#C9302C"; ctx.fillText(""+((a+b)*(a+b)), 350, h - 16);
    },
    () => { // (a-b)²
      const v = (a-b);
      ctx.fillStyle = "#0F172A"; ctx.fillText("("+a+"−"+b+")² =", 130, h - 16);
      ctx.fillStyle = "#D4A35C"; ctx.fillText(""+(a*a), 195, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("−", 220, h - 16);
      ctx.fillStyle = "#C75D2C"; ctx.fillText(""+(2*a*b), 240, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 270, h - 16);
      ctx.fillStyle = "#6B7E4E"; ctx.fillText(""+(b*b), 290, h - 16);
      ctx.fillStyle = "#1F3A5F"; ctx.fillText("=", 320, h - 16);
      ctx.fillStyle = "#C9302C"; ctx.fillText(""+(v*v), 350, h - 16);
    },
    () => { // (a+b)(a-b)
      ctx.fillStyle = "#0F172A"; ctx.fillText("("+a+"+"+b+")("+a+"−"+b+") =", 130, h - 16);
      ctx.fillStyle = "#D4A35C"; ctx.fillText(""+(a*a), 250, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("−", 280, h - 16);
      ctx.fillStyle = "#6B7E4E"; ctx.fillText(""+(b*b), 300, h - 16);
      ctx.fillStyle = "#1F3A5F"; ctx.fillText("=", 330, h - 16);
      ctx.fillStyle = "#C9302C"; ctx.fillText(""+(a*a - b*b), 360, h - 16);
    },
    () => { // (x+a)(x+b)
      const A1 = (a+b);
      const A2 = (a*b);
      ctx.fillStyle = "#0F172A"; ctx.fillText("(x+"+a+")(x+"+b+") =", 130, h - 16);
      ctx.fillStyle = "#D4A35C"; ctx.fillText("x²", 250, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 280, h - 16);
      ctx.fillStyle = "#C75D2C"; ctx.fillText((A1 === 1 ? "" : A1 === -1 ? "−" : ""+A1)+"x", 305, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 340, h - 16);
      ctx.fillStyle = "#6B7E4E"; ctx.fillText(""+A2, 360, h - 16);
    },
    () => { // (a+b+c)²
      const sum = a+b+c;
      ctx.fillStyle = "#0F172A"; ctx.fillText("("+a+"+"+b+"+"+c+")² =", 130, h - 16);
      ctx.fillStyle = "#D4A35C"; ctx.fillText(""+(a*a+b*b+c*c), 220, h - 16);
      ctx.fillStyle = "#0F172A"; ctx.fillText("+", 260, h - 16);
      ctx.fillStyle = "#C75D2C"; ctx.fillText(""+(2*(a*b+b*c+c*a)), 285, h - 16);
      ctx.fillStyle = "#1F3A5F"; ctx.fillText("=", 330, h - 16);
      ctx.fillStyle = "#C9302C"; ctx.fillText(""+(sum*sum), 360, h - 16);
    },
  ];
  (fmts[pattern] || fmts[0])();
  ctx.restore();
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  clearCanvas(w, h);

  const u = easeInOut(Math.max(0, Math.min(1, anim.t)));
  switch (state.pattern) {
    case 0: renderP0(w, h, u); break;
    case 1: renderP1(w, h, u); break;
    case 2: renderP2(w, h, u); break;
    case 3: renderP3(w, h, u); break;
    case 4: renderP4(w, h, u); break;
  }
}

function renderFormulas() {
  // current formula KaTeX (vendor 누락 환경 대비 가드)
  currentFormulaEl.innerHTML = "";
  const cur = PATTERNS[state.pattern];
  if (typeof katex !== "undefined" && katex && typeof katex.render === "function") {
    try { katex.render(cur.tex, currentFormulaEl, { displayMode: true, throwOnError: false }); }
    catch (e) { currentFormulaEl.textContent = cur.tex; }
  } else {
    currentFormulaEl.textContent = cur.tex;
  }

  // substituted
  const a = state.a, b = state.b, c = state.c;
  let html = "";
  switch (state.pattern) {
    case 0:
      html = `<span class="lhs">$(a+b)^2 = (${a}+${b})^2 = ${(a+b)**2}$</span><br/>` +
             `<span class="rhs">$a^2 + 2ab + b^2 = ${a*a} + ${2*a*b} + ${b*b} = ${a*a + 2*a*b + b*b}$</span>`;
      break;
    case 1: {
      const useB = Math.min(b, a - 1);
      html = `<span class="lhs">$(a-b)^2 = (${a}-${useB})^2 = ${(a-useB)**2}$</span><br/>` +
             `<span class="rhs">$a^2 - 2ab + b^2 = ${a*a} - ${2*a*useB} + ${useB*useB} = ${a*a - 2*a*useB + useB*useB}$</span>`;
      break;
    }
    case 2: {
      const useB = Math.min(b, a - 1);
      html = `<span class="lhs">$(a+b)(a-b) = (${a}+${useB})(${a}-${useB}) = ${(a+useB)*(a-useB)}$</span><br/>` +
             `<span class="rhs">$a^2 - b^2 = ${a*a} - ${useB*useB} = ${a*a - useB*useB}$</span>`;
      break;
    }
    case 3: {
      const x = a, A = b, B = 2;
      html = `<span class="lhs">$(x+a)(x+b) = (${x}+${A})(${x}+${B}) = ${(x+A)*(x+B)}$</span><br/>` +
             `<span class="rhs">$x^2 + (a+b)x + ab = ${x*x} + ${(A+B)*x} + ${A*B} = ${x*x + (A+B)*x + A*B}$</span>`;
      break;
    }
    case 4: {
      const total = (a+b+c)**2;
      const expanded = a*a + b*b + c*c + 2*a*b + 2*b*c + 2*a*c;
      html = `<span class="lhs">$(a+b+c)^2 = (${a}+${b}+${c})^2 = ${total}$</span><br/>` +
             `<span class="rhs">$a^2+b^2+c^2+2ab+2bc+2ca = ${a*a}+${b*b}+${c*c}+${2*a*b}+${2*b*c}+${2*a*c} = ${expanded}$</span>`;
      break;
    }
  }
  substitutedEl.innerHTML = html;

  // formulas list
  formulasListEl.innerHTML = "";
  const hasKatex = (typeof katex !== "undefined" && katex && typeof katex.render === "function");
  PATTERNS.forEach((p, i) => {
    const div = document.createElement("div");
    div.className = "item" + (i === state.pattern ? " active" : "");
    const span = document.createElement("span");
    if (hasKatex) {
      try { katex.render(p.tex, span, { throwOnError: false }); }
      catch (e) { span.textContent = p.tex; }
    } else {
      span.textContent = p.tex;
    }
    div.appendChild(span);
    formulasListEl.appendChild(div);
  });
}

function setPattern(idx) {
  state.pattern = ((idx % PATTERNS.length) + PATTERNS.length) % PATTERNS.length;
  // toggle c slider
  cGroup.style.display = PATTERNS[state.pattern].showC ? "" : "none";
  // reset animation — 분할 완료 상태(=1)로 두어 대기 화면에서도 면적증명이 보이도록 (P2)
  anim.t = 1;
  anim.playing = false;
  if (anim.rafId) cancelAnimationFrame(anim.rafId);
  playBtn.textContent = "▶ 재생";
  pauseBtn.disabled = true;
  // tabs UI
  const tabs = tabsEl.querySelectorAll(".tab");
  tabs.forEach((t, i) => t.classList.toggle("active", i === state.pattern));
  stepPill.textContent = `패턴 ${state.pattern + 1} / ${PATTERNS.length}`;
  if (typeof katex !== "undefined") renderFormulas();
  render();
  saveState();
}

function tick(now) {
  if (!anim.playing) return;
  const elapsed = now - anim.startedAt;
  anim.t = Math.min(1, elapsed / STEP_DURATION);
  render();
  if (anim.t >= 1) {
    anim.playing = false;
    playBtn.textContent = "다시 재생";
    pauseBtn.disabled = true;
  } else {
    anim.rafId = requestAnimationFrame(tick);
  }
}

function play() {
  if (anim.t >= 1) anim.t = 0;
  anim.playing = true;
  anim.startedAt = performance.now() - anim.t * STEP_DURATION;
  playBtn.textContent = "재생 중";
  pauseBtn.disabled = false;
  anim.rafId = requestAnimationFrame(tick);
}

function pause() {
  anim.playing = false;
  if (anim.rafId) cancelAnimationFrame(anim.rafId);
  playBtn.textContent = "이어서 재생";
  pauseBtn.disabled = true;
}

function resetAnim() {
  anim.playing = false;
  if (anim.rafId) cancelAnimationFrame(anim.rafId);
  anim.t = 0;
  playBtn.textContent = "▶ 재생";
  pauseBtn.disabled = true;
  render();
}

playBtn.addEventListener("click", () => { if (!anim.playing) play(); });
pauseBtn.addEventListener("click", pause);
resetBtn.addEventListener("click", resetAnim);

aSlider.addEventListener("input", () => {
  state.a = parseInt(aSlider.value, 10);
  aVal.textContent = state.a;
  renderFormulas();
  render();
  saveState();
});
bSlider.addEventListener("input", () => {
  state.b = parseInt(bSlider.value, 10);
  bVal.textContent = state.b;
  renderFormulas();
  render();
  saveState();
});
cSlider.addEventListener("input", () => {
  state.c = parseInt(cSlider.value, 10);
  cVal.textContent = state.c;
  renderFormulas();
  render();
  saveState();
});

tabsEl.addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (!tab) return;
  const idx = parseInt(tab.dataset.pattern, 10);
  setPattern(idx);
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    if (anim.playing) pause(); else play();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    setPattern(state.pattern - 1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    setPattern(state.pattern + 1);
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAnim();
  }
});

window.addEventListener("resize", render);

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  await window.tame.storage.set("factor-expand:state", {
    pattern: state.pattern, a: state.a, b: state.b, c: state.c,
  });
}

function syncSliders() {
  aSlider.value = state.a; aVal.textContent = state.a;
  bSlider.value = state.b; bVal.textContent = state.b;
  cSlider.value = state.c; cVal.textContent = state.c;
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    window.tame.log.info("activated", { id: window.tame.app.id });
    const saved = await window.tame.storage.get("factor-expand:state");
    if (saved && typeof saved === "object") {
      if (typeof saved.a === "number") state.a = saved.a;
      if (typeof saved.b === "number") state.b = saved.b;
      if (typeof saved.c === "number") state.c = saved.c;
      if (typeof saved.pattern === "number") state.pattern = saved.pattern;
    }
    syncSliders();
    setPattern(state.pattern);
  });
}

// Initial render (in case activate already fired)
syncSliders();
setPattern(state.pattern);

// 캔버스 리사이즈 자동 재렌더 (P2 패치)
if (typeof ResizeObserver !== 'undefined' && canvas) {
  const __ro_p2 = new ResizeObserver(() => render());
  __ro_p2.observe(canvas);
}

