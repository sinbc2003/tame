// 등비급수 — Tier 1 .eduapp
// 막대 누적 + 정사각형 분할 두 모드

const state = {
  a: 1, r: 0.5, n: 10,
  vis: "square",     // "square" | "bar" | "both"
  playing: false,
  raf: 0,
  lastT: 0,
};

const els = {
  a: document.getElementById("a"),
  r: document.getElementById("r"),
  n: document.getElementById("n"),
  aVal: document.getElementById("aVal"),
  rVal: document.getElementById("rVal"),
  nVal: document.getElementById("nVal"),
  cardA: document.getElementById("card-a"),
  cardR: document.getElementById("card-r"),
  cardSn: document.getElementById("card-sn"),
  cardSinf: document.getElementById("card-sinf"),
  cardSinfWrap: document.getElementById("card-sinf-wrap"),
  verdict: document.getElementById("verdict"),
  bar: document.getElementById("bar"),
  square: document.getElementById("square"),
  barWrap: document.getElementById("bar-wrap"),
  squareWrap: document.getElementById("square-wrap"),
  step1: document.getElementById("step-1"),
  step5: document.getElementById("step-5"),
  play: document.getElementById("play"),
  status: document.getElementById("status-info"),
};

const ctxBar = els.bar.getContext("2d");
const ctxSq = els.square.getContext("2d");

const COLOR = {
  bar: "#2E6B9E",
  barAlt: "#9C4FA9",
  limit: "#9B3F8E",
  diverge: "#C13B2C",
  border: "#E8DCC4",
  ink: "#3E2C1B",
  muted: "#8B7355",
  surface: "#FFFCF5",
};

function fmt(n, d=3) {
  if (!isFinite(n)) return "∞";
  if (Math.abs(n) > 1e6) return n.toExponential(2);
  return (Math.abs(n) < 1e-12 ? 0 : n).toFixed(d);
}

