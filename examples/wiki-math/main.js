// 수학 위키 검색 — Tier 2 .eduapp
// SDK 가드 + 자체 fetch fallback + file:// 환경에서는 정적 컬렉션 모드.
// 캔버스 시각화: 검색된 항목의 텍스트 길이/관련어 카드 렌더링.

const qInput = document.getElementById("q");
const searchBtn = document.getElementById("search");
const langKo = document.getElementById("lang-ko");
const langEn = document.getElementById("lang-en");
const article = document.getElementById("article");
const statusInfo = document.getElementById("status-info");
const statusMeta = document.getElementById("status-meta");

let lang = "ko";

// ---------- SDK 가드 ----------
const SDK = (() => {
  const t = (typeof window !== "undefined" && window.tame) || {};
  const memStore = {};
  return {
    events: t.events || { on: (_e, _cb) => {} },
    storage: t.storage || {
      get: async (k) => {
        try { const v = localStorage.getItem("wiki-math:" + k); return v ? JSON.parse(v) : memStore[k] ?? null; }
        catch (_) { return memStore[k] ?? null; }
      },
      set: async (k, v) => {
        memStore[k] = v;
        try { localStorage.setItem("wiki-math:" + k, JSON.stringify(v)); } catch (_) {}
      },
    },
    log: t.log || { info: (..._a) => {} },
    app: t.app || { id: "wiki-math", tier: 2 },
    network: t.network || null,
  };
})();

const isFileEnv = (typeof location !== "undefined" && location.protocol === "file:");

