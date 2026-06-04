// 다항식 나눗셈 — 조립제법과 나머지정리 (Tier 1 .eduapp, Archetype D)

// === DOM ===
const modeTabs = document.getElementById("modeTabs");
const stageTitle = document.getElementById("stageTitle");
const stageMeta = document.getElementById("stageMeta");
const stageContent = document.getElementById("stageContent");
const synBanner = document.getElementById("synBanner");
const curFx = document.getElementById("curFx");
const curDivisor = document.getElementById("curDivisor");
const curQuot = document.getElementById("curQuot");
const curRem = document.getElementById("curRem");

const degSlider = document.getElementById("degSlider");
const degVal = document.getElementById("degVal");
const aSlider = document.getElementById("aSlider");
const aVal = document.getElementById("aVal");
const coefGrid = document.getElementById("coefGrid");
const presetRow = document.getElementById("presetRow");

const stepBtn = document.getElementById("stepBtn");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");
const candidateToggleWrap = document.getElementById("candidateToggleWrap");
const candidateToggle = document.getElementById("candidateToggle");

const eqRem = document.getElementById("eqRem");
const eqFactor = document.getElementById("eqFactor");
const eqRational = document.getElementById("eqRational");
const eqVerify = document.getElementById("eqVerify");

// === 상태 ===
const PRESETS = [
  { coefs: [1, -6, 11, -6], a: 1 },     // (x-1)(x-2)(x-3)
  { coefs: [1, 0, -7, 6], a: 1 },       // (x-1)(x-2)(x+3)
  { coefs: [2, 3, -8, 3], a: 1 },       // (x-1)(2x-1)(x+3)
  { coefs: [1, 0, -10, 0, 9], a: 1 },   // (x-1)(x+1)(x-3)(x+3)
];

const state = {
  mode: 0,                  // 0: synthetic, 1: verify, 2: factorize
  deg: 3,
  coefs: [1, -6, 11, -6],   // length = deg + 1
  a: 1,
  step: 0,                  // synthetic 진행 단계 (0..2*deg)
  showCandidates: true,
  // 인수분해 모드 상태
  factorize: {
    initialCoefs: null,
    currentCoefs: null,
    extractedRoots: [],     // [a1, a2, ...]
    candidates: [],         // [{a:value, fa:value, tested:bool}]
    triedIdx: -1,           // 마지막으로 시도한 후보 인덱스
    foundIdx: -1,           // 0이 된 후보 인덱스
    phase: "idle",          // idle | testing | found | exhausted
  },
};

let dirty = true;
function markDirty() { dirty = true; }

// === 유틸 ===
function fmtNum(n) {
  if (Number.isInteger(n)) return n.toString();
  // 0.5, 1.5 등은 그대로
  return Number(n.toFixed(4)).toString();
}

function fmtCoefTerm(c, deg, isLeading) {
  if (c === 0) return null;
  const abs = Math.abs(c);
  const sign = c < 0 ? "-" : (isLeading ? "" : "+");
  let body;
  if (deg === 0) {
    body = fmtNum(abs);
  } else if (deg === 1) {
    body = (abs === 1 ? "" : fmtNum(abs)) + "x";
  } else {
    body = (abs === 1 ? "" : fmtNum(abs)) + "x^{" + deg + "}";
  }
  return (isLeading ? sign + body : sign + " " + body);
}

function polyToTex(coefs) {
  if (!coefs || coefs.length === 0) return "0";
  const n = coefs.length - 1;
  const parts = [];
  for (let i = 0; i < coefs.length; i++) {
    const t = fmtCoefTerm(coefs[i], n - i, parts.length === 0);
    if (t !== null) parts.push(t);
  }
  if (parts.length === 0) return "0";
  return parts.join(" ");
}

function polyToPlain(coefs) {
  if (!coefs || coefs.length === 0) return "0";
  const n = coefs.length - 1;
  const out = [];
  for (let i = 0; i < coefs.length; i++) {
    const c = coefs[i];
    const d = n - i;
    if (c === 0) continue;
    const abs = Math.abs(c);
    const sign = c < 0 ? "−" : (out.length === 0 ? "" : "+");
    let body;
    if (d === 0) body = fmtNum(abs);
    else if (d === 1) body = (abs === 1 ? "" : fmtNum(abs)) + "x";
    else body = (abs === 1 ? "" : fmtNum(abs)) + "x" + supDigit(d);
    out.push((out.length === 0 ? sign + body : sign + " " + body));
  }
  return out.length === 0 ? "0" : out.join(" ");
}

function supDigit(n) {
  const map = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  return n.toString().split("").map((c) => map[c] || c).join("");
}

