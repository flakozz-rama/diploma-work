# AI Gym Pro - Next.js Frontend

Современное веб и мобильное приложение для фитнеса с AI-анализом упражнений в реальном времени.

## Технологии

- **Next.js 14** - React фреймворк с SSG
- **TypeScript** - Типизация
- **Tailwind CSS** - Стилизация
- **Radix UI** - UI компоненты
- **Axios** - HTTP клиент
- **Socket.IO** - WebSocket для real-time AI фидбека
- **Next PWA** - Progressive Web App
- **Capacitor** - Нативные мобильные приложения
- **Recharts** - Графики и визуализация

## Ключевые функции

✅ JWT авторизация с автоматическим обновлением токенов
✅ Real-time AI анализ упражнений через WebSocket
✅ Отрисовка скелета на canvas
✅ 5 типов анализаторов: squat, pushup, lunge, plank, deadlift
✅ Графики прогресса (линейные, столбчатые, круговые)
✅ PWA с офлайн поддержкой
✅ Адаптивный дизайн (desktop/tablet/mobile)
✅ Нативные мобильные приложения (iOS/Android)
✅ Управление тренировочными планами и сессиями
✅ Профиль пользователя с метриками тела

## Быстрый старт

### Установка

```bash
npm install --legacy-peer-deps
```

### Разработка

```bash
npm run dev
```

Приложение будет доступно на `http://localhost:3000`

### Сборка

```bash
npm run build
```

Создаст статические файлы в `out/` директории

## Конфигурация

Создайте `.env.local` файл:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=http://localhost:8000
```

## AI Camera (Камера с AI анализом)

Компонент `AICamera` обеспечивает:

1. Захват видео с камеры
2. Real-time подключение к Python AI сервису через WebSocket
3. Отправку кадров для анализа
4. Отрисовку скелета поверх видео
5. Отображение фидбека:
   - Счетчик повторений
   - Текущая фаза упражнения
   - Ошибки формы
   - Завершение сессии

## WebSocket Интеграция

Хук `useWebSocket` управляет:

```typescript
const {
  isConnected,       // Статус подключения
  feedback,          // Real-time фидбек
  connect,           // Подключиться
  disconnect,        // Отключиться
  startSession,      // Начать сессию упражнения
  sendFrame,         // Отправить кадр
  stopSession,       // Остановить сессию
} = useWebSocket();
```

## API Сервисы

Все сервисы в `lib/services/`:

- `auth.service.ts` - Авторизация (login, register, refresh, logout)
- `profile.service.ts` - Профиль пользователя
- `workout.service.ts` - Тренировочные планы
- `session.service.ts` - Активные тренировочные сессии
- `progress.service.ts` - Статистика и прогресс

## Структура проекта

```
├── app/                     # Next.js App Router
│   ├── layout.tsx          # Root layout с providers
│   ├── page.tsx            # Главная страница
│   └── globals.css         # Глобальные стили
├── components/             # React компоненты
│   ├── pages/             # Компоненты страниц
│   │   ├── AICamera.tsx   # AI Camera с WebSocket
│   │   ├── Dashboard.tsx  # Главная панель
│   │   ├── Profile.tsx    # Профиль
│   │   └── ...
│   ├── ui/                # UI компоненты (Radix)
│   ├── Header.tsx         # Шапка
│   └── Sidebar.tsx        # Боковое меню
├── contexts/              # React Contexts
│   └── AuthContext.tsx    # Авторизация
├── hooks/                 # Custom хуки
│   └── useWebSocket.ts    # WebSocket хук
├── lib/                   # Утилиты и сервисы
│   ├── api.ts            # Axios клиент
│   └── services/         # API сервисы
├── public/               # Статические файлы
│   └── manifest.json     # PWA манифест
└── capacitor.config.json # Capacitor конфиг
```

## PWA

Приложение автоматически работает как PWA в production:

- Офлайн поддержка
- Установка на домашний экран
- Service Worker
- Кеширование ресурсов

## Мобильная разработка

### Android

```bash
npm run build
npm run cap:sync
npm run cap:open:android
```

### iOS

```bash
npm run build
npm run cap:sync
npm run cap:open:ios
```

## Скрипты

```bash
npm run dev              # Development server
npm run build           # Production build
npm run start           # Start production server
npm run lint            # Lint code
npm run cap:sync        # Sync with Capacitor
npm run cap:open:android # Open Android Studio
npm run cap:open:ios    # Open Xcode
npm run build:mobile    # Build & sync для мобильных
```

## Backend интеграция

Приложение работает с:

1. **Spring Boot Backend** (`:8080`) - REST API
   - Авторизация
   - Профили
   - Тренировки
   - Сессии
   - Прогресс

2. **Python AI Service** (`:8000`) - WebSocket
   - Pose detection (MediaPipe)
   - Exercise analysis
   - Real-time feedback
   - Rep counting

## Адаптивность

- **Desktop** (1920px+): Полная версия с сайдбаром
- **Tablet** (768-1024px): Адаптированный layout
- **Mobile** (320-767px): Drawer меню, оптимизированный UI

## Производительность

- Static Site Generation (SSG)
- Image optimization
- Code splitting
- Lazy loading
- PWA caching

## Безопасность

- JWT токены в localStorage
- Автоматический refresh токенов
- HTTPS в production
- Валидация на клиенте и сервере
- XSS защита

## Развертывание

### Vercel (Recommended)

```bash
vercel deploy
```

### Самостоятельно

```bash
npm run build
# Разверните папку `out/` на любом static хостинге
```

## Troubleshooting

### WebSocket не подключается

Проверьте что Python AI сервис запущен на `:8000`

### Камера не работает

- Проверьте права доступа к камере
- HTTPS требуется в production
- В мобильном приложении добавьте права в `capacitor.config.json`

### Build ошибки

```bash
rm -rf .next node_modules
npm install --legacy-peer-deps
npm run build
```

## Лицензия

MIT
