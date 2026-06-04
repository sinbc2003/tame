// 공간도형 — 직선·평면·정사영
// Archetype B (Neo-Brutalist) · Three.js 3D · 4 modes
//
// 모드:
//  0 — 두 직선의 위치관계 (일치/평행/한 점에서 만남/꼬인 위치)
//  1 — 직선과 평면의 위치관계 (평면 위/평행/한 점에서 만남)
//  2 — 정사영 (S' = S cos θ)
//  3 — 공간벡터 합·내적·외적
//
// 구조 (refactor 0.3.0):
//   §0  공통 인프라 — Three.js 동적 import / 색상·상태 / 공통 유틸 / 셋업
//   §1  모드 0 — 두 직선의 위치관계 (init·update·dispose·draw2D)
//   §2  모드 1 — 직선과 평면의 위치관계
//   §3  모드 2 — 정사영
//   §4  모드 3 — 공간벡터
//   §5  공통 라우터·UI·이벤트·렌더 루프·storage·부트
//
// F7 패치: Three.js / OrbitControls 동적 import 실패 시(.tame-vendor 미배포 환경 — file:// 등)
// 모듈 본체가 끊기지 않도록 하고, 2D 축소 투영(아이소메트릭) 폴백 렌더러로 핵심 시각화를 보장한다.

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §0  공통 인프라                                                        ║
// ╚══════════════════════════════════════════════════════════════════════╝

// ───────────────────── Three.js 동적 import ─────────────────────
let THREE = null;
let OrbitControls = null;
let THREE_OK = false;
try {
  THREE = await import("three");
  // import * as 형태로 들어와도 namespace 그대로 사용
  try {
    const m = await import("./.tame-vendor/three/OrbitControls.js");
    OrbitControls = m.OrbitControls || m.default || null;
  } catch (_) {
    OrbitControls = null;
  }
  THREE_OK = !!(THREE && THREE.Vector3);
} catch (_) {
  THREE = null;
  OrbitControls = null;
  THREE_OK = false;
}

// 2D 폴백 전용 Vector3 (THREE 미가용 시 state 초기화에 필요)
function makeVec3(x, y, z) {
  if (THREE_OK) return new THREE.Vector3(x, y, z);
  return {
    x, y, z,
    set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; },
    copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; },
    clone() { return makeVec3(this.x, this.y, this.z); },
    fromArray(a) { this.x = a[0]; this.y = a[1]; this.z = a[2]; return this; },
    toArray() { return [this.x, this.y, this.z]; },
    length() { return Math.hypot(this.x, this.y, this.z); },
    distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); },
    dot(o) { return this.x * o.x + this.y * o.y + this.z * o.z; },
    addVectors(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; },
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; },
    crossVectors(a, b) {
      const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z;
      this.x = ay * bz - az * by;
      this.y = az * bx - ax * bz;
      this.z = ax * by - ay * bx;
      return this;
    },
    addScaledVector(o, s) { this.x += o.x * s; this.y += o.y * s; this.z += o.z * s; return this; },
    normalize() { const L = this.length(); if (L > 0) { this.x /= L; this.y /= L; this.z /= L; } return this; },
  };
}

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

// ───────────────────── 상수 ─────────────────────
const TAU = 2 * Math.PI;
const EPS = 1e-6;

