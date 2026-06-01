"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Headphones, AlertCircle, CheckCircle, Clock, MessageSquare, Paperclip, Send } from "lucide-react";
import { Badge } from "../ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { consultationsApi, filesApi, supportApi } from "@/lib/api";
import type { ConsultationMessageResponse, ConsultationResponse, SupportOverviewResponse, SupportReportResponse } from "@/types/api";
import { LoadingSpinner } from "../ui/loading-spinner";
import { toast } from "sonner";
import { getWsBaseUrl } from "@/lib/config";
import { getAccessToken } from "@/lib/auth-tokens";
import { useI18n } from "@/contexts/I18nContext";

export function SupportDashboard() {
  const { t, localeTag } = useI18n();
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [tickets, setTickets] = useState<ConsultationResponse[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessageResponse[]>([]);
  const [overview, setOverview] = useState<SupportOverviewResponse | null>(null);
  const [report, setReport] = useState<SupportReportResponse | null>(null);
  const [message, setMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [assignedFilter, setAssignedFilter] = useState<"all" | "unassigned">("all");
  const [attachmentThumbs, setAttachmentThumbs] = useState<Record<string, string>>({});
  const [reportDays, setReportDays] = useState(30);

  const mergeMessages = useCallback((incoming: ConsultationMessageResponse[]) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setMessages((current) => {
      const map = new Map<string, ConsultationMessageResponse>();
      for (const msg of current) {
        if (msg?.id) map.set(msg.id, msg);
      }
      for (const msg of incoming) {
        if (msg?.id && !map.has(msg.id)) map.set(msg.id, msg);
      }
      const merged = Array.from(map.values());
      merged.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      return merged;
    });
  }, []);

  useEffect(() => {
    const loadTickets = async () => {
      try {
        setLoading(true);
        const [data, overviewData, reportData] = await Promise.all([
          consultationsApi.getAll(),
          supportApi.getOverview(),
          supportApi.getReport(reportDays),
        ]);
        setTickets(data);
        setOverview(overviewData);
        setReport(reportData);
        setSelectedTicketId((current) => current ?? data[0]?.id ?? null);
      } catch (error) {
        console.error("Failed to load support tickets:", error);
        toast.error(t("support.toast.load_tickets_failed"));
      } finally {
        setLoading(false);
      }
    };

    void loadTickets();
  }, [reportDays]);

  const disconnectWs = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, "disconnect");
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setWsConnected(false);
  }, []);

  const connectWs = useCallback(async (ticketId: string) => {
    disconnectWs();
    try {
      const wsBase = getWsBaseUrl();
      const token = await getAccessToken();
      const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
      const ws = new WebSocket(`${wsBase}/ws/consultations/${ticketId}${tokenParam}`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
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
    }
  }, [disconnectWs, mergeMessages]);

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
            console.error("Failed to create support attachment thumbnail:", error);
          }
        }),
      );
    };

    void loadThumbs();
  }, [messages, attachmentThumbs]);

  useEffect(() => {
    const loadMessages = async () => {
      if (!selectedTicketId) {
        setMessages([]);
        disconnectWs();
        return;
      }
      try {
        setMessagesLoading(true);
        const [messageData] = await Promise.all([
          consultationsApi.getMessages(selectedTicketId),
        ]);
        setMessages(messageData);
        void connectWs(selectedTicketId);
      } catch (error) {
        console.error("Failed to load ticket messages:", error);
        toast.error(t("support.toast.load_messages_failed"));
      } finally {
        setMessagesLoading(false);
      }
    };

    void loadMessages();
  }, [selectedTicketId, connectWs, disconnectWs]);

  useEffect(() => {
    return () => disconnectWs();
  }, [disconnectWs]);

  const filteredTickets = useMemo(() => {
    let result = tickets;
    if (statusFilter !== "all") {
      result = result.filter((ticket) => ticket.status.toLowerCase() === statusFilter);
    }
    if (assignedFilter === "unassigned") {
      result = result.filter((ticket) => !ticket.assignedUserId);
    }
    return result;
  }, [tickets, statusFilter, assignedFilter]);

  const selectedTicket = tickets.find((ticket) => ticket.id === selectedTicketId) || null;

  const getPriority = (ticket: ConsultationResponse) => {
    if (ticket.status === "PENDING") return "high";
    if (ticket.status === "IN_PROGRESS") return "medium";
    return "low";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-[#EF4444] hover:bg-[#EF4444]';
      case 'medium':
        return 'bg-[#F59E0B] hover:bg-[#F59E0B]';
      case 'low':
        return 'bg-[#10B981] hover:bg-[#10B981]';
      default:
        return 'bg-[#64748B] hover:bg-[#64748B]';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'border-[#3B82F6] text-[#3B82F6]';
      case 'IN_PROGRESS':
        return 'border-[#F59E0B] text-[#F59E0B]';
      case 'RESOLVED':
        return 'border-[#10B981] text-[#10B981]';
      case 'CANCELLED':
        return 'border-[#64748B] text-[#64748B]';
      default:
        return 'border-[#64748B] text-[#64748B]';
    }
  };

  const handleTicketUpdate = async (status: string, lastResponse?: string) => {
    if (!selectedTicket) return;
    try {
      const updated = await consultationsApi.update(selectedTicket.id, {
        status,
        assignedRole: "SUPPORT",
        lastResponse,
      });
      setTickets((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success(t("support.toast.ticket_updated"));
      setOverview(await supportApi.getOverview());
      setReport(await supportApi.getReport(reportDays));
    } catch (error) {
      console.error("Failed to update ticket:", error);
      toast.error(t("support.toast.ticket_update_failed"));
    }
  };

  const handleAssign = async (assignedUserId: string | null) => {
    if (!selectedTicket) return;
    try {
      const updated = await consultationsApi.update(selectedTicket.id, {
        assignedRole: "SUPPORT",
        assignedUserId: assignedUserId ?? undefined,
      });
      setTickets((current) => current.map((item) => item.id === updated.id ? updated : item));
      toast.success(t("support.toast.assignment_updated"));
      setOverview(await supportApi.getOverview());
      setReport(await supportApi.getReport(reportDays));
    } catch (error) {
      console.error("Failed to assign ticket:", error);
      toast.error(t("support.toast.assign_failed"));
    }
  };

  const handleSendMessage = async (attachment?: { url: string; key: string }) => {
    if (!selectedTicket) return;
    const trimmed = message.trim();
    if (!trimmed && !attachment) {
      toast.error(t("support.toast.type_or_attach"));
      return;
    }

    try {
      setSending(true);
      if (wsConnected && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "message",
            messageText: trimmed || undefined,
            attachmentUrl: attachment?.url,
            attachmentKey: attachment?.key,
          }),
        );
      } else {
        const created = await consultationsApi.sendMessage(selectedTicket.id, {
          messageText: trimmed || undefined,
          attachmentUrl: attachment?.url,
          attachmentKey: attachment?.key,
        });
        setMessages((current) => [...current, created]);
      }
      setMessage("");
      await handleTicketUpdate("IN_PROGRESS", trimmed || undefined);
    } catch (error) {
      console.error("Failed to send support message:", error);
      toast.error(t("support.toast.send_failed"));
    } finally {
      setSending(false);
    }
  };

  const handleAttachmentUpload = async (file?: File) => {
    if (!file) return;
    try {
      const uploaded = await filesApi.upload(file, "support");
      await handleSendMessage({ url: uploaded.url, key: uploaded.key });
      toast.success(t("support.toast.attachment_uploaded"));
    } catch (error) {
      console.error("Failed to upload support attachment:", error);
      toast.error(t("support.toast.attachment_upload_failed"));
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const openTickets = tickets.filter((ticket) => ticket.status === "PENDING").length;
  const inProgressTickets = tickets.filter((ticket) => ticket.status === "IN_PROGRESS").length;
  const resolvedTickets = tickets.filter((ticket) => ticket.status === "RESOLVED").length;

  return (
    <div className="space-y-6">
      <div>
        <h1>{t("support.title")}</h1>
        <p className="text-[#64748B]">{t("support.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-[#3B82F6]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#3B82F6]">{overview?.stats.openTickets ?? openTickets}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("support.stats.open_tickets")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#F59E0B]/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-[#F59E0B]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#F59E0B]">{overview?.stats.inProgressTickets ?? inProgressTickets}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("support.stats.in_progress")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#10B981]/10 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-[#10B981]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#10B981]">{overview?.stats.resolvedTickets ?? resolvedTickets}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("support.stats.resolved")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 rounded-xl bg-[#22D3EE]/10 flex items-center justify-center">
                <Headphones className="h-6 w-6 text-[#22D3EE]" />
              </div>
            </div>
            <div className="text-3xl font-bold text-[#22D3EE]">{overview?.stats.assignedToMe ?? tickets.length}</div>
            <p className="text-sm text-[#64748B] mt-1">{t("support.stats.assigned_to_me")}</p>
          </CardContent>
        </Card>
      </div>

      {overview ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t("support.reporting.title")}</CardTitle>
              <CardDescription>{t("support.reporting.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-[#64748B]">{t("support.reporting.window")}</div>
                <Select value={String(reportDays)} onValueChange={(value) => setReportDays(parseInt(value, 10))}>
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">{t("support.reporting.last_days", { days: 7 })}</SelectItem>
                    <SelectItem value="14">{t("support.reporting.last_days", { days: 14 })}</SelectItem>
                    <SelectItem value="30">{t("support.reporting.last_days", { days: 30 })}</SelectItem>
                    <SelectItem value="90">{t("support.reporting.last_days", { days: 90 })}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border p-4">
                  <div className="text-xs uppercase text-[#64748B]">{t("support.reporting.avg_first_response")}</div>
                  <div className="mt-2 text-2xl font-bold">{Math.round(overview.stats.avgFirstResponseMinutes)} {t("support.reporting.minutes")}</div>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-xs uppercase text-[#64748B]">{t("support.reporting.avg_resolution")}</div>
                  <div className="mt-2 text-2xl font-bold">{Math.round(overview.stats.avgResolutionMinutes)} {t("support.reporting.minutes")}</div>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-xs uppercase text-[#64748B]">{t("support.reporting.unassigned_tickets")}</div>
                  <div className="mt-2 text-2xl font-bold">{overview.stats.unassignedTickets}</div>
                </div>
                <div className="rounded-xl border p-4">
                  <div className="text-xs uppercase text-[#64748B]">{t("support.reporting.resolved_tickets")}</div>
                  <div className="mt-2 text-2xl font-bold">{overview.stats.resolvedTickets}</div>
                </div>
              </div>

              {report ? (
                <div className="rounded-xl border p-4">
	                  <div className="flex items-center justify-between gap-3">
	                    <div>
	                      <div className="text-sm font-medium">{t("support.reporting.trends_title", { days: 14 })}</div>
	                      <div className="text-xs text-[#64748B]">{report.fromDate} → {report.toDate}</div>
	                    </div>
	                    <div className="text-xs text-[#64748B]">
	                      {t("support.reporting.sla_summary", {
	                        respPct: Math.round(report.totals.firstResponseUnder60mPct),
	                        respMins: 60,
	                        resPct: Math.round(report.totals.resolutionUnder24hPct),
	                        resHours: 24,
	                      })}
	                    </div>
	                  </div>
                  <div className="mt-4 grid gap-2">
                    {(() => {
                      const slice = report.daily.slice(-14);
                      const max = Math.max(...slice.map((p) => Math.max(p.createdTickets, p.resolvedTickets)), 1);
                      return slice.map((point) => (
                        <div key={point.date} className="grid grid-cols-[90px_1fr] items-center gap-3">
                          <div className="text-xs text-[#64748B]">{new Date(point.date).toLocaleDateString()}</div>
                          <div className="flex items-center gap-2">
	                            <div className="h-2 flex-1 rounded bg-[#E2E8F0] overflow-hidden">
	                              <div className="h-full bg-[#3B82F6]" style={{ width: `${(point.createdTickets / max) * 100}%` }} />
	                            </div>
	                            <div className="text-xs text-[#64748B] w-14 text-right">{point.createdTickets} {t("support.reporting.new")}</div>
	                            <div className="h-2 flex-1 rounded bg-[#E2E8F0] overflow-hidden">
	                              <div className="h-full bg-[#10B981]" style={{ width: `${(point.resolvedTickets / max) * 100}%` }} />
	                            </div>
	                            <div className="text-xs text-[#64748B] w-16 text-right">{point.resolvedTickets} {t("support.reporting.done")}</div>
	                          </div>
	                        </div>
	                      ));
                    })()}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("support.agents.title")}</CardTitle>
              <CardDescription>{t("support.agents.description")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.agents.map((agent) => (
                <div key={agent.userId} className="rounded-xl border p-3">
                  <div className="font-medium">{agent.fullName}</div>
                  <div className="text-sm text-[#64748B]">{agent.openTickets} {t("support.agents.open_tickets")}</div>
                </div>
              ))}
              {report ? (
                <div className="pt-3 border-t space-y-2">
                  <div className="text-xs uppercase text-[#64748B]">{t("support.agents.performance_window")}</div>
                  {report.agents.slice(0, 6).map((agent) => (
                    <div key={agent.userId} className="rounded-xl border p-3">
                      <div className="font-medium">{agent.fullName}</div>
                      <div className="text-sm text-[#64748B]">
                        {agent.assignedOpenTickets} {t("support.agents.open")} • {agent.resolvedTickets} {t("support.agents.resolved")} • {Math.round(agent.avgFirstResponseMinutes)}{t("support.agents.minutes_short")} {t("support.agents.avg_first_response")}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

	      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
	        <Card className="lg:col-span-2">
	          <CardHeader>
	            <div className="flex items-center justify-between">
	              <div>
	                <CardTitle>{t("support.tickets.title")}</CardTitle>
	                <CardDescription>{t("support.tickets.description")}</CardDescription>
	              </div>
	              <div className="flex items-center gap-2">
	                <Select value={assignedFilter} onValueChange={(value) => setAssignedFilter(value as any)}>
	                  <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
	                  <SelectContent>
	                    <SelectItem value="all">{t("support.filter.all")}</SelectItem>
	                    <SelectItem value="unassigned">{t("support.filter.unassigned")}</SelectItem>
	                  </SelectContent>
	                </Select>
	                <Select value={statusFilter} onValueChange={setStatusFilter}>
	                  <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
	                  <SelectContent>
	                    <SelectItem value="all">{t("support.filter.all_tickets")}</SelectItem>
	                    <SelectItem value="pending">{t("support.status.pending")}</SelectItem>
	                    <SelectItem value="in_progress">{t("support.status.in_progress")}</SelectItem>
	                    <SelectItem value="resolved">{t("support.status.resolved")}</SelectItem>
	                  </SelectContent>
	                </Select>
	              </div>
	            </div>
	          </CardHeader>
	          <CardContent>
	            <Table>
	              <TableHeader>
	                <TableRow>
	                  <TableHead>{t("support.table.id")}</TableHead>
	                  <TableHead>{t("support.table.user")}</TableHead>
	                  <TableHead>{t("support.table.issue")}</TableHead>
	                  <TableHead>{t("support.table.status")}</TableHead>
	                  <TableHead>{t("support.table.priority")}</TableHead>
	                  <TableHead>{t("support.table.created")}</TableHead>
	                </TableRow>
	              </TableHeader>
              <TableBody>
                {filteredTickets.map((ticket) => (
                  <TableRow key={ticket.id} className="cursor-pointer hover:bg-[#F8FAFC]" onClick={() => setSelectedTicketId(ticket.id)}>
                    <TableCell className="font-mono text-sm">{ticket.id.slice(0, 8)}</TableCell>
                    <TableCell><div><div className="font-medium text-sm">{ticket.requesterName}</div><div className="text-xs text-[#64748B]">{ticket.requesterEmail}</div></div></TableCell>
                    <TableCell>{ticket.goal}</TableCell>
                    <TableCell><Badge variant="outline" className={getStatusColor(ticket.status)}>{ticket.status}</Badge></TableCell>
	                    <TableCell><Badge className={getPriorityColor(getPriority(ticket))}>{t(`support.priority.${getPriority(ticket)}`)}</Badge></TableCell>
	                    <TableCell className="text-[#64748B] text-sm">{new Date(ticket.createdAt).toLocaleDateString(localeTag)}</TableCell>
	                  </TableRow>
	                ))}
	              </TableBody>
	            </Table>
	          </CardContent>
	        </Card>

	        <Card className="h-fit">
	          <CardHeader>
	            <CardTitle className="text-lg">{selectedTicket ? selectedTicket.id.slice(0, 8) : t("support.details.select_ticket")}</CardTitle>
	            {selectedTicket && <CardDescription>{selectedTicket.goal}</CardDescription>}
	          </CardHeader>
          {selectedTicket ? (
            <CardContent>
              <div className="space-y-4">
                <div className="pb-4 border-b">
                  <div className="font-medium">{selectedTicket.requesterName}</div>
                  <div className="text-sm text-[#64748B]">{selectedTicket.requesterEmail}</div>
	                  <div className="mt-1 text-xs text-[#64748B]">
	                    {selectedTicket.scheduledFor
	                      ? `${t("support.details.scheduled")}: ${new Date(selectedTicket.scheduledFor).toLocaleString(localeTag)}`
	                      : t("support.details.no_scheduled_slot")}
	                  </div>
	                  {overview && (
	                    <div className="mt-3">
	                      <div className="text-xs uppercase text-[#64748B] mb-1">{t("support.details.assignment")}</div>
	                      <Select
	                        value={selectedTicket.assignedUserId ?? "unassigned"}
	                        onValueChange={(value) => void handleAssign(value === "unassigned" ? null : value)}
	                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
	                        <SelectContent>
	                          <SelectItem value="unassigned">{t("support.filter.unassigned")}</SelectItem>
	                          {overview.agents.map((agent) => (
	                            <SelectItem key={agent.userId} value={agent.userId}>
	                              {agent.fullName}
	                            </SelectItem>
	                          ))}
	                        </SelectContent>
	                      </Select>
	                    </div>
	                  )}
                </div>

	                <div className="space-y-3 max-h-[320px] overflow-y-auto">
	                  {messagesLoading ? (
	                    <p className="text-sm text-[#64748B]">{t("support.details.loading_messages")}</p>
	                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className={`flex ${msg.authorRole === 'USER' ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[85%] rounded-xl px-3 py-2 ${msg.authorRole === 'USER' ? 'bg-[#F1F5F9] text-[#1E293B]' : 'gradient-primary text-white'}`}>
                          {msg.messageText && <p className="text-sm">{msg.messageText}</p>}
                          {msg.attachmentUrl && (
                            <div className="mt-2 space-y-2">
	                              {msg.attachmentKey && attachmentThumbs[msg.attachmentKey] ? (
	                                <a href={msg.attachmentUrl} target="_blank" rel="noreferrer" className="block">
	                                  <img
	                                    src={attachmentThumbs[msg.attachmentKey]}
	                                    alt={t("support.details.attachment_preview_alt")}
	                                    className="max-h-48 w-auto rounded-lg border bg-white/60"
	                                  />
	                                </a>
	                              ) : null}
	                              <a href={msg.attachmentUrl} target="_blank" rel="noreferrer" className={`block text-xs underline ${msg.authorRole === 'USER' ? 'text-[#3B82F6]' : 'text-white'}`}>
	                                {t("support.details.open_attachment")}
	                              </a>
                            </div>
                          )}
	                          <p className={`text-xs mt-1 ${msg.authorRole === 'USER' ? 'text-[#64748B]' : 'text-white/70'}`}>
	                            {msg.authorName} • {new Date(msg.createdAt).toLocaleString(localeTag)}
	                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

	                <div className="pt-4 border-t space-y-3">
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
	                  <div className="flex items-center gap-2">
	                    <Input placeholder={t("support.reply.placeholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
	                    <Button className="gradient-primary text-white" size="icon" onClick={() => void handleSendMessage()} disabled={sending}>
	                      <Send className="h-4 w-4" />
	                    </Button>
	                  </div>
	                  <div className="flex gap-2">
	                    <Button variant="outline" size="sm" className="flex-1" onClick={() => attachmentInputRef.current?.click()}>
	                      <Paperclip className="mr-2 h-4 w-4" />
	                      {t("support.reply.attach_file")}
	                    </Button>
	                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleTicketUpdate("IN_PROGRESS")}>
	                      {t("support.reply.assign_to_support")}
	                    </Button>
	                    <Button className="flex-1 bg-[#10B981] hover:bg-[#10B981]/90 text-white" size="sm" onClick={() => handleTicketUpdate("RESOLVED")}>
	                      {t("support.reply.close_ticket")}
	                    </Button>
	                  </div>
	                </div>
              </div>
            </CardContent>
	          ) : (
	            <CardContent>
	              <div className="text-center py-8 text-[#64748B]">
	                <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
	                <p>{t("support.details.empty_select_ticket")}</p>
	              </div>
	            </CardContent>
	          )}
        </Card>
      </div>
    </div>
  );
}
