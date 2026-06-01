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
import { useI18n } from "@/contexts/I18nContext";

export function Nutrition() {
  const { t, localeTag } = useI18n();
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
        toast.error(t("nutrition.toast.load_failed"));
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
        toast.error(t("nutrition.toast.ai_load_failed"));
      } finally {
        setAiLoading(false);
      }
    };

    void loadAiSession();
  }, [selectedAiSessionId]);

  const handleCalculate = async () => {
    const { gender, age, height, weight, activity, goal } = formData;
    if (!gender || !age || !height || !weight || !activity || !goal) {
      toast.error(t("nutrition.toast.fill_all"));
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
      toast.success(t("nutrition.toast.plan_saved"));
    } catch (error) {
      console.error("Failed to calculate nutrition plan:", error);
      toast.error(t("nutrition.toast.plan_failed"));
    } finally {
      setSaving(false);
    }
  };

  const result = overview.currentPlan;

  const handleAddEntry = async () => {
    if (!entryForm.title || !entryForm.calories || !entryForm.protein || !entryForm.carbs || !entryForm.fats) {
      toast.error(t("nutrition.toast.entry_fill"));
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
      toast.success(t("nutrition.toast.entry_added"));
    } catch (error) {
      console.error("Failed to add nutrition diary entry:", error);
      toast.error(t("nutrition.toast.entry_failed"));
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
      toast.success(t("nutrition.toast.mealplan_generated"));
    } catch (error: any) {
      console.error("Failed to generate meal plan:", error);
      const status = error?.response?.status;
      if (status === 409) {
        toast.error(t("nutrition.toast.mealplan_conflict"));
      } else if (status === 400) {
        toast.error(t("nutrition.toast.mealplan_need_plan"));
      } else {
        toast.error(t("nutrition.toast.mealplan_failed"));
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
      toast.error(t("nutrition.toast.ai_failed"));
    } finally {
      setAiSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{t("nutrition.title")}</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          {t("nutrition.subtitle")}
        </p>
      </div>

      <Tabs defaultValue="calculator" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="calculator">
            <Calculator className="h-4 w-4 mr-2" />
            {t("nutrition.tabs.calculator")}
          </TabsTrigger>
          <TabsTrigger value="mealplan">
            <UtensilsCrossed className="h-4 w-4 mr-2" />
            {t("nutrition.tabs.mealplan")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calculator" className="space-y-6">
      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>{t("nutrition.calc.title")}</CardTitle>
          <CardDescription>{t("nutrition.calc.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label>{t("nutrition.gender")}</Label>
                <Select value={formData.gender} onValueChange={(value) => setFormData((current) => ({ ...current, gender: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={t("nutrition.gender.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">{t("nutrition.gender.male")}</SelectItem>
                    <SelectItem value="female">{t("nutrition.gender.female")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="nutrition-age">{t("nutrition.age")}</Label>
                <Input
                  id="nutrition-age"
                  type="number"
                  className="mt-1"
                  value={formData.age}
                  onChange={(e) => setFormData((current) => ({ ...current, age: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="nutrition-height">{t("nutrition.height_cm")}</Label>
                <Input
                  id="nutrition-height"
                  type="number"
                  className="mt-1"
                  value={formData.height}
                  onChange={(e) => setFormData((current) => ({ ...current, height: e.target.value }))}
                />
              </div>

              <div>
                <Label htmlFor="nutrition-weight">{t("nutrition.weight_kg")}</Label>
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
                <Label>{t("nutrition.activity")}</Label>
                <Select value={formData.activity} onValueChange={(value) => setFormData((current) => ({ ...current, activity: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={t("nutrition.activity.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sedentary">{t("nutrition.activity.sedentary")}</SelectItem>
                    <SelectItem value="light">{t("nutrition.activity.light")}</SelectItem>
                    <SelectItem value="moderate">{t("nutrition.activity.moderate")}</SelectItem>
                    <SelectItem value="active">{t("nutrition.activity.active")}</SelectItem>
                    <SelectItem value="very-active">{t("nutrition.activity.very_active")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t("nutrition.goal")}</Label>
                <Select value={formData.goal} onValueChange={(value) => setFormData((current) => ({ ...current, goal: value }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={t("nutrition.goal.placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cut">{t("nutrition.goal.cut")}</SelectItem>
                    <SelectItem value="maintain">{t("nutrition.goal.maintain")}</SelectItem>
                    <SelectItem value="bulk">{t("nutrition.goal.bulk")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button className="w-full mt-4 gradient-primary text-white" onClick={handleCalculate} disabled={saving || loading}>
                <Calculator className="h-4 w-4 mr-2" />
                {saving ? t("nutrition.calc.calculating") : t("nutrition.calc.cta")}
              </Button>

	              <Button
	                type="button"
	                variant="outline"
	                className="w-full"
	                onClick={() => setFormData({ gender: "", age: "", height: "", weight: "", activity: "", goal: "" })}
	              >
	                {t("nutrition.calc.clear_form")}
	              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {result ? <NutritionPlanCard plan={result} title={t("nutrition.active_plan")} /> : null}

	      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
	        <CardHeader>
	          <CardTitle>{t("nutrition.history.title")}</CardTitle>
	          <CardDescription>{t("nutrition.history.description")}</CardDescription>
	        </CardHeader>
	        <CardContent className="space-y-3">
	          {overview.history.length === 0 ? (
	            <p className="text-sm text-[#64748B]">{t("nutrition.history.empty")}</p>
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
	                    {plan.active ? t("nutrition.history.active") : t("nutrition.history.archived")}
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
            <CardTitle>{t("nutrition.ai.sessions_title")}</CardTitle>
            <CardDescription>{t("nutrition.ai.sessions_subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" variant="outline" onClick={() => {
              setSelectedAiSessionId(null);
              setAiSessionDetail(null);
            }}>
              {t("nutrition.ai.new_chat")}
            </Button>
            {aiSessions.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("nutrition.ai.no_sessions")}</p>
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
                  <div className="mt-2 text-xs text-[#64748B]">{t("nutrition.ai.tokens").replace("{tokens}", String(session.totalTokens))}</div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("nutrition.ai.title")}</CardTitle>
            <CardDescription>{t("nutrition.ai.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("ANALYZE_DIARY")} disabled={aiSending}>
                {t("nutrition.ai.actions.analyze_diary")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("GENERATE_PLAN")} disabled={aiSending}>
                {t("nutrition.ai.actions.explain_plan")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleAiAction("WEEKLY_REVIEW")} disabled={aiSending}>
                {t("nutrition.ai.actions.weekly_review")}
              </Button>
            </div>

            <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl border p-3">
              {aiLoading ? (
                <p className="text-sm text-[#64748B]">{t("nutrition.ai.loading")}</p>
              ) : !aiSessionDetail || aiSessionDetail.messages.length === 0 ? (
                <p className="text-sm text-[#64748B]">{t("nutrition.ai.empty")}</p>
              ) : (
                aiSessionDetail.messages.map((message) => (
                  <div key={message.id} className={`flex ${message.role === "ASSISTANT" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[90%] rounded-xl px-4 py-3 ${message.role === "ASSISTANT" ? "gradient-primary text-white" : "bg-[#F1F5F9]"}`}>
                      <div className="whitespace-pre-wrap text-sm">{message.content}</div>
	                      <div className={`mt-2 text-xs ${message.role === "ASSISTANT" ? "text-white/70" : "text-[#64748B]"}`}>
	                        {message.messageType} • {new Date(message.createdAt).toLocaleString(localeTag)}
	                        {message.role === "ASSISTANT" ? ` • ${t("nutrition.ai.tokens", { tokens: message.totalTokens })}` : ""}
	                      </div>
	                    </div>
	                  </div>
	                ))
	              )}
            </div>

            <div className="grid gap-2 md:grid-cols-[1fr_auto]">
              <Input
                placeholder={t("nutrition.ai.input_placeholder")}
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
                {aiSending ? t("nutrition.ai.sending") : t("nutrition.ai.send")}
              </Button>
            </div>

	            {aiSessionDetail ? (
	              <div className="grid gap-3 md:grid-cols-4">
	                <div className="rounded-xl border p-3">
	                  <div className="text-xs uppercase text-[#64748B]">{t("nutrition.ai.stats.prompt")}</div>
	                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalPromptTokens}</div>
	                </div>
	                <div className="rounded-xl border p-3">
	                  <div className="text-xs uppercase text-[#64748B]">{t("nutrition.ai.stats.completion")}</div>
	                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalCompletionTokens}</div>
	                </div>
	                <div className="rounded-xl border p-3">
	                  <div className="text-xs uppercase text-[#64748B]">{t("nutrition.ai.stats.total_tokens")}</div>
	                  <div className="mt-1 text-lg font-semibold">{aiSessionDetail.totalTokens}</div>
	                </div>
	                <div className="rounded-xl border p-3">
	                  <div className="text-xs uppercase text-[#64748B]">{t("nutrition.ai.stats.estimated_cost")}</div>
	                  <div className="mt-1 text-lg font-semibold">${Number(aiSessionDetail.totalEstimatedCostUsd || 0).toFixed(4)}</div>
	                </div>
	              </div>
	            ) : null}
          </CardContent>
        </Card>
      </div>

	      <Card>
	        <CardHeader>
	          <CardTitle>{t("nutrition.diary.title")}</CardTitle>
	          <CardDescription>{t("nutrition.diary.subtitle")}</CardDescription>
	        </CardHeader>
		      <CardContent className="space-y-6">
	          <div className="rounded-xl border p-4">
	            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
	              <div>
	                <div className="font-medium">{t("nutrition.meal_planner.title")}</div>
	                <div className="text-sm text-[#64748B]">{t("nutrition.meal_planner.subtitle")}</div>
	              </div>
	              <Button onClick={handleGenerateMealPlan} disabled={mealPlanGenerating}>
	                {mealPlanGenerating ? t("nutrition.meal_planner.generating") : t("nutrition.meal_planner.generate")}
	              </Button>
	            </div>
	            <div className="mt-4 flex items-center gap-2">
	              <Checkbox checked={mealPlanOverwrite} onCheckedChange={(value) => setMealPlanOverwrite(Boolean(value))} />
	              <span className="text-sm text-[#64748B]">{t("nutrition.meal_planner.overwrite")}</span>
	            </div>
	          </div>

	          <div className="grid gap-4 md:grid-cols-4">
	            <div>
	              <Label htmlFor="entry-date">{t("nutrition.diary.date")}</Label>
	              <Input id="entry-date" type="date" className="mt-1" value={entryForm.entryDate} onChange={(e) => setEntryForm((current) => ({ ...current, entryDate: e.target.value }))} />
	            </div>
	            <div>
	              <Label>{t("nutrition.diary.meal_type")}</Label>
	              <Select value={entryForm.mealType} onValueChange={(value) => setEntryForm((current) => ({ ...current, mealType: value }))}>
	                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
	                <SelectContent>
	                  <SelectItem value="breakfast">{t("nutrition.meal_type.breakfast")}</SelectItem>
	                  <SelectItem value="lunch">{t("nutrition.meal_type.lunch")}</SelectItem>
	                  <SelectItem value="dinner">{t("nutrition.meal_type.dinner")}</SelectItem>
	                  <SelectItem value="snack">{t("nutrition.meal_type.snack")}</SelectItem>
	                </SelectContent>
	              </Select>
	            </div>
	            <div className="md:col-span-2">
	              <Label htmlFor="entry-title">{t("nutrition.diary.entry_title")}</Label>
	              <Input id="entry-title" className="mt-1" value={entryForm.title} onChange={(e) => setEntryForm((current) => ({ ...current, title: e.target.value }))} placeholder={t("nutrition.diary.entry_title_placeholder")} />
	            </div>
	          </div>

	          <div className="grid gap-4 md:grid-cols-4">
	            <Input placeholder={t("nutrition.diary.calories")} type="number" value={entryForm.calories} onChange={(e) => setEntryForm((current) => ({ ...current, calories: e.target.value }))} />
	            <Input placeholder={t("nutrition.diary.protein")} type="number" value={entryForm.protein} onChange={(e) => setEntryForm((current) => ({ ...current, protein: e.target.value }))} />
	            <Input placeholder={t("nutrition.diary.carbs")} type="number" value={entryForm.carbs} onChange={(e) => setEntryForm((current) => ({ ...current, carbs: e.target.value }))} />
	            <Input placeholder={t("nutrition.diary.fats")} type="number" value={entryForm.fats} onChange={(e) => setEntryForm((current) => ({ ...current, fats: e.target.value }))} />
	          </div>

	          <div>
	            <Label htmlFor="entry-notes">{t("nutrition.diary.notes")}</Label>
	            <Input id="entry-notes" className="mt-1" value={entryForm.notes} onChange={(e) => setEntryForm((current) => ({ ...current, notes: e.target.value }))} placeholder={t("nutrition.diary.notes_placeholder")} />
	          </div>

	          <Button onClick={handleAddEntry} disabled={entrySaving}>
	            {entrySaving ? t("nutrition.diary.saving") : t("nutrition.diary.add_entry")}
	          </Button>

          <div className="space-y-4">
	            {overview.diary.length === 0 ? (
	              <p className="text-sm text-[#64748B]">{t("nutrition.diary.empty")}</p>
	            ) : (
              overview.diary.map((day) => (
                <div key={day.date} className="rounded-xl border p-4">
	                  <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
	                    <div className="font-medium">{new Date(day.date).toLocaleDateString(localeTag)}</div>
	                    <div className="text-sm text-[#64748B]">
	                      {day.calories} kcal • {day.protein}P / {day.carbs}C / {day.fats}F
	                    </div>
	                  </div>
                  <div className="mt-3 space-y-2">
                    {day.entries.map((entry) => (
	                      <div key={entry.id} className="rounded-lg bg-[#F8FAFC] p-3">
	                        <div className="flex items-center justify-between gap-3">
	                          <div className="font-medium">{entry.title}</div>
	                          <div className="text-xs uppercase text-[#64748B]">
	                            {t(`nutrition.meal_type.${entry.mealType}`)}
	                          </div>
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
  const { t } = useI18n();

  return (
    <Card className="border-2 border-[#3B82F6]">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{t("nutrition.plan_card.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="text-center p-6 bg-gradient-to-br from-[#3B82F6]/10 to-[#22D3EE]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#3B82F6]">{plan.calories}</div>
            <div className="text-sm text-[#64748B] mt-1">{t("nutrition.plan_card.daily_calories")}</div>
          </div>
          <div className="text-center p-6 bg-[#10B981]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#10B981]">{plan.protein}g</div>
            <div className="text-sm text-[#64748B] mt-1">{t("nutrition.plan_card.protein")}</div>
          </div>
          <div className="text-center p-6 bg-[#F59E0B]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#F59E0B]">{plan.carbs}g</div>
            <div className="text-sm text-[#64748B] mt-1">{t("nutrition.plan_card.carbs")}</div>
          </div>
          <div className="text-center p-6 bg-[#EF4444]/10 rounded-xl">
            <div className="text-3xl font-bold text-[#EF4444]">{plan.fats}g</div>
            <div className="text-sm text-[#64748B] mt-1">{t("nutrition.plan_card.fats")}</div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>{t("nutrition.plan_card.protein")}</span>
              <span className="text-[#10B981]">{plan.protein}g</span>
            </div>
            <Progress value={30} className="bg-[#10B981]/20" />
          </div>
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>{t("nutrition.plan_card.carbs")}</span>
              <span className="text-[#F59E0B]">{plan.carbs}g</span>
            </div>
            <Progress value={45} className="bg-[#F59E0B]/20" />
          </div>
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>{t("nutrition.plan_card.fats")}</span>
              <span className="text-[#EF4444]">{plan.fats}g</span>
            </div>
            <Progress value={25} className="bg-[#EF4444]/20" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
