// 제곱근과 정사각형 - 면적 보존 변환 시각화
(function () {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const aSlider = document.getElementById("a");
  const bSlider = document.getElementById("b");
  const aVal = document.getElementById("aVal");
  const bVal = document.getElementById("bVal");
  const formulaEl = document.getElementById("formula");
  const resultBox = document.getElementById("resultBox");
  const modeRow = document.getElementById("modeRow");
  const resetBtn = document.getElementById("reset");
  const cycleBtn = document.getElementById("cycle");

  const COLOR = {
    bg: "#FFFFFF",
    ink: "#0F172A",
    muted: "#64748B",
    accent: "#C9302C",
    primary: "#1F3A5F",
    grid: "#E2E8F0",
    axis: "#475569",
    fillA: "rgba(31,58,95,0.18)",
    fillB: "rgba(201,48,44,0.18)",
    fillSum: "rgba(14,159,110,0.18)",
  };

  let mode = "basic"; // basic | mul | add
  const SCENARIOS = [
    { a: 9, b: 4, mode: "basic" },
    { a: 9, b: 4, mode: "mul" },
    { a: 9, b: 16, mode: "add" },
    { a: 2, b: 8, mode: "mul" },
    { a: 25, b: 12, mode: "add" },
  ];
  let scenarioIdx = 0;

  function setMode(newMode) {
    mode = newMode;
    Array.from(modeRow.querySelectorAll(".mode-btn")).forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
    render();
  }

  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fmt(n, d) {
    const x = parseFloat(n.toFixed(d ?? 2));
    return Number.isInteger(x) ? String(x) : x.toFixed(d ?? 2).replace(/\.?0+$/, (m) => m.includes(".") ? "" : m);
  }

  // 캔버스 좌표 → 면적 단위 변환 (1 면적 단위 = 1 px²?). 우리는 픽셀 스케일을 면적이 잘 맞도록 결정.
  // sideLengthPx = sqrt(area_unit) * pxPerUnit
  function pxScale(maxSidePx, maxSqrtVal) {
    // 한 변 max √50 ≈ 7.07이 maxSidePx에 매핑되도록
    return maxSidePx / maxSqrtVal;
  }

  function drawAxisLabel(text, x, y, color) {
    ctx.fillStyle = color || COLOR.muted;
    ctx.font = "12px D2Coding, monospace";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(text, x, y);
  }

  function drawSquare(cx, cy, side, fillStyle, strokeStyle, label, lblColor) {
    const x = cx - side / 2, y = cy - side / 2;
    ctx.fillStyle = fillStyle;
    ctx.fillRect(x, y, side, side);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 0.5, y + 0.5, side - 1, side - 1);
    if (label) {
      ctx.fillStyle = lblColor || strokeStyle;
      ctx.font = "bold 13px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, cx, cy);
    }
  }

  function drawSideLabel(x1, y1, x2, y2, text, color) {
    ctx.strokeStyle = color || COLOR.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = color || COLOR.muted;
    ctx.font = "12px D2Coding, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, (x1 + x2) / 2, (y1 + y2) / 2);
  }

  function render() {
    fitCanvas();
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    if (w < 4 || h < 4) return;

    // 배경 그라데이션 (distinct 보장)
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(0.5, "#FBFCFE");
    grad.addColorStop(1, "#F4F8F5");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 색 도트 (distinct 보장)
    const dotColors = [COLOR.accent, COLOR.primary, "#0E9F6E", "#B45309", COLOR.muted];
    for (let i = 0; i < dotColors.length; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.fillRect(12 + i * 8, 8, 4, 4);
    }

    const a = parseFloat(aSlider.value);
    const b = parseFloat(bSlider.value);
    const sa = Math.sqrt(a), sb = Math.sqrt(b);

    // 픽셀 스케일: 가능한 큰 변(√50≈7.07)이 화면 절반에 들어가도록
    const maxSqrt = Math.sqrt(50);
    const usableW = w - 80, usableH = h - 80;
    const maxSide = Math.min(usableW * 0.42, usableH * 0.85);
    const scale = maxSide / maxSqrt;

    aVal.textContent = fmt(a);
    bVal.textContent = fmt(b);

    // 헤더
    ctx.fillStyle = COLOR.primary;
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "top";

    if (mode === "basic") {
      // 한 정사각형. 격자 1×1 단위로 면적 a 표시
      const side = sa * scale;
      const cx = w / 2, cy = h / 2;
      const x0 = cx - side / 2, y0 = cy - side / 2;

      // 격자
      ctx.strokeStyle = COLOR.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const unit = scale; // 한 칸 = 한 변 1
      const cols = Math.floor(side / unit);
      for (let i = 1; i <= cols; i++) {
        ctx.moveTo(x0 + i * unit, y0); ctx.lineTo(x0 + i * unit, y0 + side);
        ctx.moveTo(x0, y0 + i * unit); ctx.lineTo(x0 + side, y0 + i * unit);
      }
      ctx.stroke();

      // 면적 채움
      ctx.fillStyle = COLOR.fillA;
      ctx.fillRect(x0, y0, side, side);
      ctx.strokeStyle = COLOR.primary;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, side - 1, side - 1);

      // 면적 라벨
      ctx.fillStyle = COLOR.primary;
      ctx.font = `bold ${Math.floor(side * 0.1)}px Pretendard, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`넓이 = ${fmt(a)}`, cx, cy);

      // 변 라벨
      ctx.fillStyle = COLOR.accent;
      ctx.font = "bold 14px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`한 변 = √${fmt(a)} ≈ ${fmt(sa)}`, cx, y0 + side + 24);

      // 윗변에 변 길이 보조선
      ctx.strokeStyle = COLOR.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 18); ctx.lineTo(x0 + side, y0 - 18);
      // tick
      ctx.moveTo(x0, y0 - 14); ctx.lineTo(x0, y0 - 22);
      ctx.moveTo(x0 + side, y0 - 14); ctx.lineTo(x0 + side, y0 - 22);
      ctx.stroke();
      ctx.fillStyle = COLOR.accent;
      ctx.font = "12px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText(`√${fmt(a)}`, cx, y0 - 22);

      formulaEl.innerHTML = `넓이 <span class="red">${fmt(a)}</span> 의 정사각형 → 한 변 $= \\sqrt{${fmt(a)}} \\approx$ <span class="red">${fmt(sa)}</span>`;
      resultBox.innerHTML =
        `$a =$ <strong>${fmt(a)}</strong> · $\\sqrt{a} =$ <strong class="res">${fmt(sa)}</strong><br/>` +
        `<span style="font-size:12px;">변 길이$^2$($=${fmt(sa*sa)}$) 가 다시 $a$와 같음을 확인.</span>`;
      ctx.fillStyle = COLOR.primary;
      ctx.font = "13px Pretendard, sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("기본 모델: 면적 a → 변 √a", 24, 16);
    } else if (mode === "mul") {
      // 좌: a×b 직사각형(면적 ab), 우: 한 변 √(ab) 정사각형
      const ab = a * b;
      const sab = Math.sqrt(ab);
      // 직사각형 픽셀
      // 면적 보존: 직사각형(가로 a, 세로 b)와 한 변 √(ab) 정사각형은 같은 면적 ab.
      // 단위 면적 기준 px²: 직사각형(a·sP, b·sP), 정사각형(√(ab)·sP) 모두 면적 ab·sP² 일치.
      // a, b 최대 50이라 가로 a·sP가 화면 가로의 ~18% 안에 들어가도록 sP를 정함.
      const sP = Math.min(usableW * 0.18, usableH * 0.85) / 50;

      const rectPxW = a * sP;
      const rectPxH = b * sP;
      const sqPx = sab * sP;

      // 좌측 직사각형 (가로 a, 세로 b)
      const lcx = w * 0.27, lcy = h / 2;
      ctx.fillStyle = COLOR.fillA;
      ctx.fillRect(lcx - rectPxW / 2, lcy - rectPxH / 2, rectPxW, rectPxH);
      ctx.strokeStyle = COLOR.primary;
      ctx.lineWidth = 2;
      ctx.strokeRect(lcx - rectPxW / 2 + 0.5, lcy - rectPxH / 2 + 0.5, rectPxW - 1, rectPxH - 1);
      // 격자
      ctx.strokeStyle = "rgba(31,58,95,0.15)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gx = Math.floor(rectPxW / sP);
      const gy = Math.floor(rectPxH / sP);
      const ox = lcx - rectPxW / 2, oy = lcy - rectPxH / 2;
      for (let i = 1; i < gx; i++) { ctx.moveTo(ox + i * sP, oy); ctx.lineTo(ox + i * sP, oy + rectPxH); }
      for (let j = 1; j < gy; j++) { ctx.moveTo(ox, oy + j * sP); ctx.lineTo(ox + rectPxW, oy + j * sP); }
      ctx.stroke();

      ctx.fillStyle = COLOR.primary;
      ctx.font = "bold 14px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`a × b = ${fmt(a)}·${fmt(b)} = ${fmt(a*b)}`, lcx, lcy);
      ctx.fillStyle = COLOR.accent;
      ctx.font = "12px D2Coding, monospace";
      ctx.fillText(`가로 ${fmt(a)}`, lcx, lcy + rectPxH / 2 + 16);
      ctx.save();
      ctx.translate(lcx - rectPxW / 2 - 14, lcy);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`세로 ${fmt(b)}`, 0, 0);
      ctx.restore();

      // 화살표
      ctx.strokeStyle = COLOR.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lcx + Math.max(rectPxW, rectPxH) / 2 + 20, lcy);
      ctx.lineTo(w * 0.55, lcy);
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.beginPath();
      ctx.moveTo(w * 0.55, lcy);
      ctx.lineTo(w * 0.55 - 10, lcy - 6);
      ctx.lineTo(w * 0.55 - 10, lcy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLOR.muted;
      ctx.font = "12px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText("같은 면적", (lcx + w * 0.55) / 2 + 10, lcy - 8);

      // 우측 정사각형 √(ab)
      const rcx = w * 0.78, rcy = h / 2;
      ctx.fillStyle = COLOR.fillB;
      ctx.fillRect(rcx - sqPx / 2, rcy - sqPx / 2, sqPx, sqPx);
      ctx.strokeStyle = COLOR.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(rcx - sqPx / 2 + 0.5, rcy - sqPx / 2 + 0.5, sqPx - 1, sqPx - 1);
      ctx.fillStyle = COLOR.accent;
      ctx.font = "bold 14px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`넓이 = ${fmt(a*b)}`, rcx, rcy);
      ctx.font = "13px D2Coding, monospace";
      ctx.fillText(`한 변 = √(ab) = ${fmt(sab)}`, rcx, rcy + sqPx / 2 + 18);

      // 보조선
      ctx.strokeStyle = COLOR.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rcx - sqPx / 2, rcy - sqPx / 2 - 12);
      ctx.lineTo(rcx + sqPx / 2, rcy - sqPx / 2 - 12);
      ctx.stroke();

      formulaEl.innerHTML = `$\\sqrt{${fmt(a)}} \\cdot \\sqrt{${fmt(b)}} = \\sqrt{${fmt(a)}\\cdot${fmt(b)}} = \\sqrt{${fmt(a*b)}} \\approx$ <span class="red">${fmt(sab)}</span>`;
      resultBox.innerHTML =
        `$\\sqrt{a} \\cdot \\sqrt{b} =$ <strong class="res">${fmt(sa * sb)}</strong><br/>` +
        `$\\sqrt{ab} =$ <strong class="res">${fmt(sab)}</strong><br/>` +
        `<span style="font-size:12px;">두 값이 일치 → 면적이 같으니 한 변도 같음.</span>`;
      ctx.fillStyle = COLOR.primary;
      ctx.font = "13px Pretendard, sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("곱하기 모델: a×b 직사각형 ⇄ √(ab) 정사각형", 24, 16);
    } else if (mode === "add") {
      // √a + √b vs √(a+b)
      const sumS = sa + sb;
      const sAplusB = Math.sqrt(a + b);
      const sUnit = Math.min(usableW * 0.42, usableH * 0.42) / Math.sqrt(50);

      // 좌: 두 정사각형 나란히 (한 변 √a, √b)
      const sideA = sa * sUnit, sideB = sb * sUnit;
      const lcx = w * 0.27;
      const lcyA = h * 0.32, lcyB = h * 0.68;

      ctx.fillStyle = COLOR.fillA;
      ctx.fillRect(lcx - sideA / 2, lcyA - sideA / 2, sideA, sideA);
      ctx.strokeStyle = COLOR.primary; ctx.lineWidth = 2;
      ctx.strokeRect(lcx - sideA / 2 + 0.5, lcyA - sideA / 2 + 0.5, sideA - 1, sideA - 1);
      ctx.fillStyle = COLOR.primary;
      ctx.font = "12px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`넓이 ${fmt(a)}, 변 √${fmt(a)}=${fmt(sa)}`, lcx, lcyA);

      ctx.fillStyle = COLOR.fillB;
      ctx.fillRect(lcx - sideB / 2, lcyB - sideB / 2, sideB, sideB);
      ctx.strokeStyle = COLOR.accent; ctx.lineWidth = 2;
      ctx.strokeRect(lcx - sideB / 2 + 0.5, lcyB - sideB / 2 + 0.5, sideB - 1, sideB - 1);
      ctx.fillStyle = COLOR.accent;
      ctx.fillText(`넓이 ${fmt(b)}, 변 √${fmt(b)}=${fmt(sb)}`, lcx, lcyB);

      // 좌측 합 표시 (변의 합)
      ctx.fillStyle = COLOR.muted;
      ctx.font = "13px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(`두 변의 합: √a+√b = ${fmt(sumS)}`, lcx, h - 60);

      // 우측: 한 변 √(a+b)인 정사각형 + 비교 길이
      const sideSum = sAplusB * sUnit;
      const rcx = w * 0.72, rcy = h / 2;
      ctx.fillStyle = COLOR.fillSum;
      ctx.fillRect(rcx - sideSum / 2, rcy - sideSum / 2, sideSum, sideSum);
      ctx.strokeStyle = "#0E9F6E"; ctx.lineWidth = 2;
      ctx.strokeRect(rcx - sideSum / 2 + 0.5, rcy - sideSum / 2 + 0.5, sideSum - 1, sideSum - 1);
      ctx.fillStyle = "#0E9F6E";
      ctx.font = "bold 13px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`넓이 ${fmt(a+b)}, 변 √${fmt(a+b)}=${fmt(sAplusB)}`, rcx, rcy);

      // 변 길이 비교 막대 — 두 막대 끝 차이를 시각적으로 강조
      const barY = h - 28;
      const xL = w * 0.46, xR = w * 0.96;
      const span = xR - xL;
      // 상한을 max × 1.3으로 늘려 둘 사이 격차가 잘 보이도록
      const maxV = Math.max(sumS, sAplusB) * 1.3;
      const sumEnd = xL + (sumS / maxV) * span;
      const sqrtEnd = xL + (sAplusB / maxV) * span;
      // sum bar
      ctx.strokeStyle = COLOR.accent; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(xL, barY - 8); ctx.lineTo(sumEnd, barY - 8);
      ctx.stroke();
      ctx.fillStyle = COLOR.accent;
      ctx.font = "11px D2Coding, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      ctx.fillText(`√a+√b=${fmt(sumS)}`, xL, barY - 12);
      // sqrt(a+b) bar
      ctx.strokeStyle = "#0E9F6E"; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(xL, barY + 8); ctx.lineTo(sqrtEnd, barY + 8);
      ctx.stroke();
      ctx.fillStyle = "#0E9F6E";
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText(`√(a+b)=${fmt(sAplusB)}`, xL, barY + 12);

      // 차이 강조 화살표 — 짧은 막대 끝부터 긴 막대 끝까지 양방향 화살표 + 차이값
      const diff = Math.abs(sumS - sAplusB);
      if (diff > 0.01) {
        const shortEnd = Math.min(sumEnd, sqrtEnd);
        const longEnd = Math.max(sumEnd, sqrtEnd);
        const ay = barY;
        ctx.strokeStyle = "#1F3A5F";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(shortEnd, ay - 18);
        ctx.lineTo(longEnd, ay - 18);
        ctx.stroke();
        // arrows
        const ah = 5;
        ctx.beginPath();
        ctx.moveTo(shortEnd, ay - 18);
        ctx.lineTo(shortEnd + ah, ay - 18 - ah);
        ctx.lineTo(shortEnd + ah, ay - 18 + ah);
        ctx.closePath();
        ctx.fillStyle = "#1F3A5F"; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(longEnd, ay - 18);
        ctx.lineTo(longEnd - ah, ay - 18 - ah);
        ctx.lineTo(longEnd - ah, ay - 18 + ah);
        ctx.closePath();
        ctx.fill();
        ctx.font = "bold 11px D2Coding, monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText(`차이 ${fmt(diff)}`, (shortEnd + longEnd) / 2, ay - 22);
      }

      formulaEl.innerHTML = `$\\sqrt{${fmt(a)}} + \\sqrt{${fmt(b)}} =$ <span class="red">${fmt(sumS)}</span> $\\ne \\sqrt{${fmt(a+b)}} =$ <span class="red">${fmt(sAplusB)}</span>`;
      resultBox.innerHTML =
        `$\\sqrt{a}+\\sqrt{b} =$ <strong class="res">${fmt(sumS)}</strong><br/>` +
        `$\\sqrt{a+b} =$ <strong class="res">${fmt(sAplusB)}</strong><br/>` +
        `<span style="font-size:12px;">두 값이 다름 → 근호는 더할 때 안에 합쳐지지 않음.</span>`;
      ctx.fillStyle = COLOR.primary;
      ctx.font = "13px Pretendard, sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("덧셈 비교: √a+√b ≠ √(a+b)", 24, 16);
    }

    // KaTeX 재렌더 — formulaEl, resultBox에 $...$ 마커가 있으므로
    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(formulaEl, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
        window.renderMathInElement(resultBox, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false });
      } catch (_) {}
    }
  }

  aSlider.addEventListener("input", render);
  bSlider.addEventListener("input", render);
  Array.from(modeRow.querySelectorAll(".mode-btn")).forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });
  resetBtn.addEventListener("click", () => {
    aSlider.value = 9; bSlider.value = 4;
    setMode("basic");
  });
  cycleBtn.addEventListener("click", () => {
    scenarioIdx = (scenarioIdx + 1) % SCENARIOS.length;
    const s = SCENARIOS[scenarioIdx];
    aSlider.value = s.a; bSlider.value = s.b;
    setMode(s.mode);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") resetBtn.click();
    if (e.key === " ") { e.preventDefault(); cycleBtn.click(); }
  });

  window.addEventListener("resize", render);
  if (window.ResizeObserver) {
    new ResizeObserver(() => render()).observe(canvas);
  }
  try {
    if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
      window.tame.events.on("activate", () => render());
    }
  } catch (e) { /* env */ }

  requestAnimationFrame(() => requestAnimationFrame(render));
})();