function setupCanvas(canvas, ctx) {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  // 최소 폴백 — getBoundingClientRect가 0 을 돌려주는 초기 마운트 상황 보강
  const w = (r.width  >= 2) ? r.width  : (canvas.clientWidth  || canvas.offsetWidth  || 480);
  const h = (r.height >= 2) ? r.height : (canvas.clientHeight || canvas.offsetHeight || 320);
  canvas.width  = Math.max(2, Math.floor(w * dpr));
  canvas.height = Math.max(2, Math.floor(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width: w, height: h };
}

function partialSum(a, r, n) {
  if (Math.abs(1 - r) < 1e-12) return a * n;
  return a * (1 - Math.pow(r, n)) / (1 - r);
}

function drawBar() {
  const r = setupCanvas(els.bar, ctxBar);
  const ctx = ctxBar;
  // 옅은 그라데이션 배경
  const bgGrad = ctx.createLinearGradient(0, 0, 0, r.height);
  bgGrad.addColorStop(0, "#FFFCF5");
  bgGrad.addColorStop(1, "#F5EFE0");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, r.width, r.height);

  const a = state.a, q = state.r, n = state.n;
  const converges = Math.abs(q) < 1;
  const Sinf = converges ? a / (1 - q) : null;
  const Sn = partialSum(a, q, n);

  // y축 범위 (세로 누적)
  const samples = [0, Sn];
  if (Sinf !== null) samples.push(Sinf);
  for (let k = 0; k < Math.min(n, 30); k++) samples.push(partialSum(a, q, k + 1));
  const lo = Math.min(...samples, -0.2);
  const hi = Math.max(...samples, 0.2);
  const span = Math.max(hi - lo, 0.5);
  const pad = span * 0.18;
  const ymin = lo - pad, ymax = hi + pad;

  const margin = { l: 70, r: 30, t: 20, b: 30 };
  const W = r.width - margin.l - margin.r;
  const H = r.height - margin.t - margin.b;
  const ox = margin.l, oy = margin.t;
  // y → 화면 픽셀 (위가 큰 값)
  const yToPx = v => oy + H - ((v - ymin) / (ymax - ymin)) * H;

  // ===== 세로 모눈 (y축 격자) =====
  ctx.strokeStyle = "rgba(232,220,196,0.6)";
  ctx.lineWidth = 1;
  const yTicks = niceTicks(ymin, ymax, 6);
  for (const v of yTicks) {
    const yy = yToPx(v);
    ctx.beginPath();
    ctx.moveTo(ox, yy);
    ctx.lineTo(ox + W, yy);
    ctx.stroke();
  }

  // y축 라벨
  ctx.fillStyle = COLOR.muted;
  ctx.font = "10.5px D2Coding, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const v of yTicks) {
    ctx.fillText(fmt(v, 2), ox - 6, yToPx(v));
  }

  // x축 (y=0)
  if (ymin <= 0 && ymax >= 0) {
    ctx.strokeStyle = COLOR.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const y0 = yToPx(0);
    ctx.moveTo(ox, y0);
    ctx.lineTo(ox + W, y0);
    ctx.stroke();
  }

  // ===== 세로 누적 막대 — 각 항을 가로 좌표 k에 그리고, 누적 부분합 S_k까지 쌓는다 =====
  const POS_COLOR = "#2E6B9E"; // 양수항 파랑
  const NEG_COLOR = "#C13B2C"; // 음수항 빨강
  const barW = Math.max(6, Math.min(34, W / Math.max(n, 8) * 0.78));
  let cum = 0;
  for (let k = 0; k < n; k++) {
    const term = a * Math.pow(q, k);
    const prev = cum;
    cum += term;
    const cx = ox + (W * (k + 0.5)) / Math.max(n, 8);
    const yPrev = yToPx(prev);
    const yCum = yToPx(cum);
    const top = Math.min(yPrev, yCum);
    const bot = Math.max(yPrev, yCum);
    const bh = Math.max(1, bot - top);
    const isPos = term >= 0;
    ctx.fillStyle = isPos ? POS_COLOR : NEG_COLOR;
    ctx.globalAlpha = Math.max(0.55, 1 - k * 0.012);
    ctx.fillRect(cx - barW / 2, top, barW, bh);
    ctx.strokeStyle = "rgba(26,26,26,0.4)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(cx - barW / 2, top, barW, bh);
    ctx.globalAlpha = 1;
    // 부호 마크
    if (barW > 14) {
      ctx.fillStyle = "white";
      ctx.font = "bold 10px D2Coding, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const mid = (top + bot) / 2;
      ctx.fillText(isPos ? "+" : "−", cx, mid);
    }
  }

  // S_n marker — 가로 점선
  ctx.strokeStyle = COLOR.bar;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(ox, yToPx(Sn));
  ctx.lineTo(ox + W, yToPx(Sn));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLOR.bar;
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("S_" + n + " = " + fmt(Sn), ox + 6, yToPx(Sn) - 4);

  // S∞ asymptote — 가로 점선
  if (Sinf !== null) {
    ctx.strokeStyle = COLOR.limit;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox, yToPx(Sinf));
    ctx.lineTo(ox + W, yToPx(Sinf));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLOR.limit;
    ctx.font = "bold 12px D2Coding, monospace";
    ctx.textAlign = "right";
    ctx.fillText("S∞ = " + fmt(Sinf), ox + W - 6, yToPx(Sinf) - 4);
  } else {
    ctx.fillStyle = "rgba(193,59,44,0.10)";
    ctx.fillRect(ox, oy, W, H);
    ctx.fillStyle = COLOR.diverge;
    ctx.font = "bold 14px D2Coding, monospace";
    ctx.textAlign = "right";
    ctx.fillText("발산 (|r|=" + fmt(Math.abs(q),2) + " ≥ 1)", ox + W - 4, oy + 18);
  }

  // 범례
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = POS_COLOR;
  ctx.fillRect(ox + 4, oy + 4, 10, 10);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath("양수항 ar^k") : "양수항 ar^k"), ox + 18, oy + 13);
;
  ctx.fillStyle = NEG_COLOR;
  ctx.fillRect(ox + 96, oy + 4, 10, 10);
  ctx.fillStyle = COLOR.ink;
  ctx.fillText("음수항", ox + 110, oy + 13);
}

function niceTicks(lo, hi, count) {
  const span = hi - lo;
  if (span <= 0) return [lo];
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let step;
  if (norm < 1.5) step = 1 * mag;
  else if (norm < 3) step = 2 * mag;
  else if (norm < 7) step = 5 * mag;
  else step = 10 * mag;
  const start = Math.ceil(lo / step) * step;
  const ticks = [];
  for (let v = start; v <= hi + 1e-9; v += step) {
    ticks.push(Math.round(v / step) * step);
    if (ticks.length > 30) break;
  }
  return ticks;
}


