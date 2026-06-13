use crate::network::TestRun;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub fn read_history(app: &AppHandle) -> Result<Vec<TestRun>, Box<dyn std::error::Error>> {
    let path = history_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }

    let raw = fs::read_to_string(path)?;
    let runs = serde_json::from_str::<Vec<TestRun>>(&raw)?;
    Ok(runs)
}

pub fn write_history(app: &AppHandle, runs: &[TestRun]) -> Result<(), Box<dyn std::error::Error>> {
    let path = history_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }

    let raw = serde_json::to_string_pretty(runs)?;
    fs::write(path, raw)?;
    Ok(())
}

pub fn append_history(app: &AppHandle, run: &TestRun) -> Result<(), Box<dyn std::error::Error>> {
    let mut runs = read_history(app)?;
    runs.insert(0, run.clone());
    runs.truncate(500);
    write_history(app, &runs)
}

pub fn export_history(app: &AppHandle, format: &str) -> Result<String, Box<dyn std::error::Error>> {
    let runs = read_history(app)?;
    let export_dir = app_dir(app)?;
    fs::create_dir_all(&export_dir)?;

    match format {
        "csv" => {
            let path = export_dir.join("netstatus-history.csv");
            fs::write(&path, to_csv(&runs))?;
            Ok(path.to_string_lossy().to_string())
        }
        _ => {
            let path = export_dir.join("netstatus-history.json");
            fs::write(&path, serde_json::to_string_pretty(&runs)?)?;
            Ok(path.to_string_lossy().to_string())
        }
    }
}

fn history_path(app: &AppHandle) -> Result<PathBuf, Box<dyn std::error::Error>> {
    Ok(app_dir(app)?.join("history.json"))
}

fn app_dir(app: &AppHandle) -> Result<PathBuf, Box<dyn std::error::Error>> {
    Ok(app.path().app_data_dir()?)
}

fn to_csv(runs: &[TestRun]) -> String {
    let mut csv = String::from(
        "id,timestamp,score,label,page_latency_ms,download_mbps,relay_latency_ms,relay_mbps,status\n",
    );

    for run in runs {
        csv.push_str(&format!(
            "{},{},{},{},{},{},{},{},{}\n",
            escape_csv(&run.id),
            escape_csv(&run.timestamp),
            run.score,
            escape_csv(&run.label),
            run.page_latency_ms
                .map(|value| format!("{value:.1}"))
                .unwrap_or_default(),
            run.download_mbps
                .map(|value| format!("{value:.2}"))
                .unwrap_or_default(),
            run.relay_latency_ms
                .map(|value| format!("{value:.1}"))
                .unwrap_or_default(),
            run.relay_mbps
                .map(|value| format!("{value:.2}"))
                .unwrap_or_default(),
            escape_csv(&run.status),
        ));
    }

    csv
}

fn escape_csv(value: &str) -> String {
    if value.contains(',') || value.contains('"') || value.contains('\n') {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}
