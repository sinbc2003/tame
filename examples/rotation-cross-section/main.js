// 회전체의 단면 — 평면으로 자르면 (Tier 1 .eduapp, Archetype B Brutalist, 3D)
// 좌측 3D: 입체 + 절단 평면 / 우측 2D: 그 평면 위 단면 윤곽

import * as THREE from "three";
import { OrbitControls } from "./.tame-vendor/three/OrbitControls.js";

// ===== 색 =====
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

// ===== 입체 파라미터 (반경·높이) =====
// 단위: 3D 월드 단위, [-2, 2] 정도 큐브에 들어맞도록.
const SOLID = {
  cyl:    { r: 1.2, h: 2.6 },                        // 원기둥
  cone:   { rBase: 1.4, h: 2.6, apexY: 1.4 },        // 원뿔 (꼭지가 위)
  sphere: { r: 1.5 },                                // 구
  torus:  { R: 1.2, r: 0.45 },                       // 원환체
};

const PRESET_ORDER = ["cyl", "cone", "sphere", "torus"];
const PRESET_LABEL = {
  cyl: "원기둥", cone: "원뿔", sphere: "구", torus: "도넛(원환체)",
};
const PRESET_PILL = {
  cyl: "CYLINDER", cone: "CONE", sphere: "SPHERE", torus: "TORUS",
};

// 단면(영문 / 한글)
const CUT_NAME = {
  circle:     "원",
  ellipse:    "타원",
  parabola:   "포물선",
  hyperbola:  "쌍곡선",
  rect:       "직사각형",
  triangle:   "이등변삼각형",
  empty:      "공집합 (평면이 입체 밖)",
  point:      "점",
  cassini:    "카시니 난형선",
  lemniscate: "렘니스케이트",
  ring:       "원환 (두 원)",
  twoCircles: "두 원",
};

// 핵심 공식 카드 (5개+)
const FORMULAS = [
  { id: "cyl",       nm: "원기둥 부피",   tex: "V = \\pi r^2 h" },
  { id: "cone",      nm: "원뿔 부피",     tex: "V = \\tfrac{1}{3}\\pi r^2 h" },
  { id: "sphere",    nm: "구 부피",       tex: "V = \\tfrac{4}{3}\\pi r^3" },
  { id: "circle",    nm: "원 (단면)",     tex: "x^2 + y^2 = r^2" },
  { id: "ellipse",   nm: "타원 (단면)",   tex: "\\tfrac{x^2}{a^2} + \\tfrac{y^2}{b^2} = 1" },
  { id: "conic",     nm: "원뿔 단면 e",   tex: "e = \\tfrac{\\sin\\theta}{\\sin\\alpha}" },
  { id: "lemnis",    nm: "렘니스케이트",  tex: "(x^2+y^2)^2 = 2c^2(x^2-y^2)" },
];

// ===== DOM =====
const stageCanvas = document.getElementById("stage");
const crossCanvas = document.getElementById("crossCanvas");
const crossCtx = crossCanvas.getContext("2d");

const angleSlider = document.getElementById("angle");
const angleValEl = document.getElementById("angleVal");
const posSlider = document.getElementById("pos");
const posValEl = document.getElementById("posVal");
const autoRotateChk = document.getElementById("autoRotate");
const autoToggleEl = document.getElementById("autoToggle");
const showSolidChk = document.getElementById("showSolid");
const solidToggleEl = document.getElementById("solidToggle");

const presetsEl = document.getElementById("presets");
const currentFormulaEl = document.getElementById("currentFormula");
const formulasListEl = document.getElementById("formulasList");
const modePill = document.getElementById("modePill");
const cutPill = document.getElementById("cutPill");

const statShape = document.getElementById("statShape");
const statCut = document.getElementById("statCut");
const statAngle = document.getElementById("statAngle");
const statFormula = document.getElementById("statFormula");
const crossNameEl = document.getElementById("crossName");

const quickH = document.getElementById("quickH");
const quickV = document.getElementById("quickV");
const quick45 = document.getElementById("quick45");

// ===== 상태 =====
const state = {
  preset: "cyl",
  angleDeg: 0,    // 0° = 수평(축에 수직), 90° = 수직(축 포함)
  posUnit: 0,     // -150 ~ 150 → 평면이 원점에서 떨어진 거리 ( /100 )
  autoRotate: true,
  showSolid: true,
};

