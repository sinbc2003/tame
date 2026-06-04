// 단위원과 삼각함수 — Tier 1 .eduapp
// 좌측 단위원 + 우측 sin/cos/tan 그래프 동시 갱신

const COLORS = {
  bg: "#F5EFE0",
  surface: "#FFFCF5",
  surface2: "#EFE7D2",
  ink: "#3E2C1B",
  muted: "#8B7355",
  primary: "#A57F4C",
  accent: "#C75D2C",
  border: "#E8DCC4",
  curve: "#6B4F2E",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  soft: "#B89A6F",
};

const circleCanvas = document.getElementById("circle");
const graphCanvas = document.getElementById("graph");
const cctx = circleCanvas.getContext("2d");
const gctx = graphCanvas.getContext("2d");

const thetaSlider = document.getElementById("theta");
const thetaVal = document.getElementById("thetaVal");
const showSin = document.getElementById("showSin");
const showCos = document.getElementById("showCos");
const showTan = document.getElementById("showTan");
const showTangent = document.getElementById("showTangent");
const autoBtn = document.getElementById("autoBtn");
const speedSlider = document.getElementById("speed");
const speedVal = document.getElementById("speedVal");
const unitSeg = document.getElementById("unitSeg");
const rangeSeg = document.getElementById("rangeSeg");
const jumps = document.getElementById("jumps");
const paneSubLeft = document.getElementById("paneSubLeft");
const paneSubRight = document.getElementById("paneSubRight");

const vTheta = document.getElementById("vTheta");
const vSin = document.getElementById("vSin");
const vCos = document.getElementById("vCos");
const vTan = document.getElementById("vTan");

const state = {
  angleDeg: 0,
  unit: "deg",
  range: "0_4pi",
  showSin: true,
  showCos: true,
  showTan: true,
  showTangent: false,
  autoRotate: false,
  speedDegPerSec: 60,
  // R6: 최근 방문한 각도 trail — 사용자 상호작용을 시각에 누적 반영
  angleTrail: [],
};

let lastTs = 0;

function fitCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = canvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 480;
    if (ch < 10) ch = 480;
  }
  canvas.width = Math.max(1, Math.floor(cw * dpr));
  canvas.height = Math.max(1, Math.floor(ch * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: cw, h: ch };
}

// R6: 새로운 각도 방문을 trail에 push (최근 8개 유지). 같은 각이 연속이면 push 안 함.
function pushAngleTrail(deg) {
  const arr = state.angleTrail;
  if (arr.length && Math.abs(arr[arr.length - 1] - deg) < 0.5) return;
  arr.push(deg);
  if (arr.length > 8) arr.shift();
}

function fmt(n, d = 4) {
  if (!isFinite(n)) return "정의되지 않음";
  return n.toFixed(d);
}

function formatAngle(deg) {
  if (state.unit === "deg") return `${deg.toFixed(1)}°`;
  const rad = (deg * Math.PI) / 180;
  return `${rad.toFixed(4)} rad`;
}

