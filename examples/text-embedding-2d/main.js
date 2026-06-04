// 단어가 좌표가 될 때 — 텍스트 임베딩 2D 시각화 (Tier 1 .eduapp)
// Archetype A (Soft Card), audience: teacher
// 핵심: (1) 단어=점, (2) 거리=의미 유사도, (3) 임베딩에 노이즈 = 군집 와해

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const modeGrid = document.getElementById("modeGrid");
const modePill = document.getElementById("modePill");
const catGrid = document.getElementById("catGrid");
const noiseSlider = document.getElementById("noiseSlider");
const noiseVal = document.getElementById("noiseVal");
const opAdd = document.getElementById("opAdd");
const opSub = document.getElementById("opSub");
const opFormula = document.getElementById("opFormula");
const resetBtn = document.getElementById("resetBtn");
const formulaBlock = document.getElementById("formulaBlock");

const statSelA = document.getElementById("statSelA");
const statSelB = document.getElementById("statSelB");
const statDist = document.getElementById("statDist");
const statCos = document.getElementById("statCos");
const statCount = document.getElementById("statCount");

const COLOR = {
  surface: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",
  gridLight: "rgba(62,44,27,0.06)",
  gridStrong: "rgba(62,44,27,0.15)",
  cats: ["#C97064", "#D4A35C", "#6B7E4E", "#7B6098", "#4A6B8A"],
  catsSoft: [
    "rgba(201,112,100,0.18)",
    "rgba(212,163,92,0.18)",
    "rgba(107,126,78,0.18)",
    "rgba(123,96,152,0.18)",
    "rgba(74,107,138,0.18)",
  ],
};

const CAT_NAMES = ["동물", "과일", "가구", "감정", "도구"];

const MODES = [
  { id: 0, label: "탐색" },
  { id: 1, label: "거리" },
  { id: 2, label: "연산" },
  { id: 3, label: "노이즈" },
];

// =================================================================
// 결정적 단어 좌표 (5 카테고리 × 8 단어)
// 좌상단=동물 / 우상단=과일 / 좌하단=가구 / 우하단=감정 / 중앙=도구
// 각 카테고리는 중심 + 8 단어 = 군집
// =================================================================

const WORDS = [
  // 0: 동물 — 좌상단 (-7, 4) 근방
  { cat: 0, name: "강아지", x: -8.0, y: 5.2 },
  { cat: 0, name: "고양이", x: -7.6, y: 4.0 },
  { cat: 0, name: "말",     x: -6.2, y: 5.6 },
  { cat: 0, name: "소",     x: -5.6, y: 4.4 },
  { cat: 0, name: "돼지",   x: -7.0, y: 3.0 },
  { cat: 0, name: "양",     x: -6.0, y: 3.5 },
  { cat: 0, name: "토끼",   x: -8.2, y: 4.0 },
  { cat: 0, name: "사슴",   x: -5.0, y: 5.4 },

  // 1: 과일 — 우상단 (7, 4)
  { cat: 1, name: "사과",   x: 7.6,  y: 5.2 },
  { cat: 1, name: "배",     x: 8.4,  y: 4.0 },
  { cat: 1, name: "포도",   x: 6.4,  y: 4.6 },
  { cat: 1, name: "딸기",   x: 5.4,  y: 5.0 },
  { cat: 1, name: "감",     x: 7.2,  y: 3.2 },
  { cat: 1, name: "복숭아", x: 6.0,  y: 3.4 },
  { cat: 1, name: "수박",   x: 8.0,  y: 5.6 },
  { cat: 1, name: "멜론",   x: 5.0,  y: 4.0 },

  // 2: 가구 — 좌하단 (-7, -4)
  { cat: 2, name: "의자",   x: -7.8, y: -3.4 },
  { cat: 2, name: "책상",   x: -6.6, y: -3.0 },
  { cat: 2, name: "소파",   x: -8.4, y: -4.4 },
  { cat: 2, name: "침대",   x: -5.4, y: -3.8 },
  { cat: 2, name: "장롱",   x: -7.0, y: -5.2 },
  { cat: 2, name: "식탁",   x: -5.8, y: -4.8 },
  { cat: 2, name: "책장",   x: -8.0, y: -2.6 },
  { cat: 2, name: "티비",   x: -4.6, y: -3.0 },

  // 3: 감정 — 우하단 (7, -4)
  { cat: 3, name: "기쁨",   x: 7.0,  y: -3.0 },
  { cat: 3, name: "슬픔",   x: 6.0,  y: -4.4 },
  { cat: 3, name: "분노",   x: 8.4,  y: -3.6 },
  { cat: 3, name: "사랑",   x: 5.2,  y: -3.2 },
  { cat: 3, name: "공포",   x: 8.0,  y: -5.2 },
  { cat: 3, name: "희망",   x: 5.8,  y: -2.4 },
  { cat: 3, name: "실망",   x: 7.4,  y: -5.6 },
  { cat: 3, name: "평온",   x: 6.6,  y: -2.0 },

  // 4: 도구 — 중앙 (0, 0)
  { cat: 4, name: "망치",     x: 0.6,  y: 0.4 },
  { cat: 4, name: "드라이버", x: -0.8, y: 1.2 },
  { cat: 4, name: "톱",       x: 1.2,  y: -0.6 },
  { cat: 4, name: "펜치",     x: -1.0, y: -0.4 },
  { cat: 4, name: "끌",       x: 0.8,  y: 1.4 },
  { cat: 4, name: "송곳",     x: -0.4, y: -1.2 },
  { cat: 4, name: "줄자",     x: 1.4,  y: 0.8 },
  { cat: 4, name: "스패너",   x: -1.4, y: 0.6 },
];

