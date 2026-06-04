// 명제와 한정 — 모든·어떤 (Tier 3 .eduapp)
// 캐릭터 속성: hat, glasses, red, blue, smile
// 명제: ∀ x ∈ U, P(x) → Q(x)  또는  ∃ x ∈ U, P(x) ∧ Q(x)

const FACES = ["🙂","😀","😎","🤓","😊","🥸","🙃","😴","🥹","😋","🤩","🤔","😺","🐶","🦊","🐯","🐰","🐼","🐸","🦁"];

const ATTRS = ["hat","glasses","red","blue","smile"];
const ATTR_LABEL = {
  hat: "모자를 쓴 사람",
  glasses: "안경을 쓴 사람",
  red: "빨강 옷을 입은 사람",
  blue: "파랑 옷을 입은 사람",
  smile: "웃고 있는 사람",
  all: "사람",
};
const ATTR_PHRASE_NEG = {
  hat: "모자를 안 쓴 사람",
  glasses: "안경을 안 쓴 사람",
  red: "빨강 옷이 아닌 사람",
  blue: "파랑 옷이 아닌 사람",
  smile: "웃고 있지 않은 사람",
  all: "(불가능)",
};

const els = {
  grid: document.getElementById("char-grid"),
  quantSeg: document.getElementById("quant-seg"),
  condP: document.getElementById("cond-p"),
  condQ: document.getElementById("cond-q"),
  lblP: document.getElementById("lbl-p"),
  lblQ: document.getElementById("lbl-q"),
  stmtDisplay: document.getElementById("stmt-display"),
  reroll: document.getElementById("reroll"),
  addCounter: document.getElementById("add-counter"),
  status: document.getElementById("status-info"),
  stmtOrig: document.getElementById("stmt-orig"),
  stmtConv: document.getElementById("stmt-conv"),
  stmtInv: document.getElementById("stmt-inv"),
  stmtContra: document.getElementById("stmt-contra"),
  verOrig: document.getElementById("ver-orig"),
  verConv: document.getElementById("ver-conv"),
  verInv: document.getElementById("ver-inv"),
  verContra: document.getElementById("ver-contra"),
};

const state = {
  quant: "all",
  P: "smile",
  Q: "glasses",
  chars: [],
};

function rand() { return Math.random(); }

function generateCharacters(n = 12) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push({
      id: i,
      face: FACES[Math.floor(rand() * FACES.length)],
      hat: rand() < 0.5,
      glasses: rand() < 0.5,
      red: rand() < 0.4,
      blue: rand() < 0.3 && true,
      smile: rand() < 0.6,
    });
    // red/blue 상호 배제
    if (arr[i].red && arr[i].blue) arr[i].blue = false;
  }
  return arr;
}

function hasAttr(c, attr) {
  if (attr === "all") return true;
  return !!c[attr];
}

function evalProp(quant, P, Q, chars) {
  // ∀: 모든 x in U, P(x) → Q(x)  ≡  P이면서 ¬Q인 반례 없음
  // ∃: 어떤 x in U, P(x) ∧ Q(x)
  if (quant === "all") {
    for (const c of chars) {
      if (hasAttr(c, P) && !hasAttr(c, Q)) return { val: false, why: "반례 존재" };
    }
    // P를 만족하는 게 하나도 없으면 공허참(true)
    return { val: true, why: chars.some((c) => hasAttr(c, P)) ? "참" : "공허참(전제 없음)" };
  } else {
    for (const c of chars) {
      if (hasAttr(c, P) && hasAttr(c, Q)) return { val: true, why: "예시 존재" };
    }
    return { val: false, why: "그런 사람 없음" };
  }
}

function charVerdict(c, quant, P, Q) {
  // 격자 표시용 — 각 인물에 대해 명제가 어떻게 적용되는가
  if (quant === "all") {
    if (!hasAttr(c, P)) return "no-condition"; // 전제 미충족 → 자동 해당없음
    return hasAttr(c, Q) ? "true" : "false";
  } else {
    if (!hasAttr(c, P)) return "no-condition";
    return hasAttr(c, Q) ? "true" : "false";
  }
}

