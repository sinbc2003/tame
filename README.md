# TAME — Teacher's App & Module Emulator

> 교사가 만든 작은 도구가 다른 교사의 교실까지 흘러갈 수 있는, 열린 마이크로앱 표준.

`.eduapp`이라는 단일 패키지 규격과, 그것을 안전하게 실행하는 데스크톱 셸로 이루어진 두 축의 시스템이다. MAME가 수많은 아케이드 ROM을 단일 에뮬레이터에서 돌리듯, TAME는 수많은 교사용 도구를 단일 셸에서 실행한다.

## 비전 — 왜 만드는가

한국 교육 현장의 교사 도구는 (1) 흩어져 있고, (2) 광고와 회원가입에 시달리며, (3) 학교 내부망/오프라인에서 작동하지 않고, (4) 도구 간 표준이 없어 연계가 불가능하다.

TAME는 "공교육의 반격" 생태계의 한 축으로, **사교육 시장에 종속되지 않는 공공 도구 인프라**를 지향한다. 누구나 만들 수 있고, 누구든 갖다 쓸 수 있고, 광고도 결제도 회원가입도 없다.

---

## .eduapp 표준 — MCP처럼 열린 형식

`.eduapp`은 ZIP 기반의 **개방형 패키지 규격**이다. Anthropic의 MCP가 LLM↔도구의 표준이 되었듯, `.eduapp`은 교사↔수업도구의 열린 표준을 목표로 한다.

### 형식의 약속

- **확장자**: `.eduapp` (ZIP, 매직 넘버 `PK\x03\x04`)
- **MIME**: `application/vnd.eduapp+zip`
- **스키마 URL**: `https://edu-shin.com/schemas/eduapp/v1.json` (에디터 자동완성)
- **버전 키**: `manifestVersion: 1` (스키마 자체의 버전. v2 도입돼도 v1은 영구 동작)
- **셸 의존**: `engines.tame: ">=0.1.0 <2.0.0"` (semver, 매니페스트가 자기 호환 범위 선언)

### 패키지 안에 들어가는 것

```
my-tool.eduapp                    # ZIP
├── manifest.json                 # [필수] 메타·권한·입출력
├── icon.png                      # [필수] 256×256, 5MB 이하
├── ui.html                       # [필수] 화면 진입점
├── main.js                       # [필수] 로직
├── README.md                     # [권장]
├── assets/                       # [선택] 이미지·폰트·정적 데이터
├── locales/ko.json en.json       # [선택] 다국어
├── schemas/                      # [선택] 입출력 검증 JSON Schema
└── LICENSE
```

### 최소 manifest.json — 30초 작성

```json
{
  "$schema": "https://edu-shin.com/schemas/eduapp/v1.json",
  "manifestVersion": 1,
  "id": "kr.your-school.cool-tool",
  "name": "쿨툴",
  "version": "0.1.0",
  "author": { "name": "선생님" },
  "icon": "icon.png",
  "tier": 1,
  "category": "subject",
  "entry": { "type": "html", "main": "ui.html" },
  "engines": { "tame": ">=0.1.0 <2.0.0" }
}
```

식별자(`id`)는 reverse-DNS (`kr.your-school.tool-name`). 글로벌 충돌 방지 + 신뢰 출처 식별. 한 번 등록한 ID는 **영구 불변** (변경 필요 시 새 앱).

---

## 누구나 30분 안에 .eduapp 만들기

### 전제

HTML과 자바스크립트를 다룰 수 있는 사람이라면 누구나. (코드 없이 만드는 무코드 모드는 v1.5 예정 — manifest의 `inputs/outputs` 선언만으로 폼이 자동 생성된다.)

### 1단계 — 스캐폴드 생성

```bash
git clone https://github.com/edu-shin/tame-shell    # 또는 zip 다운로드
cd tame-shell && pnpm install
node packages/cli/bin/tame.js init my-tool          # examples/my-tool/ 자동 생성
```

CLI가 만들어주는 4개 파일: `manifest.json`, `icon.png`, `ui.html`, `main.js`. 이걸 그대로 띄워봐도 된다.

