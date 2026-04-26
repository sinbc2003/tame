// 수업 타이머 — Tier 1 .eduapp
// SDK 사용: dialog.prompt, storage, log, events

const display = document.getElementById("display");
const label = document.getElementById("label");
const startStopBtn = document.getElementById("startStop");
const resetBtn = document.getElementById("reset");
const setBtn = document.getElementById("setTime");
const presetsBox = document.getElementById("presets");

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

function render() {
  display.textContent = format(remaining);
  display.classList.remove("warn", "done");
  if (remaining === 0) display.classList.add("done");
  else if (remaining <= 30) display.classList.add("warn");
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
  const input = await window.tame.dialog.prompt({
    title: "타이머 시간 설정",
    message: "분:초 또는 초 단위 (예: 5:00 / 90)",
    placeholder: "05:00",
    defaultValue: format(totalSeconds),
  });
  if (input == null) return;
  const trimmed = input.trim();
  let secs = 0;
  if (/^\d+:\d{1,2}$/.test(trimmed)) {
    const [m, s] = trimmed.split(":").map((v) => parseInt(v, 10));
    secs = m * 60 + s;
  } else if (/^\d+$/.test(trimmed)) {
    secs = parseInt(trimmed, 10);
  } else {
    await window.tame.dialog.alert({ title: "입력 오류", message: "형식: 분:초 또는 초 (예: 5:00, 300)" });
    return;
  }
  if (secs <= 0 || secs > 24 * 3600) {
    await window.tame.dialog.alert({ title: "입력 오류", message: "1초 ~ 24시간 범위로 입력하세요." });
    return;
  }
  stop();
  setTotal(secs);
  await window.tame.storage.set("lastTotal", secs);
  if (!presets.includes(secs)) {
    presets = [secs, ...presets].slice(0, 8);
    await window.tame.storage.set("presets", presets);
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

window.tame.events.on("activate", async () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
  const last = await window.tame.storage.get("lastTotal");
  if (typeof last === "number") setTotal(last);
  const saved = await window.tame.storage.get("presets");
  if (Array.isArray(saved) && saved.every((x) => typeof x === "number")) {
    presets = saved;
  }
  renderPresets();
  render();
});

renderPresets();
render();
