// 상용로그 실생활 — Tier 1 (v0.4.0)
// v0.4.0: Web Audio API 기반 효과음 엔진 추가 — 지진 럼블, 군중 환호, pH 반응음
// v0.3.0: 지진 진폭 현실화, 건물 블록 분해 + 단계적 손상, 소리 격자/텍스트 분리, pH 단계별 애니메이션 + 물질 라벨

const cvLin = document.getElementById("cv-lin");
const cvLog = document.getElementById("cv-log");
const cvScene = document.getElementById("cv-scene");
const ctxLin = cvLin.getContext("2d");
const ctxLog = cvLog.getContext("2d");
const ctxScene = cvScene.getContext("2d");
const statusInfo = document.getElementById("status-info");
const linBadge = document.getElementById("lin-badge");
const logBadge = document.getElementById("log-badge");
const linV = document.getElementById("lin-v");
const logV = document.getElementById("log-v");
const presetList = document.getElementById("preset-list");
const lessonBanner = document.getElementById("lesson-banner");
const sceneBadge = document.getElementById("scene-badge");
const sceneFoot = document.getElementById("scene-foot");

const dpr = Math.max(1, window.devicePixelRatio || 1);
let scale = "quake";
const lastSize = new WeakMap();

const PRESETS = {
  quake: [
    { label: "미세 지진 M=2", v: 2 }, { label: "감지 가능 M=4", v: 4 },
    { label: "건물 흔들림 M=6", v: 6 }, { label: "큰 피해 M=7.5", v: 7.5 },
    { label: "거대 지진 M=9", v: 9 },
  ],
  db: [
    { label: "속삭임 30dB", v: 30 }, { label: "일상 대화 60dB", v: 60 },
    { label: "지하철 90dB", v: 90 }, { label: "콘서트 110dB", v: 110 },
    { label: "제트엔진 130dB", v: 130 },
  ],
  ph: [
    { label: "위산 pH=2", v: 2 }, { label: "식초 pH=3", v: 3 },
    { label: "우유 pH=6.5", v: 6.5 }, { label: "물(중성) pH=7", v: 7 },
    { label: "비누 pH=10", v: 10 },
  ],
};
const LESSON = {
  quake: "진도 1 차이 = 진폭 10배, 에너지 약 32배 (상용로그)",
  db: "10 dB 차이 = 소리 세기 10배 = 응원 인원 10배 (상용로그)",
  ph: "pH 1 차이 = [H⁺] 농도 10배 (상용로그)",
};
const PH_SUBSTANCE = ["위산","위산","염산·레몬즙","식초","토마토","커피","우유","물(중성)","바닷물","비누","암모니아","암모니아","표백제","표백제","가성소다"];

function setupCanvas(cv, ctx) {
  const r = cv.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  const wantW = Math.round(r.width * dpr), wantH = Math.round(r.height * dpr);
  if (cv.width !== wantW) cv.width = wantW;
  if (cv.height !== wantH) cv.height = wantH;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { W: r.width, H: r.height };
}

let rafPending = false;
function scheduleDraw() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; draw(); });
}

const ro = new ResizeObserver((entries) => {
  let changed = false;
  for (const e of entries) {
    const cw = e.contentRect.width, ch = e.contentRect.height;
    const prev = lastSize.get(e.target);
    if (!prev || Math.abs(prev.w - cw) > 0.5 || Math.abs(prev.h - ch) > 0.5) {
      lastSize.set(e.target, { w: cw, h: ch }); changed = true;
    }
  }
  if (changed) scheduleDraw();
});
ro.observe(cvLin); ro.observe(cvLog); ro.observe(cvScene);

document.querySelectorAll('input[name="scale"]').forEach((r) => {
  r.addEventListener("change", () => {
    scale = r.value;
    document.getElementById("row-quake").style.display = scale === "quake" ? "flex" : "none";
    document.getElementById("row-db").style.display = scale === "db" ? "flex" : "none";
    document.getElementById("row-ph").style.display = scale === "ph" ? "flex" : "none";
    rebuildPresets();
    scheduleDraw();
    if (audio) audio.onScaleChange(scale);
  });
});
document.getElementById("raw-q").addEventListener("input", scheduleDraw);
document.getElementById("raw-d").addEventListener("input", scheduleDraw);
document.getElementById("raw-p").addEventListener("input", scheduleDraw);

function rebuildPresets() {
  presetList.innerHTML = "";
  for (const p of PRESETS[scale]) {
    const b = document.createElement("button");
    const numStr = scale === "db" ? String(p.v) : p.v.toFixed(1);
    b.innerHTML = `<span class="num">${numStr}</span>${p.label}`;
    b.addEventListener("click", () => {
      if (scale === "quake") document.getElementById("raw-q").value = String(p.v);
      else if (scale === "db") document.getElementById("raw-d").value = String(p.v);
      else document.getElementById("raw-p").value = String(p.v);
      scheduleDraw();
    });
    presetList.appendChild(b);
  }
}

function getInput() {
  if (scale === "quake") {
    const M = parseFloat(document.getElementById("raw-q").value);
    document.getElementById("raw-q-val").textContent = `M=${M.toFixed(1)}`;
    return { M, logVal: M, linVal: Math.pow(10, M) };
  } else if (scale === "db") {
    const dB = parseFloat(document.getElementById("raw-d").value);
    document.getElementById("raw-d-val").textContent = `${dB.toFixed(0)}dB`;
    return { dB, logVal: dB, linVal: Math.pow(10, dB / 10) };
  } else {
    const pH = parseFloat(document.getElementById("raw-p").value);
    document.getElementById("raw-p-val").textContent = `pH=${pH.toFixed(1)}`;
    return { pH, logVal: pH, linVal: Math.pow(10, -pH) };
  }
}

const PRESET_COLORS = ["#6B7E4E", "#4F7CAC", "#A57F4C", "#C75D2C", "#7A3B5C"];

