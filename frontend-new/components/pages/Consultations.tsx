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
import { useI18n } from "@/contexts/I18nContext";
import { Alert, AlertDescription } from "../ui/alert";

const coachTypes = [
  { id: "fitness" },
  { id: "nutrition" },
  { id: "recovery" },
];

const coachCatalog = [
  {
    id: "fitness",
    rating: 4.9,
    reviews: 120,
    avatarSeed: "Fitness",
    available: true,
  },
  {
    id: "nutrition",
    rating: 4.8,
    reviews: 98,
    avatarSeed: "Nutrition",
    available: true,
  },
  {
    id: "recovery",
    rating: 4.7,
    reviews: 84,
    avatarSeed: "Recovery",
    available: true,
  },
] as const;

export function Consultations() {
  const router = useRouter();
  const { t, localeTag } = useI18n();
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
  const [requestError, setRequestError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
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
        toast.error(t("consultations.toast.load_failed"));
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
	      toast.error(t("consultations.toast.slots_load_failed"));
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
	      toast.success(t("consultations.toast.booking_cancelled"));
	      await loadSlots();
	    } catch (error) {
	      console.error("Failed to cancel booking:", error);
	      toast.error(t("consultations.toast.booking_cancel_failed"));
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
	      if (!response.ok) throw new Error(t("consultations.toast.invite_fetch_failed"));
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
	      toast.error(t("consultations.toast.ics_download_failed"));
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
        toast.error(t("consultations.toast.details_load_failed"));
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
	      const name = t(`consultations.coach.${coach.id}.name`).toLowerCase();
	      const specialty = t(`consultations.coach.${coach.id}.specialty`).toLowerCase();
	      return name.includes(search) || specialty.includes(search);
	    });
	  }, [coachAvailability, coachSearch, t]);

		  const handleSubmit = async () => {
		    if (isStaffView) return;
		    setRequestError(null);
		    if (!formData.goal.trim()) {
		      const msg = t("consultations.toast.goal_required");
		      setRequestError(msg);
		      toast.error(msg);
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
	      toast.success(t("consultations.toast.request_saved"));
		    } catch (error) {
		      console.error("Failed to save consultation request:", error);
		      const msg = t("consultations.toast.request_save_failed");
		      setRequestError(msg);
		      toast.error(msg);
		    } finally {
		      setSubmitting(false);
		    }
		  };

  const handleSendMessage = useCallback(async (attachment?: { url: string; key: string }) => {
    if (!selectedRequestId) return;
	    const trimmedMessage = messageText.trim();
		    if (!trimmedMessage && !attachment) {
		      const msg = t("consultations.toast.message_or_attachment_required");
		      setMessageError(msg);
		      toast.error(msg);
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
	      toast.error(t("consultations.toast.send_failed"));
	    } finally {
	      setSendingMessage(false);
	    }
	  }, [mergeMessages, messageText, selectedRequestId, wsState]);

  const handleAttachmentUpload = async (file?: File) => {
    if (!file || !selectedRequestId) return;
	    try {
	      const uploaded = await filesApi.upload(file, "consultations");
	      await handleSendMessage({ url: uploaded.url, key: uploaded.key });
	      toast.success(t("consultations.toast.attachment_uploaded"));
	    } catch (error) {
	      console.error("Failed to upload attachment:", error);
	      toast.error(t("consultations.toast.attachment_upload_failed"));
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
	      toast.success(t("consultations.toast.slot_booked"));
	    } catch (error) {
	      console.error("Failed to book consultation slot:", error);
	      toast.error(t("consultations.toast.slot_book_failed"));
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
	      toast.success(t("consultations.toast.assigned_to_me"));
	    } catch (error) {
	      console.error("Failed to assign consultation:", error);
	      toast.error(t("consultations.toast.assign_failed"));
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
	      toast.success(t("consultations.toast.status_updated"));
	    } catch (error) {
	      console.error("Failed to update status:", error);
	      toast.error(t("consultations.toast.status_update_failed"));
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
      toast.success(t("consultations.toast.routed"));
    } catch (error) {
      console.error("Failed to route role:", error);
      toast.error(t("consultations.toast.route_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{t("consultations.title")}</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          {t("consultations.subtitle")}
        </p>
      </div>

      <Tabs defaultValue={isStaffView ? "chats" : "find"} className="space-y-6">
        <TabsList className={`grid w-full max-w-md ${isStaffView ? "grid-cols-1" : "grid-cols-2"}`}>
          {!isStaffView ? (
            <TabsTrigger value="find">
              <Search className="h-4 w-4 mr-2" />
              {t("consultations.tabs.find")}
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="chats">
            <MessageSquare className="h-4 w-4 mr-2" />
            {t("consultations.tabs.chats")}
          </TabsTrigger>
        </TabsList>

        {!isStaffView ? (
          <TabsContent value="find" className="space-y-6">
            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <Input
                      placeholder={t("consultations.find.search_placeholder")}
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
                            {t(`consultations.coach_type.${coach.id}.title`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={coachAvailability} onValueChange={(value) => setCoachAvailability(value as any)}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t("consultations.find.availability.all")}</SelectItem>
                        <SelectItem value="available">{t("consultations.find.availability.available")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {nextSuggestedCoach ? (
                  <p className="mt-3 text-sm text-slate-500">{t(`consultations.coach_type.${nextSuggestedCoach.id}.description`)}</p>
                ) : null}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
	              {visibleCoaches.map((coach) => (
	                <Card key={coach.id} className="overflow-hidden border-0 bg-white/70 shadow-xl backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl">
	                  <CardContent className="p-6">
	                    {(() => {
	                      const coachName = t(`consultations.coach.${coach.id}.name`);
	                      const coachSpecialty = t(`consultations.coach.${coach.id}.specialty`);
	                      return (
	                    <div className="flex items-start gap-4 mb-4">
	                      <Avatar className="w-16 h-16">
	                        <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(coach.avatarSeed)}`} />
	                        <AvatarFallback className="bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] text-white">
	                          {coachName.split(" ").map((n) => n[0]).join("")}
	                        </AvatarFallback>
	                      </Avatar>
	                      <div className="flex-1">
	                        <div className="flex items-center gap-2 mb-1">
	                          <h3 className="font-semibold">{coachName}</h3>
	                          {coach.available ? <Badge className="bg-[#10B981] text-white text-xs">{t("consultations.find.available")}</Badge> : null}
	                        </div>
	                        <p className="text-sm text-[#64748B] mb-2">{coachSpecialty}</p>
	                        <div className="flex items-center gap-3 text-sm">
	                          <div className="flex items-center gap-1">
	                            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
	                            <span className="font-medium">{coach.rating}</span>
	                            <span className="text-[#64748B]">({coach.reviews})</span>
	                          </div>
	                          <span className="text-[#3B82F6] font-medium">{t("consultations.find.price")}</span>
	                        </div>
	                      </div>
	                    </div>
	                      );
	                    })()}
                    <Button
                      className="w-full gradient-primary text-white"
                      onClick={() => {
                        setFormData((cur) => ({ ...cur, coachType: coach.id }));
                        goalInputRef.current?.focus();
                      }}
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      {t("consultations.find.create_request")}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
              <CardHeader>
                <CardTitle>{t("consultations.request.title")}</CardTitle>
                <CardDescription>{t("consultations.request.description")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="consult-email">{t("consultations.request.contact_email")}</Label>
                    <Input id="consult-email" value={email} disabled className="mt-1" />
                  </div>
                  <div>
                    <Label>{t("consultations.request.preferred_format")}</Label>
                    <Select value={formData.format} onValueChange={(value) => setFormData((current) => ({ ...current, format: value }))}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="chat">{t("consultations.format.chat")}</SelectItem>
                        <SelectItem value="video">{t("consultations.format.video")}</SelectItem>
                        <SelectItem value="program-review">{t("consultations.format.program_review")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>{t("consultations.request.coach_type")}</Label>
                  <Select value={formData.coachType} onValueChange={(value) => setFormData((current) => ({ ...current, coachType: value }))}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {coachTypes.map((coach) => (
                        <SelectItem key={coach.id} value={coach.id}>
                          {t(`consultations.coach_type.${coach.id}.title`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

	                <div>
	                  <Label htmlFor="consult-goal">{t("consultations.request.main_goal")}</Label>
	                  <Input
	                    id="consult-goal"
	                    ref={goalInputRef}
	                    className="mt-1"
	                    value={formData.goal}
	                    onChange={(e) => {
	                      setFormData((current) => ({ ...current, goal: e.target.value }));
	                      if (requestError) setRequestError(null);
	                    }}
	                    placeholder={t("consultations.request.goal_placeholder")}
	                    aria-invalid={requestError ? true : undefined}
	                  />
	                </div>

	                <div>
	                  <Label htmlFor="consult-notes">{t("consultations.request.notes")}</Label>
	                  <Textarea
	                    id="consult-notes"
	                    className="mt-1"
	                    value={formData.notes}
	                    onChange={(e) => {
	                      setFormData((current) => ({ ...current, notes: e.target.value }));
	                      if (requestError) setRequestError(null);
	                    }}
	                    placeholder={t("consultations.request.notes_placeholder")}
	                  />
	                </div>
	
	                {requestError && (
	                  <Alert variant="destructive">
	                    <AlertDescription>{requestError}</AlertDescription>
	                  </Alert>
	                )}
	
	                <Button className="gradient-primary w-full text-white" onClick={handleSubmit} disabled={submitting}>
	                  {submitting ? t("common.saving") : t("consultations.request.cta")}
	                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="chats" className="space-y-6">
	          {isStaffView ? (
	            <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
	              <CardHeader>
	                <CardTitle>{t("consultations.staff.inbox_title")}</CardTitle>
	                <CardDescription>{t("consultations.staff.inbox_description")}</CardDescription>
	              </CardHeader>
	              <CardContent className="grid gap-4 md:grid-cols-3">
	                <div>
	                  <Label>{t("consultations.staff.assignments")}</Label>
	                  <Select value={staffFilter} onValueChange={(v) => setStaffFilter(v as any)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
	                    <SelectContent>
	                      <SelectItem value="mine">{t("consultations.staff.filter.mine")}</SelectItem>
	                      <SelectItem value="unassigned">{t("consultations.staff.filter.unassigned")}</SelectItem>
	                      <SelectItem value="all">{t("consultations.staff.filter.all")}</SelectItem>
	                    </SelectContent>
	                  </Select>
	                </div>
	                <div>
	                  <Label>{t("consultations.staff.status")}</Label>
	                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
	                    <SelectContent>
	                      <SelectItem value="all">{t("consultations.staff.filter.all")}</SelectItem>
	                      <SelectItem value="OPEN">{t("consultation.status.OPEN")}</SelectItem>
                      <SelectItem value="IN_PROGRESS">{t("consultation.status.IN_PROGRESS")}</SelectItem>
                      <SelectItem value="SCHEDULED">{t("consultation.status.SCHEDULED")}</SelectItem>
                      <SelectItem value="COMPLETED">{t("consultation.status.COMPLETED")}</SelectItem>
                      <SelectItem value="CANCELLED">{t("consultation.status.CANCELLED")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
	                <div>
	                  <Label>{t("consultations.request.coach_type")}</Label>
	                  <Select value={coachTypeFilter} onValueChange={setCoachTypeFilter}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
	                    <SelectContent>
	                      <SelectItem value="all">{t("consultations.staff.filter.all")}</SelectItem>
	                      {coachTypes.map((coach) => (
	                        <SelectItem key={coach.id} value={coach.id}>
	                          {t(`consultations.coach_type.${coach.id}.title`)}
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
	                <CardTitle className="text-lg">
	                  {isStaffView ? t("consultations.list.title_staff") : t("consultations.list.title_user")}
	                </CardTitle>
	                <CardDescription>
	                  {isStaffView ? t("consultations.list.subtitle_staff") : t("consultations.list.subtitle_user")}
	                </CardDescription>
	              </CardHeader>
	              <CardContent className="p-0">
	                {loading ? (
	                  <div className="p-4 text-sm text-slate-500">{t("consultations.list.loading")}</div>
	                ) : filteredRequests.length === 0 ? (
	                  <div className="p-4 text-sm text-slate-500">{t("consultations.list.empty")}</div>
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
	                          <CardTitle>{t("consultations.chat.conversation_title")}</CardTitle>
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
	                              <div className="font-medium">{t("consultations.video_room.title")}</div>
	                              <div className="text-sm text-[#64748B]">
	                                {t("consultations.video_room.subtitle")}
	                              </div>
	                            </div>
	                            <Button
                              type="button"
	                              className="gradient-primary text-white"
	                              onClick={() => router.push(videoRoomUrl)}
	                            >
	                              {t("consultations.video_room.open")}
	                            </Button>
	                          </div>
	                        </div>
	                      ) : null}
	                      <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white/60 p-4">
	                        {messageLoading ? (
	                          <p className="text-sm text-[#64748B]">{t("consultations.chat.loading_messages")}</p>
	                        ) : messages.length === 0 ? (
	                          <p className="text-sm text-[#64748B]">{t("consultations.chat.empty")}</p>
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
	                                          alt={t("consultations.chat.attachment_preview_alt")}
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
	                                      {t("consultations.chat.open_attachment")}
	                                    </a>
                                  </div>
                                ) : null}
                                <p
                                  className={`mt-1 text-xs ${
                                    currentUserId && msg.authorUserId === currentUserId ? "text-white/75" : "text-[#64748B]"
                                  }`}
	                                >
	                                  {msg.authorName} • {new Date(msg.createdAt).toLocaleString(localeTag)}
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
		                          onChange={(e) => {
		                            setMessageText(e.target.value);
		                            if (messageError) setMessageError(null);
		                          }}
		                          placeholder={isStaffView ? t("consultations.chat.reply_placeholder") : t("consultations.chat.message_placeholder")}
	                          onKeyDown={(e) => {
	                            if (e.key === "Enter" && !e.shiftKey) {
	                              e.preventDefault();
	                              void handleSendMessage();
	                            }
	                          }}
		                          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
		                          aria-invalid={messageError ? true : undefined}
		                        />
	                        <Button
	                          variant="outline"
	                          size="icon"
	                          onClick={() => attachmentInputRef.current?.click()}
	                          aria-label={t("consultations.chat.attach_file")}
	                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
		                        <Button
		                          className="gradient-primary text-white"
		                          size="icon"
	                          onClick={() => void handleSendMessage()}
		                          disabled={sendingMessage}
		                          aria-label={t("consultations.chat.send_message")}
		                        >
		                          <Send className="h-4 w-4" />
		                        </Button>
		                      </div>
	                      {messageError && (
	                        <div className="mt-2">
	                          <Alert variant="destructive">
	                            <AlertDescription>{messageError}</AlertDescription>
	                          </Alert>
	                        </div>
	                      )}
	                    </CardContent>
	                  </Card>

                  <div className="space-y-6">
	                    {isStaffView ? (
	                      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
	                        <CardHeader>
	                          <CardTitle>{t("consultations.staff.actions_title")}</CardTitle>
	                          <CardDescription>{t("consultations.staff.actions_description")}</CardDescription>
	                        </CardHeader>
	                        <CardContent className="space-y-3">
	                          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 space-y-2">
	                            <div className="text-sm">
	                              <span className="font-medium">{t("consultations.staff.requester")}:</span>{" "}
	                              {selectedRequest.requesterName || selectedRequest.requesterEmail}
	                            </div>
	                            <div className="text-sm">
	                              <span className="font-medium">{t("consultations.staff.assigned")}:</span>{" "}
	                              {selectedRequest.assignedUserName || t("consultations.staff.unassigned")}{" "}
	                              <span className="text-[#64748B]">({selectedRequest.assignedRole})</span>
	                            </div>
	                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button
                                size="sm"
                                onClick={() => void handleStaffAssignToMe()}
	                                disabled={submitting || selectedRequest.assignedUserId === currentUserId || !currentUserId}
	                              >
	                                {t("consultations.staff.assign_to_me")}
	                              </Button>
                              <Select value={selectedRequest.status} onValueChange={(v) => void handleStaffStatusChange(v)}>
                                <SelectTrigger className="w-[180px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
	                              <SelectItem value="OPEN">{t("consultation.status.OPEN")}</SelectItem>
                                  <SelectItem value="IN_PROGRESS">{t("consultation.status.IN_PROGRESS")}</SelectItem>
                                  <SelectItem value="SCHEDULED">{t("consultation.status.SCHEDULED")}</SelectItem>
                                  <SelectItem value="COMPLETED">{t("consultation.status.COMPLETED")}</SelectItem>
                                  <SelectItem value="CANCELLED">{t("consultation.status.CANCELLED")}</SelectItem>
                                </SelectContent>
                              </Select>
                              <Select value={selectedRequest.assignedRole} onValueChange={(v) => void handleStaffRouteRole(v)}>
                                <SelectTrigger className="w-[200px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="COACH">{t("support.role.COACH")}</SelectItem>
                                  <SelectItem value="SUPPORT">{t("support.role.SUPPORT")}</SelectItem>
                                  <SelectItem value="ADMIN">{t("support.role.ADMIN")}</SelectItem>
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
	                          <CardTitle>{t("consultations.slots.title")}</CardTitle>
	                          <CardDescription>
	                            {isBookingEnabled
	                              ? t("consultations.slots.subtitle_enabled")
	                              : t("consultations.slots.subtitle_disabled")}
	                          </CardDescription>
	                        </CardHeader>
	                        <CardContent className="space-y-3">
	                          {selectedRequest.scheduledFor ? (
	                            <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
	                              <div className="font-medium">{t("consultations.slots.scheduled")}</div>
	                              <div className="mt-1 text-sm text-[#64748B]">
	                                {new Date(selectedRequest.scheduledFor).toLocaleString(localeTag)}
	                              </div>
	                              <div className="mt-3 flex flex-wrap gap-2">
	                                <Button size="sm" variant="outline" onClick={() => void handleDownloadIcs()}>
	                                  {t("consultations.slots.download_ics")}
	                                </Button>
	                                <Button size="sm" variant="destructive" onClick={() => void handleCancelBooking()} disabled={submitting}>
	                                  {t("consultations.slots.cancel_booking")}
	                                </Button>
	                              </div>
	                            </div>
	                          ) : null}

	                          <div className="rounded-2xl border border-slate-200 bg-white/70 p-4">
	                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
	                              <div>
	                                <div className="font-medium">{t("consultations.slots.week")}</div>
	                                <div className="text-sm text-slate-500">
	                                  {format(weekDays[0], "MMM d")} → {format(weekDays[6], "MMM d")}
	                                </div>
	                              </div>
	                              <div className="flex flex-wrap gap-2">
	                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom((d) => addDays(d, -7))}>
	                                  {t("consultations.slots.prev")}
	                                </Button>
	                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom(startOfDay(new Date()))}>
	                                  {t("consultations.slots.this_week")}
	                                </Button>
	                                <Button size="sm" variant="outline" onClick={() => setSlotsFrom((d) => addDays(d, 7))}>
	                                  {t("consultations.slots.next")}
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
	                                      {count} {t("consultations.slots.slots")}
	                                    </div>
	                                  </button>
	                                );
	                              })}
                            </div>
                          </div>

	                          {!isBookingEnabled ? (
	                            <p className="text-sm text-slate-500">
	                              {t("consultations.slots.switch_to_video_prefix")}{" "}
	                              <span className="font-medium">{t("consultations.format.video")}</span>{" "}
	                              {t("consultations.slots.switch_to_video_suffix")}
	                            </p>
	                          ) : visibleSlots.length === 0 ? (
	                            <p className="text-sm text-[#64748B]">{t("consultations.slots.no_matching")}</p>
	                          ) : (
	                            visibleSlots.map((slot) => (
                              <div key={slot.id} className="rounded-2xl border border-slate-200 bg-white/70 p-4">
                                <div className="flex items-center justify-between gap-3">
                                  <div>
	                                    <div className="font-medium">{slot.staffName || slot.staffRole}</div>
	                                    <div className="text-sm text-[#64748B]">
	                                      {new Date(slot.startsAt).toLocaleString(localeTag)} {t("consultations.slots.to")}{" "}
	                                      {new Date(slot.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
	                                    </div>
                                  </div>
                                  <Button
                                    size="sm"
                                    onClick={() => void handleBookSlot(slot.id)}
                                    disabled={!isBookingEnabled || bookingSlotId === slot.id || Boolean(selectedRequest.scheduledFor)}
	                                  >
	                                    {selectedRequest.scheduledFor
	                                      ? t("consultations.slots.booked")
	                                      : bookingSlotId === slot.id
	                                        ? t("consultations.slots.booking")
	                                        : t("consultations.slots.book")}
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
	                    {t("consultations.empty.select_chat")}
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
