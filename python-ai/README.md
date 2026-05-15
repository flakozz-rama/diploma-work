# Python AI service (FastAPI + WebSocket + MediaPipe)

Сервис для real-time анализа упражнений (pose detection + счётчик повторений/фидбек) и WebSocket API для фронтенда.

## Требования

- Python 3.12+

## Запуск (dev)

```bash
cd python-ai
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Тесты

```bash
cd python-ai
source venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q
```
