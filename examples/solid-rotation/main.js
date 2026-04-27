// 회전체 — 평면도형이 입체로 (Tier 1 .eduapp, Archetype B Brutalist, 3D)

import * as THREE from "three";
import { OrbitControls } from "./.tame-vendor/three/OrbitControls.js";

// ===== 상수 =====
const COLOR = {
  bg: 0xF5EFE0,
  paper: 0xFFFCF5,
  ink: 0x1A1A1A,
  hot: 0xC75D2C,
  mustard: 0xD4A35C,
  sage: 0x6B7E4E,
  soft: 0xB89A6F,
  hemiSky: 0xFFFCF5,
  hemiGround: 0x6B4F2E,
};

// 모선은 (x = r축, y = 회전축) 평면에 정의. y축은 회전축.
const PRESETS = {
  cyl:     { shape: "원기둥",  points: [[0.0, -1.4],[1.2, -1.4],[1.2, 1.4],[0.0, 1.4]] },
  cone:    { shape: "원뿔",    points: [[0.0, -1.4],[1.4, -1.4],[0.0, 1.6],[0.0, 1.6]] },
  sphere:  { shape: "구",      points: [[0.0, -1.5],[1.06, -1.06],[1.5, 0.0],[1.06, 1.06],[0.0, 1.5]] },
  frustum: { shape: "원뿔대",  points: [[0.0, -1.4],[1.3, -1.4],[0.7, 1.4],[0.0, 1.4]] },
  free:    { shape: "자유 곡선", points: [[0.0, -1.5],[0.8, -1.0],[1.4, -0.2],[1.0, 0.6],[0.6, 1.2],[0.0, 1.5]] },
};

const PRESET_ORDER = ["cyl", "cone", "sphere", "frustum", "free"];

const FORMULAS = [
  { id: "cyl",     nm: "원기둥",   tex: "V = \\pi r^2 h" },
  { id: "cone",    nm: "원뿔",     tex: "V = \\tfrac{1}{3}\\pi r^2 h" },
  { id: "sphere",  nm: "구",       tex: "V = \\tfrac{4}{3}\\pi r^3" },
  { id: "frustum", nm: "원뿔대",   tex: "V = \\tfrac{1}{3}\\pi h(R^2{+}Rr{+}r^2)" },
  { id: "integ",   nm: "정적분",   tex: "V = \\pi\\int_a^b [f(y)]^2\\, dy" },
  { id: "def",     nm: "정의",     tex: "\\text{회전체: 평면도형이 한 직선을 축으로 회전한 입체}" },
];

// ===== DOM =====
const stageCanvas = document.getElementById("stage");
const profileCanvas = document.getElementById("profileCanvas");
const profileCtx = profileCanvas.getContext("2d");

const angleSlider = document.getElementById("angle");
const angleValEl = document.getElementById("angleVal");
const autoRotateChk = document.getElementById("autoRotate");
const autoToggleEl = document.getElementById("autoToggle");
const cutAxialChk = document.getElementById("cutAxial");
const cutAxialToggleEl = document.getElementById("cutAxialToggle");
const cutPerpChk = document.getElementById("cutPerp");
const cutPerpToggleEl = document.getElementById("cutPerpToggle");
const presetsEl = document.getElementById("presets");
const currentFormulaEl = document.getElementById("currentFormula");
const formulasListEl = document.getElementById("formulasList");
const modePill = document.getElementById("modePill");
const statShape = document.getElementById("statShape");
const statVol = document.getElementById("statVol");
const statSurf = document.getElementById("statSurf");
const statAngle = document.getElementById("statAngle");

// ===== 상태 =====
const state = {
  preset: "cyl",
  points: PRESETS.cyl.points.map(p => [...p]),
  angleDeg: 360,
  autoRotate: true,
  cutAxial: false,
  cutPerp: false,
};

// ===== 3D 씬 =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(COLOR.bg);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(3.6, 2.6, 5.2);

const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);

const hemi = new THREE.HemisphereLight(COLOR.hemiSky, COLOR.hemiGround, 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xC75D2C, 0.55);
sun.position.set(5, 8, 6);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xFFFCF5, 0.35);
fill.position.set(-5, 4, -3);
scene.add(fill);

