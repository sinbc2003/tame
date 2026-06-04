// 평행선의 동위각·엇각 — Tier 1 .eduapp

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const thetaSlider = document.getElementById("theta");
const tiltSlider = document.getElementById("tilt");
const tiltGroup = document.getElementById("tiltGroup");
const parallelToggle = document.getElementById("parallel");
const showLabels = document.getElementById("showLabels");
const showColors = document.getElementById("showColors");
const thetaVal = document.getElementById("thetaVal");
const tiltVal = document.getElementById("tiltVal");
const formulaEl = document.getElementById("formula");
const infoBox = document.getElementById("infoBox");
const resetBtn = document.getElementById("reset");

let selectedAngleIdx = null;
const angleHitboxes = []; // [{idx, x, y, r}]

const COLORS = {
  A: "#1F3A5F", // 1, 5
  B: "#C9302C", // 2, 6
  C: "#0E9F6E", // 3, 7
  D: "#B45309", // 4, 8
};

// Map each of 8 angles to a color group (corresponding angles same color)
const COLOR_FOR_ANGLE = ["A", "B", "C", "D", "A", "B", "C", "D"];

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function rad(d) { return (d * Math.PI) / 180; }

function classifyPair(i, j) {
  // returns string description for pair of angles
  // Corresponding (동위각): same color
  if (COLOR_FOR_ANGLE[i] === COLOR_FOR_ANGLE[j]) return "동위각";
  // Alternate interior (엇각): {3,5}, {4,6} (1-indexed) → {2,4},{3,5}
  const a = Math.min(i, j), b = Math.max(i, j);
  if ((a === 2 && b === 4) || (a === 3 && b === 5)) return "엇각 (엇각 내부)";
  // Vertical (맞꼭지각): {1,3},{2,4},{5,7},{6,8}
  if ((a === 0 && b === 2) || (a === 1 && b === 3) || (a === 4 && b === 6) || (a === 5 && b === 7)) return "맞꼭지각";
  // Co-interior (동측 내각): {3,6},{4,5}
  if ((a === 2 && b === 5) || (a === 3 && b === 4)) return "동측내각";
  return "기타";
}

function angleType(i) {
  // Returns own classification group label
  return COLOR_FOR_ANGLE[i];
}

function classifyAngle(i) {
  // 0-indexed
  // Top intersection: angles 0-3, bottom: 4-7
  // Numbering arrangement (counter-clockwise around intersection):
  // 0: upper-right of top intersection
  // 1: upper-left of top intersection
  // 2: lower-left of top intersection (between lines)
  // 3: lower-right of top intersection
  // 4: upper-right of bottom intersection (between lines)
  // 5: upper-left of bottom intersection
  // 6: lower-left of bottom intersection
  // 7: lower-right of bottom intersection
  // Corresponding pairs: (0,4),(1,5),(2,6),(3,7) → mapped via COLOR_FOR_ANGLE
  const corr = ((i + 4) % 8);
  return { groupColor: COLORS[COLOR_FOR_ANGLE[i]], pair: corr };
}

function intersectLines(p1, d1, p2, d2) {
  // p + t*d = p2 + s*d2
  const denom = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / denom;
  return { x: p1.x + t * d1.x, y: p1.y + t * d1.y };
}