// ───────────────────── 상태 ─────────────────────
const state = {
  mode: 0,               // 0..3
  autoRotate: false,
  showLabels: true,
  selected: null,        // {key, axis} 활성 점 또는 null
  // 모드 0: 두 직선
  twoLines: {
    A1: makeVec3(-3, -1,  1),
    B1: makeVec3( 3,  2, -1),
    A2: makeVec3(-2,  2,  2),
    B2: makeVec3( 3, -1, -2),
  },
  // 모드 1: 직선·평면
  linePlane: {
    LA: makeVec3(-3, 1, -2),
    LB: makeVec3( 3, 2,  2),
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
    VA: makeVec3( 3,  1,  0),
    VB: makeVec3( 1,  2,  2),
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

// ───────────────────── 공통 유틸 ─────────────────────
function fmt(n, d = 2) { return Number(n).toFixed(d); }
function fmtVec(v) { return `(${fmt(v.x,1)}, ${fmt(v.y,1)}, ${fmt(v.z,1)})`; }

// 직선 geometry — A→B 방향으로 양쪽 extend
function setLineGeometry(line, A, B, extend = 6) {
  if (!THREE_OK || !line) return;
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

// 두 직선 위치관계 분류
function classifyTwoLines(A1, B1, A2, B2) {
  const d1 = makeVec3(0,0,0).subVectors(B1, A1);
  const d2 = makeVec3(0,0,0).subVectors(B2, A2);
  const w0 = makeVec3(0,0,0).subVectors(A1, A2);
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
    const closestOnL2 = makeVec3(0,0,0).copy(A2).addScaledVector(d2, t);
    const dist = closestOnL2.distanceTo(A1);
    if (dist < 1e-3) return { type: "coincident", distance: 0, P: A1.clone(), Q: closestOnL2 };
    return { type: "parallel", distance: dist, P: A1.clone(), Q: closestOnL2 };
  }

  const sc = (b * e - c * d) / denom;
  const tc = (a * e - b * d) / denom;
  const P = makeVec3(0,0,0).copy(A1).addScaledVector(d1, sc);
  const Q = makeVec3(0,0,0).copy(A2).addScaledVector(d2, tc);
  const dist = P.distanceTo(Q);
  if (dist < 5e-3) return { type: "intersect", distance: 0, P, Q };
  return { type: "skew", distance: dist, P, Q };
}

// 직선·평면 위치관계 분류
function classifyLinePlane(LA, LB, plane) {
  // plane: { normal, point }
  const dir = makeVec3(0,0,0).subVectors(LB, LA);
  const n = plane.normal;
  const denom = dir.dot(n);
  const w = makeVec3(0,0,0).subVectors(LA, plane.point);
  const num = -w.dot(n);
  if (Math.abs(denom) < EPS) {
    if (Math.abs(num) < 1e-3) return { type: "on-plane" };
    return { type: "parallel" };
  }
  const t = num / denom;
  const P = makeVec3(0,0,0).copy(LA).addScaledVector(dir, t);
  return { type: "intersect", point: P };
}

// 평면 (α, h) → { normal, point }
function planeFromAlphaH(alphaDeg, h) {
  const a = (alphaDeg * Math.PI) / 180;
  const n = makeVec3(Math.sin(a), Math.cos(a), 0).normalize();
  const point = makeVec3(0, h, 0);
  return { normal: n, point };
}

// 정사영 도형 (사각/삼각 점 배열)
function buildShape(rect, size) {
  let pts;
  if (rect) {
    pts = [
      makeVec3(-size/2, 0, -size/2),
      makeVec3( size/2, 0, -size/2),
      makeVec3( size/2, 0,  size/2),
      makeVec3(-size/2, 0,  size/2),
    ];
  } else {
    const r = size / Math.sqrt(2);
    pts = [
      makeVec3( 0,            0,  r),
      makeVec3(-r * 0.866,    0, -r/2),
      makeVec3( r * 0.866,    0, -r/2),
    ];
  }
  return pts;
}

// 평면 다각형 면적 (삼각화 + cross 합)
function computePolyArea(pts) {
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

// 2D 폴백 투영 (cabinet projection — x→x, y→화면 위, z→비스듬)
function project2D(p, ox, oy, scale) {
  const cosA = Math.cos(Math.PI / 6); // 30°
  const sinA = Math.sin(Math.PI / 6);
  return {
    x: ox + (p.x - p.z * cosA * 0.6) * scale,
    y: oy - (p.y + p.z * sinA * 0.6) * scale,
  };
}

// ───────────────────── Three.js 셋업 ─────────────────────
const canvas = document.getElementById("stage");

// 외부에서 참조 가능하도록 모듈 스코프 변수로 선언 (THREE 미가용 시에도 참조해도 안전하게 null/no-op)
var scene = null, camera = null, renderer = null, controls = null;
var axesGroup = null, grid = null;
var groups = { twoLines: { visible: true }, linePlane: { visible: false }, proj: { visible: false }, vec: { visible: false } };
var handles = {};
// 모드 0 객체
var line1 = null, line2 = null, line1Geo = null, line2Geo = null;
var skewArrowLine = null, skewArrowGeo = null, skewFootP = null, skewFootQ = null, intersectMark = null;
// 모드 1 객체
var planeMesh = null, planeEdges = null, planeNormalArrow = null, lpLine = null, lpLineGeo = null, lpIntersect = null;
// 모드 2 객체
var projGroup = null, projPlaneMesh = null, projPlaneEdges = null, lightArrow = null;
var shapeMesh = null, shapeEdges = null, shadowMesh = null, shadowEdges = null, projConnectors = null;
// 모드 3 객체
var vecGroup = null, arrowA = null, arrowB = null, arrowSum = null, arrowCross = null;
var parallelogramGeo = null, parallelogramMat = null, parallelogramMesh = null, parallelogramEdges = null;

function makeHandle(key, color) { return null; } // 3D 블록 내부에서 재정의됨

// 3D 셋업 — THREE 가용 시에만
if (THREE_OK) {

  scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.bg);

  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(7, 6, 9);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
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
  axesGroup = new THREE.Group();
  const _makeAxisLine = (from, to, color) => {
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
  };
  const _makeAxisArrow = (dir, color) =>
    new THREE.ArrowHelper(dir.clone().normalize(), new THREE.Vector3(0,0,0), AX + 0.6, color, 0.4, 0.22);
  axesGroup.add(_makeAxisArrow(new THREE.Vector3(1,0,0), COL.mustard));
  axesGroup.add(_makeAxisArrow(new THREE.Vector3(0,1,0), COL.hot));
  axesGroup.add(_makeAxisArrow(new THREE.Vector3(0,0,1), COL.sage));
  axesGroup.add(_makeAxisLine(new THREE.Vector3(-AX,0,0), new THREE.Vector3(0,0,0), 0x999999));
  axesGroup.add(_makeAxisLine(new THREE.Vector3(0,-AX,0), new THREE.Vector3(0,0,0), 0x999999));
  axesGroup.add(_makeAxisLine(new THREE.Vector3(0,0,-AX), new THREE.Vector3(0,0,0), 0x999999));
  scene.add(axesGroup);

  grid = new THREE.GridHelper(2 * AX, 10, 0x8B7355, 0xC9B68A);
  grid.material.opacity = 0.45;
  grid.material.transparent = true;
  grid.rotation.x = Math.PI / 2;
  scene.add(grid);

  // OrbitControls (모듈이 로드된 경우에만)
  if (OrbitControls) {
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
  } else {
    controls = { update: () => false, autoRotate: false };
  }

  // 모드별 그룹
  groups = {
    twoLines: new THREE.Group(),
    linePlane: new THREE.Group(),
    proj: new THREE.Group(),
    vec: new THREE.Group(),
  };
  Object.values(groups).forEach((g) => scene.add(g));

  // 점 핸들 헬퍼 (모든 모드에서 공통 사용)
  makeHandle = function (key, color) {
    const g = new THREE.SphereGeometry(0.18, 24, 16);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.05 });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.handleKey = key;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(g),
      new THREE.LineBasicMaterial({ color: COL.ink })
    );
    mesh.add(edges);
    return mesh;
  };

  // 각 모드 객체 init
  mode1Init();
  mode2Init();
  mode3Init();
  mode4Init();

} // end of: if (THREE_OK)  — 3D 셋업 블록