function renderGrid() {
  els.grid.innerHTML = "";
  state.chars.forEach((c, idx) => {
    const div = document.createElement("div");
    const v = charVerdict(c, state.quant, state.P, state.Q);
    div.className = "char-cell " + (v === "no-condition" ? "no-condition" : v);
    div.dataset.charIdx = String(idx);
    const verBadge = v === "true" ? '<span class="verdict t">○</span>' : v === "false" ? '<span class="verdict f">×</span>' : '<span class="verdict" style="color:var(--muted);">·</span>';
    const accs = [];
    if (c.hat) accs.push("🎩");
    if (c.glasses) accs.push("👓");
    if (c.red) accs.push("🟥");
    else if (c.blue) accs.push("🟦");
    if (c.smile) accs.push("");
    const counterTag = (v === "false" && state.quant === "all") ? '<span class="counter-tag">반례</span>' : "";
    div.innerHTML = `${verBadge}<div class="face">${c.face}</div><span class="acc">${accs.join("")}</span>${counterTag}`;
    div.style.cursor = (v === "false" && state.quant === "all") ? "pointer" : "default";
    div.addEventListener("click", () => onCharClick(idx, v));
    els.grid.appendChild(div);
  });
}

function onCharClick(idx, v) {
  // 반례(거짓) 인물 클릭 시 강조
  if (v !== "false") return;
  const cell = els.grid.querySelector(`[data-char-idx="${idx}"]`);
  if (!cell) return;
  cell.classList.add("counter-highlight");
  // 메시지 — 상태바에 띄움
  const c = state.chars[idx];
  const labP = ATTR_LABEL[state.P];
  const labQ = ATTR_LABEL[state.Q];
  els.status.innerHTML = `이 사람 때문에 <strong style="color:var(--accent)">거짓!</strong> ${c.face} 은(는) ${labP}이지만 ${labQ}이 아닙니다.`;
  setTimeout(() => {
    cell.classList.remove("counter-highlight");
  }, 4200);
}

function quantWord(q) { return q === "all" ? "모든" : "어떤"; }
function quantWordNeg(q) { return q === "all" ? "어떤" : "모든"; }

function makeStmt(quant, P, Q) {
  const labP = ATTR_LABEL[P];
  const labQ = ATTR_LABEL[Q];
  if (quant === "all") return `모든 ${labP}은 ${labQ}이다.`;
  return `어떤 ${labP}은 ${labQ}이다.`;
}

function negAttr(attr) {
  // 그냥 "안 쓴" 문구로 처리
  return ATTR_PHRASE_NEG[attr] || `(¬${attr})`;
}

function makeAllForms(quant, P, Q) {
  // 명제 (P→Q): 모든 P는 Q이다
  // 역 (Q→P): 모든 Q는 P이다
  // 이 (¬P→¬Q): 모든 ¬P는 ¬Q이다
  // 대우 (¬Q→¬P): 모든 ¬Q는 ¬P이다
  const labP = ATTR_LABEL[P];
  const labQ = ATTR_LABEL[Q];
  const negP = negAttr(P);
  const negQ = negAttr(Q);
  const w = quant === "all" ? "모든" : "어떤";
  return {
    orig:   `${w} ${labP}은 ${labQ}이다.`,
    conv:   `${w} ${labQ}은 ${labP}이다.`,
    inv:    `${w} ${negP}은 ${negQ}이다.`,
    contra: `${w} ${negQ}은 ${negP}이다.`,
  };
}

// 부정 속성으로 평가하기 위해 가짜 속성 'not_X' 처리
function hasAttrSigned(c, sign, attr) {
  return sign === "+" ? hasAttr(c, attr) : !hasAttr(c, attr);
}

function evalSigned(quant, Pattr, Psign, Qattr, Qsign, chars) {
  if (quant === "all") {
    for (const c of chars) {
      if (hasAttrSigned(c, Psign, Pattr) && !hasAttrSigned(c, Qsign, Qattr)) return false;
    }
    return true;
  } else {
    for (const c of chars) {
      if (hasAttrSigned(c, Psign, Pattr) && hasAttrSigned(c, Qsign, Qattr)) return true;
    }
    return false;
  }
}

function refresh() {
  els.lblP.textContent = ATTR_LABEL[state.P];
  els.lblQ.textContent = ATTR_LABEL[state.Q];
  els.stmtDisplay.innerHTML = `<strong>${quantWord(state.quant)}</strong> ${ATTR_LABEL[state.P]}은 ${ATTR_LABEL[state.Q]}이다.`;

  const forms = makeAllForms(state.quant, state.P, state.Q);
  els.stmtOrig.textContent = forms.orig;
  els.stmtConv.textContent = forms.conv;
  els.stmtInv.textContent = forms.inv;
  els.stmtContra.textContent = forms.contra;

  // 평가
  const orig   = evalSigned(state.quant, state.P, "+", state.Q, "+", state.chars);
  const conv   = evalSigned(state.quant, state.Q, "+", state.P, "+", state.chars);
  const inv    = evalSigned(state.quant, state.P, "-", state.Q, "-", state.chars);
  const contra = evalSigned(state.quant, state.Q, "-", state.P, "-", state.chars);

  setVerdict(els.verOrig, orig);
  setVerdict(els.verConv, conv);
  setVerdict(els.verInv, inv);
  setVerdict(els.verContra, contra);

  renderGrid();

  // 공허참 안내: ∀ 모드 + 명제가 참 + P를 만족하는 사람이 없을 때
  const vacuousEl = document.getElementById("vacuous-tip");
  if (vacuousEl) {
    const isVacuous = state.quant === "all"
      && orig
      && !state.chars.some((c) => hasAttr(c, state.P));
    vacuousEl.style.display = isVacuous ? "block" : "none";
  }

  els.status.textContent = `명제: ${orig ? "참" : "거짓"} · 인물 ${state.chars.length}명`;
}

