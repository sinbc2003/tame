//! .eduapp 설치 파이프라인 — Electron installer.ts와 동일 흐름.
//!
//! 1) ZIP 무결성·크기 한계
//! 2) verify_package (manifest 스키마, entry 존재, 코드 스캔)
//! 3) 디스크에 압축 해제 → registry 등록
//! 4) (선택) trusted source 있으면 SHA-256 + Ed25519 검증

use anyhow::{anyhow, Result};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};

use crate::registry::{now_iso, Registry, RegistryEntry};
use crate::verifier::{verify_package, verify_signature, PackageEntry, TrustedSource};

const MAX_PACKAGE_SIZE: u64 = 50 * 1024 * 1024;
const MAX_UNZIPPED_SIZE: u64 = 200 * 1024 * 1024;
const MAX_FILES: usize = 5000;

#[derive(Debug, Serialize, Deserialize)]
pub struct InstallResult {
    pub ok: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

pub struct Installer {
    user_data_dir: PathBuf,
}

impl Installer {
    pub fn new(user_data_dir: PathBuf) -> Self {
        Self { user_data_dir }
    }

    fn apps_dir(&self) -> PathBuf {
        self.user_data_dir.join("apps")
    }
    fn data_dir(&self, id: &str) -> PathBuf {
        self.user_data_dir.join("data").join(id)
    }

    pub fn install_from_path(
        &self,
        registry: &Registry,
        eduapp_path: &Path,
        trusted: Option<&TrustedSource>,
    ) -> InstallResult {
        match self.install_inner(registry, eduapp_path, trusted) {
            Ok((id, version)) => InstallResult {
                ok: true,
                id: Some(id),
                version: Some(version),
                error: None,
            },
            Err(e) => InstallResult {
                ok: false,
                id: None,
                version: None,
                error: Some(e.to_string()),
            },
        }
    }

    fn install_inner(
        &self,
        registry: &Registry,
        eduapp_path: &Path,
        trusted: Option<&TrustedSource>,
    ) -> Result<(String, String)> {
        let bytes = fs::read(eduapp_path)?;
        if (bytes.len() as u64) > MAX_PACKAGE_SIZE {
            return Err(anyhow!(
                "package exceeds {} bytes ({})",
                MAX_PACKAGE_SIZE,
                bytes.len()
            ));
        }

        // 0) 신뢰 메타가 있으면 진위·무결성 먼저
        if let Some(t) = trusted {
            verify_signature(&bytes, t)?;
        }

        // 1) ZIP 엔트리 읽기
        let entries = read_zip_entries(eduapp_path)?;
        let pkg_entries: Vec<PackageEntry> = entries
            .iter()
            .map(|e| PackageEntry {
                name: e.name.clone(),
                text: e.text.as_deref(),
                size: e.size,
            })
            .collect();

        // 2) 정적 검증
        let res = verify_package(&pkg_entries);
        if !res.ok {
            let err = res
                .issues
                .iter()
                .map(|i| {
                    format!(
                        "[{}] {} {}",
                        i.code,
                        i.path.as_deref().unwrap_or(""),
                        i.message
                    )
                })
                .collect::<Vec<_>>()
                .join("\n");
            return Err(anyhow!(err));
        }
        let manifest = res.manifest.ok_or_else(|| anyhow!("manifest missing"))?;

        // 3) 디스크 압축 해제
        let install_dir = self.apps_dir().join(format!(
            "{}@{}",
            manifest.id, manifest.version
        ));
        if install_dir.exists() {
            fs::remove_dir_all(&install_dir)?;
        }
        extract_zip(eduapp_path, &install_dir)?;

        let data_dir = self.data_dir(&manifest.id);
        fs::create_dir_all(&data_dir)?;

        // 4) icon → dataURL 인라인 (file:// 보안 차단 우회)
        let icon_data_url = read_icon_as_data_url(&install_dir, &manifest.icon).ok();

        registry.upsert(RegistryEntry {
            manifest: manifest.clone(),
            install_dir: install_dir.to_string_lossy().into_owned(),
            data_dir: data_dir.to_string_lossy().into_owned(),
            installed_at: now_iso(),
            last_launched_at: None,
            snapshot_path: None,
            snapshot_at: None,
            icon_data_url,
        })?;

        Ok((manifest.id, manifest.version))
    }

