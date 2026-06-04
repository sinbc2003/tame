// 회전체 — 평면도형이 입체로 (Tier 1 .eduapp, Archetype B Brutalist, 3D)

// 동적 import로 변경: file:// 환경 등에서 Three 모듈 import가 실패해도
// 스크립트 본체(2D profile/UI)가 실행되도록 한다.
let THREE = null;
let OrbitControls = null;
let THREE_OK = false;
try {
  THREE = await import("three");
  ({ OrbitControls } = await import("./.tame-vendor/three/OrbitControls.js"));
  THREE_OK = !!(THREE && THREE.Scene);
} catch (e) {
  THREE_OK = false;
  console.warn("[solid-rotation] Three.js import failed — 2D fallback only", e);
}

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

// ===== 3D 씬 (THREE_OK일 때만 초기화) =====
let scene = null, camera = null, renderer = null;
let lathe = null, latheEdges = null, latheGroup = null;
let profileLine3D = null;
let sectionGroup = null;
let orbit = null;

function setupThreeScene() {
  if (!THREE_OK) return;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOR.bg);

  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(3.6, 2.6, 5.2);

  renderer = new THREE.WebGLRenderer({ canvas: stageCanvas, antialias: true });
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
  latheGroup = new THREE.Group();
  scene.add(latheGroup);

  // 단면 평면 (회전축 포함 / 수직)
  sectionGroup = new THREE.Group();
  scene.add(sectionGroup);

  // OrbitControls
  if (OrbitControls) {
    orbit = new OrbitControls(camera, stageCanvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 0, 0);
  }
}
setupThreeScene();

