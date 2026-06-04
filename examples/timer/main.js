// 수업 타이머 — Tier 1 .eduapp
// SDK 가드: window.tame 미가용 환경(file://, 미완성 호스트, 단독 실행)에서도 동작하도록
// dialog/storage/log/events/app 모두 안전 폴백 제공.

const display = document.getElementById("display");
const label = document.getElementById("label");
const startStopBtn = document.getElementById("startStop");
const resetBtn = document.getElementById("reset");
const setBtn = document.getElementById("setTime");
const presetsBox = document.getElementById("presets");

// ─────────── window.tame SDK 안전 폴백 ───────────
const _localStore = (() => {
  try {
    const k = "__edushin_timer_test__";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch (_) {
    const mem = {};
    return {
      getItem: (k) => (k in mem ? mem[k] : null),
      setItem: (k, v) => { mem[k] = String(v); },
      removeItem: (k) => { delete mem[k]; },
    };
  }
})();

function _fallbackPrompt({ title, message, defaultValue }) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:9999;font-family:inherit;";
    const box = document.createElement("div");
    box.style.cssText = "background:#1E293B;color:#F8FAFC;padding:20px 22px;border-radius:12px;min-width:300px;max-width:80vw;box-shadow:0 12px 40px rgba(0,0,0,0.4);";
    box.innerHTML = `
      <div style="font-size:16px;font-weight:700;margin-bottom:6px;">${title || ""}</div>
      <div style="font-size:13px;color:#94A3B8;margin-bottom:12px;">${message || ""}</div>
      <input type="text" style="width:100%;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0F172A;color:#F8FAFC;font:inherit;font-size:15px;" />
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button data-act="cancel" style="padding:8px 14px;border:0;border-radius:8px;background:rgba(255,255,255,0.08);color:#F8FAFC;cursor:pointer;font:inherit;">취소</button>
        <button data-act="ok" style="padding:8px 14px;border:0;border-radius:8px;background:#F97316;color:white;cursor:pointer;font:inherit;font-weight:700;">확인</button>
      </div>`;
    const input = box.querySelector("input");
    if (defaultValue != null) input.value = defaultValue;
    box.querySelector('[data-act="cancel"]').onclick = () => { document.body.removeChild(overlay); resolve(null); };
    box.querySelector('[data-act="ok"]').onclick = () => { const v = input.value; document.body.removeChild(overlay); resolve(v); };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const v = input.value; document.body.removeChild(overlay); resolve(v); }
      if (e.key === "Escape") { document.body.removeChild(overlay); resolve(null); }
    });
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    setTimeout(() => input.focus(), 30);
  });
}

function _fallbackAlert({ title, message }) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:9999;font-family:inherit;";
    const box = document.createElement("div");
    box.style.cssText = "background:#1E293B;color:#F8FAFC;padding:20px 22px;border-radius:12px;min-width:280px;max-width:80vw;box-shadow:0 12px 40px rgba(0,0,0,0.4);";
    box.innerHTML = `
      <div style="font-size:16px;font-weight:700;margin-bottom:6px;">${title || ""}</div>
      <div style="font-size:13px;color:#CBD5E1;margin-bottom:14px;">${message || ""}</div>
      <div style="display:flex;justify-content:flex-end;">
        <button data-act="ok" style="padding:8px 14px;border:0;border-radius:8px;background:#F97316;color:white;cursor:pointer;font:inherit;font-weight:700;">확인</button>
      </div>`;
    box.querySelector('[data-act="ok"]').onclick = () => { document.body.removeChild(overlay); resolve(); };
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  });
}

const tame = window.tame || {};
const SDK = {
  dialog: {
    prompt: tame.dialog?.prompt
      ? (opts) => tame.dialog.prompt(opts)
      : _fallbackPrompt,
    alert: tame.dialog?.alert
      ? (opts) => tame.dialog.alert(opts)
      : _fallbackAlert,
  },
  storage: {
    get: tame.storage?.get
      ? (k) => tame.storage.get(k)
      : async (k) => {
          try {
            const v = _localStore.getItem("edushin.timer." + k);
            if (v == null) return undefined;
            return JSON.parse(v);
          } catch { return undefined; }
        },
    set: tame.storage?.set
      ? (k, v) => tame.storage.set(k, v)
      : async (k, v) => {
          try { _localStore.setItem("edushin.timer." + k, JSON.stringify(v)); } catch {}
        },
  },
  log: {
    info: tame.log?.info ? (...a) => tame.log.info(...a) : (...a) => console.info("[timer]", ...a),
  },
  events: {
    on: tame.events?.on ? (e, cb) => tame.events.on(e, cb) : () => {},
  },
  app: {
    id: tame.app?.id || "kr.edushin.timer",
  },
};

