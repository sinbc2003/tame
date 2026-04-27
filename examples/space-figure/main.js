// 공간도형 — 직선·평면·정사영
// Archetype B (Neo-Brutalist) · Three.js 3D · 4 modes
//
// 모드:
//  0 — 두 직선의 위치관계 (일치/평행/한 점에서 만남/꼬인 위치)
//  1 — 직선과 평면의 위치관계 (평면 위/평행/한 점에서 만남)
//  2 — 정사영 (S' = S cos θ)
//  3 — 공간벡터 합·내적·외적

import * as THREE from "three";
import { OrbitControls } from "./.tame-vendor/three/OrbitControls.js";

// ───────────────────── 색상 (Archetype B) ─────────────────────
const COL = {
  bg: 0xF5EFE0,
  ink: 0x1A1A1A,
  hot: 0xC75D2C,        // 액센트 (직선1 / 결과)
  mustard: 0xD4A35C,    // x축, 직선1 또는 도형
  sage: 0x6B7E4E,       // z축, 직선2
  soft: 0xB89A6F,
  paper: 0xFFFCF5,
  paper2: 0xEFE7D2,
};

// ───────────────────── 상태 ─────────────────────
const TAU = 2 * Math.PI;
const EPS = 1e-6;

const state = {
  mode: 0,               // 0..3
  autoRotate: false,
  showLabels: true,
  selected: null,        // {key, axis} 활성 점 또는 null
  // 모드 0: 두 직선
  twoLines: {
    A1: new THREE.Vector3(-3, -1,  1),
    B1: new THREE.Vector3( 3,  2, -1),
    A2: new THREE.Vector3(-2,  2,  2),
    B2: new THREE.Vector3( 3, -1, -2),
  },
  // 모드 1: 직선·평면
  linePlane: {
    LA: new THREE.Vector3(-3, 1, -2),
    LB: new THREE.Vector3( 3, 2,  2),
    alphaDeg: 15,
    h: 0,
  },
  // 모드 2: 정사영
  proj: {
    thetaDeg: 30,
    size: 2.0,
    rect: true,   // true=사각형, false=삼각형
  },
  // 모드 3: 공간벡터
  vec: {
    VA: new THREE.Vector3( 3,  1,  0),
    VB: new THREE.Vector3( 1,  2,  2),
    showSum: true,
    showCross: true,
  },
};

const DEFAULTS = JSON.parse(JSON.stringify({
  mode: 0,
  autoRotate: false,
  showLabels: true,
  twoLines: { A1:[-3,-1,1], B1:[3,2,-1], A2:[-2,2,2], B2:[3,-1,-2] },
  linePlane: { LA:[-3,1,-2], LB:[3,2,2], alphaDeg:15, h:0 },
  proj: { thetaDeg:30, size:2.0, rect:true },
  vec: { VA:[3,1,0], VB:[1,2,2], showSum:true, showCross:true },
}));

// ───────────────────── Three.js 셋업 ─────────────────────
const canvas = document.getElementById("stage");
const scene = new THREE.Scene();
scene.background = new THREE.Color(COL.bg);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(7, 6, 9);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

// 베이지 톤 환경광
scene.add(new THREE.HemisphereLight(0xFFFCF5, 0x6B4F2E, 0.95));
const sun = new THREE.DirectionalLight(0xFFE4B2, 0.55);
sun.position.set(6, 10, 7);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xC75D2C, 0.18);
fill.position.set(-8, 4, -6);
scene.add(fill);

// 좌표축 (-5 ~ 5)
const AX = 5;
const axesGroup = new THREE.Group();
function makeAxisLine(from, to, color) {
  const g = new THREE.BufferGeometry().setFromPoints([from, to]);
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
}
function makeAxisArrow(dir, color) {
  return new THREE.ArrowHelper(dir.clone().normalize(), new THREE.Vector3(0,0,0), AX + 0.6, color, 0.4, 0.22);
}
axesGroup.add(makeAxisArrow(new THREE.Vector3(1,0,0), COL.mustard));
axesGroup.add(makeAxisArrow(new THREE.Vector3(0,1,0), COL.hot));
axesGroup.add(makeAxisArrow(new THREE.Vector3(0,0,1), COL.sage));
// 음의 축 (가는 회색 라인)
axesGroup.add(makeAxisLine(new THREE.Vector3(-AX,0,0), new THREE.Vector3(0,0,0), 0x999999));
axesGroup.add(makeAxisLine(new THREE.Vector3(0,-AX,0), new THREE.Vector3(0,0,0), 0x999999));
axesGroup.add(makeAxisLine(new THREE.Vector3(0,0,-AX), new THREE.Vector3(0,0,0), 0x999999));
scene.add(axesGroup);

// xy 격자 평면 (z=0)
const grid = new THREE.GridHelper(2 * AX, 10, 0x8B7355, 0xC9B68A);
grid.material.opacity = 0.45;
grid.material.transparent = true;
grid.rotation.x = Math.PI / 2; // GridHelper는 xz면을 만들기에, z=0 격자(=xy 평면)로 회전
scene.add(grid);

// OrbitControls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0, 0);

// 모드별 그룹 (전환 시 보이기/숨기기)
const groups = {
  twoLines: new THREE.Group(),
  linePlane: new THREE.Group(),
  proj: new THREE.Group(),
  vec: new THREE.Group(),
};
Object.values(groups).forEach((g) => scene.add(g));

// ───────────────────── 점 핸들 (드래그 가능) ─────────────────────
const handles = {}; // key -> {mesh, key}
function makeHandle(key, color) {
  const g = new THREE.SphereGeometry(0.18, 24, 16);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.05 });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.handleKey = key;
  // 외곽선
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(g),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  mesh.add(edges);
  return mesh;
}