// 평면 정의: 평면은 (0,0,0)에서 거리 d, 법선 n에 의해 결정.
// 회전체의 회전축은 항상 y축. 평면 법선을 (sinθ·cosφ, cosθ, sinθ·sinφ)로 두면,
// θ=0 → 법선 = +y → 평면이 xz평면(축에 수직, 수평 단면).
// θ=90° → 법선 = +x → 평면이 yz평면(축 포함, 수직 단면).
// 자동 회전은 입체 자체를 y축 둘레로 돌릴 뿐 평면은 고정.

// ===== 3D 씬 =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(COLOR.bg);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(3.6, 2.6, 5.2);

const renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);

scene.add(new THREE.HemisphereLight(COLOR.hemiSky, COLOR.hemiGround, 0.95));
const sun = new THREE.DirectionalLight(0xC75D2C, 0.55);
sun.position.set(5, 8, 6);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xFFFCF5, 0.35);
fill.position.set(-5, 4, -3);
scene.add(fill);

// 회전축 (y축)
const axisGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, -2.4, 0),
  new THREE.Vector3(0,  2.4, 0),
]);
scene.add(new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: COLOR.ink })));

// 바닥 가이드
const floorGeo = new THREE.RingGeometry(0.0, 1.8, 64);
const floorMat = new THREE.MeshBasicMaterial({
  color: 0xEFE7D2, side: THREE.DoubleSide, transparent: true, opacity: 0.45,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.65;
scene.add(floor);

// 입체 그룹 (y축 회전 자체 회전 가능)
const solidGroup = new THREE.Group();
scene.add(solidGroup);

let solidMesh = null;
let solidEdges = null;

// 절단 평면 그룹 (입체와 별도로 축 정렬, 자동 회전과 무관)
const planeGroup = new THREE.Group();
scene.add(planeGroup);

// 단면 곡선(3D 안에 그릴 강조 표시)
const cutOutlineGroup = new THREE.Group();
scene.add(cutOutlineGroup);

// OrbitControls
const orbit = new OrbitControls(camera, stageCanvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.target.set(0, 0, 0);

// ===== 입체 빌드 =====
function disposeSolid() {
  if (solidMesh) {
    solidGroup.remove(solidMesh);
    solidMesh.geometry.dispose();
    solidMesh.material.dispose();
    solidMesh = null;
  }
  if (solidEdges) {
    solidGroup.remove(solidEdges);
    solidEdges.geometry.dispose();
    solidEdges.material.dispose();
    solidEdges = null;
  }
}

function buildSolid() {
  disposeSolid();
  let geo;
  switch (state.preset) {
    case "cyl": {
      const { r, h } = SOLID.cyl;
      geo = new THREE.CylinderGeometry(r, r, h, 64, 1, false);
      break;
    }
    case "cone": {
      const { rBase, h } = SOLID.cone;
      // 꼭지가 위(+y), 밑면이 아래
      geo = new THREE.ConeGeometry(rBase, h, 64, 1, false);
      // ConeGeometry는 기본으로 꼭짓점이 위(+y/2), 밑면이 아래(-y/2)
      break;
    }
    case "sphere": {
      const { r } = SOLID.sphere;
      geo = new THREE.SphereGeometry(r, 48, 32);
      break;
    }
    case "torus": {
      const { R, r } = SOLID.torus;
      geo = new THREE.TorusGeometry(R, r, 24, 96);
      // TorusGeometry는 기본 z축 둘레. 회전축을 y로 만들기 위해 회전.
      geo.rotateX(Math.PI / 2);
      break;
    }
  }
  const mat = new THREE.MeshStandardMaterial({
    color: COLOR.mustard,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: state.showSolid ? 0.55 : 0.0,
    depthWrite: state.showSolid,
  });
  solidMesh = new THREE.Mesh(geo, mat);
  solidGroup.add(solidMesh);

  if (state.showSolid) {
    const edgesGeo = new THREE.EdgesGeometry(geo, 16);
    const edgesMat = new THREE.LineBasicMaterial({ color: COLOR.ink });
    solidEdges = new THREE.LineSegments(edgesGeo, edgesMat);
    solidGroup.add(solidEdges);
  }
}

// ===== 절단 평면 =====
function planeNormal() {
  // angleDeg: 0° → +y, 90° → +x (xz평면 기준 y축에서 기울임)
  const t = (state.angleDeg / 180) * Math.PI;
  return new THREE.Vector3(Math.sin(t), Math.cos(t), 0).normalize();
}
function planeDistance() {
  return state.posUnit / 100; // -1.5 ~ 1.5
}

function buildPlane() {
  while (planeGroup.children.length) {
    const c = planeGroup.children[0];
    planeGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
  const n = planeNormal();
  const d = planeDistance();

  const size = 4.2;
  const planeGeo = new THREE.PlaneGeometry(size, size, 1, 1);
  const planeMat = new THREE.MeshBasicMaterial({
    color: COLOR.hot, side: THREE.DoubleSide,
    transparent: true, opacity: 0.18,
  });
  const planeMesh = new THREE.Mesh(planeGeo, planeMat);

  // PlaneGeometry는 기본 +z 법선을 가짐 → n에 정렬
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  planeMesh.quaternion.copy(q);
  planeMesh.position.copy(n.clone().multiplyScalar(d));
  planeGroup.add(planeMesh);

  // 평면 외곽선
  const eGeo = new THREE.EdgesGeometry(planeGeo);
  const eMat = new THREE.LineBasicMaterial({ color: COLOR.hot });
  const edge = new THREE.LineSegments(eGeo, eMat);
  edge.quaternion.copy(q);
  edge.position.copy(planeMesh.position);
  planeGroup.add(edge);

  // 법선 벡터 라인 (검정)
  const nLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0).add(n.clone().multiplyScalar(d)),
    new THREE.Vector3(0, 0, 0).add(n.clone().multiplyScalar(d + 0.5)),
  ]);
  planeGroup.add(new THREE.Line(nLineGeo, new THREE.LineBasicMaterial({ color: COLOR.ink })));
}

// ===== 단면 분류 + 2D 폴리라인 계산 =====
// 모든 계산은 입체의 "정지 좌표계"에서 수행. 자동 회전은 시각 효과만.
//
// 평면 위 좌표계: u, v (평면 위 두 단위 벡터)
// 평면의 점 P = O + u·X + v·Y (O = d·n, X·Y는 평면 위 정규직교 기저)

function planeBasis() {
  const n = planeNormal();
  // u = n과 직교하는 적당한 벡터
  let u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(n.x) > 0.9) u.set(0, 1, 0);
  u = u.clone().sub(n.clone().multiplyScalar(u.dot(n))).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  return { O: n.clone().multiplyScalar(planeDistance()), u, v, n };
}