function drawSquare() {
  const r = setupCanvas(els.square, ctxSq);
  const ctx = ctxSq;
  ctx.clearRect(0, 0, r.width, r.height);

  // unit square area visualization
  // we visualize sum_{k=0}^{n-1} |a|·|q|^k vs unit square (drawn proportionally)
  // when r=1/2, classic square halving
  const a = state.a, q = state.r, n = state.n;
  const absSinf = (Math.abs(q) < 1) ? Math.abs(a) / (1 - Math.abs(q)) : null;
  const scale = absSinf !== null ? absSinf : 4 * Math.abs(a);

  const margin = 24;
  const sz = Math.min(r.width, r.height) - margin * 2;
  const ox = (r.width - sz) / 2;
  const oy = (r.height - sz) / 2;

  // outer unit square
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox, oy, sz, sz);

  // recursive halving when r is positive < 1: cleanest visual
  if (q > 0 && q < 1 && Math.abs(a) > 1e-9) {
    let x = ox, y = oy, w = sz, h = sz;
    let horiz = true;
    for (let k = 0; k < n; k++) {
      const t = Math.pow(q, k) * Math.abs(a) / scale; // share of remaining
      const fillSize = horiz ? w * (1 - q) : h * (1 - q);
      const c1 = "#C75D2C", c2 = "#2E6B9E", c3 = "#6B7E4E", c4 = "#D4A35C";
      const colors = [c1, c2, c3, c4];
      ctx.fillStyle = colors[k % 4];
      ctx.globalAlpha = 0.78;
      if (horiz) {
        ctx.fillRect(x, y, fillSize, h);
        x += fillSize; w -= fillSize;
      } else {
        ctx.fillRect(x, y, w, fillSize);
        y += fillSize; h -= fillSize;
      }
      ctx.globalAlpha = 1;
      horiz = !horiz;
      if (w < 0.5 || h < 0.5) break;
    }
  } else {
    // fallback: stacked bars from bottom
    const sinfBase = (q < 0 && Math.abs(q) < 1) ? Math.abs(a) / (1 - q * q) : Math.abs(a) * Math.max(n, 6);
    const total = sinfBase;
    let acc = 0;
    let horiz = true;
    let x = ox, y = oy, w = sz, h = sz;
    for (let k = 0; k < Math.min(n, 30); k++) {
      const term = Math.abs(a * Math.pow(q, k));
      const ratio = total > 0 ? term / total : 1 / (k + 1);
      const fillSize = horiz ? w * ratio : h * ratio;
      const palette = ["#C75D2C", "#2E6B9E", "#6B7E4E", "#D4A35C", "#9B3F8E"];
      ctx.fillStyle = palette[k % palette.length];
      ctx.globalAlpha = a * Math.pow(q, k) >= 0 ? 0.7 : 0.4;
      if (horiz) { ctx.fillRect(x, y, fillSize, h); x += fillSize; w -= fillSize; }
      else { ctx.fillRect(x, y, w, fillSize); y += fillSize; h -= fillSize; }
      ctx.globalAlpha = 1;
      horiz = !horiz;
      if (w < 0.4 || h < 0.4) break;
      acc += term;
    }
  }

  ctx.fillStyle = COLOR.muted;
  ctx.font = "12px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`정사각형 = S∞ ${(absSinf !== null) ? fmt(absSinf,2) : "(발산)"}`, r.width / 2, oy + sz + 18);
}

function rerender() {
  state.a = parseFloat(els.a.value);
  state.r = parseFloat(els.r.value);
  state.n = parseInt(els.n.value, 10);
  els.aVal.textContent = state.a.toFixed(2);
  els.rVal.textContent = state.r.toFixed(2);
  els.nVal.textContent = state.n;
  els.cardA.textContent = state.a.toFixed(2);
  els.cardR.textContent = state.r.toFixed(2);
  const Sn = partialSum(state.a, state.r, state.n);
  els.cardSn.textContent = fmt(Sn);

  const conv = Math.abs(state.r) < 1;
  if (conv) {
    const Sinf = state.a / (1 - state.r);
    els.cardSinf.textContent = fmt(Sinf);
    els.cardSinfWrap.classList.remove("diverge");
    els.cardSinfWrap.classList.add("limit");
    els.verdict.textContent = `|r| = ${Math.abs(state.r).toFixed(2)} < 1  ⇒  수렴   S∞ = a / (1 − r) = ${fmt(Sinf)}`;
    els.verdict.className = "verdict conv";
  } else {
    els.cardSinf.textContent = "발산";
    els.cardSinfWrap.classList.remove("limit");
    els.cardSinfWrap.classList.add("diverge");
    els.verdict.textContent = `|r| = ${Math.abs(state.r).toFixed(2)} ≥ 1  ⇒  발산`;
    els.verdict.className = "verdict div";
  }

  // visibility
  els.barWrap.style.display = (state.vis === "bar" || state.vis === "both") ? "" : "none";
  els.squareWrap.style.display = (state.vis === "square" || state.vis === "both") ? "" : "none";
  // re-grid columns
  document.querySelector(".canvas-row").style.gridTemplateColumns =
    state.vis === "both" ? "1.4fr 1fr" : "1fr";

  drawBar();
  drawSquare();
}

