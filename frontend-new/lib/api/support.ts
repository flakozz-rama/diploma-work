import { apiClient } from './client';
import type { SupportOverviewResponse } from '@/types/api';

export const supportApi = {
  getOverview: async (): Promise<SupportOverviewResponse> => {
    const response = await apiClient.get('/api/support/overview');
    return response.data;
  },
};
