import { Preferences } from '@capacitor/preferences';

/**
 * In-memory cache for tokens (synchronous access for axios interceptors)
 */
let tokenCache: { [key: string]: string } = {};
let initialized = false;

/**
 * Initialize storage by loading tokens into memory cache
 */
async function initStorage() {
  if (initialized) return;

  try {
    // Load auth tokens into cache
    const { value } = await Preferences.get({ key: 'auth_tokens' });
    if (value) {
      tokenCache['auth_tokens'] = value;
      console.log('Tokens loaded into cache from storage');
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
      // Use Capacitor Preferences (works on both web and mobile)
      await Preferences.set({ key, value });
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
      // Use Capacitor Preferences (works on both web and mobile)
      const { value } = await Preferences.get({ key });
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
      // Use Capacitor Preferences (works on both web and mobile)
      await Preferences.remove({ key });
    } catch (error) {
      console.error('Storage removeItem error:', error);
      // Fallback to localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
      }
    }
  },
};
