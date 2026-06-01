"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCall } from "@/contexts/CallContext";
import { useI18n } from "@/contexts/I18nContext";

export function VideoRoom() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const consultationId = searchParams.get("consultationId") || "";

  const { activeCall, startCall, endCall, toggleMute, toggleCamera, setMinimized } = useCall();
  const { t } = useI18n();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const firstRemoteStream = useMemo(() => {
    if (!activeCall) return null;
    const keys = Object.keys(activeCall.remoteStreams || {});
    if (keys.length === 0) return null;
    return activeCall.remoteStreams[keys[0]] ?? null;
  }, [activeCall]);

  useEffect(() => {
    if (!consultationId) return;
    if (!activeCall || activeCall.consultationId !== consultationId) {
      void startCall(consultationId);
    }
    // When user is on the main call page, widget should not be minimized.
    setMinimized(false);
    // Intentionally no cleanup on unmount: call persists across navigation (Meet-style).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId]);

  useEffect(() => {
    if (!activeCall) return;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = activeCall.localStream;
      void localVideoRef.current.play().catch(() => undefined);
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = firstRemoteStream;
      void remoteVideoRef.current.play().catch(() => undefined);
    }
  }, [activeCall, firstRemoteStream]);

  if (!consultationId) return null;

  const inThisRoom = Boolean(activeCall && activeCall.consultationId === consultationId);
  const status = inThisRoom ? activeCall?.status : "idle";
  const errorText = inThisRoom ? activeCall?.errorText : null;
  const peerCount = inThisRoom ? Object.keys(activeCall?.remoteStreams || {}).length : 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>{t("video_room.title")}</CardTitle>
          <CardDescription>
            {t("video_room.consultation")}: <span className="font-mono text-xs">{consultationId}</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {errorText ? <div className="text-sm text-red-600">{errorText}</div> : null}
          <div className="flex items-center gap-2 text-sm text-[#64748B]">
            <span>
              {t("video_room.status")}: {status}
            </span>
            <span>•</span>
            <span>
              {t("video_room.peers")}: {peerCount}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border bg-black">
              <video ref={localVideoRef} autoPlay playsInline muted className="h-[320px] w-full object-cover" />
              <div className="border-t bg-white/90 px-3 py-2 text-sm">{t("video_room.you")}</div>
            </div>
            <div className="overflow-hidden rounded-2xl border bg-black">
              <video ref={remoteVideoRef} autoPlay playsInline className="h-[320px] w-full object-cover" />
              <div className="border-t bg-white/90 px-3 py-2 text-sm">{t("video_room.peer")}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={toggleMute} disabled={!inThisRoom}>
              {activeCall?.muted ? t("video_room.unmute") : t("video_room.mute")}
            </Button>
            <Button variant="outline" onClick={toggleCamera} disabled={!inThisRoom}>
              {activeCall?.cameraOff ? t("video_room.camera_on") : t("video_room.camera_off")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                // Keep call running, just minimize the widget and return.
                setMinimized(true);
                router.push("/consultations");
              }}
            >
              {t("common.close")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                void endCall().then(() => router.push("/consultations"));
              }}
              disabled={!inThisRoom}
            >
              {t("video_room.end_call")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
