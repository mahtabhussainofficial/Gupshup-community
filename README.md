# Gupshup

### A community for students and developers to learn and build together

Gupshup is a community platform where students and developers ask coding questions, share projects and works in progress, and help each other get unstuck. Members can create accounts, post discussions, mark the answer that solved a question, browse topic-based feeds, and discover other members.

The web experience and the JSON API share the same authentication, validation, authorization, and database layers, so business rules are not duplicated across clients.

> **Project status:** Gupshup is a working learning and portfolio project with local Docker support, PostgreSQL-backed tests, database migrations, and an Azure deployment guide. Review the production limitations before using it for a public, high-traffic deployment.

---

## Contents

- [Highlights](#highlights)
- [Technology stack](#technology-stack)
- [How the application works](#how-the-application-works)
- [Feature overview](#feature-overview)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Docker development](#docker-development)
- [Testing](#testing)
- [API overview](#api-overview)
- [Web pages](#web-pages)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [Security and privacy](#security-and-privacy)
- [Database migrations](#database-migrations)
- [Azure deployment](#azure-deployment)
- [Production considerations](#production-considerations)
- [Development workflow](#development-workflow)
- [Roadmap ideas](#roadmap-ideas)
- [License](#license)

---

## Highlights

- **Full-stack FastAPI application** with one codebase for frontend pages and REST-style JSON endpoints.
- **Question-and-answer discussions**: post a question, collect answers, and mark the accepted solution.
- **Topic-based community feeds** for web development, AI/ML, data, and career/study, plus project showcases with demo links.
- **Member directory** with username search and paginated profiles.
- **JWT bearer authentication** with login by either email address or username.
- **Post publishing workflow** with published posts and owner-only drafts.
- **Social interactions** including likes, comments, post search, sorting, and pagination.
- **Profile management** with bios, case-insensitive unique usernames, and validated profile pictures.
- **Password recovery** with expiring, single-use reset links and pluggable email delivery.
- **PostgreSQL-first persistence** using SQLAlchemy and Alembic, with composite indexes for feed, topic, profile, and reply queries.
- **Secure media handling** with image format validation, size limits, pixel limits, resizing, and randomized filenames.
- **Responsive server-rendered UI** using Jinja2 templates, CSS, and vanilla JavaScript.
- **Operational health endpoint** for Docker, Azure App Service, and monitoring integrations.
- **Real PostgreSQL test suite** instead of SQLite substitutes, ensuring database-specific behavior is exercised.
- **Containerized local environment** with PostgreSQL, persistent volumes, automatic migrations, and one-command startup.

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend framework | FastAPI |
| ASGI server | Uvicorn |
| Database | PostgreSQL 16 |
| ORM and database access | SQLAlchemy 2 |
| Schema migrations | Alembic |
| Validation and settings | Pydantic 2, Pydantic Settings |
| Authentication | JWT via `python-jose`, bcrypt password hashing |
| HTML rendering | Jinja2 |
| Frontend | HTML, CSS, vanilla JavaScript |
| Image processing | Pillow |
| Email | Console backend for development or SMTP |
| Testing | Pytest, HTTPX, FastAPI `TestClient` |
| Local orchestration | Docker Compose |
| Cloud deployment | Azure App Service, Azure Container Apps, and Azure Database for PostgreSQL |

---

## How the application works

Gupshup follows a simple layered architecture:

1. **Browser or API client** sends a request.
2. **FastAPI router** authenticates the request and applies endpoint-level authorization.
3. **Pydantic schema** validates incoming data and shapes outgoing responses.
4. **SQLAlchemy session** reads or writes PostgreSQL data.
5. **Response layer** returns JSON to API clients or renders a Jinja2 page for the browser.

The HTML pages are intentionally thin. The browser JavaScript calls the same API exposed to external clients, which keeps permissions, visibility rules, validation, and response behavior consistent.

### Request flow

```text
Browser / API client
        |
        v
FastAPI application
        |
        +--> Authentication and shared dependencies
        |
        +--> Pydantic validation
        |
        +--> Router business rules
        |
        +--> SQLAlchemy session
                    |
                    v
              PostgreSQL
```

---

## Feature overview

### Accounts and authentication

- Register with an email address, username, and password.
- Log in using either username or email.
- Receive a short-lived JWT access token.
- Change the current password after confirming the old password.
- Request a password-reset link without revealing whether an email is registered.
- Reset a password using a secure, expiring, single-use token.

### Posts

- Create, edit, and delete your own posts.
- Publish immediately or save a draft.
- Drafts remain invisible to other users and behave like not-found resources when accessed by unauthorized users.

### Discussions and questions

- Choose a post type: discussion, question, or project showcase.
- Attach a topic — general, web development, AI/ML, data, or career/study — so the feed can be filtered.
- Project showcases can include an optional validated demo/repository link.
- Ask a question and mark one reply as the accepted answer; accepting a different answer moves the badge, and solved questions are marked in the feed.
- Browse posts with:
  - text search across title and content;
  - filtering by owner, type, and topic;
  - newest, oldest, top-voted, or most-discussed sorting;
  - bounded pagination;
  - total-result information through the `X-Total-Count` response header.

### Likes and comments

- Like a visible post once.
- Remove your own like.
- View and add comments on visible posts.
- On questions, the question author can accept or unaccept a reply as the answer.
- A comment can be deleted by its author or by the owner of the related post.
- Post responses include vote count, comment count, and whether the current user has voted.

### Profiles and media

- View a user profile and published-post count.
- Update username and bio.
- Upload, replace, or remove a profile picture.
- Accept JPEG, PNG, and WebP uploads.
- Convert accepted images into normalized 400×400 JPEG files.

---

## Quick start

### Prerequisites

For native Windows development:

- Python 3.12 or newer
- PostgreSQL 16 running locally
- PowerShell

For the containerized workflow:

- Docker Desktop with Docker Compose

### 1. Create and activate a virtual environment

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell blocks activation for the current session, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
```

### 2. Install dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
```

### 3. Configure environment variables

Create a `.env` file in the repository root. At minimum, configure:

```dotenv
DATABASE_HOSTNAME=localhost
DATABASE_PORT=5432
DATABASE_NAME=socialdb
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=your-postgres-password
SECRET_KEY=replace-with-a-long-random-secret
```

For a development password-reset flow, the default `EMAIL_BACKEND=console` is convenient: the reset link is printed in the terminal running Uvicorn. See [Configuration](#configuration) for all supported settings.

### 4. Apply database migrations

```powershell
alembic upgrade head
```

### 5. Start the development server

```powershell
uvicorn app.main:app --reload
```

Open:

- Website: <http://localhost:8000>
- Interactive Swagger UI: <http://localhost:8000/docs>
- ReDoc: <http://localhost:8000/redoc>
- Health check: <http://localhost:8000/health>

The health endpoint returns a successful response only when the application can reach PostgreSQL:

```json
{
  "status": "ok",
  "database": "ok"
}
```

---

## Configuration

Settings are loaded from environment variables and `.env` through `pydantic-settings`. Environment variable names are case-insensitive.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — | Full PostgreSQL URL; useful for Azure and hosted environments |
| `DATABASE_HOSTNAME` | empty | Local PostgreSQL host |
| `DATABASE_PORT` | `5432` | Local PostgreSQL port |
| `DATABASE_NAME` | empty | Local database name |
| `DATABASE_USERNAME` | empty | Local database username |
| `DATABASE_PASSWORD` | empty | Local database password |
| `SECRET_KEY` | required | Secret used to sign JWTs |
| `ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | JWT lifetime |
| `APP_NAME` | `Gupshup` | Application/API title |
| `ENVIRONMENT` | `development` | Runtime environment label |
| `APP_BASE_URL` | `http://localhost:8000` | Base URL used in reset links |
| `CORS_ORIGINS` | local URLs | Comma-separated origins allowed for external browser clients |
| `RESET_TOKEN_EXPIRE_MINUTES` | `30` | Password-reset token lifetime |
| `MEDIA_DIR` | `media` | Directory used for profile pictures |
| `MAX_UPLOAD_MB` | `5` | Maximum profile-picture upload size |
| `EMAIL_BACKEND` | `console` | `console` for terminal output or `smtp` for real email |
| `EMAIL_FROM` | `no-reply@gupshup.local` | Sender address |
| `SMTP_HOST` | empty | SMTP server hostname |
| `SMTP_PORT` | `587` | SMTP server port |
| `SMTP_USERNAME` | empty | SMTP username |
| `SMTP_PASSWORD` | empty | SMTP password |
| `SMTP_USE_TLS` | `true` | Enable SMTP TLS |

### Generating a strong secret key

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Never commit `.env`, passwords, SMTP credentials, or production secrets to source control.

### Email backends

The console backend requires no setup and prints reset messages to the server log:

```dotenv
EMAIL_BACKEND=console
```

To send real messages, configure SMTP:

```dotenv
EMAIL_BACKEND=smtp
EMAIL_FROM=no-reply@example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=your-smtp-user
SMTP_PASSWORD=your-smtp-password
SMTP_USE_TLS=true
```

---

## Docker development

Docker Compose starts an application container and a PostgreSQL 16 container. Database and media data are stored in named volumes.

1. Install Docker Desktop.
2. Ensure `.env` contains `DATABASE_PASSWORD` and `SECRET_KEY`.
3. Start the stack:

```powershell
docker compose up --build
```

4. Open <http://localhost:8000>.
5. Stop the stack:

```powershell
docker compose down
```

The web container waits for PostgreSQL to become healthy, runs `alembic upgrade head`, and then starts Uvicorn. To remove the persisted local database and media volumes as well:

```powershell
docker compose down -v
```

The `-v` option is destructive for local development data; do not use it when you need to preserve the database.

---

## Testing

Install development dependencies and run:

```powershell
pytest
```

The test suite uses a real PostgreSQL database because this project relies on PostgreSQL-specific behavior such as timezone-aware timestamps, database functions, and case-insensitive indexes. By default, tests target a separate database whose name ends with `_test`.

To point tests at a dedicated database explicitly:

```powershell
$env:TEST_DATABASE_URL = "postgresql+psycopg://postgres:password@localhost:5432/socialdb_test"
pytest
```

### Test coverage areas

- Account registration, login, and user profile behavior
- Password changes and password-reset lifecycle
- Post visibility, drafts, ownership, editing, and deletion
- Post types, topics, project links, and filtered feeds
- Accepted answers and authorization rules for questions
- Member directory search, ordering, and pagination
- Search, sorting, pagination, and count headers
- Voting and duplicate-vote handling
- Comment creation, visibility, and deletion permissions
- HTML pages, static assets, and health checks
- Profile-picture validation and storage behavior

---

## API overview

All JSON API routes are documented automatically at `/docs` and `/redoc`. Protected routes require:

```http
Authorization: Bearer <access-token>
```

### Authentication

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/login` | Authenticate with username/email and password; returns a JWT |
| `POST` | `/forgot-password` | Request a password-reset email |
| `POST` | `/reset-password` | Set a new password using a reset token |

`/login` uses the OAuth2 form format with `username` and `password`. The `username` field accepts either a username or an email address.

### Users and profiles

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/users/` | Register a new user |
| `GET` | `/users/` | List members with username search and pagination |
| `GET` | `/users/me` | Read the authenticated user |
| `PATCH` | `/users/me` | Update the authenticated user's username or bio |
| `POST` | `/users/me/password` | Change the authenticated user's password |
| `POST` | `/users/me/picture` | Upload or replace a profile picture |
| `DELETE` | `/users/me/picture` | Remove the profile picture |
| `GET` | `/users/{username}` | Read a public user profile |

### Posts

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/posts/` | Create a post or draft |
| `GET` | `/posts/` | List visible posts |
| `GET` | `/posts/{id}` | Read one visible post |
| `PUT` | `/posts/{id}` | Update an owned post |
| `DELETE` | `/posts/{id}` | Delete an owned post |

`POST /posts/` accepts `kind` (`discussion`, `question`, `project`), `topic` (`general`, `web-dev`, `ai-ml`, `data`, `career`), and an optional `project_url` for project showcases.

`GET /posts/` supports `limit`, `skip`, `search`, `owner`, `kind`, `topic`, and `sort` query parameters. Supported sort values are `newest`, `oldest`, `top`, and `discussed`. The endpoint returns `X-Total-Count`.

### Votes and comments

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/vote/` | Add or remove a vote using the request direction |
| `GET` | `/posts/{post_id}/comments` | List comments for a visible post |
| `POST` | `/posts/{post_id}/comments` | Add a comment |
| `POST` | `/comments/{comment_id}/accept` | Accept or unaccept a reply on your question |
| `DELETE` | `/comments/{comment_id}` | Delete a comment as its author or post owner |

### System

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Verify application and database availability |

---

## Web pages

The same FastAPI process serves the browser experience:

| URL | Page |
| --- | --- |
| `/` | Community feed (all, questions, or projects via `?kind=`) |
| `/login` | Login |
| `/register` | Registration |
| `/forgot-password` | Password-reset request |
| `/reset-password` | Password-reset form |
| `/account` | Account settings |
| `/members` | Member directory |
| `/post/{post_id}` | Post detail |
| `/u/{username}` | User profile |

Static assets are served under `/static`, and uploaded profile media is served under `/media`.

---

## Project structure

```text
.
├── app/
│   ├── main.py                 # FastAPI app, middleware, static mounts, health check
│   ├── config.py               # Environment-backed settings
│   ├── database.py             # SQLAlchemy engine, session, and declarative base
│   ├── models.py               # Users, posts, votes, comments, reset-token tables
│   ├── schemas.py              # Pydantic request and response models
│   ├── oauth2.py               # JWT creation and authenticated-user dependency
│   ├── dependencies.py         # Shared visibility and authorization dependencies
│   ├── mailer.py               # Console and SMTP email delivery
│   ├── images.py               # Image validation and normalization
│   ├── storage.py              # Profile-picture filesystem storage
│   ├── utils.py                # Password hashing and normalization helpers
│   ├── routers/
│   │   ├── auth.py             # Login and password reset
│   │   ├── users.py            # Registration and profile management
│   │   ├── posts.py            # Post CRUD, search, sorting, pagination
│   │   ├── comments.py         # Comment operations
│   │   ├── vote.py             # Like/unlike operations
│   │   └── pages.py            # Jinja2 page routes
│   ├── templates/              # Jinja2 HTML templates
│   └── static/
│       ├── css/style.css       # Application styles
│       ├── js/app.js           # Browser API integration
│       └── img/                # Default avatar and image assets
├── alembic/
│   └── versions/               # Versioned database migrations
├── tests/                      # PostgreSQL-backed Pytest suite
├── media/                      # Local uploaded profile pictures
├── Dockerfile                  # Application image
├── docker-compose.yml          # Local app + PostgreSQL stack
├── docker-entrypoint.sh        # Container migration/startup entrypoint
├── startup.sh                  # Azure App Service startup command
├── DEPLOY_AZURE.md             # Step-by-step Azure deployment guide
├── requirements.txt            # Runtime dependencies
├── requirements-dev.txt        # Runtime plus test dependencies
├── alembic.ini                 # Alembic configuration
└── pytest.ini                  # Pytest configuration
```

The local `venv/` directory is an environment artifact and should not be treated as application source code.

---

## Data model

The relational model is intentionally small and focused:

```text
Users
  ├──< Posts
  ├──< Comments
  ├──< Votes >── Posts
  └──< PasswordResetToken
```

### Main tables

- **`users`** — email, case-insensitive unique username, password hash, bio, profile-picture filename, and creation timestamp.
- **`posts`** — title, content, type (`discussion`, `question`, `project`), topic, optional project link, publication state, owner, and creation timestamp.
- **`votes`** — composite user/post key so a user can vote on a post only once.
- **`comments`** — comment content, post, author, accepted-answer flag, and creation timestamp. A partial unique index guarantees at most one accepted answer per post.
- **`password_reset_tokens`** — hashed reset token, owner, expiry time, and creation timestamp.

Posts and replies have composite indexes on `(created_at, id)`, `(kind, created_at, id)`, `(topic, created_at, id)`, `(owner_id, created_at, id)`, and `(post_id, created_at, id)` so paginated feeds and threaded reads stay stable as the community grows.

Posts, comments, votes, and reset tokens use cascading foreign keys where appropriate so deleted users and posts do not leave orphaned interaction records.

---

## Security and privacy

The project includes several defensive measures:

- Passwords are stored as bcrypt hashes, never as plaintext.
- Login uses the same generic error for an unknown account and a wrong password.
- User emails are not exposed in post responses.
- Password-reset requests return the same response whether or not an account exists.
- Reset tokens are generated from the operating system's secure random source.
- Only a SHA-256 hash of a reset token is stored in PostgreSQL.
- Reset tokens expire and are invalidated after use; requesting a new link removes older unused links.
- Profile uploads are checked by their decoded image format rather than their filename.
- Upload size and pixel-count limits reduce memory and decompression-bomb risk.
- Stored profile images use generated filenames and are re-encoded as clean JPEG files.
- Draft visibility is enforced at the API layer.
- Security response headers include Content Security Policy, `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`.
- User-provided text is rendered without unsafe `innerHTML` usage in the browser client.

### Important production note

The browser currently keeps the JWT in `localStorage` for simplicity. For a higher-security public deployment, consider HttpOnly, Secure, SameSite cookies, CSRF protection, rate limiting, centralized media storage, stronger observability, and a token revocation strategy.

---

## Database migrations

Apply all migrations:

```powershell
alembic upgrade head
```

Create a new migration after changing SQLAlchemy models:

```powershell
alembic revision --autogenerate -m "describe the schema change"
```

Review autogenerated migrations carefully before applying them. To inspect the current migration:

```powershell
alembic current
```

To see migration history:

```powershell
alembic history
```

---

## Azure deployment

The project can run on Azure App Service or Azure Container Apps. The App Service guide is in [`DEPLOY_AZURE.md`](./DEPLOY_AZURE.md). The live community demo runs as a Docker container in Azure Container Apps:

<https://gupshup.blacktree-a2b26761.centralindia.azurecontainerapps.io/>

### Publish an image and update the live Container App

A GitHub push by itself does **not** update Azure. The app runs a container image, so the source must first be built and published, then the Azure app must be pointed at that image. This repository includes a GitHub Actions workflow at [`.github/workflows/publish-container.yml`](./.github/workflows/publish-container.yml) which builds the image and publishes it to GitHub Container Registry (GHCR). It uses GitHub's built-in token—no Docker Hub login, PAT, or new paid Azure registry is needed.

#### Publish the image

1. In the GitHub repository, open **Settings → Actions → General → Workflow permissions** and allow **Read and write permissions** so the workflow can publish packages.
2. Push to `main` or manually run **Publish Gupshup container** from the **Actions** tab. Wait for the run to succeed. It publishes a `latest` image and an immutable image tagged with the commit's full SHA.
3. The first run creates a GHCR package. Open the package under the GitHub account's **Packages** page, go to **Package settings**, and change its visibility to **Public**. Azure must be able to pull the image anonymously.

#### Roll out the image in Azure

1. Open the `gupshup` Container App in Azure Portal and start **Cloud Shell** (Bash). The app is in resource group `gupshup-rg`; Cloud Shell is already signed in to your Azure account.
2. Copy the full image tag/commit SHA from the successful GitHub Actions run's summary, then run:

   ```bash
   IMAGE_TAG="<full-commit-sha-from-the-successful-run>"
   az containerapp update \
     --name gupshup \
     --resource-group gupshup-rg \
     --image "ghcr.io/mahtabhussainofficial/gupshup-community:${IMAGE_TAG}"
   ```

   This updates the existing app to a new revision and keeps its database settings. Make sure the GHCR package is public before deploying.

3. Check that the app is healthy, then open the site and hard-refresh with **Ctrl+Shift+R**:

   ```bash
   FQDN="$(az containerapp show --name gupshup --resource-group gupshup-rg --query 'properties.configuration.ingress.fqdn' --output tsv)"
   curl -fsS "https://${FQDN}/health"
   ```

   Expected health response: `{"status":"ok","database":"ok"}`.

The GitHub workflow builds and publishes an image on every push to `main`; updating the Azure Container App revision is a separate step above. Keep production secrets out of Git, use a unique `SECRET_KEY`, and set `APP_BASE_URL` to the real HTTPS URL.

---

## Production considerations

### Capacity for a 500-member community

The current design targets a community of roughly **500 registered members** with normal daily traffic, not 500 people posting at the same second. The parts that matter at that size are already in place:

- Every list endpoint is paginated and capped (`limit` is bounded; posts default to 10, members to 24, replies to 50).
- Feed, topic, profile, and reply queries have composite indexes that match their sort order.
- The browser loads lists page by page; it never downloads the whole community in one request.
- `GET /posts/` and `GET /users/` return `X-Total-Count` so the UI can hide "Load more" without fetching everything.
- Routes use synchronous `def` handlers, so FastAPI runs database work in its thread pool instead of blocking the event loop.
- The SQLAlchemy engine uses `pool_pre_ping=True`, which recovers from connections closed by Azure idle timeouts.

If traffic later grows past that assumption, the next steps are to load-test with realistic concurrency, add `WEB_CONCURRENCY`/more replica workers, size the PostgreSQL connection pool to the plan's connection limit, and consider a small cache for repeated feed counts. Do not raise pagination limits to "handle more users"; that usually makes things slower.

Before treating this project as a public production service, address the following:

- Add login and password-reset rate limiting.
- Use HttpOnly secure cookies or another hardened token-storage strategy.
- Move profile pictures to durable object storage such as Azure Blob Storage.
- Add structured logs, metrics, tracing, and alerting.
- Add background processing for email and other slow tasks.
- Add automated backups and a tested restore procedure.
- Add a reverse proxy or managed TLS termination appropriate to the hosting platform.
- Review CORS origins and do not use wildcard origins with credentials.
- Load-test the expected concurrent traffic before a public launch.
- Rotate secrets through a managed secret store rather than checked-in configuration.
- Add CI checks for tests, migrations, dependency vulnerabilities, and container builds.

---

## Development workflow

1. Create or activate the virtual environment.
2. Install `requirements-dev.txt`.
3. Configure `.env`.
4. Start PostgreSQL, or use `docker compose up --build`.
5. Apply migrations with `alembic upgrade head`.
6. Make focused changes in the relevant router, schema, model, or template.
7. Run the targeted tests, then the full suite with `pytest`.
8. Review generated migrations and API behavior before opening a pull request.

When adding an endpoint:

- define request and response schemas;
- enforce authentication and ownership rules explicitly;
- add a route-level test for success and authorization failures;
- document the endpoint in this README if it changes the public API;
- update migrations when the data model changes.

---

## Roadmap ideas

Potential future improvements include:

- Follow/follower relationships and personalized feeds
- Notifications for likes, comments, and password events
- Refresh tokens and server-side token revocation
- Moderation, reporting, and content-management tools
- Real-time notifications with WebSockets
- Object storage for media and CDN delivery
- Search indexing for larger datasets
- CI/CD automation and preview deployments
- Accessibility and internationalization improvements

These are ideas, not promises of currently implemented functionality.

---

## License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
