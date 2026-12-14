# Gupshup

A small community for students and developers: ask a coding question, share what you
are building, and help someone else get unstuck.

**Live site:** <https://gupshup.blacktree-a2b26761.centralindia.azurecontainerapps.io/>

Gupshup started as a learning project and now runs as a real containerized web app. It
has accounts, a feed, questions with accepted answers, project showcases, a member
directory, password recovery, and an API that the browser uses for everything. The same
rules, validation, and permissions apply whether a request comes from the website or
from another API client.

---

## What members can do

- Create an account, log in with an email or username, and manage a profile picture and bio.
- Post a **discussion**, a **question**, or a **project showcase**.
- Add a topic to every post: General, Web development, AI & machine learning, Data &
  databases, or Career & study.
- Attach a demo or repository link to a project post.
- Like posts and reply to them.
- Mark one answer on a question as **accepted**. The question shows as solved in the feed.
- Search posts, filter by topic, and sort by newest, oldest, most liked, or most replies.
- Browse and search the member directory.
- Delete your account from **Account settings** after confirming your password. Your posts,
  replies and likes are removed with it.

The interface is server-rendered HTML with plain JavaScript. There is no frontend build
step: editing a template, CSS file, or `app.js` is enough.

---

## Stack

| Layer | Choice |
| --- | --- |
| Web framework | FastAPI |
| Server | Uvicorn |
| Database | PostgreSQL 16 |
| ORM and migrations | SQLAlchemy 2, Alembic |
| Validation and settings | Pydantic 2, pydantic-settings |
| Authentication | JWT (`python-jose`), bcrypt password hashing |
| Pages | Jinja2 templates |
| Frontend | HTML, CSS, vanilla JavaScript |
| Images | Pillow |
| Tests | Pytest with a real PostgreSQL database |
| Local orchestration | Docker Compose |
| Hosting | Azure Container Apps, GitHub Container Registry |

---

## Run it locally

### Option A: Docker Compose (closest to production)

You need Docker Desktop.

```powershell
Copy-Item .env.example .env
```

Open `.env` and set at least `DATABASE_PASSWORD` and a real `SECRET_KEY`:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Then start the app and its PostgreSQL container:

```powershell
docker compose up --build
```

Open <http://localhost:8000>. On startup the web container waits for PostgreSQL, runs
`alembic upgrade head`, and then starts Uvicorn.

Stop it with `docker compose down`. Add `-v` only when you also want to delete the local
database and uploaded images.

### Option B: Python on your machine

You need Python 3.12+ and a PostgreSQL 16 server. Create an empty database (for example
`socialdb`), then:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

Edit `.env` with your database details and secret key, then:

```powershell
alembic upgrade head
uvicorn app.main:app --reload
```

Useful URLs:

| URL | What it is |
| --- | --- |
| <http://localhost:8000> | Website |
| <http://localhost:8000/docs> | Interactive API documentation |
| <http://localhost:8000/redoc> | Alternative API reference |
| <http://localhost:8000/health> | App and database health check |

The health endpoint returns `{"status":"ok","database":"ok"}` only when PostgreSQL is
reachable.

---

## Configuration