// ---------- 정적 컬렉션 (file:// fallback) ----------
const STATIC_COLLECTION = {
  "피타고라스 정리": {
    title: "피타고라스 정리",
    description: "직각삼각형의 세 변의 관계를 나타내는 정리",
    extract: "직각삼각형에서 직각을 낀 두 변의 길이를 a, b라 하고 빗변의 길이를 c라 할 때, a² + b² = c²이 성립한다는 정리이다. 고대 그리스의 수학자 피타고라스의 이름을 따왔지만, 바빌로니아·중국·인도에서도 일찍이 알려져 있었다. 수많은 증명법이 존재하며, 유클리드 원론 1권 47번 명제로 유명하다.",
    keywords: ["직각삼각형", "빗변", "유클리드", "a²+b²=c²", "삼각비"],
    lang: "ko",
  },
  "황금비": {
    title: "황금비",
    description: "(1+√5)/2 ≈ 1.618…의 비율",
    extract: "두 양수 a, b (a>b>0)에 대해 a:b = (a+b):a가 성립할 때 그 비율을 황금비(φ)라 한다. φ = (1+√5)/2 ≈ 1.6180339887…이며, 피보나치 수열의 인접항 비의 극한, 정오각형의 대각선과 변의 비 등 자연·예술에서 자주 발견된다.",
    keywords: ["피보나치", "정오각형", "Φ", "1.618", "연분수"],
    lang: "ko",
  },
  "미적분학": {
    title: "미적분학",
    description: "변화와 누적을 다루는 수학의 한 분야",
    extract: "미적분학은 함수의 변화율(미분)과 누적량(적분)을 연구하는 분야로, 17세기 후반 뉴턴과 라이프니츠가 독립적으로 정립했다. 미적분학의 기본정리는 미분과 적분이 서로 역연산임을 보이며, 물리학·공학·경제학 전반에 응용된다.",
    keywords: ["뉴턴", "라이프니츠", "도함수", "정적분", "기본정리"],
    lang: "ko",
  },
  "오일러 항등식": {
    title: "오일러 항등식",
    description: "e^{iπ} + 1 = 0",
    extract: "복소지수함수와 삼각함수를 잇는 오일러 공식 e^{iθ} = cosθ + i sinθ의 특수한 경우(θ = π)인 e^{iπ} + 1 = 0은 수학에서 가장 아름다운 공식으로 자주 꼽힌다. 자연상수 e, 허수단위 i, 원주율 π, 0, 1이 모두 등장한다.",
    keywords: ["e^{iπ}", "복소수", "오일러 공식", "삼각함수", "복소평면"],
    lang: "ko",
  },
  "페르마의 마지막 정리": {
    title: "페르마의 마지막 정리",
    description: "n≥3에 대해 xⁿ + yⁿ = zⁿ의 양의 정수해는 없다",
    extract: "n이 3 이상의 자연수일 때 xⁿ + yⁿ = zⁿ을 만족하는 양의 정수 (x,y,z)는 존재하지 않는다는 정리. 17세기 페르마가 책 여백에 적은 후 358년간 미해결로 남았다가, 1995년 앤드루 와일스가 모듈러형식과 타원곡선을 통해 증명했다.",
    keywords: ["앤드루 와일스", "타원곡선", "모듈러형식", "디오판토스", "정수론"],
    lang: "ko",
  },
  "0.999...": {
    title: "0.999…",
    description: "0.999…는 1과 같은가?",
    extract: "순환소수 0.999…는 정확히 1과 같다. 등비급수의 합 9/10 + 9/100 + … = 9/10 ÷ (1-1/10) = 1로 증명되며, 실수의 완비성과 극한 개념을 이해하는 좋은 예시이다. 직관에 반해 보이지만, 두 표현은 같은 실수를 가리킨다.",
    keywords: ["등비급수", "극한", "순환소수", "실수", "완비성"],
    lang: "ko",
  },
  "만델브로 집합": {
    title: "만델브로 집합",
    description: "복소평면 위의 프랙탈",
    extract: "복소수 c에 대해 z₀=0, z_{n+1} = z_n² + c로 정의된 수열이 발산하지 않는 c의 집합. 베노이트 만델브로가 1980년 시각화한 후 프랙탈의 대표적 예가 되었다. 무한히 확대해도 자기유사 구조가 끊임없이 등장한다.",
    keywords: ["프랙탈", "복소평면", "줄리아 집합", "자기유사", "재귀"],
    lang: "ko",
  },
  "리만 가설": {
    title: "리만 가설",
    description: "리만 제타함수의 비자명한 영점은 모두 실수부 1/2",
    extract: "1859년 리만이 제기한, 제타함수 ζ(s) = Σ 1/n^s의 비자명한 영점이 모두 임계직선 Re(s)=1/2 위에 있다는 가설. 소수의 분포와 깊이 관련되어 있어 수학에서 가장 중요한 미해결 문제 중 하나다. 클레이수학연구소의 7대 밀레니엄 문제 중 하나.",
    keywords: ["제타함수", "소수정리", "임계직선", "밀레니엄 문제", "복소해석"],
    lang: "ko",
  },
};

function setLang(next) {
  lang = next;
  langKo.classList.toggle("active", lang === "ko");
  langEn.classList.toggle("active", lang === "en");
  qInput.placeholder = lang === "ko" ? "예) 피타고라스 정리" : "ex) Pythagorean theorem";
  SDK.storage.set("lang", lang);
}

langKo.addEventListener("click", () => setLang("ko"));
langEn.addEventListener("click", () => setLang("en"));

document.querySelectorAll(".suggested button").forEach((btn) => {
  btn.addEventListener("click", () => {
    qInput.value = btn.dataset.q;
    void search();
  });
});

// 검색 버튼: 같은 검색어 반복/빈 입력 시 추천을 자동 순환 (시연용)
let __cycleIdx = 1; // initialDemo가 0번을 사용하므로 1부터
const CYCLE = ["피타고라스 정리","황금비","미적분학","오일러 항등식","페르마의 마지막 정리","0.999...","만델브로 집합","리만 가설"];
searchBtn.addEventListener("click", () => {
  const cur = qInput.value.trim();
  if (!cur || qInput.dataset.lastSearched === cur) {
    qInput.value = CYCLE[__cycleIdx % CYCLE.length];
    __cycleIdx++;
  }
  qInput.dataset.lastSearched = qInput.value.trim();
  void search();
});
qInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    void search();
  }
});

