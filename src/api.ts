import { invoke } from "@tauri-apps/api/core";
import type { TestConfig, TestRun } from "./types";

export async function runSpeedTest(config: TestConfig): Promise<TestRun> {
  return invoke<TestRun>("run_speed_test", { config });
}

export async function getHistory(): Promise<TestRun[]> {
  return invoke<TestRun[]>("get_history");
}

export async function clearHistory(): Promise<void> {
  return invoke<void>("clear_history");
}

export async function exportHistory(format: "csv" | "json"): Promise<string> {
  return invoke<string>("export_history", { format });
}
