// 퀵 폴 — 교사 질문 + 학생 응답 (audience: shared)
//
// 역할 자동 감지: window.tame.app.dataDir이 "(student session)"이면 학생, 아니면 교사.
// 교사: 질문 입력 → tame.shared.set("question", ...) → tame.shared.onAnswer로 누적
// 학생: tame.shared.subscribe("question", ...)로 받음 → tame.shared.submitAnswer(...)

const stage = document.getElementById("stage");
const subtitle = document.getElementById("subtitle");
const roleBadge = document.getElementById("role-badge");
const statusRole = document.getElementById("status-role");
const statusInfo = document.getElementById("status-info");

const isStudent = window.tame.app.dataDir === "(student session)";
const role = isStudent ? "student" : "teacher";

roleBadge.textContent = isStudent ? "학생" : "교사";
roleBadge.className = "role-badge " + (isStudent ? "role-student" : "role-teacher");
statusRole.textContent = isStudent ? "학생 모드" : "교사 모드";

if (isStudent) renderStudent();
else renderTeacher();

function renderTeacher() {
  subtitle.textContent = "질문을 입력하고 학생들의 답을 실시간으로 받아보세요";
  statusInfo.textContent = "터널을 시작하면 학생이 접속할 수 있습니다";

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
        ② 우측 패널의 "📡 학생 접속 터널 시작" 버튼 클릭<br>
        ③ QR/URL을 학생에게 공유 → 학생이 답을 제출하면 우측에 누적
      </div>
    </aside>
    <section class="answers">
      <h2>응답 <span class="count" id="ans-count">0</span></h2>
      <div class="question-display empty" id="qd">아직 질문이 없습니다</div>
      <div class="list" id="ans-list">
        <div class="ans-empty">학생이 응답을 보내면 여기에 표시됩니다</div>
      </div>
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
    ansCount.textContent = answers.length;
    if (answers.length === 0) {
      ansList.innerHTML = '<div class="ans-empty">학생이 응답을 보내면 여기에 표시됩니다</div>';
      return;
    }
    // 새 응답이 위로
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
    await window.tame.shared.set("question", q);
    renderQuestion(q);
    statusInfo.textContent = `질문 전송됨: ${q.slice(0, 40)}`;
  });

  clearBtn.addEventListener("click", async () => {
    if (!confirm("응답을 모두 비울까요?")) return;
    await window.tame.shared.clearAnswers();
    answers = [];
    renderAnswers();
  });

  // 활성화 + 기존 상태 복원
  window.tame.events.on("activate", async () => {
    const q = await window.tame.shared.get("question");
    if (q) {
      qInput.value = String(q);
      renderQuestion(q);
    }
    answers = await window.tame.shared.listAnswers();
    renderAnswers();
  });

  // 새 응답 푸시 구독
  window.tame.shared.onAnswer((entry) => {
    answers.push(entry);
    renderAnswers();
    statusInfo.textContent = `새 응답: ${entry.studentId}`;
  });
}

function renderStudent() {
  subtitle.textContent = "교사가 보낸 질문에 답을 제출하세요";
  statusInfo.textContent = "교사 화면이 갱신되면 질문이 자동으로 표시됩니다";

  stage.innerHTML = `
    <section class="answers" style="grid-column: 1 / -1;">
      <div class="question-display empty" id="qd">교사의 질문을 기다리는 중…</div>
      <div class="student-form" id="form">
        <textarea id="student-answer" placeholder="여기에 답을 적으세요" rows="3"></textarea>
        <button id="submit-btn" disabled>답 제출</button>
      </div>
      <div class="student-msg" id="msg" style="display:none"></div>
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
      // 새 질문이 오면 응답 박스 리셋
      if (!submitted) {
        ansBox.value = "";
      }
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
      await window.tame.shared.submitAnswer(ans);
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

  // 질문 구독
  window.tame.shared.subscribe("question", setQuestion);

  // 활성화 시 현재 질문 복원
  window.tame.events.on("activate", async () => {
    const q = await window.tame.shared.get("question");
    setQuestion(q);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

window.tame.log.info("quick-poll activated", { role });