async function fetchWiki(query) {
  // 1) tame.network.fetch 우선
  if (SDK.network && typeof SDK.network.fetch === "function") {
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
    const r = await SDK.network.fetch(url);
    if (!r.ok) {
      const err = new Error(`HTTP ${r.status}`);
      err.status = r.status;
      throw err;
    }
    return await r.json();
  }
  // 2) file:// 환경: 직접 fetch는 CORS/file 환경에서 불가 → 정적 컬렉션 fallback으로
  if (isFileEnv) {
    if (STATIC_COLLECTION[query]) return STATIC_COLLECTION[query];
    const err = new Error("file:// 환경 - 정적 컬렉션에 없음");
    err.status = 404;
    err.fallback = true;
    throw err;
  }
  // 3) http(s) 환경: window.fetch 시도
  if (typeof fetch === "function") {
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
    const r = await fetch(url);
    if (!r.ok) {
      const err = new Error(`HTTP ${r.status}`);
      err.status = r.status;
      throw err;
    }
    return await r.json();
  }
  throw new Error("이 환경에서 검색을 사용할 수 없습니다.");
}

async function search() {
  const query = qInput.value.trim();
  if (!query) return;
  article.innerHTML = '<div class="loading">불러오는 중…</div>';
  statusInfo.textContent = `요청: ${isFileEnv && !SDK.network ? "정적 컬렉션" : `${lang}.wikipedia.org`}`;
  try {
    const data = await fetchWiki(query);
    renderArticle(data);
    statusInfo.textContent = `완료: ${data.title}`;
    statusMeta.textContent = `${data.lang ?? lang} · ${data.titles?.canonical ?? data.title}`;
    drawConceptCanvas(data);
    SDK.storage.set("lastQuery", query);
    SDK.storage.set("lastResult", data);
  } catch (e) {
    if (e.fallback || (isFileEnv && !SDK.network)) {
      // 컬렉션에 없음 → 컬렉션 안내
      const list = Object.keys(STATIC_COLLECTION).map((k) => `<li><code>${escapeHtml(k)}</code></li>`).join("");
      article.innerHTML = `<div class="err">로컬(file://) 환경에서는 외부 위키피디아에 접속할 수 없어 내장 컬렉션만 검색됩니다.<br/><br/>아래 항목 중에서 선택해 주세요.<ul style="margin-top:6px;">${list}</ul></div>`;
      statusInfo.textContent = "정적 컬렉션 모드";
      drawConceptCanvas(null);
    } else {
      const code = e.status || "ERR";
      if (code === 404) {
        showError(`'${query}'에 대한 항목을 찾지 못했습니다 (${lang}). 다른 검색어를 시도하거나 언어를 바꿔보세요.`);
      } else {
        showError(`요청 실패: ${e && e.message ? e.message : "알 수 없는 오류"}`);
      }
      statusInfo.textContent = `오류: ${code}`;
      drawConceptCanvas(null);
    }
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
    img.alt = data.title || "";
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
    // LaTeX 후처리: $..$ inline, $$..$$ display 마크업을 KaTeX로 렌더
    ex.innerHTML = renderLatexInText(data.extract);
    article.appendChild(ex);
  }

  if (Array.isArray(data.keywords) && data.keywords.length) {
    const kw = document.createElement("div");
    kw.style.marginTop = "8px";
    kw.style.display = "flex";
    kw.style.flexWrap = "wrap";
    kw.style.gap = "6px";
    for (const k of data.keywords) {
      const tag = document.createElement("span");
      tag.textContent = "# " + k;
      tag.style.fontFamily = "'D2Coding', monospace";
      tag.style.fontSize = "11.5px";
      tag.style.padding = "3px 8px";
      tag.style.borderRadius = "999px";
      tag.style.background = "rgba(199,93,44,0.10)";
      tag.style.color = "var(--accent)";
      tag.style.border = "1px solid var(--border)";
      kw.appendChild(tag);
    }
    article.appendChild(kw);
  }

  if (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) {
    const note = document.createElement("div");
    note.style.color = "var(--muted)";
    note.style.fontSize = "12px";
    note.textContent = "전체 본문은 위키피디아에서: ";
    const code = document.createElement("a");
    code.textContent = data.content_urls.desktop.page;
    code.title = "본문 URL (외부 브라우저에서 직접 열기)";
    note.appendChild(code);
    article.appendChild(note);
  }
}

