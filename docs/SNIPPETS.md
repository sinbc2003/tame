# TAME .eduapp 공용 스니펫

새 .eduapp 작성 시 복붙해서 시작점으로 사용. 모든 스니펫은 Tier 1 호환.

## 1. ui.html 베이스 — UTF-8 + KaTeX 자동 사용

```html
<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>앱 이름</title>
  <link rel="stylesheet" href=".tame-vendor/katex/katex.min.css" />
  <script defer src=".tame-vendor/katex/katex.min.js"></script>
  <style>
    /* Archetype A 베이스 */
    :root {
      --bg: #F5EFE0;
      --surface: #FFFCF5;
      --surface-2: #EFE7D2;
      --ink: #3E2C1B;
      --muted: #8B7355;
      --primary: #A57F4C;
      --accent: #C75D2C;
      --border: #E8DCC4;
      --curve: #6B4F2E;
      --highlight: #D4A35C;
      --success: #6B7E4E;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; height: 100%;
      background: var(--bg); color: var(--ink);
      font-family: 'Pretendard', -apple-system, 'Malgun Gothic', sans-serif;
      font-size: 14px;
    }
    code, .mono { font-family: 'D2Coding', 'Cascadia Code', monospace; }
    .katex { font-size: 1.05em; }
    .katex-display { margin: 12px 0; }
  </style>
</head>
<body>
  <main id="app">…</main>
  <script src="main.js"></script>
</body>
</html>
```

### Three.js (3D — manifest.requires에 "three" 선언 필요)

`manifest.json`에 `"requires": ["three"]` 추가하면 셸이 설치 시 자동 stage:
```
.tame-vendor/three/three.module.min.js
.tame-vendor/three/OrbitControls.js
```

ui.html에서 ES 모듈 + importmap으로 사용:

```html
<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>3D 데모</title>
  <script type="importmap">
  {
    "imports": {
      "three": "./.tame-vendor/three/three.module.min.js"
    }
  }
  </script>
  <style>
    html, body { margin: 0; height: 100%; background: #F5EFE0; }
    #stage { width: 100%; height: 100vh; display: block; }
  </style>
</head>
<body>
  <canvas id="stage"></canvas>
  <script type="module">
    import * as THREE from "three";
    import { OrbitControls } from "./.tame-vendor/three/OrbitControls.js";

    const canvas = document.getElementById("stage");
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xF5EFE0);

    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    cam.position.set(3, 3, 5);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);

    function resize() {
      const r = canvas.getBoundingClientRect();
      cam.aspect = r.width / r.height;
      cam.updateProjectionMatrix();
      renderer.setSize(r.width, r.height, false);
    }
    window.addEventListener("resize", resize);
    resize();

    // 광원 (베이지 톤 환경)
    scene.add(new THREE.HemisphereLight(0xFFFCF5, 0x6B4F2E, 0.9));
    const sun = new THREE.DirectionalLight(0xC75D2C, 0.6);
    sun.position.set(5, 10, 7);
    scene.add(sun);

    // 도형 (예: 정육면체)
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xA57F4C, roughness: 0.6 });
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);

    // 외곽선 (브루탈 톤)
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x3E2C1B })
    );
    mesh.add(edges);

    // OrbitControls — 학생/교사가 마우스로 회전·줌
    const controls = new OrbitControls(cam, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    function loop() {
      controls.update();
      renderer.render(scene, cam);
      requestAnimationFrame(loop);
    }
    loop();
  </script>
</body>
</html>
```

#### Three.js 사용 시 주의

- **ES 모듈 강제** — `<script type="module">`. importmap 필수
- 베이지 톤 환경광 사용: `HemisphereLight(0xFFFCF5, 0x6B4F2E, 0.9)`
- 머티리얼은 `MeshStandardMaterial` 또는 `MeshLambertMaterial` (PBR)
- 외곽선은 `EdgesGeometry` + `LineSegments`로 도형 윤곽 강조
- OrbitControls는 enableDamping 켜기 (부드러운 회전)
- DPR: `renderer.setPixelRatio(window.devicePixelRatio)`
- 리사이즈 핸들러 필수

#### 회전체 (LatheGeometry)

```js
const profile = [
  new THREE.Vector2(0, 0),
  new THREE.Vector2(1, 0),
  new THREE.Vector2(1, 2),
  new THREE.Vector2(0, 3),
];
const lathe = new THREE.LatheGeometry(profile, 64);
const mesh = new THREE.Mesh(lathe, mat);
```