// 모드 0: 두 직선 (A1, B1, A2, B2)
const line1Geo = new THREE.BufferGeometry();
const line2Geo = new THREE.BufferGeometry();
const line1 = new THREE.Line(line1Geo, new THREE.LineBasicMaterial({ color: COL.hot, linewidth: 3 }));
const line2 = new THREE.Line(line2Geo, new THREE.LineBasicMaterial({ color: COL.sage, linewidth: 3 }));
groups.twoLines.add(line1, line2);
["A1","B1"].forEach((k) => {
  const h = makeHandle(k, COL.hot);
  handles[k] = { mesh: h, key: k };
  groups.twoLines.add(h);
});
["A2","B2"].forEach((k) => {
  const h = makeHandle(k, COL.sage);
  handles[k] = { mesh: h, key: k };
  groups.twoLines.add(h);
});
// 꼬인 위치 공통수선 화살표
const skewArrowGeo = new THREE.BufferGeometry();
const skewArrowLine = new THREE.Line(skewArrowGeo,
  new THREE.LineDashedMaterial({ color: COL.ink, dashSize: 0.18, gapSize: 0.12 }));
groups.twoLines.add(skewArrowLine);
const skewFootP = makeHandle("__sP", COL.mustard); skewFootP.scale.set(0.55,0.55,0.55); skewFootP.userData.handleKey = null;
const skewFootQ = makeHandle("__sQ", COL.mustard); skewFootQ.scale.set(0.55,0.55,0.55); skewFootQ.userData.handleKey = null;
groups.twoLines.add(skewFootP, skewFootQ);
const intersectMark = makeHandle("__ix", COL.ink); intersectMark.scale.set(0.55,0.55,0.55); intersectMark.userData.handleKey = null;
groups.twoLines.add(intersectMark);

// 모드 1: 직선·평면
const planeMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 8),
  new THREE.MeshStandardMaterial({
    color: COL.mustard, roughness: 0.7, transparent: true, opacity: 0.45,
    side: THREE.DoubleSide,
  })
);
const planeEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(planeMesh.geometry),
  new THREE.LineBasicMaterial({ color: COL.ink })
);
planeMesh.add(planeEdges);
groups.linePlane.add(planeMesh);

// 평면 법선 화살표
const planeNormalArrow = new THREE.ArrowHelper(
  new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 1.2, COL.ink, 0.25, 0.16
);
groups.linePlane.add(planeNormalArrow);

const lpLineGeo = new THREE.BufferGeometry();
const lpLine = new THREE.Line(lpLineGeo, new THREE.LineBasicMaterial({ color: COL.hot, linewidth: 3 }));
groups.linePlane.add(lpLine);
["LA","LB"].forEach((k) => {
  const h = makeHandle(k, COL.hot);
  handles[k] = { mesh: h, key: k };
  groups.linePlane.add(h);
});
const lpIntersect = makeHandle("__lpix", COL.ink); lpIntersect.scale.set(0.55,0.55,0.55); lpIntersect.userData.handleKey = null;
groups.linePlane.add(lpIntersect);

// 모드 2: 정사영
const projGroup = groups.proj;
// 그림자 평면 (z=0의 큰 평면)
const projPlaneMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({
    color: COL.paper2, roughness: 0.95, transparent: true, opacity: 0.6,
    side: THREE.DoubleSide,
  })
);
projPlaneMesh.rotation.x = -Math.PI / 2; // z=0 -> xz로 표시되지 않으니 y=0 평면으로
// 변경: 그림자 평면을 y=0 (수평 바닥)로 사용 (시연 직관 ↑)
projPlaneMesh.position.set(0, 0, 0);
projGroup.add(projPlaneMesh);
const projPlaneEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(projPlaneMesh.geometry),
  new THREE.LineBasicMaterial({ color: COL.ink })
);
projPlaneMesh.add(projPlaneEdges);
// 빛 방향 화살표 (상→하)
const lightArrow = new THREE.ArrowHelper(
  new THREE.Vector3(0,-1,0), new THREE.Vector3(0,4.5,0), 4.5, COL.hot, 0.45, 0.28
);
projGroup.add(lightArrow);

// 도형 (재생성)
let shapeMesh = null;
let shapeEdges = null;
let shadowMesh = null;
let shadowEdges = null;
const projConnectors = new THREE.Group();
projGroup.add(projConnectors);

// 모드 3: 공간벡터
const vecGroup = groups.vec;
let arrowA = null, arrowB = null, arrowSum = null, arrowCross = null;
const parallelogramGeo = new THREE.BufferGeometry();
const parallelogramMat = new THREE.MeshStandardMaterial({
  color: COL.mustard, roughness: 0.7, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
});
const parallelogramMesh = new THREE.Mesh(parallelogramGeo, parallelogramMat);
vecGroup.add(parallelogramMesh);
const parallelogramEdges = new THREE.LineSegments(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: COL.ink })
);
vecGroup.add(parallelogramEdges);
["VA","VB"].forEach((k) => {
  const h = makeHandle(k, k === "VA" ? COL.hot : COL.sage);
  handles[k] = { mesh: h, key: k };
  vecGroup.add(h);
});

// ───────────────────── 렌더 마킹 ─────────────────────
let dirty = true;
function markDirty() { dirty = true; }

function setMode(m) {
  state.mode = m;
  for (const k of Object.keys(groups)) groups[k].visible = false;
  if (m === 0) groups.twoLines.visible = true;
  if (m === 1) groups.linePlane.visible = true;
  if (m === 2) groups.proj.visible = true;
  if (m === 3) groups.vec.visible = true;
  // 활성 점 해제
  state.selected = null;
  syncModeUI();
  syncInputs();
  recompute();
  renderFormulas();
  saveState();
  markDirty();
}

