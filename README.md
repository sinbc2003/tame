# TAME — Teacher's App & Module Emulator

교사용 마이크로앱(`.eduapp`) 통합 실행 플랫폼. MAME가 수많은 아케이드 ROM을 단일 에뮬레이터에서 돌리듯, TAME는 수많은 교사용 도구를 단일 Electron 셸에서 실행한다.

## 모노레포 구조

```
tame-shell/
├── apps/
│   └── shell/                # Electron 데스크톱 앱 (TAME Shell)
├── packages/
│   ├── manifest-schema/      # @tame/manifest — manifest.json zod + JSON Schema
│   ├── sdk/                  # @tame/sdk — window.tame TypeScript 타입
│   ├── ui-kit/               # @tame/ui — 공통 디자인 토큰·컴포넌트
│   └── cli/                  # @tame/cli — init/validate/build/sign/publish
├── examples/
│   └── seat-shuffle/         # Tier 1 샘플 .eduapp
└── docs/
```

## 빠른 시작

```bash
pnpm install
pnpm dev:shell      # Shell 개발 모드
pnpm cli -- init my-app    # 새 .eduapp 스캐폴드
pnpm cli -- validate examples/seat-shuffle
```

## 마일스톤 진행

- [x] **P0** 모노레포·스키마·SDK 타입·CLI 골격
- [ ] **P1** Shell MVP — Tier 1 샌드박스 + 샘플 .eduapp 1개 동작
- [ ] **P2** SDK 구현 + 샘플 3개
- [ ] **P3** 스토어 백엔드 v1
- [ ] **P4** Shell 스토어 통합·자동 업데이트
- [ ] **P5** Tier 2 런타임
- [ ] **P6** 코드사이닝·배포
- [ ] **P7** 개발자 도구 완성
- [ ] **P8** 텔레메트리

자세한 명세는 [개발자 명세서](../TAME_개발자명세서.docx) 참조.

## 라이선스

- Shell + SDK + CLI: MIT
- 스토어 백엔드, 서명 키, 코드사이닝 인증서: 비공개
