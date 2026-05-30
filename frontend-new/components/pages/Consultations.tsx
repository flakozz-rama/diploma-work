"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { addDays, endOfDay, format, isSameDay, startOfDay } from "date-fns";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { Paperclip, Send, Search, MessageSquare, Star } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { consultationsApi, filesApi, profileApi } from "@/lib/api";
import { storage } from "@/lib/storage";
import { getApiBaseUrl, getWsBaseUrl } from "@/lib/config";
import { useAuth } from "@/contexts/AuthContext";
import type { ConsultationMessageResponse, ConsultationResponse, ConsultationSlotResponse } from "@/types/api";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/auth-tokens";

const coachTypes = [
  { id: "fitness", title: "Fitness Coach", description: "Technique, exercise selection, and weekly structure." },
  { id: "nutrition", title: "Nutrition Coach", description: "Calories, macros, meal structure, and adherence." },
  { id: "recovery", title: "Recovery Specialist", description: "Mobility, warm-up, recovery, and pain-aware adjustments." },
];

const coachCatalog = [
  {
    id: "fitness",
    name: "Fitness Coach",
    specialty: "Technique & program structure",
    rating: 4.9,
    reviews: 120,
    price: "Chat / Video",
    avatarSeed: "Fitness",
    available: true,
  },
  {
    id: "nutrition",
    name: "Nutrition Coach",
    specialty: "Calories, macros, meal structure",
    rating: 4.8,
    reviews: 98,
    price: "Chat / Video",
    avatarSeed: "Nutrition",
    available: true,
  },
  {
    id: "recovery",
    name: "Recovery Specialist",
    specialty: "Mobility, recovery, pain-aware adjustments",
    rating: 4.7,
    reviews: 84,
    price: "Chat / Video",
    avatarSeed: "Recovery",
    available: true,
  },
] as const;

