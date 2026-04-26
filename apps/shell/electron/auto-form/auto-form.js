// TAME 자동 폼 — ui.mode="auto"인 .eduapp용 공용 폼 생성기.
//
// 동작:
//   1) tame.app.manifest()로 manifest.inputs/outputs 조회
//   2) inputs[]를 폼 필드로 자동 생성
//   3) 실행 버튼 클릭 시 manifest.entry.logic을 동적 로드
//   4) window.tameRun(values)을 호출 (eduapp이 정의)
//   5) 반환값(outputs id 키 객체)을 outputs[] 선언에 따라 렌더

const params = new URLSearchParams(window.location?.search ?? "");
const logicHref = params.get("__tameLogicSrc") ?? "";

const nameEl = document.getElementById("appName");
const descEl = document.getElementById("appDesc");
const formEl = document.getElementById("inputs");
const runBtn = document.getElementById("run");
const resetBtn = document.getElementById("reset");
const outputsEl = document.getElementById("outputs");
const toastEl = document.getElementById("toast");

let manifest = null;
const fileBuffers = new Map();

function showToast(msg, kind = "ok") {
  toastEl.textContent = msg;
  toastEl.classList.toggle("error", kind === "error");
  toastEl.style.display = "block";
  setTimeout(() => (toastEl.style.display = "none"), 3500);
}

function field(label, required, desc, inner) {
  const w = document.createElement("div");
  w.className = "field";
  const lbl = document.createElement("label");
  lbl.className = "lbl";
  lbl.textContent = label;
  if (required) {
    const r = document.createElement("span");
    r.className = "req";
    r.textContent = "*";
    lbl.appendChild(r);
  }
  w.appendChild(lbl);
  if (desc) {
    const d = document.createElement("div");
    d.className = "desc";
    d.textContent = desc;
    w.appendChild(d);
  }
  w.appendChild(inner);
  return w;
}

function buildField(input) {
  const t = input.type;
  if (t === "text") {
    const el = document.createElement("input");
    el.type = "text";
    el.dataset.id = input.id;
    if (input.default != null) el.value = String(input.default);
    return field(input.label, input.required, input.description, el);
  }
  if (t === "textarea" || t === "csv" || t === "json") {
    const el = document.createElement("textarea");
    el.dataset.id = input.id;
    el.dataset.kind = t;
    if (input.default != null) el.value = String(input.default);
    if (t === "csv") el.placeholder = "이름,점수\n홍길동,87\n…";
    if (t === "json") el.placeholder = '{ "key": "value" }';
    return field(input.label, input.required, input.description, el);
  }
  if (t === "number") {
    const el = document.createElement("input");
    el.type = "number";
    el.dataset.id = input.id;
    if (input.min != null) el.min = String(input.min);
    if (input.max != null) el.max = String(input.max);
    if (input.step != null) el.step = String(input.step);
    if (input.default != null) el.value = String(input.default);
    return field(input.label, input.required, input.description, el);
  }
  if (t === "boolean") {
    const wrap = document.createElement("label");
    wrap.className = "checkbox-row";
    const el = document.createElement("input");
    el.type = "checkbox";
    el.dataset.id = input.id;
    if (input.default === true) el.checked = true;
    const span = document.createElement("span");
    span.textContent = input.label;
    wrap.appendChild(el);
    wrap.appendChild(span);
    const w = document.createElement("div");
    w.className = "field";
    if (input.description) {
      const d = document.createElement("div");
      d.className = "desc";
      d.textContent = input.description;
      w.appendChild(d);
    }
    w.appendChild(wrap);
    return w;
  }
  if (t === "select") {
    const el = document.createElement("select");
    el.dataset.id = input.id;
    for (const opt of input.options ?? []) {
      const o = document.createElement("option");
      o.value = opt.value;
      o.textContent = opt.label;
      if (input.default === opt.value) o.selected = true;
      el.appendChild(o);
    }
    return field(input.label, input.required, input.description, el);
  }
  if (t === "file") {
    const wrap = document.createElement("div");
    wrap.className = "file-row";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "파일 선택";
    const name = document.createElement("span");
    name.className = "file-name";
    name.textContent = "선택된 파일 없음";
    btn.addEventListener("click", async () => {
      const handle = await window.tame.fs.pickOpenFile({
        title: input.label,
        filters: input.accept
          ? [{ name: input.label, extensions: input.accept.split(",").map((s) => s.trim().replace(/^\./, "")) }]
          : undefined,
      });
      if (!handle) return;
      const bytes = await window.tame.fs.readBytes(handle);
      fileBuffers.set(input.id, { handle, bytes });
      name.textContent = `${handle.name} (${(handle.size / 1024).toFixed(1)} KB)`;
    });
    wrap.appendChild(btn);
    wrap.appendChild(name);
    return field(input.label, input.required, input.description, wrap);
  }
  // unknown type — fallback to text
  const el = document.createElement("input");
  el.type = "text";
  el.dataset.id = input.id;
  return field(`${input.label} [${t}]`, input.required, input.description, el);
}

