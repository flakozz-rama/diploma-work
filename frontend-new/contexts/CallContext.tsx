"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getWsBaseUrl } from "@/lib/config";
import { rtcApi } from "@/lib/api";
import { getAccessToken } from "@/lib/auth-tokens";

type CallStatus = "idle" | "connecting" | "ready" | "in_call" | "ended" | "error";

type SignalMessage =
  | { type: "joined"; consultationId: string; userId: string; peers: string[] }
  | { type: "peer_joined"; userId: string }
  | { type: "peer_left"; userId: string }
  | { type: "offer" | "answer" | "ice" | "hangup"; from?: string | null; to?: string | null; data: any }
  | { type: "error"; code?: string; message?: string };

export type CallPeer = {
  userId: string;
  status: "connecting" | "connected" | "disconnected";
};

export type ActiveCall = {
  consultationId: string;
  status: CallStatus;
  errorText: string | null;
  muted: boolean;
  cameraOff: boolean;
  peers: CallPeer[];
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
};

type CallContextValue = {
  activeCall: ActiveCall | null;
  minimized: boolean;
  startCall: (consultationId: string) => Promise<void>;
  endCall: () => Promise<void>;
  setMinimized: (value: boolean) => void;
  toggleMute: () => void;
  toggleCamera: () => void;
};

const CallContext = createContext<CallContextValue | null>(null);