// ---------- 캔버스: 검색 결과 시각화 ----------
function drawConceptCanvas(data) {
  lastData = data;
  const cv = document.getElementById("conceptCanvas");
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = cv.getBoundingClientRect();
  const w = Math.max(120, Math.floor(rect.width));
  const h = Math.max(80, Math.floor(rect.height));
  cv.width = Math.floor(w * dpr);
  cv.height = Math.floor(h * dpr);
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 배경
  ctx.fillStyle = "#FFFCF5";
  ctx.fillRect(0, 0, w, h);
  // 격자
  ctx.strokeStyle = "#E8DCC4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 6; i++) {
    const y = (h * i) / 6;
    ctx.moveTo(0, y); ctx.lineTo(w, y);
  }
  ctx.stroke();

  if (!data) {
    ctx.fillStyle = "#8B7355";
    ctx.font = "12px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.fillText("검색을 실행하면 핵심어 지도가 표시됩니다.", w / 2, h / 2);
    return;
  }

  // 중앙 노드: 제목
  const cx = w / 2, cy = h / 2;
  const title = data.title || "?";
  ctx.fillStyle = "#6B4F2E";
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFCF5";
  ctx.font = "bold 13px 'Pretendard', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // 긴 제목은 잘라 표시
  const shown = title.length > 7 ? title.slice(0, 6) + "…" : title;
  ctx.fillText(shown, cx, cy);

  // 키워드 위성 노드
  const kws = (Array.isArray(data.keywords) && data.keywords.length)
    ? data.keywords.slice(0, 6)
    : (data.extract ? extractKeywords(data.extract).slice(0, 6) : []);
  const palette = ["#C75D2C", "#D4A35C", "#6B7E4E", "#A57F4C", "#B89A6F", "#3E2C1B"];
  const N = Math.max(1, kws.length);
  const radius = Math.min(w, h) * 0.36;
  for (let i = 0; i < kws.length; i++) {
    const angle = (Math.PI * 2 * i) / N - Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    // 연결선
    ctx.strokeStyle = "#B89A6F";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(x, y);
    ctx.stroke();
    // 노드
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.fill();
    // 텍스트
    ctx.fillStyle = "#FFFCF5";
    ctx.font = "11px 'D2Coding', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const k = kws[i];
    const ks = k.length > 6 ? k.slice(0, 5) + "…" : k;
    ctx.fillText(ks, x, y);
  }

  // 하단 캡션
  ctx.fillStyle = "#8B7355";
  ctx.font = "11px 'D2Coding', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`개념: ${title}  ·  핵심어 ${kws.length}개`, 8, h - 6);
}

