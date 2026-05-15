import { apiClient } from './client';
import type {
  AdminConsultationResponse,
  AdminConsultationMessageResponse,
  AdminNutritionDiaryEntryResponse,
  AdminNutritionPlanResponse,
  AdminUserResponse,
  AdminWorkoutResponse,
} from '@/types/api';

export const adminApi = {
  getUsers: async (): Promise<AdminUserResponse[]> => {
    const response = await apiClient.get('/api/admin/users');
    return response.data;
  },

  updateUserStatus: async (id: string, status: string): Promise<AdminUserResponse> => {
    const response = await apiClient.patch(`/api/admin/users/${id}/status`, { status });
    return response.data;
  },

  updateUserRoles: async (id: string, roles: string[]): Promise<AdminUserResponse> => {
    const response = await apiClient.patch(`/api/admin/users/${id}/roles`, { roles });
    return response.data;
  },

  getWorkouts: async (): Promise<AdminWorkoutResponse[]> => {
    const response = await apiClient.get('/api/admin/workouts');
    return response.data;
  },

  updateWorkoutVisibility: async (id: string, isPublic: boolean): Promise<AdminWorkoutResponse> => {
    const response = await apiClient.patch(`/api/admin/workouts/${id}/visibility`, { isPublic });
    return response.data;
  },

  deleteWorkout: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/admin/workouts/${id}`);
  },

  getConsultations: async (): Promise<AdminConsultationResponse[]> => {
    const response = await apiClient.get('/api/admin/consultations');
    return response.data;
  },

  updateConsultationStatus: async (id: string, status: string): Promise<AdminConsultationResponse> => {
    const response = await apiClient.patch(`/api/admin/consultations/${id}/status`, { status });
    return response.data;
  },

  getConsultationMessages: async (consultationId: string): Promise<AdminConsultationMessageResponse[]> => {
    const response = await apiClient.get(`/api/admin/consultations/${consultationId}/messages`);
    return response.data;
  },

  deleteConsultationMessage: async (messageId: string, deleteAttachment = false): Promise<void> => {
    await apiClient.delete(`/api/admin/messages/${messageId}`, { params: { deleteAttachment } });
  },

  getNutritionPlans: async (): Promise<AdminNutritionPlanResponse[]> => {
    const response = await apiClient.get('/api/admin/nutrition-plans');
    return response.data;
  },

  deleteNutritionPlan: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/admin/nutrition-plans/${id}`);
  },

  getNutritionDiary: async (): Promise<AdminNutritionDiaryEntryResponse[]> => {
    const response = await apiClient.get('/api/admin/nutrition-diary');
    return response.data;
  },

  deleteNutritionDiaryEntry: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/admin/nutrition-diary/${id}`);
  },

  deleteFileByKey: async (key: string): Promise<void> => {
    await apiClient.delete('/api/admin/files', { params: { key } });
  },
};
