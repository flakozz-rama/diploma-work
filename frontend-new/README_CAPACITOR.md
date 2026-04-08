# AI Gym Pro - Mobile App Setup

Этот проект настроен для работы с Capacitor для создания нативных мобильных приложений.

## Требования

- Node.js 16+
- Android Studio (для Android разработки)
- Xcode (для iOS разработки, только на macOS)

## Команды для разработки

### Веб разработка
```bash
npm run dev
```

### Сборка для мобильных платформ

1. Соберите веб-приложение:
```bash
npm run build
```

2. Синхронизируйте с мобильными платформами:
```bash
npm run cap:sync
```

### Android

Открыть проект в Android Studio:
```bash
npm run cap:open:android
```

Запустить на устройстве/эмуляторе:
```bash
npm run cap:run:android
```

### iOS (только macOS)

Открыть проект в Xcode:
```bash
npm run cap:open:ios
```

Запустить на устройстве/симуляторе:
```bash
npm run cap:run:ios
```

### Быстрая сборка и синхронизация

```bash
npm run build:mobile
```

## Конфигурация

Конфигурация Capacitor находится в файле `capacitor.config.json`.

## API URL

По умолчанию приложение использует `http://localhost:8080` для API.

Для production окружения, создайте `.env` файл:

```bash
VITE_API_URL=https://your-production-api.com
```

## Дополнительная информация

- [Capacitor Documentation](https://capacitorjs.com/docs)
- [Android Development](https://capacitorjs.com/docs/android)
- [iOS Development](https://capacitorjs.com/docs/ios)