function extractKeywords(text) {
  // 매우 간단한 키워드 추출(공백 기준 길이 2+ 단어 빈도)
  const stop = new Set(["그리고","하지만","또한","위해","대한","있는","있다","된다","따라서","따라","이는","이다","것이다","수","때","및","의","는","을","를","에","에서","로","으로","과","와","도","이","가","한","두","세"]);
  const counts = new Map();
  text.split(/[\s,.\(\)\[\]·"'’“”]+/).forEach((w) => {
    if (!w || w.length < 2) return;
    if (stop.has(w)) return;
    counts.set(w, (counts.get(w) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

// 텍스트 안의 $...$ 와 $$...$$ 토큰을 KaTeX로 렌더, 그 외 부분은 escape.
function renderLatexInText(text) {
  if (!text) return "";
  const parts = [];
  let i = 0;
  const s = String(text);
  while (i < s.length) {
    // $$...$$ display
    if (s[i] === "$" && s[i + 1] === "$") {
      const end = s.indexOf("$$", i + 2);
      if (end > 0) {
        const tex = s.slice(i + 2, end);
        parts.push({ tex, display: true });
        i = end + 2;
        continue;
      }
    }
    // $...$ inline
    if (s[i] === "$") {
      const end = s.indexOf("$", i + 1);
      if (end > 0 && (end - i) < 200) {
        const tex = s.slice(i + 1, end);
        parts.push({ tex, display: false });
        i = end + 1;
        continue;
      }
    }
    // 일반 텍스트 청크
    let next = s.length;
    const ndd = s.indexOf("$$", i);
    const nd = s.indexOf("$", i);
    if (ndd >= 0) next = Math.min(next, ndd);
    if (nd >= 0) next = Math.min(next, nd);
    parts.push({ text: s.slice(i, next) });
    i = next;
  }
  let html = "";
  for (const p of parts) {
    if (p.text != null) {
      html += escapeHtml(p.text);
    } else if (window.katex) {
      try {
        html += window.katex.renderToString(p.tex, { throwOnError: false, displayMode: !!p.display });
      } catch (_) {
        html += escapeHtml(p.display ? `$$${p.tex}$$` : `$${p.tex}$`);
      }
    } else {
      html += escapeHtml(p.display ? `$$${p.tex}$$` : `$${p.tex}$`);
    }
  }
  return html;
}

// 캔버스 리사이즈
let lastData = null;
window.addEventListener("resize", () => drawConceptCanvas(lastData));
try {
  const cv = document.getElementById("conceptCanvas");
  if (cv) {
    const ro = new ResizeObserver(() => drawConceptCanvas(lastData));
    ro.observe(cv);
  }
} catch (_) {}

// renderArticle 호출 시 lastData 갱신을 위해 search 함수에서 캡처
const _origDraw = drawConceptCanvas;
function drawConceptCanvasWrapper(data) { lastData = data; _origDraw(data); }
// override
window.drawConceptCanvas = drawConceptCanvasWrapper;

// activate 가드
SDK.events.on("activate", async () => {
  SDK.log.info("wiki-math activated", { tier: SDK.app.tier });
  const savedLang = await SDK.storage.get("lang");
  if (savedLang === "ko" || savedLang === "en") setLang(savedLang);
  const last = await SDK.storage.get("lastResult");
  const lastQ = await SDK.storage.get("lastQuery");
  if (last) {
    qInput.value = lastQ || "";
    renderArticle(last);
    drawConceptCanvas(last);
    statusInfo.textContent = `이전 검색: ${last.title}`;
  }
});

// 초기: 정적 컬렉션의 첫 항목을 즉시 시연
(async function initialDemo() {
  try {
    const last = await SDK.storage.get("lastResult");
    const lastQ = await SDK.storage.get("lastQuery");
    if (last && last.title) {
      qInput.value = lastQ || last.title;
      renderArticle(last);
      drawConceptCanvas(last);
      statusInfo.textContent = `이전 검색: ${last.title}`;
      return;
    }
  } catch (_) {}
  // 첫 추천 항목으로 시연
  const demo = STATIC_COLLECTION["피타고라스 정리"];
  qInput.value = "피타고라스 정리";
  qInput.dataset.lastSearched = "피타고라스 정리";
  renderArticle(demo);
  drawConceptCanvas(demo);
  statusInfo.textContent = isFileEnv ? "정적 컬렉션 모드" : "데모: 피타고라스 정리";
})();
