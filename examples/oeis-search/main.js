// 수열 패턴 검색기 — Tier 2 .eduapp
// OEIS JSON API: https://oeis.org/search?q=<comma-list>&fmt=json
// 오프라인 캐시: 자주 쓰이는 수열을 번들 내 보관

// ---- 오프라인 번들 (자주 쓰이는 수열 12개) ----
const OFFLINE_BUNDLE = [
  { id: "A000045", name: "피보나치 수열", data: [0,1,1,2,3,5,8,13,21,34,55,89,144,233,377,610,987,1597,2584,4181], formula: "F_n = F_{n-1} + F_{n-2}, \\;\\; F_0 = 0, F_1 = 1", comment: "피보나치 수열. 황금비 phi에 수렴하는 비율." },
  { id: "A000217", name: "삼각수 (Triangular numbers)", data: [0,1,3,6,10,15,21,28,36,45,55,66,78,91,105,120,136,153,171,190], formula: "T_n = \\dfrac{n(n+1)}{2}", comment: "1부터 n까지의 합." },
  { id: "A000290", name: "제곱수 (Squares)", data: [0,1,4,9,16,25,36,49,64,81,100,121,144,169,196,225,256,289,324,361], formula: "a_n = n^2", comment: "정수의 제곱." },
  { id: "A000578", name: "세제곱수 (Cubes)", data: [0,1,8,27,64,125,216,343,512,729,1000,1331,1728,2197,2744,3375], formula: "a_n = n^3", comment: "정수의 세제곱." },
  { id: "A000040", name: "소수 (Primes)", data: [2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71], formula: null, comment: "소수 — 1과 자신만이 약수." },
  { id: "A000142", name: "계승 (Factorials)", data: [1,1,2,6,24,120,720,5040,40320,362880,3628800,39916800], formula: "n! = 1 \\cdot 2 \\cdots n", comment: "팩토리얼 — 순열의 수." },
  { id: "A000108", name: "카탈란수 (Catalan)", data: [1,1,2,5,14,42,132,429,1430,4862,16796,58786,208012,742900], formula: "C_n = \\dfrac{1}{n+1}\\binom{2n}{n}", comment: "이항계수, 균형 괄호 등 다양한 조합 구조의 수." },
  { id: "A000225", name: "메르센수 (2^n - 1)", data: [0,1,3,7,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767], formula: "M_n = 2^n - 1", comment: "메르센 소수 후보." },
  { id: "A000079", name: "2의 거듭제곱", data: [1,2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768], formula: "a_n = 2^n", comment: "이진법, 부분집합 수." },
  { id: "A000396", name: "완전수 (Perfect numbers)", data: [6,28,496,8128,33550336,8589869056,137438691328], formula: null, comment: "자기 자신을 제외한 약수의 합이 자기 자신과 같은 수." },
  { id: "A000032", name: "뤼카수 (Lucas)", data: [2,1,3,4,7,11,18,29,47,76,123,199,322,521,843,1364,2207,3571], formula: "L_n = L_{n-1} + L_{n-2}, \\;\\; L_0 = 2, L_1 = 1", comment: "피보나치와 동일한 점화식, 다른 초기값." },
  { id: "A002378", name: "직각수 (Pronic) n(n+1)", data: [0,2,6,12,20,30,42,56,72,90,110,132,156,182,210,240], formula: "a_n = n(n+1)", comment: "삼각수 두 배." },
];

const qInput = document.getElementById("q");
const searchBtn = document.getElementById("search");
const clearBtn = document.getElementById("clear");
const results = document.getElementById("results");
const statusInfo = document.getElementById("status-info");

// 프리셋: 입력란만 채우고 검색은 사용자가 클릭
document.querySelectorAll(".preset button").forEach((btn) => {
  btn.addEventListener("click", () => {
    qInput.value = btn.dataset.q;
    qInput.focus();
    statusInfo.textContent = `프리셋 입력됨 — Enter 또는 [검색] 클릭`;
  });
});

searchBtn.addEventListener("click", () => void search());
clearBtn.addEventListener("click", () => {
  qInput.value = "";
  results.innerHTML = '<div class="empty"><div style="font-size:18px;color:var(--curve);margin-bottom:8px;">수열의 처음 몇 항을 입력하세요.</div>OEIS에 이미 등록된 수열이 있다면 즉시 찾아 표시합니다.<br>학생이 직접 발견한 패턴을 OEIS와 대조하며 탐구할 수 있습니다.</div>';
  statusInfo.textContent = "대기 중";
});
qInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    void search();
  }
});

// ---- 오프라인 매칭 ----
function matchOffline(terms) {
  const matches = [];
  for (const seq of OFFLINE_BUNDLE) {
    // terms 가 seq.data 의 어느 위치에 부분 일치하는지
    const data = seq.data;
    for (let start = 0; start <= data.length - terms.length; start++) {
      let ok = true;
      for (let i = 0; i < terms.length; i++) {
        if (data[start + i] !== terms[i]) { ok = false; break; }
      }
      if (ok) {
        matches.push({ ...seq, matchAt: start });
        break;
      }
    }
  }
  return matches;
}

