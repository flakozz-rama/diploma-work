import { apiClient } from './client';
import type {
  CoachClientNoteResponse,
  CoachClientDetailResponse,
  CoachClientSummaryResponse,
  CoachClientTaskResponse,
  CoachDashboardResponse,
  CreateCoachClientNoteRequest,
  CreateCoachClientTaskRequest,
  UpdateCoachClientTaskRequest,
} from '@/types/api';

export const coachApi = {
  getDashboard: async (): Promise<CoachDashboardResponse> => {
    const response = await apiClient.get('/api/coach/dashboard');
    return response.data;
  },

  getClients: async (): Promise<CoachClientSummaryResponse[]> => {
    const response = await apiClient.get('/api/coach/clients');
    return response.data;
  },

  getClient: async (id: string): Promise<CoachClientDetailResponse> => {
    const response = await apiClient.get(`/api/coach/clients/${id}`);
    return response.data;
  },

  createClientNote: async (id: string, data: CreateCoachClientNoteRequest): Promise<CoachClientNoteResponse> => {
    const response = await apiClient.post(`/api/coach/clients/${id}/notes`, data);
    return response.data;
  },

  createClientTask: async (id: string, data: CreateCoachClientTaskRequest): Promise<CoachClientTaskResponse> => {
    const response = await apiClient.post(`/api/coach/clients/${id}/tasks`, data);
    return response.data;
  },

  updateClientTask: async (id: string, data: UpdateCoachClientTaskRequest): Promise<CoachClientTaskResponse> => {
    const response = await apiClient.patch(`/api/coach/tasks/${id}`, data);
    return response.data;
  },
};