// 2D 폴백용 캔버스 컨텍스트 (THREE 미가용 시 사용)
const ctx2d = THREE_OK ? null : (canvas && canvas.getContext ? canvas.getContext("2d") : null);

// ───────────────────── 렌더 마킹 ─────────────────────
let dirty = true;
function markDirty() { dirty = true; }

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §1  모드 0 — 두 직선의 위치관계                                          ║
// ╚══════════════════════════════════════════════════════════════════════╝

// 3D 객체 init (boot 시 1회 호출)
function mode1Init() {
  line1Geo = new THREE.BufferGeometry();
  line2Geo = new THREE.BufferGeometry();
  line1 = new THREE.Line(line1Geo, new THREE.LineBasicMaterial({ color: COL.hot, linewidth: 3 }));
  line2 = new THREE.Line(line2Geo, new THREE.LineBasicMaterial({ color: COL.sage, linewidth: 3 }));
  groups.twoLines.add(line1, line2);
  ["A1","B1"].forEach((k) => { const h = makeHandle(k, COL.hot); handles[k] = { mesh: h, key: k }; groups.twoLines.add(h); });
  ["A2","B2"].forEach((k) => { const h = makeHandle(k, COL.sage); handles[k] = { mesh: h, key: k }; groups.twoLines.add(h); });

  skewArrowGeo = new THREE.BufferGeometry();
  skewArrowLine = new THREE.Line(skewArrowGeo,
    new THREE.LineDashedMaterial({ color: COL.ink, dashSize: 0.18, gapSize: 0.12 }));
  groups.twoLines.add(skewArrowLine);
  skewFootP = makeHandle("__sP", COL.mustard); skewFootP.scale.set(0.55,0.55,0.55); skewFootP.userData.handleKey = null;
  skewFootQ = makeHandle("__sQ", COL.mustard); skewFootQ.scale.set(0.55,0.55,0.55); skewFootQ.userData.handleKey = null;
  groups.twoLines.add(skewFootP, skewFootQ);
  intersectMark = makeHandle("__ix", COL.ink); intersectMark.scale.set(0.55,0.55,0.55); intersectMark.userData.handleKey = null;
  groups.twoLines.add(intersectMark);
}

// 매 프레임 갱신 — state → 메시 / classification 결과 반환
function mode1Update() {
  const { A1, B1, A2, B2 } = state.twoLines;
  if (THREE_OK) {
    handles.A1.mesh.position.copy(A1);
    handles.B1.mesh.position.copy(B1);
    handles.A2.mesh.position.copy(A2);
    handles.B2.mesh.position.copy(B2);
    setLineGeometry(line1, A1, B1);
    setLineGeometry(line2, A2, B2);
  }

  const cls = classifyTwoLines(A1, B1, A2, B2);
  if (THREE_OK) {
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
      skewArrowLine.geometry.setFromPoints([cls.P, cls.Q]);
      skewArrowLine.computeLineDistances();
      skewArrowLine.visible = true;
      skewFootP.position.copy(cls.P); skewFootP.visible = true;
      skewFootQ.position.copy(cls.Q); skewFootQ.visible = true;
    }
  }
  return cls;
}

// 모드 0은 영구 객체로만 구성되므로 별도 dispose 불필요.
// 모드 전환 시 group.visible=false 만으로 충분.
function mode1Dispose() { /* no-op */ }

// 2D 폴백 그리기 (mode1)
function mode1Draw2D(ctx, ox, oy, scale, drawLine3, drawPt3, extendLine) {
  const { A1, B1, A2, B2 } = state.twoLines;
  const [P1, P2] = extendLine(A1, B1, 5);
  const [Q1, Q2] = extendLine(A2, B2, 5);
  drawLine3(P1, P2, "#C75D2C", 3);
  drawLine3(Q1, Q2, "#6B7E4E", 3);
  drawPt3(A1, "#C75D2C", 6); drawPt3(B1, "#C75D2C", 6);
  drawPt3(A2, "#6B7E4E", 6); drawPt3(B2, "#6B7E4E", 6);
  if (lastResult && (lastResult.type === "skew" || lastResult.type === "parallel") && lastResult.P && lastResult.Q) {
    ctx.setLineDash([6, 5]);
    drawLine3(lastResult.P, lastResult.Q, "#1A1A1A", 2);
    ctx.setLineDash([]);
    drawPt3(lastResult.P, "#D4A35C", 5);
    drawPt3(lastResult.Q, "#D4A35C", 5);
  } else if (lastResult && lastResult.type === "intersect" && lastResult.P) {
    drawPt3(lastResult.P, "#1A1A1A", 7);
  }
}

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §2  모드 1 — 직선과 평면의 위치관계                                       ║
// ╚══════════════════════════════════════════════════════════════════════╝

