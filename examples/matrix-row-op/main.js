// 행렬 행연산 시뮬레이터 — Tier 3 .eduapp
// 2×2 A, B 입력, +, −, k×, × 연산. 곱셈은 4단계 시연.

const A = [[1,2],[3,4]];
const B = [[2,0],[1,-1]];
let currentOp = "add";
let stepIdx = -1;

const stepInfo = document.getElementById("step-info");
const opSymbol = document.getElementById("op-symbol");
const scalarRow = document.getElementById("scalar-row");
const scalarK = document.getElementById("scalar-k");
const statusInfo = document.getElementById("status-info");
const stepBtn = document.getElementById("step");

document.querySelectorAll('input[type="number"][data-mat]').forEach((inp) => {
  inp.addEventListener("input", () => {
    const mat = inp.dataset.mat;
    const i = +inp.dataset.i, j = +inp.dataset.j;
    const v = clampInt(inp.value, -9, 9);
    if (mat === "A") A[i][j] = v;
    else B[i][j] = v;
    syncCells();
    clearResult();
  });
});

document.querySelectorAll('input[name="op"]').forEach((r) => {
  r.addEventListener("change", () => {
    currentOp = r.value;
    opSymbol.textContent = currentOp === "add" ? "+" : currentOp === "sub" ? "−" : currentOp === "scalar" ? "·" : "×";
    scalarRow.style.display = currentOp === "scalar" ? "flex" : "none";
    stepBtn.disabled = currentOp !== "mul";
    document.getElementById("matB").style.opacity = currentOp === "scalar" ? "0.3" : "1";
    clearResult();
    if (currentOp === "scalar") {
      stepInfo.textContent = "k 슬라이더로 행렬 A의 모든 성분에 곱할 실수를 정합니다.";
    } else if (currentOp === "mul") {
      stepInfo.textContent = "곱셈: 결과 (i,j)성분 = A의 i행 · B의 j열 내적. '곱셈 단계' 버튼으로 4단계 시연.";
    } else {
      stepInfo.textContent = "같은 위치 성분끼리 더하거나 뺍니다.";
    }
  });
});
stepBtn.disabled = true;

document.getElementById("compute").addEventListener("click", () => {
  stepIdx = -1;
  const R = compute();
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    setCellR(i, j, R[i][j]);
  }
  document.querySelectorAll("#matR .cell").forEach((c) => c.classList.add("hilite-result"));
  setTimeout(() => document.querySelectorAll("#matR .cell").forEach((c) => c.classList.remove("hilite-result")), 1100);
  statusInfo.textContent = `완료: ${currentOp === "scalar" ? "k·A" : currentOp === "mul" ? "A·B" : "A " + (currentOp === "add" ? "+" : "−") + " B"}`;
  renderResultFormula(R);
});

function matTex(M) {
  return `\\begin{pmatrix} ${M[0][0]} & ${M[0][1]} \\\\ ${M[1][0]} & ${M[1][1]} \\end{pmatrix}`;
}
function renderTexEl(target, tex, displayMode) {
  if (!target) return;
  if (typeof window.katex === "undefined") {
    target.textContent = tex.replace(/\\\\/g, " | ").replace(/\\begin\{pmatrix\}/g, "[").replace(/\\end\{pmatrix\}/g, "]").replace(/\\/g, "");
    return;
  }
  try {
    window.katex.render(tex, target, { displayMode: !!displayMode, throwOnError: false, strict: "ignore" });
  } catch (_) { target.textContent = tex; }
}
function renderResultFormula(R) {
  const target = document.getElementById("resultFormula");
  if (!target) return;
  let tex = "";
  if (currentOp === "add") tex = `${matTex(A)} + ${matTex(B)} = ${matTex(R)}`;
  else if (currentOp === "sub") tex = `${matTex(A)} - ${matTex(B)} = ${matTex(R)}`;
  else if (currentOp === "scalar") {
    const k = clampInt(scalarK.value, -9, 9);
    tex = `${k} \\cdot ${matTex(A)} = ${matTex(R)}`;
  } else {
    tex = `${matTex(A)} \\cdot ${matTex(B)} = ${matTex(R)}`;
  }
  renderTexEl(target, tex, true);
}

