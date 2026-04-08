"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import type { ConsultationActivityResponse, ConsultationMessageResponse, ConsultationResponse, SupportOverviewResponse } from "@/types/api";
import { LoadingSpinner } from "../ui/loading-spinner";
import { toast } from "sonner";

export function SupportDashboard() {
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const [tickets, setTickets] = useState<ConsultationResponse[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConsultationMessageResponse[]>([]);
  const [activity, setActivity] = useState<ConsultationActivityResponse[]>([]);
  const [overview, setOverview] = useState<SupportOverviewResponse | null>(null);
  const [message, setMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const loadTickets = async () => {
      try {
        setLoading(true);
        const [data, overviewData] = await Promise.all([consultationsApi.getAll(), supportApi.getOverview()]);
        setTickets(data);
        setOverview(overviewData);
        setSelectedTicketId((current) => current ?? data[0]?.id ?? null);
      } catch (error) {
        console.error("Failed to load support tickets:", error);
        toast.error("Failed to load support tickets");
      } finally {
        setLoading(false);
      }
    };

    void loadTickets();
  }, []);

  useEffect(() => {
    const loadMessages = async () => {
      if (!selectedTicketId) {
        setMessages([]);
        setActivity([]);
        return;
      }
      try {
        setMessagesLoading(true);
        const [messageData, activityData] = await Promise.all([
          consultationsApi.getMessages(selectedTicketId),
          consultationsApi.getActivity(selectedTicketId),
        ]);
        setMessages(messageData);
        setActivity(activityData);
      } catch (error) {
        console.error("Failed to load ticket messages:", error);
        toast.error("Failed to load ticket messages");
      } finally {
        setMessagesLoading(false);
      }
    };

    void loadMessages();
  }, [selectedTicketId]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === "all") {
      return tickets;
    }
    return tickets.filter((ticket) => ticket.status.toLowerCase() === statusFilter);
  }, [tickets, statusFilter]);

  const selectedTicket = tickets.find((ticket) => ticket.id === selectedTicketId) || null;

  const getPriority = (ticket: ConsultationResponse) => {
    if (ticket.status === "PENDING") return "High";
    if (ticket.status === "IN_PROGRESS") return "Medium";
    return "Low";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'bg-[#EF4444] hover:bg-[#EF4444]';
      case 'Medium':
        return 'bg-[#F59E0B] hover:bg-[#F59E0B]';
      case 'Low':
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
      toast.success("Ticket updated");
    } catch (error) {
      console.error("Failed to update ticket:", error);
      toast.error("Failed to update ticket");
    }
  };

  const handleSendMessage = async (attachment?: { url: string; key: string }) => {
    if (!selectedTicket) return;
    const trimmed = message.trim();
    if (!trimmed && !attachment) {
      toast.error("Type a response or attach a file.");
      return;
    }

    try {
      setSending(true);
      const created = await consultationsApi.sendMessage(selectedTicket.id, {
        messageText: trimmed || undefined,
        attachmentUrl: attachment?.url,
        attachmentKey: attachment?.key,
      });
      setMessages((current) => [...current, created]);
      setMessage("");
      await handleTicketUpdate("IN_PROGRESS", created.messageText || undefined);
      setActivity(await consultationsApi.getActivity(selectedTicket.id));
    } catch (error) {
      console.error("Failed to send support message:", error);
      toast.error("Failed to send response");
    } finally {
      setSending(false);
    }
  };

  const handleAttachmentUpload = async (file?: File) => {
    if (!file) return;
    try {
      const uploaded = await filesApi.upload(file, "support");
      await handleSendMessage({ url: uploaded.url, key: uploaded.key });
      toast.success("Attachment uploaded");
    } catch (error) {
      console.error("Failed to upload support attachment:", error);
      toast.error("Failed to upload attachment");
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
        <h1>Support Dashboard</h1>
        <p className="text-[#64748B]">Manage support and consultation tickets</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card><CardContent className="pt-6"><div className="flex items-center justify-between mb-2"><div className="w-12 h-12 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center"><AlertCircle className="h-6 w-6 text-[#3B82F6]" /></div></div><div className="text-3xl font-bold text-[#3B82F6]">{overview?.stats.openTickets ?? openTickets}</div><p className="text-sm text-[#64748B] mt-1">Open Tickets</p></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center justify-between mb-2"><div className="w-12 h-12 rounded-xl bg-[#F59E0B]/10 flex items-center justify-center"><Clock className="h-6 w-6 text-[#F59E0B]" /></div></div><div className="text-3xl font-bold text-[#F59E0B]">{overview?.stats.inProgressTickets ?? inProgressTickets}</div><p className="text-sm text-[#64748B] mt-1">In Progress</p></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center justify-between mb-2"><div className="w-12 h-12 rounded-xl bg-[#10B981]/10 flex items-center justify-center"><CheckCircle className="h-6 w-6 text-[#10B981]" /></div></div><div className="text-3xl font-bold text-[#10B981]">{overview?.stats.resolvedTickets ?? resolvedTickets}</div><p className="text-sm text-[#64748B] mt-1">Resolved</p></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center justify-between mb-2"><div className="w-12 h-12 rounded-xl bg-[#22D3EE]/10 flex items-center justify-center"><Headphones className="h-6 w-6 text-[#22D3EE]" /></div></div><div className="text-3xl font-bold text-[#22D3EE]">{overview?.stats.assignedToMe ?? tickets.length}</div><p className="text-sm text-[#64748B] mt-1">Assigned To Me</p></CardContent></Card>
      </div>

      {overview ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Support Reporting</CardTitle>
              <CardDescription>Live helpdesk metrics from the consultation workflow</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border p-4">
                <div className="text-xs uppercase text-[#64748B]">Avg First Response</div>
                <div className="mt-2 text-2xl font-bold">{Math.round(overview.stats.avgFirstResponseMinutes)} min</div>
              </div>
              <div className="rounded-xl border p-4">
                <div className="text-xs uppercase text-[#64748B]">Avg Resolution</div>
                <div className="mt-2 text-2xl font-bold">{Math.round(overview.stats.avgResolutionMinutes)} min</div>
              </div>
              <div className="rounded-xl border p-4">
                <div className="text-xs uppercase text-[#64748B]">Unassigned Tickets</div>
                <div className="mt-2 text-2xl font-bold">{overview.stats.unassignedTickets}</div>
              </div>
              <div className="rounded-xl border p-4">
                <div className="text-xs uppercase text-[#64748B]">Resolved Tickets</div>
                <div className="mt-2 text-2xl font-bold">{overview.stats.resolvedTickets}</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Agent Workload</CardTitle>
              <CardDescription>Open tickets per support agent</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.agents.map((agent) => (
                <div key={agent.userId} className="rounded-xl border p-3">
                  <div className="font-medium">{agent.fullName}</div>
                  <div className="text-sm text-[#64748B]">{agent.openTickets} open tickets</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Support Tickets</CardTitle>
                <CardDescription>Backed by live consultation records</CardDescription>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tickets</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTickets.map((ticket) => (
                  <TableRow key={ticket.id} className="cursor-pointer hover:bg-[#F8FAFC]" onClick={() => setSelectedTicketId(ticket.id)}>
                    <TableCell className="font-mono text-sm">{ticket.id.slice(0, 8)}</TableCell>
                    <TableCell><div><div className="font-medium text-sm">{ticket.requesterName}</div><div className="text-xs text-[#64748B]">{ticket.requesterEmail}</div></div></TableCell>
                    <TableCell>{ticket.goal}</TableCell>
                    <TableCell><Badge variant="outline" className={getStatusColor(ticket.status)}>{ticket.status}</Badge></TableCell>
                    <TableCell><Badge className={getPriorityColor(getPriority(ticket))}>{getPriority(ticket)}</Badge></TableCell>
                    <TableCell className="text-[#64748B] text-sm">{new Date(ticket.createdAt).toLocaleDateString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-lg">{selectedTicket ? selectedTicket.id.slice(0, 8) : 'Select a Ticket'}</CardTitle>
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
                      ? `Scheduled: ${new Date(selectedTicket.scheduledFor).toLocaleString()}`
                      : "No scheduled slot"}
                  </div>
                </div>

                <div className="space-y-3 max-h-[320px] overflow-y-auto">
                  {messagesLoading ? (
                    <p className="text-sm text-[#64748B]">Loading messages...</p>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className={`flex ${msg.authorRole === 'USER' ? 'justify-start' : 'justify-end'}`}>
                        <div className={`max-w-[85%] rounded-xl px-3 py-2 ${msg.authorRole === 'USER' ? 'bg-[#F1F5F9] text-[#1E293B]' : 'gradient-primary text-white'}`}>
                          {msg.messageText && <p className="text-sm">{msg.messageText}</p>}
                          {msg.attachmentUrl && (
                            <a href={msg.attachmentUrl} target="_blank" rel="noreferrer" className={`mt-2 block text-xs underline ${msg.authorRole === 'USER' ? 'text-[#3B82F6]' : 'text-white'}`}>
                              Open attachment
                            </a>
                          )}
                          <p className={`text-xs mt-1 ${msg.authorRole === 'USER' ? 'text-[#64748B]' : 'text-white/70'}`}>
                            {msg.authorName} • {new Date(msg.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2 rounded-xl border bg-[#F8FAFC] p-3">
                  <div className="text-sm font-medium">Activity Trail</div>
                  {activity.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No activity recorded yet.</p>
                  ) : (
                    activity.slice(-6).map((item) => (
                      <div key={item.id} className="text-sm">
                        <div className="font-medium text-[#0F172A]">{item.description}</div>
                        <div className="text-xs text-[#64748B]">
                          {item.actorName} • {new Date(item.createdAt).toLocaleString()}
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
                    <Input placeholder="Type your response..." value={message} onChange={(e) => setMessage(e.target.value)} />
                    <Button className="gradient-primary text-white" size="icon" onClick={() => void handleSendMessage()} disabled={sending}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => attachmentInputRef.current?.click()}>
                      <Paperclip className="mr-2 h-4 w-4" />
                      Attach File
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleTicketUpdate("IN_PROGRESS")}>
                      Assign to Support
                    </Button>
                    <Button className="flex-1 bg-[#10B981] hover:bg-[#10B981]/90 text-white" size="sm" onClick={() => handleTicketUpdate("RESOLVED")}>
                      Close Ticket
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          ) : (
            <CardContent>
              <div className="text-center py-8 text-[#64748B]">
                <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>Select a ticket to view details</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
