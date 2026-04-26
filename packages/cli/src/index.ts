import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { validateCommand } from "./commands/validate.js";
import { buildCommand } from "./commands/build.js";

export async function run(argv: string[]): Promise<void> {
  const program = new Command();
  program.name("tame").description("TAME .eduapp developer CLI").version("0.1.0");

  program
    .command("init <name>")
    .description("샘플 .eduapp 스캐폴드 생성 (Tier 1/2 템플릿 선택)")
    .option("-t, --tier <tier>", "tier (1 or 2)", "1")
    .option("-d, --dir <dir>", "출력 디렉토리", ".")
    .action(initCommand);

  program
    .command("validate [path]")
    .description("manifest 스키마 + 정적 코드 스캔을 로컬 실행")
    .action(validateCommand);

  program
    .command("build [path]")
    .description(".eduapp ZIP 패키징 (서명 미포함)")
    .option("-o, --out <file>", "출력 .eduapp 경로")
    .action(buildCommand);

  program
    .command("sign [path]")
    .description("로컬 키로 서명 (개발자 모드 테스트용)")
    .option("-k, --key <pem>", "Ed25519 비밀키 PEM")
    .action(() => {
      console.error("sign: P5에서 구현 예정");
      process.exit(1);
    });

  program
    .command("publish [path]")
    .description("에듀신 스토어 등록 (개발자 토큰 필요)")
    .action(() => {
      console.error("publish: P3 스토어 백엔드 후 구현");
      process.exit(1);
    });

  await program.parseAsync(argv);
}
