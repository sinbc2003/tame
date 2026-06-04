// 확률의 덧셈정리 — Tier 2 .eduapp
// 격자 표본공간 + 두 사건 bitmask + 영역 드래그

const state = {
  N: 10,            // grid side
  mode: "A",        // "A" | "B"
  A: new Uint8Array(100),
  B: new Uint8Array(100),
  drag: null,       // { x0, y0, x1, y1, target, baseline:Set }
  labelA: "",       // 사용자 정의 사건 이름
  labelB: "",
};

const els = {
  canvas: document.getElementById("board"),
  modeA: document.getElementById("mode-A"),
  modeB: document.getElementById("mode-B"),
  pa: document.getElementById("pa"),
  pb: document.getElementById("pb"),
  pab: document.getElementById("pab"),
  pu: document.getElementById("pu"),
  pac: document.getElementById("pac"),
  formulaLine: document.getElementById("formulaLine"),
  omega: document.getElementById("omega"),
  status: document.getElementById("status-info"),
  clearA: document.getElementById("clear-A"),
  clearB: document.getElementById("clear-B"),
  clearAll: document.getElementById("clear-all"),
  labelA: document.getElementById("labelA"),
  labelB: document.getElementById("labelB"),
};
const ctx = els.canvas.getContext("2d");

const COLOR = {
  surface: "#FFFCF5",
  border: "#E8DCC4",
  ink: "#3E2C1B",
  muted: "#8B7355",
  evA: "#2E6B9E",
  evB: "#C75D2C",
  evAB: "#9B3F8E",
  evABFill: "rgba(155,63,142,0.55)",
  evAFill: "rgba(46,107,158,0.45)",
  evBFill: "rgba(199,93,44,0.45)",
};

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const r = els.canvas.getBoundingClientRect();
  els.canvas.width = Math.max(1, Math.floor(r.width * dpr));
  els.canvas.height = Math.max(1, Math.floor(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function gridGeom() {
  const r = els.canvas.getBoundingClientRect();
  const N = state.N;
  const pad = 16;
  const margin = (N === 6) ? 22 : 14;
  const sz = Math.min(r.width, r.height) - pad * 2 - margin;
  const cell = sz / N;
  const ox = (r.width - cell * N) / 2;
  const oy = (r.height - cell * N) / 2;
  return { cell, ox, oy, N, w: r.width, h: r.height, margin };
}

function cellAt(px, py) {
  const g = gridGeom();
  const cx = Math.floor((px - g.ox) / g.cell);
  const cy = Math.floor((py - g.oy) / g.cell);
  if (cx < 0 || cx >= g.N || cy < 0 || cy >= g.N) return null;
  return { cx, cy, idx: cy * g.N + cx };
}

function fmt(n, d=2) {
  return (Math.abs(n) < 1e-12 ? 0 : n).toFixed(d);
}

function draw() {
  setupCanvas();
  const g = gridGeom();
  const r = els.canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);

  // axis labels
  ctx.fillStyle = COLOR.muted;
  ctx.font = (state.N === 6 ? "12px" : "10px") + " D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (state.N === 6) {
    // 주사위 모드 — 1..6 명시
    for (let i = 0; i < 6; i++) {
      ctx.fillText(String(i + 1), g.ox + g.cell * (i + 0.5), g.oy - 12);
      ctx.fillText(String(i + 1), g.ox - 12, g.oy + g.cell * (i + 0.5));
    }
  } else if (state.N === 10) {
    // 10x10 — 0..9 (또는 1..10) 눈금. 칸 수가 많으므로 짝수 인덱스만 표시하면 깔끔
    for (let i = 0; i < 10; i++) {
      const lbl = String(i);
      ctx.fillText(lbl, g.ox + g.cell * (i + 0.5), g.oy - 10);
      ctx.fillText(lbl, g.ox - 10, g.oy + g.cell * (i + 0.5));
    }
    // 십 단위 안내
    ctx.font = "9px D2Coding, monospace";
    ctx.fillStyle = COLOR.muted;
    ctx.textAlign = "left";
    ctx.fillText("(행·열 0~9, 100칸)", g.ox, g.oy + g.cell * 10 + 12);
  }

  // cells
  for (let y = 0; y < g.N; y++) {
    for (let x = 0; x < g.N; x++) {
      const i = y * g.N + x;
      const inA = state.A[i] === 1;
      const inB = state.B[i] === 1;
      const xx = g.ox + x * g.cell;
      const yy = g.oy + y * g.cell;
      ctx.fillStyle = COLOR.surface;
      ctx.fillRect(xx, yy, g.cell, g.cell);
      if (inA && inB) ctx.fillStyle = COLOR.evABFill;
      else if (inA) ctx.fillStyle = COLOR.evAFill;
      else if (inB) ctx.fillStyle = COLOR.evBFill;
      else ctx.fillStyle = "transparent";
      if (inA || inB) ctx.fillRect(xx + 1, yy + 1, g.cell - 2, g.cell - 2);
    }
  }
  // grid lines
  ctx.strokeStyle = COLOR.border;
  ctx.lineWidth = 1;
  for (let i = 0; i <= g.N; i++) {
    ctx.beginPath();
    ctx.moveTo(g.ox + i * g.cell, g.oy);
    ctx.lineTo(g.ox + i * g.cell, g.oy + g.cell * g.N);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(g.ox, g.oy + i * g.cell);
    ctx.lineTo(g.ox + g.cell * g.N, g.oy + i * g.cell);
    ctx.stroke();
  }
  // outer thick borders for A and B (just last drag rect preview)
  if (state.drag) {
    const d = state.drag;
    const x0 = Math.min(d.cx0, d.cx1), x1 = Math.max(d.cx0, d.cx1);
    const y0 = Math.min(d.cy0, d.cy1), y1 = Math.max(d.cy0, d.cy1);
    ctx.strokeStyle = (d.target === "A") ? COLOR.evA : COLOR.evB;
    ctx.lineWidth = 3;
    ctx.strokeRect(g.ox + x0 * g.cell, g.oy + y0 * g.cell, (x1 - x0 + 1) * g.cell, (y1 - y0 + 1) * g.cell);
  }
}

