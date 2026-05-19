"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Dumbbell, Target, Play, CheckCircle } from "lucide-react";
import { Progress } from "../ui/progress";
import { Badge } from "../ui/badge";
import { workoutsApi, sessionsApi, exerciseAnalysesApi } from "@/lib/api";
import type { ExerciseAnalysisResponse } from "@/lib/api/exercise-analyses";
import type { WorkoutPlanResponse, SessionSummaryResponse } from "@/types/api";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

export function Workouts() {
  const [workouts, setWorkouts] = useState<WorkoutPlanResponse[]>([]);
  const [history, setHistory] = useState<SessionSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('');
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisApplying, setAnalysisApplying] = useState(false);
  const [analysisSessionId, setAnalysisSessionId] = useState<string | null>(null);
  const [analyses, setAnalyses] = useState<ExerciseAnalysisResponse[]>([]);

  const fetchWorkouts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await workoutsApi.getAll(
        selectedDifficulty ? { difficulty: selectedDifficulty } : undefined
      );
      setWorkouts(data);
    } catch (error) {
      console.error('Failed to fetch workouts:', error);
      toast.error('Failed to load workouts');
    } finally {
      setLoading(false);
    }
  }, [selectedDifficulty]);

  const fetchHistory = useCallback(async () => {
    try {
      const data = await sessionsApi.getHistory(10, 0);
      setHistory(data);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    }
  }, []);

  useEffect(() => {
    void fetchWorkouts();
    void fetchHistory();
  }, [fetchHistory, fetchWorkouts]);

  const handleStartWorkout = async (workoutId: string) => {
    try {
      const session = await sessionsApi.startSession({ workoutPlanId: workoutId });
      toast.success('Workout session started!');
      // Navigate to AI camera with session and workout data
      window.location.href = `/ai-camera?sessionId=${session.id}&workoutId=${workoutId}`;
    } catch (error) {
      console.error('Failed to start workout:', error);
      toast.error('Failed to start workout');
    }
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
      console.error("Failed to load analyses:", error);
      toast.error("Failed to load AI analysis");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const applyAnalysis = async (analysisId: string) => {
    if (!analysisSessionId) return;
    try {
      setAnalysisApplying(true);
      await exerciseAnalysesApi.applyAsRecommendation(analysisSessionId, analysisId);
      toast.success("Applied for next workouts");
    } catch (error) {
      console.error("Failed to apply analysis:", error);
      toast.error("Failed to apply");
    } finally {
      setAnalysisApplying(false);
    }
  };

  if (loading) {
    const { LoadingSpinner } = require("@/components/ui/loading-spinner");
    return <LoadingSpinner />;
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Workouts</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          Browse plans, start sessions, and review your history.
        </p>
      </div>

      <Tabs defaultValue="browse" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="browse">
            <Dumbbell className="h-4 w-4 mr-2" />
            Plans
          </TabsTrigger>
          <TabsTrigger value="history">
            <Target className="h-4 w-4 mr-2" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="space-y-6">
          {/* Filter */}
          <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
            <CardContent className="pt-6">
              <div className="flex gap-2">
                <Button
                  variant={selectedDifficulty === '' ? 'default' : 'outline'}
                  onClick={() => setSelectedDifficulty('')}
                  size="sm"
                >
                  All
                </Button>
                <Button
                  variant={selectedDifficulty === 'BEGINNER' ? 'default' : 'outline'}
                  onClick={() => setSelectedDifficulty('BEGINNER')}
                  size="sm"
                >
                  Beginner
                </Button>
                <Button
                  variant={selectedDifficulty === 'INTERMEDIATE' ? 'default' : 'outline'}
                  onClick={() => setSelectedDifficulty('INTERMEDIATE')}
                  size="sm"
                >
                  Intermediate
                </Button>
                <Button
                  variant={selectedDifficulty === 'ADVANCED' ? 'default' : 'outline'}
                  onClick={() => setSelectedDifficulty('ADVANCED')}
                  size="sm"
                >
                  Advanced
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Workouts Grid */}
          {workouts.length > 0 ? (
            <div className="grid gap-4 md:gap-6">
              {workouts.map((workout) => (
                <Card
                  key={workout.id}
                  className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl"
                >
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="text-xl font-semibold">{workout.name}</h3>
                          <Badge className="bg-[#3B82F6]">{workout.difficulty}</Badge>
                          {workout.category && (
                            <Badge variant="outline">{workout.category}</Badge>
                          )}
                        </div>
                        {workout.description && (
                          <p className="text-sm text-[#64748B] mb-2">{workout.description}</p>
                        )}
                        {workout.durationMinutes && (
                          <p className="text-sm text-[#64748B]">
                            Duration: {workout.durationMinutes} minutes
                          </p>
                        )}
                      </div>
                      <Button
                        className="gradient-primary text-white"
                        onClick={() => handleStartWorkout(workout.id)}
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Start Workout
                      </Button>
                    </div>

                      <div className="space-y-2">
                        <h4 className="font-medium text-sm">Exercises ({workout.exercises.length})</h4>
                      {workout.exercises.slice(0, 5).map((exercise) => (
                        <div
                          key={exercise.id}
                          className="flex justify-between items-center p-2 bg-[#F8FAFC] rounded-lg"
                        >
                          <span className="text-sm">{exercise.exerciseType}</span>
                          <span className="text-sm font-medium text-[#64748B]">
                            {exercise.sets} sets × {exercise.reps} reps
                          </span>
                        </div>
                      ))}
                      {workout.exercises.length > 5 && (
                        <p className="text-sm text-[#64748B] italic">
                          +{workout.exercises.length - 5} more exercises
                        </p>
                      )}
                    </div>

                    {workout.targetMuscles.length > 0 && (
                      <div className="mt-4 pt-4 border-t">
                        <p className="text-sm text-[#64748B]">
                          <strong>Target Muscles:</strong> {workout.targetMuscles.join(', ')}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No workout plans available yet.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Check back later for new training programs!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          {history.length > 0 ? (
            <div className="grid gap-4 md:gap-6">
              {history.map((session) => (
                <Card key={session.id} className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur">
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                      <div>
                        <h3 className="text-xl font-semibold mb-1">{session.workoutName}</h3>
                        <p className="text-sm text-[#64748B]">
                          {new Date(session.completedAt).toLocaleDateString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </p>
                      </div>
                      <div className="text-center">
                        <div className="text-3xl font-bold text-[#10B981]">
                          {Math.round(session.averageQuality)}
                        </div>
                        <div className="text-sm text-[#64748B]">Quality</div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span>Progress</span>
                          <span className="font-medium text-[#3B82F6]">
                            {Math.round((session.completedSets / session.totalSets) * 100)}%
                          </span>
                        </div>
                        <Progress value={(session.completedSets / session.totalSets) * 100} />
                      </div>

                      <div className="flex items-center justify-between text-sm pt-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 text-[#10B981]" />
                          <span>
                            {session.completedSets}/{session.totalSets} sets • {session.totalReps} reps
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-[#64748B]">{session.durationMinutes} min</div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openAnalysis(session.id)}
                          >
                            View AI analysis
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No workout history yet.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Start your first workout to see your progress!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={analysisOpen} onOpenChange={setAnalysisOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>AI Analysis</DialogTitle>
            <DialogDescription>
              Session: {analysisSessionId ?? "-"}
            </DialogDescription>
          </DialogHeader>

          {analysisLoading ? (
            <div className="text-sm text-muted-foreground">Loading...</div>
          ) : analyses.length === 0 ? (
            <div className="text-sm text-muted-foreground">No AI analysis saved for this session.</div>
          ) : (
            <div className="space-y-4">
              {analyses.map((a) => {
                const summary = (a.analysisData ?? {}) as any;
                const adjustments: any[] = Array.isArray(summary.adjustments) ? summary.adjustments : [];
                const recommendations: string[] = Array.isArray(summary.recommendations) ? summary.recommendations : [];
                const avgQuality = summary.average_quality ?? summary.average_quality_score ?? a.averageQuality;
                const totalReps = summary.total_reps ?? a.totalReps;

                return (
                  <Card key={a.id}>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center justify-between">
                        <span className="capitalize">{a.exerciseType}</span>
                        <span className="text-sm text-muted-foreground">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </CardTitle>
                      <CardDescription>
                        Total reps: {totalReps ?? 0} • Avg quality: {Math.round(avgQuality ?? 0)}%
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          disabled={analysisApplying}
                          onClick={() => applyAnalysis(a.id)}
                        >
                          Apply for next workouts
                        </Button>
                      </div>
                      {adjustments.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-medium">Adjustments</div>
                          <div className="space-y-2">
                            {adjustments.map((adj, idx) => (
                              <div key={idx} className="rounded-md border p-3">
                                <div className="text-sm font-semibold">
                                  {adj.title ?? adj.category ?? "Adjustment"}
                                </div>
                                {adj.description && (
                                  <div className="text-sm text-muted-foreground">{adj.description}</div>
                                )}
                                {adj.action && (
                                  <div className="text-sm mt-1">{adj.action}</div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {recommendations.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-medium">Recommendations</div>
                          <ul className="list-disc pl-5 text-sm space-y-1">
                            {recommendations.map((r, idx) => (
                              <li key={idx}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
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
