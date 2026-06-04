// 삼수선 정리 — Tier 1 .eduapp
// 자체 구현 등각투영(피치/요)으로 3D → 2D
// 평면 α: z=0 평면. P=(px,py,pz). H=(px,py,0). L: 평면 위, 방향 θ, t는 H의 L에 대한 평행이동(좀 단순화: L은 (cos θ, sin θ, 0) 방향, 점 (t·(-sin θ), t·cos θ, 0)을 지남).
// F = H에서 L에 내린 발.

const state = {
  px: 2, py: 1.5, pz: 3,
  th: 30,
  tt: -1,
  az: 35,
  el: 25,
  showMarker: true,
  showGrid: true,
  step: 0,
  dir: "fwd", // "fwd" | "rev"
  drag: null,
};

const els = {
  px: document.getElementById("px"),
  py: document.getElementById("py"),
  pz: document.getElementById("pz"),
  th: document.getElementById("th"),
  tt: document.getElementById("tt"),
  az: document.getElementById("az"),
  el: document.getElementById("el"),
  pxVal: document.getElementById("pxVal"),
  pyVal: document.getElementById("pyVal"),
  pzVal: document.getElementById("pzVal"),
  thVal: document.getElementById("thVal"),
  ttVal: document.getElementById("ttVal"),
  azVal: document.getElementById("azVal"),
  elVal: document.getElementById("elVal"),
  togMarker: document.getElementById("tog-marker"),
  togGrid: document.getElementById("tog-grid"),
  stepPrev: document.getElementById("step-prev"),
  stepNext: document.getElementById("step-next"),
  stepReset: document.getElementById("step-reset"),
  lenPH: document.getElementById("lenPH"),
  lenHF: document.getElementById("lenHF"),
  lenPF: document.getElementById("lenPF"),
  check: document.getElementById("check"),
  status: document.getElementById("status-info"),
  canvas: document.getElementById("board"),
  proof: document.getElementById("proof"),
  proofRev: document.getElementById("proofRev"),
  dirFwd: document.getElementById("dir-fwd"),
  dirRev: document.getElementById("dir-rev"),
};
const ctx = els.canvas.getContext("2d");

