//! Library commands — Renderer ↔ Rust IPC.
//!
//! Electron `window.tameShell.library.*` 동등 인터페이스.

use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::installer::{InstallResult, Installer};
use crate::registry::{Registry, RegistryEntry};

static STATE: OnceLock<LibraryState> = OnceLock::new();

struct LibraryState {
    registry: Registry,
    installer: Installer,
}

fn get_or_init(app: &AppHandle) -> Result<&'static LibraryState, String> {
    if let Some(s) = STATE.get() {
        return Ok(s);
    }
    let user_data_dir: PathBuf = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    let registry = Registry::load(&user_data_dir).map_err(|e| e.to_string())?;
    let installer = Installer::new(user_data_dir);
    let _ = STATE.set(LibraryState {
        registry,
        installer,
    });
    Ok(STATE.get().unwrap())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SeedResult {
    pub already: bool,
    pub installed: usize,
    pub failed: usize,
    #[serde(default)]
    pub examples_dir: Option<String>,
}

#[tauri::command]
pub fn list_apps(app: AppHandle) -> Result<Vec<RegistryEntry>, String> {
    let s = get_or_init(&app)?;
    Ok(s.registry.list())
}

#[tauri::command]
pub fn install_from_path(app: AppHandle, path: String) -> Result<InstallResult, String> {
    let s = get_or_init(&app)?;
    let p = PathBuf::from(&path);
    Ok(s.installer.install_from_path(&s.registry, &p, None))
}

#[tauri::command]
pub fn uninstall(app: AppHandle, id: String, keep_data: Option<bool>) -> Result<(), String> {
    let s = get_or_init(&app)?;
    s.installer
        .uninstall(&s.registry, &id, keep_data.unwrap_or(true))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn launch(app: AppHandle, id: String) -> Result<(), String> {
    let s = get_or_init(&app)?;
    let entry = s
        .registry
        .get(&id)
        .ok_or_else(|| format!("앱 없음: {}", id))?;
    crate::runtime::tier1::launch_tier1(&app, &entry).map_err(|e| e.to_string())?;
    s.registry.touch_launch(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pick_eduapp(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;

    let (tx, rx) = tokio::sync::oneshot::channel::<Option<String>>();
    app.dialog()
        .file()
        .add_filter(".eduapp", &["eduapp"])
        .pick_file(move |path| {
            let result = path.and_then(|p| p.into_path().ok().map(|p| p.to_string_lossy().into_owned()));
            let _ = tx.send(result);
        });

    rx.await.map_err(|e| e.to_string())
}

#[tauri::command]
pub fn seed_examples_if_empty(app: AppHandle) -> Result<SeedResult, String> {
    let s = get_or_init(&app)?;
    if !s.registry.is_empty() {
        return Ok(SeedResult {
            already: true,
            installed: 0,
            failed: 0,
            examples_dir: None,
        });
    }

    let candidates = examples_candidate_dirs(&app);
    let Some(dir) = candidates.into_iter().find(|p| p.exists()) else {
        return Ok(SeedResult {
            already: false,
            installed: 0,
            failed: 0,
            examples_dir: None,
        });
    };

    let mut installed = 0usize;
    let mut failed = 0usize;
    let read = match fs::read_dir(&dir) {
        Ok(r) => r,
        Err(e) => return Err(e.to_string()),
    };
    for ent in read.flatten() {
        let p = ent.path();
        if p.extension().and_then(|s| s.to_str()) != Some("eduapp") {
            continue;
        }
        let r = s.installer.install_from_path(&s.registry, &p, None);
        if r.ok {
            installed += 1;
        } else {
            failed += 1;
        }
    }
    Ok(SeedResult {
        already: false,
        installed,
        failed,
        examples_dir: Some(dir.to_string_lossy().into_owned()),
    })
}

fn examples_candidate_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut v = vec![];
    // 개발: 컴파일 시 박힌 src-tauri 절대경로 기준 → tame-shell/examples
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    v.push(manifest_dir.join("../../../examples"));
    // 개발 fallback: cwd 기반
    if let Ok(cwd) = std::env::current_dir() {
        v.push(cwd.join("../../examples"));
        v.push(cwd.join("../../../examples"));
        v.push(cwd.join("examples"));
    }
    // 운영: 리소스 디렉토리 (tauri.conf.json bundle.resources에 등록 시)
    if let Ok(res) = app.path().resource_dir() {
        v.push(res.join("examples"));
    }
    v
}
