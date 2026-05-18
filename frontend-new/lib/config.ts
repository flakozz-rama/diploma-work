export function getApiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv && fromEnv.trim().length > 0) {
    const v = fromEnv.trim();
    // If a static export was built with localhost defaults, prefer same-origin at runtime.
    if (typeof window !== "undefined" && window.location?.origin) {
      const origin = window.location.origin;
      const isLocal =
        v.includes("localhost") || v.includes("127.0.0.1") || v.includes("0.0.0.0");
      const originIsLocal =
        origin.includes("localhost") || origin.includes("127.0.0.1") || origin.includes("0.0.0.0");
      if (isLocal && !originIsLocal) return origin;
    }
    return v;
  }

  // For static export builds, environment variables are baked at build time.
  // If API URL isn't set, default to same-origin at runtime (works behind ingress).
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }

  return "http://localhost:8080";
}

export function getAiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_AI_API_URL;
  if (fromEnv && fromEnv.trim().length > 0) {
    const v = fromEnv.trim();
    if (typeof window !== "undefined" && window.location?.origin) {
      const origin = window.location.origin;
      const isLocal =
        v.includes("localhost") || v.includes("127.0.0.1") || v.includes("0.0.0.0");
      const originIsLocal =
        origin.includes("localhost") || origin.includes("127.0.0.1") || origin.includes("0.0.0.0");
      if (isLocal && !originIsLocal) return `${origin}/ai`;
    }
    return v;
  }

  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/ai`;
  }

  return "http://localhost:8000";
}

export function getWsBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_WS_URL;
  if (fromEnv && fromEnv.trim().length > 0) {
    const v = fromEnv.trim();
    if (typeof window !== "undefined" && window.location) {
      const originProto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const runtime = `${originProto}//${window.location.host}`;
      const isLocal =
        v.includes("localhost") || v.includes("127.0.0.1") || v.includes("0.0.0.0");
      const runtimeIsLocal =
        runtime.includes("localhost") || runtime.includes("127.0.0.1") || runtime.includes("0.0.0.0");
      if (isLocal && !runtimeIsLocal) return runtime;
    }
    return v;
  }

  if (typeof window !== "undefined" && window.location) {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}`;
  }

  return "ws://localhost:8000";
}
