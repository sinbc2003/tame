// 퀵 폴 — 교사 질문 + 학생 응답 (audience: shared)
// F1 패턴: window.tame.* 직접 접근 → safe 객체 + 옵셔널 체이닝, 메모리 폴백, init 가드
//
// SDK 미존재 환경(file:// 단독)에서도 교사 모드 데모로 동작:
//   - tame.shared 없으면 memShared 폴백
//   - tame.events 없으면 즉시 init
//   - tame.dialog.confirm 없으면 window.confirm

(function () {
  "use strict";

  // ===== Safe SDK accessors =====
  const tame = (typeof window !== "undefined" && window.tame) || {};
  const tameApp = tame.app || {};
  const tameLog = tame.log || { info: function () {}, warn: function () {}, error: function () {} };
  const tameEvents = tame.events || null;
  const tameDialog = tame.dialog || null;

  // 메모리 폴백 (tame.shared 미존재 시)
  const memShared = (function () {
    let _question = null;
    const _answers = [];
    const _qSubs = [];
    const _ansSubs = [];
    return {
      async set(key, val) {
        if (key === "question") {
          _question = val;
          _qSubs.forEach((cb) => { try { cb(val); } catch (_) {} });
        }
      },
      async get(key) { return key === "question" ? _question : null; },
      subscribe(key, cb) { if (key === "question") _qSubs.push(cb); },
      async submitAnswer(payload, studentId) {
        const entry = {
          studentId: studentId || ("demo-" + (Math.floor(Math.random() * 900) + 100)),
          payload: payload,
          at: Date.now(),
        };
        _answers.push(entry);
        _ansSubs.forEach((cb) => { try { cb(entry); } catch (_) {} });
        return entry;
      },
      onAnswer(cb) { _ansSubs.push(cb); },
      async listAnswers() { return _answers.slice(); },
      async clearAnswers() { _answers.length = 0; },
    };
  })();
  const tameShared = tame.shared || memShared;

  // 역할 자동 감지: tame.app.dataDir이 "(student session)"이면 학생, 아니면 교사
  const isStudent = tameApp.dataDir === "(student session)";
  const role = isStudent ? "student" : "teacher";
  const sdkPresent = !!tame.shared;

  const stage = document.getElementById("stage");
  const subtitle = document.getElementById("subtitle");
  const roleBadge = document.getElementById("role-badge");
  const statusRole = document.getElementById("status-role");
  const statusInfo = document.getElementById("status-info");

  if (!stage || !subtitle || !roleBadge || !statusRole || !statusInfo) {
    tameLog.error && tameLog.error("quick-poll: 필수 DOM 요소 누락");
    return;
  }

  roleBadge.textContent = isStudent ? "학생" : "교사";
  roleBadge.className = "role-badge " + (isStudent ? "role-student" : "role-teacher");
  statusRole.textContent = isStudent ? "학생 모드" : "교사 모드";

  // ===== Helpers =====
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
  }
  async function askConfirm(msg) {
    if (tameDialog && typeof tameDialog.confirm === "function") {
      try { return await tameDialog.confirm(msg); } catch (_) {}
    }
    return window.confirm(msg);
  }

  // ===== Renderers =====
  function renderTeacher() {
    subtitle.textContent = "질문을 입력하고 학생들의 답을 실시간으로 받아보세요";
    statusInfo.textContent = sdkPresent
      ? "터널을 시작하면 학생이 접속할 수 있습니다"
      : "데모 모드 — 우측 입력란으로 가상 응답을 추가할 수 있습니다";

    stage.innerHTML = `
      <aside class="ea-controls">
        <h2>질문</h2>
        <textarea id="question" placeholder="예) 0과 1 사이에 들어갈 수 있는 무리수를 하나 적어보세요."></textarea>
        <div class="row">
          <button id="set-question" class="primary">질문 보내기</button>
          <button id="clear-answers">응답 비우기</button>
        </div>
        <div class="hint">
          ① 질문을 적고 <b>질문 보내기</b><br>
          ② 우측 패널의 학생 접속 터널 시작 (SDK 환경)<br>
          ③ QR/URL을 학생에게 공유 → 학생 응답이 우측에 누적
        </div>
      </aside>
      <section class="answers">
        <h2>응답 <span class="count" id="ans-count">0</span></h2>
        <div class="question-display empty" id="qd">아직 질문이 없습니다</div>
        <div class="list" id="ans-list">
          <div class="ans-empty">학생이 응답을 보내면 여기에 표시됩니다</div>
        </div>
        ${!sdkPresent ? `
        <div class="demo-input">
          <h3>데모 응답 추가 (SDK 미주입 환경)</h3>
          <div class="demo-row">
            <input id="demo-name" type="text" placeholder="학생 ID" />
            <input id="demo-ans" type="text" placeholder="응답 내용" />
            <button id="demo-add">추가</button>
          </div>
        </div>` : ""}
      </section>
    `;

    const qInput = document.getElementById("question");
    const setBtn = document.getElementById("set-question");
    const clearBtn = document.getElementById("clear-answers");
    const qDisplay = document.getElementById("qd");
    const ansList = document.getElementById("ans-list");
    const ansCount = document.getElementById("ans-count");

    let answers = [];

    function renderQuestion(q) {
      if (q && String(q).trim()) {
        qDisplay.classList.remove("empty");
        qDisplay.textContent = String(q);
      } else {
        qDisplay.classList.add("empty");
        qDisplay.textContent = "아직 질문이 없습니다";
      }
    }

    function renderAnswers() {
      ansCount.textContent = String(answers.length);
      if (answers.length === 0) {
        ansList.innerHTML = '<div class="ans-empty">학생이 응답을 보내면 여기에 표시됩니다</div>';
        return;
      }
      ansList.innerHTML = answers.slice().reverse().map((a) => {
        const time = new Date(a.at).toLocaleTimeString("ko-KR", { hour12: false });
        const text = typeof a.payload === "string" ? a.payload : JSON.stringify(a.payload);
        return `<div class="ans-card">
          <span class="who">${escapeHtml(a.studentId)}</span>
          <span class="what">${escapeHtml(text)}</span>
          <span class="when">${time}</span>
        </div>`;
      }).join("");
    }

    setBtn.addEventListener("click", async () => {
      const q = qInput.value.trim();
      if (!q) return;
      try { await tameShared.set("question", q); } catch (e) { tameLog.warn && tameLog.warn("set question failed", e); }
      renderQuestion(q);
      statusInfo.textContent = "질문 전송됨: " + q.slice(0, 40);
    });

    clearBtn.addEventListener("click", async () => {
      const ok = await askConfirm("응답을 모두 비울까요?");
      if (!ok) return;
      try { await tameShared.clearAnswers(); } catch (_) {}
      answers = [];
      renderAnswers();
    });

    if (!sdkPresent) {
      const demoBtn = document.getElementById("demo-add");
      const demoName = document.getElementById("demo-name");
      const demoAns = document.getElementById("demo-ans");
      demoBtn.addEventListener("click", async () => {
        const name = (demoName.value || "").trim();
        const ans = (demoAns.value || "").trim();
        if (!ans) return;
        await tameShared.submitAnswer(ans, name || undefined);
        demoAns.value = "";
        demoName.value = "";
      });
    }

    // 새 응답 푸시 구독
    if (typeof tameShared.onAnswer === "function") {
      tameShared.onAnswer((entry) => {
        answers.push(entry);
        renderAnswers();
        statusInfo.textContent = "새 응답: " + entry.studentId;
      });
    }

    // 초기 상태 복원 (SDK 환경에서는 activate 후, 그 외엔 즉시)
    async function restore() {
      try {
        const q = await tameShared.get("question");
        if (q) {
          qInput.value = String(q);
          renderQuestion(q);
        }
        if (typeof tameShared.listAnswers === "function") {
          answers = await tameShared.listAnswers();
        }
        renderAnswers();
      } catch (e) {
        tameLog.warn && tameLog.warn("restore failed", e);
        renderAnswers();
      }
    }

    if (tameEvents && typeof tameEvents.on === "function") {
      tameEvents.on("activate", restore);
    }
    // SDK 없거나 activate가 늦더라도 즉시 한 번
    restore();
  }

  function renderStudent() {
    subtitle.textContent = "교사가 보낸 질문에 답을 제출하세요";
    statusInfo.textContent = "교사 화면이 갱신되면 질문이 자동으로 표시됩니다";

    stage.innerHTML = `
      <section class="answers" style="grid-column: 1 / -1;">
        <div class="question-display empty" id="qd">교사의 질문을 기다리는 중…</div>
        <div class="student-form" style="display:flex;flex-direction:column;gap:10px;max-width:480px;margin:24px auto;">
          <textarea id="student-answer" placeholder="여기에 답을 적으세요" rows="3" style="padding:12px 14px;border:1px solid var(--border);border-radius:6px;font-family:inherit;font-size:16px;"></textarea>
          <button id="submit-btn" disabled style="padding:14px;border-radius:6px;border:0;background:var(--accent);color:white;cursor:pointer;font-family:inherit;font-size:16px;font-weight:600;">답 제출</button>
        </div>
        <div id="msg" style="display:none;margin:16px auto;max-width:480px;padding:12px 16px;background:rgba(14,159,110,0.12);border-left:3px solid var(--success);border-radius:0 4px 4px 0;color:var(--success);font-weight:600;"></div>
      </section>
    `;

    const qDisplay = document.getElementById("qd");
    const ansBox = document.getElementById("student-answer");
    const submitBtn = document.getElementById("submit-btn");
    const msg = document.getElementById("msg");

    let currentQuestion = null;
    let submitted = false;

    function setQuestion(q) {
      if (q && String(q).trim()) {
        currentQuestion = String(q);
        qDisplay.classList.remove("empty");
        qDisplay.textContent = currentQuestion;
        submitBtn.disabled = false;
        if (!submitted) ansBox.value = "";
        submitted = false;
        msg.style.display = "none";
      } else {
        currentQuestion = null;
        qDisplay.classList.add("empty");
        qDisplay.textContent = "교사의 질문을 기다리는 중…";
        submitBtn.disabled = true;
      }
    }

    submitBtn.addEventListener("click", async () => {
      const ans = ansBox.value.trim();
      if (!ans) return;
      submitBtn.disabled = true;
      submitBtn.textContent = "제출 중…";
      try {
        await tameShared.submitAnswer(ans);
        submitted = true;
        msg.style.display = "block";
        msg.textContent = "✓ 제출 완료";
        submitBtn.textContent = "다시 제출";
        submitBtn.disabled = false;
      } catch (e) {
        submitBtn.disabled = false;
        submitBtn.textContent = "답 제출";
        msg.style.display = "block";
        msg.textContent = "제출 실패: " + (e && e.message ? e.message : e);
      }
    });

    if (typeof tameShared.subscribe === "function") {
      tameShared.subscribe("question", setQuestion);
    }

    async function restore() {
      try {
        const q = await tameShared.get("question");
        setQuestion(q);
      } catch (_) {}
    }
    if (tameEvents && typeof tameEvents.on === "function") {
      tameEvents.on("activate", restore);
    }
    restore();
  }

  // ===== Boot =====
  if (isStudent) renderStudent();
  else renderTeacher();

  if (tameLog && typeof tameLog.info === "function") {
    try { tameLog.info("quick-poll activated", { role: role, sdk: sdkPresent }); } catch (_) {}
  }
})();
