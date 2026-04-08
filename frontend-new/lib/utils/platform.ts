/**
 * Detect if the app is running in Capacitor (mobile app)
 */
export const isCapacitor = (): boolean => {
  return typeof window !== 'undefined' &&
         !!(window as any).Capacitor;
};

/**
 * Detect if the device is mobile based on screen width
 */
export const isMobileDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 1024;
};

/**
 * Check if mobile navigation should be shown
 */
export const shouldShowMobileNav = (): boolean => {
  return isCapacitor() || isMobileDevice();
};