// 2D 폴백 — Three가 로드되지 않을 때 stage 캔버스에 회전체 perspective view를 그린다.
function drawFallbackStage() {
  const stageCtx = stageCanvas.getContext("2d");
  if (!stageCtx) return;
  const rect = stageCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = stageCanvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 320;
    if (ch < 10) ch = 320;
  }
  const w = Math.max(2, Math.floor(cw * dpr));
  const h = Math.max(2, Math.floor(ch * dpr));
  stageCanvas.width = w;
  stageCanvas.height = h;
  stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = cw, H = ch;
  // 배경 — 옅은 그라데이션
  const bgGrad = stageCtx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#F5EFE0");
  bgGrad.addColorStop(1, "#EFE7D2");
  stageCtx.fillStyle = bgGrad;
  stageCtx.fillRect(0, 0, W, H);

  // 회전축
  const cx = W / 2, cy = H / 2;
  stageCtx.strokeStyle = "#1A1A1A";
  stageCtx.lineWidth = 2;
  stageCtx.setLineDash([6, 4]);
  stageCtx.beginPath();
  stageCtx.moveTo(cx, 18);
  stageCtx.lineTo(cx, H - 28);
  stageCtx.stroke();
  stageCtx.setLineDash([]);

  // perspective view: 모선의 각 점에서 가로 타원(회전 단면)을 N개 그려 layered solid 시각화
  const scale = Math.min(W, H) * 0.30;
  const angleRatio = Math.max(0, Math.min(1, state.angleDeg / 360));
  const ellipseAspect = 0.28;

  // 1) 모선을 따라 N=14 layer 보간 — 각 layer에 단면 타원 그림 (다중 mustard 그라데이션)
  const layers = 14;
  // 원래 모선의 polyline 보간 함수
  const interp = (s) => {
    // s: 0..1 (전체 모선 길이 비율)
    const segLens = [];
    let total = 0;
    for (let i = 0; i < state.points.length - 1; i++) {
      const [x1, y1] = state.points[i];
      const [x2, y2] = state.points[i + 1];
      const L = Math.hypot(x2 - x1, y2 - y1);
      segLens.push(L);
      total += L;
    }
    if (total < 1e-6) return state.points[0];
    let target = s * total;
    for (let i = 0; i < segLens.length; i++) {
      if (target <= segLens[i]) {
        const r = segLens[i] > 1e-6 ? target / segLens[i] : 0;
        const [x1, y1] = state.points[i];
        const [x2, y2] = state.points[i + 1];
        return [x1 + (x2 - x1) * r, y1 + (y2 - y1) * r];
      }
      target -= segLens[i];
    }
    return state.points[state.points.length - 1];
  };

  // layer 단면 — back to front (위 → 아래) 또는 그 반대로 깊이 색 (mustard ↔ soft)
  for (let i = layers; i >= 0; i--) {
    const s = i / layers;
    const [r, y] = interp(s);
    if (r < 0.02) continue;
    const py = cy - y * scale;
    const rPx = r * scale;
    const ellH = rPx * ellipseAspect;
    // 깊이 음영 — 위층은 밝게, 아래층은 어둡게
    const shade = 0.55 + 0.40 * s;
    stageCtx.fillStyle = `rgba(212,163,92,${0.35 * angleRatio + 0.05})`;
    stageCtx.strokeStyle = `rgba(184,154,111,${shade})`;
    stageCtx.lineWidth = 1.0;
    stageCtx.beginPath();
    if (Math.abs(state.angleDeg - 360) < 0.5) {
      stageCtx.ellipse(cx, py, rPx, ellH, 0, 0, Math.PI * 2);
    } else {
      // 부분 회전: 가로 타원의 일부 호 + 반지름 두 개로 닫음
      const startA = Math.PI;
      const endA = Math.PI - angleRatio * Math.PI * 2;
      stageCtx.moveTo(cx, py);
      stageCtx.ellipse(cx, py, rPx, ellH, 0,
        Math.min(startA, endA), Math.max(startA, endA), false);
      stageCtx.closePath();
    }
    stageCtx.fill();
    stageCtx.stroke();
  }

  // 모선 좌·우 외곽선 (회전체 실루엣) — 진한 hot
  stageCtx.strokeStyle = "#C75D2C";
  stageCtx.lineWidth = 3.5;
  stageCtx.beginPath();
  state.points.forEach(([x, y], i) => {
    const px = cx + x * scale;
    const py = cy - y * scale;
    if (i === 0) stageCtx.moveTo(px, py);
    else stageCtx.lineTo(px, py);
  });
  stageCtx.stroke();
  // 좌측 거울상 (각도가 클 때만 진하게)
  stageCtx.strokeStyle = `rgba(199,93,44,${0.25 + 0.55 * angleRatio})`;
  stageCtx.lineWidth = 2.5;
  stageCtx.beginPath();
  state.points.forEach(([x, y], i) => {
    const px = cx - x * scale * angleRatio;
    const py = cy - y * scale;
    if (i === 0) stageCtx.moveTo(px, py);
    else stageCtx.lineTo(px, py);
  });
  stageCtx.stroke();

  // 각도 표시 호 (좌상단 대신 좌하단 보조 시각) — 회전 진행률 시각화
  const arcR = Math.min(W, H) * 0.10;
  const arcCx = 36, arcCy = H - 36;
  stageCtx.strokeStyle = "rgba(232,220,196,0.9)";
  stageCtx.lineWidth = 5;
  stageCtx.beginPath();
  stageCtx.arc(arcCx, arcCy, arcR, 0, Math.PI * 2);
  stageCtx.stroke();
  stageCtx.strokeStyle = "#6B7E4E";
  stageCtx.lineWidth = 5;
  stageCtx.beginPath();
  stageCtx.arc(arcCx, arcCy, arcR, -Math.PI / 2, -Math.PI / 2 + angleRatio * 2 * Math.PI);
  stageCtx.stroke();
  stageCtx.fillStyle = "#1A1A1A";
  stageCtx.font = "bold 12px D2Coding, monospace";
  stageCtx.textAlign = "center";
  stageCtx.fillText(`${state.angleDeg}°`, arcCx, arcCy + 4);

  // 모양 라벨 (좌상단)
  const shapeName = (PRESETS[state.preset]?.shape) ?? "자유 곡선";
  stageCtx.fillStyle = "#1A1A1A";
  stageCtx.font = "bold 14px Pretendard, sans-serif";
  stageCtx.textAlign = "left";
  stageCtx.fillText(shapeName, 12, 22);
  stageCtx.font = "11px D2Coding, monospace";
  stageCtx.fillStyle = "rgba(26,26,26,0.65)";
  stageCtx.fillText("(2D 회전 단면 layer view)", 12, 38);
}