// 한 평면점 (s, t) → 월드점
function planePoint(basis, s, t) {
  return basis.O.clone()
    .add(basis.u.clone().multiplyScalar(s))
    .add(basis.v.clone().multiplyScalar(t));
}

// ===== 단면 계산 ===================================================
// 결과: { kind, polylines: [[ [s,t], ... ], ...], info: {...} }
//
// 모든 입체에 대해 평면 위에서 sampling으로 "내부/경계" 판정 → marching squares 식
// 단순화. 입체별로 해석적 식이 명확한 경우 먼저 처리.
// =================================================================

function classifyAndExtractCut() {
  switch (state.preset) {
    case "cyl":    return cutCylinder();
    case "cone":   return cutCone();
    case "sphere": return cutSphere();
    case "torus":  return cutTorus();
  }
}

// 일반: 평면 위 그리드에서 입체 내부 판정 → marching squares
function marchingFromInsideFn(insideFn, halfExtent = 2.2, N = 80) {
  // grid: G[i][j] = inside? at (s, t)
  const grid = [];
  const ss = [];
  const tt = [];
  for (let i = 0; i <= N; i++) {
    const s = -halfExtent + (2 * halfExtent * i) / N;
    ss.push(s);
  }
  for (let j = 0; j <= N; j++) {
    const t = -halfExtent + (2 * halfExtent * j) / N;
    tt.push(t);
  }
  for (let i = 0; i <= N; i++) {
    grid.push([]);
    for (let j = 0; j <= N; j++) {
      grid[i].push(insideFn(ss[i], tt[j]));
    }
  }
  // 경계 추출: 인접 셀에서 inside 변하는 곳을 선분으로 (간단 근사)
  const segs = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const a = grid[i][j];
      const b = grid[i + 1][j];
      const c = grid[i + 1][j + 1];
      const d = grid[i][j + 1];
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const s0 = ss[i], s1 = ss[i + 1];
      const t0 = tt[j], t1 = tt[j + 1];
      // 셀 중앙을 잇는 짧은 선분 (단순화)
      // 4개 변에서 부호변화점들을 모음
      const pts = [];
      if (a !== b) pts.push([(s0 + s1) / 2, t0]);
      if (b !== c) pts.push([s1, (t0 + t1) / 2]);
      if (c !== d) pts.push([(s0 + s1) / 2, t1]);
      if (d !== a) pts.push([s0, (t0 + t1) / 2]);
      if (pts.length === 2) {
        segs.push([pts[0], pts[1]]);
      } else if (pts.length === 4) {
        // saddle: 두 짝
        segs.push([pts[0], pts[1]]);
        segs.push([pts[2], pts[3]]);
      }
    }
  }
  return chainSegments(segs);
}

