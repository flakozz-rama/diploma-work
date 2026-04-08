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
import { toast } from "sonner";

export function Profile() {
  const { logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<UpdateProfileRequest>({});
  const [goalsSaving, setGoalsSaving] = useState(false);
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
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const updated = await profileApi.updateMyProfile(formData);
      setProfile(updated);
      toast.success('Profile updated successfully!');
    } catch (error) {
      console.error('Failed to update profile:', error);
      toast.error('Failed to update profile');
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
      const updated = await profileApi.updateMyProfile({
        primaryGoal: goals.primaryGoal,
        workoutsPerWeek: parseInt(goals.workoutsPerWeek, 10) || undefined,
        targetWeightKg: goals.targetWeightKg ? parseFloat(goals.targetWeightKg) : undefined,
        goalNotes: goals.notes || undefined,
      });
      setProfile(updated);
      toast.success("Goals saved successfully!");
    } catch (error) {
      console.error("Failed to save goals:", error);
      toast.error("Failed to save goals");
    } finally {
      setGoalsSaving(false);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    try {
      const uploaded = await filesApi.upload(file, "avatars");
      setFormData((current) => ({ ...current, avatarUrl: uploaded.url }));
      toast.success("Avatar uploaded. Save profile changes to persist it.");
    } catch (error) {
      console.error("Failed to upload avatar:", error);
      toast.error("Failed to upload avatar");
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
        title="Failed to load profile"
        description="There was an error loading your profile. Please try refreshing the page."
      />
    );
  }

  const initials = `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase() || profile.email[0].toUpperCase();

  return (
    <div className="space-y-6 md:space-y-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2">Profile & Settings</h1>
        <p className="text-sm md:text-base text-[#64748B]">Manage your account and preferences</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="goals">
            <Target className="h-4 w-4 mr-2" />
            Goals
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Update your profile details</CardDescription>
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
                        : 'Complete your profile'}
                    </h3>
                    <p className="text-sm text-[#64748B] mb-2">{profile.email}</p>
                    <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                      Upload Photo
                    </Button>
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
                  <Label htmlFor="avatarUrl">Avatar URL</Label>
                  <Input
                    id="avatarUrl"
                    value={formData.avatarUrl || ""}
                    onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                    className="mt-1"
                    placeholder="https://example.com/avatar.jpg"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={formData.firstName || ''}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={formData.lastName || ''}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={profile.email}
                      className="mt-1"
                      disabled
                    />
                  </div>
                  <div>
                    <Label htmlFor="birthDate">Birth Date</Label>
                    <Input
                      id="birthDate"
                      type="date"
                      value={formData.birthDate || ''}
                      onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={formData.gender || ''}
                      onValueChange={(value) => setFormData({ ...formData, gender: value })}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="fitnessLevel">Fitness Level</Label>
                    <Select
                      value={formData.fitnessLevel || ''}
                      onValueChange={(value) => setFormData({ ...formData, fitnessLevel: value })}
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Select level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button className="gradient-primary text-white" onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button variant="outline" onClick={fetchProfile}>Cancel</Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Body Stats</CardTitle>
              <CardDescription>Track your physical measurements</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="height">Height (cm)</Label>
                  <Input
                    id="height"
                    type="number"
                    value={formData.heightCm || ''}
                    onChange={(e) => setFormData({ ...formData, heightCm: parseInt(e.target.value) || undefined })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="weight">Weight (kg)</Label>
                  <Input
                    id="weight"
                    type="number"
                    step="0.1"
                    value={formData.weightKg || ''}
                    onChange={(e) => setFormData({ ...formData, weightKg: parseFloat(e.target.value) || undefined })}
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
              <CardTitle>Fitness Goals</CardTitle>
              <CardDescription>Define the targets you want to follow inside the app</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label>Primary Goal</Label>
                  <Select
                    value={goals.primaryGoal}
                    onValueChange={(value) => setGoals((current) => ({ ...current, primaryGoal: value }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="improve-form">Improve Form</SelectItem>
                      <SelectItem value="build-muscle">Build Muscle</SelectItem>
                      <SelectItem value="lose-weight">Lose Weight</SelectItem>
                      <SelectItem value="increase-strength">Increase Strength</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="workoutsPerWeek">Target Workouts Per Week</Label>
                  <Input
                    id="workoutsPerWeek"
                    type="number"
                    min="1"
                    max="14"
                    className="mt-1"
                    value={goals.workoutsPerWeek}
                    onChange={(e) => setGoals((current) => ({ ...current, workoutsPerWeek: e.target.value }))}
                  />
                </div>

                <div>
                  <Label htmlFor="targetWeightKg">Target Weight (kg)</Label>
                  <Input
                    id="targetWeightKg"
                    type="number"
                    step="0.1"
                    className="mt-1"
                    value={goals.targetWeightKg}
                    onChange={(e) => setGoals((current) => ({ ...current, targetWeightKg: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="goalNotes">Notes</Label>
                <Textarea
                  id="goalNotes"
                  className="mt-1 min-h-24"
                  placeholder="Examples: focus on squat depth, train 4 mornings per week, keep sessions under 45 minutes."
                  value={goals.notes}
                  onChange={(e) => setGoals((current) => ({ ...current, notes: e.target.value }))}
                />
              </div>

              <div className="flex gap-3">
                <Button className="gradient-primary text-white" onClick={handleSaveGoals} disabled={goalsSaving}>
                  {goalsSaving ? "Saving..." : "Save Goals"}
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
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Account Settings</CardTitle>
              <CardDescription>Manage your account preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-3 text-[#EF4444]">Danger Zone</h4>
                  <div className="space-y-3">
                    <Button
                      variant="outline"
                      className="w-full justify-start text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                      onClick={handleLogout}
                    >
                      Logout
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
