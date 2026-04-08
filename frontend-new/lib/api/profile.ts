import { apiClient } from './client';
import type { ProfileResponse, UpdateProfileRequest } from '@/types/api';

export const profileApi = {
  getMyProfile: async (): Promise<ProfileResponse> => {
    const response = await apiClient.get('/api/users/me');
    return response.data;
  },

  updateMyProfile: async (data: UpdateProfileRequest): Promise<ProfileResponse> => {
    const response = await apiClient.put('/api/users/me', data);
    return response.data;
  },
};
