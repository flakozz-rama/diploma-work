import { apiClient } from './client';
import type { WorkoutPlanResponse, CreateWorkoutRequest } from '@/types/api';

export const workoutsApi = {
  getAll: async (params?: { category?: string; difficulty?: string }): Promise<WorkoutPlanResponse[]> => {
    const response = await apiClient.get('/api/workouts', { params });
    return response.data;
  },

  getById: async (id: string): Promise<WorkoutPlanResponse> => {
    const response = await apiClient.get(`/api/workouts/${id}`);
    return response.data;
  },

  create: async (data: CreateWorkoutRequest): Promise<WorkoutPlanResponse> => {
    const response = await apiClient.post('/api/workouts', data);
    return response.data;
  },

  update: async (id: string, data: CreateWorkoutRequest): Promise<WorkoutPlanResponse> => {
    const response = await apiClient.put(`/api/workouts/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/workouts/${id}`);
  },
};
