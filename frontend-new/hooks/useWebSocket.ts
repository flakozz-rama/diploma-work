"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { getAiBaseUrl } from '@/lib/config';

interface UseWebSocketOptions {
  sessionId?: string;
  lang?: 'ru' | 'en' | 'kz';
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Event) => void;
  onMessage?: (data: any) => void;
}

interface AnalysisResult {
  type: 'analysis';
  frame_analysis: {
    rep_count: number;
    current_phase?: string;
    form_feedback?: string[];
    quality_score?: number;
    exercise_name?: string;
    facing?: string;
    phase?: {
      current?: string;
    };
    errors?: Array<{
      message: string;
    }>;
    landmarks?: Array<{
      x: number;
      y: number;
      z: number;
      visibility: number;
    }>;
  };
}

interface ErrorMessage {
  type: 'error';
  code: string;
  message: string;
}

interface SessionEndMessage {
  type: 'session_end';
  summary: {
    total_reps: number;
    average_quality?: number;
    average_quality_score?: number;
    duration_seconds: number;
    recommendations?: string[];
    adjustments?: Array<{
      category: string;
      title: string;
      description: string;
      action: string;
    }>;
  };
}

type WSMessage = AnalysisResult | ErrorMessage | SessionEndMessage | { type: 'pong' };

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    sessionId,
    lang,
    onConnect,
    onDisconnect,
    onError,
    onMessage,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const reconnectAttemptsRef = useRef(0);
  const manualCloseRef = useRef(false);
  const maxReconnectAttempts = 5;

  const buildWsUrl = useCallback((sid: string) => {
    const override = process.env.NEXT_PUBLIC_AI_WS_URL;
    const base = (override && override.trim().length > 0) ? override.trim() : getAiBaseUrl();

    // Convert http(s) -> ws(s) and preserve any base path (e.g. "/ai" behind ingress).
    try {
      const u = new URL(base);
      u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
      const basePath = u.pathname.replace(/\/+$/, "");
      u.pathname = `${basePath}/ws/session/${sid}`;
      u.search = lang ? `?lang=${encodeURIComponent(lang)}` : "";
      u.hash = "";
      return u.toString();
    } catch {
      // Fallback: assume it's already a WS base like "wss://host/ai" or "ws://localhost:8000"
      const trimmed = base.replace(/\/+$/, "");
      const qs = lang ? `?lang=${encodeURIComponent(lang)}` : "";
      return `${trimmed}/ws/session/${sid}${qs}`;
    }
  }, [lang]);

  const connect = useCallback(() => {
    if (!sessionId) {
      console.error('No session ID provided');
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected');
      return;
    }

    try {
      const url = buildWsUrl(sessionId);

      console.log('Connecting to WebSocket:', url);
      const ws = new WebSocket(url);

      ws.onopen = () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        reconnectAttemptsRef.current = 0;
        manualCloseRef.current = false;
        onConnect?.();
      };

      ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason);
        setIsConnected(false);
        wsRef.current = null;
        onDisconnect?.();

        // Auto-reconnect with exponential backoff
        if (!manualCloseRef.current && reconnectAttemptsRef.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 10000);
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttemptsRef.current++;
            console.log(`Reconnecting... (attempt ${reconnectAttemptsRef.current})`);
            connect();
          }, delay);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        onError?.(error);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WSMessage;
          setLastMessage(data);
          onMessage?.(data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      wsRef.current = ws;
    } catch (error) {
      console.error('Error creating WebSocket:', error);
    }
  }, [sessionId, onConnect, onDisconnect, onError, onMessage, buildWsUrl]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    if (wsRef.current) {
      manualCloseRef.current = true;
      wsRef.current.close(1000, 'Client disconnecting');
      wsRef.current = null;
    }

    setIsConnected(false);
    reconnectAttemptsRef.current = 0;
  }, []);

  const sendMessage = useCallback((message: any) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.error('WebSocket is not connected');
      return false;
    }

    try {
      wsRef.current.send(JSON.stringify(message));
      return true;
    } catch (error) {
      console.error('Error sending message:', error);
      return false;
    }
  }, []);

  const sendFrame = useCallback((frameData: string, timestampMs: number) => {
    return sendMessage({
      type: 'frame',
      data: frameData,
      timestamp_ms: timestampMs,
    });
  }, [sendMessage]);

  const sendLandmarks = useCallback((landmarks: any[], timestampMs: number) => {
    return sendMessage({
      type: 'landmarks',
      landmarks,
      timestamp_ms: timestampMs,
    });
  }, [sendMessage]);

  const endSession = useCallback(() => {
    return sendMessage({ type: 'end' });
  }, [sendMessage]);

  const ping = useCallback(() => {
    return sendMessage({ type: 'ping' });
  }, [sendMessage]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    lastMessage,
    connect,
    disconnect,
    sendFrame,
    sendLandmarks,
    endSession,
    ping,
  };
}