function evalPoly(coefs, x) {
  let v = 0;
  for (const c of coefs) v = v * x + c;
  return v;
}

// 조립제법: f(x) ÷ (x - a) — 몫 + 나머지
function syntheticDivide(coefs, a) {
  const n = coefs.length;
  const broughtDown = new Array(n).fill(0);  // 아래쪽 행 (몫 + 나머지)
  const products = new Array(n).fill(null);   // 곱 행 (첫 칸은 null)
  broughtDown[0] = coefs[0];
  for (let i = 1; i < n; i++) {
    products[i] = broughtDown[i - 1] * a;
    broughtDown[i] = coefs[i] + products[i];
  }
  return {
    products,
    broughtDown,
    quotient: broughtDown.slice(0, n - 1),
    remainder: broughtDown[n - 1],
  };
}

// 약수 (정수)
function divisors(n) {
  n = Math.abs(Math.round(n));
  if (n === 0) return [1]; // 0의 경우 보호
  const arr = [];
  for (let i = 1; i <= n; i++) {
    if (n % i === 0) arr.push(i);
  }
  return arr;
}

// 정수 근 후보: ±p/q (p|상수항, q|최고차항)
function rationalCandidates(coefs) {
  const lead = coefs[0];
  const constant = coefs[coefs.length - 1];
  if (constant === 0) {
    // x = 0 근. 일단 후보에 0 포함.
    return [{ a: 0, label: "0" }];
  }
  const ps = divisors(constant);
  const qs = divisors(lead);
  const seen = new Set();
  const list = [];
  for (const p of ps) {
    for (const q of qs) {
      const v = p / q;
      for (const sign of [1, -1]) {
        const x = sign * v;
        const key = x.toString();
        if (!seen.has(key)) {
          seen.add(key);
          let label;
          if (q === 1) label = (sign < 0 ? "−" : "") + p;
          else label = (sign < 0 ? "−" : "") + p + "/" + q;
          list.push({ a: x, label });
        }
      }
    }
  }
  // 절댓값 작은 정수 우선 (보기 좋음)
  list.sort((u, v) => {
    const au = Math.abs(u.a), av = Math.abs(v.a);
    if (au !== av) return au - av;
    return u.a - v.a;
  });
  return list;
}

// === 계수 입력 셀 빌드 ===
function buildCoefGrid() {
  coefGrid.innerHTML = "";
  for (let i = 0; i < state.coefs.length; i++) {
    const d = state.coefs.length - 1 - i;
    const cell = document.createElement("div");
    cell.className = "coef-cell";
    const term = document.createElement("span");
    term.className = "term";
    term.textContent = d === 0 ? "상수항" : d === 1 ? "x" : "x" + supDigit(d);
    cell.appendChild(term);
    const inp = document.createElement("input");
    inp.type = "number";
    inp.step = "1";
    inp.value = String(state.coefs[i]);
    inp.dataset.idx = String(i);
    inp.addEventListener("input", () => {
      const v = parseFloat(inp.value);
      if (!Number.isFinite(v)) return;
      state.coefs[i] = v;
      // 인수분해 모드면 리셋
      if (state.mode === 2) initFactorize();
      else state.step = 0;
      markDirty();
      saveState();
    });
    cell.appendChild(inp);
    coefGrid.appendChild(cell);
  }
}

function setDeg(d) {
  d = Math.max(2, Math.min(5, d | 0));
  if (d === state.deg) return;
  const prevLen = state.coefs.length;
  const newLen = d + 1;
  if (newLen > prevLen) {
    // 앞쪽(높은 차수) 추가
    const added = newLen - prevLen;
    const padded = new Array(added).fill(0);
    padded[0] = state.coefs[0]; // 최고차항 유지
    state.coefs[0] = 0;          // 옛 자리 0
    state.coefs = padded.concat(state.coefs);
    // 정리: 위 방식이 어색하니 다시: 새 최고차 1, 나머지 0 채우기
    state.coefs = new Array(newLen).fill(0);
    state.coefs[0] = 1;
    state.coefs[newLen - 1] = -1;
  } else if (newLen < prevLen) {
    state.coefs = state.coefs.slice(prevLen - newLen);
    state.coefs[0] = 1;
  }
  state.deg = d;
  degVal.textContent = String(d);
  state.step = 0;
  buildCoefGrid();
  if (state.mode === 2) initFactorize();
  markDirty();
  saveState();
}

function setA(a) {
  state.a = a;
  aVal.textContent = fmtNum(a);
  state.step = 0;
  markDirty();
  saveState();
}

