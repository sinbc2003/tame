// 순열·조합 — 트리로 보는 경우의 수 (Tier 1, Archetype A)
// 공통수학1 / 경우의 수 / 순열·조합

const SVG_NS = "http://www.w3.org/2000/svg";

const COLOR = {
  ink: "#3E2C1B",
  curve: "#6B4F2E",
  muted: "#8B7355",
  soft: "#B89A6F",
  primary: "#A57F4C",
  accent: "#C75D2C",
  highlight: "#D4A35C",
  success: "#6B7E4E",
  border: "#E8DCC4",
  surface: "#FFFCF5",
  surface2: "#EFE7D2",
};

// 경로별 색상 팔레트(조합 그룹 시각용)
const GROUP_PALETTE = [
  "#C75D2C", "#6B7E4E", "#A57F4C", "#D4A35C",
  "#6B4F2E", "#B89A6F", "#8B7355", "#3E2C1B",
  "#C29A50", "#7A8B6B", "#9A6B3E", "#54482E",
  "#B4733A", "#5C7A4B", "#8C5530", "#735A38",
  "#A4632E", "#4E6B3E", "#6E4D2E", "#8E7045",
];

const MODE = { SUMPROD: 0, PERM: 1, COMB: 2, REP: 3 };
const MODE_LABEL = ["합·곱 법칙", "순열 P(n,r)", "조합 C(n,r)", "중복순열·중복조합"];

const state = {
  mode: MODE.SUMPROD,
  n: 3,
  r: 2,
  labels: ["A", "B", "C", "D", "E", "F"],
  highlight: true,
  combGroupColor: true,
  repeat: false,
  // 합·곱 법칙
  sumProdMode: "sum", // "sum" | "prod"
  na: 3,
  nb: 2,
  // 단계별 자동 재생
  playing: false,
  playStep: 0, // 표시할 깊이 0..r (0이면 루트만)
  playStartTs: 0,
  playStepMs: 700,
};

// ---------- DOM ----------
const treeSvg = document.getElementById("treeSvg");
const overlay = document.getElementById("overlay");
const legendEl = document.getElementById("legend");
const modeTabs = document.getElementById("modeTabs");

const nSlider = document.getElementById("nSlider");
const nVal = document.getElementById("nVal");
const rSlider = document.getElementById("rSlider");
const rVal = document.getElementById("rVal");
const rGroup = document.getElementById("rGroup");

const sumProdGroup = document.getElementById("sumProdGroup");
const sumProdSeg = document.getElementById("sumProdSeg");
const naSlider = document.getElementById("naSlider");
const naVal = document.getElementById("naVal");
const nbSlider = document.getElementById("nbSlider");
const nbVal = document.getElementById("nbVal");

const labelsInput = document.getElementById("labelsInput");
const tHighlight = document.getElementById("tHighlight");
const tCombGroup = document.getElementById("tCombGroup");
const tRepeat = document.getElementById("tRepeat");
const tRepeatToggleWrap = document.getElementById("tRepeatToggleWrap");

const playBtn = document.getElementById("playBtn");
const resetBtn = document.getElementById("resetBtn");

const formulaMain = document.getElementById("formula-main");
const fSum = document.getElementById("f-sum");
const fProd = document.getElementById("f-prod");
const fPerm = document.getElementById("f-perm");
const fComb = document.getElementById("f-comb");
const fSymm = document.getElementById("f-symm");
const fRPerm = document.getElementById("f-rperm");
const fRComb = document.getElementById("f-rcomb");
const fNow = document.getElementById("f-now");

const statEq = document.getElementById("statEq");
const statVal = document.getElementById("statVal");
const leafCountEl = document.getElementById("leafCount");
const repEq = document.getElementById("repEq");
const repVal = document.getElementById("repVal");

let dirty = true;
function markDirty() { dirty = true; }

// ---------- math helpers ----------
function factorial(n) {
  if (n < 0) return NaN;
  let v = 1;
  for (let i = 2; i <= n; i++) v *= i;
  return v;
}
function permCount(n, r) {
  if (r < 0 || r > n) return 0;
  let v = 1;
  for (let i = 0; i < r; i++) v *= (n - i);
  return v;
}
function combCount(n, r) {
  if (r < 0 || r > n) return 0;
  return permCount(n, r) / factorial(r);
}
function repPermCount(n, r) { return Math.pow(n, r); }
function repCombCount(n, r) {
  // nHr = (n+r-1)Cr
  return combCount(n + r - 1, r);
}

// 모든 순열 (가지치기) — 트리에서 사용
function enumeratePerms(items, r, repeat) {
  const results = [];
  function dfs(path, used) {
    if (path.length === r) { results.push(path.slice()); return; }
    for (let i = 0; i < items.length; i++) {
      if (!repeat && used[i]) continue;
      used[i] = true;
      path.push(i);
      dfs(path, used);
      path.pop();
      used[i] = false;
    }
  }
  dfs([], new Array(items.length).fill(false));
  return results;
}

