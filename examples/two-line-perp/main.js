// 두 직선의 평행·수직 조건 — Tier 2 .eduapp
// y = m1 x + b1, y = m2 x + b2

const state = { m1: 1, b1: 0, m2: -1, b2: 0, auto: true };

const els = {
  m1: document.getElementById("m1"),
  b1: document.getElementById("b1"),
  m2: document.getElementById("m2"),
  b2: document.getElementById("b2"),
  m1Val: document.getElementById("m1Val"),
  b1Val: document.getElementById("b1Val"),
  m2Val: document.getElementById("m2Val"),
  b2Val: document.getElementById("b2Val"),
  cardM1: document.getElementById("card-m1"),
  cardM2: document.getElementById("card-m2"),
  cardProd: document.getElementById("card-prod"),
  cardDiff: document.getElementById("card-diff"),
  cardProdWrap: document.getElementById("card-prod-wrap"),
  cardDiffWrap: document.getElementById("card-diff-wrap"),
  verdict: document.getElementById("verdict"),
  theta: document.getElementById("theta"),
  auto: document.getElementById("auto-detect"),
  status: document.getElementById("status-info"),
  canvas: document.getElementById("board"),
  snapPerp: document.getElementById("snap-perp"),
  snapPar: document.getElementById("snap-par"),
};

const ctx = els.canvas.getContext("2d");

// 좌표계: -10..10 양방향
const view = { xmin: -10, xmax: 10, ymin: -7, ymax: 7 };

function fmt(n, d=2) {
  const s = (Math.abs(n) < 1e-10 ? 0 : n).toFixed(d);
  return n < 0 && s[0] !== "−" && Math.abs(n) >= 1e-10 ? "−" + Math.abs(n).toFixed(d) : s.replace("-", "−");
}

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = els.canvas.getBoundingClientRect();
  els.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  els.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function px(x) {
  const rect = els.canvas.getBoundingClientRect();
  return ((x - view.xmin) / (view.xmax - view.xmin)) * rect.width;
}
function py(y) {
  const rect = els.canvas.getBoundingClientRect();
  return rect.height - ((y - view.ymin) / (view.ymax - view.ymin)) * rect.height;
}

function drawGrid() {
  const rect = els.canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);

  // grid lines
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.font = "11px D2Coding, monospace";
  ctx.fillStyle = "#8B7355";

  for (let x = Math.ceil(view.xmin); x <= Math.floor(view.xmax); x++) {
    ctx.beginPath();
    ctx.moveTo(px(x), 0);
    ctx.lineTo(px(x), rect.height);
    ctx.stroke();
    if (x !== 0) ctx.fillText(String(x), px(x) + 2, py(0) + 12);
  }
  for (let y = Math.ceil(view.ymin); y <= Math.floor(view.ymax); y++) {
    ctx.beginPath();
    ctx.moveTo(0, py(y));
    ctx.lineTo(rect.width, py(y));
    ctx.stroke();
    if (y !== 0) ctx.fillText(String(y), px(0) + 4, py(y) - 2);
  }

  // axes
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, py(0)); ctx.lineTo(rect.width, py(0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(0), 0); ctx.lineTo(px(0), rect.height); ctx.stroke();
  ctx.fillStyle = "#3E2C1B";
  ctx.fillText("O", px(0) + 4, py(0) + 12);
}

function drawLine(m, b, color) {
  const rect = els.canvas.getBoundingClientRect();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  // line clipped at view box
  const y1 = m * view.xmin + b;
  const y2 = m * view.xmax + b;
  ctx.moveTo(px(view.xmin), py(y1));
  ctx.lineTo(px(view.xmax), py(y2));
  ctx.stroke();
}

function intersect(m1, b1, m2, b2) {
  if (Math.abs(m1 - m2) < 1e-9) return null;
  const x = (b2 - b1) / (m1 - m2);
  const y = m1 * x + b1;
  return { x, y };
}

function drawAngleArc(p, m1, m2) {
  if (!p) return;
  if (p.x < view.xmin || p.x > view.xmax || p.y < view.ymin || p.y > view.ymax) return;
  const cx = px(p.x), cy = py(p.y);
  // 직선 두 방향 단위 벡터
  const a1 = Math.atan(m1);
  const a2 = Math.atan(m2);
  // 캔버스는 y가 아래로 증가 → 각도 부호 반전
  const A1 = -a1, A2 = -a2;
  let start = Math.min(A1, A2), end = Math.max(A1, A2);
  // 사잇각 (직선 사이 작은 각)
  let sweep = end - start;
  if (sweep > Math.PI / 2) {
    // 직선 사이의 작은 각만 그리기 → 다른 쪽 호 사용
    start = end;
    end = start + (Math.PI - sweep);
    sweep = end - start;
  }
  const isPerp = Math.abs(m1 * m2 + 1) < 0.05;
  ctx.strokeStyle = isPerp ? "#C75D2C" : "#8B7355";
  ctx.fillStyle = isPerp ? "rgba(199,93,44,0.18)" : "rgba(139,115,85,0.12)";
  ctx.lineWidth = 2;
  const R = 32;
  if (isPerp) {
    // 직각 표시 (작은 정사각형)
    const u1 = { x: Math.cos(A1), y: Math.sin(A1) };
    const u2 = { x: Math.cos(A2), y: Math.sin(A2) };
    const s = 16;
    ctx.beginPath();
    ctx.moveTo(cx + u1.x * s, cy + u1.y * s);
    ctx.lineTo(cx + (u1.x + u2.x) * s, cy + (u1.y + u2.y) * s);
    ctx.lineTo(cx + u2.x * s, cy + u2.y * s);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, R, start, end);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, start, end);
    ctx.closePath();
    ctx.fill();
  }
  // 교점 점
  ctx.fillStyle = "#3E2C1B";
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 2 * Math.PI); ctx.fill();
}