// === 모드 변경 ===
function setMode(m) {
  state.mode = m;
  state.step = 0;
  modeTabs.querySelectorAll(".mode-btn").forEach((b) => {
    b.classList.toggle("active", parseInt(b.dataset.mode, 10) === m);
  });
  candidateToggleWrap.style.display = m === 2 ? "" : "none";
  if (m === 2) initFactorize();
  markDirty();
  saveState();
}

// === 모드 1: 조립제법 단계별 렌더 ===
function renderSynthetic() {
  stageTitle.textContent = "조립제법 단계별";
  synBanner.style.display = "";
  const coefs = state.coefs;
  const a = state.a;
  const result = syntheticDivide(coefs, a);

  // 단계 정의:
  //   step = 0: 초기 (계수만 표시)
  //   step = 1: 첫 칸 가져오기 (broughtDown[0])
  //   step = 2k (k=1..n-1): products[k] 채워짐
  //   step = 2k+1: broughtDown[k] 채워짐
  //   최대 step = 2*(n-1) + 1 = 2n - 1, 단 step 시작 1로 매핑하기 위해 정리
  // 실제: step=0(아무것도), step=1(brought0), step=2(prod1), step=3(brought1), ...
  const n = coefs.length;
  const maxStep = 1 + 2 * (n - 1);
  state.step = Math.max(0, Math.min(maxStep, state.step));
  stageMeta.textContent = `단계 ${state.step} / ${maxStep}`;

  // 어떤 칸 채울지 판정
  const showProductIdx = (k) => state.step >= 2 + 2 * (k - 1); // k=1.. => step>=2,4,6,...
  const showBroughtIdx = (k) => {
    if (k === 0) return state.step >= 1;
    return state.step >= 3 + 2 * (k - 1); // k=1 => step>=3, k=2 => step>=5
  };
  const highlightCell = (() => {
    // 현재 단계에 막 칠해진 칸을 강조
    if (state.step === 0) return null;
    if (state.step === 1) return { row: "brought", k: 0 };
    const s = state.step - 1; // 1..(2n-2)
    const k = Math.floor((s + 1) / 2);
    const isProd = (s % 2 === 1); // s=1 prod, s=2 brought, s=3 prod...
    return isProd ? { row: "product", k } : { row: "brought", k };
  })();

  // 빌드 표
  const cols = n;
  let html = "";
  html += '<div class="synthetic" style="--cols:' + cols + '">';

  // Row 0: 자리수(차수) 헤더 — 학생이 각 칸의 의미를 즉시 인지하도록
  html += '<div class="syn-row">';
  html += '<div class="row-label" style="font-size:9px;">차수</div>';
  for (let i = 0; i < n; i++) {
    const d = n - 1 - i;
    const lab = d === 0 ? "상수항" : (d === 1 ? "x" : "x" + supDigit(d));
    html += '<div class="syn-cell empty" style="height:22px;font-size:11px;border:none;background:transparent;color:var(--muted);">' + lab + '</div>';
  }
  html += '</div>';

  // Row 1: divisor + coefs
  html += '<div class="syn-row">';
  html += '<div class="syn-cell divisor" title="나누는 수 a — (x − a)로 나눌 때의 a">' + fmtNum(a) + '</div>';
  for (let i = 0; i < n; i++) {
    const d = n - 1 - i;
    const ttl = d === 0 ? '상수항 계수' : (d === 1 ? 'x항 계수' : 'x^' + d + ' 계수');
    html += '<div class="syn-cell coef" title="' + ttl + '">' + fmtNum(coefs[i]) + '</div>';
  }
  html += '</div>';

  // Row 2: products row (with × label)
  html += '<div class="syn-row">';
  html += '<div class="row-label">× a</div>';
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      html += '<div class="syn-cell empty">·</div>';
    } else {
      const k = i;
      const visible = showProductIdx(k);
      const cls = "syn-cell" + (visible ? " product" : " empty") +
        (highlightCell && highlightCell.row === "product" && highlightCell.k === k ? " highlight" : "");
      const ttl = '곱하기 단계: 직전 결과 × a = ' + (visible ? fmtNum(result.products[k]) : '?');
      html += '<div class="' + cls + '" title="' + ttl + '">' + (visible ? fmtNum(result.products[k]) : "·") + '</div>';
    }
  }
  html += '</div>';

  // Bar
  html += '<div class="syn-row bar-row"><div class="row-label">+</div><div></div></div>';

  // Row 3: brought down (sum)
  html += '<div class="syn-row">';
  html += '<div class="row-label">결과</div>';
  for (let i = 0; i < n; i++) {
    const visible = showBroughtIdx(i);
    const isRem = (i === n - 1);
    let cls = "syn-cell";
    if (visible) {
      if (isRem) cls += " remainder";
      else if (i === 0) cls += " bring";
      else cls += " sum";
    } else {
      cls += " empty";
    }
    if (highlightCell && highlightCell.row === "brought" && highlightCell.k === i) cls += " highlight";
    let ttl;
    if (i === 0) ttl = '첫 칸: 첫 계수를 그대로 가져옴 (가져오기)';
    else if (isRem) ttl = '마지막 칸 = 나머지 R = f(a) — 나머지정리';
    else ttl = (i + 1) + '번째 칸: 위 계수 + 곱셈 결과 (더하기 단계, 몫의 한 항 계수)';
    html += '<div class="' + cls + '" title="' + ttl + '">' + (visible ? fmtNum(result.broughtDown[i]) : "·") + '</div>';
  }
  html += '</div>';

  // Row 4: 결과 자리수 라벨 — 몫의 각 항 차수 + 나머지
  html += '<div class="syn-row">';
  html += '<div class="row-label" style="font-size:9px;">의미</div>';
  for (let i = 0; i < n; i++) {
    const isRem = (i === n - 1);
    let lab;
    if (isRem) lab = "나머지 R";
    else {
      const d = n - 2 - i; // 몫의 자리: 첫 칸 → x^(n-2), 두 칸 → x^(n-3), ..., 마지막 몫 칸 → 상수항
      lab = d === 0 ? "Q 상수항" : (d === 1 ? "Q의 x" : "Q의 x" + supDigit(d));
    }
    const colorStyle = isRem ? "color:var(--accent);font-weight:700;" : "color:var(--muted);";
    html += '<div class="syn-cell empty" style="height:22px;font-size:10px;border:none;background:transparent;' + colorStyle + '">' + lab + '</div>';
  }
  html += '</div>';
  html += '</div>';

  // 진행 안내
  let actionText = "";
  if (state.step === 0) {
    actionText = "다음: 첫 계수 " + fmtNum(coefs[0]) + " 를 그대로 아래로 가져오기";
  } else if (state.step === 1) {
    actionText = "첫 계수 가져왔습니다. 다음: 가져온 값에 a=" + fmtNum(a) + " 곱하여 다음 칸 위로 올리기";
  } else if (state.step >= maxStep) {
    actionText = "완료: 마지막 칸 = 나머지 R = " + fmtNum(result.remainder) + " = f(" + fmtNum(a) + ")";
  } else {
    const s = state.step - 1;
    const k = Math.floor((s + 1) / 2);
    const isProd = (s % 2 === 1);
    if (isProd) {
      actionText = "곱하기: " + fmtNum(result.broughtDown[k - 1]) + " × " + fmtNum(a) + " = " + fmtNum(result.products[k]);
    } else {
      actionText = "더하기: " + fmtNum(coefs[k]) + " + " + fmtNum(result.products[k]) + " = " + fmtNum(result.broughtDown[k]);
    }
  }
  html += '<div class="formula-block"><div class="lbl">현재 동작</div>' + escapeHtml(actionText) + '</div>';

  stageContent.innerHTML = html;

  // 배너 갱신
  curFx.textContent = polyToPlain(coefs);
  curDivisor.textContent = "x − " + fmtNum(a);
  if (state.step >= maxStep) {
    curQuot.textContent = polyToPlain(result.quotient);
    curRem.textContent = fmtNum(result.remainder);
  } else {
    // 부분 표시
    const partialQ = result.quotient.map((v, idx) => showBroughtIdx(idx) ? v : null);
    if (partialQ.every((v) => v === null)) curQuot.textContent = "—";
    else curQuot.textContent = polyToPlain(partialQ.map((v) => v === null ? 0 : v)) + "  (진행중)";
    curRem.textContent = showBroughtIdx(n - 1) ? fmtNum(result.remainder) : "—";
  }
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// === 모드 2: 나머지정리 검증 ===
function renderVerify() {
  stageTitle.textContent = "나머지정리 검증 — 두 길로 같은 값에 도달";
  synBanner.style.display = "";
  const coefs = state.coefs;
  const a = state.a;
  const result = syntheticDivide(coefs, a);
  const directVal = evalPoly(coefs, a);
  stageMeta.textContent = "직접 대입 vs 조립제법 나머지";

  // 좌측: f(a) 직접 대입 단계별
  let leftLines = [];
  // 식: c_n a^n + c_{n-1} a^{n-1} + ... + c_0
  const n = coefs.length;
  let parts = [];
  for (let i = 0; i < n; i++) {
    const c = coefs[i];
    const d = n - 1 - i;
    if (c === 0) continue;
    let body;
    if (d === 0) body = fmtNum(c);
    else if (d === 1) body = fmtNum(c) + "·(" + fmtNum(a) + ")";
    else body = fmtNum(c) + "·(" + fmtNum(a) + ")^" + d;
    parts.push(body);
  }
  const sub1 = parts.length === 0 ? "0" : parts.join(" + ").replace(/\+ -/g, "− ").replace(/\+ −/g, "− ");
  leftLines.push("f(" + fmtNum(a) + ") = " + sub1);

  // 각 항 계산 결과
  const evals = [];
  for (let i = 0; i < n; i++) {
    const c = coefs[i];
    const d = n - 1 - i;
    if (c === 0) continue;
    const v = c * Math.pow(a, d);
    evals.push(fmtNum(v));
  }
  if (evals.length > 0) leftLines.push("       = " + evals.join(" + ").replace(/\+ -/g, "− "));
  leftLines.push("       = " + fmtNum(directVal));

  // 우측: 조립제법 결과 요약
  let rightLines = [];
  rightLines.push("[1] 조립제법으로 f(x) ÷ (x − " + fmtNum(a) + ") 수행");
  rightLines.push("[2] 몫 Q(x) = " + polyToPlain(result.quotient));
  rightLines.push("[3] 나머지 R = " + fmtNum(result.remainder));

  const match = Math.abs(directVal - result.remainder) < 1e-9;

  let html = '<div class="verify-grid">';
  html += '<div class="verify-card">';
  html += '<h3>① 직접 대입: f(' + fmtNum(a) + ')</h3>';
  for (const ln of leftLines) {
    html += '<div class="expand-line">' + escapeHtml(ln) + '</div>';
  }
  html += '<div class="result">f(' + fmtNum(a) + ') = ' + fmtNum(directVal) + '</div>';
  html += '</div>';
  html += '<div class="verify-card">';
  html += '<h3>② 조립제법 나머지</h3>';
  for (const ln of rightLines) {
    html += '<div class="expand-line">' + escapeHtml(ln) + '</div>';
  }
  html += '<div class="result">R = ' + fmtNum(result.remainder) + '</div>';
  html += '</div>';
  html += '</div>';

  html += '<div class="formula-block" style="margin-top:8px;">';
  html += '<div class="lbl">결론</div>';
  if (match) {
    html += '두 값이 일치한다 → 나머지정리: <span class="mono">f(a) = (조립제법의 나머지)</span> 확인.';
    if (Math.abs(result.remainder) < 1e-9) {
      html += ' 또한 R = 0이므로 인수정리에 의해 (x − ' + fmtNum(a) + ')는 f(x)의 인수이다.';
    }
  } else {
    html += '계산 오차 ' + fmtNum(Math.abs(directVal - result.remainder));
  }
  html += '</div>';

  stageContent.innerHTML = html;

  curFx.textContent = polyToPlain(coefs);
  curDivisor.textContent = "x − " + fmtNum(a);
  curQuot.textContent = polyToPlain(result.quotient);
  curRem.textContent = fmtNum(result.remainder);
}

