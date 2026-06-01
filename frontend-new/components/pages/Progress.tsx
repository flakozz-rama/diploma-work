"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, Activity, Award, Calendar, Target, Dumbbell } from "lucide-react";
import { progressApi } from "@/lib/api";
import type { ProgressResponse } from "@/types/api";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/I18nContext";

export function Progress() {
  const router = useRouter();
  const { t } = useI18n();
  const [progressData, setProgressData] = useState<ProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'year'>('week');

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        setLoading(true);
        const data = await progressApi.getProgress(timeRange);
        setProgressData(data);
      } catch (error) {
        console.error('Failed to fetch progress:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [timeRange]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!progressData || !progressData.stats) {
    return (
      <EmptyState
        icon={Dumbbell}
        title={t("progress.empty.title")}
        description={t("progress.empty.description")}
        action={{
          label: t("progress.empty.action"),
          onClick: () => router.push("/workouts"),
        }}
      />
    );
  }

  const { stats, qualityTrend, dailyReps, exerciseDistribution } = progressData;

  // Transform data for charts
  const repsData = dailyReps.map(point => ({
    date: point.date,
    reps: point.reps,
  }));

  const qualityData = qualityTrend.map(point => ({
    date: point.date,
    quality: Math.round(point.quality),
  }));

  const pieData = exerciseDistribution.map((dist, index) => ({
    name: dist.exerciseType,
    value: dist.count,
    color: ['#3B82F6', '#22D3EE', '#A855F7', '#F59E0B', '#EF4444'][index % 5],
  }));

  return (
    <div className="space-y-6 md:space-y-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2">{t("progress.title")}</h1>
        <p className="text-sm md:text-base text-muted-foreground">{t("progress.subtitle")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["week", "month", "year"] as const).map((range) => (
          <Button
            key={range}
            type="button"
            variant={timeRange === range ? "default" : "outline"}
            className={cn(timeRange === range && "gradient-primary text-white")}
            onClick={() => setTimeRange(range)}
          >
            {t(`progress.range.${range}`)}
          </Button>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("progress.stats.total_workouts")}</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalWorkouts}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-500 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> {t("progress.stats.keep_it_up")}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("progress.stats.streak")}</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.currentStreak} {t("progress.stats.days")}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("progress.stats.keep_it_up")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("progress.stats.avg_quality")}</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(stats.averageQuality)}%</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-500 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> {t("progress.stats.great_form")}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("progress.stats.total_reps")}</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalReps}</div>
            <p className="text-xs text-muted-foreground">
              {t("progress.stats.all_time")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <Tabs defaultValue="reps" className="space-y-4">
        <TabsList>
          <TabsTrigger value="reps">{t("progress.tabs.reps")}</TabsTrigger>
          <TabsTrigger value="quality">{t("progress.tabs.quality")}</TabsTrigger>
          {pieData.length > 0 && <TabsTrigger value="distribution">{t("progress.tabs.distribution")}</TabsTrigger>}
        </TabsList>

        <TabsContent value="reps" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("progress.reps.title")}</CardTitle>
              <CardDescription>
                {timeRange === "year" ? t("progress.reps.desc_year") : t("progress.reps.desc_default")}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              {repsData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={repsData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="reps" stroke="#3B82F6" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  {t("progress.reps.no_data")}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quality" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("progress.quality.title")}</CardTitle>
              <CardDescription>
                {timeRange === "year" ? t("progress.quality.desc_year") : t("progress.quality.desc_default")}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              {qualityData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={qualityData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="quality" fill="#3B82F6" name={t("progress.quality.legend")} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  {t("progress.quality.no_data")}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {pieData.length > 0 && (
          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t("progress.distribution.title")}</CardTitle>
                <CardDescription>{t("progress.distribution.description")}</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px] flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={120}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
