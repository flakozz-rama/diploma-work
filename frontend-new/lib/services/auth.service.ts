import { api } from '../api';
import { storage } from '../storage';

export interface RegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleOAuthRequest {
  idToken: string;
}

export interface AppleOAuthRequest {
  identityToken: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
}

export interface ForgotPasswordResponse {
  resetToken: string | null;
}

export interface UserInfo {
  id: string;
  email: string;
  roles: string[];
}

// Token storage for Capacitor (cookies don't work reliably)
const TOKEN_STORAGE_KEY = 'auth_tokens';

async function saveTokens(tokens: AuthResponse) {
  await storage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export async function getAccessToken(): Promise<string | null> {
  const stored = await storage.getItem(TOKEN_STORAGE_KEY);
  if (stored) {
    try {
      const tokens = JSON.parse(stored) as AuthResponse;
      return tokens.accessToken;
    } catch (e) {
      console.error('Failed to parse tokens:', e);
    }
  }
  return null;
}

async function getRefreshToken(): Promise<string | null> {
  const stored = await storage.getItem(TOKEN_STORAGE_KEY);
  if (stored) {
    try {
      const tokens = JSON.parse(stored) as AuthResponse;
      return tokens.refreshToken;
    } catch (e) {
      console.error('Failed to parse tokens:', e);
    }
  }
  return null;
}

async function clearTokens() {
  await storage.removeItem(TOKEN_STORAGE_KEY);
}

export const authService = {
  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', data);
    await saveTokens(response.data);
    return response.data;
  },

  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', data);
    await saveTokens(response.data);
    return response.data;
  },

  async loginWithGoogle(data: GoogleOAuthRequest): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/oauth/google', data);
    await saveTokens(response.data);
    return response.data;
  },

  async loginWithApple(data: AppleOAuthRequest): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/oauth/apple', data);
    await saveTokens(response.data);
    return response.data;
  },

  async logout(): Promise<void> {
    try {
      // Try to call backend logout endpoint
      await api.post('/auth/logout');
    } finally {
      // Always clear local tokens
      await clearTokens();
    }
  },

  async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const response = await api.post<ForgotPasswordResponse>('/auth/forgot-password', { email });
    return response.data;
  },

  async resetPassword(resetToken: string, newPassword: string): Promise<void> {
    await api.post('/auth/reset-password', { resetToken, newPassword });
  },

  async me(): Promise<UserInfo> {
    const response = await api.get<UserInfo>('/auth/me');
    return response.data;
  },

  async refresh(): Promise<AuthResponse> {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await api.post<AuthResponse>('/auth/refresh', { refreshToken });
    await saveTokens(response.data);
    return response.data;
  },

  getAccessToken,
  clearTokens,
};
