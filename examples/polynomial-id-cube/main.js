// 곱셈공식 — (a+b)³ 정육면체 (Tier 1, custom 3D w/ canvas)
// 외부 라이브러리 없이 기본 캔버스 + 정육면체 직접 투영(orbit-style 회전).

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const aSlider = document.getElementById("a");
const bSlider = document.getElementById("b");
const cSlider = document.getElementById("c");
const explodeSlider = document.getElementById("explode");
const aVal = document.getElementById("aVal");
const bVal = document.getElementById("bVal");
const cVal = document.getElementById("cVal");
const explodeVal = document.getElementById("explodeVal");
const formulaEl = document.getElementById("formula");
const summary = document.getElementById("summary");
const toggleExplodeBtn = document.getElementById("toggleExplode");
const resetBtn = document.getElementById("reset");
const autoRotate = document.getElementById("autoRotate");
const showLabels = document.getElementById("showLabels");
const mode3dBtn = document.getElementById("mode3d");
const mode2dBtn = document.getElementById("mode2d");
const cGroup = document.getElementById("cGroup");
const toggles3d = document.getElementById("toggles3d");
const legend3d = document.getElementById("legend3d");
const legend2d = document.getElementById("legend2d");

const COLORS = {
  a3: "#1F3A5F",
  a2b: "#C9302C",
  ab2: "#16A34A",
  b3: "#F97316",
};
const COLORS_2D = {
  sq: "#1F3A5F",
  ab: "#C9302C",
  bc: "#16A34A",
  ca: "#F97316",
};

let mode = "3d";
let yaw = 0.6, pitch = -0.45;
let dragging = false;
let lastX = 0, lastY = 0;
let lastT = 0;

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function format(n, d) {
  d = d == null ? 2 : d;
  return Number(n).toFixed(d).replace(/\.?0+$/, "");
}

// ----- 3D math -----
function project(p, w, h, scale) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = p[0] * cy + p[2] * sy;
  const z1 = -p[0] * sy + p[2] * cy;
  const y1 = p[1] * cp - z1 * sp;
  const z2 = p[1] * sp + z1 * cp;
  const dist = 12;
  const persp = dist / (dist + z2);
  return {
    x: w / 2 + x1 * scale * persp,
    y: h / 2 - y1 * scale * persp,
    z: z2,
  };
}

function makeBox(ox, oy, oz, dx, dy, dz, color, label) {
  const verts = [
    [ox,      oy,      oz     ],
    [ox + dx, oy,      oz     ],
    [ox + dx, oy + dy, oz     ],
    [ox,      oy + dy, oz     ],
    [ox,      oy,      oz + dz],
    [ox + dx, oy,      oz + dz],
    [ox + dx, oy + dy, oz + dz],
    [ox,      oy + dy, oz + dz],
  ];
  const faces = [
    [0,1,2,3], [4,5,6,7],
    [0,1,5,4], [2,3,7,6],
    [1,2,6,5], [0,3,7,4],
  ];
  return { verts, faces, color, label, center: [ox + dx/2, oy + dy/2, oz + dz/2] };
}

function drawBoxes(boxes, w, h, scale) {
  // sort faces back-to-front
  const triList = [];
  for (const box of boxes) {
    const projected = box.verts.map(v => project(v, w, h, scale));
    for (const f of box.faces) {
      const cz = (projected[f[0]].z + projected[f[1]].z + projected[f[2]].z + projected[f[3]].z) / 4;
      // backface cull via cross product on projected polygon
      const ax = projected[f[1]].x - projected[f[0]].x;
      const ay = projected[f[1]].y - projected[f[0]].y;
      const bx = projected[f[2]].x - projected[f[0]].x;
      const by = projected[f[2]].y - projected[f[0]].y;
      const cross = ax * by - ay * bx;
      triList.push({
        z: cz,
        pts: f.map(i => projected[i]),
        color: box.color,
        front: cross < 0,
        box,
      });
    }
  }
  triList.sort((p, q) => q.z - p.z);
  for (const t of triList) {
    if (!t.front) continue;
    ctx.beginPath();
    ctx.moveTo(t.pts[0].x, t.pts[0].y);
    for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
    ctx.closePath();
    ctx.fillStyle = t.color;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(15,23,42,0.55)";
    ctx.stroke();
  }
  if (showLabels.checked) {
    for (const box of boxes) {
      const c = project(box.center, w, h, scale);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.strokeStyle = "rgba(15,23,42,0.4)";
      const text = box.label;
      ctx.font = "600 13px D2Coding, monospace";
      const tw = ctx.measureText(text).width + 12;
      const th = 20;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(c.x - tw/2, c.y - th/2, tw, th, 6) : ctx.rect(c.x - tw/2, c.y - th/2, tw, th);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, c.x, c.y);
    }
  }
}

