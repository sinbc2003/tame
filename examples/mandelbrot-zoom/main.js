// 만델브로 집합 — Tier 1 .eduapp
// z_{n+1} = z_n^2 + c, z_0 = 0. |z_n| > 2 이면 발산.
// 베이지 컬러맵으로 발산 시점을 시각화. 픽셀별 계산은 dirty 플래그 + 점진 갱신.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const canvasWrap = document.getElementById("canvasWrap");
const clickMarker = document.getElementById("clickMarker");
const progressFill = document.getElementById("progressFill");

const iterSlider = document.getElementById("iterSlider");
const iterVal = document.getElementById("iterVal");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const resetBtn = document.getElementById("resetBtn");
const favGrid = document.getElementById("favGrid");

const stCenter = document.getElementById("stCenter");
const stRange = document.getElementById("stRange");
const stZoom = document.getElementById("stZoom");
const stIter = document.getElementById("stIter");
const headerSub = document.getElementById("headerSub");

const orbitPanel = document.getElementById("orbitPanel");
const orbitC = document.getElementById("orbitC");
const orbitResult = document.getElementById("orbitResult");
const orbitTrace = document.getElementById("orbitTrace");

// ---------- 베이지 컬러맵 (256단계) ----------
// 발산 정도에 따라: 빠르게 발산 → 흰색·soft, 느리게 발산 → 진한 curve, 집합 내부 → 진한 잉크
const PALETTE = (() => {
  const stops = [
    { t: 0.00, c: [255, 252, 245] }, // surface (외부 — 빠르게 발산)
    { t: 0.10, c: [232, 220, 196] }, // border
    { t: 0.22, c: [212, 163,  92] }, // highlight (mustard)
    { t: 0.40, c: [184, 154, 111] }, // soft
    { t: 0.58, c: [199,  93,  44] }, // accent (terracotta)
    { t: 0.78, c: [107,  79,  46] }, // curve
    { t: 1.00, c: [ 62,  44,  27] }, // ink (느리게 발산)
  ];
  const palette = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = stops[0], s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k].t && t <= stops[k + 1].t) { s0 = stops[k]; s1 = stops[k + 1]; break; }
    }
    const u = (t - s0.t) / Math.max(1e-9, s1.t - s0.t);
    palette[i * 4 + 0] = Math.round(s0.c[0] + (s1.c[0] - s0.c[0]) * u);
    palette[i * 4 + 1] = Math.round(s0.c[1] + (s1.c[1] - s0.c[1]) * u);
    palette[i * 4 + 2] = Math.round(s0.c[2] + (s1.c[2] - s0.c[2]) * u);
    palette[i * 4 + 3] = 255;
  }
  return palette;
})();
const INSIDE_COLOR = [62, 44, 27, 255]; // 만델브로 집합 내부 (잉크)

// ---------- 상태 ----------
const DEFAULT_VIEW = { cx: -0.5, cy: 0, range: 1.5 }; // a in [-2,1], b in [-1.5,1.5]

const FAVORITES = [
  { name: "Seahorse Valley",   cx: -0.7435,         cy:  0.13135,        range: 0.0035 },
  { name: "Elephant Valley",   cx:  0.275,          cy:  0.0,            range: 0.06   },
  { name: "Mini-Mandelbrot",   cx: -1.7499,         cy:  0.0,            range: 0.012  },
  { name: "Spiral",            cx: -0.7453,         cy:  0.1127,         range: 0.0006 },
  { name: "Triple Spiral",     cx: -0.088,          cy:  0.654,          range: 0.012  },
];

const state = {
  view: { ...DEFAULT_VIEW },
  maxIter: 120,
  width: 0,
  height: 0,
  dpr: 1,
  imageData: null,
  rendering: false,
  renderToken: 0,
  clickedC: null,
};

// ---------- 캔버스 fit ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2); // DPR 상한 2 (성능)
  const w = Math.max(1, Math.floor(rect.width * dpr));
  const h = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  state.width = w;
  state.height = h;
  state.dpr = dpr;
}

