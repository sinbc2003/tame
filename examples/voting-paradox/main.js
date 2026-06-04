// 투표의 역설 — 콩도르세와 보르다 (Tier 2 .eduapp)

const CAND_NAMES = ["A", "B", "C", "D", "E"];
const CAND_COLORS = ["#2563EB", "#DC2626", "#16A34A", "#9333EA", "#EAB308"];

const groupListEl = document.getElementById("groupList");
const addGroupBtn = document.getElementById("addGroupBtn");
const kSeg = document.getElementById("kSeg");
const presetList = document.getElementById("presetList");
const resetBtn = document.getElementById("resetBtn");
const paradoxBanner = document.getElementById("paradoxBanner");

const winPlur = document.getElementById("winPlur");
const detPlur = document.getElementById("detPlur");
const winRun = document.getElementById("winRun");
const detRun = document.getElementById("detRun");
const winCon = document.getElementById("winCon");
const detCon = document.getElementById("detCon");
const winBor = document.getElementById("winBor");
const detBor = document.getElementById("detBor");
const duelTable = document.getElementById("duelTable");

const state = {
  k: 3,
  groups: [], // [{count, pref:[idx,...]}]
};

const PRESETS = {
  condorcet3: { k: 3, groups: [
    { count: 4, pref: [0,1,2] },
    { count: 4, pref: [1,2,0] },
    { count: 4, pref: [2,0,1] },
  ]},
  boudaPlur: { k: 3, groups: [
    { count: 5, pref: [0,1,2] },
    { count: 4, pref: [1,2,0] },
    { count: 3, pref: [2,1,0] },
  ]},
  runoff: { k: 4, groups: [
    { count: 6, pref: [0,1,2,3] },
    { count: 5, pref: [3,1,2,0] },
    { count: 4, pref: [1,2,3,0] },
    { count: 3, pref: [2,1,0,3] },
  ]},
  unanimous: { k: 3, groups: [
    { count: 10, pref: [0,1,2] },
  ]},
};

function defaultPref(k) {
  const a = []; for (let i = 0; i < k; i++) a.push(i); return a;
}

function applyPreset(name) {
  const p = PRESETS[name]; if (!p) return;
  state.k = p.k;
  state.groups = p.groups.map((g) => ({ count: g.count, pref: g.pref.slice() }));
  kSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.k, 10) === state.k));
  renderAll();
  saveState();
}

function setK(k) {
  state.k = k;
  state.groups = state.groups.map((g) => {
    const pref = g.pref.filter((i) => i < k);
    for (let i = 0; i < k; i++) if (!pref.includes(i)) pref.push(i);
    return { count: g.count, pref };
  });
  kSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.k, 10) === state.k));
  renderAll();
  saveState();
}