#### 정다면체 (PolyhedronGeometry, IcosahedronGeometry, ...)

```js
new THREE.TetrahedronGeometry(r);   // 정사면체
new THREE.BoxGeometry(s, s, s);     // 정육면체
new THREE.OctahedronGeometry(r);    // 정팔면체
new THREE.DodecahedronGeometry(r);  // 정십이면체
new THREE.IcosahedronGeometry(r);   // 정이십면체
```

### KaTeX 사용

```js
// 인라인 (문장 안)
katex.render("a^2 + b^2 = c^2", document.getElementById("eq-pyth"));

// 블록 (별도 줄, 큰 폰트)
katex.render("\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
  document.getElementById("eq-quad"),
  { displayMode: true }
);

// HTML 안에 직접 (script 안에서)
const html = katex.renderToString("\\sin^2\\theta + \\cos^2\\theta = 1");
elem.innerHTML = html;
```

KaTeX 자산은 셸이 .eduapp 설치 시 자동 stage하므로, .eduapp 패키지 안에 katex 파일을 넣을 필요 없다. 수식만 있는 정적 .eduapp이면 1KB 미만으로 만들 수 있다.

---

## 2. DPR 보정 캔버스

```js
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", () => {
  fitCanvas();
  render();
});

fitCanvas();
```

## 3. 좌표 변환 헬퍼 (그래프 그릴 때)

```js
const VIEW = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

function fromX(x, w) { return ((x - VIEW.xMin) / (VIEW.xMax - VIEW.xMin)) * w; }
function fromY(y, h) { return h - ((y - VIEW.yMin) / (VIEW.yMax - VIEW.yMin)) * h; }
function toX(px, w) { return VIEW.xMin + (px / w) * (VIEW.xMax - VIEW.xMin); }
function toY(py, h) { return VIEW.yMin + ((h - py) / h) * (VIEW.yMax - VIEW.yMin); }
```

## 4. window.tame 사용 패턴

```js
// 활성화 + 마지막 상태 복원
window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  const last = await window.tame.storage.get("state");
  if (last) restoreState(last);
});

// 사용자 입력
const value = await window.tame.dialog.prompt({
  title: "값 입력",
  message: "x값을 입력하세요",
  defaultValue: "0"
});
if (value === null) return;

// 알림
await window.tame.dialog.alert({ title: "안내", message: "..." });

// 확인
const ok = await window.tame.dialog.confirm("초기화할까요?");

// 파일 저장
const handle = await window.tame.fs.pickSaveFile({
  suggestedName: "result.png",
  filters: [{ name: "PNG", extensions: ["png"] }]
});
if (handle) {
  const blob = await canvas.convertToBlob();
  await window.tame.fs.writeBytes(handle, new Uint8Array(await blob.arrayBuffer()));
}

// 상태 저장
await window.tame.storage.set("state", { ... });
```

## 5. 시드된 PRNG (재현 가능한 랜덤)

```js
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const rng = seededRandom(20260427);
const x = rng(); // 0 ~ 1
```

## 6. 키보드 단축키 (스페이스/방향키 일관성)

```js
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === " ") { e.preventDefault(); togglePlay(); }
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
  if (e.key === "r" || e.key === "R") reset();
});
```

## 7. 매니페스트 최소 스켈레톤

```json
{
  "$schema": "https://edu-shin.com/schemas/eduapp/v1.json",
  "manifestVersion": 1,
  "id": "kr.edushin.your-id",
  "name": "한글 이름",
  "shortDescription": "한 줄 설명",
  "description": "상세 설명. 적용 단원 명시.",
  "version": "0.1.0",
  "author": { "name": "신병철", "email": "byeongchul@edu-shin.com", "url": "https://edu-shin.com" },
  "icon": "icon.png",
  "tier": 1,
  "category": "subject",
  "tags": ["수학"],
  "subjects": ["수학"],
  "gradeLevels": ["middle"],
  "entry": { "type": "html", "main": "ui.html", "logic": "main.js" },
  "ui": { "mode": "custom", "minWidth": 960, "minHeight": 640, "preferredWindow": "popout" },
  "permissions": [],
  "engines": { "tame": ">=0.1.0 <2.0.0" },
  "i18n": { "default": "ko", "supported": ["ko"] },
  "license": "MIT"
}
```

## 8. 검증·빌드 명령

```bash
# 모노레포 루트에서
node packages/cli/bin/tame.js validate examples/your-id
node packages/cli/bin/tame.js build examples/your-id -o examples/your-id.eduapp
```
