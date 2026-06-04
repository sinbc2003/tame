// 학년별 점수 통계 — CSV → 평균·중앙값·표준편차 + 히스토그램·등급 분포 시각화
// 무 의존 (외부 CDN 없음). file:// 단독 실행 가능.
// SDK 가드: window.tame.* 모두 옵셔널.

(function () {
  "use strict";

  const tame = window.tame || {};
  const safe = {
    log: tame.log || { info: () => {}, warn: () => {}, error: () => {} },
    storage: tame.storage || null,
    events: tame.events || null,
  };

  const $ = (id) => document.getElementById(id);
  const csvEl = $("csv");
  const fullEl = $("fullScore");
  const binsEl = $("bins");
  const binsValEl = $("binsVal");
  const showRanksEl = $("showRanks");
  const showMeanEl = $("showMean");
  const showMedianEl = $("showMedian");
  const runBtn = $("run");
  const sampleBtn = $("sample");
  const resetBtn = $("reset");
  const summaryEl = $("summary");
  const metaEl = $("meta");
  const histCanvas = $("histCanvas");
  const rankCanvas = $("rankCanvas");
  const histCtx = histCanvas.getContext("2d");
  const rankCtx = rankCanvas.getContext("2d");

  // === 색상 (CSS 변수에서 읽어옴) ===
  function cssVar(name, fallback) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v || fallback;
    } catch (e) { return fallback; }
  }
  const C = {
    grid: cssVar("--grid", "#E2E8F0"),
    axis: cssVar("--axis", "#475569"),
    primary: cssVar("--primary", "#1F3A5F"),
    accent: cssVar("--accent", "#C9302C"),
    base: cssVar("--base", "#94A3B8"),
    ink: cssVar("--ink", "#0F172A"),
    muted: cssVar("--muted", "#64748B"),
  };

  const SAMPLE = `이름,점수
김민준,87
이서윤,92
박지호,74
최예린,68
정도윤,95
강하윤,81
윤서아,55
조시우,73
임채영,88
한지안,62
서아인,79
배준서,90
오하진,84
권유진,71
허지환,99
신유나,65
손도현,77
유서진,83
홍지민,70
문아린,86`;

  // === 통계 계산 ===
  function parseCsv(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length === 0) return { rows: [], header: null };
    // 첫 줄이 헤더인지 추정 (둘째 컬럼이 숫자가 아니면 헤더)
    const first = lines[0].split(",");
    const looksHeader = !Number.isFinite(Number(first[Math.min(1, first.length - 1)]));
    let header = null;
    let dataLines = lines;
    if (looksHeader) { header = first; dataLines = lines.slice(1); }
    const rows = dataLines.map((l) => {
      const cols = l.split(",").map((c) => c.trim());
      const name = cols.length > 1 ? cols[0] : "";
      const score = Number(cols[cols.length > 1 ? 1 : 0]);
      return { name, score };
    }).filter((r) => Number.isFinite(r.score));
    return { rows, header };
  }

  function computeStats(scoresAsc) {
    const n = scoresAsc.length;
    const sum = scoresAsc.reduce((s, v) => s + v, 0);
    const mean = sum / n;
    const median = n % 2
      ? scoresAsc[(n - 1) / 2]
      : (scoresAsc[n / 2 - 1] + scoresAsc[n / 2]) / 2;
    const variance = scoresAsc.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const stdev = Math.sqrt(variance);
    return {
      n, mean, median, stdev,
      min: scoresAsc[0], max: scoresAsc[n - 1],
    };
  }

  function ranksOf(scores, full) {
    const tally = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    for (const s of scores) {
      const pct = (s / full) * 100;
      if (pct >= 90) tally.A++;
      else if (pct >= 80) tally.B++;
      else if (pct >= 70) tally.C++;
      else if (pct >= 60) tally.D++;
      else tally.F++;
    }
    return tally;
  }

  function histogramOf(scores, binCount, full) {
    const lo = 0;
    const hi = Math.max(full, ...scores);
    const span = hi - lo;
    const w = span / binCount;
    const bins = new Array(binCount).fill(0);
    for (const s of scores) {
      let idx = Math.floor((s - lo) / w);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      bins[idx]++;
    }
    const edges = [];
    for (let i = 0; i <= binCount; i++) edges.push(lo + i * w);
    return { bins, edges, lo, hi, w };
  }

  // === Canvas DPR 처리 ===
  function fitCanvas(c) {
    const rect = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.floor(rect.width * dpr));
    c.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height, ctx };
  }

  function clear(ctx, w, h) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
  }

  // === 히스토그램 ===
  function drawHistogram(stats, hist, options) {
    const { w, h, ctx } = fitCanvas(histCanvas);
    clear(ctx, w, h);
    const PAD = { l: 40, r: 14, t: 14, b: 30 };
    const cw = w - PAD.l - PAD.r;
    const ch = h - PAD.t - PAD.b;
    const maxCount = Math.max(1, ...hist.bins);
    const xMin = hist.lo, xMax = hist.hi;
    const fromX = (v) => PAD.l + ((v - xMin) / (xMax - xMin || 1)) * cw;
    const fromY = (v) => PAD.t + ch - (v / maxCount) * ch;

    // grid (가로선)
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i++) {
      const y = PAD.t + (i / yTicks) * ch;
      ctx.moveTo(PAD.l, y);
      ctx.lineTo(PAD.l + cw, y);
    }
    ctx.stroke();

    // y축 눈금
    ctx.fillStyle = C.muted;
    ctx.font = "11px D2Coding, Consolas, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= yTicks; i++) {
      const v = maxCount * (1 - i / yTicks);
      const y = PAD.t + (i / yTicks) * ch;
      ctx.fillText(String(Math.round(v)), PAD.l - 6, y);
    }

    // bars — 등급에 따라 색 구분 (시각적 구분 + 가독성)
    const barGap = 2;
    const full = (hist.lo === 0 && hist.hi >= 1) ? hist.hi : 100;
    const colorByPct = (pct) => {
      if (pct >= 90) return C.primary;     // A
      if (pct >= 80) return "#0E9F6E";     // B
      if (pct >= 70) return "#B45309";     // C
      if (pct >= 60) return C.base;        // D
      return C.accent;                      // F
    };
    for (let i = 0; i < hist.bins.length; i++) {
      const x0 = fromX(hist.edges[i]);
      const x1 = fromX(hist.edges[i + 1]);
      const cnt = hist.bins[i];
      const bx = x0 + barGap / 2;
      const bw = Math.max(1, x1 - x0 - barGap);
      const by = fromY(cnt);
      const bh = PAD.t + ch - by;
      // bin 중앙 점수의 등급 색상
      const center = (hist.edges[i] + hist.edges[i + 1]) / 2;
      const pct = (center / full) * 100;
      ctx.fillStyle = colorByPct(pct);
      ctx.fillRect(bx, by, bw, bh);
      // 위에 카운트
      if (cnt > 0) {
        ctx.fillStyle = C.ink;
        ctx.font = "10.5px D2Coding, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(String(cnt), bx + bw / 2, by - 2);
      }
    }

    // x축 눈금
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD.l, PAD.t + ch);
    ctx.lineTo(PAD.l + cw, PAD.t + ch);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.font = "11px D2Coding, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const xTicks = Math.min(6, hist.bins.length);
    for (let i = 0; i <= xTicks; i++) {
      const v = xMin + ((xMax - xMin) * i) / xTicks;
      ctx.fillText(v.toFixed(0), fromX(v), PAD.t + ch + 6);
    }

    // 평균 / 중앙값 선
    if (options.showMean) {
      const x = fromX(stats.mean);
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x, PAD.t);
      ctx.lineTo(x, PAD.t + ch);
      ctx.stroke();
      ctx.fillStyle = C.accent;
      ctx.font = "11px D2Coding, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`평균 ${stats.mean.toFixed(1)}`, x + 4, PAD.t + 2);
    }
    if (options.showMedian) {
      const x = fromX(stats.median);
      ctx.strokeStyle = C.curve || C.primary;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, PAD.t);
      ctx.lineTo(x, PAD.t + ch);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.primary;
      ctx.font = "11px D2Coding, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(`중앙값 ${stats.median.toFixed(1)}`, x + 4, PAD.t + ch - 2);
    }
  }

  // === 등급 분포 (가로 막대) ===
  function drawRanks(tally, n) {
    const { w, h, ctx } = fitCanvas(rankCanvas);
    clear(ctx, w, h);
    const PAD = { l: 50, r: 60, t: 14, b: 20 };
    const cw = w - PAD.l - PAD.r;
    const ch = h - PAD.t - PAD.b;
    const order = ["A", "B", "C", "D", "F"];
    const labelMap = {
      A: "A · 90+", B: "B · 80~89", C: "C · 70~79", D: "D · 60~69", F: "F · <60",
    };
    const colors = [C.primary, "#0E9F6E", "#B45309", C.base, C.accent];
    const bandH = ch / order.length;
    const barH = bandH * 0.66;
    const maxV = Math.max(1, ...order.map((k) => tally[k] || 0));

    ctx.fillStyle = C.muted;
    ctx.font = "11px D2Coding, monospace";

    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      const v = tally[k] || 0;
      const y = PAD.t + i * bandH + (bandH - barH) / 2;
      const wPx = (v / maxV) * cw;
      // label
      ctx.fillStyle = C.ink;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(labelMap[k], PAD.l - 6, y + barH / 2);
      // track
      ctx.fillStyle = C.grid;
      ctx.fillRect(PAD.l, y, cw, barH);
      // bar
      ctx.fillStyle = colors[i];
      ctx.fillRect(PAD.l, y, wPx, barH);
      // count + pct
      const pct = n > 0 ? (v / n) * 100 : 0;
      ctx.fillStyle = C.ink;
      ctx.textAlign = "left";
      ctx.fillText(`${v}명 (${pct.toFixed(1)}%)`, PAD.l + cw + 6, y + barH / 2);
    }
  }

  // === 요약 카드 ===
  function renderSummary(stats, full) {
    summaryEl.innerHTML = "";
    const cards = [
      { lbl: "학생 수", val: `${stats.n}`, sub: "명" },
      { lbl: "평균", val: `${stats.mean.toFixed(2)}`, sub: `만점 ${full}` },
      { lbl: "중앙값", val: `${stats.median.toFixed(2)}`, sub: `${stats.median >= stats.mean ? "≥평균" : "<평균"}` },
      { lbl: "표준편차", val: `${stats.stdev.toFixed(2)}`, sub: stats.stdev > 15 ? "분산 큼" : "비교적 고른 편" },
      { lbl: "최저", val: `${stats.min}`, sub: "점", accent: true },
      { lbl: "최고", val: `${stats.max}`, sub: "점" },
    ];
    for (const c of cards) {
      const el = document.createElement("div");
      el.className = "stat-card" + (c.accent ? " accent" : "");
      el.innerHTML = `
        <div class="lbl">${c.lbl}</div>
        <div class="val">${c.val}</div>
        <div class="sub">${c.sub}</div>
      `;
      summaryEl.appendChild(el);
    }
  }

  // === 실행 ===
  function showError(msg) {
    summaryEl.innerHTML = `<div class="empty"><div class="err-box" style="text-align:left;">${escapeHtml(msg)}</div></div>`;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function analyze() {
    const text = (csvEl.value || "").trim();
    if (!text) { showError("CSV가 비어 있습니다. 학생 점수를 입력해 주세요."); clearCanvases(); metaEl.textContent = "입력 없음"; return; }
    const { rows } = parseCsv(text);
    if (rows.length === 0) {
      showError("유효한 점수가 없습니다. '이름,점수' 형식이 맞는지 확인해 주세요.");
      clearCanvases();
      return;
    }
    const full = Math.max(1, Number(fullEl.value) || 100);
    const binCount = Math.max(4, Math.min(20, Number(binsEl.value) || 10));
    const scores = rows.map((r) => r.score).sort((a, b) => a - b);
    const stats = computeStats(scores);
    const hist = histogramOf(scores, binCount, full);
    const tally = ranksOf(scores, full);

    renderSummary(stats, full);
    drawHistogram(stats, hist, {
      showMean: showMeanEl.checked,
      showMedian: showMedianEl.checked,
    });
    if (showRanksEl.checked) {
      drawRanks(tally, scores.length);
    } else {
      const { w, h, ctx } = fitCanvas(rankCanvas);
      clear(ctx, w, h);
      ctx.fillStyle = C.muted;
      ctx.font = "13px Pretendard, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("등급 분포 비활성", w / 2, h / 2);
    }
    metaEl.innerHTML = `학생 <span class="accent">${stats.n}</span>명 · 평균 <span class="accent">${stats.mean.toFixed(2)}</span> · 표준편차 <span class="accent">${stats.stdev.toFixed(2)}</span> · 만점 ${full}`;
    saveState();
  }

  function clearCanvases() {
    const a = fitCanvas(histCanvas); clear(a.ctx, a.w, a.h);
    const b = fitCanvas(rankCanvas); clear(b.ctx, b.w, b.h);
  }

  function fillSample() {
    csvEl.value = SAMPLE;
    analyze();
  }

  function resetAll() {
    csvEl.value = "";
    fullEl.value = "100";
    binsEl.value = "10";
    showRanksEl.checked = true;
    showMeanEl.checked = true;
    showMedianEl.checked = true;
    summaryEl.innerHTML = `<div class="empty">입력을 분석하면 요약 통계가 여기에 표시됩니다</div>`;
    metaEl.textContent = "CSV를 입력하고 분석을 누르세요";
    clearCanvases();
    saveState();
  }

  // === 이벤트 ===
  runBtn.addEventListener("click", analyze);
  sampleBtn.addEventListener("click", fillSample);
  resetBtn.addEventListener("click", resetAll);
  csvEl.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); analyze(); }
  });
  [fullEl, binsEl, showRanksEl, showMeanEl, showMedianEl].forEach((el) => {
    el.addEventListener("change", () => {
      if (binsValEl) binsValEl.textContent = binsEl.value;
      if (csvEl.value.trim()) analyze();
    });
    el.addEventListener("input", () => {
      if (binsValEl) binsValEl.textContent = binsEl.value;
      if (csvEl.value.trim()) analyze();
    });
  });

  // 리사이즈 대응
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { if (csvEl.value.trim()) analyze(); else clearCanvases(); });
    ro.observe(histCanvas);
    ro.observe(rankCanvas);
  } else {
    window.addEventListener("resize", () => { if (csvEl.value.trim()) analyze(); else clearCanvases(); });
  }

  // === 영속화 (SDK 가드) ===
  async function saveState() {
    if (!safe.storage) return;
    try {
      await safe.storage.set("state", {
        csv: csvEl.value,
        fullScore: Number(fullEl.value),
        bins: Number(binsEl.value),
        showRanks: showRanksEl.checked,
        showMean: showMeanEl.checked,
        showMedian: showMedianEl.checked,
      });
    } catch (e) {}
  }
  async function loadState() {
    if (!safe.storage) return;
    try {
      const s = await safe.storage.get("state");
      if (s && typeof s === "object") {
        if (typeof s.csv === "string") csvEl.value = s.csv;
        if (Number.isFinite(s.fullScore)) fullEl.value = s.fullScore;
        if (Number.isFinite(s.bins)) binsEl.value = s.bins;
        if (typeof s.showRanks === "boolean") showRanksEl.checked = s.showRanks;
        if (typeof s.showMean === "boolean") showMeanEl.checked = s.showMean;
        if (typeof s.showMedian === "boolean") showMedianEl.checked = s.showMedian;
      }
    } catch (e) {}
  }

  if (safe.events && safe.events.on) {
    safe.events.on("activate", async () => {
      await loadState();
      if (csvEl.value.trim()) analyze();
      else clearCanvases();
    });
  }

  // 부트
  (async () => {
    await loadState();
    // 빈 입력이면 샘플 자동 미리 보기 (교사가 즉시 결과를 볼 수 있도록)
    if (!csvEl.value.trim()) {
      csvEl.value = SAMPLE;
    }
    analyze();
    safe.log.info("grade-stats activated");
  })();
})();
