//! SDK commands — Tier 1 webview의 window.tame.* 가 invoke하는 백엔드.

use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager};

#[derive(Default, Debug, Serialize, Deserialize)]
struct AppStorage {
    #[serde(default)]
    data: BTreeMap<String, Value>,
}

static STORAGES: OnceLock<Mutex<BTreeMap<String, AppStorage>>> = OnceLock::new();

fn storages() -> &'static Mutex<BTreeMap<String, AppStorage>> {
    STORAGES.get_or_init(|| Mutex::new(BTreeMap::new()))
}

fn storage_file(app: &AppHandle, app_id: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("data")
        .join(app_id);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("storage.json"))
}

fn load_storage(app: &AppHandle, app_id: &str) -> Result<AppStorage, String> {
    let p = storage_file(app, app_id)?;
    if !p.exists() {
        return Ok(AppStorage::default());
    }
    let text = fs::read_to_string(&p).map_err(|e| e.to_string())?;
    serde_json::from_str(&text).map_err(|e| e.to_string())
}

fn save_storage(app: &AppHandle, app_id: &str, st: &AppStorage) -> Result<(), String> {
    let p = storage_file(app, app_id)?;
    fs::write(&p, serde_json::to_string_pretty(st).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn sdk_storage_get(
    app: AppHandle,
    app_id: String,
    key: String,
) -> Result<Option<Value>, String> {
    let mut map = storages().lock().unwrap();
    if !map.contains_key(&app_id) {
        map.insert(app_id.clone(), load_storage(&app, &app_id)?);
    }
    Ok(map.get(&app_id).and_then(|s| s.data.get(&key).cloned()))
}

#[tauri::command]
pub fn sdk_storage_set(
    app: AppHandle,
    app_id: String,
    key: String,
    value: Value,
) -> Result<(), String> {
    let mut map = storages().lock().unwrap();
    let st = map.entry(app_id.clone()).or_default();
    st.data.insert(key, value);
    save_storage(&app, &app_id, st)
}

#[tauri::command]
pub fn sdk_storage_remove(
    app: AppHandle,
    app_id: String,
    key: String,
) -> Result<(), String> {
    let mut map = storages().lock().unwrap();
    let st = map.entry(app_id.clone()).or_default();
    st.data.remove(&key);
    save_storage(&app, &app_id, st)
}

#[tauri::command]
pub fn sdk_storage_clear(app: AppHandle, app_id: String) -> Result<(), String> {
    let mut map = storages().lock().unwrap();
    let st = map.entry(app_id.clone()).or_default();
    st.data.clear();
    save_storage(&app, &app_id, st)
}

#[tauri::command]
pub fn sdk_notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn sdk_clipboard_write(app: AppHandle, text: String) -> Result<(), String> {
    use tauri_plugin_clipboard_manager::ClipboardExt;
    app.clipboard().write_text(text).map_err(|e| e.to_string())
}

/// Tier 2 network fetch — Phase 4에서 권한 검사·allowedHosts 화이트리스트 추가.
#[tauri::command]
pub async fn sdk_network_fetch(
    _app: AppHandle,
    _app_id: String,
    _url: String,
    _init: Option<Value>,
) -> Result<Value, String> {
    Err("Tier 2 network:fetch — Phase 4에서 구현".into())
}
