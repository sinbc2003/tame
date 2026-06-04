// 합성함수와 역함수 (Tier 1 .eduapp)
// f, g 프리셋 그래프 + 합성 (g∘f) + 역함수 모드

const FUNCS = {
  lin:   { f: (x) => 2 * x + 1, label: "2x+1", domain: [-Infinity, Infinity], inverse: (y) => (y - 1) / 2, hasInv: true },
  sq:    { f: (x) => x * x,     label: "x²",   domain: [-Infinity, Infinity], inverse: (y) => Math.sqrt(y), hasInv: false /* 다대일 */ },
  sqrt:  { f: (x) => x >= 0 ? Math.sqrt(x) : NaN, label: "√x", domain: [0, Infinity], inverse: (y) => y >= 0 ? y * y : NaN, hasInv: true },
  recip: { f: (x) => x !== 0 ? 1 / x : NaN, label: "1/x", domain: [-Infinity, Infinity, 0], inverse: (y) => y !== 0 ? 1 / y : NaN, hasInv: true },
  cube:  { f: (x) => x * x * x, label: "x³",   domain: [-Infinity, Infinity], inverse: (y) => Math.cbrt(y), hasInv: true },
  abs:   { f: (x) => Math.abs(x), label: "|x|", domain: [-Infinity, Infinity], inverse: (y) => y >= 0 ? y : NaN, hasInv: false },
  lin2:  { f: (x) => x + 2,     label: "x+2",  domain: [-Infinity, Infinity], inverse: (y) => y - 2, hasInv: true },
  lin3:  { f: (x) => x - 1,     label: "x-1",  domain: [-Infinity, Infinity], inverse: (y) => y + 1, hasInv: true },
};

const els = {
  modeSeg: document.getElementById("mode-seg"),
  fnF: document.getElementById("fn-f"),
  fnG: document.getElementById("fn-g"),
  fnRowG: document.getElementById("fn-row-g"),
  xSlider: document.getElementById("xSlider"),
  xVal: document.getElementById("xVal"),
  cardX: document.getElementById("card-x"),
  cardFx: document.getElementById("card-fx"),
  cardGfx: document.getElementById("card-gfx"),
  card3Role: document.getElementById("card-3-role"),
  showF: document.getElementById("show-f"),
  showG: document.getElementById("show-g"),
  showComp: document.getElementById("show-comp"),
  showInv: document.getElementById("show-inv"),
  toggleG: document.getElementById("toggle-g"),
  toggleComp: document.getElementById("toggle-comp"),
  toggleInv: document.getElementById("toggle-inv"),
  legG: document.getElementById("leg-g"),
  legC: document.getElementById("leg-c"),
  legI: document.getElementById("leg-i"),
  playBtn: document.getElementById("play-btn"),
  resetBtn: document.getElementById("reset-btn"),
  status: document.getElementById("status-info"),
  canvas: document.getElementById("board"),
};

const ctx = els.canvas.getContext("2d");
const view = { xmin: -6, xmax: 6, ymin: -6, ymax: 6 };

const state = {
  mode: "compose",
  f: "lin",
  g: "sq",
  x: 1,
  showF: true,
  showG: true,
  showComp: true,
  showInv: true,
  playing: false,
};

let playTimer = null;

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = els.canvas.getBoundingClientRect();
  els.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  els.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return rect;
}

function px(x, rect) { return ((x - view.xmin) / (view.xmax - view.xmin)) * rect.width; }
function py(y, rect) { return rect.height - ((y - view.ymin) / (view.ymax - view.ymin)) * rect.height; }

function drawGrid(rect) {
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.font = "11px D2Coding, monospace";
  ctx.fillStyle = "#8B7355";

  for (let x = Math.ceil(view.xmin); x <= Math.floor(view.xmax); x++) {
    ctx.beginPath();
    ctx.moveTo(px(x, rect), 0);
    ctx.lineTo(px(x, rect), rect.height);
    ctx.stroke();
    if (x !== 0) ctx.fillText(String(x), px(x, rect) + 2, py(0, rect) + 12);
  }
  for (let y = Math.ceil(view.ymin); y <= Math.floor(view.ymax); y++) {
    ctx.beginPath();
    ctx.moveTo(0, py(y, rect));
    ctx.lineTo(rect.width, py(y, rect));
    ctx.stroke();
    if (y !== 0) ctx.fillText(String(y), px(0, rect) + 4, py(y, rect) - 2);
  }

  // axes
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, py(0, rect)); ctx.lineTo(rect.width, py(0, rect)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(0, rect), 0); ctx.lineTo(px(0, rect), rect.height); ctx.stroke();

  // y = x 점선
  ctx.strokeStyle = "#A57F4C";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(px(view.xmin, rect), py(view.xmin, rect));
  ctx.lineTo(px(view.xmax, rect), py(view.xmax, rect));
  ctx.stroke();
  ctx.setLineDash([]);
}

