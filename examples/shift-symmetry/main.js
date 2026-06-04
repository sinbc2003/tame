// 평행이동·대칭이동 — Tier 2 (manifest와 일치)
// 좌표평면 캔버스, 도형 4종, 평행이동 (p,q), 대칭 4종 토글, 변환 순서 토글

const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");
const formulaText = document.getElementById("formula-text");
const statusInfo = document.getElementById("status-info");

let dpr = window.devicePixelRatio || 1;
let W = 0, H = 0;
let p = 0, q = 0;
let shape = "star";
let sym = "none";
let order = "shift-first"; // "shift-first" | "sym-first"

function resize() {
  const r = cv.getBoundingClientRect();
  W = r.width; H = r.height;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}
const ro = new ResizeObserver(resize);
ro.observe(cv);

document.getElementById("p").addEventListener("input", (e) => {
  p = parseFloat(e.target.value); document.getElementById("p-val").textContent = p.toFixed(1); draw();
});
document.getElementById("q").addEventListener("input", (e) => {
  q = parseFloat(e.target.value); document.getElementById("q-val").textContent = q.toFixed(1); draw();
});
document.querySelectorAll('input[name="shape"]').forEach((r) => {
  r.addEventListener("change", () => { shape = r.value; draw(); });
});
document.querySelectorAll('input[name="sym"]').forEach((r) => {
  r.addEventListener("change", () => { sym = r.value; draw(); });
});
document.querySelectorAll('input[name="order"]').forEach((r) => {
  r.addEventListener("change", () => { order = r.value; draw(); });
});
// 예시 보기: 도형·대칭·이동을 순환하며 변환 학습 시각화
let __exampleIdx = 0;
const __examples = [
  { shape: "star", p: 2, q: 1, sym: "none" },
  { shape: "tri", p: -1, q: 2, sym: "x" },
  { shape: "parab", p: 1, q: -1, sym: "y" },
  { shape: "point", p: 0, q: 0, sym: "o" },
  { shape: "tri", p: 1, q: 1, sym: "yx" },
];
document.getElementById("example").addEventListener("click", () => {
  const ex = __examples[__exampleIdx % __examples.length];
  __exampleIdx++;
  shape = ex.shape; p = ex.p; q = ex.q; sym = ex.sym;
  document.getElementById("p").value = String(p);
  document.getElementById("q").value = String(q);
  document.getElementById("p-val").textContent = p.toFixed(1);
  document.getElementById("q-val").textContent = q.toFixed(1);
  const shRadio = document.querySelector(`input[name="shape"][value="${shape}"]`);
  if (shRadio) shRadio.checked = true;
  const symRadio = document.querySelector(`input[name="sym"][value="${sym}"]`);
  if (symRadio) symRadio.checked = true;
  draw();
});

document.getElementById("reset").addEventListener("click", () => {
  p = 0; q = 0; shape = "star"; sym = "none";
  document.getElementById("p").value = "0"; document.getElementById("q").value = "0";
  document.getElementById("p-val").textContent = "0.0"; document.getElementById("q-val").textContent = "0.0";
  document.querySelector('input[name="shape"][value="star"]').checked = true;
  document.querySelector('input[name="sym"][value="none"]').checked = true;
  draw();
});

function getShapePoints() {
  if (shape === "star") {
    const pts = [];
    const cx = 1, cy = 1, R = 1.2, r = 0.5;
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI/2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? R : r;
      pts.push([cx + rad*Math.cos(a), cy + rad*Math.sin(a)]);
    }
    return { type: "poly", pts };
  } else if (shape === "tri") {
    return { type: "poly", pts: [[0.5, 0.5], [2.5, 0.5], [1.5, 2.2]] };
  } else if (shape === "parab") {
    const pts = [];
    for (let x = -2.2; x <= 2.2; x += 0.05) pts.push([x, x*x]);
    return { type: "curve", pts };
  } else {
    return { type: "point", pts: [[1, 2]] };
  }
}

