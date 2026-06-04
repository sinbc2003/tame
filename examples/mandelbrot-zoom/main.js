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
  history: [],         // 이전 뷰 (Undo)
  showAbi: false,      // 복소수 좌표 a+bi 표기 토글
  orbitAnimStep: 0,    // 궤적 step별 애니메이션 (0 = idle)
  orbitAnimTimer: null,
};

const MAX_HISTORY = 30;
function pushHistory(v) {
  // 최근 항과 동일하면 추가 안 함
  const last = state.history[state.history.length - 1];
  if (last && Math.abs(last.cx - v.cx) < 1e-12 && Math.abs(last.cy - v.cy) < 1e-12 && Math.abs(last.range - v.range) < 1e-12) return;
  state.history.push({ ...v });
  if (state.history.length > MAX_HISTORY) state.history.shift();
}

// ---------- 캔버스 fit ----------
function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = 1; // 만델브로 렌더 비용 낮춤 — 1배율 고정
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

function colorPixelAt(data, idx, r, maxIter) {
  if (!r.escaped) {
    data[idx]   = INSIDE_COLOR[0];
    data[idx+1] = INSIDE_COLOR[1];
    data[idx+2] = INSIDE_COLOR[2];
    data[idx+3] = INSIDE_COLOR[3];
  } else {
    let t = r.n / maxIter;
    t = Math.pow(Math.min(1, Math.max(0, t)), 0.45);
    const pi = Math.min(255, Math.max(0, Math.floor(t * 255)));
    data[idx]   = PALETTE[pi*4];
    data[idx+1] = PALETTE[pi*4+1];
    data[idx+2] = PALETTE[pi*4+2];
    data[idx+3] = 255;
  }
}

// ---------- Worker pool (인라인 Blob 워커) ----------
// 각 워커는 캔버스의 가로 stripe(yStart~yEnd 범위)에 대해 만델브로 반복을 계산하고
// 색칠된 RGBA 버퍼를 transferable로 회신한다. 메인 스레드 블로킹 없이 N코어 병렬화.
const WORKER_CODE = `
self.onmessage = (e) => {
  const d = e.data;
  const W = d.width, H = d.height;
  const yStart = d.yStart, yEnd = d.yEnd;
  const cx = d.cx, cy = d.cy, range = d.range;
  const maxIter = d.maxIter;
  const palette = d.palette;
  const inside  = d.inside;
  const stripeH = yEnd - yStart;
  const buf = new ArrayBuffer(W * stripeH * 4);
  const data = new Uint8ClampedArray(buf);

  const aspect = W / H;
  const xRange = range * Math.max(1, aspect);
  const yRange = range * Math.max(1, 1 / aspect);
  const log2 = Math.log(2);

  for (let y = yStart; y < yEnd; y++) {
    const py = y - yStart;
    const cb = cy - ((y / H) * 2 - 1) * yRange;
    for (let x = 0; x < W; x++) {
      const ca = cx + ((x / W) * 2 - 1) * xRange;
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
      const idx = (py * W + x) * 4;
      if (n >= maxIter) {
        data[idx] = inside[0]; data[idx+1] = inside[1];
        data[idx+2] = inside[2]; data[idx+3] = inside[3];
      } else {
        const log_zn = Math.log(za2 + zb2) / 2;
        const nu = Math.log(log_zn / log2) / log2;
        const nSmooth = n + 1 - nu;
        let t = nSmooth / maxIter;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        t = Math.pow(t, 0.45);
        let pi = Math.floor(t * 255);
        if (pi < 0) pi = 0; else if (pi > 255) pi = 255;
        data[idx]   = palette[pi*4];
        data[idx+1] = palette[pi*4+1];
        data[idx+2] = palette[pi*4+2];
        data[idx+3] = 255;
      }
    }
  }
  self.postMessage({ token: d.token, yStart: yStart, yEnd: yEnd, width: W, buffer: buf }, [buf]);
};
`;

const workerPool = (() => {
  let url = null;
  let workers = [];
  try {
    const blob = new Blob([WORKER_CODE], { type: "application/javascript" });
    url = URL.createObjectURL(blob);
    const N = Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4));
    for (let i = 0; i < N; i++) workers.push(new Worker(url));
  } catch (_) {
    workers = [];
  }
  return {
    url,
    workers,
    get size() { return this.workers.length; },
    get available() { return this.workers.length > 0; },
    // 진행 중인 모든 워커 작업을 즉시 폐기 (terminate 후 재생성)
    abortAll() {
      for (const w of this.workers) {
        try { w.terminate(); } catch (_) {}
      }
      this.workers = [];
      if (!this.url) return;
      try {
        const N = Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4));
        for (let i = 0; i < N; i++) this.workers.push(new Worker(this.url));
      } catch (_) {}
    },
  };
})();