// 조합 그룹 키 (정렬된 인덱스 배열)
function combKey(indices) {
  return [...indices].sort((a, b) => a - b).join(",");
}

// ---------- SVG helpers ----------
function clearSvg() {
  while (treeSvg.firstChild) treeSvg.removeChild(treeSvg.firstChild);
}
function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function getStageSize() {
  const rect = treeSvg.getBoundingClientRect();
  return { w: Math.max(100, rect.width), h: Math.max(100, rect.height) };
}

// ---------- 트리 데이터 만들기 ----------
// 노드: { idx (item idx, -1=root), depth, x, y, parent, children:[], pathIdxs:[], leaf, groupKey }
const LEAF_CAP = 120;

function buildPermTree(n, r, repeat) {
  const items = state.labels.slice(0, n);
  const root = { idx: -1, depth: 0, parent: null, children: [], pathIdxs: [], leaf: r === 0 };
  // 사전 계산으로 cap 초과 여부 판단
  const totalLeaves = repeat ? Math.pow(n, r) : (function () {
    if (r > n) return 0;
    let v = 1;
    for (let i = 0; i < r; i++) v *= (n - i);
    return v;
  })();

  let leafCount = 0;
  let truncated = false;

  function expand(node) {
    if (node.depth >= r) { node.leaf = true; leafCount++; return; }
    for (let i = 0; i < n; i++) {
      if (!repeat && node.pathIdxs.includes(i)) continue;
      if (leafCount >= LEAF_CAP) {
        truncated = true;
        return;
      }
      const child = {
        idx: i, depth: node.depth + 1, parent: node, children: [],
        pathIdxs: [...node.pathIdxs, i], leaf: false,
      };
      node.children.push(child);
      expand(child);
      if (leafCount >= LEAF_CAP) { truncated = true; return; }
    }
  }
  expand(root);
  return { root, items, totalLeaves, truncated };
}

// 레이아웃: 깊이별 y, 잎의 x를 균등 배치, 내부 노드는 자식 중간점
function layoutTree(root, plotX, plotY, plotW, plotH, depth) {
  // collect leaves
  const leaves = [];
  function dfsLeaves(node) {
    if (node.children.length === 0) leaves.push(node);
    else node.children.forEach(dfsLeaves);
  }
  dfsLeaves(root);

  if (leaves.length === 0) {
    root.x = plotX + plotW / 2;
    root.y = plotY + 30;
    return;
  }

  const totalDepth = Math.max(1, depth);
  const yStep = plotH / (totalDepth + 0.5);
  const usableW = plotW;
  const xStep = usableW / leaves.length;

  leaves.forEach((leaf, i) => {
    leaf.x = plotX + (i + 0.5) * xStep;
    leaf.y = plotY + yStep * (totalDepth + 0.2);
  });

  function setInternalPos(node) {
    if (node.children.length === 0) return;
    node.children.forEach(setInternalPos);
    const xs = node.children.map((c) => c.x);
    node.x = (Math.min(...xs) + Math.max(...xs)) / 2;
    node.y = plotY + yStep * (node.depth + 0.2);
  }
  setInternalPos(root);
}

function nodeColor(d, mode, group) {
  if (mode === MODE.COMB && group !== undefined && state.combGroupColor) {
    return GROUP_PALETTE[group % GROUP_PALETTE.length];
  }
  if (d === 0) return COLOR.curve;
  const palette = [COLOR.curve, COLOR.primary, COLOR.accent, COLOR.highlight, COLOR.success, COLOR.soft];
  return palette[Math.min(d, palette.length - 1)];
}

// ---------- 렌더 ----------
function render() {
  const { w, h } = getStageSize();
  treeSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  treeSvg.setAttribute("width", w);
  treeSvg.setAttribute("height", h);
  clearSvg();

  if (state.mode === MODE.SUMPROD) renderSumProd(w, h);
  else renderTree(w, h);

  updateOverlay();
  updateLegend();
  renderFormulas();
  updateStatus();
}

