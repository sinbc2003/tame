// 이항정리 — 파스칼 삼각형 — Tier 1 .eduapp
// 확률과 통계 / 경우의 수 / 이항정리
// (a+b)^n = Σ C(n,k) a^(n-k) b^k

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  cellFill: "#FFFFFF",
  cellBorder: "#94A3B8",
  cellTextNormal: "#1F3A5F",
  cellHL: "#C9302C",
  cellHLText: "#FFFFFF",
  parent: "#2563EB",
  bar: "#1F3A5F",
  barHL: "#C9302C",
  diag: "rgba(31,122,77,0.20)",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const formulaEl = document.getElementById("formula");
const cardTitle = document.getElementById("cardTitle");
const cellInfo = document.getElementById("cellInfo");
const termList = document.getElementById("termList");

const modeSeg = document.getElementById("modeSeg");
const nSlider = document.getElementById("nSlider");
const kSlider = document.getElementById("kSlider");
const nVal = document.getElementById("nVal");
const kVal = document.getElementById("kVal");
const aSlider = document.getElementById("aSlider");
const bSlider = document.getElementById("bSlider");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const aGroup = document.getElementById("aGroup");
const bGroup = document.getElementById("bGroup");
const tParents = document.getElementById("tParents");
const tDiag = document.getElementById("tDiag");
const resetBtn = document.getElementById("reset");
const sNCk = document.getElementById("sNCk");
const sSum = document.getElementById("sSum");
const sTerm = document.getElementById("sTerm");
const sVal = document.getElementById("sVal");

const state = {
  mode: "pascal",      // pascal | bars | numeric
  n: 5,
  k: 2,
  a: 1.0,
  b: 1.0,
  showParents: true,
  showDiag: false,
};

// BigInt-safe binomial
function nCk(n, k) {
  if (k < 0 || k > n) return 0n;
  if (k === 0 || k === n) return 1n;
  let nk = BigInt(n);
  let kk = BigInt(k);
  if (kk > nk - kk) kk = nk - kk;
  let r = 1n;
  for (let i = 0n; i < kk; i++) {
    r = r * (nk - i) / (i + 1n);
  }
  return r;
}

function fmtBig(b) {
  return b.toString();
}

function fmt(x, p = 3) {
  if (!Number.isFinite(x)) return "—";
  if (Math.abs(x) >= 1e6) return x.toExponential(2);
  return Number(x.toFixed(p)).toString();
}

function fitCanvas(c) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(2, rect.width * dpr);
  c.height = Math.max(2, rect.height * dpr);
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

let cellLayout = null; // store positions for click hit-test

