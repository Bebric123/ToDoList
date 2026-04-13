# Прототип: учёт задач сотрудников

Full-stack прототип: **Node.js (Express)** + **PostgreSQL** + **React (Vite)**.

- `backend/` — REST API
- `frontend/` — веб-интерфейс

## Требования

- Node.js **LTS** и npm
- PostgreSQL
- Git (для публикации на GitHub)

Проверка версий:

```bash
node -v
npm -v
psql --version
git --version
```

## База данных

1. Создайте базу:

```sql
CREATE DATABASE tasks_db;
```

2. Подключитесь к `tasks_db` и выполните скрипт инициализации:

```bash
psql -U postgres -d tasks_db -f backend/sql/init.sql
```

(логин/хост подставьте свои, если отличаются)

Скрипт **уровня 2** создаёт таблицы `users` и `tasks` (с `user_id`) и **удаляет** старые `tasks`/`users`, если они уже были. Сделайте резервную копию данных перед повторным запуском.

### Windows: `psql` не распознано

Установщик PostgreSQL часто **не добавляет** `bin` в PATH. Тогда вызывайте `psql` по полному пути (номер версии смотрите в `C:\Program Files\PostgreSQL\`):

**PowerShell** (из корня проекта `e-soft-list`):

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d tasks_db -f backend/sql/init.sql
```

Если базы ещё нет, сначала создайте её (подключившись к базе `postgres`):

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d postgres -c "CREATE DATABASE tasks_db;"
```

Дальше снова выполните команду с `-f backend/sql/init.sql`.

Чтобы `psql` работал без полного пути: **Параметры Windows → Система → О системе → Доп. параметры системы → Переменные среды** → в `Path` пользователя или системы добавьте, например, `C:\Program Files\PostgreSQL\17\bin`. Либо используйте ярлык **SQL Shell (psql)** из меню «Пуск» — он подставляет путь к утилитам автоматически.

## Backend

```bash
cd backend
cp .env.example .env
```

Отредактируйте `.env`: укажите `DATABASE_URL` и **обязательно** `JWT_SECRET` (длинная случайная строка для подписи JWT), например:

`DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/tasks_db`  
`JWT_SECRET=ваш_секрет_минимум_32_символа`  
`LOG_LEVEL=info` — уровень логов (`fatal`, `error`, `warn`, `info`, `debug`, `trace`).

Установка и запуск:

```bash
npm install
npm run dev
```

API по умолчанию: `http://localhost:3000`

### Публичные маршруты

| Метод | Endpoint          | Описание |
|-------|-------------------|----------|
| POST  | `/auth/register`  | регистрация: `{ "email", "password" }` (пароль ≥ 6 символов), пароль хранится как bcrypt-хеш |
| POST  | `/auth/login`     | вход: `{ "email", "password" }` → `{ "token", "user" }` (JWT) |

### Защищённые маршруты (заголовок `Authorization: Bearer <token>`)

| Метод | Endpoint       | Описание                    |
|-------|----------------|-----------------------------|
| GET   | `/tasks`       | только задачи текущего пользователя |
| POST  | `/tasks`       | создать (`title`, опционально `description`), подставляется `user_id` |
| PUT   | `/tasks/:id`   | обновить только свою задачу (`title` / `description` / `completed`, хотя бы одно поле) |
| DELETE| `/tasks/:id`   | удалить только свою задачу |
| GET   | `/stats`       | `{ "total", "completed", "incomplete" }` по задачам пользователя |

Структура backend: `src/routes/`, `src/controllers/`, `src/middleware/`, `src/db.js`, `src/logger.js`.

### Логирование

- **Pino** + **pino-http**: в консоль пишется каждый HTTP-запрос (метод, путь, статус, время).
- В **разработке** (`NODE_ENV` не `production`) вывод **читаемый** (через `pino-pretty`).
- В **production** / Docker — JSON-строки в stdout (удобно для сборщиков логов).
- Ошибки в контроллерах логируются через `logger.error`.

## Docker

В корне проекта — `docker-compose.yml`: PostgreSQL, API (Node) и статический **web** (nginx).

- **`getaddrinfo EAI_AGAIN db`** — временные сбои DNS Docker; в коде API сначала ждётся **`dns.lookup`** хоста из **`DATABASE_URL`**, затем повторы **`pool.query`**. Если не проходит, в корне проекта можно задать в **`.env`** (подхватывает Compose): **`DOCKER_API_DATABASE_URL=postgresql://tasks:tasks@host.docker.internal:5432/tasks_db`** — только если порт **5432** на хосте **точно** проброшен в контейнер **`db`** этого compose (иначе вы попадёте в **другой** Postgres на Windows).
- **`28P01` / «пароль не подходит»** — неверные учётные данные или **не тот** экземпляр PostgreSQL (частая ошибка после `host.docker.internal:5432`, когда на хосте свой Postgres). По умолчанию в compose снова **`tasks@db:5432`**. При **`28P01`** API завершает работу сразу с понятным логом, без долгих повторов.

**`DATABASE_URL` в Docker:** в **`docker-compose.yml`** для **`api`** используется **`${DOCKER_API_DATABASE_URL:-postgresql://tasks:tasks@db:5432/tasks_db}`** — можно переопределить файлом **`.env`** в каталоге с compose. **`backend/.env`** для **`npm run dev`** в контейнер **`api`** не монтируется.

**405 при логине:** чаще всего **POST** уходит не в Express (например, в статику nginx по другому URL) **или** на порт **3000** отвечает **не** этот API (тогда метод/маршрут не совпадают). Убедитесь, что **`docker compose ps`** показывает **`api`** **Up (healthy)** и в логах есть **`HTTP-сервер запущен`**. В логах nginx не путайте **`200 405`**: это часто **HTTP 200** и размер ответа **405 байт**, а не статус **405**.

**PowerShell** (переменные для `docker compose`):

```powershell
$env:JWT_SECRET = "длинная_случайная_строка"
docker compose up --build
```

**cmd.exe:** `set JWT_SECRET=...` затем `docker compose up --build`.

Если переменная не задана, подставится значение по умолчанию из `docker-compose.yml` (только для локальной разработки).

- **Интерфейс:** обязательно **http://127.0.0.1:8080** или **http://localhost:8080** (с портом **8080**). Без порта браузер ходит на :80, где приложения нет.
- **Nginx** в `web` проксирует на **`http://host.docker.internal:3000`** (порт **api** должен быть проброшен **`3000:3000`**). У **`web`** в compose задано **`extra_hosts: host.docker.internal:host-gateway`** — так обходится ситуация, когда из контейнера **`web`** не резолвится имя **`api`** (тогда nginx падал / **502** / **connection reset** на **:8080**). Перед стартом nginx **`docker-entrypoint-web.sh`** ждёт **`http://host.docker.internal:3000/health`** до ~90 с; если ответа нет — **выходит с ошибкой**, чтобы не зациклить **`restart: unless-stopped`** на мёртвом nginx. Backend слушает **`0.0.0.0`**. Проверка: `docker compose logs web`, `docker compose ps`.
- **API напрямую** (с хоста): http://localhost:3000 — для отладки или Postman.
- **Логи API (Docker):** в production лог — **JSON**; бизнес-события помечены полем **`event`** (латиница, удобно для фильтра в PowerShell). Примеры: **`auth.register.ok`**, **`auth.login.ok`**, **`auth.login.fail_unknown_user`**, **`auth.login.fail_bad_password`**, **`task.create.ok`**. Фильтр:  
  `docker compose logs api 2>&1 | Select-String "auth.register.ok|auth.login.ok|task.create.ok"`  
  Кириллица в **`Select-String`** на Windows часто не совпадает с кодировкой вывода Docker — используйте **`event`** или смотрите сырой вывод: **`docker compose logs api --tail 50`**.
- **PostgreSQL:** порт `5432`, пользователь/пароль `tasks`/`tasks`, БД `tasks_db`; при первом запуске выполняется `backend/sql/init.sql`.

Остановка: `docker compose down`. Чтобы сбросить данные БД: `docker compose down -v`.

## Frontend

```bash
cd frontend
cp .env.example .env
```

В **локальном** `npm run dev` задайте в `frontend/.env` **`VITE_API_URL=http://localhost:3000`** (флаг **`VITE_DOCKER`** не ставить). В **Docker**-образе `web` включён **`VITE_DOCKER=true`** и пустой `VITE_API_URL` — запросы идут через nginx-прокси.

```bash
npm install
npm run dev
```

Откройте адрес из вывода Vite (обычно `http://localhost:5173`). Сначала откроется редирект на **вход** или **регистрацию**; JWT хранится в `localStorage` и подставляется в запросы к `/tasks` и `/stats` (**React Router**: `/login`, `/register`, `/`).

## GitHub

Инициализация репозитория и первый коммит:

```bash
git init
git add .
git commit -m "Initial prototype: tasks API and React UI"
```

Создайте пустой репозиторий на GitHub и выполните:

```bash
git remote add origin https://github.com/ВАШ_АККАУНТ/ВАШ_РЕПО.git
git branch -M main
git push -u origin main
```

## Запуск для проверки чек-листа

1. Выполнен `init.sql`, в `.env` backend заданы `DATABASE_URL` и `JWT_SECRET`.
2. Терминал 1: PostgreSQL запущен, в `backend/` — `npm run dev`.
3. Терминал 2: в `frontend/` — `npm run dev`.
4. В браузере: регистрация → вход → список только своих задач, статистика, CRUD без перезагрузки страницы; при ответе 401 токен сбрасывается и выполняется переход на вход.
