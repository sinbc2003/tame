// 정다면체 — 다섯 종류뿐인 이유 (Tier 1 .eduapp · Archetype D · 3D)
// Three.js OrbitControls + 5종 정다면체 + V·E·F 비교 + 오일러 정리 검증 + 내각 조립 시각

import * as THREE from "three";
import { OrbitControls } from "./.tame-vendor/three/OrbitControls.js";

// ---------- 데이터 ----------
const COLORS = {
  paper: 0xFCF8EB,
  ink: 0x2D2317,
  inkSoft: 0x5A4A35,
  accent: 0xB85A2C,
  mustard: 0xC49A48,
  sage: 0x6B7E4E,
  highlight: 0xD4A35C,
  soft: 0xB89A6F,
};

// 5종 정다면체 메타 (V·E·F·면 모양·면 정n각형 n·한 꼭짓점에 모이는 면 수 q)
const POLYHEDRA = {
  tetrahedron: {
    key: "tetrahedron",
    name: "정사면체",
    nameEn: "Tetrahedron",
    faceShape: "정삼각형",
    n: 3,
    q: 3,
    V: 4, E: 6, F: 4,
    color: 0xC49A48, // mustard
  },
  cube: {
    key: "cube",
    name: "정육면체",
    nameEn: "Cube",
    faceShape: "정사각형",
    n: 4,
    q: 3,
    V: 8, E: 12, F: 6,
    color: 0xB85A2C, // accent
  },
  octahedron: {
    key: "octahedron",
    name: "정팔면체",
    nameEn: "Octahedron",
    faceShape: "정삼각형",
    n: 3,
    q: 4,
    V: 6, E: 12, F: 8,
    color: 0x6B7E4E, // sage
  },
  dodecahedron: {
    key: "dodecahedron",
    name: "정십이면체",
    nameEn: "Dodecahedron",
    faceShape: "정오각형",
    n: 5,
    q: 3,
    V: 20, E: 30, F: 12,
    color: 0xA57F4C, // primary
  },
  icosahedron: {
    key: "icosahedron",
    name: "정이십면체",
    nameEn: "Icosahedron",
    faceShape: "정삼각형",
    n: 3,
    q: 5,
    V: 12, E: 30, F: 20,
    color: 0xD4A35C, // highlight
  },
};
const POLY_KEYS = ["tetrahedron", "cube", "octahedron", "dodecahedron", "icosahedron"];

// 정 n각형 한 내각 = (n-2)·180°/n
function interiorAngleDeg(n) { return ((n - 2) * 180) / n; }

// ---------- 상태 ----------
const state = {
  current: "tetrahedron",
  opacity: 0.85,
  autoRotate: true,
  highlight: false,
};

// ---------- DOM ----------
const stageCanvas = document.getElementById("stage");
const polyGrid = document.getElementById("polyGrid");
const opacitySlider = document.getElementById("opacity");
const opacityVal = document.getElementById("opacityVal");
const btnAutoRotate = document.getElementById("btnAutoRotate");
const btnHighlight = document.getElementById("btnHighlight");
const stageOverlay = document.getElementById("stageOverlay");
const topMeta = document.getElementById("topMeta");
const metaName = document.getElementById("metaName");
const metaV = document.getElementById("metaV");
const metaE = document.getElementById("metaE");
const metaF = document.getElementById("metaF");
const eulerValue = document.getElementById("eulerValue");
const eulerStatus = document.getElementById("eulerStatus");

// ---------- Three.js ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.paper);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(3.6, 2.6, 4.6);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({
  canvas: stageCanvas,
  antialias: true,
});
renderer.setPixelRatio(window.devicePixelRatio);

// 베이지 톤 환경광
const hemi = new THREE.HemisphereLight(0xFFFCF5, 0x6B4F2E, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xFFFFFF, 0.55);
sun.position.set(5, 8, 4);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xC75D2C, 0.18);
fill.position.set(-4, -2, 3);
scene.add(fill);

// 받침 격자(아주 옅은 모노 그리드 느낌)
const gridHelper = new THREE.GridHelper(6, 12, 0x2D2317, 0x2D2317);
gridHelper.material.opacity = 0.10;
gridHelper.material.transparent = true;
gridHelper.position.y = -1.5;
scene.add(gridHelper);

