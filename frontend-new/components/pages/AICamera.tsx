"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Camera, StopCircle, Activity, AlertCircle, Maximize, Minimize, ChevronRight, Check } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";
import { aiServiceApi, workoutsApi, sessionsApi, exerciseAnalysesApi } from "@/lib/api";
import { isMobileDevice } from "@/lib/utils/platform";
import { toast } from "sonner";
import type { WorkoutPlanResponse, SessionResponse, WorkoutExerciseDto } from "@/types/api";
import type { ExerciseRecommendationResponse } from "@/lib/api/exercise-analyses";

const EXERCISE_TYPES = [
  { value: "squat", label: "Squats" },
  { value: "pushup", label: "Push-ups" },
  { value: "lunge", label: "Lunges" },
  { value: "plank", label: "Plank" },
  { value: "deadlift", label: "Deadlift" },
];

const EXERCISE_FRAMING = {
  squat: {
    label: "Side view. Keep shoulders, hips, and knees visible in the frame.",
    requiredFacing: "side",
    requiredLandmarks: [11, 12, 23, 24, 25, 26],
    // Side view often occludes one side; require at least one landmark per joint group.
    requiredLandmarkGroups: [[11, 12], [23, 24], [25, 26]],
    requiredGroupCount: 3,
    minHeight: 0.28,
    maxHeight: 0.86,
    minWidth: 0.16,
    maxWidth: 0.75,
    // Focus guide on the working area (torso + legs), not head/feet
    guide: { x: 0.2, y: 0.16, width: 0.6, height: 0.74 },
    mobileSetup: "Put the phone about 2 meters away, around hip height, from your side.",
  },
  lunge: {
    label: "Side view. Keep shoulders, hips, and knees visible, with space for the step.",
    requiredFacing: "side",
    requiredLandmarks: [11, 12, 23, 24, 25, 26],
    requiredLandmarkGroups: [[11, 12], [23, 24], [25, 26]],
    requiredGroupCount: 3,
    minHeight: 0.26,
    maxHeight: 0.86,
    minWidth: 0.2,
    maxWidth: 0.85,
    // Wider guide to accommodate forward/back step
    guide: { x: 0.12, y: 0.16, width: 0.76, height: 0.74 },
    mobileSetup: "Put the phone to your side and leave extra room for the step forward and back.",
  },
  deadlift: {
    label: "Side view. Keep shoulders, hips, and knees visible, plus the bar path area.",
    requiredFacing: "side",
    requiredLandmarks: [11, 12, 23, 24, 25, 26],
    requiredLandmarkGroups: [[11, 12], [23, 24], [25, 26]],
    requiredGroupCount: 3,
    minHeight: 0.28,
    maxHeight: 0.88,
    minWidth: 0.16,
    maxWidth: 0.78,
    // Slightly lower guide (hinge happens lower)
    guide: { x: 0.2, y: 0.18, width: 0.6, height: 0.72 },
    mobileSetup: "Place the phone to your side at hip level so the whole lift path stays visible.",
  },
  pushup: {
    label: "Side view. Keep shoulders and hips visible; try to fit most of your body horizontally.",
    requiredFacing: "side",
    requiredLandmarks: [11, 12, 23, 24, 25, 26],
    requiredLandmarkGroups: [[11, 12], [23, 24]],
    requiredGroupCount: 2,
    minHeight: 0.18,
    maxHeight: 0.45,
    minWidth: 0.55,
    maxWidth: 0.92,
    // Low wide guide along the floor plane
    guide: { x: 0.03, y: 0.36, width: 0.94, height: 0.38 },
    mobileSetup: "Put the phone low to the floor from your side so your full body fits left to right.",
  },
  plank: {
    label: "Side view. Keep shoulders and hips visible in a low wide frame.",
    requiredFacing: "side",
    requiredLandmarks: [11, 12, 23, 24],
    requiredLandmarkGroups: [[11, 12], [23, 24]],
    requiredGroupCount: 2,
    minHeight: 0.16,
    maxHeight: 0.4,
    minWidth: 0.58,
    maxWidth: 0.94,
    guide: { x: 0.03, y: 0.4, width: 0.94, height: 0.26 },
    mobileSetup: "Put the phone low to the floor from your side and keep your body in one straight line.",
  },
} as const;

// Calibration should be achievable quickly; keep it forgiving.
const CALIBRATION_STABLE_FRAMES = 8;
const CALIBRATION_WINDOW_FRAMES = 14;

type CameraWorkflowState = "idle" | "preview" | "calibrating" | "analyzing";
type SessionPurpose = "none" | "calibration" | "analysis";
type WorkoutFinishMode = "keep" | "cancel" | "complete";

const LANDMARK_VISIBILITY_MIN = 0.35;

// MediaPipe pose connections (body only, skip face 0-10)
const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [12, 14],
  [14, 16],
  [11, 13],
  [13, 15],
  [11, 23],
  [12, 24],
  [23, 24],
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
];

type AdaptiveAdjustment = {
  category: string;
  title: string;
  description: string;
  action: string;
};

const FALLBACK_VARIATIONS: Record<string, string> = {
  squat: "Use assisted squats or box squats until depth and knee tracking stabilize.",
  lunge: "Use shorter-range lunges or split squat holds to rebuild balance.",
  deadlift: "Use bodyweight hip hinges or very light Romanian deadlifts.",
  pushup: "Use incline push-ups to keep the body line stable.",
  plank: "Use shorter plank holds with full-body tension.",
};