function renderSumProd(w, h) {
  const padL = 40, padR = 40, padT = 60, padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const a = state.na, b = state.nb;
  const labelsA = state.labels.slice(0, Math.min(a, state.labels.length));
  while (labelsA.length < a) labelsA.push(`A${labelsA.length + 1}`);
  const labelsB = state.labels.slice(a, a + b);
  while (labelsB.length < b) labelsB.push(`B${labelsB.length + 1}`);

  if (state.sumProdMode === "sum") {
    // 두 그루 (A 또는 B)
    drawSubtree(padL, padT, plotW * 0.45, plotH, "A", labelsA, "사건 A");
    drawSubtree(padL + plotW * 0.55, padT, plotW * 0.45, plotH, "B", labelsB, "사건 B");
    // OR 라벨
    const cx = padL + plotW * 0.5;
    const cy = padT + plotH * 0.5;
    const orG = svgEl("g");
    const cBg = svgEl("circle", {
      cx, cy, r: 26,
      fill: COLOR.surface2, stroke: COLOR.success, "stroke-width": 2,
    });
    const txt = svgEl("text", {
      x: cx, y: cy + 1,
      "text-anchor": "middle", "dominant-baseline": "middle",
      "font-family": "Pretendard, sans-serif", "font-size": "16",
      "font-weight": "800", fill: COLOR.success,
    });
    txt.textContent = "또는";
    orG.appendChild(cBg);
    orG.appendChild(txt);
    treeSvg.appendChild(orG);

    // 결과 박스
    const resTxt = `|A| + |B| = ${a} + ${b} = ${a + b}`;
    drawResultBadge(w / 2, h - 18, resTxt, COLOR.success);
  } else {
    // 곱: 단일 트리, 깊이 2 (A 선택 → B 선택)
    const root = { idx: -1, depth: 0, parent: null, children: [], pathIdxs: [], leaf: false };
    for (let i = 0; i < a; i++) {
      const c1 = { idx: i, depth: 1, parent: root, children: [], pathIdxs: [i], leaf: false, label: labelsA[i] };
      for (let j = 0; j < b; j++) {
        const c2 = { idx: j, depth: 2, parent: c1, children: [], pathIdxs: [i, j], leaf: true, label: labelsB[j] };
        c1.children.push(c2);
      }
      root.children.push(c1);
    }
    layoutTree(root, padL + 30, padT, plotW - 60, plotH - 30, 2);

    // step labels (좌측)
    drawStepRail(padL, padT, plotH - 30, ["사건 A 선택", "사건 B 선택"], 2);

    // 엣지
    drawTreeEdges(root, MODE.PERM, null);
    // 노드
    drawTreeNodes(root, MODE.PERM, null, [labelsA, labelsB]);

    // 결과
    const resTxt = `|A| × |B| = ${a} × ${b} = ${a * b}`;
    drawResultBadge(w / 2, h - 18, resTxt, COLOR.accent);
  }
}

function drawSubtree(x, y, w, h, label, items, title) {
  // 단일 단계 트리: 루트 → items.length 잎
  const root = { idx: -1, depth: 0, children: [], pathIdxs: [] };
  items.forEach((lab, i) => {
    root.children.push({ idx: i, depth: 1, children: [], pathIdxs: [i], leaf: true, label: lab });
  });
  layoutTree(root, x, y, w, h - 20, 1);

  // 제목
  const t = svgEl("text", {
    x: x + w / 2, y: y - 10,
    "text-anchor": "middle",
    "font-family": "Pretendard, sans-serif",
    "font-size": "13", "font-weight": "700",
    fill: COLOR.curve,
  });
  t.textContent = `${title} (${items.length}가지)`;
  treeSvg.appendChild(t);

  // 엣지
  root.children.forEach((c) => {
    const path = svgEl("path", {
      d: `M${root.x},${root.y} L${c.x},${c.y}`,
      class: "tree-edge active",
      stroke: COLOR.success,
      "stroke-width": "2",
      fill: "none",
    });
    treeSvg.appendChild(path);
  });

  // 루트 노드
  drawNodeShape(root.x, root.y, label, COLOR.curve, COLOR.surface);
  // 잎 노드
  root.children.forEach((c) => {
    drawNodeShape(c.x, c.y, c.label, COLOR.success, COLOR.surface);
  });
}

