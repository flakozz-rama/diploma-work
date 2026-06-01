import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { storage } from '../storage';
import { getApiBaseUrl } from '../config';
import { requestNavigation } from '../navigation';

const API_URL = getApiBaseUrl();

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
  withCredentials: true, // Send cookies with requests (for web compatibility)
});

// Request interceptor to add Authorization header
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Add locale headers for backend i18n (ru/en/kz).
    try {
      const raw = storage.getItemSync('aigympro_locale');
      const locale = raw && typeof raw === 'string' ? raw : null;
      if (locale) {
        config.headers['X-Lang'] = locale;
        const acceptLanguage =
          locale === 'en' ? 'en-US' : locale === 'kz' ? 'kk-KZ' : 'ru-RU';
        config.headers['Accept-Language'] = acceptLanguage;
      }
    } catch {
      // ignore
    }

    // Get access token from synchronous cache (works on web and mobile)
    try {
      const stored = storage.getItemSync('auth_tokens');
      if (stored) {
        const tokens = JSON.parse(stored);
        if (tokens.accessToken) {
          config.headers.Authorization = `Bearer ${tokens.accessToken}`;
          console.log('Added Authorization header to request:', config.url);
        }
      } else {
        console.log('No tokens found in cache for request:', config.url);
      }
    } catch (e) {
      console.error('Failed to get/parse stored tokens:', e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    // If error is 401 and we haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry && typeof window !== 'undefined') {
      // Don't try to refresh if already on login/register pages
      const currentPath = window.location.pathname;
      if (currentPath === '/login' || currentPath === '/register' || currentPath === '/forgot-password' || currentPath === '/reset-password') {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        console.log('Attempting to refresh token...');

        // Get refresh token from Capacitor storage
        const stored = await storage.getItem('auth_tokens');
        if (!stored) {
          throw new Error('No refresh token available');
        }

        const tokens = JSON.parse(stored);
        const response = await axios.post(
          `${API_URL}/auth/refresh`,
          { refreshToken: tokens.refreshToken },
          {
            timeout: 15000,
            withCredentials: true,
            headers: { 'Content-Type': 'application/json' },
          }
        );

        // Save new tokens
        await storage.setItem('auth_tokens', JSON.stringify(response.data));
        console.log('Token refreshed successfully');

        // Update Authorization header and retry original request
        originalRequest.headers.Authorization = `Bearer ${response.data.accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        console.error('Token refresh failed:', refreshError);
        await storage.removeItem('auth_tokens');
        if (window.location.pathname !== '/login') {
          requestNavigation('/login', { replace: true });
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