function renderGroups() {
  groupListEl.innerHTML = "";
  state.groups.forEach((g, gi) => {
    const row = document.createElement("div");
    row.className = "group-row";
    row.innerHTML = `
      <div class="count">
        <span>×</span>
        <input type="number" min="0" max="999" value="${g.count}" data-gi="${gi}">
        <span>명</span>
      </div>
      <div class="pref-chips" data-gi="${gi}"></div>
      <button class="del" data-gi="${gi}" title="그룹 삭제">×</button>
    `;
    const chipsBox = row.querySelector(".pref-chips");
    g.pref.forEach((cIdx, rank) => {
      const chip = document.createElement("div");
      chip.className = "pref-chip";
      chip.draggable = true;
      chip.style.color = CAND_COLORS[cIdx];
      chip.style.borderColor = CAND_COLORS[cIdx];
      chip.dataset.gi = gi;
      chip.dataset.rank = rank;
      chip.textContent = `${rank+1}. ${CAND_NAMES[cIdx]}`;
      chipsBox.appendChild(chip);
    });
    groupListEl.appendChild(row);
  });

  // event delegation
  groupListEl.querySelectorAll('input[type="number"]').forEach((inp) => {
    inp.addEventListener("change", () => {
      const gi = parseInt(inp.dataset.gi, 10);
      const v = Math.max(0, Math.min(999, parseInt(inp.value || "0", 10)));
      state.groups[gi].count = v;
      computeAndRender();
      saveState();
    });
  });
  groupListEl.querySelectorAll(".del").forEach((btn) => {
    btn.addEventListener("click", () => {
      const gi = parseInt(btn.dataset.gi, 10);
      state.groups.splice(gi, 1);
      renderAll();
      saveState();
    });
  });

  // drag-and-drop — 그룹 내 + 그룹 간 이동 모두 지원
  let dragData = null;
  groupListEl.querySelectorAll(".pref-chip").forEach((chip) => {
    chip.addEventListener("dragstart", (e) => {
      dragData = { gi: parseInt(chip.dataset.gi, 10), rank: parseInt(chip.dataset.rank, 10) };
      e.dataTransfer.effectAllowed = "move";
    });
    chip.addEventListener("dragover", (e) => {
      // 모든 그룹의 칩 위로 드래그 허용
      e.preventDefault();
      chip.classList.add("dragover");
    });
    chip.addEventListener("dragleave", () => chip.classList.remove("dragover"));
    chip.addEventListener("drop", (e) => {
      e.preventDefault();
      chip.classList.remove("dragover");
      if (!dragData) return;
      const gi = parseInt(chip.dataset.gi, 10);
      const targetRank = parseInt(chip.dataset.rank, 10);
      if (dragData.gi === gi && dragData.rank === targetRank) return;

      const srcArr = state.groups[dragData.gi].pref;
      const dstArr = state.groups[gi].pref;
      const item = srcArr[dragData.rank];

      if (dragData.gi === gi) {
        // 같은 그룹 내 재배치
        srcArr.splice(dragData.rank, 1);
        srcArr.splice(targetRank, 0, item);
      } else {
        // 그룹 간 이동: 동일한 후보 idx가 dst에 이미 있으면 swap (칸 수 보존)
        const existingIdxInDst = dstArr.indexOf(item);
        if (existingIdxInDst >= 0) {
          // dst의 기존 item과 src의 item을 swap
          const dstTargetItem = dstArr[targetRank];
          const srcReplaceIdx = srcArr.indexOf(dstTargetItem);
          // dst에서: targetRank ↔ existingIdxInDst (item이 targetRank로)
          [dstArr[targetRank], dstArr[existingIdxInDst]] = [dstArr[existingIdxInDst], dstArr[targetRank]];
          // src는 그대로 (이미 item이 있고 dstTargetItem도 src에 있으므로 보존됨)
          // 하지만 src에서 item의 rank만 변경되도록: src의 item을 srcReplaceIdx 자리로 이동
          if (srcReplaceIdx >= 0 && srcReplaceIdx !== dragData.rank) {
            [srcArr[dragData.rank], srcArr[srcReplaceIdx]] = [srcArr[srcReplaceIdx], srcArr[dragData.rank]];
          }
        } else {
          // 후보 idx가 dst에 없으면(다른 k라 가능?), 단순 삽입
          srcArr.splice(dragData.rank, 1);
          dstArr.splice(targetRank, 0, item);
        }
      }
      dragData = null;
      renderAll();
      saveState();
    });
  });
}

function totalVoters() {
  return state.groups.reduce((s, g) => s + g.count, 0);
}

// === 계산 ===
function plurality() {
  const cnt = new Array(state.k).fill(0);
  for (const g of state.groups) cnt[g.pref[0]] += g.count;
  return cnt;
}

function runoff() {
  const first = plurality();
  const sorted = first.map((c, i) => ({ c, i })).sort((a, b) => b.c - a.c);
  if (state.k <= 1) return { final: first, top2: [0], rounds: [first] };
  const top2 = [sorted[0].i, sorted[1].i].sort((a,b)=>a-b);
  const final = new Array(state.k).fill(0);
  for (const g of state.groups) {
    for (const c of g.pref) {
      if (top2.includes(c)) { final[c] += g.count; break; }
    }
  }
  return { final, top2, rounds: [first, final] };
}

