"use client";

import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, Settings, Target, Camera } from "lucide-react";
import { filesApi, profileApi } from "@/lib/api";
import type { ProfileResponse, UpdateProfileRequest } from "@/types/api";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function Profile() {
  const { logout } = useAuth();
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<UpdateProfileRequest>({});
  const [profileError, setProfileError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [goalsSaving, setGoalsSaving] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [goals, setGoals] = useState({
    primaryGoal: "improve-form",
    workoutsPerWeek: "3",
    targetWeightKg: "",
    notes: "",
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const data = await profileApi.getMyProfile();
      setProfile(data);
      setFormData({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        gender: data.gender || '',
        birthDate: data.birthDate || '',
        heightCm: data.heightCm || undefined,
        weightKg: data.weightKg || undefined,
        fitnessLevel: data.fitnessLevel || '',
        avatarUrl: data.avatarUrl || "",
        primaryGoal: data.primaryGoal || undefined,
        workoutsPerWeek: data.workoutsPerWeek || undefined,
        targetWeightKg: data.targetWeightKg || undefined,
        goalNotes: data.goalNotes || undefined,
      });
      setGoals({
        primaryGoal: data.primaryGoal || "improve-form",
        workoutsPerWeek: data.workoutsPerWeek ? String(data.workoutsPerWeek) : "3",
        targetWeightKg: data.targetWeightKg ? String(data.targetWeightKg) : "",
        notes: data.goalNotes || "",
      });
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      toast.error(t("profile.toast.load_failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setProfileError(null);
      const updated = await profileApi.updateMyProfile(formData);
      setProfile(updated);
      toast.success(t("profile.toast.updated"));
    } catch (error) {
      console.error('Failed to update profile:', error);
      toast.error(t("profile.toast.update_failed"));
      setProfileError(t("profile.toast.update_failed"));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleSaveGoals = async () => {
    if (!profile) return;
    try {
      setGoalsSaving(true);
      setGoalsError(null);
      const updated = await profileApi.updateMyProfile({
        primaryGoal: goals.primaryGoal,
        workoutsPerWeek: parseInt(goals.workoutsPerWeek, 10) || undefined,
        targetWeightKg: goals.targetWeightKg ? parseFloat(goals.targetWeightKg) : undefined,
        goalNotes: goals.notes || undefined,
      });
      setProfile(updated);
      toast.success(t("profile.toast.goals_saved"));
    } catch (error) {
      console.error("Failed to save goals:", error);
      toast.error(t("profile.toast.goals_failed"));
      setGoalsError(t("profile.toast.goals_failed"));
    } finally {
      setGoalsSaving(false);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    try {
      setAvatarError(null);
      const uploaded = await filesApi.upload(file, "avatars");
      setFormData((current) => ({ ...current, avatarUrl: uploaded.url }));
      toast.success(t("profile.toast.avatar_uploaded"));
    } catch (error) {
      console.error("Failed to upload avatar:", error);
      toast.error(t("profile.toast.avatar_failed"));
      setAvatarError(t("profile.toast.avatar_failed"));
    }
  };

  if (loading) {
    const { LoadingSpinner } = require("@/components/ui/loading-spinner");
    return <LoadingSpinner />;
  }

  if (!profile) {
    const { EmptyState } = require("@/components/ui/empty-state");
    const { User } = require("lucide-react");
    return (
      <EmptyState
        icon={User}
        title={t("profile.empty.title")}
        description={t("profile.empty.description")}
      />
    );
  }

  const initials = `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase() || profile.email[0].toUpperCase();

  return (
    <div className="space-y-6 md:space-y-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2">{t("profile.title")}</h1>
        <p className="text-sm md:text-base text-muted-foreground">{t("profile.subtitle")}</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            {t("profile.tabs.profile")}
          </TabsTrigger>
          <TabsTrigger value="goals">
            <Target className="h-4 w-4 mr-2" />
            {t("profile.tabs.goals")}
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-2" />
            {t("profile.tabs.settings")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("profile.personal.title")}</CardTitle>
              <CardDescription>{t("profile.personal.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <Avatar className="w-24 h-24">
                      <AvatarImage src={formData.avatarUrl || profile.avatarUrl || undefined} />
                      <AvatarFallback className="bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] text-white text-2xl">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <Button
                      size="icon"
                      className="absolute bottom-0 right-0 rounded-full w-8 h-8 gradient-primary text-white"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Camera className="h-4 w-4" />
                    </Button>
                  </div>
	                  <div>
	                    <h3 className="font-semibold mb-1">
                      {profile.firstName && profile.lastName
                        ? `${profile.firstName} ${profile.lastName}`
                        : t("profile.complete_profile")}
	                    </h3>
	                    <p className="text-sm text-muted-foreground mb-2">{profile.email}</p>
	                    <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
	                      {t("profile.upload_photo")}
	                    </Button>
	                    {avatarError && (
	                      <div className="mt-3">
	                        <Alert variant="destructive">
	                          <AlertDescription>{avatarError}</AlertDescription>
	                        </Alert>
	                      </div>
	                    )}
	                  </div>
	                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleAvatarUpload(file);
                    e.currentTarget.value = "";
                  }}
                />

                <div>
                  <Label htmlFor="avatarUrl">{t("profile.avatar_url")}</Label>
	                  <Input
	                    id="avatarUrl"
	                    value={formData.avatarUrl || ""}
	                    onChange={(e) => {
	                      setFormData({ ...formData, avatarUrl: e.target.value });
	                      if (profileError) setProfileError(null);
	                    }}
	                    className="mt-1"
	                    placeholder={t("profile.avatar_url_placeholder")}
	                    autoComplete="url"
	                  />
	                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="firstName">{t("profile.first_name")}</Label>
	                    <Input
	                      id="firstName"
	                      value={formData.firstName || ''}
	                      onChange={(e) => {
	                        setFormData({ ...formData, firstName: e.target.value });
	                        if (profileError) setProfileError(null);
	                      }}
	                      className="mt-1"
	                      autoComplete="given-name"
	                    />
	                  </div>
	                  <div>
	                    <Label htmlFor="lastName">{t("profile.last_name")}</Label>
	                    <Input
	                      id="lastName"
	                      value={formData.lastName || ''}
	                      onChange={(e) => {
	                        setFormData({ ...formData, lastName: e.target.value });
	                        if (profileError) setProfileError(null);
	                      }}
	                      className="mt-1"
	                      autoComplete="family-name"
	                    />
	                  </div>
                  <div>
                    <Label htmlFor="email">{t("profile.email")}</Label>
                    <Input
                      id="email"
                      type="email"
                      value={profile.email}
                      className="mt-1"
                      disabled
                    />
                  </div>
                  <div>
                    <Label htmlFor="birthDate">{t("profile.birth_date")}</Label>
	                    <Input
	                      id="birthDate"
	                      type="date"
	                      value={formData.birthDate || ''}
	                      onChange={(e) => {
	                        setFormData({ ...formData, birthDate: e.target.value });
	                        if (profileError) setProfileError(null);
	                      }}
	                      className="mt-1"
	                      autoComplete="bday"
	                    />
	                  </div>
                  <div>
                    <Label htmlFor="gender">{t("profile.gender")}</Label>
                    <Select
                      value={formData.gender || ''}
                      onValueChange={(value) => setFormData({ ...formData, gender: value })}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder={t("profile.gender_placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">{t("profile.gender.male")}</SelectItem>
                        <SelectItem value="female">{t("profile.gender.female")}</SelectItem>
                        <SelectItem value="other">{t("profile.gender.other")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="fitnessLevel">{t("profile.fitness_level")}</Label>
                    <Select
                      value={formData.fitnessLevel || ''}
                      onValueChange={(value) => setFormData({ ...formData, fitnessLevel: value })}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder={t("profile.fitness_level_placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">{t("profile.level.beginner")}</SelectItem>
                        <SelectItem value="intermediate">{t("profile.level.intermediate")}</SelectItem>
                        <SelectItem value="advanced">{t("profile.level.advanced")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
	                  <Button className="gradient-primary text-white" onClick={handleSave} disabled={saving}>
	                    {saving ? t("common.saving") : t("common.save_changes")}
	                  </Button>
	                  <Button variant="outline" onClick={fetchProfile}>{t("common.cancel")}</Button>
	                </div>
	                {profileError && (
	                  <Alert variant="destructive">
	                    <AlertDescription>{profileError}</AlertDescription>
	                  </Alert>
	                )}
	              </div>
	            </CardContent>
	          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("profile.body_stats.title")}</CardTitle>
              <CardDescription>{t("profile.body_stats.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="height">{t("profile.height_cm")}</Label>
	                  <Input
	                    id="height"
	                    type="number"
	                    value={formData.heightCm || ''}
	                    onChange={(e) => {
	                      setFormData({ ...formData, heightCm: parseInt(e.target.value) || undefined });
	                      if (profileError) setProfileError(null);
	                    }}
	                    className="mt-1"
	                  />
                </div>
                <div>
                  <Label htmlFor="weight">{t("profile.weight_kg")}</Label>
	                  <Input
	                    id="weight"
	                    type="number"
	                    step="0.1"
	                    value={formData.weightKg || ''}
	                    onChange={(e) => {
	                      setFormData({ ...formData, weightKg: parseFloat(e.target.value) || undefined });
	                      if (profileError) setProfileError(null);
	                    }}
	                    className="mt-1"
	                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="goals" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("profile.goals.title")}</CardTitle>
              <CardDescription>{t("profile.goals.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label>{t("profile.goals.primary_goal")}</Label>
	                  <Select
	                    value={goals.primaryGoal}
	                    onValueChange={(value) => {
	                      setGoals((current) => ({ ...current, primaryGoal: value }));
	                      if (goalsError) setGoalsError(null);
	                    }}
	                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="improve-form">{t("profile.goals.option.improve_form")}</SelectItem>
                      <SelectItem value="build-muscle">{t("profile.goals.option.build_muscle")}</SelectItem>
                      <SelectItem value="lose-weight">{t("profile.goals.option.lose_weight")}</SelectItem>
                      <SelectItem value="increase-strength">{t("profile.goals.option.increase_strength")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="workoutsPerWeek">{t("profile.goals.workouts_per_week")}</Label>
	                  <Input
	                    id="workoutsPerWeek"
	                    type="number"
	                    min="1"
	                    max="14"
	                    className="mt-1"
	                    value={goals.workoutsPerWeek}
	                    onChange={(e) => {
	                      setGoals((current) => ({ ...current, workoutsPerWeek: e.target.value }));
	                      if (goalsError) setGoalsError(null);
	                    }}
	                  />
	                </div>

                <div>
                  <Label htmlFor="targetWeightKg">{t("profile.goals.target_weight_kg")}</Label>
	                  <Input
	                    id="targetWeightKg"
	                    type="number"
	                    step="0.1"
	                    className="mt-1"
	                    value={goals.targetWeightKg}
	                    onChange={(e) => {
	                      setGoals((current) => ({ ...current, targetWeightKg: e.target.value }));
	                      if (goalsError) setGoalsError(null);
	                    }}
	                  />
	                </div>
	              </div>

              <div>
                <Label htmlFor="goalNotes">{t("profile.goals.notes")}</Label>
	                <Textarea
	                  id="goalNotes"
	                  className="mt-1 min-h-24"
	                  placeholder={t("profile.goals.notes_placeholder")}
	                  value={goals.notes}
	                  onChange={(e) => {
	                    setGoals((current) => ({ ...current, notes: e.target.value }));
	                    if (goalsError) setGoalsError(null);
	                  }}
	                />
	              </div>

	              <div className="flex gap-3">
	                <Button className="gradient-primary text-white" onClick={handleSaveGoals} disabled={goalsSaving}>
	                  {goalsSaving ? t("common.saving") : t("profile.goals.save")}
	                </Button>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() =>
                    setGoals({
                      primaryGoal: "improve-form",
                      workoutsPerWeek: "3",
                      targetWeightKg: "",
                      notes: "",
                    })
                  }
                >
                  {t("common.reset")}
	                </Button>
	              </div>
	              {goalsError && (
	                <Alert variant="destructive">
	                  <AlertDescription>{goalsError}</AlertDescription>
	                </Alert>
	              )}
	            </CardContent>
	          </Card>
	        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("profile.settings.title")}</CardTitle>
              <CardDescription>{t("profile.settings.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-3 text-[#EF4444]">{t("profile.settings.danger_zone")}</h4>
                  <div className="space-y-3">
                    <Button
                      variant="outline"
                      className="w-full justify-start text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                      onClick={handleLogout}
                    >
                      {t("common.logout")}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