// === 모드 3: 인수정리로 인수분해 ===
function initFactorize() {
  state.factorize = {
    initialCoefs: state.coefs.slice(),
    currentCoefs: state.coefs.slice(),
    extractedRoots: [],
    candidates: rationalCandidates(state.coefs),
    triedIdx: -1,
    foundIdx: -1,
    phase: "idle",
  };
}

function factorizeStep() {
  const f = state.factorize;
  if (!f.currentCoefs) return;
  // 이미 1차 이하로 떨어졌으면 종료
  if (f.currentCoefs.length <= 2) {
    f.phase = "exhausted";
    return;
  }
  // 다음 후보 찾기 (아직 시도하지 않은)
  let nextIdx = -1;
  for (let i = f.triedIdx + 1; i < f.candidates.length; i++) {
    if (f.candidates[i].tested === undefined) {
      nextIdx = i;
      break;
    }
  }
  if (nextIdx === -1) {
    f.phase = "exhausted";
    return;
  }
  const cand = f.candidates[nextIdx];
  const fa = evalPoly(f.currentCoefs, cand.a);
  cand.fa = fa;
  cand.tested = (Math.abs(fa) < 1e-9) ? "zero" : "nonzero";
  f.triedIdx = nextIdx;

  if (cand.tested === "zero") {
    // 인수 추출: 조립제법
    const r = syntheticDivide(f.currentCoefs, cand.a);
    f.extractedRoots.push(cand.a);
    f.currentCoefs = r.quotient;
    // 새 다항식에 대한 후보 재계산
    f.candidates = rationalCandidates(f.currentCoefs);
    f.triedIdx = -1;
    f.foundIdx = nextIdx;
    f.phase = (f.currentCoefs.length <= 2) ? "exhausted" : "found";
  } else {
    f.foundIdx = -1;
    f.phase = "testing";
  }
}

