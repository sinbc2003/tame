//! Consent store — 권한 동의 영속화 (consent.json).

use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, Default, Serialize, Deserialize)]
struct ConsentState {
    grants: BTreeMap<String, String>, // key → ISO timestamp
}

static STATE: OnceLock<Mutex<(PathBuf, ConsentState)>> = OnceLock::new();

fn ensure(app: &AppHandle) -> Result<&'static Mutex<(PathBuf, ConsentState)>, String> {
    if let Some(s) = STATE.get() {
        return Ok(s);
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join("consent.json");
    let st: ConsentState = if file.exists() {
        fs::read_to_string(&file)
            .ok()
            .and_then(|t| serde_json::from_str(&t).ok())
            .unwrap_or_default()
    } else {
        ConsentState::default()
    };
    let _ = STATE.set(Mutex::new((file, st)));
    Ok(STATE.get().unwrap())
}

fn save_locked(file: &PathBuf, st: &ConsentState) -> Result<(), String> {
    fs::write(file, serde_json::to_string_pretty(st).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn consent_has(app: AppHandle, key: String) -> Result<bool, String> {
    let m = ensure(&app)?;
    Ok(m.lock().unwrap().1.grants.contains_key(&key))
}

#[tauri::command]
pub fn consent_grant(app: AppHandle, key: String) -> Result<(), String> {
    let m = ensure(&app)?;
    let mut st = m.lock().unwrap();
    st.1.grants.insert(key, crate::registry::now_iso());
    save_locked(&st.0, &st.1)
}

#[tauri::command]
pub fn consent_revoke(app: AppHandle, key: String) -> Result<(), String> {
    let m = ensure(&app)?;
    let mut st = m.lock().unwrap();
    st.1.grants.remove(&key);
    save_locked(&st.0, &st.1)
}