// 회전축 (y축, 검정 라인)
const axisGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, -2.4, 0),
  new THREE.Vector3(0,  2.4, 0),
]);
const axisLine = new THREE.Line(
  axisGeo,
  new THREE.LineBasicMaterial({ color: COLOR.ink, linewidth: 2 })
);
scene.add(axisLine);

// 바닥 가이드 원판 (옅은 베이지)
const floorGeo = new THREE.RingGeometry(0.0, 1.7, 64);
const floorMat = new THREE.MeshBasicMaterial({
  color: 0xEFE7D2, side: THREE.DoubleSide, transparent: true, opacity: 0.45,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.55;
scene.add(floor);

// 회전체 그룹 (mesh + edges)
let lathe = null;
let latheEdges = null;
const latheGroup = new THREE.Group();
scene.add(latheGroup);

// 모선 라인 (3D 안에서 모선 자체를 색으로 강조)
let profileLine3D = null;

// 단면 평면 (회전축 포함 / 수직)
const sectionGroup = new THREE.Group();
scene.add(sectionGroup);

// OrbitControls
const orbit = new OrbitControls(camera, stageCanvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.target.set(0, 0, 0);

// ===== 회전체 빌드 =====
function buildLathe() {
  if (lathe) {
    latheGroup.remove(lathe);
    lathe.geometry.dispose();
    lathe.material.dispose();
  }
  if (latheEdges) {
    latheGroup.remove(latheEdges);
    latheEdges.geometry.dispose();
    latheEdges.material.dispose();
  }
  if (profileLine3D) {
    scene.remove(profileLine3D);
    profileLine3D.geometry.dispose();
    profileLine3D.material.dispose();
  }

  const pts = state.points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y));
  const segments = 96;
  const angleRad = (state.angleDeg / 360) * Math.PI * 2;

  if (state.angleDeg <= 0.5) {
    // 거의 0이면 모선만 표시
    return;
  }

  const phiStart = 0;
  const phiLength = Math.max(0.0001, angleRad);

  const geo = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);

  const mat = new THREE.MeshStandardMaterial({
    color: COLOR.mustard,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
    flatShading: false,
  });
  lathe = new THREE.Mesh(geo, mat);
  latheGroup.add(lathe);

  // 외곽선 강조
  const edgesGeo = new THREE.EdgesGeometry(geo, 18);
  const edgesMat = new THREE.LineBasicMaterial({ color: COLOR.ink });
  latheEdges = new THREE.LineSegments(edgesGeo, edgesMat);
  latheGroup.add(latheEdges);

  // 3D 모선 라인 — 시작 모선을 z축 방향으로 강조 (테라코타)
  const profileVerts = pts.map(p => new THREE.Vector3(p.x, p.y, 0));
  const profileGeo = new THREE.BufferGeometry().setFromPoints(profileVerts);
  profileLine3D = new THREE.Line(
    profileGeo,
    new THREE.LineBasicMaterial({ color: COLOR.hot })
  );
  scene.add(profileLine3D);
}

function buildSections() {
  while (sectionGroup.children.length) {
    const c = sectionGroup.children[0];
    sectionGroup.remove(c);
    c.geometry.dispose();
    c.material.dispose();
  }

  if (state.cutAxial) {
    // 회전축(y축) 포함 단면 — xy 평면 위 모선 양쪽 (x>=0, x<=0)
    const pts = state.points.map(([x, y]) => [x, y]);
    const right = pts.map(([x, y]) => new THREE.Vector2(x, y));
    const left  = pts.slice().reverse().map(([x, y]) => new THREE.Vector2(-x, y));
    const all = [...right, ...left];
    const shape = new THREE.Shape(all);
    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshBasicMaterial({
      color: COLOR.hot, transparent: true, opacity: 0.35, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    sectionGroup.add(mesh);

    const edgeGeo = new THREE.EdgesGeometry(geo);
    const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: COLOR.ink }));
    sectionGroup.add(edge);
  }
  if (state.cutPerp) {
    // 수직 단면 — xz 평면, 가장 두꺼운 위치 r에서의 원판
    let maxR = 0; let yAtMax = 0;
    for (const [x, y] of state.points) {
      if (Math.abs(x) > maxR) { maxR = Math.abs(x); yAtMax = y; }
    }
    if (maxR > 0.001) {
      const geo = new THREE.CircleGeometry(maxR, 64);
      const mat = new THREE.MeshBasicMaterial({
        color: COLOR.sage, transparent: true, opacity: 0.4, side: THREE.DoubleSide,
      });
      const disk = new THREE.Mesh(geo, mat);
      disk.rotation.x = -Math.PI / 2;
      disk.position.y = yAtMax;
      sectionGroup.add(disk);
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: COLOR.ink }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.y = yAtMax;
      sectionGroup.add(edge);
    }
  }
}