function applyTransform(pt) {
  let [x, y] = pt;
  if (order === "shift-first") {
    x += p; y += q;
    if (sym === "x") y = -y;
    else if (sym === "y") x = -x;
    else if (sym === "o") { x = -x; y = -y; }
    else if (sym === "yx") { const t = x; x = y; y = t; }
  } else {
    // sym-first: 대칭 먼저, 그 다음 평행이동
    if (sym === "x") y = -y;
    else if (sym === "y") x = -x;
    else if (sym === "o") { x = -x; y = -y; }
    else if (sym === "yx") { const t = x; x = y; y = t; }
    x += p; y += q;
  }
  return [x, y];
}

function w2s(x, y) {
  const cx = W/2, cy = H/2;
  const sc = Math.min(W, H) / 14; // -7..7 visible
  return [cx + x*sc, cy - y*sc];
}

function drawGrid() {
  ctx.fillStyle = "#EFE7D2";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  const sc = Math.min(W, H) / 14;
  ctx.beginPath();
  for (let i = -7; i <= 7; i++) {
    if (i === 0) continue;
    const [sx, ] = w2s(i, 0);
    ctx.moveTo(sx, 0); ctx.lineTo(sx, H);
    const [, sy] = w2s(0, i);
    ctx.moveTo(0, sy); ctx.lineTo(W, sy);
  }
  ctx.stroke();
  // axes
  ctx.strokeStyle = "#8B7355";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const [, ay] = w2s(0, 0);
  ctx.moveTo(0, ay); ctx.lineTo(W, ay);
  const [ax, ] = w2s(0, 0);
  ctx.moveTo(ax, 0); ctx.lineTo(ax, H);
  ctx.stroke();
  // labels
  ctx.fillStyle = "#8B7355";
  ctx.font = "12px D2Coding, monospace";
  ctx.fillText("x", W - 14, ay - 4);
  ctx.fillText("y", ax + 6, 14);
  ctx.fillText("O", ax + 4, ay + 14);
  // y=x guide if sym == yx
  if (sym === "yx") {
    ctx.strokeStyle = "rgba(212,163,92,0.7)";
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    const [a1x, a1y] = w2s(-7, -7);
    const [a2x, a2y] = w2s(7, 7);
    ctx.moveTo(a1x, a1y); ctx.lineTo(a2x, a2y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShape(pts, type, stroke, fill, lw) {
  ctx.strokeStyle = stroke; ctx.fillStyle = fill; ctx.lineWidth = lw;
  if (type === "point") {
    const [sx, sy] = w2s(pts[0][0], pts[0][1]);
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.font = "12px D2Coding, monospace";
    ctx.fillStyle = stroke;
    ctx.fillText(`(${pts[0][0].toFixed(1)}, ${pts[0][1].toFixed(1)})`, sx + 8, sy - 8);
    return;
  }
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [sx, sy] = w2s(pts[i][0], pts[i][1]);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  if (type === "poly") { ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { ctx.stroke(); }
}

function draw() {
  drawGrid();
  const sh = getShapePoints();
  // original (gray)
  drawShape(sh.pts, sh.type, "rgba(139,115,85,0.85)", "rgba(139,115,85,0.18)", 2);
  // transformed (red)
  const tpts = sh.pts.map(applyTransform);
  drawShape(tpts, sh.type, "#C75D2C", "rgba(199,93,44,0.20)", 2.4);
  // === 학습 보강: 평행이동 벡터를 화살표로 시각화 (p,q != 0일 때) ===
  if (p !== 0 || q !== 0) {
    drawTranslationArrow(sh, [p, q]);
  }
  // === 학습 보강: 대칭축이 활성화된 경우 강조 (이미 grid에서 y=x는 그림. x/y/원점 표식 추가) ===
  drawSymmetryGuide(sym);
  updateFormula();
  // Render status as KaTeX if available
  if (typeof katex !== "undefined") {
    try {
      const moveTex = katex.renderToString(`(x${fmtP(p)},\\, y${fmtP(q)})`, { throwOnError: false });
      statusInfo.innerHTML = `이동: ${moveTex}${sym !== "none" ? "  대칭: " + sym : ""}  순서: ${order === "shift-first" ? "이동→대칭" : "대칭→이동"}`;
    } catch (_) {
      statusInfo.textContent = `이동: (x${fmtP(p)}, y${fmtP(q)})${sym !== "none" ? "  대칭: " + sym : ""}`;
    }
  } else {
    statusInfo.textContent = `이동: (x${fmtP(p)}, y${fmtP(q)})${sym !== "none" ? "  대칭: " + sym : ""}`;
  }
}

// 평행이동 화살표 (도형 중심 → 도형 중심 + (p,q))
function drawTranslationArrow(sh, vec) {
  // 중심: pts 평균
  let cx = 0, cy = 0;
  for (const pt of sh.pts) { cx += pt[0]; cy += pt[1]; }
  cx /= sh.pts.length; cy /= sh.pts.length;
  const [sx, sy] = w2s(cx, cy);
  const [ex, ey] = w2s(cx + vec[0], cy + vec[1]);
  ctx.strokeStyle = "rgba(199,93,44,0.85)";
  ctx.fillStyle = "rgba(199,93,44,0.85)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  // arrow head
  const ang = Math.atan2(ey - sy, ex - sx);
  const ah = 9;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - ah * Math.cos(ang - 0.4), ey - ah * Math.sin(ang - 0.4));
  ctx.lineTo(ex - ah * Math.cos(ang + 0.4), ey - ah * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

// 대칭축 강조 (x축, y축, 원점은 grid가 이미 그리지만, 활성 시 진하게)
function drawSymmetryGuide(s) {
  if (s === "none" || s === "yx") return; // yx는 grid에서 이미 그림
  ctx.save();
  ctx.strokeStyle = "rgba(212,163,92,0.9)";
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  if (s === "x") {
    const [, ay] = w2s(0, 0);
    ctx.moveTo(0, ay); ctx.lineTo(W, ay);
  } else if (s === "y") {
    const [ax, ] = w2s(0, 0);
    ctx.moveTo(ax, 0); ctx.lineTo(ax, H);
  } else if (s === "o") {
    const [ox, oy] = w2s(0, 0);
    ctx.arc(ox, oy, 8, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function fmtP(v) {
  if (v === 0) return "";
  return v > 0 ? `+${v.toFixed(1)}` : `${v.toFixed(1)}`;
}

function updateFormula() {
  // KaTeX-rendered transformation line. Reflects current `order`.
  let fxs, fys;
  if (order === "shift-first") {
    // shift first: (x,y)->(x+p,y+q), then symmetry on those expressions
    let xs = `x${fmtP(p)}`;
    let ys = `y${fmtP(q)}`;
    fxs = xs; fys = ys;
    if (sym === "x") fys = `-(${ys})`;
    else if (sym === "y") fxs = `-(${xs})`;
    else if (sym === "o") { fxs = `-(${xs})`; fys = `-(${ys})`; }
    else if (sym === "yx") { const t = fxs; fxs = ys; fys = xs; } // (xs, ys) -> (ys, xs)
  } else {
    // sym first: (x,y) -> S(x,y), then +p,+q
    let xs = "x", ys = "y";
    if (sym === "x") ys = "-y";
    else if (sym === "y") xs = "-x";
    else if (sym === "o") { xs = "-x"; ys = "-y"; }
    else if (sym === "yx") { xs = "y"; ys = "x"; }
    fxs = `${xs}${fmtP(p)}`;
    fys = `${ys}${fmtP(q)}`;
  }
  // KaTeX render
  if (typeof katex !== "undefined") {
    try {
      const lhs = katex.renderToString("(x, y)", { throwOnError: false });
      const rhs = katex.renderToString(`(${fxs},\\, ${fys})`, { throwOnError: false });
      formulaText.innerHTML = `${lhs} <span class="arrow">→</span> ${rhs}`;
    } catch (_) {
      formulaText.textContent = `(x, y) → (${fxs}, ${fys})`;
    }
  } else {
    formulaText.textContent = `(x, y) → (${fxs}, ${fys})`;
  }
}

resize();

if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') {
  try {
    window.tame.events.on("activate", () => {
      try { window.tame.log && window.tame.log.info && window.tame.log.info("shift-symmetry activated"); } catch (_) {}
    });
  } catch (_) {}
}
