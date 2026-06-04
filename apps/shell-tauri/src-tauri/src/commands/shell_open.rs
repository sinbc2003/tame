//! 셸 동작 — 데이터 폴더 열기 등.

use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn open_data_dir(app: AppHandle, id: String) -> Result<(), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("data")
        .join(&id);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    open::that_detached(&dir).map_err(|e| e.to_string())
}
