"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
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
import { Camera, Video, StopCircle, Activity, AlertCircle, Maximize, Minimize, ChevronRight, Check } from "lucide-react";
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
    label: "Stand sideways. Keep your full body visible from head to feet.",
    requiredFacing: "side",
    minHeight: 0.45,
    maxHeight: 0.82,
    minWidth: 0.18,
    maxWidth: 0.55,
    guide: { x: 0.18, y: 0.08, width: 0.64, height: 0.84 },
    mobileSetup: "Put the phone about 2 meters away, around hip height, from your side.",
  },
  lunge: {
    label: "Stand sideways with extra space in front and behind your legs.",
    requiredFacing: "side",
    minHeight: 0.45,
    maxHeight: 0.8,
    minWidth: 0.24,
    maxWidth: 0.72,
    guide: { x: 0.14, y: 0.08, width: 0.72, height: 0.84 },
    mobileSetup: "Put the phone to your side and leave extra room for the step forward and back.",
  },
  deadlift: {
    label: "Stand sideways. Leave room above your head and below your feet.",
    requiredFacing: "side",
    minHeight: 0.48,
    maxHeight: 0.82,
    minWidth: 0.2,
    maxWidth: 0.58,
    guide: { x: 0.18, y: 0.08, width: 0.64, height: 0.84 },
    mobileSetup: "Place the phone to your side at hip level so the whole lift path stays visible.",
  },
  pushup: {
    label: "Place the camera to the side. Your whole body should fit horizontally.",
    requiredFacing: "side",
    minHeight: 0.18,
    maxHeight: 0.45,
    minWidth: 0.55,
    maxWidth: 0.92,
    guide: { x: 0.05, y: 0.28, width: 0.9, height: 0.34 },
    mobileSetup: "Put the phone low to the floor from your side so your full body fits left to right.",
  },
  plank: {
    label: "Place the camera to the side. Keep your body centered in a low wide frame.",
    requiredFacing: "side",
    minHeight: 0.16,
    maxHeight: 0.4,
    minWidth: 0.58,
    maxWidth: 0.94,
    guide: { x: 0.04, y: 0.3, width: 0.92, height: 0.3 },
    mobileSetup: "Put the phone low to the floor from your side and keep your body in one straight line.",
  },
} as const;

const CALIBRATION_STABLE_FRAMES = 12;

