# Plan B: обучаемая модель на landmarks (ed-tech AI Camera)

Этот документ описывает переход от текущего rule-based анализа (MediaPipe + пороги/правила) к обучаемой модели на последовательностях landmarks, без ломания продукта.

## 1) Что есть сейчас (baseline)
- `python-ai` делает pose estimation через **MediaPipe BlazePose** → 33 landmarks.
- Дальше идёт **rule-based** анализ:
  - фазы/повторы: `PhaseDetector` (FSM)
  - ошибки/quality: правила + thresholds per-exercise
- Поддерживаемые упражнения: `squat`, `pushup`, `lunge`, `plank`, `deadlift`.

Baseline сохраняем как `analyzer_v1` (fallback).

## 2) Цель Plan B
Сделать **обучаемую** модель (`analyzer_v2`) для realtime inference:

`frame → pose/landmarks → buffer последних N кадров → model → phase + rep_event + errors + quality + confidence`

Где:
- `phase`: {standing,eccentric,bottom,concentric}
- `rep_event`: событие конца повтора (или `rep_count` инкремент)
- `errors`: multi-label (набор кодов ошибок)
- `quality`: 0..100
- `confidence`: 0..1 (для gating)

## 3) Контракт (API) между фронтом/Java и python-ai
Контракт должен быть стабильным и версионируемым:

**Input**
- `exercise_type`
- `timestamp_ms`
- `landmarks[33]` (x,y,z,visibility) или `frame` (если landmarks не доступны на клиенте)
- опционально: `camera_meta` (fps, resolution, facing hint)

**Output**
- `analyzer_version`: `"v1"` или `"v2"`
- `phase`: current + progress + depth_percentage (если применимо)
- `rep_count` или `rep_event`
- `errors[]`: `{code, severity, message, affected_joints}`
- `quality_score` (float 0..100)
- `confidence` (float 0..1)
- опционально: `debug` (логиты/feature flags — только в dev)

## 4) Датасет: формат и сбор
### 4.1 Формат записи (рекомендуется)
Храним **не видео**, а последовательности landmarks:
- `session_id`, `user_id` (если opt-in), `exercise_type`
- `frames`: список объектов `{t_ms, landmarks[33]}` (можно downsample)
- мета: `pose_confidence`, `device`, `camera_angle_hint`

Плюсы: приватность, дешевле хранение, проще обучение.

### 4.2 Разметка (минимальная для “вау MVP”)
Для 1–3 упражнений:
- `phase` по каждому кадру (или по сегментам)
- `rep_boundaries` (границы повторов)
- `errors` (multi-label) — 2–4 самых важных ошибок на упражнение
- `quality` (0..100) — можно начать с дискретных buckets: {bad/ok/good}

Разметку можно ускорять:
- pseudo-label от `analyzer_v1`
- active learning: выбирать сэмплы с низким `confidence`/нестабильными предсказаниями
- “coach review” в админке

## 5) Модель (минимальный стек)
### 5.1 Input features
На вход даём sequence length `N` (например, 64):
- нормализованные landmarks (центрирование/масштабирование по плечам/тазу)
- visibility как отдельный канал
- опционально: derived angles/velocities (ускоряет обучение)

### 5.2 Архитектура (реалтайм)
Выбор “быстро и достаточно”:
- `Temporal 1D CNN` или `GRU/LSTM`
- голова (multi-head):
  - head1: `phase` (softmax)
  - head2: `rep_event` (sigmoid) или `rep_phase_transition`
  - head3: `errors` (multi-label sigmoid)
  - head4: `quality` (regression) или `quality_bucket` (classification)
  - head5: `confidence` (calibration / entropy proxy)

### 5.3 Экспорт/инференс
- Обучение: PyTorch
- Экспорт: ONNX (или TorchScript)
- Инференс: `onnxruntime` CPU (быстро, просто деплоить)

## 6) Метрики (что показывать комиссии/инвестору)
Обязательный набор:
- `Rep counting accuracy` (на уровне сессии)
- `Phase F1` (per-frame или per-segment)
- `Error detection`: precision/recall/F1 (по каждому error code)
- `Quality`: MAE (если регрессия) или accuracy (если классы)
- `Latency`: ms/frame или fps на CPU
- `Coverage`: % кадров с валидным pose + % кадров с confident output

## 7) Confidence gating (must-have для продукта)
Правило продукта:
- если `confidence < threshold` → **не** выдаём “жёсткие” ошибки/советы,
  а показываем “поправьте ракурс/освещение/дистанцию”.

Это снижает ложные срабатывания и повышает доверие.

## 8) Дообучение на пользователях (после MVP)
Рекомендуемый “безопасный” вариант:
- Только **opt-in**
- Сбор: landmarks + агрегаты (без видео) + feedback
- Фильтрация: исключать низкий pose-confidence / спам / перекос распределения
- Train cycle: периодический (nightly/weekly) с валидацией на frozen test set
- Model registry: `model_versions`, `eval_runs`, возможность rollback
- Rollout: A/B на части пользователей

## 9) Пошаговый roadmap
### Этап 0 (сейчас)
- Зафиксировать контракт AI (см. раздел 3)
- Оставить `analyzer_v1` как baseline/fallback

### Этап 1 (1–2 недели)
- Dataset writer (landmarks sequences) + простая разметка rep boundaries
- Модель v2: `phase + rep_event` (без ошибок) + метрики
- ONNX экспорт + realtime inference в WS

### Этап 2 (2–4 недели)
- Добавить `errors` (multi-label) + quality
- Confidence calibration + gating в UI

### Этап 3 (после)
- Opt-in пайплайн пользовательских данных + active learning + периодическое переобучение

## 10) Примечания
- Plan B не отменяет baseline: baseline остаётся как backup и для объяснимости.
- Для MVP лучше сделать “идеально” на 1–3 упражнениях, чем “средне” на 10.

