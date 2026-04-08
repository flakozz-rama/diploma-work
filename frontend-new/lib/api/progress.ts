import { apiClient } from './client';
import type { ProgressResponse, StatsDto } from '@/types/api';

export const progressApi = {
  getProgress: async (timeRange: 'week' | 'month' | 'year' = 'week'): Promise<ProgressResponse> => {
    const response = await apiClient.get('/api/progress', {
      params: { timeRange },
    });
    return response.data;
  },

  getStats: async (): Promise<StatsDto> => {
    const response = await apiClient.get('/api/progress/stats');
    return response.data;
  },
};