// =================================================================
// state
// =================================================================

const DEFAULT_STATE = {
  mode: 0,
  noise: 0,
  catVisible: [true, true, true, true, true],
  selA: -1, // word index
  selB: -1,
  opResult: null, // { x, y, label, fromIdx, op } when computed
};

const state = JSON.parse(JSON.stringify(DEFAULT_STATE));

// =================================================================
// canvas / coords
// =================================================================

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const VIEW = { xMin: -11, xMax: 11, yMin: -7.5, yMax: 7.5 };

function getLayout() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const padX = 24, padY = 24;
  const innerW = Math.max(1, w - padX * 2);
  const innerH = Math.max(1, h - padY * 2);
  const sx = innerW / (VIEW.xMax - VIEW.xMin);
  const sy = innerH / (VIEW.yMax - VIEW.yMin);
  const s = Math.min(sx, sy);
  const ox = padX + (innerW - s * (VIEW.xMax - VIEW.xMin)) / 2;
  const oy = padY + (innerH - s * (VIEW.yMax - VIEW.yMin)) / 2;
  return { w, h, s, ox, oy };
}

function fromX(x, L) { return L.ox + (x - VIEW.xMin) * L.s; }
function fromY(y, L) { return L.oy + (VIEW.yMax - y) * L.s; }

// =================================================================
// seeded LCG noise — 단어 인덱스마다 결정적
// =================================================================

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// per-word noise vector (재현 가능)
function noiseVec(idx) {
  const r = lcg(0x9E3779B1 ^ (idx * 2654435761));
  // Box-Muller 비슷한 효과: 2번 추출
  const u = r();
  const v = r();
  // [-1, 1] uniform 두 개로 충분 (정확한 정규분포 아니어도 시각적 충분)
  return { dx: (u - 0.5) * 2, dy: (v - 0.5) * 2 };
}

function effectivePos(idx) {
  const w = WORDS[idx];
  if (state.noise <= 0) return { x: w.x, y: w.y };
  const n = noiseVec(idx);
  return {
    x: w.x + n.dx * state.noise,
    y: w.y + n.dy * state.noise,
  };
}

// =================================================================
// drawing
// =================================================================

function clearBg(L) {
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(0, 0, L.w, L.h);
}

