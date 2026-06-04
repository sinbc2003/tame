// 상관 ≠ 인과 (Tier 1 .eduapp) — Archetype D 모노 그리드
// 강한 상관이 인과를 의미하지 않음을 4 사례 산점도와 혼란변수 분리로 시각화

const COLORS = {
  paper: "#FCF8EB",
  paper2: "#F3EBD2",
  ink: "#2D2317",
  inkSoft: "#4A3A28",
  muted: "#7A6A52",
  accent: "#B85A2C",
  accentSoft: "#D4A35C",
  sage: "#6B7E4E",
  hot: "#C75D2C",
  cool: "#4A6B8A",
  grid: "rgba(45, 35, 23, 0.10)",
};

// === 사례 정의 ===
// 각 사례마다 데이터 생성기를 둔다. 시드 PRNG로 재현 가능.
// 혼란변수 그룹은 `group: 0|1` (예: 여름/겨울)로 표시.
const SAMPLE_SIZES = [50, 200, 500];

const CASES = [
  {
    id: "icecream",
    title: "사례 1 — 아이스크림 판매 ↔ 익사 사고",
    xLabel: "아이스크림 판매량 (kg/일)",
    yLabel: "익사 사고 건수 (월)",
    groupLabels: ["여름(고온)", "겨울(저온)"],
    confounder: "여름 기온",
    causalText: "거짓 — 혼란변수 = 여름 기온",
    causalSub: "더우면 아이스크림 판매↑, 더우면 수영↑→익사↑",
    description: "양변수 모두 '여름 기온'에 의해 동시 변동. 같은 기온 그룹 내에서는 상관이 거의 없다.",
    generate(rng, n) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        // 그룹: 0 = 여름, 1 = 겨울 (대략 5:5)
        const isSummer = rng() < 0.5;
        const group = isSummer ? 0 : 1;
        // 여름이면 둘 다 평균 큼, 겨울이면 둘 다 평균 작음 → 강한 상관 발생
        if (isSummer) {
          const base = 60 + rng() * 35; // x: 60~95
          const xn = base + (rng() - 0.5) * 12;
          // 같은 기온대 내에서는 거의 무관: y는 그 그룹의 평균 근처 + 약한 노이즈
          const yMean = 12 + (xn - 75) * 0.04; // 그룹 내 슬로프 거의 0
          const yn = yMean + (rng() - 0.5) * 5;
          pts.push({ x: xn, y: yn, g: group });
        } else {
          const base = 5 + rng() * 30; // x: 5~35
          const xn = base + (rng() - 0.5) * 8;
          const yMean = 2 + (xn - 20) * 0.03;
          const yn = yMean + (rng() - 0.5) * 4;
          pts.push({ x: xn, y: yn, g: group });
        }
      }
      return pts;
    },
  },
  {
    id: "shoe",
    title: "사례 2 — 신발 크기 ↔ 독해력 (어린이)",
    xLabel: "신발 크기 (mm)",
    yLabel: "독해력 점수",
    groupLabels: ["고학년(11~13세)", "저학년(6~8세)"],
    confounder: "나이",
    causalText: "거짓 — 혼란변수 = 나이",
    causalSub: "나이↑ → 신발 크기↑, 나이↑ → 독해력↑",
    description: "나이가 두 변수의 공통 원인. 같은 나이대에서는 상관이 약함.",
    generate(rng, n) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const older = rng() < 0.5;
        if (older) {
          const xn = 235 + rng() * 35 + (rng() - 0.5) * 10;
          const yMean = 75 + (xn - 250) * 0.1;
          const yn = yMean + (rng() - 0.5) * 12;
          pts.push({ x: xn, y: yn, g: 0 });
        } else {
          const xn = 175 + rng() * 25 + (rng() - 0.5) * 8;
          const yMean = 45 + (xn - 187) * 0.1;
          const yn = yMean + (rng() - 0.5) * 10;
          pts.push({ x: xn, y: yn, g: 1 });
        }
      }
      return pts;
    },
  },
  {
    id: "tv",
    title: "사례 3 — TV 시청량 ↔ 시력 저하",
    xLabel: "TV 시청 시간 (시간/일)",
    yLabel: "시력 저하 지수 (0~10)",
    groupLabels: ["취약 환경", "안정 환경"],
    confounder: "가정 환경",
    causalText: "복합 — 혼란변수 = 가정 환경",
    causalSub: "환경 요인이 TV·시력 모두에 영향",
    description: "가정 환경(독서량·조명·식습관 등)이 두 변수에 동시 영향. 같은 환경 그룹 내 상관 약화.",
    generate(rng, n) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const stress = rng() < 0.5;
        if (stress) {
          const xn = 4.5 + rng() * 3.5 + (rng() - 0.5) * 0.8;
          const yMean = 6.5 + (xn - 6) * 0.2;
          const yn = yMean + (rng() - 0.5) * 1.3;
          pts.push({ x: xn, y: Math.max(0, Math.min(10, yn)), g: 0 });
        } else {
          const xn = 0.5 + rng() * 2.5 + (rng() - 0.5) * 0.6;
          const yMean = 2 + (xn - 1.5) * 0.2;
          const yn = yMean + (rng() - 0.5) * 1.0;
          pts.push({ x: xn, y: Math.max(0, Math.min(10, yn)), g: 1 });
        }
      }
      return pts;
    },
  },
  {
    id: "smoking",
    title: "사례 4 — 흡연량 ↔ 폐암 발생률 (인과 O)",
    xLabel: "흡연 갑수 (갑/일)",
    yLabel: "폐암 발생률 (인구 10만 명당)",
    groupLabels: ["고연령(50+)", "저연령(<50)"],
    confounder: "(연령은 부분 영향이지만 핵심 인과는 흡연 자체)",
    causalText: "참 — 인과 관계 (생물학적 메커니즘 입증)",
    causalSub: "타르·니코틴이 폐세포 DNA 손상 → 발암",
    description: "연령 그룹을 나눠도 그룹 내에서 흡연-폐암 양의 상관이 유지됨. 메커니즘이 입증된 실제 인과 사례.",
    generate(rng, n) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const older = rng() < 0.5;
        // 흡연량 x: 0~2.5갑/일
        const x = rng() * 2.5;
        // 기저 발생률: 고연령 20, 저연령 6 + 흡연 효과 (그룹 내에서도 강한 양의 상관)
        const baseY = older ? 20 : 6;
        const yMean = baseY + x * 35; // 흡연량 1갑 증가당 발생률 ~35 증가
        const yn = Math.max(0, yMean + (rng() - 0.5) * 12);
        pts.push({ x, y: yn, g: older ? 0 : 1 });
      }
      return pts;
    },
  },
  {
    id: "random",
    title: "사례 5 — 우연의 가짜 상관",
    xLabel: "변수 X (무관)",
    yLabel: "변수 Y (무관)",
    groupLabels: ["—", "—"],
    confounder: "(없음 — 우연)",
    causalText: "우연 — 인과 없음",
    causalSub: "시드를 바꾸면 r 값이 출렁임",
    description: "두 변수는 독립이지만, 작은 표본에서는 우연히 큰 r이 나타날 수 있다.",
    generate(rng, n) {
      // 진짜로 독립인 두 정규변수. n이 작을수록 우연 r 출렁임 큼.
      const pts = [];
      for (let i = 0; i < n; i++) {
        const u1 = Math.max(1e-9, rng());
        const u2 = rng();
        const u3 = Math.max(1e-9, rng());
        const u4 = rng();
        // Box-Muller (간이)
        const x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        const y = Math.sqrt(-2 * Math.log(u3)) * Math.cos(2 * Math.PI * u4);
        pts.push({ x: 50 + x * 12, y: 50 + y * 12, g: i % 2 });
      }
      return pts;
    },
  },
];