// ───────────────────── 위치관계 분류 ─────────────────────
function classifyTwoLines(A1, B1, A2, B2) {
  const d1 = new THREE.Vector3().subVectors(B1, A1);
  const d2 = new THREE.Vector3().subVectors(B2, A2);
  const w0 = new THREE.Vector3().subVectors(A1, A2);
  const a = d1.dot(d1);
  const b = d1.dot(d2);
  const c = d2.dot(d2);
  const d = d1.dot(w0);
  const e = d2.dot(w0);
  const denom = a * c - b * b; // |d1|^2|d2|^2 sin^2θ

  // 평행 또는 일치
  if (Math.abs(denom) < EPS || d1.length() < EPS || d2.length() < EPS) {
    // 평행. 일치인지 검사 — A1이 직선2 위에 있는지
    const t = d2.length() > EPS ? -e / c : 0;
    const closestOnL2 = new THREE.Vector3().copy(A2).addScaledVector(d2, t);
    const dist = closestOnL2.distanceTo(A1);
    if (dist < 1e-3) return { type: "coincident", distance: 0, P: A1.clone(), Q: closestOnL2 };
    return { type: "parallel", distance: dist, P: A1.clone(), Q: closestOnL2 };
  }

  const sc = (b * e - c * d) / denom;
  const tc = (a * e - b * d) / denom;
  const P = new THREE.Vector3().copy(A1).addScaledVector(d1, sc);
  const Q = new THREE.Vector3().copy(A2).addScaledVector(d2, tc);
  const dist = P.distanceTo(Q);
  if (dist < 5e-3) return { type: "intersect", distance: 0, P, Q };
  return { type: "skew", distance: dist, P, Q };
}

function classifyLinePlane(LA, LB, plane) {
  // plane: { normal, point }
  const dir = new THREE.Vector3().subVectors(LB, LA);
  const n = plane.normal;
  const denom = dir.dot(n);
  const w = new THREE.Vector3().subVectors(LA, plane.point);
  const num = -w.dot(n);
  if (Math.abs(denom) < EPS) {
    // 직선과 평면 평행. 직선 위 한 점이 평면 위에 있는가?
    if (Math.abs(num) < 1e-3) return { type: "on-plane" };
    return { type: "parallel" };
  }
  const t = num / denom;
  const P = new THREE.Vector3().copy(LA).addScaledVector(dir, t);
  return { type: "intersect", point: P };
}

// ───────────────────── 모드별 재계산 ─────────────────────
function setLineGeometry(line, A, B, extend = 6) {
  const dir = new THREE.Vector3().subVectors(B, A);
  if (dir.length() < EPS) {
    line.geometry.setFromPoints([A.clone(), B.clone()]);
    return;
  }
  const u = dir.clone().normalize();
  const P0 = A.clone().addScaledVector(u, -extend);
  const P1 = B.clone().addScaledVector(u,  extend);
  line.geometry.setFromPoints([P0, P1]);
}

function recomputeTwoLines() {
  const { A1, B1, A2, B2 } = state.twoLines;
  handles.A1.mesh.position.copy(A1);
  handles.B1.mesh.position.copy(B1);
  handles.A2.mesh.position.copy(A2);
  handles.B2.mesh.position.copy(B2);
  setLineGeometry(line1, A1, B1);
  setLineGeometry(line2, A2, B2);

  const cls = classifyTwoLines(A1, B1, A2, B2);
  // 공통수선 / 교점 / 거리 표시
  skewArrowLine.visible = false;
  skewFootP.visible = false;
  skewFootQ.visible = false;
  intersectMark.visible = false;

  if (cls.type === "skew") {
    skewArrowLine.geometry.setFromPoints([cls.P, cls.Q]);
    skewArrowLine.computeLineDistances();
    skewArrowLine.visible = true;
    skewFootP.position.copy(cls.P); skewFootP.visible = true;
    skewFootQ.position.copy(cls.Q); skewFootQ.visible = true;
  } else if (cls.type === "intersect") {
    intersectMark.position.copy(cls.P);
    intersectMark.visible = true;
  } else if (cls.type === "parallel") {
    // 두 직선 사이 평행 거리도 화살표로
    skewArrowLine.geometry.setFromPoints([cls.P, cls.Q]);
    skewArrowLine.computeLineDistances();
    skewArrowLine.visible = true;
    skewFootP.position.copy(cls.P); skewFootP.visible = true;
    skewFootQ.position.copy(cls.Q); skewFootQ.visible = true;
  }
  return cls;
}

function planeFromAlphaH(alphaDeg, h) {
  // 평면: 법선이 (sin α, cos α, 0)인 평면 (즉 y축에서 α만큼 기울어진 평면)
  // 더 직관적으로, 법선 = (sinα, cosα, 0), 점 = (0, h, 0)
  const a = (alphaDeg * Math.PI) / 180;
  const n = new THREE.Vector3(Math.sin(a), Math.cos(a), 0).normalize();
  const point = new THREE.Vector3(0, h, 0);
  return { normal: n, point };
}

function recomputeLinePlane() {
  const { LA, LB, alphaDeg, h } = state.linePlane;
  handles.LA.mesh.position.copy(LA);
  handles.LB.mesh.position.copy(LB);
  setLineGeometry(lpLine, LA, LB);

  const plane = planeFromAlphaH(alphaDeg, h);
  // 평면 메시 위치/회전 — 기본은 법선 (0,0,1)이므로, (sinα, cosα, 0)으로 회전시킴
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    plane.normal
  );
  planeMesh.quaternion.copy(q);
  planeMesh.position.copy(plane.point);

  // 법선 화살표
  planeNormalArrow.position.copy(plane.point);
  planeNormalArrow.setDirection(plane.normal);

  const cls = classifyLinePlane(LA, LB, plane);
  lpIntersect.visible = false;
  if (cls.type === "intersect") {
    lpIntersect.position.copy(cls.point);
    lpIntersect.visible = true;
  }
  return cls;
}

