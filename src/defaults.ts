import type { TestConfig } from "./types";

export const defaultConfig: TestConfig = {
  pageUrls: [
    "https://www.baidu.com",
    "https://www.qq.com",
    "https://www.bing.com",
    "https://www.cloudflare.com",
  ],
  downloadUrl: "https://speed.cloudflare.com/__down?bytes=5000000",
  relayUrls: [
    "https://speed.cloudflare.com/__down?bytes=1000000",
    "https://www.gstatic.com/generate_204",
  ],
};

export const configStorageKey = "netstatus:test-config";
