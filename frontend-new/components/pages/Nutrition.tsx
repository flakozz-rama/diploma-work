"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Calculator, UtensilsCrossed } from "lucide-react";
import { Progress } from "../ui/progress";
import { Checkbox } from "../ui/checkbox";
import { nutritionApi, profileApi } from "@/lib/api";
import type {
  NutritionAiSessionDetailResponse,
  NutritionAiSessionSummaryResponse,
  NutritionOverviewResponse,
  NutritionPlanResponse,
} from "@/types/api";
import { toast } from "sonner";

export function Nutrition() {
  const [formData, setFormData] = useState({
    gender: "",
    age: "",
    height: "",
    weight: "",
    activity: "",
    goal: "",
  });
  const [overview, setOverview] = useState<NutritionOverviewResponse>({ currentPlan: null, history: [], diary: [] });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entrySaving, setEntrySaving] = useState(false);
  const [aiSessions, setAiSessions] = useState<NutritionAiSessionSummaryResponse[]>([]);
  const [selectedAiSessionId, setSelectedAiSessionId] = useState<string | null>(null);
  const [aiSessionDetail, setAiSessionDetail] = useState<NutritionAiSessionDetailResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiSending, setAiSending] = useState(false);
  const [aiMessage, setAiMessage] = useState("");
  const [entryForm, setEntryForm] = useState({
    entryDate: new Date().toISOString().slice(0, 10),
    mealType: "breakfast",
    title: "",
    calories: "",
    protein: "",
    carbs: "",
    fats: "",
    notes: "",
  });
  const [mealPlanGenerating, setMealPlanGenerating] = useState(false);
  const [mealPlanOverwrite, setMealPlanOverwrite] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [profile, nutrition, sessions] = await Promise.all([
          profileApi.getMyProfile(),
          nutritionApi.getMyPlans(),
          nutritionApi.getAiSessions(),
        ]);
        setOverview(nutrition);
        setAiSessions(sessions);
        setSelectedAiSessionId(sessions[0]?.id ?? null);
        const source = nutrition.currentPlan;
        setFormData({
          gender: source?.gender || profile.gender || "",
          age: source?.age ? String(source.age) : profile.nutritionAge ? String(profile.nutritionAge) : "",
          height: source?.heightCm ? String(source.heightCm) : profile.heightCm ? String(profile.heightCm) : "",
          weight: source?.weightKg ? String(source.weightKg) : profile.weightKg ? String(profile.weightKg) : "",
          activity: source?.activityLevel || profile.activityLevel || "",
          goal: source?.goal || profile.nutritionGoal || "",
        });
      } catch (error) {
        console.error("Failed to load nutrition data:", error);
        toast.error("Failed to load nutrition data");
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, []);

  useEffect(() => {
    const loadAiSession = async () => {
      if (!selectedAiSessionId) {
        setAiSessionDetail(null);
        setAiLoading(false);
        return;
      }
      try {
        setAiLoading(true);
        const detail = await nutritionApi.getAiSession(selectedAiSessionId);
        setAiSessionDetail(detail);
      } catch (error) {
        console.error("Failed to load AI nutrition session:", error);
        toast.error("Failed to load AI nutrition chat");
      } finally {
        setAiLoading(false);
      }
    };

    void loadAiSession();
  }, [selectedAiSessionId]);

  const handleCalculate = async () => {
    const { gender, age, height, weight, activity, goal } = formData;
    if (!gender || !age || !height || !weight || !activity || !goal) {
      toast.error("Fill in all fields before calculating.");
      return;
    }

    try {
      setSaving(true);
      const created = await nutritionApi.calculatePlan({
        gender,
        age: parseInt(age, 10),
        heightCm: parseInt(height, 10),
        weightKg: parseFloat(weight),
        activityLevel: activity,
        goal,
      });
      setOverview((current) => ({
        currentPlan: created,
        history: [created, ...current.history.filter((item) => item.id !== created.id).map((item) => ({ ...item, active: false }))],
        diary: current.diary,
      }));
      toast.success("Nutrition plan calculated and saved.");
    } catch (error) {
      console.error("Failed to calculate nutrition plan:", error);
      toast.error("Failed to calculate nutrition plan");
    } finally {
      setSaving(false);
    }
  };

  const result = overview.currentPlan;

  const handleAddEntry = async () => {
    if (!entryForm.title || !entryForm.calories || !entryForm.protein || !entryForm.carbs || !entryForm.fats) {
      toast.error("Fill in diary entry fields.");
      return;
    }
    try {
      setEntrySaving(true);
      await nutritionApi.addDiaryEntry({
        entryDate: entryForm.entryDate,
        mealType: entryForm.mealType,
        title: entryForm.title,
        calories: parseInt(entryForm.calories, 10),
        protein: parseInt(entryForm.protein, 10),
        carbs: parseInt(entryForm.carbs, 10),
        fats: parseInt(entryForm.fats, 10),
        notes: entryForm.notes || undefined,
      });
      const refreshed = await nutritionApi.getMyPlans();
      setOverview(refreshed);
      setEntryForm((current) => ({ ...current, title: "", calories: "", protein: "", carbs: "", fats: "", notes: "" }));
      toast.success("Nutrition diary entry added.");
    } catch (error) {
      console.error("Failed to add nutrition diary entry:", error);
      toast.error("Failed to add diary entry");
    } finally {
      setEntrySaving(false);
    }
  };

  const handleGenerateMealPlan = async () => {
    try {
      setMealPlanGenerating(true);
      await nutritionApi.generateMealPlan({ entryDate: entryForm.entryDate, overwrite: mealPlanOverwrite });
      const refreshed = await nutritionApi.getMyPlans();
      setOverview(refreshed);
      toast.success("Daily meal plan generated.");
    } catch (error: any) {
      console.error("Failed to generate meal plan:", error);
      const status = error?.response?.status;
      if (status === 409) {
        toast.error("Diary entries already exist for this date. Enable overwrite to replace them.");
      } else if (status === 400) {
        toast.error("Create an active nutrition plan first.");
      } else {
        toast.error("Failed to generate meal plan");
      }
    } finally {
      setMealPlanGenerating(false);
    }
  };

  const refreshAiSessions = async (nextSelectedId?: string) => {
    const sessions = await nutritionApi.getAiSessions();
    setAiSessions(sessions);
    if (nextSelectedId) {
      setSelectedAiSessionId(nextSelectedId);
    } else if (!selectedAiSessionId && sessions[0]) {
      setSelectedAiSessionId(sessions[0].id);
    }
  };

  const handleAiAction = async (action: string, message?: string) => {
    try {
      setAiSending(true);
      const detail = await nutritionApi.sendAiMessage({
        sessionId: selectedAiSessionId ?? undefined,
        message,
        action,
      });
      setAiSessionDetail(detail);
      setSelectedAiSessionId(detail.id);
      setAiMessage("");
      await refreshAiSessions(detail.id);
    } catch (error) {
      console.error("Failed to talk to AI nutritionist:", error);
      toast.error("Failed to get AI nutrition advice");
    } finally {
      setAiSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Nutrition</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          Calculate your daily needs and generate AI-powered meal plans.
        </p>
      </div>

      <Tabs defaultValue="calculator" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="calculator">
            <Calculator className="h-4 w-4 mr-2" />
            Calculator
          </TabsTrigger>
          <TabsTrigger value="mealplan">
            <UtensilsCrossed className="h-4 w-4 mr-2" />
            Meal Plan
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calculator" className="space-y-6">
      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>Calculate a Plan</CardTitle>
          <CardDescription>Send your inputs to the backend and store a versioned nutrition plan</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label>Gender</Label>
                <Select value={formData.gender} onValueChange={(value) => setFormData((current) => ({ ...current, gender: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="nutrition-age">Age</Label>
                <Input
                  id="nutrition-age"
                  type="number"
                  className="mt-1"
                  value={formData.age}
                  onChange={(e) => setFormData((current) => ({ ...current, age: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="nutrition-height">Height (cm)</Label>
                <Input
                  id="nutrition-height"
                  type="number"
                  className="mt-1"
                  value={formData.height}
                  onChange={(e) => setFormData((current) => ({ ...current, height: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="nutrition-weight">Weight (kg)</Label>
                <Input
                  id="nutrition-weight"
                  type="number"
                  className="mt-1"
                  value={formData.weight}
                  onChange={(e) => setFormData((current) => ({ ...current, weight: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label>Activity Level</Label>
                <Select value={formData.activity} onValueChange={(value) => setFormData((current) => ({ ...current, activity: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select activity level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sedentary">Sedentary</SelectItem>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="moderate">Moderate</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="very-active">Very Active</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Goal</Label>
                <Select value={formData.goal} onValueChange={(value) => setFormData((current) => ({ ...current, goal: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select a goal" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cut">Cut</SelectItem>
                    <SelectItem value="maintain">Maintain</SelectItem>
                    <SelectItem value="bulk">Bulk</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button className="w-full mt-4 gradient-primary text-white" onClick={handleCalculate} disabled={saving || loading}>
                <Calculator className="h-4 w-4 mr-2" />
                {saving ? "Calculating..." : "Calculate on Backend"}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setFormData({ gender: "", age: "", height: "", weight: "", activity: "", goal: "" })}
              >
                Clear Form
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {result ? <NutritionPlanCard plan={result} title="Active Nutrition Plan" /> : null}

      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>Plan History</CardTitle>
          <CardDescription>Previous calculated plans are stored and visible to coaching tools</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {overview.history.length === 0 ? (
            <p className="text-sm text-[#64748B]">No saved nutrition plans yet.</p>
          ) : (
            overview.history.map((plan) => (
              <div key={plan.id} className="rounded-xl border p-4">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="font-medium">
                      {plan.goal} • {plan.calories} kcal
                    </div>
                    <div className="text-sm text-[#64748B]">
                      {new Date(plan.createdAt).toLocaleString()} • {plan.protein}P / {plan.carbs}C / {plan.fats}F
                    </div>
                  </div>
                  <div className={`text-xs font-medium ${plan.active ? "text-[#10B981]" : "text-[#64748B]"}`}>
                    {plan.active ? "Active" : "Archived"}
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="mealplan" className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>AI Nutritionist Sessions</CardTitle>
            <CardDescription>Personalized GPT-backed nutrition conversations with token tracking</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" variant="outline" onClick={() => {
              setSelectedAiSessionId(null);
              setAiSessionDetail(null);
            }}>
              New AI Chat
            </Button>
            {aiSessions.length === 0 ? (
              <p className="text-sm text-[#64748B]">No AI nutrition sessions yet.</p>
            ) : (
              aiSessions.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => setSelectedAiSessionId(session.id)}
                  className={`w-full rounded-xl border p-4 text-left ${
                    selectedAiSessionId === session.id ? "border-[#3B82F6] bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="font-medium">{session.title}</div>
                  {session.lastMessagePreview ? (
                    <div className="mt-1 text-sm text-[#64748B]">{session.lastMessagePreview}</div>
                  ) : null}
                  <div className="mt-2 text-xs text-[#64748B]">{session.totalTokens} tokens</div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI Nutritionist</CardTitle>
            <CardDescription>Ask questions, analyze your diary, or request a weekly review</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("ANALYZE_DIARY")} disabled={aiSending}>
                Analyze Diary
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("GENERATE_PLAN")} disabled={aiSending}>
                Explain Plan
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("WEEKLY_REVIEW")} disabled={aiSending}>
                Weekly Review
              </Button>
            </div>

            <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl border p-3">
              {aiLoading ? (
                <p className="text-sm text-[#64748B]">Loading AI nutrition chat...</p>
              ) : !aiSessionDetail || aiSessionDetail.messages.length === 0 ? (
                <p className="text-sm text-[#64748B]">Start with a question or one of the quick actions above.</p>
              ) : (
                aiSessionDetail.messages.map((message) => (
                  <div key={message.id} className={`flex ${message.role === "ASSISTANT" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[90%] rounded-xl px-4 py-3 ${message.role === "ASSISTANT" ? "gradient-primary text-white" : "bg-[#F1F5F9]"}`}>
                      <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                      <div className={`mt-2 text-xs ${message.role === "ASSISTANT" ? "text-white/70" : "text-[#64748B]"}`}>
                        {message.messageType} • {new Date(message.createdAt).toLocaleString()}
                        {message.role === "ASSISTANT" ? ` • ${message.totalTokens} tokens` : ""}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid gap-2 md:grid-cols-[1fr_auto]">
              <Input
                placeholder="Ask the AI nutritionist anything about your plan, diary, hunger, timing, or adherence"
                value={aiMessage}
                onChange={(e) => setAiMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleAiAction("CHAT", aiMessage);
                  }
                }}
              />
              <Button onClick={() => void handleAiAction("CHAT", aiMessage)} disabled={aiSending || !aiMessage.trim()}>
                {aiSending ? "Sending..." : "Send"}
              </Button>
            </div>

            {aiSessionDetail ? (
              <div className="grid gap-3 md:grid-cols-4">
                <div className="rounded-xl border p-3">
                  <div className="text-xs uppercase text-[#64748B]">Prompt</div>
                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalPromptTokens}</div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-xs uppercase text-[#64748B]">Completion</div>
                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalCompletionTokens}</div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-xs uppercase text-[#64748B]">Total Tokens</div>
                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalTokens}</div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="text-xs uppercase text-[#64748B]">Est. Cost</div>
                  <div className="mt-1 text-lg font-semibold">${Number(aiSessionDetail.totalEstimatedCostUsd || 0).toFixed(4)}</div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Food Diary</CardTitle>
          <CardDescription>Log meals against your plan instead of keeping nutrition as static targets only</CardDescription>
        </CardHeader>
	      <CardContent className="space-y-6">
          <div className="rounded-xl border p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="font-medium">Meal planner</div>
                <div className="text-sm text-[#64748B]">Auto-generate a daily meal structure from your active plan macros.</div>
              </div>
              <Button onClick={handleGenerateMealPlan} disabled={mealPlanGenerating}>
                {mealPlanGenerating ? "Generating..." : "Generate day plan"}
              </Button>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Checkbox checked={mealPlanOverwrite} onCheckedChange={(value) => setMealPlanOverwrite(Boolean(value))} />
              <span className="text-sm text-[#64748B]">Overwrite existing entries for selected date</span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <Label htmlFor="entry-date">Date</Label>
              <Input id="entry-date" type="date" className="mt-1" value={entryForm.entryDate} onChange={(e) => setEntryForm((current) => ({ ...current, entryDate: e.target.value }))} />
            </div>
            <div>
              <Label>Meal Type</Label>
              <Select value={entryForm.mealType} onValueChange={(value) => setEntryForm((current) => ({ ...current, mealType: value }))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="breakfast">Breakfast</SelectItem>
                  <SelectItem value="lunch">Lunch</SelectItem>
                  <SelectItem value="dinner">Dinner</SelectItem>
                  <SelectItem value="snack">Snack</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="entry-title">Title</Label>
              <Input id="entry-title" className="mt-1" value={entryForm.title} onChange={(e) => setEntryForm((current) => ({ ...current, title: e.target.value }))} placeholder="Chicken rice bowl" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <Input placeholder="Calories" type="number" value={entryForm.calories} onChange={(e) => setEntryForm((current) => ({ ...current, calories: e.target.value }))} />
            <Input placeholder="Protein" type="number" value={entryForm.protein} onChange={(e) => setEntryForm((current) => ({ ...current, protein: e.target.value }))} />
            <Input placeholder="Carbs" type="number" value={entryForm.carbs} onChange={(e) => setEntryForm((current) => ({ ...current, carbs: e.target.value }))} />
            <Input placeholder="Fats" type="number" value={entryForm.fats} onChange={(e) => setEntryForm((current) => ({ ...current, fats: e.target.value }))} />
          </div>

          <div>
            <Label htmlFor="entry-notes">Notes</Label>
            <Input id="entry-notes" className="mt-1" value={entryForm.notes} onChange={(e) => setEntryForm((current) => ({ ...current, notes: e.target.value }))} placeholder="Pre-workout meal" />
          </div>

          <Button onClick={handleAddEntry} disabled={entrySaving}>
            {entrySaving ? "Saving Entry..." : "Add Diary Entry"}
          </Button>

          <div className="space-y-4">
            {overview.diary.length === 0 ? (
              <p className="text-sm text-[#64748B]">No diary entries yet.</p>
            ) : (
              overview.diary.map((day) => (
                <div key={day.date} className="rounded-xl border p-4">
                  <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
                    <div className="font-medium">{new Date(day.date).toLocaleDateString()}</div>
                    <div className="text-sm text-[#64748B]">
                      {day.calories} kcal • {day.protein}P / {day.carbs}C / {day.fats}F
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {day.entries.map((entry) => (
                      <div key={entry.id} className="rounded-lg bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium">{entry.title}</div>
                          <div className="text-xs uppercase text-[#64748B]">{entry.mealType}</div>
                        </div>
                        <div className="mt-1 text-sm text-[#64748B]">
                          {entry.calories} kcal • {entry.protein}P / {entry.carbs}C / {entry.fats}F
                        </div>
                        {entry.notes ? <div className="mt-1 text-sm text-[#475569]">{entry.notes}</div> : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
	      </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NutritionPlanCard({ plan, title }: { plan: NutritionPlanResponse; title: string }) {
  return (
    <Card className="border-2 border-[#3B82F6]">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Based on your current saved backend plan</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="text-center p-6 bg-gradient-to-br from-[#3B82F6]/10 to-[#22D3EE]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#3B82F6]">{plan.calories}</div>
            <div className="text-sm text-[#64748B] mt-1">Daily Calories</div>
          </div>
          <div className="text-center p-6 bg-[#10B981]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#10B981]">{plan.protein}g</div>
            <div className="text-sm text-[#64748B] mt-1">Protein</div>
          </div>
          <div className="text-center p-6 bg-[#F59E0B]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#F59E0B]">{plan.carbs}g</div>
            <div className="text-sm text-[#64748B] mt-1">Carbs</div>
          </div>
          <div className="text-center p-6 bg-[#EF4444]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#EF4444]">{plan.fats}g</div>
            <div className="text-sm text-[#64748B] mt-1">Fats</div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>Protein</span>
              <span className="text-[#10B981]">{plan.protein}g</span>
            </div>
            <Progress value={30} className="bg-[#10B981]/20" />
          </div>
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>Carbs</span>
              <span className="text-[#F59E0B]">{plan.carbs}g</span>
            </div>
            <Progress value={45} className="bg-[#F59E0B]/20" />
          </div>
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>Fats</span>
              <span className="text-[#EF4444]">{plan.fats}g</span>
            </div>
            <Progress value={25} className="bg-[#EF4444]/20" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