function startRender() {
  if (renderRAF) cancelAnimationFrame(renderRAF);
  // 진행 중인 워커가 있으면 즉시 중단 (zoom/pan 연속 입력 시 응답성 확보)
  if (state.rendering && workerPool.available) {
    workerPool.abortAll();
  }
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

  // ---- Pass 1: 메인 스레드 저해상도 미리보기 (즉각 피드백) ----
  // 4x4 블록 한 픽셀만 계산. 가벼우므로 동기 처리 (수백 ms 내)
  const STEP = 4;
  const previewIter = Math.min(maxIter, 80);
  for (let y = 0; y < H; y += STEP) {
    for (let x = 0; x < W; x += STEP) {
      const { a, b } = pixelToComplex(x, y);
      const r = mandelbrotIter(a, b, previewIter);
      for (let dy = 0; dy < STEP && y + dy < H; dy++) {
        for (let dx = 0; dx < STEP && x + dx < W; dx++) {
          const idx = ((y + dy) * W + (x + dx)) * 4;
          colorPixelAt(data, idx, r, previewIter);
        }
      }
    }
  }
  ctx.putImageData(state.imageData, 0, 0);
  progressFill.style.width = "30%";

  if (myToken !== state.renderToken) return;

  // ---- Pass 2: 워커 풀로 stripe 병렬 계산 ----
  if (!workerPool.available) {
    // 워커 사용 불가 — 메인 스레드로 fallback (점진 RAF)
    let yLine = 0;
    const ROWS_PER_FRAME = Math.max(8, Math.floor(H / 24));
    function tickFallback() {
      if (myToken !== state.renderToken) return;
      const yEnd = Math.min(H, yLine + ROWS_PER_FRAME);
      for (; yLine < yEnd; yLine++) {
        for (let x = 0; x < W; x++) {
          const { a, b } = pixelToComplex(x, yLine);
          const r = mandelbrotIter(a, b, maxIter);
          const idx = (yLine * W + x) * 4;
          colorPixelAt(data, idx, r, maxIter);
        }
      }
      ctx.putImageData(state.imageData, 0, 0);
      progressFill.style.width = `${Math.round(30 + (yLine / H) * 70)}%`;
      if (yLine < H) {
        renderRAF = requestAnimationFrame(tickFallback);
      } else {
        state.rendering = false;
        progressFill.style.width = "100%";
        setTimeout(() => { if (!state.rendering) progressFill.style.width = "0%"; }, 350);
        updateClickMarker();
      }
    }
    renderRAF = requestAnimationFrame(tickFallback);
    return;
  }

  const N = workerPool.size;
  // 균등 분할: 마지막 워커가 나머지 행을 가져감
  const stripeH = Math.max(1, Math.floor(H / N));
  let completed = 0;
  const view = state.view;

  for (let i = 0; i < N; i++) {
    const yStart = i * stripeH;
    const yEnd = (i === N - 1) ? H : Math.min(H, yStart + stripeH);
    if (yStart >= yEnd) {
      completed++;
      continue;
    }
    const w = workerPool.workers[i];
    w.onmessage = (e) => {
      const msg = e.data;
      // stale 결과 폐기 (zoom 변경 등으로 token이 달라진 경우)
      if (msg.token !== myToken || myToken !== state.renderToken) return;
      const stripe = new Uint8ClampedArray(msg.buffer);
      const sH = msg.yEnd - msg.yStart;
      // 메인 ImageData에 stripe 복사
      for (let yy = 0; yy < sH; yy++) {
        const dst = ((msg.yStart + yy) * W) * 4;
        const src = (yy * msg.width) * 4;
        data.set(stripe.subarray(src, src + msg.width * 4), dst);
      }
      // 부분 putImageData로 즉시 반영 (전체 다시 안 그림)
      ctx.putImageData(state.imageData, 0, 0, 0, msg.yStart, W, sH);
      completed++;
      progressFill.style.width = `${Math.round(30 + (completed / N) * 70)}%`;
      if (completed >= N) {
        state.rendering = false;
        progressFill.style.width = "100%";
        setTimeout(() => { if (!state.rendering) progressFill.style.width = "0%"; }, 350);
        updateClickMarker();
      }
    };
    w.onerror = () => {
      completed++;
      if (completed >= N) {
        state.rendering = false;
        progressFill.style.width = "0%";
      }
    };
    w.postMessage({
      token: myToken,
      width: W,
      height: H,
      yStart, yEnd,
      cx: view.cx,
      cy: view.cy,
      range: view.range,
      maxIter,
      palette: PALETTE,
      inside: INSIDE_COLOR,
    });
  }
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
  stCenter.textContent = `$${fmtCompact(v.cx)} ${sign === "−" ? "-" : sign} ${fmtCompact(Math.abs(v.cy))}i$`;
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
let orbitFullTrace = [];
let orbitEscapedAt = -1;

function showOrbitFor(c, opts) {
  state.clickedC = c;
  orbitPanel.style.display = "";
  const a = c.a, b = c.b;
  const sign = b >= 0 ? "+" : "-";
  if (state.showAbi) {
    renderInlineHTML("orbitC", `c = ${fmtCompact(a)} ${sign} ${fmtCompact(Math.abs(b))}i \\;\\; \\text{(}\\,a=${fmtCompact(a)},\\; b=${fmtCompact(b)}\\,)`);
  } else {
    renderInlineHTML("orbitC", `c = ${fmtCompact(a)} ${sign} ${fmtCompact(Math.abs(b))}i`);
  }

  // 풀 trace 구축
  orbitFullTrace = [];
  let za = 0, zb = 0;
  orbitFullTrace.push({ a: za, b: zb });
  orbitEscapedAt = -1;
  const N = Math.max(state.maxIter, 200);
  for (let n = 0; n < N; n++) {
    const za2 = za * za, zb2 = zb * zb;
    if (za2 + zb2 > 4 && orbitEscapedAt < 0) orbitEscapedAt = n;
    const newA = za2 - zb2 + a;
    const newB = 2 * za * zb + b;
    za = newA; zb = newB;
    if (n < 12) orbitFullTrace.push({ a: za, b: zb });
    if (orbitEscapedAt >= 0 && n > orbitEscapedAt + 4) break;
  }

  if (orbitEscapedAt >= 0) {
    renderInlineHTML("orbitResult", `\\text{발산} \\;\\; (n = ${orbitEscapedAt}\\text{에서 }|z| > 2)`);
  } else {
    renderInlineHTML("orbitResult", `\\text{유계 (}c \\in M\\text{)}`);
  }

  // 애니메이션 모드 vs 즉시 모드
  const animate = opts && opts.animate;
  if (animate) {
    state.orbitAnimStep = 1;
    if (state.orbitAnimTimer) clearInterval(state.orbitAnimTimer);
    state.orbitAnimTimer = setInterval(() => {
      state.orbitAnimStep++;
      renderOrbitTrace();
      if (state.orbitAnimStep >= orbitFullTrace.length) {
        clearInterval(state.orbitAnimTimer);
        state.orbitAnimTimer = null;
      }
    }, 700);
  } else {
    state.orbitAnimStep = orbitFullTrace.length;
  }
  renderOrbitTrace();
}

function renderOrbitTrace() {
  const limit = Math.min(orbitFullTrace.length, state.orbitAnimStep || orbitFullTrace.length);
  const lines = orbitFullTrace.slice(0, limit).map((z, i) => {
    const ai = fmtCompact(z.a);
    const bi = fmtCompact(Math.abs(z.b));
    const sg = z.b >= 0 ? "+" : "−";
    if (state.showAbi) {
      return `z<sub>${i}</sub> = ${ai} ${sg} ${bi}i &nbsp; <span style="color:var(--muted); font-size:11px;">(a=${ai}, b=${z.b >= 0 ? bi : "−" + bi})</span>`;
    }
    return `z<sub>${i}</sub> = ${ai} ${sg} ${bi}i`;
  });
  if (state.orbitAnimTimer && limit < orbitFullTrace.length) {
    lines.push(`<span style="color:var(--muted); font-size:11px;">… 다음 항 계산 중 (${limit}/${orbitFullTrace.length})</span>`);
  }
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
  pushHistory(state.view);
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
  pushHistory(state.view);
  state.view.cx += state.view.range * dxRatio;
  state.view.cy += state.view.range * dyRatio;
  updateStatus();
  startRender();
  saveState();
}

function jumpTo(fav) {
  pushHistory(state.view);
  state.view = { cx: fav.cx, cy: fav.cy, range: fav.range };
  // 깊은 줌이면 반복 횟수 자동 상향
  const zoom = DEFAULT_VIEW.range / fav.range;
  if (zoom > 100 && state.maxIter < 250) setIter(250);
  else if (zoom > 1000 && state.maxIter < 400) setIter(400);
  else updateStatus();
  startRender();
  saveState();
}

function undoView() {
  const prev = state.history.pop();
  if (!prev) return;
  state.view = { ...prev };
  updateStatus();
  startRender();
  saveState();
}

function reset() {
  pushHistory(state.view);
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
  showOrbitFor(c, { animate: true });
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

const undoBtn = document.getElementById("undoBtn");
if (undoBtn) {
  undoBtn.addEventListener("click", () => undoView());
}
const abiToggle = document.getElementById("abiToggle");
if (abiToggle) {
  abiToggle.addEventListener("change", () => {
    state.showAbi = abiToggle.checked;
    if (state.clickedC) {
      // 즉시 표기 갱신
      showOrbitFor(state.clickedC, { animate: false });
    }
    saveState();
  });
}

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
    case "u": case "U":
      e.preventDefault(); undoView(); break;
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

// 캔버스 리사이즈 자동 재렌더 (P2 패치)
(function(){
  try {
    const __c = document.querySelector('canvas');
    if (typeof ResizeObserver !== 'undefined' && __c) {
      new ResizeObserver(() => {
        try { if (typeof render === 'function') render(); else if (typeof draw === 'function') draw(); } catch (_) {}
      }).observe(__c);
    }
  } catch (_) {}
})();
