"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Users, Shield, Search, MoreHorizontal, CheckCircle, XCircle, Clock } from "lucide-react";
import { Badge } from "../ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { adminApi } from "@/lib/api";
import type {
  AdminConsultationMessageResponse,
  AdminConsultationResponse,
  AdminNutritionDiaryEntryResponse,
  AdminNutritionPlanResponse,
  AdminUserResponse,
  AdminWorkoutResponse,
} from "@/types/api";
import { LoadingSpinner } from "../ui/loading-spinner";
import { toast } from "sonner";
import { useI18n } from "@/contexts/I18nContext";

export function AdminPanel() {
  const { t, localeTag } = useI18n();
  const [users, setUsers] = useState<AdminUserResponse[]>([]);
  const [workouts, setWorkouts] = useState<AdminWorkoutResponse[]>([]);
  const [consultations, setConsultations] = useState<AdminConsultationResponse[]>([]);
  const [selectedConsultationId, setSelectedConsultationId] = useState<string | null>(null);
  const [consultationMessages, setConsultationMessages] = useState<AdminConsultationMessageResponse[]>([]);
  const [consultationMessagesLoading, setConsultationMessagesLoading] = useState(false);
  const [nutritionPlans, setNutritionPlans] = useState<AdminNutritionPlanResponse[]>([]);
  const [nutritionDiary, setNutritionDiary] = useState<AdminNutritionDiaryEntryResponse[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [usersData, workoutsData, consultationsData, nutritionPlansData, diaryData] = await Promise.all([
          adminApi.getUsers(),
          adminApi.getWorkouts(),
          adminApi.getConsultations(),
          adminApi.getNutritionPlans(),
          adminApi.getNutritionDiary(),
        ]);
        setUsers(usersData);
        setWorkouts(workoutsData);
        setConsultations(consultationsData);
        setSelectedConsultationId((current) => current ?? consultationsData[0]?.id ?? null);
        setNutritionPlans(nutritionPlansData);
        setNutritionDiary(diaryData);
      } catch (error) {
        console.error("Failed to load admin data:", error);
        toast.error(t("admin.toast.load_failed"));
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    const loadMessages = async () => {
      if (!selectedConsultationId) {
        setConsultationMessages([]);
        return;
      }
      try {
        setConsultationMessagesLoading(true);
        const messages = await adminApi.getConsultationMessages(selectedConsultationId);
        setConsultationMessages(messages);
      } catch (error) {
        console.error("Failed to load consultation messages:", error);
        toast.error(t("admin.toast.messages_load_failed"));
      } finally {
        setConsultationMessagesLoading(false);
      }
    };

    void loadMessages();
  }, [selectedConsultationId]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      user.fullName.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)
    );
  }, [users, search]);

  const handleStatusToggle = async (user: AdminUserResponse) => {
    const nextStatus = user.status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
    try {
      const updated = await adminApi.updateUserStatus(user.id, nextStatus);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success(t("admin.toast.user_status_updated"));
    } catch (error) {
      console.error("Failed to update user status:", error);
      toast.error(t("admin.toast.user_status_update_failed"));
    }
  };

  const handleRoleChange = async (user: AdminUserResponse, role: string) => {
    try {
      const updated = await adminApi.updateUserRoles(user.id, [role]);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success(t("admin.toast.user_role_updated"));
    } catch (error) {
      console.error("Failed to update user role:", error);
      toast.error(t("admin.toast.user_role_update_failed"));
    }
  };

  const handleWorkoutVisibility = async (workout: AdminWorkoutResponse, isPublic: boolean) => {
    try {
      const updated = await adminApi.updateWorkoutVisibility(workout.id, isPublic);
      setWorkouts((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success(t("admin.toast.workout_visibility_updated"));
    } catch (error) {
      console.error("Failed to update workout visibility:", error);
      toast.error(t("admin.toast.workout_visibility_update_failed"));
    }
  };

  const handleWorkoutDelete = async (workout: AdminWorkoutResponse) => {
    try {
      await adminApi.deleteWorkout(workout.id);
      setWorkouts((current) => current.filter((item) => item.id !== workout.id));
      toast.success(t("admin.toast.workout_deleted"));
    } catch (error) {
      console.error("Failed to delete workout:", error);
      toast.error(t("admin.toast.workout_delete_failed"));
    }
  };

  const refreshConsultationMessages = async () => {
    if (!selectedConsultationId) return;
    const messages = await adminApi.getConsultationMessages(selectedConsultationId);
    setConsultationMessages(messages);
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const activeUsers = users.filter((user) => user.status === "ACTIVE").length;
  const activeCoaches = users.filter((user) => user.roles.includes("COACH")).length;
  const pendingReviews = workouts.filter((workout) => !workout.isPublic).length;
  const approvedThisWeek = workouts.filter((workout) => workout.isPublic).length;

  return (
    <div className="space-y-6">
      <div>
        <h1>{t("admin.title")}</h1>
        <p className="text-[#64748B]">{t("admin.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-[#3B82F6]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#3B82F6]">{activeUsers}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("admin.stats.active_users")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#22D3EE]/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-[#22D3EE]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#22D3EE]">{activeCoaches}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("admin.stats.coaches")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#F59E0B]/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-[#F59E0B]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#F59E0B]">{pendingReviews}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("admin.stats.private_workouts")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#10B981]/10 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-[#10B981]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#10B981]">{approvedThisWeek}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("admin.stats.public_workouts")}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-4">
          <TabsTrigger value="users">
            <Users className="h-4 w-4 mr-2" />
            {t("admin.tabs.users")}
          </TabsTrigger>
          <TabsTrigger value="content">
            <Shield className="h-4 w-4 mr-2" />
            {t("admin.tabs.workouts")}
          </TabsTrigger>
          <TabsTrigger value="consultations">
            <Clock className="h-4 w-4 mr-2" />
            {t("admin.tabs.consultations")}
          </TabsTrigger>
          <TabsTrigger value="nutrition">
            <CheckCircle className="h-4 w-4 mr-2" />
            {t("admin.tabs.nutrition")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t("admin.users.title")}</CardTitle>
                  <CardDescription>{t("admin.users.description")}</CardDescription>
                </div>
                <div className="flex gap-2">
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                    <Input
                      placeholder={t("admin.users.search_placeholder")}
                      className="pl-10"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("admin.users.table.user")}</TableHead>
                    <TableHead>{t("admin.users.table.email")}</TableHead>
                    <TableHead>{t("admin.users.table.role")}</TableHead>
                    <TableHead>{t("admin.users.table.status")}</TableHead>
                    <TableHead>{t("admin.users.table.joined")}</TableHead>
                    <TableHead className="text-right">{t("admin.users.table.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.fullName}</TableCell>
                      <TableCell className="text-[#64748B]">{user.email}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            user.roles.includes('ADMIN') ? 'border-[#EF4444] text-[#EF4444]' :
                            user.roles.includes('COACH') ? 'border-[#3B82F6] text-[#3B82F6]' :
                            user.roles.includes('SUPPORT') ? 'border-[#F59E0B] text-[#F59E0B]' :
                            'border-[#64748B] text-[#64748B]'
                          }
                        >
                          {user.roles.join(", ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            user.status === 'ACTIVE'
                              ? 'bg-[#10B981] hover:bg-[#10B981]'
                              : 'bg-[#EF4444] hover:bg-[#EF4444]'
                          }
                        >
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[#64748B]">
                        {new Date(user.createdAt).toLocaleDateString(localeTag)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>{t("admin.users.menu.actions")}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "USER")}>{t("admin.users.menu.set_user")}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "COACH")}>{t("admin.users.menu.set_coach")}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "SUPPORT")}>{t("admin.users.menu.set_support")}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "ADMIN")}>{t("admin.users.menu.set_admin")}</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-[#EF4444]" onClick={() => handleStatusToggle(user)}>
                              {user.status === 'ACTIVE' ? t("admin.users.menu.block_user") : t("admin.users.menu.activate_user")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="content" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("admin.workouts.title")}</CardTitle>
              <CardDescription>{t("admin.workouts.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {workouts.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <Badge variant="outline" className="border-[#3B82F6] text-[#3B82F6]">
                              {item.category || t("admin.workouts.uncategorized")}
                            </Badge>
                            <h4 className="font-medium">{item.name}</h4>
                            <Badge variant="outline">{item.isPublic ? t("admin.workouts.public") : t("admin.workouts.private")}</Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-[#64748B]">
                            <span>{t("admin.workouts.by", { name: item.creatorName })}</span>
                            <span>•</span>
                            <span>{item.difficulty}</span>
                            <span>•</span>
                            <span>{new Date(item.createdAt).toLocaleDateString(localeTag)}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleWorkoutVisibility(item, !item.isPublic)}
                          >
                            {item.isPublic ? t("admin.workouts.make_private") : t("admin.workouts.publish")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                            onClick={() => handleWorkoutDelete(item)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            {t("common.delete")}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

	        <TabsContent value="consultations" className="space-y-6">
	          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
	            <Card>
	              <CardHeader>
	                <CardTitle>{t("admin.consultations.title")}</CardTitle>
	                <CardDescription>{t("admin.consultations.description")}</CardDescription>
	              </CardHeader>
	              <CardContent>
	                <Table>
                  <TableHeader>
	                    <TableRow>
	                      <TableHead>{t("admin.consultations.table.requester")}</TableHead>
	                      <TableHead>{t("admin.consultations.table.goal")}</TableHead>
	                      <TableHead>{t("admin.consultations.table.assigned")}</TableHead>
	                      <TableHead>{t("admin.consultations.table.status")}</TableHead>
	                      <TableHead>{t("admin.consultations.table.created")}</TableHead>
	                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {consultations.map((consultation) => (
                      <TableRow
                        key={consultation.id}
                        className={consultation.id === selectedConsultationId ? "bg-[#F8FAFC]" : undefined}
                        onClick={() => setSelectedConsultationId(consultation.id)}
                      >
                        <TableCell>
                          <div className="font-medium">{consultation.requesterName}</div>
                          <div className="text-xs text-[#64748B]">{consultation.requesterEmail}</div>
	                        </TableCell>
	                        <TableCell>{consultation.goal}</TableCell>
	                        <TableCell>{consultation.assignedUserName || consultation.assignedRole}</TableCell>
                        <TableCell>
                          <Select value={consultation.status} onValueChange={async (value) => {
                            const updated = await adminApi.updateConsultationStatus(consultation.id, value);
                            setConsultations((current) => current.map((item) => item.id === updated.id ? updated : item));
                          }}>
	                            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
	                            <SelectContent>
	                              <SelectItem value="PENDING">{t("consultation.status.PENDING")}</SelectItem>
	                              <SelectItem value="IN_PROGRESS">{t("consultation.status.IN_PROGRESS")}</SelectItem>
	                              <SelectItem value="SCHEDULED">{t("consultation.status.SCHEDULED")}</SelectItem>
	                              <SelectItem value="RESOLVED">{t("consultation.status.RESOLVED")}</SelectItem>
	                              <SelectItem value="CANCELLED">{t("consultation.status.CANCELLED")}</SelectItem>
	                            </SelectContent>
	                          </Select>
	                        </TableCell>
	                        <TableCell>{new Date(consultation.createdAt).toLocaleDateString(localeTag)}</TableCell>
	                      </TableRow>
	                    ))}
	                  </TableBody>
	                </Table>
	              </CardContent>
	            </Card>

	            <Card className="h-fit">
	              <CardHeader>
	                <CardTitle className="text-lg">{t("admin.messages.title")}</CardTitle>
	                <CardDescription>
	                  {selectedConsultationId
	                    ? t("admin.messages.consultation_label", { id: selectedConsultationId.slice(0, 8) })
	                    : t("admin.messages.select_consultation")}
	                </CardDescription>
	              </CardHeader>
	              <CardContent className="space-y-3">
	                {consultationMessagesLoading ? (
	                  <p className="text-sm text-[#64748B]">{t("admin.messages.loading")}</p>
	                ) : consultationMessages.length === 0 ? (
	                  <p className="text-sm text-[#64748B]">{t("admin.messages.empty")}</p>
	                ) : (
                  <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl border p-3">
                    {consultationMessages.map((msg) => (
                      <div key={msg.id} className="rounded-xl border bg-white p-3">
                        <div className="flex items-start justify-between gap-3">
	                            <div>
	                              <div className="text-sm font-medium">{msg.authorName} <span className="text-xs text-[#64748B]">({msg.authorRole})</span></div>
	                              <div className="text-xs text-[#64748B]">{new Date(msg.createdAt).toLocaleString(localeTag)}</div>
	                            </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                              onClick={async () => {
	                                await adminApi.deleteConsultationMessage(msg.id, false);
	                                await refreshConsultationMessages();
	                                toast.success(t("admin.toast.message_deleted"));
	                              }}
	                            >
	                              {t("common.delete")}
	                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                              onClick={async () => {
	                                await adminApi.deleteConsultationMessage(msg.id, true);
	                                await refreshConsultationMessages();
	                                toast.success(t("admin.toast.message_and_attachment_deleted"));
	                              }}
	                            >
	                              {t("admin.messages.delete_with_file")}
	                            </Button>
	                          </div>
	                        </div>
                        {msg.messageText ? <div className="mt-2 text-sm">{msg.messageText}</div> : null}
	                        {msg.attachmentUrl ? (
	                          <div className="mt-2 flex items-center justify-between gap-3">
	                            <a className="text-xs underline text-[#2563EB]" href={msg.attachmentUrl} target="_blank" rel="noreferrer">
	                              {t("admin.messages.open_attachment")}
	                            </a>
	                            {msg.attachmentKey ? (
                              <Button
                                variant="outline"
                                size="sm"
	                                onClick={async () => {
	                                  await adminApi.deleteFileByKey(msg.attachmentKey!);
	                                  toast.success(t("admin.toast.file_deleted"));
	                                }}
	                              >
	                                {t("admin.messages.delete_file")}
	                              </Button>
	                            ) : null}
	                          </div>
	                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

	        <TabsContent value="nutrition" className="space-y-6">
	          <Card>
	            <CardHeader>
	              <CardTitle>{t("admin.nutrition_plans.title")}</CardTitle>
	              <CardDescription>{t("admin.nutrition_plans.description")}</CardDescription>
	            </CardHeader>
	            <CardContent>
	              <Table>
                <TableHeader>
	                  <TableRow>
	                    <TableHead>{t("admin.nutrition_plans.table.user")}</TableHead>
	                    <TableHead>{t("admin.nutrition_plans.table.goal")}</TableHead>
	                    <TableHead>{t("admin.nutrition_plans.table.macros")}</TableHead>
	                    <TableHead>{t("admin.nutrition_plans.table.active")}</TableHead>
	                    <TableHead>{t("admin.nutrition_plans.table.created")}</TableHead>
	                    <TableHead className="text-right">{t("admin.nutrition_plans.table.action")}</TableHead>
	                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nutritionPlans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <div className="font-medium">{plan.userName}</div>
                        <div className="text-xs text-[#64748B]">{plan.userEmail}</div>
                      </TableCell>
	                      <TableCell>{plan.goal}</TableCell>
	                      <TableCell>{plan.calories} kcal • {plan.protein}/{plan.carbs}/{plan.fats}</TableCell>
	                      <TableCell>{plan.active ? t("common.yes") : t("common.no")}</TableCell>
	                      <TableCell>{new Date(plan.createdAt).toLocaleDateString(localeTag)}</TableCell>
	                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={async () => {
                          await adminApi.deleteNutritionPlan(plan.id);
                          setNutritionPlans((current) => current.filter((item) => item.id !== plan.id));
	                        }}>
	                          {t("common.delete")}
	                        </Button>
	                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

	          <Card>
	            <CardHeader>
	              <CardTitle>{t("admin.nutrition_diary.title")}</CardTitle>
	              <CardDescription>{t("admin.nutrition_diary.description")}</CardDescription>
	            </CardHeader>
	            <CardContent>
	              <Table>
                <TableHeader>
	                  <TableRow>
	                    <TableHead>{t("admin.nutrition_diary.table.user")}</TableHead>
	                    <TableHead>{t("admin.nutrition_diary.table.date")}</TableHead>
	                    <TableHead>{t("admin.nutrition_diary.table.meal")}</TableHead>
	                    <TableHead>{t("admin.nutrition_diary.table.title")}</TableHead>
	                    <TableHead>{t("admin.nutrition_diary.table.macros")}</TableHead>
	                    <TableHead>{t("admin.nutrition_diary.table.created")}</TableHead>
	                    <TableHead className="text-right">{t("admin.nutrition_diary.table.action")}</TableHead>
	                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nutritionDiary.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <div className="font-medium">{entry.userName}</div>
                        <div className="text-xs text-[#64748B]">{entry.userEmail}</div>
                      </TableCell>
	                      <TableCell>{new Date(entry.entryDate).toLocaleDateString(localeTag)}</TableCell>
	                      <TableCell className="uppercase text-xs">{entry.mealType}</TableCell>
	                      <TableCell>{entry.title}</TableCell>
	                      <TableCell>{entry.calories} kcal • {entry.protein}/{entry.carbs}/{entry.fats}</TableCell>
	                      <TableCell>{new Date(entry.createdAt).toLocaleDateString(localeTag)}</TableCell>
	                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={async () => {
	                          await adminApi.deleteNutritionDiaryEntry(entry.id);
	                          setNutritionDiary((current) => current.filter((item) => item.id !== entry.id));
	                          toast.success(t("admin.toast.diary_entry_deleted"));
	                        }}>
	                          {t("common.delete")}
	                        </Button>
	                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
