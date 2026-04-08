// Import all API services
import { apiClient } from './client';
import { profileApi } from './profile';
import { progressApi } from './progress';
import { workoutsApi } from './workouts';
import { sessionsApi } from './sessions';
import { aiServiceApi } from './ai-service';

// Export all API services
export {
  apiClient,
  profileApi,
  progressApi,
  workoutsApi,
  sessionsApi,
  aiServiceApi,
};

// Re-export types
export type { CreateSessionRequest, SessionInfo, ExerciseInfo } from './ai-service';
