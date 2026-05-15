declare global {
  interface Window {
    AppleID?: any;
  }
}

export function loadAppleIdScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.AppleID?.auth) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-appleid="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load AppleID script")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";
    script.async = true;
    script.defer = true;
    script.dataset.appleid = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load AppleID script"));
    document.head.appendChild(script);
  });
}

