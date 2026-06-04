//! Settings command — 단일 settings.json (Electron SettingsStore와 동일 포맷).

use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    #[serde(default = "default_library_sort")]
    pub library_sort: String,
    #[serde(default)]
    pub telemetry_opt_in: bool,
    #[serde(default = "default_dev_mode")]
    pub dev_mode: bool,
    #[serde(default)]
    pub student_port: Option<u16>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            library_sort: default_library_sort(),
            telemetry_opt_in: false,
            dev_mode: default_dev_mode(),
            student_port: None,
        }
    }
}

fn default_library_sort() -> String {
    "recent".into()
}
fn default_dev_mode() -> bool {
    cfg!(debug_assertions)
}

static STATE: OnceLock<Mutex<(PathBuf, Settings)>> = OnceLock::new();

fn ensure(app: &AppHandle) -> Result<&'static Mutex<(PathBuf, Settings)>, String> {
    if let Some(s) = STATE.get() {
        return Ok(s);
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join("settings.json");
    let st = if file.exists() {
        fs::read_to_string(&file)
            .ok()
            .and_then(|t| serde_json::from_str(&t).ok())
            .unwrap_or_default()
    } else {
        Settings::default()
    };
    let _ = STATE.set(Mutex::new((file, st)));
    Ok(STATE.get().unwrap())
}

fn save_locked(file: &PathBuf, st: &Settings) -> Result<(), String> {
    let text = serde_json::to_string_pretty(st).map_err(|e| e.to_string())?;
    fs::write(file, text).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn settings_get(app: AppHandle) -> Result<Settings, String> {
    let m = ensure(&app)?;
    let st = m.lock().unwrap();
    Ok(st.1.clone())
}

#[tauri::command]
pub fn settings_update(app: AppHandle, patch: serde_json::Value) -> Result<Settings, String> {
    let m = ensure(&app)?;
    let mut st = m.lock().unwrap();
    let mut current = serde_json::to_value(&st.1).map_err(|e| e.to_string())?;
    if let (Some(c), Some(p)) = (current.as_object_mut(), patch.as_object()) {
        for (k, v) in p {
            c.insert(k.clone(), v.clone());
        }
    }
    let next: Settings = serde_json::from_value(current).map_err(|e| e.to_string())?;
    st.1 = next.clone();
    save_locked(&st.0, &st.1)?;
    Ok(next)
}