function renderFactorize() {
  stageTitle.textContent = "인수정리로 인수분해";
  synBanner.style.display = "none";
  const f = state.factorize;
  if (!f.initialCoefs) initFactorize();

  // 메타
  const totalRoots = f.extractedRoots.length;
  stageMeta.textContent = `추출된 인수 ${totalRoots}개 · 남은 다항식 차수 ${f.currentCoefs.length - 1}`;

  let html = '<div class="factor-stage">';

  // 원본 다항식
  html += '<div class="formula-block"><div class="lbl">원본 f(x)</div>';
  html += '<span class="mono" style="font-size:14px">' + escapeHtml(polyToPlain(f.initialCoefs)) + '</span>';
  html += '</div>';

  // 현재 검사 중인 다항식
  html += '<div class="formula-block"><div class="lbl">남은 다항식</div>';
  html += '<span class="mono" style="font-size:14px">' + escapeHtml(polyToPlain(f.currentCoefs)) + '</span>';
  html += '</div>';

  // 후보 표시
  if (state.showCandidates) {
    html += '<div class="formula-block"><div class="lbl">정수 근 후보 (±p/q)</div>';
    html += '<div class="candidates">';
    for (let i = 0; i < f.candidates.length; i++) {
      const c = f.candidates[i];
      let cls = "cand";
      let title = "후보 " + c.label;
      if (c.tested === "zero") { cls += " tested-zero"; title = "f(" + c.label + ") = 0 → 인수!"; }
      else if (c.tested === "nonzero") { cls += " tested-nonzero"; title = "f(" + c.label + ") = " + fmtNum(c.fa); }
      html += '<span class="' + cls + '" title="' + escapeHtml(title) + '">' + escapeHtml(c.label) + '</span>';
    }
    html += '</div></div>';
  }

  // 진행 단계
  if (f.triedIdx >= 0 && f.candidates[f.triedIdx]) {
    const c = f.candidates[f.triedIdx];
    html += '<div class="factor-step">';
    if (c.tested === "zero") {
      html += '✓ <strong>f(' + c.label + ') = 0</strong> → (x − ' + c.label + ')는 인수. 조립제법으로 추출 완료.';
    } else if (c.tested === "nonzero") {
      html += '✗ f(' + c.label + ') = ' + fmtNum(c.fa) + ' ≠ 0 → (x − ' + c.label + ')는 인수 아님.';
    }
    html += '</div>';
  }

  // 결과
  const allRoots = f.extractedRoots.slice();
  // 남은 다항식이 1차이면 자동으로 근 추출
  let trailingPoly = f.currentCoefs.slice();
  let trailingFactor = "";
  if (trailingPoly.length === 2) {
    const lead = trailingPoly[0];
    const con = trailingPoly[1];
    if (lead === 1) {
      allRoots.push(-con);
      trailingFactor = "";
    } else {
      // 일차식: ax + b → a(x + b/a)
      trailingFactor = "(" + fmtNum(lead) + "x " + (con >= 0 ? "+ " : "− ") + fmtNum(Math.abs(con)) + ")";
    }
  } else if (trailingPoly.length > 2) {
    trailingFactor = "(" + polyToPlain(trailingPoly) + ")";
  } else if (trailingPoly.length === 1) {
    // 상수 — 최고차계수 외출
    if (trailingPoly[0] !== 1) trailingFactor = fmtNum(trailingPoly[0]);
  }

  html += '<div class="factor-result">';
  html += '<div class="lbl">인수분해 결과 (현재까지)</div>';
  let resultExpr = "";
  if (f.initialCoefs[0] !== 1) resultExpr += fmtNum(f.initialCoefs[0]) + " · ";
  for (const r of allRoots) {
    resultExpr += "(x " + (r >= 0 ? "− " : "+ ") + fmtNum(Math.abs(r)) + ")";
  }
  if (trailingFactor) resultExpr += trailingFactor;
  if (resultExpr === "") resultExpr = polyToPlain(f.initialCoefs);
  html += '<span class="mono" style="font-size:14px">f(x) = ' + escapeHtml(resultExpr) + '</span>';

  if (f.phase === "exhausted") {
    if (allRoots.length === f.initialCoefs.length - 1) {
      html += '<div style="margin-top:6px;color:var(--sage);font-weight:700;">완전 인수분해 완료!</div>';
    } else if (allRoots.length === 0) {
      // 정수/유리근 자체가 없음
      html += '<div class="exhausted-note" style="margin-top:8px; padding:8px 10px; border-left:3px solid var(--accent); background:rgba(199,93,44,0.06); border-radius:2px;">';
      html += '<div style="font-weight:700; color:var(--accent); margin-bottom:3px;">정수 범위 약수 없음 — 유리근 후보 모두 실패</div>';
      html += '<div style="color:var(--muted); font-size:12px; line-height:1.5">유리근 정리(\\(\\pm p/q\\))로는 분해 불가 → 무리근(예: \\(x^2-2\\) → \\(\\pm\\sqrt{2}\\)) 또는 허수근(예: \\(x^2+1\\) → \\(\\pm i\\))을 가질 수 있음.</div>';
      html += '</div>';
    } else if (f.currentCoefs.length > 2) {
      html += '<div class="exhausted-note" style="margin-top:8px; padding:8px 10px; border-left:3px solid var(--accent); background:rgba(199,93,44,0.06); border-radius:2px;">';
      html += '<div style="font-weight:700; color:var(--accent); margin-bottom:3px;">유리근 후보 소진</div>';
      html += '<div style="color:var(--muted); font-size:12px; line-height:1.5">남은 ' + (f.currentCoefs.length - 1) + '차식은 무리근 또는 허수근을 가짐. 예) \\(x^2+1\\)은 \\(\\pm i\\), \\(x^2-2\\)는 \\(\\pm\\sqrt{2}\\).</div>';
      html += '</div>';
    }
  }
  html += '</div>';

  html += '</div>';
  stageContent.innerHTML = html;
}