### 2단계 — `ui.html`·`main.js` 편집

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8" /><title>나의 도구</title></head>
<body>
  <button id="hello">알림</button>
  <script src="main.js"></script>
</body>
</html>
```

```js
document.getElementById("hello").addEventListener("click", async () => {
  await window.tame.dialog.alert({ title: "안녕", message: "내 첫 .eduapp 입니다" });
});
```

### 3단계 — 검증·빌드

```bash
node packages/cli/bin/tame.js validate examples/my-tool
node packages/cli/bin/tame.js build examples/my-tool -o examples/my-tool.eduapp
```

검증기는 manifest 스키마, 진입점 파일, 정적 코드 패턴(eval/Function/fs/child_process 직접 import 금지)을 자동 점검한다.

### 4단계 — 실행

TAME 셸을 띄우고 `.eduapp` 파일을 창에 드래그하면 끝. 동료 교사에게 USB나 메일로 보내면, 받은 사람도 같은 방식으로 즉시 설치 가능하다.

---

## Tier — 두 등급의 분리

`.eduapp`은 **Tier 1** 또는 **Tier 2** 둘 중 하나다. 등급의 구분이 흐려지면 셸은 멀웨어 배포 채널이 되므로, 이 분리만은 양보 불가.

| | Tier 1 | Tier 2 |
|---|---|---|
| 시스템 자원 접근 | ❌ | ✅ (명시 권한 + 사용자 동의 시) |
| 외부 네트워크 | ❌ | ✅ (`network:fetch` + `allowedHosts`) |
| 외부 바이너리 실행 | ❌ | ✅ (`shell:exec` + `binaries`) |
| 파일 R/W | ❌ | ✅ (사용자가 다이얼로그로 선택한 파일만) |
| 검증 절차 | 정적 패턴 스캔 | + 권한 게이트 + 사용자 동의 화면 |
| 권장 용도 | 시연·계산·시각화·게임·학급 운영 | HWP↔PDF·성적 일괄 처리·OCR |

**대부분의 동기유발/개념시연 데모는 Tier 1으로 충분하다.** 실제로 현재 `examples/`의 모든 .eduapp은 Tier 1.

### Tier 1 .eduapp이 사용 가능한 SDK

`window.tame.dialog`, `tame.storage`, `tame.fs.pickSaveFile`(저장만), `tame.clipboard`, `tame.print`, `tame.notify`, `tame.log`, `tame.i18n`, `tame.events`. 시스템에는 손대지 않으면서도 학생용 도구로는 충분하다.

---

## Core API — `window.tame` 한눈에

| 네임스페이스 | 핵심 메서드 | 비고 |
|---|---|---|
| `tame.app` | `id`, `version`, `tier`, `dataDir`, `locale`, `getConfig`/`setConfig`, `reload`, `close` | 자기 자신 메타 |
| `tame.dialog` | `alert`, `confirm`, `prompt` | 모달 입력 (prompt는 단일/멀티라인) |
| `tame.storage` | `get`, `set`, `delete`, `list`, `clear` | 앱별 격리 KV (다른 앱 접근 불가) |
| `tame.fs` | `pickOpenFile(s)`, `pickSaveFile`, `pickFolder`, `readText/Bytes`, `writeText/Bytes`, `tempDir` | 사용자 다이얼로그를 거친 파일 핸들만 |
| `tame.clipboard` | `readText`, `writeText` | (Tier 1은 쓰기만, 읽기는 사용 시점 동의) |
| `tame.print` | `print` | 인쇄 다이얼로그 |
| `tame.network` | `fetch` | **Tier 2 only**, allowedHosts에 명시한 도메인만 |
| `tame.shell` | `exec` | **Tier 2 only**, manifest.binaries에 등록된 ID만 |
| `tame.notify` | `show` | 데스크톱 알림 |
| `tame.log` | `debug/info/warn/error` | 구조화 로그 (Shell이 일자별 회전 보관) |
| `tame.i18n` | `locale`, `t(key, vars)` | locales/*.json 자동 로드 |
| `tame.events` | `on('activate'\|'beforeClose'\|'localeChange'\|'configChange')` | 라이프사이클 |

전체 TypeScript 정의는 [`packages/sdk/src/index.ts`](packages/sdk/src/index.ts).

`.eduapp`이 `window.tame` 외의 Node API에 직접 접근하는 건 셸이 차단한다. `contextIsolation:true` + `sandbox:true`가 강제되며, 이 옵션은 한 줄도 양보하지 않는다.

---

## 호환성 정책 — 표준의 핵심

`.eduapp` 표준이 살아남으려면 호환성 약속이 명확해야 한다. 다음 규칙을 셸·CLI·스토어 모두가 따른다.

### manifestVersion (매니페스트 스키마 버전)

- 현재 v1. v2 도입 시에도 v1 .eduapp은 영구 동작 (셸이 두 버전 동시 지원).
- 셸이 모르는 manifestVersion은 즉시 거부 → "호환되지 않는 형식".

### engines.tame (semver 범위)

매니페스트가 자기가 의존하는 셸 버전 범위를 선언한다.

| 상황 | Shell 동작 |
|---|---|
| Shell ∈ engines.tame | 정상 실행 |
| Shell이 engines.tame 미만 | "TAME 업데이트 필요" 안내, 실행 차단 |
| Shell이 engines.tame 이상의 다음 메이저 | "앱 업데이트 필요" 안내, 실행 차단 |

### SDK ABI

`window.tame.*`의 시그니처는 **메이저 버전 안에서 호환을 깨지 않는다**.
- 새 메서드 추가 → minor 증가
- 시그니처 변경 → 메이저 증가 (engines.tame로 차단됨)

### 카테고리·과목·학년 enum

`category`, `subjects`, `gradeLevels` 같은 분류 필드는 **확장 가능**. 셸은 모르는 값을 무시하거나 "기타"로 표시한다 → 미래의 분류 추가가 기존 .eduapp을 깨뜨리지 않는다.

### 권한 (`permissions`)

`permissions` enum에 새 값을 추가하면 → 그 권한을 모르는 구버전 셸은 해당 .eduapp 거부. 따라서 권한 추가는 항상 셸 메이저 + manifestVersion bump를 동반한다.

### 서명·검증

| 출처 | 검증 |
|---|---|
| 스토어 본 | Ed25519 서명 필수, 셸이 공개키 핀닝 |
| 직접 받은 .eduapp | "개발자 모드" 토글 필요 (서명 우회, 로그에 명시) |
| 로컬 빌드 (`tame build`) | 서명 미포함 가능, 개발자 모드에서만 실행 |

### 데이터 격리

`.eduapp`은 자기 ID 디렉토리(`{userData}/data/{id}/`)에만 R/W. 다른 .eduapp 데이터를 탐색하거나 시스템 디렉토리를 우회 접근할 수 없다.

이 규칙들 덕분에 5년 뒤 만든 셸이 오늘 만든 .eduapp을 그대로 실행하고, 오늘 만든 셸이 5년 뒤의 .eduapp 중 호환 범위 안의 것을 실행한다.

---

## 모노레포 구조

```
tame-shell/
├── apps/
│   └── shell/                # Electron 데스크톱 앱 (TAME Shell)
├── packages/
│   ├── manifest-schema/      # @tame/manifest — zod + JSON Schema (스키마의 단일 진실)
│   ├── sdk/                  # @tame/sdk — window.tame TypeScript 타입 (npm publish 대상)
│   ├── ui-kit/               # @tame/ui — 공통 디자인 토큰
│   └── cli/                  # @tame/cli — init/validate/build/sign/publish
├── examples/                 # 다양한 카테고리의 Tier 1 샘플들
└── docs/
```

---

## 빠른 시작 — 셸 개발자용

```bash
pnpm install
pnpm dev:shell                              # Shell 개발 모드 (vite + electron)
pnpm cli -- init my-app                     # 새 .eduapp 스캐폴드
pnpm cli -- validate examples/seat-shuffle  # 검증
pnpm cli -- build examples/seat-shuffle     # ZIP 빌드
```

## 릴리스 빌드 (로컬, P6)

```bash
# Windows portable .exe (서명 없음)
pnpm --filter @tame/shell run build       # vite + tsc + copy-static
cd apps/shell
pnpm exec electron-builder --dir          # release/win-unpacked/TAME.exe (188MB)
# 또는
pnpm exec electron-builder --win --x64    # release/TAME-portable.exe (서명 인프라 필요 시)
```

산출물: `apps/shell/release/win-unpacked/TAME.exe` (.eduapp 드래그·드롭 가능). 서명되지 않은 빌드라 SmartScreen 경고 발생 — Windows 코드 사이닝 인증서 확보 시 P6 완료.

---

## 동봉 예제 (`examples/`)

| 카테고리 | 앱 | 적용 단원 / 용도 |
|---|---|---|
| `classroom` | 자리배치 셔플러 | 학급 운영 |
| `instruction` | 수업 타이머 | 수업 진행 |
| `subject` | 이차함수 변환 슬라이더 | 중3·공통수학·대수 |
| `subject` | 에라토스테네스의 체 | 중1 소인수분해 동기유발 |
| `subject` | 피타고라스 정리 시각 증명 | 중2 |
| `subject` | 데카르트의 파리 | 중1 좌표평면 도입 |
| `subject` | 단위원과 삼각함수 | 대수 |
| `subject` | 시어핀스키 프랙탈 | 수학과 문화 / 자기유사성 |
| `subject` | 몬테카를로 확률 시뮬레이터 | 중2·확률과 통계 |
| `subject` | 황금비와 피보나치 나선 | 수학과 문화 |

각 폴더의 `manifest.json`을 열어보면 자기 자신이 .eduapp 작성 가이드 역할을 한다.

---

## 배포 모델

### 1단계 — 정적 다운로드 (현재 / v1.0)

가장 단순한 경로. edu-shin.com에서:
1. **TAME 셸 인스톨러** (Windows .exe / macOS .dmg) 다운로드 → 1회 설치
2. **.eduapp 묶음** (zip 또는 개별 파일) 다운로드 → 셸에 드래그·드롭

이 경로는 **인터넷이 없어도** 작동한다. 한 번 받아두면 학교 내부망·오프라인 환경에서 그대로 사용. USB·이메일·교내 파일서버로 동료에게 전파 가능.

```
교사 PC                                edu-shin.com
─────────                              ──────────────
  [TAME 셸] ◀──────── 다운로드 ─────── tame-setup.exe
  [.eduapp ×N] ◀──── 다운로드 ─────── apps-pack.zip
                                        (또는 개별 .eduapp)
  ↓ 드래그·드롭
  TAME 라이브러리에 카드로 등록 → 클릭 실행
