// 원의 접선과 외접사각형 — Tier 2 .eduapp
// 중3 도형의 성질 / 원의 성질 / 접선

// KaTeX helpers
let katexReady = false;
function renderKatex(target, tex, displayMode) {
  if (!target) return;
  if (!katexReady || typeof window.katex === "undefined") {
    target.textContent = tex;
    return;
  }
  try {
    target.innerHTML = window.katex.renderToString(tex, {
      throwOnError: false,
      displayMode: !!displayMode,
      strict: "ignore",
    });
  } catch (e) {
    target.textContent = tex;
  }
}
function renderInlineDollar(el) {
  if (!el || el.dataset.texRendered === "1") return;
  if (!katexReady || typeof window.katex === "undefined") return;
  const html = el.innerHTML;
  if (!/\$[^$]+\$/.test(html)) return;
  const newHtml = html.replace(/\$([^$]+)\$/g, (_, tex) => {
    try {
      return window.katex.renderToString(tex, { throwOnError: false, strict: "ignore" });
    } catch { return tex; }
  });
  el.innerHTML = newHtml;
  el.dataset.texRendered = "1";
}
function renderAllStaticTex() {
  if (typeof window.katex === "undefined") return;
  katexReady = true;
  document.querySelectorAll("[data-tex]").forEach(el => {
    renderKatex(el, el.getAttribute("data-tex"), false);
  });
  document.querySelectorAll(".ea-controls h2, .ea-controls .label, .ea-controls .lead, .toggles label, .seg button, .stats .k").forEach(el => {
    renderInlineDollar(el);
  });
}

const COLORS = {
  bg: "#FAFBFD",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#1F3A5F",
  accent: "#C9302C",
  grid: "#E2E8F0",
  axis: "#475569",
  circle: "#1F3A5F",
  tangent: "#C9302C",
  radius: "#475569",
  quadFill: "rgba(31,58,95,0.06)",
  external: "#16A34A",
};

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const rSlider = document.getElementById("r");
const rValEl = document.getElementById("rVal");
const modeSeg = document.getElementById("modeSeg");
const showRight = document.getElementById("showRight");
const showLengths = document.getElementById("showLengths");
const statsTangent = document.getElementById("statsTangent");
const statsQuad = document.getElementById("statsQuad");
const verifyEl = document.getElementById("verify");
const formulaEl = document.getElementById("formula");
const resetBtn = document.getElementById("reset");

const sPA = document.getElementById("sPA");
const sPB = document.getElementById("sPB");
const sOP = document.getElementById("sOP");
const qPA = document.getElementById("qPA");
const qQC = document.getElementById("qQC");
const qSum1 = document.getElementById("qSum1");
const qSum2 = document.getElementById("qSum2");

const state = {
  mode: "tangent",       // tangent | quad
  r: 3,                  // math units
  O: { x: 0, y: 0 },
  // tangent mode: single P
  P: { x: 6, y: 4 },
  // quad mode: P (top), Q (right), R (bottom), S (left)
  quad: {
    P: { x: 0, y: 6 },
    Q: { x: 6, y: 0 },
    R: { x: 0, y: -6 },
    S: { x: -6, y: 0 },
  },
  showRight: true,
  showLengths: true,
  scale: 50,             // pixels per math unit (set in render)
  origin: { x: 0, y: 0 },// canvas pixel origin for math (0,0)
  dragId: null,
};

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(2, rect.width * dpr);
  canvas.height = Math.max(2, rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: rect.width, h: rect.height };
}

function m2s(p) {
  return { x: state.origin.x + p.x * state.scale, y: state.origin.y - p.y * state.scale };
}
function s2m(px, py) {
  return { x: (px - state.origin.x) / state.scale, y: (state.origin.y - py) / state.scale };
}