// ===== 부피·겉넓이 계산 =====
function computeVolumeSurface() {
  const pts = state.points;
  // 정적분 회전체 부피 (디스크 적분):
  //   V = π ∫ r(y)^2 dy
  // 모선은 (x=r, y) 점들이며, 점 사이를 선형 보간해 적분.
  let V = 0;
  let S = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [r1, y1] = pts[i];
    const [r2, y2] = pts[i + 1];
    const dy = y2 - y1;
    if (Math.abs(dy) < 1e-6) {
      // 가로 변 (디스크 윗·아랫면): 부피 0, 겉넓이 = π|r2^2 - r1^2|
      S += Math.PI * Math.abs(r2 * r2 - r1 * r1);
      continue;
    }
    // 디스크 적분 (선형 보간 r(y) = r1 + (r2-r1)(y-y1)/dy)
    const segV = Math.PI * dy / 3 * (r1 * r1 + r1 * r2 + r2 * r2);
    V += segV;
    // 측면 겉넓이 (회전 곡면): 2π · r̄ · slant
    const slant = Math.hypot(r2 - r1, dy);
    S += Math.PI * (r1 + r2) * slant;
  }
  // V는 부호가 모선 방향 따라 음수 가능 → 절댓값
  V = Math.abs(V);
  // 회전 각도 θ만큼 비례
  const ratio = state.angleDeg / 360;
  V *= ratio;
  S *= ratio; // 측면도 비례
  return { V, S };
}

// ===== 모선(2D) 편집기 =====
const PROFILE_VIEW = { xMin: -2.0, xMax: 2.0, yMin: -2.0, yMax: 2.0 };
const PROFILE_HIT_R = 12; // px
let profileDragIdx = -1;