// 짧은 선분들을 폴리라인으로 연결
function chainSegments(segs) {
  // 매우 단순: 각 선분의 끝점을 키로 그리프 매칭
  const KEY = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  const adj = new Map();
  function add(p, q) {
    const k = KEY(p);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push(q);
  }
  for (const [a, b] of segs) { add(a, b); add(b, a); }
  const visited = new Set();
  const polylines = [];
  function eatEdge(a, b) {
    const ka = KEY(a), kb = KEY(b);
    const list = adj.get(ka);
    if (list) {
      const idx = list.findIndex(p => KEY(p) === kb);
      if (idx >= 0) list.splice(idx, 1);
    }
    const list2 = adj.get(kb);
    if (list2) {
      const idx = list2.findIndex(p => KEY(p) === ka);
      if (idx >= 0) list2.splice(idx, 1);
    }
  }
  for (const [a0] of segs) {
    let k = KEY(a0);
    if (visited.has(k)) continue;
    if (!adj.has(k) || adj.get(k).length === 0) continue;
    const line = [a0];
    let cur = a0;
    while (true) {
      const nbrs = adj.get(KEY(cur));
      if (!nbrs || nbrs.length === 0) break;
      const next = nbrs[0];
      eatEdge(cur, next);
      line.push(next);
      cur = next;
      if (KEY(cur) === KEY(a0)) break;
      if (line.length > 5000) break;
    }
    polylines.push(line);
    visited.add(KEY(a0));
  }
  return polylines;
}

// ----- 원기둥 -----
function cutCylinder() {
  const { r, h } = SOLID.cyl;
  const basis = planeBasis();
  const insideFn = (s, t) => {
    const p = planePoint(basis, s, t);
    return (p.x * p.x + p.z * p.z <= r * r) && (p.y >= -h / 2 && p.y <= h / 2);
  };
  const polylines = marchingFromInsideFn(insideFn, 2.2, 90);

  // 분류
  const a = state.angleDeg;
  let kind;
  let info = "";
  if (a < 0.5) {
    // 수평: 원
    kind = "circle";
    const d = planeDistance();
    if (Math.abs(d) > h / 2) kind = "empty";
    else info = `반지름 ${r.toFixed(2)}`;
  } else if (Math.abs(90 - a) < 0.5) {
    // 수직: 직사각형 (평면이 축 포함)
    kind = "rect";
  } else {
    // 빗 단면: 원기둥과 평면이 교차하는 영역
    // 평면이 양쪽 밑면을 모두 자르지 않으면 타원, 자르면 직사각/타원 잘린 모양
    // 단순 분류: 평면 위 단면 폭 추정으로 판정
    kind = (polylines.length === 1) ? "ellipse" : "rect";
    if (polylines.length === 0) kind = "empty";
  }
  return { kind, polylines, info };
}