// ===== 회전체 빌드 =====
function buildLathe() {
  if (!THREE_OK || !latheGroup) return;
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
  if (!THREE_OK || !sectionGroup) return;
  while (sectionGroup.children.length) {
    const c = sectionGroup.children[0];
    sectionGroup.remove(c);
    c.geometry.dispose();
    c.material.dispose();
  }

  const angleRad = (state.angleDeg / 360) * Math.PI * 2;
  const isFull = Math.abs(state.angleDeg - 360) < 0.5;

  if (state.cutAxial) {
    // 회전축(y축) 포함 단면 — 회전 시작 모선(z=0,x≥0)과 끝 모선(회전 후 위치) 사이의 평면 단면.
    // 정확성: 부분 회전이면 양쪽 모선이 같은 평면이 아니므로, 두 개의 단면 폴리곤을 그린다.
    const pts = state.points.map(([x, y]) => [x, y]);

    // 1) 시작 모선 + y축 폐곡선 (xy 평면, z=0 측)
    const startPoly = [];
    pts.forEach(([x, y]) => startPoly.push(new THREE.Vector2(x, y)));
    // close along y axis
    startPoly.push(new THREE.Vector2(0, pts[pts.length - 1][1]));
    startPoly.push(new THREE.Vector2(0, pts[0][1]));
    {
      const shape = new THREE.Shape(startPoly);
      const geo = new THREE.ShapeGeometry(shape);
      const mat = new THREE.MeshBasicMaterial({ color: COLOR.hot, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      sectionGroup.add(mesh);
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: COLOR.ink }));
      sectionGroup.add(edge);
    }

    if (!isFull) {
      // 2) 끝 모선 단면 — 시작 모선을 angleRad만큼 y축 둘레로 회전
      // ShapeGeometry를 xy 평면에서 만들고, group에 회전 적용
      const endShape = new THREE.Shape(startPoly.map(p => new THREE.Vector2(p.x, p.y)));
      const endGeo = new THREE.ShapeGeometry(endShape);
      const endMat = new THREE.MeshBasicMaterial({ color: COLOR.hot, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
      const endMesh = new THREE.Mesh(endGeo, endMat);
      endMesh.rotation.y = -angleRad; // y축 둘레 회전 (Three.js LatheGeometry와 부호 맞춤)
      sectionGroup.add(endMesh);
      const endEdgeGeo = new THREE.EdgesGeometry(endGeo);
      const endEdge = new THREE.LineSegments(endEdgeGeo, new THREE.LineBasicMaterial({ color: COLOR.ink }));
      endEdge.rotation.y = -angleRad;
      sectionGroup.add(endEdge);
    } else {
      // full rotation: 이미 lathe가 닫혀있어 단면을 보이려면 반대편(x<0) 폐곡선도 표시
      const left = startPoly.slice().reverse().map(p => new THREE.Vector2(-p.x, p.y));
      const shape = new THREE.Shape(left);
      const geo = new THREE.ShapeGeometry(shape);
      const mat = new THREE.MeshBasicMaterial({ color: COLOR.hot, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      sectionGroup.add(mesh);
    }
  }
  if (state.cutPerp) {
    // 수직 단면 — y = yAtMax 평면. 부분 회전이면 부채꼴, full이면 원판.
    let maxR = 0; let yAtMax = 0;
    for (const [x, y] of state.points) {
      if (Math.abs(x) > maxR) { maxR = Math.abs(x); yAtMax = y; }
    }
    if (maxR > 0.001) {
      let geo;
      if (isFull) {
        geo = new THREE.CircleGeometry(maxR, 64);
      } else {
        // 부채꼴: thetaStart=0, thetaLength=angleRad. CircleGeometry는 xy 평면에 그림.
        // 회전 후 y축 회전을 위해 disk를 xz 평면으로 눕히면 부채꼴 시작 방향이 z=0 -> +x 방향이 되도록.
        // CircleGeometry(radius, segments, thetaStart, thetaLength) 시작각 0 = +x.
        geo = new THREE.CircleGeometry(maxR, Math.max(8, Math.ceil(64 * (angleRad / (Math.PI * 2)))), 0, angleRad);
      }
      const mat = new THREE.MeshBasicMaterial({ color: COLOR.sage, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
      const disk = new THREE.Mesh(geo, mat);
      disk.rotation.x = -Math.PI / 2;
      // CircleGeometry는 thetaStart=0이 +x. xz 평면으로 눕힐 때 +x→+x, +y→-z 이므로 부채꼴이 +x→-z 방향으로 펼쳐짐.
      // 우리의 lathe는 phiStart=0, phiLength=angleRad, +x→ +z 방향. 그래서 z 부호 반전.
      disk.scale.z = -1;
      disk.position.y = yAtMax;
      sectionGroup.add(disk);
      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: COLOR.ink }));
      edge.rotation.x = -Math.PI / 2;
      edge.scale.z = -1;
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
  return { V, S, Vpappus: computePappusVolume() };
}

// Pappus 정리: 평면도형이 회전축 둘레로 회전할 때
//   V_full = 2π · ḡ_x · A    (ḡ_x = 도형 무게중심의 회전축까지 거리)
// 부분 회전(각도 θ rad) 시 V = θ · ḡ_x · A.
// 모선과 회전축으로 둘러싸인 폐곡선의 면적 A와 무게중심 x̄를 shoelace + 면적 가중 평균으로 구한다.
function computePappusVolume() {
  // 폐곡선: 모선 + 축 (x=0)으로 닫음
  const poly = state.points.map(([x, y]) => [Math.max(0, x), y]);
  // 축으로 폐쇄 (마지막→축, 첫점)
  poly.push([0, poly[poly.length - 1][1]]);
  poly.push([0, poly[0][1]]);

  // shoelace 면적 + 무게중심
  let A2 = 0; // 2A
  let cxAcc = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[i + 1];
    const cross = x1 * y2 - x2 * y1;
    A2 += cross;
    cxAcc += (x1 + x2) * cross;
  }
  const A = Math.abs(A2) / 2;
  if (A < 1e-9) return 0;
  const cx = Math.abs(cxAcc / (3 * A2));
  // 부분 회전: V = θ · cx · A (θ = angleRad)
  const angleRad = (state.angleDeg / 360) * Math.PI * 2;
  return angleRad * cx * A;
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

  // 모눈 — 굵은 단위선 + 가는 0.5 단위선 (시각 깊이)
  for (let g = -2; g <= 2; g += 0.5) {
    const isUnit = Math.abs(g - Math.round(g)) < 1e-6;
    profileCtx.strokeStyle = isUnit ? "rgba(26,26,26,0.16)" : "rgba(26,26,26,0.07)";
    profileCtx.lineWidth = isUnit ? 1.2 : 0.8;
    const [gx] = profileToPx(g, 0);
    const [, gy] = profileToPx(0, g);
    profileCtx.beginPath(); profileCtx.moveTo(gx, 0); profileCtx.lineTo(gx, h); profileCtx.stroke();
    profileCtx.beginPath(); profileCtx.moveTo(0, gy); profileCtx.lineTo(w, gy); profileCtx.stroke();
  }
  // 단위 라벨 (sage)
  profileCtx.fillStyle = "rgba(107,126,78,0.85)";
  profileCtx.font = "9px 'D2Coding', monospace";
  profileCtx.textAlign = "center";
  for (let g = -1; g <= 1; g++) {
    if (g === 0) continue;
    const [gx] = profileToPx(g, 0);
    profileCtx.fillText(String(g), gx, h - 3);
  }

  // 회전축 (y축 = 빨강) — angle에 따라 화살표 길이 강조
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
  // angle에 따라 채움 색상 진하게/연하게 — 각도가 커질수록 진해짐 (학습 직관)
  const angleRatio = Math.max(0, Math.min(1, state.angleDeg / 360));
  const fillAlpha = 0.18 + 0.45 * angleRatio;
  profileCtx.fillStyle = `rgba(212,163,92,${fillAlpha})`;
  profileCtx.beginPath();
  state.points.forEach(([x, y], i) => {
    const [px, py] = profileToPx(x, y);
    if (i === 0) profileCtx.moveTo(px, py);
    else profileCtx.lineTo(px, py);
  });
  const last = state.points[state.points.length - 1];
  const [, lpy] = profileToPx(last[0], last[1]);
  profileCtx.lineTo(axX, lpy);
  const first = state.points[0];
  const [, fpy] = profileToPx(first[0], first[1]);
  profileCtx.lineTo(axX, fpy);
  profileCtx.closePath();
  profileCtx.fill();

  // === 회전 진행 인디케이터 (학습 핵심) ===
  // 모선의 각 점에서 회전 진행률만큼 원호 스트로크를 그려, 학생이 "지금 얼마나 돌았는가"를 즉시 본다.
  // 동시에, 가장 두꺼운 r 위치의 단면 원판을 perspective(타원)로 시각화한다.
  let maxR = 0, yAtMax = 0;
  for (const [x, y] of state.points) {
    if (Math.abs(x) > maxR) { maxR = Math.abs(x); yAtMax = y; }
  }
  // 각 모선 점에서 회전 호 (sage)
  profileCtx.strokeStyle = "rgba(107,126,78,0.55)";
  profileCtx.lineWidth = 1.4;
  state.points.forEach(([x, y]) => {
    if (x < 0.05) return; // 축 위 점은 호 없음
    const [px, py] = profileToPx(x, y);
    const radiusPx = px - axX;
    if (radiusPx < 4) return;
    // 각도(도)→라디안. 회전을 위쪽(perp) 시점으로 본 호. 시각적으로는 원호의 가로(타원) 폭이 angle 비율 따라 변함.
    profileCtx.beginPath();
    // perspective(투시) 타원 호: y축 둘레의 원이지만 측면에서 보면 가로 선분처럼 보임
    // 시각적 풍부함 위해, 작은 perspective 타원 호를 그린다 (가로폭=radiusPx, 세로=radiusPx*0.18)
    const ellipseH = radiusPx * 0.18;
    const startA = Math.PI; // 왼쪽
    const endA = Math.PI - (state.angleDeg / 360) * Math.PI * 2;
    profileCtx.ellipse(axX, py, radiusPx, ellipseH, 0,
      Math.min(startA, endA), Math.max(startA, endA), false);
    profileCtx.stroke();
  });

  // 가장 두꺼운 r 위치에서 큰 회전 단면 (mustard 채움 + 검정 외곽)
  if (maxR > 0.05) {
    const [, mpy] = profileToPx(0, yAtMax);
    const maxRPx = (profileToPx(maxR, 0)[0] - axX);
    const ellipseH = maxRPx * 0.22;
    // 채움
    profileCtx.fillStyle = `rgba(212,163,92,${0.18 + 0.32 * angleRatio})`;
    profileCtx.beginPath();
    const startA2 = Math.PI;
    const endA2 = Math.PI - (state.angleDeg / 360) * Math.PI * 2;
    if (Math.abs(state.angleDeg - 360) < 0.5) {
      // 완전 회전: 전체 타원
      profileCtx.ellipse(axX, mpy, maxRPx, ellipseH, 0, 0, Math.PI * 2);
    } else {
      profileCtx.moveTo(axX, mpy);
      profileCtx.ellipse(axX, mpy, maxRPx, ellipseH, 0,
        Math.min(startA2, endA2), Math.max(startA2, endA2), false);
      profileCtx.closePath();
    }
    profileCtx.fill();
    // 외곽
    profileCtx.strokeStyle = "rgba(26,26,26,0.7)";
    profileCtx.lineWidth = 1.6;
    profileCtx.beginPath();
    if (Math.abs(state.angleDeg - 360) < 0.5) {
      profileCtx.ellipse(axX, mpy, maxRPx, ellipseH, 0, 0, Math.PI * 2);
    } else {
      profileCtx.ellipse(axX, mpy, maxRPx, ellipseH, 0,
        Math.min(startA2, endA2), Math.max(startA2, endA2), false);
    }
    profileCtx.stroke();

    // 단면 라벨 — r=...
    profileCtx.fillStyle = "#6B4F2E";
    profileCtx.font = "bold 10px 'D2Coding', monospace";
    profileCtx.textAlign = "left";
    profileCtx.fillText(`r=${maxR.toFixed(2)}`, axX + 6, mpy - ellipseH - 4);
  }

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
  profileCtx.textAlign = "left";
  profileCtx.fillText("y (회전축)", axX + 6, 14);
  profileCtx.fillText("x = r (반지름)", w - 90, h - 14);
  // angle 진행 라벨 (sage, 우상단)
  profileCtx.fillStyle = "#6B7E4E";
  profileCtx.font = "bold 11px 'D2Coding', monospace";
  profileCtx.textAlign = "right";
  profileCtx.fillText(`θ = ${state.angleDeg}°`, w - 6, 14);
}

// Convert pointer event coordinates to CSS-pixel offset within the canvas.
// getBoundingClientRect() returns CSS px regardless of DPR; clientX is also CSS px.
// We DON'T multiply by dpr here because profileToPx/pxToProfile already work in CSS px
// (drawProfile uses ctx.setTransform(dpr,...) so canvas drawing coords == CSS px).
function getProfileCssCoord(e) {
  const rect = profileCanvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  const cx = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
  const cy = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
  // CSS-rendered size of the canvas element
  const cssW = rect.width;
  const cssH = rect.height;
  // Map clientX/Y -> rect-relative CSS px, accounting for any CSS transform scaling
  // by comparing rect.width to the canvas's actual layout box (offsetWidth in CSS px).
  // In normal flow these are equal, but if a parent applies transform: scale(...)
  // rect.width reflects the visual size while offsetWidth doesn't.
  const layoutW = profileCanvas.offsetWidth || cssW;
  const layoutH = profileCanvas.offsetHeight || cssH;
  const sx = layoutW / cssW;
  const sy = layoutH / cssH;
  return [(cx - rect.left) * sx, (cy - rect.top) * sy];
}

function profilePointerDown(e) {
  const c = getProfileCssCoord(e);
  if (!c) return;
  const [px, py] = c;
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
  const c = getProfileCssCoord(e);
  if (!c) return;
  const [px, py] = c;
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
  if (THREE_OK && camera && renderer) {
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height, false);
  } else {
    drawFallbackStage();
  }
}
window.addEventListener("resize", () => {
  resizeStage();
  drawProfile();
  if (!THREE_OK) drawFallbackStage();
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
  if (!THREE_OK) drawFallbackStage();
  updateStats();
  renderKatex();
  updatePill();
}

function updateStats() {
  const { V, S, Vpappus } = computeVolumeSurface();
  const shapeName = (PRESETS[state.preset]?.shape) ?? "자유 곡선";
  statShape.textContent = shapeName;
  // 자유 곡선 모드: Pappus 정리 V를 함께 표시 (디스크 적분과 일치 검증)
  if (state.preset === "free" && isFinite(Vpappus)) {
    statVol.textContent = `${V.toFixed(2)} (Pappus ${Vpappus.toFixed(2)})`;
  } else {
    statVol.textContent = V.toFixed(2);
  }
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
  if (THREE_OK && latheGroup && renderer && scene && camera) {
    if (state.autoRotate) {
      latheGroup.rotation.y += dt * 0.45;
      if (profileLine3D) profileLine3D.rotation.y = latheGroup.rotation.y;
      if (sectionGroup) sectionGroup.rotation.y = latheGroup.rotation.y;
    }
    if (orbit) orbit.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}

// ===== 부팅 =====
function boot() {
  resizeStage();
  refreshAll();
  if (!THREE_OK) drawFallbackStage();
  if (window.tame && window.tame.events) {
    window.tame.events.on("activate", async () => {
      if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app?.id });
      await restoreStateAsync();
      resizeStage();
      drawProfile();
      if (!THREE_OK) drawFallbackStage();
    });
  }
  // KaTeX는 defer라 DOMContentLoaded 후 약간 늦게 옴 → 한 번 더 시도
  setTimeout(renderKatex, 60);
  setTimeout(renderKatex, 250);
  // 초기 layout 안정 후 폴백 stage 다시 그리기
  if (!THREE_OK) {
    setTimeout(drawFallbackStage, 100);
    setTimeout(drawFallbackStage, 400);
  }
  requestAnimationFrame(tick);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
