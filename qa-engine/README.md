# QA Context Engine

The engine runs a Next.js frontend, Fastify API, and PostgreSQL database with
Docker Compose. The prompt library is expected at `../qa-prompt-system`.

## Prerequisites

- Docker Desktop with the Linux container engine running
- Docker Compose v2 (`docker compose`)

## Start the application

Run these commands from the `qa-engine` directory:

```powershell
Copy-Item .env.example .env
```

For a new local install, replace `APP_ENCRYPTION_SECRET` with a random value
of at least 32 characters. Keep it unchanged afterward: saved API tokens are
encrypted with this key. Keep `POSTGRES_PASSWORD` URL-safe (letters, numbers,
and underscores). The example values are for local development only.

Start the application:

```powershell
docker compose up --build
```

On startup, Compose waits for PostgreSQL, applies pending migrations, imports
the prompt modules if the database is empty, starts the Chromium browser service,
and then starts the API and UI.
Open <http://localhost:3000>. The API health check is at
<http://localhost:4000/api/health>.

Add an API key for your chosen provider in the app's **Settings** page before
starting a chat session.

## AI providers

The chat supports Anthropic, OpenAI, Google Gemini, and OpenAI-compatible
Chat Completions endpoints. Add credentials in **Settings**, then choose the
provider and model for each new session. The Settings page also sets the
default for new sessions.

Enter the model ID accepted by your provider. For an OpenAI-compatible service,
set its API base URL in Settings; the engine appends `/chat/completions` and
expects server-sent event streaming. For Ollama running on the host while the
engine runs in Docker, use `http://host.docker.internal:11434/v1`. Local
endpoints can omit an API key.

## Test automation

Open **Automation** to add a test case with its target URL and plain-language
instructions. Generate a reviewed Playwright step plan with your default AI
provider, run it in headless Chromium, and approve a passing script to mark the
case automated. Runs and per-step results are retained in the database.
Automation executes only supported browser actions from a validated step plan;
it does not run arbitrary generated JavaScript. Use this feature only against
applications you are authorized to test. Docker Compose starts the isolated
browser service; for local backend development, set `PLAYWRIGHT_WS_ENDPOINT`
to a compatible Playwright browser server.

## Common commands

```powershell
# Follow service logs
docker compose logs -f backend

# Check service status
docker compose ps

# Stop services; the database volume is preserved
docker compose down

# Apply migrations manually (also runs automatically on startup)
docker compose exec backend npm run db:migrate

# Re-import prompt files after changing qa-prompt-system
docker compose exec backend npm run db:seed
```

The regular seed command synchronizes changed source files into the database,
so it can replace edits made to modules in the web UI. The automatic
`db:seed-if-empty` startup step does not overwrite existing modules.

To delete the local database and start over:

```powershell
docker compose down -v
```

**Warning:** `docker compose down -v` permanently deletes the local PostgreSQL
volume and all stored sessions, settings, integrations, and module edits.

## Database migrations

Edit the Drizzle schema in `backend/src/db/schema.ts`, then generate a migration
from the `qa-engine` directory:

```powershell
docker compose exec backend npm run db:generate
```

Commit the generated files under `backend/src/db/migrations`. The migration is
applied automatically the next time the backend starts. To apply it immediately,
run `docker compose exec backend npm run db:migrate`.

## Troubleshooting

- If Compose cannot connect to Docker, start Docker Desktop and wait for the
  engine to finish starting. Verify with `docker info`.
- If the frontend is unavailable while services are starting, check
  `docker compose ps` and `docker compose logs -f backend`.
- If module seeding fails, confirm that `../qa-prompt-system` exists and contains
  `master_template.txt` plus the module directories.
- If you change `.env`, recreate the services with `docker compose up --build`.

This Compose configuration is for local development, not production deployment.