// ----- 원뿔 -----
function cutCone() {
  const { rBase, h, apexY } = SOLID.cone;
  // ConeGeometry: 꼭짓점 (0, h/2, 0), 밑면 (반경 rBase, y = -h/2)
  const yApex = h / 2;
  const yBase = -h / 2;
  const slope = rBase / h; // r(y) = slope * (yApex - y)
  const basis = planeBasis();
  const insideFn = (s, t) => {
    const p = planePoint(basis, s, t);
    if (p.y > yApex || p.y < yBase) return false;
    const r = slope * (yApex - p.y);
    return p.x * p.x + p.z * p.z <= r * r;
  };
  const polylines = marchingFromInsideFn(insideFn, 2.2, 100);

  // 분류 — 모선의 반각 α (축과 모선 사이): tan α = rBase / h
  const alphaRad = Math.atan(rBase / h);
  const alphaDeg = (alphaRad * 180) / Math.PI;
  const theta = state.angleDeg; // 평면이 축에 대해 기운 각도 (0 = 축 수직, 90 = 축 포함)
  // 원뿔 단면 분류 기준: 평면이 축과 이루는 각 β = 90° - θ
  // β > α: 원/타원 (β=90이면 원, 그 외 타원)
  // β = α: 포물선
  // β < α: 쌍곡선
  const beta = 90 - theta;
  let kind;
  if (Math.abs(beta - 90) < 0.5) kind = "circle";
  else if (beta > alphaDeg + 0.5) kind = "ellipse";
  else if (Math.abs(beta - alphaDeg) < 1.0) kind = "parabola";
  else kind = "hyperbola";
  // 평면이 꼭짓점 지나면 점/선
  if (polylines.length === 0) kind = "empty";
  // 이심률 (정성적)
  const e = Math.sin(theta * Math.PI / 180) / Math.sin(alphaRad);
  const info = `e ≈ ${e.toFixed(2)}, α=${alphaDeg.toFixed(0)}°`;
  return { kind, polylines, info };
}

// ----- 구 -----
function cutSphere() {
  const { r } = SOLID.sphere;
  const d = Math.abs(planeDistance());
  const polylines = [];
  if (d < r) {
    const rho = Math.sqrt(r * r - d * d);
    // 평면 위 원 (s²+t²=ρ²)
    const N = 96;
    const line = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      line.push([rho * Math.cos(a), rho * Math.sin(a)]);
    }
    polylines.push(line);
    return { kind: "circle", polylines, info: `반지름 ${rho.toFixed(2)}` };
  } else if (Math.abs(d - r) < 0.005) {
    return { kind: "point", polylines: [], info: "접점" };
  }
  return { kind: "empty", polylines: [], info: "" };
}

// ----- 도넛(원환체) -----
function cutTorus() {
  const { R, r } = SOLID.torus;
  // y축 둘레 도넛: 점 (x, y, z)이 토러스 내부 ⇔ (sqrt(x²+z²) - R)² + y² ≤ r²
  const basis = planeBasis();
  const insideFn = (s, t) => {
    const p = planePoint(basis, s, t);
    const rho = Math.sqrt(p.x * p.x + p.z * p.z);
    return (rho - R) * (rho - R) + p.y * p.y <= r * r;
  };
  const polylines = marchingFromInsideFn(insideFn, 2.2, 110);

  // 분류 (정성적)
  const a = state.angleDeg;
  let kind = "cassini";
  if (a < 0.5) {
    // 수평 단면
    const d = Math.abs(planeDistance());
    if (d < r) {
      kind = "ring"; // 두 원 (안쪽·바깥쪽)
    } else if (Math.abs(d - r) < 0.01) {
      kind = "circle"; // 한 점에서 접하는 한 원
    } else {
      kind = "empty";
    }
  } else if (Math.abs(state.angleDeg - 90) < 0.5) {
    // 수직 단면 (축 포함)
    kind = "twoCircles"; // 두 단면 원
  } else {
    // 빗 단면 — 일반적으로 카시니 난형선 / 빌라르소 원
    // 평면이 도넛에 접할 때 렘니스케이트 (특정 위치)
    const d = Math.abs(planeDistance());
    // 빌라르소 평면: 평면이 도넛의 안쪽 원과 바깥쪽 원에 동시 접함
    // 근사: |d| ≈ 0 이고 각도가 적당히 클 때 렘니스케이트 가능
    if (d < 0.05 && state.angleDeg > 30 && state.angleDeg < 70) {
      kind = "lemniscate";
    } else {
      kind = "cassini";
    }
  }
  if (polylines.length === 0) kind = "empty";
  return { kind, polylines, info: "" };
}

