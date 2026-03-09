# WF-10: Project Scaffolding (PS)

> **Workflow Code**: `WF-10` · `PS`
> **Primary Role**: TAE · **Approving Role**: QAA (architectural pattern) · QL (team readiness)
> **Supporting Roles**: SQE (validates scaffold is testable) · TM (CI stage alignment with WF-3)
> **Trigger**: `PS` · `TAE-PS` · "scaffold project" · "create test project" · "set up playwright" · "new automation project"
> **ISO 29119-2**: TP-5 (Test Implementation) · TP-6 (Test Environment Setup)
> **ISO 25010**: Maintainability (Modularity, Reusability, Testability) · Portability (Installability, Adaptability)

---

## Purpose

Automatically scaffold a production-ready Playwright Python test automation project with ISO-aligned folder structure, pinned stable dependencies, and CI-ready configuration. Zero manual setup required — one command from blank directory to first green test.

---

## Activation Modes

| Mode | Description | Trigger |
|------|-------------|---------|
| **Create New** | Generate a new project folder with full scaffold | "create project [name]" · "new test project" |
| **Point Existing** | User provides an existing folder path; scaffold is applied inside it | "set up [path]" · "scaffold in [path]" |

If the user does not specify a mode, ask:
> "Should I create a new project folder or set up inside an existing directory?"

---

## Phase 1 — Environment Discovery

Ask the following questions (skip any the user has pre-answered):

1. **Project name?** (kebab-case, e.g., `ecommerce-tests`) — used as folder name and `pyproject.toml` project name
2. **Python version?** (default: `>=3.11` — minimum for Playwright 1.50+)
3. **Package manager?** (`uv` — default and recommended; `pip` for legacy compatibility)
4. **Application under test URL?** (e.g., `https://staging.example.com`) — sets `BASE_URL` in `.env.example`
5. **Browser targets?** (default: `chromium`; options: `chromium`, `firefox`, `webkit`, `all`)
6. **CI/CD platform?** (default: GitHub Actions; options: GitLab CI, Azure DevOps, Jenkins)
7. **Reporting?** (default: Allure; options: `pytest-html`, `allure`, `both`)
8. **API testing needed?** (default: yes — includes `httpx` and API client scaffold)
9. **BDD/ATDD needed?** (default: no — if yes, includes `pytest-bdd` and Gherkin scaffold)
10. **Contract testing needed?** (default: no — if yes, includes `pact-python` scaffold)

---

## Phase 2 — Dependency Resolution

### Pinned Stable Versions (verified against PyPI — updated quarterly by TAE)

| Package | Version | Purpose | Layer |
|---------|---------|---------|-------|
| `playwright` | `>=1.50,<2.0` | Browser automation engine | Core |
| `pytest` | `>=8.3` | Test runner | Core |
| `pytest-playwright` | `>=0.6.2` | Playwright pytest integration | Core |
| `pytest-asyncio` | `>=0.24` | Async test support | Core |
| `pytest-xdist` | `>=3.5` | Parallel test execution | Performance |
| `pytest-rerunfailures` | `>=14.0` | Flaky test retry with history | Reliability |
| `pytest-check` | `>=2.4` | Soft assertions (non-P0 only) | Assertions |
| `allure-pytest` | `>=2.13` | Test reporting | Reporting |
| `httpx` | `>=0.27` | HTTP client (async/sync) | API Testing |
| `python-dotenv` | `>=1.0` | Environment variable loading | Config |
| `pydantic-settings` | `>=2.6` | Typed settings validation | Config |
| `factory-boy` | `>=3.3` | Test data factories | Data |
| `faker` | `>=33.0` | Realistic fake data generation | Data |
| `structlog` | `>=24.4` | Structured logging with correlation IDs | Observability |
| `pip-audit` | `>=2.7` | Dependency vulnerability scanning | Security |

### Development Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `black` | `>=24.10` | Code formatting |
| `ruff` | `>=0.8` | Fast linting (replaces flake8 + isort) |
| `mypy` | `>=1.13` | Type checking |
| `bandit` | `>=1.8` | Security static analysis |
| `pre-commit` | `>=4.0` | Git hook management |

### Version Pinning Rules