function setVerdict(el, v) {
  el.classList.remove("t", "f");
  el.classList.add(v ? "t" : "f");
  el.textContent = v ? "참 (T)" : "거짓 (F)";
}

// 한정자 토글
els.quantSeg.querySelectorAll("button").forEach((b) => {
  b.addEventListener("click", () => {
    state.quant = b.dataset.q;
    els.quantSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    refresh();
  });
});

// 조건 변경
els.condP.addEventListener("change", () => { state.P = els.condP.value; refresh(); });
els.condQ.addEventListener("change", () => { state.Q = els.condQ.value; refresh(); });

// 인물 새로 생성
els.reroll.addEventListener("click", () => {
  state.chars = generateCharacters(12);
  refresh();
});

// 반례 추가 (현재 명제가 참일 때만 의미 있음)
els.addCounter.addEventListener("click", () => {
  if (state.chars.length >= 18) return;
  // 반례: P이고 ¬Q인 인물
  const c = {
    id: state.chars.length,
    face: FACES[Math.floor(rand() * FACES.length)],
    hat: false, glasses: false, red: false, blue: false, smile: false,
  };
  if (state.P !== "all") c[state.P] = true;
  // Q는 false
  c[state.Q] = false;
  // 부수 속성 랜덤
  for (const a of ATTRS) {
    if (a !== state.P && a !== state.Q && c[a] === false) c[a] = rand() < 0.4;
  }
  state.chars.push(c);
  refresh();
});

// 프리셋
const presets = {
  ex1: { quant: "all", P: "hat", Q: "glasses" },
  ex2: { quant: "some", P: "red", Q: "hat" },
  ex3: { quant: "all", P: "smile", Q: "glasses" },
  ex4: { quant: "some", P: "blue", Q: "hat" },
};
document.querySelectorAll("[data-preset]").forEach((b) => {
  b.addEventListener("click", () => {
    const pr = presets[b.dataset.preset];
    if (!pr) return;
    state.quant = pr.quant;
    state.P = pr.P;
    state.Q = pr.Q;
    els.condP.value = pr.P;
    els.condQ.value = pr.Q;
    els.quantSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.q === pr.quant));
    refresh();
  });
});

state.chars = generateCharacters(12);
refresh();

if (window.tame && window.tame.events) {
  window.tame.events.on("activate", () => {
    window.tame.log && window.tame.log.info && window.tame.log.info("logic-quantifier activated");
  });
}