document.getElementById("step").addEventListener("click", () => {
  if (currentOp !== "mul") return;
  stepIdx = (stepIdx + 1) % 5;
  clearHilites();
  if (stepIdx === 0) {
    clearResult();
    stepInfo.textContent = "1단계: 결과 (0,0) = A 0행 · B 0열 = " + A[0][0] + "·" + B[0][0] + " + " + A[0][1] + "·" + B[1][0];
    hiliteRow("A", 0); hiliteCol("B", 0);
  } else if (stepIdx === 1) {
    setCellR(0, 0, A[0][0]*B[0][0] + A[0][1]*B[1][0]);
    stepInfo.textContent = "2단계: 결과 (0,1) = A 0행 · B 1열 = " + A[0][0] + "·" + B[0][1] + " + " + A[0][1] + "·" + B[1][1];
    hiliteRow("A", 0); hiliteCol("B", 1);
  } else if (stepIdx === 2) {
    setCellR(0, 1, A[0][0]*B[0][1] + A[0][1]*B[1][1]);
    stepInfo.textContent = "3단계: 결과 (1,0) = A 1행 · B 0열 = " + A[1][0] + "·" + B[0][0] + " + " + A[1][1] + "·" + B[1][0];
    hiliteRow("A", 1); hiliteCol("B", 0);
  } else if (stepIdx === 3) {
    setCellR(1, 0, A[1][0]*B[0][0] + A[1][1]*B[1][0]);
    stepInfo.textContent = "4단계: 결과 (1,1) = A 1행 · B 1열 = " + A[1][0] + "·" + B[0][1] + " + " + A[1][1] + "·" + B[1][1];
    hiliteRow("A", 1); hiliteCol("B", 1);
  } else {
    setCellR(1, 1, A[1][0]*B[0][1] + A[1][1]*B[1][1]);
    stepInfo.textContent = "완료. 모든 성분이 자기 행과 자기 열의 내적입니다.";
    document.querySelectorAll("#matR .cell").forEach((c) => c.classList.add("hilite-result"));
    setTimeout(() => document.querySelectorAll("#matR .cell").forEach((c) => c.classList.remove("hilite-result")), 1500);
    stepIdx = -1;
  }
  statusInfo.textContent = `곱셈 단계 ${stepIdx === -1 ? 4 : stepIdx + 1}/4`;
});

document.getElementById("reset").addEventListener("click", () => {
  A[0][0] = 1; A[0][1] = 2; A[1][0] = 3; A[1][1] = 4;
  B[0][0] = 2; B[0][1] = 0; B[1][0] = 1; B[1][1] = -1;
  document.querySelectorAll('input[type="number"][data-mat]').forEach((inp) => {
    const mat = inp.dataset.mat;
    const i = +inp.dataset.i, j = +inp.dataset.j;
    inp.value = mat === "A" ? A[i][j] : B[i][j];
  });
  syncCells();
  clearResult();
  stepIdx = -1;
  statusInfo.textContent = "초기화 완료";
});

function compute() {
  const R = [[0,0],[0,0]];
  if (currentOp === "add") {
    for (let i=0;i<2;i++) for (let j=0;j<2;j++) R[i][j] = A[i][j] + B[i][j];
  } else if (currentOp === "sub") {
    for (let i=0;i<2;i++) for (let j=0;j<2;j++) R[i][j] = A[i][j] - B[i][j];
  } else if (currentOp === "scalar") {
    const k = clampInt(scalarK.value, -9, 9);
    for (let i=0;i<2;i++) for (let j=0;j<2;j++) R[i][j] = k * A[i][j];
  } else {
    for (let i=0;i<2;i++) for (let j=0;j<2;j++) R[i][j] = A[i][0]*B[0][j] + A[i][1]*B[1][j];
  }
  return R;
}

function setCellR(i, j, v) {
  const c = document.querySelector(`#matR .cell[data-i="${i}"][data-j="${j}"]`);
  c.textContent = String(v);
  c.classList.remove("empty");
}

function clearResult() {
  document.querySelectorAll("#matR .cell").forEach((c) => {
    c.textContent = "·";
    c.classList.add("empty");
    c.classList.remove("hilite-result");
  });
  clearHilites();
}

function clearHilites() {
  document.querySelectorAll(".matrix .cell").forEach((c) => {
    c.classList.remove("hilite-row","hilite-col");
  });
}

function hiliteRow(mat, i) {
  document.querySelectorAll(`#mat${mat} .cell[data-i="${i}"]`).forEach((c) => c.classList.add("hilite-row"));
}
function hiliteCol(mat, j) {
  document.querySelectorAll(`#mat${mat} .cell[data-j="${j}"]`).forEach((c) => c.classList.add("hilite-col"));
}

function syncCells() {
  for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
    document.querySelector(`#matA .cell[data-i="${i}"][data-j="${j}"]`).textContent = String(A[i][j]);
    document.querySelector(`#matB .cell[data-i="${i}"][data-j="${j}"]`).textContent = String(B[i][j]);
  }
}