function setVis(v) {
  state.vis = v;
  document.querySelectorAll("[data-vis]").forEach(b => b.classList.toggle("active", b.dataset.vis === v));
  rerender();
}

function applyPreset(p) {
  if (p === "half") { els.a.value = 1; els.r.value = 0.5; els.n.value = 10; }
  if (p === "third") { els.a.value = 1; els.r.value = 1/3; els.n.value = 10; }
  if (p === "alt") { els.a.value = 1; els.r.value = -0.5; els.n.value = 10; }
  if (p === "boundary") { els.a.value = 1; els.r.value = 1; els.n.value = 10; }
  if (p === "div") { els.a.value = 1; els.r.value = 1.2; els.n.value = 8; }
  rerender();
}

function step(d) {
  let n = parseInt(els.n.value, 10) + d;
  n = Math.max(1, Math.min(50, n));
  els.n.value = n;
  rerender();
}

function tick(t) {
  if (!state.playing) return;
  if (!state.lastT) state.lastT = t;
  if (t - state.lastT > 240) {
    state.lastT = t;
    let n = parseInt(els.n.value, 10);
    if (n >= 50) {
      state.playing = false;
      els.play.textContent = "재생 ▶";
      return;
    }
    els.n.value = n + 1;
    rerender();
  }
  state.raf = requestAnimationFrame(tick);
}

["input", "change"].forEach(ev => {
  els.a.addEventListener(ev, rerender);
  els.r.addEventListener(ev, rerender);
  els.n.addEventListener(ev, rerender);
});
els.step1.addEventListener("click", () => step(1));
els.step5.addEventListener("click", () => step(5));
els.play.addEventListener("click", () => {
  state.playing = !state.playing;
  els.play.textContent = state.playing ? "■ 정지" : "재생 ▶";
  state.lastT = 0;
  if (state.playing) {
    if (parseInt(els.n.value, 10) >= 50) els.n.value = 1;
    state.raf = requestAnimationFrame(tick);
  } else {
    cancelAnimationFrame(state.raf);
  }
});
document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
document.querySelectorAll("[data-vis]").forEach(b => b.addEventListener("click", () => setVis(b.dataset.vis)));

window.addEventListener("resize", rerender);
const ro = new ResizeObserver(rerender); ro.observe(els.bar); ro.observe(els.square);

// 초기 렌더 — 레이아웃 settle 후 캔버스 박스가 0이 되지 않도록 다단 보장
function bootRender() {
  rerender();
  // 일부 호스트(file://, 늦게 마운트되는 iframe)에서 첫 getBoundingClientRect()가 0 인 케이스 보강
  requestAnimationFrame(() => {
    rerender();
    setTimeout(rerender, 80);
    setTimeout(rerender, 240);
    setTimeout(rerender, 600);
  });
}
if (document.readyState === "complete" || document.readyState === "interactive") {
  bootRender();
} else {
  document.addEventListener("DOMContentLoaded", bootRender, { once: true });
}


// 프리셋 라벨 KaTeX 렌더 (auto-render가 못 잡는 경우 강제)
function renderPresetLabels() {
  if (typeof katex === 'undefined') {
    setTimeout(renderPresetLabels, 200);
    return;
  }
  document.querySelectorAll('button[data-preset]').forEach(btn => {
    if (btn.dataset.katexed) return;
    const txt = btn.textContent.trim();
    const m = /^[$](.+)[$]$/.exec(txt);
    if (m) {
      try {
        btn.innerHTML = katex.renderToString(m[1], { throwOnError: false });
        btn.dataset.katexed = '1';
      } catch (e) {}
    }
  });
}
window.addEventListener('load', () => setTimeout(renderPresetLabels, 100));
document.addEventListener('DOMContentLoaded', () => setTimeout(renderPresetLabels, 100));