const COLOR = {
  ink: "#3E2C1B",
  muted: "#8B7355",
  border: "#E8DCC4",
  surface: "#FFFCF5",
  PH: "#2E6B9E",
  HF: "#6B7E4E",
  PF: "#C75D2C",
  plane: "rgba(180,160,110,0.32)",
  planeStroke: "#A57F4C",
  L: "#9B3F8E",
  marker: "#C75D2C",
  P: "#C75D2C",
  H: "#2E6B9E",
  F: "#6B7E4E",
};

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const r = els.canvas.getBoundingClientRect();
  els.canvas.width = Math.max(1, Math.floor(r.width * dpr));
  els.canvas.height = Math.max(1, Math.floor(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// 3D -> 2D camera projection (azimuth around z, then elevation)
function makeProj(rect) {
  const az = state.az * Math.PI / 180;
  const el = state.el * Math.PI / 180;
  const cx = rect.width / 2, cy = rect.height / 2;
  const scale = Math.min(rect.width, rect.height) / 12;
  return ([x, y, z]) => {
    // rotate around z by -az
    const x1 = x * Math.cos(-az) - y * Math.sin(-az);
    const y1 = x * Math.sin(-az) + y * Math.cos(-az);
    const z1 = z;
    // rotate around x by -el (so z up tilts toward viewer)
    const y2 = y1 * Math.cos(-el) - z1 * Math.sin(-el);
    const z2 = y1 * Math.sin(-el) + z1 * Math.cos(-el);
    // orthographic: x1, z2
    return [cx + x1 * scale, cy - z2 * scale, y2];
  };
}

function len(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function fmt(n, d=2) {
  return (Math.abs(n) < 1e-12 ? 0 : n).toFixed(d);
}

function geometry() {
  const P = [state.px, state.py, state.pz];
  const H = [state.px, state.py, 0];
  const th = state.th * Math.PI / 180;
  const dir = [Math.cos(th), Math.sin(th), 0];                  // L 방향
  const offset = [-Math.sin(th) * state.tt, Math.cos(th) * state.tt, 0];  // L 위 한 점
  // F = H의 L에 대한 정사영
  const dx = H[0] - offset[0], dy = H[1] - offset[1];
  const proj = dx * dir[0] + dy * dir[1];
  const F = [offset[0] + dir[0] * proj, offset[1] + dir[1] * proj, 0];
  return { P, H, F, dir, offset };
}

function draw() {
  setupCanvas();
  const r = els.canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);

  const proj = makeProj(r);
  const { P, H, F, dir, offset } = geometry();

  // plane α as a polygon (square -5..5)
  const corners3 = [
    [-5, -5, 0], [5, -5, 0], [5, 5, 0], [-5, 5, 0]
  ];
  const corners2 = corners3.map(p => proj(p));
  ctx.fillStyle = COLOR.plane;
  ctx.strokeStyle = COLOR.planeStroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(corners2[0][0], corners2[0][1]);
  for (let i = 1; i < corners2.length; i++) ctx.lineTo(corners2[i][0], corners2[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // grid on plane
  if (state.showGrid) {
    ctx.strokeStyle = "rgba(165,127,76,0.30)";
    ctx.lineWidth = 1;
    for (let i = -5; i <= 5; i++) {
      const a = proj([i, -5, 0]); const b = proj([i, 5, 0]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const c = proj([-5, i, 0]); const d = proj([5, i, 0]);
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    }
  }

  // axes (small)
  ctx.lineWidth = 1.5;
  const O = proj([0, 0, 0]);
  const Ax = proj([1.2, 0, 0]); const Ay = proj([0, 1.2, 0]); const Az = proj([0, 0, 1.2]);
  ctx.strokeStyle = "#A57F4C";
  ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(Ax[0], Ax[1]); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(Ay[0], Ay[1]); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(Az[0], Az[1]); ctx.stroke();

  // line L (extended)
  const L1 = [offset[0] + dir[0] * 6, offset[1] + dir[1] * 6, 0];
  const L2 = [offset[0] - dir[0] * 6, offset[1] - dir[1] * 6, 0];
  const L1p = proj(L1), L2p = proj(L2);
  ctx.strokeStyle = COLOR.L;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(L1p[0], L1p[1]); ctx.lineTo(L2p[0], L2p[1]); ctx.stroke();

  // segments PH, HF, PF — only show "active" steps with full opacity
  const Pp = proj(P), Hp = proj(H), Fp = proj(F);

  function seg(a, b, color, w, dashed=false, fade=1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.setLineDash(dashed ? [6, 4] : []);
    ctx.globalAlpha = fade;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  const s = state.step;
  // PH always visible (faded if pre step 1)
  seg(Pp, Hp, COLOR.PH, 3, false, s >= 1 ? 1 : 0.5);
  // HF after step 2
  seg(Hp, Fp, COLOR.HF, 3, false, s >= 2 ? 1 : 0.45);
  // PF after step 4
  seg(Pp, Fp, COLOR.PF, 3, false, s >= 4 ? 1 : 0.45);

  // right-angle markers
  if (state.showMarker) {
    drawRightAngleMarker(P, H, proj, [F[0] - H[0], F[1] - H[1], 0], COLOR.PH, "PH⊥α");      // PH ⊥ direction in plane
    drawRightAngleMarker(H, F, proj, dir, COLOR.HF, "HF⊥L");
    drawRightAngleMarker(P, F, proj, dir, COLOR.PF, "PF⊥L");
  }

  // points
  function dot(p2, color, label) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p2[0], p2[1], 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFFCF5";
    ctx.beginPath(); ctx.arc(p2[0], p2[1], 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOR.ink;
    ctx.font = "bold 13px D2Coding, monospace";
    ctx.fillText(label, p2[0] + 9, p2[1] - 9);
  }
  dot(Pp, COLOR.P, "P");
  dot(Hp, COLOR.H, "H");
  dot(Fp, COLOR.F, "F");

  // compute lengths
  const lPH = len(P, H), lHF = len(H, F), lPF = len(P, F);
  els.lenPH.textContent = fmt(lPH);
  els.lenHF.textContent = fmt(lHF);
  els.lenPF.textContent = fmt(lPF);
  const sumSq = lPH * lPH + lHF * lHF;
  const pfSq = lPF * lPF;
  const ok = Math.abs(sumSq - pfSq) < 1e-3;
  els.check.textContent = `${fmt(sumSq)} = ${fmt(pfSq)} ${ok ? "✓" : "✗"}`;
}

// 직각 표시 마커: 점 a에서 점 b로의 단위 방향 u, 그리고 평면 내 다른 단위 방향 v로 작은 사각형
function drawRightAngleMarker(a, b, proj, otherDir, color, label) {
  // a-b 방향 벡터
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ulen = Math.hypot(u[0], u[1], u[2]);
  if (ulen < 1e-6) return;
  const un = [u[0] / ulen, u[1] / ulen, u[2] / ulen];
  // v는 otherDir와 un이 직교한다고 가정(우리 구성에서 그러함). 안전하게 그람-슈미트.
  let v = [otherDir[0], otherDir[1], otherDir[2]];
  const vlen0 = Math.hypot(v[0], v[1], v[2]);
  if (vlen0 < 1e-6) return;
  const dot = (v[0] * un[0] + v[1] * un[1] + v[2] * un[2]);
  v = [v[0] - un[0] * dot, v[1] - un[1] * dot, v[2] - un[2] * dot];
  const vlen = Math.hypot(v[0], v[1], v[2]);
  if (vlen < 1e-6) return;
  const vn = [v[0] / vlen, v[1] / vlen, v[2] / vlen];
  const sz = 0.32;
  const p0 = a;
  const p1 = [a[0] + un[0] * sz, a[1] + un[1] * sz, a[2] + un[2] * sz];
  const p2 = [p1[0] + vn[0] * sz, p1[1] + vn[1] * sz, p1[2] + vn[2] * sz];
  const p3 = [a[0] + vn[0] * sz, a[1] + vn[1] * sz, a[2] + vn[2] * sz];
  const pts = [p0, p1, p2, p3].map(proj);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.lineTo(pts[3][0], pts[3][1]);
  ctx.closePath();
  ctx.stroke();
}

function rerender() {
  state.px = parseFloat(els.px.value);
  state.py = parseFloat(els.py.value);
  state.pz = parseFloat(els.pz.value);
  state.th = parseFloat(els.th.value);
  state.tt = parseFloat(els.tt.value);
  state.az = parseFloat(els.az.value);
  state.el = parseFloat(els.el.value);
  els.pxVal.textContent = state.px.toFixed(1);
  els.pyVal.textContent = state.py.toFixed(1);
  els.pzVal.textContent = state.pz.toFixed(1);
  els.thVal.textContent = `${state.th}°`;
  els.ttVal.textContent = state.tt.toFixed(1).replace("-", "−");
  els.azVal.textContent = `${state.az}°`;
  els.elVal.textContent = `${state.el}°`;
  // proof step highlight (정/역 모드 분기)
  const activeProof = state.dir === "rev" ? els.proofRev : els.proof;
  const inactiveProof = state.dir === "rev" ? els.proof : els.proofRev;
  if (activeProof) activeProof.style.display = "";
  if (inactiveProof) inactiveProof.style.display = "none";
  if (activeProof) activeProof.querySelectorAll(".step").forEach(d => {
    const i = Number(d.dataset.i);
    d.classList.toggle("on", i === state.step);
  });
  els.status.textContent = `Step ${state.step} / 5 (${state.dir === "rev" ? "역방향" : "정방향"})`;
  draw();
}

["input", "change"].forEach(ev => {
  els.px.addEventListener(ev, rerender);
  els.py.addEventListener(ev, rerender);
  els.pz.addEventListener(ev, rerender);
  els.th.addEventListener(ev, rerender);
  els.tt.addEventListener(ev, rerender);
  els.az.addEventListener(ev, rerender);
  els.el.addEventListener(ev, rerender);
});
els.togMarker.addEventListener("click", () => {
  state.showMarker = !state.showMarker;
  els.togMarker.classList.toggle("active", state.showMarker);
  rerender();
});
els.togGrid.addEventListener("click", () => {
  state.showGrid = !state.showGrid;
  els.togGrid.classList.toggle("active", state.showGrid);
  rerender();
});
els.stepPrev.addEventListener("click", () => { state.step = Math.max(0, state.step - 1); rerender(); });
els.stepNext.addEventListener("click", () => { state.step = Math.min(5, state.step + 1); rerender(); });
els.stepReset.addEventListener("click", () => { state.step = 0; rerender(); });
if (els.dirFwd && els.dirRev) {
  els.dirFwd.addEventListener("click", () => {
    state.dir = "fwd"; state.step = 0;
    els.dirFwd.classList.add("active");
    els.dirRev.classList.remove("active");
    rerender();
  });
  els.dirRev.addEventListener("click", () => {
    state.dir = "rev"; state.step = 0;
    els.dirRev.classList.add("active");
    els.dirFwd.classList.remove("active");
    rerender();
  });
}

// drag rotation
els.canvas.addEventListener("mousedown", e => {
  state.drag = { x: e.clientX, y: e.clientY, az: state.az, el: state.el };
});
window.addEventListener("mousemove", e => {
  if (!state.drag) return;
  const dx = e.clientX - state.drag.x;
  const dy = e.clientY - state.drag.y;
  state.az = Math.max(-180, Math.min(180, state.drag.az + dx * 0.4));
  state.el = Math.max(5, Math.min(80, state.drag.el - dy * 0.3));
  els.az.value = state.az;
  els.el.value = state.el;
  rerender();
});
window.addEventListener("mouseup", () => { state.drag = null; });
els.canvas.addEventListener("touchstart", e => {
  const t = e.touches[0];
  state.drag = { x: t.clientX, y: t.clientY, az: state.az, el: state.el };
}, { passive: true });
window.addEventListener("touchmove", e => {
  if (!state.drag) return;
  const t = e.touches[0];
  const dx = t.clientX - state.drag.x;
  const dy = t.clientY - state.drag.y;
  state.az = Math.max(-180, Math.min(180, state.drag.az + dx * 0.4));
  state.el = Math.max(5, Math.min(80, state.drag.el - dy * 0.3));
  els.az.value = state.az; els.el.value = state.el;
  rerender();
}, { passive: true });
window.addEventListener("touchend", () => { state.drag = null; });
window.addEventListener("touchcancel", () => { state.drag = null; });

window.addEventListener("resize", rerender);
const ro = new ResizeObserver(rerender); ro.observe(els.canvas);
rerender();
