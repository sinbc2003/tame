# P9 — 학생 접속 / 로컬 터널 서버 설계

수업 중 교사 노트북이 일시적으로 작은 웹서버 + 외부 터널 어댑터 역할을 한다. 학생들은 자기 기기 브라우저로 같은 .eduapp을 사용한다.

## 목표

- 교사가 "이 앱을 학생에게 공유" 버튼 한 번으로 끝
- 학생은 별도 설치 없이 QR 또는 짧은 URL로 접속
- 외부 인터넷 노출은 선택 (교내망만 사용도 가능)
- Tier 1 안전 모델 유지

## 청중(audience) 모델

manifest의 `audience` 필드로 분류:

| audience | 의미 | 터널 동작 |
|---|---|---|
| `teacher` (기본) | 교사 시연 전용 | 터널 라우팅 거부 |
| `students` | 학생 각자 자기 기기에 독립 인스턴스 | 학생당 별도 상태 |
| `shared` | 한 인스턴스 상태를 다수가 공유 | 실시간 동기화 |

**예시**
- `unit-circle` (단위원) → `teacher` (개념 시연)
- `quiz-quick` (퀴즈) → `students` (학생 각자 답)
- `collab-canvas` (협업 캔버스) → `shared` (모두가 같은 캔버스에 그림)

## 아키텍처

```
[교사 노트북]
  ├── TAME Shell (Electron)
  │     ├── 라이브러리 UI (현재)
  │     └── student-server.ts  ◀── 새로 추가
  │           ├── HTTP 서버 (포트 8765)
  │           ├── 정적 파일 서빙 (.eduapp install dir)
  │           ├── tame-browser.js 주입 (window.tame 브라우저용 shim)
  │           ├── WebSocket (shared 모드 상태 동기화)
  │           └── 토큰 인증
  │
  ├── (옵션) cloudflared / ngrok / Tailscale Funnel
  │     └── HTTPS 외부 노출 → wss URL 생성
  │
  ▼
[학생 브라우저] ← QR/URL 접속
```

## 보안 원칙

1. **세션 만료** — 터널은 1차시 단위 (기본 50분, 교사가 명시 종료 가능)
2. **토큰 기반** — URL에 짧은 토큰 (`?t=...`), 만료 시 거부
3. **접속 제한** — 교내 IP 또는 사전 등록 토큰만 (옵션)
4. **샌드박스 유지** — 학생 측은 평소 .eduapp Tier 1 샌드박스와 동일 (시스템 자원 접근 불가)
5. **로그 로컬** — 학생 입력·로그는 교사 노트북 로컬 파일에만, 외부 미전송
6. **CSP 강제** — 학생 측에도 동일 CSP 적용 (`script-src 'self' 'wasm-unsafe-eval'`)

## window.tame — 브라우저 모드 SDK

`tame-browser.js`가 학생 브라우저에 주입된다. 다음 메서드를 stub 또는 reduced 형태로 제공:

