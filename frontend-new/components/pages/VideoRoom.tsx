"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { storage } from "@/lib/storage";
import { rtcApi } from "@/lib/api";
import { getApiBaseUrl } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SignalMessage =
  | { type: "joined"; consultationId: string; userId: string; peers: string[] }
  | { type: "peer_joined"; userId: string }
  | { type: "peer_left"; userId: string }
  | { type: "offer" | "answer" | "ice" | "hangup"; from?: string | null; data: any }
  | { type: "error"; code?: string; message?: string };

function buildWsUrl(consultationId: string, token: string | null) {
  const apiUrl = getApiBaseUrl();
  const wsBase = apiUrl.replace(/^http/i, "ws");
  const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${wsBase}/ws/video/${consultationId}${tokenParam}`;
}

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];

export function VideoRoom() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const consultationId = searchParams.get("consultationId") || "";

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState<"idle" | "connecting" | "ready" | "in_call" | "ended" | "error">("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [peerPresent, setPeerPresent] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  const token = useMemo(() => {
    try {
      const stored = storage.getItemSync("auth_tokens");
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      return parsed?.accessToken || null;
    } catch {
      return null;
    }
  }, []);

  const cleanup = useCallback(async () => {
    try {
      wsRef.current?.close(1000, "cleanup");
    } catch {
      // ignore
    }
    wsRef.current = null;

    try {
      pcRef.current?.close();
    } catch {
      // ignore
    }
    pcRef.current = null;

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    localStreamRef.current = null;
    remoteStreamRef.current = null;
  }, []);

  const sendSignal = useCallback((payload: object) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  const ensurePeerConnection = useCallback((iceServers?: RTCIceServer[]) => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection({ iceServers: iceServers && iceServers.length > 0 ? iceServers : FALLBACK_ICE_SERVERS });
    pcRef.current = pc;

    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        remoteStream.addTrack(track);
      });
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: "ice", data: event.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setStatus("in_call");
      }
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        setStatus("error");
        setErrorText("Connection lost");
      }
    };

    return pc;
  }, [sendSignal]);

  const startLocalMedia = useCallback(async (iceServers?: RTCIceServer[]) => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    const pc = ensurePeerConnection(iceServers);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
  }, [ensurePeerConnection]);

  const makeOffer = useCallback(async () => {
    const pc = ensurePeerConnection();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSignal({ type: "offer", data: offer });
  }, [ensurePeerConnection, sendSignal]);

  const handleSignal = useCallback(
    async (msg: SignalMessage) => {
      if (msg.type === "peer_joined") {
        setPeerPresent(true);
        setStatus((current) => (current === "ready" ? "connecting" : current));
        // Simple 1:1 rule: when we notice the peer, try to offer (safe even if both do; remote will just answer).
        try {
          await makeOffer();
        } catch {
          // ignore
        }
        return;
      }

      if (msg.type === "peer_left" || msg.type === "hangup") {
        setPeerPresent(false);
        setStatus("ended");
        await cleanup();
        return;
      }

      if (msg.type === "joined") {
        setPeerPresent(Array.isArray(msg.peers) && msg.peers.length > 0);
        setStatus("ready");
        if (Array.isArray(msg.peers) && msg.peers.length > 0) {
          // If peer is already present, start offer.
          try {
            await makeOffer();
          } catch {
            // ignore
          }
        }
        return;
      }

      if (msg.type === "offer") {
        const pc = ensurePeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: "answer", data: answer });
        return;
      }

      if (msg.type === "answer") {
        const pc = ensurePeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        return;
      }

      if (msg.type === "ice") {
        const pc = ensurePeerConnection();
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.data));
        } catch {
          // ignore
        }
        return;
      }

      if (msg.type === "error") {
        setStatus("error");
        setErrorText(msg.message || "Video room error");
      }
    },
    [cleanup, ensurePeerConnection, makeOffer, sendSignal],
  );

  const connect = useCallback(async () => {
    if (!consultationId) return;
    setErrorText(null);
    setStatus("connecting");

    await cleanup();

    try {
      let iceServers: RTCIceServer[] | undefined;
      try {
        const resp = await rtcApi.getIceServers(consultationId);
        iceServers = (resp.iceServers || []).map((s) => ({
          urls: s.urls,
          username: s.username,
          credential: s.credential,
        }));
      } catch (error) {
        // TURN is optional in dev; fall back to public STUN.
      }

      await startLocalMedia(iceServers);
    } catch (error) {
      setStatus("error");
      setErrorText("Camera/microphone permission denied");
      return;
    }

    const wsUrl = buildWsUrl(consultationId, token);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setStatus("connecting");
    ws.onclose = () => {
      setStatus((current) => (current === "in_call" ? "ended" : current));
    };
    ws.onerror = () => {
      setStatus("error");
      setErrorText("Failed to connect to video signaling");
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as SignalMessage;
        void handleSignal(msg);
      } catch {
        // ignore
      }
    };
  }, [cleanup, consultationId, handleSignal, startLocalMedia, token]);

  const hangup = useCallback(async () => {
    sendSignal({ type: "hangup" });
    setStatus("ended");
    await cleanup();
  }, [cleanup, sendSignal]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !muted;
    stream.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !cameraOff;
    stream.getVideoTracks().forEach((t) => (t.enabled = !next));
    setCameraOff(next);
  }, [cameraOff]);

  useEffect(() => {
    void connect();
    return () => {
      void cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId]);

  if (!consultationId) {
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>Video Room</CardTitle>
          <CardDescription>
            Consultation: <span className="font-mono text-xs">{consultationId}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {errorText ? <div className="text-sm text-red-600">{errorText}</div> : null}
          <div className="flex items-center gap-2 text-sm text-[#64748B]">
            <span>Status: {status}</span>
            <span>•</span>
            <span>Peer: {peerPresent ? "connected" : "waiting"}</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border bg-black">
              <video ref={localVideoRef} autoPlay playsInline muted className="h-[320px] w-full object-cover" />
              <div className="border-t bg-white/90 px-3 py-2 text-sm">You</div>
            </div>
            <div className="overflow-hidden rounded-2xl border bg-black">
              <video ref={remoteVideoRef} autoPlay playsInline className="h-[320px] w-full object-cover" />
              <div className="border-t bg-white/90 px-3 py-2 text-sm">Peer</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={toggleMute}>
              {muted ? "Unmute" : "Mute"}
            </Button>
            <Button variant="outline" onClick={toggleCamera}>
              {cameraOff ? "Camera On" : "Camera Off"}
            </Button>
            <Button variant="destructive" onClick={() => void hangup()}>
              Hang up
            </Button>
            <Button variant="secondary" onClick={() => router.push("/consultations")}>
              Back
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