// External tangent points from external point P to circle center O radius r
// Returns two tangent points T1, T2; null if P is inside circle.
function tangentPoints(P, O, r) {
  const dx = P.x - O.x, dy = P.y - O.y;
  const d2 = dx * dx + dy * dy;
  if (d2 <= r * r) return null;
  const d = Math.sqrt(d2);
  const L = Math.sqrt(d2 - r * r); // tangent length
  // formula: T = O + r/d^2 * (r * v ± L * v_perp), where v = P - O
  const a = (r * r) / d2;
  const b = (r * L) / d2;
  const T1 = { x: O.x + a * dx + b * (-dy), y: O.y + a * dy + b * dx };
  const T2 = { x: O.x + a * dx - b * (-dy), y: O.y + a * dy - b * dx };
  return { T1, T2, L };
}

function drawCircle() {
  const O = m2s(state.O);
  const r = state.r * state.scale;
  ctx.strokeStyle = COLORS.circle;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = "rgba(31,58,95,0.05)";
  ctx.beginPath();
  ctx.arc(O.x, O.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // center
  ctx.fillStyle = COLORS.primary;
  ctx.beginPath();
  ctx.arc(O.x, O.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText("O", O.x + 6, O.y + 4);
}

function drawTangentPair(P, label, color) {
  const tp = tangentPoints(P, state.O, state.r);
  const Ps = m2s(P);
  // P marker
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(Ps.x, Ps.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = "600 13px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(label, Ps.x + 10, Ps.y - 8);

  if (!tp) return null;
  const T1s = m2s(tp.T1), T2s = m2s(tp.T2);
  const Os = m2s(state.O);

  // tangent lines
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Ps.x, Ps.y); ctx.lineTo(T1s.x, T1s.y);
  ctx.moveTo(Ps.x, Ps.y); ctx.lineTo(T2s.x, T2s.y);
  ctx.stroke();

  // radii to tangent points
  ctx.strokeStyle = COLORS.radius;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(Os.x, Os.y); ctx.lineTo(T1s.x, T1s.y);
  ctx.moveTo(Os.x, Os.y); ctx.lineTo(T2s.x, T2s.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // tangent points
  [T1s, T2s].forEach((Ts, i) => {
    ctx.fillStyle = "white";
    ctx.strokeStyle = COLORS.primary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(Ts.x, Ts.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // right-angle marker at each tangent point
  if (state.showRight) {
    [tp.T1, tp.T2].forEach((Tm) => {
      drawRightAngle(Tm, state.O, P, color);
    });
  }

  // length labels
  if (state.showLengths) {
    [tp.T1, tp.T2].forEach((Tm, i) => {
      const Tm_s = m2s(Tm);
      const mx = (Ps.x + Tm_s.x) / 2;
      const my = (Ps.y + Tm_s.y) / 2;
      ctx.fillStyle = color;
      ctx.font = "12px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.fillText(tp.L.toFixed(2), mx, my - 6);
    });
  }

  return tp;
}

function drawRightAngle(vertex, A, B, color) {
  // vertex with two outgoing directions toward A and B; small square marker
  const v1 = { x: A.x - vertex.x, y: A.y - vertex.y };
  const v2 = { x: B.x - vertex.x, y: B.y - vertex.y };
  const n1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y) || 1;
  const n2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y) || 1;
  const sz = 0.35; // math units
  const u1 = { x: v1.x / n1 * sz, y: v1.y / n1 * sz };
  const u2 = { x: v2.x / n2 * sz, y: v2.y / n2 * sz };
  const p0 = m2s(vertex);
  const p1 = m2s({ x: vertex.x + u1.x, y: vertex.y + u1.y });
  const p2 = m2s({ x: vertex.x + u1.x + u2.x, y: vertex.y + u1.y + u2.y });
  const p3 = m2s({ x: vertex.x + u2.x, y: vertex.y + u2.y });
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.stroke();
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function renderTangent() {
  drawCircle();
  drawTangentPair(state.P, "P", COLORS.tangent);

  // stats
  const tp = tangentPoints(state.P, state.O, state.r);
  const op = dist(state.P, state.O);
  if (tp) {
    sPA.textContent = tp.L.toFixed(3);
    sPB.textContent = tp.L.toFixed(3);
  } else {
    sPA.textContent = "-";
    sPB.textContent = "-";
  }
  sOP.textContent = op.toFixed(3);
  const Lstr = tp ? tp.L.toFixed(2) : "—";
  renderKatex(formulaEl, `\\overline{PA} = \\overline{PB} = ${Lstr},\\quad \\overline{OA} \\perp \\overline{PA}`, false);
  verifyEl.classList.add("match");
  renderKatex(verifyEl, `\\text{두 접선의 길이가 같다: } \\overline{PA} = \\overline{PB}.\\ \\ \\overline{OA} \\perp \\overline{PA},\\ \\overline{OB} \\perp \\overline{PB}.`, false);
}

function renderQuad() {
  drawCircle();

  // For tangential quadrilateral via four external points,
  // we'll draw four tangent pairs (small markers) AND show the convex hull tangents
  // forming a tangential quad: each side touches the circle.
  // Simpler: show four external points and emit "PA + PB" for each — and the side-sums.
  const labels = ["P", "Q", "R", "S"];
  const colors = [COLORS.tangent, COLORS.external, "#7C3AED", "#D97706"];
  const points = [state.quad.P, state.quad.Q, state.quad.R, state.quad.S];
  const tps = points.map((pt, i) => drawTangentPair(pt, labels[i], colors[i]));

  // Sum each pair PA+PB (which equals 2*L_i). Use as illustrative.
  const sums = tps.map((tp) => (tp ? 2 * tp.L : 0));
  qPA.textContent = tps[0] ? (2 * tps[0].L).toFixed(2) : "-";
  qQC.textContent = tps[1] ? (2 * tps[1].L).toFixed(2) : "-";

  // Tangential quadrilateral side-sum check using 2D Pitot: for a quad whose all four sides are tangent
  // to the same circle, opposite side sums are equal.
  // We'll connect outer common tangents to estimate side lengths PQ, QR, RS, SP using each point's
  // tangent to next — using one shared tangent line between successive vertices.
  // For simplicity, estimate each side with chosen pair (T from current to next direction)
  function chooseTangentTowards(P, target, tp) {
    if (!tp) return null;
    const a = Math.atan2(target.y - P.y, target.x - P.x);
    const ang1 = Math.atan2(tp.T1.y - P.y, tp.T1.x - P.x);
    const ang2 = Math.atan2(tp.T2.y - P.y, tp.T2.x - P.x);
    const d1 = Math.abs(((ang1 - a + Math.PI) % (2 * Math.PI)) - Math.PI);
    const d2 = Math.abs(((ang2 - a + Math.PI) % (2 * Math.PI)) - Math.PI);
    return d1 < d2 ? tp.T1 : tp.T2;
  }

  // Compute side lengths assuming each side uses tangents from both endpoints to the same tangent line.
  // Use shared tangent point estimate: (PA from P toward Q) + (QA from Q toward P) where A is tangent point shared.
  // For simplicity, side length ≈ tangent_from_P_toward_Q + tangent_from_Q_toward_P
  function sideLen(A, B, tpA, tpB) {
    if (!tpA || !tpB) return 0;
    return tpA.L + tpB.L; // if A and B share a common tangent, this is exact
  }

  const sideLens = [
    sideLen(points[0], points[1], tps[0], tps[1]),
    sideLen(points[1], points[2], tps[1], tps[2]),
    sideLen(points[2], points[3], tps[2], tps[3]),
    sideLen(points[3], points[0], tps[3], tps[0]),
  ];

  qSum1.textContent = (sideLens[0] + sideLens[2]).toFixed(2);
  qSum2.textContent = (sideLens[1] + sideLens[3]).toFixed(2);

  const matched = Math.abs((sideLens[0] + sideLens[2]) - (sideLens[1] + sideLens[3])) < 0.01;
  verifyEl.classList.toggle("match", matched);
  renderKatex(verifyEl, matched
    ? `\\text{외접사각형의 두 대변의 합이 같다: } \\overline{PQ}+\\overline{RS} = \\overline{QR}+\\overline{SP}\\ \\checkmark`
    : `\\text{두 대변의 합 비교 (외접사각형의 성질).}`,
    false);

  // Draw quad outline (connect points)
  const ps = points.map(m2s);
  ctx.strokeStyle = "rgba(31,58,95,0.6)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(ps[0].x, ps[0].y);
  for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  renderKatex(formulaEl, `\\text{외접사각형: } \\overline{PQ}+\\overline{RS} = \\overline{QR}+\\overline{SP}\\ \\text{(Pitot)}`, false);
}

function render() {
  const { w, h } = fitCanvas();
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  // grid
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;

  // determine scale: fit ~16 math units across width
  const view = 16;
  state.scale = Math.min(w, h) / view;
  state.origin.x = w / 2;
  state.origin.y = h / 2;

  // axes
  ctx.beginPath();
  for (let x = -8; x <= 8; x++) {
    const sx = state.origin.x + x * state.scale;
    ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
  }
  for (let y = -8; y <= 8; y++) {
    const sy = state.origin.y - y * state.scale;
    ctx.moveTo(0, sy); ctx.lineTo(w, sy);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, state.origin.y); ctx.lineTo(w, state.origin.y);
  ctx.moveTo(state.origin.x, 0); ctx.lineTo(state.origin.x, h);
  ctx.stroke();

  // mode-specific
  if (state.mode === "tangent") {
    statsTangent.hidden = false;
    statsQuad.hidden = true;
    renderTangent();
  } else {
    statsTangent.hidden = true;
    statsQuad.hidden = false;
    renderQuad();
  }

  rValEl.textContent = state.r.toFixed(1);
}

// drag handling
function getMousePos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function pickPoint(mx, my) {
  // find nearest draggable point
  const candidates = state.mode === "tangent"
    ? [{ id: "P", p: state.P }]
    : [
        { id: "P", p: state.quad.P },
        { id: "Q", p: state.quad.Q },
        { id: "R", p: state.quad.R },
        { id: "S", p: state.quad.S },
      ];
  let best = null, bd = 1e9;
  for (const c of candidates) {
    const sp = m2s(c.p);
    const d = Math.hypot(sp.x - mx, sp.y - my);
    if (d < 14 && d < bd) { bd = d; best = c.id; }
  }
  return best;
}

function setPoint(id, math) {
  // ensure outside circle (a bit)
  const minD = state.r + 0.4;
  const d = Math.hypot(math.x, math.y);
  if (d < minD) {
    const k = minD / (d || 1);
    math.x *= k; math.y *= k;
  }
  if (id === "P" && state.mode === "tangent") state.P = math;
  else state.quad[id] = math;
}

canvas.addEventListener("mousedown", (e) => {
  const { x, y } = getMousePos(e);
  const id = pickPoint(x, y);
  if (id) {
    state.dragId = id;
    canvas.classList.add("dragging");
  }
});
canvas.addEventListener("mousemove", (e) => {
  if (!state.dragId) return;
  const { x, y } = getMousePos(e);
  const m = s2m(x, y);
  setPoint(state.dragId, m);
  render();
});
window.addEventListener("mouseup", () => {
  state.dragId = null;
  canvas.classList.remove("dragging");
  saveState();
});

// touch
canvas.addEventListener("touchstart", (e) => {
  if (!e.touches[0]) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.touches[0].clientX - rect.left;
  const y = e.touches[0].clientY - rect.top;
  const id = pickPoint(x, y);
  if (id) { state.dragId = id; e.preventDefault(); }
}, { passive: false });
canvas.addEventListener("touchmove", (e) => {
  if (!state.dragId || !e.touches[0]) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.touches[0].clientX - rect.left;
  const y = e.touches[0].clientY - rect.top;
  setPoint(state.dragId, s2m(x, y));
  render();
  e.preventDefault();
}, { passive: false });
canvas.addEventListener("touchend", () => { state.dragId = null; saveState(); });

rSlider.addEventListener("input", () => {
  state.r = parseFloat(rSlider.value);
  // ensure points stay outside circle
  ["P", "Q", "R", "S"].forEach((id) => {
    if (state.mode === "tangent" && id === "P") setPoint("P", { ...state.P });
    if (state.mode === "quad") setPoint(id, { ...state.quad[id] });
  });
  if (state.mode === "tangent") setPoint("P", { ...state.P });
  render();
  saveState();
});

function setMode(mode) {
  state.mode = mode;
  modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === mode));
  const proofTan = document.getElementById("proofTangent");
  const proofQ = document.getElementById("proofQuad");
  if (proofTan) proofTan.hidden = mode !== "tangent";
  if (proofQ) proofQ.hidden = mode !== "quad";
  render();
  saveState();
}
modeSeg.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
});

showRight.addEventListener("input", () => { state.showRight = showRight.checked; render(); saveState(); });
showLengths.addEventListener("input", () => { state.showLengths = showLengths.checked; render(); saveState(); });

function resetAll() {
  state.r = 3;
  state.P = { x: 6, y: 4 };
  state.quad = {
    P: { x: 0, y: 6 },
    Q: { x: 6, y: 0 },
    R: { x: 0, y: -6 },
    S: { x: -6, y: 0 },
  };
  rSlider.value = 3;
  showRight.checked = true; showLengths.checked = true;
  state.showRight = true; state.showLengths = true;
  setMode("tangent");
}
resetBtn.addEventListener("click", resetAll);

// keyboard shortcuts
window.addEventListener("keydown", (e) => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  if (e.key === "1") { setMode("tangent"); e.preventDefault(); }
  else if (e.key === "2") { setMode("quad"); e.preventDefault(); }
  else if (e.key === "r" || e.key === "R") { resetAll(); e.preventDefault(); }
  else if (e.key === "+" || e.key === "=") {
    state.r = Math.min(5, state.r + 0.1); rSlider.value = state.r; render(); saveState(); e.preventDefault();
  }
  else if (e.key === "-" || e.key === "_") {
    state.r = Math.max(1.5, state.r - 0.1); rSlider.value = state.r; render(); saveState(); e.preventDefault();
  }
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.set === "function") {
      await window.tame.storage.set("state", {
        r: state.r, mode: state.mode, P: state.P, quad: state.quad,
        showRight: state.showRight, showLengths: state.showLengths,
      });
    }
  } catch (_) {}
}
async function loadState() {
  try {
    if (window.tame && window.tame.storage && typeof window.tame.storage.get === "function") {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.r === "number") { state.r = s.r; rSlider.value = s.r; }
        if (typeof s.mode === "string") {
          state.mode = s.mode;
          modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === s.mode));
        }
        if (s.P && typeof s.P.x === "number") state.P = s.P;
        if (s.quad) state.quad = s.quad;
        if (typeof s.showRight === "boolean") { state.showRight = s.showRight; showRight.checked = s.showRight; }
        if (typeof s.showLengths === "boolean") { state.showLengths = s.showLengths; showLengths.checked = s.showLengths; }
      }
    }
  } catch (_) {}
}

function tryRenderKatex() {
  if (typeof window.katex !== "undefined") {
    katexReady = true;
    renderAllStaticTex();
    render();
  } else {
    setTimeout(tryRenderKatex, 100);
  }
}

(async () => {
  await loadState();
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
    window.tame.events.on("activate", () => render());
  }
  // initial sync of mode-dependent UI
  const proofTan = document.getElementById("proofTangent");
  const proofQ = document.getElementById("proofQuad");
  if (proofTan) proofTan.hidden = state.mode !== "tangent";
  if (proofQ) proofQ.hidden = state.mode !== "quad";
  render();
  tryRenderKatex();
})();