| 메서드 | 브라우저 모드 동작 |
|---|---|
| `tame.app.id/version/tier` | 매니페스트 그대로 |
| `tame.app.dataDir` | "(student)" 가상 경로 |
| `tame.app.locale` | 브라우저 locale |
| `tame.app.manifest()` | 서버에서 받은 매니페스트 |
| `tame.dialog.alert/confirm/prompt` | 브라우저 native (alert/confirm) 또는 자체 모달 |
| `tame.storage` | sessionStorage (학생 기기 로컬, 세션 단위) |
| `tame.fs.*` | 다운로드 API (저장만) — 임의 파일 읽기 ❌ |
| `tame.clipboard` | navigator.clipboard |
| `tame.print` | window.print |
| `tame.network.fetch` | (Tier 2) — 학생 접속 모드는 Tier 2 ❌ |
| `tame.shell.exec` | (Tier 2) — 학생 접속 모드는 Tier 2 ❌ |
| `tame.notify.show` | Notification API (권한 필요) |
| `tame.log` | console.* + WebSocket으로 교사 측 전송 |
| `tame.i18n` | locales/*.json (서버가 제공) |
| `tame.events` | 라이프사이클 (activate, beforeClose) — 브라우저 visibility 매핑 |

**제약**: 학생 접속 .eduapp은 항상 Tier 1만 허용. Tier 2는 교사 시연 전용.

## shared 모드 상태 동기화

`audience: "shared"` 앱은 WebSocket으로 모두가 같은 상태를 공유.

```
[교사 .eduapp 인스턴스] ─ tame.shared.set(key, value) ─▶ [Shell student-server]
                                                              │
                                                              ▼ broadcast
[학생 1] [학생 2] ... ─ tame.shared.subscribe(key, cb) ◀──────┘
```

새 SDK 메서드 (P9 추가):
```ts
interface SharedAPI {
  set(key: string, value: unknown): Promise<void>;
  get<T>(key: string): Promise<T | null>;
  subscribe(key: string, cb: (value: unknown) => void): () => void;
  /** 학생 측에서 응답 제출. 교사 측에서 listAnswers로 수집. */
  submitAnswer(payload: unknown): Promise<void>;
  /** 교사 측에서만. */
  listAnswers(): Promise<{ studentId: string; payload: unknown; at: string }[]>;
}
```

이 API는 교사 측 `audience: shared` 앱과 학생 측 모두에서 사용 가능.

## 외부 터널 옵션 (사용자 선택)

Shell은 외부 터널을 직접 띄우지 않는다. 교사가 다음 중 선택:

1. **교내망만 사용** — `http://10.0.0.123:8765/...` 형태, 같은 와이파이 안에서만 접속. 별도 설치 없음. **권장 기본값.**
2. **cloudflared** — `cloudflared tunnel --url http://localhost:8765` (사용자 PC에 cloudflared 설치 + 명령). HTTPS 외부 노출.
3. **ngrok** — 동일한 방식, 무료 플랜 7시간 제한
4. **Tailscale Funnel** — Tailscale 네트워크 안에서 안전 노출

Shell은 (2)~(4)에 대한 가이드만 제공하고, 실행은 교사 직접.

## 구현 단계

### 단계 0 — 인프라 (이번 PoC)
- [x] manifest schema에 audience 필드 추가
- [x] PLAYBOOK에 audience 명시 의무화
- [x] 설계 문서 (이 파일)

### 단계 1 — HTTP 서버 (다음 단계)
- [ ] `electron/services/student-server.ts` — Node http 서버
- [ ] 정적 파일 서빙 (.eduapp install dir)
- [ ] `tame-browser.js` shim 주입
- [ ] IPC: `tunnel:start`, `tunnel:stop`, `tunnel:url`

### 단계 2 — UI 통합
- [ ] Library 우측 패널에 "터널 시작" 버튼 (audience !== "teacher" 시)
- [ ] 시작 시 URL + QR 모달
- [ ] 실행 중 인디케이터

### 단계 3 — shared 모드 + WebSocket
- [ ] WebSocket 서버 통합
- [ ] tame.shared SDK
- [ ] 응답 수집 데모 .eduapp (`quick-poll`)

### 단계 4 — 외부 터널 가이드
- [ ] cloudflared 자동 감지 + "외부 노출" 토글
- [ ] 외부 노출 시 토큰 + HTTPS 강제
- [ ] 세션 만료 타이머

### 단계 5 — 권한·정책
- [ ] 터널 시작 시 사용자 동의 모달 (접속 가능한 IP·기간 명시)
- [ ] 학교 IT 정책 호환 가이드

## 첫 학생 접속 .eduapp 후보 (다음 세션 작업)

- **`quick-poll`** — 교사가 질문 입력 → 학생들 폰에서 답 → 교사 화면에 누적 막대그래프 (audience: shared)
- **`exit-ticket`** — 수업 끝에 학생들이 한 줄 소감 입력 → 교사가 일괄 보기 (audience: shared)
- **`team-canvas`** — 모둠별 협업 화이트보드 (audience: shared)
- **`fraction-bar`** — 분수 막대 그리기 학생 활동 (audience: students)
