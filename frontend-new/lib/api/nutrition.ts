import { apiClient } from './client';
import type {
  CalculateNutritionPlanRequest,
  CreateNutritionDiaryEntryRequest,
  NutritionAiChatRequest,
  NutritionAiSessionDetailResponse,
  NutritionAiSessionSummaryResponse,
  NutritionDiaryEntryResponse,
  NutritionMealPlanGenerateRequest,
  NutritionMealPlanGenerateResponse,
  NutritionOverviewResponse,
  NutritionPlanResponse,
} from '@/types/api';

export const nutritionApi = {
  getMyPlans: async (): Promise<NutritionOverviewResponse> => {
    const response = await apiClient.get('/api/nutrition/plans/me');
    return response.data;
  },

  calculatePlan: async (data: CalculateNutritionPlanRequest): Promise<NutritionPlanResponse> => {
    const response = await apiClient.post('/api/nutrition/plans/calculate', data);
    return response.data;
  },

  addDiaryEntry: async (data: CreateNutritionDiaryEntryRequest): Promise<NutritionDiaryEntryResponse> => {
    const response = await apiClient.post('/api/nutrition/diary', data);
    return response.data;
  },

  generateMealPlan: async (data: NutritionMealPlanGenerateRequest): Promise<NutritionMealPlanGenerateResponse> => {
    const response = await apiClient.post('/api/nutrition/meal-plans/generate', data);
    return response.data;
  },

  getAiSessions: async (): Promise<NutritionAiSessionSummaryResponse[]> => {
    const response = await apiClient.get('/api/nutrition/ai/sessions');
    return response.data;
  },

  getAiSession: async (id: string): Promise<NutritionAiSessionDetailResponse> => {
    const response = await apiClient.get(`/api/nutrition/ai/sessions/${id}`);
    return response.data;
  },

  sendAiMessage: async (data: NutritionAiChatRequest): Promise<NutritionAiSessionDetailResponse> => {
    const response = await apiClient.post('/api/nutrition/ai/chat', data);
    return response.data;
  },
};
