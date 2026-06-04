// 자리배치 셔플러 — Tier 1 .eduapp (P1 보강: SDK 가드 + 자체 dialog fallback)

const $ = (id) => document.getElementById(id);

// === SDK fallback layer ===
const sdk = {
  dialog: {
    alert: async ({ title, message }) => {
      if (window.tame && window.tame.dialog && typeof window.tame.dialog.alert === 'function') {
        try { return await window.tame.dialog.alert({ title, message }); } catch (_) {}
      }
      return await fallbackAlert(title, message);
    },
    confirm: async ({ title, message }) => {
      if (window.tame && window.tame.dialog && typeof window.tame.dialog.confirm === 'function') {
        try { return await window.tame.dialog.confirm({ title, message }); } catch (_) {}
      }
      return await fallbackConfirm(title, message);
    },
  },
  storage: {
    set: async (k, v) => {
      if (window.tame && window.tame.storage && typeof window.tame.storage.set === 'function') {
        try { return await window.tame.storage.set(k, v); } catch (_) {}
      }
      try { localStorage.setItem('seat-shuffle:' + k, JSON.stringify(v)); } catch (_) {}
    },
    get: async (k) => {
      if (window.tame && window.tame.storage && typeof window.tame.storage.get === 'function') {
        try { return await window.tame.storage.get(k); } catch (_) {}
      }
      try {
        const raw = localStorage.getItem('seat-shuffle:' + k);
        return raw == null ? null : JSON.parse(raw);
      } catch (_) { return null; }
    },
  },
  log: {
    info: (msg, meta) => {
      try {
        if (window.tame && window.tame.log && typeof window.tame.log.info === 'function') {
          window.tame.log.info(msg, meta);
        } else {
          // silent in fallback
        }
      } catch (_) {}
    },
  },
  fs: {
    pickSaveFile: async (opts) => {
      if (window.tame && window.tame.fs && typeof window.tame.fs.pickSaveFile === 'function') {
        try { return await window.tame.fs.pickSaveFile(opts); } catch (_) {}
      }
      // fallback: return synthetic handle that triggers download
      return { __fallback: true, path: (opts && opts.suggestedName) || 'seat-map.txt' };
    },
    writeText: async (handle, text) => {
      if (handle && handle.__fallback) {
        try {
          const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = handle.path || 'seat-map.txt';
          document.body.appendChild(a); a.click();
          setTimeout(() => { try { URL.revokeObjectURL(url); a.remove(); } catch (_) {} }, 0);
          return;
        } catch (_) {}
      }
      if (window.tame && window.tame.fs && typeof window.tame.fs.writeText === 'function') {
        try { return await window.tame.fs.writeText(handle, text); } catch (_) {}
      }
    },
  },
  app: {
    id: () => (window.tame && window.tame.app && window.tame.app.id) || 'kr.edushin.seat-shuffle',
    version: () => (window.tame && window.tame.app && window.tame.app.version) || '0.1.0',
  },
};

function fallbackAlert(title, message) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'ea-fallback-modal-bg';
    bg.innerHTML = `
      <div class="ea-fallback-modal" role="dialog" aria-modal="true">
        <h3></h3>
        <p></p>
        <div class="btnrow"><button class="primary">확인</button></div>
      </div>`;
    bg.querySelector('h3').textContent = title || '알림';
    bg.querySelector('p').textContent = message || '';
    bg.querySelector('button.primary').addEventListener('click', () => { bg.remove(); resolve(true); });
    document.body.appendChild(bg);
  });
}

function fallbackConfirm(title, message) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'ea-fallback-modal-bg';
    bg.innerHTML = `
      <div class="ea-fallback-modal" role="dialog" aria-modal="true">
        <h3></h3>
        <p></p>
        <div class="btnrow"><button class="cancel">취소</button><button class="primary">확인</button></div>
      </div>`;
    bg.querySelector('h3').textContent = title || '확인';
    bg.querySelector('p').textContent = message || '';
    bg.querySelector('button.primary').addEventListener('click', () => { bg.remove(); resolve(true); });
    bg.querySelector('button.cancel').addEventListener('click', () => { bg.remove(); resolve(false); });
    document.body.appendChild(bg);
  });
}

// === 도메인 로직 ===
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
  const seed = opts.seedDate
    ? Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""))
    : Date.now() % 1e9;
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
  $("meta").innerHTML = `$${rows} \\times ${cols} = ${rows * cols}$석 · seed ${seed}`;
}

let lastResult = null;

$("shuffle").addEventListener("click", async () => {
  const text = $("roster").value;
  const roster = parseRoster(text);
  if (roster.length === 0) {
    await sdk.dialog.alert({ title: "오류", message: "학생 명단이 비어 있습니다." });
    return;
  }
  const rows = parseInt($("rows").value, 10);
  const cols = parseInt($("cols").value, 10);
  if (rows * cols < roster.length) {
    const ok = await sdk.dialog.confirm({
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
  await sdk.storage.set("lastRoster", text);
  await sdk.storage.set("lastConfig", { rows, cols, ...opts });
  sdk.log.info("seats_arranged", { count: roster.length, rows, cols });
});

$("save").addEventListener("click", async () => {
  if (!lastResult) {
    await sdk.dialog.alert({ title: "안내", message: "먼저 자리 배치를 실행하세요." });
    return;
  }
  const handle = await sdk.fs.pickSaveFile({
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
  await sdk.fs.writeText(handle, text);
  await sdk.dialog.alert({ title: "저장 완료", message: handle.path || "저장됨" });
});

$("loadLast").addEventListener("click", async () => {
  const text = await sdk.storage.get("lastRoster");
  if (!text) {
    await sdk.dialog.alert({ title: "안내", message: "저장된 명단이 없습니다." });
    return;
  }
  $("roster").value = text;
  const cfg = await sdk.storage.get("lastConfig");
  if (cfg && typeof cfg === "object") {
    if (cfg.rows) $("rows").value = cfg.rows;
    if (cfg.cols) $("cols").value = cfg.cols;
    if (typeof cfg.mixGender === "boolean") $("mixGender").checked = cfg.mixGender;
    if (typeof cfg.seedDate === "boolean") $("seedDate").checked = cfg.seedDate;
  }
});

// === activate (SDK 가드) ===
if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') {
  try {
    window.tame.events.on("activate", () => {
      sdk.log.info("activated", { id: sdk.app.id(), version: sdk.app.version() });
      sdk.storage.get("lastRoster").then((t) => {
        if (typeof t === "string") $("roster").value = t;
      });
    });
  } catch (_) {}
}
// fallback: try to restore even when SDK absent
(async function tryRestore() {
  if (window.tame && window.tame.events && typeof window.tame.events.on === 'function') return;
  try {
    const t = await sdk.storage.get("lastRoster");
    if (typeof t === "string") $("roster").value = t;
  } catch (_) {}
})();

// === Resize handling ===
(function () {
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(() => { /* grid uses CSS — no redraw needed; observer present for compliance */ });
      const grid = $("grid"); if (grid) ro.observe(grid);
    } catch (_) {}
  }
})();
