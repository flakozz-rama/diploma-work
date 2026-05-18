// Auth Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
}

export interface MeResponse {
  id: string;
  email: string;
  roles: string[];
}

// Profile Types
export interface ProfileResponse {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  gender: string | null;
  birthDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  fitnessLevel: string | null;
  primaryGoal: string | null;
  workoutsPerWeek: number | null;
  targetWeightKg: number | null;
  goalNotes: string | null;
  activityLevel: string | null;
  nutritionGoal: string | null;
  nutritionAge: number | null;
  nutritionCalories: number | null;
  nutritionProtein: number | null;
  nutritionCarbs: number | null;
  nutritionFats: number | null;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  gender?: string;
  birthDate?: string;
  heightCm?: number;
  weightKg?: number;
  fitnessLevel?: string;
  primaryGoal?: string;
  workoutsPerWeek?: number;
  targetWeightKg?: number;
  goalNotes?: string;
  activityLevel?: string;
  nutritionGoal?: string;
  nutritionAge?: number;
  nutritionCalories?: number;
  nutritionProtein?: number;
  nutritionCarbs?: number;
  nutritionFats?: number;
}

// Workout Types
export interface WorkoutExerciseDto {
  id: string;
  exerciseType: string;
  sets: number;
  reps: number;
  restSeconds: number;
  order: number;
  notes: string | null;
}

