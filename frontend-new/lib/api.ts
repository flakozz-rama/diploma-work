// Explicit re-exports from the api directory
export { apiClient } from './api/client';
export { profileApi } from './api/profile';
export { progressApi } from './api/progress';
export { workoutsApi } from './api/workouts';
export { sessionsApi } from './api/sessions';
export { aiServiceApi } from './api/ai-service';
export { consultationsApi } from './api/consultations';
export { adminApi } from './api/admin';
export { coachApi } from './api/coach';
export { filesApi } from './api/files';
export { nutritionApi } from './api/nutrition';
export { supportApi } from './api/support';
export { exerciseAnalysesApi } from './api/exercise-analyses';
export { rtcApi } from './api/rtc';

// Export types
export type { CreateSessionRequest, SessionInfo, ExerciseInfo } from './api/ai-service';

// Also export apiClient as 'api' for backward compatibility
export { apiClient as api } from './api/client';