function mode2Init() {
  planeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshStandardMaterial({
      color: COL.mustard, roughness: 0.7, transparent: true, opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  planeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeMesh.geometry),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  planeMesh.add(planeEdges);
  groups.linePlane.add(planeMesh);

  planeNormalArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 1.2, COL.ink, 0.25, 0.16
  );
  groups.linePlane.add(planeNormalArrow);

  lpLineGeo = new THREE.BufferGeometry();
  lpLine = new THREE.Line(lpLineGeo, new THREE.LineBasicMaterial({ color: COL.hot, linewidth: 3 }));
  groups.linePlane.add(lpLine);
  ["LA","LB"].forEach((k) => { const h = makeHandle(k, COL.hot); handles[k] = { mesh: h, key: k }; groups.linePlane.add(h); });
  lpIntersect = makeHandle("__lpix", COL.ink); lpIntersect.scale.set(0.55,0.55,0.55); lpIntersect.userData.handleKey = null;
  groups.linePlane.add(lpIntersect);
}

function mode2Update() {
  const { LA, LB, alphaDeg, h } = state.linePlane;
  if (THREE_OK) {
    handles.LA.mesh.position.copy(LA);
    handles.LB.mesh.position.copy(LB);
    setLineGeometry(lpLine, LA, LB);
  }

  const plane = planeFromAlphaH(alphaDeg, h);
  if (THREE_OK) {
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      plane.normal
    );
    planeMesh.quaternion.copy(q);
    planeMesh.position.copy(plane.point);

    planeNormalArrow.position.copy(plane.point);
    planeNormalArrow.setDirection(plane.normal);
  }

  const cls = classifyLinePlane(LA, LB, plane);
  if (THREE_OK) {
    lpIntersect.visible = false;
    if (cls.type === "intersect") {
      lpIntersect.position.copy(cls.point);
      lpIntersect.visible = true;
    }
  }
  return cls;
}

function mode2Dispose() { /* 영구 객체로만 구성 — no-op */ }

function mode2Draw2D(ctx, ox, oy, scale, drawLine3, drawPt3, extendLine) {
  const { LA, LB, alphaDeg, h } = state.linePlane;
  const [P1, P2] = extendLine(LA, LB, 5);
  drawLine3(P1, P2, "#C75D2C", 3);
  drawPt3(LA, "#C75D2C", 6); drawPt3(LB, "#C75D2C", 6);
  // 평면 4개 코너 (법선 방향에서 수직 두 벡터로)
  const a = (alphaDeg * Math.PI) / 180;
  const n = { x: Math.sin(a), y: Math.cos(a), z: 0 };
  // 평면 위 두 단위 벡터: e1=(cos a, -sin a, 0), e2=(0, 0, 1)
  const e1 = { x: Math.cos(a), y: -Math.sin(a), z: 0 };
  const e2 = { x: 0, y: 0, z: 1 };
  const C0 = { x: 0, y: h, z: 0 };
  const corners = [-4, 4].flatMap(s1 => [-4, 4].map(s2 => ({
    x: C0.x + e1.x * s1 + e2.x * s2,
    y: C0.y + e1.y * s1 + e2.y * s2,
    z: C0.z + e1.z * s1 + e2.z * s2,
  })));
  // draw quad outline (corners[0,1,3,2])
  const order = [0, 1, 3, 2, 0];
  ctx.fillStyle = "rgba(212, 163, 92, 0.30)";
  ctx.beginPath();
  for (let i = 0; i < order.length; i++) {
    const p = project2D(corners[order[i]], ox, oy, scale);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 1.5; ctx.stroke();
  // 법선
  drawLine3(C0, { x: C0.x + n.x * 1.5, y: C0.y + n.y * 1.5, z: C0.z + n.z * 1.5 }, "#1A1A1A", 2);
  if (lastResult && lastResult.type === "intersect" && lastResult.point) drawPt3(lastResult.point, "#1A1A1A", 7);
}

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §3  모드 2 — 정사영                                                    ║
// ╚══════════════════════════════════════════════════════════════════════╝

function mode3Init() {
  projGroup = groups.proj;
  projPlaneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({
      color: COL.paper2, roughness: 0.95, transparent: true, opacity: 0.6,
      side: THREE.DoubleSide,
    })
  );
  projPlaneMesh.rotation.x = -Math.PI / 2;
  projPlaneMesh.position.set(0, 0, 0);
  projGroup.add(projPlaneMesh);
  projPlaneEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(projPlaneMesh.geometry),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  projPlaneMesh.add(projPlaneEdges);
  lightArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0,-1,0), new THREE.Vector3(0,4.5,0), 4.5, COL.hot, 0.45, 0.28
  );
  projGroup.add(lightArrow);
  projConnectors = new THREE.Group();
  projGroup.add(projConnectors);
}