function buildPieces3D(a, b, exp) {
  // 8 pieces. positions in [0..a+b] grid, exploded outward from cube center.
  const pieces = [];
  const cx = (a + b) / 2;
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        const sx = ix === 0 ? a : b;
        const sy = iy === 0 ? a : b;
        const sz = iz === 0 ? a : b;
        const ox0 = ix === 0 ? 0 : a;
        const oy0 = iy === 0 ? 0 : a;
        const oz0 = iz === 0 ? 0 : a;
        // count of b's selects color
        const bCount = ix + iy + iz;
        let color, label;
        if (bCount === 0) { color = COLORS.a3; label = "a³"; }
        else if (bCount === 1) { color = COLORS.a2b; label = "a²b"; }
        else if (bCount === 2) { color = COLORS.ab2; label = "ab²"; }
        else { color = COLORS.b3; label = "b³"; }
        // explosion vector from center
        const center = [ox0 + sx/2 - cx, oy0 + sy/2 - cx, oz0 + sz/2 - cx];
        const len = Math.hypot(center[0], center[1], center[2]) || 1;
        const dir = center.map(v => v / len);
        // 방사형 분리: 중심으로부터 각 조각이 바깥으로 일정 거리만큼 이동
        // exp 0~1, 최대 분리량은 (a+b) 자체 단위로 ~2.5배 — 조각 크기보다 충분히 멀어지게
        const baseSep = (a + b) * 1.0;
        const explodeAmt = exp * baseSep;
        const ox = ox0 + dir[0] * explodeAmt;
        const oy = oy0 + dir[1] * explodeAmt;
        const oz = oz0 + dir[2] * explodeAmt;
        // shift so cube is centered at origin
        pieces.push(makeBox(ox - cx, oy - cx, oz - cx, sx, sy, sz, color, label));
      }
    }
  }
  return pieces;
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  ctx.fillStyle = "#FAFBFD";
  ctx.fillRect(0, 0, w, h);

  if (mode === "3d") {
    const a = parseFloat(aSlider.value);
    const b = parseFloat(bSlider.value);
    const exp = parseFloat(explodeSlider.value) / 100;
    const sum = a + b;
    const scale = (Math.min(w, h) * 0.42) / Math.max(2, sum);
    const pieces = buildPieces3D(a, b, exp);
    drawBoxes(pieces, w, h, scale);

    aVal.textContent = format(a, 1);
    bVal.textContent = format(b, 1);
    explodeVal.textContent = `${parseInt(explodeSlider.value, 10)}%`;
    const a3 = a*a*a, a2b = a*a*b, ab2 = a*b*b, b3 = b*b*b;
    const total = a3 + 3*a2b + 3*ab2 + b3;
    formulaEl.innerHTML = `(a+b)³ = <span class="a">a³</span> + 3<span class="a2b">a²b</span> + 3<span class="ab2">ab²</span> + <span class="b">b³</span>`;
    summary.innerHTML = `(a+b)³ = (${format(a,1)}+${format(b,1)})³ = ${format(sum*sum*sum,2)}<br>` +
      `<strong>${format(a3,2)}</strong> + 3·<strong>${format(a2b,2)}</strong> + 3·<strong>${format(ab2,2)}</strong> + <strong>${format(b3,2)}</strong> = ${format(total,2)}`;
  } else {
    drawMode2D(w, h);
  }
}

function drawMode2D(w, h) {
  const a = parseFloat(aSlider.value);
  const b = parseFloat(bSlider.value);
  const c = parseFloat(cSlider.value);
  const exp = parseFloat(explodeSlider.value) / 100;
  const sum = a + b + c;
  const scale = (Math.min(w, h) * 0.7) / Math.max(2, sum);
  const cellSize = scale;
  const sizes = [a, b, c];
  const labels = ["a", "b", "c"];
  const totalW = sum * cellSize;
  const startX = w / 2 - totalW / 2;
  const startY = h / 2 - totalW / 2;
  const explodeOff = exp * cellSize * 0.6;

  // 9 squares (i, j) with sizes[i] x sizes[j]
  let xOff = 0;
  for (let i = 0; i < 3; i++) {
    let yOff = 0;
    for (let j = 0; j < 3; j++) {
      const sx = sizes[i] * cellSize;
      const sy = sizes[j] * cellSize;
      // explode away from center of grid
      const cx0 = xOff + sx/2 - totalW/2;
      const cy0 = yOff + sy/2 - totalW/2;
      const len = Math.hypot(cx0, cy0) || 1;
      const dx = (cx0/len) * explodeOff;
      const dy = (cy0/len) * explodeOff;
      const x = startX + xOff + dx;
      const y = startY + yOff + dy;

      let color;
      if (i === j) color = COLORS_2D.sq;
      else if ((i === 0 && j === 1) || (i === 1 && j === 0)) color = COLORS_2D.ab;
      else if ((i === 1 && j === 2) || (i === 2 && j === 1)) color = COLORS_2D.bc;
      else color = COLORS_2D.ca;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(x, y, sx, sy);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(15,23,42,0.5)";
      ctx.strokeRect(x, y, sx, sy);
      if (showLabels.checked && Math.min(sx, sy) > 28) {
        ctx.fillStyle = "white";
        ctx.font = "600 14px D2Coding, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${labels[i]}${labels[j]}`, x + sx/2, y + sy/2);
      }
      yOff += sy;
    }
    xOff += sizes[i] * cellSize;
  }

  aVal.textContent = format(a, 1);
  bVal.textContent = format(b, 1);
  cVal.textContent = format(c, 1);
  explodeVal.textContent = `${parseInt(explodeSlider.value, 10)}%`;
  formulaEl.innerHTML = `(a+b+c)² = <span class="a">a²+b²+c²</span> + <span class="a2b">2ab</span> + <span class="ab2">2bc</span> + <span class="b">2ca</span>`;
  const sq = a*a + b*b + c*c;
  const ab2x = 2*a*b, bc2 = 2*b*c, ca2 = 2*c*a;
  summary.innerHTML = `(${format(a,1)}+${format(b,1)}+${format(c,1)})² = ${format(sum*sum,2)}<br>` +
    `<strong>${format(sq,2)}</strong> + <strong>${format(ab2x,2)}</strong> + <strong>${format(bc2,2)}</strong> + <strong>${format(ca2,2)}</strong> = ${format(sq+ab2x+bc2+ca2,2)}`;
}