function buildShape(rect, size) {
  // 도형은 평면 z=0 위에 있다고 가정하고, theta로 y축 방향(또는 x축)으로 기울임
  let pts;
  if (rect) {
    pts = [
      new THREE.Vector3(-size/2, 0, -size/2),
      new THREE.Vector3( size/2, 0, -size/2),
      new THREE.Vector3( size/2, 0,  size/2),
      new THREE.Vector3(-size/2, 0,  size/2),
    ];
  } else {
    const r = size / Math.sqrt(2);
    pts = [
      new THREE.Vector3( 0,            0,  r),
      new THREE.Vector3(-r * 0.866,    0, -r/2),
      new THREE.Vector3( r * 0.866,    0, -r/2),
    ];
  }
  return pts;
}

function recomputeProj() {
  const { thetaDeg, size, rect } = state.proj;
  // 기존 메시 정리
  if (shapeMesh) { projGroup.remove(shapeMesh); shapeMesh.geometry.dispose(); shapeMesh.material.dispose(); }
  if (shapeEdges) { projGroup.remove(shapeEdges); shapeEdges.geometry.dispose(); shapeEdges.material.dispose(); }
  if (shadowMesh) { projGroup.remove(shadowMesh); shadowMesh.geometry.dispose(); shadowMesh.material.dispose(); }
  if (shadowEdges) { projGroup.remove(shadowEdges); shadowEdges.geometry.dispose(); shadowEdges.material.dispose(); }
  while (projConnectors.children.length) {
    const c = projConnectors.children.pop();
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }

  const t = (thetaDeg * Math.PI) / 180;
  // 도형 원본 점 (수평) → x축 중심으로 t 만큼 회전 → 위로 들어 올림
  const liftY = 1.6;
  const baseLocalPts = buildShape(rect, size);
  const rotMat = new THREE.Matrix4().makeRotationX(t);
  const transMat = new THREE.Matrix4().makeTranslation(0, liftY, 0);
  const M = new THREE.Matrix4().multiplyMatrices(transMat, rotMat);
  const worldPts = baseLocalPts.map(p => p.clone().applyMatrix4(M));
  // 그림자 = y 좌표만 0
  const shadowPts = worldPts.map(p => new THREE.Vector3(p.x, 0.001, p.z));

  // 도형 mesh
  const shapeGeom = new THREE.BufferGeometry();
  if (rect) {
    shapeGeom.setFromPoints([
      worldPts[0], worldPts[1], worldPts[2],
      worldPts[0], worldPts[2], worldPts[3],
    ]);
  } else {
    shapeGeom.setFromPoints([worldPts[0], worldPts[1], worldPts[2]]);
  }
  shapeGeom.computeVertexNormals();
  shapeMesh = new THREE.Mesh(
    shapeGeom,
    new THREE.MeshStandardMaterial({ color: COL.hot, roughness: 0.6, side: THREE.DoubleSide })
  );
  projGroup.add(shapeMesh);
  // 외곽선 (도형 둘레)
  const ringPts = [...worldPts, worldPts[0]];
  shapeEdges = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  projGroup.add(shapeEdges);

  // 그림자 mesh
  const shadowGeom = new THREE.BufferGeometry();
  if (rect) {
    shadowGeom.setFromPoints([
      shadowPts[0], shadowPts[1], shadowPts[2],
      shadowPts[0], shadowPts[2], shadowPts[3],
    ]);
  } else {
    shadowGeom.setFromPoints([shadowPts[0], shadowPts[1], shadowPts[2]]);
  }
  shadowGeom.computeVertexNormals();
  shadowMesh = new THREE.Mesh(
    shadowGeom,
    new THREE.MeshStandardMaterial({
      color: COL.ink, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
    })
  );
  projGroup.add(shadowMesh);
  const shadowRing = [...shadowPts, shadowPts[0]];
  shadowEdges = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(shadowRing),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  projGroup.add(shadowEdges);

  // 도형 → 그림자 연결선 (각 꼭짓점에서 수직)
  worldPts.forEach((wp, i) => {
    const sp = shadowPts[i];
    const lineGeo = new THREE.BufferGeometry().setFromPoints([wp, sp]);
    const dashed = new THREE.LineDashedMaterial({ color: COL.soft, dashSize: 0.12, gapSize: 0.08 });
    const ln = new THREE.Line(lineGeo, dashed);
    ln.computeLineDistances();
    projConnectors.add(ln);
  });

  // 면적
  const areaSrc = computePolyArea(worldPts);
  const areaDst = computePolyArea(shadowPts);
  return { areaSrc, areaDst, theta: t };
}

function computePolyArea(pts) {
  // 일반 다각형(평면 위 가정 — 정사영이라 평면). 셰이뢰스 기반.
  if (pts.length < 3) return 0;
  const n = pts.length;
  const cross = new THREE.Vector3();
  for (let i = 1; i < n - 1; i++) {
    const v1 = new THREE.Vector3().subVectors(pts[i], pts[0]);
    const v2 = new THREE.Vector3().subVectors(pts[i + 1], pts[0]);
    const c = new THREE.Vector3().crossVectors(v1, v2);
    cross.add(c);
  }
  return 0.5 * cross.length();
}

