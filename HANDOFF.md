# HANDOFF — контекст диалога для продолжения в проекте ai-tutor

> Этот файл — перенос контекста из чата, который вёлся в рабочей папке
> `C:\Users\Home` (проекты создавались внутри). Продолжайте работу здесь,
> в `C:\Users\Home\projects\ai-tutor`. Обновляйте файл по ходу дела.

## Продукт

**Olesya.English — AI-тренажёр подготовки к ЕГЭ по английскому**.
Владелец: Олеся Чернявская — к.ф.н., старший преподаватель КФУ, 20+ лет опыта,
эксперт по проверке ЕГЭ (АПКиПП 2025). Реквизиты см. на странице «О преподавателе»
в приложении и в проекте `C:\Users\Home\projects\site` (Tilda-блоки маркетингового сайта).

## Стек и архитектура (три слоя)

| Слой | Технология | Папка | Порт |
|---|---|---|---|
| Фронт | Vanilla JS ES-модули + Vite | `client/` | 5173 (dev) |
| Мидл API | Express 5 + JWT + bcrypt + zod | `server/` | 3000 |
| БД | SQLite (better-sqlite3, WAL) | `data/ai-tutor.db` | — |

Команды:
```bash
npm install     # один раз
npm run dev     # оба сервера (concurrently)
npm run build   # прод-сборка в client/dist
npm start       # прод: API + статика на :3000
node db.mjs users | submissions | feedback | progress <id> | sql "SELECT ..."  # readonly-просмотр БД
```

## Инфраструктура

- **GitHub**: https://github.com/VansanUU/ai-tutor — репозиторий в формате **SHA-256**
  (GitHub создал его так; локальный тоже `git init --object-format=sha256`. Не пересоздавать в SHA-1!)
- **Render Blueprint** (`render.yaml`): free-план, Франкфурт, health `/api/health`,
  autoDeploy из main, диски на free НЕ поддерживаются (SQLite эфемерна на проде).
  JWT_SECRET генерится автоматически. AI_ENDPOINT/AI_MODEL/AI_API_KEY — вручную в дашборде.
- Локально `.env` существует (JWT_SECRET dev, AI_* пустые). `--env-file-if-exists` — не менять на `--env-file` (на Render упадёт).

## Состояние фич (готово)

- 4 модуля ЕГЭ (health, school, technologies, travelling), типы: quiz, enter_gap, match, flashcards, essay, theory
- Мгновенная проверка с нормализацией ответов; счётчик попыток; прогресс-кольцо; синхронизация с сервером (гость = id 0)
- AI-чат: серверный эндпоинт `/api/ai/chat` c rule-based fallback (`source: local`), чат-виджет
- Ребрендинг Olesya.English: палитра Union Jack (#012169/#c8102e), лента-флаг body::before,
  шрифты Playfair Display + Inter, кнопки-пилюли красные
- Страница «О преподавателе»: био + 8 сертификатов **по ссылкам Tilda CDN** (не локальные файлы!),
  кнопка-лупа → отдельный lightbox на body (мигание исправлено), защита сканов: contextmenu off,
  background-image вместо <img>, user-select none
- Бэклог исправлений (уже в git): env-file-if-exists, render.yaml disk поля, скроллинг (html не fixed!),
  renderAbout(navigate), пустые превью url('${c.img}')

## Маркетинг (РФ)

- Анализ площадок сделан: старт = VK-сообщество + Telegram-канал (бесплатно),
  далее VK Ads/Директ. Не использовать: Instagram*, TikTok, OK.
- `marketing/posts-start.md` — 3 стартовых поста + сетка контента (ссылка в Авито запрещена, ведём VK→сайт)
- ЦА: платят родители, сидят в VK/TG/Дзен

## Открытые решения (ожидает выбора пользователя)

1. Хостинг для РФ: Render free + домен .ru (сейчас) → Timeweb/Beget VPS (~300₽/мес) при росте.
   152-ФЗ: при приёме оплат ПД хранить в РФ
2. Домен olesya-english.ru — купить и привязать (CNAME на Render или IP на VPS)
3. Реальный LLM: заполнить AI_ENDPOINT/AI_API_KEY в Render dashboard
4. Яндекс.Метрика — вставить счётчик в client/index.html
5. Чистка тестовых данных в БД (users id 1,2 «Test», «E2E» + submissions) перед публичным показом
6. Водяные знаки на сканах сертификатов (опционально)

## Окружение машины (важно для новых сессий)

- Node v26.15.1 в `C:\Program Files\nodejs` — в новых shells добавлять PATH:
  `$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + ...`
- npm работает (ExecutionPolicy RemoteSigned для CurrentUser установлена)
- Git 2.56.1, identity: ai-tutor-dev <dev@ai-tutor.local> (пользователь может сменить на своё)
- PowerShell 5.1 портит UTF-8 при Set-Content — файлы править через
  [System.IO.File]::WriteAllBytes/ReadAllBytes с UTF8Encoding($false) или инструментами редактора
- Dev-серверы запускаются пользователем вручную (`npm run dev`); при диагностике:
  `Get-Process node | Stop-Process -Force` затем заново

## Как продолжить здесь

В этом чате (workspace = ai-tutor) сразу доступны файлы проекта.
Краткая история: см. `git log --oneline`, детали — README.md, DEPLOY.md, marketing/posts-start.md.
