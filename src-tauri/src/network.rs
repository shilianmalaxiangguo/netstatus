use chrono::Utc;
use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};
use tokio::time::timeout;
use uuid::Uuid;

const PAGE_TIMEOUT: Duration = Duration::from_secs(5);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(12);
const RELAY_TIMEOUT: Duration = Duration::from_secs(6);
const RELAY_READ_LIMIT: usize = 1_500_000;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TestConfig {
    pub page_urls: Vec<String>,
    pub download_url: String,
    pub relay_urls: Vec<String>,
}

impl Default for TestConfig {
    fn default() -> Self {
        Self {
            page_urls: vec![
                "https://www.baidu.com".to_string(),
                "https://www.qq.com".to_string(),
                "https://www.bing.com".to_string(),
                "https://www.cloudflare.com".to_string(),
            ],
            download_url: "https://speed.cloudflare.com/__down?bytes=5000000".to_string(),
            relay_urls: vec![
                "https://speed.cloudflare.com/__down?bytes=1000000".to_string(),
                "https://www.gstatic.com/generate_204".to_string(),
            ],
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EndpointResult {
    pub name: String,
    pub url: String,
    pub latency_ms: Option<f64>,
    pub throughput_mbps: Option<f64>,
    pub status: String,
    pub error: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TestRun {
    pub id: String,
    pub timestamp: String,
    pub score: u8,
    pub label: String,
    pub status: String,
    pub page_latency_ms: Option<f64>,
    pub download_mbps: Option<f64>,
    pub relay_latency_ms: Option<f64>,
    pub relay_mbps: Option<f64>,
    pub page_results: Vec<EndpointResult>,
    pub download_result: EndpointResult,
    pub relay_results: Vec<EndpointResult>,
}

pub async fn run_speed_test(config: TestConfig) -> Result<TestRun, Box<dyn std::error::Error>> {
    let client = Client::builder()
        .user_agent("NetStatus/0.1")
        .redirect(reqwest::redirect::Policy::limited(5))
        .build()?;

    let page_results = measure_pages(&client, &config.page_urls).await;
    let download_result = measure_download(&client, &config.download_url).await;
    let relay_results = measure_relays(&client, &config.relay_urls).await;

    let page_latency_ms = average(
        page_results
            .iter()
            .filter_map(|result| result.latency_ms)
            .collect::<Vec<f64>>()
            .as_slice(),
    );
    let relay_latency_ms = average(
        relay_results
            .iter()
            .filter_map(|result| result.latency_ms)
            .collect::<Vec<f64>>()
            .as_slice(),
    );
    let relay_mbps = average(
        relay_results
            .iter()
            .filter_map(|result| result.throughput_mbps)
            .collect::<Vec<f64>>()
            .as_slice(),
    );
    let download_mbps = download_result.throughput_mbps;
    let score = calculate_score(page_latency_ms, download_mbps, relay_latency_ms, relay_mbps);
    let label = score_label(score).to_string();
    let status = if score >= 50 { "ok" } else { "degraded" }.to_string();

    Ok(TestRun {
        id: Uuid::new_v4().to_string(),
        timestamp: Utc::now().to_rfc3339(),
        score,
        label,
        status,
        page_latency_ms,
        download_mbps,
        relay_latency_ms,
        relay_mbps,
        page_results,
        download_result,
        relay_results,
    })
}

async fn measure_pages(client: &Client, urls: &[String]) -> Vec<EndpointResult> {
    let mut results = Vec::new();

    for url in urls {
        results.push(measure_latency(client, url, PAGE_TIMEOUT).await);
    }

    results
}

async fn measure_relays(client: &Client, urls: &[String]) -> Vec<EndpointResult> {
    let mut results = Vec::new();

    for url in urls {
        results.push(measure_relay(client, url).await);
    }

    results
}

async fn measure_latency(client: &Client, url: &str, limit: Duration) -> EndpointResult {
    let name = endpoint_name(url);
    let started = Instant::now();
    let request = client.get(url).send();

    match timeout(limit, request).await {
        Ok(Ok(response)) => EndpointResult {
            name,
            url: url.to_string(),
            latency_ms: Some(started.elapsed().as_secs_f64() * 1000.0),
            throughput_mbps: None,
            status: if response.status().is_success() || response.status().is_redirection() {
                "ok".to_string()
            } else {
                "http_error".to_string()
            },
            error: if response.status().is_success() || response.status().is_redirection() {
                None
            } else {
                Some(format!("HTTP {}", response.status()))
            },
        },
        Ok(Err(error)) => failed_endpoint(name, url, error.to_string()),
        Err(_) => failed_endpoint(name, url, "Timed out".to_string()),
    }
}

async fn measure_download(client: &Client, url: &str) -> EndpointResult {
    measure_stream(client, url, DOWNLOAD_TIMEOUT, None).await
}

async fn measure_relay(client: &Client, url: &str) -> EndpointResult {
    let mut result = measure_stream(client, url, RELAY_TIMEOUT, Some(RELAY_READ_LIMIT)).await;
    if result.throughput_mbps == Some(0.0) {
        result.throughput_mbps = None;
    }
    result
}

async fn measure_stream(
    client: &Client,
    url: &str,
    limit: Duration,
    max_bytes: Option<usize>,
) -> EndpointResult {
    let name = endpoint_name(url);
    let started = Instant::now();
    let request = client.get(url).send();

    let response = match timeout(limit, request).await {
        Ok(Ok(response)) => response,
        Ok(Err(error)) => return failed_endpoint(name, url, error.to_string()),
        Err(_) => return failed_endpoint(name, url, "Timed out".to_string()),
    };

    let latency_ms = started.elapsed().as_secs_f64() * 1000.0;
    if !response.status().is_success() && !response.status().is_redirection() {
        return EndpointResult {
            name,
            url: url.to_string(),
            latency_ms: Some(latency_ms),
            throughput_mbps: None,
            status: "http_error".to_string(),
            error: Some(format!("HTTP {}", response.status())),
        };
    }

    let mut stream = response.bytes_stream();
    let mut bytes = 0usize;

    loop {
        let chunk = match timeout(limit, stream.next()).await {
            Ok(Some(Ok(chunk))) => chunk,
            Ok(Some(Err(error))) => return failed_endpoint(name, url, error.to_string()),
            Ok(None) => break,
            Err(_) => break,
        };

        bytes += chunk.len();
        if max_bytes.is_some_and(|max| bytes >= max) {
            break;
        }
        if started.elapsed() >= limit {
            break;
        }
    }

    let elapsed = started.elapsed().as_secs_f64();
    let throughput_mbps = if bytes > 0 && elapsed > 0.0 {
        Some((bytes as f64 * 8.0) / elapsed / 1_000_000.0)
    } else {
        None
    };

    EndpointResult {
        name,
        url: url.to_string(),
        latency_ms: Some(latency_ms),
        throughput_mbps,
        status: "ok".to_string(),
        error: None,
    }
}

fn failed_endpoint(name: String, url: &str, error: String) -> EndpointResult {
    EndpointResult {
        name,
        url: url.to_string(),
        latency_ms: None,
        throughput_mbps: None,
        status: "failed".to_string(),
        error: Some(error),
    }
}

fn average(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        None
    } else {
        Some(values.iter().sum::<f64>() / values.len() as f64)
    }
}

fn calculate_score(
    page_latency_ms: Option<f64>,
    download_mbps: Option<f64>,
    relay_latency_ms: Option<f64>,
    relay_mbps: Option<f64>,
) -> u8 {
    let mut weighted = Vec::new();

    if let Some(latency) = page_latency_ms {
        weighted.push((score_latency(latency), 0.45));
    }
    if let Some(download) = download_mbps {
        weighted.push((score_download(download), 0.35));
    }
    if relay_latency_ms.is_some() || relay_mbps.is_some() {
        let latency_score = relay_latency_ms.map(score_latency).unwrap_or(50.0);
        let speed_score = relay_mbps.map(score_relay_speed).unwrap_or(latency_score);
        weighted.push((((latency_score * 0.7) + (speed_score * 0.3)), 0.20));
    }

    if weighted.is_empty() {
        return 0;
    }

    let total_weight = weighted.iter().map(|(_, weight)| weight).sum::<f64>();
    let score = weighted
        .iter()
        .map(|(score, weight)| score * weight)
        .sum::<f64>()
        / total_weight;

    score.round().clamp(0.0, 100.0) as u8
}

fn score_latency(ms: f64) -> f64 {
    if ms <= 60.0 {
        100.0
    } else if ms <= 120.0 {
        90.0 - ((ms - 60.0) / 60.0 * 10.0)
    } else if ms <= 250.0 {
        80.0 - ((ms - 120.0) / 130.0 * 25.0)
    } else if ms <= 500.0 {
        55.0 - ((ms - 250.0) / 250.0 * 25.0)
    } else {
        (30.0 - ((ms - 500.0) / 1000.0 * 20.0)).max(5.0)
    }
}

fn score_download(mbps: f64) -> f64 {
    if mbps >= 100.0 {
        100.0
    } else if mbps >= 50.0 {
        85.0 + ((mbps - 50.0) / 50.0 * 15.0)
    } else if mbps >= 25.0 {
        70.0 + ((mbps - 25.0) / 25.0 * 15.0)
    } else if mbps >= 10.0 {
        48.0 + ((mbps - 10.0) / 15.0 * 22.0)
    } else if mbps >= 3.0 {
        25.0 + ((mbps - 3.0) / 7.0 * 23.0)
    } else {
        (mbps / 3.0 * 25.0).max(5.0)
    }
}

fn score_relay_speed(mbps: f64) -> f64 {
    if mbps >= 30.0 {
        100.0
    } else if mbps >= 10.0 {
        70.0 + ((mbps - 10.0) / 20.0 * 30.0)
    } else if mbps >= 3.0 {
        40.0 + ((mbps - 3.0) / 7.0 * 30.0)
    } else {
        (mbps / 3.0 * 40.0).max(5.0)
    }
}

fn score_label(score: u8) -> &'static str {
    match score {
        90..=100 => "Excellent",
        75..=89 => "Smooth",
        50..=74 => "Usable",
        25..=49 => "Unstable",
        _ => "Poor",
    }
}

fn endpoint_name(url: &str) -> String {
    url.split("://")
        .nth(1)
        .unwrap_or(url)
        .split('/')
        .next()
        .unwrap_or(url)
        .trim_start_matches("www.")
        .to_string()
}
