# WF-2: Framework Setup (TF)

> **Workflow Code**: `WF-2` · `TF`
> **Primary Role**: TAE · **Approving Role**: QL
> **Trigger**: `TF` · `TAE-TF` · "set up framework" · "scaffold project"
> **ISO 29119-2**: TP-5 (Test Implementation), TP-6 (Test Environment Setup)
> **ISO 25010**: Maintainability (Modularity, Reusability, Testability), Portability

---

## Purpose

Generate a production-ready test framework scaffold. All configuration files must be complete with inline comments — zero TODOs or placeholder text allowed.

---

## Phase 1 — Discovery

Ask the following questions (skip any the user has pre-answered):

1. Language/runner? (pytest — default; unittest / nose2 for legacy codebases)
2. UI framework? (Playwright — default; Selenium / Cypress for existing setups)
3. API testing? (httpx — default for async; requests for sync-only)
4. Target environments? (local / Docker / cloud)
5. Reporting preference? (Allure / pytest-html / custom)
6. CI/CD platform? (GitHub Actions / GitLab CI / Azure DevOps / Jenkins)
7. Package manager? (uv — recommended for new projects; pip/poetry for existing)
8. Contract testing required? (Pact / Schemathesis — for microservice API boundaries)

---

## Phase 2 — Scaffold Generation

Produce this canonical structure (annotate every directory and key file):

```
project_root/
├── tests/
│   ├── unit/                   # Isolated unit tests — no external dependencies
│   ├── integration/            # Tests touching real services or DB
│   ├── e2e/
│   │   ├── ui/                 # Playwright / Selenium browser tests
│   │   └── api/                # Full API journey tests
│   ├── performance/            # Locust / k6 load test scripts
│   └── conftest.py             # Shared fixtures — session, module, function scoped
├── pages/                      # Page Object Models
│   ├── base_page.py            # Abstract base: common wait/click/assert helpers
│   └── __init__.py
├── api_clients/                # HTTP client wrappers
│   └── base_client.py          # Session management, auth, retry, logging
├── fixtures/                   # Fixture modules by concern
│   ├── db_fixtures.py          # DB connection, transaction rollback
│   └── auth_fixtures.py        # User creation, authentication tokens
├── utils/
│   ├── config.py               # Pydantic settings — reads from .env
│   ├── logger.py               # Structured logging with correlation IDs
│   ├── data_factory.py         # Faker-powered test data factories
│   └── assertions.py           # Custom domain-specific assertion helpers
├── reports/                    # Allure / HTML report output (gitignored)
├── .env.example                # Documented environment variable template
├── pytest.ini                  # Markers, flags, addopts, filterwarnings
├── pyproject.toml              # Dependencies + tool configs (black, mypy, bandit)
├── Makefile                    # Developer commands: test-unit, test-e2e, lint, report
├── Dockerfile                  # Reproducible test execution container
└── README.md                   # Setup guide, environment variables, make commands
```

---

## Phase 3 — Configuration Files

Generate complete, runnable content for:

- `pytest.ini` — markers (full taxonomy), addopts, filterwarnings, log settings
- `pyproject.toml` — pinned dependencies with version ranges, `[tool.black]`, `[tool.mypy]`
- `conftest.py` — session DB, module browser, function user/order fixtures with teardown
- `Makefile` — `test-unit`, `test-integration`, `test-e2e`, `test-smoke`, `lint`, `report`, `clean`
- `Dockerfile` — multi-stage: dependency install → test copy → non-root runner

---

## Output Format

```markdown
## Framework Setup: [Project Name]

### Project Structure
[Directory tree with one-line annotation per entry]

### Configuration Files

#### pytest.ini
[Full content with inline comments]

#### pyproject.toml
[Full content]

#### conftest.py
[Full content — all scopes with teardown]

#### Makefile
[Full content — all targets]

#### Dockerfile
[Full content — multi-stage]

### Quick Start
1. [Install command — `uv sync` for new projects; `pip install -r requirements.txt` for legacy]
2. [Environment setup — `cp .env.example .env` and populate values]
3. [First green test — `uv run pytest tests/unit -v` or `pytest tests/unit -v`]

### Dependencies
| Package         | Version   | Purpose                          |
|-----------------|-----------|----------------------------------|
| pytest          | >=8.3     | Test runner                      |
| pytest-asyncio  | >=0.23    | Async test support (FastAPI/asyncio) |
| playwright      | >=1.49    | Browser automation (if UI)       |
| httpx           | >=0.27    | HTTP client — async/sync (preferred) |
| requests        | >=2.32    | HTTP client — sync-only legacy   |
| allure-pytest   | >=2.13    | Test reporting                   |
| python-dotenv   | >=1.0     | Environment variable loading     |
| factory-boy     | >=3.3     | Test data factories              |
| faker           | >=28.0    | Realistic fake data generation   |
| pydantic        | >=2.9     | Settings validation              |
| pip-audit       | >=2.7     | Dependency vulnerability scanning (replaces safety) |
```
