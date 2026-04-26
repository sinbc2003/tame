// 자리배치 셔플러 — Tier 1 .eduapp
// window.tame은 Shell preload-tier1이 주입한다.

const $ = (id) => document.getElementById(id);

function parseRoster(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, gender] = line.split(",").map((s) => s.trim());
      return { name, gender: gender || "" };
    });
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function shuffleArray(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function arrange(roster, rows, cols, opts) {
  const seed = opts.seedDate ? Number(new Date().toISOString().slice(0, 10).replace(/-/g, "")) : Date.now() % 1e9;
  const rng = seededRandom(seed);
  let pool = shuffleArray(roster, rng);

  if (opts.mixGender) {
    const males = pool.filter((s) => s.gender === "남");
    const females = pool.filter((s) => s.gender === "여");
    const others = pool.filter((s) => s.gender !== "남" && s.gender !== "여");
    const interleaved = [];
    let mi = 0, fi = 0;
    while (mi < males.length || fi < females.length) {
      if (mi < males.length) interleaved.push(males[mi++]);
      if (fi < females.length) interleaved.push(females[fi++]);
    }
    pool = [...interleaved, ...others];
  }

  const seats = Array.from({ length: rows * cols }, (_, i) => pool[i] ?? null);
  return { seats, rows, cols, seed };
}

function render({ seats, rows, cols, seed }) {
  const grid = $("grid");
  grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  grid.innerHTML = "";
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    const div = document.createElement("div");
    div.className = "seat" + (s ? "" : " empty");
    div.textContent = s ? `${s.name}${s.gender ? ` (${s.gender})` : ""}` : "—";
    grid.appendChild(div);
  }
  $("meta").textContent = `${rows}×${cols} = ${rows * cols}석 · seed ${seed}`;
}

let lastResult = null;

$("shuffle").addEventListener("click", async () => {
  const text = $("roster").value;
  const roster = parseRoster(text);
  if (roster.length === 0) {
    await window.tame.dialog.alert({ title: "오류", message: "학생 명단이 비어 있습니다." });
    return;
  }
  const rows = parseInt($("rows").value, 10);
  const cols = parseInt($("cols").value, 10);
  if (rows * cols < roster.length) {
    const ok = await window.tame.dialog.confirm({
      title: "좌석 부족",
      message: `좌석(${rows * cols})이 학생 수(${roster.length})보다 적습니다. 일부가 누락됩니다. 계속할까요?`,
    });
    if (!ok) return;
  }

  const opts = {
    mixGender: $("mixGender").checked,
    seedDate: $("seedDate").checked,
  };
  const result = arrange(roster, rows, cols, opts);
  render(result);
  lastResult = { roster: text, ...result };
  await window.tame.storage.set("lastRoster", text);
  await window.tame.storage.set("lastConfig", { rows, cols, ...opts });
  window.tame.log.info("seats_arranged", { count: roster.length, rows, cols });
});

$("save").addEventListener("click", async () => {
  if (!lastResult) {
    await window.tame.dialog.alert({ title: "안내", message: "먼저 자리 배치를 실행하세요." });
    return;
  }
  const handle = await window.tame.fs.pickSaveFile({
    title: "자리 배치 결과 저장",
    suggestedName: `seat-map-${new Date().toISOString().slice(0, 10)}.txt`,
    filters: [{ name: "텍스트", extensions: ["txt"] }],
  });
  if (!handle) return;
  const text = lastResult.seats
    .map((s, i) => {
      const r = Math.floor(i / lastResult.cols) + 1;
      const c = (i % lastResult.cols) + 1;
      return `${r}-${c}\t${s ? s.name + (s.gender ? `(${s.gender})` : "") : ""}`;
    })
    .join("\n");
  await window.tame.fs.writeText(handle, text);
  await window.tame.dialog.alert({ title: "저장 완료", message: handle.path });
});

$("loadLast").addEventListener("click", async () => {
  const text = await window.tame.storage.get("lastRoster");
  if (!text) {
    await window.tame.dialog.alert({ title: "안내", message: "저장된 명단이 없습니다." });
    return;
  }
  $("roster").value = text;
  const cfg = await window.tame.storage.get("lastConfig");
  if (cfg && typeof cfg === "object") {
    if (cfg.rows) $("rows").value = cfg.rows;
    if (cfg.cols) $("cols").value = cfg.cols;
    if (typeof cfg.mixGender === "boolean") $("mixGender").checked = cfg.mixGender;
    if (typeof cfg.seedDate === "boolean") $("seedDate").checked = cfg.seedDate;
  }
});

window.tame.events.on("activate", () => {
  window.tame.log.info("activated", {
    id: window.tame.app.id,
    version: window.tame.app.version,
  });
  window.tame.storage.get("lastRoster").then((t) => {
    if (typeof t === "string") $("roster").value = t;
  });
});