function readValues() {
  const inputs = manifest?.inputs ?? [];
  const out = {};
  for (const decl of inputs) {
    const el = formEl.querySelector(`[data-id="${decl.id}"]`);
    if (!el) continue;
    const t = decl.type;
    if (t === "boolean") {
      out[decl.id] = el.checked;
    } else if (t === "number") {
      const v = el.value === "" ? null : Number(el.value);
      out[decl.id] = v;
    } else if (t === "json") {
      const raw = el.value.trim();
      if (raw === "") out[decl.id] = null;
      else {
        try {
          out[decl.id] = JSON.parse(raw);
        } catch (e) {
          throw new Error(`'${decl.label}' JSON 파싱 실패: ${e.message}`);
        }
      }
    } else if (t === "file") {
      const buf = fileBuffers.get(decl.id);
      out[decl.id] = buf ? { name: buf.handle.name, bytes: buf.bytes, size: buf.handle.size } : null;
    } else {
      out[decl.id] = el.value;
    }
    if (decl.required && (out[decl.id] == null || out[decl.id] === "")) {
      throw new Error(`'${decl.label}' 입력이 필요합니다.`);
    }
  }
  return out;
}

function renderOutputs(values) {
  outputsEl.innerHTML = "";
  const decls = manifest?.outputs ?? [];
  if (decls.length === 0) {
    if (values && typeof values === "object") {
      decls.push(
        ...Object.keys(values).map((k) => ({ id: k, label: k, type: typeof values[k] === "object" ? "json" : "text" }))
      );
    } else {
      const div = document.createElement("div");
      div.className = "empty";
      div.innerHTML = "<strong>결과</strong>" + escapeHtml(String(values));
      outputsEl.appendChild(div);
      return;
    }
  }

  for (const d of decls) {
    const card = document.createElement("div");
    card.className = "out-card";
    const head = document.createElement("div");
    head.className = "head";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = d.label;
    const type = document.createElement("div");
    type.className = "type";
    type.textContent = d.type;
    head.appendChild(name);
    head.appendChild(type);
    card.appendChild(head);

    const value = values?.[d.id];
    const content = renderValue(d, value);
    card.appendChild(content);

    if (value !== undefined && value !== null) {
      const btns = document.createElement("div");
      btns.className = "btns";
      const copyBtn = document.createElement("button");
      copyBtn.textContent = "복사";
      copyBtn.addEventListener("click", () => copyOutput(d, value));
      btns.appendChild(copyBtn);
      const saveBtn = document.createElement("button");
      saveBtn.textContent = "저장…";
      saveBtn.addEventListener("click", () => saveOutput(d, value));
      btns.appendChild(saveBtn);
      card.appendChild(btns);
    }
    outputsEl.appendChild(card);
  }
}

function renderValue(decl, value) {
  if (value === undefined || value === null) {
    const empty = document.createElement("div");
    empty.style.color = "var(--muted)";
    empty.style.fontSize = "13px";
    empty.textContent = "(결과 없음)";
    return empty;
  }
  const t = decl.type;
  if (t === "png" || t === "image") {
    const img = document.createElement("img");
    if (value instanceof Uint8Array) {
      const blob = new Blob([value], { type: "image/png" });
      img.src = URL.createObjectURL(blob);
    } else if (typeof value === "string" && value.startsWith("data:")) {
      img.src = value;
    } else {
      img.alt = "(unsupported PNG payload)";
    }
    return img;
  }
  if (t === "json") {
    const pre = document.createElement("pre");
    try {
      pre.textContent = JSON.stringify(value, null, 2);
    } catch {
      pre.textContent = String(value);
    }
    return pre;
  }
  // csv | text | txt | (default)
  const pre = document.createElement("pre");
  pre.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return pre;
}