// === DOM ===
const scatter = document.getElementById("scatter");
const sctx = scatter.getContext("2d");
const stageTitle = document.getElementById("stageTitle");
const stageMeta = document.getElementById("stageMeta");

const caseBtns = document.querySelectorAll(".case-btn");
const colorToggle = document.getElementById("colorToggle");
const splitToggle = document.getElementById("splitToggle");
const regressionToggle = document.getElementById("regressionToggle");
const sampleSlider = document.getElementById("sampleSlider");
const sampleVal = document.getElementById("sampleVal");
const seedSlider = document.getElementById("seedSlider");
const seedVal = document.getElementById("seedVal");
const newSeedBtn = document.getElementById("newSeedBtn");
const legend = document.getElementById("legend");

// === 상태 ===
const state = {
  caseIdx: 0,
  sampleIdx: 0,
  seed: 42,
  showColor: true,
  showSplit: false,
  showRegression: true,
  pts: [],
};

// === 시드 PRNG ===
function seededRandom(seed) {
  let s = seed >>> 0;
  if (s === 0) s = 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// === 캔버스 DPR ===
function fitCanvas(c, ctx) {
  const rect = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(2, Math.floor(rect.width));
  const h = Math.max(2, Math.floor(rect.height));
  if (c.width !== w * dpr || c.height !== h * dpr) {
    c.width = w * dpr;
    c.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

// === 통계 계산 ===
function statsOf(pts) {
  const n = pts.length;
  if (n < 2) return null;
  let sx = 0, sy = 0;
  for (const p of pts) { sx += p.x; sy += p.y; }
  const mx = sx / n, my = sy / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of pts) {
    const dx = p.x - mx, dy = p.y - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  const cov = sxy / n;
  const varX = sxx / n;
  const varY = syy / n;
  const sX = Math.sqrt(varX);
  const sY = Math.sqrt(varY);
  const r = (sX > 1e-9 && sY > 1e-9) ? cov / (sX * sY) : 0;
  // 회귀계수
  const b = sxx > 1e-9 ? sxy / sxx : 0;
  const a = my - b * mx;
  return { n, mx, my, sX, sY, cov, r, a, b };
}

// === 데이터 재생성 ===
function regenerateData() {
  const c = CASES[state.caseIdx];
  const n = SAMPLE_SIZES[state.sampleIdx];
  const rng = seededRandom(state.seed * 9301 + state.caseIdx * 49297 + 233);
  state.pts = c.generate(rng, n);
}

// === 좌표 변환 ===
function viewBounds(pts) {
  let xmn = Infinity, xmx = -Infinity, ymn = Infinity, ymx = -Infinity;
  for (const p of pts) {
    if (p.x < xmn) xmn = p.x;
    if (p.x > xmx) xmx = p.x;
    if (p.y < ymn) ymn = p.y;
    if (p.y > ymx) ymx = p.y;
  }
  if (!isFinite(xmn)) { xmn = 0; xmx = 1; ymn = 0; ymx = 1; }
  const xPad = (xmx - xmn) * 0.08 || 1;
  const yPad = (ymx - ymn) * 0.12 || 1;
  return {
    xMin: xmn - xPad, xMax: xmx + xPad,
    yMin: ymn - yPad, yMax: ymx + yPad,
  };
}

// === 렌더: 산점도 ===
function renderScatter() {
  const { w, h } = fitCanvas(scatter, sctx);
  const ctx = sctx;
  ctx.clearRect(0, 0, w, h);

  if (state.pts.length === 0) return;

  const padL = 64, padR = 24, padT = 28, padB = 56;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const x0 = padL, x1 = w - padR;
  const y0 = h - padB, y1 = padT;

  const cur = CASES[state.caseIdx];
  const bounds = viewBounds(state.pts);
  const xToPx = (xv) => x0 + ((xv - bounds.xMin) / (bounds.xMax - bounds.xMin)) * innerW;
  const yToPx = (yv) => y0 - ((yv - bounds.yMin) / (bounds.yMax - bounds.yMin)) * innerH;

  // === 분리 모드: 두 그룹을 좌우로 나눠 별도 산점도 그리기 ===
  if (state.showSplit && cur.id !== "random") {
    drawSplitView(ctx, w, h, padL, padR, padT, padB, cur);
    return;
  }

  // 그리드 (옅은 가로/세로선)
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const ticks = 6;
  for (let i = 0; i <= ticks; i++) {
    const py = y0 + (y1 - y0) * (i / ticks);
    ctx.moveTo(x0, py); ctx.lineTo(x1, py);
    const px = x0 + (x1 - x0) * (i / ticks);
    ctx.moveTo(px, y0); ctx.lineTo(px, y1);
  }
  ctx.stroke();

  // 축
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
  ctx.moveTo(x0, y0); ctx.lineTo(x0, y1);
  ctx.stroke();

  // 축 눈금
  ctx.fillStyle = COLORS.muted;
  ctx.font = "10px D2Coding, monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let i = 0; i <= ticks; i++) {
    const v = bounds.xMin + (bounds.xMax - bounds.xMin) * (i / ticks);
    const px = x0 + innerW * (i / ticks);
    ctx.strokeStyle = COLORS.ink;
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + 4); ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(formatNum(v), px, y0 + 6);
  }
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let i = 0; i <= ticks; i++) {
    const v = bounds.yMin + (bounds.yMax - bounds.yMin) * (i / ticks);
    const py = y0 + (y1 - y0) * (i / ticks);
    ctx.strokeStyle = COLORS.ink;
    ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 - 4, py); ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(formatNum(v), x0 - 6, py);
  }

  // 축 라벨
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = "11px D2Coding, monospace";
  ctx.fillText(cur.xLabel, padL + innerW / 2, h - 16);
  ctx.save();
  ctx.translate(16, padT + innerH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(cur.yLabel, 0, 0);
  ctx.restore();

  // 점들
  for (const p of state.pts) {
    const px = xToPx(p.x), py = yToPx(p.y);
    let fill = COLORS.muted;
    if (state.showColor && cur.id !== "random") {
      fill = (p.g === 0) ? COLORS.hot : COLORS.cool;
    } else if (cur.id === "random") {
      fill = COLORS.muted;
    }
    ctx.fillStyle = fill;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 회귀선 (전체)
  if (state.showRegression) {
    const s = statsOf(state.pts);
    if (s) {
      const xa = bounds.xMin, xb = bounds.xMax;
      const ya = s.a + s.b * xa, yb = s.a + s.b * xb;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xToPx(xa), yToPx(ya));
      ctx.lineTo(xToPx(xb), yToPx(yb));
      ctx.stroke();
      // r 큰 글씨
      drawBigR(ctx, w, h, s.r, padR, padT);
    }
  }

  // 색칠 모드일 때 그룹별 회귀선도 옅게 (split off일 때)
  if (state.showRegression && state.showColor && cur.id !== "random") {
    const groups = splitGroups(state.pts);
    for (let g = 0; g < 2; g++) {
      const sg = statsOf(groups[g]);
      if (!sg) continue;
      const xa = bounds.xMin, xb = bounds.xMax;
      const ya = sg.a + sg.b * xa, yb = sg.a + sg.b * xb;
      ctx.strokeStyle = (g === 0) ? COLORS.hot : COLORS.cool;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(xToPx(xa), yToPx(ya));
      ctx.lineTo(xToPx(xb), yToPx(yb));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  // 메시지
  stageTitle.textContent = cur.title;
  stageMeta.textContent = cur.description;
}

function splitGroups(pts) {
  const a = [], b = [];
  for (const p of pts) {
    if (p.g === 0) a.push(p); else b.push(p);
  }
  return [a, b];
}

function drawBigR(ctx, w, h, r, padR, padT) {
  ctx.save();
  ctx.fillStyle = COLORS.accent;
  ctx.font = "bold 26px D2Coding, monospace";
  ctx.textAlign = "right"; ctx.textBaseline = "top";
  ctx.fillText(`r = ${r.toFixed(3)}`, w - padR - 6, padT + 4);
  ctx.font = "11px D2Coding, monospace";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(`r² = ${(r * r).toFixed(3)}`, w - padR - 6, padT + 36);
  ctx.restore();
}

function drawSplitView(ctx, w, h, padL, padR, padT, padB, cur) {
  // 두 그룹을 좌우로 분리해 그리기
  const groups = splitGroups(state.pts);
  const titles = cur.groupLabels;
  const colors = [COLORS.hot, COLORS.cool];

  const gap = 24;
  const halfW = (w - padL - padR - gap) / 2;
  const innerH = h - padT - padB;

  for (let g = 0; g < 2; g++) {
    const pts = groups[g];
    if (pts.length === 0) continue;
    const ox = padL + g * (halfW + gap);
    const oy = padT;

    const bounds = viewBounds(pts);
    const xToPx = (xv) => ox + ((xv - bounds.xMin) / (bounds.xMax - bounds.xMin)) * halfW;
    const yToPx = (yv) => (oy + innerH) - ((yv - bounds.yMin) / (bounds.yMax - bounds.yMin)) * innerH;

    // 패널 보더
    ctx.strokeStyle = colors[g];
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ox + 0.5, oy + 0.5, halfW - 1, innerH - 1);

    // 그리드
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const ticks = 5;
    for (let i = 1; i < ticks; i++) {
      const py = oy + innerH * (i / ticks);
      ctx.moveTo(ox, py); ctx.lineTo(ox + halfW, py);
      const px = ox + halfW * (i / ticks);
      ctx.moveTo(px, oy); ctx.lineTo(px, oy + innerH);
    }
    ctx.stroke();

    // 점
    for (const p of pts) {
      ctx.fillStyle = colors[g];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(xToPx(p.x), yToPx(p.y), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 회귀선
    const s = statsOf(pts);
    if (s && state.showRegression) {
      const xa = bounds.xMin, xb = bounds.xMax;
      const ya = s.a + s.b * xa, yb = s.a + s.b * xb;
      ctx.strokeStyle = colors[g];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xToPx(xa), yToPx(ya));
      ctx.lineTo(xToPx(xb), yToPx(yb));
      ctx.stroke();
    }

    // 그룹 r
    ctx.fillStyle = colors[g];
    ctx.font = "bold 18px D2Coding, monospace";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(`r = ${s ? s.r.toFixed(3) : "—"}`, ox + 8, oy + 8);
    ctx.font = "11px D2Coding, monospace";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(titles[g] + ` (n=${pts.length})`, ox + 8, oy + 32);
  }

  // 안내 텍스트
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = "11px D2Coding, monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(`혼란변수(${cur.confounder})로 분리 → 그룹 내 상관은 약하다`, w / 2, h - 18);

  stageTitle.textContent = cur.title + " — 분리 모드";
  stageMeta.textContent = "그룹 내 상관이 약해진다면 전체 $r$은 혼란변수에 의한 가짜 상관일 수 있다.";
}

// === 숫자 포맷 ===
function formatNum(v) {
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

// === 수식 렌더 ===
function renderFormulas() {
  if (!window.katex) return;

  const cur = CASES[state.caseIdx];
  const sAll = statsOf(state.pts);
  const groups = splitGroups(state.pts);
  const sA = statsOf(groups[0]);
  const sB = statsOf(groups[1]);

  const setEq = (id, tex) => {
    const el = document.getElementById(id);
    if (!el) return;
    try {
      katex.render(tex, el, { throwOnError: false });
    } catch (e) {}
  };

  setEq("eqCov", String.raw`\text{Cov}(X,Y)=E[(X-\mu_X)(Y-\mu_Y)]`);
  setEq("eqR", String.raw`r=\dfrac{\text{Cov}(X,Y)}{\sigma_X\,\sigma_Y}`);
  setEq("eqB", String.raw`b=r\cdot\dfrac{\sigma_Y}{\sigma_X}`);
  setEq("eqLine", String.raw`y=a+bx`);
  setEq("eqR2", String.raw`r^{2}\;\text{(설명력)}`);

  if (sAll) {
    setEq("eqRobs", String.raw`r=${sAll.r.toFixed(3)},\ r^{2}=${(sAll.r * sAll.r).toFixed(3)}`);
  } else {
    setEq("eqRobs", String.raw`r=\text{—}`);
  }

  if (cur.id === "random") {
    setEq("eqRgrp", String.raw`\text{(그룹 없음)}`);
  } else if (sA && sB) {
    setEq(
      "eqRgrp",
      String.raw`r_{${groupTeX(cur.groupLabels[0])}}=${sA.r.toFixed(3)},\ \ r_{${groupTeX(cur.groupLabels[1])}}=${sB.r.toFixed(3)}`,
    );
  } else {
    setEq("eqRgrp", String.raw`\text{—}`);
  }
}

function groupTeX(label) {
  // KaTeX의 _아래첨자엔 공백/한글 OK이지만 \text로 래핑
  return `\\text{${label.replace(/[\\{}]/g, "")}}`;
}

// === 상태 카드 ===
function renderStatus() {
  const cur = CASES[state.caseIdx];
  const sAll = statsOf(state.pts);

  document.getElementById("vCase").textContent = cur.id;
  document.getElementById("vCaseSub").textContent = cur.confounder;
  document.getElementById("vN").textContent = state.pts.length.toString();

  if (sAll) {
    document.getElementById("vR").textContent = sAll.r.toFixed(3);
    document.getElementById("vR2").textContent = (sAll.r * sAll.r).toFixed(3);
  } else {
    document.getElementById("vR").textContent = "—";
    document.getElementById("vR2").textContent = "—";
  }

  document.getElementById("vRsub").textContent = state.showSplit ? "전체(분리 표시 중)" : "전체";

  document.getElementById("vCausal").textContent = cur.causalText;
  document.getElementById("vCausalSub").textContent = cur.causalSub;

  // legend 표시 갱신
  if (cur.id === "random") {
    legend.innerHTML = `<span><span class="swatch gray"></span>독립 표본 (그룹 없음)</span>`;
  } else {
    legend.innerHTML = `
      <span><span class="swatch gray"></span>전체</span>
      <span><span class="swatch hot"></span>${cur.groupLabels[0]}</span>
      <span><span class="swatch cool"></span>${cur.groupLabels[1]}</span>`;
  }
}

// === dirty + rAF ===
let dirty = true;
function markDirty() { dirty = true; }
function loop() {
  if (dirty) {
    renderScatter();
    renderFormulas();
    renderStatus();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === UI 바인딩 ===
function setCase(idx) {
  state.caseIdx = idx;
  caseBtns.forEach((b) => b.classList.toggle("active", parseInt(b.dataset.case, 10) === idx));
  regenerateData();
  saveState();
  markDirty();
}

caseBtns.forEach((b) => {
  b.addEventListener("click", () => setCase(parseInt(b.dataset.case, 10)));
});

colorToggle.addEventListener("change", () => {
  state.showColor = colorToggle.checked;
  saveState();
  markDirty();
});

splitToggle.addEventListener("change", () => {
  state.showSplit = splitToggle.checked;
  saveState();
  markDirty();
});

regressionToggle.addEventListener("change", () => {
  state.showRegression = regressionToggle.checked;
  saveState();
  markDirty();
});

sampleSlider.addEventListener("input", () => {
  state.sampleIdx = parseInt(sampleSlider.value, 10);
  sampleVal.textContent = String(SAMPLE_SIZES[state.sampleIdx]);
  regenerateData();
  saveState();
  markDirty();
});

seedSlider.addEventListener("input", () => {
  state.seed = parseInt(seedSlider.value, 10);
  seedVal.textContent = String(state.seed);
  regenerateData();
  saveState();
  markDirty();
});

newSeedBtn.addEventListener("click", () => {
  state.seed = 1 + Math.floor(Math.random() * 100);
  seedSlider.value = String(state.seed);
  seedVal.textContent = String(state.seed);
  regenerateData();
  saveState();
  markDirty();
});

// === 키보드 ===
document.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) return;

  if (e.key >= "1" && e.key <= "5") {
    setCase(parseInt(e.key, 10) - 1);
  } else if (e.key === "c" || e.key === "C") {
    state.showColor = !state.showColor;
    colorToggle.checked = state.showColor;
    saveState(); markDirty();
  } else if (e.key === "d" || e.key === "D") {
    state.showSplit = !state.showSplit;
    splitToggle.checked = state.showSplit;
    saveState(); markDirty();
  } else if (e.key === "s" || e.key === "S") {
    state.seed = 1 + Math.floor(Math.random() * 100);
    seedSlider.value = String(state.seed);
    seedVal.textContent = String(state.seed);
    regenerateData();
    saveState(); markDirty();
  } else if (e.key === "ArrowLeft") {
    if (state.sampleIdx > 0) {
      state.sampleIdx--;
      sampleSlider.value = String(state.sampleIdx);
      sampleVal.textContent = String(SAMPLE_SIZES[state.sampleIdx]);
      regenerateData();
      saveState(); markDirty();
    }
  } else if (e.key === "ArrowRight") {
    if (state.sampleIdx < SAMPLE_SIZES.length - 1) {
      state.sampleIdx++;
      sampleSlider.value = String(state.sampleIdx);
      sampleVal.textContent = String(SAMPLE_SIZES[state.sampleIdx]);
      regenerateData();
      saveState(); markDirty();
    }
  } else if (e.key === "r" || e.key === "R") {
    resetState();
  }
});

function resetState() {
  state.caseIdx = 0;
  state.sampleIdx = 0;
  state.seed = 42;
  state.showColor = true;
  state.showSplit = false;
  state.showRegression = true;
  caseBtns.forEach((b) => b.classList.toggle("active", parseInt(b.dataset.case, 10) === 0));
  colorToggle.checked = true;
  splitToggle.checked = false;
  regressionToggle.checked = true;
  sampleSlider.value = "0";
  sampleVal.textContent = String(SAMPLE_SIZES[0]);
  seedSlider.value = "42";
  seedVal.textContent = "42";
  regenerateData();
  saveState();
  markDirty();
}

// === 영속화 ===
async function saveState() {
  try {
    if (window.tame && window.tame.storage) {
      await window.tame.storage.set("state", {
        caseIdx: state.caseIdx,
        sampleIdx: state.sampleIdx,
        seed: state.seed,
        showColor: state.showColor,
        showSplit: state.showSplit,
        showRegression: state.showRegression,
      });
    }
  } catch (e) {}
}

async function loadState() {
  try {
    if (window.tame && window.tame.storage) {
      const s = await window.tame.storage.get("state");
      if (s && typeof s === "object") {
        if (Number.isInteger(s.caseIdx) && s.caseIdx >= 0 && s.caseIdx < CASES.length) state.caseIdx = s.caseIdx;
        if (Number.isInteger(s.sampleIdx) && s.sampleIdx >= 0 && s.sampleIdx < SAMPLE_SIZES.length) state.sampleIdx = s.sampleIdx;
        if (Number.isInteger(s.seed)) state.seed = Math.max(1, Math.min(100, s.seed));
        if (typeof s.showColor === "boolean") state.showColor = s.showColor;
        if (typeof s.showSplit === "boolean") state.showSplit = s.showSplit;
        if (typeof s.showRegression === "boolean") state.showRegression = s.showRegression;

        caseBtns.forEach((b) => b.classList.toggle("active", parseInt(b.dataset.case, 10) === state.caseIdx));
        colorToggle.checked = state.showColor;
        splitToggle.checked = state.showSplit;
        regressionToggle.checked = state.showRegression;
        sampleSlider.value = String(state.sampleIdx);
        sampleVal.textContent = String(SAMPLE_SIZES[state.sampleIdx]);
        seedSlider.value = String(state.seed);
        seedVal.textContent = String(state.seed);
        return true;
      }
    }
  } catch (e) {}
  return false;
}

// === 리사이즈 ===
window.addEventListener("resize", markDirty);

// === 초기화 ===
async function init() {
  await loadState();
  regenerateData();
  markDirty();
  // KaTeX는 defer라서 살짝 늦게 로드. 두 번 보강.
  setTimeout(() => { markDirty(); }, 80);
  setTimeout(() => { markDirty(); }, 300);
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
loop();
