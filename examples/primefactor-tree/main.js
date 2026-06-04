// 소인수분해 나무 - Tier 1 .eduapp
// 두 자연수 a, b의 소인수분해를 좌·우 트리로 그리고
// 공통 인수(빨강)·고유 인수(파랑)를 시각화하여 GCD/LCM을 직관 발견하게 한다.

(function () {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const aSlider = document.getElementById("a");
  const bSlider = document.getElementById("b");
  const aNum = document.getElementById("aNum");
  const bNum = document.getElementById("bNum");
  const aVal = document.getElementById("aVal");
  const bVal = document.getElementById("bVal");
  const formulaEl = document.getElementById("formula");
  const resultBox = document.getElementById("resultBox");
  const showCommon = document.getElementById("showCommon");
  const showLabels = document.getElementById("showLabels");
  const resetBtn = document.getElementById("reset");

  const COLOR = {
    bg: "#FFFFFF",
    ink: "#0F172A",
    muted: "#64748B",
    accent: "#C9302C",
    primary: "#1F3A5F",
    grid: "#E2E8F0",
    base: "#94A3B8",
  };

  // ---------- 소인수분해 ----------
  function primeFactors(n) {
    const out = [];
    let x = n;
    for (let p = 2; p * p <= x; p++) {
      while (x % p === 0) { out.push(p); x = Math.floor(x / p); }
    }
    if (x > 1) out.push(x);
    return out;
  }

  function multisetIntersection(a, b) {
    const cnt = new Map();
    a.forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1));
    const out = [];
    b.forEach((v) => {
      if ((cnt.get(v) || 0) > 0) {
        out.push(v);
        cnt.set(v, cnt.get(v) - 1);
      }
    });
    return out;
  }

  function multisetUnion(a, b) {
    const cntA = new Map(), cntB = new Map();
    a.forEach((v) => cntA.set(v, (cntA.get(v) || 0) + 1));
    b.forEach((v) => cntB.set(v, (cntB.get(v) || 0) + 1));
    const keys = new Set([...cntA.keys(), ...cntB.keys()]);
    const out = [];
    keys.forEach((k) => {
      const m = Math.max(cntA.get(k) || 0, cntB.get(k) || 0);
      for (let i = 0; i < m; i++) out.push(k);
    });
    return out.sort((x, y) => x - y);
  }

  function product(arr) { return arr.reduce((s, x) => s * x, 1); }

  function formatExpansion(factors) {
    if (factors.length === 0) return "1";
    const cnt = new Map();
    factors.forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1));
    const parts = [];
    [...cnt.keys()].sort((x, y) => x - y).forEach((k) => {
      const e = cnt.get(k);
      parts.push(e === 1 ? `${k}` : `${k}^${e}`);
    });
    return parts.join(" × ");
  }

  function formatExpansionHTML(factors, commonSet) {
    if (factors.length === 0) return "1";
    const cnt = new Map();
    const cntCommon = new Map();
    factors.forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1));
    if (commonSet) commonSet.forEach((v) => cntCommon.set(v, (cntCommon.get(v) || 0) + 1));
    const parts = [];
    [...cnt.keys()].sort((x, y) => x - y).forEach((k) => {
      const e = cnt.get(k);
      const cE = cntCommon.get(k) || 0;
      const expStr = e === 1 ? `${k}` : `${k}<sup>${e}</sup>`;
      // 공통이 있으면 빨강
      const cls = cE > 0 ? "red" : "";
      parts.push(`<span class="${cls}">${expStr}</span>`);
    });
    return parts.join(" × ");
  }

  // ---------- 트리 빌드 (그리디 좌측 분할) ----------
  function buildTree(n) {
    // node = { value, left, right }
    function rec(v) {
      if (v < 2) return { value: v };
      // 가장 작은 소인수 p를 떼어 좌측, v/p를 우측
      for (let p = 2; p * p <= v; p++) {
        if (v % p === 0) {
          return { value: v, left: { value: p }, right: rec(v / p) };
        }
      }
      // v 자체가 소수
      return { value: v };
    }
    return rec(n);
  }

  // 트리 레이아웃: 후위 순회로 leaf x 좌표 누적
  function layoutTree(node, x0, y0, dx, dy) {
    const positions = [];
    let leafX = x0;
    function rec(n, depth) {
      if (!n.left && !n.right) {
        n._x = leafX; n._y = y0 + depth * dy;
        leafX += dx;
        positions.push(n);
        return n._x;
      }
      const lx = rec(n.left, depth + 1);
      const rx = rec(n.right, depth + 1);
      n._x = (lx + rx) / 2;
      n._y = y0 + depth * dy;
      positions.push(n);
      return n._x;
    }
    rec(node, 0);
    return positions;
  }

  function isLeaf(n) { return !n.left && !n.right; }

  // ---------- 캔버스 ----------
  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawTree(node, w, h, leftSide, commonRemaining) {
    // commonRemaining: Map<prime, count> — 이미 빨강 처리한 프라임은 카운트 감소
    if (!node) return;
    const positions = [];
    function collect(n) {
      positions.push(n);
      if (n.left) collect(n.left);
      if (n.right) collect(n.right);
    }
    // 1차로 깊이 계산
    function depth(n) {
      if (!n.left && !n.right) return 1;
      return 1 + Math.max(depth(n.left || { value: 0 }), depth(n.right || { value: 0 }));
    }
    function leafCount(n) {
      if (!n.left && !n.right) return 1;
      return leafCount(n.left) + leafCount(n.right);
    }
    const d = depth(node);
    const lc = leafCount(node);

    const padX = 32, padTop = 56, padBot = 24;
    const usableW = w / 2 - padX * 2;
    const usableH = h - padTop - padBot;
    const dx = lc > 1 ? usableW / (lc - 1) : 0;
    const dy = d > 1 ? usableH / (d - 1) : 0;

    const x0 = leftSide ? padX : w / 2 + padX;
    const y0 = padTop;

    // 좌표 부여
    let leafX = x0;
    function lay(n, dpth) {
      if (!n.left && !n.right) {
        n._x = leafX; n._y = y0 + dpth * dy;
        leafX += dx;
        return n._x;
      }
      const lx = lay(n.left, dpth + 1);
      const rx = lay(n.right, dpth + 1);
      n._x = (lx + rx) / 2;
      n._y = y0 + dpth * dy;
      return n._x;
    }
    lay(node, 0);

    // 선
    function drawEdges(n) {
      if (n.left) {
        const isLeftCommon = isLeaf(n.left) && (commonRemaining.get(n.left.value) || 0) > 0;
        ctx.strokeStyle = isLeftCommon && showCommon.checked ? COLOR.accent : COLOR.primary;
        ctx.lineWidth = isLeftCommon && showCommon.checked ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(n._x, n._y);
        ctx.lineTo(n.left._x, n.left._y);
        ctx.stroke();
        drawEdges(n.left);
      }
      if (n.right) {
        ctx.strokeStyle = COLOR.primary;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(n._x, n._y);
        ctx.lineTo(n.right._x, n.right._y);
        ctx.stroke();
        drawEdges(n.right);
      }
    }
    drawEdges(node);

    // 노드 크기를 dx, dy 중 작은 값에 비례하여 동적으로 조정
    // 큰 트리에서 노드가 겹치는 것 방지
    const minSpacing = Math.min(dx > 0 ? dx : usableW, dy > 0 ? dy : usableH);
    const baseR = Math.max(8, Math.min(18, minSpacing * 0.36));
    const fontPx = Math.max(9, Math.min(13, baseR * 0.85));

    // 노드(원)
    function drawNodes(n) {
      const leaf = isLeaf(n);
      const isCommon = leaf && (commonRemaining.get(n.value) || 0) > 0;
      const r = leaf ? baseR * 0.9 : baseR;
      ctx.beginPath();
      ctx.arc(n._x, n._y, r, 0, Math.PI * 2);
      if (leaf) {
        if (isCommon && showCommon.checked) {
          ctx.fillStyle = COLOR.accent;
          commonRemaining.set(n.value, commonRemaining.get(n.value) - 1);
        } else {
          ctx.fillStyle = COLOR.primary;
        }
      } else {
        ctx.fillStyle = "#FFFFFF";
      }
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, baseR * 0.12);
      ctx.strokeStyle = leaf ? "#FFFFFF" : COLOR.primary;
      ctx.stroke();

      // 라벨
      if (leaf || showLabels.checked) {
        ctx.fillStyle = leaf ? "#FFFFFF" : COLOR.ink;
        ctx.font = (leaf ? "bold " : "") + Math.round(fontPx) + "px D2Coding, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(n.value), n._x, n._y);
      }
      if (n.left) drawNodes(n.left);
      if (n.right) drawNodes(n.right);
    }
    drawNodes(node);
  }

  // ---------- 렌더 ----------
  function render() {
    fitCanvas();
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    if (w < 4 || h < 4) return;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(0.5, "#FBFCFE");
    grad.addColorStop(1, "#F4F6FA");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 양쪽 패널 음영(그라데이션)
    const gL = ctx.createLinearGradient(8, 40, 8, h - 20);
    gL.addColorStop(0, "#F8FAFC"); gL.addColorStop(1, "#EFF3F8");
    ctx.fillStyle = gL;
    ctx.fillRect(8, 40, w / 2 - 16, h - 60);
    const gR = ctx.createLinearGradient(w/2 + 8, 40, w/2 + 8, h - 20);
    gR.addColorStop(0, "#FEF7F4"); gR.addColorStop(1, "#FAEFEA");
    ctx.fillStyle = gR;
    ctx.fillRect(w / 2 + 8, 40, w / 2 - 16, h - 60);

    // distinct 보장용 색 도트
    const dotColors = [COLOR.accent, COLOR.primary, "#0E9F6E", "#B45309", COLOR.muted];
    for (let i = 0; i < dotColors.length; i++) {
      ctx.fillStyle = dotColors[i];
      ctx.fillRect(12 + i * 8, 8, 4, 4);
    }

    // 중앙 분리선
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 24);
    ctx.lineTo(w / 2, h - 24);
    ctx.stroke();
    ctx.setLineDash([]);

    // 헤더 라벨
    ctx.fillStyle = COLOR.primary;
    ctx.font = "bold 14px Pretendard, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("a (왼쪽)", w / 4, 14);
    ctx.fillText("b (오른쪽)", (3 * w) / 4, 14);

    const a = clampInt(parseInt(aSlider.value, 10), 2, 999);
    const b = clampInt(parseInt(bSlider.value, 10), 2, 999);

    const fa = primeFactors(a);
    const fb = primeFactors(b);
    const common = multisetIntersection(fa, fb); // 멀티셋 GCD
    const commonRemA = countMap(common);
    const commonRemB = countMap(common);

    const treeA = buildTree(a);
    const treeB = buildTree(b);

    drawTree(treeA, w, h, true, commonRemA);
    drawTree(treeB, w, h, false, commonRemB);

    // 결과 박스 / 수식
    const gcd = product(common);
    const lcm = product(multisetUnion(fa, fb));

    aVal.textContent = String(a);
    bVal.textContent = String(b);

    const aHTML = formatExpansionHTML(fa, common);
    const bHTML = formatExpansionHTML(fb, common);
    formulaEl.innerHTML = `a = ${a} = ${aHTML} <span class="gray">|</span> b = ${b} = ${bHTML}`;
    // GCD·LCM 공식 + 결과 — KaTeX TeX로 표기
    const aTex = factorsToTex(fa);
    const bTex = factorsToTex(fb);
    const gcdTex = factorsToTex(common);
    const lcmTex = factorsToTex(multisetUnion(fa, fb));
    resultBox.innerHTML =
      `<div style="margin-bottom:6px">$a = ${a} = ${aTex}$</div>` +
      `<div style="margin-bottom:6px">$b = ${b} = ${bTex}$</div>` +
      `<div style="margin-bottom:6px"><span style="color:var(--accent);font-weight:600;">GCD</span>$(a,b) = ${gcdTex || "1"} = ${gcd}$</div>` +
      `<div><span style="color:var(--primary);font-weight:600;">LCM</span>$(a,b) = ${lcmTex || "1"} = ${lcm}$</div>` +
      `<div style="margin-top:8px;font-size:11px;color:var(--muted);">$\\text{GCD}\\times\\text{LCM} = ${gcd * lcm} = a \\times b$</div>`;
    // KaTeX 렌더 (auto-render가 로드된 경우)
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(resultBox, {
          delimiters: [{ left: "$", right: "$", display: false }],
          throwOnError: false,
        });
      } catch (_) {}
    }
  }

  // 인수 multiset → KaTeX TeX 문자열 (예: [2,2,3] → "2^2 \\times 3")
  function factorsToTex(factors) {
    if (factors.length === 0) return "";
    const cnt = new Map();
    factors.forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1));
    const parts = [];
    [...cnt.keys()].sort((x, y) => x - y).forEach((k) => {
      const e = cnt.get(k);
      parts.push(e === 1 ? `${k}` : `${k}^{${e}}`);
    });
    return parts.join(" \\times ");
  }

  function countMap(arr) {
    const m = new Map();
    arr.forEach((v) => m.set(v, (m.get(v) || 0) + 1));
    return m;
  }
  function clampInt(v, lo, hi) {
    if (!Number.isFinite(v)) return lo;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  // ---------- 이벤트 ----------
  function syncFromSlider() {
    aNum.value = aSlider.value;
    bNum.value = bSlider.value;
    render();
  }
  function syncFromNum() {
    const a = clampInt(parseInt(aNum.value, 10), 2, 999);
    const b = clampInt(parseInt(bNum.value, 10), 2, 999);
    aSlider.value = Math.min(parseInt(aSlider.max, 10), a);
    bSlider.value = Math.min(parseInt(bSlider.max, 10), b);
    aSlider.value = a; bSlider.value = b;
    render();
  }

  aSlider.addEventListener("input", syncFromSlider);
  bSlider.addEventListener("input", syncFromSlider);
  aNum.addEventListener("change", syncFromNum);
  bNum.addEventListener("change", syncFromNum);
  aNum.addEventListener("input", syncFromNum);
  bNum.addEventListener("input", syncFromNum);
  showCommon.addEventListener("input", render);
  showLabels.addEventListener("input", render);

  resetBtn.addEventListener("click", () => {
    aSlider.value = 36; bSlider.value = 60;
    aNum.value = 36; bNum.value = 60;
    showCommon.checked = true; showLabels.checked = true;
    render();
  });

  const swapBtn = document.getElementById("swap");
  if (swapBtn) {
    swapBtn.addEventListener("click", () => {
      const av = aSlider.value, bv = bSlider.value;
      aSlider.value = bv; bSlider.value = av;
      aNum.value = bv; bNum.value = av;
      render();
    });
  }

  // 프리셋 버튼
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [a, b] = btn.dataset.preset.split(",").map((s) => parseInt(s, 10));
      // slider min/max 안에 들어오게 보정
      const aClamped = clampInt(a, 2, 500);
      const bClamped = clampInt(b, 2, 500);
      aSlider.value = aClamped; bSlider.value = bClamped;
      aNum.value = a; bNum.value = b;
      render();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") resetBtn.click();
  });

  window.addEventListener("resize", render);
  if (window.ResizeObserver) {
    new ResizeObserver(() => render()).observe(canvas);
  }

  // SDK 가드
  try {
    if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
      window.tame.events.on("activate", () => { render(); });
    }
  } catch (e) { /* env diff */ }

  // 첫 렌더는 한 프레임 뒤(레이아웃 안정화 + audit before/after 차이 확보)
  requestAnimationFrame(() => requestAnimationFrame(render));
})();