// === 단계/리셋 ===
function nextStep() {
  if (state.mode === 0) {
    const n = state.coefs.length;
    const maxStep = 1 + 2 * (n - 1);
    if (state.step < maxStep) state.step++;
    markDirty();
  } else if (state.mode === 2) {
    factorizeStep();
    markDirty();
  }
}

function resetProgress() {
  if (state.mode === 0) {
    state.step = 0;
  } else if (state.mode === 2) {
    initFactorize();
  }
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; autoBtn.textContent = "자동 재생"; }
  markDirty();
}

let autoTimer = null;
function toggleAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
    autoBtn.textContent = "자동 재생";
    return;
  }
  autoBtn.textContent = "정지";
  autoTimer = setInterval(() => {
    if (state.mode === 0) {
      const n = state.coefs.length;
      const maxStep = 1 + 2 * (n - 1);
      if (state.step >= maxStep) {
        clearInterval(autoTimer);
        autoTimer = null;
        autoBtn.textContent = "자동 재생";
        return;
      }
      state.step++;
    } else if (state.mode === 2) {
      factorizeStep();
      if (state.factorize.phase === "exhausted") {
        clearInterval(autoTimer);
        autoTimer = null;
        autoBtn.textContent = "자동 재생";
      }
    }
    markDirty();
  }, 700);
}

