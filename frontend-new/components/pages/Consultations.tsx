"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { DateRange } from "react-day-picker";
import { addDays, endOfDay, format, startOfDay } from "date-fns";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { MessageSquare, Paperclip, Send, Users, Video } from "lucide-react";
import { consultationsApi, filesApi, profileApi } from "@/lib/api";
import { storage } from "@/lib/storage";
import type {
  ConsultationActivityResponse,
  ConsultationMessageResponse,
  ConsultationResponse,
  ConsultationSlotResponse,
} from "@/types/api";
import { toast } from "sonner";
import { Calendar } from "../ui/calendar";

const coachTypes = [
  { id: "fitness", title: "Fitness Coach", description: "Technique, exercise selection, and weekly structure." },
  { id: "nutrition", title: "Nutrition Coach", description: "Calories, macros, meal structure, and adherence." },
  { id: "recovery", title: "Recovery Specialist", description: "Mobility, warm-up, recovery, and pain-aware adjustments." },
];

export function Consultations() {
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [requests, setRequests] = useState<ConsultationResponse[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessageResponse[]>([]);
  const [activity, setActivity] = useState<ConsultationActivityResponse[]>([]);
  const [slots, setSlots] = useState<ConsultationSlotResponse[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null);
  const [slotRange, setSlotRange] = useState<DateRange | undefined>({
    from: new Date(),
    to: addDays(new Date(), 6),
  });
  const [messageText, setMessageText] = useState("");
  const [attachmentThumbs, setAttachmentThumbs] = useState<Record<string, string>>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [email, setEmail] = useState("");
  const [formData, setFormData] = useState({
    coachType: "fitness",
    format: "chat",
    goal: "",
    notes: "",
  });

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

  const selectedRequest = requests.find((request) => request.id === selectedRequestId) || null;
  const videoRoomUrl = useMemo(() => {
    if (!selectedRequestId || selectedRequest?.preferredFormat !== "video") return null;
    return `/video-room?consultationId=${encodeURIComponent(selectedRequestId)}`;
  }, [selectedRequestId, selectedRequest?.preferredFormat]);

  const loadSlots = useCallback(async () => {
    if (!selectedRequest) return;
    try {
      const from = slotRange?.from ? startOfDay(slotRange.from).toISOString() : undefined;
      const to = slotRange?.to ? endOfDay(slotRange.to).toISOString() : undefined;
      const items = await consultationsApi.getSlots({
        coachType: selectedRequest.coachType,
        from,
        to,
      });
      setSlots(items);
    } catch (error) {
      console.error("Failed to load slots:", error);
      toast.error("Failed to load slots");
    }
  }, [selectedRequest, slotRange]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const disconnectWs = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "disconnect");
      } catch (error) {
        // ignore
      }
      wsRef.current = null;
    }
    setWsConnected(false);
  }, []);

  const connectWs = useCallback((consultationId: string) => {
    disconnectWs();
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      const wsBase = apiUrl.replace(/^http/i, "ws");
      let token: string | null = null;
      try {
        const stored = storage.getItemSync("auth_tokens");
        if (stored) {
          const tokens = JSON.parse(stored);
          token = tokens?.accessToken || null;
        }
      } catch (error) {
        // ignore
      }
      const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
      const ws = new WebSocket(`${wsBase}/ws/consultations/${consultationId}${tokenParam}`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "history" && Array.isArray(data.messages)) {
            setMessages(data.messages);
          }
          if (data.type === "message" && data.message) {
            setMessages((current) => [...current, data.message]);
          }
        } catch (error) {
          console.error("Failed to parse WS message:", error);
        }
      };
      wsRef.current = ws;
    } catch (error) {
      console.error("Failed to connect WS:", error);
    }
  }, [disconnectWs]);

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
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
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
    const loadDetails = async () => {
      if (!selectedRequestId || !selectedRequest) {
        setMessages([]);
        setActivity([]);
        setSlots([]);
        disconnectWs();
        return;
      }

      try {
        setMessageLoading(true);
        const [messageData, activityData, slotData] = await Promise.all([
          consultationsApi.getMessages(selectedRequestId),
          consultationsApi.getActivity(selectedRequestId),
          consultationsApi.getSlots({ coachType: selectedRequest.coachType }),
        ]);
        setMessages(messageData);
        setActivity(activityData);
        setSlots(slotData.filter((slot) => slot.preferredFormat === selectedRequest.preferredFormat || selectedRequest.preferredFormat === "chat"));
        if (selectedRequest.preferredFormat === "chat") {
          connectWs(selectedRequestId);
        } else {
          disconnectWs();
        }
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

  const handleSubmit = async () => {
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

  const handleSendMessage = async (attachment?: { url: string; key: string }) => {
    if (!selectedRequestId) return;
    const trimmedMessage = messageText.trim();
    if (!trimmedMessage && !attachment) {
      toast.error("Add a message or attach a file.");
      return;
    }

    try {
      setSendingMessage(true);
      if (wsConnected && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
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
        setMessages((current) => [...current, created]);
      }
      setMessageText("");
      setActivity(await consultationsApi.getActivity(selectedRequestId));
    } catch (error) {
      console.error("Failed to send consultation message:", error);
      toast.error("Failed to send message");
    } finally {
      setSendingMessage(false);
    }
  };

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
    if (!selectedRequestId) return;
    try {
      setBookingSlotId(slotId);
      const updated = await consultationsApi.bookSlot(selectedRequestId, { slotId });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setActivity(await consultationsApi.getActivity(selectedRequestId));
      setSlots((current) => current.filter((item) => item.id !== slotId));
      toast.success("Consultation slot booked.");
    } catch (error) {
      console.error("Failed to book consultation slot:", error);
      toast.error("Failed to book slot");
    } finally {
      setBookingSlotId(null);
    }
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold mb-2">Consultations</h1>
        <p className="text-sm md:text-base text-[#64748B]">
          Real consultation threads, booking slots, attachments, and activity history
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <InfoCard icon={Users} title="Find a Coach" description="Create a real consultation request backed by the backend workflow." />
        <InfoCard icon={MessageSquare} title="Threaded Messages" description="Keep all replies and file attachments inside a persistent message history." />
        <InfoCard icon={Video} title="Book a Slot" description="Choose an available coach slot instead of leaving scheduling as a placeholder." />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Request a Consultation</CardTitle>
            <CardDescription>Create a request and immediately move into the scheduling workflow</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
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
              {nextSuggestedCoach ? <p className="mt-2 text-sm text-[#64748B]">{nextSuggestedCoach.description}</p> : null}
            </div>

            <div>
              <Label htmlFor="consult-goal">Main Goal</Label>
              <Input
                id="consult-goal"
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

            <Button className="gradient-primary text-white" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Saving..." : "Create Consultation"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your Requests</CardTitle>
            <CardDescription>Select a request to see messages, activity, and bookable slots</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <p className="text-sm text-[#64748B]">Loading consultations...</p>
            ) : requests.length === 0 ? (
              <p className="text-sm text-[#64748B]">No consultation requests yet.</p>
            ) : (
              requests.map((request) => (
                <button
                  key={request.id}
                  type="button"
                  onClick={() => setSelectedRequestId(request.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    request.id === selectedRequestId ? "border-[#3B82F6] bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{request.goal}</div>
                    <Badge variant="outline">{request.status}</Badge>
                  </div>
                  <div className="mt-2 text-sm text-[#64748B]">
                    {request.coachType} • {request.preferredFormat}
                  </div>
                  <div className="mt-1 text-xs text-[#64748B]">
                    {request.scheduledFor ? `Scheduled: ${new Date(request.scheduledFor).toLocaleString()}` : "Not scheduled yet"}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {selectedRequest ? (
        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader>
              <CardTitle>Conversation</CardTitle>
              <CardDescription>{selectedRequest.goal}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedRequest.preferredFormat === "video" && videoRoomUrl ? (
                <div className="rounded-xl border bg-[#F8FAFC] p-4">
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
                      onClick={() => window.open(videoRoomUrl, "_blank", "noopener,noreferrer")}
                    >
                      Open room
                    </Button>
                  </div>
                  <div className="mt-2 text-xs text-[#64748B] break-all">{videoRoomUrl}</div>
                </div>
              ) : null}
              <div className="max-h-[360px] space-y-3 overflow-y-auto rounded-xl border p-3">
                {messageLoading ? (
                  <p className="text-sm text-[#64748B]">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No messages yet.</p>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.authorRole === "USER" ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[85%] rounded-xl px-3 py-2 ${msg.authorRole === "USER" ? "bg-[#F1F5F9]" : "gradient-primary text-white"}`}>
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
                              className={`block text-xs underline ${msg.authorRole === "USER" ? "text-[#2563EB]" : "text-white"}`}
                            >
                              Open attachment
                            </a>
                          </div>
                        ) : null}
                        <p className={`mt-1 text-xs ${msg.authorRole === "USER" ? "text-[#64748B]" : "text-white/75"}`}>
                          {msg.authorName} • {new Date(msg.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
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

              <div className="flex gap-2">
                <Input value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Write a message to the coach or support team" />
                <Button variant="outline" size="icon" onClick={() => attachmentInputRef.current?.click()}>
                  <Paperclip className="h-4 w-4" />
                </Button>
                <Button className="gradient-primary text-white" size="icon" onClick={() => void handleSendMessage()} disabled={sendingMessage}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Available Slots</CardTitle>
                <CardDescription>Book a real coach slot matching this consultation type</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedRequest.scheduledFor ? (
                  <div className="rounded-xl border bg-[#F8FAFC] p-4">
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

                <div className="rounded-xl border p-4">
                  <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
                    <div className="font-medium">Calendar</div>
                    <div className="text-sm text-[#64748B]">
                      {slotRange?.from ? format(slotRange.from, "MMM d") : "—"}{" "}
                      {slotRange?.to ? `→ ${format(slotRange.to, "MMM d")}` : ""}
                    </div>
                  </div>
                  <div className="mt-3">
                    <Calendar
                      mode="range"
                      selected={slotRange}
                      onSelect={setSlotRange}
                      numberOfMonths={1}
                      className="rounded-lg border bg-white p-2"
                    />
                  </div>
                </div>
                {slots.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No matching slots available yet.</p>
                ) : (
                  slots.map((slot) => (
                    <div key={slot.id} className="rounded-xl border p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-medium">{slot.staffName || slot.staffRole}</div>
                          <div className="text-sm text-[#64748B]">
                            {new Date(slot.startsAt).toLocaleString()} to {new Date(slot.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => void handleBookSlot(slot.id)}
                          disabled={bookingSlotId === slot.id || Boolean(selectedRequest.scheduledFor)}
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

            <Card>
              <CardHeader>
                <CardTitle>Activity Timeline</CardTitle>
                <CardDescription>Audit trail for status changes, scheduling, and messages</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {activity.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No activity yet.</p>
                ) : (
                  activity.map((item) => (
                    <div key={item.id} className="rounded-xl border-l-2 border-[#3B82F6] bg-[#F8FAFC] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-medium">{item.description}</div>
                        <Badge variant="outline">{item.activityType}</Badge>
                      </div>
                      <div className="mt-1 text-sm text-[#64748B]">
                        {item.actorName} • {new Date(item.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function InfoCard({ icon: Icon, title, description }: { icon: typeof Users; title: string; description: string }) {
  return (
    <Card className="text-center">
      <CardContent className="pt-6">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#3B82F6]/10 mx-auto">
          <Icon className="h-8 w-8 text-[#3B82F6]" />
        </div>
        <h3 className="font-semibold mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
