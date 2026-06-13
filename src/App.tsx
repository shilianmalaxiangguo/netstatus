import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ChartNoAxesCombined,
  Download,
  Gauge,
  History,
  RotateCcw,
  Settings,
  Trash2,
} from "lucide-react";
import { clearHistory, exportHistory, getHistory, runSpeedTest } from "./api";
import { configStorageKey, defaultConfig } from "./defaults";
import {
  formatDateTime,
  formatLatency,
  formatSpeed,
  labelText,
  statusText,
} from "./format";
import type { EndpointResult, TestConfig, TestRun, ViewMode } from "./types";

const metricRows = [
  {
    key: "latency",
    label: "页面延迟",
    icon: Activity,
    tone: "blue",
  },
  {
    key: "download",
    label: "下载速度",
    icon: Download,
    tone: "green",
  },
  {
    key: "relay",
    label: "中转线路",
    icon: ChartNoAxesCombined,
    tone: "amber",
  },
] as const;

function App() {
  const [view, setView] = useState<ViewMode>("dashboard");
  const [config, setConfig] = useState<TestConfig>(() => loadConfig());
  const [history, setHistory] = useState<TestRun[]>([]);
  const [currentRun, setCurrentRun] = useState<TestRun | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedPath, setExportedPath] = useState<string | null>(null);

  useEffect(() => {
    void refreshHistory();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(configStorageKey, JSON.stringify(config));
  }, [config]);

  const trend = useMemo(() => history.slice(0, 18).reverse(), [history]);
  const activeRun = currentRun ?? history[0] ?? null;

  async function refreshHistory() {
    try {
      const runs = await getHistory();
      setHistory(runs);
      setCurrentRun((existing) => existing ?? runs[0] ?? null);
    } catch (unknownError) {
      setError(toMessage(unknownError));
    }
  }

  async function handleRunTest() {
    setIsTesting(true);
    setError(null);
    setExportedPath(null);

    try {
      const run = await runSpeedTest(config);
      setCurrentRun(run);
      setHistory((runs) => [run, ...runs.filter((item) => item.id !== run.id)]);
      setView("dashboard");
    } catch (unknownError) {
      setError(toMessage(unknownError));
    } finally {
      setIsTesting(false);
    }
  }

  async function handleClearHistory() {
    setError(null);
    setExportedPath(null);
    try {
      await clearHistory();
      setHistory([]);
      setCurrentRun(null);
    } catch (unknownError) {
      setError(toMessage(unknownError));
    }
  }

  async function handleExport(format: "csv" | "json") {
    setError(null);
    try {
      setExportedPath(await exportHistory(format));
    } catch (unknownError) {
      setError(toMessage(unknownError));
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="NetStatus navigation">
        <div className="brand-mark" aria-hidden="true">
          <Gauge size={22} strokeWidth={1.8} />
        </div>
        <nav className="nav-stack">
          <IconNavButton
            label="仪表盘"
            active={view === "dashboard"}
            onClick={() => setView("dashboard")}
          >
            <Gauge size={20} strokeWidth={1.8} />
          </IconNavButton>
          <IconNavButton
            label="历史"
            active={view === "history"}
            onClick={() => setView("history")}
          >
            <History size={20} strokeWidth={1.8} />
          </IconNavButton>
          <IconNavButton
            label="设置"
            active={view === "settings"}
            onClick={() => setView("settings")}
          >
            <Settings size={20} strokeWidth={1.8} />
          </IconNavButton>
        </nav>
      </aside>

      <section className="workspace">
        <header className="titlebar">
          <div>
            <p className="eyebrow">NetStatus</p>
            <h1>{viewTitle(view)}</h1>
          </div>
          <button
            className="primary-action"
            type="button"
            onClick={handleRunTest}
            disabled={isTesting}
          >
            {isTesting ? "测试中" : "开始测试"}
          </button>
        </header>

        {error ? <StatusNotice tone="error" text={error} /> : null}
        {exportedPath ? <StatusNotice tone="ok" text={`已导出到 ${exportedPath}`} /> : null}

        {view === "dashboard" ? (
          <DashboardView
            run={activeRun}
            trend={trend}
            isTesting={isTesting}
            onRunTest={handleRunTest}
          />
        ) : null}

        {view === "history" ? (
          <HistoryView
            history={history}
            onClearHistory={handleClearHistory}
            onExport={handleExport}
            onSelect={(run) => {
              setCurrentRun(run);
              setView("dashboard");
            }}
          />
        ) : null}

        {view === "settings" ? (
          <SettingsView config={config} onChange={setConfig} onReset={() => setConfig(defaultConfig)} />
        ) : null}
      </section>
    </main>
  );
}

type DashboardViewProps = {
  run: TestRun | null;
  trend: TestRun[];
  isTesting: boolean;
  onRunTest: () => void;
};

