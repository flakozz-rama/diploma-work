# Infra (Docker Compose + Nginx)

## Быстрый старт

```bash
cd infra
cp .env.example .env
docker-compose up -d
```

Сервисы по умолчанию:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8080`
- Python AI: `http://localhost:8000`
- PostgreSQL: `localhost:5433`