// 동적 메시(도형/그림자/연결선) 정리 — Update 진입 시 호출
function mode3Dispose() {
  if (!THREE_OK) return;
  if (shapeMesh) { projGroup.remove(shapeMesh); shapeMesh.geometry.dispose(); shapeMesh.material.dispose(); shapeMesh = null; }
  if (shapeEdges) { projGroup.remove(shapeEdges); shapeEdges.geometry.dispose(); shapeEdges.material.dispose(); shapeEdges = null; }
  if (shadowMesh) { projGroup.remove(shadowMesh); shadowMesh.geometry.dispose(); shadowMesh.material.dispose(); shadowMesh = null; }
  if (shadowEdges) { projGroup.remove(shadowEdges); shadowEdges.geometry.dispose(); shadowEdges.material.dispose(); shadowEdges = null; }
  while (projConnectors && projConnectors.children.length) {
    const c = projConnectors.children.pop();
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
  }
}

function mode3Update() {
  const { thetaDeg, size, rect } = state.proj;
  if (!THREE_OK) {
    // 폴백: 면적만 계산해서 반환 (시각화는 mode3Draw2D 에서 처리)
    const t = (thetaDeg * Math.PI) / 180;
    const cosT = Math.cos(t);
    const areaSrc = rect ? size * size : (Math.sqrt(3) / 4) * size * size;
    const areaDst = areaSrc * cosT;
    return { areaSrc, areaDst, theta: t };
  }
  // 기존 동적 메시 정리
  mode3Dispose();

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

function mode3Draw2D(ctx, ox, oy, scale, drawLine3, drawPt3, extendLine) {
  const { thetaDeg, size, rect } = state.proj;
  const t = (thetaDeg * Math.PI) / 180;
  const liftY = 1.6;
  // 도형 점 (원본)
  let pts;
  if (rect) {
    pts = [
      { x: -size/2, y: 0, z: -size/2 },
      { x:  size/2, y: 0, z: -size/2 },
      { x:  size/2, y: 0, z:  size/2 },
      { x: -size/2, y: 0, z:  size/2 },
    ];
  } else {
    const r = size / Math.sqrt(2);
    pts = [
      { x: 0,         y: 0, z:  r },
      { x: -r*0.866,  y: 0, z: -r/2 },
      { x:  r*0.866,  y: 0, z: -r/2 },
    ];
  }
  // x축 회전 → y로 +liftY
  const cosT = Math.cos(t), sinT = Math.sin(t);
  const world = pts.map(p => ({
    x: p.x,
    y: liftY + p.y * cosT - p.z * sinT,
    z: p.y * sinT + p.z * cosT,
  }));
  const shadow = world.map(p => ({ x: p.x, y: 0.001, z: p.z }));
  // 그림자 평면 (y=0)
  ctx.fillStyle = "rgba(184, 154, 111, 0.25)";
  ctx.beginPath();
  [{x:-5,y:0,z:-5},{x:5,y:0,z:-5},{x:5,y:0,z:5},{x:-5,y:0,z:5}].forEach((p,i) => {
    const q = project2D(p, ox, oy, scale);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 1; ctx.stroke();
  // shadow polygon
  ctx.fillStyle = "rgba(26, 26, 26, 0.55)";
  ctx.beginPath();
  shadow.forEach((p, i) => {
    const q = project2D(p, ox, oy, scale);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 2; ctx.stroke();
  // 원본 도형
  ctx.fillStyle = "rgba(199, 93, 44, 0.7)";
  ctx.beginPath();
  world.forEach((p, i) => {
    const q = project2D(p, ox, oy, scale);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 2; ctx.stroke();
  // 연결선
  ctx.strokeStyle = "rgba(184, 154, 111, 0.8)"; ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  world.forEach((wp, i) => {
    const a = project2D(wp, ox, oy, scale);
    const b = project2D(shadow[i], ox, oy, scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  });
  ctx.setLineDash([]);
}

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §4  모드 3 — 공간벡터                                                   ║
// ╚══════════════════════════════════════════════════════════════════════╝

function mode4Init() {
  vecGroup = groups.vec;
  parallelogramGeo = new THREE.BufferGeometry();
  parallelogramMat = new THREE.MeshStandardMaterial({
    color: COL.mustard, roughness: 0.7, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
  });
  parallelogramMesh = new THREE.Mesh(parallelogramGeo, parallelogramMat);
  vecGroup.add(parallelogramMesh);
  parallelogramEdges = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: COL.ink })
  );
  vecGroup.add(parallelogramEdges);
  ["VA","VB"].forEach((k) => {
    const h = makeHandle(k, k === "VA" ? COL.hot : COL.sage);
    handles[k] = { mesh: h, key: k };
    vecGroup.add(h);
  });
}

// 동적 ArrowHelper(arrowA/B/Sum/Cross) 제거 — Update 진입 시 호출
function mode4Dispose() {
  if (!THREE_OK) return;
  [arrowA, arrowB, arrowSum, arrowCross].forEach((a) => { if (a) vecGroup.remove(a); });
  arrowA = arrowB = arrowSum = arrowCross = null;
}

function mode4Update() {
  const { VA, VB, showSum, showCross } = state.vec;
  if (!THREE_OK) {
    const lenA = VA.length();
    const lenB = VB.length();
    const dot = VA.dot(VB);
    const cross = makeVec3(0,0,0).crossVectors(VA, VB);
    const lenCross = cross.length();
    return { lenA, lenB, dot, cross, lenCross };
  }
  handles.VA.mesh.position.copy(VA);
  handles.VB.mesh.position.copy(VB);

  // 기존 화살표 제거
  mode4Dispose();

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

function mode4Draw2D(ctx, ox, oy, scale, drawLine3, drawPt3, extendLine) {
  const { VA, VB, showSum, showCross } = state.vec;
  const O = { x: 0, y: 0, z: 0 };
  drawLine3(O, VA, "#C75D2C", 3);
  drawLine3(O, VB, "#6B7E4E", 3);
  drawPt3(VA, "#C75D2C", 6);
  drawPt3(VB, "#6B7E4E", 6);
  if (showSum) {
    const SUM = { x: VA.x + VB.x, y: VA.y + VB.y, z: VA.z + VB.z };
    // 평행사변형
    ctx.fillStyle = "rgba(212, 163, 92, 0.30)";
    ctx.beginPath();
    [O, VA, SUM, VB].forEach((p, i) => {
      const q = project2D(p, ox, oy, scale);
      if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#1A1A1A"; ctx.lineWidth = 1.5; ctx.stroke();
    drawLine3(O, SUM, "#D4A35C", 3);
  }
  if (showCross && lastResult && lastResult.cross) {
    drawLine3(O, lastResult.cross, "#1A1A1A", 3);
  }
}

// ╔══════════════════════════════════════════════════════════════════════╗
// ║ §5  공통 라우터 / UI / 이벤트 / 렌더 루프 / storage / 부트                ║
// ╚══════════════════════════════════════════════════════════════════════╝

// ───────────────────── 모드 라우터 ─────────────────────
//
// 라이프사이클:
//   - mode{N}Init    : boot 시 1회 (3D 셋업 블록에서 호출). 영구 메시·핸들 생성.
//   - mode{N}Update  : 매 recompute 시 호출. state → 메시 갱신, 분류 결과 반환.
//                      동적 메시(정사영 그림자·외적 화살표 등)는 진입 시 self-dispose 후 재생성.
//   - mode{N}Dispose : 동적 메시만 정리. 영구 메시는 group.visible=false 로 처리.
//
// setMode 는 그룹 가시성만 토글한다. 동적 메시 정리는 다음 recompute(=mode{N}Update) 진입 시
// 자체적으로 수행되므로(원본 동작 보존) 여기서 별도 dispose 호출하지 않는다.
function setMode(m) {
  state.mode = m;
  if (THREE_OK) {
    for (const k of Object.keys(groups)) if (groups[k]) groups[k].visible = false;
    if (m === 0 && groups.twoLines) groups.twoLines.visible = true;
    if (m === 1 && groups.linePlane) groups.linePlane.visible = true;
    if (m === 2 && groups.proj) groups.proj.visible = true;
    if (m === 3 && groups.vec) groups.vec.visible = true;
  }
  // 활성 점 해제
  state.selected = null;
  syncModeUI();
  syncInputs();
  recompute(`mode=${m}`);
  renderFormulas();
  saveState();
  markDirty();
}

// ───────────────────── 통합 재계산 (라우터) ─────────────────────
let lastResult = null;
function recompute(tag) {
  if (state.mode === 0) lastResult = mode1Update();
  else if (state.mode === 1) lastResult = mode2Update();
  else if (state.mode === 2) lastResult = mode3Update();
  else if (state.mode === 3) lastResult = mode4Update();
  renderStatus();
  markDirty();
}

// ───────────────────── 라벨/상태 ─────────────────────
const overlay = document.getElementById("stageOverlay");
const statusMain = document.getElementById("statusMain");
const statusEq = document.getElementById("statusEq");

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
      const aDir = makeVec3(0,0,0).subVectors(state.twoLines.B1, state.twoLines.A1);
      const bDir = makeVec3(0,0,0).subVectors(state.twoLines.B2, state.twoLines.A2);
      eqHtml = `
        <div class="item"><span class="lbl">$\\vec{d_1}$</span><span>${fmtVec(aDir)}</span></div>
        <div class="item"><span class="lbl">$\\vec{d_2}$</span><span>${fmtVec(bDir)}</span></div>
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
    const dir = makeVec3(0,0,0).subVectors(state.linePlane.LB, state.linePlane.LA);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">방향</span><span>${fmtVec(dir)}</span></div>
        <div class="item"><span class="lbl">평면 기울기</span><span>$\\alpha = ${state.linePlane.alphaDeg}°$</span></div>
        ${r.point ? `<div class="item"><span class="lbl">교점</span><span>${fmtVec(r.point)}</span></div>` : ""}
      `;
    }
    if (r.type === "intersect") overlayHtml = `<b>한 점에서 만남</b><br>교점 ≈ ${fmtVec(r.point)}`;
    else overlayHtml = `<b>${labels[r.type]}</b>`;
  } else if (state.mode === 2) {
    const cosT = Math.cos(r.theta || 0);
    mainText = `$S' = S\\cos\\theta$ — $\\theta=${state.proj.thetaDeg}°$  $\\cos\\theta=${fmt(cosT,3)}$`;
    document.getElementById("srcArea").textContent = fmt(r.areaSrc, 2);
    document.getElementById("dstArea").textContent = fmt(r.areaDst, 2);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">$S$</span><span>${fmt(r.areaSrc,3)}</span></div>
        <div class="item"><span class="lbl">$\\cos\\theta$</span><span>${fmt(cosT,3)}</span></div>
        <div class="item"><span class="lbl">$S\\cdot\\cos\\theta$</span><span>${fmt(r.areaSrc * cosT, 3)}</span></div>
        <div class="item"><span class="lbl">$S'$ (계산)</span><span>${fmt(r.areaDst, 3)}</span></div>
      `;
    }
    overlayHtml = `<b>정사영 면적</b><br>$S = ${fmt(r.areaSrc,2)}$ → $S' = ${fmt(r.areaDst,2)}$ ($= S\\cdot\\cos\\theta$)`;
  } else if (state.mode === 3) {
    const angle = (r.lenA * r.lenB > EPS) ? Math.acos(Math.max(-1, Math.min(1, r.dot / (r.lenA * r.lenB)))) : 0;
    mainText = `$|\\vec{a}|=${fmt(r.lenA,2)}$  $|\\vec{b}|=${fmt(r.lenB,2)}$  $\\vec{a}\\cdot\\vec{b}=${fmt(r.dot,2)}$  $\\angle=${fmt((angle*180)/Math.PI,1)}°$`;
    document.getElementById("vecLenA").textContent = fmt(r.lenA, 2);
    document.getElementById("vecLenB").textContent = fmt(r.lenB, 2);
    document.getElementById("vecDot").textContent = fmt(r.dot, 2);
    document.getElementById("vecCrossLen").textContent = fmt(r.lenCross, 2);
    if (showLabels) {
      eqHtml = `
        <div class="item"><span class="lbl">$\\vec{a}$</span><span>${fmtVec(state.vec.VA)}</span></div>
        <div class="item"><span class="lbl">$\\vec{b}$</span><span>${fmtVec(state.vec.VB)}</span></div>
        <div class="item"><span class="lbl">$\\vec{a}\\times\\vec{b}$</span><span>${fmtVec(r.cross)}</span></div>
      `;
    }
    overlayHtml = `<b>벡터 연산</b><br>$\\vec{a}\\cdot\\vec{b} = ${fmt(r.dot,2)}$, $|\\vec{a}\\times\\vec{b}| = ${fmt(r.lenCross,2)}$`;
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
  if (controls) {
    controls.autoRotate = state.autoRotate;
    controls.autoRotateSpeed = 1.4;
  }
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
    recompute(`${el.dataset.key}.${["x","y","z"][a]}=${v}`); saveState();
  });
});

document.getElementById("planeAlpha").addEventListener("input", (e) => {
  state.linePlane.alphaDeg = Number(e.target.value);
  document.getElementById("planeAlphaVal").textContent = state.linePlane.alphaDeg;
  recompute(`planeAlpha=${state.linePlane.alphaDeg}`); saveState();
});
document.getElementById("planeH").addEventListener("input", (e) => {
  state.linePlane.h = Number(e.target.value);
  document.getElementById("planeHVal").textContent = fmt(state.linePlane.h, 1);
  recompute(`planeH=${fmt(state.linePlane.h,1)}`); saveState();
});
document.getElementById("theta").addEventListener("input", (e) => {
  state.proj.thetaDeg = Number(e.target.value);
  document.getElementById("thetaVal").textContent = state.proj.thetaDeg;
  recompute(`theta=${state.proj.thetaDeg}`); saveState();
});
document.getElementById("shapeSize").addEventListener("input", (e) => {
  state.proj.size = Number(e.target.value);
  document.getElementById("shapeSizeVal").textContent = fmt(state.proj.size, 1);
  recompute(`size=${fmt(state.proj.size,1)}`); saveState();
});
document.getElementById("shapeKind").addEventListener("click", () => {
  state.proj.rect = !state.proj.rect;
  syncInputs(); recompute(`shape=${state.proj.rect?"rect":"tri"}`); saveState();
});
document.getElementById("showSum").addEventListener("click", () => {
  state.vec.showSum = !state.vec.showSum;
  syncInputs(); recompute(`sum=${state.vec.showSum?"on":"off"}`); saveState();
});
document.getElementById("showCross").addEventListener("click", () => {
  state.vec.showCross = !state.vec.showCross;
  syncInputs(); recompute(`cross=${state.vec.showCross?"on":"off"}`); saveState();
});

// ───────────────────── 캔버스 점 클릭 → 활성 점 ─────────────────────
if (THREE_OK) {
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
}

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
    if (controls) controls.autoRotate = state.autoRotate;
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
  if (THREE_OK) {
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    renderer.setSize(r.width, r.height, false);
  } else {
    // 2D 폴백 — 캔버스 픽셀 크기 동기화
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(r.width * dpr));
    canvas.height = Math.max(1, Math.floor(r.height * dpr));
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  markDirty();
}
const ro = new ResizeObserver(resize);
ro.observe(canvas);
window.addEventListener("resize", resize);

// ───────────────────── 2D 폴백 렌더 ─────────────────────
// THREE 미가용 시 stage 캔버스에 아이소메트릭 정사영(Z축 위로) 그리기.
// 모드별 그리기는 mode{N}Draw2D 함수로 위임.
function draw2DFallback() {
  if (!ctx2d) return;
  const r = canvas.getBoundingClientRect();
  const w = r.width, h = r.height;
  if (w < 2 || h < 2) return;
  ctx2d.fillStyle = "#F5EFE0";
  ctx2d.fillRect(0, 0, w, h);
  const ox = w / 2, oy = h / 2;
  const scale = Math.min(w, h) / 14;

  // 좌표축 + 격자
  ctx2d.strokeStyle = "rgba(139, 115, 85, 0.35)";
  ctx2d.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    const a = project2D({x: i, y: 0, z: -5}, ox, oy, scale);
    const b = project2D({x: i, y: 0, z:  5}, ox, oy, scale);
    ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke();
    const c = project2D({x: -5, y: 0, z: i}, ox, oy, scale);
    const d = project2D({x:  5, y: 0, z: i}, ox, oy, scale);
    ctx2d.beginPath(); ctx2d.moveTo(c.x, c.y); ctx2d.lineTo(d.x, d.y); ctx2d.stroke();
  }
  // 축
  const axes = [
    { from: {x: 0, y: 0, z: 0}, to: {x: 5.6, y: 0, z: 0}, color: "#D4A35C", label: "x" },
    { from: {x: 0, y: 0, z: 0}, to: {x: 0, y: 5.6, z: 0}, color: "#C75D2C", label: "y" },
    { from: {x: 0, y: 0, z: 0}, to: {x: 0, y: 0, z: 5.6}, color: "#6B7E4E", label: "z" },
  ];
  ctx2d.lineWidth = 2.5;
  for (const ax of axes) {
    const a = project2D(ax.from, ox, oy, scale);
    const b = project2D(ax.to, ox, oy, scale);
    ctx2d.strokeStyle = ax.color;
    ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke();
    ctx2d.fillStyle = ax.color;
    ctx2d.font = "bold 13px D2Coding, monospace";
    ctx2d.fillText(ax.label, b.x + 4, b.y - 4);
  }

  // 공유 그리기 헬퍼 (mode{N}Draw2D 내부에서 사용)
  function drawLine3(P1, P2, color, w2) {
    const a = project2D(P1, ox, oy, scale);
    const b = project2D(P2, ox, oy, scale);
    ctx2d.strokeStyle = color; ctx2d.lineWidth = w2 || 2.5;
    ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke();
  }
  function drawPt3(P, color, rad) {
    const a = project2D(P, ox, oy, scale);
    ctx2d.fillStyle = color; ctx2d.beginPath();
    ctx2d.arc(a.x, a.y, rad || 5, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.strokeStyle = "#1A1A1A"; ctx2d.lineWidth = 1.5; ctx2d.stroke();
  }
  function extendLine(A, B, ext) {
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
    const L = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    return [
      { x: A.x - ux * ext, y: A.y - uy * ext, z: A.z - uz * ext },
      { x: B.x + ux * ext, y: B.y + uy * ext, z: B.z + uz * ext },
    ];
  }

  // 모드별 위임
  if (state.mode === 0) mode1Draw2D(ctx2d, ox, oy, scale, drawLine3, drawPt3, extendLine);
  else if (state.mode === 1) mode2Draw2D(ctx2d, ox, oy, scale, drawLine3, drawPt3, extendLine);
  else if (state.mode === 2) mode3Draw2D(ctx2d, ox, oy, scale, drawLine3, drawPt3, extendLine);
  else if (state.mode === 3) mode4Draw2D(ctx2d, ox, oy, scale, drawLine3, drawPt3, extendLine);

  // 모드별 한국어 발문 — 상단에 학습 안내문
  ctx2d.save();
  const modeQ = [
    "[모드1] 두 직선의 위치관계: 방향벡터·교점 검사로 4가지 분류",
    "[모드2] 직선·평면: 평면 기울기 α를 바꾸면 교점이 어떻게 변하나?",
    "[모드3] 정사영 S' = S·cos θ — θ가 90°에 가까우면 그림자는?",
    "[모드4] 공간벡터: |a×b| = 평행사변형 넓이, a·b = |a||b|cosθ",
  ];
  const qText = modeQ[state.mode] || "";
  ctx2d.font = "bold 12px D2Coding, monospace";
  ctx2d.fillStyle = "rgba(26,26,26,0.85)";
  const tw = ctx2d.measureText(qText).width;
  ctx2d.fillRect(12, 12, Math.min(w - 24, tw + 18), 24);
  ctx2d.fillStyle = "#FFFCF5";
  ctx2d.textAlign = "left"; ctx2d.textBaseline = "middle";
  ctx2d.fillText(qText, 21, 24);
  ctx2d.restore();
}

// ───────────────────── rAF 루프 ─────────────────────
function loop() {
  if (THREE_OK) {
    if (controls.update && controls.update()) markDirty();
    if (state.autoRotate) markDirty();
    if (dirty) {
      renderer.render(scene, camera);
      dirty = false;
    }
  } else {
    if (dirty) {
      draw2DFallback();
      dirty = false;
    }
  }
  requestAnimationFrame(loop);
}

// ───────────────────── window.tame 통합 ─────────────────────
function saveState() {
  if (!window.tame?.storage) return;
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
  try { window.tame?.storage.set("state", s); } catch {}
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
  if (controls) controls.autoRotate = state.autoRotate;
}

if (window.tame?.events?.on) {
  window.tame?.events.on("activate", async () => {
    try {
      const last = await window.tame?.storage.get("state");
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

// F7:layout-settle — file:// / 초기 0-size 대응 재렌더 트리거.
setTimeout(() => { resize(); markDirty(); }, 80);
setTimeout(() => { resize(); markDirty(); }, 280);
setTimeout(() => { markDirty(); }, 700);
