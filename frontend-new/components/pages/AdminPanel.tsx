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

export function AdminPanel() {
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
        toast.error("Failed to load admin data");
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
        toast.error("Failed to load consultation messages");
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
      toast.success("User status updated");
    } catch (error) {
      console.error("Failed to update user status:", error);
      toast.error("Failed to update user status");
    }
  };

  const handleRoleChange = async (user: AdminUserResponse, role: string) => {
    try {
      const updated = await adminApi.updateUserRoles(user.id, [role]);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success("User role updated");
    } catch (error) {
      console.error("Failed to update user role:", error);
      toast.error("Failed to update user role");
    }
  };

  const handleWorkoutVisibility = async (workout: AdminWorkoutResponse, isPublic: boolean) => {
    try {
      const updated = await adminApi.updateWorkoutVisibility(workout.id, isPublic);
      setWorkouts((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success("Workout visibility updated");
    } catch (error) {
      console.error("Failed to update workout visibility:", error);
      toast.error("Failed to update workout visibility");
    }
  };

  const handleWorkoutDelete = async (workout: AdminWorkoutResponse) => {
    try {
      await adminApi.deleteWorkout(workout.id);
      setWorkouts((current) => current.filter((item) => item.id !== workout.id));
      toast.success("Workout deleted");
    } catch (error) {
      console.error("Failed to delete workout:", error);
      toast.error("Failed to delete workout");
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
        <h1>Admin Panel</h1>
        <p className="text-[#64748B]">Manage users, roles, and workout visibility</p>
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
            <p className="text-sm text-[#64748B] mt-1">Active Users</p>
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
            <p className="text-sm text-[#64748B] mt-1">Coaches</p>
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
            <p className="text-sm text-[#64748B] mt-1">Private Workouts</p>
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
            <p className="text-sm text-[#64748B] mt-1">Public Workouts</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="grid w-full max-w-2xl grid-cols-4">
          <TabsTrigger value="users">
            <Users className="h-4 w-4 mr-2" />
            User Management
          </TabsTrigger>
          <TabsTrigger value="content">
            <Shield className="h-4 w-4 mr-2" />
            Workouts
          </TabsTrigger>
          <TabsTrigger value="consultations">
            <Clock className="h-4 w-4 mr-2" />
            Consultations
          </TabsTrigger>
          <TabsTrigger value="nutrition">
            <CheckCircle className="h-4 w-4 mr-2" />
            Nutrition
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>User Management</CardTitle>
                  <CardDescription>Manage accounts, statuses, and role assignments</CardDescription>
                </div>
                <div className="flex gap-2">
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                    <Input
                      placeholder="Search users..."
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
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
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
                        {new Date(user.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "USER")}>Set USER</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "COACH")}>Set COACH</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "SUPPORT")}>Set SUPPORT</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRoleChange(user, "ADMIN")}>Set ADMIN</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-[#EF4444]" onClick={() => handleStatusToggle(user)}>
                              {user.status === 'ACTIVE' ? 'Block User' : 'Activate User'}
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
              <CardTitle>Workout Visibility</CardTitle>
              <CardDescription>Approve workouts for public listing or remove them</CardDescription>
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
                              {item.category || "uncategorized"}
                            </Badge>
                            <h4 className="font-medium">{item.name}</h4>
                            <Badge variant="outline">{item.isPublic ? "PUBLIC" : "PRIVATE"}</Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-[#64748B]">
                            <span>By {item.creatorName}</span>
                            <span>•</span>
                            <span>{item.difficulty}</span>
                            <span>•</span>
                            <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleWorkoutVisibility(item, !item.isPublic)}
                          >
                            {item.isPublic ? "Make Private" : "Publish"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                            onClick={() => handleWorkoutDelete(item)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Delete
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
                <CardTitle>Consultation Moderation</CardTitle>
                <CardDescription>Admin oversight for consultation workflow, statuses, and message content</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Requester</TableHead>
                      <TableHead>Goal</TableHead>
                      <TableHead>Assigned</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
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
                              <SelectItem value="PENDING">PENDING</SelectItem>
                              <SelectItem value="IN_PROGRESS">IN_PROGRESS</SelectItem>
                              <SelectItem value="SCHEDULED">SCHEDULED</SelectItem>
                              <SelectItem value="RESOLVED">RESOLVED</SelectItem>
                              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>{new Date(consultation.createdAt).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="text-lg">Messages</CardTitle>
                <CardDescription>{selectedConsultationId ? `Consultation ${selectedConsultationId.slice(0, 8)}` : "Select a consultation"}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {consultationMessagesLoading ? (
                  <p className="text-sm text-[#64748B]">Loading messages...</p>
                ) : consultationMessages.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No messages.</p>
                ) : (
                  <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl border p-3">
                    {consultationMessages.map((msg) => (
                      <div key={msg.id} className="rounded-xl border bg-white p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium">{msg.authorName} <span className="text-xs text-[#64748B]">({msg.authorRole})</span></div>
                            <div className="text-xs text-[#64748B]">{new Date(msg.createdAt).toLocaleString()}</div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                              onClick={async () => {
                                await adminApi.deleteConsultationMessage(msg.id, false);
                                await refreshConsultationMessages();
                                toast.success("Message deleted");
                              }}
                            >
                              Delete
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444]/10"
                              onClick={async () => {
                                await adminApi.deleteConsultationMessage(msg.id, true);
                                await refreshConsultationMessages();
                                toast.success("Message + attachment deleted");
                              }}
                            >
                              Delete + file
                            </Button>
                          </div>
                        </div>
                        {msg.messageText ? <div className="mt-2 text-sm">{msg.messageText}</div> : null}
                        {msg.attachmentUrl ? (
                          <div className="mt-2 flex items-center justify-between gap-3">
                            <a className="text-xs underline text-[#2563EB]" href={msg.attachmentUrl} target="_blank" rel="noreferrer">Open attachment</a>
                            {msg.attachmentKey ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={async () => {
                                  await adminApi.deleteFileByKey(msg.attachmentKey!);
                                  toast.success("File deleted");
                                }}
                              >
                                Delete file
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
              <CardTitle>Nutrition Plan Moderation</CardTitle>
              <CardDescription>Inspect saved plans across users and remove invalid data</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Goal</TableHead>
                    <TableHead>Macros</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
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
                      <TableCell>{plan.active ? "Yes" : "No"}</TableCell>
                      <TableCell>{new Date(plan.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={async () => {
                          await adminApi.deleteNutritionPlan(plan.id);
                          setNutritionPlans((current) => current.filter((item) => item.id !== plan.id));
                        }}>
                          Delete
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
              <CardTitle>Nutrition Diary Moderation</CardTitle>
              <CardDescription>Inspect diary entries across users and remove invalid or spam data</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Meal</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Macros</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nutritionDiary.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <div className="font-medium">{entry.userName}</div>
                        <div className="text-xs text-[#64748B]">{entry.userEmail}</div>
                      </TableCell>
                      <TableCell>{new Date(entry.entryDate).toLocaleDateString()}</TableCell>
                      <TableCell className="uppercase text-xs">{entry.mealType}</TableCell>
                      <TableCell>{entry.title}</TableCell>
                      <TableCell>{entry.calories} kcal • {entry.protein}/{entry.carbs}/{entry.fats}</TableCell>
                      <TableCell>{new Date(entry.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={async () => {
                          await adminApi.deleteNutritionDiaryEntry(entry.id);
                          setNutritionDiary((current) => current.filter((item) => item.id !== entry.id));
                          toast.success("Diary entry deleted");
                        }}>
                          Delete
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