function hexToRgba(hex, a) {
  const m = hex.replace("#", "");
  const r = parseInt(m.substring(0, 2), 16);
  const g = parseInt(m.substring(2, 4), 16);
  const b = parseInt(m.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function drawArc(cx, cy, fromA, toA, color, label, r) {
  // ensure fromA < toA (mod 2π) and arc is < π
  let a1 = fromA, a2 = toA;
  let span = a2 - a1;
  while (span <= 0) span += Math.PI * 2;
  while (span > Math.PI * 2) span -= Math.PI * 2;
  if (span > Math.PI) {
    [a1, a2] = [a2, a1 + Math.PI * 2];
    span = a2 - a1;
  }
  // 채워진 부채꼴 (반투명) — 시각 깊이 증가
  ctx.fillStyle = hexToRgba(color, 0.18);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, a1, a2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, a1, a2);
  ctx.stroke();

  // label position
  const mid = (a1 + a2) / 2;
  const lx = cx + Math.cos(mid) * (r + 18);
  const ly = cy + Math.sin(mid) * (r + 18);
  return { mid, span, lx, ly };
}

function render() {
  fitCanvas();
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);

  const theta = parseFloat(thetaSlider.value);
  const isParallel = parallelToggle.checked;
  const tilt = isParallel ? 0 : parseFloat(tiltSlider.value);

  thetaVal.textContent = `${theta.toFixed(0)}°`;
  tiltVal.textContent = `${tilt.toFixed(0)}°`;
  tiltGroup.style.display = isParallel ? "none" : "flex";
  formulaEl.innerHTML = `횡단선 각도: <strong>${theta.toFixed(0)}°</strong> · ${isParallel ? "평행 ✓" : `<span style="color:var(--accent)">평행 ✗ (Δ=${tilt.toFixed(0)}°)</span>`}`;

  // Geometry: two lines L1 (top) horizontal, L2 (bottom) horizontal (or tilted), transversal at angle theta
  const cx = w / 2, cy = h / 2;
  const lineGap = Math.min(180, h * 0.3);
  const lineLen = Math.min(w * 0.8, 600);

  const L1 = { p: { x: cx, y: cy - lineGap }, d: { x: 1, y: 0 } };
  const tiltRad = rad(tilt);
  const L2 = { p: { x: cx, y: cy + lineGap }, d: { x: Math.cos(tiltRad), y: Math.sin(tiltRad) } };

  // Transversal direction (theta from positive x-axis, pointing up-right when theta < 90)
  const tRad = rad(theta);
  const T = { p: { x: cx, y: cy }, d: { x: Math.cos(tRad), y: -Math.sin(tRad) } };

  // Compute intersections
  const I1 = intersectLines(L1.p, L1.d, T.p, T.d);
  const I2 = intersectLines(L2.p, L2.d, T.p, T.d);
  if (!I1 || !I2) {
    ctx.fillStyle = "#C9302C";
    ctx.font = "16px sans-serif";
    ctx.fillText("선이 만나지 않습니다.", 20, 40);
    return;
  }

  // Draw L1 (extended)
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  function drawLineThrough(p, d, len, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(p.x - d.x * len, p.y - d.y * len);
    ctx.lineTo(p.x + d.x * len, p.y + d.y * len);
    ctx.stroke();
  }

  drawLineThrough(L1.p, L1.d, lineLen, "#1F3A5F", 2.5);
  drawLineThrough(L2.p, L2.d, lineLen, "#1F3A5F", 2.5);
  drawLineThrough(T.p, T.d, lineLen, "#475569", 2);

  // Direction angles for each line at intersections
  // Use atan2 for direction vectors
  const aL1 = Math.atan2(L1.d.y, L1.d.x);     // 0
  const aL2 = Math.atan2(L2.d.y, L2.d.x);     // tiltRad
  const aT  = Math.atan2(T.d.y, T.d.x);       // -tRad

  // 8 angles (1-indexed, but stored 0-7)
  // Use directions of the two intersecting lines at each intersection, and the four sectors.
  // For top intersection (I1): line L1 (dir aL1, also aL1+π) and line T (dir aT, aT+π)
  // For bottom: line L2 and T

  // Helper: given two line direction angles (each line has dir a and a+π), generate 4 angles
  // sectors (sorted CCW from a). Returns array of {fromA, toA}.
  function fourSectors(a, b) {
    const dirs = [a, b, a + Math.PI, b + Math.PI].map((x) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
    dirs.sort((p, q) => p - q);
    const arr = [];
    for (let i = 0; i < 4; i++) {
      const f = dirs[i];
      const t = dirs[(i + 1) % 4];
      arr.push({ from: f, to: t });
    }
    return arr;
  }

  // Sectors at I1: intersection of L1 & T
  const secsTop = fourSectors(aL1, aT);
  // Sectors at I2: intersection of L2 & T
  const secsBot = fourSectors(aL2, aT);

  // 교과서 표준 번호 매기기
  // 상교점: 1=상좌, 2=상우, 3=하우, 4=하좌  (canvas y는 위가 작음)
  // 하교점: 5=상좌, 6=상우, 7=하우, 8=하좌 → 동위각 (1,5)(2,6)(3,7)(4,8)
  // 각 sector의 중심 방향 단위벡터(dx, dy)를 보고 사분면 분류:
  //   상좌: dx<0, dy<0   상우: dx>0, dy<0
  //   하우: dx>0, dy>0   하좌: dx<0, dy>0
  function classifyByPosition(secs) {
    // 각 sector에 mid 방향 dx, dy 계산
    const enriched = secs.map((s) => {
      let span = s.to - s.from;
      if (span < 0) span += Math.PI * 2;
      const mid = s.from + span / 2;
      const m = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return {
        from: s.from, to: s.to, span,
        mid: m,
        dx: Math.cos(m),
        dy: Math.sin(m),  // canvas: dy>0 means downward
      };
    });
    // 각 사분면에 가장 가까운 sector를 매핑
    // quadrant 우선순위: 상좌(TL), 상우(TR), 하우(BR), 하좌(BL)
    function findIn(predicate) {
      let best = null, bestKey = -Infinity;
      for (const e of enriched) {
        if (!predicate(e)) continue;
        // 가장 정중앙(45도)에 가까운 것 우선
        // 사분면 중앙으로의 정렬도(절댓값 합)
        const score = Math.min(Math.abs(e.dx), Math.abs(e.dy));
        if (score > bestKey) { bestKey = score; best = e; }
      }
      return best;
    }
    const TL = findIn((e) => e.dx < 0 && e.dy < 0);
    const TR = findIn((e) => e.dx > 0 && e.dy < 0);
    const BR = findIn((e) => e.dx > 0 && e.dy > 0);
    const BL = findIn((e) => e.dx < 0 && e.dy > 0);
    // 어떤 사분면이 비어 있을 수 있는 (선이 거의 평행한 극단 케이스) 대비 fallback
    const result = [TL, TR, BR, BL];
    // fallback: 비어 있는 자리는 남은 sector를 mid 순서로 채움
    if (result.some((r) => r === null)) {
      const used = new Set(result.filter(Boolean));
      const rest = enriched.filter((e) => !used.has(e)).sort((a, b) => a.mid - b.mid);
      let ri = 0;
      for (let i = 0; i < 4; i++) {
        if (!result[i] && rest[ri]) result[i] = rest[ri++];
      }
    }
    return result; // [상좌, 상우, 하우, 하좌]
  }

  const topSecs = classifyByPosition(secsTop);
  const botSecs = classifyByPosition(secsBot);

  // 교과서 번호: 상교점 1=상좌, 2=상우, 3=하우, 4=하좌
  //              하교점 5=상좌, 6=상우, 7=하우, 8=하좌
  // 동위각 짝 (i, i+4): (1,5)(2,6)(3,7)(4,8)
  const angles = [];
  for (let i = 0; i < 4; i++) {
    angles.push({ idx: i, sec: topSecs[i], at: I1, label: i + 1 });
  }
  for (let i = 0; i < 4; i++) {
    angles.push({ idx: i + 4, sec: botSecs[i], at: I2, label: i + 5 });
  }

  // Draw arcs and labels
  angleHitboxes.length = 0;
  const arcR = 28;
  angles.forEach((A) => {
    const c = showColors.checked ? classifyAngle(A.idx).groupColor : "#94A3B8";
    const info = drawArc(A.at.x, A.at.y, A.sec.from, A.sec.to, c, A.label, arcR);
    // angle label "1" near arc midpoint
    if (showLabels.checked) {
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(info.lx, info.ly, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.font = "bold 13px 'D2Coding', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(A.label), info.lx, info.ly);
      angleHitboxes.push({ idx: A.idx, x: info.lx, y: info.ly, r: 14, span: A.sec.span });
    }
    // selected highlight
    if (selectedAngleIdx === A.idx) {
      ctx.strokeStyle = "#FCD34D";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(A.at.x, A.at.y, arcR + 4, A.sec.from, A.sec.to);
      ctx.stroke();
    }
  });

  // Mark intersection points
  [I1, I2].forEach((P) => {
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(P.x, P.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Update info-box
  if (selectedAngleIdx !== null) {
    const A = angles.find((x) => x.idx === selectedAngleIdx);
    if (A) {
      const deg = (A.sec.span * 180) / Math.PI;
      const corr = classifyAngle(selectedAngleIdx).pair + 1;
      const grp = COLOR_FOR_ANGLE[selectedAngleIdx];
      // 0-indexed 매핑: ∠3↔∠5(2↔4), ∠4↔∠6(3↔5) 엇각 / ∠3↔∠6(2↔5), ∠4↔∠5(3↔4) 동측내각
      const altMap = { 2: 4, 4: 2, 3: 5, 5: 3 };
      const coIntMap = { 2: 5, 5: 2, 3: 4, 4: 3 };
      const altPair = altMap[selectedAngleIdx] !== undefined
        ? `엇각 짝: ∠${altMap[selectedAngleIdx] + 1}`
        : "";
      const coIntPair = coIntMap[selectedAngleIdx] !== undefined
        ? `동측내각 짝: ∠${coIntMap[selectedAngleIdx] + 1} (평행 ✓ → 합 180°)`
        : "";
      infoBox.innerHTML =
        `선택된 각: <strong>∠${selectedAngleIdx + 1}</strong> = <strong>${deg.toFixed(1)}°</strong><br/>` +
        `동위각 짝: <strong>∠${corr}</strong> (그룹 ${grp})<br/>` +
        (altPair ? `${altPair}<br/>` : "") +
        (coIntPair ? `${coIntPair}<br/>` : "") +
        (isParallel ? `평행 ✓ → 짝 각도 같음` : `<span style="color:var(--accent)">평행 ✗ → 짝 각도가 일치하지 않을 수 있음</span>`);
    }
  }

  // 동측내각(보각) 점선 호 — 평행 시 두 동측내각의 합이 180° 시각화
  if (isParallel) {
    drawCointArc(angles, 2, 5, I1, I2);  // ∠3-∠6
    drawCointArc(angles, 3, 4, I1, I2);  // ∠4-∠5
  }
}

// 동측내각 보각 표시: 두 각을 점선 호로 묶고 "= 180°" 라벨
function drawCointArc(angles, idxA, idxB, I1, I2) {
  const A = angles.find((x) => x.idx === idxA);
  const B = angles.find((x) => x.idx === idxB);
  if (!A || !B) return;
  // 두 호의 중간점 사이를 점선으로 잇기
  const r = 28;
  const midA = A.sec.from + A.sec.span / 2;
  const midB = B.sec.from + B.sec.span / 2;
  const ax = A.at.x + Math.cos(midA) * r;
  const ay = A.at.y + Math.sin(midA) * r;
  const bx = B.at.x + Math.cos(midB) * r;
  const by = B.at.y + Math.sin(midB) * r;
  ctx.save();
  ctx.strokeStyle = "rgba(180, 83, 9, 0.55)";  // 머스타드/주황
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  // 중간점에 부드러운 곡선 (vertical bias)
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  ctx.quadraticCurveTo(mx + 8, my, bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  // 라벨 (중앙)
  ctx.fillStyle = "rgba(180, 83, 9, 0.85)";
  ctx.font = "10px 'D2Coding', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("180°", mx + 8, my);
  ctx.restore();
}

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  let hit = null;
  for (const hb of angleHitboxes) {
    const dx = hb.x - x, dy = hb.y - y;
    if (dx * dx + dy * dy <= hb.r * hb.r) { hit = hb.idx; break; }
  }
  selectedAngleIdx = hit;
  render();
});

[thetaSlider, tiltSlider, parallelToggle, showLabels, showColors].forEach((el) =>
  el.addEventListener("input", () => {
    render();
    saveState();
  })
);
parallelToggle.addEventListener("change", () => { render(); saveState(); });

// 각도 빠른 프리셋
const thetaPresets = document.getElementById("thetaPresets");
if (thetaPresets) {
  thetaPresets.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      thetaSlider.value = btn.dataset.theta;
      render();
      saveState();
    });
  });
}

