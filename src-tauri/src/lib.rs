pub mod storage;

use serde_json::Value;
use std::path::PathBuf;

#[tauri::command]
fn save_mpages_project(path: String, project_json: Value) -> Result<String, String> {
    storage::save_project_atomic(&PathBuf::from(&path), &project_json)
        .map(|_| path)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn load_mpages_project(path: String) -> Result<Value, String> {
    storage::load_project_safe(&PathBuf::from(&path)).map_err(|e| e.to_string())
}

#[tauri::command]
fn autosave_mpages_project(
    recovery_dir: String,
    project_id: String,
    project_json: Value,
) -> Result<String, String> {
    storage::write_autosave_snapshot(&PathBuf::from(recovery_dir), &project_id, &project_json)
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            save_mpages_project,
            load_mpages_project,
            autosave_mpages_project
        ])
        .run(tauri::generate_context!())
        .expect("error while running MindPages Tauri application");
}