function recompute() {
  let na = 0, nb = 0, nab = 0;
  const N2 = state.N * state.N;
  for (let i = 0; i < N2; i++) {
    if (state.A[i]) na++;
    if (state.B[i]) nb++;
    if (state.A[i] && state.B[i]) nab++;
  }
  const omega = N2;
  const pA = na / omega, pB = nb / omega, pAB = nab / omega;
  const pU = pA + pB - pAB;
  const pAc = 1 - pA;
  els.omega.textContent = String(omega);
  els.pa.textContent = `${na}/${omega} = ${fmt(pA)}`;
  els.pb.textContent = `${nb}/${omega} = ${fmt(pB)}`;
  els.pab.textContent = `${nab}/${omega} = ${fmt(pAB)}`;
  els.pu.textContent = `${na + nb - nab}/${omega} = ${fmt(pU)}`;
  els.pac.textContent = `${omega - na}/${omega} = ${fmt(pAc)}`;
  els.formulaLine.textContent = `P(A∪B) = P(A) + P(B) − P(A∩B)  ⇒  ${fmt(pU)} = ${fmt(pA)} + ${fmt(pB)} − ${fmt(pAB)}`;
}

function rerender() {
  draw();
  recompute();
}

function setMode(m) {
  state.mode = m;
  state.tick = (state.tick || 0) + 1;
  els.modeA.classList.toggle("active", m === "A");
  els.modeB.classList.toggle("active", m === "B");
  if (typeof updateStatusLine === "function") updateStatusLine();
  else els.status.textContent = (m === "A") ? "사건 A 영역 드래그" : "사건 B 영역 드래그";
  rerender();
}

function clearArr(name) {
  if (name === "A" || name === "all") state.A.fill(0);
  if (name === "B" || name === "all") state.B.fill(0);
  rerender();
}

function setGrid(N) {
  state.N = N;
  state.A = new Uint8Array(N * N);
  state.B = new Uint8Array(N * N);
  document.querySelectorAll("[data-grid]").forEach(b => b.classList.toggle("active", Number(b.dataset.grid) === N));
  rerender();
}

function applyPreset(p) {
  const N = state.N;
  state.A.fill(0); state.B.fill(0);
  if (p === "overlap") {
    setGrid(10);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      const i = y * 10 + x;
      if (x >= 1 && x <= 6 && y >= 1 && y <= 6) state.A[i] = 1;
      if (x >= 4 && x <= 8 && y >= 3 && y <= 8) state.B[i] = 1;
    }
  } else if (p === "disjoint") {
    setGrid(10);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      const i = y * 10 + x;
      if (x >= 0 && x <= 3 && y >= 0 && y <= 4) state.A[i] = 1;
      if (x >= 5 && x <= 9 && y >= 5 && y <= 9) state.B[i] = 1;
    }
  } else if (p === "contain") {
    setGrid(10);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
      const i = y * 10 + x;
      if (x >= 3 && x <= 5 && y >= 3 && y <= 5) state.A[i] = 1;
      if (x >= 1 && x <= 7 && y >= 1 && y <= 7) state.B[i] = 1;
    }
  } else if (p === "dice-sum7") {
    setGrid(6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const i = y * 6 + x;
      // A: 첫 번째 주사위가 짝수 (행=주사위1)
      if ((y + 1) % 2 === 0) state.A[i] = 1;
      // B: 합 = 7
      if ((x + 1) + (y + 1) === 7) state.B[i] = 1;
    }
  } else if (p === "dice-prod10") {
    setGrid(6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const i = y * 6 + x;
      // A: 곱 ≤ 10
      if ((x + 1) * (y + 1) <= 10) state.A[i] = 1;
      // B: 적어도 하나는 5 이상
      if ((x + 1) >= 5 || (y + 1) >= 5) state.B[i] = 1;
    }
  }
  rerender();
}

