//! .eduapp 정적 검증 + Ed25519 서명 검증.
//!
//! Electron verifier.ts와 동일 로직. SHA-256·Ed25519는 ed25519-dalek 사용.

use anyhow::{anyhow, Result};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use ed25519_dalek::{Signature, Verifier as _, VerifyingKey};
use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::manifest::ManifestV1;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct VerificationIssue {
    pub code: String,
    pub message: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize, Clone)]
pub struct VerificationResult {
    pub ok: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub manifest: Option<ManifestV1>,
    #[serde(default)]
    pub issues: Vec<VerificationIssue>,
}

pub struct PackageEntry<'a> {
    pub name: String,
    pub text: Option<&'a str>,
    pub size: u64,
}

static FORBIDDEN: Lazy<Vec<(Regex, &'static str)>> = Lazy::new(|| {
    vec![
        (Regex::new(r"\beval\s*\(").unwrap(), "eval() 사용 금지"),
        (
            Regex::new(r"\bnew\s+Function\s*\(").unwrap(),
            "Function 생성자 사용 금지",
        ),
        (
            Regex::new(r#"require\s*\(\s*['"`]child_process['"`]\s*\)"#).unwrap(),
            "child_process 직접 import 금지",
        ),
        (
            Regex::new(r#"require\s*\(\s*['"`]fs['"`]\s*\)"#).unwrap(),
            "fs 직접 import 금지",
        ),
        (
            Regex::new(r#"from\s+['"`]child_process['"`]"#).unwrap(),
            "child_process 직접 import 금지",
        ),
        (Regex::new(r#"from\s+['"`]fs['"`]"#).unwrap(), "fs 직접 import 금지"),
    ]
});

static CODE_FILE_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?i)\.(js|mjs|cjs|html|tsx?)$").unwrap());

pub fn verify_package(entries: &[PackageEntry]) -> VerificationResult {
    let mut issues = vec![];

    let manifest_entry = entries.iter().find(|e| e.name == "manifest.json");
    let Some(me) = manifest_entry else {
        return VerificationResult {
            ok: false,
            manifest: None,
            issues: vec![VerificationIssue {
                code: "MANIFEST_MISSING".into(),
                message: "manifest.json not found in package root".into(),
                path: None,
            }],
        };
    };
    let Some(text) = me.text else {
        return VerificationResult {
            ok: false,
            manifest: None,
            issues: vec![VerificationIssue {
                code: "MANIFEST_PARSE".into(),
                message: "manifest.json is not text".into(),
                path: None,
            }],
        };
    };

    let manifest = match crate::manifest::parse_and_validate(text) {
        Ok(m) => m,
        Err(e) => {
            return VerificationResult {
                ok: false,
                manifest: None,
                issues: vec![VerificationIssue {
                    code: "MANIFEST_SCHEMA".into(),
                    message: e.to_string(),
                    path: None,
                }],
            };
        }
    };

    let has = |name: &str| entries.iter().any(|e| e.name == name);

    if !has(&manifest.icon) {
        issues.push(VerificationIssue {
            code: "ICON_MISSING".into(),
            message: format!("icon not found: {}", manifest.icon),
            path: None,
        });
    }
    if let Some(main) = &manifest.entry.main {
        if !has(main) {
            issues.push(VerificationIssue {
                code: "ENTRY_MAIN_MISSING".into(),
                message: format!("entry.main not found: {}", main),
                path: None,
            });
        }
    }
    if let Some(logic) = &manifest.entry.logic {
        if !has(logic) {
            issues.push(VerificationIssue {
                code: "ENTRY_LOGIC_MISSING".into(),
                message: format!("entry.logic not found: {}", logic),
                path: None,
            });
        }
    }

    for e in entries {
        let Some(text) = e.text else { continue };
        if !CODE_FILE_RE.is_match(&e.name) {
            continue;
        }
        for (re, reason) in FORBIDDEN.iter() {
            if re.is_match(text) {
                issues.push(VerificationIssue {
                    code: "FORBIDDEN_PATTERN".into(),
                    message: (*reason).into(),
                    path: Some(e.name.clone()),
                });
            }
        }
    }

    VerificationResult {
        ok: issues.is_empty(),
        manifest: Some(manifest),
        issues,
    }
}

pub fn sha256_hex(data: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(data);
    format!("{:x}", h.finalize())
}

pub struct TrustedSource {
    pub sha256: String,
    pub signature_b64: String,
    pub public_key_b64: String,
}

pub fn verify_signature(package_bytes: &[u8], src: &TrustedSource) -> Result<()> {
    let actual = sha256_hex(package_bytes);
    if actual != src.sha256.to_lowercase() {
        return Err(anyhow!(
            "SHA256_MISMATCH: expected {}, got {}",
            src.sha256,
            actual
        ));
    }

    let pub_raw = B64.decode(&src.public_key_b64)?;
    if pub_raw.len() != 32 {
        return Err(anyhow!("Ed25519 raw public key must be 32 bytes"));
    }
    let pub_arr: [u8; 32] = pub_raw.try_into().unwrap();
    let vk = VerifyingKey::from_bytes(&pub_arr)?;

    let sig_raw = B64.decode(&src.signature_b64)?;
    let sig = Signature::from_slice(&sig_raw)?;

    // 서명 대상은 SHA-256 hex의 raw 바이트 (Python sign.py / Node verifier.ts와 동일)
    let msg = hex_decode(&actual)?;
    vk.verify(&msg, &sig)
        .map_err(|e| anyhow!("Ed25519 서명 불일치: {}", e))?;
    Ok(())
}

fn hex_decode(s: &str) -> Result<Vec<u8>> {
    if s.len() % 2 != 0 {
        return Err(anyhow!("hex string length not even"));
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).map_err(|e| anyhow!(e)))
        .collect()
}
