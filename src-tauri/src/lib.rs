mod commands;
mod history;
mod network;

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::run_speed_test,
            commands::get_history,
            commands::clear_history,
            commands::export_history
        ])
        .run(tauri::generate_context!())
        .expect("failed to run NetStatus");
}