export interface WorkoutPlanResponse {
  id: string;
  name: string;
  description: string | null;
  difficulty: string;
  category: string | null;
  durationMinutes: number | null;
  exercises: WorkoutExerciseDto[];
  targetMuscles: string[];
  tips: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseInput {
  exerciseType: string;
  sets?: number;
  reps?: number;
  restSeconds?: number;
  notes?: string;
}

export interface CreateWorkoutRequest {
  name: string;
  description?: string;
  difficulty: string;
  category?: string;
  durationMinutes?: number;
  exercises: ExerciseInput[];
  targetMuscles?: string[];
  tips?: string[];
}

// Session Types
export interface CompletedSetDto {
  exerciseId: string;
  exerciseType: string;
  setNumber: number;
  repsCompleted: number;
  qualityScore: number | null;
  completedAt: string;
}

export interface SessionResponse {
  id: string;
  workoutPlanId: string;
  workoutName: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  completedSets: CompletedSetDto[];
}

export interface SessionSummaryResponse {
  id: string;
  workoutName: string;
  totalSets: number;
  completedSets: number;
  totalReps: number;
  averageQuality: number;
  durationMinutes: number;
  completedAt: string;
}

export interface StartSessionRequest {
  workoutPlanId: string;
}

export interface CompleteSetRequest {
  exerciseId: string;
  setNumber: number;
  reps: number;
  quality?: number | null;
}

// Progress Types
export interface StatsDto {
  totalWorkouts: number;
  totalReps: number;
  averageQuality: number;
  currentStreak: number;
}

export interface QualityTrendPoint {
  date: string;
  quality: number;
}

export interface DailyRepsPoint {
  date: string;
  reps: number;
}

export interface ExerciseDistribution {
  exerciseType: string;
  percentage: number;
  count: number;
}

export interface RecentSession {
  id: string;
  exerciseType: string;
  date: string;
  reps: number;
  quality: number;
}

export interface ProgressResponse {
  stats: StatsDto;
  qualityTrend: QualityTrendPoint[];
  dailyReps: DailyRepsPoint[];
  exerciseDistribution: ExerciseDistribution[];
  recentSessions: RecentSession[];
}

export interface ConsultationResponse {
  id: string;
  requesterUserId: string;
  requesterEmail: string;
  requesterName: string;
  assignedUserId: string | null;
  assignedUserEmail: string | null;
  assignedUserName: string | null;
  assignedRole: string;
  coachType: string;
  preferredFormat: string;
  goal: string;
  notes: string | null;
  staffNotes: string | null;
  lastResponse: string | null;
  status: string;
  scheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultationMessageResponse {
  id: string;
  consultationId: string;
  authorUserId: string;
  authorEmail: string;
  authorName: string;
  authorRole: string;
  messageText: string | null;
  attachmentUrl: string | null;
  attachmentKey: string | null;
  createdAt: string;
}

export interface ConsultationActivityResponse {
  id: string;
  consultationId: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: string;
  activityType: string;
  description: string;
  createdAt: string;
}

export interface ConsultationSlotResponse {
  id: string;
  staffUserId: string | null;
  staffName: string | null;
  staffRole: string;
  coachType: string;
  preferredFormat: string;
  status: string;
  reservedConsultationId: string | null;
  notes: string | null;
  startsAt: string;
  endsAt: string;
}

export interface CreateConsultationRequest {
  coachType: string;
  preferredFormat: string;
  goal: string;
  notes?: string;
}

export interface UpdateConsultationRequest {
  status?: string;
  assignedUserId?: string;
  assignedRole?: string;
  staffNotes?: string;
  lastResponse?: string;
  scheduledFor?: string;
}

export interface CreateConsultationMessageRequest {
  messageText?: string;
  attachmentUrl?: string;
  attachmentKey?: string;
}

export interface CreateConsultationSlotRequest {
  coachType: string;
  preferredFormat: string;
  startsAt: string;
  endsAt: string;
  notes?: string;
}

export interface BookConsultationSlotRequest {
  slotId: string;
}

export interface NutritionPlanResponse {
  id: string;
  gender: string;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: string;
  goal: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  active: boolean;
  createdAt: string;
}

export interface NutritionOverviewResponse {
  currentPlan: NutritionPlanResponse | null;
  history: NutritionPlanResponse[];
  diary: NutritionDiarySummaryResponse[];
}

export interface CalculateNutritionPlanRequest {
  gender: string;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: string;
  goal: string;
}

export interface NutritionDiaryEntryResponse {
  id: string;
  entryDate: string;
  mealType: string;
  title: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  notes: string | null;
  createdAt: string;
}

export interface NutritionDiarySummaryResponse {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  entries: NutritionDiaryEntryResponse[];
}

export interface CreateNutritionDiaryEntryRequest {
  entryDate: string;
  mealType: string;
  title: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  notes?: string;
}

export interface NutritionMealPlanGenerateRequest {
  entryDate: string;
  overwrite?: boolean;
}

export interface NutritionMealPlanGenerateResponse {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  entries: NutritionDiaryEntryResponse[];
}

export interface NutritionAiSessionSummaryResponse {
  id: string;
  title: string;
  status: string;
  lastMessagePreview: string | null;
  totalTokens: number;
  createdAt: string;
  updatedAt: string;
}

export interface NutritionAiMessageResponse {
  id: string;
  role: string;
  messageType: string;
  content: string;
  model: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  createdAt: string;
}

export interface NutritionAiSessionDetailResponse {
  id: string;
  title: string;
  status: string;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalEstimatedCostUsd: number;
  createdAt: string;
  updatedAt: string;
  messages: NutritionAiMessageResponse[];
}

export interface NutritionAiChatRequest {
  sessionId?: string;
  message?: string;
  action?: string;
}

export interface FileUploadResponse {
  key: string;
  url: string;
  contentType: string;
  size: number;
}

export interface ImageResizeRequest {
  key: string;
  maxWidth?: number;
  maxHeight?: number;
  force?: boolean;
}

export interface PresignedUrlResponse {
  key: string;
  url: string;
  publicUrl: string;
  expiresInSeconds: number;
}

export interface AdminUserResponse {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  status: string;
  roles: string[];
  createdAt: string;
}

export interface AdminWorkoutResponse {
  id: string;
  name: string;
  category: string | null;
  difficulty: string;
  isPublic: boolean;
  creatorName: string;
  creatorEmail: string;
  createdAt: string;
}

export interface CoachDashboardStats {
  activeClients: number;
  pendingConsultations: number;
  scheduledConsultations: number;
  completedSessions: number;
}

export interface CoachRecentWorkout {
  sessionId: string;
  clientName: string;
  clientEmail: string;
  workoutName: string;
  totalReps: number;
  averageQuality: number;
  completedAt: string;
}

export interface CoachConsultationItem {
  id: string;
  requesterName: string;
  requesterEmail: string;
  coachType: string;
  preferredFormat: string;
  goal: string;
  status: string;
  scheduledFor: string | null;
  createdAt: string;
}

export interface CoachDashboardResponse {
  stats: CoachDashboardStats;
  recentWorkouts: CoachRecentWorkout[];
  consultations: CoachConsultationItem[];
  scheduledConsultations: CoachConsultationItem[];
}

export interface CoachClientSummaryResponse {
  userId: string;
  clientName: string;
  email: string;
  fitnessLevel: string | null;
  primaryGoal: string | null;
  activeConsultations: number;
  pendingConsultations: number;
  completedWorkouts: number;
  averageQuality: number;
  currentCalories: number | null;
  currentNutritionGoal: string | null;
  lastWorkoutAt: string | null;
}

export interface CoachClientDetailResponse {
  client: CoachClientSummaryResponse;
  consultations: ConsultationResponse[];
  recentWorkouts: {
    sessionId: string;
    workoutName: string;
    totalReps: number;
    averageQuality: number;
    completedAt: string;
  }[];
  nutritionHistory: NutritionPlanResponse[];
  programs: CoachClientProgramResponse[];
  notes: CoachClientNoteResponse[];
  tasks: CoachClientTaskResponse[];
}

export interface CoachClientProgramResponse {
  id: string;
  coachUserId: string;
  clientUserId: string;
  workoutPlanId: string;
  workoutName: string;
  status: string;
  notes: string | null;
  startsAt: string | null;
  endsAt: string | null;
  assignedAt: string;
}

export interface CoachClientNoteResponse {
  id: string;
  coachUserId: string;
  clientUserId: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface CoachClientTaskResponse {
  id: string;
  coachUserId: string;
  clientUserId: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCoachClientNoteRequest {
  title: string;
  body: string;
}

export interface CreateCoachClientTaskRequest {
  title: string;
  description?: string;
  dueAt?: string;
}

export interface UpdateCoachClientTaskRequest {
  title?: string;
  description?: string;
  status?: string;
  dueAt?: string;
}

export interface CreateCoachClientProgramRequest {
  workoutPlanId: string;
  notes?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface SupportOverviewResponse {
  stats: {
    openTickets: number;
    inProgressTickets: number;
    resolvedTickets: number;
    assignedToMe: number;
    unassignedTickets: number;
    avgFirstResponseMinutes: number;
    avgResolutionMinutes: number;
  };
  agents: {
    userId: string;
    fullName: string;
    email: string;
    openTickets: number;
  }[];
}

export interface SupportReportResponse {
  fromDate: string;
  toDate: string;
  windowDays: number;
  totals: {
    createdTickets: number;
    resolvedTickets: number;
    avgFirstResponseMinutes: number;
    avgResolutionMinutes: number;
    firstResponseUnder60mPct: number;
    resolutionUnder24hPct: number;
  };
  daily: {
    date: string;
    createdTickets: number;
    resolvedTickets: number;
    avgFirstResponseMinutes: number;
    avgResolutionMinutes: number;
  }[];
  agents: {
    userId: string;
    fullName: string;
    email: string;
    assignedOpenTickets: number;
    resolvedTickets: number;
    avgFirstResponseMinutes: number;
  }[];
}

export interface AdminConsultationResponse {
  id: string;
  requesterName: string;
  requesterEmail: string;
  assignedUserName: string | null;
  assignedRole: string;
  coachType: string;
  preferredFormat: string;
  goal: string;
  status: string;
  scheduledFor: string | null;
  createdAt: string;
}

export interface AdminNutritionPlanResponse {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  goal: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  active: boolean;
  createdAt: string;
}

export interface AdminConsultationMessageResponse {
  id: string;
  consultationId: string;
  authorUserId: string | null;
  authorRole: string;
  authorName: string;
  messageText: string | null;
  attachmentUrl: string | null;
  attachmentKey: string | null;
  createdAt: string;
}

export interface AdminNutritionDiaryEntryResponse {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  entryDate: string;
  mealType: string;
  title: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  notes: string | null;
  createdAt: string;
}