// ===== 단면 시각화 — 우측 2D 캔버스 =====
let cw = 0, ch = 0;
function fitCrossCanvas() {
  const rect = crossCanvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = window.devicePixelRatio || 1;
  crossCanvas.width = Math.max(2, Math.floor(rect.width * dpr));
  crossCanvas.height = Math.max(2, Math.floor(rect.height * dpr));
  crossCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cw = rect.width;
  ch = rect.height;
}

function drawCross(result) {
  fitCrossCanvas();
  const w = cw, h = ch;
  const ctx = crossCtx;
  ctx.clearRect(0, 0, w, h);

  // 종이
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);

  // 모눈
  const half = 2.2;
  const sx = w / (2 * half);
  const sy = h / (2 * half);
  const cx = w / 2;
  const cy = h / 2;
  function toPx(s, t) { return [cx + s * sx, cy - t * sy]; }

  // grid 옅은 라인
  ctx.strokeStyle = "rgba(26,26,26,0.08)";
  ctx.lineWidth = 1;
  for (let g = -2; g <= 2; g += 0.5) {
    const [gx] = toPx(g, 0);
    const [, gy] = toPx(0, g);
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }
  // 강조 축
  ctx.strokeStyle = "rgba(26,26,26,0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();

  // 폴리라인 채우기 + 외곽선
  if (result && result.polylines && result.polylines.length > 0) {
    // 채우기 (노랑)
    ctx.fillStyle = "rgba(212, 163, 92, 0.55)";
    ctx.beginPath();
    for (const line of result.polylines) {
      for (let i = 0; i < line.length; i++) {
        const [s, t] = line[i];
        const [px, py] = toPx(s, t);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    ctx.fill("evenodd");

    // 외곽선 (검정 굵게)
    ctx.strokeStyle = "#1A1A1A";
    ctx.lineWidth = 4;
    for (const line of result.polylines) {
      ctx.beginPath();
      for (let i = 0; i < line.length; i++) {
        const [s, t] = line[i];
        const [px, py] = toPx(s, t);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 액센트 (주홍 얇은 위)
    ctx.strokeStyle = "#C75D2C";
    ctx.lineWidth = 2;
    for (const line of result.polylines) {
      ctx.beginPath();
      for (let i = 0; i < line.length; i++) {
        const [s, t] = line[i];
        const [px, py] = toPx(s, t);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else {
    // 비어 있음 안내
    ctx.fillStyle = "rgba(26,26,26,0.5)";
    ctx.font = "bold 14px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.fillText("평면이 입체 밖 (단면 없음)", w / 2, h / 2);
  }

  // 타이틀
  ctx.fillStyle = "#1A1A1A";
  ctx.font = "bold 11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  const cn = CUT_NAME[result?.kind] ?? "?";
  ctx.fillText("단면: " + cn, 14, h - 12);
}

// ===== 3D 단면 윤곽 라인 (입체-평면 교선) =====
function rebuildCutOutline(result) {
  while (cutOutlineGroup.children.length) {
    const c = cutOutlineGroup.children[0];
    cutOutlineGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
  if (!result || !result.polylines) return;
  const basis = planeBasis();
  for (const line of result.polylines) {
    const verts = [];
    for (const [s, t] of line) {
      const p = planePoint(basis, s, t);
      verts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(verts);
    const mat = new THREE.LineBasicMaterial({ color: COLOR.hot });
    cutOutlineGroup.add(new THREE.Line(geo, mat));
  }
}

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
  refreshAll();
});

// ===== KaTeX 렌더 =====
function currentFormulaForKind(kind) {
  switch (kind) {
    case "circle":     return { nm: "원", tex: "x^2 + y^2 = r^2" };
    case "ellipse":    return { nm: "타원", tex: "\\tfrac{x^2}{a^2} + \\tfrac{y^2}{b^2} = 1" };
    case "parabola":   return { nm: "포물선", tex: "y = ax^2" };
    case "hyperbola":  return { nm: "쌍곡선", tex: "\\tfrac{x^2}{a^2} - \\tfrac{y^2}{b^2} = 1" };
    case "rect":       return { nm: "직사각형", tex: "|x| \\le r,\\ |y| \\le \\tfrac{h}{2}" };
    case "triangle":   return { nm: "이등변삼각형", tex: "\\text{원뿔의 축 포함 단면}" };
    case "cassini":    return { nm: "카시니 난형선", tex: "|PF_1| \\cdot |PF_2| = b^2" };
    case "lemniscate": return { nm: "렘니스케이트", tex: "(x^2+y^2)^2 = 2c^2(x^2-y^2)" };
    case "ring":       return { nm: "원환 (두 원)", tex: "\\rho_1^2 \\le x^2+z^2 \\le \\rho_2^2" };
    case "twoCircles": return { nm: "두 원", tex: "(x \\mp R)^2 + y^2 = r^2" };
    case "point":      return { nm: "점", tex: "\\{(0,0)\\}" };
    case "empty":      return { nm: "공집합", tex: "\\varnothing" };
    default:           return { nm: "?", tex: "?" };
  }
}

function renderKatex(kind) {
  if (typeof window.katex === "undefined") return;
  const cur = currentFormulaForKind(kind);
  currentFormulaEl.innerHTML = "";
  const lbl = document.createElement("div");
  lbl.className = "fnm";
  lbl.textContent = cur.nm;
  currentFormulaEl.appendChild(lbl);
  const eq = document.createElement("div");
  window.katex.render(cur.tex, eq, { displayMode: true, throwOnError: false });
  currentFormulaEl.appendChild(eq);

  // 모든 공식 리스트
  formulasListEl.innerHTML = "";
  for (const f of FORMULAS) {
    const item = document.createElement("div");
    const isActive =
      (f.id === state.preset) ||
      (f.id === kind) ||
      (f.id === "conic" && state.preset === "cone") ||
      (f.id === "lemnis" && kind === "lemniscate");
    item.className = "item" + (isActive ? " active" : "");
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = f.nm;
    item.appendChild(nm);
    const eqEl = document.createElement("div");
    window.katex.render(f.tex, eqEl, { displayMode: false, throwOnError: false });
    item.appendChild(eqEl);
    formulasListEl.appendChild(item);
  }

  // 상태바 식
  statFormula.textContent = cur.tex
    .replace(/\\tfrac/g, "")
    .replace(/\\le/g, "≤")
    .replace(/\\cdot/g, "·")
    .replace(/\\varnothing/g, "∅")
    .replace(/\\mp/g, "∓")
    .replace(/\{/g, "")
    .replace(/\}/g, "")
    .replace(/\^2/g, "²")
    .replace(/\\\\/g, " ")
    .slice(0, 28);
}

// ===== 상태 갱신 =====
function setActivePreset(id) {
  state.preset = id;
  presetsEl.querySelectorAll(".preset-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.preset === id);
  });
}

function refreshAll() {
  buildSolid();
  buildPlane();
  const result = classifyAndExtractCut();
  drawCross(result);
  rebuildCutOutline(result);
  updateUI(result);
}

function updateUI(result) {
  const cn = CUT_NAME[result?.kind] ?? "?";
  statShape.textContent = PRESET_LABEL[state.preset];
  statCut.textContent = cn;
  statAngle.textContent = state.angleDeg + "°";
  angleValEl.textContent = state.angleDeg + "°";
  posValEl.textContent = (state.posUnit / 100).toFixed(2);
  modePill.textContent = PRESET_PILL[state.preset];
  cutPill.textContent = (result?.kind ?? "?").toUpperCase();
  crossNameEl.textContent = cn;
  renderKatex(result?.kind ?? "circle");
}

// ===== 영속화 =====
let saveTimer = null;
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    window.tame.storage.set("state", {
      preset: state.preset,
      angleDeg: state.angleDeg,
      posUnit: state.posUnit,
      autoRotate: state.autoRotate,
      showSolid: state.showSolid,
    });
  }, 200);
}
async function restoreStateAsync() {
  if (!window.tame || !window.tame.storage) return;
  try {
    const s = await window.tame.storage.get("state");
    if (!s) return;
    if (s.preset && PRESET_ORDER.includes(s.preset)) state.preset = s.preset;
    if (typeof s.angleDeg === "number") state.angleDeg = clampInt(s.angleDeg, 0, 90);
    if (typeof s.posUnit === "number") state.posUnit = clampInt(s.posUnit, -150, 150);
    if (typeof s.autoRotate === "boolean") state.autoRotate = s.autoRotate;
    if (typeof s.showSolid === "boolean") state.showSolid = s.showSolid;
    angleSlider.value = String(state.angleDeg);
    posSlider.value = String(state.posUnit);
    autoRotateChk.checked = state.autoRotate;
    autoToggleEl.classList.toggle("on", state.autoRotate);
    showSolidChk.checked = state.showSolid;
    solidToggleEl.classList.toggle("on", state.showSolid);
    setActivePreset(state.preset);
    refreshAll();
  } catch (err) {
    if (window.tame && window.tame.log) window.tame.log.warn("restore failed", { err: String(err) });
  }
}
function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(v))); }