// ---------- 좌측 단위원 ----------
function drawCircle() {
  const { w, h } = fitCanvas(circleCanvas, cctx);
  cctx.fillStyle = COLORS.surface;
  cctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.36;

  // 사분면 음영 (베이지 변주)
  const quadColors = ["#F2E8D0", "#EEE2C5", "#F2E8D0", "#EEE2C5"];
  cctx.save();
  cctx.fillStyle = quadColors[0];
  cctx.fillRect(cx, cy - r * 1.4, r * 1.4, r * 1.4);
  cctx.fillStyle = quadColors[1];
  cctx.fillRect(cx - r * 1.4, cy - r * 1.4, r * 1.4, r * 1.4);
  cctx.fillStyle = quadColors[2];
  cctx.fillRect(cx - r * 1.4, cy, r * 1.4, r * 1.4);
  cctx.fillStyle = quadColors[3];
  cctx.fillRect(cx, cy, r * 1.4, r * 1.4);
  cctx.restore();

  // 그리드
  cctx.strokeStyle = COLORS.border;
  cctx.lineWidth = 1;
  cctx.beginPath();
  for (let i = -1; i <= 1; i += 0.5) {
    if (i === 0) continue;
    cctx.moveTo(cx + i * r, cy - r * 1.3);
    cctx.lineTo(cx + i * r, cy + r * 1.3);
    cctx.moveTo(cx - r * 1.3, cy + i * r);
    cctx.lineTo(cx + r * 1.3, cy + i * r);
  }
  cctx.stroke();

  // 축
  cctx.strokeStyle = COLORS.muted;
  cctx.lineWidth = 1.5;
  cctx.beginPath();
  cctx.moveTo(cx - r * 1.4, cy);
  cctx.lineTo(cx + r * 1.4, cy);
  cctx.moveTo(cx, cy - r * 1.4);
  cctx.lineTo(cx, cy + r * 1.4);
  cctx.stroke();

  // 축 화살표 + 라벨
  cctx.fillStyle = COLORS.muted;
  cctx.font = "12px D2Coding, monospace";
  cctx.textAlign = "left";
  cctx.fillText("x", cx + r * 1.4 + 6, cy + 4);
  cctx.textAlign = "center";
  cctx.fillText("y", cx, cy - r * 1.4 - 6);

  // 단위 눈금 라벨
  cctx.fillStyle = COLORS.muted;
  cctx.font = "11px D2Coding, monospace";
  cctx.textAlign = "center";
  cctx.fillText("1", cx + r, cy + 14);
  cctx.fillText("−1", cx - r, cy + 14);
  cctx.textAlign = "right";
  cctx.fillText("1", cx - 4, cy - r + 4);
  cctx.fillText("−1", cx - 4, cy + r + 4);

  // 단위원
  cctx.strokeStyle = COLORS.curve;
  cctx.lineWidth = 2;
  cctx.beginPath();
  cctx.arc(cx, cy, r, 0, Math.PI * 2);
  cctx.stroke();

  const theta = (state.angleDeg * Math.PI) / 180;
  const px = cx + r * Math.cos(theta);
  const py = cy - r * Math.sin(theta);

  // 각도 호 음영
  const sweep = state.angleDeg;
  cctx.save();
  cctx.fillStyle = "rgba(212, 163, 92, 0.28)";
  cctx.beginPath();
  cctx.moveTo(cx, cy);
  const arcR = r * 0.32;
  if (sweep >= 0) {
    cctx.arc(cx, cy, arcR, 0, -theta, true);
  } else {
    cctx.arc(cx, cy, arcR, 0, -theta, false);
  }
  cctx.closePath();
  cctx.fill();
  cctx.strokeStyle = COLORS.highlight;
  cctx.lineWidth = 1.5;
  cctx.beginPath();
  if (sweep >= 0) {
    cctx.arc(cx, cy, arcR, 0, -theta, true);
  } else {
    cctx.arc(cx, cy, arcR, 0, -theta, false);
  }
  cctx.stroke();
  cctx.restore();

  // θ 라벨
  const labelAngle = -theta / 2;
  const labelR = arcR + 18;
  cctx.fillStyle = COLORS.curve;
  cctx.font = "13px Pretendard, sans-serif";
  cctx.textAlign = "center";
  cctx.textBaseline = "middle";
  cctx.fillText("θ", cx + Math.cos(labelAngle) * labelR, cy + Math.sin(labelAngle) * labelR);

  // cos θ 표시 (O→Px x축 부분, highlight)
  const cosLen = r * Math.cos(theta);
  cctx.strokeStyle = COLORS.highlight;
  cctx.lineWidth = 4;
  cctx.beginPath();
  cctx.moveTo(cx, cy);
  cctx.lineTo(cx + cosLen, cy);
  cctx.stroke();

  // sin θ 표시 (Px→P 수선, success)
  cctx.strokeStyle = COLORS.success;
  cctx.lineWidth = 4;
  cctx.setLineDash([]);
  cctx.beginPath();
  cctx.moveTo(cx + cosLen, cy);
  cctx.lineTo(px, py);
  cctx.stroke();

  // 라벨 (cos, sin)
  cctx.fillStyle = COLORS.primary;
  cctx.font = "bold 12px D2Coding, monospace";
  cctx.textAlign = "center";
  cctx.textBaseline = Math.sin(theta) >= 0 ? "top" : "bottom";
  cctx.fillText(`cos θ = ${fmt(Math.cos(theta), 3)}`, cx + cosLen / 2, cy + (Math.sin(theta) >= 0 ? 4 : -4));

  cctx.fillStyle = COLORS.success;
  cctx.textBaseline = "middle";
  cctx.textAlign = Math.cos(theta) >= 0 ? "left" : "right";
  cctx.fillText(`sin θ = ${fmt(Math.sin(theta), 3)}`, cx + cosLen + (Math.cos(theta) >= 0 ? 6 : -6), (cy + py) / 2);

  // 접선 시각화 (옵션)
  if (state.showTangent) {
    const cosT = Math.cos(theta);
    if (Math.abs(cosT) > 0.01) {
      const tanVal = Math.tan(theta);
      const tx = cx + r / cosT;
      // 접선 자체 (점 P에서 y축 방향에 수직, 즉 반지름에 수직인 직선)
      cctx.strokeStyle = "rgba(199, 93, 44, 0.45)";
      cctx.setLineDash([4, 4]);
      cctx.lineWidth = 1.5;
      cctx.beginPath();
      const tlen = r * 1.2;
      cctx.moveTo(px - Math.sin(theta) * tlen, py - Math.cos(theta) * tlen);
      cctx.lineTo(px + Math.sin(theta) * tlen, py + Math.cos(theta) * tlen);
      cctx.stroke();
      cctx.setLineDash([]);

      // P → x축 만나는 점 (접선이 x축과 만나는 점은 (1/cosθ, 0)을 r스케일하면 (r/cosθ, 0))
      // 단, 접선이 x축과 만나는 점까지의 거리(P부터)를 |tan θ|로 표시
      const meetX = cx + r / cosT;
      const meetY = cy;
      // 길이가 |tanθ| 인 선분 (점 P에서 접선이 x축과 만나는 점까지)
      cctx.strokeStyle = COLORS.accent;
      cctx.lineWidth = 3.5;
      cctx.beginPath();
      cctx.moveTo(px, py);
      cctx.lineTo(meetX, meetY);
      cctx.stroke();

      // 만나는 점에 작은 점
      cctx.fillStyle = COLORS.accent;
      cctx.beginPath();
      cctx.arc(meetX, meetY, 3.5, 0, Math.PI * 2);
      cctx.fill();

      // tan θ 라벨
      const midX = (px + meetX) / 2;
      const midY = (py + meetY) / 2;
      cctx.fillStyle = COLORS.accent;
      cctx.font = "bold 12px D2Coding, monospace";
      cctx.textAlign = "left";
      cctx.textBaseline = "middle";
      cctx.fillText(`tan θ = ${fmt(tanVal, 3)}`, midX + 8, midY);
    }
  }

  // O→P 반지름
  cctx.strokeStyle = COLORS.curve;
  cctx.lineWidth = 2.5;
  cctx.beginPath();
  cctx.moveTo(cx, cy);
  cctx.lineTo(px, py);
  cctx.stroke();

  // P 점
  cctx.fillStyle = COLORS.accent;
  cctx.beginPath();
  cctx.arc(px, py, 7, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = COLORS.surface;
  cctx.lineWidth = 2;
  cctx.stroke();

  // P 라벨
  cctx.fillStyle = COLORS.ink;
  cctx.font = "bold 13px D2Coding, monospace";
  const lx = px + (Math.cos(theta) >= 0 ? 12 : -12);
  const ly = py + (Math.sin(theta) >= 0 ? -12 : 16);
  cctx.textAlign = Math.cos(theta) >= 0 ? "left" : "right";
  cctx.textBaseline = "middle";
  cctx.fillText(`P(${fmt(Math.cos(theta), 2)}, ${fmt(Math.sin(theta), 2)})`, lx, ly);

  // R12: 최근 방문 각도 trail (강조) — 상호작용이 시각에 누적 반영되도록
  // 더 크고 진하게 그리고, 각 trail 점에 작은 인덱스 숫자를 붙여 학생이
  // "내가 어떤 순서로 각도를 시도했는지" 추적하게 한다.
  const trail = state.angleTrail;
  for (let i = 0; i < trail.length; i++) {
    const dt = (trail[i] * Math.PI) / 180;
    const alpha = 0.30 + 0.55 * (i / Math.max(1, trail.length - 1));
    const tx = cx + Math.cos(dt) * r;
    const ty = cy - Math.sin(dt) * r;
    // 점
    cctx.fillStyle = `rgba(199, 93, 44, ${alpha.toFixed(2)})`;
    cctx.beginPath();
    cctx.arc(tx, ty, 5.5, 0, Math.PI * 2);
    cctx.fill();
    cctx.strokeStyle = `rgba(62, 44, 27, ${(alpha * 0.9).toFixed(2)})`;
    cctx.lineWidth = 1;
    cctx.stroke();
    // 인덱스 숫자
    if (i >= Math.max(0, trail.length - 4)) {
      cctx.fillStyle = `rgba(62, 44, 27, ${alpha.toFixed(2)})`;
      cctx.font = "bold 9px D2Coding, monospace";
      cctx.textAlign = "center";
      cctx.textBaseline = "middle";
      const lblR = r + 14;
      cctx.fillText(String(i + 1), cx + Math.cos(dt) * lblR, cy - Math.sin(dt) * lblR);
    }
  }

  // R12: 상단 HUD — 누적 방문 횟수 + 마지막 trail 각도 (확대)
  // 좌상단에 검정 배경 박스로 표시 → 캔버스 픽셀 hash가 안정적으로 변한다.
  const lastTrail = trail.length ? trail[trail.length - 1] : state.angleDeg;
  const hudW = 200, hudH = 30;
  cctx.fillStyle = "rgba(62,44,27,0.92)";
  cctx.fillRect(8, 8, hudW, hudH);
  cctx.fillStyle = "#D4A35C";
  cctx.font = "bold 13px D2Coding, monospace";
  cctx.textAlign = "left";
  cctx.textBaseline = "middle";
  cctx.fillText(`hist=${trail.length}  last=${lastTrail.toFixed(0)}°  now=${state.angleDeg.toFixed(0)}°`, 14, 8 + hudH / 2);
}

// ---------- 우측 그래프 ----------
function getXRange() {
  if (state.range === "0_4pi") return { xMin: 0, xMax: 4 * Math.PI };
  return { xMin: -2 * Math.PI, xMax: 2 * Math.PI };
}

function drawGraph() {
  const { w, h } = fitCanvas(graphCanvas, gctx);
  gctx.fillStyle = COLORS.surface;
  gctx.fillRect(0, 0, w, h);

  const padL = 50, padR = 18, padT = 18, padB = 36;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const { xMin, xMax } = getXRange();
  const yMin = -1.5, yMax = 1.5;

  const toPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const toPy = (y) => padT + (1 - (y - yMin) / (yMax - yMin)) * plotH;

  // 배경 박스
  gctx.fillStyle = "#FBF6E8";
  gctx.fillRect(padL, padT, plotW, plotH);

  // y 그리드
  gctx.strokeStyle = COLORS.border;
  gctx.lineWidth = 1;
  gctx.beginPath();
  for (let y = -1; y <= 1; y += 0.5) {
    const py = toPy(y);
    gctx.moveTo(padL, py);
    gctx.lineTo(padL + plotW, py);
  }
  gctx.stroke();

  // x 그리드 (π/2 간격)
  gctx.strokeStyle = COLORS.border;
  gctx.beginPath();
  const step = Math.PI / 2;
  const startK = Math.ceil(xMin / step);
  const endK = Math.floor(xMax / step);
  for (let k = startK; k <= endK; k++) {
    const x = k * step;
    const px = toPx(x);
    gctx.moveTo(px, padT);
    gctx.lineTo(px, padT + plotH);
  }
  gctx.stroke();

  // 0 축
  gctx.strokeStyle = COLORS.muted;
  gctx.lineWidth = 1.5;
  gctx.beginPath();
  gctx.moveTo(padL, toPy(0));
  gctx.lineTo(padL + plotW, toPy(0));
  if (xMin <= 0 && xMax >= 0) {
    gctx.moveTo(toPx(0), padT);
    gctx.lineTo(toPx(0), padT + plotH);
  }
  gctx.stroke();

  // x 라벨
  gctx.fillStyle = COLORS.muted;
  gctx.font = "11px D2Coding, monospace";
  gctx.textAlign = "center";
  for (let k = startK; k <= endK; k++) {
    const x = k * step;
    const px = toPx(x);
    let label;
    if (k === 0) label = "0";
    else if (k === 1) label = "π/2";
    else if (k === -1) label = "−π/2";
    else if (k % 2 === 0) label = `${k / 2}π`;
    else label = `${k}π/2`;
    if (label === "1π") label = "π";
    if (label === "−1π") label = "−π";
    gctx.fillText(label, px, padT + plotH + 16);
  }

  // y 라벨
  gctx.textAlign = "right";
  for (let y = -1; y <= 1; y += 0.5) {
    if (y === 0) continue;
    gctx.fillText(y.toFixed(1).replace(/\.0$/, ""), padL - 6, toPy(y) + 4);
  }

  const theta = (state.angleDeg * Math.PI) / 180;

  // 곡선들
  const drawFn = (fn, color, isTan) => {
    gctx.strokeStyle = color;
    gctx.lineWidth = 2.2;
    gctx.beginPath();
    let prevY = null;
    let started = false;
    const samples = Math.max(400, Math.floor(plotW * 2));
    for (let i = 0; i <= samples; i++) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = fn(x);
      if (!isFinite(y)) {
        started = false;
        prevY = null;
        continue;
      }
      // tan 점근선 끊기
      if (isTan && prevY !== null && Math.sign(y) !== Math.sign(prevY) && Math.abs(y - prevY) > 4) {
        started = false;
      }
      if (isTan && Math.abs(y) > 3) {
        started = false;
        prevY = y;
        continue;
      }
      const clampedY = Math.max(yMin - 1, Math.min(yMax + 1, y));
      const px = toPx(x);
      const py = toPy(clampedY);
      if (!started) {
        gctx.moveTo(px, py);
        started = true;
      } else {
        gctx.lineTo(px, py);
      }
      prevY = y;
    }
    gctx.stroke();
  };

  if (state.showCos) drawFn((x) => Math.cos(x), COLORS.primary, false);
  if (state.showSin) drawFn((x) => Math.sin(x), COLORS.accent, false);
  if (state.showTan) drawFn((x) => Math.tan(x), COLORS.success, true);

  // 현재 θ 가이드라인
  if (theta >= xMin && theta <= xMax) {
    gctx.strokeStyle = "rgba(107, 79, 46, 0.55)";
    gctx.setLineDash([5, 4]);
    gctx.lineWidth = 1.5;
    gctx.beginPath();
    gctx.moveTo(toPx(theta), padT);
    gctx.lineTo(toPx(theta), padT + plotH);
    gctx.stroke();
    gctx.setLineDash([]);

    // 현재 값 점
    const drawPt = (val, color) => {
      if (!isFinite(val) || val < yMin || val > yMax) return;
      gctx.fillStyle = color;
      gctx.beginPath();
      gctx.arc(toPx(theta), toPy(val), 5.5, 0, Math.PI * 2);
      gctx.fill();
      gctx.strokeStyle = COLORS.surface;
      gctx.lineWidth = 2;
      gctx.stroke();
    };
    if (state.showSin) drawPt(Math.sin(theta), COLORS.accent);
    if (state.showCos) drawPt(Math.cos(theta), COLORS.primary);
    if (state.showTan) drawPt(Math.tan(theta), COLORS.success);
  }

  // 범례
  const legends = [];
  if (state.showSin) legends.push({ label: "sin", color: COLORS.accent });
  if (state.showCos) legends.push({ label: "cos", color: COLORS.primary });
  if (state.showTan) legends.push({ label: "tan", color: COLORS.success });
  gctx.font = "12px D2Coding, monospace";
  gctx.textAlign = "left";
  gctx.textBaseline = "middle";
  let lx = padL + 8;
  const ly = padT + 12;
  legends.forEach((lg) => {
    gctx.fillStyle = lg.color;
    gctx.fillRect(lx, ly - 6, 14, 3);
    gctx.fillStyle = COLORS.curve;
    gctx.fillText(lg.label, lx + 18, ly);
    lx += 18 + gctx.measureText(lg.label).width + 14;
  });
}

