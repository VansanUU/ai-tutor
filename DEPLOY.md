# Деплой на Render — пошагово

## Шаг 0. Что уже готово

- Git-репозиторий с 2 коммитами (секреты `.env` и БД исключены)
- `render.yaml` — Blueprint: Render сам подставит команды сборки и диск для SQLite
- Прод-сборка проверена локально (`npm run build` + `npm start`)

## Шаг 1. Создайте репозиторий на GitHub

1. Зайдите на https://github.com/new (нужна бесплатная учётка)
2. Repository name: `ai-tutor`, вид: **Private** (заказчик увидит только сайт, не код)
3. Ничего не инициализируйте (без README) → Create repository

## Шаг 2. Запушьте проект

В PowerShell:

```powershell
cd C:\Users\Home\projects\ai-tutor
git remote add origin https://github.com/<ваш-логин>/ai-tutor.git
git push -u origin main
```

При первом пуше откроется окно браузера — войдите в GitHub.

Если хотите отправлять код не от своего имени, можно заменить identity:
`git config --global user.name "Ваше Имя"` и `user.email`.

## Шаг 3. Разверните на Render

1. Зайдите на https://dashboard.render.com → sign up (можно через GitHub)
2. **New + → Blueprint** → выберите репозиторий `ai-tutor`
3. Render прочитает `render.yaml` сам и предложит сервис `ai-tutor`
4. Перед Create проверьте:
   - Region: Frankfurt
   - Plan: Free (программа засыпает после 15 мин простоя — первый запрос будет «просыпаться» ~30 сек; для демо приемлемо, для заказчика лучше Starter $7/мес)
5. **Apply** → ждите сборку 3–5 минут

## Шаг 4. Проверьте деплой

Откройте выданный URL (вида `https://ai-tutor-xxxx.onrender.com`):

- `/` — главная страница платформы
- `/api/health` — должно вернуть `{"ok":true,...}`

## Шаг 5. (Опционально) Подключите реальный AI

В Dashboard → ваш сервис → **Environment**:

- `AI_ENDPOINT` = endpoint выбранной модели (например `https://api.openai.com/v1/chat/completions`)
- `AI_MODEL` = имя модели
- `AI_API_KEY` = ключ

Save → сервис переразвёрнется. Без этих переменных AI-чат работает на встроенной локальной логике.

`JWT_SECRET` Render уже сгенерировал автоматически (generateValue: true в render.yaml).

## Как показывать заказчику

- Отправьте просто ссылку — регистрация/демо-вход работают сразу
- Демо-вход: кнопка «Войти» → «Попробовать бесплатно: демо-режим»
- Все ответы в демо сохраняются под гостевым пользователем (id 0)

## Обновления

Любой `git push` в `main` → Render автоматически переразворачивает сайт (autoDeploy: true).

## Важные нюансы бесплатного тарифа

| Нюанс | Решение |
|---|---|
| Сон после 15 мин простоя | Starter $7/мес, либо пинг `/api/health` раз в 14 мин (cron-monitoring) |
| SQLite на диске 1 ГБ | Подключён через render.yaml (`mountPath: .../data`) — данные переживут рестарты |
| Брутто-трафик | Free: 100 ГБ/мес — для демо более чем достаточно |
