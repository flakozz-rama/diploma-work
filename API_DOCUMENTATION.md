# AI Gym Pro - API Documentation

## 🚀 Services Overview

### Backend API (Java Spring Boot)
- **URL**: http://localhost:8080
- **Swagger UI**: http://localhost:8080/swagger-ui.html
- **OpenAPI Docs**: http://localhost:8080/v3/api-docs

### Python AI Service
- **URL**: http://localhost:8000
- **Health Check**: http://localhost:8000/health
- **API Docs**: http://localhost:8000/docs (FastAPI Swagger UI)
- **Exercises API**: http://localhost:8000/api/v1/exercises
- **Sessions API**: http://localhost:8000/api/v1/sessions
- **WebSocket**: ws://localhost:8000/ws/session/{session_id}

### Frontend (Next.js)
- **URL**: http://localhost:3001

---

## 🔌 WebSocket for Real-Time Exercise Analysis

The AI Camera feature uses WebSocket for real-time pose analysis. See **[WEBSOCKET_GUIDE.md](./WEBSOCKET_GUIDE.md)** for complete documentation.

### Quick Start
1. Create session: `POST http://localhost:8000/api/v1/sessions`
2. Connect WebSocket: `ws://localhost:8000/ws/session/{session_id}`
3. Send video frames at 10 FPS
4. Receive real-time analysis results

### Available Exercises
- Squats (`squat`)
- Push-ups (`pushup`)
- Lunges (`lunge`)
- Plank (`plank`)
- Deadlifts (`deadlift`)

---

## 📚 API Documentation (Swagger)

### Accessing Swagger UI
Open your browser and navigate to: **http://localhost:8080/swagger-ui.html**

### API Categories

#### 1. **Authentication** (`/auth`)
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login and get JWT tokens
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout and invalidate refresh token
- `GET /auth/me` - Get current user info (requires JWT)

#### 2. **Profile** (`/api/users`)
- `GET /api/users/me` - Get my profile (requires JWT)
- `PUT /api/users/me` - Update my profile (requires JWT)

#### 3. **Workouts** (`/api/workouts`)
- `GET /api/workouts` - Get all workout plans (public, but personalized if authenticated)
  - Query params: `category`, `difficulty` (BEGINNER, INTERMEDIATE, ADVANCED)
- `GET /api/workouts/{id}` - Get workout plan by ID (public)
- `POST /api/workouts` - Create workout plan (requires JWT)
- `PUT /api/workouts/{id}` - Update workout plan (requires JWT, creator only)
- `DELETE /api/workouts/{id}` - Delete workout plan (requires JWT, creator only)

#### 4. **Workout Sessions** (`/api/workout-sessions`)
- `POST /api/workout-sessions` - Start workout session (requires JWT)
- `GET /api/workout-sessions/{id}` - Get session details (requires JWT)
- `POST /api/workout-sessions/{id}/sets` - Complete a set (requires JWT)
- `POST /api/workout-sessions/{id}/complete` - Complete session (requires JWT)
- `POST /api/workout-sessions/{id}/cancel` - Cancel session (requires JWT)
- `GET /api/workout-sessions/history` - Get workout history (requires JWT)
  - Query params: `limit` (default: 20), `offset` (default: 0)

#### 5. **Progress** (`/api/progress`)
- `GET /api/progress` - Get progress data (requires JWT)
  - Query params: `timeRange` (week, month, year)
- `GET /api/progress/stats` - Get overall statistics (requires JWT)

---

## 🔐 Authentication

### JWT Bearer Token
Most endpoints require authentication via JWT Bearer token in the Authorization header:

```
Authorization: Bearer <your_access_token>
```

### Using Swagger UI for Authentication

1. Open Swagger UI: http://localhost:8080/swagger-ui.html
2. Click on **"Authorize"** button (🔒 icon) at the top right
3. Register a new user:
   - Expand `POST /auth/register`
   - Click "Try it out"
   - Enter user details:
     ```json
     {
       "email": "test@example.com",
       "password": "password123",
       "firstName": "Test",
       "lastName": "User"
     }
     ```
   - Click "Execute"
   - Copy the `accessToken` from the response

4. Authorize with the token:
   - Click "Authorize" button again
   - In the "bearerAuth" field, paste: `Bearer <your_access_token>`
   - Click "Authorize"
   - Now you can test all protected endpoints!

---

## 🛠️ Starting Services

### Backend
```bash
cd backend
export JAVA_HOME=/Users/abay/Library/Java/JavaVirtualMachines/ms-21.0.7/Contents/Home
./gradlew bootRun
```

### Python AI
```bash
cd python-ai
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend
```bash
cd frontend-new
npm run dev
```

---

## 🌐 CORS Configuration

### Current Settings (Development Mode)
- **Backend**: Allows all origins (`allowedOriginPatterns: ["*"]`)
- **Python AI**: Allows all origins (`allow_origin_regex: ".*"`)
- **Credentials**: Enabled on both services

⚠️ **Note**: These CORS settings are for development only. Restrict origins in production!

---

## 📊 API Response Formats

### Success Response
```json
{
  "id": "uuid",
  "data": {...},
  "timestamp": "2024-01-05T10:30:00Z"
}
```

### Error Response
```json
{
  "timestamp": "2024-01-05T10:30:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/endpoint"
}
```

---

## 🧪 Testing with cURL

### Register
```bash
curl -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User"
  }'
```

### Login
```bash
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### Get Profile (with JWT)
```bash
curl -X GET http://localhost:8080/api/users/me \
  -H "Authorization: Bearer <your_access_token>"
```

### Get Workouts (public)
```bash
curl -X GET "http://localhost:8080/api/workouts?difficulty=BEGINNER"
```

---

## 📝 Notes

- **Java Version**: Use Java 21 for backend (Java 25 not supported by Gradle Kotlin plugin)
- **Database**: PostgreSQL on port 5433
- **Flyway Migrations**: Automatically applied on startup
- **API Version**: v1.0.0
- **OpenAPI Version**: 3.0

---

## 🔗 Useful Links

- [Swagger UI](http://localhost:8080/swagger-ui.html) - Interactive API documentation
- [OpenAPI JSON](http://localhost:8080/v3/api-docs) - Raw OpenAPI specification
- [Frontend](http://localhost:3001) - Next.js application
- [Python AI Health](http://localhost:8000/health) - AI service status

---

Generated on: 2026-01-05