// ===== P2 패치: 명제·역·이·대우 진위를 SVG로 미러링 (4 카드 + 색상 대응) =====
(function(){
  try {
    const svg = document.getElementById('lq-svg-viz');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const ROLES = [
      { id: 'orig',   label: 'P → Q (명제)', x: 30  },
      { id: 'conv',   label: 'Q → P (역)',   x: 175 },
      { id: 'inv',    label: '¬P → ¬Q (이)', x: 320 },
      { id: 'contra', label: '¬Q → ¬P (대우)', x: 465 },
    ];
    function paint() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // 상단 상태 배지 (퀀티파이어 + P/Q 선택값) — UI 상태 변화에 따라 svg 시그니처가 변하도록
      try {
        const qSel = document.querySelector('#quant-seg button.on');
        const condP = document.getElementById('cond-p');
        const condQ = document.getElementById('cond-q');
        const qTxt = qSel ? qSel.textContent.trim() : '?';
        const pTxt = condP ? (condP.options[condP.selectedIndex]?.textContent || '?') : '?';
        const qConcl = condQ ? (condQ.options[condQ.selectedIndex]?.textContent || '?') : '?';
        const badge = document.createElementNS(NS,'g');
        badge.setAttribute('id','lq_state_badge');
        const bgRect = document.createElementNS(NS,'rect');
        bgRect.setAttribute('x','30'); bgRect.setAttribute('y','195');
        bgRect.setAttribute('width','540'); bgRect.setAttribute('height','22');
        bgRect.setAttribute('rx','6'); bgRect.setAttribute('ry','6');
        bgRect.setAttribute('fill','#EFE7D2'); bgRect.setAttribute('stroke','#E8DCC4');
        badge.appendChild(bgRect);
        const t = document.createElementNS(NS,'text');
        t.setAttribute('x','40'); t.setAttribute('y','210');
        t.setAttribute('font-family','D2Coding, monospace'); t.setAttribute('font-size','11');
        t.setAttribute('fill','#3E2C1B');
        t.textContent = '한정자: ' + qTxt + '  |  P: ' + pTxt + '  |  Q: ' + qConcl;
        badge.appendChild(t);
        svg.appendChild(badge);
      } catch(_) {}
      // 배경 가이드 라벨
      const cap = document.createElementNS(NS, 'text');
      cap.setAttribute('x', '300'); cap.setAttribute('y', '20');
      cap.setAttribute('text-anchor', 'middle');
      cap.setAttribute('font-family', 'Pretendard, sans-serif');
      cap.setAttribute('font-size', '12');
      cap.setAttribute('fill', '#8B7355');
      cap.textContent = '진리값 미러 (T = 초록 / F = 주황)';
      svg.appendChild(cap);
      for (const r of ROLES) {
        const verdictEl = document.getElementById('ver-' + r.id);
        const v = verdictEl ? (verdictEl.textContent || '?').trim() : '?';
        const isT = v === 'T' || v === 'true' || /참/.test(v);
        const isF = v === 'F' || v === 'false' || /거짓/.test(v);
        const fill = isT ? '#6B7E4E' : isF ? '#C75D2C' : '#B89A6F';
        const card = document.createElementNS(NS, 'rect');
        card.setAttribute('x', r.x); card.setAttribute('y', '40');
        card.setAttribute('width', '120'); card.setAttribute('height', '150');
        card.setAttribute('rx', '10'); card.setAttribute('ry', '10');
        card.setAttribute('fill', fill); card.setAttribute('opacity', '0.18');
        card.setAttribute('stroke', fill); card.setAttribute('stroke-width', '2.5');
        svg.appendChild(card);
        const lbl = document.createElementNS(NS, 'text');
        lbl.setAttribute('x', r.x + 60); lbl.setAttribute('y', '62');
        lbl.setAttribute('text-anchor', 'middle');
        lbl.setAttribute('font-family', 'D2Coding, monospace');
        lbl.setAttribute('font-size', '11');
        lbl.setAttribute('fill', '#3E2C1B');
        lbl.textContent = r.label;
        svg.appendChild(lbl);
        const big = document.createElementNS(NS, 'text');
        big.setAttribute('x', r.x + 60); big.setAttribute('y', '130');
        big.setAttribute('text-anchor', 'middle');
        big.setAttribute('font-family', 'D2Coding, monospace');
        big.setAttribute('font-size', '60');
        big.setAttribute('font-weight', '800');
        big.setAttribute('fill', fill);
        big.textContent = v;
        svg.appendChild(big);
        // 동치쌍 표시 (명제↔대우 / 역↔이) — 작은 색 점
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', r.x + 60); dot.setAttribute('cy', '170');
        dot.setAttribute('r', '5');
        const pairColor = (r.id === 'orig' || r.id === 'contra') ? '#C75D2C' : '#6B7E4E';
        dot.setAttribute('fill', pairColor);
        svg.appendChild(dot);
        const pairLbl = document.createElementNS(NS, 'text');
        pairLbl.setAttribute('x', r.x + 60); pairLbl.setAttribute('y', '186');
        pairLbl.setAttribute('text-anchor', 'middle');
        pairLbl.setAttribute('font-family', 'D2Coding, monospace');
        pairLbl.setAttribute('font-size', '10');
        pairLbl.setAttribute('fill', pairColor);
        pairLbl.textContent = (r.id === 'orig' || r.id === 'contra') ? '쌍 A' : '쌍 B';
        svg.appendChild(pairLbl);
      }
    }
    // 초기 1회 + 진위 변경 감시
    const targetIds = ['ver-orig','ver-conv','ver-inv','ver-contra'];
    const targets = targetIds.map(id => document.getElementById(id)).filter(Boolean);
    if (targets.length) {
      const mo = new MutationObserver(paint);
      for (const t of targets) mo.observe(t, { childList: true, characterData: true, subtree: true });
    }
    // also re-paint on input/change anywhere in the controls panel
    document.addEventListener('change', () => setTimeout(paint, 30), true);
    document.addEventListener('click', () => setTimeout(paint, 30), true);
    setTimeout(paint, 50);
  } catch (e) { try { console && console.warn && console.warn('lq-svg-viz hook failed', e); } catch (_) {} }
})();
