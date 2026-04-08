# AI Gym Pro - WebSocket Guide

## 🔌 WebSocket Integration

### Overview
The AI Exercise Analysis feature uses native WebSocket (not Socket.IO) for real-time communication between the frontend and Python AI service.

---

## 🏗️ Architecture

```
Frontend (Next.js)
    ↓
  Camera → Capture Frames (10 FPS)
    ↓
  WebSocket Client (Native)
    ↓
  Python AI Service (FastAPI)
    ↓
  MediaPipe Pose Detection
    ↓
  Exercise Analysis
    ↓
  WebSocket Response
    ↓
  Frontend UI Update
```

---

## 🚀 Getting Started

### 1. Create AI Session

First, create a session via HTTP API:

```typescript
import { aiServiceApi } from '@/lib/api';

const sessionInfo = await aiServiceApi.createSession({
  exercise_type: 'squat', // or 'pushup', 'lunge', 'plank', 'deadlift'
});

console.log(sessionInfo.session_id); // Use this for WebSocket connection
```

### 2. Connect to WebSocket

```typescript
import { useWebSocket } from '@/hooks/useWebSocket';

const { isConnected, connect, sendFrame, endSession } = useWebSocket({
  sessionId: sessionInfo.session_id,
  onConnect: () => console.log('Connected!'),
  onMessage: (data) => {
    if (data.type === 'analysis') {
      // Handle analysis result
      console.log('Reps:', data.frame_analysis.rep_count);
      console.log('Phase:', data.frame_analysis.current_phase);
      console.log('Feedback:', data.frame_analysis.form_feedback);
    }
  },
});

// Connect
connect();
```

### 3. Send Video Frames

```typescript
// Capture frame from video element
const canvas = document.createElement('canvas');
const video = videoRef.current;

canvas.width = video.videoWidth;
canvas.height = video.videoHeight;
const ctx = canvas.getContext('2d');
ctx.drawImage(video, 0, 0);

// Convert to base64
const frameData = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
const timestamp = Date.now();

// Send via WebSocket
sendFrame(frameData, timestamp);
```

### 4. End Session

```typescript
// End the session
endSession();

// This will trigger a 'session_end' message with summary
```

---

## 📡 WebSocket Protocol

### Connection URL
```
ws://localhost:8000/ws/session/{session_id}
```

### Message Types

#### 1. **Frame Message** (Client → Server)
```json
{
  "type": "frame",
  "data": "base64_encoded_jpeg_image",
  "timestamp_ms": 1234567890
}
```

#### 2. **Landmarks Message** (Client → Server)
*Alternative to sending raw frames - send pre-extracted pose landmarks*
```json
{
  "type": "landmarks",
  "landmarks": [
    {"x": 0.5, "y": 0.3, "z": 0.1, "visibility": 0.9},
    ...
  ],
  "timestamp_ms": 1234567890
}
```

#### 3. **Analysis Result** (Server → Client)
```json
{
  "type": "analysis",
  "frame_analysis": {
    "rep_count": 5,
    "current_phase": "down",
    "form_feedback": ["Keep back straight", "Knees over toes"],
    "quality_score": 85,
    "exercise_name": "squat"
  }
}
```

#### 4. **Error Message** (Server → Client)
```json
{
  "type": "error",
  "code": "POSE_NOT_DETECTED",
  "message": "No pose detected in frame"
}
```

#### 5. **End Session** (Client → Server)
```json
{
  "type": "end"
}
```

#### 6. **Session End** (Server → Client)
```json
{
  "type": "session_end",
  "summary": {
    "total_reps": 20,
    "average_quality": 87.5,
    "duration_seconds": 120
  }
}
```

#### 7. **Ping/Pong** (Keepalive)
```json
// Client sends
{ "type": "ping" }

// Server responds
{ "type": "pong" }
```

---

## 🎯 Error Codes

| Code | Description |
|------|-------------|
| `SESSION_NOT_FOUND` | Session ID does not exist |
| `INVALID_JSON` | Malformed JSON message |
| `INVALID_FRAME` | Frame message validation failed |
| `INVALID_LANDMARKS` | Landmarks message validation failed |
| `POSE_NOT_DETECTED` | No human pose detected in frame |
| `ANALYSIS_FAILED` | Exercise analysis failed |
| `UNKNOWN_MESSAGE` | Unknown message type |
| `INTERNAL_ERROR` | Server error |

---

## 🛠️ Configuration

### Environment Variables