function parseTerms(text) {
  const tokens = text.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
  const nums = tokens.map((t) => Number(t));
  if (nums.some((n) => !Number.isFinite(n) || !Number.isInteger(n))) {
    throw new Error("정수만 입력하세요 (콤마 또는 공백 구분)");
  }
  if (nums.length < 2) {
    throw new Error("최소 2개 이상의 항을 입력하세요");
  }
  return nums;
}

async function search() {
  let terms;
  try {
    terms = parseTerms(qInput.value);
  } catch (e) {
    showError(e.message);
    return;
  }

  // 1) 오프라인 캐시 우선 검색
  const offlineHits = matchOffline(terms);
  if (offlineHits.length > 0) {
    renderOfflineResults(offlineHits, terms);
    statusInfo.textContent = `오프라인 캐시 — ${offlineHits.length}개 결과 (온라인 추가 검색 중...)`;
    // 그래도 온라인 시도 (백그라운드)
  } else {
    results.innerHTML = '<div class="loading">OEIS 검색 중…</div>';
    statusInfo.textContent = `요청: ${terms.length}개 항`;
  }
  searchBtn.disabled = true;

  const q = terms.join(",");
  const url = `https://oeis.org/search?q=${encodeURIComponent(q)}&fmt=json`;

  try {
    const _fetch = (window.tame && window.tame.network && window.tame.network.fetch) ? window.tame.network.fetch.bind(window.tame.network) : (typeof fetch === 'function' ? fetch.bind(window) : null);
    if (!_fetch) {
      if (offlineHits.length > 0) {
        statusInfo.textContent = `오프라인 캐시 결과만 — ${offlineHits.length}개`;
      } else {
        showError('네트워크 기능을 사용할 수 없습니다 (SDK·fetch 부재)'); statusInfo.textContent = '네트워크 불가';
      }
      return;
    }
    const r = await _fetch(url);
    if (!r.ok) {
      if (offlineHits.length === 0) {
        showError(`OEIS 응답 오류 (HTTP ${r.status})`);
        statusInfo.textContent = `오류: HTTP ${r.status}`;
      } else {
        statusInfo.textContent = `오프라인 캐시만 (HTTP ${r.status})`;
      }
      return;
    }
    const data = await r.json();
    if (!data.results || data.results.length === 0) {
      if (offlineHits.length === 0) {
        results.innerHTML = '<div class="err">OEIS에서 일치하는 수열을 찾지 못했습니다. 입력 항을 더 늘려 보거나 시작 부분을 확인해보세요.</div>';
        statusInfo.textContent = "결과 없음";
      }
      return;
    }
    renderResults(data.results, terms);
    statusInfo.textContent = `완료: ${data.results.length}개 결과 (전체 일치 ${data.count ?? "?"}개)`;
    try { if (window.tame && window.tame.storage && window.tame.storage.set) await window.tame.storage.set("lastQuery", qInput.value); } catch (_) {}
  } catch (e) {
    if (offlineHits.length === 0) {
      showError(`네트워크 오류: ${e && e.message ? e.message : e}`);
      statusInfo.textContent = "오류";
    } else {
      statusInfo.textContent = `오프라인 캐시만 (네트워크 오류)`;
    }
  } finally {
    searchBtn.disabled = false;
  }
}

function renderOfflineResults(seqs, queryTerms) {
  results.innerHTML = "";
  const hint = document.createElement("div");
  hint.style.cssText = "padding:8px 12px; background:rgba(212,163,92,0.18); border-radius:4px; margin-bottom:10px; font-size:12px; color:var(--curve);";
  hint.textContent = "오프라인 캐시 결과 — 온라인 결과는 잠시 후 갱신됩니다.";
  results.appendChild(hint);
  for (const seq of seqs) {
    const id = seq.id;
    const card = document.createElement("div");
    card.className = "seq-card";
    const sparkSvg = buildSparkline(seq.data.slice(0, 20).map(String));
    const termsHtml = seq.data.slice(0, 24).map((t, i) => {
      const isMatch = i >= seq.matchAt && i < seq.matchAt + queryTerms.length;
      return isMatch ? `<span class="match">${t}</span>` : t;
    }).join(", ");
    card.innerHTML = `
      <div class="seq-id">${id} · oeis.org/${id}  <span style="font-weight:400; color:var(--muted); font-size:11px;">[오프라인 캐시]</span></div>
      <div class="seq-name">${escapeHtml(seq.name)}</div>
      <div class="seq-terms">${termsHtml}${seq.data.length > 24 ? " …" : ""}</div>
      ${sparkSvg}
      ${seq.formula ? `<div class="seq-formula" style="margin-top:6px; padding:4px 8px; background:var(--surface); border-radius:4px; font-size:13px;"></div>` : ""}
      ${seq.comment ? `<p class="seq-comment">${escapeHtml(seq.comment)}</p>` : ""}
    `;
    results.appendChild(card);
    if (seq.formula) {
      const fEl = card.querySelector(".seq-formula");
      if (fEl && window.katex) {
        try { window.katex.render(seq.formula, fEl, { throwOnError: false, strict: "ignore" }); }
        catch (_) { fEl.textContent = seq.formula; }
      } else if (fEl) fEl.textContent = seq.formula;
    }
  }
}