// ─────────── 타이머 핵심 로직 ───────────
const DEFAULT_PRESETS = [60, 180, 300, 600, 900, 1800];

let totalSeconds = 300;
let remaining = 300;
let timerId = null;
let presets = [...DEFAULT_PRESETS];

function format(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

// ─────────── 원형 프로그레스 캔버스 ───────────
// 외곽 진행 원호 + 60초 눈금. remaining/totalSeconds 비율로 채워짐.
const ringCanvas = document.getElementById("ringCanvas");
let _ringCtx = null;
function getRingCtx() {
  if (!ringCanvas) return null;
  if (!_ringCtx) _ringCtx = ringCanvas.getContext && ringCanvas.getContext("2d");
  return _ringCtx || null;
}
function fitRingCanvas() {
  if (!ringCanvas) return null;
  const rect = ringCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let cw = rect.width, ch = rect.height;
  if (cw < 10 || ch < 10) {
    const par = ringCanvas.parentElement;
    if (par) {
      const pr = par.getBoundingClientRect();
      if (pr.width >= 10) cw = pr.width;
      if (pr.height >= 10) ch = pr.height;
    }
    if (cw < 10) cw = 360;
    if (ch < 10) ch = 360;
  }
  ringCanvas.width = Math.max(1, Math.round(cw * dpr));
  ringCanvas.height = Math.max(1, Math.round(ch * dpr));
  const ctx = getRingCtx();
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w: cw, h: ch, ctx };
}
function drawRing() {
  const fit = fitRingCanvas();
  if (!fit || !fit.ctx) return;
  const { w, h, ctx } = fit;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const R = Math.min(w, h) * 0.45;
  const stroke = Math.max(8, Math.min(22, R * 0.10));

  // 배경 트랙
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = stroke;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  // 60초 눈금 + 분(5초 단위) 숫자
  for (let i = 0; i < 60; i++) {
    const ang = -Math.PI / 2 + (i / 60) * Math.PI * 2;
    const r1 = R - stroke * 0.55;
    const r2 = (i % 5 === 0) ? R - stroke * 1.55 : R - stroke * 1.05;
    ctx.strokeStyle = (i % 5 === 0) ? "rgba(248,250,252,0.55)" : "rgba(248,250,252,0.18)";
    ctx.lineWidth = (i % 5 === 0) ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }
  // 12·3·6·9 위치 숫자 (분 단위 비율)
  ctx.fillStyle = "rgba(248,250,252,0.45)";
  ctx.font = "bold 11px D2Coding, monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const labelR = R - stroke * 2.4;
  [["0", -Math.PI/2], ["1/4", 0], ["1/2", Math.PI/2], ["3/4", Math.PI]]
    .forEach(([t, a]) => ctx.fillText(t, cx + Math.cos(a) * labelR, cy + Math.sin(a) * labelR));

  // 진행 원호 — remaining/total 비율
  const total = Math.max(1, totalSeconds);
  const ratio = Math.max(0, Math.min(1, remaining / total));
  const accent = (remaining === 0) ? "#EF4444" : (remaining <= 30 ? "#F97316" : "#38BDF8");
  ctx.strokeStyle = accent;
  ctx.lineWidth = stroke;
  ctx.lineCap = "round";
  if (ratio > 0) {
    const start = -Math.PI / 2;
    const end = start + ratio * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, start, end, false);
    ctx.stroke();
  }

  // 진행 끝점 점
  const endAng = -Math.PI / 2 + ratio * Math.PI * 2;
  if (ratio > 0 && ratio < 1) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(endAng) * R, cy + Math.sin(endAng) * R, stroke * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 중앙 라벨 (디지털 표시는 DOM이 담당하지만, 진행률 % 백업 표기)
  ctx.fillStyle = "rgba(248,250,252,0.55)";
  ctx.font = "bold 14px D2Coding, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${Math.round(ratio * 100)}%`, cx, cy + R * 0.55);
  ctx.fillStyle = "rgba(148,163,184,0.85)";
  ctx.font = "11px D2Coding, monospace";
  ctx.fillText(`${remaining}/${totalSeconds}s`, cx, cy + R * 0.72);
}

function render() {
  display.textContent = format(remaining);
  display.classList.remove("warn", "done");
  if (remaining === 0) display.classList.add("done");
  else if (remaining <= 30) display.classList.add("warn");
  try { drawRing(); } catch (_) {}
}

