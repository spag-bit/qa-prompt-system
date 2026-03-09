# Flakiness Detection and Prevention

> **Module**: `rules/flakiness_detection`
> **Scope**: TAE (detection infrastructure) · SQE (investigation and fix) · SSQE (reviews in WF-7 Reliability dimension) · QL (quarantine authority)
> **ISO 25010**: Reliability (Maturity, Fault Tolerance) · Maintainability (Analysability, Testability)
> **ISO 29119-2**: TP-7 (Test Execution — determinism) · TP-8 (Test Completion — quality assessment)
> **CI Gate**: Flakiness Rate < 2% (Warning) — defined in WF-3 Quality Gate Criteria

---

## Definition

A **flaky test** is a test that produces inconsistent results (PASS or FAIL) on the same code, same configuration, and same environment without any change to the system under test. Flaky tests erode confidence in the test suite, mask real defects, and violate ISO 25010 Reliability.

---

## Root Cause Taxonomy

Every flaky test must be classified into one of these root cause categories. Classification drives the fix strategy.

### Category 1 — Timing and Synchronisation (most common)

| Cause | Detection Signal | Fix Strategy |
|-------|-----------------|--------------|
| **Implicit waits / `time.sleep()`** | Grep for `time.sleep` or `implicitly_wait` | Replace with explicit waits: `expect(locator).to_be_visible(timeout=N)` |
| **Race conditions** | Test passes locally, fails in CI (slower environment) | Add explicit wait for state change before assertion |
| **Animation / transition timing** | Intermittent `element not clickable` errors | Wait for animation completion: `expect(locator).to_be_stable()` |
| **Async operation not awaited** | Test asserts before API response arrives | Use `page.wait_for_response()` or `page.expect_response()` |
| **Network latency variance** | Timeout errors in CI but not local | Increase timeout with `expect(...).to_be_visible(timeout=10_000)` — document why |

### Category 2 — Test Isolation Failures

| Cause | Detection Signal | Fix Strategy |
|-------|-----------------|--------------|
| **Shared mutable state** | Test fails only when run after specific other test | Ensure each test creates/destroys its own data via fixtures |
| **Database pollution** | Test data from previous run interferes | Use transaction rollback or function-scoped cleanup fixtures |
| **Global variable mutation** | Class or module variables modified during test | Eliminate shared state; use function-scoped fixtures |
| **Browser state leakage** | Cookies/localStorage from prior test affects next | Use `browser.new_context()` per test — never share contexts |
| **File system side effects** | Temp files from prior test exist | Clean up in fixture teardown; use `tmp_path` fixture |

### Category 3 — Environment Dependencies

| Cause | Detection Signal | Fix Strategy |
|-------|-----------------|--------------|
| **External service instability** | Test fails when third-party API is slow/down | Mock external services; use contract tests for boundaries |
| **DNS resolution variance** | Intermittent connection errors | Use IP addresses in test config or mock DNS |
| **Resource exhaustion** | Failures under parallel execution (memory, ports, connections) | Limit parallelism; isolate resources per worker |
| **Date/time sensitivity** | Test fails at midnight, month boundaries, or DST transitions | Use `freezegun` or `time-machine` to fix time in tests |
| **Timezone differences** | Test passes in one TZ, fails in another | Standardise on UTC in test environment; mock timezone |

### Category 4 — Test Design Flaws

| Cause | Detection Signal | Fix Strategy |
|-------|-----------------|--------------|
| **Order-dependent assertions** | Dict/set ordering varies between runs | Sort collections before comparison; use `pytest.approx` for floats |
| **Non-deterministic data** | Random data causes edge case failures | Use seeded Faker: `Faker.seed_instance(12345)` |
| **Overly broad assertions** | Assertion matches unintended elements on page | Use specific `data-testid` attributes; narrow locator scope |
| **Screenshot comparison drift** | Pixel-level comparison fails on font rendering differences | Use perceptual diff with threshold; exclude dynamic regions |
| **Floating point comparison** | `0.1 + 0.2 != 0.3` causes intermittent failures | Use `pytest.approx(expected, abs=1e-6)` |

### Category 5 — Infrastructure and Tooling

| Cause | Detection Signal | Fix Strategy |
|-------|-----------------|--------------|
| **Browser version mismatch** | CI uses different browser version than local | Pin browser version in `playwright install` or Dockerfile |
| **Docker resource limits** | Tests timeout in containers with restricted CPU/memory | Tune container resources; reduce parallelism in constrained envs |
| **CI runner variance** | Test passes on one runner, fails on another | Standardise runner images; use Docker-based CI |
| **Stale browser cache** | Cached assets cause unexpected behaviour | Clear cache in test setup: `context = browser.new_context()` |
| **Port conflicts** | Multiple test workers try to bind same port | Use dynamic port allocation; configure per-worker ports |

