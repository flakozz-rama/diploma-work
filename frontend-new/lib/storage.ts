import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * In-memory cache for tokens (synchronous access for axios interceptors)
 */
const tokenCache: Record<string, string> = {};
let initialized = false;

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((_resolve, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`Storage timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

/**
 * Initialize storage by loading tokens into memory cache
 */
async function initStorage() {
  if (initialized) return;

  try {
    // Web-first: avoid Capacitor Preferences hangs in some browser contexts.
    if (!isNativePlatform() && typeof window !== 'undefined') {
      const value = localStorage.getItem('auth_tokens');
      if (value) tokenCache['auth_tokens'] = value;
    } else {
      // Load auth tokens into cache
      const { value } = await withTimeout(Preferences.get({ key: 'auth_tokens' }), 1500);
      if (value) {
        tokenCache['auth_tokens'] = value;
        console.log('Tokens loaded into cache from storage');
      }
    }
  } catch (error) {
    console.error('Failed to initialize storage:', error);
    // Try localStorage fallback
    if (typeof window !== 'undefined') {
      const value = localStorage.getItem('auth_tokens');
      if (value) {
        tokenCache['auth_tokens'] = value;
      }
    }
  }

  initialized = true;
}

// Auto-initialize on import
if (typeof window !== 'undefined') {
  initStorage();
}

/**
 * Storage abstraction that works in both web and Capacitor/mobile
 * Maintains a synchronous cache for immediate access
 */
export const storage = {
  // Expose init for manual initialization
  init: initStorage,
  async setItem(key: string, value: string): Promise<void> {
    // Update in-memory cache immediately (synchronous)
    tokenCache[key] = value;

    try {
      if (!isNativePlatform() && typeof window !== 'undefined') {
        localStorage.setItem(key, value);
        return;
      }
      // Use Capacitor Preferences (native)
      await withTimeout(Preferences.set({ key, value }), 1500);
    } catch (error) {
      console.error('Storage setItem error:', error);
      // Fallback to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, value);
      }
    }
  },

  async getItem(key: string): Promise<string | null> {
    // Try in-memory cache first (synchronous)
    if (tokenCache[key]) {
      return tokenCache[key];
    }

    try {
      if (!isNativePlatform() && typeof window !== 'undefined') {
        const value = localStorage.getItem(key);
        if (value) tokenCache[key] = value;
        return value;
      }
      // Use Capacitor Preferences (native)
      const { value } = await withTimeout(Preferences.get({ key }), 1500);
      if (value) {
        tokenCache[key] = value; // Update cache
      }
      return value;
    } catch (error) {
      console.error('Storage getItem error:', error);
      // Fallback to localStorage
      if (typeof window !== 'undefined') {
        const value = localStorage.getItem(key);
        if (value) {
          tokenCache[key] = value; // Update cache
        }
        return value;
      }
      return null;
    }
  },

  // Synchronous getter for axios interceptors
  getItemSync(key: string): string | null {
    return tokenCache[key] || null;
  },

  async removeItem(key: string): Promise<void> {
    // Remove from in-memory cache
    delete tokenCache[key];

    try {
      if (!isNativePlatform() && typeof window !== 'undefined') {
        localStorage.removeItem(key);
        return;
      }
      // Use Capacitor Preferences (native)
      await withTimeout(Preferences.remove({ key }), 1500);
    } catch (error) {
      console.error('Storage removeItem error:', error);
      // Fallback to localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
      }
    }
  },
};