export function Consultations() {
  const router = useRouter();
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const goalInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const isStaffView = Boolean(user?.roles?.some((r) => r === "COACH" || r === "SUPPORT" || r === "ADMIN"));
  const currentUserId = user?.id ?? null;
  const [requests, setRequests] = useState<ConsultationResponse[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessageResponse[]>([]);
  const [slots, setSlots] = useState<ConsultationSlotResponse[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null);
  const [slotsFrom, setSlotsFrom] = useState<Date>(startOfDay(new Date()));
  const [selectedSlotDay, setSelectedSlotDay] = useState<Date | null>(null);
  const [messageText, setMessageText] = useState("");
  const [attachmentThumbs, setAttachmentThumbs] = useState<Record<string, string>>({});
  const [wsState, setWsState] = useState<"disconnected" | "connecting" | "connected" | "error">("disconnected");
  const [email, setEmail] = useState("");
  const [staffFilter, setStaffFilter] = useState<"mine" | "unassigned" | "all">("mine");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [coachTypeFilter, setCoachTypeFilter] = useState<string>("all");
  const [coachSearch, setCoachSearch] = useState("");
  const [coachAvailability, setCoachAvailability] = useState<"all" | "available">("all");
  const [formData, setFormData] = useState({
    coachType: "fitness",
    format: "chat",
    goal: "",
    notes: "",
  });

  const mergeMessages = useCallback(
    (incoming: ConsultationMessageResponse[]) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      setMessages((current) => {
        const map = new Map<string, ConsultationMessageResponse>();
        for (const msg of current) {
          if (msg?.id) map.set(msg.id, msg);
        }
        for (const msg of incoming) {
          if (msg?.id && !map.has(msg.id)) {
            map.set(msg.id, msg);
          }
        }
        const merged = Array.from(map.values());
        merged.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        return merged;
      });
    },
    [setMessages],
  );

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [profile, consultationItems] = await Promise.all([
          profileApi.getMyProfile(),
          consultationsApi.getAll(),
        ]);
        setEmail(profile.email);
        setRequests(consultationItems);
        setSelectedRequestId((current) => current ?? consultationItems[0]?.id ?? null);
      } catch (error) {
        console.error("Failed to load consultations:", error);
        toast.error("Failed to load consultations");
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, []);

  const filteredRequests = useMemo(() => {
    let list = [...requests];

    if (isStaffView) {
      if (staffFilter === "mine" && currentUserId) {
        list = list.filter((c) => c.assignedUserId === currentUserId);
      } else if (staffFilter === "unassigned") {
        list = list.filter((c) => !c.assignedUserId);
      }
    }

    if (statusFilter !== "all") {
      list = list.filter((c) => String(c.status).toUpperCase() === statusFilter);
    }
    if (coachTypeFilter !== "all") {
      list = list.filter((c) => String(c.coachType).toLowerCase() === coachTypeFilter);
    }

    return list;
  }, [requests, isStaffView, staffFilter, currentUserId, statusFilter, coachTypeFilter]);

  useEffect(() => {
    if (!filteredRequests.length) {
      setSelectedRequestId(null);
      return;
    }
    setSelectedRequestId((current) => {
      if (current && filteredRequests.some((c) => c.id === current)) return current;
      return filteredRequests[0].id;
    });
  }, [filteredRequests]);

  const selectedRequest = requests.find((request) => request.id === selectedRequestId) || null;
  const videoRoomUrl = useMemo(() => {
    if (!selectedRequestId || selectedRequest?.preferredFormat !== "video") return null;
    return `/video-room?consultationId=${encodeURIComponent(selectedRequestId)}`;
  }, [selectedRequestId, selectedRequest?.preferredFormat]);

  const isBookingEnabled = Boolean(!isStaffView && selectedRequest?.preferredFormat === "video");
  const weekDays = useMemo(() => {
    const start = startOfDay(slotsFrom);
    return Array.from({ length: 7 }).map((_, i) => addDays(start, i));
  }, [slotsFrom]);

  const slotCountByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of weekDays) {
      map.set(startOfDay(d).toISOString(), 0);
    }
    for (const slot of slots) {
      const key = startOfDay(new Date(slot.startsAt)).toISOString();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [slots, weekDays]);

  const visibleSlots = useMemo(() => {
    if (!selectedSlotDay) return slots;
    return slots.filter((s) => isSameDay(new Date(s.startsAt), selectedSlotDay));
  }, [slots, selectedSlotDay]);

  const loadSlots = useCallback(async () => {
    if (!selectedRequest) return;
    if (isStaffView) return;
    try {
      // Week window (7 days).
      const from = startOfDay(slotsFrom).toISOString();
      const to = endOfDay(addDays(startOfDay(slotsFrom), 6)).toISOString();
      const items = await consultationsApi.getSlots({
        coachType: selectedRequest.coachType,
        from,
        to,
      });
      const preferred = String(selectedRequest.preferredFormat || "").toLowerCase();
      const filtered = preferred
        ? items.filter((slot) => String(slot.preferredFormat || "").toLowerCase() === preferred)
        : items;
      setSlots(filtered);
    } catch (error) {
      console.error("Failed to load slots:", error);
      toast.error("Failed to load slots");
    }
  }, [selectedRequest, slotsFrom, isStaffView]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    if (!selectedRequestId) return;
    setSlotsFrom(startOfDay(new Date()));
    setSelectedSlotDay(null);
  }, [selectedRequestId]);

  const disconnectWs = useCallback((resetRetry: boolean = true) => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (resetRetry) {
      reconnectAttemptRef.current = 0;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "disconnect");
      } catch (error) {
        // ignore
      }
      wsRef.current = null;
    }
    setWsState("disconnected");
  }, []);

  const connectWs = useCallback(
    async (consultationId: string) => {
      disconnectWs(false);
      setWsState("connecting");

      try {
        const wsBase = getWsBaseUrl();
        const token = await getAccessToken();
        const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
        const ws = new WebSocket(`${wsBase}/ws/consultations/${consultationId}${tokenParam}`);

        ws.onopen = () => {
          reconnectAttemptRef.current = 0;
          setWsState("connected");
        };

        ws.onclose = (event) => {
          wsRef.current = null;
          const wasIntentional = event.code === 1000 && event.reason === "disconnect";
          if (wasIntentional) {
            setWsState("disconnected");
            return;
          }

          // Exponential backoff reconnect (mobile background, token race, network).
          const attempt = Math.min(reconnectAttemptRef.current + 1, 8);
          reconnectAttemptRef.current = attempt;
          const delay = Math.min(10_000, 500 * Math.pow(2, attempt - 1));

          setWsState("error");
          reconnectTimerRef.current = window.setTimeout(() => {
            void connectWs(consultationId);
          }, delay);
        };

        ws.onerror = () => {
          setWsState("error");
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "history" && Array.isArray(data.messages)) {
              mergeMessages(data.messages);
            }
            if (data.type === "message" && data.message) {
              mergeMessages([data.message]);
            }
          } catch (error) {
            console.error("Failed to parse WS message:", error);
          }
        };

        wsRef.current = ws;
      } catch (error) {
        console.error("Failed to connect WS:", error);
        setWsState("error");
      }
    },
    [disconnectWs, mergeMessages],
  );

  const handleCancelBooking = async () => {
    if (!selectedRequest) return;
    try {
      setSubmitting(true);
      const updated = await consultationsApi.cancelBooking(selectedRequest.id);
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success("Booking cancelled.");
      await loadSlots();
    } catch (error) {
      console.error("Failed to cancel booking:", error);
      toast.error("Failed to cancel booking");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadIcs = async () => {
    if (!selectedRequest) return;
    try {
      const apiUrl = getApiBaseUrl();
      const response = await fetch(`${apiUrl}/api/consultations/${selectedRequest.id}/invite.ics`, {
        credentials: "include",
        headers: {
          ...(storage.getItemSync("auth_tokens")
            ? { Authorization: `Bearer ${JSON.parse(storage.getItemSync("auth_tokens") || "{}")?.accessToken || ""}` }
            : {}),
        },
      });
      if (!response.ok) throw new Error("Failed to fetch invite");
      const text = await response.text();
      const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `consultation-${selectedRequest.id}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download ICS:", error);
      toast.error("Failed to download calendar invite");
    }
  };

  useEffect(() => {
    const loadThumbs = async () => {
      const keys = messages
        .map((msg) => msg.attachmentKey)
        .filter((key): key is string => Boolean(key))
        .filter((key) => /\.(png|jpe?g)$/i.test(key))
        .filter((key) => !attachmentThumbs[key]);

      if (keys.length === 0) return;

      await Promise.all(
        keys.slice(0, 8).map(async (key) => {
          try {
            const variant = await filesApi.createImageVariant({ key, maxWidth: 720, maxHeight: 720 });
            setAttachmentThumbs((current) => ({ ...current, [key]: variant.url }));
          } catch (error) {
            console.error("Failed to create attachment thumbnail:", error);
          }
        }),
      );
    };

    void loadThumbs();
  }, [messages, attachmentThumbs]);

  useEffect(() => {
    // Keep latest messages visible (especially on mobile).
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  useEffect(() => {
    const loadDetails = async () => {
      if (!selectedRequestId || !selectedRequest) {
        setMessages([]);
        setSlots([]);
        disconnectWs();
        return;
      }

      try {
        setMessageLoading(true);
        const [messageData] = await Promise.all([
          consultationsApi.getMessages(selectedRequestId),
        ]);
        setMessages(messageData);
        // Always connect websocket for realtime updates (works for both chat/video consultations).
        void connectWs(selectedRequestId);
      } catch (error) {
        console.error("Failed to load consultation details:", error);
        toast.error("Failed to load consultation details");
      } finally {
        setMessageLoading(false);
      }
    };

    void loadDetails();
  }, [selectedRequestId, selectedRequest, connectWs, disconnectWs]);

  useEffect(() => {
    return () => disconnectWs();
  }, [disconnectWs]);

  const nextSuggestedCoach = useMemo(
    () => coachTypes.find((coach) => coach.id === formData.coachType),
    [formData.coachType],
  );

  const visibleCoaches = useMemo(() => {
    const search = coachSearch.trim().toLowerCase();
    return coachCatalog.filter((coach) => {
      if (coachAvailability === "available" && !coach.available) return false;
      if (!search) return true;
      return coach.name.toLowerCase().includes(search) || coach.specialty.toLowerCase().includes(search);
    });
  }, [coachAvailability, coachSearch]);

  const handleSubmit = async () => {
    if (isStaffView) return;
    if (!formData.goal.trim()) {
      toast.error("Add a short goal for the consultation request.");
      return;
    }

    try {
      setSubmitting(true);
      const created = await consultationsApi.create({
        coachType: formData.coachType,
        preferredFormat: formData.format,
        goal: formData.goal.trim(),
        notes: formData.notes.trim() || undefined,
      });
      setRequests((current) => [created, ...current]);
      setSelectedRequestId(created.id);
      setFormData((current) => ({ ...current, goal: "", notes: "" }));
      toast.success("Consultation request saved.");
    } catch (error) {
      console.error("Failed to save consultation request:", error);
      toast.error("Failed to save consultation request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendMessage = useCallback(async (attachment?: { url: string; key: string }) => {
    if (!selectedRequestId) return;
    const trimmedMessage = messageText.trim();
    if (!trimmedMessage && !attachment) {
      toast.error("Add a message or attach a file.");
      return;
    }

    try {
      setSendingMessage(true);
      if (wsState === "connected" && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "message",
            messageText: trimmedMessage || undefined,
            attachmentUrl: attachment?.url,
            attachmentKey: attachment?.key,
          }),
        );
      } else {
        const created = await consultationsApi.sendMessage(selectedRequestId, {
          messageText: trimmedMessage || undefined,
          attachmentUrl: attachment?.url,
          attachmentKey: attachment?.key,
        });
        mergeMessages([created]);
      }
      setMessageText("");
    } catch (error) {
      console.error("Failed to send consultation message:", error);
      toast.error("Failed to send message");
    } finally {
      setSendingMessage(false);
    }
  }, [mergeMessages, messageText, selectedRequestId, wsState]);

  const handleAttachmentUpload = async (file?: File) => {
    if (!file || !selectedRequestId) return;
    try {
      const uploaded = await filesApi.upload(file, "consultations");
      await handleSendMessage({ url: uploaded.url, key: uploaded.key });
      toast.success("Attachment uploaded");
    } catch (error) {
      console.error("Failed to upload attachment:", error);
      toast.error("Failed to upload attachment");
    }
  };

  const handleBookSlot = async (slotId: string) => {
    if (isStaffView) return;
    if (!selectedRequestId) return;
    try {
      setBookingSlotId(slotId);
      const updated = await consultationsApi.bookSlot(selectedRequestId, { slotId });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSlots((current) => current.filter((item) => item.id !== slotId));
      toast.success("Consultation slot booked.");
    } catch (error) {
      console.error("Failed to book consultation slot:", error);
      toast.error("Failed to book slot");
    } finally {
      setBookingSlotId(null);
    }
  };

  const handleStaffAssignToMe = async () => {
    if (!isStaffView || !selectedRequest || !currentUserId) return;
    try {
      setSubmitting(true);
      const updated = await consultationsApi.update(selectedRequest.id, { assignedUserId: currentUserId });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success("Assigned to you.");
    } catch (error) {
      console.error("Failed to assign consultation:", error);
      toast.error("Failed to assign consultation");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffStatusChange = async (status: string) => {
    if (!isStaffView || !selectedRequest) return;
    try {
      setSubmitting(true);
      const updated = await consultationsApi.update(selectedRequest.id, { status });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success("Status updated.");
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("Failed to update status");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffRouteRole = async (role: string) => {
    if (!isStaffView || !selectedRequest) return;
    try {
      setSubmitting(true);
      const updated = await consultationsApi.update(selectedRequest.id, { assignedRole: role });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success("Routed.");
    } catch (error) {
      console.error("Failed to route role:", error);
      toast.error("Failed to route role");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">Consultations</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          Threads, attachments, booking slots, and video rooms.
        </p>
      </div>

      <Tabs defaultValue={isStaffView ? "chats" : "find"} className="space-y-6">
        <TabsList className={`grid w-full max-w-md ${isStaffView ? "grid-cols-1" : "grid-cols-2"}`}>
          {!isStaffView ? (
            <TabsTrigger value="find">
              <Search className="h-4 w-4 mr-2" />
              Find a Coach
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="chats">
            <MessageSquare className="h-4 w-4 mr-2" />
            My Chats
          </TabsTrigger>
        </TabsList>

        {!isStaffView ? (
          <TabsContent value="find" className="space-y-6">
            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <Input
                      placeholder="Search coaches by name or specialty..."
                      className="w-full"
                      value={coachSearch}
                      onChange={(e) => setCoachSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Select
                      value={formData.coachType}
                      onValueChange={(value) => setFormData((current) => ({ ...current, coachType: value }))}
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {coachTypes.map((coach) => (
                          <SelectItem key={coach.id} value={coach.id}>
                            {coach.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={coachAvailability} onValueChange={(value) => setCoachAvailability(value as any)}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Coaches</SelectItem>
                        <SelectItem value="available">Available Now</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {nextSuggestedCoach ? <p className="mt-3 text-sm text-slate-500">{nextSuggestedCoach.description}</p> : null}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {visibleCoaches.map((coach) => (
                <Card key={coach.id} className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4 mb-4">
                      <Avatar className="w-16 h-16">
                        <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(coach.avatarSeed)}`} />
                        <AvatarFallback className="bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] text-white">
                          {coach.name.split(" ").map((n) => n[0]).join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{coach.name}</h3>
                          {coach.available ? <Badge className="bg-[#10B981] text-white text-xs">Available</Badge> : null}
                        </div>
                        <p className="text-sm text-[#64748B] mb-2">{coach.specialty}</p>
                        <div className="flex items-center gap-3 text-sm">
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                            <span className="font-medium">{coach.rating}</span>
                            <span className="text-[#64748B]">({coach.reviews})</span>
                          </div>
                          <span className="text-[#3B82F6] font-medium">{coach.price}</span>
                        </div>
                      </div>
                    </div>
                    <Button
                      className="w-full gradient-primary text-white"
                      onClick={() => {
                        setFormData((cur) => ({ ...cur, coachType: coach.id }));
                        goalInputRef.current?.focus();
                      }}
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Create Request
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardHeader>
                <CardTitle>Request a Consultation</CardTitle>
                <CardDescription>Create a request and move into the chat and scheduling flow</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="consult-email">Contact Email</Label>
                    <Input id="consult-email" value={email} disabled className="mt-1" />
                  </div>
                  <div>
                    <Label>Preferred Format</Label>
                    <Select value={formData.format} onValueChange={(value) => setFormData((current) => ({ ...current, format: value }))}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="chat">Chat</SelectItem>
                        <SelectItem value="video">Video Call</SelectItem>
                        <SelectItem value="program-review">Program Review</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Coach Type</Label>
                  <Select value={formData.coachType} onValueChange={(value) => setFormData((current) => ({ ...current, coachType: value }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {coachTypes.map((coach) => (
                        <SelectItem key={coach.id} value={coach.id}>
                          {coach.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="consult-goal">Main Goal</Label>
                  <Input
                    id="consult-goal"
                    ref={goalInputRef}
                    className="mt-1"
                    value={formData.goal}
                    onChange={(e) => setFormData((current) => ({ ...current, goal: e.target.value }))}
                    placeholder="Example: improve squat depth and reduce knee cave"
                  />
                </div>

                <div>
                  <Label htmlFor="consult-notes">Notes</Label>
                  <Textarea
                    id="consult-notes"
                    className="mt-1"
                    value={formData.notes}
                    onChange={(e) => setFormData((current) => ({ ...current, notes: e.target.value }))}
                    placeholder="Add pain points, schedule preferences, or context"
                  />
                </div>

                <Button className="gradient-primary w-full text-white" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? "Saving..." : "Create Consultation"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="chats" className="space-y-6">
          {isStaffView ? (
            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardHeader>
                <CardTitle>Staff Inbox</CardTitle>
                <CardDescription>Filter and handle incoming consultation requests</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label>Assignments</Label>
                  <Select value={staffFilter} onValueChange={(v) => setStaffFilter(v as any)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mine">Mine</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      <SelectItem value="all">All</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="OPEN">OPEN</SelectItem>
                      <SelectItem value="IN_PROGRESS">IN_PROGRESS</SelectItem>
                      <SelectItem value="SCHEDULED">SCHEDULED</SelectItem>
                      <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                      <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Coach Type</Label>
                  <Select value={coachTypeFilter} onValueChange={setCoachTypeFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {coachTypes.map((coach) => (
                        <SelectItem key={coach.id} value={coach.id}>
                          {coach.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-1 border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardHeader>
                <CardTitle className="text-lg">{isStaffView ? "Consultations" : "Recent Chats"}</CardTitle>
                <CardDescription>{isStaffView ? "Pick a request to reply" : "Pick a coach thread to continue"}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="p-4 text-sm text-slate-500">Loading consultations...</div>
                ) : filteredRequests.length === 0 ? (
                  <div className="p-4 text-sm text-slate-500">No consultation requests yet.</div>
                ) : (
                  <div className="divide-y">
                    {filteredRequests.map((request) => (
                      <button
                        key={request.id}
                        type="button"
                        onClick={() => setSelectedRequestId(request.id)}
                        className={`w-full p-4 text-left transition-colors ${
                          request.id === selectedRequestId ? "bg-slate-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="mt-0.5 h-9 w-9 shrink-0">
                            <AvatarImage
                              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                                isStaffView
                                  ? request.requesterUserId || request.requesterEmail || request.id
                                  : request.assignedUserId || request.assignedUserEmail || request.coachType || request.id,
                              )}`}
                            />
                            <AvatarFallback className="bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] text-white text-xs">
                              {String(
                                (isStaffView ? request.requesterName || request.requesterEmail : request.assignedUserName || request.assignedUserEmail || request.coachType) ??
                                  "C",
                              )
                                .split(" ")
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="truncate font-medium text-sm text-slate-900">{request.goal}</div>
                              <Badge variant="outline" className="shrink-0">{request.status}</Badge>
                            </div>
                            <div className="mt-1 text-xs text-slate-500 truncate">
                              {request.coachType} • {request.preferredFormat}
                            </div>
                            {!isStaffView ? (
                              <div className="mt-1 text-[11px] text-slate-500 truncate">
                                {request.assignedUserName || request.assignedUserEmail || "Awaiting coach assignment"}
                              </div>
                            ) : null}
                            {isStaffView ? (
                              <div className="mt-1 text-[11px] text-slate-500 truncate">
                                {request.requesterName || request.requesterEmail}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="lg:col-span-2">
              {selectedRequest ? (
                <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                  <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
                    <CardHeader>
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div className="space-y-1">
                          <CardTitle>Conversation</CardTitle>
                          <CardDescription>
                            {selectedRequest.goal}
                            {isStaffView ? ` • ${selectedRequest.requesterName || selectedRequest.requesterEmail}` : ""}
                          </CardDescription>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            wsState === "connected"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : wsState === "connecting"
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : wsState === "error"
                                  ? "border-red-200 bg-red-50 text-red-700"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                          }
                        >
                          {wsState === "connected"
                            ? "Realtime: connected"
                            : wsState === "connecting"
                              ? "Realtime: connecting"
                              : wsState === "error"
                                ? "Realtime: reconnecting"
                                : "Realtime: off"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex h-[70vh] flex-col gap-4">
                      {selectedRequest.preferredFormat === "video" && videoRoomUrl ? (
                        <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                            <div>
                              <div className="font-medium">Video call room</div>
                              <div className="text-sm text-[#64748B]">
                                Built-in 1:1 WebRTC room for this consultation.
                              </div>
                            </div>
                            <Button
                              type="button"
                              className="gradient-primary text-white"
                              onClick={() => router.push(videoRoomUrl)}
                            >
                              Open room
                            </Button>
                          </div>
                        </div>
                      ) : null}
                      <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white/60 p-4">
                        {messageLoading ? (
                          <p className="text-sm text-[#64748B]">Loading messages...</p>
                        ) : messages.length === 0 ? (
                          <p className="text-sm text-[#64748B]">No messages yet.</p>
                        ) : (
                          messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`flex ${currentUserId && msg.authorUserId === currentUserId ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className={`max-w-[85%] rounded-2xl px-4 py-2 ${
                                  currentUserId && msg.authorUserId === currentUserId
                                    ? "gradient-primary text-white"
                                    : "bg-[#F1F5F9]"
                                }`}
                              >
                                {msg.messageText ? <p className="text-sm">{msg.messageText}</p> : null}
                                {msg.attachmentUrl ? (
                                  <div className="mt-2 space-y-2">
                                    {msg.attachmentKey && attachmentThumbs[msg.attachmentKey] ? (
                                      <a href={msg.attachmentUrl} target="_blank" rel="noreferrer" className="block">
                                        <img
                                          src={attachmentThumbs[msg.attachmentKey]}
                                          alt="Attachment preview"
                                          className="max-h-48 w-auto rounded-lg border bg-white/60"
                                        />
                                      </a>
                                    ) : null}
                                    <a
                                      href={msg.attachmentUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={`block text-xs underline ${
                                        currentUserId && msg.authorUserId === currentUserId ? "text-white" : "text-[#2563EB]"
                                      }`}
                                    >
                                      Open attachment
                                    </a>
                                  </div>
                                ) : null}
                                <p
                                  className={`mt-1 text-xs ${
                                    currentUserId && msg.authorUserId === currentUserId ? "text-white/75" : "text-[#64748B]"
                                  }`}
                                >
                                  {msg.authorName} • {new Date(msg.createdAt).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          ))
                        )}
                        <div ref={messagesEndRef} />
                      </div>

                      <input
                        ref={attachmentInputRef}
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void handleAttachmentUpload(file);
                          e.currentTarget.value = "";
                        }}
                      />

                      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/70 p-2">
                        <Input
                          value={messageText}
                          onChange={(e) => setMessageText(e.target.value)}
                          placeholder={isStaffView ? "Reply to the user..." : "Write a message..."}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendMessage();
                            }
                          }}
                          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => attachmentInputRef.current?.click()}
                          aria-label="Attach file"
                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
                        <Button
                          className="gradient-primary text-white"
                          size="icon"
                          onClick={() => void handleSendMessage()}
                          disabled={sendingMessage}
                          aria-label="Send message"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-6">
                    {isStaffView ? (
                      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
                        <CardHeader>
                          <CardTitle>Staff Actions</CardTitle>
                          <CardDescription>Assign, route, and update status</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 space-y-2">
                            <div className="text-sm">
                              <span className="font-medium">Requester:</span>{" "}
                              {selectedRequest.requesterName || selectedRequest.requesterEmail}
                            </div>
                            <div className="text-sm">
                              <span className="font-medium">Assigned:</span>{" "}
                              {selectedRequest.assignedUserName || "Unassigned"}{" "}
                              <span className="text-[#64748B]">({selectedRequest.assignedRole})</span>
                            </div>
                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button
                                size="sm"
                                onClick={() => void handleStaffAssignToMe()}
                                disabled={submitting || selectedRequest.assignedUserId === currentUserId || !currentUserId}
                              >
                                Assign to me
                              </Button>
                              <Select value={selectedRequest.status} onValueChange={(v) => void handleStaffStatusChange(v)}>
                                <SelectTrigger className="w-[180px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="OPEN">OPEN</SelectItem>
                                  <SelectItem value="IN_PROGRESS">IN_PROGRESS</SelectItem>
                                  <SelectItem value="SCHEDULED">SCHEDULED</SelectItem>
                                  <SelectItem value="COMPLETED">COMPLETED</SelectItem>
                                  <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                                </SelectContent>
                              </Select>
                              <Select value={selectedRequest.assignedRole} onValueChange={(v) => void handleStaffRouteRole(v)}>
                                <SelectTrigger className="w-[200px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="COACH">COACH</SelectItem>
                                  <SelectItem value="SUPPORT">SUPPORT</SelectItem>
                                  <SelectItem value="ADMIN">ADMIN</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ) : null}

                    {!isStaffView ? (
                      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
                        <CardHeader>
                          <CardTitle>Available Slots</CardTitle>
                          <CardDescription>
                            {isBookingEnabled
                              ? "Pick a time for your video consultation."
                              : "Booking is available for video consultations only."}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {selectedRequest.scheduledFor ? (
                            <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                              <div className="font-medium">Scheduled</div>
                              <div className="mt-1 text-sm text-[#64748B]">
                                {new Date(selectedRequest.scheduledFor).toLocaleString()}
                              </div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <Button size="sm" variant="outline" onClick={() => void handleDownloadIcs()}>
                                  Download .ics
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => void handleCancelBooking()} disabled={submitting}>
                                  Cancel booking
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                              <div>
                                <div className="font-medium">Week</div>
                                <div className="text-sm text-slate-500">
                                  {format(weekDays[0], "MMM d")} → {format(weekDays[6], "MMM d")}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom((d) => addDays(d, -7))}>
                                  Prev
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom(startOfDay(new Date()))}>
                                  This week
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom((d) => addDays(d, 7))}>
                                  Next
                                </Button>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-7 gap-2">
                              {weekDays.map((d) => {
                                const key = startOfDay(d).toISOString();
                                const count = slotCountByDay.get(key) ?? 0;
                                const active = selectedSlotDay ? isSameDay(d, selectedSlotDay) : false;
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => setSelectedSlotDay((cur) => (cur && isSameDay(cur, d) ? null : d))}
                                    className={`rounded-xl border px-2 py-2 text-center text-xs transition ${
                                      active
                                        ? "border-blue-200 bg-blue-50 text-slate-900"
                                        : "border-slate-200 bg-white hover:bg-slate-50"
                                    }`}
                                    title={format(d, "PPPP")}
                                  >
                                    <div className="font-semibold">{format(d, "EEE")}</div>
                                    <div className="text-slate-600">{format(d, "d")}</div>
                                    <div className={`mt-1 text-[11px] ${count > 0 ? "text-emerald-700" : "text-slate-400"}`}>
                                      {count} slots
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {!isBookingEnabled ? (
                            <p className="text-sm text-slate-500">
                              Switch the consultation format to <span className="font-medium">Video Call</span> to book a slot.
                            </p>
                          ) : visibleSlots.length === 0 ? (
                            <p className="text-sm text-[#64748B]">No matching slots available for this week.</p>
                          ) : (
                            visibleSlots.map((slot) => (
                              <div key={slot.id} className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                                <div className="flex items-center justify-between gap-3">
                                  <div>
                                    <div className="font-medium">{slot.staffName || slot.staffRole}</div>
                                    <div className="text-sm text-[#64748B]">
                                      {new Date(slot.startsAt).toLocaleString()} to{" "}
                                      {new Date(slot.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </div>
                                  </div>
                                  <Button
                                    size="sm"
                                    onClick={() => void handleBookSlot(slot.id)}
                                    disabled={!isBookingEnabled || bookingSlotId === slot.id || Boolean(selectedRequest.scheduledFor)}
                                  >
                                    {selectedRequest.scheduledFor ? "Booked" : bookingSlotId === slot.id ? "Booking..." : "Book"}
                                  </Button>
                                </div>
                                {slot.notes ? <p className="mt-2 text-sm text-[#64748B]">{slot.notes}</p> : null}
                              </div>
                            ))
                          )}
                        </CardContent>
                      </Card>
                    ) : null}
                  </div>
                </div>
              ) : (
                <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
                  <CardContent className="py-16 text-center text-slate-500">
                    Select a chat to view messages and booking.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