---

## Detection Strategies

### Strategy 1 — Retry Analysis in CI

Configure `pytest-rerunfailures` to automatically retry failed tests and track retry patterns:

```ini
# pytest.ini — flakiness detection mode
[pytest]
addopts =
    --reruns=2
    --reruns-delay=1
    --only-rerun="TimeoutError|ElementNotFound|ConnectionError"
```

```python
# conftest.py — flakiness tracking hook
import json
from pathlib import Path
from datetime import datetime

FLAKY_LOG = Path("reports/flaky_log.jsonl")

def pytest_runtest_makereport(item, call):
    """Track tests that pass on retry — these are flaky candidates."""
    if call.when == "call" and hasattr(item, "execution_count"):
        if item.execution_count > 1 and call.excinfo is None:
            # Test failed initially but passed on retry = FLAKY
            entry = {
                "test": item.nodeid,
                "timestamp": datetime.utcnow().isoformat(),
                "retries": item.execution_count - 1,
                "markers": [m.name for m in item.iter_markers()],
            }
            FLAKY_LOG.parent.mkdir(parents=True, exist_ok=True)
            with FLAKY_LOG.open("a") as f:
                f.write(json.dumps(entry) + "\n")
```

### Strategy 2 — Historical Failure Analysis

Analyse CI test results over time to identify patterns:

```python
# utils/flakiness_analyzer.py — run weekly by TAE
"""
Reads test result history (JUnit XML or Allure results) and identifies:
- Tests that fail > 2% of runs in the last 30 days
- Tests that fail only on specific days/times (timezone/date issues)
- Tests that fail only in parallel mode (isolation issues)
- Tests that fail only on specific CI runners (environment issues)
"""

FLAKINESS_THRESHOLDS = {
    "quarantine":  0.05,   # > 5% failure rate → quarantine immediately
    "investigate": 0.02,   # > 2% failure rate → open investigation ticket
    "monitor":     0.01,   # > 1% failure rate → add to watchlist
}
```

### Strategy 3 — Repeat-Run Detection

Run the same test multiple times to surface non-determinism:

```bash
# Run each test 10 times — any failure indicates flakiness
uv run pytest tests/e2e/ui/test_checkout.py --count=10 -x -v

# Run full suite 3 times in randomised order
uv run pytest tests/ -p randomly --count=3 -v
```

Required package: `pytest-repeat` (`>=0.9.3`)

### Strategy 4 — Parallel Isolation Check

Tests that pass in serial but fail in parallel have isolation problems:

```bash
# Serial baseline
uv run pytest tests/ -v --tb=short > serial_results.txt

# Parallel execution (exposes shared state)
uv run pytest tests/ -v -n auto --tb=short > parallel_results.txt

# Compare results — any test that fails only in parallel is an isolation issue
diff serial_results.txt parallel_results.txt
```

---

## Quarantine Process

### When to Quarantine

A test is quarantined when:
1. It has failed ≥ 3 times in the last 10 CI runs on unchanged code
2. Root cause investigation has not yet identified the fix
3. QL has approved the quarantine (SQE cannot self-quarantine)

### Quarantine Procedure

```python
# Step 1: Add @flaky marker with BUG-ID (mandatory)
@pytest.mark.flaky     # Quarantined — see BUG-4521
@pytest.mark.p1
@pytest.mark.ui
def test_search_autocomplete_renders_within_500ms():
    """BUG-4521: Flaky due to animation timing on search dropdown.
    Root cause: Category 1 (Timing) — animation not awaited.
    Quarantined: 2026-01-15 by SQE, approved by QL.
    Target fix: Sprint 24.
    """
    ...
```

```ini
# Step 2: Exclude from CI regression (pytest.ini or CI config)
# In CI pipeline:
pytest tests/ -m "not flaky" -v
```

```markdown
# Step 3: Add to Quarantine Register
| Test ID | BUG ID | Root Cause Category | Quarantined Date | Owner | Target Fix Sprint | Status |
|---------|--------|---------------------|------------------|-------|-------------------|--------|
| test_search_autocomplete_renders... | BUG-4521 | Cat 1: Timing | 2026-01-15 | SQE | Sprint 24 | Investigating |
```

### Quarantine Rules

- **Maximum quarantine duration**: 2 sprints — after 2 sprints, QL must either extend with justification or the test is deleted and rewritten
- **P0 tests cannot be quarantined** — a flaky P0 test is an immediate escalation to QL and must be fixed or rewritten within 48 hours
- **Quarantine register is reviewed weekly** by TAE — stale quarantines are escalated to QL
- **Every quarantined test must have a linked BUG-ID** — the BUG tracks investigation progress
- **Fix verification**: when a quarantined test is fixed, it must pass 10 consecutive runs (`--count=10`) before the `@flaky` marker is removed

