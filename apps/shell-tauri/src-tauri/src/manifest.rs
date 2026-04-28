//! .eduapp manifest v1 — Python store/validate.py와 동일 스키마.
//!
//! TS @tame/manifest의 zod 정의를 Rust로 1:1 마이그레이션.

use anyhow::{anyhow, Result};
use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

static REVERSE_DNS_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$").unwrap());
static SEMVER_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$").unwrap());

pub const SUPPORTED_CATEGORIES: &[&str] = &[
    "classroom",
    "instruction",
    "assessment",
    "document",
    "data",
    "communication",
    "subject",
    "utility",
];

pub const SUPPORTED_PERMISSIONS: &[&str] = &[
    "fs:read:user-pick",
    "fs:write:user-pick",
    "fs:read:app-data",
    "network:fetch",
    "shell:exec",
    "clipboard:write",
    "clipboard:read",
    "notifications",
    "printer",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Author {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Entry {
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub main: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub logic: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Curriculum {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grade: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit: Option<String>,
    #[serde(default, alias = "majorUnit", skip_serializing_if = "Option::is_none")]
    pub major_unit: Option<String>,
    #[serde(default, alias = "subUnit", alias = "minorUnit", skip_serializing_if = "Option::is_none")]
    pub minor_unit: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManifestV1 {
    pub manifest_version: u8,
    pub id: String,
    pub version: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub short_description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    pub icon: String,
    pub tier: u8,
    pub category: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub audience: Option<String>,
    pub author: Author,
    pub entry: Entry,
    #[serde(default)]
    pub permissions: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub allowed_hosts: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub requires: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub curriculum: Option<Curriculum>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub min_width: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub min_height: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preferred_window: Option<String>,
    /// 명세서에 정의되지 않은 추가 필드 보존 (UI mode=auto 등)
    #[serde(flatten)]
    pub extra: serde_json::Map<String, serde_json::Value>,
}

pub fn parse_and_validate(json_text: &str) -> Result<ManifestV1> {
    let m: ManifestV1 = serde_json::from_str(json_text)?;
    validate(&m)?;
    Ok(m)
}

pub fn validate(m: &ManifestV1) -> Result<()> {
    if m.manifest_version != 1 {
        return Err(anyhow!("manifestVersion != 1"));
    }
    if !REVERSE_DNS_RE.is_match(&m.id) {
        return Err(anyhow!("id 정규식 불일치: {}", m.id));
    }
    if !SEMVER_RE.is_match(&m.version) {
        return Err(anyhow!("version 정규식 불일치: {}", m.version));
    }
    if m.name.is_empty() {
        return Err(anyhow!("name 누락"));
    }
    if m.author.name.is_empty() {
        return Err(anyhow!("author.name 누락"));
    }
    if m.tier != 1 && m.tier != 2 {
        return Err(anyhow!("tier 잘못됨: {}", m.tier));
    }
    if !SUPPORTED_CATEGORIES.contains(&m.category.as_str()) {
        return Err(anyhow!("category 잘못됨: {}", m.category));
    }

    let allowed: HashSet<&str> = SUPPORTED_PERMISSIONS.iter().copied().collect();
    for p in &m.permissions {
        if !allowed.contains(p.as_str()) {
            return Err(anyhow!("permission 미지원: {}", p));
        }
    }
    if m.tier == 1 && !m.permissions.is_empty() {
        return Err(anyhow!("Tier 1은 permission 비어 있어야 함"));
    }
    if m.permissions.iter().any(|p| p == "network:fetch") && m.allowed_hosts.is_empty() {
        return Err(anyhow!("network:fetch 권한 시 allowedHosts 필수"));
    }
    Ok(())
}

pub fn semver_gt(a: &str, b: &str) -> bool {
    fn parse(s: &str) -> Vec<u32> {
        let core = s.splitn(2, '-').next().unwrap_or(s);
        core.split('.').filter_map(|x| x.parse().ok()).collect()
    }
    parse(a) > parse(b)
}
