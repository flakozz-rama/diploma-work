import axios from 'axios';

const AI_API_URL = process.env.NEXT_PUBLIC_AI_API_URL || 'http://localhost:8000';

export interface CreateSessionRequest {
  exercise_type: string;
  user_id?: string;
}

export interface SessionInfo {
  session_id: string;
  exercise_type: string;
  status: string;
  rep_count: number;
  created_at: string;
  last_activity: string;
}

export interface ExerciseInfo {
  type: string;
  name: string;
  description: string;
  muscles_targeted: string[];
}

const aiClient = axios.create({
  baseURL: AI_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const aiServiceApi = {
  // Get list of available exercises
  async getExercises(): Promise<{ exercises: ExerciseInfo[] }> {
    const { data } = await aiClient.get('/api/v1/exercises');
    return data;
  },

  // Get info about specific exercise
  async getExerciseInfo(exerciseType: string): Promise<ExerciseInfo> {
    const { data } = await aiClient.get(`/api/v1/exercises/${exerciseType}`);
    return data;
  },

  // Create new analysis session
  async createSession(request: CreateSessionRequest): Promise<SessionInfo> {
    const { data } = await aiClient.post('/api/v1/sessions', request);
    return data;
  },

  // Get session info
  async getSession(sessionId: string): Promise<SessionInfo> {
    const { data } = await aiClient.get(`/api/v1/sessions/${sessionId}`);
    return data;
  },

  // Get session summary
  async getSessionSummary(sessionId: string): Promise<any> {
    const { data } = await aiClient.get(`/api/v1/sessions/${sessionId}/summary`);
    return data;
  },

  // Delete session
  async deleteSession(sessionId: string): Promise<void> {
    await aiClient.delete(`/api/v1/sessions/${sessionId}`);
  },

  // Health check
  async healthCheck(): Promise<any> {
    const { data } = await aiClient.get('/health');
    return data;
  },
};
