# AI Tutor — платформа подготовки к ЕГЭ с AI-репетитором

Трёхслойное приложение по образцу [ЕГЭ Booster](https://platform.e-booster.ru/?demo=1):

| Слой | Технология | Папка | Порт |
|---|---|---|---|
| **Фронтенд** | Vanilla JS ES-модули + Vite | `client/` | 5173 (dev) |
| **Мидл (API)** | Express + JWT + Zod | `server/` | 3000 |
| **Бэк (данные)** | SQLite (better-sqlite3) | `data/ai-tutor.db` | — |

## Быстрый старт

```bash
npm install      # один раз
npm run dev      # сервер API + Vite вместе
```

Открыть: **http://localhost:5173** (Vite проксирует `/api/*` на Express :3000).

Продакшен:
```bash
npm run build    # сборка фронтенда в client/dist
npm start        # Express отдаёт API + собранный фронтенд на :3000
```

## API (мидл-слой)

| Метод | Путь | Описание | Авторизация |
|---|---|---|---|
| POST | `/api/auth/register` | Регистрация (name, email, password) | — |
| POST | `/api/auth/login` | Вход → JWT | — |
| GET | `/api/auth/me` | Текущий пользователь | Bearer |
| GET | `/api/modules/catalog` | Каталог модулей | — |
| POST | `/api/submissions` | Сохранить ответ на задание | Bearer или гость |
| GET | `/api/submissions/me` | Все ответы пользователя | Bearer |
| GET | `/api/students/progress` | Агрегированный прогресс | Bearer |
| POST | `/api/students/feedback` | Оценка/рецензия за модуль | Bearer |
| GET | `/api/students/feedback/:moduleId` | Получить рецензию | Bearer |
| POST | `/api/ai/chat` | Чат с AI-репетитором | — |
| GET | `/api/health` | Проверка живости | — |

Ответы без токена сохраняются от гостевого пользователя (`id=0`, режим демо).
С токеном — от конкретного ученика; после входа фронтенд подгружает результаты
с сервера и объединяет с локальными.

## Подключение реального LLM

Ключ хранится **только на сервере** (`.env`), браузер его не видит:

```env
AI_ENDPOINT=https://api.openai.com/v1/chat/completions
AI_MODEL=gpt-4o-mini
AI_API_KEY=sk-...
```

Без конфигурации `/api/ai/chat` отвечает локальной rule-based логикой (`source: "local"`).

## База данных (бэк-слой)

SQLite-файл `data/ai-tutor.db` (создаётся автоматически, WAL-режим):

- `users` — ученики/преподаватели (bcrypt-хэши, роли)
- `submissions` — ответы на задания (уникальность user+module+exercise, счётчик попыток)
- `module_feedback` — итоговые оценки и рецензии по модулям

## Структура

```
ai-tutor/
├── client/               # ФРОНТ
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── api.js        # клиент API (fetch + JWT)
│       ├── app.js        # роутинг, авторизация, AI-чат
│       ├── views.js      # экраны
│       ├── exercises.js  # компоненты заданий
│       ├── check.js      # проверка ответов
│       ├── store.js      # состояние + синхронизация с сервером
│       └── data.js       # каталог модулей ЕГЭ
├── server/               # МИДЛ + БЭК
│   ├── index.js          # Express-приложение
│   ├── auth.js           # JWT, bcrypt, middleware
│   ├── routes/
│   │   ├── auth.js       # /api/auth/*
│   │   ├── modules.js    # /api/modules/*
│   │   ├── submissions.js# /api/submissions/*
│   │   ├── students.js   # /api/students/*
│   │   └── ai.js         # /api/ai/* (прокси к LLM + fallback)
│   └── db/database.js    # схема SQLite
├── data/                 # БД (в .gitignore)
├── .env                  # секреты (в .gitignore)
├── .env.example
└── vite.config.js
```

## Проверено

- Регистрация/вход/JWT-сессия через прокси Vite
- Сохранение ответов: авторизованный → свой user_id, без токена → гость (id 0)
- Повторная отправка увеличивает `attempts`
- Прогресс агрегируется по модулям
- Рецензии модулей сохраняются и читаются
- AI-чат: серверный endpoint с fallback на локальную логику