Settings come from environment variables, and locally from `.env`. The full list is in
[`app/config.py`](app/config.py) and [`.env.example`](.env.example). The ones you will
actually touch:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — | Full PostgreSQL URL. Use this on Azure instead of the five values below. |
| `DATABASE_HOSTNAME` / `DATABASE_PORT` / `DATABASE_NAME` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` | — | Local database connection. |
| `SECRET_KEY` | required | Signs JWT access tokens. Use a long random value. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Login token lifetime. |
| `APP_NAME` | `Gupshup` | Name shown in the interface and API title. |
| `APP_BASE_URL` | `http://localhost:8000` | Used to build password-reset links. Set it to the real HTTPS URL. |
| `ENVIRONMENT` | `development` | Label for the running environment. |
| `CORS_ORIGINS` | local URLs | Only needed for other browser clients; the website is same-origin. |
| `EMAIL_BACKEND` | `console` | `console` prints reset links to the log; `smtp` sends real email. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USERNAME` / `SMTP_PASSWORD` / `SMTP_USE_TLS` | — | SMTP settings when `EMAIL_BACKEND=smtp`. |
| `MEDIA_DIR` | `media` | Where profile pictures are stored. |
| `MAX_UPLOAD_MB` | `5` | Maximum profile picture size. |

Generate a secret key with:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Do not commit `.env` or real credentials.

---

## Tests

The suite runs against a separate PostgreSQL database (the name gets a `_test` suffix and
is created automatically). SQLite is not used, because the app relies on PostgreSQL
behaviour such as timezone-aware timestamps and partial indexes.

```powershell
pytest
```

Current coverage: **65 tests**, including registration and login, the failed-login
throttle, profiles and image uploads, password reset, account deletion, drafts and
visibility, post types and topics, accepted answers, voting, comments, member search,
pagination, HTML pages, security headers, health checks, and a check that Alembic
migrations produce the same schema as the SQLAlchemy models.

GitHub Actions runs the same suite on every push to `main` and on pull requests
([`.github/workflows/test.yml`](.github/workflows/test.yml)).

To point tests at a specific database:

```powershell
$env:TEST_DATABASE_URL = "postgresql+psycopg://postgres:password@localhost:5432/socialdb_test"
pytest
```

---

## API

All JSON routes are documented at `/docs`. Protected routes need a bearer token:

```http
Authorization: Bearer <access-token>
```

| Area | Endpoints |
| --- | --- |
| Auth | `POST /login`, `POST /forgot-password`, `POST /reset-password` |
| Users | `POST /users/`, `GET /users/`, `GET /users/me`, `PATCH /users/me`, `DELETE /users/me`, `POST /users/me/password`, `POST/DELETE /users/me/picture`, `GET /users/{username}` |
| Posts | `POST /posts/`, `GET /posts/`, `GET /posts/{id}`, `PUT /posts/{id}`, `DELETE /posts/{id}` |
| Votes | `POST /vote/` |
| Comments | `GET/POST /posts/{post_id}/comments`, `POST /comments/{id}/accept`, `DELETE /comments/{id}` |
| System | `GET /health` |

`POST /posts/` accepts `kind` (`discussion`, `question`, `project`), `topic` (`general`,
`web-dev`, `ai-ml`, `data`, `career`), and an optional `project_url`.

`GET /posts/` supports `limit`, `skip`, `search`, `owner`, `kind`, `topic`, and `sort`
(`newest`, `oldest`, `top`, `discussed`). List endpoints return `X-Total-Count` so the
interface can paginate without downloading everything.

Login uses the OAuth2 form format with `username` and `password`. The `username` field
accepts either a username or an email address. `DELETE /users/me` asks for the account
password in the body: `{"password": "..."}`.

### Web pages

| URL | Page |
| --- | --- |
| `/` | Community feed; `?kind=question` and `?kind=project` switch the view |
| `/post/{id}` | Post detail and replies |
| `/members` | Member directory |
| `/u/{username}` | Member profile |
| `/account` | Profile, picture, and password settings |
| `/login`, `/register` | Authentication |
| `/forgot-password`, `/reset-password` | Password recovery |

---

## How the app is put together

The browser pages are deliberately thin. HTML comes from Jinja2; the page JavaScript
calls the same JSON API that external clients use. Authentication, visibility rules,
validation, and ownership checks live in the API layer, in one place.

```text
Browser
   │
   ├── HTML page (Jinja2)
   └── fetch() ──► FastAPI router ──► Pydantic validation
                         │
                         ├── authorization checks
                         ├── SQLAlchemy session
                         └── PostgreSQL
```

```text
app/
├── main.py              app setup, security headers, static/media mounts, health
├── config.py            environment-backed settings
├── database.py          engine, connection pool, session
├── models.py            users, posts, votes, comments, reset tokens
├── schemas.py           request and response models
├── oauth2.py            JWT creation and current-user dependency
├── dependencies.py      shared post visibility rules
├── ratelimit.py         failed-login throttle
├── mailer.py            console and SMTP email
├── images.py            image validation and resizing
├── storage.py           profile picture storage
├── utils.py             password hashing and normalization
├── routers/             auth, users, posts, comments, vote, pages
├── templates/           Jinja2 pages
└── static/              style.css, app.js, images
alembic/versions/        database migrations
tests/                   PostgreSQL-backed pytest suite
Dockerfile               application image
docker-compose.yml       local app + PostgreSQL
docker-entrypoint.sh     migrations, then Uvicorn
.github/workflows/       tests and container publishing
```

### Data model

```text
users
 ├──< posts
 ├──< comments
 ├──< votes >── posts
 └──< password_reset_tokens