function drawGrid(L) {
  // unit grid
  ctx.strokeStyle = COLOR.gridLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x++) {
    if (x === 0) continue;
    const px = fromX(x, L);
    ctx.moveTo(px, fromY(VIEW.yMax, L));
    ctx.lineTo(px, fromY(VIEW.yMin, L));
  }
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y++) {
    if (y === 0) continue;
    const py = fromY(y, L);
    ctx.moveTo(fromX(VIEW.xMin, L), py);
    ctx.lineTo(fromX(VIEW.xMax, L), py);
  }
  ctx.stroke();

  // axes
  ctx.strokeStyle = "rgba(62,44,27,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fromX(VIEW.xMin, L), fromY(0, L));
  ctx.lineTo(fromX(VIEW.xMax, L), fromY(0, L));
  ctx.moveTo(fromX(0, L), fromY(VIEW.yMin, L));
  ctx.lineTo(fromX(0, L), fromY(VIEW.yMax, L));
  ctx.stroke();

  // tick numbers (sparse)
  ctx.fillStyle = COLOR.muted;
  ctx.font = "600 10px D2Coding, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  for (let x = Math.ceil(VIEW.xMin); x <= Math.floor(VIEW.xMax); x += 2) {
    if (x === 0) continue;
    ctx.fillText(String(x), fromX(x, L), fromY(0, L) + 5);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let y = Math.ceil(VIEW.yMin); y <= Math.floor(VIEW.yMax); y += 2) {
    if (y === 0) continue;
    ctx.fillText(String(y), fromX(0, L) - 5, fromY(y, L));
  }

  ctx.fillStyle = COLOR.muted;
  ctx.font = "700 11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("O", fromX(0, L) - 4, fromY(0, L) + 4);
}

function drawClusterHulls(L) {
  // soft fill behind each visible cluster (when noise small)
  if (state.noise > 1.6) return;
  for (let c = 0; c < 5; c++) {
    if (!state.catVisible[c]) continue;
    const pts = WORDS
      .map((w, i) => ({ ...effectivePos(i), cat: w.cat }))
      .filter((p) => p.cat === c);
    if (pts.length < 3) continue;
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= pts.length; cy /= pts.length;
    let maxR = 0;
    for (const p of pts) {
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d > maxR) maxR = d;
    }
    const r = (maxR + 0.6) * L.s;
    ctx.fillStyle = COLOR.catsSoft[c];
    ctx.beginPath();
    ctx.arc(fromX(cx, L), fromY(cy, L), r, 0, Math.PI * 2);
    ctx.fill();

    // category label
    ctx.fillStyle = COLOR.cats[c];
    ctx.font = "800 13px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = 0.55;
    ctx.fillText(CAT_NAMES[c], fromX(cx, L), fromY(cy, L) - r - 12);
    ctx.globalAlpha = 1;
  }
}

function drawWordPoint(L, idx, opts = {}) {
  const w = WORDS[idx];
  if (!state.catVisible[w.cat]) return;
  const p = effectivePos(idx);
  const px = fromX(p.x, L);
  const py = fromY(p.y, L);

  const isSelA = state.selA === idx;
  const isSelB = state.selB === idx;
  const isSel = isSelA || isSelB;
  const r = isSel ? 7 : 5;

  // soft halo for selected
  if (isSel) {
    ctx.fillStyle = isSelA ? "rgba(165,127,76,0.30)" : "rgba(199,93,44,0.30)";
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // dot
  ctx.fillStyle = COLOR.cats[w.cat];
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isSel ? COLOR.ink : "rgba(62,44,27,0.55)";
  ctx.lineWidth = isSel ? 2 : 1;
  ctx.stroke();

  // label (under dot)
  ctx.font = isSel ? "800 13px Pretendard, sans-serif" : "600 12px Pretendard, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const text = w.name;
  const tw = ctx.measureText(text).width;
  const lx = px - tw / 2 - 4;
  const ly = py + r + 3;
  ctx.fillStyle = COLOR.surface;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(lx, ly, tw + 8, 16);
  ctx.globalAlpha = 1;
  if (isSel) {
    ctx.strokeStyle = w.cat !== undefined ? COLOR.cats[w.cat] : COLOR.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, tw + 8, 16);
  }
  ctx.fillStyle = COLOR.ink;
  ctx.fillText(text, px, ly + 2);
}

