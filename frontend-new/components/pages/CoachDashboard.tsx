"use client";

import { useEffect, useState } from "react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { Calendar, CheckCircle, MessageSquare, Users } from "lucide-react";
import { coachApi, consultationsApi, workoutsApi } from "@/lib/api";
import type { CoachClientDetailResponse, CoachClientSummaryResponse, CoachDashboardResponse, WorkoutPlanResponse } from "@/types/api";
import { LoadingSpinner } from "../ui/loading-spinner";
import { EmptyState } from "../ui/empty-state";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";
import { Alert, AlertDescription } from "../ui/alert";

export function CoachDashboard() {
  const { t, localeTag } = useI18n();
  const [dashboard, setDashboard] = useState<CoachDashboardResponse | null>(null);
  const [clients, setClients] = useState<CoachClientSummaryResponse[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [clientDetail, setClientDetail] = useState<CoachClientDetailResponse | null>(null);
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [slotSaving, setSlotSaving] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [programSaving, setProgramSaving] = useState(false);
  const [slotForm, setSlotForm] = useState({
    coachType: "fitness",
    preferredFormat: "video",
    startsAt: "",
    endsAt: "",
    notes: "",
  });
  const [noteForm, setNoteForm] = useState({ title: "", body: "" });
  const [taskForm, setTaskForm] = useState({ title: "", description: "", dueAt: "" });
  const [programForm, setProgramForm] = useState({ workoutPlanId: "", notes: "", startsAt: "", endsAt: "" });
  const [slotError, setSlotError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [programError, setProgramError] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        const [dashboardData, clientData, plans] = await Promise.all([coachApi.getDashboard(), coachApi.getClients(), workoutsApi.getAll()]);
        setDashboard(dashboardData);
        setClients(clientData);
        setWorkoutPlans(plans);
        setSelectedClientId((current) => current ?? clientData[0]?.userId ?? null);
      } catch (error) {
        console.error("Failed to load coach dashboard:", error);
        toast.error(t("coach.toast.load_workspace_failed"));
      } finally {
        setLoading(false);
      }
    };

    void loadDashboard();
  }, []);

  useEffect(() => {
    const loadDetail = async () => {
      if (!selectedClientId) {
        setClientDetail(null);
        return;
      }
      try {
        setDetailLoading(true);
        const detail = await coachApi.getClient(selectedClientId);
        setClientDetail(detail);
      } catch (error) {
        console.error("Failed to load coach client detail:", error);
        toast.error(t("coach.toast.load_client_failed"));
      } finally {
        setDetailLoading(false);
      }
    };

    void loadDetail();
  }, [selectedClientId]);

  const handleCreateSlot = async () => {
    setSlotError(null);
    if (!slotForm.startsAt || !slotForm.endsAt) {
      const msg = t("coach.toast.slot_times_required");
      setSlotError(msg);
      toast.error(msg);
      return;
    }

    try {
      setSlotSaving(true);
      await consultationsApi.createSlot({
        coachType: slotForm.coachType,
        preferredFormat: slotForm.preferredFormat,
        startsAt: new Date(slotForm.startsAt).toISOString(),
        endsAt: new Date(slotForm.endsAt).toISOString(),
        notes: slotForm.notes.trim() || undefined,
      });
      setSlotForm((current) => ({ ...current, startsAt: "", endsAt: "", notes: "" }));
      toast.success(t("coach.toast.slot_created"));
    } catch (error) {
      console.error("Failed to create coach slot:", error);
      toast.error(t("coach.toast.slot_create_failed"));
    } finally {
      setSlotSaving(false);
    }
  };

  const refreshSelectedClient = async () => {
    if (!selectedClientId) return;
    const detail = await coachApi.getClient(selectedClientId);
    setClientDetail(detail);
  };

  const handleCreateNote = async () => {
    setNoteError(null);
    if (!selectedClientId || !noteForm.title.trim() || !noteForm.body.trim()) {
      const msg = t("coach.toast.note_fill_required");
      setNoteError(msg);
      toast.error(msg);
      return;
    }
    try {
      setNoteSaving(true);
      await coachApi.createClientNote(selectedClientId, {
        title: noteForm.title.trim(),
        body: noteForm.body.trim(),
      });
      setNoteForm({ title: "", body: "" });
      await refreshSelectedClient();
      toast.success(t("coach.toast.note_saved"));
    } catch (error) {
      console.error("Failed to create coach note:", error);
      toast.error(t("coach.toast.note_save_failed"));
    } finally {
      setNoteSaving(false);
    }
  };

  const handleCreateTask = async () => {
    setTaskError(null);
    if (!selectedClientId || !taskForm.title.trim()) {
      const msg = t("coach.toast.task_title_required");
      setTaskError(msg);
      toast.error(msg);
      return;
    }
    try {
      setTaskSaving(true);
      await coachApi.createClientTask(selectedClientId, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || undefined,
        dueAt: taskForm.dueAt ? new Date(taskForm.dueAt).toISOString() : undefined,
      });
      setTaskForm({ title: "", description: "", dueAt: "" });
      await refreshSelectedClient();
      toast.success(t("coach.toast.task_created"));
    } catch (error) {
      console.error("Failed to create coach task:", error);
      toast.error(t("coach.toast.task_create_failed"));
    } finally {
      setTaskSaving(false);
    }
  };

  const handleTaskStatus = async (taskId: string, status: string) => {
    try {
      await coachApi.updateClientTask(taskId, { status });
      await refreshSelectedClient();
    } catch (error) {
      console.error("Failed to update task status:", error);
      toast.error(t("coach.toast.task_update_failed"));
    }
  };

  const handleAssignProgram = async () => {
    setProgramError(null);
    if (!selectedClientId || !programForm.workoutPlanId) {
      const msg = t("coach.toast.program_select_plan");
      setProgramError(msg);
      toast.error(msg);
      return;
    }

    try {
      setProgramSaving(true);
      await coachApi.createClientProgram(selectedClientId, {
        workoutPlanId: programForm.workoutPlanId,
        notes: programForm.notes.trim() || undefined,
        startsAt: programForm.startsAt || undefined,
        endsAt: programForm.endsAt || undefined,
      });
      setProgramForm({ workoutPlanId: "", notes: "", startsAt: "", endsAt: "" });
      await refreshSelectedClient();
      toast.success(t("coach.toast.program_assigned"));
    } catch (error) {
      console.error("Failed to assign client program:", error);
      toast.error(t("coach.toast.program_assign_failed"));
    } finally {
      setProgramSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!dashboard) {
    return <EmptyState icon={Users} title={t("coach.empty.title")} description={t("coach.empty.description")} />;
  }

  const { stats, recentWorkouts, consultations, scheduledConsultations } = dashboard;

  return (
    <div className="space-y-6">
      <div>
        <h1>{t("coach.title")}</h1>
        <p className="text-[#64748B]">{t("coach.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
        <StatCard icon={Users} color="text-[#3B82F6]" bg="bg-[#3B82F6]/10" value={stats.activeClients} label={t("coach.stats.active_clients")} />
        <StatCard icon={MessageSquare} color="text-[#F59E0B]" bg="bg-[#F59E0B]/10" value={stats.pendingConsultations} label={t("coach.stats.pending_consultations")} />
        <StatCard icon={Calendar} color="text-[#22D3EE]" bg="bg-[#22D3EE]/10" value={stats.scheduledConsultations} label={t("coach.stats.scheduled_sessions")} />
        <StatCard icon={CheckCircle} color="text-[#10B981]" bg="bg-[#10B981]/10" value={stats.completedSessions} label={t("coach.stats.completed_sessions")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("coach.slot.title")}</CardTitle>
            <CardDescription>{t("coach.slot.description")}</CardDescription>
          </CardHeader>
	          <CardContent className="space-y-4">
	            {slotError && (
	              <Alert variant="destructive">
	                <AlertDescription>{slotError}</AlertDescription>
	              </Alert>
	            )}
	            <div className="grid gap-4 md:grid-cols-2">
	              <div>
	                <Label>{t("coach.slot.coach_type")}</Label>
	                <Select value={slotForm.coachType} onValueChange={(value) => setSlotForm((current) => ({ ...current, coachType: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fitness">{t("coach.slot.coach_type.fitness")}</SelectItem>
                    <SelectItem value="nutrition">{t("coach.slot.coach_type.nutrition")}</SelectItem>
                    <SelectItem value="recovery">{t("coach.slot.coach_type.recovery")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("coach.slot.format")}</Label>
                <Select value={slotForm.preferredFormat} onValueChange={(value) => setSlotForm((current) => ({ ...current, preferredFormat: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">{t("coach.slot.format.video")}</SelectItem>
                    <SelectItem value="chat">{t("coach.slot.format.chat")}</SelectItem>
                    <SelectItem value="program-review">{t("coach.slot.format.program_review")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="slot-start">{t("coach.slot.start")}</Label>
	                <Input
	                  id="slot-start"
	                  type="datetime-local"
	                  className="mt-1"
	                  value={slotForm.startsAt}
	                  onChange={(e) => {
	                    setSlotForm((current) => ({ ...current, startsAt: e.target.value }));
	                    if (slotError) setSlotError(null);
	                  }}
	                  aria-invalid={slotError && !slotForm.startsAt ? true : undefined}
	                />
	              </div>
	              <div>
	                <Label htmlFor="slot-end">{t("coach.slot.end")}</Label>
	                <Input
	                  id="slot-end"
	                  type="datetime-local"
	                  className="mt-1"
	                  value={slotForm.endsAt}
	                  onChange={(e) => {
	                    setSlotForm((current) => ({ ...current, endsAt: e.target.value }));
	                    if (slotError) setSlotError(null);
	                  }}
	                  aria-invalid={slotError && !slotForm.endsAt ? true : undefined}
	                />
	              </div>
	            </div>

            <div>
              <Label htmlFor="slot-notes">{t("coach.slot.notes")}</Label>
	              <Textarea
	                id="slot-notes"
	                className="mt-1"
	                value={slotForm.notes}
	                onChange={(e) => {
	                  setSlotForm((current) => ({ ...current, notes: e.target.value }));
	                  if (slotError) setSlotError(null);
	                }}
	                placeholder={t("coach.slot.notes_placeholder")}
	              />
	            </div>

            <Button className="gradient-primary text-white" onClick={handleCreateSlot} disabled={slotSaving}>
              {slotSaving ? t("coach.slot.publishing") : t("coach.slot.publish")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("coach.schedule.title")}</CardTitle>
            <CardDescription>{t("coach.schedule.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {scheduledConsultations.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("coach.schedule.empty")}</p>
            ) : (
              scheduledConsultations.map((session) => (
                <div key={session.id} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">{session.requesterName}</div>
                      <div className="text-sm text-[#64748B]">{session.goal}</div>
                    </div>
                    <Badge variant="outline">{session.preferredFormat}</Badge>
                  </div>
                  <div className="mt-2 text-sm text-[#64748B]">
                    {session.scheduledFor ? new Date(session.scheduledFor).toLocaleString(localeTag) : t("coach.schedule.pending_time")}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("coach.clients.title")}</CardTitle>
            <CardDescription>{t("coach.clients.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {clients.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("coach.clients.empty")}</p>
            ) : (
              clients.map((client) => (
                <button
                  key={client.userId}
                  type="button"
                  onClick={() => setSelectedClientId(client.userId)}
                  className={`w-full rounded-xl border p-4 text-left ${
                    client.userId === selectedClientId ? "border-[#3B82F6] bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{client.clientName}</div>
                    <Badge variant="outline">{client.pendingConsultations} {t("coach.clients.pending_suffix")}</Badge>
                  </div>
                  <div className="mt-1 text-sm text-[#64748B]">{client.email}</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#64748B]">
                    <span>{client.completedWorkouts} {t("coach.clients.workouts_suffix")}</span>
                    <span>{Math.round(client.averageQuality)}% {t("coach.clients.quality_suffix")}</span>
                    <span>{client.currentCalories ?? t("coach.clients.no")} {t("coach.clients.kcal_plan_suffix")}</span>
                    <span>{client.primaryGoal || t("coach.clients.no_goal")}</span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("coach.workspace.title")}</CardTitle>
            <CardDescription>{t("coach.workspace.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {detailLoading ? (
              <LoadingSpinner />
            ) : !clientDetail ? (
              <p className="text-sm text-[#64748B]">{t("coach.workspace.select_client")}</p>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-3">
                  <DetailTile label={t("coach.detail.primary_goal")} value={clientDetail.client.primaryGoal || t("coach.detail.not_set")} />
                  <DetailTile label={t("coach.detail.fitness_level")} value={clientDetail.client.fitnessLevel || t("coach.detail.not_set")} />
                  <DetailTile label={t("coach.detail.active_nutrition")} value={clientDetail.client.currentCalories ? `${clientDetail.client.currentCalories} kcal` : t("coach.detail.no_plan")} />
                </div>

	                <section className="space-y-4">
	                  <div className="flex items-center justify-between gap-3">
	                    <h3 className="font-semibold">{t("coach.programming.title")}</h3>
                    {clientDetail.programs.find((program) => program.status === "ACTIVE") ? (
                      <Badge variant="outline">{t("coach.programming.active")}</Badge>
                    ) : (
                      <Badge variant="outline">{t("coach.programming.no_active_program")}</Badge>
                    )}
	                  </div>
	                  {programError && (
	                    <Alert variant="destructive">
	                      <AlertDescription>{programError}</AlertDescription>
	                    </Alert>
	                  )}
	
	                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
	                    <div>
	                      <Label>{t("coach.programming.workout_plan")}</Label>
	                      <Select
	                        value={programForm.workoutPlanId}
	                        onValueChange={(value) => {
	                          setProgramForm((current) => ({ ...current, workoutPlanId: value }));
	                          if (programError) setProgramError(null);
	                        }}
	                      >
	                        <SelectTrigger className="mt-1">
	                          <SelectValue placeholder={t("coach.programming.workout_plan_placeholder")} />
	                        </SelectTrigger>
                        <SelectContent>
                          {workoutPlans.length === 0 ? <SelectItem value="__none__" disabled>{t("coach.programming.no_plans")}</SelectItem> : null}
                          {workoutPlans.map((plan) => (
                            <SelectItem key={plan.id} value={plan.id}>
                              {plan.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
	                      </Select>
	                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      <div>
                        <Label>{t("coach.programming.start")}</Label>
	                        <Input
	                          type="date"
	                          className="mt-1"
	                          value={programForm.startsAt}
	                          onChange={(e) => {
	                            setProgramForm((current) => ({ ...current, startsAt: e.target.value }));
	                            if (programError) setProgramError(null);
	                          }}
	                        />
	                      </div>
	                      <div>
	                        <Label>{t("coach.programming.end")}</Label>
	                        <Input
	                          type="date"
	                          className="mt-1"
	                          value={programForm.endsAt}
	                          onChange={(e) => {
	                            setProgramForm((current) => ({ ...current, endsAt: e.target.value }));
	                            if (programError) setProgramError(null);
	                          }}
	                        />
	                      </div>
	                    </div>
                    <div className="flex items-end">
	                      <Button onClick={handleAssignProgram} disabled={programSaving || !selectedClientId}>
	                        {programSaving ? t("coach.programming.assigning") : t("coach.programming.assign")}
	                      </Button>
	                    </div>
	                  </div>
	                  <Textarea
	                    placeholder={t("coach.programming.notes_placeholder")}
	                    value={programForm.notes}
	                    onChange={(e) => {
	                      setProgramForm((current) => ({ ...current, notes: e.target.value }));
	                      if (programError) setProgramError(null);
	                    }}
	                  />

                  <div className="space-y-3">
                    {clientDetail.programs.length === 0 ? (
                      <p className="text-sm text-[#64748B]">{t("coach.programming.empty")}</p>
                    ) : (
                      clientDetail.programs.slice(0, 6).map((program) => (
                        <div key={program.id} className="rounded-xl border p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium">{program.workoutName}</div>
                            <Badge variant="outline">{program.status}</Badge>
                          </div>
                          <div className="mt-1 text-sm text-[#64748B]">
                            {t("coach.programming.assigned")}: {new Date(program.assignedAt).toLocaleString(localeTag)}
                            {program.startsAt ? ` • ${t("coach.programming.start")}: ${program.startsAt}` : ""}
                            {program.endsAt ? ` • ${t("coach.programming.end")}: ${program.endsAt}` : ""}
                          </div>
                          {program.notes ? <div className="mt-2 text-sm text-[#475569]">{program.notes}</div> : null}
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">{t("coach.consultations.title")}</h3>
                  {clientDetail.consultations.length === 0 ? (
                    <p className="text-sm text-[#64748B]">{t("coach.consultations.empty")}</p>
                  ) : (
                    clientDetail.consultations.slice(0, 6).map((consultation) => (
                      <div key={consultation.id} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">{consultation.goal}</div>
                          <Badge variant="outline">{consultation.status}</Badge>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {consultation.coachType} • {consultation.preferredFormat}
                        </div>
                        <div className="mt-1 text-xs text-[#64748B]">
                          {consultation.scheduledFor
                            ? `${t("coach.consultations.scheduled")}: ${new Date(consultation.scheduledFor).toLocaleString(localeTag)}`
                            : t("coach.consultations.no_booking")}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">{t("coach.recent_workouts.title")}</h3>
                  {clientDetail.recentWorkouts.length === 0 ? (
                    <p className="text-sm text-[#64748B]">{t("coach.recent_workouts.empty")}</p>
                  ) : (
                    clientDetail.recentWorkouts.map((workout) => (
                      <div key={workout.sessionId} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">{workout.workoutName}</div>
                          <span className="text-sm text-[#64748B]">{Math.round(workout.averageQuality)}%</span>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {workout.totalReps} {t("coach.recent_workouts.reps")} • {new Date(workout.completedAt).toLocaleString(localeTag)}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">{t("coach.nutrition_history.title")}</h3>
                  {clientDetail.nutritionHistory.length === 0 ? (
                    <p className="text-sm text-[#64748B]">{t("coach.nutrition_history.empty")}</p>
                  ) : (
                    clientDetail.nutritionHistory.slice(0, 6).map((plan) => (
                      <div key={plan.id} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">
                            {plan.calories} kcal • {plan.goal}
                          </div>
                          <Badge variant="outline">{plan.active ? t("coach.nutrition_history.active") : t("coach.nutrition_history.history")}</Badge>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {plan.protein}P / {plan.carbs}C / {plan.fats}F • {new Date(plan.createdAt).toLocaleDateString(localeTag)}
                        </div>
                      </div>
                    ))
                  )}
                </section>

	                <section className="space-y-4">
	                  <h3 className="font-semibold">{t("coach.notes.title")}</h3>
	                  {noteError && (
	                    <Alert variant="destructive">
	                      <AlertDescription>{noteError}</AlertDescription>
	                    </Alert>
	                  )}
	                  <div className="grid gap-3">
	                    <Input
	                      placeholder={t("coach.notes.title_placeholder")}
	                      value={noteForm.title}
	                      onChange={(e) => {
	                        setNoteForm((current) => ({ ...current, title: e.target.value }));
	                        if (noteError) setNoteError(null);
	                      }}
	                      aria-invalid={noteError && !noteForm.title.trim() ? true : undefined}
	                    />
	                    <Textarea
	                      placeholder={t("coach.notes.body_placeholder")}
	                      value={noteForm.body}
	                      onChange={(e) => {
	                        setNoteForm((current) => ({ ...current, body: e.target.value }));
	                        if (noteError) setNoteError(null);
	                      }}
	                      aria-invalid={noteError && !noteForm.body.trim() ? true : undefined}
	                    />
	                    <Button onClick={handleCreateNote} disabled={noteSaving}>
	                      {noteSaving ? t("common.saving") : t("coach.notes.add")}
	                    </Button>
	                  </div>
                  <div className="space-y-3">
                    {clientDetail.notes.length === 0 ? (
                      <p className="text-sm text-[#64748B]">{t("coach.notes.empty")}</p>
                    ) : (
                      clientDetail.notes.map((note) => (
                        <div key={note.id} className="rounded-xl border p-4">
                          <div className="font-medium">{note.title}</div>
                          <div className="mt-1 text-sm text-[#475569]">{note.body}</div>
                          <div className="mt-2 text-xs text-[#64748B]">{new Date(note.createdAt).toLocaleString(localeTag)}</div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

	                <section className="space-y-4">
	                  <h3 className="font-semibold">{t("coach.tasks.title")}</h3>
	                  {taskError && (
	                    <Alert variant="destructive">
	                      <AlertDescription>{taskError}</AlertDescription>
	                    </Alert>
	                  )}
	                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
	                    <Input
	                      placeholder={t("coach.tasks.title_placeholder")}
	                      value={taskForm.title}
	                      onChange={(e) => {
	                        setTaskForm((current) => ({ ...current, title: e.target.value }));
	                        if (taskError) setTaskError(null);
	                      }}
	                      aria-invalid={taskError && !taskForm.title.trim() ? true : undefined}
	                    />
	                    <Input
	                      type="datetime-local"
	                      value={taskForm.dueAt}
	                      onChange={(e) => {
	                        setTaskForm((current) => ({ ...current, dueAt: e.target.value }));
	                        if (taskError) setTaskError(null);
	                      }}
	                    />
	                    <Button onClick={handleCreateTask} disabled={taskSaving}>{taskSaving ? t("common.saving") : t("coach.tasks.add")}</Button>
	                  </div>
	                  <Textarea
	                    placeholder={t("coach.tasks.description_placeholder")}
	                    value={taskForm.description}
	                    onChange={(e) => {
	                      setTaskForm((current) => ({ ...current, description: e.target.value }));
	                      if (taskError) setTaskError(null);
	                    }}
	                  />
                  <div className="space-y-3">
                    {clientDetail.tasks.length === 0 ? (
                      <p className="text-sm text-[#64748B]">{t("coach.tasks.empty")}</p>
                    ) : (
                      clientDetail.tasks.map((task) => (
                        <div key={task.id} className="rounded-xl border p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium">{task.title}</div>
                            <Badge variant="outline">{task.status}</Badge>
                          </div>
                          {task.description ? <div className="mt-1 text-sm text-[#475569]">{task.description}</div> : null}
                          <div className="mt-2 flex items-center justify-between gap-3">
                            <div className="text-xs text-[#64748B]">
                              {task.dueAt ? `${t("coach.tasks.due")}: ${new Date(task.dueAt).toLocaleString(localeTag)}` : t("coach.tasks.no_due_date")}
                            </div>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm" onClick={() => void handleTaskStatus(task.id, "OPEN")}>{t("coach.tasks.open")}</Button>
                              <Button variant="outline" size="sm" onClick={() => void handleTaskStatus(task.id, "DONE")}>{t("coach.tasks.done")}</Button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("coach.recent_client_workouts.title")}</CardTitle>
            <CardDescription>{t("coach.recent_client_workouts.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentWorkouts.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("coach.recent_client_workouts.empty")}</p>
            ) : (
              recentWorkouts.map((workout) => (
                <div key={workout.sessionId} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{workout.clientName}</div>
                    <span className="text-sm text-[#64748B]">{Math.round(workout.averageQuality)}%</span>
                  </div>
                  <div className="mt-1 text-sm text-[#64748B]">
                    {workout.workoutName} • {workout.totalReps} {t("coach.recent_workouts.reps")} • {new Date(workout.completedAt).toLocaleString(localeTag)}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("coach.queue.title")}</CardTitle>
            <CardDescription>{t("coach.queue.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {consultations.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("coach.queue.empty")}</p>
            ) : (
              consultations.map((consultation) => (
                <div key={consultation.id} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{consultation.requesterName}</div>
                    <Badge variant="outline">{consultation.status}</Badge>
                  </div>
                  <div className="mt-1 text-sm text-[#64748B]">
                    {consultation.coachType} • {consultation.preferredFormat}
                  </div>
                  <div className="mt-1 text-sm text-[#1E293B]">{consultation.goal}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  color,
  bg,
  value,
  label,
}: {
  icon: typeof Users;
  color: string;
  bg: string;
  value: number;
  label: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-2 flex items-center justify-between">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${bg}`}>
            <Icon className={`h-6 w-6 ${color}`} />
          </div>
        </div>
        <div className={`text-3xl font-bold ${color}`}>{value}</div>
        <p className="mt-1 text-sm text-[#64748B]">{label}</p>
      </CardContent>
    </Card>
  );
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-[#F8FAFC] p-4">
      <div className="text-xs uppercase tracking-wide text-[#64748B]">{label}</div>
      <div className="mt-2 font-medium text-[#0F172A]">{value}</div>
    </div>
  );
}
