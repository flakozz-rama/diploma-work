export type NavigateEventDetail = {
  url: string;
  replace?: boolean;
};

const NAVIGATE_EVENT = "app:navigate";

export function requestNavigation(url: string, opts?: { replace?: boolean }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<NavigateEventDetail>(NAVIGATE_EVENT, {
      detail: { url, replace: opts?.replace },
    }),
  );
}

export function addNavigationListener(handler: (detail: NavigateEventDetail) => void) {
  if (typeof window === "undefined") return () => undefined;
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<NavigateEventDetail>;
    if (!custom.detail?.url) return;
    handler(custom.detail);
  };
  window.addEventListener(NAVIGATE_EVENT, listener);
  return () => window.removeEventListener(NAVIGATE_EVENT, listener);
}