function thetaDeg(m1, m2) {
  if (Math.abs(1 + m1 * m2) < 1e-9) return 90;
  const t = Math.abs((m1 - m2) / (1 + m1 * m2));
  return (Math.atan(t) * 180) / Math.PI;
}

// KaTeX 렌더 헬퍼 — innerHTML 안 $..$ 또는 raw LaTeX를 변환
function rTeX(el, latexHtml) {
  if (!el) return;
  if (!window.katex) { el.innerHTML = latexHtml; return; }
  // $...$ 인라인 토큰을 KaTeX 변환
  const html = String(latexHtml).replace(/\$([^$]+)\$/g, (_, tex) => {
    try { return window.katex.renderToString(tex, { throwOnError: false, displayMode: false }); }
    catch (_) { return tex; }
  });
  el.innerHTML = html;
}

function refresh() {
  setupCanvas();
  drawGrid();
  drawLine(state.m1, state.b1, "#C75D2C");
  drawLine(state.m2, state.b2, "#2E6B4F");
  const p = intersect(state.m1, state.b1, state.m2, state.b2);
  drawAngleArc(p, state.m1, state.m2);

  els.m1Val.textContent = fmt(state.m1, 2);
  els.b1Val.textContent = fmt(state.b1, 1);
  els.m2Val.textContent = fmt(state.m2, 2);
  els.b2Val.textContent = fmt(state.b2, 1);

  els.cardM1.textContent = fmt(state.m1, 2);
  els.cardM2.textContent = fmt(state.m2, 2);
  const prod = state.m1 * state.m2;
  const diff = Math.abs(prod + 1);
  els.cardProd.textContent = fmt(prod, 2);
  els.cardDiff.textContent = fmt(diff, 2);

  const isPerp = state.auto && diff < 0.05;
  const isPar = state.auto && Math.abs(state.m1 - state.m2) < 0.02;

  els.cardProdWrap.classList.toggle("flag-perp", isPerp);
  els.cardDiffWrap.classList.toggle("flag-perp", isPerp);
  els.cardM1.parentElement.classList.toggle("flag-par", isPar);
  els.cardM2.parentElement.classList.toggle("flag-par", isPar);

  els.verdict.classList.remove("perp", "par");
  if (isPerp) {
    rTeX(els.verdict, `수직!  $m_1 \\cdot m_2 = ${fmt(prod, 3)} \\approx -1$`);
    els.verdict.classList.add("perp");
  } else if (isPar) {
    if (Math.abs(state.b1 - state.b2) < 0.02) {
      rTeX(els.verdict, `일치  $m_1 = m_2 = ${fmt(state.m1, 2)}$, $b_1 = b_2$`);
    } else {
      rTeX(els.verdict, `평행  $m_1 = m_2 = ${fmt(state.m1, 2)}$, 절편 다름`);
    }
    els.verdict.classList.add("par");
  } else {
    rTeX(els.verdict, `$m_1 \\cdot m_2 = ${fmt(prod, 2)}$,  사잇각 $\\approx ${fmt(thetaDeg(state.m1, state.m2), 1)}°$`);
  }

  els.theta.textContent = fmt(thetaDeg(state.m1, state.m2), 1) + "°";
  els.status.textContent = isPerp ? "수직" : isPar ? "평행" : "일반";
}

["m1","b1","m2","b2"].forEach((k) => {
  els[k].addEventListener("input", () => {
    state[k] = parseFloat(els[k].value);
    refresh();
  });
});
els.auto.addEventListener("change", () => {
  state.auto = els.auto.checked;
  refresh();
});

els.snapPerp.addEventListener("click", () => {
  if (Math.abs(state.m1) < 1e-3) {
    rTeX(els.status, "$m_1 \\approx 0$이면 수직선은 수직(정의되지 않음)");
    return;
  }
  const target = -1 / state.m1;
  // 슬라이더 범위 ±10으로 확장. 만약 그래도 범위 밖이면 클램프 경고
  const SMAX = 10;
  if (Math.abs(target) > SMAX) {
    state.m2 = Math.max(-SMAX, Math.min(SMAX, target));
    rTeX(els.status, `$m_2 = -1/m_1 = ${fmt(target, 2)}$ — 슬라이더 범위(±${SMAX}) 초과, ${fmt(state.m2, 2)}로 클램프`);
  } else {
    state.m2 = target;
  }
  els.m2.value = String(state.m2);
  refresh();
});

els.snapPar.addEventListener("click", () => {
  state.m2 = state.m1;
  els.m2.value = String(state.m2);
  refresh();
});

const presets = {
  ex1: { m1: 1, b1: -1, m2: 1, b2: 2 },
  ex2: { m1: 2, b1: 0, m2: -0.5, b2: 1 },
  ex3: { m1: 0.5, b1: -2, m2: -2, b2: 1 },
  ex4: { m1: 3, b1: 0, m2: 1, b2: 0 },
};
document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const pr = presets[btn.dataset.preset];
    if (!pr) return;
    Object.assign(state, pr);
    els.m1.value = String(pr.m1);
    els.b1.value = String(pr.b1);
    els.m2.value = String(pr.m2);
    els.b2.value = String(pr.b2);
    refresh();
  });
});

window.addEventListener("resize", () => refresh());
new ResizeObserver(() => refresh()).observe(els.canvas);

refresh();

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    window.tame.log && window.tame.log.info && window.tame.log.info("two-line-perp activated");
  });
}