// ---------- 값 갱신 ----------
function updateValuesUI() {
  const theta = (state.angleDeg * Math.PI) / 180;
  vTheta.textContent = state.unit === "deg"
    ? `${state.angleDeg.toFixed(1)}°`
    : `${theta.toFixed(4)} rad`;
  vSin.textContent = fmt(Math.sin(theta));
  vCos.textContent = fmt(Math.cos(theta));
  const cosT = Math.cos(theta);
  vTan.textContent = Math.abs(cosT) < 1e-9 ? "정의되지 않음" : fmt(Math.tan(theta));

  thetaVal.textContent = formatAngle(state.angleDeg);
  paneSubLeft.innerHTML = `$\\theta = ${formatAngle(state.angleDeg)}$`;
  paneSubRight.innerHTML = state.range === "0_4pi" ? "$x : 0 \\sim 4\\pi$" : "$x : -2\\pi \\sim 2\\pi$";
  speedVal.textContent = `${state.speedDegPerSec}°/s`;
}

function render() {
  drawCircle();
  drawGraph();
  updateValuesUI();
}

// ---------- 자동 회전 ----------
function tick(ts) {
  if (!state.autoRotate) {
    lastTs = 0;
    return;
  }
  if (lastTs === 0) lastTs = ts;
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  state.angleDeg += state.speedDegPerSec * dt;
  if (state.angleDeg > 720) state.angleDeg -= 1080;
  if (state.angleDeg < -360) state.angleDeg += 1080;
  thetaSlider.value = state.angleDeg.toFixed(1);
  render();
  requestAnimationFrame(tick);
}

