# AI Gym Pro

AI-assisted cross-platform fitness application developed as an undergraduate Software Engineering capstone at International Information Technology University (IITU), Almaty, Kazakhstan, in 2026.

The system combines workout management, real-time pose estimation and exercise feedback, progress tracking, nutrition planning, and communication with coaches. It is an academic prototype, not a clinically validated coaching or medical system.

## Architecture

```mermaid
flowchart LR
    U[Web / mobile client] -->|REST| B[Spring Boot API]
    U -->|WebSocket frames| A[FastAPI pose analysis]
    A -->|Landmarks and feedback| U
    B --> D[(PostgreSQL)]
    B --> S[(MinIO / S3)]
    U -. WebRTC .-> T[TURN relay]
```

| Component | Technology | Responsibility |
| --- | --- | --- |
| Frontend | Next.js, React, TypeScript, Capacitor | User interface, camera, workout and coaching workflows |
| Backend | Java 21, Spring Boot, Spring Security | Authentication, application logic, persistence and integrations |
| AI service | Python 3.11, FastAPI, MediaPipe | Pose landmarks, exercise-specific analysis and feedback |
| Persistence | PostgreSQL, Flyway, MinIO/S3 | Relational data, migrations and object storage |
| Infrastructure | Docker Compose, Kubernetes/k3s, Helm, GitHub Actions | Packaging and deployment |

The pose pipeline processes camera frames, estimates landmarks and applies exercise-specific logic to assess movement and count repetitions. The five analyzers cover squats, push-ups, lunges, planks and deadlifts. Feedback depends on camera position, lighting and landmark quality; the application does not claim clinical accuracy.

## Repository layout

- `frontend-new/` — web/mobile client
- `backend/` — Spring Boot application and database migrations
- `python-ai/` — pose analysis service
- `infra/` — Docker Compose and reverse-proxy configuration
- `k8s/` — Kubernetes deployment configuration
- `.github/workflows/` — container image automation

## Local setup

Install Git, Docker and Docker Compose. The container-based setup avoids installing the individual language runtimes on the host.

```bash
git clone https://github.com/flakozz-rama/diploma-work.git
cd diploma-work/infra
cp .env.example .env
```

Fill in the empty credentials in `.env` before starting. Generate a separate random value for each secret, for example:

```bash
openssl rand -base64 48  # JWT_SECRET
openssl rand -hex 24     # run separately for each password / TURN_SECRET
```

Set `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, `JWT_SECRET` and `TURN_SECRET`. Keep the generated values private. The local MinIO username is configurable. External services such as OAuth, email, push notifications and OpenAI require their own credentials if used.

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Default local endpoints:

| Service | Endpoint |
| --- | --- |
| Frontend | http://localhost:3000 |
| Spring Boot API | http://localhost:8080 |
| OpenAPI / Swagger | http://localhost:8080/swagger-ui.html |
| AI service | http://localhost:8000 |
| AI API documentation | http://localhost:8000/docs |
| PostgreSQL | localhost:5433 |
| MinIO console | http://localhost:9001 |

The Compose configuration is for local review; do not expose it directly to the Internet.

### Development and verification

The backend Gradle toolchain requires Java 21. The frontend Dockerfile uses Node.js 20 and npm; the AI container uses Python 3.11.

```bash
# Backend (requires configured services for integration tests)
cd backend
./gradlew test
./gradlew bootJar
```

```bash
# Frontend (from repository root)
cd frontend-new
npm ci
npm run lint
npm run build
```

```bash
# AI service (from repository root)
cd python-ai
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

These are verification commands, not a claim that all tests currently pass. For a manual backend launch, export the variables from a correctly configured local environment before starting Gradle; Spring Boot does not automatically load arbitrary .env files.

## Deployment and CI/CD

The project was previously deployed on AWS during the capstone. The cloud infrastructure has been decommissioned after the project defense. No live hosted demo is promised.

The current GitHub Actions workflow, [docker-images.yml](.github/workflows/docker-images.yml), builds and publishes the three container images to GHCR on pushes to main or manual dispatch. Kubernetes/Helm deployment configuration is retained for reference; the current workflow does not automatically deploy to the former AWS environment.

## Authorship and individual contribution

This was a four-member academic capstone, titled *Development of a cross-platform application using artificial intelligence to adjust exercises*.

Academic project authors (as listed on the thesis): Kossayev A.B., Kamenskiy M.A., Chshetinkin M.S., Khvan A.A.

**Abay Kossayev — sole developer and software architect.** I was responsible for the complete technical implementation of the application, including system design, frontend, backend, AI integration, persistence, and infrastructure. This statement describes individual technical responsibility, not sole authorship of the team thesis.

Research advisor: Bekaulov N.M.

## Security and limitations

- Use only generated local credentials; never commit actual environment files.
- Revoke historical credentials if they were ever used outside local development. Removing defaults from current files does not remove them from Git history.
- Camera-based feedback is sensitive to occlusion and framing; it should not substitute for professional advice.
- This is an academic prototype. A production launch would require independent security, privacy, load and reliability validation.

## License

No standalone license file is currently included. Reuse permissions should be confirmed with the relevant rights holders before redistribution.

For issues, use the repository's [issue tracker](https://github.com/flakozz-rama/diploma-work/issues).