function recomputeVec() {
  const { VA, VB, showSum, showCross } = state.vec;
  handles.VA.mesh.position.copy(VA);
  handles.VB.mesh.position.copy(VB);

  // 기존 화살표 제거
  [arrowA, arrowB, arrowSum, arrowCross].forEach((a) => { if (a) vecGroup.remove(a); });
  arrowA = arrowB = arrowSum = arrowCross = null;

  const lenA = VA.length();
  const lenB = VB.length();
  const dot = VA.dot(VB);
  const cross = new THREE.Vector3().crossVectors(VA, VB);
  const lenCross = cross.length();

  if (lenA > EPS) {
    arrowA = new THREE.ArrowHelper(VA.clone().normalize(), new THREE.Vector3(), lenA, COL.hot, 0.32, 0.18);
    vecGroup.add(arrowA);
  }
  if (lenB > EPS) {
    arrowB = new THREE.ArrowHelper(VB.clone().normalize(), new THREE.Vector3(), lenB, COL.sage, 0.32, 0.18);
    vecGroup.add(arrowB);
  }

  if (showSum && lenA > EPS && lenB > EPS) {
    const sumV = new THREE.Vector3().addVectors(VA, VB);
    const lenS = sumV.length();
    if (lenS > EPS) {
      arrowSum = new THREE.ArrowHelper(sumV.clone().normalize(), new THREE.Vector3(), lenS, COL.mustard, 0.32, 0.18);
      vecGroup.add(arrowSum);
    }
    // 평행사변형
    const O = new THREE.Vector3();
    const P = VA.clone();
    const Q = sumV.clone();
    const R = VB.clone();
    const pgGeom = new THREE.BufferGeometry();
    pgGeom.setFromPoints([O, P, Q, O, Q, R]);
    pgGeom.computeVertexNormals();
    parallelogramMesh.geometry.dispose();
    parallelogramMesh.geometry = pgGeom;
    parallelogramMesh.visible = true;
    const ringGeom = new THREE.BufferGeometry();
    ringGeom.setFromPoints([O, P, Q, R, O]);
    parallelogramEdges.geometry.dispose();
    parallelogramEdges.geometry = ringGeom;
    parallelogramEdges.visible = true;
  } else {
    parallelogramMesh.visible = false;
    parallelogramEdges.visible = false;
  }

  if (showCross && lenCross > EPS) {
    arrowCross = new THREE.ArrowHelper(cross.clone().normalize(), new THREE.Vector3(), lenCross, COL.ink, 0.32, 0.18);
    vecGroup.add(arrowCross);
  }

  return { lenA, lenB, dot, cross, lenCross };
}

// ───────────────────── 통합 재계산 ─────────────────────
let lastResult = null;
function recompute() {
  if (state.mode === 0) lastResult = recomputeTwoLines();
  else if (state.mode === 1) lastResult = recomputeLinePlane();
  else if (state.mode === 2) lastResult = recomputeProj();
  else if (state.mode === 3) lastResult = recomputeVec();
  renderStatus();
  markDirty();
}

// ───────────────────── 라벨/상태/수식 ─────────────────────
const overlay = document.getElementById("stageOverlay");
const statusMain = document.getElementById("statusMain");
const statusEq = document.getElementById("statusEq");

function fmt(n, d = 2) { return Number(n).toFixed(d); }
function fmtVec(v) { return `(${fmt(v.x,1)}, ${fmt(v.y,1)}, ${fmt(v.z,1)})`; }