// ---------- 좌표 변환 ----------
function pixelToComplex(px, py) {
  const { cx, cy, range } = state.view;
  const aspect = state.width / state.height;
  const xRange = range * Math.max(1, aspect);
  const yRange = range * Math.max(1, 1 / aspect);
  const a = cx + ((px / state.width) * 2 - 1) * xRange;
  const b = cy - ((py / state.height) * 2 - 1) * yRange;
  return { a, b };
}

function complexToPixel(a, b) {
  const { cx, cy, range } = state.view;
  const aspect = state.width / state.height;
  const xRange = range * Math.max(1, aspect);
  const yRange = range * Math.max(1, 1 / aspect);
  const px = ((a - cx) / xRange + 1) * 0.5 * state.width;
  const py = (1 - (b - cy) / yRange) * 0.5 * state.height;
  return { px, py };
}

// ---------- 만델브로 반복 ----------
function mandelbrotIter(ca, cb, maxIter) {
  let za = 0, zb = 0;
  let za2 = 0, zb2 = 0;
  let n = 0;
  while (n < maxIter && (za2 + zb2) <= 4) {
    zb = 2 * za * zb + cb;
    za = za2 - zb2 + ca;
    za2 = za * za;
    zb2 = zb * zb;
    n++;
  }
  if (n >= maxIter) return { n, za, zb, escaped: false };
  // smooth coloring: nu = log2(log2(|z|)/log2(2)) 보정
  const log_zn = Math.log(za2 + zb2) / 2;
  const nu = Math.log(log_zn / Math.log(2)) / Math.log(2);
  return { n: n + 1 - nu, za, zb, escaped: true };
}

// ---------- 점진 렌더 ----------
let renderRAF = null;

function startRender() {
  if (renderRAF) cancelAnimationFrame(renderRAF);
  state.renderToken++;
  const myToken = state.renderToken;
  state.rendering = true;
  progressFill.style.width = "0%";

  fitCanvas();
  const W = state.width;
  const H = state.height;

  // ImageData 캐시
  if (!state.imageData || state.imageData.width !== W || state.imageData.height !== H) {
    state.imageData = ctx.createImageData(W, H);
  }
  const data = state.imageData.data;

  // 배경 초기화 (paper)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 252; data[i+1] = 248; data[i+2] = 235; data[i+3] = 255;
  }
  ctx.putImageData(state.imageData, 0, 0);

  const maxIter = state.maxIter;

  // 점진 렌더: 한 줄씩 → 매 프레임 N줄. 큰 캔버스에서도 UI 부드럽게.
  const ROWS_PER_FRAME = Math.max(2, Math.floor(H / 60));
  let y = 0;

  function tick() {
    if (myToken !== state.renderToken) return; // 취소됨
    const yEnd = Math.min(H, y + ROWS_PER_FRAME);
    for (; y < yEnd; y++) {
      for (let x = 0; x < W; x++) {
        const { a, b } = pixelToComplex(x, y);
        const r = mandelbrotIter(a, b, maxIter);
        const idx = (y * W + x) * 4;
        if (!r.escaped) {
          data[idx]   = INSIDE_COLOR[0];
          data[idx+1] = INSIDE_COLOR[1];
          data[idx+2] = INSIDE_COLOR[2];
          data[idx+3] = INSIDE_COLOR[3];
        } else {
          // 정규화 — 발산 빠를수록 t 작음 → palette 앞쪽(밝음)
          let t = r.n / maxIter;
          // 비선형 매핑 — 디테일 강조
          t = Math.pow(Math.min(1, Math.max(0, t)), 0.45);
          const pi = Math.min(255, Math.max(0, Math.floor(t * 255)));
          data[idx]   = PALETTE[pi*4];
          data[idx+1] = PALETTE[pi*4+1];
          data[idx+2] = PALETTE[pi*4+2];
          data[idx+3] = 255;
        }
      }
    }
    ctx.putImageData(state.imageData, 0, 0);
    progressFill.style.width = `${Math.round((y / H) * 100)}%`;
    if (y < H) {
      renderRAF = requestAnimationFrame(tick);
    } else {
      state.rendering = false;
      progressFill.style.width = "100%";
      setTimeout(() => { if (!state.rendering) progressFill.style.width = "0%"; }, 350);
      // 클릭 마커 위치 갱신
      updateClickMarker();
    }
  }
  renderRAF = requestAnimationFrame(tick);
}