function drawPascal(w, h) {
  const N = state.n;
  const rows = N + 1;
  // dynamic cell radius from width
  const usableW = w - 40;
  const usableH = h - 40;
  const maxCellByW = usableW / Math.max(1, rows);
  const maxCellByH = usableH / Math.max(1, rows);
  const cell = Math.max(14, Math.min(40, Math.min(maxCellByW * 0.92, maxCellByH * 0.92)));
  const cy0 = 24;
  const cx0 = w / 2;

  cellLayout = { cell, cy0, cx0, rows };

  // diagonal symmetry highlight — leftmost (k=0) and rightmost (k=r) cells per row
  if (state.showDiag) {
    ctx.fillStyle = COLORS.diag;
    for (let r = 0; r <= N; r++) {
      const y = cy0 + r * cell + cell / 2;
      // leftmost (k=0): center at cx0 - r/2 * cell
      const xLeft = cx0 + (0 - r / 2) * cell;
      ctx.fillRect(xLeft - cell / 2, y - cell / 2, cell, cell);
      // rightmost (k=r): center at cx0 + r/2 * cell  (skip when same as leftmost, i.e. r===0)
      if (r > 0) {
        const xRight = cx0 + (r - r / 2) * cell;
        ctx.fillRect(xRight - cell / 2, y - cell / 2, cell, cell);
      }
    }
  }

  // draw cells
  ctx.font = `${Math.max(9, Math.floor(cell * 0.36))}px D2Coding, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let r = 0; r <= N; r++) {
    for (let k = 0; k <= r; k++) {
      const x = cx0 + (k - r / 2) * cell;
      const y = cy0 + r * cell + cell / 2;
      const isSel = (r === N && k === state.k);
      const isParent = state.showParents && r === N - 1 && (k === state.k - 1 || k === state.k);
      ctx.beginPath();
      ctx.arc(x, y, cell * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? COLORS.cellHL : COLORS.cellFill;
      ctx.fill();
      ctx.strokeStyle = isSel ? COLORS.cellHL : (isParent ? COLORS.parent : COLORS.cellBorder);
      ctx.lineWidth = isSel ? 2.2 : (isParent ? 2.0 : 1.2);
      ctx.stroke();
      const v = nCk(r, k);
      ctx.fillStyle = isSel ? COLORS.cellHLText : COLORS.cellTextNormal;
      let text = fmtBig(v);
      // fit text — simple shrink if too wide
      let fontSize = Math.max(9, Math.floor(cell * 0.36));
      ctx.font = `${fontSize}px D2Coding, monospace`;
      while (ctx.measureText(text).width > cell * 0.78 && fontSize > 7) {
        fontSize -= 1;
        ctx.font = `${fontSize}px D2Coding, monospace`;
      }
      ctx.fillText(text, x, y + 1);
    }
  }
  // arrows from parent cells to selected
  if (state.showParents && state.n >= 1 && state.k >= 0 && state.k <= state.n) {
    const xS = cx0 + (state.k - state.n / 2) * cell;
    const yS = cy0 + state.n * cell + cell / 2;
    const parents = [
      { r: state.n - 1, k: state.k - 1 },
      { r: state.n - 1, k: state.k },
    ].filter((p) => p.k >= 0 && p.k <= p.r);
    parents.forEach((p) => {
      const xP = cx0 + (p.k - p.r / 2) * cell;
      const yP = cy0 + p.r * cell + cell / 2;
      // line just to the rim
      const dx = xS - xP, dy = yS - yP;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const r0 = cell * 0.42;
      ctx.strokeStyle = COLORS.parent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(xP + ux * r0, yP + uy * r0);
      ctx.lineTo(xS - ux * r0, yS - uy * r0);
      ctx.stroke();
      // arrowhead
      const ax = xS - ux * r0, ay = yS - uy * r0;
      const ah = 7;
      const px1 = ax - ux * ah - uy * ah * 0.55;
      const py1 = ay - uy * ah + ux * ah * 0.55;
      const px2 = ax - ux * ah + uy * ah * 0.55;
      const py2 = ay - uy * ah - ux * ah * 0.55;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(px1, py1);
      ctx.lineTo(px2, py2);
      ctx.closePath();
      ctx.fillStyle = COLORS.parent;
      ctx.fill();
    });
    // textual relation under triangle
    ctx.fillStyle = COLORS.parent;
    ctx.font = "600 13px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const yT = cy0 + (state.n + 1) * cell + 6;
    ctx.fillText(`${state.n}C${state.k} = ${state.n - 1}C${Math.max(0, state.k - 1)} + ${state.n - 1}C${state.k}`, cx0, yT);
  }
}

function drawBars(w, h) {
  const N = state.n;
  const padL = 50, padR = 16, padT = 24, padB = 36;
  const gx = padL, gy = padT, gw = w - padL - padR, gh = h - padT - padB;
  // values
  const vals = [];
  for (let k = 0; k <= N; k++) vals.push(Number(nCk(N, k)));
  let yMax = 0;
  for (const v of vals) if (v > yMax) yMax = v;
  if (yMax === 0) yMax = 1;
  // grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = gy + (i / 4) * gh;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
  }
  // y ticks
  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const yv = (1 - i / 4) * yMax;
    ctx.fillText(fmt(yv, 0), gx - 6, gy + (i / 4) * gh);
  }
  // bars
  const slot = gw / Math.max(1, N + 1);
  const barW = slot * 0.72;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let k = 0; k <= N; k++) {
    const x = gx + (k + 0.5) * slot;
    const v = vals[k];
    const bh = (v / yMax) * gh;
    const top = gy + gh - bh;
    ctx.fillStyle = (k === state.k) ? COLORS.barHL : COLORS.bar;
    ctx.fillRect(x - barW / 2, top, barW, bh);
    // label k
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px D2Coding, monospace";
    ctx.fillText(`k=${k}`, x, gy + gh + 4);
    // value
    ctx.fillStyle = (k === state.k) ? COLORS.barHL : COLORS.primary;
    ctx.font = "600 11px D2Coding, monospace";
    ctx.fillText(String(v), x, top - 14);
  }
  // axis label
  ctx.fillStyle = COLORS.axis;
  ctx.font = "600 12px Pretendard, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`(a+b)^${N} 의 각 항 계수`) : `(a+b)^${N} 의 각 항 계수`), gx, gy - 2);
}

function drawNumeric(w, h) {
  const N = state.n;
  const padL = 50, padR = 16, padT = 24, padB = 36;
  const gx = padL, gy = padT, gw = w - padL - padR, gh = h - padT - padB;
  // values: term = C(n,k) * a^(n-k) * b^k
  const vals = [];
  for (let k = 0; k <= N; k++) {
    const c = Number(nCk(N, k));
    const v = c * Math.pow(state.a, N - k) * Math.pow(state.b, k);
    vals.push(v);
  }
  let yMin = 0, yMax = 0;
  for (const v of vals) {
    if (Number.isFinite(v)) {
      if (v < yMin) yMin = v;
      if (v > yMax) yMax = v;
    }
  }
  if (yMin === yMax) { yMin -= 1; yMax += 1; }
  // pad
  const pad = (yMax - yMin) * 0.10;
  yMin -= pad; yMax += pad;

  // grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = gy + (i / 4) * gh;
    ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
  }
  // zero line
  if (0 >= yMin && 0 <= yMax) {
    const y0 = gy + (1 - (0 - yMin) / (yMax - yMin)) * gh;
    ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx + gw, y0); ctx.stroke();
  }
  // y ticks
  ctx.fillStyle = COLORS.muted;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const yv = yMin + (1 - i / 4) * (yMax - yMin);
    ctx.fillText(fmt(yv, 2), gx - 6, gy + (i / 4) * gh);
  }
  // bars
  const slot = gw / Math.max(1, N + 1);
  const barW = slot * 0.72;
  for (let k = 0; k <= N; k++) {
    const x = gx + (k + 0.5) * slot;
    const v = vals[k];
    const yV = gy + (1 - (v - yMin) / (yMax - yMin)) * gh;
    const y0 = gy + (1 - (0 - yMin) / (yMax - yMin)) * gh;
    ctx.fillStyle = (k === state.k) ? COLORS.barHL : COLORS.bar;
    const top = Math.min(yV, y0);
    const hgt = Math.abs(yV - y0);
    ctx.fillRect(x - barW / 2, top, barW, Math.max(1, hgt));
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText(`k=${k}`, x, gy + gh + 4);
    ctx.fillStyle = (k === state.k) ? COLORS.barHL : COLORS.primary;
    ctx.font = "600 11px D2Coding, monospace";
    ctx.textBaseline = "bottom";
    ctx.fillText(fmt(v, 2), x, top - 4);
  }
  // total
  const total = vals.reduce((s, v) => s + v, 0);
  ctx.fillStyle = COLORS.axis;
  ctx.font = "600 12px Pretendard, sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`(${fmt(state.a, 2)} + ${fmt(state.b, 2)})^${N} = ${fmt(total, 4)}`) : `(${fmt(state.a, 2)} + ${fmt(state.b, 2)})^${N} = ${fmt(total, 4)}`), gx, gy - 4);
}

function render() {
  const { w, h } = fitCanvas(canvas);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  // clamp k
  if (state.k > state.n) state.k = state.n;
  if (state.k < 0) state.k = 0;
  kSlider.max = String(state.n);
  kSlider.value = String(state.k);

  if (state.mode === "pascal") {
    cardTitle.textContent = "파스칼 삼각형 — 셀 = ₙCₖ";
    drawPascal(w, h);
    aGroup.style.display = "none"; bGroup.style.display = "none";
  } else if (state.mode === "bars") {
    cardTitle.textContent = "(a+b)ⁿ 전개 — 계수 막대";
    drawBars(w, h);
    aGroup.style.display = "none"; bGroup.style.display = "none";
    cellLayout = null;
  } else {
    cardTitle.textContent = "수치 대입 — 각 항의 실제 값";
    drawNumeric(w, h);
    aGroup.style.display = ""; bGroup.style.display = "";
    cellLayout = null;
  }

  // formula — render with KaTeX
  let formulaTex = `(a+b)^{${state.n}} = `;
  const parts = [];
  for (let k = 0; k <= state.n; k++) {
    const c = nCk(state.n, k);
    const cstr = c === 1n ? "" : c.toString();
    let ap, bp;
    if (state.n - k === 0) ap = "";
    else if (state.n - k === 1) ap = "a";
    else ap = `a^{${state.n - k}}`;
    if (k === 0) bp = "";
    else if (k === 1) bp = "b";
    else bp = `b^{${k}}`;
    let term = (cstr || (ap === "" && bp === "" ? "1" : "")) + ap + bp;
    if (k === state.k) term = `\\htmlClass{hl}{${term}}`;
    parts.push(term);
  }
  formulaTex += parts.join(" + ");
  if (typeof window.katex !== "undefined") {
    try {
      formulaEl.innerHTML = window.katex.renderToString(formulaTex, {
        throwOnError: false,
        strict: "ignore",
        trust: true,
        displayMode: false,
      });
    } catch (e) {
      formulaEl.textContent = formulaTex;
    }
  } else {
    formulaEl.textContent = formulaTex;
  }

  // term list (KaTeX-rendered if available)
  const trows = [];
  for (let k = 0; k <= state.n; k++) {
    const c = nCk(state.n, k);
    const cls = (k === state.k) ? "term hl" : "term";
    const cstr = c.toString();
    const tex = `k=${k}: \\binom{${state.n}}{${k}} = ${cstr},\\quad ${cstr}\\cdot a^{${state.n - k}}\\cdot b^{${k}}`;
    let html;
    if (typeof window.katex !== "undefined") {
      try {
        html = window.katex.renderToString(tex, { throwOnError: false, strict: "ignore" });
      } catch { html = `k=${k}: C(${state.n},${k})=${cstr}, ${cstr}·a^${state.n - k}·b^${k}`; }
    } else {
      html = `k=${k}: C(${state.n},${k})=${cstr}, ${cstr}·a^${state.n - k}·b^${k}`;
    }
    trows.push(`<div class="${cls}">${html}</div>`);
  }
  termList.innerHTML = trows.join("");

  // stats
  const cv = nCk(state.n, state.k);
  sNCk.textContent = cv.toString();
  // sum 2^n (BigInt)
  sSum.textContent = (1n << BigInt(state.n)).toString();
  // current term symbolic
  const ap = state.n - state.k === 0 ? "" : (state.n - state.k === 1 ? "a" : `a^${state.n - state.k}`);
  const bp = state.k === 0 ? "" : (state.k === 1 ? "b" : `b^${state.k}`);
  const cstr = cv === 1n ? "" : cv.toString() + "·";
  sTerm.textContent = `${cstr}${ap}${bp}` || "1";
  if (state.mode === "numeric") {
    const v = Number(cv) * Math.pow(state.a, state.n - state.k) * Math.pow(state.b, state.k);
    sVal.textContent = fmt(v, 4);
  } else {
    sVal.textContent = cv.toString();
  }

  cellInfo.textContent = `선택: ${state.n}C${state.k} = ${cv.toString()}`;

  // labels
  nVal.textContent = String(state.n);
  kVal.textContent = String(state.k);
  aVal.textContent = state.a.toFixed(2);
  bVal.textContent = state.b.toFixed(2);
}

// click on canvas (pascal mode) → set k
canvas.addEventListener("click", (e) => {
  if (state.mode !== "pascal" || !cellLayout) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const { cell, cy0, cx0 } = cellLayout;
  // try to find row
  const row = Math.floor((y - cy0) / cell);
  if (row < 0 || row > state.n) return;
  // for that row, the k position
  const xrow = cx0 - (row * cell) / 2;
  const kf = (x - xrow + cell / 2) / cell - 0.5;
  const k = Math.round(kf);
  if (k < 0 || k > row) return;
  // only allow last row click as k selection (user can choose any cell to set n=row,k=k)
  if (row === state.n) {
    state.k = k;
  } else {
    state.n = row; state.k = k;
    nSlider.value = state.n;
  }
  kSlider.max = state.n;
  kSlider.value = state.k;
  render(); saveState();
});

modeSeg.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    modeSeg.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    state.mode = btn.dataset.mode;
    render(); saveState();
  });
});

nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  if (state.k > state.n) state.k = state.n;
  render(); saveState();
});
kSlider.addEventListener("input", () => {
  state.k = parseInt(kSlider.value, 10);
  render(); saveState();
});
aSlider.addEventListener("input", () => { state.a = parseInt(aSlider.value, 10) / 100; render(); saveState(); });
bSlider.addEventListener("input", () => { state.b = parseInt(bSlider.value, 10) / 100; render(); saveState(); });

tParents.addEventListener("input", () => { state.showParents = tParents.checked; render(); saveState(); });
tDiag.addEventListener("input", () => { state.showDiag = tDiag.checked; render(); saveState(); });

resetBtn.addEventListener("click", () => {
  state.mode = "pascal";
  state.n = 5; state.k = 2;
  state.a = 1.0; state.b = 1.0;
  state.showParents = true; state.showDiag = false;
  modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === "pascal"));
  nSlider.value = 5; kSlider.max = 5; kSlider.value = 2;
  aSlider.value = 100; bSlider.value = 100;
  tParents.checked = true; tDiag.checked = false;
  render(); saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

// keyboard shortcuts: Up/Down for n, Left/Right for k
window.addEventListener("keydown", (e) => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  let handled = false;
  const nMax = parseInt(nSlider.max, 10) || 12;
  const nMin = parseInt(nSlider.min, 10) || 0;
  if (e.key === "ArrowUp") {
    state.n = Math.min(nMax, state.n + 1);
    if (state.k > state.n) state.k = state.n;
    nSlider.value = state.n;
    kSlider.max = state.n;
    kSlider.value = state.k;
    handled = true;
  } else if (e.key === "ArrowDown") {
    state.n = Math.max(nMin, state.n - 1);
    if (state.k > state.n) state.k = state.n;
    nSlider.value = state.n;
    kSlider.max = state.n;
    kSlider.value = state.k;
    handled = true;
  } else if (e.key === "ArrowRight") {
    state.k = Math.min(state.n, state.k + 1);
    kSlider.value = state.k;
    handled = true;
  } else if (e.key === "ArrowLeft") {
    state.k = Math.max(0, state.k - 1);
    kSlider.value = state.k;
    handled = true;
  }
  if (handled) {
    e.preventDefault();
    render();
    saveState();
  }
});

// re-render when KaTeX finishes loading
function tryRenderWhenKatexReady() {
  if (typeof window.katex !== "undefined") {
    render();
  } else {
    setTimeout(tryRenderWhenKatexReady, 100);
  }
}
tryRenderWhenKatexReady();

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", { ...state });
    }
  } catch (_) {}
}
async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        Object.assign(state, s);
        modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === state.mode));
        nSlider.value = state.n;
        kSlider.max = state.n; kSlider.value = state.k;
        aSlider.value = Math.round(state.a * 100);
        bSlider.value = Math.round(state.b * 100);
        tParents.checked = !!state.showParents;
        tDiag.checked = !!state.showDiag;
      }
    }
  } catch (_) {}
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => render());
  }
  render();
})();