export function AICamera() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const guideCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const guideDirtyRef = useRef(true);
  const streamRef = useRef<MediaStream | null>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const pendingFrameRef = useRef(false);
  const frameSentAtRef = useRef(0);
  const avgRoundTripMsRef = useRef<number>(250);
  const sessionPurposeRef = useRef<SessionPurpose>("none");
  const suppressDisconnectToastRef = useRef(false);
  const connectionActiveRef = useRef(false);
  const smoothedLandmarksRef = useRef<any[] | null>(null);
  const lastSkeletonDrawAtRef = useRef<number>(0);
  const skeletonFramesRef = useRef<{
    prev: { t: number; lm: any[] } | null;
    next: { t: number; lm: any[] } | null;
  }>({ prev: null, next: null });
  const lastPoseAtRef = useRef<number>(0);
  const skeletonRafRef = useRef<number | null>(null);
  const lastUiFlushAtRef = useRef<number>(0);
  const uiFlushRafRef = useRef<number | null>(null);
  const pendingUiRef = useRef<{
    repCount: number;
    phase: string;
    feedback: string[];
    quality: number;
    facing: string;
    facingFeedback: string;
    bodyPositionFeedback: string;
    adaptive: AdaptiveAdjustment[];
  } | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<string>("squat");
  const [repCount, setRepCount] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<string>("");
  const [formFeedback, setFormFeedback] = useState<string[]>([]);
  const [qualityScore, setQualityScore] = useState<number>(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [bodyPositionFeedback, setBodyPositionFeedback] = useState<string>("");
  // Capture is gated by WS round-trips (pendingFrameRef); keep a sane ceiling to avoid CPU spikes.
  const targetFPS = isMobileDevice() ? 24 : 30;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoAspectRatio, setVideoAspectRatio] = useState(4 / 3);
  const [workflowState, setWorkflowState] = useState<CameraWorkflowState>("idle");
  // Camera layout is auto-detected from video metadata; no manual mode.
  const [calibrationPassed, setCalibrationPassed] = useState(false);
  const [calibrationWindowScore, setCalibrationWindowScore] = useState(0);
  const lastCalibrationUiAtRef = useRef(0);
  const [currentFacing, setCurrentFacing] = useState<string>("unknown");
  const [facingFeedback, setFacingFeedback] = useState<string>("");
  const [adaptiveAdjustments, setAdaptiveAdjustments] = useState<AdaptiveAdjustment[]>([]);
  const [sessionRecommendations, setSessionRecommendations] = useState<string[]>([]);
  const [exerciseRecommendations, setExerciseRecommendations] = useState<Record<string, ExerciseRecommendationResponse>>({});
  const [useAiTarget, setUseAiTarget] = useState(true);
  const [aiTargetReps, setAiTargetReps] = useState<number | null>(null);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const interpolateLandmarks = useCallback((a: any[], b: any[], t: number) => {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || b.length === 0) return a || b;
    const len = Math.max(a.length, b.length);
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      const p = a[i];
      const q = b[i];
      if (!p && !q) {
        out[i] = null;
        continue;
      }
      if (!p) {
        out[i] = q;
        continue;
      }
      if (!q) {
        out[i] = p;
        continue;
      }
      const px = typeof p.x === "number" ? p.x : 0;
      const py = typeof p.y === "number" ? p.y : 0;
      const qx = typeof q.x === "number" ? q.x : px;
      const qy = typeof q.y === "number" ? q.y : py;
      const pv = typeof p.visibility === "number" ? p.visibility : 1;
      const qv = typeof q.visibility === "number" ? q.visibility : pv;
      out[i] = {
        ...q,
        x: lerp(px, qx, t),
        y: lerp(py, qy, t),
        visibility: lerp(pv, qv, t),
      };
    }
    return out;
  }, []);

  const drawGuide = useCallback(() => {
    const canvas = guideCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = guideCtxRef.current ?? canvas.getContext("2d");
    if (!ctx) return;
    guideCtxRef.current = ctx;

    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    if (w <= 0 || h <= 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const profile = EXERCISE_FRAMING[selectedExercise as keyof typeof EXERCISE_FRAMING] ?? EXERCISE_FRAMING.squat;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#00FFFF";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 5]);
    ctx.strokeRect(
      canvas.width * profile.guide.x,
      canvas.height * profile.guide.y,
      canvas.width * profile.guide.width,
      canvas.height * profile.guide.height,
    );
    ctx.setLineDash([]);
  }, [selectedExercise]);

  const syncOverlayCanvasToVideo = useCallback(() => {
    const video = videoRef.current;
    const overlay = overlayCanvasRef.current;
    const guide = guideCanvasRef.current;
    if (!video || !overlay || !guide) return;
    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    if (w <= 0 || h <= 0) return;
    let resized = false;
    if (overlay.width !== w) {
      overlay.width = w;
      resized = true;
    }
    if (overlay.height !== h) {
      overlay.height = h;
      resized = true;
    }
    if (guide.width !== w) {
      guide.width = w;
      resized = true;
    }
    if (guide.height !== h) {
      guide.height = h;
      resized = true;
    }
    if (resized) guideDirtyRef.current = true;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onLoadedMetadata = () => syncOverlayCanvasToVideo();
    video.addEventListener("loadedmetadata", onLoadedMetadata);
    return () => video.removeEventListener("loadedmetadata", onLoadedMetadata);
  }, [syncOverlayCanvasToVideo]);

  useEffect(() => {
    guideDirtyRef.current = true;
    drawGuide();
  }, [drawGuide]);

  const smoothLandmarks = useCallback((landmarks: any[]) => {
    if (!Array.isArray(landmarks) || landmarks.length === 0) return landmarks;

    const previous = smoothedLandmarksRef.current;
    if (!previous || previous.length !== landmarks.length) {
      const initial = landmarks.map((lm) => (lm ? { ...lm } : lm));
      smoothedLandmarksRef.current = initial;
      return initial;
    }

    // Exponential smoothing with adaptive alpha based on average movement.
    let movementSum = 0;
    let movementCount = 0;
    for (let i = 11; i < landmarks.length; i++) {
      const cur = landmarks[i];
      const prev = previous[i];
      if (!cur || !prev) continue;
      const v = typeof cur.visibility === "number" ? cur.visibility : 1;
      if (v < LANDMARK_VISIBILITY_MIN) continue;
      movementSum += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
      movementCount += 1;
    }
    const avgMovement = movementCount > 0 ? movementSum / movementCount : 0;
    const alpha = avgMovement < 0.01 ? 0.12 : avgMovement < 0.03 ? 0.18 : 0.28;

    const next = previous.slice();
    for (let i = 0; i < landmarks.length; i++) {
      const cur = landmarks[i];
      const prev = previous[i];
      if (!cur) {
        next[i] = cur;
        continue;
      }
      if (!prev) {
        next[i] = { ...cur };
        continue;
      }

      const visibility = typeof cur.visibility === "number" ? cur.visibility : 1;
      // If a point is not reliably detected, keep the last stable value to prevent flicker.
      if (visibility < LANDMARK_VISIBILITY_MIN) {
        next[i] = { ...prev, visibility };
        continue;
      }

      next[i] = {
        ...cur,
        x: prev.x + (cur.x - prev.x) * alpha,
        y: prev.y + (cur.y - prev.y) * alpha,
        z:
          typeof cur.z === "number" && typeof prev.z === "number"
            ? prev.z + (cur.z - prev.z) * alpha
            : cur.z,
        visibility,
      };
    }

    smoothedLandmarksRef.current = next;
    return next;
  }, []);

  // Workout Session Mode
  const [workoutSession, setWorkoutSession] = useState<SessionResponse | null>(null);
  const [workoutPlan, setWorkoutPlan] = useState<WorkoutPlanResponse | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [currentSetNumber, setCurrentSetNumber] = useState(1);
  const [completedSets, setCompletedSets] = useState<Set<string>>(new Set());
  const framingProfile =
    EXERCISE_FRAMING[selectedExercise as keyof typeof EXERCISE_FRAMING] ?? EXERCISE_FRAMING.squat;
  const isCalibrating = workflowState === "calibrating";
  const isAnalyzing = workflowState === "analyzing";
  const autoCalibrationRequestedRef = useRef(false);
  const autoStartedAnalysisRef = useRef(false);

  const parseRepMultiplierFromAdjustments = (adjustments: any[]): number | null => {
    for (const adj of adjustments) {
      const category = String(adj?.category ?? "").toLowerCase();
      if (category !== "load") continue;
      const action = String(adj?.action ?? "").toLowerCase();
      const m = action.match(/(\d+)\s*%/);
      if (!m) continue;
      const pct = Number(m[1]);
      if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) continue;
      if (action.includes("reduce")) return 1 - pct / 100;
      if (action.includes("increase")) return 1 + pct / 100;
    }
    return null;
  };

  const { isConnected, lastMessage, connect, disconnect, sendFrame, endSession } =
    useWebSocket({
      sessionId: sessionId || undefined,
      onConnect: () => {
        connectionActiveRef.current = true;
        const purpose = sessionPurposeRef.current;
        if (purpose === "calibration") {
          toast.success("Calibration started");
        } else if (purpose === "analysis") {
          toast.success("Connected to AI service");
        }
        startFrameCapture();
      },
      onDisconnect: () => {
        connectionActiveRef.current = false;
        // Clear stale overlay skeleton so the camera preview doesn't look "red" after disconnect.
        if (overlayCanvasRef.current) {
          const ctx = overlayCanvasRef.current.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
          }
        }
        if (!suppressDisconnectToastRef.current && sessionPurposeRef.current === "analysis") {
          toast.info("Disconnected from AI service");
        }
        suppressDisconnectToastRef.current = false;
      },
      onError: (error) => toast.error(`Connection error`),
    });

  useEffect(() => {
    const loadRecommendations = async () => {
      try {
        const list = await exerciseAnalysesApi.listRecommendations();
        const map: Record<string, ExerciseRecommendationResponse> = {};
        for (const item of list) {
          map[String(item.exerciseType).toLowerCase()] = item;
        }
        setExerciseRecommendations(map);
      } catch (error) {
        console.error("Failed to load exercise recommendations:", error);
      }
    };
    void loadRecommendations();
  }, []);

  // Load workout session from URL params
  useEffect(() => {
    const loadWorkoutSession = async () => {
      const workoutSessionId = searchParams?.get('sessionId');
      const workoutId = searchParams?.get('workoutId');

      if (workoutSessionId && workoutId) {
        try {
          // Load workout plan
          const plan = await workoutsApi.getById(workoutId);
          setWorkoutPlan(plan);

          // Load session (to get current progress)
          const session = await sessionsApi.getSession(workoutSessionId);
          setWorkoutSession(session);

          // Set first exercise as selected
          if (plan.exercises.length > 0) {
            const firstExercise = plan.exercises[0].exerciseType.toLowerCase();
            setSelectedExercise(firstExercise);
          }

          toast.success(`Loaded: ${plan.name}`);
        } catch (error) {
          console.error('Failed to load workout session:', error);
          toast.error('Failed to load workout session');
        }
      }
    };

    loadWorkoutSession();
  }, [searchParams]);

  // Auto-connect when sessionId is set
  useEffect(() => {
    if (sessionId && !isConnected) {
      connect();
    }
  }, [sessionId, isConnected, connect]);

  useEffect(() => {
    if (workflowState === "idle" || isConnected) return;

    setCalibrationPassed(false);
    setCalibrationWindowScore(0);
    setCurrentFacing("unknown");
    setFacingFeedback("");
    setBodyPositionFeedback("");

  }, [selectedExercise, workflowState, isConnected]);

  const isFacingValid = useCallback((facing: string) => {
    if (framingProfile.requiredFacing === "side") {
      return facing === "left" || facing === "right";
    }

    return facing === "front" || facing === "back";
  }, [framingProfile.requiredFacing]);

  const getFacingFeedback = useCallback((facing: string) => {
    if (facing === "unknown") {
      return "Need a clearer body angle";
    }

    if (framingProfile.requiredFacing === "side") {
      if (facing === "left" || facing === "right") {
        return `Side view detected (${facing})`;
      }
      return "Rotate sideways to the camera";
    }

    if (facing === "front" || facing === "back") {
      return `Front-facing view detected (${facing})`;
    }

    return "Face the camera directly";
  }, [framingProfile.requiredFacing]);

  const buildAdaptiveAdjustments = useCallback((
    quality: number,
    feedback: string[],
    bodyFeedback: string,
  ): AdaptiveAdjustment[] => {
    const suggestions: AdaptiveAdjustment[] = [];
    const currentExercise = workoutPlan?.exercises?.[currentExerciseIndex] ?? null;
    const targetReps = currentExercise?.reps;
    const hasFeedback = (keyword: string) =>
      feedback.some((item) => item.toLowerCase().includes(keyword.toLowerCase()));

    if (bodyFeedback && !bodyFeedback.includes("Perfect") && !bodyFeedback.includes("Good")) {
      suggestions.push({
        category: "camera",
        title: "Adjust the camera setup first",
        description: "The exercise should not progress while key joints are outside the guide frame.",
        action: isMobileDevice()
          ? framingProfile.mobileSetup
          : framingProfile.label,
      });
    }

    if (quality > 0 && quality < 60 && targetReps) {
      const adjustedReps = Math.max(3, Math.round(targetReps * 0.8));
      suggestions.push({
        category: "load",
        title: "Temporarily reduce the workload",
        description: "Your current form quality suggests the exercise is too demanding at the present pace.",
        action: `Reduce the next set from ${targetReps} to about ${adjustedReps} reps and slow the tempo.`,
      });
    }

    if (hasFeedback("knee") || hasFeedback("depth")) {
      suggestions.push({
        category: "variation",
        title: "Switch to a more stable lower-body variation",
        description: "A simpler pattern will let you fix alignment before you return to the full version.",
        action: FALLBACK_VARIATIONS[selectedExercise] ?? "Use an easier variation and rebuild control first.",
      });
    }

    if (hasFeedback("back") || hasFeedback("lean")) {
      suggestions.push({
        category: "tempo",
        title: "Slow the movement down",
        description: "Your trunk position is breaking down under speed or fatigue.",
        action: "Use a 3-second lowering phase and pause briefly in the hardest position.",
      });
    }

    if (hasFeedback("hip") || hasFeedback("core")) {
      suggestions.push({
        category: "technique",
        title: "Regress to a more controllable version",
        description: "Core stability needs to improve before pushing intensity higher.",
        action: FALLBACK_VARIATIONS[selectedExercise] ?? "Use an easier version and shorten the set.",
      });
    }

    if (suggestions.length === 0 && quality >= 80) {
      suggestions.push({
        category: "load",
        title: "Keep the current exercise progression",
        description: "Form quality is stable enough to repeat the same setup.",
        action: "Maintain the same exercise and only increase reps slightly if the next set looks equally clean.",
      });
    }

    return suggestions.slice(0, 4);
  }, [framingProfile.mobileSetup, currentExerciseIndex, selectedExercise, workoutPlan]);

  // Analyze body position and give feedback
  const analyzeBodyPosition = useCallback((landmarks: any[]) => {
    if (!landmarks || landmarks.length < 33) return "";

    const profile = EXERCISE_FRAMING[selectedExercise as keyof typeof EXERCISE_FRAMING] ?? EXERCISE_FRAMING.squat;
    const requiredIdxs: number[] = (profile as any).requiredLandmarks ?? [11, 12, 23, 24, 25, 26];
    const requiredGroups: number[][] | undefined = (profile as any).requiredLandmarkGroups;
    const requiredGroupCount: number | undefined = (profile as any).requiredGroupCount;

    // Be more permissive during calibration; strict thresholds make it impossible
    // to pass when the user is far from the camera or lighting is uneven.
    // Calibration should be forgiving; MediaPipe visibility can dip in low light / motion blur.
    // During calibration we accept lower landmark visibility so users can pass framing
    // even when MediaPipe confidence dips (distance, lighting, motion blur).
    const visibilityThreshold = isCalibrating ? 0.1 : 0.35;
    const requiredPoints = requiredIdxs.map((idx) => landmarks[idx]).filter(Boolean);
    const visibleRequired = requiredPoints.filter((p: any) => p.visibility > visibilityThreshold);

    // Calibration should not require both left+right joints to be visible in a strict side view.
    // Instead, require at least one landmark per joint group (e.g., shoulder OR shoulder).
    if (requiredGroups && requiredGroups.length > 0 && requiredGroupCount) {
      const visibleGroupCount = requiredGroups.reduce((count, group) => {
        const groupVisible = group.some((idx) => {
          const lm = landmarks[idx];
          return lm && lm.visibility > visibilityThreshold;
        });
        return count + (groupVisible ? 1 : 0);
      }, 0);

      // Let calibration pass even if one joint-group is briefly occluded (common in side view),
      // but keep analysis stricter so feedback remains reliable.
      const minGroupsNeeded =
        isCalibrating && requiredGroupCount >= 3 ? requiredGroupCount - 1 : requiredGroupCount;

      if (visibleGroupCount < minGroupsNeeded) {
        return "⚠️ Adjust camera - Keep shoulders, hips, and knees visible in the frame";
      }
    } else {
      const requiredMinVisible = Math.max(2, Math.ceil(requiredIdxs.length * 0.6));
      if (visibleRequired.length < requiredMinVisible) {
        return "⚠️ Adjust camera - Keep the highlighted joints inside the cyan box";
      }
    }

    const bodyLandmarks = landmarks
      .slice(11)
      .filter((point) => point && point.visibility > visibilityThreshold);

    // For calibration, allow fewer points as long as the required groups are satisfied.
    const minBodyPoints = isCalibrating ? 4 : 6;
    if (bodyLandmarks.length < minBodyPoints) {
      return "⚠️ Adjust camera - Need a clearer body view";
    }

    // Use only required points for sizing, so we never demand a full-body frame.
    const sizingPoints = visibleRequired.length > 0 ? visibleRequired : bodyLandmarks;
    const xs = sizingPoints.map((point: any) => point.x);
    const ys = sizingPoints.map((point: any) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const bodyWidthRatio = maxX - minX;
    const bodyHeightRatio = maxY - minY;

    const leftMargin = profile.guide.x;
    const rightMargin = profile.guide.x + profile.guide.width;
    const marginBuffer = isCalibrating ? 0.03 : 0.0;

    if (minX < leftMargin - marginBuffer || maxX > rightMargin + marginBuffer) {
      return "↔️ Adjust camera - Move so the highlighted joints stay inside the cyan box";
    }

    // During calibration, allow a wider range so users can "get started" quickly.
    // Analysis stays stricter to keep feedback reliable.
    const minHeight = isCalibrating ? profile.minHeight * 0.85 : profile.minHeight;
    const maxHeight = isCalibrating ? Math.min(0.98, profile.maxHeight * 1.05) : profile.maxHeight;
    const minWidth = isCalibrating ? profile.minWidth * 0.85 : profile.minWidth;
    const maxWidth = isCalibrating ? Math.min(0.98, profile.maxWidth * 1.05) : profile.maxWidth;

    if (bodyHeightRatio > maxHeight || bodyWidthRatio > maxWidth) {
      return "⬅️ Step back - Too close";
    }

    if (bodyHeightRatio < minHeight || bodyWidthRatio < minWidth) {
      return "➡️ Step closer - Too far";
    }

    if (
      bodyHeightRatio >= minHeight + 0.05 &&
      bodyHeightRatio <= maxHeight - 0.08 &&
      bodyWidthRatio >= minWidth + 0.03 &&
      bodyWidthRatio <= maxWidth - 0.05
    ) {
      return "✅ Perfect position!";
    }

    return "👍 Good position";
  }, [isCalibrating, selectedExercise]);

  // Draw skeleton on overlay canvas
  const drawSkeleton = useCallback((landmarks: any[]) => {
    const canvas = overlayCanvasRef.current;
    const guideCanvas = guideCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !guideCanvas || !video || !landmarks || landmarks.length === 0) return;

    const ctx = overlayCtxRef.current ?? canvas.getContext("2d");
    if (!ctx) return;
    overlayCtxRef.current = ctx;

    // Match canvas size to video only when needed (resizing every frame is expensive).
    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    if (w <= 0 || h <= 0) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      if (guideCanvas.width !== w) guideCanvas.width = w;
      if (guideCanvas.height !== h) guideCanvas.height = h;
      guideDirtyRef.current = true;
    }

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw connections (green lines)
    ctx.strokeStyle = "#00FF00";
    ctx.lineWidth = isMobileDevice() ? 2 : 3;
    ctx.beginPath();
    for (const [i, j] of POSE_CONNECTIONS) {
      const lm1 = landmarks[i];
      const lm2 = landmarks[j];
      if (lm1 && lm2 && lm1.visibility > LANDMARK_VISIBILITY_MIN && lm2.visibility > LANDMARK_VISIBILITY_MIN) {
        ctx.moveTo(lm1.x * canvas.width, lm1.y * canvas.height);
        ctx.lineTo(lm2.x * canvas.width, lm2.y * canvas.height);
      }
    }
    ctx.stroke();

    // Draw landmarks (red dots) - BODY ONLY (skip face 0-10)
    ctx.fillStyle = "#FF0000";
    ctx.beginPath();
    const radius = isMobileDevice() ? 4 : 5;
    for (let i = 11; i < landmarks.length; i++) {
      const lm = landmarks[i];
      if (lm && lm.visibility > LANDMARK_VISIBILITY_MIN) {
        ctx.moveTo(lm.x * canvas.width + radius, lm.y * canvas.height);
        ctx.arc(lm.x * canvas.width, lm.y * canvas.height, radius, 0, 2 * Math.PI);
      }
    }
    ctx.fill();

    if (guideDirtyRef.current) {
      guideDirtyRef.current = false;
      drawGuide();
    }
  }, [drawGuide, selectedExercise]);

  useEffect(() => {
    // Drive skeleton rendering from a continuous animation loop, so it stays smooth
    // even if WS messages arrive at a lower FPS.
    if (!isStreaming) return;

    const targetFps = 60;
    const minInterval = 1000 / targetFps;
    // Small delay lets us interpolate between frames for smoother motion even
    // when WS delivers pose at a lower/uneven FPS.
    const renderDelayMs = isMobileDevice() ? 90 : 80;

    const tick = () => {
      skeletonRafRef.current = requestAnimationFrame(tick);
      const frames = skeletonFramesRef.current;
      const prev = frames.prev;
      const next = frames.next;
      if (!prev && !next) return;

      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now - lastSkeletonDrawAtRef.current < minInterval) return;
      lastSkeletonDrawAtRef.current = now;

      const targetTime = now - renderDelayMs;
      if (!prev || !next) {
        drawSkeleton((next || prev)!.lm);
        return;
      }

      // If we've moved past `next`, keep drawing `next` until a newer frame arrives.
      const denom = next.t - prev.t;
      const alpha = denom > 0 ? Math.max(0, Math.min(1, (targetTime - prev.t) / denom)) : 1;
      const interpolated = interpolateLandmarks(prev.lm, next.lm, alpha);
      drawSkeleton(interpolated);
    };

    skeletonRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (skeletonRafRef.current != null) {
        cancelAnimationFrame(skeletonRafRef.current);
        skeletonRafRef.current = null;
      }
    };
  }, [drawSkeleton, interpolateLandmarks, isStreaming]);

  // Get current exercise from workout plan
  const getCurrentExercise = useCallback((): WorkoutExerciseDto | null => {
    if (!workoutPlan || !workoutPlan.exercises) return null;
    return workoutPlan.exercises[currentExerciseIndex] || null;
  }, [workoutPlan, currentExerciseIndex]);

  const getTargetReps = useCallback((): number => {
    const currentExercise = getCurrentExercise();
    if (!currentExercise) return 0;
    if (useAiTarget && aiTargetReps != null) return aiTargetReps;
    return currentExercise.reps;
  }, [aiTargetReps, getCurrentExercise, useAiTarget]);

  useEffect(() => {
    const currentExercise = getCurrentExercise();
    if (!currentExercise) {
      setAiTargetReps(null);
      return;
    }

    const rec = exerciseRecommendations[String(currentExercise.exerciseType).toLowerCase()];
    const adjustments = Array.isArray((rec as any)?.adjustments) ? (rec as any).adjustments : [];
    const multiplier = parseRepMultiplierFromAdjustments(adjustments);
    if (multiplier == null) {
      setAiTargetReps(null);
      return;
    }

    const suggested = Math.max(1, Math.round(currentExercise.reps * multiplier));
    setAiTargetReps(suggested);
    setUseAiTarget(true);
  }, [exerciseRecommendations, getCurrentExercise]);

  const startCamera = useCallback(async () => {
    try {
      // Ensure any previous stream is released before requesting a new one
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      const preferredConstraints: MediaStreamConstraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: { ideal: "user" },
        },
        audio: false,
      };

      const fallbackConstraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: "user" },
        },
        audio: false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
      } catch (err: any) {
        const name = String(err?.name ?? "");
        // On some devices/browsers (esp. iOS), tighter constraints can fail with
        // NotReadableError / OverconstrainedError / generic DOMException.
        if (
          name === "OverconstrainedError" ||
          name === "NotReadableError" ||
          name === "NotFoundError" ||
          name === "DOMException"
        ) {
          stream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
        } else {
          throw err;
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
        setWorkflowState("preview");
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      const name = String((error as any)?.name ?? "");
      if (name === "NotAllowedError" || name === "SecurityError") {
        toast.error("Camera permission denied. Please allow camera access.");
      } else if (name === "NotFoundError") {
        toast.error("No camera device found.");
      } else {
        toast.error("Failed to access camera. Close other apps using the camera and retry.");
      }
    }
  }, []);

  const stopFrameCapture = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    pendingFrameRef.current = false;
    frameSentAtRef.current = 0;
  }, []);

  const stopCamera = useCallback(() => {
    stopFrameCapture();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const overlayCtx = overlayCanvasRef.current.getContext("2d");
      overlayCtx?.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    smoothedLandmarksRef.current = null;
    lastSkeletonDrawAtRef.current = 0;
    setIsStreaming(false);
    setWorkflowState("idle");
  }, [stopFrameCapture]);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Downscale the frame before encoding to reduce CPU/network.
    // This improves latency and helps calibration stay responsive.
    const sourceW = video.videoWidth || 0;
    const sourceH = video.videoHeight || 0;
    if (sourceW <= 0 || sourceH <= 0) return;

    const maxW = 640;
    const scale = Math.min(1, maxW / sourceW);
    const targetW = Math.max(1, Math.round(sourceW * scale));
    const targetH = Math.max(1, Math.round(sourceH * scale));

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.drawImage(video, 0, 0, targetW, targetH);

    // Convert to base64
    const jpegQuality = sessionPurposeRef.current === "calibration" ? 0.55 : 0.6;
    const frameData = canvas.toDataURL("image/jpeg", jpegQuality).split(",")[1];
    const timestamp = Date.now();

    // Send frame to WebSocket
    return sendFrame(frameData, timestamp);
  }, [sendFrame]);

  const startFrameCapture = useCallback(() => {
    if (animationFrameRef.current) return;

    const baseInterval = 1000 / targetFPS;

    const tick = (now: number) => {
      if (!connectionActiveRef.current) {
        animationFrameRef.current = null;
        return;
      }

      if (pendingFrameRef.current && now - frameSentAtRef.current > 2000) {
        pendingFrameRef.current = false;
      }

      // Adapt interval to server round-trip time to avoid UI jank on slow devices.
      const adaptiveInterval = Math.max(baseInterval, avgRoundTripMsRef.current * 0.9);
      if (!pendingFrameRef.current && now - frameSentAtRef.current >= adaptiveInterval) {
        const frameWasSent = captureFrame();
        if (frameWasSent) {
          pendingFrameRef.current = true;
          frameSentAtRef.current = now;
        }
      }

      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  }, [captureFrame, targetFPS]);

  const resetAnalysisMetrics = useCallback(() => {
    setRepCount(0);
    setFormFeedback([]);
    setCurrentPhase("");
    setQualityScore(0);
  }, []);

  const teardownSession = useCallback(async (
    options?: {
      keepCamera?: boolean;
      keepCalibration?: boolean;
      keepWorkflow?: boolean;
      clearWorkoutSession?: boolean;
      sendEndSession?: boolean;
      workoutFinishMode?: WorkoutFinishMode;
    }
  ) => {
    const {
      keepCamera = false,
      keepCalibration = false,
      keepWorkflow = false,
      clearWorkoutSession = false,
      sendEndSession = true,
      workoutFinishMode = "keep",
    } = options ?? {};

    try {
      if (workoutSession && workoutFinishMode !== "keep" && workoutSession.status === "in_progress") {
        if (workoutFinishMode === "complete") {
          await sessionsApi.completeSession(workoutSession.id);
        } else if (workoutFinishMode === "cancel") {
          await sessionsApi.cancelSession(workoutSession.id);
        }
      }

      stopFrameCapture();
      suppressDisconnectToastRef.current = !sendEndSession;

      if (isConnected && sendEndSession) {
        endSession();
      }

      connectionActiveRef.current = false;
      disconnect();
      setSessionId(null);
      sessionPurposeRef.current = "none";
      autoCalibrationRequestedRef.current = false;
      autoStartedAnalysisRef.current = false;
      resetAnalysisMetrics();

      if (!keepCalibration) {
        setCalibrationPassed(false);
        setCalibrationWindowScore(0);
        setCurrentFacing("unknown");
        setFacingFeedback("");
        setBodyPositionFeedback("");
        setAdaptiveAdjustments([]);
        setSessionRecommendations([]);
      }

      if (clearWorkoutSession) {
        setWorkoutSession(null);
      }

      if (!keepWorkflow) {
        setWorkflowState(keepCamera ? "preview" : "idle");
      }

      if (!keepCamera) {
        stopCamera();
      }
    } catch (error) {
      console.error("Error stopping session:", error);
    }
  }, [disconnect, endSession, isConnected, resetAnalysisMetrics, stopCamera, stopFrameCapture, workoutSession]);

  const createAiSession = useCallback(async (purpose: SessionPurpose) => {
    sessionPurposeRef.current = purpose;
    const sessionInfo = await aiServiceApi.createSession({
      exercise_type: selectedExercise,
    });
    setSessionId(sessionInfo.session_id);
    return sessionInfo;
  }, [selectedExercise]);

  const handleOpenCamera = async () => {
    if (isStreaming) return;
    await startCamera();
    setCalibrationPassed(false);
    setCalibrationWindowScore(0);
    setCurrentFacing("unknown");
    setFacingFeedback("");
    setBodyPositionFeedback("");
    setAdaptiveAdjustments([]);
    setSessionRecommendations([]);

    // Auto-calibration: start an AI session immediately after the camera opens.
    if (!autoCalibrationRequestedRef.current) {
      autoCalibrationRequestedRef.current = true;
      autoStartedAnalysisRef.current = false;
      resetAnalysisMetrics();
      setWorkflowState("calibrating");
      try {
        await createAiSession("calibration");
      } catch (error) {
        autoCalibrationRequestedRef.current = false;
        console.error("Failed to start auto calibration:", error);
        toast.error("Failed to start calibration");
        await teardownSession({ keepCamera: false });
      }
    }
  };

  const handleStop = useCallback(async (
    options?: {
      workoutFinishMode?: WorkoutFinishMode;
    }
  ) => {
    await teardownSession({
      keepCamera: false,
      keepCalibration: false,
      clearWorkoutSession: true,
      sendEndSession: isAnalyzing,
      workoutFinishMode: options?.workoutFinishMode ?? (workoutSession ? "cancel" : "keep"),
    });
  }, [isAnalyzing, teardownSession, workoutSession]);

  // Complete current set and move to next
  const completeCurrentSet = useCallback(async () => {
    const currentExercise = getCurrentExercise();
    if (!currentExercise || !workoutSession) return;

    try {
      // Save set completion to backend
      await sessionsApi.completeSet(workoutSession.id, {
        exerciseId: currentExercise.id,
        setNumber: currentSetNumber,
        reps: repCount,
        quality: qualityScore,
      });

      const setKey = `${currentExercise.id}-${currentSetNumber}`;
      setCompletedSets((prev) => new Set([...prev, setKey]));

      toast.success(`Set ${currentSetNumber} completed! ${repCount} reps @ ${qualityScore}% quality`);

      // Move to next set or exercise
      if (currentSetNumber < currentExercise.sets) {
        // Next set of same exercise
        setCurrentSetNumber((prev) => prev + 1);
        setRepCount(0);
        setQualityScore(0);
      } else {
        // Move to next exercise
        if (currentExerciseIndex < workoutPlan!.exercises.length - 1) {
          setCurrentExerciseIndex((prev) => prev + 1);
          setCurrentSetNumber(1);
          setRepCount(0);
          setQualityScore(0);

          const nextExercise = workoutPlan!.exercises[currentExerciseIndex + 1];
          setSelectedExercise(nextExercise.exerciseType.toLowerCase());

          toast.info(`Next exercise: ${nextExercise.exerciseType}`);
        } else {
          // Workout complete!
          toast.success("🎉 Workout Complete! Great job!");
          await handleStop({ workoutFinishMode: "complete" });
          router.push("/workouts");
        }
      }
    } catch (error) {
      console.error("Failed to complete set:", error);
      toast.error("Failed to save set");
    }
  }, [
    currentExerciseIndex,
    currentSetNumber,
    getCurrentExercise,
    handleStop,
    qualityScore,
    repCount,
    router,
    workoutPlan,
    workoutSession,
  ]);

  // Process messages from WebSocket
  useEffect(() => {
    if (!lastMessage) return;

    pendingFrameRef.current = false;

    if (lastMessage.type === "analysis") {
      const analysis = lastMessage.frame_analysis;
      const newRepCount = analysis.rep_count ?? 0;
      const resolvedPhase =
        analysis.current_phase ??
        analysis.phase?.current ??
        "";
      const resolvedFeedback =
        analysis.form_feedback ??
        analysis.errors?.map((error: { message: string }) => error.message) ??
        [];
      const resolvedQuality =
        typeof analysis.quality_score === "number"
          ? Math.round(analysis.quality_score)
          : 0;
      const resolvedFacing = analysis.facing ?? "unknown";

      const facingFeedbackText = getFacingFeedback(resolvedFacing);

      if (analysis.landmarks) {
        const smoothed = smoothLandmarks(analysis.landmarks);
        lastPoseAtRef.current = Date.now();
        const t = typeof performance !== "undefined" ? performance.now() : Date.now();
        const frames = skeletonFramesRef.current;
        if (!frames.next) {
          frames.prev = { t, lm: smoothed };
          frames.next = { t, lm: smoothed };
        } else {
          frames.prev = frames.next;
          frames.next = { t, lm: smoothed };
        }

      const positionFeedback = analyzeBodyPosition(smoothed);
      const adaptive = buildAdaptiveAdjustments(resolvedQuality, resolvedFeedback, positionFeedback);

        // Throttle heavy React state updates (and re-renders) to keep camera preview smooth.
        pendingUiRef.current = {
          repCount: newRepCount,
          phase: resolvedPhase,
          feedback: resolvedFeedback,
          quality: resolvedQuality,
          facing: resolvedFacing,
          facingFeedback: facingFeedbackText,
          bodyPositionFeedback: positionFeedback,
          adaptive,
        };

        const bodyReady =
          positionFeedback === "✅ Perfect position!" || positionFeedback === "👍 Good position";

        if (sessionPurposeRef.current === "calibration") {
          // Update lightweight UI during calibration so the user can see *why* it isn't passing.
          const now = typeof performance !== "undefined" ? performance.now() : Date.now();
          if (now - lastCalibrationUiAtRef.current > 150) {
            lastCalibrationUiAtRef.current = now;
            setBodyPositionFeedback(positionFeedback);
            setCurrentFacing(resolvedFacing);
            setFacingFeedback(facingFeedbackText);
          }

          setCalibrationWindowScore((previous) => {
            // Keep a rolling score so a single bad frame doesn't reset everything.
            // During calibration we also avoid hard penalties for brief facing/keypoint uncertainty,
            // otherwise the score "twitches" and feels like it's stuck.
            // For squat-style side setups, facing can be unstable while the user positions themselves.
            // Calibration should focus on framing only, so we ignore facing for scoring.
            const delta = bodyReady ? 1 : -1;
            const next = Math.max(
              0,
              Math.min(
                CALIBRATION_WINDOW_FRAMES,
                previous + delta,
              ),
            );

            if (next >= CALIBRATION_STABLE_FRAMES && !calibrationPassed) {
              setCalibrationPassed(true);
              setWorkflowState("analyzing");
              sessionPurposeRef.current = "analysis";
              autoStartedAnalysisRef.current = true;
              resetAnalysisMetrics();
              toast.success("Calibration complete. Start moving to begin reps.");
            }

            return next;
          });
        }
      } else if (sessionPurposeRef.current === "calibration") {
        setCalibrationWindowScore((prev) => Math.max(0, prev - 1));
      }

      if (sessionPurposeRef.current === "analysis") {
        const flushUi = () => {
          uiFlushRafRef.current = null;
          const payload = pendingUiRef.current;
          if (!payload) return;
          const now = typeof performance !== "undefined" ? performance.now() : Date.now();
          const uiFps = isMobileDevice() ? 12 : 15;
          const minInterval = 1000 / uiFps;
          if (now - lastUiFlushAtRef.current < minInterval) {
            uiFlushRafRef.current = requestAnimationFrame(flushUi);
            return;
          }
          lastUiFlushAtRef.current = now;

          setRepCount(payload.repCount);
          setCurrentPhase(payload.phase);
          setFormFeedback(payload.feedback);
          setQualityScore(payload.quality);
          setCurrentFacing(payload.facing);
          setFacingFeedback(payload.facingFeedback);
          setBodyPositionFeedback(payload.bodyPositionFeedback);
          setAdaptiveAdjustments(payload.adaptive);
        };

        if (uiFlushRafRef.current == null && typeof window !== "undefined") {
          uiFlushRafRef.current = requestAnimationFrame(flushUi);
        }

        const currentExercise = getCurrentExercise();
        const targetReps = getTargetReps();
        if (workoutSession && currentExercise && targetReps > 0 && newRepCount >= targetReps) {
          const setKey = `${currentExercise.id}-${currentSetNumber}`;
          if (!completedSets.has(setKey)) {
            completeCurrentSet();
          }
        }

      }
    } else if (lastMessage.type === "session_end") {
      setSessionRecommendations(lastMessage.summary.recommendations ?? []);
      setAdaptiveAdjustments(lastMessage.summary.adjustments ?? []);
      if (workoutSession && sessionPurposeRef.current === "analysis") {
        try {
          const avgQuality = Math.round(
            lastMessage.summary.average_quality ??
              lastMessage.summary.average_quality_score ??
              0,
          );
          void exerciseAnalysesApi
            .submitForSession(workoutSession.id, {
              exerciseType: selectedExercise,
              totalReps: lastMessage.summary.total_reps ?? 0,
              averageQuality: Number.isFinite(avgQuality) ? avgQuality : null,
              durationSeconds: lastMessage.summary.duration_seconds ?? null,
              analysisData: lastMessage.summary,
            })
            .catch((error) => {
              console.error("Failed to save exercise analysis:", error);
            });
        } catch (error) {
          console.error("Failed to save exercise analysis:", error);
        }
      }
      toast.success(
        `Session complete! Total reps: ${lastMessage.summary.total_reps}, Avg quality: ${Math.round(lastMessage.summary.average_quality ?? lastMessage.summary.average_quality_score ?? 0)}%`
      );
      void teardownSession({
        keepCamera: false,
        keepCalibration: false,
        clearWorkoutSession: true,
      });
    } else if (lastMessage.type === "error") {
      if (sessionPurposeRef.current === "calibration" && lastMessage.code === "POSE_NOT_DETECTED") {
        // Ignore transient "not detected" errors if we recently received landmarks,
        // otherwise calibration score gets reset even though the pose is visible.
        const lastPoseAt = lastPoseAtRef.current;
        // Mobile cameras / WS jitter can cause brief detector dropouts; be forgiving.
        if (lastPoseAt > 0 && Date.now() - lastPoseAt < 8000) {
          return;
        }
        // Don't override framing guidance with detector errors; keep UI stable.
        setCalibrationWindowScore((prev) => Math.max(0, prev - 1));
      } else {
        toast.error(`${lastMessage.code}: ${lastMessage.message}`);
      }
    }
    // Update a rough client-side RTT estimate (WS send -> response).
    // Used to adapt capture interval and keep UI responsive on long sessions.
    if (pendingFrameRef.current) {
      const now = Date.now();
      const sentAt = frameSentAtRef.current;
      if (sentAt > 0 && now >= sentAt) {
        const rtt = now - sentAt;
        const prev = avgRoundTripMsRef.current;
        avgRoundTripMsRef.current = prev * 0.85 + rtt * 0.15;
      }
    }
  }, [
    lastMessage,
    analyzeBodyPosition,
    buildAdaptiveAdjustments,
    completeCurrentSet,
    completedSets,
    currentSetNumber,
    drawSkeleton,
    getCurrentExercise,
    getFacingFeedback,
    getTargetReps,
    isFacingValid,
    smoothLandmarks,
    teardownSession,
    workoutSession,
  ]);

  // Fullscreen toggle
  const toggleFullscreen = async () => {
    if (!videoContainerRef.current) return;

    try {
      if (!document.fullscreenElement) {
        await videoContainerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
      toast.error("Failed to toggle fullscreen");
    }
  };

  // Track fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (uiFlushRafRef.current != null) {
        cancelAnimationFrame(uiFlushRafRef.current);
        uiFlushRafRef.current = null;
      }
      skeletonFramesRef.current.prev = null;
      skeletonFramesRef.current.next = null;
      stopFrameCapture();
      stopCamera();
      disconnect();
    };
  }, [disconnect, stopCamera, stopFrameCapture]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">AI Camera</h1>
        <p className="mt-2 text-sm text-slate-600 md:text-base">
          Real-time form analysis with auto-calibration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camera Feed */}
        <Card className="lg:col-span-2 border-0 bg-white/70 shadow-xl backdrop-blur">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Camera Feed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              ref={videoContainerRef}
              className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-sm"
              style={{ aspectRatio: isStreaming ? videoAspectRatio : 4 / 3 }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(event) => {
                  const { videoWidth, videoHeight } = event.currentTarget;
                  if (videoWidth > 0 && videoHeight > 0) {
                    setVideoAspectRatio(videoWidth / videoHeight);
                  }
                }}
                className="w-full h-full object-contain"
                style={{ transform: 'scaleX(-1)' }}
              />
              <canvas
                ref={canvasRef}
                className="hidden"
              />
              {/* Static guide overlay */}
              <canvas
                ref={guideCanvasRef}
                className="absolute top-0 left-0 w-full h-full object-contain pointer-events-none"
                style={{ transform: "scaleX(-1)" }}
              />
              {/* Overlay canvas for skeleton */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute top-0 left-0 w-full h-full object-contain pointer-events-none"
                style={{ transform: 'scaleX(-1)' }}
              />

              {!isStreaming && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center text-white">
                    <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p>Camera not active</p>
                  </div>
                </div>
              )}

              {/* Fullscreen Button */}
              <button
                onClick={toggleFullscreen}
                className="absolute top-4 left-4 rounded-lg bg-black/50 p-2 text-white transition-colors hover:bg-black/70"
                title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize className="h-5 w-5" />
                ) : (
                  <Maximize className="h-5 w-5" />
                )}
              </button>

              {/* Body Position Feedback Overlay */}
              {isStreaming && bodyPositionFeedback && (
                <div className={`absolute top-4 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded-lg font-semibold shadow ${
                  bodyPositionFeedback.includes('Perfect') || bodyPositionFeedback.includes('Good')
                    ? 'bg-green-500/90 text-white'
                    : 'bg-orange-500/90 text-white'
                }`}>
                  {bodyPositionFeedback}
                </div>
              )}

              {/* Quality Score Overlay */}
              {isConnected && qualityScore > 0 && (
                <div className="absolute top-4 right-4 bg-black/70 px-4 py-2 rounded-lg">
                  <div className="text-white text-sm">
                    Quality: <span className={`font-bold ${qualityScore >= 80 ? 'text-green-400' : qualityScore >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                      {qualityScore}%
                    </span>
                  </div>
                </div>
              )}

              {/* Live feedback overlay (during exercise) */}
              {isConnected && workflowState === "analyzing" && (currentPhase || formFeedback.length > 0) && (
                <div className="absolute bottom-4 left-4 right-4 rounded-xl bg-black/70 px-4 py-3 backdrop-blur">
                  <div className="text-white text-sm space-y-1">
                    {currentPhase && (
                      <div className="font-semibold">
                        Phase: <span className="font-bold">{currentPhase}</span>
                      </div>
                    )}
                    {formFeedback.length > 0 && (
                      <div>
                        {formFeedback[0]}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom-left state pill */}
              <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-900 shadow">
                  {EXERCISE_TYPES.find((t) => t.value === selectedExercise)?.label ?? selectedExercise}
                </span>
                <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-700 shadow">
                  {workflowState === "calibrating" ? "Calibrating" : workflowState === "analyzing" ? "Analyzing" : "Preview"}
                </span>
              </div>

              {/* Position Guide Instruction */}
              {isStreaming && workflowState === "calibrating" && (
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-blue-500/90 px-6 py-3 rounded-lg">
                  <p className="text-white text-sm font-medium text-center">
                    📏 {framingProfile.label}
                  </p>
                </div>
              )}
            </div>

            {/* Camera setup hint (mobile) */}
            {isMobileDevice() && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-600">
                  {framingProfile.mobileSetup}
                </p>
              </div>
            )}

            {/* Calibration Status */}
            {isStreaming && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Calibration</h3>
                  <Badge
                    variant={calibrationPassed ? "default" : "outline"}
                    className={calibrationPassed ? "bg-green-500" : ""}
                  >
                    {workflowState === "calibrating"
                      ? "Running"
                      : calibrationPassed
                      ? "Passed"
                      : "Required"}
                  </Badge>
                </div>
                <div className="grid gap-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Framing</span>
                    <span className={bodyPositionFeedback.includes("Perfect") || bodyPositionFeedback.includes("Good") ? "text-green-700" : "text-amber-700"}>
                      {bodyPositionFeedback || "Waiting for pose"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Angle</span>
                    <span className={isFacingValid(currentFacing) ? "text-green-700" : "text-amber-700"}>
                      {facingFeedback || "Waiting for angle"}
                    </span>
                  </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Stable frames</span>
                  <span className="font-medium text-slate-900">
                      {calibrationWindowScore} / {CALIBRATION_STABLE_FRAMES}
                  </span>
                </div>
              </div>
                <p className="text-xs text-slate-500">
                  The exercise will only start after the framing and camera angle stay correct for a short moment.
                </p>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {!workoutSession && (
                <Select
                  value={selectedExercise}
                  onValueChange={setSelectedExercise}
                  disabled={isStreaming || isConnected}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXERCISE_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {!isStreaming && (
                  <Button
                    onClick={handleOpenCamera}
                    className="gradient-primary text-white w-full sm:col-span-2"
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    Open Camera
                  </Button>
                )}

                {isStreaming && !isConnected && (
                  <div className="sm:col-span-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                    {isCalibrating
                      ? `Calibrating… ${framingProfile.label}`
                      : calibrationPassed
                      ? "Ready. Start moving to begin the exercise."
                      : "Preparing calibration…"}
                  </div>
                )}

                {isStreaming && (
                  <Button onClick={() => void handleStop()} variant="destructive" className="w-full">
                    <StopCircle className="h-4 w-4 mr-2" />
                    {isConnected ? "Stop Session" : "Close Camera"}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats & Feedback */}
        <div className="space-y-6">
          {/* Connection Status */}
          <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
            <CardContent className="pt-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">AI Service</span>
                  <Badge
                    variant={isConnected ? "default" : "secondary"}
                    className={isConnected ? "bg-green-500" : ""}
                  >
                    {isConnected ? "Connected" : "Disconnected"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#64748B]">Workflow</span>
                  <Badge variant="outline">{workflowState}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#64748B]">Exercise</span>
                  <Badge variant="outline">
                    {EXERCISE_TYPES.find((t) => t.value === selectedExercise)?.label ?? selectedExercise}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#64748B]">Detected angle</span>
                  <Badge variant="outline">{currentFacing}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Workout Progress (Guided Mode) */}
          {workoutPlan && workoutSession && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{workoutPlan.name}</CardTitle>
                <CardDescription>
                  Exercise {currentExerciseIndex + 1} of {workoutPlan.exercises.length}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Current Exercise */}
                {getCurrentExercise() && (
                  <div className="p-3 bg-blue-50 rounded-lg border-2 border-blue-200">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-blue-900">
                        {getCurrentExercise()!.exerciseType}
                      </h4>
                      <Badge className="bg-blue-500">Current</Badge>
                    </div>
                    <div className="text-sm text-blue-800">
                      <div className="flex justify-between">
                        <span>Set {currentSetNumber} of {getCurrentExercise()!.sets}</span>
                        <span className="font-semibold">
                          {repCount} / {getTargetReps()} reps
                        </span>
                      </div>
                      {aiTargetReps != null && (
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-blue-700">
                            Planned: {getCurrentExercise()!.reps} • AI: {aiTargetReps}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setUseAiTarget((prev) => !prev)}
                          >
                            {useAiTarget ? "Using AI" : "Use AI"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Exercise List */}
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {workoutPlan.exercises.map((exercise, idx) => {
                    const isCurrent = idx === currentExerciseIndex;
                    const isCompleted = idx < currentExerciseIndex;

                    return (
                      <div
                        key={exercise.id}
                        className={`p-2 rounded-lg text-sm flex items-center justify-between ${
                          isCurrent
                            ? 'bg-blue-100 border border-blue-300'
                            : isCompleted
                            ? 'bg-green-50 border border-green-200'
                            : 'bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isCompleted ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : isCurrent ? (
                            <ChevronRight className="h-4 w-4 text-blue-600" />
                          ) : (
                            <div className="h-4 w-4" />
                          )}
                          <span className={isCompleted ? 'text-green-700' : isCurrent ? 'text-blue-700 font-medium' : 'text-gray-600'}>
                            {exercise.exerciseType}
                          </span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {exercise.sets}×{exercise.reps}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Rep Counter */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Rep Count
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isAnalyzing ? (
                <>
                  <div className="text-6xl font-bold text-center text-[#3B82F6]">
                    {repCount}
                  </div>
                  {currentPhase && (
                    <div className="text-center mt-4">
                      <Badge variant="outline" className="text-base px-4 py-1">
                        {currentPhase}
                      </Badge>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-6">
                  <div className="text-4xl mb-2">🎯</div>
                  <p className="text-sm text-[#64748B]">
                    {calibrationPassed
                      ? "Calibration passed. Start analysis when ready."
                      : "Open the camera and complete calibration first."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Form Feedback */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Form Feedback
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isAnalyzing ? (
                <div className="space-y-3 text-sm">
                  <div className="p-3 bg-slate-50 text-slate-700 rounded-lg border border-slate-200">
                    Framing: {bodyPositionFeedback || "Waiting for pose detection"}
                  </div>
                  <div className="p-3 bg-slate-50 text-slate-700 rounded-lg border border-slate-200">
                    Angle: {facingFeedback || "Waiting for camera angle detection"}
                  </div>
                </div>
              ) : formFeedback.length === 0 ? (
                <div className="text-center py-4">
                  <div className="text-4xl mb-2">✅</div>
                  <p className="text-sm text-[#64748B]">
                    Perfect form!
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {formFeedback.map((issue, index) => (
                    <li
                      key={index}
                      className="text-sm p-3 bg-yellow-50 text-yellow-900 rounded-lg border border-yellow-200"
                    >
                      ⚠️ {issue}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Adaptive Plan */}
          <Card>
            <CardHeader>
              <CardTitle>Adjustment Plan</CardTitle>
              <CardDescription>
                AI-based suggestions for how to adapt the exercise or workload.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {adaptiveAdjustments.length === 0 && sessionRecommendations.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Start analysis to get exercise adaptation suggestions.
                </p>
              ) : (
                <div className="space-y-3">
                  {adaptiveAdjustments.map((adjustment, index) => (
                    <div
                      key={`${adjustment.category}-${index}`}
                      className="rounded-lg border border-blue-200 bg-blue-50 p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-sm font-semibold text-blue-950">{adjustment.title}</h4>
                        <Badge variant="outline" className="bg-white/80">
                          {adjustment.category}
                        </Badge>
                      </div>
                      <p className="mt-2 text-sm text-blue-900">{adjustment.description}</p>
                      <p className="mt-2 text-sm font-medium text-blue-950">
                        Action: {adjustment.action}
                      </p>
                    </div>
                  ))}

                  {sessionRecommendations.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <h4 className="text-sm font-semibold text-slate-900">Session coaching notes</h4>
                      <ul className="mt-2 space-y-2 text-sm text-slate-700">
                        {sessionRecommendations.map((recommendation, index) => (
                          <li key={index}>{recommendation}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Instructions */}
      <Card className="border-0 bg-white/70 shadow-xl backdrop-blur">
        <CardHeader>
          <CardTitle>How to Use</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2 text-sm text-[#64748B]">
            <li>Select an exercise</li>
            <li>Tap “Open Camera”</li>
            <li>Follow the cyan guide box until calibration passes</li>
            <li>Start moving — analysis begins automatically once calibrated</li>
            <li>Keep the relevant joints in the frame (it does not require full-body)</li>
            <li>Use fullscreen if you want a larger preview</li>
            <li>Stop the session when finished</li>
          </ol>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-900 font-medium mb-2">
              💡 Tips for Best Experience:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 ml-4">
              <li>• {framingProfile.mobileSetup}</li>
              <li>• Good lighting and a clean background improve pose tracking</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