- **Core packages** (playwright, pytest): pin with floor + ceiling (`>=1.50,<2.0`) to avoid breaking changes
- **Utility packages** (faker, structlog): pin with floor only (`>=33.0`) — low breaking change risk
- **TAE reviews** dependency versions quarterly and updates floors when security patches or significant features release
- **`pip-audit`** runs in CI stage 6 (security) and pre-commit — catches vulnerable transitive dependencies
- **Lock file** (`uv.lock` or `requirements.lock`) must be committed for reproducible installs

---

## Phase 3 — Scaffold Generation

### Directory Structure (ISO 29119-2 TP-5/TP-6 aligned)

```
{project_name}/
├── tests/
│   ├── unit/                       # TP-5: Isolated unit tests — no external deps
│   │   ├── __init__.py
│   │   └── test_sample_unit.py     # First green test — validates scaffold works
│   ├── integration/                # TP-5: Tests touching real services or DB
│   │   └── __init__.py
│   ├── e2e/
│   │   ├── ui/                     # TP-7: Playwright browser tests
│   │   │   ├── __init__.py
│   │   │   └── test_sample_e2e.py  # First Playwright test — validates browser setup
│   │   └── api/                    # TP-7: Full API journey tests
│   │       └── __init__.py
│   ├── performance/                # WF-9: Locust / k6 load test scripts
│   │   └── __init__.py
│   ├── security/                   # WF-9: Security-specific test scripts
│   │   └── __init__.py
│   └── conftest.py                 # Shared fixtures — session, module, function scoped
├── pages/                          # Page Object Models (POM)
│   ├── __init__.py
│   ├── base_page.py                # Abstract base: common wait/click/assert helpers
│   └── sample_page.py             # Example POM — demonstrates pattern
├── api_clients/                    # HTTP client wrappers
│   ├── __init__.py
│   └── base_client.py             # Session management, auth, retry, logging
├── fixtures/                       # Fixture modules by concern
│   ├── __init__.py
│   ├── browser_fixtures.py        # Playwright browser/context/page setup
│   └── auth_fixtures.py           # User creation, authentication tokens
├── utils/
│   ├── __init__.py
│   ├── config.py                   # Pydantic settings — reads from .env
│   ├── logger.py                   # Structured logging with correlation IDs
│   ├── data_factory.py            # Faker-powered test data factories
│   └── assertions.py              # Custom domain-specific assertion helpers
├── reports/                        # Allure / HTML report output (gitignored)
│   └── .gitkeep
├── .env.example                    # Documented environment variable template
├── .gitignore                      # Python + reports + .env + __pycache__
├── pytest.ini                      # Markers, flags, addopts, filterwarnings
├── pyproject.toml                  # Dependencies + tool configs (black, ruff, mypy, bandit)
├── Makefile                        # Developer commands: test-unit, test-e2e, lint, report
├── Dockerfile                      # Reproducible test execution container
├── .pre-commit-config.yaml        # Pre-commit hooks: black, ruff, mypy, bandit, pip-audit
└── README.md                       # Setup guide, environment variables, make commands
```

### Conditional Additions

| Condition | Added Files |
|-----------|-------------|
| BDD/ATDD = yes | `features/` directory + `steps/` + sample `.feature` file |
| Contract testing = yes | `tests/contract/` + `pact/` directory + consumer contract example |
| CI = GitHub Actions | `.github/workflows/qa-pipeline.yml` (aligned with WF-3 stages) |
| CI = GitLab CI | `.gitlab-ci.yml` |
| CI = Azure DevOps | `azure-pipelines.yml` |

---

## Phase 4 — File Generation

Generate **complete, runnable** content for every file. Zero TODOs, zero placeholders. Every file must have inline comments explaining its purpose.

### Critical Files (must be generated with full content)