type CameraWorkflowState = "idle" | "preview" | "calibrating" | "ready" | "analyzing";
type CameraMode = "desktop" | "mobile";
type SessionPurpose = "none" | "calibration" | "analysis";
type WorkoutFinishMode = "keep" | "cancel" | "complete";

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
  const searchParams = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const pendingFrameRef = useRef(false);
  const frameSentAtRef = useRef(0);
  const sessionPurposeRef = useRef<SessionPurpose>("none");
  const suppressDisconnectToastRef = useRef(false);
  const connectionActiveRef = useRef(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<string>("squat");
  const [repCount, setRepCount] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<string>("");
  const [formFeedback, setFormFeedback] = useState<string[]>([]);
  const [qualityScore, setQualityScore] = useState<number>(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [bodyPositionFeedback, setBodyPositionFeedback] = useState<string>("");
  const [targetFPS, setTargetFPS] = useState<number>(30); // 15, 30, 45, 60
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoAspectRatio, setVideoAspectRatio] = useState(4 / 3);
  const [workflowState, setWorkflowState] = useState<CameraWorkflowState>("idle");
  const [cameraMode, setCameraMode] = useState<CameraMode>(() =>
    isMobileDevice() ? "mobile" : "desktop"
  );
  const [calibrationPassed, setCalibrationPassed] = useState(false);
  const [calibrationStableFrames, setCalibrationStableFrames] = useState(0);
  const [currentFacing, setCurrentFacing] = useState<string>("unknown");
  const [facingFeedback, setFacingFeedback] = useState<string>("");
  const [adaptiveAdjustments, setAdaptiveAdjustments] = useState<AdaptiveAdjustment[]>([]);
  const [sessionRecommendations, setSessionRecommendations] = useState<string[]>([]);
  const [exerciseRecommendations, setExerciseRecommendations] = useState<Record<string, ExerciseRecommendationResponse>>({});
  const [useAiTarget, setUseAiTarget] = useState(true);
  const [aiTargetReps, setAiTargetReps] = useState<number | null>(null);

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
    setCalibrationStableFrames(0);
    setCurrentFacing("unknown");
    setFacingFeedback("");
    setBodyPositionFeedback("");

    if (workflowState === "ready") {
      setWorkflowState("preview");
    }
  }, [selectedExercise, cameraMode, workflowState, isConnected]);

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
        description: "The exercise should not progress while the body is partly outside the frame.",
        action: cameraMode === "mobile"
          ? framingProfile.mobileSetup
          : "Move back until your full body stays inside the cyan guide frame.",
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
  }, [cameraMode, framingProfile.mobileSetup, currentExerciseIndex, selectedExercise, workoutPlan]);

  // Analyze body position and give feedback
  const analyzeBodyPosition = useCallback((landmarks: any[]) => {
    if (!landmarks || landmarks.length < 33) return "";

    const profile = EXERCISE_FRAMING[selectedExercise as keyof typeof EXERCISE_FRAMING] ?? EXERCISE_FRAMING.squat;

    // Key body points
    const nose = landmarks[0];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const leftAnkle = landmarks[27];
    const rightAnkle = landmarks[28];

    // Check if key points are visible
    const visibilityThreshold = 0.5;
    const keyPoints = [leftShoulder, rightShoulder, leftHip, rightHip, leftAnkle, rightAnkle];
    const visiblePoints = keyPoints.filter(p => p && p.visibility > visibilityThreshold);

    if (visiblePoints.length < 4) {
      return "⚠️ Move back - Can't see your full body";
    }

    const bodyLandmarks = landmarks
      .slice(11)
      .filter((point) => point && point.visibility > visibilityThreshold);

    if (bodyLandmarks.length < 8) {
      return "⚠️ Move back - Need a clearer full-body view";
    }

    const xs = bodyLandmarks.map((point) => point.x);
    const ys = bodyLandmarks.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const bodyWidthRatio = maxX - minX;
    const bodyHeightRatio = maxY - minY;

    const topMargin = profile.guide.y;
    const bottomMargin = profile.guide.y + profile.guide.height;
    const leftMargin = profile.guide.x;
    const rightMargin = profile.guide.x + profile.guide.width;

    // Check if head is cut off (priority check)
    if (nose && nose.visibility > visibilityThreshold && nose.y < topMargin) {
      return "⬆️ Step back - Head is cut off";
    }

    // Check if feet are cut off (priority check)
    if (
      (leftAnkle && leftAnkle.visibility > visibilityThreshold && leftAnkle.y > bottomMargin) ||
      (rightAnkle && rightAnkle.visibility > visibilityThreshold && rightAnkle.y > bottomMargin)
    ) {
      return "⬇️ Step back - Feet are cut off";
    }

    if (minX < leftMargin || maxX > rightMargin) {
      return selectedExercise === "pushup" || selectedExercise === "plank"
        ? "↔️ Move camera farther or sideways - Body is too wide for the frame"
        : "↔️ Step back - Body is too wide for the frame";
    }

    if (bodyHeightRatio > profile.maxHeight || bodyWidthRatio > profile.maxWidth) {
      return "⬅️ Step back - Too close";
    }

    if (bodyHeightRatio < profile.minHeight || bodyWidthRatio < profile.minWidth) {
      return "➡️ Step closer - Too far";
    }

    if (
      bodyHeightRatio >= profile.minHeight + 0.05 &&
      bodyHeightRatio <= profile.maxHeight - 0.08 &&
      bodyWidthRatio >= profile.minWidth + 0.03 &&
      bodyWidthRatio <= profile.maxWidth - 0.05
    ) {
      return "✅ Perfect position!";
    }

    return "👍 Good position";
  }, [selectedExercise]);

  // Draw skeleton on overlay canvas
  const drawSkeleton = useCallback((landmarks: any[]) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !landmarks || landmarks.length === 0) return;

    const profile = EXERCISE_FRAMING[selectedExercise as keyof typeof EXERCISE_FRAMING] ?? EXERCISE_FRAMING.squat;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Match canvas size to video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // MediaPipe pose connections (BODY ONLY - exclude face landmarks 0-10)
    const connections = [
      // Shoulders
      [11, 12],
      // Right arm
      [12, 14], [14, 16],
      // Left arm
      [11, 13], [13, 15],
      // Torso
      [11, 23], [12, 24], [23, 24],
      // Right leg
      [24, 26], [26, 28], [28, 30], [28, 32],
      // Left leg
      [23, 25], [25, 27], [27, 29], [27, 31]
    ];

    // Draw connections (green lines)
    ctx.strokeStyle = "#00FF00";
    ctx.lineWidth = 3;
    connections.forEach(([i, j]) => {
      const lm1 = landmarks[i];
      const lm2 = landmarks[j];
      if (lm1 && lm2 && lm1.visibility > 0.5 && lm2.visibility > 0.5) {
        ctx.beginPath();
        ctx.moveTo(lm1.x * canvas.width, lm1.y * canvas.height);
        ctx.lineTo(lm2.x * canvas.width, lm2.y * canvas.height);
        ctx.stroke();
      }
    });

    // Draw landmarks (red dots) - BODY ONLY (skip face 0-10)
    ctx.fillStyle = "#FF0000";
    for (let i = 11; i < landmarks.length; i++) {
      const lm = landmarks[i];
      if (lm && lm.visibility > 0.5) {
        ctx.beginPath();
        ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    // Draw guide frame (recommended body position)
    ctx.strokeStyle = "#00FFFF"; // Cyan
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 5]);

    ctx.strokeRect(
      canvas.width * profile.guide.x,
      canvas.height * profile.guide.y,
      canvas.width * profile.guide.width,
      canvas.height * profile.guide.height
    );
    ctx.setLineDash([]);
  }, [selectedExercise]);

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
      setCompletedSets(prev => new Set([...prev, setKey]));

      toast.success(`Set ${currentSetNumber} completed! ${repCount} reps @ ${qualityScore}% quality`);

      // Move to next set or exercise
      if (currentSetNumber < currentExercise.sets) {
        // Next set of same exercise
        setCurrentSetNumber(prev => prev + 1);
        setRepCount(0);
        setQualityScore(0);
      } else {
        // Move to next exercise
        if (currentExerciseIndex < workoutPlan!.exercises.length - 1) {
          setCurrentExerciseIndex(prev => prev + 1);
          setCurrentSetNumber(1);
          setRepCount(0);
          setQualityScore(0);

          const nextExercise = workoutPlan!.exercises[currentExerciseIndex + 1];
          setSelectedExercise(nextExercise.exerciseType.toLowerCase());

          toast.info(`Next exercise: ${nextExercise.exerciseType}`);
        } else {
          // Workout complete!
          toast.success('🎉 Workout Complete! Great job!');
          await handleStop({ workoutFinishMode: "complete" });
          window.location.href = '/workouts';
        }
      }
    } catch (error) {
      console.error('Failed to complete set:', error);
      toast.error('Failed to save set');
    }
  }, [getCurrentExercise, workoutSession, currentSetNumber, repCount, qualityScore, currentExerciseIndex, workoutPlan]);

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

      setVideoAspectRatio(cameraMode === "mobile" ? 9 / 16 : 4 / 3);
      const preferredConstraints: MediaStreamConstraints = {
        video: {
          width: { ideal: cameraMode === "mobile" ? 720 : 960 },
          height: { ideal: cameraMode === "mobile" ? 1280 : 720 },
          aspectRatio: { ideal: cameraMode === "mobile" ? 9 / 16 : 4 / 3 },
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
  }, [cameraMode]);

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

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert to base64
    const frameData = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    const timestamp = Date.now();

    // Send frame to WebSocket
    return sendFrame(frameData, timestamp);
  }, [sendFrame]);

  const startFrameCapture = useCallback(() => {
    if (animationFrameRef.current) return;

    const minFrameInterval = 1000 / targetFPS;

    const tick = (now: number) => {
      if (!connectionActiveRef.current) {
        animationFrameRef.current = null;
        return;
      }

      if (pendingFrameRef.current && now - frameSentAtRef.current > 2000) {
        pendingFrameRef.current = false;
      }

      if (!pendingFrameRef.current && now - frameSentAtRef.current >= minFrameInterval) {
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
      resetAnalysisMetrics();

      if (!keepCalibration) {
        setCalibrationPassed(false);
        setCalibrationStableFrames(0);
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
    setCalibrationStableFrames(0);
    setCurrentFacing("unknown");
    setFacingFeedback("");
    setBodyPositionFeedback("");
    setAdaptiveAdjustments([]);
    setSessionRecommendations([]);
  };

  const handleStartCalibration = async () => {
    try {
      if (!isStreaming) {
        await handleOpenCamera();
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      resetAnalysisMetrics();
      setCalibrationPassed(false);
      setCalibrationStableFrames(0);
      setWorkflowState("calibrating");
      toast.info("Starting calibration...");
      await createAiSession("calibration");
    } catch (error) {
      console.error("Failed to start calibration:", error);
      toast.error("Failed to start calibration");
      await teardownSession({ keepCamera: false });
    }
  };

  const handleStartAnalysis = async () => {
    try {
      if (!isStreaming) {
        await handleOpenCamera();
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      if (!calibrationPassed) {
        toast.error("Complete calibration before starting analysis");
        return;
      }

      resetAnalysisMetrics();
      setWorkflowState("analyzing");
      toast.info("Creating AI session...");
      await createAiSession("analysis");
      toast.success(`Started ${selectedExercise} analysis`);
    } catch (error) {
      console.error("Failed to start session:", error);
      toast.error("Failed to start workout session");
      await teardownSession({ keepCamera: false });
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

      setCurrentFacing(resolvedFacing);
      setFacingFeedback(getFacingFeedback(resolvedFacing));

      if (analysis.landmarks) {
        drawSkeleton(analysis.landmarks);
        const positionFeedback = analyzeBodyPosition(analysis.landmarks);
        setBodyPositionFeedback(positionFeedback);

        const frameReady =
          (positionFeedback === "✅ Perfect position!" || positionFeedback === "👍 Good position") &&
          isFacingValid(resolvedFacing);

        if (sessionPurposeRef.current === "calibration") {
          setCalibrationStableFrames((previous) => {
            const next = frameReady ? previous + 1 : 0;

            if (next >= CALIBRATION_STABLE_FRAMES) {
              setCalibrationPassed(true);
              setWorkflowState("ready");
              toast.success("Calibration complete. You can start the exercise.");
              void teardownSession({
                keepCamera: true,
                keepCalibration: true,
                keepWorkflow: true,
              });
            }

            return next;
          });
        }
      } else if (sessionPurposeRef.current === "calibration") {
        setCalibrationStableFrames(0);
      }

      if (sessionPurposeRef.current === "analysis") {
        setRepCount(newRepCount);
        setCurrentPhase(resolvedPhase);
        setFormFeedback(resolvedFeedback);
        setQualityScore(resolvedQuality);
        setAdaptiveAdjustments(
          buildAdaptiveAdjustments(
            resolvedQuality,
            resolvedFeedback,
            analysis.landmarks ? analyzeBodyPosition(analysis.landmarks) : bodyPositionFeedback,
          )
        );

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
        setBodyPositionFeedback("⚠️ Move back - Can't detect your full body yet");
        setCalibrationStableFrames(0);
      } else {
        toast.error(`${lastMessage.code}: ${lastMessage.message}`);
      }
    }
  }, [lastMessage, drawSkeleton, analyzeBodyPosition, workoutSession, getCurrentExercise, currentSetNumber, completedSets, completeCurrentSet, getFacingFeedback, isFacingValid, teardownSession, buildAdaptiveAdjustments, bodyPositionFeedback, selectedExercise]);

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
      stopFrameCapture();
      stopCamera();
      disconnect();
    };
  }, [disconnect, stopCamera, stopFrameCapture]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">AI Exercise Analysis</h1>
        <p className="text-[#64748B] mt-2">
          Real-time form analysis powered by AI
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camera Feed */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Camera Feed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              ref={videoContainerRef}
              className="relative w-full bg-black rounded-lg overflow-hidden"
              style={{ aspectRatio: isStreaming ? videoAspectRatio : cameraMode === "mobile" ? 9 / 16 : 4 / 3 }}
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
                className="absolute top-4 left-4 bg-black/50 hover:bg-black/70 text-white p-2 rounded-lg transition-colors"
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
                <div className={`absolute top-4 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded-lg font-semibold ${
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

              {/* Position Guide Instruction */}
              {isStreaming && !isConnected && (
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-blue-500/90 px-6 py-3 rounded-lg">
                  <p className="text-white text-sm font-medium text-center">
                    📏 {framingProfile.label}
                  </p>
                </div>
              )}
            </div>

            {/* Camera Mode */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-[#1E293B]">
                  Camera Layout
                </label>
                <Badge variant="outline">
                  {cameraMode === "mobile" ? "9:16 portrait" : "4:3 desktop"}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={cameraMode === "desktop" ? "default" : "outline"}
                  disabled={isStreaming}
                  onClick={() => setCameraMode("desktop")}
                  className="w-full"
                >
                  Desktop
                </Button>
                <Button
                  type="button"
                  variant={cameraMode === "mobile" ? "default" : "outline"}
                  disabled={isStreaming}
                  onClick={() => setCameraMode("mobile")}
                  className="w-full"
                >
                  Mobile
                </Button>
              </div>
              {cameraMode === "mobile" && (
                <p className="text-xs text-[#64748B]">
                  {framingProfile.mobileSetup}
                </p>
              )}
            </div>

            {/* FPS Control */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-[#1E293B]">
                  Frame Rate: {targetFPS} FPS
                </label>
                <span className="text-xs text-[#64748B]">
                  {targetFPS >= 45 ? "High load" : targetFPS >= 30 ? "Balanced" : "Low load"}
                </span>
              </div>
              <input
                type="range"
                min="15"
                max="60"
                step="15"
                value={targetFPS}
                onChange={(e) => setTargetFPS(parseInt(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-500"
                disabled={isConnected || isStreaming}
              />
              <div className="flex justify-between text-xs text-[#64748B]">
                <span>15 FPS</span>
                <span>30 FPS</span>
                <span>45 FPS</span>
                <span>60 FPS</span>
              </div>
              {(isConnected || isStreaming) && (
                <p className="text-xs text-amber-600">
                  FPS is locked after the camera starts so the frame pipeline stays stable.
                </p>
              )}
            </div>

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
                      {calibrationStableFrames} / {CALIBRATION_STABLE_FRAMES}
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

                {isStreaming && !isConnected && !calibrationPassed && (
                  <Button
                    onClick={handleStartCalibration}
                    className="gradient-primary text-white w-full"
                    disabled={isCalibrating}
                  >
                    <Video className="h-4 w-4 mr-2" />
                    Start Calibration
                  </Button>
                )}

                {isStreaming && !isConnected && calibrationPassed && (
                  <Button
                    onClick={handleStartAnalysis}
                    className="gradient-primary text-white w-full"
                  >
                    <Video className="h-4 w-4 mr-2" />
                    {workoutSession ? 'Start Guided Workout' : 'Start Analysis'}
                  </Button>
                )}

                {isStreaming && !isConnected && calibrationPassed && (
                  <Button
                    onClick={handleStartCalibration}
                    variant="outline"
                    className="w-full"
                  >
                    Recalibrate
                  </Button>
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
          <Card>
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
      <Card>
        <CardHeader>
          <CardTitle>How to Use</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2 text-sm text-[#64748B]">
            <li>Select an exercise and choose the right camera layout before opening the camera</li>
            <li>Open the camera and place your body inside the cyan guide frame</li>
            <li>Run calibration first. The app will check framing and body angle before analysis starts</li>
            <li>Rotate to the required view for the exercise. Current exercises work best from the side</li>
            <li>Start analysis only after calibration passes</li>
            <li>Perform the exercise with proper form and keep your whole body visible during the movement</li>
            <li>Use fullscreen if you want a larger preview</li>
            <li>Stop the session when finished</li>
          </ol>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-900 font-medium mb-2">
              💡 Tips for Best Experience:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 ml-4">
              <li>• <strong>30 FPS</strong> is the best default. Higher FPS increases CPU and network load</li>
              <li>• Desktop mode works best with a laptop webcam in a 4:3 full-body setup</li>
              <li>• Mobile mode uses a portrait 9:16 framing and expects the phone to be placed on a stable surface</li>
              <li>• {framingProfile.mobileSetup}</li>
              <li>• Good lighting and a clean background improve pose tracking</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
