# Backend (Spring Boot)

## Требования

- Java 17+ (рекомендуется 17 или 21)

Важно: на Java `25.0.1` (Homebrew) Gradle/Kotlin DSL может падать ещё на стадии старта сборки с ошибкой вида `IllegalArgumentException: 25.0.1`. В этом случае переключи JAVA_HOME на JDK 17/21.

## Запуск

```bash
cd backend
./gradlew bootRun
```

## Тесты

```bash
cd backend
./gradlew test
```