function loop(t) {
  if (mode === "3d" && autoRotate.checked && !dragging) {
    const dt = (t - lastT) / 1000 || 0.016;
    yaw += dt * 0.35;
  }
  lastT = t;
  render();
  requestAnimationFrame(loop);
}

// drag-to-rotate
function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  lastX = 0; lastY = 0;
  try {
    if (e && typeof e.pointerId === "number") canvas.releasePointerCapture(e.pointerId);
  } catch (_) {}
}
canvas.addEventListener("pointerdown", (e) => {
  if (mode !== "3d") return;
  dragging = true;
  lastX = e.clientX; lastY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  yaw += dx * 0.01;
  pitch = Math.max(-1.4, Math.min(1.4, pitch + dy * 0.01));
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("lostpointercapture", endDrag);
// window 레벨 안전망 — 캔버스 밖에서 pointerup 발생 시
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
window.addEventListener("blur", () => endDrag());

// inputs
[aSlider, bSlider, cSlider, explodeSlider, autoRotate, showLabels].forEach(el =>
  el.addEventListener("input", () => { saveState(); })
);

toggleExplodeBtn.addEventListener("click", () => {
  const cur = parseFloat(explodeSlider.value);
  const target = cur > 50 ? 0 : 100;
  // animate
  const start = performance.now();
  const dur = 600;
  const from = cur;
  function step(t) {
    const k = Math.min(1, (t - start) / dur);
    const e = k < 0.5 ? 2*k*k : -1 + (4 - 2*k) * k; // ease
    explodeSlider.value = String(from + (target - from) * e);
    if (k < 1) requestAnimationFrame(step);
    else saveState();
  }
  requestAnimationFrame(step);
});

resetBtn.addEventListener("click", () => {
  aSlider.value = 2; bSlider.value = 1; cSlider.value = 1;
  explodeSlider.value = 0;
  autoRotate.checked = true; showLabels.checked = true;
  yaw = 0.6; pitch = -0.45;
  saveState();
});

mode3dBtn.addEventListener("click", () => switchMode("3d"));
mode2dBtn.addEventListener("click", () => switchMode("2d"));

function switchMode(m) {
  mode = m;
  mode3dBtn.classList.toggle("active", m === "3d");
  mode2dBtn.classList.toggle("active", m === "2d");
  cGroup.hidden = (m !== "2d");
  toggles3d.style.display = (m === "3d") ? "flex" : "none";
  legend3d.hidden = (m !== "3d");
  legend2d.hidden = (m === "3d");
  saveState();
}

window.addEventListener("resize", render);

async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("polynomial-id-cube:state", {
      a: parseFloat(aSlider.value),
      b: parseFloat(bSlider.value),
      c: parseFloat(cSlider.value),
      explode: parseFloat(explodeSlider.value),
      autoRotate: autoRotate.checked,
      showLabels: showLabels.checked,
      mode,
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("polynomial-id-cube:state");
    if (!s || typeof s !== "object") return;
    if (typeof s.a === "number") aSlider.value = s.a;
    if (typeof s.b === "number") bSlider.value = s.b;
    if (typeof s.c === "number") cSlider.value = s.c;
    if (typeof s.explode === "number") explodeSlider.value = s.explode;
    if (typeof s.autoRotate === "boolean") autoRotate.checked = s.autoRotate;
    if (typeof s.showLabels === "boolean") showLabels.checked = s.showLabels;
    if (s.mode === "2d" || s.mode === "3d") switchMode(s.mode);
  } catch (_) {}
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    try { window.tame.log && window.tame.log.info("activated", { id: window.tame.app && window.tame.app.id }); } catch (_) {}
    await loadState();
  });
}

loadState();
switchMode("3d");
requestAnimationFrame(loop);
