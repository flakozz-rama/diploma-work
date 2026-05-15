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

export function CoachDashboard() {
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
        toast.error("Failed to load coach workspace");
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
        toast.error("Failed to load client detail");
      } finally {
        setDetailLoading(false);
      }
    };

    void loadDetail();
  }, [selectedClientId]);

  const handleCreateSlot = async () => {
    if (!slotForm.startsAt || !slotForm.endsAt) {
      toast.error("Set both start and end time.");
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
      toast.success("Availability slot created.");
    } catch (error) {
      console.error("Failed to create coach slot:", error);
      toast.error("Failed to create slot");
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
    if (!selectedClientId || !noteForm.title.trim() || !noteForm.body.trim()) {
      toast.error("Fill in note title and body.");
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
      toast.success("Coach note saved.");
    } catch (error) {
      console.error("Failed to create coach note:", error);
      toast.error("Failed to save coach note");
    } finally {
      setNoteSaving(false);
    }
  };

  const handleCreateTask = async () => {
    if (!selectedClientId || !taskForm.title.trim()) {
      toast.error("Task title is required.");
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
      toast.success("Coach task created.");
    } catch (error) {
      console.error("Failed to create coach task:", error);
      toast.error("Failed to create task");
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
      toast.error("Failed to update task");
    }
  };

  const handleAssignProgram = async () => {
    if (!selectedClientId || !programForm.workoutPlanId) {
      toast.error("Select a workout plan.");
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
      toast.success("Workout program assigned.");
    } catch (error) {
      console.error("Failed to assign client program:", error);
      toast.error("Failed to assign program");
    } finally {
      setProgramSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!dashboard) {
    return <EmptyState icon={Users} title="Coach dashboard unavailable" description="The coach workspace could not be loaded." />;
  }

  const { stats, recentWorkouts, consultations, scheduledConsultations } = dashboard;

  return (
    <div className="space-y-6">
      <div>
        <h1>Coach Workspace</h1>
        <p className="text-[#64748B]">Real clients, real nutrition history, consultation workflow, and scheduling</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
        <StatCard icon={Users} color="text-[#3B82F6]" bg="bg-[#3B82F6]/10" value={stats.activeClients} label="Active Clients" />
        <StatCard icon={MessageSquare} color="text-[#F59E0B]" bg="bg-[#F59E0B]/10" value={stats.pendingConsultations} label="Pending Consultations" />
        <StatCard icon={Calendar} color="text-[#22D3EE]" bg="bg-[#22D3EE]/10" value={stats.scheduledConsultations} label="Scheduled Sessions" />
        <StatCard icon={CheckCircle} color="text-[#10B981]" bg="bg-[#10B981]/10" value={stats.completedSessions} label="Completed Sessions" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Create Availability Slot</CardTitle>
            <CardDescription>Publish bookable coach slots directly from the coach workspace</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label>Coach Type</Label>
                <Select value={slotForm.coachType} onValueChange={(value) => setSlotForm((current) => ({ ...current, coachType: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fitness">Fitness</SelectItem>
                    <SelectItem value="nutrition">Nutrition</SelectItem>
                    <SelectItem value="recovery">Recovery</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Format</Label>
                <Select value={slotForm.preferredFormat} onValueChange={(value) => setSlotForm((current) => ({ ...current, preferredFormat: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="chat">Chat</SelectItem>
                    <SelectItem value="program-review">Program Review</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="slot-start">Start</Label>
                <Input
                  id="slot-start"
                  type="datetime-local"
                  className="mt-1"
                  value={slotForm.startsAt}
                  onChange={(e) => setSlotForm((current) => ({ ...current, startsAt: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="slot-end">End</Label>
                <Input
                  id="slot-end"
                  type="datetime-local"
                  className="mt-1"
                  value={slotForm.endsAt}
                  onChange={(e) => setSlotForm((current) => ({ ...current, endsAt: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="slot-notes">Notes</Label>
              <Textarea
                id="slot-notes"
                className="mt-1"
                value={slotForm.notes}
                onChange={(e) => setSlotForm((current) => ({ ...current, notes: e.target.value }))}
                placeholder="Example: camera from the side, 10 min warm-up review"
              />
            </div>

            <Button className="gradient-primary text-white" onClick={handleCreateSlot} disabled={slotSaving}>
              {slotSaving ? "Publishing..." : "Publish Slot"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Schedule</CardTitle>
            <CardDescription>Booked sessions currently assigned through the consultation workflow</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {scheduledConsultations.length === 0 ? (
              <p className="text-sm text-[#64748B]">No scheduled consultations yet.</p>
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
                    {session.scheduledFor ? new Date(session.scheduledFor).toLocaleString() : "Pending time"}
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
            <CardTitle>Client List</CardTitle>
            <CardDescription>Aggregated from consultations, workouts, and nutrition plans</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {clients.length === 0 ? (
              <p className="text-sm text-[#64748B]">No clients yet.</p>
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
                    <Badge variant="outline">{client.pendingConsultations} pending</Badge>
                  </div>
                  <div className="mt-1 text-sm text-[#64748B]">{client.email}</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#64748B]">
                    <span>{client.completedWorkouts} workouts</span>
                    <span>{Math.round(client.averageQuality)}% quality</span>
                    <span>{client.currentCalories ?? "No"} kcal plan</span>
                    <span>{client.primaryGoal || "No goal"}</span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Workspace</CardTitle>
            <CardDescription>Recent training, consultations, and nutrition history in one place</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {detailLoading ? (
              <LoadingSpinner />
            ) : !clientDetail ? (
              <p className="text-sm text-[#64748B]">Select a client to inspect details.</p>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-3">
                  <DetailTile label="Primary Goal" value={clientDetail.client.primaryGoal || "Not set"} />
                  <DetailTile label="Fitness Level" value={clientDetail.client.fitnessLevel || "Not set"} />
                  <DetailTile label="Active Nutrition" value={clientDetail.client.currentCalories ? `${clientDetail.client.currentCalories} kcal` : "No plan"} />
                </div>

                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Programming</h3>
                    {clientDetail.programs.find((program) => program.status === "ACTIVE") ? (
                      <Badge variant="outline">Active</Badge>
                    ) : (
                      <Badge variant="outline">No active program</Badge>
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                    <div>
                      <Label>Workout plan</Label>
                      <Select value={programForm.workoutPlanId} onValueChange={(value) => setProgramForm((current) => ({ ...current, workoutPlanId: value }))}>
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select workout plan" />
                        </SelectTrigger>
                        <SelectContent>
                          {workoutPlans.length === 0 ? <SelectItem value="__none__" disabled>No plans</SelectItem> : null}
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
                        <Label>Start</Label>
                        <Input type="date" className="mt-1" value={programForm.startsAt} onChange={(e) => setProgramForm((current) => ({ ...current, startsAt: e.target.value }))} />
                      </div>
                      <div>
                        <Label>End</Label>
                        <Input type="date" className="mt-1" value={programForm.endsAt} onChange={(e) => setProgramForm((current) => ({ ...current, endsAt: e.target.value }))} />
                      </div>
                    </div>
                    <div className="flex items-end">
                      <Button onClick={handleAssignProgram} disabled={programSaving || !selectedClientId}>
                        {programSaving ? "Assigning..." : "Assign"}
                      </Button>
                    </div>
                  </div>
                  <Textarea placeholder="Coach notes for this program (optional)" value={programForm.notes} onChange={(e) => setProgramForm((current) => ({ ...current, notes: e.target.value }))} />

                  <div className="space-y-3">
                    {clientDetail.programs.length === 0 ? (
                      <p className="text-sm text-[#64748B]">No assigned programs yet.</p>
                    ) : (
                      clientDetail.programs.slice(0, 6).map((program) => (
                        <div key={program.id} className="rounded-xl border p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium">{program.workoutName}</div>
                            <Badge variant="outline">{program.status}</Badge>
                          </div>
                          <div className="mt-1 text-sm text-[#64748B]">
                            Assigned: {new Date(program.assignedAt).toLocaleString()}
                            {program.startsAt ? ` • Start: ${program.startsAt}` : ""}
                            {program.endsAt ? ` • End: ${program.endsAt}` : ""}
                          </div>
                          {program.notes ? <div className="mt-2 text-sm text-[#475569]">{program.notes}</div> : null}
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">Consultations</h3>
                  {clientDetail.consultations.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No consultations for this client.</p>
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
                          {consultation.scheduledFor ? `Scheduled: ${new Date(consultation.scheduledFor).toLocaleString()}` : "No booking yet"}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">Recent Workouts</h3>
                  {clientDetail.recentWorkouts.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No completed workouts yet.</p>
                  ) : (
                    clientDetail.recentWorkouts.map((workout) => (
                      <div key={workout.sessionId} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">{workout.workoutName}</div>
                          <span className="text-sm text-[#64748B]">{Math.round(workout.averageQuality)}%</span>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {workout.totalReps} reps • {new Date(workout.completedAt).toLocaleString()}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-3">
                  <h3 className="font-semibold">Nutrition History</h3>
                  {clientDetail.nutritionHistory.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No nutrition plans saved yet.</p>
                  ) : (
                    clientDetail.nutritionHistory.slice(0, 6).map((plan) => (
                      <div key={plan.id} className="rounded-xl border p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">
                            {plan.calories} kcal • {plan.goal}
                          </div>
                          <Badge variant="outline">{plan.active ? "Active" : "History"}</Badge>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {plan.protein}P / {plan.carbs}C / {plan.fats}F • {new Date(plan.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-4">
                  <h3 className="font-semibold">Coach Notes</h3>
                  <div className="grid gap-3">
                    <Input placeholder="Note title" value={noteForm.title} onChange={(e) => setNoteForm((current) => ({ ...current, title: e.target.value }))} />
                    <Textarea placeholder="What should the coach remember about this client?" value={noteForm.body} onChange={(e) => setNoteForm((current) => ({ ...current, body: e.target.value }))} />
                    <Button onClick={handleCreateNote} disabled={noteSaving}>
                      {noteSaving ? "Saving..." : "Add Coach Note"}
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {clientDetail.notes.length === 0 ? (
                      <p className="text-sm text-[#64748B]">No notes yet.</p>
                    ) : (
                      clientDetail.notes.map((note) => (
                        <div key={note.id} className="rounded-xl border p-4">
                          <div className="font-medium">{note.title}</div>
                          <div className="mt-1 text-sm text-[#475569]">{note.body}</div>
                          <div className="mt-2 text-xs text-[#64748B]">{new Date(note.createdAt).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="space-y-4">
                  <h3 className="font-semibold">Coach Tasks</h3>
                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                    <Input placeholder="Task title" value={taskForm.title} onChange={(e) => setTaskForm((current) => ({ ...current, title: e.target.value }))} />
                    <Input type="datetime-local" value={taskForm.dueAt} onChange={(e) => setTaskForm((current) => ({ ...current, dueAt: e.target.value }))} />
                    <Button onClick={handleCreateTask} disabled={taskSaving}>{taskSaving ? "Saving..." : "Add Task"}</Button>
                  </div>
                  <Textarea placeholder="Task description" value={taskForm.description} onChange={(e) => setTaskForm((current) => ({ ...current, description: e.target.value }))} />
                  <div className="space-y-3">
                    {clientDetail.tasks.length === 0 ? (
                      <p className="text-sm text-[#64748B]">No tasks yet.</p>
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
                              {task.dueAt ? `Due: ${new Date(task.dueAt).toLocaleString()}` : "No due date"}
                            </div>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm" onClick={() => void handleTaskStatus(task.id, "OPEN")}>Open</Button>
                              <Button variant="outline" size="sm" onClick={() => void handleTaskStatus(task.id, "DONE")}>Done</Button>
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
            <CardTitle>Recent Client Workouts</CardTitle>
            <CardDescription>Latest completed workouts available for review</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentWorkouts.length === 0 ? (
              <p className="text-sm text-[#64748B]">No completed workouts yet.</p>
            ) : (
              recentWorkouts.map((workout) => (
                <div key={workout.sessionId} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{workout.clientName}</div>
                    <span className="text-sm text-[#64748B]">{Math.round(workout.averageQuality)}%</span>
                  </div>
                  <div className="mt-1 text-sm text-[#64748B]">
                    {workout.workoutName} • {workout.totalReps} reps • {new Date(workout.completedAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Consultation Queue</CardTitle>
            <CardDescription>Requests currently waiting for coach action</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {consultations.length === 0 ? (
              <p className="text-sm text-[#64748B]">No consultations in queue.</p>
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
