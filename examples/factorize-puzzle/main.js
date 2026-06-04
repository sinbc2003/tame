// 인수분해 시각화 — Tier 1 .eduapp (R7 fix)
// 4가지 패턴: 공통인수 / 완전제곱식 / 합차공식 / 이차식
// 진단: 첫 paint 시 canvas-wrap의 height가 flex로 0이 되어 캔버스 distinct=1
// 수정: canvas-wrap에 명시적 height + ResizeObserver + IIFE + 첫 render 보장

(function () {
  "use strict";

  // ===== 색상 (CSS 토큰과 일치) =====
  const C = {
    bg: "#FFFFFF",
    surface: "#FFFFFF",
    surface2: "#F1F5F9",
    border: "#E2E8F0",
    ink: "#0F172A",
    muted: "#64748B",
    primary: "#1F3A5F",
    accent: "#C9302C",
    success: "#0E9F6E",
    series1: "#1F3A5F",
    series2: "#C9302C",
    series3: "#0E9F6E",
    series4: "#B45309",
  };

  // ===== DOM =====
  const canvas = document.getElementById("canvas");
  if (!canvas) { console.warn("factorize-puzzle: canvas not found"); return; }
  const ctx = canvas.getContext("2d", { willReadFrequently: false });

  const tabs = Array.from(document.querySelectorAll(".tab"));
  const patternTitle = document.getElementById("patternTitle");
  const generalForm = document.getElementById("generalForm");
  const currentForm = document.getElementById("currentForm");
  const factoredForm = document.getElementById("factoredForm");
  const verifyForm = document.getElementById("verifyForm");
  const coefControls = document.getElementById("coefControls");
  const stepSlider = document.getElementById("step");
  const stepVal = document.getElementById("stepVal");
  const toggleBtn = document.getElementById("toggleBtn");
  const resetBtn = document.getElementById("resetBtn");

  // ===== Patterns =====
  const PATTERNS = [
    {
      id: 0,
      name: "공통인수",
      general: "ax^2 + bx \\;=\\; x\\,(ax + b)",
      coefs: [
        { key: "a", label: "계수 a", min: 1, max: 8, step: 1, value: 4 },
        { key: "b", label: "계수 b", min: 1, max: 12, step: 1, value: 9 },
      ],
      initial: { a: 4, b: 9 },
    },
    {
      id: 1,
      name: "완전제곱식",
      general: "x^2 + 2bx + b^2 \\;=\\; (x + b)^2",
      coefs: [
        { key: "b", label: "값 b", min: 1, max: 8, step: 1, value: 3 },
      ],
      initial: { b: 3 },
    },
    {
      id: 2,
      name: "합차공식",
      general: "x^2 - a^2 \\;=\\; (x + a)(x - a)",
      coefs: [
        { key: "a", label: "값 a", min: 1, max: 9, step: 1, value: 5 },
      ],
      initial: { a: 5 },
    },
    {
      id: 3,
      name: "이차식 ax² + bx + c",
      general: "x^2 + (p+q)x + pq \\;=\\; (x + p)(x + q)",
      coefs: [
        { key: "p", label: "값 p", min: 1, max: 7, step: 1, value: 2 },
        { key: "q", label: "값 q", min: 1, max: 7, step: 1, value: 3 },
      ],
      initial: { p: 2, q: 3 },
    },
  ];

  const state = {
    pattern: 0,
    step: 1.5,    // 초기에 stage1·stage2 일부가 보이도록 시작
    playing: false,
    direction: 1,
    coefs: { a: 4, b: 9 },
    rafId: 0,
  };

  // ===== KaTeX (옵셔널) =====
  function texInline(target, tex) {
    if (!target) return;
    if (typeof katex === "undefined") { target.textContent = tex; return; }
    try { katex.render(tex, target, { displayMode: false, throwOnError: false }); }
    catch (_) { target.textContent = tex; }
  }
  function texBlock(target, tex) {
    if (!target) return;
    if (typeof katex === "undefined") { target.textContent = tex; return; }
    try { katex.render(tex, target, { displayMode: true, throwOnError: false }); }
    catch (_) { target.textContent = tex; }
  }

  // ===== Canvas DPR + 보장 =====
  let cw = 1, ch = 1;
  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    // rect.width가 0인 비정상 경우 fallback
    let w = rect.width, h = rect.height;
    if (!w || !h) {
      const wrap = canvas.parentElement;
      if (wrap) {
        const wr = wrap.getBoundingClientRect();
        w = w || wr.width || 600;
        h = h || wr.height || 360;
      } else {
        w = w || 600; h = h || 360;
      }
    }
    cw = Math.max(1, Math.floor(w));
    ch = Math.max(1, Math.floor(h));
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ===== 그리기 프리미티브 =====
  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawCard(x, y, w, h, opts) {
    opts = opts || {};
    const fill = opts.fill || C.surface;
    const stroke = opts.stroke || C.border;
    const strokeWidth = opts.strokeWidth || 1.5;
    const radius = opts.radius || 8;
    const shadow = opts.shadow !== false;
    ctx.save();
    if (shadow) {
      ctx.shadowColor = "rgba(15,23,42,0.10)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
    }
    roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    roundRect(x, y, w, h, radius);
    ctx.stroke();

    if (opts.label) {
      ctx.fillStyle = opts.labelColor || C.ink;
      ctx.font = (opts.labelWeight || 600) + " " + (opts.labelSize || 22) + "px Pretendard, -apple-system, 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.label, x + w / 2, y + h / 2);
    }
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = b; b = a % b; a = t; }
    return a || 1;
  }

  // ===== 패턴 렌더러 =====
  function renderCommonFactor(w, h, t) {
    const a = state.coefs.a, b = state.coefs.b;
    const g = gcd(a, b);
    const a2 = a / g, b2 = b / g;
    const cy = h / 2;
    const cardH = 64;
    const stage1 = clamp01(t);
    const stage2 = clamp01(t - 1);
    const stage3 = clamp01(t - 2);

    ctx.globalAlpha = stage1;
    const cardW = 130;
    const gap = 28;
    const groupW = cardW * 2 + gap + 30;
    const startX = w / 2 - groupW / 2;

    drawCard(startX, cy - cardH / 2, cardW, cardH, { fill: C.surface, stroke: C.border, label: (a === 1 ? "" : a === -1 ? "−" : a) + "x²" });
    ctx.fillStyle = C.muted;
    ctx.font = "600 26px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", startX + cardW + 14, cy);
    drawCard(startX + cardW + gap, cy - cardH / 2, cardW, cardH, { fill: C.surface, stroke: C.border, label: (b === 1 ? "" : b === -1 ? "−" : b) + "x" });
    ctx.globalAlpha = 1;

    if (stage2 > 0) {
      const liftY = lerp(0, -56, easeInOut(stage2));
      const subW = 60, subH = 36;
      const x1 = startX + cardW / 2 - subW / 2;
      const x2 = startX + cardW + gap + cardW / 2 - subW / 2;
      ctx.globalAlpha = easeInOut(stage2);
      drawCard(x1, cy + liftY - subH / 2, subW, subH, { fill: C.series4, stroke: C.series4, label: (g === 1 ? "" : g) + "x", labelColor: "white", labelSize: 16 });
      drawCard(x2, cy + liftY - subH / 2, subW, subH, { fill: C.series4, stroke: C.series4, label: (g === 1 ? "" : g) + "x", labelColor: "white", labelSize: 16 });

      ctx.globalAlpha = 1;
      drawCard(startX, cy - cardH / 2, cardW, cardH, { fill: C.surface, stroke: C.border, label: (a2 === 1 ? "" : a2) + "x" });
      drawCard(startX + cardW + gap, cy - cardH / 2, cardW, cardH, { fill: C.surface, stroke: C.border, label: String(b2) });
      ctx.fillStyle = C.muted;
      ctx.font = "600 26px Pretendard, sans-serif";
      ctx.fillText("+", startX + cardW + 14, cy);
    }

    if (stage3 > 0) {
      const e = easeInOut(stage3);
      ctx.globalAlpha = e;
      const padX = 14, padY = 18;
      const boxX = startX - padX;
      const boxY = cy - cardH / 2 - padY;
      const boxW = cardW * 2 + gap + padX * 2;
      const boxH = cardH + padY * 2;
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      roundRect(boxX, boxY, boxW, boxH, 10);
      ctx.stroke();
      ctx.setLineDash([]);

      const factorW = 66, factorH = 50;
      const factorX = boxX - factorW - 20;
      const factorY = boxY + boxH / 2 - factorH / 2;
      drawCard(factorX, factorY, factorW, factorH, { fill: C.series4, stroke: C.series4, label: (g === 1 ? "" : g) + "x", labelColor: "white", labelSize: 18 });
      ctx.fillStyle = C.muted;
      ctx.font = "700 22px Pretendard, sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText("×", factorX + factorW + 10, boxY + boxH / 2);
      ctx.globalAlpha = 1;
    }
  }

  function renderPerfectSquare(w, h, t) {
    const b = state.coefs.b;
    const cx = w / 2, cy = h / 2;
    const unit = Math.min(w, h) * 0.06;
    const xLen = unit * 4;
    const bLen = unit * Math.max(1, b);
    const total = xLen + bLen;

    const stage1 = clamp01(t);
    const stage2 = clamp01(t - 1);
    const stage3 = clamp01(t - 2);

    const x0 = cx - total / 2, y0 = cy - total / 2;

    ctx.globalAlpha = easeInOut(stage1);
    drawCard(x0, y0, total, total, { fill: C.surface, stroke: C.border, radius: 6 });
    ctx.globalAlpha = 1;

    if (stage2 > 0) {
      const e = easeInOut(stage2);
      ctx.globalAlpha = e;
      drawCard(x0 + 4, y0 + 4, xLen - 8, xLen - 8, { fill: C.surface2, stroke: C.base || C.muted, radius: 4, shadow: false, label: "x²", labelColor: C.ink, labelSize: 22 });
      drawCard(x0 + xLen + 4, y0 + 4, bLen - 8, xLen - 8, { fill: C.series4, stroke: C.series4, radius: 4, shadow: false, label: (b === 1 ? "" : b) + "x", labelColor: "white", labelSize: 18 });
      drawCard(x0 + 4, y0 + xLen + 4, xLen - 8, bLen - 8, { fill: C.series4, stroke: C.series4, radius: 4, shadow: false, label: (b === 1 ? "" : b) + "x", labelColor: "white", labelSize: 18 });
      drawCard(x0 + xLen + 4, y0 + xLen + 4, bLen - 8, bLen - 8, { fill: C.accent, stroke: C.accent, radius: 4, shadow: false, label: String(b * b), labelColor: "white", labelSize: 18 });
      ctx.globalAlpha = 1;
    }

    if (stage3 > 0) {
      ctx.globalAlpha = easeInOut(stage3);
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      roundRect(x0 - 8, y0 - 8, total + 16, total + 16, 10);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = C.ink;
      ctx.font = "600 16px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("x", x0 + xLen / 2, y0 - 22);
      ctx.fillText(String(b), x0 + xLen + bLen / 2, y0 - 22);
      ctx.fillText("+", x0 + xLen, y0 - 22);
      ctx.save();
      ctx.translate(x0 - 22, y0 + total / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("x + " + b, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function renderSquareDiff(w, h, t) {
    const a = state.coefs.a;
    const cx = w / 2, cy = h / 2;
    const unit = Math.min(w, h) * 0.05;
    const xLen = unit * 6;
    const aLen = unit * Math.max(1, a) * 0.5;
    const small = Math.min(aLen, xLen - unit);

    const stage1 = clamp01(t);
    const stage2 = clamp01(t - 1);
    const stage3 = clamp01(t - 2);

    const big = { x: cx - xLen / 2 - 60, y: cy - xLen / 2 };
    ctx.globalAlpha = easeInOut(stage1);
    drawCard(big.x, big.y, xLen, xLen, { fill: C.surface2, stroke: C.base || C.muted, label: "x²", labelSize: 22, radius: 6 });
    ctx.globalAlpha = 1;

    if (stage2 > 0) {
      const cornerX = big.x + xLen - small;
      const cornerY = big.y + xLen - small;
      drawCard(cornerX, cornerY, small, small, { fill: C.bg, stroke: C.muted, label: a + "²", labelColor: C.muted, labelSize: 14, shadow: false, radius: 4 });
      ctx.fillStyle = C.accent;
      ctx.font = "700 26px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("−", big.x + xLen + 30, cy);
      const sepX = big.x + xLen + 60;
      drawCard(sepX, cy - small / 2, small, small, { fill: C.accent, stroke: C.accent, label: String(a * a), labelColor: "white", labelSize: 16, radius: 4 });
    }

    if (stage3 > 0) {
      const e = easeInOut(stage3);
      ctx.globalAlpha = e;
      const recW = xLen + aLen, recH = xLen - aLen;
      const rx = cx + 80;
      const ry = cy - recH / 2;
      drawCard(rx, ry, recW, recH, { fill: C.surface, stroke: C.accent, strokeWidth: 2.5, radius: 6 });
      ctx.fillStyle = C.ink;
      ctx.font = "600 14px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("x + " + a, rx + recW / 2, ry - 16);
      ctx.save();
      ctx.translate(rx - 18, ry + recH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("x − " + a, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function renderQuadratic(w, h, t) {
    const p = state.coefs.p, q = state.coefs.q;
    const cx = w / 2, cy = h / 2;
    const unit = Math.min(w, h) * 0.05;
    const xLen = unit * 5;
    const pLen = unit * Math.max(1, p) * 0.7;
    const qLen = unit * Math.max(1, q) * 0.7;

    const stage1 = clamp01(t);
    const stage2 = clamp01(t - 1);
    const stage3 = clamp01(t - 2);

    const x0 = cx - (xLen + qLen) / 2;
    const y0 = cy - (xLen + pLen) / 2;

    ctx.globalAlpha = easeInOut(stage1);
    drawCard(x0, y0, xLen + qLen, xLen + pLen, { fill: C.surface, stroke: C.border, radius: 6 });
    ctx.globalAlpha = 1;

    if (stage2 > 0) {
      const e = easeInOut(stage2);
      ctx.globalAlpha = e;
      drawCard(x0 + 4, y0 + 4, xLen - 8, xLen - 8, { fill: C.surface2, stroke: C.base || C.muted, radius: 4, shadow: false, label: "x²", labelColor: C.ink, labelSize: 22 });
      drawCard(x0 + xLen + 4, y0 + 4, qLen - 8, xLen - 8, { fill: C.series4, stroke: C.series4, radius: 4, shadow: false, label: (q === 1 ? "" : q) + "x", labelColor: "white", labelSize: 16 });
      drawCard(x0 + 4, y0 + xLen + 4, xLen - 8, pLen - 8, { fill: C.series4, stroke: C.series4, radius: 4, shadow: false, label: (p === 1 ? "" : p) + "x", labelColor: "white", labelSize: 16 });
      drawCard(x0 + xLen + 4, y0 + xLen + 4, qLen - 8, pLen - 8, { fill: C.accent, stroke: C.accent, radius: 4, shadow: false, label: String(p * q), labelColor: "white", labelSize: 16 });
      ctx.globalAlpha = 1;
    }

    if (stage3 > 0) {
      ctx.globalAlpha = easeInOut(stage3);
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      roundRect(x0 - 8, y0 - 8, xLen + qLen + 16, xLen + pLen + 16, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.ink;
      ctx.font = "600 14px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("x + " + q, x0 + (xLen + qLen) / 2, y0 - 20);
      ctx.save();
      ctx.translate(x0 - 22, y0 + (xLen + pLen) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("x + " + p, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // ===== Top render =====
  // ===== 사운드 =====
  let _audioCtx = null;
  let _lastPlayedDing = false;
  function _ensureAudio() {
    if (_audioCtx) return _audioCtx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      _audioCtx = new AC();
    } catch(_) { _audioCtx = null; }
    return _audioCtx;
  }
  function playDing() {
    const ac = _ensureAudio(); if (!ac) return;
    if (ac.state === 'suspended') { try { ac.resume(); } catch(_){} }
    const t0 = ac.currentTime;
    const tones = [880, 1320]; // 딩-동
    tones.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0 + i * 0.12);
      gain.gain.setValueAtTime(0, t0 + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.07, t0 + i * 0.12 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.12 + 0.18);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t0 + i * 0.12);
      osc.stop(t0 + i * 0.12 + 0.20);
    });
  }

  function render() {
    fitCanvas();
    const w = cw, h = ch;
    // 옅은 그라데이션 배경 (학습 분위기 + 시각 깊이)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, C.surface);
    bg.addColorStop(1, C.surface2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 모눈 — 굵은 단위(60px)와 가는 보조선(20px)
    const majorGS = 60, minorGS = 20;
    ctx.strokeStyle = "rgba(148,163,184,0.18)";
    ctx.lineWidth = 0.5;
    for (let x = 0; x < w; x += minorGS) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += minorGS) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(100,116,139,0.32)";
    ctx.lineWidth = 0.8;
    for (let x = 0; x < w; x += majorGS) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += majorGS) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // 가운데 가로 축 강조
    ctx.strokeStyle = C.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(0, h/2); ctx.lineTo(w, h/2); ctx.stroke();
    ctx.setLineDash([]);

    // 단계 진행도 막대 (상단) — 0..3
    const progT = clamp01(state.step / 3);
    ctx.fillStyle = "rgba(226,232,240,0.65)";
    ctx.fillRect(8, 8, w - 16, 6);
    const progGrad = ctx.createLinearGradient(8, 0, w - 8, 0);
    progGrad.addColorStop(0, C.series1);
    progGrad.addColorStop(0.5, C.series4);
    progGrad.addColorStop(1, C.accent);
    ctx.fillStyle = progGrad;
    ctx.fillRect(8, 8, (w - 16) * progT, 6);
    // 단계 마커 3개
    for (let s = 1; s <= 3; s++) {
      const px = 8 + (w - 16) * (s / 3);
      ctx.fillStyle = state.step >= s - 0.05 ? C.accent : C.muted;
      ctx.beginPath();
      ctx.arc(px, 11, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // 단계 라벨
    ctx.fillStyle = C.muted;
    ctx.font = "10px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.fillText("① 시작", 8, 28);
    ctx.textAlign = "center";
    ctx.fillText("② 분리", 8 + (w - 16) * 0.5, 28);
    ctx.textAlign = "right";
    ctx.fillText("③ 묶기", w - 8, 28);

    const t = state.step;
    switch (state.pattern) {
      case 0: renderCommonFactor(w, h, t); break;
      case 1: renderPerfectSquare(w, h, t); break;
      case 2: renderSquareDiff(w, h, t); break;
      case 3: renderQuadratic(w, h, t); break;
    }

    updateFormulas();
    if (stepVal) stepVal.textContent = state.step.toFixed(2) + " / 3";

    // 단계 3 도달 시 "딩" 사운드 + 하이라이트
    const isAtEnd = state.step >= 2.95;
    if (isAtEnd && !_lastPlayedDing) {
      _lastPlayedDing = true;
      playDing();
      // 결과 박스 하이라이트
      if (factoredForm) {
        factoredForm.style.transition = "background 200ms";
        const orig = factoredForm.style.background || "";
        factoredForm.style.background = "rgba(14,159,110,0.18)";
        setTimeout(() => { factoredForm.style.background = orig; }, 700);
      }
    } else if (!isAtEnd) {
      _lastPlayedDing = false;
    }
  }

  function updateFormulas() {
    const p = PATTERNS[state.pattern];
    if (patternTitle) patternTitle.textContent = p.name;
    texBlock(generalForm, p.general);

    const c = state.coefs;
    let cur = "", fac = "", ver = "";
    switch (state.pattern) {
      case 0: {
        const g = gcd(c.a, c.b);
        const a2 = c.a / g, b2 = c.b / g;
        const aLead = (c.a === 1 ? "" : c.a === -1 ? "-" : c.a);
        const bMid = (c.b === 1 ? "" : c.b);
        const gStr = (g === 1 ? "" : g);
        const a2Str = (a2 === 1 ? "" : a2);
        cur = aLead + "x^2 + " + bMid + "x";
        fac = gStr + "x\\,(" + a2Str + "x + " + b2 + ")";
        ver = gStr + "x \\cdot " + a2Str + "x + " + gStr + "x \\cdot " + b2 + " = " + aLead + "x^2 + " + bMid + "x \\;\\checkmark";
        break;
      }
      case 1: {
        cur = "x^2 + " + (2 * c.b) + "x + " + (c.b * c.b);
        fac = "(x + " + c.b + ")^2";
        ver = "x^2 + 2 \\cdot " + c.b + " \\cdot x + " + c.b + "^2 = x^2 + " + (2 * c.b) + "x + " + (c.b * c.b) + " \\;\\checkmark";
        break;
      }
      case 2: {
        cur = "x^2 - " + (c.a * c.a);
        fac = "(x + " + c.a + ")(x - " + c.a + ")";
        ver = "(x)^2 - (" + c.a + ")^2 = x^2 - " + (c.a * c.a) + " \\;\\checkmark";
        break;
      }
      case 3: {
        const sum = c.p + c.q;
        const prod = c.p * c.q;
        cur = "x^2 + " + sum + "x + " + prod;
        fac = "(x + " + c.p + ")(x + " + c.q + ")";
        ver = "x^2 + (" + c.p + " + " + c.q + ")x + " + c.p + "\\cdot" + c.q + " = x^2 + " + sum + "x + " + prod + " \\;\\checkmark";
        break;
      }
    }
    texBlock(currentForm, cur);
    texBlock(factoredForm, fac);
    texInline(verifyForm, ver);
  }

  // ===== Coef controls =====
  function buildCoefControls() {
    const p = PATTERNS[state.pattern];
    if (!coefControls) return;
    coefControls.innerHTML = "";
    state.coefs = Object.assign({}, p.initial);
    for (const c of p.coefs) {
      const wrap = document.createElement("div");
      wrap.className = "slider-group";
      const row = document.createElement("div");
      row.className = "row";
      const lbl = document.createElement("span");
      lbl.className = "label";
      lbl.textContent = c.label;
      const val = document.createElement("span");
      val.className = "val";
      val.textContent = String(c.value);
      row.appendChild(lbl); row.appendChild(val);
      const input = document.createElement("input");
      input.type = "range";
      input.min = String(c.min);
      input.max = String(c.max);
      input.step = String(c.step);
      input.value = String(c.value);
      input.addEventListener("input", () => {
        state.coefs[c.key] = parseFloat(input.value);
        val.textContent = input.value;
        render();
        saveState();
      });
      wrap.appendChild(row); wrap.appendChild(input);
      coefControls.appendChild(wrap);
    }
  }

  // ===== Animation =====
  function play() {
    if (state.playing) return;
    state.playing = true;
    if (toggleBtn) {
      toggleBtn.textContent = state.direction > 0 ? "⏸ 인수분해 진행…" : "⏸ 전개 진행…";
      toggleBtn.classList.toggle("expanding", state.direction < 0);
    }

    const start = performance.now();
    const fromT = state.step;
    const toT = state.direction > 0 ? 3 : 0;
    const duration = Math.abs(toT - fromT) * 700 + 200;

    const loop = (now) => {
      if (!state.playing) return;
      const k = Math.min(1, (now - start) / duration);
      state.step = lerp(fromT, toT, k);
      if (stepSlider) stepSlider.value = String(state.step);
      render();
      if (k < 1) {
        state.rafId = requestAnimationFrame(loop);
      } else {
        state.playing = false;
        state.direction = -state.direction;
        if (toggleBtn) {
          toggleBtn.textContent = state.direction > 0 ? "▶ 인수분해 재생" : "▶ 전개 재생";
          toggleBtn.classList.toggle("expanding", state.direction < 0);
        }
        saveState();
      }
    };
    state.rafId = requestAnimationFrame(loop);
  }
  function stopPlay() {
    state.playing = false;
    cancelAnimationFrame(state.rafId);
    if (toggleBtn) {
      toggleBtn.textContent = state.direction > 0 ? "▶ 인수분해 재생" : "▶ 전개 재생";
      toggleBtn.classList.toggle("expanding", state.direction < 0);
    }
  }

  // ===== Events =====
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const idx = parseInt(tab.dataset.pattern, 10);
      setPattern(idx);
    });
  });

  function setPattern(idx) {
    state.pattern = idx;
    tabs.forEach((tb, i) => tb.classList.toggle("active", i === idx));
    buildCoefControls();
    state.step = 1.5;
    state.direction = 1;
    if (stepSlider) stepSlider.value = "1.5";
    stopPlay();
    render();
    saveState();
  }

  if (stepSlider) {
    stepSlider.addEventListener("input", () => {
      state.step = parseFloat(stepSlider.value);
      stopPlay();
      render();
      saveState();
    });
  }
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      if (state.playing) { stopPlay(); return; }
      if (state.step >= 2.99) state.direction = -1;
      else if (state.step <= 0.01) state.direction = 1;
      play();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      const p = PATTERNS[state.pattern];
      state.coefs = Object.assign({}, p.initial);
      state.step = 0;
      state.direction = 1;
      if (stepSlider) stepSlider.value = "0";
      buildCoefControls();
      stopPlay();
      render();
      saveState();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
    if (e.key >= "1" && e.key <= "4") {
      setPattern(parseInt(e.key, 10) - 1);
      e.preventDefault();
    } else if (e.key === " ") {
      e.preventDefault();
      if (state.playing) stopPlay();
      else {
        if (state.step >= 2.99) state.direction = -1;
        else if (state.step <= 0.01) state.direction = 1;
        play();
      }
    } else if (e.key === "ArrowLeft") {
      state.step = Math.max(0, state.step - 0.25);
      if (stepSlider) stepSlider.value = String(state.step);
      stopPlay();
      render();
      saveState();
    } else if (e.key === "ArrowRight") {
      state.step = Math.min(3, state.step + 0.25);
      if (stepSlider) stepSlider.value = String(state.step);
      stopPlay();
      render();
      saveState();
    }
  });

  // Resize
  window.addEventListener("resize", render);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => render());
    ro.observe(canvas);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
  }

  // ===== Persistence (옵셔널 SDK) =====
  async function saveState() {
    try {
      const tame = window.tame || {};
      if (!tame.storage || typeof tame.storage.set !== "function") return;
      await tame.storage.set("state", {
        pattern: state.pattern, coefs: state.coefs,
        step: state.step, direction: state.direction,
      });
    } catch (_) {}
  }
  async function loadState() {
    try {
      const tame = window.tame || {};
      if (!tame.storage || typeof tame.storage.get !== "function") {
        buildCoefControls();
        return;
      }
      const s = await tame.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.pattern === "number" && PATTERNS[s.pattern]) {
          state.pattern = s.pattern;
          tabs.forEach((tb, i) => tb.classList.toggle("active", i === s.pattern));
        }
        buildCoefControls();
        if (s.coefs && typeof s.coefs === "object") {
          const p = PATTERNS[state.pattern];
          for (const c of p.coefs) {
            if (typeof s.coefs[c.key] === "number") state.coefs[c.key] = s.coefs[c.key];
          }
          const inputs = coefControls.querySelectorAll("input[type=range]");
          const valEls = coefControls.querySelectorAll(".val");
          p.coefs.forEach((c, i) => {
            if (inputs[i]) inputs[i].value = String(state.coefs[c.key]);
            if (valEls[i]) valEls[i].textContent = String(state.coefs[c.key]);
          });
        }
        if (typeof s.step === "number") {
          state.step = s.step;
          if (stepSlider) stepSlider.value = String(s.step);
        }
        if (typeof s.direction === "number") state.direction = s.direction;
      } else {
        buildCoefControls();
      }
    } catch (_) {
      buildCoefControls();
    }
  }

  // ===== Boot =====
  function start() {
    buildCoefControls();
    render();
    // 보장: 다음 frame에서도 한 번 더 (fontload/layout 변동)
    requestAnimationFrame(() => render());
    setTimeout(render, 100);
  }

  try {
    const tame = window.tame || {};
    if (tame.events && typeof tame.events.on === "function") {
      tame.events.on("activate", async () => {
        if (tame.log && tame.app) {
          try { tame.log.info("activated", { id: tame.app.id }); } catch (_) {}
        }
        await loadState();
        render();
      });
    }
  } catch (_) {}
  start();
})();