function setAuto(on) {
  state.autoRotate = on;
  autoBtn.classList.toggle("active", on);
  autoBtn.textContent = on ? "정지" : "자동 회전";
  if (on) {
    lastTs = 0;
    requestAnimationFrame(tick);
  }
}

// ---------- 이벤트 ----------
thetaSlider.addEventListener("input", () => {
  state.angleDeg = parseFloat(thetaSlider.value);
  pushAngleTrail(state.angleDeg);
  render();
  saveState();
});

[showSin, showCos, showTan, showTangent].forEach((el) => {
  el.addEventListener("input", () => {
    state.showSin = showSin.checked;
    state.showCos = showCos.checked;
    state.showTan = showTan.checked;
    state.showTangent = showTangent.checked;
    render();
    saveState();
  });
});

unitSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.unit = btn.dataset.unit;
  unitSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === btn));
  render();
  saveState();
});

rangeSeg.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.range = btn.dataset.range;
  rangeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === btn));
  render();
  saveState();
});

jumps.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  state.angleDeg = parseFloat(btn.dataset.deg);
  pushAngleTrail(state.angleDeg);
  thetaSlider.value = state.angleDeg;
  render();
  saveState();
});

autoBtn.addEventListener("click", () => setAuto(!state.autoRotate));

speedSlider.addEventListener("input", () => {
  state.speedDegPerSec = parseFloat(speedSlider.value);
  updateValuesUI();
  saveState();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") {
    state.angleDeg = Math.max(-360, state.angleDeg - 1);
    thetaSlider.value = state.angleDeg;
    render();
    saveState();
    e.preventDefault();
  } else if (e.key === "ArrowRight") {
    state.angleDeg = Math.min(720, state.angleDeg + 1);
    thetaSlider.value = state.angleDeg;
    render();
    saveState();
    e.preventDefault();
  } else if (e.key === " " || e.code === "Space") {
    setAuto(!state.autoRotate);
    e.preventDefault();
  }
});

