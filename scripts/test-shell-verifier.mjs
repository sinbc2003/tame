#!/usr/bin/env node
/**
 * Shell verifier (Ed25519 + SHA-256) 검증 — Python 스토어 생성 vector와 round-trip.
 *
 * 흐름:
 *   1) Python 스토어 sign.py에 examples/polynomial-divide.eduapp의 sha256 서명을 생성하게 함
 *   2) Node 내장 crypto로 raw 32B 공개키 → SPKI DER로 wrap → verify
 *   3) verifier.ts와 동일 알고리즘 (외부 lib 없음)
 */
import { createHash, createPublicKey, verify as cryptoVerify } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { tmpdir } from "node:os";

const ROOT = resolve(import.meta.dirname, "..");
const PKG = resolve(ROOT, "examples/polynomial-divide.eduapp");

// ── 1. 패키지 SHA-256 계산 ─────────────────────
const bytes = readFileSync(PKG);
const sha = createHash("sha256").update(bytes).digest("hex");
console.log("패키지 SHA-256 :", sha);

// ── 2. Python sign.py로 vector 생성 ────────────
const tmp = mkdtempSync(resolve(tmpdir(), "tame-verify-"));
const pyScript = resolve(tmp, "gen.py");
const storePath = resolve(ROOT, "apps/store").replace(/\\/g, "/");
const keyPath = resolve(ROOT, "scripts/.shell-test.key").replace(/\\/g, "/");
writeFileSync(pyScript, `
import os, sys, json
sys.path.insert(0, r"${storePath}")
os.environ["STORE_SIGNING_KEY"] = r"${keyPath}"
from store.sign import sign_sha256, public_key_b64
print(json.dumps({"sig": sign_sha256("${sha}"), "pub": public_key_b64()}))
`.trim());

const out = execSync(`python "${pyScript}"`, { encoding: "utf8" });
const { sig, pub } = JSON.parse(out.trim());
console.log("서명 (b64)     :", sig.slice(0, 32) + "...");
console.log("공개키 (b64)   :", pub);

// ── 3. verifier.ts와 동일한 Ed25519 verify ────
const ED25519_SPKI_PREFIX = Buffer.from([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70,
  0x03, 0x21, 0x00,
]);

function ed25519PublicFromRaw(raw32) {
  if (raw32.length !== 32) throw new Error(`raw key must be 32B, got ${raw32.length}`);
  return createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, raw32]),
    format: "der",
    type: "spki",
  });
}

const pubKey = ed25519PublicFromRaw(Buffer.from(pub, "base64"));
const signature = Buffer.from(sig, "base64");
const message = Buffer.from(sha, "hex");
const valid = cryptoVerify(null, message, pubKey, signature);
console.log("Ed25519 verify :", valid ? "PASS" : "FAIL");

// ── 4. 변조 검사: SHA 1바이트 변경 → 실패 확인 ─
const tamperedSha = sha.slice(0, -1) + (sha.endsWith("0") ? "1" : "0");
const tamperedMsg = Buffer.from(tamperedSha, "hex");
const validTampered = cryptoVerify(null, tamperedMsg, pubKey, signature);
console.log("변조 거부      :", validTampered ? "FAIL (변조 통과됨!)" : "PASS");

// ── 5. 잘못된 서명 → 실패 확인 ─────────────────
const badSig = Buffer.from(signature);
badSig[0] ^= 0xff;
const validBad = cryptoVerify(null, message, pubKey, badSig);
console.log("잘못된 서명 거부 :", validBad ? "FAIL" : "PASS");

if (!valid || validTampered || validBad) {
  console.error("\n검증 실패!");
  process.exit(1);
}
console.log("\n전체 검증 통과 — Shell verifier ↔ Store sign.py round-trip 성공");