function drawDistanceLine(L) {
  if (state.selA < 0 || state.selB < 0) return;
  const a = effectivePos(state.selA);
  const b = effectivePos(state.selB);
  const ax = fromX(a.x, L), ay = fromY(a.y, L);
  const bx = fromX(b.x, L), by = fromY(b.y, L);

  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);

  // distance label at midpoint
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dist = Math.hypot(a.x - b.x, a.y - b.y);
  const txt = `d = ${dist.toFixed(2)}`;
  ctx.font = "800 12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tw = ctx.measureText(txt).width;
  const padW = 7, padH = 4;
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(mx - tw / 2 - padW, my - 9 - padH, tw + padW * 2, 18 + padH * 2);
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx - tw / 2 - padW, my - 9 - padH, tw + padW * 2, 18 + padH * 2);
  ctx.fillStyle = COLOR.accent;
  ctx.fillText(txt, mx, my);
}

function drawCosineWedge(L) {
  // for distance mode: show the angle from origin between two selected vectors
  if (state.selA < 0 || state.selB < 0) return;
  const a = effectivePos(state.selA);
  const b = effectivePos(state.selB);
  const ox = fromX(0, L), oy = fromY(0, L);
  const ax = fromX(a.x, L), ay = fromY(a.y, L);
  const bx = fromX(b.x, L), by = fromY(b.y, L);

  ctx.strokeStyle = "rgba(107,126,78,0.55)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(ox, oy); ctx.lineTo(ax, ay);
  ctx.moveTo(ox, oy); ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawOpResult(L) {
  if (!state.opResult) return;
  const { x, y, label } = state.opResult;
  const ox = fromX(0, L), oy = fromY(0, L);
  const px = fromX(x, L), py = fromY(y, L);

  // dashed arrow from origin to op result
  ctx.strokeStyle = COLOR.success;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);

  // arrow head
  const dx = px - ox, dy = py - oy;
  const len = Math.hypot(dx, dy);
  if (len > 8) {
    const ux = dx / len, uy = dy / len;
    const headSize = 12;
    const wnx = -uy, wny = ux;
    ctx.fillStyle = COLOR.success;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - ux * headSize + wnx * headSize * 0.5, py - uy * headSize + wny * headSize * 0.5);
    ctx.lineTo(px - ux * headSize - wnx * headSize * 0.5, py - uy * headSize - wny * headSize * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  // dot at result + label
  ctx.fillStyle = COLOR.success;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = "800 13px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const tw = ctx.measureText(label).width;
  const padW = 6, padH = 3;
  const ly = py + 12;
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(px - tw / 2 - padW, ly, tw + padW * 2, 18 + padH * 2);
  ctx.strokeStyle = COLOR.success;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px - tw / 2 - padW, ly, tw + padW * 2, 18 + padH * 2);
  ctx.fillStyle = COLOR.success;
  ctx.fillText(label, px, ly + padH + 1);

  // find k-NN (k=3) words to result
  const cand = [];
  for (let i = 0; i < WORDS.length; i++) {
    if (state.opResult.fromIdx && state.opResult.fromIdx.indexOf(i) >= 0) continue;
    const p = effectivePos(i);
    const d = Math.hypot(p.x - x, p.y - y);
    cand.push({ i, d });
  }
  cand.sort((a, b) => a.d - b.d);
  const knn = cand.slice(0, 3);
  // 첫 번째 = 가장 가까움 (강조), 나머지 두 개 = 보조
  for (let r = 0; r < knn.length; r++) {
    const it = knn[r];
    const np = effectivePos(it.i);
    const npx = fromX(np.x, L), npy = fromY(np.y, L);
    const alpha = r === 0 ? 0.8 : 0.4;
    ctx.strokeStyle = `rgba(107,126,78,${alpha})`;
    ctx.lineWidth = r === 0 ? 1.8 : 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(npx, npy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // k-NN 라벨 박스 (px+14, py-22 시작, 위로 쌓기)
  ctx.font = "700 11px Pretendard, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const labelLines = knn.map((it, r) => `${r === 0 ? "≈" : `${r + 1}.`} ${WORDS[it.i].name} (d=${it.d.toFixed(2)})`);
  let lblY = py - 32;
  for (let r = 0; r < labelLines.length; r++) {
    const txt = labelLines[r];
    const tw2 = ctx.measureText(txt).width;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(px + 12, lblY - 8, tw2 + 8, 16);
    ctx.fillStyle = r === 0 ? COLOR.success : COLOR.ink;
    ctx.fillText(txt, px + 16, lblY);
    lblY += 16;
  }
}

// =================================================================
// math helpers
// =================================================================

function euclid(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function cosine(a, b) {
  const na = Math.hypot(a.x, a.y);
  const nb = Math.hypot(b.x, b.y);
  if (na < 1e-9 || nb < 1e-9) return 0;
  return (a.x * b.x + a.y * b.y) / (na * nb);
}

function fmt(n, d = 2) {
  if (Math.abs(n - Math.round(n)) < 0.005) return Math.round(n).toFixed(d).replace(/\.0+$/, ".00");
  return n.toFixed(d);
}

// =================================================================
// KaTeX
// =================================================================

let katexReady = false;
function K(tex, displayMode = false) {
  if (!katexReady || typeof window.katex === "undefined") return tex;
  try {
    return window.katex.renderToString(tex, { throwOnError: false, displayMode });
  } catch (_) {
    return tex;
  }
}

function renderFormulas() {
  // KaTeX 5+:
  // 1. 임베딩 일반식
  const embed = `v \\in \\mathbb{R}^{n}\\;\\;(\\text{여기선 } n=2)`;
  // 2. 유클리드 거리
  const dist = `d(\\mathbf{a},\\mathbf{b}) = \\sqrt{(x_1-x_2)^2 + (y_1-y_2)^2}`;
  // 3. 코사인 유사도
  const cos = `\\cos\\theta = \\dfrac{\\mathbf{a}\\cdot\\mathbf{b}}{|\\mathbf{a}|\\,|\\mathbf{b}|}`;
  // 4. 벡터 합/차
  const sum = `\\mathbf{a} + \\mathbf{b} = (x_1+x_2,\\, y_1+y_2)`;
  // 5. 평균 단어 벡터
  const mean = `\\overline{\\mathbf{v}} = \\dfrac{1}{k}\\sum_{i=1}^{k}\\mathbf{v}_i`;

  // 동적: 현재 두 선택의 거리·코사인
  let curRow = "";
  if (state.selA >= 0 && state.selB >= 0) {
    const a = effectivePos(state.selA);
    const b = effectivePos(state.selB);
    const d = euclid(a, b);
    const c = cosine(a, b);
    const wA = WORDS[state.selA], wB = WORDS[state.selB];
    curRow = `<div class="row-eq" style="margin-top:6px"><span class="eq-tag">현재</span>${K(`d(\\text{${wA.name}},\\text{${wB.name}}) = ${fmt(d)}, \\;\\; \\cos\\theta = ${fmt(c, 3)}`)}</div>`;
  }

  formulaBlock.innerHTML =
    `<div class="row-eq"><span class="eq-tag">임베딩</span>${K(embed)}</div>` +
    `<div class="row-eq"><span class="eq-tag">거리</span>${K(dist)}</div>` +
    `<div class="row-eq"><span class="eq-tag">코사인</span>${K(cos)}</div>` +
    `<div class="row-eq"><span class="eq-tag">벡터합</span>${K(sum)}</div>` +
    `<div class="row-eq"><span class="eq-tag">평균</span>${K(mean)}</div>` +
    curRow;
}

function renderOpFormula() {
  if (!state.opResult) {
    opFormula.innerHTML = `<span class="small-note">두 단어를 먼저 클릭하세요.</span>`;
    return;
  }
  const { op, fromIdx, x, y } = state.opResult;
  const wA = WORDS[fromIdx[0]];
  const wB = WORDS[fromIdx[1]];
  const opSym = op === "add" ? "+" : "-";
  const tex = `\\vec{v}_{\\text{${wA.name}}} ${opSym} \\vec{v}_{\\text{${wB.name}}} = (${fmt(x)},\\, ${fmt(y)})`;
  opFormula.innerHTML = `<div>${K(tex)}</div>`;
}

// =================================================================
// main render
// =================================================================

let dirty = true;
function markDirty() { dirty = true; }

function render() {
  fitCanvas();
  const L = getLayout();
  clearBg(L);
  drawGrid(L);

  // cluster fills first
  drawClusterHulls(L);

  // mode-specific overlay (between fills and points)
  if (state.mode === 1) {
    drawDistanceLine(L);
    drawCosineWedge(L);
  } else if (state.mode === 2) {
    drawOpResult(L);
  }

  // points (skip later when drawing selected on top)
  for (let i = 0; i < WORDS.length; i++) {
    if (i === state.selA || i === state.selB) continue;
    drawWordPoint(L, i);
  }
  // selected on top
  if (state.selA >= 0) drawWordPoint(L, state.selA);
  if (state.selB >= 0) drawWordPoint(L, state.selB);
}

function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// =================================================================
// status / controls sync
// =================================================================

function syncStatus() {
  if (state.selA >= 0) {
    const w = WORDS[state.selA];
    const p = effectivePos(state.selA);
    statSelA.textContent = `${w.name} (${fmt(p.x)}, ${fmt(p.y)})`;
  } else {
    statSelA.textContent = "—";
  }
  if (state.selB >= 0) {
    const w = WORDS[state.selB];
    const p = effectivePos(state.selB);
    statSelB.textContent = `${w.name} (${fmt(p.x)}, ${fmt(p.y)})`;
  } else {
    statSelB.textContent = "—";
  }

  if (state.selA >= 0 && state.selB >= 0) {
    const a = effectivePos(state.selA);
    const b = effectivePos(state.selB);
    statDist.textContent = fmt(euclid(a, b));
    statCos.textContent = fmt(cosine(a, b), 3);
  } else {
    statDist.textContent = "—";
    statCos.textContent = "—";
  }

  const visible = WORDS.filter((w) => state.catVisible[w.cat]).length;
  statCount.textContent = `${visible} / ${WORDS.length}`;
}

function syncControls() {
  modeGrid.querySelectorAll(".mode-btn").forEach((btn) => {
    const m = parseInt(btn.dataset.mode, 10);
    btn.classList.toggle("active", m === state.mode);
  });
  modePill.textContent = MODES[state.mode].label;

  catGrid.querySelectorAll(".cat-btn").forEach((btn) => {
    const c = parseInt(btn.dataset.cat, 10);
    btn.classList.toggle("on", state.catVisible[c]);
  });

  noiseSlider.value = String(state.noise);
  noiseVal.textContent = state.noise.toFixed(2);

  const canOp = state.selA >= 0 && state.selB >= 0;
  opAdd.disabled = !canOp;
  opSub.disabled = !canOp;
}

function refreshAll() {
  syncControls();
  syncStatus();
  renderFormulas();
  renderOpFormula();
  markDirty();
  saveState();
}

// =================================================================
// interaction
// =================================================================

function nearestWord(px, py, L) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < WORDS.length; i++) {
    const w = WORDS[i];
    if (!state.catVisible[w.cat]) continue;
    const p = effectivePos(i);
    const d = Math.hypot(fromX(p.x, L) - px, fromY(p.y, L) - py);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 22) return -1;
  return best;
}

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const L = getLayout();
  const idx = nearestWord(px, py, L);
  if (idx < 0) {
    // clicked empty space → clear selection
    state.selA = -1;
    state.selB = -1;
    state.opResult = null;
    refreshAll();
    return;
  }
  // selection logic: rotate (a, b) — if no a, set a; else if no b, set b; else replace b with previous a, set new
  if (state.selA === idx) { state.selA = -1; state.opResult = null; }
  else if (state.selB === idx) { state.selB = -1; state.opResult = null; }
  else if (state.selA < 0) state.selA = idx;
  else if (state.selB < 0) state.selB = idx;
  else { state.selA = state.selB; state.selB = idx; state.opResult = null; }
  refreshAll();
});

modeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  state.mode = parseInt(btn.dataset.mode, 10);
  refreshAll();
});

catGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-btn");
  if (!btn) return;
  const c = parseInt(btn.dataset.cat, 10);
  state.catVisible[c] = !state.catVisible[c];
  // if a selected word's cat was hidden, deselect
  if (state.selA >= 0 && !state.catVisible[WORDS[state.selA].cat]) state.selA = -1;
  if (state.selB >= 0 && !state.catVisible[WORDS[state.selB].cat]) state.selB = -1;
  refreshAll();
});

noiseSlider.addEventListener("input", () => {
  state.noise = parseFloat(noiseSlider.value);
  refreshAll();
});

function computeOp(op) {
  if (state.selA < 0 || state.selB < 0) return;
  const a = effectivePos(state.selA);
  const b = effectivePos(state.selB);
  const x = op === "add" ? a.x + b.x : a.x - b.x;
  const y = op === "add" ? a.y + b.y : a.y - b.y;
  const wA = WORDS[state.selA], wB = WORDS[state.selB];
  const opSym = op === "add" ? "+" : "−";
  state.opResult = {
    x, y,
    label: `${wA.name} ${opSym} ${wB.name}`,
    fromIdx: [state.selA, state.selB],
    op,
  };
  state.mode = 2;
  refreshAll();
}

