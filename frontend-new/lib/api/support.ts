import { apiClient } from './client';
import type { SupportOverviewResponse, SupportReportResponse } from '@/types/api';

export const supportApi = {
  getOverview: async (): Promise<SupportOverviewResponse> => {
    const response = await apiClient.get('/api/support/overview');
    return response.data;
  },

  getReport: async (days = 30): Promise<SupportReportResponse> => {
    const response = await apiClient.get('/api/support/report', { params: { days } });
    return response.data;
  },
};