```

- `users`: email, case-insensitive unique username, bcrypt password, bio, picture, created time.
- `posts`: title, content, kind, topic, optional project link, published flag, owner, created time.
- `votes`: composite `(user_id, post_id)` key, so one like per member per post.
- `comments`: content, post, author, accepted flag, created time. A partial unique index
  allows at most one accepted answer per post.
- `password_reset_tokens`: SHA-256 token hash, owner, expiry, created time.

Feed, topic, profile, and reply queries have composite indexes that match their sort
order. List endpoints are paginated and capped.

---

## Security

Implemented:

- bcrypt password hashes; passwords are never stored or returned.
- Identical error for an unknown account and a wrong password.
- JWT bearer tokens with an expiry.
- Failed-login throttle: 8 failed attempts per IP and account in 15 minutes. The same
  limit covers password confirmation when deleting an account.
- Account deletion requires the current password and removes the member's posts, replies
  and likes through database cascades.
- Password-reset tokens are random, stored only as hashes, expire, and work once.
- Reset requests return the same response whether the email exists or not.
- Draft posts are invisible to everyone except their owner.
- Uploads are verified by decoded image format, size, and pixel count, then re-encoded.
- Profile pictures get generated filenames and are served from a separate `/media` path.
- Content Security Policy, `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`.
- User text is rendered with `textContent`, never `innerHTML`, in the browser client.

Known limitations to address before treating this as a large public service:

- The JWT is kept in `localStorage`. HttpOnly, Secure, SameSite cookies with CSRF
  protection would be stronger.
- Profile pictures are stored on the container's local disk. Use Azure Blob Storage or
  another object store before running more than one replica.
- The login throttle is in memory, so each worker or replica has its own counter.
- There is no email verification, moderation queue, or report/block flow yet.
- Password-reset email uses `console` by default; configure SMTP for real users.

---

## Deploying to Azure

The live app runs on **Azure Container Apps**:

- Resource group: `gupshup-rg`
- Container App: `gupshup`
- Region: Central India

A push to `main` does **not** update Azure by itself. The sequence is:

1. **Build and publish the image.** Every push to `main` runs
   [`publish-container.yml`](.github/workflows/publish-container.yml). It publishes:

   ```text
   ghcr.io/mahtabhussainofficial/gupshup-community:latest
   ghcr.io/mahtabhussainofficial/gupshup-community:<full-commit-sha>
   ```

   Wait for the workflow to finish successfully in the repository's **Actions** tab. The
   first time, make the GHCR package public under **Packages → Package settings** so Azure
   can pull it.

2. **Point the Container App at the new image.** In Azure Cloud Shell (Bash):

   ```bash
   IMAGE_TAG="<full-commit-sha-from-the-successful-run>"
   az containerapp update \
     --name gupshup \
     --resource-group gupshup-rg \
     --image "ghcr.io/mahtabhussainofficial/gupshup-community:${IMAGE_TAG}"
   ```

   The container runs `alembic upgrade head` on startup, so database changes apply
   automatically.

3. **Check it:**

   ```bash
   FQDN="$(az containerapp show --name gupshup --resource-group gupshup-rg \
     --query 'properties.configuration.ingress.fqdn' --output tsv)"
   curl -fsS "https://${FQDN}/health"
   ```

   Expected: `{"status":"ok","database":"ok"}`.

Required Container App environment variables:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Azure PostgreSQL connection string with `?sslmode=require` |
| `SECRET_KEY` | Long random value; keep it in Container App secrets |
| `APP_BASE_URL` | Public HTTPS URL, used in reset links |
| `ENVIRONMENT` | `production` |
| `EMAIL_BACKEND` | `smtp` for real password-reset email |
| `SMTP_*` / `EMAIL_FROM` | SMTP credentials when email is enabled |
| `WEB_CONCURRENCY` | Optional; default `1`. Each worker opens its own DB pool. |

See [`DEPLOY_AZURE.md`](DEPLOY_AZURE.md) for the full first-time Azure setup, cost notes,
and cleanup commands.

---

## Capacity

The design targets roughly **500 registered members** with normal daily traffic. That is
a community size, not 500 people posting at the same moment.

What is in place for that size:

- Every list endpoint is paginated and capped: posts default to 10 (max 50), members to
  24 (max 50), comments to 50.
- Composite indexes cover feed, topic, profile, and reply queries.
- `X-Total-Count` lets the interface hide "Load more" without fetching every row.
- Route handlers that touch the database are synchronous `def` functions, so FastAPI runs
  them in its thread pool.
- The SQLAlchemy pool uses `pool_pre_ping` and is sized at 5 connections with 10 overflow
  per process.

If traffic grows beyond that:

1. Load-test with realistic concurrency instead of guessing.
2. Raise `WEB_CONCURRENCY` or add replicas, and keep the pool size within PostgreSQL's
   connection limit.
3. Move media to Azure Blob Storage before adding replicas.
4. Add a small cache only for repeated counts or hot feeds.

Do not raise pagination limits to "support more users"; that usually makes the site slower.

---

## Roadmap

Ideas that would make sense next, in roughly the order they become useful:

- Follow other members and build a personalised feed.
- Notifications for replies, accepted answers, and likes.
- Email verification and a simple moderation/report flow.
- Refresh tokens or cookie-based sessions.
- Object storage and a CDN for profile pictures.
- Full-text search when the post table is large enough to need it.

---

## License

MIT. See [LICENSE](LICENSE).
