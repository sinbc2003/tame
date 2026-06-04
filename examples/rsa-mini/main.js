// RSA 암호 미니 — 작은 수로 보는 공개키 (Tier 3 .eduapp)

const PRIMES = [3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113];

const pSlider = document.getElementById("pSlider");
const qSlider = document.getElementById("qSlider");
const pVal = document.getElementById("pVal");
const qVal = document.getElementById("qVal");
const ePick = document.getElementById("ePick");
const mInput = document.getElementById("mInput");
const f1 = document.getElementById("f1");
const f2 = document.getElementById("f2");
const f3 = document.getElementById("f3");
const f4 = document.getElementById("f4");
const f5 = document.getElementById("f5");
const f6 = document.getElementById("f6");
const keyPub = document.getElementById("keyPub");
const keyPriv = document.getElementById("keyPriv");
const factorVis = document.getElementById("factorVis");
const prevStepBtn = document.getElementById("prevStepBtn");
const nextStepBtn = document.getElementById("nextStepBtn");
const autoBtn = document.getElementById("autoBtn");

pSlider.max = String(PRIMES.length - 1);
qSlider.max = String(PRIMES.length - 1);

const state = {
  pIdx: 3,    // p = 11
  qIdx: 4,    // q = 13
  e: 7,
  m: 42,
  step: 1,    // 1..6
  autoTimer: null,
};

// === 수학 ===
function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a;
}
function extEuclid(a, b) {
  // returns { g, x, y } with a*x + b*y = g
  if (b === 0) return { g: a, x: 1, y: 0 };
  const r = extEuclid(b, a % b);
  return { g: r.g, x: r.y, y: r.x - Math.floor(a / b) * r.y };
}
function modInv(e, phi) {
  const { g, x } = extEuclid(e, phi);
  if (g !== 1) return null;
  return ((x % phi) + phi) % phi;
}
function modPow(base, exp, mod) {
  // BigInt 사용 — exp는 number, base/mod 작더라도 base^exp 가 number 한도 넘을 수 있음
  let b = BigInt(base) % BigInt(mod);
  let e = BigInt(exp);
  let m = BigInt(mod);
  let r = 1n;
  if (m === 1n) return 0;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    e >>= 1n;
    b = (b * b) % m;
  }
  return Number(r);
}
function eCandidates(phi) {
  const arr = [];
  for (const c of [3, 5, 7, 11, 13, 17, 19, 23, 29, 65537]) {
    if (c < phi && gcd(c, phi) === 1) arr.push(c);
    if (arr.length >= 6) break;
  }
  return arr;
}

// === 렌더 ===
function paramsValid() {
  return PRIMES[state.pIdx] !== PRIMES[state.qIdx];
}

function compute() {
  // p === q 자동 보정: q를 다음 소수로 밀어냄 (마지막 소수면 이전 소수로)
  if (PRIMES[state.pIdx] === PRIMES[state.qIdx]) {
    if (state.qIdx + 1 < PRIMES.length) state.qIdx += 1;
    else if (state.qIdx > 0) state.qIdx -= 1;
  }
  const p = PRIMES[state.pIdx], q = PRIMES[state.qIdx];
  const same = (p === q);
  const n = p * q;
  const phi = (p - 1) * (q - 1);
  const cands = same ? [] : eCandidates(phi);
  if (!cands.includes(state.e)) state.e = cands[0] || 3;
  const d = same ? null : modInv(state.e, phi);
  // m 정합
  if (state.m < 0 || state.m >= n) state.m = Math.min(state.m, n - 1);
  const c = (d == null) ? null : modPow(state.m, state.e, n);
  const mDec = (d == null) ? null : modPow(c, d, n);
  return { p, q, n, phi, e: state.e, d, m: state.m, c, mDec, cands, same };
}

function renderPick(cands) {
  ePick.innerHTML = "";
  cands.forEach((c) => {
    const btn = document.createElement("button");
    btn.textContent = `e = ${c}`;
    if (c === state.e) btn.classList.add("on");
    btn.addEventListener("click", () => {
      state.e = c;
      renderAll();
      saveState();
    });
    ePick.appendChild(btn);
  });
}

