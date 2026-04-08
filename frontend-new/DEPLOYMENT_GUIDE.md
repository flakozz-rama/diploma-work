# AI Gym Pro - Руководство по развертыванию

## Структура проекта

```
diploma-iitu/
├── backend/          # Spring Boot API
├── python-ai/        # Python AI сервис для анализа упражнений
├── frontend-new/     # React + Vite фронтенд с Capacitor
└── infra/            # Docker compose конфигурация
```

## Требования

- Java 17+
- PostgreSQL 15+
- Python 3.10+
- Node.js 18+
- Docker & Docker Compose (опционально)

## Backend Setup

### Локальная разработка

1. Перейдите в директорию backend:
```bash
cd backend
```

2. Обновите `application.yml` с вашими настройками PostgreSQL:
```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5433/ai_gym_pro
    username: postgres
    password: postgres
```

3. Запустите приложение:
```bash
./gradlew bootRun
```

Backend будет доступен на `http://localhost:8080`

### API Endpoints

- Auth: `/auth/*`
- Profile: `/api/users/*`
- Workouts: `/api/workouts/*`
- Sessions: `/api/workout-sessions/*`
- Progress: `/api/progress/*`

## Python AI Service Setup

1. Перейдите в директорию python-ai:
```bash
cd python-ai
```

2. Создайте виртуальное окружение:
```bash
python -m venv venv
source venv/bin/activate  # На Windows: venv\Scripts\activate
```

3. Установите зависимости:
```bash
pip install -r requirements.txt
```

4. Запустите сервис:
```bash
uvicorn app.main:app --reload
```

## Frontend Setup

### Веб разработка

1. Перейдите в директорию frontend-new:
```bash
cd frontend-new
```

2. Установите зависимости:
```bash
npm install
```

3. Создайте `.env` файл:
```bash
VITE_API_URL=http://localhost:8080
```

4. Запустите dev сервер:
```bash
npm run dev
```

Фронтенд будет доступен на `http://localhost:5173`

### Мобильная разработка

См. `README_CAPACITOR.md` для инструкций по настройке мобильных платформ.

## Docker Deployment

Используйте Docker Compose для развертывания всего стека:

```bash
cd infra
docker-compose up -d
```

Это запустит:
- PostgreSQL на порту 5433
- Backend на порту 8080
- Python AI сервис на порту 8000
- Frontend на порту 80

## Production Deployment

### Backend

1. Соберите JAR файл:
```bash
cd backend
./gradlew build
```

2. JAR файл будет в `build/libs/`

3. Запустите с production профилем:
```bash
java -jar build/libs/backend.jar --spring.profiles.active=prod
```

### Frontend

1. Соберите production билд:
```bash
cd frontend-new
npm run build
```

2. Файлы будут в `dist/` директории

3. Деплой на Vercel/Netlify/Nginx

### Environment Variables

**Backend (application-prod.yml)**:
```yaml
spring:
  datasource:
    url: ${DATABASE_URL}
    username: ${DATABASE_USERNAME}
    password: ${DATABASE_PASSWORD}

app:
  jwt:
    secret: ${JWT_SECRET}
```

**Frontend (.env.production)**:
```
VITE_API_URL=https://api.yourdomain.com
```

## Мониторинг и логирование

- Backend логи: `logs/application.log`
- PostgreSQL логи: через Docker logs или `/var/log/postgresql/`
- Frontend: Browser DevTools / Sentry

## Миграции БД

Миграции выполняются автоматически через Flyway при старте Backend.

Файлы миграций находятся в:
```
backend/src/main/resources/db/migration/
```

## Безопасность

- Используйте HTTPS в production
- Настройте CORS правильно в Spring Security
- Используйте сильные JWT секреты
- Регулярно обновляйте зависимости

## Поддержка

Для вопросов и проблем создайте issue в репозитории.
