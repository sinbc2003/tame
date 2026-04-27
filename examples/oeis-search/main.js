// 수열 패턴 검색기 — Tier 2 .eduapp
// OEIS JSON API: https://oeis.org/search?q=<comma-list>&fmt=json

const qInput = document.getElementById("q");
const searchBtn = document.getElementById("search");
const clearBtn = document.getElementById("clear");
const results = document.getElementById("results");
const statusInfo = document.getElementById("status-info");

document.querySelectorAll(".preset button").forEach((btn) => {
  btn.addEventListener("click", () => {
    qInput.value = btn.dataset.q;
    void search();
  });
});

searchBtn.addEventListener("click", () => void search());
clearBtn.addEventListener("click", () => {
  qInput.value = "";
  results.innerHTML = '<div class="empty"><div style="font-size:18px;color:var(--curve);margin-bottom:8px;">수열의 처음 몇 항을 입력하세요.</div>OEIS에 이미 등록된 수열이 있다면 즉시 찾아 표시합니다.<br>학생이 직접 발견한 패턴을 OEIS와 대조하며 탐구할 수 있습니다.</div>';
  statusInfo.textContent = "대기 중";
});
qInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    void search();
  }
});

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

  results.innerHTML = '<div class="loading">OEIS 검색 중…</div>';
  statusInfo.textContent = `요청: ${terms.length}개 항`;
  searchBtn.disabled = true;

  const q = terms.join(",");
  const url = `https://oeis.org/search?q=${encodeURIComponent(q)}&fmt=json`;

  try {
    const r = await window.tame.network.fetch(url);
    if (!r.ok) {
      showError(`OEIS 응답 오류 (HTTP ${r.status})`);
      statusInfo.textContent = `오류: HTTP ${r.status}`;
      return;
    }
    const data = await r.json();
    if (!data.results || data.results.length === 0) {
      results.innerHTML = '<div class="err">OEIS에서 일치하는 수열을 찾지 못했습니다. 입력 항을 더 늘려 보거나 시작 부분을 확인해보세요.</div>';
      statusInfo.textContent = "결과 없음";
      return;
    }
    renderResults(data.results, terms);
    statusInfo.textContent = `완료: ${data.results.length}개 결과 (전체 일치 ${data.count ?? "?"}개)`;
    await window.tame.storage.set("lastQuery", qInput.value);
  } catch (e) {
    showError(`네트워크 오류: ${e && e.message ? e.message : e}`);
    statusInfo.textContent = "오류";
  } finally {
    searchBtn.disabled = false;
  }
}

function showError(msg) {
  results.innerHTML = `<div class="err">${escapeHtml(msg)}</div>`;
}

function renderResults(seqs, queryTerms) {
  const queryStr = queryTerms.join(",");
  results.innerHTML = "";
  for (const seq of seqs.slice(0, 12)) {
    const id = seq.number != null ? `A${String(seq.number).padStart(6, "0")}` : "(unknown)";
    const name = seq.name || "(이름 없음)";

    const terms = (seq.data || "").split(",").map((s) => s.trim()).filter(Boolean);
    const termsHtml = terms.slice(0, 24).map((t, i) => {
      const isMatch = i < queryTerms.length && Number(t) === queryTerms[i];
      return isMatch ? `<span class="match">${escapeHtml(t)}</span>` : escapeHtml(t);
    }).join(", ");

    const comment = (seq.comment && seq.comment[0]) || (seq.formula && seq.formula[0]) || "";

    const card = document.createElement("div");
    card.className = "seq-card";
    card.innerHTML = `
      <div class="seq-id">${id} · oeis.org/${id}</div>
      <div class="seq-name">${escapeHtml(name)}</div>
      <div class="seq-terms">${termsHtml}${terms.length > 24 ? " …" : ""}</div>
      ${comment ? `<p class="seq-comment">${escapeHtml(truncate(comment, 280))}</p>` : ""}
    `;
    results.appendChild(card);
    void queryStr;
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

window.tame.events.on("activate", async () => {
  window.tame.log.info("oeis-search activated", { tier: window.tame.app.tier });
  const last = await window.tame.storage.get("lastQuery");
  if (typeof last === "string" && last.trim()) {
    qInput.value = last;
  }
});