// ---------- 일반 트리 렌더 (순열·조합·중복) ----------
function renderTree(w, h) {
  const padL = 50, padR = 30, padT = 30, padB = 50;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const n = state.n;
  let r = state.r;
  if (r > n && !state.repeat) r = n;

  const repeat = (state.mode === MODE.REP) ? state.repeat : false;
  const tree = buildPermTree(n, r, repeat);

  layoutTree(tree.root, padL + 20, padT, plotW - 20, plotH, r);

  // 단계별 자동 재생: playStep까지만 표시
  const showDepth = state.playing
    ? Math.min(r, state.playStep)
    : r;

  // step rail
  const stepLabels = [];
  for (let s = 1; s <= r; s++) {
    const remain = repeat ? n : (n - s + 1);
    stepLabels.push(`${s}단계 — ${remain}가지`);
  }
  drawStepRail(padL, padT, plotH, stepLabels, r);

  // 조합 모드: 잎별 그룹 색
  let leafGroups = null;
  if (state.mode === MODE.COMB) {
    leafGroups = {};
    let gIdx = 0;
    function dfs(node) {
      if (node.children.length === 0) {
        const k = combKey(node.pathIdxs);
        if (!(k in leafGroups)) leafGroups[k] = gIdx++;
      } else node.children.forEach(dfs);
    }
    dfs(tree.root);
  }

  // edges
  drawTreeEdges(tree.root, state.mode, leafGroups, showDepth);
  // nodes
  drawTreeNodes(tree.root, state.mode, leafGroups, [tree.items], showDepth);

  // 잎 cap 초과 경고 (SVG 상단 우측에 텍스트)
  if (tree.truncated) {
    const warn = svgEl("g", { class: "trunc-warn" });
    const bg = svgEl("rect", {
      x: String(w - 280), y: String(padT - 20),
      width: "260", height: "32",
      fill: "rgba(199, 93, 44, 0.10)",
      stroke: COLOR.accent,
      "stroke-width": "1",
      rx: "4",
    });
    warn.appendChild(bg);
    const t = svgEl("text", {
      x: String(w - 270), y: String(padT + 1),
      "font-size": "11",
      "font-family": "'D2Coding', monospace",
      fill: COLOR.accent,
    });
    t.textContent = `잎 ${LEAF_CAP}개 초과 — 일부만 표시 (전체 ${tree.totalLeaves})`;
    warn.appendChild(t);
    treeSvg.appendChild(warn);
  }
}

function drawTreeEdges(root, mode, leafGroups, showDepth) {
  function dfs(node) {
    if (showDepth !== undefined && node.depth >= showDepth) return;
    node.children.forEach((c) => {
      let stroke = COLOR.soft;
      let strokeW = 1.6;
      if (mode === MODE.COMB && leafGroups) {
        // 잎까지 내려가면 leafGroups에 색 매칭. 내부 엣지도 부모 경로 기반
        // 하위 잎 중 하나의 그룹 색
        const leafGroup = findFirstLeafGroup(c, leafGroups);
        if (leafGroup !== undefined && state.combGroupColor) {
          stroke = GROUP_PALETTE[leafGroup % GROUP_PALETTE.length];
          strokeW = 1.8;
        }
      } else if (mode === MODE.PERM || mode === MODE.REP) {
        stroke = COLOR.primary;
        strokeW = 1.8;
      }
      const path = svgEl("path", {
        d: `M${node.x},${node.y} L${c.x},${c.y}`,
        stroke, "stroke-width": String(strokeW),
        fill: "none",
        opacity: "0.85",
      });
      treeSvg.appendChild(path);
      dfs(c);
    });
  }
  dfs(root);
}

function findFirstLeafGroup(node, leafGroups) {
  if (node.children.length === 0) {
    return leafGroups[combKey(node.pathIdxs)];
  }
  return findFirstLeafGroup(node.children[0], leafGroups);
}

function drawTreeNodes(root, mode, leafGroups, labelLists, showDepth) {
  function labelFor(node) {
    // 합·곱(곱) 모드: labelLists는 [A리스트, B리스트], depth로 결정
    if (Array.isArray(labelLists) && labelLists.length > 1) {
      return labelLists[node.depth - 1][node.idx];
    }
    if (Array.isArray(labelLists) && labelLists.length === 1) {
      return labelLists[0][node.idx];
    }
    return node.label || "";
  }

  function dfs(node) {
    if (showDepth !== undefined && node.depth > showDepth) return;
    if (node.depth === 0) {
      drawNodeShape(node.x, node.y, "·", COLOR.curve, COLOR.surface);
    } else {
      const isLeaf = node.children.length === 0;
      let color = nodeColor(node.depth, mode);
      if (mode === MODE.COMB && leafGroups && state.combGroupColor) {
        const leafGroup = findFirstLeafGroup(node, leafGroups);
        if (leafGroup !== undefined) color = GROUP_PALETTE[leafGroup % GROUP_PALETTE.length];
      }
      const fill = isLeaf && state.highlight ? color : COLOR.surface;
      const textColor = isLeaf && state.highlight ? COLOR.surface : color;
      drawNodeShape(node.x, node.y, labelFor(node), color, fill, textColor);
    }
    node.children.forEach(dfs);
  }
  dfs(root);

  // 잎 아래 결과 문자열 표시 (순서 있음 모드/조합 모드)
  if (mode === MODE.PERM || mode === MODE.REP || mode === MODE.COMB) {
    function dfsLeaf(node) {
      if (showDepth !== undefined && node.depth > showDepth) return;
      if (node.children.length === 0 && node.depth > 0) {
        const items = labelLists[0];
        const seq = node.pathIdxs.map((idx) => items[idx]);
        let text;
        if (mode === MODE.COMB) {
          const sortedIdx = [...node.pathIdxs].sort((a, b) => a - b);
          text = "{" + sortedIdx.map((i) => items[i]).join(",") + "}";
        } else {
          text = seq.join("");
        }
        const t = svgEl("text", {
          x: node.x, y: node.y + 14,
          class: "leaf-text",
        });
        t.textContent = text;
        treeSvg.appendChild(t);
      }
      node.children.forEach(dfsLeaf);
    }
    dfsLeaf(root);
  }
}