function fitProfileCanvas() {
  const rect = profileCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  profileCanvas.width  = Math.max(2, Math.floor(rect.width  * dpr));
  profileCanvas.height = Math.max(2, Math.floor(rect.height * dpr));
  profileCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function profileToPx(x, y) {
  const rect = profileCanvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const px = ((x - PROFILE_VIEW.xMin) / (PROFILE_VIEW.xMax - PROFILE_VIEW.xMin)) * w;
  const py = h - ((y - PROFILE_VIEW.yMin) / (PROFILE_VIEW.yMax - PROFILE_VIEW.yMin)) * h;
  return [px, py];
}
function pxToProfile(px, py) {
  const rect = profileCanvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const x = PROFILE_VIEW.xMin + (px / w) * (PROFILE_VIEW.xMax - PROFILE_VIEW.xMin);
  const y = PROFILE_VIEW.yMin + ((h - py) / h) * (PROFILE_VIEW.yMax - PROFILE_VIEW.yMin);
  return [x, y];
}

function drawProfile() {
  fitProfileCanvas();
  const rect = profileCanvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  profileCtx.clearRect(0, 0, w, h);

  // 종이
  profileCtx.fillStyle = "#FFFCF5";
  profileCtx.fillRect(0, 0, w, h);

  // 모눈
  profileCtx.strokeStyle = "rgba(26,26,26,0.08)";
  profileCtx.lineWidth = 1;
  for (let g = -2; g <= 2; g += 0.5) {
    const [gx] = profileToPx(g, 0);
    const [, gy] = profileToPx(0, g);
    profileCtx.beginPath(); profileCtx.moveTo(gx, 0); profileCtx.lineTo(gx, h); profileCtx.stroke();
    profileCtx.beginPath(); profileCtx.moveTo(0, gy); profileCtx.lineTo(w, gy); profileCtx.stroke();
  }

  // 회전축 (y축 = 빨강)
  const [axX, ] = profileToPx(0, 0);
  profileCtx.strokeStyle = "#C75D2C";
  profileCtx.lineWidth = 3;
  profileCtx.setLineDash([6, 4]);
  profileCtx.beginPath();
  profileCtx.moveTo(axX, 0);
  profileCtx.lineTo(axX, h);
  profileCtx.stroke();
  profileCtx.setLineDash([]);

  // 모선 (검정 굵게)
  profileCtx.strokeStyle = "#1A1A1A";
  profileCtx.lineWidth = 4;
  profileCtx.beginPath();
  state.points.forEach(([x, y], i) => {
    const [px, py] = profileToPx(x, y);
    if (i === 0) profileCtx.moveTo(px, py);
    else profileCtx.lineTo(px, py);
  });
  profileCtx.stroke();

  // 모선 영역 채우기 (모선 → 축 → 닫음)
  profileCtx.fillStyle = "rgba(212,163,92,0.35)";
  profileCtx.beginPath();
  state.points.forEach(([x, y], i) => {
    const [px, py] = profileToPx(x, y);
    if (i === 0) profileCtx.moveTo(px, py);
    else profileCtx.lineTo(px, py);
  });
  // 마지막 점에서 축으로
  const last = state.points[state.points.length - 1];
  const [, lpy] = profileToPx(last[0], last[1]);
  profileCtx.lineTo(axX, lpy);
  // 축을 따라 첫 점 y로
  const first = state.points[0];
  const [, fpy] = profileToPx(first[0], first[1]);
  profileCtx.lineTo(axX, fpy);
  profileCtx.closePath();
  profileCtx.fill();

  // 점들 (드래그 핸들)
  state.points.forEach(([x, y], i) => {
    const [px, py] = profileToPx(x, y);
    profileCtx.fillStyle = "#FFFCF5";
    profileCtx.strokeStyle = "#1A1A1A";
    profileCtx.lineWidth = 3;
    profileCtx.beginPath();
    profileCtx.arc(px, py, 7, 0, Math.PI * 2);
    profileCtx.fill();
    profileCtx.stroke();
    // 가운데 점
    profileCtx.fillStyle = "#C75D2C";
    profileCtx.beginPath();
    profileCtx.arc(px, py, 3, 0, Math.PI * 2);
    profileCtx.fill();
  });

  // 라벨 (y축 = 회전축)
  profileCtx.fillStyle = "#1A1A1A";
  profileCtx.font = "bold 10px 'D2Coding', monospace";
  profileCtx.fillText("y (회전축)", axX + 6, 14);
  profileCtx.fillText("x = r (반지름)", w - 80, h - 6);
}

function profilePointerDown(e) {
  const rect = profileCanvas.getBoundingClientRect();
  const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
  let bestI = -1, bestD = PROFILE_HIT_R + 1;
  state.points.forEach(([x, y], i) => {
    const [hx, hy] = profileToPx(x, y);
    const d = Math.hypot(hx - px, hy - py);
    if (d < bestD) { bestD = d; bestI = i; }
  });
  if (bestI >= 0) {
    profileDragIdx = bestI;
    e.preventDefault();
  }
}
function profilePointerMove(e) {
  if (profileDragIdx < 0) return;
  const rect = profileCanvas.getBoundingClientRect();
  const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
  let [x, y] = pxToProfile(px, py);
  x = Math.max(0, Math.min(1.9, x));
  y = Math.max(-1.9, Math.min(1.9, y));
  state.points[profileDragIdx] = [x, y];
  // 자유 곡선 모드로 전환 (사용자가 조작)
  if (state.preset !== "free") {
    setActivePreset("free", false);
  }
  refreshAll();
  saveState();
  e.preventDefault();
}
function profilePointerUp() { profileDragIdx = -1; }

profileCanvas.addEventListener("mousedown", profilePointerDown);
window.addEventListener("mousemove", profilePointerMove);
window.addEventListener("mouseup", profilePointerUp);
profileCanvas.addEventListener("touchstart", profilePointerDown, { passive: false });
profileCanvas.addEventListener("touchmove", profilePointerMove, { passive: false });
profileCanvas.addEventListener("touchend", profilePointerUp);

// ===== 리사이즈 =====
function resizeStage() {
  const rect = stageCanvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
  renderer.setSize(rect.width, rect.height, false);
}
window.addEventListener("resize", () => {
  resizeStage();
  drawProfile();
});

// ===== KaTeX 렌더 =====
function renderKatex() {
  if (typeof window.katex === "undefined") return;
  // 현재 공식
  const cur = FORMULAS.find(f => f.id === state.preset) ?? FORMULAS.find(f => f.id === "integ");
  currentFormulaEl.innerHTML = "";
  const lbl = document.createElement("div");
  lbl.className = "mono";
  lbl.style.fontSize = "10px";
  lbl.style.opacity = "0.7";
  lbl.style.marginBottom = "4px";
  lbl.textContent = cur.nm;
  currentFormulaEl.appendChild(lbl);
  const eq = document.createElement("div");
  window.katex.render(cur.tex, eq, { displayMode: true, throwOnError: false });
  currentFormulaEl.appendChild(eq);

  // 모든 공식 리스트
  formulasListEl.innerHTML = "";
  FORMULAS.forEach(f => {
    const item = document.createElement("div");
    item.className = "item" + (f.id === state.preset ? " active" : "");
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = f.nm;
    item.appendChild(nm);
    const eqEl = document.createElement("div");
    window.katex.render(f.tex, eqEl, { displayMode: false, throwOnError: false });
    item.appendChild(eqEl);
    formulasListEl.appendChild(item);
  });
}

// ===== 상태 갱신 =====
function setActivePreset(id, copyPoints = true) {
  state.preset = id;
  if (copyPoints && PRESETS[id]) {
    state.points = PRESETS[id].points.map(p => [...p]);
  }
  // UI 반영
  presetsEl.querySelectorAll(".preset-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.preset === id);
  });
}

