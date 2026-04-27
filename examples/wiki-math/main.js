// 수학 위키 검색 — Tier 2 .eduapp
// network:fetch 권한 + allowedHosts: ko/en wikipedia
// PoC: tame.network.fetch가 권한 게이트를 통과하는지 검증

const qInput = document.getElementById("q");
const searchBtn = document.getElementById("search");
const langKo = document.getElementById("lang-ko");
const langEn = document.getElementById("lang-en");
const article = document.getElementById("article");
const statusInfo = document.getElementById("status-info");
const statusMeta = document.getElementById("status-meta");

let lang = "ko";

function setLang(next) {
  lang = next;
  langKo.classList.toggle("active", lang === "ko");
  langEn.classList.toggle("active", lang === "en");
  qInput.placeholder = lang === "ko" ? "예) 피타고라스 정리" : "ex) Pythagorean theorem";
  window.tame.storage.set("lang", lang);
}

langKo.addEventListener("click", () => setLang("ko"));
langEn.addEventListener("click", () => setLang("en"));

document.querySelectorAll(".suggested button").forEach((btn) => {
  btn.addEventListener("click", () => {
    qInput.value = btn.dataset.q;
    void search();
  });
});

searchBtn.addEventListener("click", () => void search());
qInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    void search();
  }
});

async function search() {
  const query = qInput.value.trim();
  if (!query) return;
  article.innerHTML = '<div class="loading">불러오는 중…</div>';
  statusInfo.textContent = `요청: ${lang}.wikipedia.org`;
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
  try {
    const r = await window.tame.network.fetch(url);
    if (!r.ok) {
      const code = r.status;
      if (code === 404) {
        showError(`'${query}'에 대한 위키피디아 항목을 찾지 못했습니다 (${lang}). 다른 검색어를 시도하거나 언어를 바꿔보세요.`);
      } else {
        showError(`요청 실패 (HTTP ${code})`);
      }
      statusInfo.textContent = `오류: HTTP ${code}`;
      return;
    }
    const data = await r.json();
    renderArticle(data);
    statusInfo.textContent = `완료: ${data.title}`;
    statusMeta.textContent = `${data.lang ?? lang} · ${data.titles?.canonical ?? data.title}`;
    await window.tame.storage.set("lastQuery", query);
    await window.tame.storage.set("lastResult", data);
  } catch (e) {
    showError(`네트워크 오류: ${e && e.message ? e.message : e}`);
    statusInfo.textContent = "오류";
  }
}

function showError(msg) {
  article.innerHTML = `<div class="err">${escapeHtml(msg)}</div>`;
}

function renderArticle(data) {
  article.innerHTML = "";
  if (data.thumbnail && data.thumbnail.source) {
    const img = document.createElement("img");
    img.className = "thumb";
    img.alt = data.title;
    img.src = data.thumbnail.source;
    img.onerror = () => img.remove();
    article.appendChild(img);
  }
  const h = document.createElement("h2");
  h.textContent = data.title || "(제목 없음)";
  article.appendChild(h);

  if (data.description) {
    const desc = document.createElement("div");
    desc.className = "desc";
    desc.textContent = data.description;
    article.appendChild(desc);
  }

  if (data.extract) {
    const ex = document.createElement("p");
    ex.className = "extract";
    ex.textContent = data.extract;
    article.appendChild(ex);
  }

  if (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) {
    const note = document.createElement("div");
    note.style.color = "var(--muted)";
    note.style.fontSize = "12px";
    note.textContent = "전체 본문은 위키피디아에서 확인하세요: ";
    const code = document.createElement("a");
    code.textContent = data.content_urls.desktop.page;
    code.title = "본문 URL (외부 브라우저에서 직접 열기)";
    note.appendChild(code);
    article.appendChild(note);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

window.tame.events.on("activate", async () => {
  window.tame.log.info("wiki-math activated", { tier: window.tame.app.tier });
  const savedLang = await window.tame.storage.get("lang");
  if (savedLang === "ko" || savedLang === "en") setLang(savedLang);
  const last = await window.tame.storage.get("lastResult");
  const lastQ = await window.tame.storage.get("lastQuery");
  if (last) {
    qInput.value = lastQ || "";
    renderArticle(last);
    statusInfo.textContent = `이전 검색: ${last.title}`;
  }
});