// === 정리 식 (KaTeX) ===
function renderTheorems() {
  const a = state.a;
  const fa = evalPoly(state.coefs, a);
  if (!window.katex) return;
  try {
    katex.render(String.raw`f(x) = (x-a)\,Q(x) + f(a)`, eqRem, { throwOnError: false });
    katex.render(String.raw`f(a) = 0 \iff (x-a) \mid f(x)`, eqFactor, { throwOnError: false });
    // 정수 근 후보
    const lead = state.coefs[0];
    const con = state.coefs[state.coefs.length - 1];
    katex.render(
      String.raw`\pm\frac{p}{q},\ p\mid ` + Math.abs(con) + String.raw`,\ q\mid ` + Math.abs(lead),
      eqRational, { throwOnError: false }
    );
    // 검산식: f(x) = (x-a)Q(x) + R 의 현재 값
    const result = syntheticDivide(state.coefs, a);
    const qTex = polyToTex(result.quotient);
    const rTex = fmtNum(result.remainder);
    const aTex = fmtNum(a);
    const fxTex = polyToTex(state.coefs);
    katex.render(
      `${fxTex} = (x ${a >= 0 ? "-" : "+"} ${fmtNum(Math.abs(a))})(${qTex}) ${result.remainder >= 0 ? "+" : "-"} ${fmtNum(Math.abs(result.remainder))}`,
      eqVerify,
      { throwOnError: false, displayMode: false }
    );
    // 추가: 현재 f(a) 표시 위해 eqRem에 보충
    eqRem.innerHTML += `<div style="margin-top:4px;font-size:11px;color:var(--accent)">f(${fmtNum(a)}) = ${fmtNum(fa)}</div>`;
  } catch (e) {
    // ignore
  }
}

// === 메인 렌더 ===
function render() {
  if (state.mode === 0) renderSynthetic();
  else if (state.mode === 1) renderVerify();
  else if (state.mode === 2) renderFactorize();
  renderTheorems();
}

