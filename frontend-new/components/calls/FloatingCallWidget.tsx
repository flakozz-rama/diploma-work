"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCall } from "@/contexts/CallContext";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/I18nContext";

export function FloatingCallWidget() {
  const { activeCall, minimized, setMinimized, toggleMute, toggleCamera, endCall } = useCall();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const firstRemoteStream = useMemo(() => {
    if (!activeCall) return null;
    const keys = Object.keys(activeCall.remoteStreams || {});
    if (keys.length === 0) return null;
    return activeCall.remoteStreams[keys[0]] ?? null;
  }, [activeCall]);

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

  if (!activeCall) return null;

  const isOnVideoRoom = pathname === "/video-room";
  if (isOnVideoRoom) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] w-[320px] max-w-[calc(100vw-2rem)]">
      <Card className="border-0 bg-white/80 shadow-2xl backdrop-blur">
	        <div className="flex items-center justify-between gap-2 px-3 py-2">
	          <div className="min-w-0">
	            <div className="truncate text-sm font-semibold">{t("call.widget.title")}</div>
	            <div className="truncate text-xs text-slate-500">
	              {activeCall.status === "in_call" ? t("call.status.connected") : activeCall.status}
	              {activeCall.peers.length > 1 ? ` • ${t("call.peers", { count: activeCall.peers.length })}` : ""}
	            </div>
	          </div>
	          <Button variant="ghost" size="sm" onClick={() => setMinimized(!minimized)}>
	            {minimized ? t("call.widget.expand") : t("call.widget.minimize")}
	          </Button>
	        </div>

        <div className={cn("px-3 pb-3", minimized ? "hidden" : "block")}>
	          <div className="grid grid-cols-2 gap-2">
	            <div className="overflow-hidden rounded-xl bg-black">
	              <video ref={localVideoRef} autoPlay playsInline muted className="h-28 w-full object-cover" />
	              <div className="bg-white/90 px-2 py-1 text-xs">{t("call.you")}</div>
	            </div>
	            <div className="overflow-hidden rounded-xl bg-black">
	              <video ref={remoteVideoRef} autoPlay playsInline className="h-28 w-full object-cover" />
	              <div className="bg-white/90 px-2 py-1 text-xs">{t("call.peer")}</div>
	            </div>
	          </div>

	          <div className="mt-3 flex flex-wrap gap-2">
	            <Button size="sm" variant="outline" onClick={toggleMute}>
	              {activeCall.muted ? t("call.unmute") : t("call.mute")}
	            </Button>
	            <Button size="sm" variant="outline" onClick={toggleCamera}>
	              {activeCall.cameraOff ? t("call.camera_on") : t("call.camera_off")}
	            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (isOnVideoRoom) return;
                router.push(`/video-room?consultationId=${encodeURIComponent(activeCall.consultationId)}`);
              }}
	              disabled={isOnVideoRoom}
	            >
	              {t("call.open")}
	            </Button>
	            <Button size="sm" variant="destructive" onClick={() => void endCall()}>
	              {t("call.end")}
	            </Button>
	          </div>
	        </div>
      </Card>
    </div>
  );
}