    pub fn uninstall(&self, registry: &Registry, id: &str, keep_data: bool) -> Result<()> {
        if let Some(e) = registry.get(id) {
            let install_dir = PathBuf::from(&e.install_dir);
            if install_dir.exists() {
                fs::remove_dir_all(&install_dir).ok();
            }
            if !keep_data {
                let data_dir = PathBuf::from(&e.data_dir);
                if data_dir.exists() {
                    fs::remove_dir_all(&data_dir).ok();
                }
            }
        }
        registry.remove(id)
    }
}

struct ZipEntryRead {
    name: String,
    text: Option<String>,
    size: u64,
}

fn read_zip_entries(path: &Path) -> Result<Vec<ZipEntryRead>> {
    let file = File::open(path)?;
    let mut zip = zip::ZipArchive::new(file)?;
    if zip.len() > MAX_FILES {
        return Err(anyhow!(
            "zip exceeds {} files (zip bomb defense)",
            MAX_FILES
        ));
    }

    let mut entries = Vec::with_capacity(zip.len());
    let mut total: u64 = 0;
    for i in 0..zip.len() {
        let mut zf = zip.by_index(i)?;
        if zf.is_dir() {
            continue;
        }
        let name = zf.name().to_string();
        if name.contains("..") || name.starts_with('/') || name.starts_with('\\') {
            return Err(anyhow!("unsafe path in zip: {}", name));
        }
        total = total.saturating_add(zf.size());
        if total > MAX_UNZIPPED_SIZE {
            return Err(anyhow!("uncompressed size exceeds limit"));
        }
        let mut buf = Vec::with_capacity(zf.size() as usize);
        zf.read_to_end(&mut buf)?;

        let is_text = name
            .rsplit('.')
            .next()
            .map(|ext| matches!(ext.to_ascii_lowercase().as_str(),
                "json" | "js" | "mjs" | "cjs" | "ts" | "tsx" | "html" | "css" | "md" | "txt" | "csv" | "svg"))
            .unwrap_or(false);

        let text = if is_text {
            String::from_utf8(buf.clone()).ok()
        } else {
            None
        };
        entries.push(ZipEntryRead {
            name,
            text,
            size: zf.size(),
        });
    }
    Ok(entries)
}

fn extract_zip(path: &Path, target_dir: &Path) -> Result<()> {
    fs::create_dir_all(target_dir)?;
    let file = File::open(path)?;
    let mut zip = zip::ZipArchive::new(file)?;
    for i in 0..zip.len() {
        let mut zf = zip.by_index(i)?;
        if zf.is_dir() {
            continue;
        }
        let name = zf.name().to_string();
        if name.contains("..") || name.starts_with('/') || name.starts_with('\\') {
            return Err(anyhow!("unsafe path in zip: {}", name));
        }
        let out = target_dir.join(&name);
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut writer = File::create(&out)?;
        std::io::copy(&mut zf, &mut writer)?;
    }
    Ok(())
}

fn read_icon_as_data_url(install_dir: &Path, icon_rel: &str) -> Result<String> {
    let p = install_dir.join(icon_rel);
    let bytes = fs::read(&p)?;
    let mime = match icon_rel.rsplit('.').next().map(|s| s.to_ascii_lowercase()) {
        Some(s) if s == "png" => "image/png",
        Some(s) if s == "jpg" || s == "jpeg" => "image/jpeg",
        Some(s) if s == "svg" => "image/svg+xml",
        Some(s) if s == "webp" => "image/webp",
        _ => "application/octet-stream",
    };
    Ok(format!("data:{};base64,{}", mime, B64.encode(&bytes)))
}