function drawNodeShape(cx, cy, text, stroke, fill, textColor) {
  const g = svgEl("g", { class: "tree-node" });
  const c = svgEl("circle", {
    cx, cy, r: 12,
    fill: fill || COLOR.surface,
    stroke: stroke || COLOR.ink,
    "stroke-width": "1.4",
  });
  g.appendChild(c);
  if (text) {
    const t = svgEl("text", {
      x: cx, y: cy + 0.5,
      "text-anchor": "middle", "dominant-baseline": "middle",
      "font-family": "D2Coding, monospace",
      "font-size": "11",
      "font-weight": "700",
      fill: textColor || COLOR.ink,
    });
    t.textContent = text;
    g.appendChild(t);
  }
  treeSvg.appendChild(g);
}

function drawStepRail(x, yTop, plotH, stepLabels, depth) {
  const yStep = plotH / (depth + 0.5);
  for (let s = 1; s <= depth; s++) {
    const y = yTop + yStep * (s + 0.2);
    const t = svgEl("text", {
      x: x + 30, y: y - 14,
      class: "tree-axis-label",
    });
    t.textContent = stepLabels[s - 1] || `${s}단계`;
    t.setAttribute("text-anchor", "start");
    treeSvg.appendChild(t);
  }
  const rootLbl = svgEl("text", {
    x: x + 30, y: yTop + 4,
    class: "tree-axis-label",
  });
  rootLbl.textContent = "시작";
  rootLbl.setAttribute("text-anchor", "start");
  treeSvg.appendChild(rootLbl);
}

function drawResultBadge(cx, cy, text, color) {
  const g = svgEl("g");
  const t = svgEl("text", {
    x: cx, y: cy,
    "text-anchor": "middle", "dominant-baseline": "middle",
    "font-family": "D2Coding, monospace",
    "font-size": "13", "font-weight": "800",
    fill: color || COLOR.accent,
  });
  t.textContent = text;
  g.appendChild(t);
  treeSvg.appendChild(g);
}

// ---------- 오버레이 / 레전드 ----------
function updateOverlay() {
  const n = state.n, r = state.r;
  let html = "";
  if (state.mode === MODE.SUMPROD) {
    if (state.sumProdMode === "sum") {
      html = `<span>합의 법칙</span> · |A|=${state.na}, |B|=${state.nb}<br/>결과 <strong>${state.na + state.nb}</strong>`;
    } else {
      html = `<span>곱의 법칙</span> · |A|=${state.na}, |B|=${state.nb}<br/>결과 <strong>${state.na * state.nb}</strong>`;
    }
  } else if (state.mode === MODE.PERM) {
    html = `${"\u2099"}P${"\u1D63"} · n=${n}, r=${r}<br/>P(${n},${r}) = <strong>${permCount(n, r)}</strong>`;
  } else if (state.mode === MODE.COMB) {
    html = `${"\u2099"}C${"\u1D63"} · n=${n}, r=${r}<br/>C(${n},${r}) = P/${factorial(r)} = <strong>${combCount(n, r)}</strong>`;
  } else {
    if (state.repeat) {
      const hCount = repCombCount(n, r);
      html = `중복순열 · n=${n}, r=${r}<br/>` +
             `${"ₙ"}Π${"ᵣ"} = ${n}<sup>${r}</sup> = <strong>${repPermCount(n, r)}</strong>` +
             `<br/><span style="font-size:11px; color:${COLOR.muted}">참고: 중복조합 ${"ₙ"}H${"ᵣ"} = ${"₊"}${"ₙ"}${"₊"}${"ᵣ"}${"₋"}${"₁"}C${"ᵣ"} = <strong>${hCount}</strong> (트리 표현은 중복순열 기준)</span>`;
    } else {
      html = `중복 OFF — 일반 순열 · n=${n}, r=${r}<br/>P(${n},${r}) = <strong>${permCount(n, r)}</strong>`;
    }
  }
  overlay.innerHTML = html;
}

