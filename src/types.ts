export type EndpointResult = {
  name: string;
  url: string;
  latencyMs?: number | null;
  throughputMbps?: number | null;
  status: string;
  error?: string | null;
};

export type TestRun = {
  id: string;
  timestamp: string;
  score: number;
  label: string;
  status: string;
  pageLatencyMs?: number | null;
  downloadMbps?: number | null;
  relayLatencyMs?: number | null;
  relayMbps?: number | null;
  pageResults: EndpointResult[];
  downloadResult: EndpointResult;
  relayResults: EndpointResult[];
};

export type TestConfig = {
  pageUrls: string[];
  downloadUrl: string;
  relayUrls: string[];
};

export type ViewMode = "dashboard" | "history" | "settings";