function renderStatus() {
  const showLabels = state.showLabels;
  const r = lastResult || {};
  let mainText = "—";
  let eqHtml = "";
  let overlayHtml = "";
  if (state.mode === 0) {
    const labels = {
      coincident: "일치 (두 직선이 같음)",
      parallel: "평행 (만나지 않음)",
      intersect: "한 점에서 만남",
      skew: "꼬인 위치 (평행도 X · 만나지도 X)",
    };
    mainText = labels[r.type] || "—";
    if (showLabels) {
      const aDir = new THREE.Vector3().subVectors(state.twoLines.B1, state.twoLines.A1);
      const bDir = new THREE.Vector3().subVectors(state.twoLines.B2, state.twoLines.A2);
      eqHtml = `
        <div class="item"><span class="lbl">d_1</span><span>${fmtVec(aDir)}</span></div>
        <div class="item"><span class="lbl">d_2</span><span>${fmtVec(bDir)}</span></div>
        <div class="item"><span class="lbl">거리</span><span>${fmt(r.distance ?? 0, 3)}</span></div>
      `;
    }
    if (r.type === "skew") overlayHtml = `<b>꼬인 위치</b><br>두 직선 사이 거리 = ${fmt(r.distance,3)}`;
    else if (r.type === "intersect") overlayHtml = `<b>한 점에서 만남</b><br>교점 ≈ ${fmtVec(r.P)}`;
    else if (r.type === "parallel") overlayHtml = `<b>평행</b><br>평행 거리 = ${fmt(r.distance,3)}`;
    else if (r.type === "coincident") overlayHtml = `<b>일치</b>`;
  } else if (state.mode === 1) {
    const labels = {
      "on-plane": "직선이 평면 위에 있음",
      "parallel": "평면과 평행 (만나지 않음)",
      "intersect": "한 점에서 만남",
    };
    mainText = labels[r.type] || "—";
    const dir = new THREE.Vector3().subVectors(state.linePlane.LB, state.linePlane.LA);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">방향</span><span>${fmtVec(dir)}</span></div>
        <div class="item"><span class="lbl">평면 기울기</span><span>α = ${state.linePlane.alphaDeg}°</span></div>
        ${r.point ? `<div class="item"><span class="lbl">교점</span><span>${fmtVec(r.point)}</span></div>` : ""}
      `;
    }
    if (r.type === "intersect") overlayHtml = `<b>한 점에서 만남</b><br>교점 ≈ ${fmtVec(r.point)}`;
    else overlayHtml = `<b>${labels[r.type]}</b>`;
  } else if (state.mode === 2) {
    const cosT = Math.cos(r.theta || 0);
    mainText = `S' = S cos θ — θ=${state.proj.thetaDeg}°  cos θ=${fmt(cosT,3)}`;
    document.getElementById("srcArea").textContent = fmt(r.areaSrc, 2);
    document.getElementById("dstArea").textContent = fmt(r.areaDst, 2);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">S</span><span>${fmt(r.areaSrc,3)}</span></div>
        <div class="item"><span class="lbl">cos θ</span><span>${fmt(cosT,3)}</span></div>
        <div class="item"><span class="lbl">S·cos θ</span><span>${fmt(r.areaSrc * cosT, 3)}</span></div>
        <div class="item"><span class="lbl">S' (계산)</span><span>${fmt(r.areaDst, 3)}</span></div>
      `;
    }
    overlayHtml = `<b>정사영 면적</b><br>S = ${fmt(r.areaSrc,2)} → S' = ${fmt(r.areaDst,2)} (= S·cos θ)`;
  } else if (state.mode === 3) {
    const angle = (r.lenA * r.lenB > EPS) ? Math.acos(Math.max(-1, Math.min(1, r.dot / (r.lenA * r.lenB)))) : 0;
    mainText = `|a|=${fmt(r.lenA,2)}  |b|=${fmt(r.lenB,2)}  a·b=${fmt(r.dot,2)}  ∠=${fmt((angle*180)/Math.PI,1)}°`;
    document.getElementById("vecLenA").textContent = fmt(r.lenA, 2);
    document.getElementById("vecLenB").textContent = fmt(r.lenB, 2);
    document.getElementById("vecDot").textContent = fmt(r.dot, 2);
    document.getElementById("vecCrossLen").textContent = fmt(r.lenCross, 2);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">a</span><span>${fmtVec(state.vec.VA)}</span></div>
        <div class="item"><span class="lbl">b</span><span>${fmtVec(state.vec.VB)}</span></div>
        <div class="item"><span class="lbl">a×b</span><span>${fmtVec(r.cross)}</span></div>
      `;
    }
    overlayHtml = `<b>벡터 연산</b><br>a·b = ${fmt(r.dot,2)}, |a×b| = ${fmt(r.lenCross,2)}`;
  }
  statusMain.textContent = mainText;
  statusEq.innerHTML = eqHtml;
  overlay.innerHTML = overlayHtml;
  overlay.style.display = overlayHtml ? "block" : "none";
}

// ───────────────────── KaTeX 수식 카드 ─────────────────────
const FORMULAS = [
  { id: "f-dist",   label: "공간 두 점 거리",
    tex: "d=\\sqrt{(x_2-x_1)^2+(y_2-y_1)^2+(z_2-z_1)^2}" },
  { id: "f-skew",   label: "꼬인 위치 두 직선 거리",
    tex: "d=\\dfrac{|(\\vec{P_2}-\\vec{P_1})\\cdot(\\vec{d_1}\\times\\vec{d_2})|}{|\\vec{d_1}\\times\\vec{d_2}|}" },
  { id: "f-plane",  label: "평면의 방정식",
    tex: "ax+by+cz+d=0" },
  { id: "f-proj",   label: "정사영 면적",
    tex: "S'=S\\cos\\theta" },
  { id: "f-sum",    label: "벡터 합",
    tex: "\\vec{a}+\\vec{b}=(a_1+b_1,\\,a_2+b_2,\\,a_3+b_3)" },
  { id: "f-dot",    label: "내적 (스칼라)",
    tex: "\\vec{a}\\cdot\\vec{b}=|\\vec{a}||\\vec{b}|\\cos\\theta=a_1b_1+a_2b_2+a_3b_3" },
  { id: "f-cross",  label: "외적 (벡터·오른손 법칙)",
    tex: "\\vec{a}\\times\\vec{b}=\\bigl(a_2b_3-a_3b_2,\\,a_3b_1-a_1b_3,\\,a_1b_2-a_2b_1\\bigr)" },
];

function renderFormulas() {
  if (!window.katex) {
    setTimeout(renderFormulas, 50);
    return;
  }
  const fb = document.getElementById("formulaBlock");
  let html = "";
  for (const f of FORMULAS) {
    html += `<div class="row"><div class="mono" style="font-size:11px;opacity:0.7;letter-spacing:0.04em;text-transform:uppercase">${f.label}</div><div id="${f.id}"></div></div>`;
  }
  fb.innerHTML = html;
  for (const f of FORMULAS) {
    const el = document.getElementById(f.id);
    try { window.katex.render(f.tex, el, { displayMode: true, throwOnError: false }); } catch {}
  }
}

const MODE_TIPS = [
  "두 직선의 끝점을 드래그(또는 입력)하여 일치/평행/한 점에서 만남/꼬인 위치를 만들어 보자. 꼬인 위치일 때 두 직선 사이 최단 거리(공통수선)이 점선으로 표시된다.",
  "직선의 두 점과 평면(기울기 α, 높이 h)을 조절하면 평면 위/평행/한 점에서 만남이 자동 분류된다. 평면 법선이 함께 표시된다.",
  "도형이 평면 위에 있을 때, 평면에 대한 도형의 기울기 θ를 0°에서 90° 가까이 키우면 그림자 면적이 S·cos θ로 줄어드는 모습을 직접 본다.",
  "두 벡터 a, b의 끝점을 드래그하면 합 a+b(평행사변형), 내적 a·b(스칼라), 외적 a×b(수직 벡터·오른손 법칙)가 즉시 갱신된다.",
];

function syncModeUI() {
  document.querySelectorAll(".mode-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.mode) === state.mode);
  });
  document.querySelectorAll(".ctrl-block").forEach((b, i) => {
    b.classList.toggle("active", i === state.mode);
  });
  const pill = document.getElementById("modePill");
  const labels = ["[1] 두 직선", "[2] 직선·평면", "[3] 정사영", "[4] 공간벡터"];
  pill.textContent = labels[state.mode];
  document.getElementById("modeTip").textContent = MODE_TIPS[state.mode];
}

// ───────────────────── 입력 ↔ 상태 동기 ─────────────────────
function getPointByKey(key) {
  if (["A1","B1","A2","B2"].includes(key)) return state.twoLines[key];
  if (["LA","LB"].includes(key)) return state.linePlane[key];
  if (["VA","VB"].includes(key)) return state.vec[key];
  return null;
}

function syncInputs() {
  document.querySelectorAll(".pt-input").forEach((el) => {
    const key = el.dataset.key;
    const axis = Number(el.dataset.axis);
    const p = getPointByKey(key);
    if (!p) return;
    const v = [p.x, p.y, p.z][axis];
    el.value = fmt(v, 1);
  });
  document.getElementById("planeAlpha").value = state.linePlane.alphaDeg;
  document.getElementById("planeAlphaVal").textContent = state.linePlane.alphaDeg;
  document.getElementById("planeH").value = state.linePlane.h;
  document.getElementById("planeHVal").textContent = fmt(state.linePlane.h, 1);
  document.getElementById("theta").value = state.proj.thetaDeg;
  document.getElementById("thetaVal").textContent = state.proj.thetaDeg;
  document.getElementById("shapeSize").value = state.proj.size;
  document.getElementById("shapeSizeVal").textContent = fmt(state.proj.size, 1);
  document.getElementById("shapeKind").textContent = `도형: ${state.proj.rect ? "사각형" : "삼각형"}`;
  document.getElementById("shapeKind").classList.toggle("on", state.proj.rect);
  document.getElementById("showSum").classList.toggle("on", state.vec.showSum);
  document.getElementById("showCross").classList.toggle("on", state.vec.showCross);
  document.getElementById("autoRotate").textContent = `자동 회전: ${state.autoRotate ? "ON" : "OFF"}`;
  document.getElementById("autoRotate").classList.toggle("on", state.autoRotate);
  document.getElementById("showLabels").textContent = `수치 표시: ${state.showLabels ? "ON" : "OFF"}`;
  document.getElementById("showLabels").classList.toggle("on", state.showLabels);
  document.querySelectorAll(".pt-input").forEach((el) => {
    el.classList.toggle("active", state.selected && state.selected.key === el.dataset.key && state.selected.axis === Number(el.dataset.axis));
  });
}

// ───────────────────── 이벤트 ─────────────────────
document.querySelectorAll(".mode-btn").forEach((b) => {
  b.addEventListener("click", () => setMode(Number(b.dataset.mode)));
});

document.getElementById("autoRotate").addEventListener("click", () => {
  state.autoRotate = !state.autoRotate;
  controls.autoRotate = state.autoRotate;
  controls.autoRotateSpeed = 1.4;
  syncInputs(); markDirty(); saveState();
});
document.getElementById("showLabels").addEventListener("click", () => {
  state.showLabels = !state.showLabels;
  syncInputs(); renderStatus(); saveState();
});
document.getElementById("resetBtn").addEventListener("click", () => resetCurrentMode());

document.querySelectorAll(".pt-input").forEach((el) => {
  el.addEventListener("focus", () => {
    state.selected = { key: el.dataset.key, axis: Number(el.dataset.axis) };
    syncInputs();
  });
  el.addEventListener("change", () => {
    const v = parseFloat(el.value);
    if (Number.isNaN(v)) return;
    const p = getPointByKey(el.dataset.key);
    if (!p) return;
    const a = Number(el.dataset.axis);
    if (a === 0) p.x = v;
    if (a === 1) p.y = v;
    if (a === 2) p.z = v;
    recompute(); saveState();
  });
});

document.getElementById("planeAlpha").addEventListener("input", (e) => {
  state.linePlane.alphaDeg = Number(e.target.value);
  document.getElementById("planeAlphaVal").textContent = state.linePlane.alphaDeg;
  recompute(); saveState();
});
document.getElementById("planeH").addEventListener("input", (e) => {
  state.linePlane.h = Number(e.target.value);
  document.getElementById("planeHVal").textContent = fmt(state.linePlane.h, 1);
  recompute(); saveState();
});
document.getElementById("theta").addEventListener("input", (e) => {
  state.proj.thetaDeg = Number(e.target.value);
  document.getElementById("thetaVal").textContent = state.proj.thetaDeg;
  recompute(); saveState();
});
document.getElementById("shapeSize").addEventListener("input", (e) => {
  state.proj.size = Number(e.target.value);
  document.getElementById("shapeSizeVal").textContent = fmt(state.proj.size, 1);
  recompute(); saveState();
});
document.getElementById("shapeKind").addEventListener("click", () => {
  state.proj.rect = !state.proj.rect;
  syncInputs(); recompute(); saveState();
});
document.getElementById("showSum").addEventListener("click", () => {
  state.vec.showSum = !state.vec.showSum;
  syncInputs(); recompute(); saveState();
});
document.getElementById("showCross").addEventListener("click", () => {
  state.vec.showCross = !state.vec.showCross;
  syncInputs(); recompute(); saveState();
});

// ───────────────────── 캔버스 점 클릭 → 활성 점 ─────────────────────
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const meshes = Object.values(handles).map(h => h.mesh).filter(m => m.visible !== false && m.parent && m.parent.visible);
  const hits = raycaster.intersectObjects(meshes, false);
  if (hits.length > 0) {
    const m = hits[0].object;
    const k = m.userData.handleKey;
    if (k) {
      state.selected = { key: k, axis: 0 };
      syncInputs();
    }
  }
});

// ───────────────────── 키보드 ─────────────────────
const STEP = 0.5;
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { setMode(0); e.preventDefault(); return; }
  if (e.key === "2") { setMode(1); e.preventDefault(); return; }
  if (e.key === "3") { setMode(2); e.preventDefault(); return; }
  if (e.key === "4") { setMode(3); e.preventDefault(); return; }
  if (e.key === " ") {
    state.autoRotate = !state.autoRotate;
    controls.autoRotate = state.autoRotate;
    syncInputs(); saveState();
    e.preventDefault();
    return;
  }
  if (e.key === "r" || e.key === "R") { resetCurrentMode(); e.preventDefault(); return; }

  // 활성 점 이동
  let dx = 0, dy = 0, dz = 0;
  const step = e.shiftKey ? STEP * 2 : STEP;
  if (e.key === "ArrowLeft")  dx = -step;
  else if (e.key === "ArrowRight") dx =  step;
  else if (e.key === "ArrowUp")    dy =  step;
  else if (e.key === "ArrowDown")  dy = -step;
  else if (e.key === "PageUp")     dz =  step;
  else if (e.key === "PageDown")   dz = -step;
  else return;

  if (state.selected) {
    const p = getPointByKey(state.selected.key);
    if (p) {
      p.x += dx; p.y += dy; p.z += dz;
      // 범위 제한 [-5, 5]
      p.x = Math.max(-5, Math.min(5, p.x));
      p.y = Math.max(-5, Math.min(5, p.y));
      p.z = Math.max(-5, Math.min(5, p.z));
      recompute(); syncInputs(); saveState();
      e.preventDefault();
    }
  } else {
    // 모드 2일 때 활성 점이 없으면 theta 슬라이더 조정
    if (state.mode === 2 && (dx !== 0 || dy !== 0)) {
      state.proj.thetaDeg = Math.max(0, Math.min(89, state.proj.thetaDeg + (dx + dy) * 4));
      recompute(); syncInputs(); saveState();
      e.preventDefault();
    }
  }
});

function resetCurrentMode() {
  if (state.mode === 0) {
    state.twoLines.A1.set(...DEFAULTS.twoLines.A1);
    state.twoLines.B1.set(...DEFAULTS.twoLines.B1);
    state.twoLines.A2.set(...DEFAULTS.twoLines.A2);
    state.twoLines.B2.set(...DEFAULTS.twoLines.B2);
  } else if (state.mode === 1) {
    state.linePlane.LA.set(...DEFAULTS.linePlane.LA);
    state.linePlane.LB.set(...DEFAULTS.linePlane.LB);
    state.linePlane.alphaDeg = DEFAULTS.linePlane.alphaDeg;
    state.linePlane.h = DEFAULTS.linePlane.h;
  } else if (state.mode === 2) {
    state.proj.thetaDeg = DEFAULTS.proj.thetaDeg;
    state.proj.size = DEFAULTS.proj.size;
    state.proj.rect = DEFAULTS.proj.rect;
  } else if (state.mode === 3) {
    state.vec.VA.set(...DEFAULTS.vec.VA);
    state.vec.VB.set(...DEFAULTS.vec.VB);
    state.vec.showSum = DEFAULTS.vec.showSum;
    state.vec.showCross = DEFAULTS.vec.showCross;
  }
  syncInputs(); recompute(); saveState();
}

// ───────────────────── 리사이즈 ─────────────────────
function resize() {
  const r = canvas.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
  renderer.setSize(r.width, r.height, false);
  markDirty();
}
const ro = new ResizeObserver(resize);
ro.observe(canvas);
window.addEventListener("resize", resize);

// ───────────────────── rAF 루프 ─────────────────────
function loop() {
  if (controls.update()) markDirty();    // damping이 변하면 dirty
  if (state.autoRotate) markDirty();
  if (dirty) {
    renderer.render(scene, camera);
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ───────────────────── window.tame 통합 ─────────────────────
function saveState() {
  if (!window.tame || !window.tame.storage) return;
  const s = {
    mode: state.mode,
    autoRotate: state.autoRotate,
    showLabels: state.showLabels,
    twoLines: {
      A1: state.twoLines.A1.toArray(),
      B1: state.twoLines.B1.toArray(),
      A2: state.twoLines.A2.toArray(),
      B2: state.twoLines.B2.toArray(),
    },
    linePlane: {
      LA: state.linePlane.LA.toArray(),
      LB: state.linePlane.LB.toArray(),
      alphaDeg: state.linePlane.alphaDeg,
      h: state.linePlane.h,
    },
    proj: { ...state.proj },
    vec: {
      VA: state.vec.VA.toArray(),
      VB: state.vec.VB.toArray(),
      showSum: state.vec.showSum,
      showCross: state.vec.showCross,
    },
  };
  try { window.tame.storage.set("state", s); } catch {}
}

function restoreState(s) {
  if (!s) return;
  if (typeof s.mode === "number") state.mode = s.mode;
  if (typeof s.autoRotate === "boolean") state.autoRotate = s.autoRotate;
  if (typeof s.showLabels === "boolean") state.showLabels = s.showLabels;
  if (s.twoLines) {
    state.twoLines.A1.fromArray(s.twoLines.A1);
    state.twoLines.B1.fromArray(s.twoLines.B1);
    state.twoLines.A2.fromArray(s.twoLines.A2);
    state.twoLines.B2.fromArray(s.twoLines.B2);
  }
  if (s.linePlane) {
    state.linePlane.LA.fromArray(s.linePlane.LA);
    state.linePlane.LB.fromArray(s.linePlane.LB);
    state.linePlane.alphaDeg = s.linePlane.alphaDeg;
    state.linePlane.h = s.linePlane.h;
  }
  if (s.proj) Object.assign(state.proj, s.proj);
  if (s.vec) {
    state.vec.VA.fromArray(s.vec.VA);
    state.vec.VB.fromArray(s.vec.VB);
    state.vec.showSum = s.vec.showSum;
    state.vec.showCross = s.vec.showCross;
  }
  controls.autoRotate = state.autoRotate;
}

if (window.tame && window.tame.events && window.tame.events.on) {
  window.tame.events.on("activate", async () => {
    try {
      const last = await window.tame.storage.get("state");
      if (last) {
        restoreState(last);
        setMode(state.mode);
      }
    } catch {}
  });
}

// ───────────────────── 부트 ─────────────────────
setMode(state.mode);
syncInputs();
recompute();
renderFormulas();
resize();
loop();
