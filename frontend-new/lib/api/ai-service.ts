import axios from 'axios';
import { getAiBaseUrl } from '../config';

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

let cachedBaseUrl: string | null = null;
let cachedClient: ReturnType<typeof axios.create> | null = null;

function getAiClient() {
  const baseURL = getAiBaseUrl();
  if (cachedClient && cachedBaseUrl === baseURL) return cachedClient;

  cachedBaseUrl = baseURL;
  cachedClient = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return cachedClient;
}

export const aiServiceApi = {
  // Get list of available exercises
  async getExercises(): Promise<{ exercises: ExerciseInfo[] }> {
    const { data } = await getAiClient().get('/api/v1/exercises');
    return data;
  },

  // Get info about specific exercise
  async getExerciseInfo(exerciseType: string): Promise<ExerciseInfo> {
    const { data } = await getAiClient().get(`/api/v1/exercises/${exerciseType}`);
    return data;
  },

  // Create new analysis session
  async createSession(request: CreateSessionRequest): Promise<SessionInfo> {
    const { data } = await getAiClient().post('/api/v1/sessions', request);
    return data;
  },

  // Get session info
  async getSession(sessionId: string): Promise<SessionInfo> {
    const { data } = await getAiClient().get(`/api/v1/sessions/${sessionId}`);
    return data;
  },

  // Get session summary
  async getSessionSummary(sessionId: string): Promise<any> {
    const { data } = await getAiClient().get(`/api/v1/sessions/${sessionId}/summary`);
    return data;
  },

  // Delete session
  async deleteSession(sessionId: string): Promise<void> {
    await getAiClient().delete(`/api/v1/sessions/${sessionId}`);
  },

  // Health check
  async healthCheck(): Promise<any> {
    const { data } = await getAiClient().get('/health');
    return data;
  },
};