**Frontend (.env.local)**
```bash
NEXT_PUBLIC_AI_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

**Python AI (.env)**
```bash
# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:3002

# Session
SESSION_TIMEOUT_SECONDS=300
MAX_CONCURRENT_SESSIONS=100

# Pose Detection
POSE_BACKEND=mediapipe
POSE_MODEL_COMPLEXITY=1
POSE_MIN_DETECTION_CONFIDENCE=0.5
POSE_MIN_TRACKING_CONFIDENCE=0.5

# Analysis
TARGET_FPS=30
FRAME_SKIP=1
```

---

## 📊 Performance Optimization

### Frame Rate
- **Recommended**: 10 FPS (100ms interval)
- **Maximum**: 30 FPS (33ms interval)
- **Minimum**: 5 FPS (200ms interval)

Lower frame rates reduce CPU/bandwidth usage while maintaining accuracy.

### Image Quality
```typescript
// JPEG quality: 0.8 (80%) recommended
canvas.toDataURL('image/jpeg', 0.8)
```

### Resolution
- **Optimal**: 1280×720 (720p)
- **Minimum**: 640×480 (480p)
- **Maximum**: 1920×1080 (1080p)

---

## 🧪 Testing

### Test WebSocket Connection
```bash
# Install wscat
npm install -g wscat

# Connect to WebSocket
wscat -c ws://localhost:8000/ws/session/test_session_123
```

### Test Session Creation
```bash
curl -X POST http://localhost:8000/api/v1/sessions \
  -H 'Content-Type: application/json' \
  -d '{"exercise_type":"squat"}'
```

### Test Health Endpoint
```bash
curl http://localhost:8000/health
```

---

## 🐛 Troubleshooting

### WebSocket Connection Failed
1. Check if Python AI service is running: `curl http://localhost:8000/health`
2. Verify session exists: `curl http://localhost:8000/api/v1/sessions/{session_id}`
3. Check browser console for errors
4. Verify CORS settings in Python AI

### No Pose Detected
1. Ensure good lighting
2. Full body visible in frame
3. Stand 2-3 meters from camera
4. Check camera permissions
5. Verify MediaPipe is installed: `pip list | grep mediapipe`

### Slow Performance
1. Reduce frame rate (increase interval)
2. Lower image quality
3. Reduce video resolution
4. Check CPU usage
5. Limit concurrent sessions

### Auto-Reconnection
The WebSocket client auto-reconnects with exponential backoff:
- Max attempts: 5
- Delay: 1s, 2s, 4s, 8s, 10s

---

## 📝 Example: Complete Flow

```typescript
import { aiServiceApi } from '@/lib/api';
import { useWebSocket } from '@/hooks/useWebSocket';

function ExerciseAnalysis() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Create session
  const startAnalysis = async () => {
    const session = await aiServiceApi.createSession({
      exercise_type: 'squat'
    });
    setSessionId(session.session_id);
  };

  // Connect WebSocket
  const { isConnected, connect, sendFrame, endSession } = useWebSocket({
    sessionId: sessionId || undefined,
    onMessage: (data) => {
      if (data.type === 'analysis') {
        updateUI(data.frame_analysis);
      } else if (data.type === 'session_end') {
        showSummary(data.summary);
      }
    },
  });

  // Connect after session created
  useEffect(() => {
    if (sessionId) {
      connect();
    }
  }, [sessionId]);

  // Send frames at 10 FPS
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      captureAndSendFrame();
    }, 100);

    return () => clearInterval(interval);
  }, [isConnected]);

  return (
    <div>
      <button onClick={startAnalysis}>Start</button>
      <button onClick={endSession}>Stop</button>
    </div>
  );
}
```

---

## 🔐 Security Notes

- WebSocket connections are **not encrypted** by default (ws://)
- For production, use **wss://** (WebSocket Secure)
- Validate session ownership on backend
- Implement rate limiting
- Set session timeout (default: 5 minutes)
- Limit max concurrent sessions (default: 100)

---

## 🚀 Production Deployment

### Backend (Python AI)
```bash
# Use production ASGI server
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### Frontend
Update environment variables:
```bash
NEXT_PUBLIC_AI_API_URL=https://ai.yourdomain.com
NEXT_PUBLIC_WS_URL=wss://ai.yourdomain.com
```

### NGINX Proxy
```nginx
# WebSocket proxy
location /ws/ {
    proxy_pass http://ai-service:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
}
```

---

Generated on: 2026-01-05
