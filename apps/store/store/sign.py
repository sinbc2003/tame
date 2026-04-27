"""Ed25519 서명 — 단일 마스터 키.

- 첫 호출 시 키 생성 (env STORE_SIGNING_KEY 경로).
- 패키지 SHA-256 해시 → Ed25519 서명 → base64. Shell이 공개키로 검증.
- 운영: HSM 또는 Cloud KMS로 교체. 마스터 키 노출 시 모든 앱 재서명 필요.
"""
import base64
from pathlib import Path

from nacl.signing import SigningKey, VerifyKey
from nacl.encoding import RawEncoder

from .config import settings


def _key_path() -> Path:
    return settings.SIGNING_KEY_FILE


def _ensure_key() -> SigningKey:
    p = _key_path()
    if p.exists():
        return SigningKey(p.read_bytes(), encoder=RawEncoder)
    p.parent.mkdir(parents=True, exist_ok=True)
    sk = SigningKey.generate()
    p.write_bytes(sk.encode(encoder=RawEncoder))
    # 공개키도 같은 디렉토리에 저장 (Shell·CI 배포용)
    pub = p.with_suffix(".pub")
    pub.write_bytes(sk.verify_key.encode(encoder=RawEncoder))
    return sk


def sign_sha256(sha256_hex: str) -> str:
    """SHA-256 해시 문자열을 서명. base64로 인코딩된 detached signature 반환."""
    sk = _ensure_key()
    sig = sk.sign(bytes.fromhex(sha256_hex)).signature
    return base64.b64encode(sig).decode("ascii")


def verify(sha256_hex: str, signature_b64: str) -> bool:
    sk = _ensure_key()
    vk: VerifyKey = sk.verify_key
    try:
        vk.verify(bytes.fromhex(sha256_hex), base64.b64decode(signature_b64))
        return True
    except Exception:
        return False


def public_key_b64() -> str:
    sk = _ensure_key()
    return base64.b64encode(sk.verify_key.encode(encoder=RawEncoder)).decode("ascii")