opAdd.addEventListener("click", () => computeOp("add"));
opSub.addEventListener("click", () => computeOp("sub"));

// t-SNE 안내 툴팁 토글
const tsneTipBtn = document.getElementById("tsneTipBtn");
const tsneTipPanel = document.getElementById("tsneTipPanel");
if (tsneTipBtn && tsneTipPanel) {
  tsneTipBtn.addEventListener("click", () => {
    tsneTipPanel.style.display = tsneTipPanel.style.display === "none" ? "block" : "none";
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#tsneTooltip")) tsneTipPanel.style.display = "none";
  });
}

resetBtn.addEventListener("click", () => {
  Object.assign(state, JSON.parse(JSON.stringify(DEFAULT_STATE)));
  refreshAll();
});

// keyboard
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  let handled = true;
  if (e.shiftKey && e.key >= "1" && e.key <= "5") {
    const c = parseInt(e.key, 10) - 1;
    state.catVisible[c] = !state.catVisible[c];
    if (state.selA >= 0 && !state.catVisible[WORDS[state.selA].cat]) state.selA = -1;
    if (state.selB >= 0 && !state.catVisible[WORDS[state.selB].cat]) state.selB = -1;
  } else if (e.key === "1") state.mode = 0;
  else if (e.key === "2") state.mode = 1;
  else if (e.key === "3") state.mode = 2;
  else if (e.key === "4") state.mode = 3;
  else if (e.key === " ") {
    // toggle noise: 0 → 1.2 → 0
    state.noise = state.noise > 0.01 ? 0 : 1.2;
  } else if (e.key === "r" || e.key === "R") {
    Object.assign(state, JSON.parse(JSON.stringify(DEFAULT_STATE)));
  } else if (e.key === "Escape") {
    state.selA = -1; state.selB = -1; state.opResult = null;
  } else {
    handled = false;
  }
  if (handled) {
    e.preventDefault();
    refreshAll();
  }
});