```

### 2단계 — 스토어 (P3 예정)

- edu-shin.com/store 내장 브라우저
- 카테고리·과목·학년 검색, 평점, 신고·회수
- 정적 검증 게이트(스키마·코드 패턴·서명) 자동 통과 시 즉시 등록
- 누적 1,000회 다운로드 시 자동으로 수동 심사 큐 승격

### 3단계 — **로컬 터널 서버** (P9 — 미래 비전)

수업 중 교사 노트북이 일시적으로 **로컬 클라우드 터널 서버** 역할을 한다. 학생들은 같은 교실 와이파이 또는 외부 인터넷에서 접속해 같은 .eduapp을 실시간 공동 사용한다.

```
       [교사 노트북 — TAME Shell]
              │
              │ .eduapp 실행 + "터널 켜기" 클릭
              ▼
       ┌─────────────────────┐
       │ 임시 HTTPS 터널      │  ← cloudflared / ngrok / Tailscale Funnel
       │ (5분 ~ 수업 1차시)    │     중 하나로 로컬에 안전 노출
       └─────────────────────┘
              │
              │ QR 코드 / 짧은 URL
              ▼
       [학생 1] [학생 2] ... [학생 N]   ← 폰·태블릿·크롬북에서 접속
```

**가능해지는 활동**:
- 교사가 띄운 시뮬레이션을 학생 30명이 각자 조작 (각자 독립 / 또는 합의된 공유 상태)
- 실시간 응답 수집 (학생들이 입력한 답이 교사 화면에 누적)
- 분단별 협업 도구 (모둠 화면이 교사 라이브러리에 함께 표시)

**보안 원칙**:
- 터널은 **수업 1차시 단위 일회성** (자동 만료)
- 학생 측은 **설치 없음** (브라우저 URL만)
- .eduapp은 평소처럼 Tier 1 샌드박스 안에서 동작; 터널 서버는 셸이 별도로 띄우는 어댑터
- 모든 학생 입력은 교사 PC에 로컬 저장 (외부 서버 미경유)
- 토큰 기반 접속 + 세션 종료 시 즉시 만료

이 단계는 학교 단위 와이파이 망분리 정책과의 호환성 검토가 필요하다. P9 이전에 학교 IT 팀과 PoC 진행 예정.

---

## 마일스톤 진행

| | 단계 | 상태 |
|---|---|---|
| P0 | 모노레포·스키마·SDK 타입·CLI 골격 | ✅ |
| P1 | Shell MVP — Tier 1 샌드박스 + 다수 .eduapp 동작 | ✅ |
| P2 | SDK 완전 구현 (dialog/storage/fs/clipboard/notify/log/i18n/events/shared) | ✅ |
| P3 | 스토어 백엔드 v1 | ⏳ |
| P4 | Shell 스토어 통합·자동 업데이트 | ⏳ |
| P5 | Tier 2 런타임 (권한 게이트 + network/shell/tempDir + ConsentModal) | ✅ 인프라 |
| P6 | 코드사이닝·배포 (Windows portable .exe 빌드 작동, 서명은 인증서 확보 시) | 🟡 |
| P7 | 무코드 폼 자동 생성 (`ui.mode: "auto"`) | ✅ |
| P8 | 텔레메트리·통계 | ⏳ (옵트인 토글만 노출) |
| P9 | 로컬 터널 서버 (학생 다중 접속) — 단계 1·2·3·4·5 | ✅ |
| 그 외 | KaTeX·Three.js auto-staging, MAME 3패널 UI, 자동 스크린샷, GitHub Actions CI | ✅ |

### 콘텐츠 진행
**.eduapp 52개** (Tier 1 51개 + Tier 2 1개)
- 학교급별: 중1 9 / 중2 6 / 중3 5 / 공통수학 4 / 대수 5 / 미적분 3 / 확률·통계 10 / 기하 3 / 수학과 문화 2 / 학급도구 3 / 응용 2
- 아키타입: 소프트 카드 12 · 브루탈리즘 12 · 화이트보드 11 · 모노 그리드 12
- 3D Three.js: 3개 · 무코드 auto-form: 1개 · 학생 접속(audience: shared): 1개

자세한 내부 명세는 [`TAME_개발자명세서.docx`](../TAME_개발자명세서.docx).

---

## 만든 사람의 의도

이 표준은 "edu-shin이 모든 도구를 만든다"가 아니다. 한국 교사 누구나 자기 학교의 도구를 만들고, 그것이 다른 교사의 교실까지 흘러갈 수 있어야 한다는 신념이다.

스토어는 게이트가 아니라 채널이고, 검증은 검열이 아니라 안전망이며, 형식은 종속이 아니라 선택이다.

기여 환영. 새 .eduapp을 만들었으면 PR로, 셸이나 SDK 개선이면 이슈로.

---

## 라이선스

| | |
|---|---|
| Shell · SDK · CLI · UI Kit | MIT |
| 동봉 예제 .eduapp들 | MIT (각자) |
| 스토어 백엔드 코드 | 비공개 |
| Ed25519 서명 비밀키, Windows 코드사이닝 인증서 | 비공개 |

발주: 신병철 / [edu-shin.com](https://edu-shin.com) — "공교육의 반격" 생태계