function updateLegend() {
  let rows = "";
  if (state.mode === MODE.SUMPROD) {
    if (state.sumProdMode === "sum") {
      rows += `<div class="row"><span class="seg" style="background:${COLOR.success}"></span> 사건 A 가지</div>`;
      rows += `<div class="row"><span class="seg" style="background:${COLOR.success}"></span> 사건 B 가지</div>`;
      rows += `<div class="row" style="color:${COLOR.muted}">A·B 서로소 → 합치면 A+B</div>`;
    } else {
      rows += `<div class="row"><span class="seg" style="background:${COLOR.primary}"></span> 1단계: A 선택</div>`;
      rows += `<div class="row"><span class="seg" style="background:${COLOR.accent}"></span> 2단계: B 선택</div>`;
      rows += `<div class="row" style="color:${COLOR.muted}">잎 = 모든 (A,B) 쌍</div>`;
    }
  } else if (state.mode === MODE.COMB) {
    rows += `<div class="row"><span class="swatch" style="background:${COLOR.curve}"></span> 같은 색 잎 = 같은 집합</div>`;
    rows += `<div class="row" style="color:${COLOR.muted}">${factorial(state.r)}개의 순열이 1개의 조합</div>`;
  } else if (state.mode === MODE.PERM) {
    rows += `<div class="row"><span class="swatch" style="background:${COLOR.primary}"></span> 잎 = 서로 다른 순서</div>`;
    rows += `<div class="row" style="color:${COLOR.muted}">단계마다 가지가 1씩 감소</div>`;
  } else {
    rows += state.repeat
      ? `<div class="row"><span class="swatch" style="background:${COLOR.accent}"></span> 매 단계 ${state.n}가지 (재사용)</div>`
      : `<div class="row"><span class="swatch" style="background:${COLOR.primary}"></span> 중복 OFF — 일반 순열</div>`;
    rows += `<div class="row" style="color:${COLOR.muted}">토글로 재사용 켜기/끄기</div>`;
  }
  legendEl.innerHTML = rows;
}

// ---------- 수식 ----------
function renderFormulas() {
  if (typeof katex === "undefined") return;
  function rt(el, tex, display) {
    if (!el) return;
    el.innerHTML = "";
    try {
      katex.render(tex, el, { displayMode: !!display, throwOnError: false });
    } catch (e) { el.textContent = tex; }
  }

  rt(fSum, "|A \\cup B| = |A| + |B| \\quad (A \\cap B = \\varnothing)");
  rt(fProd, "|A \\times B| = |A| \\cdot |B|");
  rt(fPerm, "{}_n\\mathrm{P}_r = \\dfrac{n!}{(n-r)!}");
  rt(fComb, "{}_n\\mathrm{C}_r = \\binom{n}{r} = \\dfrac{n!}{r!(n-r)!}");
  rt(fSymm, "{}_n\\mathrm{C}_r = {}_n\\mathrm{C}_{n-r}");
  rt(fRPerm, "{}_n\\Pi_r = n^{r}");
  rt(fRComb, "{}_n\\mathrm{H}_r = {}_{n+r-1}\\mathrm{C}_r");

  // 현재 대입식
  const n = state.n, r = state.r;
  let nowTex = "";
  if (state.mode === MODE.SUMPROD) {
    if (state.sumProdMode === "sum") {
      nowTex = `|A| + |B| = ${state.na} + ${state.nb} = ${state.na + state.nb}`;
    } else {
      nowTex = `|A| \\times |B| = ${state.na} \\cdot ${state.nb} = ${state.na * state.nb}`;
    }
  } else if (state.mode === MODE.PERM) {
    const v = permCount(n, r);
    const seq = [];
    for (let i = 0; i < r; i++) seq.push(String(n - i));
    nowTex = `{}_${n}\\mathrm{P}_${r} = ${seq.join(" \\cdot ")} = ${v}`;
  } else if (state.mode === MODE.COMB) {
    const p = permCount(n, r);
    const c = combCount(n, r);
    nowTex = `{}_${n}\\mathrm{C}_${r} = \\dfrac{{}_${n}\\mathrm{P}_${r}}{${r}!} = \\dfrac{${p}}{${factorial(r)}} = ${c}`;
  } else {
    if (state.repeat) {
      nowTex = `{}_${n}\\Pi_${r} = ${n}^{${r}} = ${repPermCount(n, r)}`;
    } else {
      nowTex = `{}_${n}\\mathrm{P}_${r} = ${permCount(n, r)} \\quad (\\text{중복 OFF})`;
    }
  }
  rt(fNow, nowTex, true);

  // 헤더 박스
  let mainTex = "";
  if (state.mode === MODE.SUMPROD) {
    mainTex = state.sumProdMode === "sum"
      ? "|A \\cup B| = |A| + |B|"
      : "|A \\times B| = |A| \\cdot |B|";
  } else if (state.mode === MODE.PERM) {
    mainTex = `{}_${n}\\mathrm{P}_${r} = ${permCount(n, r)}`;
  } else if (state.mode === MODE.COMB) {
    mainTex = `{}_${n}\\mathrm{C}_${r} = ${combCount(n, r)}`;
  } else {
    mainTex = state.repeat
      ? `{}_${n}\\Pi_${r} = ${repPermCount(n, r)}`
      : `{}_${n}\\mathrm{P}_${r} = ${permCount(n, r)}`;
  }
  rt(formulaMain, mainTex, false);
}

