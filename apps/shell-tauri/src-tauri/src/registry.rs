//! 설치된 .eduapp 인덱스 — registry.json 호환 (Electron Shell과 동일 포맷).

use anyhow::Result;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use crate::manifest::ManifestV1;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistryEntry {
    pub manifest: ManifestV1,
    #[serde(rename = "installDir")]
    pub install_dir: String,
    #[serde(rename = "dataDir")]
    pub data_dir: String,
    #[serde(rename = "installedAt")]
    pub installed_at: String,
    #[serde(default, rename = "lastLaunchedAt", skip_serializing_if = "Option::is_none")]
    pub last_launched_at: Option<String>,
    #[serde(default, rename = "snapshotPath", skip_serializing_if = "Option::is_none")]
    pub snapshot_path: Option<String>,
    #[serde(default, rename = "snapshotAt", skip_serializing_if = "Option::is_none")]
    pub snapshot_at: Option<String>,
    /// Phase 2-α: file:// 보안 차단 우회용 — install 시 icon.png를 읽어 dataURL로 인라인.
    #[serde(default, rename = "iconDataUrl", skip_serializing_if = "Option::is_none")]
    pub icon_data_url: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct RegistryState {
    pub version: u8,
    #[serde(default)]
    pub apps: BTreeMap<String, RegistryEntry>,
}

pub struct Registry {
    file: PathBuf,
    state: Mutex<RegistryState>,
}

impl Registry {
    pub fn load(user_data_dir: &PathBuf) -> Result<Self> {
        fs::create_dir_all(user_data_dir)?;
        fs::create_dir_all(user_data_dir.join("apps"))?;
        fs::create_dir_all(user_data_dir.join("data"))?;
        fs::create_dir_all(user_data_dir.join("logs"))?;

        let file = user_data_dir.join("registry.json");
        let state: RegistryState = if file.exists() {
            match fs::read_to_string(&file) {
                Ok(text) => serde_json::from_str(&text).unwrap_or_else(|_| RegistryState {
                    version: 1,
                    apps: BTreeMap::new(),
                }),
                Err(_) => RegistryState {
                    version: 1,
                    apps: BTreeMap::new(),
                },
            }
        } else {
            RegistryState {
                version: 1,
                apps: BTreeMap::new(),
            }
        };

        Ok(Self {
            file,
            state: Mutex::new(state),
        })
    }

    fn save(&self) -> Result<()> {
        let st = self.state.lock().unwrap();
        let text = serde_json::to_string_pretty(&*st)?;
        fs::write(&self.file, text)?;
        Ok(())
    }

    pub fn list(&self) -> Vec<RegistryEntry> {
        let st = self.state.lock().unwrap();
        let mut v: Vec<RegistryEntry> = st.apps.values().cloned().collect();
        v.sort_by(|a, b| {
            let at = a.last_launched_at.as_deref().unwrap_or(&a.installed_at);
            let bt = b.last_launched_at.as_deref().unwrap_or(&b.installed_at);
            bt.cmp(at)
        });
        v
    }

    pub fn get(&self, id: &str) -> Option<RegistryEntry> {
        self.state.lock().unwrap().apps.get(id).cloned()
    }

    pub fn upsert(&self, entry: RegistryEntry) -> Result<()> {
        {
            let mut st = self.state.lock().unwrap();
            st.version = 1;
            st.apps.insert(entry.manifest.id.clone(), entry);
        }
        self.save()
    }

    pub fn touch_launch(&self, id: &str) -> Result<()> {
        {
            let mut st = self.state.lock().unwrap();
            if let Some(e) = st.apps.get_mut(id) {
                e.last_launched_at = Some(now_iso());
            }
        }
        self.save()
    }

    pub fn remove(&self, id: &str) -> Result<()> {
        {
            let mut st = self.state.lock().unwrap();
            st.apps.remove(id);
        }
        self.save()
    }

    pub fn is_empty(&self) -> bool {
        self.state.lock().unwrap().apps.is_empty()
    }
}

pub fn now_iso() -> String {
    let now: DateTime<Utc> = Utc::now();
    now.to_rfc3339()
}
