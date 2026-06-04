// 정비례·반비례 직사각형 - 두 모델 동시 비교
(function () {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const xSlider = document.getElementById("x");
  const kSlider = document.getElementById("k");
  const xVal = document.getElementById("xVal");
  const kVal = document.getElementById("kVal");
  const formulaEl = document.getElementById("formula");
  const resultBox = document.getElementById("resultBox");
  const scenarioBox = document.getElementById("scenarioBox");
  const showGraph = document.getElementById("showGraph");
  const showAreaFill = document.getElementById("showAreaFill");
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
    green: "#0E9F6E",
    fillProp: "rgba(201,48,44,0.18)",
    fillInv: "rgba(14,159,110,0.18)",
  };

  const SCENARIOS = [
    { label: "속력×시간=거리 (정비례 강조: 속력 일정 → 시간이 늘면 거리도 늘어)", x: 2, k: 6 },
    { label: "정해진 케이크를 n명이 나눠먹기 (반비례 강조: n 늘면 1인분 줄어)", x: 4, k: 12 },
    { label: "걸린 시간×속력=거리 (반비례 강조: 거리 고정, 속력 늘면 시간 줄어)", x: 3, k: 18 },
    { label: "옷감 길이×가격(/m)=총가격 (정비례)", x: 5, k: 4 },
  ];
  let scenarioIdx = 0;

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

  // 인라인 $...$ 수식을 KaTeX로 변환 (auto-render 간이 구현)
  function renderInline(target, html) {
    target.innerHTML = html;
    function replaceTeX() {
      if (typeof katex === "undefined") {
        requestAnimationFrame(replaceTeX);
        return;
      }
      // 텍스트 노드 순회하며 $...$ 패턴 KaTeX 변환
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
      const toReplace = [];
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && n.nodeValue.includes("$")) toReplace.push(n);
      }
      for (const node of toReplace) {
        const txt = node.nodeValue;
        const parts = txt.split(/\$([^$]+)\$/);
        if (parts.length === 1) continue;
        const frag = document.createDocumentFragment();
        for (let i = 0; i < parts.length; i++) {
          if (i % 2 === 0) {
            if (parts[i]) frag.appendChild(document.createTextNode(parts[i]));
          } else {
            const span = document.createElement("span");
            try {
              katex.render(parts[i], span, { throwOnError: false, strict: "ignore" });
            } catch (e) {
              span.textContent = parts[i];
            }
            frag.appendChild(span);
          }
        }
        node.parentNode.replaceChild(frag, node);
      }
    }
    replaceTeX();
  }

  // 좌측 패널: 정비례 y=kx, 직사각형(가로 x, 세로 kx). 면적 = kx²
  // 우측 패널: 반비례 y=k/x, 직사각형(가로 x, 세로 k/x). 면적 = k (일정)
  function drawPanel(area, mode, x, k) {
    const { x: ax, y: ay, w, h } = area;
    // 배경
    const g = ctx.createLinearGradient(ax, ay, ax + w, ay + h);
    if (mode === "prop") {
      g.addColorStop(0, "#FEF7F4"); g.addColorStop(0.5, "#FBF1ED"); g.addColorStop(1, "#F8E9E2");
    } else {
      g.addColorStop(0, "#F0FAF5"); g.addColorStop(0.5, "#E8F5EE"); g.addColorStop(1, "#DEF0E5");
    }
    ctx.fillStyle = g;
    ctx.fillRect(ax, ay, w, h);
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(ax + 0.5, ay + 0.5, w - 1, h - 1);

    // 헤더
    ctx.fillStyle = mode === "prop" ? COLOR.accent : COLOR.green;
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(mode === "prop" ? "정비례  y = kx" : "반비례  y = k/x", ax + 12, ay + 10);

    // distinct 보장 점
    const dotColors = [COLOR.accent, COLOR.primary, COLOR.green, "#B45309", COLOR.muted];
    for (let i = 0; i < dotColors.length; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.fillRect(ax + 12 + i * 8, ay + 30, 4, 4);
    }

    // 좌표계: x ∈ [0, 12], y ∈ [0, ymax]
    const xmax = 12;
    let ymax;
    if (mode === "prop") {
      ymax = Math.max(20, k * 12 * 0.4); // 12에서의 값이 너무 크면 잘리니 적당히
      ymax = Math.max(20, k * 11);
    } else {
      // 반비례: 현재 x에서의 y = k/x 가 시야창 안에 들어오도록 ymax 동적 재조정
      const yAtCurrent = (x > 0.05) ? k / x : k * 20;
      ymax = Math.max(20, k * 2.2, yAtCurrent * 1.25);
    }
    const padL = 38, padR = 16, padT = 40, padB = 32;
    const px0 = ax + padL, py0 = ay + h - padB;
    const px1 = ax + w - padR, py1 = ay + padT;
    const xToPx = (xv) => px0 + (xv / xmax) * (px1 - px0);
    const yToPx = (yv) => py0 - (yv / ymax) * (py0 - py1);

    // 격자
    ctx.strokeStyle = "rgba(100,116,139,0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= xmax; i++) {
      ctx.moveTo(xToPx(i), py1); ctx.lineTo(xToPx(i), py0);
    }
    const ystep = Math.max(1, Math.round(ymax / 8));
    for (let i = ystep; i <= ymax; i += ystep) {
      ctx.moveTo(px0, yToPx(i)); ctx.lineTo(px1, yToPx(i));
    }
    ctx.stroke();

    // 축
    ctx.strokeStyle = COLOR.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px0, py0); ctx.lineTo(px1, py0);
    ctx.moveTo(px0, py0); ctx.lineTo(px0, py1);
    ctx.stroke();

    // 축 라벨
    ctx.fillStyle = COLOR.muted;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let i = 2; i <= xmax; i += 2) ctx.fillText(String(i), xToPx(i), py0 + 4);
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let i = ystep; i <= ymax; i += ystep) ctx.fillText(String(i), px0 - 4, yToPx(i));

    ctx.fillStyle = COLOR.muted;
    ctx.font = "12px Pretendard, sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("x", px1 - 12, py0 + 6);
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("y", px0 - 30, py1 - 4);

    // 그래프
    if (showGraph.checked) {
      ctx.strokeStyle = mode === "prop" ? COLOR.accent : COLOR.green;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      let first = true;
      for (let pxs = 0; pxs <= (px1 - px0); pxs++) {
        const xv = (pxs / (px1 - px0)) * xmax;
        let yv;
        if (mode === "prop") yv = k * xv;
        else yv = xv > 0.05 ? k / xv : ymax * 2;
        if (yv > ymax) { first = true; continue; }
        const py = yToPx(yv);
        if (first) { ctx.moveTo(px0 + pxs, py); first = false; }
        else ctx.lineTo(px0 + pxs, py);
      }
      ctx.stroke();
    }

    // 직사각형 (원점에서 (x, y)까지)
    let yv;
    if (mode === "prop") yv = k * x;
    else yv = x > 0.0001 ? k / x : NaN;

    if (Number.isFinite(yv) && yv <= ymax + 0.001) {
      const rx = px0;
      const ry = yToPx(yv);
      const rw = xToPx(x) - px0;
      const rh = py0 - ry;
      if (showAreaFill.checked) {
        ctx.fillStyle = mode === "prop" ? COLOR.fillProp : COLOR.fillInv;
        ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.strokeStyle = mode === "prop" ? COLOR.accent : COLOR.green;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(0, rw - 1), Math.max(0, rh - 1));

      // 가로/세로 라벨
      ctx.fillStyle = mode === "prop" ? COLOR.accent : COLOR.green;
      ctx.font = "bold 12px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(`x=${fmt(x)}`, rx + rw / 2, py0 + 16);
      ctx.save();
      ctx.translate(px0 - 22, ry + rh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`y=${fmt(yv)}`, 0, 0);
      ctx.restore();

      // 점 (x,y)
      ctx.beginPath();
      ctx.arc(rx + rw, ry, 6, 0, Math.PI * 2);
      ctx.fillStyle = mode === "prop" ? COLOR.accent : COLOR.green;
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.stroke();

      // 면적 표시
      const area = mode === "prop" ? x * yv : x * yv;
      ctx.fillStyle = COLOR.ink;
      ctx.font = "bold 13px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const areaText = mode === "prop"
        ? `면적 = x·y = ${fmt(area)}`
        : `면적 = x·y = k = ${fmt(area)}`;
      if (rw > 80 && rh > 30) {
        ctx.fillText(areaText, rx + rw / 2, ry + rh / 2);
      }
    }
  }

  function render() {
    fitCanvas();
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    if (w < 4 || h < 4) return;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(0.5, "#FBFCFE");
    grad.addColorStop(1, "#F4F8F5");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const x = parseFloat(xSlider.value);
    const k = parseFloat(kSlider.value);

    const halfW = (w - 36) / 2;
    drawPanel({ x: 12, y: 12, w: halfW, h: h - 24 }, "prop", x, k);
    drawPanel({ x: 12 + halfW + 12, y: 12, w: halfW, h: h - 24 }, "inv", x, k);

    xVal.textContent = fmt(x);
    kVal.textContent = fmt(k);

    const yProp = k * x;
    const yInv = x > 0 ? k / x : NaN;
    renderInline(formulaEl,
      `정비례 $y =$ <span class="red">$${fmt(k)} \\cdot ${fmt(x)} = ${fmt(yProp)}$</span> ` +
      `<span class="gray">|</span> 반비례 $y =$ <span class="green">$\\frac{${fmt(k)}}{${fmt(x)}} = ${fmt(yInv)}$</span>`);

    renderInline(resultBox,
      `$x =$ <strong>${fmt(x)}</strong> · $k =$ <strong>${fmt(k)}</strong><br/>` +
      `정비례: $y = kx =$ <strong class="res">${fmt(yProp)}</strong>, 면적 $x \\cdot y =$ <strong>${fmt(x * yProp)}</strong> (변동)<br/>` +
      `반비례: $y = \\frac{k}{x} =$ <strong class="green">${fmt(yInv)}</strong>, 면적 $x \\cdot y =$ <strong class="green">${fmt(k)}</strong> (일정)`);
  }

  xSlider.addEventListener("input", render);
  kSlider.addEventListener("input", render);
  showGraph.addEventListener("input", render);
  showAreaFill.addEventListener("input", render);

  cycleBtn.addEventListener("click", () => {
    scenarioIdx = (scenarioIdx + 1) % SCENARIOS.length;
    const s = SCENARIOS[scenarioIdx];
    xSlider.value = s.x; kSlider.value = s.k;
    scenarioBox.innerHTML = `시나리오: <strong>${s.label}</strong>`;
    render();
  });

  resetBtn.addEventListener("click", () => {
    xSlider.value = 2; kSlider.value = 6;
    showGraph.checked = true; showAreaFill.checked = true;
    scenarioIdx = 0;
    scenarioBox.innerHTML = `시나리오: <strong>${SCENARIOS[0].label}</strong>`;
    render();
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