function showError(msg) {
  results.innerHTML = `<div class="err">${escapeHtml(msg)}</div>`;
}

function renderResults(seqs, queryTerms) {
  results.innerHTML = "";
  for (const seq of seqs.slice(0, 12)) {
    const id = seq.number != null ? `A${String(seq.number).padStart(6, "0")}` : "(unknown)";
    const name = seq.name || "(이름 없음)";

    const terms = (seq.data || "").split(",").map((s) => s.trim()).filter(Boolean);
    const termsHtml = terms.slice(0, 24).map((t, i) => {
      const isMatch = i < queryTerms.length && Number(t) === queryTerms[i];
      return isMatch ? `<span class="match">${escapeHtml(t)}</span>` : escapeHtml(t);
    }).join(", ");

    const comment = (seq.comment && seq.comment[0]) || "";
    const formulaText = (seq.formula && seq.formula[0]) || "";

    const card = document.createElement("div");
    card.className = "seq-card";
    const sparkSvg = buildSparkline(terms.slice(0, 20));
    card.innerHTML = `
      <div class="seq-id">${id} · oeis.org/${id}</div>
      <div class="seq-name">${escapeHtml(name)}</div>
      <div class="seq-terms">${termsHtml}${terms.length > 24 ? " …" : ""}</div>
      ${sparkSvg}
      ${formulaText ? `<div class="seq-formula" style="margin-top:6px; padding:4px 8px; background:var(--surface); border-radius:4px; font-size:13px;"></div>` : ""}
      ${comment ? `<p class="seq-comment">${escapeHtml(truncate(comment, 280))}</p>` : ""}
    `;
    results.appendChild(card);
    if (formulaText) {
      const fEl = card.querySelector(".seq-formula");
      if (fEl) {
        // OEIS formula 는 텍스트 — $..$ 안의 부분만 KaTeX 렌더, 나머지는 텍스트
        const safe = escapeHtml(truncate(formulaText, 300));
        if (window.katex) {
          try {
            const html = safe.replace(/\$([^$]+)\$/g, (_, t) => {
              try { return window.katex.renderToString(t, { throwOnError: false, strict: "ignore" }); }
              catch { return t; }
            });
            fEl.innerHTML = html;
          } catch (_) { fEl.textContent = formulaText; }
        } else {
          fEl.textContent = formulaText;
        }
      }
    }
  }
}

function truncate(s, n) {
  if (s.length <= n) return s;
  return s.slice(0, n - 1) + "…";
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}


// === 첫 항 미니 그래프 (수열 시각 보조) ===
function buildSparkline(termStrs) {
  const nums = termStrs.map((t) => Number(t)).filter((v) => Number.isFinite(v));
  if (nums.length < 2) return "";
  const W = 320, H = 36, pad = 4;
  const vmin = Math.min.apply(null, nums), vmax = Math.max.apply(null, nums);
  const span = (vmax - vmin) || 1;
  const dx = (W - 2 * pad) / Math.max(1, nums.length - 1);
  const pts = nums.map((v, i) => {
    const x = pad + i * dx;
    const y = H - pad - ((v - vmin) / span) * (H - 2 * pad);
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  let axisLine = "";
  if (vmin < 0 && vmax > 0) {
    const ay = H - pad - ((0 - vmin) / span) * (H - 2 * pad);
    axisLine = `<line class="axis" x1="${pad}" x2="${W - pad}" y1="${ay.toFixed(1)}" y2="${ay.toFixed(1)}" />`;
  }
  const dots = nums.slice(0, 6).map((v, i) => {
    const x = pad + i * dx;
    const y = H - pad - ((v - vmin) / span) * (H - 2 * pad);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" />`;
  }).join("");
  return `<svg class="seq-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="수열 추세">${axisLine}<polyline points="${pts}" />${dots}</svg>`;
}

if (window.tame && window.tame.events && typeof window.tame.events.on === "function") {
  try {
    window.tame.events.on("activate", async () => {
      try { if (window.tame && window.tame.log && window.tame.log.info && window.tame.app) window.tame.log.info("oeis-search activated", { tier: window.tame.app.tier }); } catch (_) {}
      try {
        const last = (window.tame && window.tame.storage && window.tame.storage.get) ? await window.tame.storage.get("lastQuery") : null;
        if (typeof last === "string" && last.trim()) {
          qInput.value = last;
        }
      } catch (_) {}
    });
  } catch (_) {}
}
// fallback restore when SDK absent
(async function tryRestoreLastQuery() {
  if (window.tame && window.tame.events && typeof window.tame.events.on === "function") return;
  try {
    const last = (window.tame && window.tame.storage && window.tame.storage.get) ? await window.tame.storage.get("lastQuery") : null;
    if (typeof last === "string" && last.trim()) qInput.value = last;
  } catch (_) {}
})();
