// 정수 사칙 - 타일 모델 + 수직선 화살표
(function () {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const aSlider = document.getElementById("a");
  const bSlider = document.getElementById("b");
  const aVal = document.getElementById("aVal");
  const bVal = document.getElementById("bVal");
  const formulaEl = document.getElementById("formula");
  const resultBox = document.getElementById("resultBox");
  const opRow = document.getElementById("opRow");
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
    panelTop: "#FEF7F4",
    panelBot: "#F4F7FE",
  };

  let op = "*"; // +, -, *, /
  const SCENARIOS = [
    { a: -3, b: -2, op: "*" },
    { a: 5, b: -3, op: "+" },
    { a: -4, b: 3, op: "-" },
    { a: 6, b: -2, op: "/" },
    { a: 7, b: 4, op: "+" },
  ];
  let scenarioIdx = 0;

  function setOp(newOp) {
    op = newOp;
    Array.from(opRow.querySelectorAll(".op-btn")).forEach((b) => {
      b.classList.toggle("active", b.dataset.op === op);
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

  function compute(a, b, op) {
    if (op === "+") return a + b;
    if (op === "-") return a - b;
    if (op === "*") return a * b;
    if (op === "/") {
      if (b === 0) return NaN;
      return a / b;
    }
    return NaN;
  }

  function opSym(op) {
    return { "+": "+", "-": "−", "*": "×", "/": "÷" }[op] || op;
  }

  function fmtSigned(n) {
    if (Number.isNaN(n)) return "정의 안됨";
    if (n > 0) return `+${n}`;
    if (n < 0) return `−${Math.abs(n)}`;
    return "0";
  }
  function fmtSignedSpan(n) {
    if (Number.isNaN(n)) return "정의 안됨";
    const cls = n < 0 ? "red" : "";
    if (n === 0) return "0";
    return `<span class="${cls}">${fmtSigned(n)}</span>`;
  }
  function fmtFloat(n) {
    if (Number.isNaN(n) || !Number.isFinite(n)) return "정의 안됨";
    if (Number.isInteger(n)) return fmtSigned(n);
    const s = n.toFixed(2).replace(/\.?0+$/, "");
    return n > 0 ? `+${s}` : `−${Math.abs(parseFloat(s))}`;
  }

  // ----- 타일 영역(상단) -----
  function drawTiles(area, a, b, op) {
    // area = {x,y,w,h}
    const { x, y, w, h } = area;
    const g1 = ctx.createLinearGradient(x, y, x + w, y + h);
    g1.addColorStop(0, "#FEF7F4");
    g1.addColorStop(0.5, "#FBF3F0");
    g1.addColorStop(1, "#FAEFEA");
    ctx.fillStyle = g1;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // 좌상단 점 표식 (색상 다양화 — distinct 보장용)
    const dotColors = [COLOR.accent, COLOR.primary, COLOR.muted, "#0E9F6E", "#B45309"];
    for (let i = 0; i < dotColors.length; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.fillRect(x + 12 + i * 8, y + 6, 4, 4);
    }

    ctx.fillStyle = COLOR.primary;
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("타일 모델", x + 12, y + 10);

    // 타일들 생성
    let tiles = [];
    let result;
    let explain = "";

    if (op === "+" || op === "-") {
      // a + (b 또는 -b) 만큼 타일을 놓고 짝짓기
      const effB = op === "+" ? b : -b;
      for (let i = 0; i < Math.abs(a); i++) tiles.push({ sign: a >= 0 ? +1 : -1, src: "a" });
      for (let i = 0; i < Math.abs(effB); i++) tiles.push({ sign: effB >= 0 ? +1 : -1, src: "b" });
      result = a + effB;
      explain = op === "+"
        ? "양수·음수 타일을 모은 뒤, +1과 −1을 짝지어 0으로 소멸."
        : "−b는 b의 반대 부호 타일. 그 후 +1·−1 짝짓기로 소멸.";
    } else if (op === "*") {
      // a × b: |a|개의 그룹, 각 그룹 b개의 타일. b가 음수면 그룹 내용을 반대로.
      const sign = (a >= 0 ? 1 : -1) * (b >= 0 ? 1 : -1);
      const total = Math.abs(a) * Math.abs(b);
      for (let i = 0; i < total; i++) tiles.push({ sign, src: i < total / 2 ? "a" : "b" });
      result = a * b;
      explain = "|a|×|b|개의 타일. 부호는 (a부호)×(b부호) 규칙으로 결정.";
    } else if (op === "/") {
      if (b === 0) {
        ctx.fillStyle = COLOR.muted;
        ctx.font = "14px Pretendard, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("b = 0 (정의 안됨)", x + w / 2, y + h / 2);
        return { result: NaN, explain: "0으로 나눌 수 없음" };
      }
      const q = a / b;
      result = q;
      // |a|개의 타일을 |b|개씩 묶어 보여줌 (정수가 아니면 근사)
      const sign = (a >= 0 ? 1 : -1) * (b >= 0 ? 1 : -1);
      const cntA = Math.abs(a);
      for (let i = 0; i < cntA; i++) tiles.push({ sign, src: "a" });
      explain = `|a|=${Math.abs(a)} 타일을 |b|=${Math.abs(b)}개씩 그룹으로 분배.`;
    }

    // 타일 배치
    const padX = 24, padY = 36;
    const gridW = w - padX * 2;
    const gridH = h - padY - 20;
    const tileSize = 28, gap = 4;
    const cols = Math.max(1, Math.floor(gridW / (tileSize + gap)));
    if (op === "*" && tiles.length > 0) {
      // a × b 격자 형태
      const rows = Math.abs(a) || 1;
      const colsM = Math.abs(b) || 1;
      const tot = rows * colsM;
      const ts = Math.max(8, Math.min(28, Math.min(gridW / (colsM + 1), gridH / (rows + 1))));
      const ox = x + padX;
      const oy = y + padY;
      const sign = (a >= 0 ? 1 : -1) * (b >= 0 ? 1 : -1);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsM; c++) {
          const px = ox + c * (ts + 3);
          const py = oy + r * (ts + 3);
          ctx.fillStyle = sign > 0 ? COLOR.accent : COLOR.primary;
          ctx.fillRect(px, py, ts, ts);
          ctx.strokeStyle = "white";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
          if (ts >= 16) {
            ctx.fillStyle = "white";
            ctx.font = `bold ${Math.floor(ts*0.55)}px Pretendard, sans-serif`;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(sign > 0 ? "+" : "−", px + ts/2, py + ts/2);
          }
        }
      }
      ctx.fillStyle = COLOR.muted;
      ctx.font = "12px Pretendard, sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText(`${Math.abs(a)} 행 × ${Math.abs(b)} 열 = ${Math.abs(a*b)}개, 부호 ${sign > 0 ? "+" : "−"}`, x + padX, y + h - 18);
    } else if (op === "/") {
      // 분배 시각화
      if (b !== 0) {
        const ox = x + padX, oy = y + padY;
        const groups = Math.abs(b);
        const perGroup = Math.floor(Math.abs(a) / Math.abs(b));
        const sign = (a >= 0 ? 1 : -1) * (b >= 0 ? 1 : -1);
        const ts = Math.max(8, Math.min(24, Math.min(gridW / (perGroup + groups + 4), gridH / 4)));
        let drawn = 0;
        for (let g = 0; g < groups; g++) {
          const gy = oy + g * (ts + 4);
          for (let i = 0; i < perGroup && drawn < Math.abs(a); i++) {
            const gx = ox + 30 + i * (ts + 3);
            ctx.fillStyle = sign > 0 ? COLOR.accent : COLOR.primary;
            ctx.fillRect(gx, gy, ts, ts);
            drawn++;
          }
          ctx.fillStyle = COLOR.ink;
          ctx.font = "12px D2Coding, monospace";
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillText(`G${g+1}`, ox, gy + ts/2);
        }
        // 남은 타일(나누어떨어지지 않을 때) — 별도 색(노랑) 타일로 시각화
        const leftover = Math.abs(a) - drawn;
        if (leftover > 0) {
          const leftY = oy + groups * (ts + 4) + 8;
          ctx.fillStyle = '#D4A35C';  // 노랑(나머지)
          for (let i = 0; i < leftover; i++) {
            const gx = ox + 30 + i * (ts + 3);
            ctx.fillRect(gx, leftY, ts, ts);
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(gx + 0.5, leftY + 0.5, ts - 1, ts - 1);
          }
          ctx.fillStyle = '#8B5A2B';
          ctx.font = 'bold 11px D2Coding, monospace';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText('R=' + leftover, ox, leftY + ts/2);
          // 분수 결과 표기
          const sign2 = (a >= 0 ? 1 : -1) * (b >= 0 ? 1 : -1);
          ctx.fillStyle = COLOR.muted;
          ctx.font = '12px Pretendard, sans-serif';
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillText(`${sign2 < 0 ? '−' : ''}${Math.abs(a)}÷${Math.abs(b)} = ${perGroup} … 나머지 ${leftover} (= ${sign2 < 0 ? '−' : ''}${Math.abs(a)}/${Math.abs(b)})`, x + padX, y + h - 18);
        }
      }
    } else {
      // + / - : 타일들 좌측 a, 우측 b 배치
      const cnt = tiles.length;
      const ts = Math.max(6, Math.min(28, Math.sqrt((gridW * gridH) / Math.max(1, cnt + 4)) * 0.95));
      let i = 0;
      // a 그룹
      const aSign = a >= 0 ? +1 : -1;
      const aN = Math.abs(a);
      const colsAGroup = Math.max(1, Math.min(aN, Math.floor((gridW * 0.45) / (ts + 3))));
      const ox1 = x + padX, oy1 = y + padY;
      for (let k = 0; k < aN; k++) {
        const r = Math.floor(k / colsAGroup), c = k % colsAGroup;
        const px = ox1 + c * (ts + 3), py = oy1 + r * (ts + 3);
        ctx.fillStyle = aSign > 0 ? COLOR.accent : COLOR.primary;
        ctx.fillRect(px, py, ts, ts);
        ctx.strokeStyle = "white"; ctx.lineWidth = 1.2;
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        if (ts >= 14) {
          ctx.fillStyle = "white";
          ctx.font = `bold ${Math.floor(ts*0.55)}px Pretendard, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(aSign > 0 ? "+" : "−", px + ts/2, py + ts/2);
        }
      }
      // b 또는 -b 그룹
      const effB = op === "+" ? b : -b;
      const bSign = effB >= 0 ? +1 : -1;
      const bN = Math.abs(effB);
      const colsBGroup = Math.max(1, Math.min(bN, Math.floor((gridW * 0.45) / (ts + 3))));
      const ox2 = x + padX + gridW * 0.55, oy2 = y + padY;
      for (let k = 0; k < bN; k++) {
        const r = Math.floor(k / colsBGroup), c = k % colsBGroup;
        const px = ox2 + c * (ts + 3), py = oy2 + r * (ts + 3);
        ctx.fillStyle = bSign > 0 ? COLOR.accent : COLOR.primary;
        ctx.fillRect(px, py, ts, ts);
        ctx.strokeStyle = "white"; ctx.lineWidth = 1.2;
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        if (ts >= 14) {
          ctx.fillStyle = "white";
          ctx.font = `bold ${Math.floor(ts*0.55)}px Pretendard, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(bSign > 0 ? "+" : "−", px + ts/2, py + ts/2);
        }
      }
      // 짝짓기 표시 (소멸 카운트)
      const pairs = Math.min(aN, bN, (aSign !== bSign) ? Math.min(aN, bN) : 0);
      if (pairs > 0) {
        ctx.fillStyle = COLOR.muted;
        ctx.font = "12px Pretendard, sans-serif";
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText(`+1과 −1 짝 ${pairs}쌍 소멸`, x + padX, y + h - 18);
      }
    }

    return { result, explain };
  }

  // ----- 수직선 화살표(하단) -----
  function drawNumberLine(area, a, b, op) {
    const { x, y, w, h } = area;
    const g2 = ctx.createLinearGradient(x, y, x + w, y + h);
    g2.addColorStop(0, "#F4F7FE");
    g2.addColorStop(0.5, "#EEF1FB");
    g2.addColorStop(1, "#E7ECF8");
    ctx.fillStyle = g2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // 색 점 (distinct 보장)
    const dotColors = [COLOR.accent, COLOR.primary, "#0E9F6E", "#B45309", COLOR.muted];
    for (let i = 0; i < dotColors.length; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.fillRect(x + 12 + i * 8, y + 6, 4, 4);
    }

    ctx.fillStyle = COLOR.primary;
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("수직선 화살표 모델", x + 12, y + 10);

    // 수직선 좌표계 (-12 ~ +12)
    const xMin = -12, xMax = 12;
    const padL = 32, padR = 32;
    const lineY = y + h * 0.55;
    const x0 = x + padL, x1 = x + w - padR;
    const xToPx = (v) => x0 + ((v - xMin) / (xMax - xMin)) * (x1 - x0);

    // 수직선
    ctx.strokeStyle = COLOR.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, lineY); ctx.lineTo(x1, lineY);
    ctx.stroke();
    // 눈금
    ctx.fillStyle = COLOR.muted;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let v = xMin; v <= xMax; v++) {
      const px = xToPx(v);
      ctx.beginPath();
      ctx.moveTo(px, lineY - 4);
      ctx.lineTo(px, lineY + 4);
      ctx.strokeStyle = COLOR.axis; ctx.lineWidth = 1;
      ctx.stroke();
      if (v % 2 === 0) ctx.fillText(String(v), px, lineY + 6);
    }

    // 화살표
    function arrow(fromV, toV, color, yOff) {
      if (fromV === toV) return;
      const fx = xToPx(fromV), tx = xToPx(toV);
      const ay = lineY + yOff;
      ctx.strokeStyle = color; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(fx, ay); ctx.lineTo(tx, ay);
      ctx.stroke();
      // arrowhead
      const dir = tx > fx ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(tx, ay);
      ctx.lineTo(tx - dir * 8, ay - 5);
      ctx.lineTo(tx - dir * 8, ay + 5);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    if (op === "+" || op === "-") {
      // 0에서 a까지 → a에서 결과까지
      const eff = op === "+" ? b : -b;
      arrow(0, a, COLOR.primary, -22);
      arrow(a, a + eff, COLOR.accent, -22);
      // 결과 점
      ctx.beginPath();
      ctx.arc(xToPx(a + eff), lineY, 6, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.accent;
      ctx.fill();
      // 라벨
      ctx.fillStyle = COLOR.primary;
      ctx.font = "12px Pretendard, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText(`a=${a}`, xToPx(a / 2), lineY - 26);
      ctx.fillStyle = COLOR.accent;
      ctx.fillText(`${op === "+" ? "+" : "−"}${b}`, xToPx(a + eff / 2), lineY - 26);
      // 결과
      ctx.fillStyle = COLOR.ink;
      ctx.font = "bold 13px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(`${fmtSigned(a + eff)}`, xToPx(a + eff), lineY + 22);
    } else if (op === "*") {
      // |a|개의 반복 + 부호. 각 점프 b씩 (b음수면 반대방향)
      const reps = Math.abs(a);
      const aSign = a >= 0 ? 1 : -1;
      let cur = 0;
      for (let i = 0; i < Math.min(reps, 9); i++) {
        const next = cur + aSign * b;
        arrow(cur, next, i % 2 === 0 ? COLOR.primary : COLOR.accent, -22 + (i % 3) * 6 - 8);
        cur = next;
      }
      // 결과 점
      const result = a * b;
      ctx.beginPath();
      ctx.arc(xToPx(Math.max(-12, Math.min(12, result))), lineY, 7, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.accent; ctx.fill();
      ctx.fillStyle = COLOR.ink;
      ctx.font = "bold 13px D2Coding, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(`${fmtSigned(result)}`, xToPx(Math.max(-12, Math.min(12, result))), lineY + 22);
    } else if (op === "/") {
      if (b !== 0) {
        const result = a / b;
        // 0에서 result까지 한 번
        arrow(0, Math.max(-12, Math.min(12, result)), COLOR.accent, -22);
        ctx.beginPath();
        ctx.arc(xToPx(Math.max(-12, Math.min(12, result))), lineY, 6, 0, Math.PI * 2);
        ctx.fillStyle = COLOR.accent; ctx.fill();
        ctx.fillStyle = COLOR.ink;
        ctx.font = "bold 13px D2Coding, monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillText(`${fmtFloat(result)}`, xToPx(Math.max(-12, Math.min(12, result))), lineY + 22);
      }
    }
  }

  function render() {
    fitCanvas();
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    if (w < 4 || h < 4) return;

    // 캔버스 배경 그라데이션(다양한 색 확보)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(0.5, "#FBFCFE");
    grad.addColorStop(1, "#F4F6FA");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const a = parseInt(aSlider.value, 10);
    const b = parseInt(bSlider.value, 10);

    const top = { x: 12, y: 12, w: w - 24, h: (h - 36) / 2 };
    const bot = { x: 12, y: top.y + top.h + 12, w: w - 24, h: (h - 36) / 2 };
    drawTiles(top, a, b, op);
    drawNumberLine(bot, a, b, op);

    aVal.textContent = fmtSigned(a);
    bVal.textContent = fmtSigned(b);

    const r = compute(a, b, op);
    const rDisp = (op === "/" && !Number.isInteger(r) && !Number.isNaN(r))
      ? fmtFloat(r) : fmtSigned(r);
    formulaEl.innerHTML =
      `${fmtSignedSpan(a)} <span class="eq">${opSym(op)}</span> ${fmtSignedSpan(b)} <span class="eq">=</span> <span>${rDisp}</span>`;

    let rule = "";
    if (op === "+") rule = "양수+음수: 절댓값 차, 큰 절댓값의 부호.";
    else if (op === "-") rule = "a − b = a + (−b). 빼기는 부호 반대 더하기.";
    else if (op === "*") rule = "동부호 → 양, 이부호 → 음. (−)×(−) = +.";
    else if (op === "/") rule = "나눗셈도 곱셈과 같은 부호 규칙.";

    resultBox.innerHTML =
      `a = <strong>${fmtSigned(a)}</strong> · b = <strong>${fmtSigned(b)}</strong> · op = <strong>${opSym(op)}</strong><br/>` +
      `결과: <strong class="res">${rDisp}</strong><br/>` +
      `<span style="font-size:12px;">${rule}</span>`;
  }

  // 이벤트
  aSlider.addEventListener("input", render);
  bSlider.addEventListener("input", render);
  Array.from(opRow.querySelectorAll(".op-btn")).forEach((btn) => {
    btn.addEventListener("click", () => setOp(btn.dataset.op));
  });
  resetBtn.addEventListener("click", () => {
    aSlider.value = -3; bSlider.value = -2;
    setOp("*");
    render();
  });
  cycleBtn.addEventListener("click", () => {
    scenarioIdx = (scenarioIdx + 1) % SCENARIOS.length;
    const s = SCENARIOS[scenarioIdx];
    aSlider.value = s.a; bSlider.value = s.b;
    setOp(s.op);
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
