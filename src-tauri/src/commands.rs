use crate::history;
use crate::network::{self, TestConfig, TestRun};
use tauri::AppHandle;

#[tauri::command]
pub async fn run_speed_test(app: AppHandle, config: Option<TestConfig>) -> Result<TestRun, String> {
    let run = network::run_speed_test(config.unwrap_or_default())
        .await
        .map_err(|error| error.to_string())?;
    history::append_history(&app, &run).map_err(|error| error.to_string())?;
    Ok(run)
}

#[tauri::command]
pub fn get_history(app: AppHandle) -> Result<Vec<TestRun>, String> {
    history::read_history(&app).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn clear_history(app: AppHandle) -> Result<(), String> {
    history::write_history(&app, &[]).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn export_history(app: AppHandle, format: String) -> Result<String, String> {
    history::export_history(&app, &format).map_err(|error| error.to_string())
}