// ===== 이벤트 =====
presetsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".preset-btn");
  if (!btn) return;
  const id = btn.dataset.preset;
  if (!id) return;
  setActivePreset(id);
  refreshAll();
  saveState();
});

angleSlider.addEventListener("input", () => {
  state.angleDeg = parseInt(angleSlider.value, 10);
  refreshAll();
  saveState();
});
posSlider.addEventListener("input", () => {
  state.posUnit = parseInt(posSlider.value, 10);
  refreshAll();
  saveState();
});
quickH.addEventListener("click", () => { setAngle(0); });
quickV.addEventListener("click", () => { setAngle(90); });
quick45.addEventListener("click", () => { setAngle(45); });

function setAngle(a) {
  state.angleDeg = clampInt(a, 0, 90);
  angleSlider.value = String(state.angleDeg);
  refreshAll();
  saveState();
}

autoToggleEl.addEventListener("click", () => {
  state.autoRotate = !state.autoRotate;
  autoRotateChk.checked = state.autoRotate;
  autoToggleEl.classList.toggle("on", state.autoRotate);
  saveState();
});
solidToggleEl.addEventListener("click", () => {
  state.showSolid = !state.showSolid;
  showSolidChk.checked = state.showSolid;
  solidToggleEl.classList.toggle("on", state.showSolid);
  refreshAll();
  saveState();
});

