// Import all API services
import { apiClient } from './client';
import { profileApi } from './profile';
import { progressApi } from './progress';
import { workoutsApi } from './workouts';
import { sessionsApi } from './sessions';
import { aiServiceApi } from './ai-service';
import { exerciseAnalysesApi } from './exercise-analyses';
import { rtcApi } from './rtc';

// Export all API services
export {
  apiClient,
  profileApi,
  progressApi,
  workoutsApi,
  sessionsApi,
  aiServiceApi,
  exerciseAnalysesApi,
  rtcApi,
};

// Re-export types
export type { CreateSessionRequest, SessionInfo, ExerciseInfo } from './ai-service';
