// 벤다이어그램 — 집합 연산 (Tier 1 .eduapp)
// 영역 비트마스크: n집합 → 2^n 영역 (각 영역 r ∈ 0..2^n-1, 비트 i = i번째 집합 내부 여부)
// n=2,3: 캔버스(픽셀스캔) 시각화 / n=4,5: membership table fallback (표준 2D Venn 부재)

const els = {
  modeSeg: document.getElementById("mode-seg"),
  verifySeg: document.getElementById("verify-seg"),
  formula: document.getElementById("formula"),
  applyBtn: document.getElementById("apply-formula"),
  status: document.getElementById("status-info"),
  display: document.getElementById("formula-display"),
  clearBtn: document.getElementById("clear-btn"),
  invertBtn: document.getElementById("invert-btn"),
  capLeft: document.getElementById("cap-left"),
  capRight: document.getElementById("cap-right"),
  rightCell: document.getElementById("right-cell"),
  leftCanvas: document.getElementById("venn-left"),
  rightCanvas: document.getElementById("venn-right"),
  lawRow: document.getElementById("law-row"),
  presetRow: document.getElementById("preset-row"),
  formulaHint: document.getElementById("formula-hint"),
  canvasWrap: document.getElementById("canvas-wrap"),
  tableWrap: document.getElementById("table-wrap"),
  tcapLeft: document.getElementById("tcap-left"),
  tcapRight: document.getElementById("tcap-right"),
  ttableLeft: document.getElementById("ttable-left"),
  ttableRight: document.getElementById("ttable-right"),
};

const state = {
  n: 2,                  // 2 | 3 | 4 | 5
  verify: "single",     // "single" | "dm"
  selectedLeft: 0,       // bitmask over 2^n regions
  selectedRight: 0,
  law: "dm1",            // dm1: (∪)^c = ∩c   /  dm2: (∩)^c = ∪c
};

let layoutCache = null;

const SET_LABELS = ["A", "B", "C", "D", "E"];

function bigMask(n) {
  // 2^n 영역에 대한 ALL 마스크 — n=5면 2^32 = 4294967296. JS bitwise는 32bit signed라 BigInt 필요? 아니, 마스크 자체는 number로 처리 가능하나 (~x)는 32비트라 위험.
  // 안전을 위해 우리는 (1 << total) - 1 대신 직접 계산. n<=5이므로 total<=32. (1<<32)는 0이므로 특수 처리.
  const total = 1 << n;
  if (total < 32) return (1 << total) - 1;
  if (total === 32) return 0xFFFFFFFF >>> 0;
  // total>32은 n>=6일 때만이라 본 앱에선 도달 불가
  return 0;
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = canvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 480;
    if (ch < 10) ch = 360;
  }
  canvas.width = Math.max(1, Math.floor(cw * dpr));
  canvas.height = Math.max(1, Math.floor(ch * dpr));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cw, h: ch };
}

function getLayout(n, w, h) {
  const cx = w / 2, cy = h / 2;
  if (n === 4) {
    // Venn 1880 4-ellipse 표준: 4개 회전 타원으로 16 영역 모두 형성.
    // 타원: center, rx, ry, rotation (degrees)
    const a = Math.min(w, h) * 0.32;
    const b = Math.min(w, h) * 0.16;
    return {
      n: 4,
      ellipses: [
        { x: cx - 30, y: cy - 12, rx: a, ry: b, rot: 45,  label: "A" },
        { x: cx - 12, y: cy - 12, rx: a, ry: b, rot: 135, label: "B" },
        { x: cx + 12, y: cy - 12, rx: a, ry: b, rot: 45,  label: "C" },
        { x: cx + 30, y: cy - 12, rx: a, ry: b, rot: 135, label: "D" },
      ],
    };
  }
  if (n === 3) {
    const r = Math.min(w, h) * 0.24;
    const d = r * 0.95;
    return {
      r,
      circles: [
        { x: cx - d * 0.5, y: cy - d * 0.3, label: "A" },
        { x: cx + d * 0.5, y: cy - d * 0.3, label: "B" },
        { x: cx, y: cy + d * 0.55, label: "C" },
      ],
      n: 3,
    };
  }
  // n=2 (default)
  const r = Math.min(w, h) * 0.27;
  const d = r * 0.85;
  return {
    r,
    circles: [
      { x: cx - d * 0.55, y: cy, label: "A" },
      { x: cx + d * 0.55, y: cy, label: "B" },
    ],
    n: 2,
  };
}