function updateStatus() {
  const n = state.n, r = state.r;
  let eq = "", val = "", repE = "", repV = "";
  let leafCnt = 0;

  if (state.mode === MODE.SUMPROD) {
    if (state.sumProdMode === "sum") {
      eq = `|A|+|B| = ${state.na}+${state.nb}`;
      val = String(state.na + state.nb);
      leafCnt = state.na + state.nb;
      repE = "각 가지 = 각 사건";
      repV = String(state.na + state.nb);
    } else {
      eq = `|A|·|B| = ${state.na}×${state.nb}`;
      val = String(state.na * state.nb);
      leafCnt = state.na * state.nb;
      repE = "잎 = (a,b) 쌍";
      repV = String(state.na * state.nb);
    }
  } else if (state.mode === MODE.PERM) {
    const v = permCount(n, r);
    eq = `P(${n},${r}) = ${n}!/(${n}−${r})!`;
    val = String(v);
    leafCnt = v;
    repE = "서로 다른 순서";
    repV = String(v);
  } else if (state.mode === MODE.COMB) {
    const p = permCount(n, r);
    const c = combCount(n, r);
    eq = `C(${n},${r}) = P/${r}! = ${p}/${factorial(r)}`;
    val = String(c);
    leafCnt = p;
    repE = `같은 집합 ${factorial(r)}개씩 묶음`;
    repV = String(c);
  } else {
    if (state.repeat) {
      const v = repPermCount(n, r);
      eq = `${n}^${r}`;
      val = String(v);
      leafCnt = v;
      repE = "중복순열 (재사용)";
      repV = String(v);
    } else {
      const v = permCount(n, r);
      eq = `P(${n},${r})`;
      val = String(v);
      leafCnt = v;
      repE = "중복 OFF";
      repV = String(v);
    }
  }
  statEq.textContent = eq;
  statVal.textContent = val;
  leafCountEl.textContent = String(leafCnt);
  repEq.textContent = repE;
  repVal.textContent = repV;
}

// ---------- 모드 전환 / UI 동기 ----------
function setMode(m) {
  state.mode = ((m % 4) + 4) % 4;
  // 탭 활성
  modeTabs.querySelectorAll(".ea-tab").forEach((t, i) => {
    t.classList.toggle("active", i === state.mode);
  });
  // 슬라이더 표시
  if (state.mode === MODE.SUMPROD) {
    rGroup.style.display = "none";
    sumProdGroup.style.display = "";
    tRepeatToggleWrap.style.display = "none";
  } else {
    sumProdGroup.style.display = "none";
    rGroup.style.display = "";
    tRepeatToggleWrap.style.display = (state.mode === MODE.REP) ? "" : "none";
  }
  // r 슬라이더 max 갱신
  updateRMax();
  stopPlay();
  markDirty();
  saveState();
}

function updateRMax() {
  const max = state.repeat ? 4 : Math.min(state.n, 4);
  rSlider.max = max;
  if (state.r > max) state.r = max;
  rSlider.value = state.r;
  rVal.textContent = state.r;
}

function syncControls() {
  nSlider.value = state.n;
  nVal.textContent = state.n;
  rSlider.value = state.r;
  rVal.textContent = state.r;
  naSlider.value = state.na;
  naVal.textContent = state.na;
  nbSlider.value = state.nb;
  nbVal.textContent = state.nb;
  labelsInput.value = state.labels.join(",");
  tHighlight.checked = state.highlight;
  tCombGroup.checked = state.combGroupColor;
  tRepeat.checked = state.repeat;
  sumProdSeg.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("on", b.dataset.sp === state.sumProdMode);
  });
}

// ---------- 자동 재생 ----------
function startPlay() {
  if (state.mode === MODE.SUMPROD) return;
  state.playing = true;
  state.playStep = 0;
  state.playStartTs = performance.now();
  playBtn.textContent = "⏸ 정지";
  markDirty();
  loopPlay();
}
function stopPlay() {
  state.playing = false;
  state.playStep = state.r;
  playBtn.textContent = "▶ 단계별 자동";
  markDirty();
}
function loopPlay() {
  if (!state.playing) return;
  const elapsed = performance.now() - state.playStartTs;
  const step = Math.min(state.r, Math.floor(elapsed / state.playStepMs) + 1);
  if (step !== state.playStep) {
    state.playStep = step;
    markDirty();
  }
  if (step >= state.r) {
    setTimeout(() => stopPlay(), 600);
    return;
  }
  requestAnimationFrame(loopPlay);
}

// ---------- 영속화 ----------
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  await window.tame.storage.set("permutation-tree:state", {
    mode: state.mode, n: state.n, r: state.r,
    na: state.na, nb: state.nb, sumProdMode: state.sumProdMode,
    labels: state.labels, repeat: state.repeat,
    highlight: state.highlight, combGroupColor: state.combGroupColor,
  });
}