function loop() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// === 이벤트 ===
modeTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-btn");
  if (!btn) return;
  setMode(parseInt(btn.dataset.mode, 10));
});

degSlider.addEventListener("input", () => {
  setDeg(parseInt(degSlider.value, 10));
});

aSlider.addEventListener("input", () => {
  setA(parseFloat(aSlider.value));
});

presetRow.addEventListener("click", (e) => {
  const btn = e.target.closest(".preset-btn");
  if (!btn) return;
  const idx = parseInt(btn.dataset.preset, 10);
  const p = PRESETS[idx];
  if (!p) return;
  state.coefs = p.coefs.slice();
  state.deg = state.coefs.length - 1;
  state.a = p.a;
  degSlider.value = String(state.deg);
  degVal.textContent = String(state.deg);
  aSlider.value = String(p.a);
  aVal.textContent = fmtNum(p.a);
  state.step = 0;
  buildCoefGrid();
  if (state.mode === 2) initFactorize();
  markDirty();
  saveState();
});

stepBtn.addEventListener("click", nextStep);
autoBtn.addEventListener("click", toggleAuto);
resetBtn.addEventListener("click", resetProgress);

candidateToggle.addEventListener("change", () => {
  state.showCandidates = candidateToggle.checked;
  markDirty();
  saveState();
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select")) return;
  if (e.key === "1") { setMode(0); }
  else if (e.key === "2") { setMode(1); }
  else if (e.key === "3") { setMode(2); }
  else if (e.key === "ArrowLeft") {
    e.preventDefault();
    const step = e.shiftKey ? 1 : 0.5;
    setA(Math.max(-10, state.a - step));
    aSlider.value = String(state.a);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    const step = e.shiftKey ? 1 : 0.5;
    setA(Math.min(10, state.a + step));
    aSlider.value = String(state.a);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    setDeg(state.deg + 1);
    degSlider.value = String(state.deg);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    setDeg(state.deg - 1);
    degSlider.value = String(state.deg);
  } else if (e.key === " " || e.code === "Space") {
    e.preventDefault();
    toggleAuto();
  } else if (e.key === "Enter") {
    e.preventDefault();
    nextStep();
  } else if (e.key === "r" || e.key === "R") {
    e.preventDefault();
    resetProgress();
  }
});

window.addEventListener("resize", markDirty);

// === 저장/복원 ===
async function saveState() {
  if (!window.tame || !window.tame.storage) return;
  try {
    await window.tame.storage.set("polynomial-divide:state", {
      mode: state.mode,
      deg: state.deg,
      coefs: state.coefs,
      a: state.a,
      showCandidates: state.showCandidates,
    });
  } catch (e) {}
}

async function loadState() {
  if (!window.tame || !window.tame.storage) return false;
  try {
    const s = await window.tame.storage.get("polynomial-divide:state");
    if (s && typeof s === "object") {
      if (Array.isArray(s.coefs) && s.coefs.length >= 3 && s.coefs.length <= 6) {
        state.coefs = s.coefs.slice();
        state.deg = state.coefs.length - 1;
      }
      if (typeof s.a === "number") state.a = s.a;
      if (typeof s.mode === "number") state.mode = s.mode;
      if (typeof s.showCandidates === "boolean") state.showCandidates = s.showCandidates;
      return true;
    }
  } catch (e) {}
  return false;
}

// === 초기화 ===
async function init() {
  await loadState();
  degSlider.value = String(state.deg);
  degVal.textContent = String(state.deg);
  aSlider.value = String(state.a);
  aVal.textContent = fmtNum(state.a);
  candidateToggle.checked = state.showCandidates;
  buildCoefGrid();
  setMode(state.mode);
  loop();
  // KaTeX defer 후 한번 더
  setTimeout(() => { markDirty(); }, 80);
  setTimeout(() => { markDirty(); }, 300);
}

if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') {
  try {
    window.tame.events.on("activate", () => {
      try { if (window.tame?.log?.info && window.tame?.app?.id) window.tame.log.info("activated", { id: window.tame.app.id }); } catch (e) {}
      init();
    });
  } catch (e) { /* SDK absent: fall through to direct init */ }
}

init();

// === Resize handling: re-render KaTeX on layout/window changes ===
(function () {
  function rerender() { try { if (typeof markDirty === 'function') markDirty(); } catch (e) {} }
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(() => rerender());
      const stageEl = document.getElementById('stage');
      if (stageEl) ro.observe(stageEl);
      const ctrlEl = document.getElementById('controls');
      if (ctrlEl) ro.observe(ctrlEl);
    } catch (e) { /* ignore */ }
  }
  window.addEventListener('resize', () => rerender(), { passive: true });
})();