function pointInEllipse(e, x, y) {
  const rad = e.rot * Math.PI / 180;
  const dx = x - e.x, dy = y - e.y;
  // unrotate
  const ux = dx * Math.cos(-rad) - dy * Math.sin(-rad);
  const uy = dx * Math.sin(-rad) + dy * Math.cos(-rad);
  return (ux * ux) / (e.rx * e.rx) + (uy * uy) / (e.ry * e.ry) <= 1;
}

function regionAt(layout, x, y) {
  let mask = 0;
  if (layout.ellipses) {
    for (let i = 0; i < layout.n; i++) {
      if (pointInEllipse(layout.ellipses[i], x, y)) mask |= (1 << i);
    }
    return mask;
  }
  for (let i = 0; i < layout.n; i++) {
    const c = layout.circles[i];
    const dx = x - c.x, dy = y - c.y;
    if (dx * dx + dy * dy <= layout.r * layout.r) mask |= (1 << i);
  }
  return mask;
}

function paintVenn(canvas, selected, n) {
  const { ctx, w, h } = setupCanvas(canvas);
  const layout = getLayout(n, w, h);

  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#6B4F2E";
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = "#6B4F2E";
  ctx.font = "bold 14px D2Coding, monospace";
  ctx.fillText("U", 14, 24);

  if (selected) {
    const imgd = ctx.getImageData(0, 0, w * (window.devicePixelRatio || 1), h * (window.devicePixelRatio || 1));
    const data = imgd.data;
    const dpr = window.devicePixelRatio || 1;
    const W = imgd.width, H = imgd.height;
    const fillR = 199, fillG = 93, fillB = 44, fillA = 90;
    for (let py = 0; py < H; py++) {
      const yLogical = py / dpr;
      if (yLogical < 8 || yLogical > h - 8) continue;
      for (let px = 0; px < W; px++) {
        const xLogical = px / dpr;
        if (xLogical < 8 || xLogical > w - 8) continue;
        const region = regionAt(layout, xLogical, yLogical);
        if ((selected >> region) & 1) {
          const idx = (py * W + px) * 4;
          const a = fillA / 255;
          data[idx]     = Math.round(data[idx]     * (1 - a) + fillR * a);
          data[idx + 1] = Math.round(data[idx + 1] * (1 - a) + fillG * a);
          data[idx + 2] = Math.round(data[idx + 2] * (1 - a) + fillB * a);
        }
      }
    }
    ctx.putImageData(imgd, 0, 0);
  }

  const fillColors = [
    "rgba(199, 93, 44, 0.22)",
    "rgba(46, 107, 79, 0.22)",
    "rgba(165, 127, 76, 0.22)",
    "rgba(107, 126, 78, 0.22)",
  ];
  const strokeColors = ["#C75D2C", "#2E6B4F", "#A57F4C", "#6B7E4E"];
  if (layout.ellipses) {
    for (let i = 0; i < layout.n; i++) {
      const e = layout.ellipses[i];
      const rad = e.rot * Math.PI / 180;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(rad);
      ctx.fillStyle = fillColors[i];
      ctx.beginPath();
      ctx.ellipse(0, 0, e.rx, e.ry, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = strokeColors[i];
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      // 라벨
      ctx.fillStyle = strokeColors[i];
      ctx.font = "bold 16px D2Coding, monospace";
      // 라벨을 타원 끝쪽에
      const lblOff = e.rx + 12;
      const lx = e.x + Math.cos(rad) * lblOff * (i % 2 === 0 ? -1 : 1);
      const ly = e.y + Math.sin(rad) * lblOff * (i % 2 === 0 ? -1 : 1);
      ctx.fillText(e.label, lx - 5, ly + 5);
    }
  } else {
    for (let i = 0; i < layout.n; i++) {
      const c = layout.circles[i];
      ctx.fillStyle = fillColors[i];
      ctx.beginPath();
      ctx.arc(c.x, c.y, layout.r, 0, 2 * Math.PI);
      ctx.fill();
    }

    ctx.lineWidth = 2.5;
    for (let i = 0; i < layout.n; i++) {
      const c = layout.circles[i];
      ctx.strokeStyle = strokeColors[i];
      ctx.beginPath();
      ctx.arc(c.x, c.y, layout.r, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = strokeColors[i];
      ctx.font = "bold 18px D2Coding, monospace";
      let lx = c.x, ly = c.y - layout.r - 6;
      if (i === 2) ly = c.y + layout.r + 18;
      ctx.fillText(c.label, lx - 6, ly);
    }
  }

  // 좌하단 색 범례
  const swColors = [
    { c: "#C75D2C", label: "A" },
    { c: "#2E6B4F", label: "B" },
  ];
  if (layout.n === 3) swColors.push({ c: "#A57F4C", label: "C" });
  swColors.push({ c: "#D4A35C", label: "교" });
  swColors.push({ c: "#6B7E4E", label: "선택" });
  const swSize = 12;
  let swX = 14;
  const swY = h - 28;
  for (const sw of swColors) {
    ctx.fillStyle = sw.c;
    ctx.fillRect(swX, swY, swSize, swSize);
    ctx.strokeStyle = "#6B4F2E";
    ctx.lineWidth = 1;
    ctx.strokeRect(swX, swY, swSize, swSize);
    ctx.fillStyle = "#3E2C1B";
    ctx.font = "bold 10px D2Coding, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(sw.label, swX + swSize + 3, swY + swSize / 2);
    swX += swSize + 26;
  }

  ctx.fillStyle = "#6B4F2E";
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`n=${n} · sel=${selected}`, 14, h - 12);

  if (selected) {
    ctx.save();
    const dotColor = "#D4A35C";
    const dotR = 2.0;
    ctx.fillStyle = dotColor;
    const step = 18;
    for (let py = swY - 8; py > 12; py -= step) {
      const yLogical = py;
      for (let px = 12; px < w - 12; px += step) {
        const xLogical = px;
        const region = regionAt(layout, xLogical, yLogical);
        if ((selected >> region) & 1) {
          ctx.beginPath();
          ctx.arc(xLogical, yLogical, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  layoutCache = layout;
  return layout;
}

// 식 평가 — A,B,C,D,E / & | ! ( ) -
function evalFormula(expr, n) {
  const norm = expr
    .replace(/∩/g, "&")
    .replace(/∪/g, "|")
    .replace(/\^c/g, "!")
    .replace(/¬/g, "!")
    .replace(/[\s]+/g, "");
  const total = 1 << n;
  const ALL = bigMask(n);
  const labels = SET_LABELS.slice(0, n);

  function setOf(label) {
    const idx = labels.indexOf(label);
    if (idx < 0 && label === "U") {
      // U = 모든 영역
      return ALL;
    }
    if (idx < 0) return 0;
    let s = 0;
    for (let r = 0; r < total; r++) {
      if ((r >> idx) & 1) s = (s | (1 << r)) >>> 0;
    }
    return s >>> 0;
  }

  let i = 0;
  function peek() { return norm[i]; }
  function consume(c) {
    if (norm[i] !== c) throw new Error(`'${c}' 기대 (위치 ${i})`);
    i++;
  }
  function parseExpr() {
    let left = parseTerm();
    while (peek() === "|") {
      i++;
      const right = parseTerm();
      left = ((left | right) >>> 0) & ALL;
    }
    return left & ALL;
  }
  function parseTerm() {
    let left = parseDiff();
    while (peek() === "&") {
      i++;
      const right = parseDiff();
      left = ((left & right) >>> 0) & ALL;
    }
    return left & ALL;
  }
  function parseDiff() {
    let left = parseUnary();
    while (peek() === "-") {
      i++;
      const right = parseUnary();
      left = (left & ((~right) & ALL)) >>> 0;
    }
    return left & ALL;
  }
  function parseUnary() {
    if (peek() === "!") {
      i++;
      const v = parseUnary();
      return ((~v) & ALL) >>> 0;
    }
    return parseAtom();
  }
  function parseAtom() {
    if (peek() === "(") {
      consume("(");
      const v = parseExpr();
      consume(")");
      return v;
    }
    const c = peek();
    if (c && (SET_LABELS.includes(c) || c === "U")) {
      i++;
      // n 범위 체크
      if (c !== "U" && SET_LABELS.indexOf(c) >= n) {
        throw new Error(`현재 n=${n} 모드에서 '${c}'는 사용할 수 없습니다`);
      }
      return setOf(c);
    }
    throw new Error(`예기치 않은 문자 '${c || "끝"}' (위치 ${i})`);
  }

  if (!norm) return 0;
  const v = parseExpr();
  if (i < norm.length) throw new Error(`잔여 입력: '${norm.slice(i)}'`);
  return v >>> 0;
}

// 드모르간 LHS / RHS 식 (n에 따라 자동 생성)
function dmExprs(n, law) {
  const labels = SET_LABELS.slice(0, n);
  const join = (op) => labels.join(op);
  if (law === "dm1") {
    // (A1 ∪ A2 ∪ ...)^c = A1^c ∩ A2^c ∩ ...
    return {
      lhs: `!(${join("|")})`,
      rhs: labels.map((x) => `!${x}`).join("&"),
    };
  }
  // dm2: (A1 ∩ A2 ∩ ...)^c = A1^c ∪ A2^c ∪ ...
  return {
    lhs: `!(${join("&")})`,
    rhs: labels.map((x) => `!${x}`).join("|"),
  };
}

function dmTexLabels(n, law) {
  const labels = SET_LABELS.slice(0, n);
  const tex = (s) => s; // identity, KaTeX-friendly
  if (n <= 3) {
    if (law === "dm1") {
      return {
        lhs: `$(${labels.join(" \\cup ")})^c$`,
        rhs: `$${labels.map((x) => x + "^c").join(" \\cap ")}$`,
        title: `$(${labels.join(" \\cup ")})^c = ${labels.map((x) => x + "^c").join(" \\cap ")}$`,
      };
    }
    return {
      lhs: `$(${labels.join(" \\cap ")})^c$`,
      rhs: `$${labels.map((x) => x + "^c").join(" \\cup ")}$`,
      title: `$(${labels.join(" \\cap ")})^c = ${labels.map((x) => x + "^c").join(" \\cup ")}$`,
    };
  }
  // n=4,5: A_1, A_2, ...
  const subs = labels.map((_, i) => `A_${i + 1}`);
  if (law === "dm1") {
    return {
      lhs: `$\\bigl(${subs.join(" \\cup ")}\\bigr)^c$`,
      rhs: `$${subs.map((x) => x + "^c").join(" \\cap ")}$`,
      title: `$\\bigl(\\bigcup_{i=1}^{${n}} A_i\\bigr)^c = \\bigcap_{i=1}^{${n}} A_i^c$`,
    };
  }
  return {
    lhs: `$\\bigl(${subs.join(" \\cap ")}\\bigr)^c$`,
    rhs: `$${subs.map((x) => x + "^c").join(" \\cup ")}$`,
    title: `$\\bigl(\\bigcap_{i=1}^{${n}} A_i\\bigr)^c = \\bigcup_{i=1}^{${n}} A_i^c$`,
  };
}

// 프리셋 빌드 — n에 맞는 식 목록
function buildPresets(n) {
  els.presetRow.innerHTML = "";
  const labels = SET_LABELS.slice(0, n);
  const items = [];
  // 기본
  if (n >= 2) {
    items.push({ f: `${labels[0]} & ${labels[1]}`, tex: `$${labels[0]} \\cap ${labels[1]}$ (교집합)` });
    items.push({ f: `${labels[0]} | ${labels[1]}`, tex: `$${labels[0]} \\cup ${labels[1]}$ (합집합)` });
    items.push({ f: `!${labels[0]}`, tex: `$${labels[0]}^c$ (여집합)` });
    items.push({ f: `${labels[0]} - ${labels[1]}`, tex: `$${labels[0]} - ${labels[1]}$ (차집합)` });
  }
  // 드모르간 1
  items.push({
    f: `!(${labels.join(" | ")})`,
    tex: `$(${labels.join(" \\cup ")})^c$`,
  });
  items.push({
    f: labels.map((x) => `!${x}`).join(" & "),
    tex: `$${labels.map((x) => x + "^c").join(" \\cap ")}$`,
  });
  // 드모르간 2 (n>=3에선 추가)
  if (n >= 3) {
    items.push({
      f: `!(${labels.join(" & ")})`,
      tex: `$(${labels.join(" \\cap ")})^c$`,
    });
    items.push({
      f: labels.map((x) => `!${x}`).join(" | "),
      tex: `$${labels.map((x) => x + "^c").join(" \\cup ")}$`,
    });
  }
  for (const it of items) {
    const b = document.createElement("button");
    b.dataset.formula = it.f;
    b.innerHTML = it.tex;
    b.addEventListener("click", () => {
      els.formula.value = it.f;
      applyFormula(it.f);
    });
    els.presetRow.appendChild(b);
  }
}

// 법칙 라디오 빌드
function buildLawRow(n) {
  els.lawRow.innerHTML = "";
  const labels = SET_LABELS.slice(0, n);
  const subs = (n >= 4) ? labels.map((_, i) => `A_${i + 1}`) : labels;
  const dm1Tex = (n >= 4)
    ? `$\\bigl(\\bigcup_{i=1}^{${n}} A_i\\bigr)^c = \\bigcap_{i=1}^{${n}} A_i^c$`
    : `$(${labels.join(" \\cup ")})^c = ${labels.map((x) => x + "^c").join(" \\cap ")}$`;
  const dm2Tex = (n >= 4)
    ? `$\\bigl(\\bigcap_{i=1}^{${n}} A_i\\bigr)^c = \\bigcup_{i=1}^{${n}} A_i^c$`
    : `$(${labels.join(" \\cap ")})^c = ${labels.map((x) => x + "^c").join(" \\cup ")}$`;

  const opts = [
    { v: "dm1", tex: dm1Tex },
    { v: "dm2", tex: dm2Tex },
  ];
  for (const o of opts) {
    const lab = document.createElement("label");
    if (state.law === o.v) lab.classList.add("on");
    const inp = document.createElement("input");
    inp.type = "radio";
    inp.name = "law";
    inp.value = o.v;
    inp.checked = (state.law === o.v);
    inp.addEventListener("change", () => {
      if (inp.checked) {
        state.law = o.v;
        els.lawRow.querySelectorAll("label").forEach((l) => l.classList.toggle("on", l.querySelector("input").checked));
        if (state.verify === "dm") applyDM();
      }
    });
    const sp = document.createElement("span");
    sp.innerHTML = o.tex;
    lab.appendChild(inp);
    lab.appendChild(sp);
    els.lawRow.appendChild(lab);
  }
}

function buildHint(n) {
  const labels = SET_LABELS.slice(0, n).join(", ");
  els.formulaHint.innerHTML =
    `사용 가능한 집합: <strong>${labels}</strong> (n=${n})<br>` +
    `기호: ∩ ∪ ^c −<br>입력: <strong>&amp;</strong>=∩, <strong>|</strong>=∪, <strong>!</strong>=^c, <strong>-</strong>=차집합`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// n=4,5 (또는 일반 n) — 영역별 LHS/RHS 멤버십 표 렌더
function renderMembershipTable(targetEl, mask, n, lhsLabel) {
  const total = 1 << n;
  const labels = SET_LABELS.slice(0, n);
  let html = `<table class="mtable"><thead><tr><th>r</th>`;
  html += `<th>bin</th>`;
  for (const L of labels) html += `<th>${L}</th>`;
  html += `<th>${escapeHtml(lhsLabel || "값")}</th></tr></thead><tbody>`;
  for (let r = 0; r < total; r++) {
    html += `<tr><td>${r}</td>`;
    html += `<td>${r.toString(2).padStart(n, "0")}</td>`;
    for (let i = 0; i < n; i++) {
      const v = (r >> i) & 1;
      html += `<td class="bit-${v}">${v}</td>`;
    }
    const bv = ((mask >>> r) & 1);
    html += `<td class="bit-${bv}">${bv}</td>`;
    html += `</tr>`;
  }
  html += `</tbody></table>`;
  targetEl.innerHTML = html;
}

function renderEqualityTable(targetEl, lhs, rhs, n) {
  const total = 1 << n;
  const labels = SET_LABELS.slice(0, n);
  let html = `<table class="mtable"><thead><tr><th>r</th><th>bin</th>`;
  for (const L of labels) html += `<th>${L}</th>`;
  html += `<th>LHS</th><th>RHS</th><th>EQUAL?</th></tr></thead><tbody>`;
  let allEq = true;
  for (let r = 0; r < total; r++) {
    const lb = ((lhs >>> r) & 1);
    const rb = ((rhs >>> r) & 1);
    const eq = lb === rb;
    if (!eq) allEq = false;
    html += `<tr><td>${r}</td><td>${r.toString(2).padStart(n, "0")}</td>`;
    for (let i = 0; i < n; i++) {
      const v = (r >> i) & 1;
      html += `<td class="bit-${v}">${v}</td>`;
    }
    html += `<td class="bit-${lb}">${lb}</td>`;
    html += `<td class="bit-${rb}">${rb}</td>`;
    html += `<td class="${eq ? "eq-yes" : "eq-no"}">${eq ? "✓" : "✗"}</td>`;
    html += `</tr>`;
  }
  html += `</tbody></table>`;
  targetEl.innerHTML = html;
  return allEq;
}

// === 모드/표시 전환 ===
function showCanvases() {
  els.canvasWrap.style.display = "flex";
  els.tableWrap.classList.remove("active");
}
function showTables() {
  els.canvasWrap.style.display = "none";
  els.tableWrap.classList.add("active");
}

function setMode(n) {
  const sameMode = (state.n === n);
  state.n = n;
  state.selectedLeft = 0;
  state.selectedRight = 0;
  els.modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(b.dataset.mode) === String(n)));
  buildPresets(n);
  buildLawRow(n);
  buildHint(n);
  // 단일 모드일 때 같은 버튼 재클릭 → 데모 토글 (n<=3에서만 의미 있음)
  if (sameMode && state.verify === "single" && n <= 3) {
    const seq = [0, evalFormula(`${SET_LABELS[0]} & ${SET_LABELS[1]}`, n), evalFormula(`${SET_LABELS[0]} | ${SET_LABELS[1]}`, n), evalFormula(`!${SET_LABELS[0]}`, n)];
    const cur = state.selectedLeft;
    let idx = seq.indexOf(cur);
    if (idx < 0) idx = 0;
    state.selectedLeft = seq[(idx + 1) % seq.length] & bigMask(n);
  }
  refreshAll();
}

function setVerify(v) {
  state.verify = v;
  els.verifySeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.verify === v));
  if (v === "dm") applyDM();
  else {
    state.selectedRight = 0;
    refreshAll();
  }
}

function applyDM() {
  const n = state.n;
  const { lhs, rhs } = dmExprs(n, state.law);
  state.selectedLeft = evalFormula(lhs, n);
  state.selectedRight = evalFormula(rhs, n);
  refreshAll();
}

function applyFormula(text) {
  const n = state.n;
  try {
    const v = evalFormula(text, n);
    if (state.verify === "dm") {
      // DM 모드에선 사용자가 입력한 식을 LHS에 강제 적용 (학습용 자유 비교).
      state.selectedLeft = v;
      els.display.innerHTML = `<span class="match">${escapeHtml(text)} → 영역 ${v.toString(2).padStart(1 << n, "0")}</span>`;
    } else {
      state.selectedLeft = v;
      els.display.innerHTML = `<span class="match">${escapeHtml(text)} → 영역 ${v.toString(2).padStart(1 << n, "0")}</span>`;
    }
    els.status.textContent = `식 적용 완료`;
    if (els.formulaHint) {
      els.formulaHint.textContent = "OK";
      els.formulaHint.style.color = "#2E6B4F";
    }
  } catch (e) {
    els.display.innerHTML = `<span class="nomatch">오류: ${escapeHtml(e.message)}</span>`;
    els.status.textContent = "식 오류";
    if (els.formulaHint) {
      els.formulaHint.innerHTML = `<span style="color:#C75D2C">⚠ ${escapeHtml(e.message)}</span> · 사용 예: A ∪ B, (A∩B)ᶜ, A−B, A⊕B`;
    }
  }
  refreshAll();
}

function refreshAll() {
  const n = state.n;
  const dm = state.verify === "dm";
  // 우측 셀 표시 여부
  if (n <= 4) {
    showCanvases();
    if (dm) {
      els.rightCell.style.display = "flex";
      const tex = dmTexLabels(n, state.law);
      els.capLeft.innerHTML = tex.lhs;
      els.capRight.innerHTML = tex.rhs;
    } else {
      els.rightCell.style.display = "none";
      const labels = { 2: "두 집합 — 4개 영역", 3: "세 집합 — 8개 영역", 4: "네 집합 — 16개 영역 (Venn 1880 타원)" };
      els.capLeft.textContent = labels[n] || `${n}집합`;
    }
    paintVenn(els.leftCanvas, state.selectedLeft, n);
    if (dm) paintVenn(els.rightCanvas, state.selectedRight, n);
    if (dm) {
      const same = (state.selectedLeft >>> 0) === (state.selectedRight >>> 0);
      els.display.innerHTML = same
        ? `<span class="match">두 영역이 같습니다 — 드모르간 법칙 검증 ✓</span>`
        : `<span class="nomatch">두 영역이 다릅니다 ✗</span>`;
    }
    // 캔버스 layout-zero 회피
    requestAnimationFrame(() => {
      paintVenn(els.leftCanvas, state.selectedLeft, n);
      if (dm) paintVenn(els.rightCanvas, state.selectedRight, n);
    });
    if (window.renderMathInElement) {
      try { window.renderMathInElement(document.body); } catch (_) {}
    }
  } else {
    // n=4,5: 표 fallback
    showTables();
    if (dm) {
      const tex = dmTexLabels(n, state.law);
      els.tcapLeft.innerHTML = tex.lhs;
      els.tcapRight.innerHTML = tex.rhs;
      // 양쪽에 LHS/RHS 표 + EQUAL? 컬럼은 우측 표에 통합
      renderMembershipTable(els.ttableLeft, state.selectedLeft, n, "LHS");
      const allEq = renderEqualityTable(els.ttableRight, state.selectedLeft, state.selectedRight, n);
      els.display.innerHTML = allEq
        ? `<span class="match">${tex.title} — 모든 영역에서 LHS=RHS ✓</span>`
        : `<span class="nomatch">불일치 영역이 존재합니다 ✗</span>`;
    } else {
      els.tcapLeft.innerHTML = `현재 식 — n=${n}`;
      els.tcapRight.innerHTML = `(드모르간 비교 모드에서만 우측 사용)`;
      renderMembershipTable(els.ttableLeft, state.selectedLeft, n, "값");
      els.ttableRight.innerHTML = `<div style="padding:14px;color:var(--muted);font-size:12px;">법칙 검증 모드 → "드모르간 비교" 선택 시 LHS·RHS 비교 표가 표시됩니다.</div>`;
      els.display.textContent = `n=${n} · sel=${state.selectedLeft >>> 0} · 영역 수 ${1 << n}`;
    }
    if (window.renderMathInElement) {
      try { window.renderMathInElement(document.body); } catch (_) {}
    }
  }
}

// 캔버스 클릭 — 단일 모드에서만 토글
function onCanvasClick(canvas, side) {
  canvas.addEventListener("click", (e) => {
    if (state.verify === "dm") return;
    if (state.n > 4) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const layout = getLayout(state.n, rect.width, rect.height);
    const region = regionAt(layout, x, y);
    if (side === "L") {
      state.selectedLeft ^= (1 << region);
      els.display.textContent = `토글: 영역 ${region.toString(2).padStart(layout.n, "0")} — 전체 mask ${state.selectedLeft.toString(2)}`;
    }
    refreshAll();
  });
}

onCanvasClick(els.leftCanvas, "L");

// 모드 버튼
els.modeSeg.querySelectorAll("button").forEach((b) => {
  b.addEventListener("click", () => setMode(parseInt(b.dataset.mode, 10)));
});

// 검증 토글
els.verifySeg.querySelectorAll("button").forEach((b) => {
  b.addEventListener("click", () => setVerify(b.dataset.verify));
});

// 식 적용
els.applyBtn.addEventListener("click", () => applyFormula(els.formula.value));
els.formula.addEventListener("keydown", (e) => {
  if (e.key === "Enter") applyFormula(els.formula.value);
});

els.clearBtn.addEventListener("click", () => {
  state.selectedLeft = 0;
  state.selectedRight = 0;
  els.display.textContent = "선택된 영역: 없음";
  refreshAll();
});
els.invertBtn.addEventListener("click", () => {
  const n = state.n;
  const all = bigMask(n);
  state.selectedLeft = ((~state.selectedLeft) & all) >>> 0;
  refreshAll();
});

window.addEventListener("resize", () => refreshAll());
new ResizeObserver(() => {
  if (state.n <= 4) refreshAll();
}).observe(els.leftCanvas);

// === 초기화 ===
state.n = 2;
state.verify = "single";
buildPresets(2);
buildLawRow(2);
buildHint(2);
els.modeSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mode === "2"));
els.verifySeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.verify === "single"));
els.rightCell.style.display = "none";
els.capLeft.innerHTML = "두 집합 — 4개 영역 ($A \\cap B$ 미리 표시)";
state.selectedLeft = evalFormula("A & B", 2);
els.formula.value = "A & B";
els.display.innerHTML = `<span class="match">$A \\cap B$ → 초기 데모</span>`;
refreshAll();

// layout-settle
setTimeout(() => refreshAll(), 60);
setTimeout(() => refreshAll(), 220);
setTimeout(() => refreshAll(), 600);

if (window.tame && window.tame?.events) {
  window.tame?.events.on("activate", () => {
    window.tame?.log && window.tame?.log.info && window.tame?.log.info("venn-set-ops activated");
  });
}