function plotFn(fn, color, rect, options = {}) {
  ctx.strokeStyle = color;
  ctx.lineWidth = options.lw || 2.5;
  ctx.beginPath();
  let first = true;
  const N = 400;
  for (let i = 0; i <= N; i++) {
    const x = view.xmin + ((view.xmax - view.xmin) * i) / N;
    const y = fn(x);
    if (!Number.isFinite(y) || y < view.ymin - 50 || y > view.ymax + 50) {
      first = true;
      continue;
    }
    if (first) {
      ctx.moveTo(px(x, rect), py(y, rect));
      first = false;
    } else {
      ctx.lineTo(px(x, rect), py(y, rect));
    }
  }
  ctx.stroke();
}

function plotInverseSwapped(fn, color, rect) {
  // y = f^{-1}(x) ⇔ 점 (f(x), x)
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 3]);
  ctx.beginPath();
  let first = true;
  const N = 400;
  for (let i = 0; i <= N; i++) {
    const x = view.xmin + ((view.xmax - view.xmin) * i) / N;
    const y = fn(x);
    if (!Number.isFinite(y) || y < view.ymin - 50 || y > view.ymax + 50) {
      first = true;
      continue;
    }
    // (y, x): 그래프를 y=x에 대해 대칭
    if (first) {
      ctx.moveTo(px(y, rect), py(x, rect));
      first = false;
    } else {
      ctx.lineTo(px(y, rect), py(x, rect));
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawArrow(x1, y1, x2, y2, color, rect) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  const X1 = px(x1, rect), Y1 = py(y1, rect), X2 = px(x2, rect), Y2 = py(y2, rect);
  ctx.beginPath();
  ctx.moveTo(X1, Y1);
  ctx.lineTo(X2, Y2);
  ctx.stroke();
  // 화살촉
  const ang = Math.atan2(Y2 - Y1, X2 - X1);
  const sz = 9;
  ctx.beginPath();
  ctx.moveTo(X2, Y2);
  ctx.lineTo(X2 - sz * Math.cos(ang - 0.4), Y2 - sz * Math.sin(ang - 0.4));
  ctx.lineTo(X2 - sz * Math.cos(ang + 0.4), Y2 - sz * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

function dot(x, y, color, rect, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px(x, rect), py(y, rect), 5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "bold 12px D2Coding, monospace";
    ctx.fillText(label, px(x, rect) + 8, py(y, rect) - 8);
  }
}

function fmt(n, d=2) {
  if (!Number.isFinite(n)) return "정의되지 않음";
  if (Math.abs(n) < 1e-10) return "0.00";
  return n.toFixed(d);
}

function refresh() {
  const rect = setupCanvas();
  drawGrid(rect);

  const F = FUNCS[state.f];
  const G = FUNCS[state.g];
  const fOnly = (x) => F.f(x);
  const gOnly = (x) => G.f(x);
  const compFn = (x) => G.f(F.f(x));

  if (state.mode === "compose") {
    if (state.showF) plotFn(fOnly, "#2563B0", rect);
    if (state.showG) plotFn(gOnly, "#C75D2C", rect);
    if (state.showComp) plotFn(compFn, "#2E6B4F", rect, { lw: 3 });

    // 추적 점 + 화살표
    const x = state.x;
    const fx = F.f(x);
    const gfx = G.f(fx);
    if (Number.isFinite(fx)) {
      // (x, 0) → (x, f(x))
      drawArrow(x, 0, x, fx, "#2563B0", rect);
      dot(x, fx, "#2563B0", rect, "(x, f(x))");
      if (Number.isFinite(gfx)) {
        // (x, f(x)) → (f(x), f(x)) by horizontal slide via y=x
        // 실제 흐름: (x, f(x)) → 점 위치 (f(x), g(f(x))) 직선으로
        drawArrow(x, fx, fx, gfx, "#2E6B4F", rect);
        dot(fx, gfx, "#2E6B4F", rect, "(f(x), g(f(x)))");
      }
    }

    els.cardX.textContent = fmt(x);
    els.cardFx.textContent = fmt(fx);
    els.cardGfx.textContent = fmt(gfx);
    els.card3Role.textContent = "g(f(x))";
  } else {
    // inverse mode
    if (state.showF) plotFn(fOnly, "#2563B0", rect);
    if (state.showInv) plotInverseSwapped(fOnly, "#8B5A8C", rect);

    const x = state.x;
    const fx = F.f(x);
    if (Number.isFinite(fx)) {
      // f: (x, f(x))
      dot(x, fx, "#2563B0", rect, "(x, f(x))");
      // 대칭점 (f(x), x) on f^{-1}
      dot(fx, x, "#8B5A8C", rect, "(f(x), x)");
      // 점선 잇기
      ctx.strokeStyle = "#A57F4C";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px(x, rect), py(fx, rect));
      ctx.lineTo(px(fx, rect), py(x, rect));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    els.cardX.textContent = fmt(x);
    els.cardFx.textContent = fmt(fx);
    els.cardGfx.textContent = F.hasInv ? fmt(F.inverse ? F.inverse(x) : NaN) : "(역함수 없음)";
    els.card3Role.textContent = "f⁻¹(x)";
  }

  els.xVal.textContent = fmt(state.x);
  // KaTeX 마커 사용 — innerHTML로 전환하여 $..$ 자동 렌더 트리거
  const statusHtml = `$f = ${F.label}$, $g = ${G.label}$, $x = ${fmt(state.x)}$`;
  if (window.katex) {
    try {
      els.status.innerHTML = statusHtml.replace(/\$([^$]+)\$/g, (_, tex) => {
        try { return katex.renderToString(tex, { throwOnError: false }); }
        catch(_) { return tex; }
      });
    } catch(_) {
      els.status.textContent = `f = ${F.label}, g = ${G.label}, x = ${fmt(state.x)}`;
    }
  } else {
    els.status.innerHTML = statusHtml;
  }
}

// 모드
els.modeSeg.querySelectorAll("button").forEach((b) => {
  b.addEventListener("click", () => {
    state.mode = b.dataset.mode;
    els.modeSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    if (state.mode === "inverse") {
      els.fnRowG.style.display = "none";
      els.toggleG.style.display = "none";
      els.toggleComp.style.display = "none";
      els.toggleInv.style.display = "flex";
      els.legG.style.display = "none";
      els.legC.style.display = "none";
      els.legI.style.display = "inline-flex";
    } else {
      els.fnRowG.style.display = "block";
      els.toggleG.style.display = "flex";
      els.toggleComp.style.display = "flex";
      els.toggleInv.style.display = "none";
      els.legG.style.display = "inline-flex";
      els.legC.style.display = "inline-flex";
      els.legI.style.display = "none";
    }
    refresh();
  });
});

els.fnF.addEventListener("change", () => { state.f = els.fnF.value; refresh(); });
els.fnG.addEventListener("change", () => { state.g = els.fnG.value; refresh(); });
els.xSlider.addEventListener("input", () => { state.x = parseFloat(els.xSlider.value); refresh(); });

els.showF.addEventListener("change", () => { state.showF = els.showF.checked; refresh(); });
els.showG.addEventListener("change", () => { state.showG = els.showG.checked; refresh(); });
els.showComp.addEventListener("change", () => { state.showComp = els.showComp.checked; refresh(); });
els.showInv.addEventListener("change", () => { state.showInv = els.showInv.checked; refresh(); });

els.playBtn.addEventListener("click", () => {
  if (state.playing) {
    state.playing = false;
    els.playBtn.textContent = "자동 추적";
    if (playTimer) clearInterval(playTimer);
    return;
  }
  state.playing = true;
  els.playBtn.textContent = "정지";
  state.x = -5;
  els.xSlider.value = state.x;
  playTimer = setInterval(() => {
    state.x += 0.1;
    if (state.x > 5) state.x = -5;
    els.xSlider.value = state.x;
    refresh();
  }, 80);
});

els.resetBtn.addEventListener("click", () => {
  state.x = 1;
  els.xSlider.value = state.x;
  if (state.playing) {
    state.playing = false;
    els.playBtn.textContent = "자동 추적";
    if (playTimer) clearInterval(playTimer);
  }
  refresh();
});

window.addEventListener("resize", () => refresh());
new ResizeObserver(() => refresh()).observe(els.canvas);

refresh();

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    window.tame.log && window.tame.log.info && window.tame.log.info("function-compose activated");
  });
}