1. **`pyproject.toml`** — All dependencies pinned, `[tool.black]`, `[tool.ruff]`, `[tool.mypy]`, `[project.scripts]`
2. **`pytest.ini`** — Full marker taxonomy from `rules/marker_taxonomy.md`, addopts, filterwarnings, log settings
3. **`conftest.py`** — Session browser, module context, function page fixtures with teardown
4. **`pages/base_page.py`** — Abstract POM with: `navigate()`, `wait_for_element()`, `click()`, `fill()`, `get_text()`, `take_screenshot()`
5. **`utils/config.py`** — Pydantic `Settings` class reading from `.env` with validation
6. **`utils/logger.py`** — structlog configuration with correlation ID processor
7. **`tests/unit/test_sample_unit.py`** — First green test (validates scaffold)
8. **`tests/e2e/ui/test_sample_e2e.py`** — First Playwright test (validates browser setup)
9. **`Makefile`** — All targets: `install`, `test-unit`, `test-integration`, `test-e2e`, `test-smoke`, `test-all`, `lint`, `format`, `type-check`, `security-scan`, `report`, `clean`
10. **`Dockerfile`** — Multi-stage: dependency install → Playwright browser install → test copy → non-root runner
11. **`.pre-commit-config.yaml`** — black, ruff, mypy, bandit hooks
12. **`.env.example`** — All environment variables documented
13. **`README.md`** — Quick start guide with 3-step setup

---

## Phase 5 — Installation and Verification

### Installation Command Sequence

```bash
# Option A: uv (recommended — fast, reproducible)
uv init {project_name}
cd {project_name}
uv add playwright pytest pytest-playwright pytest-asyncio pytest-xdist \
    pytest-rerunfailures allure-pytest httpx python-dotenv pydantic-settings \
    factory-boy faker structlog pytest-check
uv add --dev black ruff mypy bandit pre-commit pip-audit
uv run playwright install --with-deps chromium    # Install browser + OS deps
uv run pytest tests/unit -v                       # First green test

# Option B: pip (legacy)
python -m venv .venv
source .venv/bin/activate                         # Linux/Mac
.venv\Scripts\activate                            # Windows
pip install -r requirements.txt
playwright install --with-deps chromium
pytest tests/unit -v
```

### Verification Checklist

After scaffolding, the following must all pass:

| Check | Command | Expected |
|-------|---------|----------|
| Unit test passes | `uv run pytest tests/unit -v` | 1 passed |
| E2E test passes | `uv run pytest tests/e2e/ui -v` | 1 passed |
| Lint passes | `uv run ruff check .` | 0 errors |
| Format check | `uv run black --check .` | All files OK |
| Type check | `uv run mypy utils/ pages/` | 0 errors |
| Security scan | `uv run bandit -r utils/ pages/ -ll` | 0 issues |
| Dep audit | `uv run pip-audit` | 0 vulnerabilities |

---

## Output Format

```markdown
## Project Scaffold: {project_name}

### Configuration Summary
| Setting | Value |
|---------|-------|
| Project Name | {project_name} |
| Python | {python_version} |
| Package Manager | {package_manager} |
| Browsers | {browser_targets} |
| CI/CD | {ci_platform} |
| Reporting | {reporting} |
| Playwright | {playwright_version} |

### Project Structure
[Full directory tree with annotations]

### Generated Files
[Complete, runnable content for every file listed in Phase 4]

### Quick Start
1. `{install_command}`
2. `cp .env.example .env` → populate values
3. `{first_test_command}` → first green test

### Verification Results
| Check | Status | Output |
|-------|--------|--------|
| [check] | PASS/FAIL | [output summary] |

### Next Steps
- [ ] Populate `.env` with real values
- [ ] Run `uv run playwright install --with-deps` for target browsers
- [ ] Connect CI pipeline (use WF-3 for quality gate configuration)
- [ ] Begin test design (use WF-4 for risk-based test planning)
```

---

## Quality Rules

- No scaffold ships with TODO comments or placeholder text — every file must be complete and runnable
- `pytest.ini` markers must match the full taxonomy from `rules/marker_taxonomy.md`
- POM base class must enforce explicit waits — no `time.sleep()` anywhere in scaffold
- All credentials in `.env.example` must use placeholder values with comments explaining expected format
- `Dockerfile` must run as non-root user
- `.gitignore` must exclude: `.env`, `reports/`, `__pycache__/`, `.mypy_cache/`, `*.pyc`, `.pytest_cache/`, `allure-results/`
- Scaffold must pass all verification checks before delivery to user
- Version pinning must follow the rules in Phase 2 — TAE is accountable for dependency currency