function refreshAll() {
  buildLathe();
  buildSections();
  drawProfile();
  updateStats();
  renderKatex();
  updatePill();
}

function updateStats() {
  const { V, S } = computeVolumeSurface();
  const shapeName = (PRESETS[state.preset]?.shape) ?? "자유 곡선";
  statShape.textContent = shapeName;
  statVol.textContent = V.toFixed(2);
  statSurf.textContent = S.toFixed(2);
  statAngle.textContent = state.angleDeg + "°";
  angleValEl.textContent = state.angleDeg + "°";
}

function updatePill() {
  const labels = { cyl: "CYLINDER", cone: "CONE", sphere: "SPHERE", frustum: "FRUSTUM", free: "FREE" };
  modePill.textContent = (labels[state.preset] ?? "FREE") + " · " + state.angleDeg + "°";
}

// ===== 영속화 =====
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame.storage.set("state", {
      preset: state.preset,
      points: state.points,
      angleDeg: state.angleDeg,
      autoRotate: state.autoRotate,
      cutAxial: state.cutAxial,
      cutPerp: state.cutPerp,
    });
  }, 200);
}
async function restoreStateAsync() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s) return;
    if (s.preset && PRESET_ORDER.includes(s.preset)) state.preset = s.preset;
    if (Array.isArray(s.points) && s.points.length >= 2) state.points = s.points.map(p => [...p]);
    if (typeof s.angleDeg === "number") state.angleDeg = Math.round(s.angleDeg);
    if (typeof s.autoRotate === "boolean") state.autoRotate = s.autoRotate;
    if (typeof s.cutAxial === "boolean") state.cutAxial = s.cutAxial;
    if (typeof s.cutPerp === "boolean") state.cutPerp = s.cutPerp;
    // UI 반영
    angleSlider.value = String(state.angleDeg);
    autoRotateChk.checked = state.autoRotate;
    autoToggleEl.classList.toggle("on", state.autoRotate);
    cutAxialChk.checked = state.cutAxial;
    cutAxialToggleEl.classList.toggle("on", state.cutAxial);
    cutPerpChk.checked = state.cutPerp;
    cutPerpToggleEl.classList.toggle("on", state.cutPerp);
    setActivePreset(state.preset, false);
    refreshAll();
  } catch (err) {
    if (window.tame && window.tame.log) window.tame.log.warn("restore failed", { err: String(err) });
  }
}

