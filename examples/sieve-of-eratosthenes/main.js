// 에라토스테네스의 체 — Tier 1 .eduapp
// 시연 단계:
//   - 가장 작은 미확정 수 p를 픽 (선택 강조)
//   - p를 소수로 확정
//   - p의 배수(2p, 3p, ...) 모두 지움
//   - 다음 미확정 수로 이동, p² > N이면 종료(나머지는 모두 소수)

const gridEl = document.getElementById("grid");
const nSlider = document.getElementById("n");
const nVal = document.getElementById("nVal");
const speedSlider = document.getElementById("speed");
const speedVal = document.getElementById("speedVal");
const stepBtn = document.getElementById("step1");
const autoBtn = document.getElementById("auto");
const resetBtn = document.getElementById("reset");
const finishBtn = document.getElementById("finish");
const summary = document.getElementById("summary");
const stepLabel = document.getElementById("step").querySelector(".picked");

let N = 100;
let cells = [];           // index 0..N inclusive; cells[i] = HTMLDivElement
let state = [];            // 'unknown' | 'prime' | 'crossed' | 'picking' | 'one'
let currentPrime = 0;
let primesFound = 0;
let autoTimer = null;
let phase = "idle";        // idle | picked | crossing | done

function buildGrid() {
  N = parseInt(nSlider.value, 10);
  nVal.textContent = String(N);
  gridEl.innerHTML = "";
  cells = new Array(N + 1);
  state = new Array(N + 1).fill("unknown");

  // square-ish columns: prefer 10-wide for nice visual
  const cols = N <= 60 ? 10 : N <= 120 ? 12 : 14;
  gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  for (let i = 1; i <= N; i++) {
    const div = document.createElement("div");
    div.className = "cell";
    div.textContent = String(i);
    gridEl.appendChild(div);
    cells[i] = div;
  }
  // 1은 소수도 합성수도 아님 — 처음부터 dim 처리
  state[1] = "one";
  cells[1].classList.add("crossed");
  cells[1].title = "1은 소수도 합성수도 아닙니다";
  currentPrime = 1;
  primesFound = 0;
  phase = "idle";
  stopAuto();
  updateSummary();
  stepLabel.textContent = "대기";
  stepBtn.disabled = false;
  autoBtn.disabled = false;
  finishBtn.disabled = false;
}

function nextCandidate() {
  for (let i = currentPrime + 1; i <= N; i++) {
    if (state[i] === "unknown") return i;
  }
  return -1;
}

function pickPrime(p) {
  cells[p].classList.add("picking");
  state[p] = "picking";
  stepLabel.textContent = `${p} 선택`;
  phase = "picked";
}

function confirmAndCross(p) {
  cells[p].classList.remove("picking");
  cells[p].classList.add("prime");
  state[p] = "prime";
  primesFound++;
  for (let m = p * 2; m <= N; m += p) {
    if (state[m] !== "prime") {
      cells[m].classList.add("crossed");
      state[m] = "crossed";
    }
  }
  currentPrime = p;
  phase = "crossing";
  stepLabel.textContent = `${p}의 배수 제거`;
  updateSummary();
}

function checkDone() {
  if (currentPrime * currentPrime > N) {
    // 남은 unknown은 모두 소수
    for (let i = 2; i <= N; i++) {
      if (state[i] === "unknown") {
        cells[i].classList.add("prime");
        state[i] = "prime";
        primesFound++;
      }
    }
    phase = "done";
    stepLabel.textContent = `완료 — ${primesFound}개 소수 발견`;
    stepBtn.disabled = true;
    autoBtn.disabled = true;
    finishBtn.disabled = true;
    stopAuto();
    updateSummary(true);
    return true;
  }
  return false;
}

function step() {
  if (phase === "done") return;
  if (phase === "idle" || phase === "crossing") {
    if (checkDone()) return;
    const p = nextCandidate();
    if (p === -1) {
      phase = "done";
      stepLabel.textContent = `완료 — ${primesFound}개 소수 발견`;
      updateSummary(true);
      return;
    }
    pickPrime(p);
    return;
  }
  if (phase === "picked") {
    confirmAndCross(currentPrime + (() => {
      // currentPrime might still be from prev step; we need the picked value.
      // We stored it as state="picking"; find it.
      for (let i = currentPrime + 1; i <= N; i++) if (state[i] === "picking") return i - currentPrime;
      return 0;
    })());
  }
}

// simpler step() rewrite using picking-state lookup
function stepSimple() {
  if (phase === "done") return;
  if (phase === "idle" || phase === "crossing") {
    if (checkDone()) return;
    const p = nextCandidate();
    if (p === -1) {
      phase = "done";
      stepLabel.textContent = `완료 — ${primesFound}개 소수 발견`;
      updateSummary(true);
      return;
    }
    pickPrime(p);
    return;
  }
  if (phase === "picked") {
    let pickedAt = -1;
    for (let i = 2; i <= N; i++) if (state[i] === "picking") { pickedAt = i; break; }
    if (pickedAt > 0) confirmAndCross(pickedAt);
    return;
  }
}

function updateSummary(final = false) {
  const remaining = state.slice(2).filter((s) => s === "unknown").length;
  if (final) {
    const primes = [];
    for (let i = 2; i <= N; i++) if (state[i] === "prime") primes.push(i);
    summary.innerHTML = `<strong>${primes.length}개</strong>의 소수: ${primes.slice(0, 15).join(", ")}${primes.length > 15 ? " …" : ""}`;
    return;
  }
  summary.innerHTML = `현재 확정된 소수 <strong>${primesFound}개</strong>, 미검사 ${remaining}개. 다음 후보는 ${nextCandidate() === -1 ? "없음" : nextCandidate()}.`;
}

function startAuto() {
  if (autoTimer) return;
  const speed = parseInt(speedSlider.value, 10);
  autoBtn.textContent = "정지";
  autoTimer = setInterval(() => {
    if (phase === "done") {
      stopAuto();
      return;
    }
    stepSimple();
  }, speed);
}
function stopAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  autoBtn.textContent = "자동";
}

stepBtn.addEventListener("click", () => stepSimple());
autoBtn.addEventListener("click", () => (autoTimer ? stopAuto() : startAuto()));
resetBtn.addEventListener("click", () => buildGrid());
finishBtn.addEventListener("click", () => {
  let safety = N * 4;
  while (phase !== "done" && safety-- > 0) stepSimple();
});
nSlider.addEventListener("input", () => buildGrid());
speedSlider.addEventListener("input", () => {
  speedVal.textContent = `${speedSlider.value}ms`;
  if (autoTimer) {
    stopAuto();
    startAuto();
  }
});

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  const saved = await window.tame.storage.get("lastN");
  if (typeof saved === "number") {
    nSlider.value = saved;
  }
  buildGrid();
});

nSlider.addEventListener("change", () => {
  window.tame.storage.set("lastN", parseInt(nSlider.value, 10));
});

speedVal.textContent = `${speedSlider.value}ms`;
buildGrid();