// ---------- 상태 표시 ----------
function fmt(n, d = 6) {
  if (!isFinite(n)) return "—";
  if (Math.abs(n) >= 1) d = Math.max(3, d - 2);
  const r = n.toFixed(d);
  return r.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
}
function fmtCompact(n) {
  if (Math.abs(n) < 1e-3) return n.toExponential(2);
  return Number(n.toFixed(8)).toString();
}

function updateStatus() {
  const v = state.view;
  const sign = v.cy >= 0 ? "+" : "−";
  stCenter.textContent = `${fmtCompact(v.cx)} ${sign} ${fmtCompact(Math.abs(v.cy))}i`;
  stRange.textContent = fmtCompact(v.range);
  const zoom = DEFAULT_VIEW.range / v.range;
  stZoom.textContent = zoom >= 1000 ? `×${zoom.toExponential(2)}` : `×${zoom.toFixed(zoom < 10 ? 2 : 0)}`;
  stIter.textContent = String(state.maxIter);
}

// ---------- KaTeX 정의 ----------
function renderKaTeX(elId, tex) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!window.katex) { el.textContent = tex; return; }
  try { katex.render(tex, el, { displayMode: false, throwOnError: false }); }
  catch (_) { el.textContent = tex; }
}
function renderInlineHTML(elId, tex) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!window.katex) { el.textContent = tex; return; }
  try { el.innerHTML = katex.renderToString(tex, { displayMode: false, throwOnError: false }); }
  catch (_) { el.textContent = tex; }
}

function renderDefinitions() {
  renderKaTeX("defIter", "z_{n+1} = z_n^2 + c");
  renderKaTeX("defDiv", "|z_n| > 2 \\;\\Rightarrow\\; \\text{발산}");
  renderKaTeX("defPow", "z^2 = (a+bi)^2 = (a^2 - b^2) + 2ab\\,i");
  renderKaTeX("defMem", "c \\in M \\iff \\{z_n\\} \\text{ 유계}");
  renderKaTeX("defInit", "z_0 = 0,\\;\\; c = a + bi");
}

// ---------- 클릭 점 c 궤적 ----------
function showOrbitFor(c) {
  state.clickedC = c;
  orbitPanel.style.display = "";
  const a = c.a, b = c.b;
  const sign = b >= 0 ? "+" : "-";
  renderInlineHTML("orbitC", `c = ${fmtCompact(a)} ${sign} ${fmtCompact(Math.abs(b))}i`);

  // 처음 6항 + 최종 결과
  const trace = [];
  let za = 0, zb = 0;
  trace.push({ a: za, b: zb });
  let escapedAt = -1;
  const N = Math.max(state.maxIter, 200);
  for (let n = 0; n < N; n++) {
    const za2 = za * za, zb2 = zb * zb;
    if (za2 + zb2 > 4 && escapedAt < 0) escapedAt = n;
    const newA = za2 - zb2 + a;
    const newB = 2 * za * zb + b;
    za = newA; zb = newB;
    if (n < 6) trace.push({ a: za, b: zb });
    if (escapedAt >= 0 && n > escapedAt + 4) break;
  }

  if (escapedAt >= 0) {
    renderInlineHTML("orbitResult", `\\text{발산} \\;\\; (n = ${escapedAt}\\text{에서 }|z| > 2)`);
  } else {
    renderInlineHTML("orbitResult", `\\text{유계 (}c \\in M\\text{)}`);
  }

  const lines = trace.map((z, i) => {
    const ai = fmtCompact(z.a);
    const bi = fmtCompact(Math.abs(z.b));
    const sg = z.b >= 0 ? "+" : "−";
    return `z<sub>${i}</sub> = ${ai} ${sg} ${bi}i`;
  });
  orbitTrace.innerHTML = lines.join("<br>");
}