function drawBar(ctx, dim, val, max, opts) {
  const { W, H } = dim;
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#FFFCF5"); bgGrad.addColorStop(1, "#F8F1DD");
  ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);
  const padL = 54, padR = 14, padT = 14, padB = 28;
  const aw = Math.max(20, W - padL - padR), ah = Math.max(20, H - padT - padB);
  ctx.strokeStyle = "rgba(139, 115, 85, 0.18)"; ctx.lineWidth = 1;
  const ticks = opts.ticks || [];
  for (const t of ticks) {
    const y = padT + ah - (t.v / max) * ah;
    if (y >= padT - 1 && y <= padT + ah + 1) {
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + aw, y); ctx.stroke();
    }
  }
  ctx.strokeStyle = "#8B7355"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ah); ctx.lineTo(padL + aw, padT + ah); ctx.stroke();
  ctx.font = "11px D2Coding, monospace";
  for (let i = 0; i < ticks.length; i++) {
    const t = ticks[i];
    const y = padT + ah - (t.v / max) * ah;
    if (y >= padT - 1 && y <= padT + ah + 1) {
      ctx.strokeStyle = "#8B7355";
      ctx.beginPath(); ctx.moveTo(padL - 4, y); ctx.lineTo(padL, y); ctx.stroke();
      const c = PRESET_COLORS[i % PRESET_COLORS.length];
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(padL - 9, y, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6B4F2E"; ctx.fillText(t.label, 6, y + 3);
    }
  }
  if (opts.guideMarkers) {
    for (let i = 0; i < opts.guideMarkers.length; i++) {
      const g = opts.guideMarkers[i];
      const y = padT + ah - (g.v / max) * ah;
      if (y < padT || y > padT + ah) continue;
      ctx.strokeStyle = PRESET_COLORS[i % PRESET_COLORS.length];
      ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + aw, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PRESET_COLORS[i % PRESET_COLORS.length];
      ctx.beginPath(); ctx.arc(padL + aw - 6, y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const ratio = Math.max(0, Math.min(1, val / max));
  const bh = ratio * ah, bx = padL + aw * 0.30, bw = aw * 0.40;
  const grad = ctx.createLinearGradient(0, padT + ah - bh, 0, padT + ah);
  grad.addColorStop(0, "#A03A1B"); grad.addColorStop(0.5, "#C75D2C"); grad.addColorStop(1, "#E5BD7E");
  ctx.fillStyle = grad; ctx.fillRect(bx, padT + ah - bh, bw, bh);
  ctx.fillStyle = "rgba(255, 248, 220, 0.45)"; ctx.fillRect(bx, padT + ah - bh, bw * 0.18, bh);
  ctx.strokeStyle = "#6B4F2E"; ctx.lineWidth = 1.4;
  ctx.strokeRect(bx, padT + ah - bh, bw, bh);
  ctx.font = "bold 13px D2Coding, monospace"; ctx.textAlign = "center";
  const labelW = ctx.measureText(opts.valueLabel).width + 12;
  const ly = Math.max(padT + 14, padT + ah - bh - 8);
  ctx.fillStyle = "#FFFCF5"; ctx.strokeStyle = "#A57F4C"; ctx.lineWidth = 1.2;
  const lx = bx + bw / 2 - labelW / 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(lx, ly - 11, labelW, 18, 4);
  else ctx.rect(lx, ly - 11, labelW, 18);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#3E2C1B"; ctx.fillText(opts.valueLabel, bx + bw / 2, ly + 2);
  ctx.textAlign = "left";
  ctx.font = "11.5px Pretendard, sans-serif"; ctx.fillStyle = "#6B4F2E";
  ctx.fillText(opts.axisLabel || "", padL, H - 8);
}

// ─── 졸라맨 ─────────────────────────────────────────────────────────────
function drawStickman(ctx, x, y, s, pose, expression) {
  pose = pose || "standing"; expression = expression || "neutral";
  const headR = 6 * s;
  ctx.save(); ctx.translate(x, y);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "#3E2C1B"; ctx.fillStyle = "#FFFCF5";
  ctx.lineWidth = Math.max(1, 1.6 * s);
  if (pose === "melting") {
    const blob = 9 * s;
    ctx.fillStyle = "#7A3B5C";
    ctx.beginPath(); ctx.ellipse(0, 18 * s, blob * 1.3, blob * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#7A3B5C"; ctx.beginPath();
    ctx.moveTo(-3 * s, 6 * s); ctx.quadraticCurveTo(-1 * s, 12 * s, -2 * s, 17 * s);
    ctx.moveTo(3 * s, 6 * s); ctx.quadraticCurveTo(2 * s, 12 * s, 3 * s, 17 * s);
    ctx.stroke();
    ctx.strokeStyle = "#3E2C1B";
    ctx.beginPath(); ctx.arc(0, 0, headR * 0.85, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-headR * 0.5, -headR * 0.2); ctx.lineTo(-headR * 0.1, headR * 0.15);
    ctx.moveTo(-headR * 0.1, -headR * 0.2); ctx.lineTo(-headR * 0.5, headR * 0.15);
    ctx.moveTo(headR * 0.1, -headR * 0.2); ctx.lineTo(headR * 0.5, headR * 0.15);
    ctx.moveTo(headR * 0.5, -headR * 0.2); ctx.lineTo(headR * 0.1, headR * 0.15);
    ctx.stroke(); ctx.restore(); return;
  }
  ctx.beginPath(); ctx.arc(0, 0, headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = Math.max(1, 1.1 * s);
  if (expression === "skull") {
    ctx.beginPath();
    ctx.moveTo(-headR * 0.5, -headR * 0.2); ctx.lineTo(-headR * 0.1, headR * 0.15);
    ctx.moveTo(-headR * 0.1, -headR * 0.2); ctx.lineTo(-headR * 0.5, headR * 0.15);
    ctx.moveTo(headR * 0.1, -headR * 0.2); ctx.lineTo(headR * 0.5, headR * 0.15);
    ctx.moveTo(headR * 0.5, -headR * 0.2); ctx.lineTo(headR * 0.1, headR * 0.15);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-headR * 0.35, -headR * 0.15, Math.max(0.6, 0.8 * s), 0, Math.PI * 2);
    ctx.arc(headR * 0.35, -headR * 0.15, Math.max(0.6, 0.8 * s), 0, Math.PI * 2);
    ctx.fillStyle = "#3E2C1B"; ctx.fill();
    ctx.beginPath();
    if (expression === "smile") ctx.arc(0, headR * 0.15, headR * 0.4, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (expression === "frown") ctx.arc(0, headR * 0.7, headR * 0.4, 1.15 * Math.PI, 1.85 * Math.PI);
    else if (expression === "sour") {
      ctx.moveTo(-headR * 0.45, headR * 0.4);
      ctx.quadraticCurveTo(0, headR * 0.1, headR * 0.45, headR * 0.4);
    } else if (expression === "open") ctx.ellipse(0, headR * 0.35, headR * 0.35, headR * 0.4, 0, 0, Math.PI * 2);
    else { ctx.moveTo(-headR * 0.3, headR * 0.35); ctx.lineTo(headR * 0.3, headR * 0.35); }
    ctx.stroke();
  }
  ctx.lineWidth = Math.max(1, 1.6 * s); ctx.strokeStyle = "#3E2C1B";
  const bodyTop = headR, bodyBot = headR + 14 * s;
  ctx.beginPath(); ctx.moveTo(0, bodyTop); ctx.lineTo(0, bodyBot); ctx.stroke();
  ctx.beginPath();
  if (pose === "cheering") {
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(-9 * s, bodyTop - 4 * s);
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(9 * s, bodyTop - 4 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(-7 * s, bodyBot + 10 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(7 * s, bodyBot + 10 * s);
  } else if (pose === "falling") {
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(-10 * s, bodyTop + 2 * s);
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(11 * s, bodyTop - 2 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(-9 * s, bodyBot + 8 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(8 * s, bodyBot + 9 * s);
  } else if (pose === "running") {
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(-9 * s, bodyTop + 8 * s);
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(9 * s, bodyTop);
    ctx.moveTo(0, bodyBot); ctx.lineTo(-9 * s, bodyBot + 7 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(8 * s, bodyBot + 11 * s);
  } else {
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(-8 * s, bodyTop + 9 * s);
    ctx.moveTo(0, bodyTop + 4 * s); ctx.lineTo(8 * s, bodyTop + 9 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(-6 * s, bodyBot + 10 * s);
    ctx.moveTo(0, bodyBot); ctx.lineTo(6 * s, bodyBot + 10 * s);
  }
  ctx.stroke(); ctx.restore();
}

// ─── 지진 진폭 매핑 (M=1→0px, M=3→~3px, M=6→~21px, M=9→~54px, 상한 60px) ─
function quakeAmp(M) {
  if (M <= 1) return 0;
  return Math.min(60, Math.pow(Math.max(0, M - 1), 2) * 0.85);
}

function drawQuakeScene(ctx, dim, M) {
  const { W, H } = dim;
  const amp = quakeAmp(M);
  const t = performance.now() / 90;
  const shakeX = Math.sin(t) * amp, shakeY = Math.cos(t * 1.3) * amp * 0.6;
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, "#D4E8F4"); sky.addColorStop(1, "#F8F1DD");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.7);
  ctx.fillStyle = "#A57F4C"; ctx.fillRect(0, H * 0.7, W, H * 0.3);
  if (M >= 5) {
    ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1 + (M - 5) * 0.4;
    const cracks = Math.min(8, Math.floor((M - 4) * 1.5));
    for (let i = 0; i < cracks; i++) {
      const cx = (W * (i + 1)) / (cracks + 1), dir = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(cx, H * 0.7);
      ctx.lineTo(cx + 6 * dir, H * 0.78); ctx.lineTo(cx - 3 * dir, H * 0.85);
      ctx.lineTo(cx + 8 * dir, H * 0.92); ctx.stroke();
    }
  }
  ctx.save(); ctx.translate(shakeX, shakeY);
  drawHouse(ctx, W * 0.65, H * 0.7, Math.min(110, W * 0.26), Math.min(80, H * 0.36), M, t);
  const stickX = W * 0.28, stickY = H * 0.7 - 18;
  let pose = "standing", expr = "smile";
  if (M < 3) { pose = "standing"; expr = "smile"; }
  else if (M < 5) { pose = "standing"; expr = "neutral"; }
  else if (M < 6.5) { pose = "standing"; expr = "frown"; }
  else if (M < 8) { pose = "running"; expr = "open"; }
  else { pose = "falling"; expr = "open"; }
  drawStickman(ctx, stickX, stickY, 1.6, pose, expr);
  ctx.restore();
  if (M >= 5) {
    const dustAlpha = Math.min(0.55, (M - 4.5) * 0.12);
    ctx.fillStyle = `rgba(165, 127, 76, ${dustAlpha})`;
    const houseX = W * 0.65, houseY = H * 0.7;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + t * 0.02;
      const r = 30 + (M - 4) * 8 + Math.sin(t + i) * 6;
      const px = houseX + Math.cos(ang) * r * 0.7;
      const py = houseY + Math.sin(ang) * r * 0.35 - 20;
      ctx.beginPath(); ctx.arc(px, py, 5 + (i % 4), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255,252,245,0.85)"; ctx.fillRect(8, 6, 270, 38);
  ctx.fillStyle = "#3E2C1B"; ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.fillText(`진도 M = ${M.toFixed(1)} → 흔들림 ≈ ${amp.toFixed(1)}px`, 12, 22);
  ctx.font = "11px Pretendard, sans-serif"; ctx.fillStyle = "#6B4F2E";
  ctx.fillText("M 1 차이 = 실제 진폭 10배 (시각은 압축 표시)", 12, 38);
}

// 집을 블록으로 분해 — M에 따라 단계적 손상 + 떨어지는 잔해
function drawHouse(ctx, cx, baseY, hw, hh, M, t) {
  ctx.save(); ctx.translate(cx, baseY);
  let tilt = 0;
  if (M >= 7 && M < 8.5) tilt = (M - 7) * 0.15;
  else if (M >= 8.5) tilt = 0.5;
  ctx.rotate(tilt);
  ctx.fillStyle = "#C75D2C"; ctx.fillRect(-hw / 2, -hh, hw, hh);
  ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1.5;
  ctx.strokeRect(-hw / 2, -hh, hw, hh);
  if (M >= 6) {
    ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1;
    const numCracks = Math.min(4, Math.floor((M - 5)));
    for (let i = 0; i < numCracks; i++) {
      const x0 = -hw / 2 + (hw * (i + 1)) / (numCracks + 1);
      ctx.beginPath(); ctx.moveTo(x0, -hh);
      ctx.lineTo(x0 + (i % 2 ? 4 : -4), -hh * 0.6);
      ctx.lineTo(x0 + (i % 2 ? -2 : 2), -hh * 0.2);
      ctx.stroke();
    }
  }
  if (M < 8) {
    const u = hh * 0.45;
    ctx.fillStyle = "#D4B570"; ctx.fillRect(-hw / 2 + 4, -hh - u, hw - 8, u);
    ctx.strokeRect(-hw / 2 + 4, -hh - u, hw - 8, u);
    if (M < 7.5) {
      ctx.fillStyle = "#7A3B5C"; ctx.beginPath();
      ctx.moveTo(-hw / 2 - 6, -hh - u);
      ctx.lineTo(0, -hh - u - hh * 0.45);
      ctx.lineTo(hw / 2 + 6, -hh - u);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = "#7A3B5C"; ctx.save(); ctx.rotate(-0.4);
      ctx.fillRect(-hw / 2, -hh - u - 8, hw * 0.6, 6); ctx.restore();
    }
    if (M < 7) {
      ctx.save();
      if (M >= 5) ctx.rotate((M - 5) * 0.12);
      ctx.fillStyle = "#6B4F2E"; ctx.fillRect(hw * 0.18, -hh - u - 14, 8, 12);
      ctx.restore();
    }
  }
  const wW = hw * 0.20, wH = hh * 0.28;
  const drawWindow = (wx, wy) => {
    ctx.fillStyle = "#FFFCF5"; ctx.fillRect(wx, wy, wW, wH);
    ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1; ctx.strokeRect(wx, wy, wW, wH);
    if (M >= 5.5) {
      ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wx, wy); ctx.lineTo(wx + wW, wy + wH);
      ctx.moveTo(wx + wW, wy); ctx.lineTo(wx, wy + wH);
      if (M >= 6.5) {
        ctx.moveTo(wx + wW * 0.5, wy); ctx.lineTo(wx + wW * 0.3, wy + wH);
        ctx.moveTo(wx, wy + wH * 0.5); ctx.lineTo(wx + wW, wy + wH * 0.6);
      }
      ctx.stroke();
    }
  };
  drawWindow(-hw * 0.4, -hh * 0.75);
  drawWindow(-hw * 0.05, -hh * 0.75);
  ctx.fillStyle = "#3E2C1B"; ctx.fillRect(hw * 0.18, -hh * 0.4, hw * 0.18, hh * 0.4);
  ctx.restore();
  // 떨어지는 잔해 (M ≥ 7) — 결정적 파라볼라 낙하
  if (M >= 7) {
    const numDebris = Math.min(10, Math.floor((M - 6) * 4));
    for (let i = 0; i < numDebris; i++) {
      const phase = (t * 0.4 + i * 0.7) % 4;
      const startX = cx - hw * 0.4 + (i / numDebris) * hw * 0.8;
      const startY = baseY - hh * 0.9;
      const dx = (i % 2 ? 1 : -1) * phase * 8;
      const dy = 0.5 * 80 * phase * phase;
      const fx = startX + dx, fy = startY + dy;
      if (fy > baseY) continue;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(phase * 1.2 * (i % 2 ? 1 : -1));
      ctx.fillStyle = i % 2 ? "#C75D2C" : "#7A3B5C";
      const sz = 5 + (i % 3) * 2;
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 0.8;
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }
}

// ─── 소리 — 텍스트 영역 분리 + 빽빽 격자 + jitter ──────────────────────
function drawSoundScene(ctx, dim, dB) {
  const { W, H } = dim;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#FFFCF5"); bg.addColorStop(1, "#F8F1DD");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const TEXT_H = 46, P_TOP = TEXT_H + 4, P_BOT = H * 0.92;
  ctx.strokeStyle = "rgba(139,115,85,0.35)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, P_BOT); ctx.lineTo(W, P_BOT); ctx.stroke();
  const rawCount = Math.round(Math.pow(10, dB / 20));
  const drawCount = Math.min(rawCount, 240);
  let expr = dB < 30 ? "neutral" : dB < 60 ? "smile" : "open";
  const pose = dB >= 70 ? "cheering" : "standing";
  const peopleH = P_BOT - P_TOP;
  const cols = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(drawCount * (W / peopleH)))));
  const rows = Math.ceil(drawCount / cols);
  const cellW = W / cols, cellH = peopleH / Math.max(rows, 1);
  let s = Math.min(cellW * 0.045, cellH * 0.045);
  s = Math.max(0.35, Math.min(1.5, s));
  let drawn = 0;
  for (let r = 0; r < rows && drawn < drawCount; r++) {
    for (let c = 0; c < cols && drawn < drawCount; c++) {
      const jx = Math.sin(r * 7.3 + c * 1.7) * 0.5 * cellW * 0.25;
      const jy = Math.cos(r * 2.1 + c * 5.3) * 0.5 * cellH * 0.15;
      const x = cellW * (c + 0.5) + jx, y = P_TOP + cellH * (r + 0.7) + jy;
      drawStickman(ctx, x, y, s, pose, expr);
      drawn++;
    }
  }
  if (dB >= 130 && drawn > 0) {
    ctx.fillStyle = "rgba(184, 68, 44, 0.85)";
    const bw2 = 130, bh2 = 22, bx2 = W / 2 - bw2 / 2, by2 = H * 0.5 - bh2 / 2;
    ctx.fillRect(bx2, by2, bw2, bh2);
    ctx.strokeStyle = "#7A1F0E"; ctx.lineWidth = 1.5; ctx.strokeRect(bx2, by2, bw2, bh2);
    ctx.fillStyle = "#FFFCF5"; ctx.font = "bold 12px Pretendard, sans-serif";
    ctx.textAlign = "center"; ctx.fillText("⚠ 청각 손상 위험!", W / 2, by2 + 15);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = "rgba(255, 252, 245, 0.92)"; ctx.fillRect(0, 0, W, TEXT_H);
  ctx.strokeStyle = "rgba(139,115,85,0.25)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, TEXT_H); ctx.lineTo(W, TEXT_H); ctx.stroke();
  const overflow = rawCount - drawCount;
  ctx.fillStyle = "#3E2C1B"; ctx.font = "bold 13px Pretendard, sans-serif";
  let txt = `${dB.toFixed(0)}dB → 응원 인원 ≈ ${rawCount.toLocaleString()}명`;
  if (overflow > 0) txt += ` (+${overflow.toLocaleString()} 화면 외)`;
  ctx.fillText(txt, 12, 18);
  ctx.font = "11px Pretendard, sans-serif"; ctx.fillStyle = "#6B4F2E";
  ctx.fillText("10dB ↑ = 인원(=세기) 10배", 12, 36);
  if (dB >= 50) {
    const t = performance.now() / 200;
    ctx.strokeStyle = `rgba(199, 93, 44, ${Math.min(0.6, (dB - 40) / 100)})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const r = ((t * 30 + i * 40) % 80) + 10;
      ctx.beginPath(); ctx.arc(W - 30, H * 0.5, r, -Math.PI * 0.4, Math.PI * 0.4); ctx.stroke();
    }
  }
}

// ─── pH — 단계별 애니메이션 + 물질 라벨 ────────────────────────────────
function drawPhScene(ctx, dim, pH) {
  const { W, H } = dim;
  let bgTop, bgBot;
  if (pH < 4) { bgTop = "#FCE8DC"; bgBot = "#F5C9A6"; }
  else if (pH < 7) { bgTop = "#FDF6E3"; bgBot = "#F5EFE0"; }
  else if (pH < 10) { bgTop = "#F0F4DA"; bgBot = "#E0EAD5"; }
  else { bgTop = "#E0EAF5"; bgBot = "#C9D9EC"; }
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, bgTop); bg.addColorStop(1, bgBot);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const t = performance.now() / 1000;
  const sx = W * 0.28, sy = H * 0.55;
  if (pH < 1.5) {
    const phase = (t % 5) / 5;
    const opacity = phase < 0.85 ? 1 : Math.max(0, 1 - (phase - 0.85) / 0.15);
    const shrink = phase < 0.4 ? 1 : Math.max(0.3, 1 - (phase - 0.4) * 1.5);
    ctx.save(); ctx.globalAlpha = opacity;
    if (phase < 0.55) drawStickman(ctx, sx, sy, 2.2 * shrink, "standing", "open");
    else drawStickman(ctx, sx, sy, 2.2 * shrink, "melting", "skull");
    ctx.restore();
    drawSmoke(ctx, sx, sy - 30, t, 0.6);
    if (phase < 0.4) drawSpeechBubble(ctx, sx + 30, sy - 30, "으아악!", "#9F2C2C");
  } else if (pH < 4) {
    drawStickman(ctx, sx, sy, 2.2, "standing", "sour");
    ctx.fillStyle = "#A03A1B"; ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "center"; ctx.fillText("!", sx, sy - 38); ctx.textAlign = "left";
    if (Math.floor(t * 1.5) % 2 === 0) drawSpeechBubble(ctx, sx + 30, sy - 30, "으윽!", "#A03A1B");
  } else if (pH < 6) {
    drawStickman(ctx, sx, sy, 2.2, "standing", "frown");
  } else if (pH <= 8) {
    drawStickman(ctx, sx, sy, 2.2, "standing", "smile");
    ctx.fillStyle = "#A57F4C"; ctx.font = "12px Pretendard, sans-serif";
    for (let i = 0; i < 3; i++) {
      const phase = (t * 1.5 + i * 0.7) % 1;
      const px = sx + Math.cos(phase * Math.PI * 2 + i) * 25;
      const py = sy - 20 + Math.sin(phase * Math.PI * 2 + i) * 10;
      ctx.globalAlpha = 1 - phase; ctx.fillText("✦", px, py);
    }
    ctx.globalAlpha = 1;
  } else if (pH < 11) {
    drawStickman(ctx, sx, sy, 2.2, "standing", "frown");
  } else if (pH < 13) {
    drawStickman(ctx, sx, sy, 2.2, "standing", "sour");
  } else {
    const runPhase = (t * 1.5) % 2;
    const rx = sx - runPhase * 30;
    ctx.strokeStyle = "rgba(63,77,170,0.5)"; ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(sx + 5, sy + 25); ctx.lineTo(rx - 5, sy + 25); ctx.stroke();
    ctx.setLineDash([]);
    drawStickman(ctx, rx, sy, 2.2, "running", "open");
    drawSpeechBubble(ctx, rx - 35, sy - 30, "으악!", "#3F4DAA");
  }
  // 비커
  const bx = W * 0.65, by = H * 0.55, bw = 56, bh = 76;
  ctx.strokeStyle = "#3E2C1B"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - bw / 2 - 4, by - bh / 2);
  ctx.lineTo(bx - bw / 2, by - bh / 2 + 4);
  ctx.lineTo(bx - bw / 2, by + bh / 2);
  ctx.lineTo(bx + bw / 2, by + bh / 2);
  ctx.lineTo(bx + bw / 2, by - bh / 2 + 4);
  ctx.lineTo(bx + bw / 2 + 4, by - bh / 2);
  ctx.stroke();
  let liqColor;
  if (pH < 1.5) liqColor = "#9F2C2C";
  else if (pH < 4) liqColor = "#E0A35C";
  else if (pH < 6) liqColor = "#C9954A";
  else if (pH <= 8) liqColor = "#A5D4E2";
  else if (pH < 11) liqColor = "#7FB87F";
  else if (pH < 13) liqColor = "#5A8FCC";
  else liqColor = "#3F4DAA";
  ctx.fillStyle = liqColor; ctx.fillRect(bx - bw / 2 + 2, by - bh * 0.3, bw - 4, bh * 0.78);
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(bx - bw / 2 + 2, by - bh * 0.3, bw - 4, 4);
  let bubbleI = 0;
  if (pH < 2 || pH > 12) bubbleI = 1;
  else if (pH < 4 || pH > 10) bubbleI = 0.4;
  if (bubbleI > 0) {
    const tt = performance.now() / 300;
    const num = Math.floor(8 * bubbleI);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < num; i++) {
      const px = bx - bw / 2 + 4 + ((i * 7 + tt * 4) % (bw - 8));
      const py = by + bh * 0.3 - ((tt * 8 + i * 13) % (bh * 0.6));
      ctx.beginPath(); ctx.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  }
  const idx = Math.max(0, Math.min(14, Math.round(pH)));
  ctx.fillStyle = "#3E2C1B"; ctx.font = "bold 11px Pretendard, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`pH ${pH.toFixed(1)}`, bx, by + bh / 2 + 16);
  ctx.font = "11px Pretendard, sans-serif"; ctx.fillText(PH_SUBSTANCE[idx], bx, by + bh / 2 + 30);
  ctx.textAlign = "left";
  let warnTxt, warnColor;
  if (pH < 2 || pH > 12) { warnTxt = "⚠ 위험"; warnColor = "#9F2C2C"; }
  else if (pH < 4 || pH > 10) { warnTxt = "주의"; warnColor = "#A57F4C"; }
  else { warnTxt = "✓ 안전"; warnColor = "#6B7E4E"; }
  ctx.font = "bold 10px Pretendard, sans-serif";
  const tw = ctx.measureText(warnTxt).width + 10;
  ctx.fillStyle = warnColor; ctx.fillRect(bx + bw / 2 + 8, by - bh / 2, tw, 16);
  ctx.fillStyle = "#FFFCF5"; ctx.fillText(warnTxt, bx + bw / 2 + 13, by - bh / 2 + 11);
  // 라벨
  ctx.fillStyle = "rgba(255,252,245,0.85)"; ctx.fillRect(8, 6, 270, 38);
  ctx.fillStyle = "#3E2C1B"; ctx.font = "bold 13px Pretendard, sans-serif";
  ctx.fillText((window.tame && window.tame.text && window.tame.text.simplifyMath ? window.tame.text.simplifyMath(`pH = ${pH.toFixed(1)} → [H⁺] = 10^${(-pH).toFixed(1)} mol/L`) : `pH = ${pH.toFixed(1)} → [H⁺] = 10^${(-pH).toFixed(1)} mol/L`), 12, 22);
  ctx.font = "11px Pretendard, sans-serif"; ctx.fillStyle = "#6B4F2E";
  ctx.fillText("pH 1 차이 = [H⁺] 10배", 12, 38);
}

function drawSmoke(ctx, x, y, t, alpha) {
  ctx.fillStyle = `rgba(180,180,180,${alpha})`;
  for (let i = 0; i < 4; i++) {
    const phase = (t + i * 0.3) % 1.5;
    const py = y - phase * 25, px = x + Math.sin(phase * 4) * 4;
    const r = 4 + phase * 4;
    ctx.globalAlpha = alpha * (1 - phase / 1.5);
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeechBubble(ctx, x, y, txt, color) {
  ctx.font = "bold 11px Pretendard, sans-serif";
  const w = ctx.measureText(txt).width + 10, h = 16;
  ctx.fillStyle = "rgba(255,252,245,0.95)";
  ctx.strokeStyle = color || "#3E2C1B"; ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
  else ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = color || "#3E2C1B"; ctx.textAlign = "center";
  ctx.fillText(txt, x, y + 4); ctx.textAlign = "left";
}

function draw() {
  const dimLin = setupCanvas(cvLin, ctxLin);
  const dimLog = setupCanvas(cvLog, ctxLog);
  const dimScene = setupCanvas(cvScene, ctxScene);
  const inp = getInput();
  if (audio) audio.update(scale, inp);
  if (dimLin) {
    let linMax, linTicks, linValueLabel;
    if (scale === "quake") {
      linMax = Math.pow(10, 9);
      linTicks = [{v:linMax,label:"10⁹"},{v:Math.pow(10,7),label:"10⁷"},{v:Math.pow(10,5),label:"10⁵"},{v:Math.pow(10,3),label:"10³"},{v:1,label:"1"}];
      linValueLabel = `10^${inp.M.toFixed(1)}`; linBadge.textContent = "에너지(상대)";
    } else if (scale === "db") {
      linMax = Math.pow(10, 14);
      linTicks = [{v:linMax,label:"10¹⁴"},{v:Math.pow(10,10),label:"10¹⁰"},{v:Math.pow(10,6),label:"10⁶"},{v:Math.pow(10,2),label:"10²"},{v:1,label:"1"}];
      linValueLabel = `10^${(inp.dB / 10).toFixed(1)}`; linBadge.textContent = "소리세기 비 (I/I₀)";
    } else {
      linMax = 1;
      linTicks = [{v:1,label:"1"},{v:1e-3,label:"10⁻³"},{v:1e-7,label:"10⁻⁷"},{v:1e-11,label:"10⁻¹¹"},{v:1e-14,label:"10⁻¹⁴"}];
      linValueLabel = `10⁻${inp.pH.toFixed(1)}`; linBadge.textContent = "[H⁺] 농도(mol/L)";
    }
    const linGuides = PRESETS[scale].map((p) => {
      if (scale === "quake") return { v: Math.pow(10, p.v) };
      if (scale === "db") return { v: Math.pow(10, p.v / 10) };
      return { v: Math.pow(10, -p.v) };
    });
    drawBar(ctxLin, dimLin, inp.linVal, linMax, {
      ticks: linTicks, valueLabel: linValueLabel,
      axisLabel: scale === "quake" ? "에너지 (상대)" : scale === "db" ? "I / I₀" : "[H⁺] mol/L",
      guideMarkers: linGuides,
    });
    linV.textContent = linValueLabel;
  }
  if (dimLog) {
    let logMax, logTicks, logValueLabel;
    if (scale === "quake") {
      logMax = 9;
      logTicks = [{v:9,label:"9"},{v:7,label:"7"},{v:5,label:"5"},{v:3,label:"3"},{v:1,label:"1"}];
      logValueLabel = `M = ${inp.M.toFixed(1)}`; logBadge.textContent = "M = log₁₀(E)";
    } else if (scale === "db") {
      logMax = 140;
      logTicks = [{v:140,label:"140"},{v:100,label:"100"},{v:60,label:"60"},{v:30,label:"30"},{v:0,label:"0"}];
      logValueLabel = `${inp.dB.toFixed(0)} dB`; logBadge.textContent = "dB = 10·log₁₀(I/I₀)";
    } else {
      logMax = 14;
      logTicks = [{v:14,label:"14"},{v:10,label:"10"},{v:7,label:"7"},{v:3,label:"3"},{v:0,label:"0"}];
      logValueLabel = `pH = ${inp.pH.toFixed(1)}`; logBadge.textContent = "pH = -log₁₀[H⁺]";
    }
    const logGuides = PRESETS[scale].map((p) => ({ v: p.v }));
    drawBar(ctxLog, dimLog, inp.logVal, logMax, {
      ticks: logTicks, valueLabel: logValueLabel,
      axisLabel: scale === "quake" ? "진도 M" : scale === "db" ? "데시벨" : "pH",
      guideMarkers: logGuides,
    });
    logV.textContent = logValueLabel;
  }
  if (dimScene) {
    if (scale === "quake") {
      drawQuakeScene(ctxScene, dimScene, inp.M);
      sceneBadge.textContent = "졸라맨이 흔들림을 느낀다";
      sceneFoot.textContent = "흔들림 진폭은 진도 M에 대해 10^M 비례 (시각은 압축 표시)";
    } else if (scale === "db") {
      drawSoundScene(ctxScene, dimScene, inp.dB);
      sceneBadge.textContent = "응원하는 사람 수 ≈ 10^(dB/20)";
      sceneFoot.textContent = "dB는 이미 로그단위 — 10dB ↑ = 인원·세기 10배";
    } else {
      drawPhScene(ctxScene, dimScene, inp.pH);
      sceneBadge.textContent = "졸라맨이 음료를 마신다";
      sceneFoot.textContent = "pH 0~1: 강산(녹음) · pH 7: 평온 · pH 14: 강염기(도망)";
    }
  }
  lessonBanner.textContent = LESSON[scale];
  statusInfo.textContent = `${scale === "quake" ? "지진" : scale === "db" ? "소리" : "산성도"} : ${LESSON[scale]}`;
  if (needAnim(inp)) {
    if (!animPending) { animPending = true; requestAnimationFrame(animTick); }
  }
}

function needAnim(inp) {
  return (scale === "quake" && inp.M >= 1.5) ||
         (scale === "db" && inp.dB >= 50) ||
         (scale === "ph" && (inp.pH < 4 || inp.pH > 10));
}

let animPending = false;
function animTick() {
  animPending = false;
  const dimScene = setupCanvas(cvScene, ctxScene);
  if (!dimScene) return;
  const inp = getInput();
  if (audio) audio.update(scale, inp);
  if (scale === "quake") drawQuakeScene(ctxScene, dimScene, inp.M);
  else if (scale === "db") drawSoundScene(ctxScene, dimScene, inp.dB);
  else drawPhScene(ctxScene, dimScene, inp.pH);
  if (needAnim(inp)) { animPending = true; requestAnimationFrame(animTick); }
}

// ─── Audio Engine (Web Audio API 합성, 외부 파일 없음) ─────────────────
class AudioEngine {
  constructor() {
    this.ctx = null; this.enabled = false; this.master = null; this.volume = 0.6;
    this.noiseBuf = null; this.activeScale = null;
    this.q = this.c = this.p = null;
    this.lastQuakeCrash = 0; this.lastCrowdShout = 0;
    this.lastPhEvent = -999; this.lastPhPrev = 7; this.phEventCooldown = 0;
  }
  ensureCtx() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      const sr = this.ctx.sampleRate, len = sr * 4;
      const buf = this.ctx.createBuffer(1, len, sr); const data = buf.getChannelData(0);
      let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
      for (let i = 0; i < len; i++) {
        const w = Math.random()*2-1;
        b0 = 0.99886*b0 + w*0.0555179; b1 = 0.99332*b1 + w*0.0750759;
        b2 = 0.96900*b2 + w*0.1538520; b3 = 0.86650*b3 + w*0.3104856;
        b4 = 0.55000*b4 + w*0.5329522; b5 = -0.7616*b5 - w*0.0168980;
        data[i] = (b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11; b6 = w*0.115926;
      }
      this.noiseBuf = buf; return true;
    } catch (e) { return false; }
  }
  async setEnabled(on) {
    if (on) {
      if (!this.ensureCtx()) return false;
      try { await this.ctx.resume(); } catch (e) {}
      this.enabled = true; this.ramp(this.master.gain, this.volume, 0.15); return true;
    }
    this.enabled = false;
    if (this.master) this.ramp(this.master.gain, 0, 0.2);
    this.stopAll(); return true;
  }
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.enabled && this.master) this.ramp(this.master.gain, this.volume, 0.05);
  }
  noise() { const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; return n; }
  ramp(p, target, dt) { const t = this.ctx.currentTime; p.cancelScheduledValues(t); p.linearRampToValueAtTime(target, t + dt); }
  bp(freq, q) { const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; if (q != null) f.Q.value = q; return f; }
  lpf(freq, q) { const f = this.ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq; if (q != null) f.Q.value = q; return f; }
  hpf(freq) { const f = this.ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = freq; return f; }
  osc(type, f0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f0; return o; }
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v||0; return g; }
  // ── Quake: rumble + sub-bass LFO + crash impulses ────────────────────
  startQuake() {
    if (this.q) return;
    const dst = this.master, src = this.noise();
    const lp = this.lpf(100, 0.9), hp = this.hpf(25), g = this.gain(0);
    src.connect(lp); lp.connect(hp); hp.connect(g); g.connect(dst); src.start();
    const sub = this.osc("sine", 38), subG = this.gain(0);
    const lfo = this.osc("sine", 0.5), lfoG = this.gain(0);
    lfo.connect(lfoG); lfoG.connect(subG.gain); sub.connect(subG); subG.connect(dst);
    sub.start(); lfo.start();
    this.q = { src, lp, g, sub, subG, lfo, lfoG };
    this.lastQuakeCrash = this.ctx.currentTime;
  }
  stopQuake() {
    if (!this.q) return;
    const t = this.ctx.currentTime;
    try {
      this.ramp(this.q.g.gain, 0, 0.2); this.ramp(this.q.subG.gain, 0, 0.2);
      this.q.src.stop(t + 0.25); this.q.sub.stop(t + 0.25); this.q.lfo.stop(t + 0.25);
    } catch (e) {}
    this.q = null;
  }
  updateQuake(M) {
    if (!this.q) return;
    const t = this.ctx.currentTime;
    this.ramp(this.q.g.gain, Math.max(0, Math.min(0.7, (M - 2) * 0.1)), 0.12);
    this.ramp(this.q.lp.frequency, 80 + (M - 2) * 40, 0.15);
    this.ramp(this.q.lfoG.gain, Math.max(0, Math.min(0.35, (M - 3) * 0.06)), 0.15);
    this.q.lfo.frequency.value = 0.3 + Math.min(0.6, (M - 2) * 0.08);
    if (M >= 6 && t - this.lastQuakeCrash > 1.0 + Math.random() * 1.3) {
      this.crash(M); this.lastQuakeCrash = t;
    }
  }
  crash(M) {
    const t = this.ctx.currentTime, src = this.noise();
    const f = this.bp(500, 0.9), g = this.gain(0); const peak = Math.min(0.5, (M - 5) * 0.12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.6);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.65);
  }
  // ── Crowd: pink noise + 8 formants + clipping ────────────────────────
  startCrowd() {
    if (this.c) return;
    const c = this.ctx, dst = this.master, src = this.noise();
    const hp = this.hpf(200), lp = this.lpf(3500), g = this.gain(0);
    const ws = c.createWaveShaper();
    const curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) { const x = (i/128)-1; curve[i] = Math.tanh(x*1.5); }
    ws.curve = curve; ws.oversample = "2x";
    src.connect(hp); hp.connect(lp); lp.connect(ws); ws.connect(g); g.connect(dst); src.start();
    const formants = [], freqs = [320, 700, 1100, 1700, 2400, 480, 850, 1300];
    for (let i = 0; i < freqs.length; i++) {
      const o = this.osc("sawtooth", freqs[i] * (0.94 + Math.random() * 0.12));
      const lfo = this.osc("sine", 4 + Math.random() * 6);
      const lfoG = this.gain(freqs[i] * 0.02);
      lfo.connect(lfoG); lfoG.connect(o.frequency);
      const f = this.bp(freqs[i], 8), og = this.gain(0);
      o.connect(f); f.connect(og); og.connect(dst);
      o.start(); lfo.start();
      formants.push({ o, lfo, og });
    }
    this.c = { src, g, formants };
    this.lastCrowdShout = c.currentTime;
  }
  stopCrowd() {
    if (!this.c) return;
    const t = this.ctx.currentTime;
    try {
      this.ramp(this.c.g.gain, 0, 0.2);
      for (const f of this.c.formants) { this.ramp(f.og.gain, 0, 0.2); f.o.stop(t + 0.25); f.lfo.stop(t + 0.25); }
      this.c.src.stop(t + 0.25);
    } catch (e) {}
    this.c = null;
  }
  updateCrowd(dB) {
    if (!this.c) return;
    const t = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1, dB / 140));
    this.ramp(this.c.g.gain, Math.pow(norm, 2.5) * 0.45, 0.12);
    const activeCount = Math.max(0, Math.min(8, Math.floor((dB - 25) / 12)));
    for (let i = 0; i < this.c.formants.length; i++) {
      const target = i < activeCount ? Math.pow(norm, 2.2) * 0.06 : 0;
      this.ramp(this.c.formants[i].og.gain, target, 0.12);
    }
    if (dB >= 80 && t - this.lastCrowdShout > 0.8 + Math.random() * 1.5) {
      this.shout(dB); this.lastCrowdShout = t;
    }
  }
  shout(dB) {
    const t = this.ctx.currentTime, o = this.osc("sawtooth", 0);
    const f = this.bp(1200, 4), g = this.gain(0); const peak = Math.min(0.18, (dB - 70) * 0.005);
    o.frequency.setValueAtTime(180 + Math.random() * 80, t);
    o.frequency.linearRampToValueAtTime(420, t + 0.18);
    o.frequency.linearRampToValueAtTime(220, t + 0.42);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.04);
    g.gain.linearRampToValueAtTime(peak * 0.7, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.55);
  }
  // ── pH: bubbling ambient + threshold-triggered sounds ────────────────
  startPh() {
    if (this.p) return;
    const src = this.noise(), f = this.lpf(600), g = this.gain(0);
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.p = { src, f, g };
  }
  stopPh() {
    if (!this.p) return;
    const t = this.ctx.currentTime;
    try { this.ramp(this.p.g.gain, 0, 0.2); this.p.src.stop(t + 0.25); } catch (e) {}
    this.p = null;
  }
  updatePh(pH) {
    if (!this.p) return;
    const t = this.ctx.currentTime;
    let amb = 0;
    if (pH < 1.5) amb = 0.18; else if (pH < 4) amb = 0.10;
    else if (pH > 12.5) amb = 0.18; else if (pH > 10) amb = 0.10;
    this.ramp(this.p.g.gain, amb, 0.15);
    this.p.f.frequency.value = pH < 4 ? 1500 : pH > 10 ? 400 : 600;
    const prev = this.lastPhPrev;
    const cross = (x) => (prev <= x && pH > x) || (prev >= x && pH < x);
    if (this.phEventCooldown < t) {
      if (pH < 1.5 && t - this.lastPhEvent > 4.5) { this.phScream(); this.lastPhEvent = t; this.phEventCooldown = t + 0.5; }
      else if ((cross(1.5) && pH < 4) || (cross(4) && pH > 1.5)) { this.phCringe(); this.phEventCooldown = t + 0.6; }
      else if (cross(7) && pH >= 6 && pH <= 8) { this.phDing(); this.phEventCooldown = t + 0.6; }
      else if (cross(11) && pH > 8) { this.phCough(); this.phEventCooldown = t + 0.6; }
      else if (pH >= 13 && t - this.lastPhEvent > 0.5) { this.phStomp(); this.lastPhEvent = t; this.phEventCooldown = t + 0.45; }
    }
    this.lastPhPrev = pH;
  }
  phScream() {
    const t = this.ctx.currentTime, dst = this.master;
    const o = this.osc("sawtooth", 800), f = this.bp(1500, 5), g = this.gain(0);
    o.frequency.setValueAtTime(800, t); o.frequency.exponentialRampToValueAtTime(180, t + 1.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.05);
    g.gain.linearRampToValueAtTime(0.18, t + 0.8); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    o.connect(f); f.connect(g); g.connect(dst); o.start(t); o.stop(t + 1.55);
    const n = this.noise(), nf = this.hpf(3000), ng = this.gain(0);
    ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.10, t + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    n.connect(nf); nf.connect(ng); ng.connect(dst); n.start(t); n.stop(t + 1.45);
  }
  phCringe() {
    const t = this.ctx.currentTime, o = this.osc("triangle", 880), g = this.gain(0);
    o.frequency.setValueAtTime(880, t); o.frequency.linearRampToValueAtTime(550, t + 0.25);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.35);
  }
  phDing() {
    const t = this.ctx.currentTime, dst = this.master;
    [880, 1320].forEach((freq, idx) => {
      const o = this.osc("sine", freq), g = this.gain(0); const start = t + idx * 0.12;
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(0.16, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.6);
      o.connect(g); g.connect(dst); o.start(start); o.stop(start + 0.65);
    });
  }
  phCough() {
    const t = this.ctx.currentTime, n = this.noise(), f = this.bp(250, 4), g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.20, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(t); n.stop(t + 0.22);
  }
  phStomp() {
    const t = this.ctx.currentTime, o = this.osc("sine", 110), g = this.gain(0);
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.20);
  }
  onScaleChange(newScale) {
    if (!this.enabled) return;
    if (this.activeScale === newScale) return;
    if (this.activeScale === "quake") this.stopQuake();
    else if (this.activeScale === "db") this.stopCrowd();
    else if (this.activeScale === "ph") this.stopPh();
    this.activeScale = newScale;
    if (newScale === "quake") this.startQuake();
    else if (newScale === "db") this.startCrowd();
    else if (newScale === "ph") { this.startPh(); this.lastPhPrev = parseFloat(document.getElementById("raw-p").value) || 7; }
  }
  stopAll() { this.stopQuake(); this.stopCrowd(); this.stopPh(); this.activeScale = null; }
  update(s, inp) {
    if (!this.enabled) return;
    if (this.activeScale !== s) this.onScaleChange(s);
    if (s === "quake") this.updateQuake(inp.M);
    else if (s === "db") this.updateCrowd(inp.dB);
    else if (s === "ph") this.updatePh(inp.pH);
  }
}

const audio = new AudioEngine();
const audioBtn = document.getElementById("audio-btn");
const audioVol = document.getElementById("audio-vol");
const audioVolLabel = document.getElementById("audio-vol-label");

function audioPrefGet() {
  try {
    if (window.tame && window.tame.storage && window.tame.storage.get) return window.tame.storage.get("audioVolume");
    const ls = localStorage.getItem("logRealLife.audioVolume"); return ls ? parseInt(ls, 10) : null;
  } catch (e) { return null; }
}
function audioPrefSet(v) {
  try {
    if (window.tame && window.tame.storage && window.tame.storage.set) window.tame.storage.set("audioVolume", v);
    else localStorage.setItem("logRealLife.audioVolume", String(v));
  } catch (e) {}
}
const _v0 = audioPrefGet();
if (typeof _v0 === "number" && _v0 >= 0 && _v0 <= 100) {
  audioVol.value = String(_v0); audioVolLabel.textContent = `${_v0}%`; audio.setVolume(_v0 / 100);
}

audioBtn.addEventListener("click", async () => {
  if (!audio.enabled) {
    audio.setVolume(parseInt(audioVol.value, 10) / 100);
    const ok = await audio.setEnabled(true);
    if (!ok) { audioBtn.textContent = "🔇 사용 불가"; return; }
    audio.onScaleChange(scale); audio.update(scale, getInput());
    audioBtn.textContent = "🔊 효과음 ON"; audioBtn.classList.add("on");
  } else {
    await audio.setEnabled(false);
    audioBtn.textContent = "🔇 효과음 OFF"; audioBtn.classList.remove("on");
  }
});
audioVol.addEventListener("input", () => {
  const v = parseInt(audioVol.value, 10);
  audioVolLabel.textContent = `${v}%`; audio.setVolume(v / 100); audioPrefSet(v);
});
document.addEventListener("visibilitychange", () => {
  if (!audio.enabled || !audio.master || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  audio.master.gain.cancelScheduledValues(t);
  audio.master.gain.linearRampToValueAtTime(document.hidden ? 0 : audio.volume, t + (document.hidden ? 0.1 : 0.15));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && audio.enabled) { audio.setEnabled(false); audioBtn.textContent = "🔇 효과음 OFF"; audioBtn.classList.remove("on"); }
});

rebuildPresets();
draw();

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => { window.tame.log && window.tame.log.info && window.tame.log.info("log-real-life v0.4.0 activated"); });
  window.tame.events.on("deactivate", () => { if (audio) audio.setEnabled(false); });
}
