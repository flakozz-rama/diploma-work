"use client";

import { useEffect, useState } from "react";
import { Activity, Apple, Dumbbell, MessageSquare, Video, Calendar } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { progressApi, profileApi, sessionsApi } from "@/lib/api";
import type { ProgressResponse, ProfileResponse, SessionSummaryResponse, StatsDto } from "@/types/api";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";

export function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { t, localeTag } = useI18n();
  const isStaffView = Boolean(user?.roles?.some((r) => r === "COACH" || r === "SUPPORT" || r === "ADMIN"));
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [weeklyProgress, setWeeklyProgress] = useState<ProgressResponse | null>(null);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [recentSessions, setRecentSessions] = useState<SessionSummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsData, weeklyData, profileData, sessionsData] = await Promise.all([
          progressApi.getStats(),
          progressApi.getProgress("week"),
          profileApi.getMyProfile(),
          sessionsApi.getHistory(4, 0),
        ]);
        setStats(statsData);
        setWeeklyProgress(weeklyData);
        setProfile(profileData);
        setRecentSessions(sessionsData);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    const { LoadingSpinner } = require("@/components/ui/loading-spinner");
    return <LoadingSpinner />;
  }

  const userName = profile?.firstName || t("common.there");
  const workoutsThisWeek = weeklyProgress?.stats.totalWorkouts || 0;
  const weekProgress = Math.min((workoutsThisWeek / 7) * 100, 100);

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-xl md:rounded-2xl gradient-primary p-6 md:p-8 lg:p-12 text-white min-h-[140px] md:min-h-[180px] flex items-center">
        <div className="relative z-10 max-w-3xl">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-2 md:mb-3">{t("dashboard.hero_title")}</h1>
          <p className="text-sm md:text-base lg:text-lg opacity-90">{t("dashboard.hero_subtitle", { name: userName })}</p>
        </div>
        <div className="absolute top-0 right-0 w-48 h-48 md:w-64 md:h-64 bg-white/10 rounded-full -mr-24 md:-mr-32 -mt-24 md:-mt-32"></div>
        <div className="absolute bottom-0 right-10 md:right-20 w-32 h-32 md:w-48 md:h-48 bg-white/10 rounded-full"></div>
      </div>

      {/* Quick Access Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        <Card
          className="cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-2 hover:border-[#3B82F6] group"
          onClick={() => router.push('/nutrition')}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center group-hover:bg-[#3B82F6]/20 transition-colors">
                <Apple className="h-7 w-7 text-[#3B82F6]" />
              </div>
	              </div>
	              <h3 className="text-base font-semibold mb-2">{t("dashboard.quick.nutrition_title")}</h3>
	            <p className="text-sm text-[#64748B] leading-relaxed">{t("dashboard.quick.nutrition_desc")}</p>
	          </CardContent>
	        </Card>

        <Card
          className="cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-2 hover:border-[#22D3EE] group"
          onClick={() => router.push('/workouts')}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-[#22D3EE]/10 flex items-center justify-center group-hover:bg-[#22D3EE]/20 transition-colors">
                <Dumbbell className="h-7 w-7 text-[#22D3EE]" />
              </div>
            </div>
	              <h3 className="text-base font-semibold mb-2">{t("dashboard.quick.workouts_title")}</h3>
	              <p className="text-sm text-[#64748B] leading-relaxed">{t("dashboard.quick.workouts_desc")}</p>
	          </CardContent>
	        </Card>

        {!isStaffView ? (
          <Card
            className="cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-2 hover:border-[#10B981] group"
            onClick={() => router.push('/ai-camera')}
          >
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-14 h-14 rounded-xl bg-[#10B981]/10 flex items-center justify-center group-hover:bg-[#10B981]/20 transition-colors">
                  <Video className="h-7 w-7 text-[#10B981]" />
                </div>
	              </div>
	              <h3 className="text-base font-semibold mb-2">{t("dashboard.quick.ai_camera_title")}</h3>
	              <p className="text-sm text-[#64748B] leading-relaxed">{t("dashboard.quick.ai_camera_desc")}</p>
	            </CardContent>
	          </Card>
	        ) : null}

        <Card
          className="cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-2 hover:border-[#F59E0B] group"
          onClick={() => router.push('/consultations')}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-14 h-14 rounded-xl bg-[#F59E0B]/10 flex items-center justify-center group-hover:bg-[#F59E0B]/20 transition-colors">
                <MessageSquare className="h-7 w-7 text-[#F59E0B]" />
	              </div>
	            </div>
	            <h3 className="text-base font-semibold mb-2">{t("dashboard.quick.consult_title")}</h3>
	            <p className="text-sm text-[#64748B] leading-relaxed">{t("dashboard.quick.consult_desc")}</p>
	          </CardContent>
	        </Card>
      </div>

      {/* Progress Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <div className="lg:col-span-2 space-y-6">
          {stats && stats.totalWorkouts > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("dashboard.progress.title")}</CardTitle>
                <CardDescription>{t("dashboard.progress.subtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>{t("dashboard.progress.total_workouts")}</span>
                      <span className="font-bold text-[#3B82F6]">{stats.totalWorkouts}</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>{t("dashboard.progress.total_reps")}</span>
                      <span className="font-bold text-[#22D3EE]">{stats.totalReps}</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>{t("dashboard.progress.avg_quality")}</span>
                      <span className="font-bold text-[#10B981]">{Math.round(stats.averageQuality)}%</span>
                    </div>
                    <Progress value={stats.averageQuality} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{t("dashboard.get_started.title")}</CardTitle>
                <CardDescription>{t("dashboard.get_started.subtitle")}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  className="w-full gradient-primary text-white"
                  onClick={() => router.push('/workouts')}
                >
                  {t("dashboard.quick.workouts_title")}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {stats && (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#3B82F6]" />
                    {t("dashboard.week.title")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-[#3B82F6]">{workoutsThisWeek}/7</div>
                  <Progress value={weekProgress} className="mt-3" />
                  <p className="text-sm text-[#64748B] mt-2">
                    {workoutsThisWeek > 0 ? t("dashboard.week.done") : t("dashboard.week.start")}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#22D3EE]" />
                    {t("dashboard.streak.title")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-[#22D3EE]">{t("dashboard.streak.value", { days: stats.currentStreak })}</div>
                  <p className="text-sm text-[#64748B] mt-2">
                    {stats.currentStreak > 0 ? t("dashboard.streak.on") : t("dashboard.streak.off")}
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      {recentSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.recent.title")}</CardTitle>
            <CardDescription>{t("dashboard.recent.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center gap-4 p-3 rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  onClick={() => router.push('/progress')}
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-[#3B82F6]/10"
                  >
                    <Dumbbell className="h-5 w-5 text-[#3B82F6]" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{session.workoutName}</p>
                    <p className="text-sm text-[#64748B]">
                      {t("dashboard.recent.meta", {
                        setsDone: session.completedSets,
                        setsTotal: session.totalSets,
                        reps: session.totalReps,
                        quality: Math.round(session.averageQuality),
                      })}
                    </p>
                  </div>
                  <div className="text-sm text-[#64748B]">
                    {new Date(session.completedAt).toLocaleDateString(localeTag)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