---

## Flakiness Metrics and Reporting

### Key Metrics (tracked per sprint by TAE, reviewed by QL)

| Metric | Formula | Target | Escalation |
|--------|---------|--------|------------|
| **Flakiness Rate** | (flaky failures / total test runs) × 100 | < 2% | > 2% → QL warning; > 5% → QL action |
| **Quarantine Count** | Number of tests with `@flaky` marker | < 5% of total suite | > 5% → suite health review with SSQE |
| **Mean Time to Fix (MTTF)** | Average days from quarantine to fix | < 10 business days | > 10 days → QL escalation |
| **Repeat Offenders** | Tests quarantined more than once | 0 | Any repeat → rewrite required |
| **Root Cause Distribution** | % per category (Cat 1-5) | Track trends | Systemic pattern → TAE architecture review |

### Flakiness Report (included in WF-7 Reliability dimension)

```markdown
## Flakiness Report: [Sprint/Period]

### Summary
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| Flakiness Rate | [N]% | < 2% | [PASS/WARN/FAIL] |
| Quarantine Count | [N] / [total] ([N]%) | < 5% | [PASS/WARN/FAIL] |
| MTTF (days) | [N] | < 10 | [PASS/WARN/FAIL] |
| Repeat Offenders | [N] | 0 | [PASS/WARN/FAIL] |

### Root Cause Distribution
| Category | Count | % | Trend (vs last sprint) |
|----------|-------|---|------------------------|
| Cat 1: Timing | [N] | [N]% | [↑/↓/→] |
| Cat 2: Isolation | [N] | [N]% | [↑/↓/→] |
| Cat 3: Environment | [N] | [N]% | [↑/↓/→] |
| Cat 4: Design | [N] | [N]% | [↑/↓/→] |
| Cat 5: Infrastructure | [N] | [N]% | [↑/↓/→] |

### Quarantine Register
| Test | BUG ID | Category | Since | Owner | Target | Status |
|------|--------|----------|-------|-------|--------|--------|
| [test name] | BUG-XXXX | Cat [N] | [date] | [role] | Sprint [N] | [status] |

### Action Items
| Priority | Action | Owner | Deadline |
|----------|--------|-------|----------|
| 1 | [Highest impact fix] | [role] | [date] |
```

---

## Prevention Checklist (applied during WF-6 and WF-7)

Use this checklist when writing new automation (WF-6) or reviewing existing tests (WF-7):

| # | Check | Category | Pass Criteria |
|---|-------|----------|---------------|
| 1 | No `time.sleep()` in any test or page object | Cat 1 | Zero occurrences |
| 2 | All UI waits use explicit `expect()` with timeout | Cat 1 | Every interaction has explicit wait |
| 3 | Each test creates its own data via fixtures | Cat 2 | No test reads data created by another test |
| 4 | Fixtures have teardown (yield + cleanup) | Cat 2 | Every fixture that creates data also deletes it |
| 5 | No shared mutable state between tests | Cat 2 | No class/module-level mutable variables |
| 6 | External services are mocked or contracted | Cat 3 | No live third-party calls in unit/integration |
| 7 | Date/time sensitive tests use `freezegun` | Cat 3 | No `datetime.now()` in assertions |
| 8 | Collections are sorted before comparison | Cat 4 | No `assert list_a == list_b` without sort |
| 9 | Faker uses seed for deterministic data | Cat 4 | `Faker.seed_instance()` in conftest |
| 10 | Browser version is pinned in CI config | Cat 5 | Dockerfile or CI config specifies version |
| 11 | Tests pass in both serial and parallel mode | Cat 2 | `pytest -n auto` produces same results as serial |
| 12 | Tests pass 10 consecutive runs | All | `pytest --count=10` with zero failures |

---

## Integration with Other Workflows

| Workflow | Flakiness Integration |
|----------|-----------------------|
| **WF-2 (Framework Setup)** | Scaffold includes `pytest-rerunfailures`, flakiness tracking hook, and `@flaky` marker |
| **WF-3 (CI/CD)** | Flakiness rate < 2% is a quality gate warning; quarantined tests excluded from regression |
| **WF-6 (Test Automation)** | Prevention checklist applied to every new test before merge |
| **WF-7 (Test Review)** | Reliability dimension (15% weight) explicitly scores flakiness rate and quarantine count |
| **WF-8 (Requirements Tracing)** | Flaky P0/P1 tests cannot be counted as "passing" evidence for release gate |
| **WF-10 (Project Scaffolding)** | New projects include flakiness infrastructure out of the box |
| **WF-11 (Test Execution)** | Flaky tests during execution trigger quarantine evaluation |
