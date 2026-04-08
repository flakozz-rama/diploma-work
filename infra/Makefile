.PHONY: help setup-env check-env dev dev-down prod prod-down prod-nginx build logs clean status logs-backend logs-frontend logs-ai logs-db db-shell db-migrate doctor

help:
	@echo "AI Gym Pro - Infrastructure Commands"
	@echo ""
	@echo "Bootstrap:"
	@echo "  make setup-env    - Create missing local .env files from examples"
	@echo "  make check-env    - Validate required env files are present"
	@echo ""
	@echo "Local development:"
	@echo "  make dev          - Start only infra services (postgres, minio, redis, adminer)"
	@echo "  make dev-down     - Stop only infra services"
	@echo ""
	@echo "Full stack:"
	@echo "  make prod         - Build and start full stack locally with Docker"
	@echo "  make prod-down    - Stop full stack"
	@echo "  make prod-nginx   - Start with nginx (requires SSL certs)"
	@echo ""
	@echo "Build:"
	@echo "  make build        - Build all Docker images"
	@echo "  make build-backend   - Build backend image"
	@echo "  make build-frontend  - Build frontend image"
	@echo "  make build-ai        - Build Python AI image"
	@echo ""
	@echo "Utilities:"
	@echo "  make doctor       - Show effective compose config and important URLs"
	@echo "  make logs         - View all logs"
	@echo "  make logs-backend - View backend logs"
	@echo "  make logs-frontend - View frontend logs"
	@echo "  make logs-ai      - View AI service logs"
	@echo "  make clean        - Remove all containers and volumes"
	@echo "  make status       - Show running containers"

setup-env:
	@test -f .env || cp .env.example .env
	@test -f ../backend/.env || cp ../backend/.env.example ../backend/.env
	@test -f ../frontend-new/.env || cp ../frontend-new/.env.example ../frontend-new/.env
	@test -f ../python-ai/.env || cp ../python-ai/.env.example ../python-ai/.env
	@echo "Missing env files were created from examples."

check-env:
	@test -f .env || (echo "infra/.env is missing"; exit 1)
	@test -f ../backend/.env || (echo "backend/.env is missing"; exit 1)
	@test -f ../frontend-new/.env || (echo "frontend-new/.env is missing"; exit 1)
	@test -f ../python-ai/.env || (echo "python-ai/.env is missing"; exit 1)
	@echo "All required env files are present."

dev:
	docker compose --env-file .env -f docker-compose.dev.yml up -d
	@echo ""
	@echo "Development infrastructure started:"
	@echo "  PostgreSQL: localhost:$${POSTGRES_PORT:-5433}"
	@echo "  MinIO API:  http://localhost:$${MINIO_PORT:-9000}"
	@echo "  MinIO UI:   http://localhost:$${MINIO_CONSOLE_PORT:-9001}"
	@echo "  Redis:      localhost:$${REDIS_PORT:-6379}"
	@echo "  Adminer:    http://localhost:$${ADMINER_PORT:-8081}"

dev-down:
	docker compose --env-file .env -f docker-compose.dev.yml down

prod:
	docker compose --env-file .env up -d --build
	@echo ""
	@echo "All services started:"
	@echo "  Frontend: http://localhost:$${FRONTEND_PORT:-3000}"
	@echo "  Backend:  http://localhost:$${BACKEND_PORT:-8080}"
	@echo "  AI API:   http://localhost:$${AI_PORT:-8000}"
	@echo "  MinIO UI: http://localhost:$${MINIO_CONSOLE_PORT:-9001}"

prod-down:
	docker compose --env-file .env down

prod-nginx:
	docker compose --env-file .env --profile production up -d --build

build:
	docker compose --env-file .env build

build-backend:
	docker compose --env-file .env build backend

build-frontend:
	docker compose --env-file .env build frontend

build-ai:
	docker compose --env-file .env build python-ai

logs:
	docker compose --env-file .env logs -f

logs-backend:
	docker compose --env-file .env logs -f backend

logs-frontend:
	docker compose --env-file .env logs -f frontend

logs-ai:
	docker compose --env-file .env logs -f python-ai

logs-db:
	docker compose --env-file .env logs -f postgres

status:
	docker compose --env-file .env ps

doctor:
	@echo "Compose file: docker-compose.yml"
	@echo "Frontend: http://localhost:$${FRONTEND_PORT:-3000}"
	@echo "Backend:  http://localhost:$${BACKEND_PORT:-8080}"
	@echo "AI API:   http://localhost:$${AI_PORT:-8000}"
	@echo "MinIO UI: http://localhost:$${MINIO_CONSOLE_PORT:-9001}"
	@echo "Swagger:  http://localhost:$${BACKEND_PORT:-8080}/swagger-ui.html"
	@echo ""
	docker compose --env-file .env config --services

clean:
	docker compose --env-file .env down -v --remove-orphans
	docker compose --env-file .env -f docker-compose.dev.yml down -v --remove-orphans
	@echo "All containers and volumes removed"

db-shell:
	docker compose --env-file .env exec postgres psql -U $${POSTGRES_USER:-postgres} -d $${POSTGRES_DB:-ai_gym_pro}

db-migrate:
	docker compose --env-file .env exec backend ./gradlew flywayMigrate
