# AI Gym Pro - Full Stack Application

AI-powered fitness training platform with real-time exercise analysis, workout tracking, and progress monitoring.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (Next.js)                    │
│                    localhost:3000 / :3002                    │
└───────────────┬─────────────────────────────────────────────┘
                │
                ├──────────────┬────────────────┐
                │              │                │
                ▼              ▼                ▼
┌───────────────────┐  ┌──────────────┐  ┌─────────────────┐
│  Spring Boot API  │  │  Python AI   │  │   PostgreSQL    │
│   localhost:8080  │  │localhost:8000│  │ localhost:5433  │
│                   │  │              │  │                 │
│  • Auth (JWT)     │  │  • MediaPipe │  │  • Users        │
│  • Profiles       │  │  • Pose Det. │  │  • Workouts     │
│  • Workouts       │  │  • 5 Analyzers│  │  • Sessions    │
│  • Sessions       │  │  • WebSocket │  │  • Progress     │
│  • Progress       │  │  • Real-time │  │                 │
└───────────────────┘  └──────────────┘  └─────────────────┘
```

## 📦 Project Structure

```
.
├── frontend-new/          # Next.js 15 Frontend
│   ├── app/              # Next.js App Router
│   │   ├── (auth)/      # Auth pages (login, register)
│   │   └── (dashboard)/ # Protected pages
│   ├── components/       # React components
│   ├── contexts/         # React Context (Auth)
│   ├── hooks/           # Custom hooks (useWebSocket)
│   ├── lib/             # Services & utilities
│   └── public/          # Static assets
│
├── backend/              # Spring Boot Backend
│   └── src/main/
│       ├── java/com/aigympro/backend/
│       │   ├── auth/    # JWT Authentication
│       │   ├── profile/ # User profiles
│       │   ├── workout/ # Workout plans
│       │   ├── session/ # Training sessions
│       │   └── progress/# Progress tracking
│       └── resources/
│           └── db/migration/ # Flyway migrations
│
├── python-ai/            # Python AI Service
│   └── app/
│       ├── logic/       # Exercise analyzers
│       │   └── exercises/
│       │       ├── squat.py
│       │       ├── pushup.py
│       │       ├── lunge.py
│       │       ├── plank.py
│       │       └── deadlift.py
│       ├── pose/        # MediaPipe integration
│       ├── runtime/     # Session management
│       └── api/         # FastAPI & WebSocket
│
└── infra/               # Infrastructure
    ├── docker-compose.yml
    ├── docker-compose.dev.yml
    └── nginx/           # Reverse proxy config
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ & npm
- Java 17+
- Python 3.11+
- PostgreSQL 16
- Docker & Docker Compose (optional)

### 1. Clone & Setup

```bash
git clone <repository-url>
cd diploma-iitu
```

### 2. Environment Variables

Copy environment files:

```bash
# Frontend
cp frontend-new/.env.local.example frontend-new/.env.local

# Backend
cp backend/.env.example backend/.env

# Python AI
cp python-ai/.env.example python-ai/.env

# Infra (for Docker)
cp infra/.env.example infra/.env
```

Edit the files with your configuration.

### 3. Start with Docker (Recommended)

```bash
cd infra
docker-compose up -d
```

Services will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8080
- Python AI: http://localhost:8000
- PostgreSQL: localhost:5433

### 4. Start Manually (Development)

#### PostgreSQL

```bash
# Start PostgreSQL on port 5433
docker run -d \
  -p 5433:5432 \
  -e POSTGRES_DB=ai_gym_pro \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  postgres:16-alpine
```

#### Backend

```bash
cd backend
./gradlew bootRun
# API will be available at http://localhost:8080
```

#### Python AI

```bash
cd python-ai
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# AI service will be available at http://localhost:8000
```

#### Frontend

```bash
cd frontend-new
npm install
npm run dev
# App will be available at http://localhost:3000
```

## 🤖 CI/CD (Build → Deploy to k3s)

This repo includes a GitHub Actions workflow that on every push to `main`:
1) builds & pushes Docker images to GHCR with tag `${GITHUB_SHA}`
2) SSHes into your k3s VM and runs `helm upgrade --install` with those image tags

**Workflow:** `.github/workflows/docker-images.yml`

**Required GitHub Secrets**
- `DEPLOY_HOST` — public IP / hostname of the VM (e.g. `13.53.129.125`)
- `DEPLOY_USER` — SSH user (e.g. `ec2-user`)
- `DEPLOY_SSH_KEY` — private SSH key (PEM) for that user
- `GHCR_TOKEN` — GitHub PAT with **read:packages** permission (used on the VM to pull private GHCR images)