function buildWsUrl(consultationId: string, token: string | null) {
  const wsBase = getWsBaseUrl();
  const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${wsBase}/ws/video/${consultationId}${tokenParam}`;
}

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];

export function CallProvider({ children }: { children: React.ReactNode }) {
  const [minimized, setMinimized] = useState(false);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);

  const selfUserIdRef = useRef<string | null>(null);
  const consultationIdRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const iceServersRef = useRef<RTCIceServer[] | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());

  const sendSignal = useCallback((payload: object) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  const updatePeerStatus = useCallback((userId: string, status: CallPeer["status"]) => {
    setActiveCall((current) => {
      if (!current) return current;
      const map = new Map(current.peers.map((p) => [p.userId, p]));
      map.set(userId, { userId, status });
      return { ...current, peers: Array.from(map.values()) };
    });
  }, []);

  const upsertRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    setActiveCall((current) => {
      if (!current) return current;
      return {
        ...current,
        remoteStreams: { ...current.remoteStreams, [peerId]: stream },
      };
    });
  }, []);

  const ensurePeerConnection = useCallback(
    (peerId: string) => {
      const existing = pcsRef.current.get(peerId);
      if (existing) return existing;

      const iceServers = iceServersRef.current && iceServersRef.current.length > 0 ? iceServersRef.current : FALLBACK_ICE_SERVERS;
      const pc = new RTCPeerConnection({ iceServers });
      pcsRef.current.set(peerId, pc);

      const remoteStream = new MediaStream();
      remoteStreamsRef.current.set(peerId, remoteStream);
      upsertRemoteStream(peerId, remoteStream);

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => remoteStream.addTrack(track));
        updatePeerStatus(peerId, "connected");
        setActiveCall((cur) => (cur ? { ...cur, status: "in_call" } : cur));
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        sendSignal({ type: "ice", to: peerId, data: event.candidate });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          updatePeerStatus(peerId, "connected");
          setActiveCall((cur) => (cur ? { ...cur, status: "in_call" } : cur));
        }
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          updatePeerStatus(peerId, "disconnected");
        }
      };

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      return pc;
    },
    [sendSignal, updatePeerStatus, upsertRemoteStream],
  );

  const startLocalMedia = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    localStreamRef.current = stream;
    setActiveCall((cur) => (cur ? { ...cur, localStream: stream } : cur));
  }, []);

  const makeOffer = useCallback(
    async (peerId: string) => {
      const pc = ensurePeerConnection(peerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({ type: "offer", to: peerId, data: offer });
    },
    [ensurePeerConnection, sendSignal],
  );

  const handleSignal = useCallback(
    async (msg: SignalMessage) => {
      if (msg.type === "joined") {
        selfUserIdRef.current = msg.userId;
        setActiveCall((cur) => (cur ? { ...cur, status: "ready" } : cur));
        for (const peerId of msg.peers ?? []) {
          updatePeerStatus(peerId, "connecting");
          // Deterministic initiator per peer.
          if (msg.userId && peerId && msg.userId.localeCompare(peerId) < 0) {
            try {
              await makeOffer(peerId);
            } catch {
              // ignore
            }
          }
        }
        return;
      }

      if (msg.type === "peer_joined") {
        updatePeerStatus(msg.userId, "connecting");
        const self = selfUserIdRef.current;
        if (self && msg.userId && self.localeCompare(msg.userId) < 0) {
          try {
            await makeOffer(msg.userId);
          } catch {
            // ignore
          }
        }
        return;
      }

      if (msg.type === "peer_left") {
        updatePeerStatus(msg.userId, "disconnected");
        const pc = pcsRef.current.get(msg.userId);
        try {
          pc?.close();
        } catch {
          // ignore
        }
        pcsRef.current.delete(msg.userId);
        remoteStreamsRef.current.delete(msg.userId);
        setActiveCall((cur) => {
          if (!cur) return cur;
          const next = { ...cur.remoteStreams };
          delete next[msg.userId];
          return { ...cur, remoteStreams: next };
        });
        return;
      }

      if (msg.type === "hangup") {
        const from = msg.from || "";
        if (!from) return;
        updatePeerStatus(from, "disconnected");
        const pc = pcsRef.current.get(from);
        try {
          pc?.close();
        } catch {
          // ignore
        }
        pcsRef.current.delete(from);
        remoteStreamsRef.current.delete(from);
        setActiveCall((cur) => {
          if (!cur) return cur;
          const next = { ...cur.remoteStreams };
          delete next[from];
          return { ...cur, remoteStreams: next };
        });
        return;
      }

      if (msg.type === "offer") {
        const from = msg.from || "";
        if (!from) return;
        const pc = ensurePeerConnection(from);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: "answer", to: from, data: answer });
        return;
      }

      if (msg.type === "answer") {
        const from = msg.from || "";
        if (!from) return;
        const pc = ensurePeerConnection(from);
        await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        return;
      }

      if (msg.type === "ice") {
        const from = msg.from || "";
        if (!from) return;
        const pc = ensurePeerConnection(from);
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.data));
        } catch {
          // ignore
        }
        return;
      }

      if (msg.type === "error") {
        setActiveCall((cur) => (cur ? { ...cur, status: "error", errorText: msg.message || "Video room error" } : cur));
      }
    },
    [ensurePeerConnection, makeOffer, sendSignal, updatePeerStatus],
  );

  const cleanupRtc = useCallback(async (resetRetry: boolean = true, stopLocalTracks: boolean = true) => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (resetRetry) reconnectAttemptRef.current = 0;

    try {
      wsRef.current?.close(1000, "cleanup");
    } catch {
      // ignore
    }
    wsRef.current = null;

    for (const pc of pcsRef.current.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    pcsRef.current.clear();
    remoteStreamsRef.current.clear();

    if (stopLocalTracks && localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    iceServersRef.current = null;
    selfUserIdRef.current = null;
    setActiveCall((cur) => {
      if (!cur) return cur;
      return { ...cur, peers: [], remoteStreams: {}, localStream: stopLocalTracks ? null : cur.localStream };
    });
  }, []);

  const connect = useCallback(async () => {
    const consultationId = consultationIdRef.current;
    const token = tokenRef.current;
    if (!consultationId) return;
    if (!token) {
      setActiveCall((cur) => (cur ? { ...cur, status: "error", errorText: "Not authenticated. Please re-login and try again." } : cur));
      return;
    }

    setActiveCall((cur) => (cur ? { ...cur, status: "connecting", errorText: null } : cur));

    // Reset peer connections, keep overall call state.
    await cleanupRtc(false, true);

    try {
      let iceServers: RTCIceServer[] | null = null;
      try {
        const resp = await rtcApi.getIceServers(consultationId);
        iceServers = (resp.iceServers || []).map((s) => ({
          urls: s.urls,
          username: s.username,
          credential: s.credential,
        }));
      } catch {
        // ignore
      }
      iceServersRef.current = iceServers;

      await startLocalMedia();
    } catch {
      setActiveCall((cur) => (cur ? { ...cur, status: "error", errorText: "Camera/microphone permission denied" } : cur));
      return;
    }

    const wsUrl = buildWsUrl(consultationId, token);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setActiveCall((cur) => (cur ? { ...cur, status: "connecting" } : cur));
    ws.onerror = () => setActiveCall((cur) => (cur ? { ...cur, status: "error", errorText: "Failed to connect to video signaling" } : cur));
    ws.onclose = (event) => {
      const wasIntentional = event.code === 1000 && event.reason === "cleanup";
      if (wasIntentional) return;

      setActiveCall((cur) => (cur ? { ...cur, status: cur.status === "in_call" ? "ended" : "error", errorText: "Video signaling disconnected. Retrying..." } : cur));

      const attempt = Math.min(reconnectAttemptRef.current + 1, 5);
      reconnectAttemptRef.current = attempt;
      const delay = Math.min(8000, 500 * Math.pow(2, attempt - 1));
      reconnectTimerRef.current = window.setTimeout(() => {
        void connect();
      }, delay);
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as SignalMessage;
        void handleSignal(msg);
      } catch {
        // ignore
      }
    };
  }, [cleanupRtc, handleSignal, startLocalMedia]);

  const startCall = useCallback(
    async (consultationId: string) => {
      if (!consultationId) return;
      const token = await getAccessToken();
      tokenRef.current = token;
      consultationIdRef.current = consultationId;

      setActiveCall({
        consultationId,
        status: "idle",
        errorText: null,
        muted: false,
        cameraOff: false,
        peers: [],
        localStream: null,
        remoteStreams: {},
      });

      await connect();
    },
    [connect],
  );

  const endCall = useCallback(async () => {
    const currentId = consultationIdRef.current;
    if (currentId) {
      // Broadcast hangup for now (backend will route per-peer when "to" is used).
      sendSignal({ type: "hangup" });
    }
    await cleanupRtc(true, true);
    consultationIdRef.current = null;
    setActiveCall(null);
    setMinimized(false);
  }, [cleanupRtc, sendSignal]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setActiveCall((cur) => {
      if (!cur) return cur;
      const next = !cur.muted;
      stream.getAudioTracks().forEach((t) => (t.enabled = !next));
      return { ...cur, muted: next };
    });
  }, []);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setActiveCall((cur) => {
      if (!cur) return cur;
      const next = !cur.cameraOff;
      stream.getVideoTracks().forEach((t) => (t.enabled = !next));
      return { ...cur, cameraOff: next };
    });
  }, []);

  // Safety: if provider unmounts (rare), cleanup media.
  useEffect(() => {
    return () => {
      void cleanupRtc(true, true);
    };
  }, [cleanupRtc]);

  const value = useMemo<CallContextValue>(
    () => ({ activeCall, minimized, startCall, endCall, setMinimized, toggleMute, toggleCamera }),
    [activeCall, minimized, startCall, endCall, toggleMute, toggleCamera],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCall must be used within CallProvider");
  return ctx;
}
