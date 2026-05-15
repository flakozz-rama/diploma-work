import { apiClient } from "./client";

export interface ExerciseAnalysisRequest {
  exerciseType: string;
  totalReps: number;
  averageQuality?: number | null;
  durationSeconds?: number | null;
  analysisData: unknown;
}

export interface ExerciseAnalysisResponse {
  id: string;
  exerciseType: string;
  totalReps: number;
  averageQuality?: number | null;
  durationSeconds?: number | null;
  createdAt: string;
  analysisData: unknown;
}

export interface ExerciseRecommendationResponse {
  id: string;
  exerciseType: string;
  sourceAnalysisId?: string | null;
  recommendations: unknown;
  adjustments: unknown;
  updatedAt: string;
}

export const exerciseAnalysesApi = {
  submitForSession: async (
    sessionId: string,
    data: ExerciseAnalysisRequest,
  ): Promise<ExerciseAnalysisResponse> => {
    const response = await apiClient.post(
      `/api/workout-sessions/${sessionId}/exercise-analyses`,
      data,
    );
    return response.data;
  },

  listForSession: async (sessionId: string): Promise<ExerciseAnalysisResponse[]> => {
    const response = await apiClient.get(
      `/api/workout-sessions/${sessionId}/exercise-analyses`,
    );
    return response.data;
  },

  applyAsRecommendation: async (
    sessionId: string,
    analysisId: string,
  ): Promise<unknown> => {
    const response = await apiClient.post(
      `/api/workout-sessions/${sessionId}/exercise-analyses/${analysisId}/apply`,
    );
    return response.data;
  },

  listRecommendations: async (): Promise<ExerciseRecommendationResponse[]> => {
    const response = await apiClient.get(`/api/workout-sessions/recommendations`);
    return response.data;
  },
};