function renderAll() {
  pVal.textContent = String(PRIMES[state.pIdx]);
  qVal.textContent = String(PRIMES[state.qIdx]);
  pSlider.value = String(state.pIdx);
  qSlider.value = String(state.qIdx);

  const r = compute();

  // 평문 m 범위 힌트 갱신
  const mHint = document.getElementById("mHint");
  if (mHint) {
    mHint.textContent = `0 ≤ m < n = ${r.n}`;
  }
  if (mInput) {
    mInput.max = String(r.n - 1);
  }

  if (r.same) {
    [f1, f2, f3, f4, f5, f6].forEach((el) => el.innerHTML = "");
    f1.innerHTML = `<span class="err">p = q = ${r.p} (서로 다른 소수여야 합니다)</span>`;
    keyPub.innerHTML = `— <span class="lock">$p \\ne q$ 필요</span>`;
    keyPriv.innerHTML = `— <span class="lock">$p \\ne q$ 필요</span>`;
    ePick.innerHTML = "";
    factorVis.innerHTML = "—";
    setActiveStep(1);
    return;
  }
  renderPick(r.cands);

  f1.innerHTML = `p = <b>${r.p}</b>, q = <b>${r.q}</b>`;
  f2.innerHTML = `$n = p \\cdot q$ = <span class="pub">${r.n}</span> &nbsp;|&nbsp; $\\varphi(n) = (p-1)(q-1)$ = ${r.p-1}·${r.q-1} = <b>${r.phi}</b>`;
  f3.innerHTML = `$e$ = <span class="pub">${r.e}</span> &nbsp;<small>($\\gcd(${r.e}, ${r.phi}) = 1$)</small>`;
  if (r.d == null) {
    f4.innerHTML = `<span class="err">$d$ 존재하지 않음 ($\\gcd$ 조건 위배)</span>`;
  } else {
    f4.innerHTML = `$${r.e} \\cdot d \\equiv 1 \\pmod{${r.phi}}$ &nbsp;⇒&nbsp; $d$ = <span class="priv">${r.d}</span>`;
  }
  if (r.c == null) {
    f5.innerHTML = "—";
    f6.innerHTML = "—";
  } else {
    f5.innerHTML = `$m$ = <b>${r.m}</b> &nbsp;⇒&nbsp; $c = ${r.m}^{${r.e}} \\bmod ${r.n}$ = <span class="pub">${r.c}</span>`;
    const ok = (r.mDec === r.m);
    f6.innerHTML = `$c^d \\bmod n = ${r.c}^{${r.d}} \\bmod ${r.n}$ = <span class="priv">${r.mDec}</span> ${ok ? "✓" : "<span class='err'>✗</span>"} (원래 $m$ = ${r.m})`;
  }
  keyPub.innerHTML = `(n=${r.n}, e=${r.e}) <span class="lock">누구나 볼 수 있음</span>`;
  keyPriv.innerHTML = r.d == null ? "— " : `(n=${r.n}, d=${r.d}) <span class="lock">절대 비밀</span>`;

  // 인수분해 시뮬
  let trial = 0;
  for (let t = 2; t <= Math.floor(Math.sqrt(r.n)); t++) {
    trial++;
    if (r.n % t === 0) break;
  }
  const dataBits = Math.ceil(Math.log2(r.n + 1));
  const realBits = 2048;
  const ratio = Math.pow(2, (realBits - dataBits) / 4);
  factorVis.innerHTML = `
    <div>현재 $n$ = <b>${r.n}</b> (약 ${dataBits} 비트) &rarr; 시행 분할로 <span class="ops">${trial}</span>회만에 인수 발견.</div>
    <div class="secs">실제 RSA-2048에서는 같은 알고리즘이 약 $2^{${realBits/2}}$회 시도. 현재 컴퓨터로 우주 나이의 $\\sim 10^{${Math.floor(Math.log10(ratio))}}$배가 필요.</div>
  `;

  setActiveStep(state.step);
}

function setActiveStep(s) {
  state.step = Math.max(1, Math.min(6, s));
  for (let i = 1; i <= 6; i++) {
    const el = document.getElementById(`step${i}`);
    el.classList.toggle("active", i <= state.step);
  }
}

// === 이벤트 ===
pSlider.addEventListener("input", () => {
  state.pIdx = parseInt(pSlider.value, 10);
  renderAll();
  saveState();
});
qSlider.addEventListener("input", () => {
  state.qIdx = parseInt(qSlider.value, 10);
  renderAll();
  saveState();
});
mInput.addEventListener("input", () => {
  state.m = Math.max(0, parseInt(mInput.value || "0", 10));
  renderAll();
  saveState();
});

prevStepBtn.addEventListener("click", () => setActiveStep(state.step - 1));
nextStepBtn.addEventListener("click", () => setActiveStep(state.step + 1));

autoBtn.addEventListener("click", () => {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
    autoBtn.textContent = "전체 단계 자동 진행";
    return;
  }
  state.step = 1;
  setActiveStep(1);
  autoBtn.textContent = "정지";
  state.autoTimer = setInterval(() => {
    if (state.step >= 6) {
      clearInterval(state.autoTimer);
      state.autoTimer = null;
      autoBtn.textContent = "전체 단계 자동 진행";
      return;
    }
    setActiveStep(state.step + 1);
  }, 700);
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) return;
  if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); setActiveStep(state.step + 1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); setActiveStep(state.step - 1); }
});

// === 저장/복원 ===
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("rsa-mini:state", {
      pIdx: state.pIdx, qIdx: state.qIdx, e: state.e, m: state.m, step: state.step,
    });
  } catch (e) {}
}
async function loadState() {
  if (!window.tame || !window.tame.storage) return false;
  try {
    const s = await window.tame.storage.get("rsa-mini:state");
    if (s && typeof s === "object") {
      if (typeof s.pIdx === "number") state.pIdx = s.pIdx;
      if (typeof s.qIdx === "number") state.qIdx = s.qIdx;
      if (typeof s.e === "number") state.e = s.e;
      if (typeof s.m === "number") state.m = s.m;
      if (typeof s.step === "number") state.step = s.step;
      mInput.value = String(state.m);
      return true;
    }
  } catch (e) {}
  return false;
}

async function init() {
  await loadState();
  mInput.value = String(state.m);
  renderAll();
}

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    if (window.tame.log) window.tame.log.info("activated", { id: window.tame.app.id });
    init();
  });
}

init();