function updateClickMarker() {
  if (!state.clickedC) { clickMarker.style.display = "none"; return; }
  const { px, py } = complexToPixel(state.clickedC.a, state.clickedC.b);
  // px,py는 backing(dpr) 좌표 — CSS 좌표로 변환
  const cssX = px / state.dpr;
  const cssY = py / state.dpr;
  const rect = canvas.getBoundingClientRect();
  if (cssX < 0 || cssX > rect.width || cssY < 0 || cssY > rect.height) {
    clickMarker.style.display = "none";
  } else {
    clickMarker.style.display = "";
    clickMarker.style.left = `${cssX}px`;
    clickMarker.style.top = `${cssY}px`;
  }
}

// ---------- 줌·이동 ----------
function zoomAt(cssX, cssY, factor) {
  // CSS 좌표 → backing 픽셀
  const px = cssX * state.dpr;
  const py = cssY * state.dpr;
  const c = pixelToComplex(px, py);
  state.view.cx = c.a;
  state.view.cy = c.b;
  state.view.range *= factor;
  state.view.range = Math.max(1e-13, Math.min(8, state.view.range));
  updateStatus();
  startRender();
  saveState();
}

function pan(dxRatio, dyRatio) {
  state.view.cx += state.view.range * dxRatio;
  state.view.cy += state.view.range * dyRatio;
  updateStatus();
  startRender();
  saveState();
}

function jumpTo(fav) {
  state.view = { cx: fav.cx, cy: fav.cy, range: fav.range };
  // 깊은 줌이면 반복 횟수 자동 상향
  const zoom = DEFAULT_VIEW.range / fav.range;
  if (zoom > 100 && state.maxIter < 250) setIter(250);
  else if (zoom > 1000 && state.maxIter < 400) setIter(400);
  else updateStatus();
  startRender();
  saveState();
}

function reset() {
  state.view = { ...DEFAULT_VIEW };
  state.clickedC = null;
  orbitPanel.style.display = "none";
  clickMarker.style.display = "none";
  setIter(120, false);
  updateStatus();
  startRender();
  saveState();
}

function setIter(v, doRender = true) {
  state.maxIter = Math.max(50, Math.min(500, v));
  iterSlider.value = String(state.maxIter);
  iterVal.textContent = String(state.maxIter);
  updateStatus();
  if (doRender) {
    startRender();
    saveState();
  }
}

// ---------- 이벤트 ----------
canvas.addEventListener("click", (e) => {
  if (e.shiftKey) return; // shift+click은 mousedown 핸들러에서
  const rect = canvas.getBoundingClientRect();
  const cssX = e.clientX - rect.left;
  const cssY = e.clientY - rect.top;
  zoomAt(cssX, cssY, 0.5); // 클릭한 점 중심으로 2배 줌인
});

canvas.addEventListener("mousedown", (e) => {
  if (!e.shiftKey) return;
  // Shift+클릭: 그 점을 c로 두고 궤적 시각
  const rect = canvas.getBoundingClientRect();
  const cssX = e.clientX - rect.left;
  const cssY = e.clientY - rect.top;
  const px = cssX * state.dpr;
  const py = cssY * state.dpr;
  const c = pixelToComplex(px, py);
  showOrbitFor(c);
  updateClickMarker();
  saveState();
  e.preventDefault();
});

canvas.addEventListener("contextmenu", (e) => {
  // 우클릭 = 줌아웃
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, 2.0);
});

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const cssX = e.clientX - rect.left;
  const cssY = e.clientY - rect.top;
  const factor = e.deltaY < 0 ? 0.7 : 1 / 0.7;
  zoomAt(cssX, cssY, factor);
}, { passive: false });