// OrbitControls
const controls = new OrbitControls(camera, stageCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotate = state.autoRotate;
controls.autoRotateSpeed = 1.2;
controls.minDistance = 2.0;
controls.maxDistance = 12;

// ---------- 메쉬 그룹 ----------
const meshGroup = new THREE.Group();
scene.add(meshGroup);

let currentMesh = null;     // Mesh (면)
let currentEdges = null;    // LineSegments (모서리)
let currentVerts = null;    // Points (꼭짓점)

function disposeChild(obj) {
  if (!obj) return;
  obj.parent && obj.parent.remove(obj);
  if (obj.geometry) obj.geometry.dispose();
  if (obj.material) {
    if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
    else obj.material.dispose();
  }
}

function buildGeometry(key) {
  const r = 1.2;
  switch (key) {
    case "tetrahedron":  return new THREE.TetrahedronGeometry(r);
    case "cube":         return new THREE.BoxGeometry(r * 1.4, r * 1.4, r * 1.4);
    case "octahedron":   return new THREE.OctahedronGeometry(r);
    case "dodecahedron": return new THREE.DodecahedronGeometry(r * 0.95);
    case "icosahedron":  return new THREE.IcosahedronGeometry(r);
    default:             return new THREE.TetrahedronGeometry(r);
  }
}

// 도형 교체
function setPolyhedron(key) {
  if (!POLYHEDRA[key]) return;
  state.current = key;

  // 이전 메쉬 해제
  disposeChild(currentMesh);
  disposeChild(currentEdges);
  disposeChild(currentVerts);
  currentMesh = currentEdges = currentVerts = null;

  const meta = POLYHEDRA[key];
  const geo = buildGeometry(key);

  // 메인 면 — MeshStandardMaterial (PBR)
  const mat = new THREE.MeshStandardMaterial({
    color: meta.color,
    roughness: 0.55,
    metalness: 0.05,
    transparent: true,
    opacity: state.opacity,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  currentMesh = new THREE.Mesh(geo, mat);
  meshGroup.add(currentMesh);

  // 외곽선 (EdgesGeometry)
  const edgeGeo = new THREE.EdgesGeometry(geo, 1);
  const edgeMat = new THREE.LineBasicMaterial({
    color: COLORS.ink,
    linewidth: 2,
    transparent: true,
    opacity: 0.95,
  });
  currentEdges = new THREE.LineSegments(edgeGeo, edgeMat);
  meshGroup.add(currentEdges);

  // 꼭짓점 점 (강조 토글 시에만 보임)
  // EdgesGeometry는 면 인덱스를 갖고 있지 않으므로, 메쉬 jeometry의 position 속성에서 고유 정점 추출
  const positions = geo.attributes.position;
  const uniqVerts = [];
  const seen = new Set();
  const eps = 1e-4;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const k = `${Math.round(x / eps)}|${Math.round(y / eps)}|${Math.round(z / eps)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniqVerts.push(x, y, z);
  }
  const vGeo = new THREE.BufferGeometry();
  vGeo.setAttribute("position", new THREE.Float32BufferAttribute(uniqVerts, 3));
  const vMat = new THREE.PointsMaterial({
    color: COLORS.accent,
    size: 0.13,
    sizeAttenuation: true,
  });
  currentVerts = new THREE.Points(vGeo, vMat);
  currentVerts.visible = state.highlight;
  meshGroup.add(currentVerts);

  // 강조 토글 시 모서리 두껍게/색상 바꿈
  applyHighlight();

  // UI 갱신
  updateActiveButton();
  updateMeta();
  renderEulerKaTeX();
}

function applyHighlight() {
  if (!currentEdges || !currentMesh) return;
  if (state.highlight) {
    currentEdges.material.color.setHex(COLORS.accent);
    currentEdges.material.linewidth = 3;
    currentMesh.material.opacity = Math.max(0.30, state.opacity * 0.55);
    if (currentVerts) currentVerts.visible = true;
  } else {
    currentEdges.material.color.setHex(COLORS.ink);
    currentEdges.material.linewidth = 2;
    currentMesh.material.opacity = state.opacity;
    if (currentVerts) currentVerts.visible = false;
  }
}

// ---------- 리사이즈 ----------
function resize() {
  const r = stageCanvas.parentElement.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
  renderer.setSize(r.width, r.height, false);
}
window.addEventListener("resize", resize);

// ---------- 렌더 루프 ----------
function loop() {
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- KaTeX ----------
function waitForKatex(maxMs = 2000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      if (typeof katex !== "undefined") return resolve(true);
      if (Date.now() - start > maxMs) return resolve(false);
      setTimeout(check, 30);
    };
    check();
  });
}

function renderCompareTable() {
  if (typeof katex === "undefined") return;
  // 5×5 표 (이름 / 면모양 / V / E / F / V-E+F)
  // KaTeX array
  const tex =
    "\\begin{array}{l|cccc|c}" +
    "\\text{이름} & \\text{면 모양} & V & E & F & V-E+F \\\\\\hline" +
    "\\text{정사면체} & \\triangle & 4 & 6 & 4 & 2 \\\\" +
    "\\text{정육면체} & \\square & 8 & 12 & 6 & 2 \\\\" +
    "\\text{정팔면체} & \\triangle & 6 & 12 & 8 & 2 \\\\" +
    "\\text{정십이면체} & \\pentagon\\!\\!\\!\\!\\! & 20 & 30 & 12 & 2 \\\\" +
    "\\text{정이십면체} & \\triangle & 12 & 30 & 20 & 2" +
    "\\end{array}";
  katex.render(tex, document.getElementById("compareTable"), {
    throwOnError: false,
    displayMode: true,
    trust: true,
    macros: { "\\pentagon": "\\unicode{x2B1F}" },
  });
}

function renderEulerKaTeX() {
  if (typeof katex === "undefined") return;
  const m = POLYHEDRA[state.current];
  // 오일러 정리 식 + 현재 값 대입 표시
  katex.render(
    `V - E + F \\;=\\; ${m.V} - ${m.E} + ${m.F}`,
    document.getElementById("eulerFormula"),
    { throwOnError: false }
  );
  const result = m.V - m.E + m.F;
  eulerValue.textContent = String(result);
  const ok = result === 2;
  eulerStatus.textContent = `검증: ${m.V} − ${m.E} + ${m.F} = ${result} — ${ok ? "OK" : "FAIL"}`;
  eulerStatus.classList.toggle("ok", ok);
  eulerStatus.classList.toggle("warn", !ok);
}

function renderInteriorList() {
  if (typeof katex === "undefined") return;
  const list = document.getElementById("interiorList");
  list.innerHTML = "";
  const ns = [3, 4, 5, 6];
  ns.forEach((n) => {
    const ang = interiorAngleDeg(n);
    const row = document.createElement("div");
    row.style.display = "grid";
    row.style.gridTemplateColumns = "1fr auto";
    row.style.alignItems = "center";
    row.style.gap = "8px";
    row.style.padding = "3px 0";
    const f = document.createElement("span");
    f.style.fontSize = "11px";
    katex.render(
      `\\text{정 } ${n} \\text{각형: } \\dfrac{(${n}-2)\\cdot 180^{\\circ}}{${n}} = ${ang}^{\\circ}`,
      f, { throwOnError: false }
    );
    const v = document.createElement("span");
    v.className = "mono";
    v.style.fontSize = "11px";
    v.style.color = "#5A4A35";
    v.style.letterSpacing = "0.04em";
    v.textContent = `${ang}°`;
    row.appendChild(f);
    row.appendChild(v);
    list.appendChild(row);
  });
}

// 왜 5종뿐인가? 표
// 각 정n각형에 대해 한 꼭짓점에 q개 면이 모일 때 q·내각 < 360° 검사
function renderWhyCard() {
  if (typeof katex === "undefined") return;
  const card = document.getElementById("whyCard");
  card.innerHTML = "";

  // (n, q) 후보군: 정삼각형 q=3,4,5,6 / 정사각형 q=3,4 / 정오각형 q=3,4 / 정육각형 q=3
  const rows = [
    { n: 3, q: 3, name: "정삼각형 × 3", produces: "정사면체" },
    { n: 3, q: 4, name: "정삼각형 × 4", produces: "정팔면체" },
    { n: 3, q: 5, name: "정삼각형 × 5", produces: "정이십면체" },
    { n: 3, q: 6, name: "정삼각형 × 6", produces: null },
    { n: 4, q: 3, name: "정사각형 × 3", produces: "정육면체" },
    { n: 4, q: 4, name: "정사각형 × 4", produces: null },
    { n: 5, q: 3, name: "정오각형 × 3", produces: "정십이면체" },
    { n: 5, q: 4, name: "정오각형 × 4", produces: null },
    { n: 6, q: 3, name: "정육각형 × 3", produces: null },
  ];

  rows.forEach((r) => {
    const ang = interiorAngleDeg(r.n);
    const sum = r.q * ang;
    const ok = sum < 360;
    const row = document.createElement("div");
    row.className = "why-row";

    const nameEl = document.createElement("span");
    nameEl.className = "why-name";
    nameEl.textContent = r.name;

    const fEl = document.createElement("span");
    fEl.className = "why-formula";
    katex.render(
      `${r.q} \\cdot ${ang}^{\\circ} = ${sum}^{\\circ}`,
      fEl, { throwOnError: false }
    );

    const sEl = document.createElement("span");
    sEl.className = "why-status " + (ok ? "ok" : "no");
    sEl.textContent = ok
      ? `< 360° → ${r.produces || "—"}`
      : (sum === 360 ? "= 360° (평면)" : "> 360° (불가능)");

    row.appendChild(nameEl);
    row.appendChild(fEl);
    row.appendChild(sEl);
    card.appendChild(row);
  });
}

// ---------- UI 갱신 ----------
function updateActiveButton() {
  polyGrid.querySelectorAll(".poly-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.poly === state.current);
  });
}

function updateMeta() {
  const m = POLYHEDRA[state.current];
  stageOverlay.textContent = `${m.name} (${m.nameEn})`;
  topMeta.textContent = `${m.name} · V=${m.V} · E=${m.E} · F=${m.F} · V−E+F=${m.V - m.E + m.F}`;
  metaName.textContent = m.name;
  metaV.textContent = String(m.V);
  metaE.textContent = String(m.E);
  metaF.textContent = String(m.F);
}

// ---------- 이벤트 ----------
polyGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".poly-btn");
  if (!btn) return;
  const key = btn.dataset.poly;
  setPolyhedron(key);
  saveState();
});

opacitySlider.addEventListener("input", () => {
  state.opacity = parseFloat(opacitySlider.value);
  opacityVal.textContent = state.opacity.toFixed(2);
  if (currentMesh) {
    currentMesh.material.opacity = state.highlight
      ? Math.max(0.30, state.opacity * 0.55)
      : state.opacity;
  }
  saveState();
});

btnAutoRotate.addEventListener("click", () => {
  state.autoRotate = !state.autoRotate;
  controls.autoRotate = state.autoRotate;
  btnAutoRotate.classList.toggle("active", state.autoRotate);
  saveState();
});

btnHighlight.addEventListener("click", () => {
  state.highlight = !state.highlight;
  btnHighlight.classList.toggle("active", state.highlight);
  applyHighlight();
  saveState();
});

window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  let handled = false;

  if (e.key >= "1" && e.key <= "5") {
    const idx = parseInt(e.key, 10) - 1;
    setPolyhedron(POLY_KEYS[idx]);
    handled = true;
  } else if (e.key === " ") {
    state.autoRotate = !state.autoRotate;
    controls.autoRotate = state.autoRotate;
    btnAutoRotate.classList.toggle("active", state.autoRotate);
    handled = true;
  } else if (e.key === "ArrowUp") {
    state.opacity = Math.min(1.0, +(state.opacity + 0.05).toFixed(2));
    opacitySlider.value = state.opacity;
    opacityVal.textContent = state.opacity.toFixed(2);
    if (currentMesh) {
      currentMesh.material.opacity = state.highlight
        ? Math.max(0.30, state.opacity * 0.55)
        : state.opacity;
    }
    handled = true;
  } else if (e.key === "ArrowDown") {
    state.opacity = Math.max(0.20, +(state.opacity - 0.05).toFixed(2));
    opacitySlider.value = state.opacity;
    opacityVal.textContent = state.opacity.toFixed(2);
    if (currentMesh) {
      currentMesh.material.opacity = state.highlight
        ? Math.max(0.30, state.opacity * 0.55)
        : state.opacity;
    }
    handled = true;
  } else if (e.key === "r" || e.key === "R") {
    resetState();
    handled = true;
  } else if (e.key === "Tab") {
    state.highlight = !state.highlight;
    btnHighlight.classList.toggle("active", state.highlight);
    applyHighlight();
    handled = true;
  }

  if (handled) {
    e.preventDefault();
    saveState();
  }
});

function resetState() {
  state.current = "tetrahedron";
  state.opacity = 0.85;
  state.autoRotate = true;
  state.highlight = false;
  opacitySlider.value = state.opacity;
  opacityVal.textContent = state.opacity.toFixed(2);
  btnAutoRotate.classList.toggle("active", state.autoRotate);
  btnHighlight.classList.toggle("active", state.highlight);
  controls.autoRotate = state.autoRotate;
  camera.position.set(3.6, 2.6, 4.6);
  controls.target.set(0, 0, 0);
  setPolyhedron(state.current);
}

// ---------- 영속화 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      current: state.current,
      opacity: state.opacity,
      autoRotate: state.autoRotate,
      highlight: state.highlight,
    });
  } catch (_) { /* noop */ }
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (s && typeof s === "object") {
      if (POLYHEDRA[s.current]) state.current = s.current;
      if (typeof s.opacity === "number" && s.opacity >= 0.20 && s.opacity <= 1.0) {
        state.opacity = s.opacity;
      }
      if (typeof s.autoRotate === "boolean") state.autoRotate = s.autoRotate;
      if (typeof s.highlight === "boolean") state.highlight = s.highlight;
    }
  } catch (_) { /* noop */ }
  opacitySlider.value = state.opacity;
  opacityVal.textContent = state.opacity.toFixed(2);
  btnAutoRotate.classList.toggle("active", state.autoRotate);
  btnHighlight.classList.toggle("active", state.highlight);
  controls.autoRotate = state.autoRotate;
}

// ---------- 부트 ----------
async function boot() {
  await loadState();
  resize();
  await waitForKatex();
  renderCompareTable();
  renderInteriorList();
  renderWhyCard();
  setPolyhedron(state.current);
  loop();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
  });
}

boot();
