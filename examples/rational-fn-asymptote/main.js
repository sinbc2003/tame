// 유리함수 y=k/x 점근선 — Tier 3
// k 슬라이더 + 추적점 애니메이션 (x→0+, x→∞)

const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");
const kInput = document.getElementById("k");
const kVal = document.getElementById("k-val");
const fnText = document.getElementById("fn-text");
const ptText = document.getElementById("pt-text");
const statusInfo = document.getElementById("status-info");

let dpr = window.devicePixelRatio || 1;
let W = 0, H = 0;
let k = 2;
let trackX = null;
let raf = 0;
let mode = null;

function resize() {
  const r = cv.getBoundingClientRect();
  W = r.width; H = r.height;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}
const ro = new ResizeObserver(resize);
ro.observe(cv);

// k 슬라이더: 0을 가로지를 때 그래프 점프 방지를 위해 부호별로 부드럽게 처리.
// 이전 부호를 유지하는 dead zone (|v| < 0.05)을 두어 양수/음수 구간 사이를 명확히 분리.
let prevKSign = 1;
kInput.addEventListener("input", () => {
  let v = parseFloat(kInput.value);
  if (v > 0) prevKSign = 1;
  else if (v < 0) prevKSign = -1;
  if (Math.abs(v) < 0.05) {
    // dead zone — 이전 부호 유지하여 점프 방지
    v = prevKSign * 0.05;
  } else if (Math.abs(v) < 0.1) {
    // 부호별 최소값 보장
    v = (v >= 0) ? 0.1 : -0.1;
  }
  k = v;
  kVal.textContent = k.toFixed(2);
  fnText.textContent = `$y = \\frac{${k.toFixed(2)}}{x}$`;
  // 애니메이션이 종료된(mode=null이지만 trackX 잔존) 상태에서 k 변경 시 trackX 초기화
  if (!mode) {
    trackX = null;
    ptText.textContent = "—";
  }
  draw();
});

document.getElementById("run-zero").addEventListener("click", () => {
  cancelAnimationFrame(raf);
  mode = "zero";
  trackX = 4; // start away from 0
  step();
});
document.getElementById("run-inf").addEventListener("click", () => {
  cancelAnimationFrame(raf);
  mode = "inf";
  trackX = 0.4; // start near 0
  step();
});
document.getElementById("stop").addEventListener("click", () => {
  cancelAnimationFrame(raf);
  raf = 0; mode = null;
  statusInfo.textContent = "정지";
});
document.getElementById("reset").addEventListener("click", () => {
  cancelAnimationFrame(raf);
  raf = 0; mode = null; trackX = null;
  k = 2; kInput.value = "2"; kVal.textContent = "2.0";
  fnText.textContent = "$y = \\frac{2.0}{x}$";
  ptText.textContent = "—";
  statusInfo.textContent = "초기화";
  draw();
});

function step() {
  if (mode === "zero") {
    trackX *= 0.96;
    if (trackX < 0.01) {
      ptText.textContent = `(${trackX.toExponential(2)}, ${(k/trackX).toFixed(0)})`;
      draw();
      statusInfo.textContent = "$x \\to 0^+$ : $y$가 무한히 커짐 ($y$축 점근선)";
      mode = null; raf = 0;
      return;
    }
  } else if (mode === "inf") {
    trackX *= 1.04;
    if (trackX > 50) {
      ptText.textContent = `(${trackX.toFixed(1)}, ${(k/trackX).toExponential(2)})`;
      draw();
      statusInfo.textContent = "$x \\to \\infty$ : $y$가 $0$에 한없이 가까워짐 ($x$축 점근선)";
      mode = null; raf = 0;
      return;
    }
  }
  draw();
  ptText.textContent = `(${trackX.toFixed(3)}, ${(k/trackX).toFixed(3)})`;
  raf = requestAnimationFrame(step);
}

const RANGE = 6; // -6..6
function w2s(x, y) {
  const sc = Math.min(W, H) / (2 * RANGE);
  return [W/2 + x*sc, H/2 - y*sc];
}

function drawGrid() {
  ctx.fillStyle = "#EFE7D2";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -RANGE; i <= RANGE; i++) {
    if (i === 0) continue;
    const [sx, ] = w2s(i, 0);
    ctx.moveTo(sx, 0); ctx.lineTo(sx, H);
    const [, sy] = w2s(0, i);
    ctx.moveTo(0, sy); ctx.lineTo(W, sy);
  }
  ctx.stroke();
  // asymptotes (red dashed) = axes
  ctx.strokeStyle = "#C75D2C";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  const [, ay] = w2s(0, 0);
  ctx.moveTo(0, ay); ctx.lineTo(W, ay);
  const [ax, ] = w2s(0, 0);
  ctx.moveTo(ax, 0); ctx.lineTo(ax, H);
  ctx.stroke();
  ctx.setLineDash([]);
  // axis labels
  ctx.fillStyle = "#8B7355";
  ctx.font = "12px D2Coding, monospace";
  ctx.fillText("x", W - 14, ay - 4);
  ctx.fillText("y", ax + 6, 14);
  ctx.fillText("O", ax + 4, ay + 14);
  // ticks
  for (let i = -RANGE; i <= RANGE; i++) {
    if (i === 0) continue;
    const [sx, ] = w2s(i, 0);
    ctx.fillText(String(i), sx - 4, ay + 14);
    const [, sy] = w2s(0, i);
    ctx.fillText(String(i), ax + 6, sy + 4);
  }
}

function drawCurve() {
  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 2.4;
  // right branch x>0
  ctx.beginPath();
  let started = false;
  for (let x = 0.05; x <= RANGE + 0.5; x += 0.02) {
    const y = k / x;
    if (Math.abs(y) > RANGE * 1.5) { started = false; continue; }
    const [sx, sy] = w2s(x, y);
    if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  // left branch x<0
  ctx.beginPath();
  started = false;
  for (let x = -0.05; x >= -RANGE - 0.5; x -= 0.02) {
    const y = k / x;
    if (Math.abs(y) > RANGE * 1.5) { started = false; continue; }
    const [sx, sy] = w2s(x, y);
    if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
}

function drawTrack() {
  if (trackX == null) return;
  const x = trackX;
  const y = k / x;
  // clamp visually but still draw
  const drawX = Math.max(-RANGE * 1.05, Math.min(RANGE * 1.05, x));
  const drawY = Math.max(-RANGE * 1.05, Math.min(RANGE * 1.05, y));
  const [sx, sy] = w2s(drawX, drawY);
  // shadow line to nearest axis
  ctx.strokeStyle = "rgba(199,93,44,0.5)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  if (mode === "zero") {
    const [ax0, ] = w2s(0, drawY);
    ctx.moveTo(sx, sy); ctx.lineTo(ax0, sy);
  } else if (mode === "inf") {
    const [, ay0] = w2s(drawX, 0);
    ctx.moveTo(sx, sy); ctx.lineTo(sx, ay0);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // dot
  ctx.fillStyle = "#C75D2C";
  ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#3E2C1B";
  ctx.font = "bold 12px D2Coding, monospace";
  ctx.fillText(`(${x.toFixed(2)}, ${y.toFixed(2)})`, sx + 10, sy - 10);
}

function draw() {
  drawGrid();
  drawCurve();
  drawTrack();
}

resize();

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    window.tame.log && window.tame.log.info && window.tame.log.info("rational-fn-asymptote activated");
  });
}
