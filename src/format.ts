export function formatLatency(value?: number | null): string {
  if (value == null) {
    return "未测得";
  }

  return `${Math.round(value)} ms`;
}

export function formatSpeed(value?: number | null): string {
  if (value == null) {
    return "未测得";
  }

  if (value >= 100) {
    return `${value.toFixed(0)} Mbps`;
  }

  if (value >= 10) {
    return `${value.toFixed(1)} Mbps`;
  }

  return `${value.toFixed(2)} Mbps`;
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function statusText(status: string): string {
  switch (status) {
    case "ok":
      return "正常";
    case "degraded":
      return "偏弱";
    case "failed":
      return "失败";
    case "http_error":
      return "异常";
    default:
      return status;
  }
}

export function labelText(label: string): string {
  switch (label) {
    case "Excellent":
      return "极佳";
    case "Smooth":
      return "顺滑";
    case "Usable":
      return "可用";
    case "Unstable":
      return "不稳";
    case "Poor":
      return "较差";
    default:
      return label;
  }
}