**VM prerequisites**
- repo cloned on the VM (default path: `~/diploma-work`, override via `DEPLOY_PATH` env on the VM)
- `kubectl` + `helm` installed
- k3s kubeconfig at `/etc/rancher/k3s/k3s.yaml`

## 🔑 Key Features

### Frontend (Next.js 15)

✅ **Authentication**
- JWT-based auth with automatic token refresh
- Protected routes with AuthContext
- Login / Register pages

✅ **Real-time AI Analysis**
- WebSocket connection to Python AI
- Live camera feed with skeleton overlay
- 5 exercise types: squat, pushup, lunge, plank, deadlift
- Real-time form feedback and rep counting

✅ **Workout Management**
- Browse and create workout plans
- Exercise library with tips and target muscles
- Active session tracking

✅ **Progress Tracking**
- Interactive charts (Line, Bar, Pie)
- Body metrics tracking
- Workout history and statistics

✅ **PWA Support**
- Offline functionality
- Install to home screen
- Service worker caching

✅ **Mobile Apps**
- iOS/Android via Capacitor
- Native camera access
- Cross-platform compatibility

### Backend (Spring Boot)

✅ **RESTful API**
- `/auth/*` - Authentication endpoints
- `/profile/*` - User profile management
- `/workouts/*` - Workout plans CRUD
- `/sessions/*` - Active training sessions
- `/progress/*` - Statistics and analytics

✅ **Security**
- JWT access tokens (60 min)
- Refresh tokens (30 days)
- Password hashing with BCrypt
- Role-based access control

✅ **Database**
- PostgreSQL with Flyway migrations
- Optimized queries with JPA
- Transaction management

### Python AI (FastAPI)

✅ **Pose Detection**
- MediaPipe integration
- 33-point body landmarks
- Real-time processing

✅ **Exercise Analysis**
- 5 specialized analyzers
- Form quality assessment
- Rep counting with phases
- Error detection

✅ **WebSocket API**
- Real-time bidirectional communication
- Session management
- Frame-by-frame analysis

## 📋 API Documentation

### Backend API

Once running, visit:
- Swagger UI: http://localhost:8080/swagger-ui.html
- OpenAPI Spec: http://localhost:8080/v3/api-docs

### Python AI API

Once running, visit:
- Interactive Docs: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 🧪 Testing

### Frontend

```bash
cd frontend-new
npm run lint
npm run test  # if tests are configured
```

### Backend

```bash
cd backend
./gradlew test
./gradlew build
```

### Python AI

```bash
cd python-ai
pytest  # if tests are configured
```

## 📱 Mobile Development

### Android

```bash
cd frontend-new
npm run build
npm run cap:sync
npm run cap:open:android
```

### iOS

```bash
cd frontend-new
npm run build
npm run cap:sync
npm run cap:open:ios
```

## 🐳 Docker Deployment

### Development

```bash
cd infra
docker-compose -f docker-compose.dev.yml up -d
```

### Production

```bash
cd infra
docker-compose -f docker-compose.yml up -d
```

## 🔧 Environment Variables

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=http://localhost:8000
```

### Backend (.env)

```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5433
JWT_SECRET=your_secret_here
```

### Python AI (.env)

```env
PORT=8000
POSE_BACKEND=mediapipe
MAX_CONCURRENT_SESSIONS=100
```

See `.env.example` files inside each service directory (`backend/`, `frontend-new/`, `python-ai/`, `infra/`) for full configuration options.

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 15 (App Router)
- **UI**: React 18, TypeScript, Tailwind CSS
- **Components**: Radix UI, shadcn/ui
- **State**: React Context API
- **HTTP**: Axios with interceptors
- **WebSocket**: Socket.IO Client
- **Charts**: Recharts
- **PWA**: next-pwa
- **Mobile**: Capacitor

### Backend
- **Framework**: Spring Boot 3
- **Language**: Java 17
- **Security**: Spring Security, JWT
- **Database**: PostgreSQL 16, Flyway
- **ORM**: Spring Data JPA

### Python AI
- **Framework**: FastAPI
- **Language**: Python 3.11+
- **Pose**: MediaPipe
- **WebSocket**: Socket.IO
- **Server**: Uvicorn

### Infrastructure
- **Database**: PostgreSQL 16
- **Reverse Proxy**: Nginx
- **Containers**: Docker, Docker Compose

## 📝 License

MIT

## 👥 Contributors

- Backend & Infrastructure: [Your Name]
- Frontend & AI Integration: [Your Name]
- AI Models: [Your Name]

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📞 Support

For issues and questions:
- GitHub Issues: [repository-url]/issues
- Email: support@aigympro.com