function DashboardView({ run, trend, isTesting, onRunTest }: DashboardViewProps) {
  const metrics = getMetrics(run);

  return (
    <div className="dashboard-grid">
      <section className="gauge-panel" aria-label="Network Feel Index">
        <NetworkGauge score={run?.score ?? 0} label={run ? labelText(run.label) : "待测试"} scanning={isTesting} />
        <div className="dashboard-actions">
          <button className="secondary-action" type="button" onClick={onRunTest} disabled={isTesting}>
            <RotateCcw size={17} strokeWidth={1.8} />
            {isTesting ? "正在测量" : "重新测试"}
          </button>
          <p>{run ? `上次测试 ${formatDateTime(run.timestamp)}` : "点击开始测试，建立第一条网络基线。"}</p>
        </div>
      </section>

      <section className="metrics-panel" aria-label="Current metrics">
        {metricRows.map((row) => {
          const Icon = row.icon;
          const metric = metrics[row.key];
          return (
            <article className={`metric-item tone-${row.tone}`} key={row.key}>
              <div className="metric-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={1.8} />
              </div>
              <div>
                <p>{row.label}</p>
                <strong>{metric.value}</strong>
                <span>{metric.detail}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="detail-panel">
        <div className="section-heading">
          <h2>测试明细</h2>
          <span>{run ? statusText(run.status) : "等待测试"}</span>
        </div>
        {run ? (
          <div className="endpoint-list">
            {run.pageResults.map((result) => (
              <EndpointRow result={result} key={`${result.url}-page`} />
            ))}
            <EndpointRow result={run.downloadResult} />
            {run.relayResults.map((result) => (
              <EndpointRow result={result} key={`${result.url}-relay`} />
            ))}
          </div>
        ) : (
          <EmptyState text="还没有历史数据。第一轮测试完成后，这里会显示每个站点和线路的细节。" />
        )}
      </section>

      <section className="trend-panel">
        <div className="section-heading">
          <h2>趋势</h2>
          <span>{trend.length} 条</span>
        </div>
        {trend.length > 1 ? <TrendLine runs={trend} /> : <EmptyState text="至少两次测试后显示趋势。" />}
      </section>
    </div>
  );
}

function NetworkGauge({
  score,
  label,
  scanning,
}: {
  score: number;
  label: string;
  scanning: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const angle = -105 + (clamped / 100) * 210;
  const arcLength = 471;

  return (
    <div className="gauge-wrap">
      <svg className={scanning ? "gauge-svg is-scanning" : "gauge-svg"} viewBox="0 0 360 230" role="img" aria-label={`网络体感 ${clamped} 分`}>
        <path className="gauge-track" d="M 50 180 A 130 130 0 0 1 310 180" pathLength={arcLength} />
        <path className="gauge-band poor" d="M 50 180 A 130 130 0 0 1 95 82" pathLength={arcLength} />
        <path className="gauge-band unstable" d="M 95 82 A 130 130 0 0 1 156 52" pathLength={arcLength} />
        <path className="gauge-band usable" d="M 156 52 A 130 130 0 0 1 231 63" pathLength={arcLength} />
        <path className="gauge-band smooth" d="M 231 63 A 130 130 0 0 1 287 120" pathLength={arcLength} />
        <path className="gauge-band excellent" d="M 287 120 A 130 130 0 0 1 310 180" pathLength={arcLength} />
        <g className="needle" style={{ transform: `rotate(${scanning ? 86 : angle}deg)` }}>
          <line x1="180" y1="180" x2="180" y2="74" />
          <circle cx="180" cy="180" r="10" />
        </g>
        <circle className="needle-center" cx="180" cy="180" r="5" />
      </svg>
      <div className="gauge-readout">
        <strong>{scanning ? "..." : clamped}</strong>
        <span>{scanning ? "测量中" : label}</span>
      </div>
    </div>
  );
}

function HistoryView({
  history,
  onClearHistory,
  onExport,
  onSelect,
}: {
  history: TestRun[];
  onClearHistory: () => void;
  onExport: (format: "csv" | "json") => void;
  onSelect: (run: TestRun) => void;
}) {
  return (
    <section className="history-panel">
      <div className="toolbar">
        <div>
          <h2>历史记录</h2>
          <p>本机保存最近 500 次测试。</p>
        </div>
        <div className="toolbar-actions">
          <button type="button" onClick={() => onExport("csv")}>
            导出 CSV
          </button>
          <button type="button" onClick={() => onExport("json")}>
            导出 JSON
          </button>
          <button className="danger-button" type="button" onClick={onClearHistory}>
            <Trash2 size={16} strokeWidth={1.8} />
            清空
          </button>
        </div>
      </div>

      {history.length ? (
        <div className="history-list">
          {history.map((run) => (
            <button className="history-row" type="button" key={run.id} onClick={() => onSelect(run)}>
              <span className="score-pill">{run.score}</span>
              <span>
                <strong>{labelText(run.label)}</strong>
                <small>{formatDateTime(run.timestamp)}</small>
              </span>
              <span>{formatLatency(run.pageLatencyMs)}</span>
              <span>{formatSpeed(run.downloadMbps)}</span>
              <span>{formatSpeed(run.relayMbps)}</span>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState text="历史为空。完成一次测试后会自动保存。" />
      )}
    </section>
  );
}

function SettingsView({
  config,
  onChange,
  onReset,
}: {
  config: TestConfig;
  onChange: (config: TestConfig) => void;
  onReset: () => void;
}) {
  return (
    <section className="settings-panel">
      <EndpointEditor
        label="常见页面"
        description="每行一个 URL，用来测网页可达延迟。"
        value={config.pageUrls.join("\n")}
        onChange={(value) => onChange({ ...config, pageUrls: lines(value) })}
      />
      <label className="field-block">
        <span>下载测速地址</span>
        <input
          value={config.downloadUrl}
          onChange={(event) => onChange({ ...config, downloadUrl: event.target.value })}
          spellCheck={false}
        />
      </label>
      <EndpointEditor
        label="中转线路"
        description="每行一个 URL，用来估算代理/中转站的响应和吞吐。"
        value={config.relayUrls.join("\n")}
        onChange={(value) => onChange({ ...config, relayUrls: lines(value) })}
      />
      <button className="secondary-action settings-reset" type="button" onClick={onReset}>
        恢复默认
      </button>
    </section>
  );
}

function EndpointEditor({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field-block">
      <span>{label}</span>
      <small>{description}</small>
      <textarea value={value} onChange={(event) => onChange(event.target.value)} spellCheck={false} />
    </label>
  );
}

function EndpointRow({ result }: { result: EndpointResult }) {
  return (
    <div className="endpoint-row">
      <span className={`status-dot ${result.status}`} />
      <div>
        <strong>{result.name}</strong>
        <small>{result.error ?? result.url}</small>
      </div>
      <span>{formatLatency(result.latencyMs)}</span>
      <span>{formatSpeed(result.throughputMbps)}</span>
    </div>
  );
}

function TrendLine({ runs }: { runs: TestRun[] }) {
  const width = 320;
  const height = 96;
  const points = runs.map((run, index) => {
    const x = runs.length === 1 ? width : (index / (runs.length - 1)) * width;
    const y = height - (run.score / 100) * height;
    return `${x},${y}`;
  });

  return (
    <svg className="trend-line" viewBox={`0 0 ${width} ${height}`} aria-label="历史趋势">
      <polyline points={points.join(" ")} />
      {runs.map((run, index) => {
        const x = runs.length === 1 ? width : (index / (runs.length - 1)) * width;
        const y = height - (run.score / 100) * height;
        return <circle cx={x} cy={y} r="3.5" key={run.id} />;
      })}
    </svg>
  );
}

function IconNavButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className={active ? "nav-button is-active" : "nav-button"}
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

function StatusNotice({ tone, text }: { tone: "ok" | "error"; text: string }) {
  return <div className={`status-notice ${tone}`}>{text}</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}

function getMetrics(run: TestRun | null) {
  return {
    latency: {
      value: formatLatency(run?.pageLatencyMs),
      detail: run ? `${run.pageResults.filter((item) => item.status === "ok").length}/${run.pageResults.length} 页面正常` : "页面打开体感",
    },
    download: {
      value: formatSpeed(run?.downloadMbps),
      detail: run ? statusText(run.downloadResult.status) : "大文件吞吐",
    },
    relay: {
      value: formatSpeed(run?.relayMbps),
      detail: run ? `${formatLatency(run.relayLatencyMs)} 平均响应` : "中转站质量",
    },
  };
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function loadConfig(): TestConfig {
  const saved = window.localStorage.getItem(configStorageKey);
  if (!saved) {
    return defaultConfig;
  }

  try {
    const parsed = JSON.parse(saved) as TestConfig;
    return {
      pageUrls: parsed.pageUrls?.length ? parsed.pageUrls : defaultConfig.pageUrls,
      downloadUrl: parsed.downloadUrl || defaultConfig.downloadUrl,
      relayUrls: parsed.relayUrls?.length ? parsed.relayUrls : defaultConfig.relayUrls,
    };
  } catch {
    return defaultConfig;
  }
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function viewTitle(view: ViewMode): string {
  switch (view) {
    case "history":
      return "历史";
    case "settings":
      return "设置";
    default:
      return "仪表盘";
  }
}

export default App;