async function copyOutput(decl, value) {
  let text;
  if (typeof value === "string") text = value;
  else if (value instanceof Uint8Array) text = "(바이너리는 복사 불가 — 저장을 사용)";
  else text = JSON.stringify(value, null, 2);
  try {
    await window.tame.clipboard.writeText(text);
    showToast("클립보드에 복사됨");
  } catch (e) {
    showToast(`복사 실패: ${e.message}`, "error");
  }
}

async function saveOutput(decl, value) {
  const ext = guessExt(decl, value);
  const handle = await window.tame.fs.pickSaveFile({
    title: decl.label,
    suggestedName: `${decl.id}.${ext}`,
    filters: [{ name: decl.label, extensions: [ext] }],
  });
  if (!handle) return;
  try {
    if (value instanceof Uint8Array) await window.tame.fs.writeBytes(handle, value);
    else if (typeof value === "string") await window.tame.fs.writeText(handle, value);
    else await window.tame.fs.writeText(handle, JSON.stringify(value, null, 2));
    showToast(`저장됨: ${handle.path}`);
  } catch (e) {
    showToast(`저장 실패: ${e.message}`, "error");
  }
}

function guessExt(decl, value) {
  const t = decl.type;
  if (t === "png" || t === "image") return "png";
  if (t === "pdf") return "pdf";
  if (t === "csv") return "csv";
  if (t === "json") return "json";
  if (value instanceof Uint8Array) return "bin";
  return "txt";
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

async function loadLogic() {
  if (!logicHref) return;
  // 동적 import — eduapp의 logic.js가 window.tameRun을 글로벌로 정의해야 한다
  // (cleanest path for non-JS-experienced authors)
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = logicHref;
    s.onload = resolve;
    s.onerror = () => reject(new Error("logic 스크립트 로드 실패: " + logicHref));
    document.body.appendChild(s);
  });
}

async function init() {
  try {
    manifest = await window.tame.app.manifest();
  } catch (e) {
    nameEl.textContent = "manifest 로드 실패";
    showToast(e.message, "error");
    return;
  }

  nameEl.textContent = manifest.name;
  descEl.textContent = manifest.description ?? manifest.shortDescription ?? "";

  const inputs = manifest.inputs ?? [];
  if (inputs.length === 0) {
    const note = document.createElement("p");
    note.className = "desc";
    note.textContent = "이 앱은 입력이 없습니다. 실행을 누르면 즉시 동작합니다.";
    formEl.appendChild(note);
  }
  for (const decl of inputs) {
    formEl.appendChild(buildField(decl));
  }

  try {
    await loadLogic();
  } catch (e) {
    showToast(e.message, "error");
  }

  if (typeof window.tameRun !== "function") {
    showToast("logic.js가 window.tameRun(inputs)을 정의하지 않았습니다.", "error");
  }
}

runBtn.addEventListener("click", async () => {
  if (typeof window.tameRun !== "function") {
    showToast("실행 함수(window.tameRun) 없음", "error");
    return;
  }
  let values;
  try {
    values = readValues();
  } catch (e) {
    showToast(e.message, "error");
    return;
  }
  runBtn.disabled = true;
  const orig = runBtn.textContent;
  runBtn.innerHTML = '<span class="running"></span>실행 중…';
  try {
    const result = await Promise.resolve(window.tameRun(values));
    renderOutputs(result);
  } catch (e) {
    outputsEl.innerHTML = "";
    const card = document.createElement("div");
    card.className = "out-card";
    card.innerHTML = `<div class="head"><div class="name" style="color:var(--error)">실행 오류</div><div class="type">error</div></div><pre>${escapeHtml(String(e.stack ?? e.message ?? e))}</pre>`;
    outputsEl.appendChild(card);
    window.tame.log.error("auto-form run failed", { error: String(e) });
  } finally {
    runBtn.disabled = false;
    runBtn.textContent = orig;
  }
});

resetBtn.addEventListener("click", () => {
  formEl.querySelectorAll("input, textarea, select").forEach((el) => {
    if (el.type === "checkbox") el.checked = false;
    else el.value = "";
  });
  fileBuffers.clear();
  formEl.querySelectorAll(".file-name").forEach((el) => (el.textContent = "선택된 파일 없음"));
  outputsEl.innerHTML = '<div class="empty"><strong>실행 결과</strong>좌측 폼을 채우고 <b>실행</b>을 누르면 여기에 결과가 표시됩니다.</div>';
});

window.tame.events.on("activate", () => {
  window.tame.log.info("auto-form activated", { id: window.tame.app.id });
});

init();