function pairwise() {
  // M[i][j] = i가 j를 이긴 표 차이 (양수면 i 승)
  const k = state.k;
  const M = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      if (i === j) continue;
      let iWins = 0, jWins = 0;
      for (const g of state.groups) {
        const ri = g.pref.indexOf(i), rj = g.pref.indexOf(j);
        if (ri < rj) iWins += g.count; else if (rj < ri) jWins += g.count;
      }
      M[i][j] = iWins - jWins;
    }
  }
  // 콩도르세 승자 = 모든 j!=i에 대해 M[i][j] > 0
  let cw = -1;
  for (let i = 0; i < k; i++) {
    let allWin = true;
    for (let j = 0; j < k; j++) { if (i !== j && M[i][j] <= 0) { allWin = false; break; } }
    if (allWin) { cw = i; break; }
  }
  return { M, condorcetWinner: cw };
}

function borda() {
  const k = state.k;
  const score = new Array(k).fill(0);
  for (const g of state.groups) {
    g.pref.forEach((c, rank) => {
      score[c] += g.count * (k - 1 - rank);
    });
  }
  return score;
}

function argmaxIdx(arr) {
  let best = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[best]) best = i;
  // tie 처리: 동점이면 -1
  let tied = false;
  for (let i = 0; i < arr.length; i++) if (i !== best && arr[i] === arr[best]) tied = true;
  return { idx: best, tied };
}

function nameSpan(idx) {
  return `<span style="color:${CAND_COLORS[idx]}">${CAND_NAMES[idx]}</span>`;
}