// 슬라이더
iterSlider.addEventListener("input", () => {
  iterVal.textContent = iterSlider.value;
});
iterSlider.addEventListener("change", () => {
  setIter(parseInt(iterSlider.value, 10));
});

// 버튼
zoomInBtn.addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(rect.width / 2, rect.height / 2, 0.5);
});
zoomOutBtn.addEventListener("click", () => {
  const rect = canvas.getBoundingClientRect();
  zoomAt(rect.width / 2, rect.height / 2, 2.0);
});
resetBtn.addEventListener("click", () => reset());

favGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".fav-btn");
  if (!btn) return;
  const idx = parseInt(btn.dataset.fav, 10);
  if (FAVORITES[idx]) jumpTo(FAVORITES[idx]);
});

// 키보드
window.addEventListener("keydown", (e) => {
  if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
  const rect = canvas.getBoundingClientRect();
  const cx = rect.width / 2, cy = rect.height / 2;
  switch (e.key) {
    case "+": case "=":
      e.preventDefault(); zoomAt(cx, cy, 0.7); break;
    case "-": case "_":
      e.preventDefault(); zoomAt(cx, cy, 1 / 0.7); break;
    case "ArrowLeft":
      e.preventDefault(); pan(-0.2, 0); break;
    case "ArrowRight":
      e.preventDefault(); pan(0.2, 0); break;
    case "ArrowUp":
      e.preventDefault(); pan(0, 0.2); break;
    case "ArrowDown":
      e.preventDefault(); pan(0, -0.2); break;
    case "r": case "R":
      e.preventDefault(); reset(); break;
    case "1": case "2": case "3": case "4": case "5": {
      const idx = parseInt(e.key, 10) - 1;
      if (FAVORITES[idx]) { e.preventDefault(); jumpTo(FAVORITES[idx]); }
      break;
    }
    case "[":
      e.preventDefault(); setIter(state.maxIter - 20); break;
    case "]":
      e.preventDefault(); setIter(state.maxIter + 20); break;
  }
});

// 리사이즈 — 디바운스
let resizeTimer = null;
window.addEventListener("resize", () => {
  if (resizeTimer) clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    state.imageData = null;
    startRender();
  }, 150);
});

// ---------- 영속화 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("state", {
      view: { ...state.view },
      maxIter: state.maxIter,
      clickedC: state.clickedC,
    });
  } catch (_) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return null;
  try {
    return await window.tame.storage.get("state");
  } catch (_) { return null; }
}

// ---------- 부트 ----------
function applyState(s) {
  if (!s || typeof s !== "object") return;
  if (s.view && typeof s.view.cx === "number" && typeof s.view.cy === "number" && typeof s.view.range === "number") {
    state.view = {
      cx: s.view.cx,
      cy: s.view.cy,
      range: Math.max(1e-13, Math.min(8, s.view.range)),
    };
  }
  if (typeof s.maxIter === "number") {
    state.maxIter = Math.max(50, Math.min(500, s.maxIter));
    iterSlider.value = String(state.maxIter);
    iterVal.textContent = String(state.maxIter);
  }
  if (s.clickedC && typeof s.clickedC.a === "number" && typeof s.clickedC.b === "number") {
    state.clickedC = { a: s.clickedC.a, b: s.clickedC.b };
    showOrbitFor(state.clickedC);
  }
}

function boot() {
  fitCanvas();
  renderDefinitions();
  updateStatus();
  startRender();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    const s = await loadState();
    applyState(s);
    boot();
  });
}

(async () => {
  // KaTeX이 defer로 로드 → 약간 기다리기
  const waitKatex = () => new Promise((resolve) => {
    if (window.katex) return resolve();
    let n = 0;
    const t = setInterval(() => {
      n++;
      if (window.katex || n > 40) { clearInterval(t); resolve(); }
    }, 50);
  });
  await waitKatex();
  const s = await loadState();
  applyState(s);
  boot();
})();