window.addEventListener("resize", markDirty);

// =================================================================
// storage
// =================================================================

let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await window.tame.storage.set("state", {
        mode: state.mode,
        noise: state.noise,
        catVisible: state.catVisible.slice(),
        selA: state.selA,
        selB: state.selB,
      });
    } catch (_) {}
  }, 220);
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.mode === "number") state.mode = Math.max(0, Math.min(3, s.mode | 0));
      if (typeof s.noise === "number") state.noise = Math.max(0, Math.min(3, s.noise));
      if (Array.isArray(s.catVisible) && s.catVisible.length === 5) {
        state.catVisible = s.catVisible.map((b) => !!b);
      }
      if (typeof s.selA === "number") state.selA = (s.selA >= -1 && s.selA < WORDS.length) ? s.selA : -1;
      if (typeof s.selB === "number") state.selB = (s.selB >= -1 && s.selB < WORDS.length) ? s.selB : -1;
    }
  } catch (_) {}
}

// =================================================================
// boot
// =================================================================

function ensureKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    refreshAll();
    return;
  }
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    if (typeof window.katex !== "undefined") {
      katexReady = true;
      clearInterval(t);
      refreshAll();
    } else if (tries > 80) {
      clearInterval(t);
      refreshAll();
    }
  }, 50);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log.info("activated", { id: window.tame.app.id }); } catch (_) {}
    await loadState();
    ensureKatex();
  });
} else {
  ensureKatex();
}

// initial draw + start rAF loop
syncControls();
syncStatus();
markDirty();
loop();
