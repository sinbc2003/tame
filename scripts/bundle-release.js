#!/usr/bin/env node
/* eslint-disable */
/**
 * TAME 릴리스 번들 스크립트
 *
 * 1. Shell 빌드 (vite + tsc + copy-static + electron-builder --dir)
 * 2. 모든 examples/* .eduapp 빌드
 * 3. release/TAME-<ver>-bundle/ 디렉토리에 묶기
 *    ├── TAME/             (셸, win-unpacked 그대로)
 *    │   └── TAME.exe
 *    ├── eduapps/          (52개 .eduapp)
 *    │   ├── seat-shuffle.eduapp
 *    │   └── ...
 *    ├── 빠른시작.txt
 *    └── 시작하기.bat       (TAME.exe 실행 헬퍼)
 *
 * 결과 zip은 별도 단계 (대용량이라 zip 생략 가능).
 *
 * 사용:  node scripts/bundle-release.js
 */
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const RELEASE = path.join(ROOT, "release");
const SHELL_OUT = path.join(ROOT, "apps/shell/release/win-unpacked");

function run(cmd, opts = {}) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { cwd: ROOT, stdio: "inherit", ...opts });
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function readVersion() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/shell/package.json"), "utf8"));
  return pkg.version;
}

function listEduappTargets() {
  const examples = path.join(ROOT, "examples");
  return fs
    .readdirSync(examples, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(examples, e.name, "manifest.json")))
    .map((e) => e.name);
}

async function main() {
  const ver = readVersion();
  const bundleDir = path.join(RELEASE, `TAME-${ver}-bundle`);
  console.log(`📦 TAME ${ver} 번들 빌드`);
  console.log(`   출력: ${bundleDir}`);

  // 1. Shell 빌드
  console.log("\n[1/4] Shell 빌드");
  run("pnpm --filter @tame/shell exec vite build");
  run("pnpm --filter @tame/shell exec tsc -p tsconfig.electron.json");
  run("node apps/shell/scripts/copy-static.js");
  if (!fs.existsSync(SHELL_OUT)) {
    run("pnpm --filter @tame/shell exec electron-builder --dir");
  }

  // 2. 모든 .eduapp 빌드
  console.log("\n[2/4] 모든 .eduapp 빌드");
  const slugs = listEduappTargets();
  const buildDir = path.join(RELEASE, "eduapps-tmp");
  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(buildDir, { recursive: true });
  let pass = 0;
  let fail = 0;
  for (const slug of slugs) {
    try {
      execSync(
        `node packages/cli/bin/tame.js build examples/${slug} -o "${path.join(buildDir, slug + ".eduapp")}"`,
        { cwd: ROOT, stdio: "pipe" }
      );
      pass++;
    } catch (e) {
      fail++;
      console.error(`  ✗ ${slug}: ${e.message.split("\n")[0]}`);
    }
  }
  console.log(`  → ${pass}/${slugs.length} .eduapp 빌드 성공${fail ? `, ${fail} 실패` : ""}`);

  // 3. 번들 디렉토리 구성
  console.log("\n[3/4] 번들 구성");
  fs.rmSync(bundleDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });

  // 3a. Shell 연결 (junction; 디스크 추가 사용 안 함)
  if (!fs.existsSync(SHELL_OUT)) {
    throw new Error(`Shell 빌드 산출물 없음: ${SHELL_OUT}`);
  }
  const shellLink = path.join(bundleDir, "TAME");
  if (process.platform === "win32") {
    console.log("  ▸ Shell junction (mklink /J) 생성 중…");
    try {
      execSync(`mklink /J "${shellLink}" "${SHELL_OUT}"`, { shell: "cmd.exe", stdio: "pipe" });
    } catch (e) {
      console.warn("  ⚠ junction 실패, 일반 복사로 폴백:", e.message.split("\n")[0]);
      copyDir(SHELL_OUT, shellLink);
    }
  } else {
    console.log("  ▸ Shell 심볼릭 링크 생성 중…");
    fs.symlinkSync(SHELL_OUT, shellLink, "dir");
  }

  // 3b. .eduapp 복사
  console.log("  ▸ .eduapp 복사 중…");
  fs.mkdirSync(path.join(bundleDir, "eduapps"), { recursive: true });
  for (const f of fs.readdirSync(buildDir)) {
    fs.copyFileSync(path.join(buildDir, f), path.join(bundleDir, "eduapps", f));
  }
  fs.rmSync(buildDir, { recursive: true, force: true });

  // 3c. 가이드 텍스트
  const guide = `TAME — Teacher's App & Module Emulator (v${ver})
공교육의 반격 / 신병철 · edu-shin.com

빠른 시작
==========

1. TAME 폴더 안의 TAME.exe를 실행합니다.
   (Windows SmartScreen 경고가 뜨면 "추가 정보" → "실행" 클릭.
    코드 사이닝 인증서 미적용 — v1 정식 배포 시 해소 예정)

2. 셸이 열리면 eduapps 폴더 안의 .eduapp 파일들을
   셸 창에 드래그·드롭하면 즉시 설치됩니다.
   또는 우상단 "+ .eduapp 설치" 버튼 사용.

3. 라이브러리에서 카드를 클릭하거나 Enter 키로 실행.

4. 학생들과 함께 사용하려면:
   - 학생 접속 가능한 .eduapp(audience: students/shared) 선택
   - 우측 패널 "📡 학생 접속 터널 시작" 버튼
   - QR 코드를 학생에게 공유 → 학생들이 폰으로 접속

키보드 단축키 도움말은 셸 우상단 "?" 버튼 또는 ? 키.

수록 .eduapp (52개)
====================
- 학급 운영: 자리배치 셔플러
- 수업 도구: 수업 타이머, 퀵 폴 (학생 응답 수집)
- 데이터: 성적 통계 (무코드 샘플)
- 교과 (수학, 49개):
  중1·2·3 / 공통수학·대수·미적분·확률과 통계·기하 / 수학과 문화

전체 목록은 셸 라이브러리에서 검색·필터로 확인.

주요 단축키
============
/ : 검색
↑↓ : 행 이동
Enter : 실행
? : 도움말

설치 위치 / 데이터 경로
========================
%AppData%/TAME/  (apps, data, snapshots, logs, 설정)

지원 / 문의
============
edu-shin.com
`;
  fs.writeFileSync(path.join(bundleDir, "빠른시작.txt"), guide, "utf8");

  // 3d. .bat 헬퍼
  const bat = `@echo off
chcp 65001 > nul
title TAME 시작
echo.
echo  TAME (Teacher's App ^& Module Emulator)
echo  Public Education's Counterattack
echo.
echo  실행 중...
start "" "%~dp0TAME\\TAME.exe"
exit
`;
  fs.writeFileSync(path.join(bundleDir, "시작하기.bat"), bat, "utf8");

  // 4. 통계
  console.log("\n[4/4] 번들 정보");
  const sizeMB = (function dirSize(p) {
    let s = 0;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) s += dirSize(f);
      else s += fs.statSync(f).size;
    }
    return s;
  })(bundleDir);
  console.log(`  📂 ${bundleDir}`);
  console.log(`  📦 .eduapp 수: ${slugs.length}개`);
  console.log(`  📊 총 크기: ${(sizeMB / 1024 / 1024).toFixed(1)} MB`);
  console.log(`\n✅ 번들 완성 — Windows 사용자에게 폴더째 압축해 배포`);
}

main().catch((e) => {
  console.error("❌ 번들 빌드 실패:", e.message);
  process.exit(1);
});
