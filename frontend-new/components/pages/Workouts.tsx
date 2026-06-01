"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Dumbbell, Target, Upload, Download, CheckCircle, Play } from "lucide-react";
import { Progress } from "../ui/progress";
import { Badge } from "../ui/badge";
import { workoutsApi, sessionsApi, exerciseAnalysesApi } from "@/lib/api";
import type { ExerciseAnalysisResponse } from "@/lib/api/exercise-analyses";
import type { WorkoutPlanResponse, SessionSummaryResponse } from "@/types/api";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useI18n } from "@/contexts/I18nContext";

type GenerateForm = {
  goal: "weight-loss" | "muscle-gain" | "endurance" | "strength" | "general";
  durationWeeks: "4" | "8" | "12" | "16";
  daysPerWeek: "3" | "4" | "5" | "6";
  experience: "beginner" | "intermediate" | "advanced";
};

function normalizeText(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

function guessDifficulty(experience: GenerateForm["experience"]): string {
  if (experience === "beginner") return "beginner";
  if (experience === "advanced") return "hard";
  return "intermediate";
}

const EXERCISE_LABEL_KEYS: Record<string, string> = {
  squat: "ai.exercise.squat",
  pushup: "ai.exercise.pushup",
  lunge: "ai.exercise.lunge",
  plank: "ai.exercise.plank",
  deadlift: "ai.exercise.deadlift",
};

function scoreWorkout(workout: WorkoutPlanResponse, form: GenerateForm): number {
  // Higher is better.
  let score = 0;

  const diff = normalizeText(workout.difficulty);
  const goal = normalizeText(form.goal);
  const category = normalizeText(workout.category);
  const name = normalizeText(workout.name);
  const description = normalizeText(workout.description);

  const expectedDifficulty = guessDifficulty(form.experience);
  if (diff === expectedDifficulty) score += 6;
  if (diff.includes(expectedDifficulty)) score += 4;

  if (category && (category.includes(goal) || goal.includes(category))) score += 5;
  if (name.includes(goal)) score += 3;
  if (description.includes(goal)) score += 2;

  // Prefer plans with more exercises for higher frequency.
  const exercises = workout.exercises?.length ?? 0;
  if (form.daysPerWeek === "6" && exercises >= 8) score += 2;
  if (form.daysPerWeek === "3" && exercises <= 6) score += 1;

  // Prefer plans with duration hints if present.
  if (workout.durationMinutes && workout.durationMinutes >= 45) score += 1;

  return score;
}

export function Workouts() {
  const router = useRouter();
  const { t, localeTag } = useI18n();
  const [workouts, setWorkouts] = useState<WorkoutPlanResponse[]>([]);
  const [history, setHistory] = useState<SessionSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [generateForm, setGenerateForm] = useState<GenerateForm>({
    goal: "muscle-gain",
    durationWeeks: "8",
    daysPerWeek: "4",
    experience: "intermediate",
  });
  const [generatedPlanId, setGeneratedPlanId] = useState<string | null>(null);

  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisApplying, setAnalysisApplying] = useState(false);
  const [analysisSessionId, setAnalysisSessionId] = useState<string | null>(null);
  const [analyses, setAnalyses] = useState<ExerciseAnalysisResponse[]>([]);

  const getExerciseLabel = useCallback(
    (exerciseType: string) => {
      const value = String(exerciseType ?? "").trim();
      const key = EXERCISE_LABEL_KEYS[value.toLowerCase()];
      return key ? t(key) : value;
    },
    [t],
  );

  const fetchWorkouts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await workoutsApi.getAll();
      setWorkouts(data);
    } catch (error) {
      console.error("Failed to fetch workouts:", error);
      toast.error(t("workouts.toast.load_failed"));
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const data = await sessionsApi.getHistory(10, 0);
      setHistory(data);
    } catch (error) {
      console.error("Failed to fetch history:", error);
    }
  }, []);

  useEffect(() => {
    void fetchWorkouts();
    void fetchHistory();
  }, [fetchHistory, fetchWorkouts]);

  const generatedPlan = useMemo(() => {
    if (!generatedPlanId) return null;
    return workouts.find((w) => w.id === generatedPlanId) ?? null;
  }, [generatedPlanId, workouts]);

  const programCards = useMemo(() => {
    const sessionsByWorkout = new Map<string, number>();
    for (const session of history) {
      const key = normalizeText(session.workoutName);
      if (!key) continue;
      sessionsByWorkout.set(key, (sessionsByWorkout.get(key) ?? 0) + 1);
    }
    return workouts.map((workout) => {
      const completedCount = sessionsByWorkout.get(normalizeText(workout.name)) ?? 0;
      const progressValue = Math.min(100, completedCount * 15);
      return { workout, completedCount, progressValue };
    });
  }, [history, workouts]);

  const handleStartWorkout = async (workoutId: string) => {
    try {
      const session = await sessionsApi.startSession({ workoutPlanId: workoutId });
      toast.success(t("workouts.toast.session_started"));
      router.push(`/ai-camera?sessionId=${encodeURIComponent(session.id)}&workoutId=${encodeURIComponent(workoutId)}`);
    } catch (error) {
      console.error("Failed to start workout:", error);
      toast.error(t("workouts.toast.start_failed"));
    }
  };

  const handleGeneratePlan = () => {
    if (workouts.length === 0) {
      toast.error(t("workouts.toast.no_plans"));
      return;
    }

    const scored = workouts
      .map((workout) => ({ workout, score: scoreWorkout(workout, generateForm) }))
      .sort((a, b) => b.score - a.score);

    setGeneratedPlanId(scored[0]?.workout.id ?? workouts[0].id);
  };

  const openAnalysis = async (sessionId: string) => {
    try {
      setAnalysisSessionId(sessionId);
      setAnalyses([]);
      setAnalysisOpen(true);
      setAnalysisLoading(true);
      const data = await exerciseAnalysesApi.listForSession(sessionId);
      setAnalyses(data);
    } catch (error) {
      console.error("Failed to load AI analysis", error);
      toast.error(t("workouts.toast.analysis_load_failed"));
    } finally {
      setAnalysisLoading(false);
    }
  };

  const applyAnalysis = async (analysisId: string) => {
    if (!analysisSessionId) return;
    try {
      setAnalysisApplying(true);
      await exerciseAnalysesApi.applyAsRecommendation(analysisSessionId, analysisId);
      toast.success(t("workouts.toast.analysis_applied"));
    } catch (error) {
      console.error("Failed to apply analysis:", error);
      toast.error(t("workouts.toast.analysis_apply_failed"));
    } finally {
      setAnalysisApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold mb-2">{t("workouts.title")}</h1>
          <p className="text-sm md:text-base text-[#64748B]">{t("workouts.subtitle")}</p>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">{t("workouts.loading")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{t("workouts.title")}</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">{t("workouts.subtitle_long")}</p>
      </div>

      <Tabs defaultValue="generate" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="generate">
            <Target className="h-4 w-4 mr-2" />
            {t("workouts.tabs.generate")}
          </TabsTrigger>
          <TabsTrigger value="programs">
            <Dumbbell className="h-4 w-4 mr-2" />
            {t("workouts.tabs.programs")}
          </TabsTrigger>
          <TabsTrigger value="analysis">
            <Upload className="h-4 w-4 mr-2" />
            {t("workouts.tabs.analysis")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-6">
          <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
            <CardHeader>
              <CardTitle>{t("workouts.generate.title")}</CardTitle>
              <CardDescription>{t("workouts.generate.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <Label>{t("workouts.generate.goal")}</Label>
                  <Select value={generateForm.goal} onValueChange={(value) => setGenerateForm((cur) => ({ ...cur, goal: value as any }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weight-loss">{t("workouts.goals.weight_loss")}</SelectItem>
                      <SelectItem value="muscle-gain">{t("workouts.goals.muscle_gain")}</SelectItem>
                      <SelectItem value="endurance">{t("workouts.goals.endurance")}</SelectItem>
                      <SelectItem value="strength">{t("workouts.goals.strength")}</SelectItem>
                      <SelectItem value="general">{t("workouts.goals.general")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>{t("workouts.generate.duration")}</Label>
                  <Select value={generateForm.durationWeeks} onValueChange={(value) => setGenerateForm((cur) => ({ ...cur, durationWeeks: value as any }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="4">{t("workouts.duration.4w")}</SelectItem>
                      <SelectItem value="8">{t("workouts.duration.8w")}</SelectItem>
                      <SelectItem value="12">{t("workouts.duration.12w")}</SelectItem>
                      <SelectItem value="16">{t("workouts.duration.16w")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>{t("workouts.generate.days_per_week")}</Label>
                  <Select value={generateForm.daysPerWeek} onValueChange={(value) => setGenerateForm((cur) => ({ ...cur, daysPerWeek: value as any }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3">{t("workouts.days.3")}</SelectItem>
                      <SelectItem value="4">{t("workouts.days.4")}</SelectItem>
                      <SelectItem value="5">{t("workouts.days.5")}</SelectItem>
                      <SelectItem value="6">{t("workouts.days.6")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>{t("workouts.generate.experience")}</Label>
                  <Select value={generateForm.experience} onValueChange={(value) => setGenerateForm((cur) => ({ ...cur, experience: value as any }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">{t("workouts.experience.beginner")}</SelectItem>
                      <SelectItem value="intermediate">{t("workouts.experience.intermediate")}</SelectItem>
                      <SelectItem value="advanced">{t("workouts.experience.advanced")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button className="w-full gradient-primary text-white" onClick={handleGeneratePlan}>
                {t("workouts.generate.cta")}
              </Button>
            </CardContent>
          </Card>

          {generatedPlan ? (
            <Card className="border-2 border-[#3B82F6]">
              <CardHeader>
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <CardTitle>{generatedPlan.name}</CardTitle>
                    <CardDescription>{t("workouts.generated.subtitle")}</CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled>
                      <Download className="h-4 w-4 mr-2" />
                      {t("workouts.generated.download_pdf")}
                    </Button>
                    <Button className="gradient-primary text-white" size="sm" onClick={() => handleStartWorkout(generatedPlan.id)}>
                      <Play className="h-4 w-4 mr-2" />
                      {t("workouts.generated.start_ai_camera")}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{generatedPlan.difficulty}</Badge>
                  {generatedPlan.category ? <Badge variant="outline">{generatedPlan.category}</Badge> : null}
                  {generatedPlan.durationMinutes ? (
                    <span className="text-sm text-[#64748B]">
                          {t("workouts.generated.duration_minutes", { minutes: generatedPlan.durationMinutes })}
                    </span>
                  ) : null}
                </div>

                {generatedPlan.exercises.length === 0 ? (
                  <div className="text-sm text-muted-foreground">{t("workouts.generated.no_exercises")}</div>
                ) : (
                  <div className="space-y-2">
                    {generatedPlan.exercises
                      .slice()
                      .sort((a, b) => a.order - b.order)
	                      .map((exercise) => (
	                        <div key={exercise.id} className="flex justify-between items-center p-2 bg-[#F8FAFC] rounded-lg">
	                          <span className="text-sm">{getExerciseLabel(exercise.exerciseType)}</span>
	                          <span className="text-sm font-medium text-[#64748B]">
	                            {t("workouts.exercise.sets_reps", { sets: exercise.sets, reps: exercise.reps })}
	                          </span>
	                        </div>
	                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="programs" className="space-y-6">
          <div className="grid gap-6">
            {programCards.length === 0 ? (
              <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
	                <CardContent className="py-12 text-center">
	                  <p className="text-muted-foreground">{t("workouts.programs.empty")}</p>
	                </CardContent>
	              </Card>
            ) : (
              programCards.map(({ workout, completedCount, progressValue }) => (
                <Card key={workout.id} className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl">
                  <CardContent className="p-6">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold text-slate-900">{workout.name}</h3>
                          <Badge>{workout.difficulty}</Badge>
                          {workout.category ? <Badge variant="outline">{workout.category}</Badge> : null}
                        </div>
                        {workout.description ? <p className="mt-2 text-sm text-[#64748B] line-clamp-2">{workout.description}</p> : null}
                      </div>

	                      <Button className="gradient-primary text-white" onClick={() => handleStartWorkout(workout.id)}>
	                        <Play className="h-4 w-4 mr-2" />
	                        {t("workouts.programs.start")}
	                      </Button>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
	                      <div className="rounded-xl bg-[#F8FAFC] p-4">
	                        <div className="text-sm text-[#64748B]">{t("workouts.programs.sessions_completed")}</div>
	                        <div className="mt-1 text-2xl font-bold text-slate-900">{completedCount}</div>
	                      </div>
	                      <div className="rounded-xl bg-[#F8FAFC] p-4 md:col-span-2">
	                        <div className="flex items-center justify-between text-sm">
	                          <span className="text-[#64748B]">{t("workouts.programs.progress")}</span>
	                          <span className="font-medium text-slate-900">{progressValue}%</span>
	                        </div>
                        <Progress value={progressValue} className="mt-2 bg-[#3B82F6]/15" />
                      </div>
                    </div>

	                    <div className="mt-5 space-y-2">
	                      <div className="text-sm font-medium text-slate-900">
	                        {t("workouts.programs.exercises_count", { count: workout.exercises.length })}
	                      </div>
	                      {workout.exercises.slice(0, 5).map((exercise) => (
	                        <div key={exercise.id} className="flex justify-between items-center p-2 bg-[#F8FAFC] rounded-lg">
	                          <span className="text-sm">{getExerciseLabel(exercise.exerciseType)}</span>
	                          <span className="text-sm font-medium text-[#64748B]">
	                            {t("workouts.exercise.sets_reps", { sets: exercise.sets, reps: exercise.reps })}
	                          </span>
	                        </div>
	                      ))}
	                      {workout.exercises.length > 5 ? (
	                        <p className="text-sm text-[#64748B] italic">
	                          {t("workouts.programs.more_exercises", { count: workout.exercises.length - 5 })}
	                        </p>
	                      ) : null}
	                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-6">
          {history.length === 0 ? (
            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">{t("workouts.history.empty_title")}</p>
                <p className="mt-2 text-sm text-muted-foreground">{t("workouts.history.empty_subtitle")}</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:gap-6">
              {history.map((session) => (
                <Card key={session.id} className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur">
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                      <div>
                        <h3 className="text-lg font-semibold">{session.workoutName}</h3>
                        <p className="text-sm text-[#64748B] mt-1">
                          {t("workouts.history.completed_on", { date: new Date(session.completedAt).toLocaleDateString(localeTag) })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-[#10B981]" />
                        <span className="font-medium">
                          {t("workouts.history.avg_quality", { quality: session.averageQuality.toFixed(1) })}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center p-3 bg-[#F8FAFC] rounded-lg">
                        <p className="text-2xl font-bold text-[#3B82F6]">{session.completedSets}</p>
                        <p className="text-sm text-[#64748B]">{t("workouts.history.sets_completed")}</p>
                      </div>
                      <div className="text-center p-3 bg-[#F8FAFC] rounded-lg">
                        <p className="text-2xl font-bold text-[#10B981]">{session.totalReps}</p>
                        <p className="text-sm text-[#64748B]">{t("workouts.history.total_reps")}</p>
                      </div>
                      <div className="text-center p-3 bg-[#F8FAFC] rounded-lg">
                        <p className="text-2xl font-bold text-[#F59E0B]">{session.durationMinutes}</p>
                        <p className="text-sm text-[#64748B]">{t("workouts.history.minutes")}</p>
                      </div>
                      <div className="text-center p-3 bg-[#F8FAFC] rounded-lg">
                        <p className="text-2xl font-bold text-[#EF4444]">{((session.completedSets / session.totalSets) * 100).toFixed(0)}%</p>
                        <p className="text-sm text-[#64748B]">{t("workouts.history.completion")}</p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <Button variant="outline" onClick={() => openAnalysis(session.id)}>
                        {t("workouts.history.view_ai_analysis")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={analysisOpen} onOpenChange={setAnalysisOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("workouts.analysis.title")}</DialogTitle>
            <DialogDescription>{t("workouts.analysis.session", { id: analysisSessionId ?? "-" })}</DialogDescription>
          </DialogHeader>

          {analysisLoading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">{t("workouts.analysis.loading")}</div>
          ) : analyses.length === 0 ? (
            <div className="text-sm text-muted-foreground">{t("workouts.analysis.empty")}</div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-auto pr-1">
              {analyses.map((a) => {
                const summary = (a.analysisData ?? {}) as any;
                return (
                  <Card key={a.id} className="border">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">{a.exerciseType}</CardTitle>
                      <CardDescription>{new Date(a.createdAt).toLocaleString(localeTag)}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {summary?.overallScore != null ? (
                        <div className="text-sm">
                          <span className="font-medium">{t("workouts.analysis.overall")}:</span> {Number(summary.overallScore).toFixed(1)}
                        </div>
                      ) : null}
                      {summary?.feedback ? <div className="text-sm text-muted-foreground">{summary.feedback}</div> : null}
                      <div className="pt-2">
                        <Button size="sm" onClick={() => applyAnalysis(a.id)} disabled={analysisApplying}>
                          {t("workouts.analysis.apply")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
