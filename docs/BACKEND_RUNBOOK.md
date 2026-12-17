# Запуск и проверка FRIDGE

## Локальный стенд через Docker Compose

Выполните эти команды из корня репозитория.

```sh
docker compose up --build -d
docker compose logs app
```

Откройте [FRIDGE](http://127.0.0.1:8000) или проверьте [доступность PostgreSQL через Flask](http://127.0.0.1:8000/healthz). Сборка включает React-клиент для проверки основного сценария. Flask обслуживает его и API, Gunicorn запускает Flask. PostgreSQL доступен контейнерам по внутренней сети, а веб-порт локального стенда привязан к loopback.

Старт приложения выполняет миграцию и загружает 10 собственных рецептов из `fridge/data/catalog.json` в одной транзакции. Повторный запуск обновляет те же записи. Данные не требуют ключей или сетевого источника рецептов. После скачивания зависимостей и сборки образов для запуска достаточно локального Docker.

```sh
docker compose exec -T db pg_dump -U fridge -d fridge -f /tmp/fridge.sql
docker compose cp db:/tmp/fridge.sql ./fridge-backup.sql
docker compose down
```

## Проверки вручную и в CI

При запуске вне Docker нужны CPython 3.13, Node.js 24 и PostgreSQL 17. Создайте пустую локальную БД и задайте `DATABASE_URL` и `FRIDGE_TEST_DATABASE_URL` с её адресом. Тесты Python создают и удаляют собственную временную схему. Для браузерного теста загрузите каталог в БД из `DATABASE_URL`.

```sh
python -m pip install -r requirements-dev.txt
python -m ruff check fridge tests
python -m pytest -q
npm ci --prefix frontend
npm run build --prefix frontend
python -m flask --app fridge seed
cd frontend
npx playwright install chromium
npm test
```

Playwright запустит Flask и проверит ввод эталонного списка в React, запрос к живому Flask API и результат из PostgreSQL. Чтобы проверить существующий стенд, задайте `PLAYWRIGHT_BASE_URL` его адресом и запустите `npm test` из `frontend`. Для просмотра браузерного клиента вручную из корня проекта запустите `python -m flask --app fridge run --port 8000`.

## Защита веток

В GitHub включите правила для `main` и `develop` в Settings → Rules → Rulesets. Для слияния потребуйте pull request, минимум одно одобрение и успешную проверку `Build, lint and tests` от GitHub Actions. Запретите принудительные обновления и удаление веток. Ограничьте обход правил. Статус проверки станет доступен для выбора после первого запуска workflow в репозитории. Для настройки нужны права администратора или роль с правом редактировать правила. [Документация GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## Стенд Render

Подключите GitHub в Account Settings → Git Deployment Credentials. При установке приложения Render на GitHub укажите только репозиторий стенда. В настройках веб-сервиса выберите Git Credentials с доступом к этому репозиторию и режим After CI Checks Pass. Для стенда в форке используется ветка `codex/denis-backend-devops`. При интеграции в исходный репозиторий можно перенести стенд на `develop`. Подключение только по публичному Git URL позволяет собирать код, но для автоматического развёртывания Render нужны Git credentials. [Подключение GitHub к Render](https://render.com/docs/git-provider)

Blueprint описывает Docker-сервис и PostgreSQL 17 в одном регионе. Render передаёт Flask внутренний `DATABASE_URL` и завершает TLS. Чтобы подтвердить автоматическое обновление, сравните SHA последнего успешного запуска FRIDGE CI с SHA развёртывания в Render. В истории Render у этого развёртывания должен быть автоматический источник запуска. [Развёртывание после CI](https://render.com/docs/deploys#integrating-with-ci)

Для приёмки откройте по HTTPS главную страницу и `/healthz`. Убедитесь, что `GET /api/recipes` возвращает 10 рецептов, а `PLAYWRIGHT_BASE_URL` указывает на HTTPS-стенд для проверки эталонного запроса. После повторного развёртывания повторите проверку количества рецептов и дефицита `20` г моркови. Сохраните адрес и результаты проверок.

Для учебного стенда выбран бесплатный тариф. База Render на нём истекает через 30 дней. Исходный каталог хранится в Git. Локальный сценарий и процедура выгрузки описаны выше. [Ограничения тарифа](https://render.com/docs/free)