function clampInt(v, lo, hi) {
  let n = parseInt(v, 10);
  if (!Number.isFinite(n)) n = 0;
  if (n < lo) n = lo;
  if (n > hi) n = hi;
  return n;
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    window.tame.log && window.tame.log.info && window.tame.log.info("matrix-row-op activated");
  });
}


// ===== P2 패치: A, B, R 행렬 성분을 색·세기로 SVG에 미러링 =====
(function(){
  try {
    const svg = document.getElementById('mro-svg-viz');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    function readMat(matId) {
      const m = [[0,0],[0,0]];
      for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
        const el = document.querySelector('#'+matId+' .cell[data-i="'+i+'"][data-j="'+j+'"]');
        if (!el) continue;
        const v = parseFloat((el.textContent || '').trim());
        m[i][j] = isFinite(v) ? v : NaN;
      }
      return m;
    }
    function colorFor(v, magMax) {
      if (!isFinite(v)) return '#E8DCC4';
      const t = Math.max(-1, Math.min(1, v / Math.max(1, magMax)));
      // 음수=주황(C75D2C), 양수=세이지(6B7E4E), 0근처=베이지
      if (t >= 0) {
        const a = 0.15 + 0.55 * t;
        return 'rgba(107,126,78,' + a.toFixed(3) + ')';
      } else {
        const a = 0.15 + 0.55 * (-t);
        return 'rgba(199,93,44,' + a.toFixed(3) + ')';
      }
    }
    function paint() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const A = readMat('matA');
      const B = readMat('matB');
      const R = readMat('matR');
      const allVals = [].concat(A[0], A[1], B[0], B[1], R[0], R[1]).filter(Number.isFinite);
      const magMax = allVals.length ? Math.max(...allVals.map(v => Math.abs(v))) : 1;
      const groups = [
        { name: 'A', data: A, x: 30 },
        { name: 'B', data: B, x: 230 },
        { name: 'R', data: R, x: 430 },
      ];
      const W = 70, H = 70, GAP = 8;
      // 헤더
      const t = document.createElementNS(NS,'text');
      t.setAttribute('x','300'); t.setAttribute('y','20');
      t.setAttribute('text-anchor','middle');
      t.setAttribute('font-family','Pretendard, sans-serif');
      t.setAttribute('font-size','12');
      t.setAttribute('fill','#8B7355');
      t.textContent = '행렬 색상 미러 (양수=초록, 음수=주황, 진하기=절댓값)';
      svg.appendChild(t);
      for (const g of groups) {
        const lbl = document.createElementNS(NS,'text');
        lbl.setAttribute('x', g.x + W + GAP/2); lbl.setAttribute('y', '50');
        lbl.setAttribute('text-anchor','middle');
        lbl.setAttribute('font-family','D2Coding, monospace');
        lbl.setAttribute('font-size','13'); lbl.setAttribute('font-weight','700');
        lbl.setAttribute('fill','#6B4F2E');
        lbl.textContent = g.name;
        svg.appendChild(lbl);
        for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
          const v = g.data[i][j];
          const x = g.x + j * (W + GAP);
          const y = 60 + i * (H + GAP);
          const r = document.createElementNS(NS,'rect');
          r.setAttribute('x', x); r.setAttribute('y', y);
          r.setAttribute('width', W); r.setAttribute('height', H);
          r.setAttribute('rx', '6'); r.setAttribute('ry', '6');
          r.setAttribute('fill', colorFor(v, magMax));
          r.setAttribute('stroke', '#6B4F2E'); r.setAttribute('stroke-width', '1.5');
          svg.appendChild(r);
          const tx = document.createElementNS(NS,'text');
          tx.setAttribute('x', x + W/2); tx.setAttribute('y', y + H/2 + 6);
          tx.setAttribute('text-anchor','middle');
          tx.setAttribute('font-family','D2Coding, monospace');
          tx.setAttribute('font-size','22'); tx.setAttribute('font-weight','700');
          tx.setAttribute('fill','#3E2C1B');
          tx.textContent = isFinite(v) ? String(v) : '·';
          svg.appendChild(tx);
        }
      }
    }
    function schedule() { setTimeout(paint, 20); }
    document.addEventListener('input', schedule, true);
    document.addEventListener('change', schedule, true);
    document.addEventListener('click', schedule, true);
    // observe matR text changes
    const matR = document.getElementById('matR');
    if (matR) {
      const mo = new MutationObserver(paint);
      mo.observe(matR, { childList: true, characterData: true, subtree: true });
    }
    setTimeout(paint, 80);
  } catch (e) { try { console && console.warn && console.warn('mro-svg-viz hook failed', e); } catch(_){} }
})();