// drag handlers
let dragging = false;

function onPointerDown(e) {
  const rect = els.canvas.getBoundingClientRect();
  const px = (e.clientX ?? e.touches?.[0].clientX) - rect.left;
  const py = (e.clientY ?? e.touches?.[0].clientY) - rect.top;
  const c = cellAt(px, py);
  if (!c) return;
  dragging = true;
  state.drag = {
    cx0: c.cx, cy0: c.cy, cx1: c.cx, cy1: c.cy,
    target: state.mode,
    baselineA: new Uint8Array(state.A),
    baselineB: new Uint8Array(state.B),
  };
  applyDragRect();
  rerender();
  e.preventDefault();
}
function onPointerMove(e) {
  if (!dragging || !state.drag) return;
  const rect = els.canvas.getBoundingClientRect();
  const px = (e.clientX ?? e.touches?.[0].clientX) - rect.left;
  const py = (e.clientY ?? e.touches?.[0].clientY) - rect.top;
  const c = cellAt(px, py);
  if (!c) return;
  state.drag.cx1 = c.cx;
  state.drag.cy1 = c.cy;
  applyDragRect();
  rerender();
}
function onPointerUp() {
  dragging = false;
  state.drag = null;
  rerender();
}
function applyDragRect() {
  const d = state.drag; if (!d) return;
  const arr = d.target === "A" ? state.A : state.B;
  const baseline = d.target === "A" ? d.baselineA : d.baselineB;
  arr.set(baseline);
  const x0 = Math.min(d.cx0, d.cx1), x1 = Math.max(d.cx0, d.cx1);
  const y0 = Math.min(d.cy0, d.cy1), y1 = Math.max(d.cy0, d.cy1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * state.N + x;
    arr[i] = arr[i] ? 0 : 1; // toggle on top of baseline
  }
}

// hookup
els.canvas.addEventListener("mousedown", onPointerDown);
window.addEventListener("mousemove", onPointerMove);
window.addEventListener("mouseup", onPointerUp);
els.canvas.addEventListener("touchstart", onPointerDown, { passive: false });
window.addEventListener("touchmove", onPointerMove, { passive: false });
window.addEventListener("touchend", onPointerUp);

els.modeA.addEventListener("click", () => setMode("A"));
els.modeB.addEventListener("click", () => setMode("B"));
els.clearA.addEventListener("click", () => clearArr("A"));
els.clearB.addEventListener("click", () => clearArr("B"));
els.clearAll.addEventListener("click", () => clearArr("all"));

if (els.labelA) {
  els.labelA.addEventListener("input", () => {
    state.labelA = els.labelA.value.slice(0, 32);
    updateStatusLine();
  });
}
if (els.labelB) {
  els.labelB.addEventListener("input", () => {
    state.labelB = els.labelB.value.slice(0, 32);
    updateStatusLine();
  });
}

function updateStatusLine() {
  const aTxt = state.labelA ? `A = "${state.labelA}"` : "사건 A";
  const bTxt = state.labelB ? `B = "${state.labelB}"` : "사건 B";
  els.status.textContent = (state.mode === "A" ? aTxt + " 영역 드래그" : bTxt + " 영역 드래그") +
    (state.labelA || state.labelB ? `  ·  ${aTxt} / ${bTxt}` : "");
}

document.querySelectorAll("[data-grid]").forEach(b => {
  b.addEventListener("click", () => setGrid(Number(b.dataset.grid)));
});
document.querySelectorAll("[data-preset]").forEach(b => {
  b.addEventListener("click", () => applyPreset(b.dataset.preset));
});

window.addEventListener("resize", rerender);
const ro = new ResizeObserver(rerender); ro.observe(els.canvas);

// 초기 시드: 빈 격자 대신 '절반 겹침' 프리셋으로 출발 — 학생이 즉시 시각 인식
applyPreset("overlap");

// 추가 재렌더 보장 (layout 안정화)
setTimeout(rerender, 80);
setTimeout(rerender, 280);
setTimeout(rerender, 700);