function setTotal(seconds) {
  totalSeconds = Math.max(1, Math.floor(seconds));
  remaining = totalSeconds;
  render();
  label.textContent = "대기";
}

function tick() {
  if (remaining > 0) {
    remaining--;
    render();
  }
  if (remaining === 0) {
    stop();
    label.textContent = "종료";
    display.classList.add("done");
    try { drawRing(); } catch (_) {}
  }
}

function start() {
  if (timerId) return;
  if (remaining === 0) remaining = totalSeconds;
  timerId = setInterval(tick, 1000);
  startStopBtn.textContent = "일시정지";
  label.textContent = "진행 중";
  render();
}

function stop() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  startStopBtn.textContent = remaining === 0 ? "다시 시작" : "시작";
  if (remaining > 0) label.textContent = "일시정지";
}

startStopBtn.addEventListener("click", () => {
  if (timerId) stop();
  else start();
});

resetBtn.addEventListener("click", () => {
  stop();
  remaining = totalSeconds;
  render();
  label.textContent = "대기";
  startStopBtn.textContent = "시작";
});

setBtn.addEventListener("click", async () => {
  const input = await SDK.dialog.prompt({
    title: "타이머 시간 설정",
    message: "분:초 또는 초 단위 (예: 5:00 / 90)",
    placeholder: "05:00",
    defaultValue: format(totalSeconds),
  });
  if (input == null) return;
  const trimmed = String(input).trim();
  let secs = 0;
  if (/^\d+:\d{1,2}$/.test(trimmed)) {
    const [m, s] = trimmed.split(":").map((v) => parseInt(v, 10));
    secs = m * 60 + s;
  } else if (/^\d+$/.test(trimmed)) {
    secs = parseInt(trimmed, 10);
  } else {
    await SDK.dialog.alert({ title: "입력 오류", message: "형식: 분:초 또는 초 (예: 5:00, 300)" });
    return;
  }
  if (secs <= 0 || secs > 24 * 3600) {
    await SDK.dialog.alert({ title: "입력 오류", message: "1초 ~ 24시간 범위로 입력하세요." });
    return;
  }
  stop();
  setTotal(secs);
  await SDK.storage.set("lastTotal", secs);
  if (!presets.includes(secs)) {
    presets = [secs, ...presets].slice(0, 8);
    await SDK.storage.set("presets", presets);
    renderPresets();
  }
});

function renderPresets() {
  presetsBox.innerHTML = "";
  for (const sec of presets) {
    const b = document.createElement("button");
    b.textContent = format(sec);
    b.addEventListener("click", () => {
      stop();
      setTotal(sec);
    });
    presetsBox.appendChild(b);
  }
}

// activate 이벤트(있으면) — 저장된 마지막 타이머/프리셋 복원
SDK.events.on("activate", async () => {
  try {
    SDK.log.info("activated", { id: SDK.app.id });
    const last = await SDK.storage.get("lastTotal");
    if (typeof last === "number") setTotal(last);
    const saved = await SDK.storage.get("presets");
    if (Array.isArray(saved) && saved.every((x) => typeof x === "number")) {
      presets = saved;
    }
    renderPresets();
    render();
  } catch (e) {
    console.warn("[timer] activate handler failed", e);
  }
});

// 호스트가 activate를 못 쏘는 환경(폴백)을 위해 자체 부트도 수행
(async () => {
  try {
    const last = await SDK.storage.get("lastTotal");
    if (typeof last === "number") setTotal(last);
    const saved = await SDK.storage.get("presets");
    if (Array.isArray(saved) && saved.every((x) => typeof x === "number")) {
      presets = saved;
    }
  } catch {}
  renderPresets();
  render();
})();


// === [P3 자동 보강] ResizeObserver: 윈도우/캔버스 사이즈 변경 시 재렌더 ===
(function(){
  if (typeof window === 'undefined') return;
  if (window.__p3_resize_attached) return;
  window.__p3_resize_attached = true;
  function _rerender(){ try { render(); } catch(_){} }
  if (typeof ResizeObserver !== 'undefined') {
    try {
      const ro = new ResizeObserver(_rerender);
      document.querySelectorAll('canvas').forEach(c => ro.observe(c));
      // 부모(visual-wrap)도 관찰 — 캔버스가 absolute라 부모 사이즈 변경에 반응 필요
      const wrap = document.querySelector('.visual-wrap');
      if (wrap) ro.observe(wrap);
    } catch(_){}
  }
  window.addEventListener('resize', _rerender);
  // 초기 layout-settle 다중 트리거
  setTimeout(_rerender, 50);
  setTimeout(_rerender, 200);
  setTimeout(_rerender, 600);
})();