resetBtn.addEventListener("click", () => {
  thetaSlider.value = 60;
  tiltSlider.value = 0;
  parallelToggle.checked = true;
  showLabels.checked = true;
  showColors.checked = true;
  selectedAngleIdx = null;
  render();
  saveState();
});

const ro = new ResizeObserver(() => render());
ro.observe(canvas);
window.addEventListener("resize", render);

async function saveState() {
  try {
    await window?.tame?.storage?.set?.("state", {
      theta: parseFloat(thetaSlider.value),
      tilt: parseFloat(tiltSlider.value),
      parallel: parallelToggle.checked,
      showLabels: showLabels.checked,
      showColors: showColors.checked,
    });
  } catch (_) {}
}

window?.tame?.events?.on?.("activate", async () => {
  try {
    window?.tame?.log?.info?.("activated", { id: window?.tame?.app?.id });
    const s = await window?.tame?.storage?.get?.("state");
    if (s && typeof s === "object") {
      if (typeof s.theta === "number") thetaSlider.value = s.theta;
      if (typeof s.tilt === "number") tiltSlider.value = s.tilt;
      if (typeof s.parallel === "boolean") parallelToggle.checked = s.parallel;
      if (typeof s.showLabels === "boolean") showLabels.checked = s.showLabels;
      if (typeof s.showColors === "boolean") showColors.checked = s.showColors;
    }
  } catch (_) {}
  render();
});

render();
