//! TAME Shell — Tauri 2 진입점.
//!
//! Phase 1: 셸 윈도우 띄우기 + ping 커맨드만. 점진적으로 마이그레이션:
//!   Phase 2 — registry / installer / verifier
//!   Phase 3 — Tier 1 runtime + SDK commands
//!   Phase 4 — Tier 2 + student-server + tunnel + updater
//!   Phase 5 — 단일 .exe 빌드 + 64개 .eduapp 검증

mod registry;
mod manifest;
mod verifier;
mod installer;
mod runtime;
mod commands;

#[tauri::command]
fn ping() -> &'static str {
    "tame-shell-tauri@0.1.0"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            ping,
            commands::library::list_apps,
            commands::library::install_from_path,
            commands::library::uninstall,
            commands::library::seed_examples_if_empty,
            commands::library::pick_eduapp,
            commands::library::launch,
            commands::settings::settings_get,
            commands::settings::settings_update,
            commands::consent::consent_has,
            commands::consent::consent_grant,
            commands::consent::consent_revoke,
            commands::sdk::sdk_storage_get,
            commands::sdk::sdk_storage_set,
            commands::sdk::sdk_storage_remove,
            commands::sdk::sdk_storage_clear,
            commands::sdk::sdk_notify,
            commands::sdk::sdk_clipboard_write,
            commands::sdk::sdk_network_fetch,
            commands::shell_open::open_data_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