// ===== 이벤트 =====
presetsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".preset-btn");
  if (!btn) return;
  const id = btn.dataset.preset;
  if (!id) return;
  setActivePreset(id, true);
  refreshAll();
  saveState();
});

angleSlider.addEventListener("input", () => {
  state.angleDeg = parseInt(angleSlider.value, 10);
  refreshAll();
  saveState();
});

autoToggleEl.addEventListener("click", () => {
  state.autoRotate = !state.autoRotate;
  autoRotateChk.checked = state.autoRotate;
  autoToggleEl.classList.toggle("on", state.autoRotate);
  saveState();
});

cutAxialToggleEl.addEventListener("click", () => {
  state.cutAxial = !state.cutAxial;
  cutAxialChk.checked = state.cutAxial;
  cutAxialToggleEl.classList.toggle("on", state.cutAxial);
  buildSections();
  saveState();
});
cutPerpToggleEl.addEventListener("click", () => {
  state.cutPerp = !state.cutPerp;
  cutPerpChk.checked = state.cutPerp;
  cutPerpToggleEl.classList.toggle("on", state.cutPerp);
  buildSections();
  saveState();
});

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
  // 1~5 프리셋
  if (e.key >= "1" && e.key <= "5") {
    const idx = parseInt(e.key, 10) - 1;
    const id = PRESET_ORDER[idx];
    if (id) {
      setActivePreset(id, true);
      refreshAll();
      saveState();
      e.preventDefault();
    }
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const delta = e.shiftKey ? 30 : 5;
    state.angleDeg = Math.max(0, Math.min(360, state.angleDeg + (e.key === "ArrowLeft" ? -delta : delta)));
    angleSlider.value = String(state.angleDeg);
    refreshAll();
    saveState();
    e.preventDefault();
    return;
  }
  if (e.key === " ") {
    state.autoRotate = !state.autoRotate;
    autoRotateChk.checked = state.autoRotate;
    autoToggleEl.classList.toggle("on", state.autoRotate);
    saveState();
    e.preventDefault();
    return;
  }
  if (e.key === "Tab") {
    state.cutAxial = !state.cutAxial;
    cutAxialChk.checked = state.cutAxial;
    cutAxialToggleEl.classList.toggle("on", state.cutAxial);
    buildSections();
    saveState();
    e.preventDefault();
    return;
  }
  if (e.key === "r" || e.key === "R") {
    setActivePreset("cyl", true);
    state.angleDeg = 360;
    angleSlider.value = "360";
    state.autoRotate = true;
    autoRotateChk.checked = true;
    autoToggleEl.classList.toggle("on", true);
    state.cutAxial = false; cutAxialChk.checked = false; cutAxialToggleEl.classList.remove("on");
    state.cutPerp = false; cutPerpChk.checked = false; cutPerpToggleEl.classList.remove("on");
    refreshAll();
    saveState();
    e.preventDefault();
    return;
  }
});

// ===== 자동 회전 (모델 자체 회전) =====
let lastT = performance.now();
function tick(now) {
  const dt = (now - lastT) / 1000;
  lastT = now;
  if (state.autoRotate) {
    latheGroup.rotation.y += dt * 0.45;
    if (profileLine3D) profileLine3D.rotation.y = latheGroup.rotation.y;
    sectionGroup.rotation.y = latheGroup.rotation.y;
  }
  orbit.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ===== 부팅 =====
function boot() {
  resizeStage();
  refreshAll();
  if (window.tame && window.tame.events) {
    window.tame.events.on("activate", async () => {
      if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app?.id });
      await restoreStateAsync();
      resizeStage();
      drawProfile();
    });
  }
  // KaTeX는 defer라 DOMContentLoaded 후 약간 늦게 옴 → 한 번 더 시도
  setTimeout(renderKatex, 60);
  setTimeout(renderKatex, 250);
  requestAnimationFrame(tick);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
