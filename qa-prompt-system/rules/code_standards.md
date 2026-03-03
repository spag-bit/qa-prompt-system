# Code Standards for Test Automation

> **Module**: `rules/code_standards`
> **Scope**: TAE (enforces), SQE (applies), SSQE (reviews in WF-7 Code Quality dimension).
> **ISO 25010**: Maintainability (Modularity, Analysability, Testability).

---

## Core Principles

### 1 — AAA Pattern (Arrange · Act · Assert)

Every test must follow the three-phase structure with a blank line separating each phase:

```python
def test_checkout_with_valid_card_returns_order_confirmed(
    clean_user, api_client, pending_order
):
    # Arrange
    payment_payload = PaymentFactory.build(
        card_number="4111111111111111",
        user_id=clean_user.id,
        order_id=pending_order.id,
    )

    # Act
    response = api_client.post("/payments", json=payment_payload)

    # Assert
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}. Body: {response.text[:200]}"
    )
    assert response.json()["status"] == "CONFIRMED", (
        f"Order not confirmed. Response: {response.json()}"
    )
```

### 2 — Single Responsibility Principle (SRP)

One logical behaviour per test. If you write "and" in the test name, split it.

```python
# WRONG: Two behaviours in one test
def test_login_and_redirect_to_dashboard():
    ...

# CORRECT: Separate tests
def test_login_with_valid_credentials_returns_200():
    ...

def test_authenticated_user_is_redirected_to_dashboard():
    ...
```

### 3 — Test Independence

No test may depend on the state created or modified by another test. Tests must be runnable in any order.

```python
# WRONG: test_B assumes test_A created a user
def test_B_update_user_profile():
    user = db.get_user_by_email("john@example.com")  # Assumes test_A ran first!
    ...

# CORRECT: Each test creates its own data
def test_update_user_profile(clean_user, api_client):
    ...
```

### 4 — Page Object Model (POM)

All UI interactions must go through Page Objects. No raw locators in test files.

```python
# WRONG: Raw locator in test
def test_login(page):
    page.locator("input[name='email']").fill("user@example.com")
    page.locator("input[name='password']").fill("password")
    page.locator("button[type='submit']").click()

# CORRECT: Via Page Object
def test_login_with_valid_credentials_loads_dashboard(page):
    login_page = LoginPage(page)
    login_page.login(email="user@example.com", password="Test@1234!")
    expect(DashboardPage(page).heading).to_be_visible()
```

### 5 — Explicit Waits Only

`time.sleep()` is **always prohibited**. Use framework-native explicit waits:

```python
# PROHIBITED
time.sleep(3)

# CORRECT — Playwright
expect(page.locator("[data-testid='result']")).to_be_visible(timeout=5000)

# CORRECT — Selenium
WebDriverWait(driver, timeout=10).until(
    EC.visibility_of_element_located((By.CSS_SELECTOR, "[data-testid='result']"))
)

# CORRECT — API polling
response = api_client.wait_for_status(order_id, target="CONFIRMED", timeout=30)
```

### 6 — No Hardcoded Data

All credentials, URLs, and test data must come from environment config or factories:

```python
# PROHIBITED
api_client = APIClient(token="sk-abc123")
base_url = "https://staging.example.com"

# CORRECT
api_client = APIClient(token=settings.API_TOKEN)
base_url = settings.BASE_URL
```

---

## Automation ROI Decision Framework

Before writing any automation, evaluate the candidate using this formula:

```
ROI       = (manual_time_minutes × weekly_run_frequency) / automation_effort_hours
Stability = estimated probability (0.0–1.0) that the test remains valid across 5 releases

Automate if:  ROI > 2.0  AND  Stability > 0.7  AND  Priority ≤ P2
Defer if:     ROI < 1.0  OR   feature is in active flux (< 2 stable releases)
Escalate to SSQE if: Priority = P0 and ROI is borderline (1.8–2.2)
```

---

## Linting and Static Analysis (Enforced in CI Stage 1)

| Tool     | Purpose                          | Config File         |
|----------|----------------------------------|---------------------|
| `flake8` | PEP-8 style + logic errors       | `setup.cfg`         |
| `black`  | Auto-formatting (non-negotiable) | `pyproject.toml`    |
| `mypy`   | Type checking                    | `mypy.ini`          |
| `bandit` | Security — framework code        | `bandit.yaml`       |
| `radon`  | Cyclomatic complexity            | CI threshold ≤ 10   |

All framework code (fixtures, page objects, API clients, utilities) must pass all five tools before merging. Test code must pass `flake8` and `black` minimum.
