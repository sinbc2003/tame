# P6 — 코드 사이닝 가이드

TAME 정식 배포 시 Windows·macOS 양쪽 모두 코드 사이닝 + 공증이 필요하다. 미서명 빌드는 SmartScreen / Gatekeeper에서 경고 → 교사 입장에서 "악성 같다"는 인상을 주므로 사용자 채택률을 망친다.

이 문서는 인증서 확보·서명 흐름·CI 통합을 정리.

## 현재 상태

| 항목 | 상태 |
|---|---|
| Windows 미서명 빌드 | ✅ `electron-builder --dir` (release/win-unpacked/TAME.exe) |
| Windows 코드 사이닝 | ❌ 인증서 미확보 |
| macOS 미서명 빌드 | ✅ `--mac` 추가 시 |
| macOS 공증(notarization) | ❌ Apple Developer 계정 미확보 |

## Windows EV 코드 사이닝 (권장)

### 인증서 종류

| 종류 | 비용 (연) | SmartScreen 평판 | 발급 절차 |
|---|---|---|---|
| **EV (Extended Validation)** | 약 60-90만원 | 즉시 신뢰 (배포 0회 만에) | 사업자등록증 등 + 하드웨어 토큰 |
| **OV (Organization Validation)** | 약 30-50만원 | 누적 다운로드 N회 후 신뢰 (수개월) | 사업자등록증 |
| 개인 인증서 | 약 20-40만원 | EV/OV보다 약함 | 신원 확인 |

**TAME는 EV 권장** — 첫 배포부터 SmartScreen 경고 없음. 교사 사용자 보호.

### 한국 발급사
- Sectigo (구 Comodo) 한국 파트너 (가비아, 코오롱베니트 등)
- DigiCert 한국 파트너
- GlobalSign 한국 (HanGil, 한국전자인증 등)

신병철 / edu-shin.com 명의로 발급. 사업자 등록 시 비용 처리 가능.

### 서명 흐름 (electron-builder)

EV 인증서는 하드웨어 토큰 (USB) 형태로 받는다. signtool이 토큰을 통해 서명.

```bash
# 1. 환경 변수 (인증서 토큰 정보)
export CSC_LINK=                      # EV는 토큰이라 비움
export CSC_KEY_PASSWORD=
export WIN_CSC_LINK=                  # 위와 동일
export WIN_CSC_KEY_PASSWORD=

# 2. signtool 직접 호출 또는 electron-builder 자동 호출
pnpm --filter @tame/shell exec electron-builder --win --x64
```

`apps/shell/package.json`의 build.win.signtoolOptions를 EV 모드로 설정 (현재 false → 발급 후 다음과 같이 변경):

```json
"win": {
  "target": [{ "target": "nsis", "arch": ["x64"] }],
  "publisherName": "신병철 (edu-shin.com)",
  "verifyUpdateCodeSignature": true,
  "signtoolOptions": {
    "signingHashAlgorithms": ["sha256"],
    "rfc3161TimeStampServer": "http://timestamp.digicert.com"
  }
}
```

OV/개인 인증서 (PFX 파일) 사용 시:
```json
"win": {
  "target": [{ "target": "nsis", "arch": ["x64"] }]
}
```
환경 변수 `CSC_LINK`에 PFX 경로, `CSC_KEY_PASSWORD`에 비밀번호.

## macOS 공증 (notarization)

### 필요 조건
- Apple Developer Program 가입 (연 $99 = 약 13만원)
- Apple ID + App-specific password
- Team ID

### 환경 변수
```bash
export APPLE_ID=byeongchul@edu-shin.com
export APPLE_APP_SPECIFIC_PASSWORD=xxxx-xxxx-xxxx-xxxx
export APPLE_TEAM_ID=ABCD123456
export CSC_LINK=path/to/cert.p12
export CSC_KEY_PASSWORD=...
```

### 빌드 (electron-builder가 notarytool 자동 호출)
```bash
pnpm --filter @tame/shell exec electron-builder --mac
```

`package.json`:
```json
"mac": {
  "target": "dmg",
  "category": "public.app-category.education",
  "hardenedRuntime": true,
  "gatekeeperAssess": false,
  "entitlements": "build/entitlements.mac.plist",
  "entitlementsInherit": "build/entitlements.mac.plist"
}
```

`build/entitlements.mac.plist` 예시:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.cs.allow-jit</key>
  <true/>
  <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
  <true/>
</dict>
</plist>
```

## CI 통합 (GitHub Actions)

서명은 시크릿 환경 변수로 주입. EV 토큰은 CI 자동화 어려움 (하드웨어 필요) → 별도 빌드 머신 또는 EV 클라우드 서비스 (DigiCert KeyLocker 등) 사용.

OV/개인 인증서 (PFX)는 base64로 GitHub Secrets에 저장:

```yaml
# .github/workflows/release.yml (별도 워크플로우)
- name: Decode certificate
  run: |
    echo "$WIN_CSC_BASE64" | base64 -d > cert.pfx
  env:
    WIN_CSC_BASE64: ${{ secrets.WIN_CSC_BASE64 }}

- name: Build signed Windows
  run: pnpm --filter @tame/shell exec electron-builder --win --x64
  env:
    CSC_LINK: cert.pfx
    CSC_KEY_PASSWORD: ${{ secrets.WIN_CSC_KEY_PASSWORD }}
```

macOS notarization:
```yaml
- name: Build signed macOS
  run: pnpm --filter @tame/shell exec electron-builder --mac
  env:
    APPLE_ID: ${{ secrets.APPLE_ID }}
    APPLE_APP_SPECIFIC_PASSWORD: ${{ secrets.APPLE_APP_SPECIFIC_PASSWORD }}
    APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
    CSC_LINK: ${{ secrets.MAC_CSC_BASE64 }}
    CSC_KEY_PASSWORD: ${{ secrets.MAC_CSC_KEY_PASSWORD }}
```

## auto-update 서명 검증

`electron-updater`는 자동으로 서명을 검증한다 (Windows: signtool, macOS: codesign). publisherName이 일치해야 업데이트 적용.

`apps/shell/package.json`에 `verifyUpdateCodeSignature: true` 설정 → 서명 안 된 업데이트 거부. 보안 향상.

## 현재 결정

- **v0.x (개발 단계)**: 미서명 빌드 그대로. 사용자에게 SmartScreen 경고 안내.
- **v1.0 (정식 배포)**: EV 인증서 발급 후 자동 서명 워크플로우 활성화.
- 인증서 비용·발급 절차는 신병철 직접 관리 (사업자등록증 + 토큰 보관).

## 참고 링크

- [electron-builder 코드 사이닝 문서](https://www.electron.build/code-signing.html)
- [Microsoft signtool 가이드](https://learn.microsoft.com/en-us/windows/win32/seccrypto/signtool)
- [Apple notarization](https://developer.apple.com/documentation/security/customizing_the_notarization_workflow)