document.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
  if (e.key >= "1" && e.key <= "4") {
    const idx = parseInt(e.key, 10) - 1;
    const id = PRESET_ORDER[idx];
    if (id) {
      setActivePreset(id);
      refreshAll();
      saveState();
      e.preventDefault();
    }
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const delta = e.shiftKey ? 10 : 2;
    state.angleDeg = clampInt(state.angleDeg + (e.key === "ArrowLeft" ? -delta : delta), 0, 90);
    angleSlider.value = String(state.angleDeg);
    refreshAll();
    saveState();
    e.preventDefault();
    return;
  }
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    const delta = e.shiftKey ? 20 : 5;
    state.posUnit = clampInt(state.posUnit + (e.key === "ArrowDown" ? -delta : delta), -150, 150);
    posSlider.value = String(state.posUnit);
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
  if (e.key === "r" || e.key === "R") {
    setActivePreset("cyl");
    state.angleDeg = 0;
    state.posUnit = 0;
    state.autoRotate = true;
    state.showSolid = true;
    angleSlider.value = "0";
    posSlider.value = "0";
    autoRotateChk.checked = true; autoToggleEl.classList.add("on");
    showSolidChk.checked = true; solidToggleEl.classList.add("on");
    refreshAll();
    saveState();
    e.preventDefault();
    return;
  }
});

// ===== 자동 회전 (입체만) =====
let lastT = performance.now();
function tick(now) {
  const dt = (now - lastT) / 1000;
  lastT = now;
  if (state.autoRotate) {
    solidGroup.rotation.y += dt * 0.4;
  }
  orbit.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ===== 부팅 =====
function boot() {
  resizeStage();
  fitCrossCanvas();
  refreshAll();
  if (window.tame && window.tame.events) {
    window.tame.events.on("activate", async () => {
      if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app?.id });
      await restoreStateAsync();
      resizeStage();
      fitCrossCanvas();
      refreshAll();
    });
  }
  setTimeout(() => refreshAll(), 60);
  setTimeout(() => refreshAll(), 250);
  requestAnimationFrame(tick);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
