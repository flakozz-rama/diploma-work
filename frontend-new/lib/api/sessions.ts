import { apiClient } from './client';
import type {
  SessionResponse,
  SessionSummaryResponse,
  StartSessionRequest,
  CompleteSetRequest,
} from '@/types/api';

export const sessionsApi = {
  startSession: async (data: StartSessionRequest): Promise<SessionResponse> => {
    const response = await apiClient.post('/api/workout-sessions', data);
    return response.data;
  },

  getSession: async (id: string): Promise<SessionResponse> => {
    const response = await apiClient.get(`/api/workout-sessions/${id}`);
    return response.data;
  },

  completeSet: async (sessionId: string, data: CompleteSetRequest): Promise<SessionResponse> => {
    const response = await apiClient.post(`/api/workout-sessions/${sessionId}/sets`, data);
    return response.data;
  },

  completeSession: async (id: string): Promise<SessionSummaryResponse> => {
    const response = await apiClient.post(`/api/workout-sessions/${id}/complete`);
    return response.data;
  },

  cancelSession: async (id: string): Promise<void> => {
    await apiClient.post(`/api/workout-sessions/${id}/cancel`);
  },

  getHistory: async (limit = 20, offset = 0): Promise<SessionSummaryResponse[]> => {
    const response = await apiClient.get('/api/workout-sessions/history', {
      params: { limit, offset },
    });
    return response.data;
  },
};