// ---------- 리스너 ----------
nSlider.addEventListener("input", () => {
  state.n = parseInt(nSlider.value, 10);
  nVal.textContent = state.n;
  updateRMax();
  markDirty(); saveState();
});
rSlider.addEventListener("input", () => {
  state.r = parseInt(rSlider.value, 10);
  rVal.textContent = state.r;
  markDirty(); saveState();
});
naSlider.addEventListener("input", () => {
  state.na = parseInt(naSlider.value, 10);
  naVal.textContent = state.na;
  markDirty(); saveState();
});
nbSlider.addEventListener("input", () => {
  state.nb = parseInt(nbSlider.value, 10);
  nbVal.textContent = state.nb;
  markDirty(); saveState();
});

modeTabs.addEventListener("click", (e) => {
  const t = e.target.closest(".ea-tab");
  if (!t) return;
  setMode(parseInt(t.dataset.mode, 10));
});

sumProdSeg.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  state.sumProdMode = b.dataset.sp;
  syncControls();
  markDirty(); saveState();
});

labelsInput.addEventListener("input", () => {
  const raw = labelsInput.value.split(",").map((s) => s.trim()).filter(Boolean);
  if (raw.length >= 2) {
    state.labels = raw.slice(0, 8);
    while (state.labels.length < 6) {
      state.labels.push(String.fromCharCode(65 + state.labels.length));
    }
    // labels 변경은 트리 라벨에 즉시 반영되어야 하므로 렌더를 즉시 호출
    // (일반 markDirty 경로는 KaTeX 렌더가 한 박자 늦어 보일 수 있음)
    render();
    saveState();
  }
});

tHighlight.addEventListener("change", () => {
  state.highlight = tHighlight.checked;
  markDirty(); saveState();
});
tCombGroup.addEventListener("change", () => {
  state.combGroupColor = tCombGroup.checked;
  markDirty(); saveState();
});
tRepeat.addEventListener("change", () => {
  state.repeat = tRepeat.checked;
  updateRMax();
  markDirty(); saveState();
});

playBtn.addEventListener("click", () => {
  if (state.playing) stopPlay(); else startPlay();
});

resetBtn.addEventListener("click", () => resetAll());

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { e.preventDefault(); setMode(0); }
  else if (e.key === "2") { e.preventDefault(); setMode(1); }
  else if (e.key === "3") { e.preventDefault(); setMode(2); }
  else if (e.key === "4") { e.preventDefault(); setMode(3); }
  else if (e.key === "ArrowLeft") {
    e.preventDefault();
    state.n = Math.max(2, state.n - 1);
    syncControls(); updateRMax(); markDirty(); saveState();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    state.n = Math.min(6, state.n + 1);
    syncControls(); updateRMax(); markDirty(); saveState();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    const max = state.repeat ? 4 : Math.min(state.n, 4);
    state.r = Math.min(max, state.r + 1);
    syncControls(); markDirty(); saveState();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    state.r = Math.max(1, state.r - 1);
    syncControls(); markDirty(); saveState();
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    if (state.playing) stopPlay(); else startPlay();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetAll();
  }
});

window.addEventListener("resize", () => markDirty());

// ---------- 리셋 ----------
function resetAll() {
  state.mode = MODE.SUMPROD;
  state.n = 3; state.r = 2;
  state.na = 3; state.nb = 2;
  state.sumProdMode = "sum";
  state.labels = ["A", "B", "C", "D", "E", "F"];
  state.highlight = true;
  state.combGroupColor = true;
  state.repeat = false;
  stopPlay();
  syncControls();
  setMode(state.mode);
  markDirty();
}

// ---------- rAF 루프 ----------
function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- 활성화 ----------
if (window.tame && window.tame.events) {
  window.tame.events.on("activate", async () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    const saved = await window.tame.storage.get("permutation-tree:state");
    if (saved && typeof saved === "object") {
      if (typeof saved.mode === "number") state.mode = saved.mode;
      if (typeof saved.n === "number") state.n = saved.n;
      if (typeof saved.r === "number") state.r = saved.r;
      if (typeof saved.na === "number") state.na = saved.na;
      if (typeof saved.nb === "number") state.nb = saved.nb;
      if (typeof saved.sumProdMode === "string") state.sumProdMode = saved.sumProdMode;
      if (Array.isArray(saved.labels)) state.labels = saved.labels;
      if (typeof saved.repeat === "boolean") state.repeat = saved.repeat;
      if (typeof saved.highlight === "boolean") state.highlight = saved.highlight;
      if (typeof saved.combGroupColor === "boolean") state.combGroupColor = saved.combGroupColor;
    }
    syncControls();
    setMode(state.mode);
  });
}

// 초기
syncControls();
setMode(state.mode);
loop();