function computeAndRender() {
  const total = totalVoters();
  if (total === 0) {
    [winPlur, winRun, winCon, winBor].forEach((el) => el.textContent = "—");
    [detPlur, detRun, detCon, detBor].forEach((el) => el.textContent = "유권자가 없습니다.");
    duelTable.innerHTML = "";
    paradoxBanner.innerHTML = "";
    return;
  }

  // Plurality
  const plur = plurality();
  const plurMax = argmaxIdx(plur);
  winPlur.innerHTML = plurMax.tied ? "동점" : nameSpan(plurMax.idx);
  detPlur.textContent = plur.map((v, i) => `${CAND_NAMES[i]}: ${v}표`).join(" | ");

  // Runoff
  const runR = runoff();
  const finalArr = runR.final;
  const runMax = argmaxIdx(finalArr);
  winRun.innerHTML = runMax.tied ? "동점" : nameSpan(runMax.idx);
  detRun.textContent = `1차: ${runR.rounds[0].map((v,i)=>`${CAND_NAMES[i]}=${v}`).join(", ")}\n결선(${runR.top2.map(i=>CAND_NAMES[i]).join("·")}): ${finalArr.map((v,i)=> runR.top2.includes(i) ? `${CAND_NAMES[i]}=${v}` : null).filter(Boolean).join(", ")}`;

  // Condorcet
  const pw = pairwise();
  if (pw.condorcetWinner < 0) {
    winCon.innerHTML = `<span class="cycle">콩도르세 사이클 — 승자 없음</span>`;
    winCon.classList.add("cycle");
  } else {
    winCon.innerHTML = nameSpan(pw.condorcetWinner);
    winCon.classList.remove("cycle");
  }
  // detail: 각 후보의 쌍대결 승률
  const conLines = [];
  for (let i = 0; i < state.k; i++) {
    let wins = 0;
    for (let j = 0; j < state.k; j++) if (i !== j && pw.M[i][j] > 0) wins++;
    conLines.push(`${CAND_NAMES[i]}: ${wins}/${state.k-1} 승`);
  }
  detCon.textContent = conLines.join(" | ");

  // Borda
  const bor = borda();
  const borMax = argmaxIdx(bor);
  winBor.innerHTML = borMax.tied ? "동점" : nameSpan(borMax.idx);
  // 점수 식: B(c) = Σ (count_g · (k-1-rank))
  const k = state.k;
  const formulaTeX = `B(c) = \\sum_{g} n_g \\cdot (${k-1} - r_{g,c})`;
  let formulaHtml = "";
  if (window.katex) {
    try { formulaHtml = window.katex.renderToString(formulaTeX, { throwOnError: false }); }
    catch (_) { formulaHtml = formulaTeX; }
  } else { formulaHtml = formulaTeX; }
  detBor.innerHTML = `<div style="font-size:12px;margin-bottom:4px;">${formulaHtml}</div>` +
    bor.map((v, i) => `${CAND_NAMES[i]}: ${v}점`).join(" | ");

  // 행렬
  let html = "<tr><th></th>";
  for (let j = 0; j < state.k; j++) html += `<th style="color:${CAND_COLORS[j]}">${CAND_NAMES[j]}</th>`;
  html += "</tr>";
  for (let i = 0; i < state.k; i++) {
    html += `<tr><th style="color:${CAND_COLORS[i]}">${CAND_NAMES[i]}</th>`;
    for (let j = 0; j < state.k; j++) {
      if (i === j) html += `<td class="diag">—</td>`;
      else {
        const v = pw.M[i][j];
        const cls = v > 0 ? "win" : (v < 0 ? "lose" : "");
        html += `<td class="${cls}">${v > 0 ? "+" : ""}${v}</td>`;
      }
    }
    html += "</tr>";
  }
  duelTable.innerHTML = html;

  // 역설 배너
  const winners = new Set();
  if (!plurMax.tied) winners.add(plurMax.idx + ":P");
  if (!runMax.tied) winners.add(runMax.idx + ":R");
  if (pw.condorcetWinner >= 0) winners.add(pw.condorcetWinner + ":C");
  if (!borMax.tied) winners.add(borMax.idx + ":B");
  // 서로 다른 후보가 승자가 된 방식들 카운트
  const candWinSet = new Set([
    !plurMax.tied ? plurMax.idx : "p?",
    !runMax.tied ? runMax.idx : "r?",
    pw.condorcetWinner >= 0 ? pw.condorcetWinner : "c?",
    !borMax.tied ? borMax.idx : "b?",
  ]);
  if (pw.condorcetWinner < 0) {
    paradoxBanner.innerHTML = `<div class="alert violet"><b>콩도르세 사이클 발생.</b> A&gt;B&gt;C&gt;A 처럼 1대1 비교가 순환합니다. 합리적인 단일 승자가 존재하지 않는 충격적 상황.</div>`;
  } else if (candWinSet.size >= 2) {
    paradoxBanner.innerHTML = `<div class="alert"><b>역설 발생.</b> 같은 유권자 선호로부터 방식에 따라 서로 다른 승자가 나왔습니다.</div>`;
  } else {
    paradoxBanner.innerHTML = "";
  }
}

function renderAll() {
  renderGroups();
  computeAndRender();
}

// === 이벤트 ===
addGroupBtn.addEventListener("click", () => {
  state.groups.push({ count: 1, pref: defaultPref(state.k) });
  renderAll();
  saveState();
});
kSeg.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => setK(parseInt(b.dataset.k, 10))));
presetList.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
resetBtn.addEventListener("click", () => applyPreset("condorcet3"));

window.addEventListener("resize", () => {});

// === 저장/복원 ===
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("voting-paradox:state", { k: state.k, groups: state.groups });
  } catch (e) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return false;
  try {
    const s = await window.tame.storage.get("voting-paradox:state");
    if (s && typeof s === "object" && Array.isArray(s.groups) && typeof s.k === "number") {
      state.k = s.k;
      state.groups = s.groups;
      kSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", parseInt(b.dataset.k, 10) === state.k));
      return true;
    }
  } catch (e) {}
  return false;
}

async function init() {
  const ok = await loadState();
  if (!ok) applyPreset("condorcet3");
  else renderAll();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