window.addEventListener("resize", render);

// F7:layout-settle — force re-render after layout settles (fix file:// initial 0-size canvas)
(function ensureLayoutSettle() {
  function rerender() { try { render(); } catch (_) {} }
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(rerender);
    ro.observe(circleCanvas);
    ro.observe(graphCanvas);
  }
  // Multiple-tick re-render: first frame, after fonts/layout settle, after KaTeX-style defer.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", rerender);
  }
  setTimeout(rerender, 50);
  setTimeout(rerender, 200);
  setTimeout(rerender, 600);
})();

async function saveState() {
  if (!window.tame?.storage) return;
  try {
    await window.tame?.storage.set("state", {
      angleDeg: state.angleDeg,
      unit: state.unit,
      range: state.range,
      showSin: state.showSin,
      showCos: state.showCos,
      showTan: state.showTan,
      showTangent: state.showTangent,
      speedDegPerSec: state.speedDegPerSec,
    });
  } catch (_) {}
}

async function loadState() {
  if (!window.tame?.storage) {
    // ensure UI sync still happens even without SDK
    thetaSlider.value = state.angleDeg;
    showSin.checked = state.showSin;
    showCos.checked = state.showCos;
    showTan.checked = state.showTan;
    showTangent.checked = state.showTangent;
    speedSlider.value = state.speedDegPerSec;
    return;
  }
  try {
    const s = await window.tame?.storage.get("state");
    if (s && typeof s === "object") {
      if (typeof s.angleDeg === "number") state.angleDeg = s.angleDeg;
      if (s.unit === "deg" || s.unit === "rad") state.unit = s.unit;
      if (s.range === "0_4pi" || s.range === "-2pi_2pi") state.range = s.range;
      if (typeof s.showSin === "boolean") state.showSin = s.showSin;
      if (typeof s.showCos === "boolean") state.showCos = s.showCos;
      if (typeof s.showTan === "boolean") state.showTan = s.showTan;
      if (typeof s.showTangent === "boolean") state.showTangent = s.showTangent;
      if (typeof s.speedDegPerSec === "number") state.speedDegPerSec = s.speedDegPerSec;
    }
  } catch (_) {}

  thetaSlider.value = state.angleDeg;
  showSin.checked = state.showSin;
  showCos.checked = state.showCos;
  showTan.checked = state.showTan;
  showTangent.checked = state.showTangent;
  speedSlider.value = state.speedDegPerSec;
  unitSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.unit === state.unit));
  rangeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.range === state.range));
}

if (window.tame?.events) {
  window.tame?.events.on("activate", async () => {
    try { window.tame?.log?.info && window.tame?.log.info("activated", { id: window.tame?.app?.id }); } catch (_) {}
    await loadState();
    render();
  });
}

(async () => {
  await loadState();
  render();
})();
