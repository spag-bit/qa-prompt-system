# Fixture Patterns

> **Module**: `rules/fixture_patterns`
> **Scope**: TAE (authors fixtures in WF-2), SQE (consumes and extends), SSQE (reviews in WF-7).
> **ISO 25010**: Maintainability (Modularity, Reusability).

---

## Scope Hierarchy

Choose the widest scope that guarantees test isolation. Wider scope = faster suite; narrower scope = cleaner isolation.

```
session > module > class > function
```

| Scope      | Lifetime                     | Best For                                          |
|------------|------------------------------|---------------------------------------------------|
| `session`  | Entire test run              | DB connections, browser instances, auth tokens    |
| `module`   | One test file                | Feature-scoped data, authenticated sessions       |
| `class`    | One test class               | Shared setup for a test group within a file       |
| `function` | One test function            | Mutable state, user accounts, orders — anything cleaned up after each test |

---

## Canonical Fixture Implementations

```python
# conftest.py — session scope: one DB connection for the entire run
@pytest.fixture(scope="session")
def db_connection():
    """Single DB connection per test session. Owned by TAE in db_fixtures.py."""
    conn = create_connection(settings.DATABASE_URL)
    yield conn
    conn.close()


# module scope: authenticated session reused across a test module
@pytest.fixture(scope="module")
def authenticated_session(base_url):
    """Authenticated Playwright page shared across a test module."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page()
        LoginPage(page).login(
            email=settings.TEST_USER_EMAIL,
            password=settings.TEST_USER_PASSWORD
        )
        yield page
        browser.close()


# function scope: fresh user per test — always cleaned up
@pytest.fixture(scope="function")
def clean_user(db_connection):
    """Isolated user record per test — deleted after the test completes."""
    user = UserFactory.create()
    yield user
    user.delete()   # Teardown always runs, even if the test fails


# function scope: clean order per test
@pytest.fixture(scope="function")
def pending_order(clean_user, api_client):
    """A pending order belonging to clean_user — cancelled after the test."""
    order = OrderFactory.create(user=clean_user, status="PENDING")
    yield order
    api_client.cancel_order(order.id)
```

---

## Fixture Anti-Patterns

```python
# ANTI-PATTERN: Sharing mutable state in session scope
@pytest.fixture(scope="session")
def shared_user():
    return UserFactory.create()   # Mutated by one test, breaks another — use function scope

# ANTI-PATTERN: No teardown
@pytest.fixture(scope="function")
def user_without_cleanup():
    return UserFactory.create()   # DB pollution accumulates — always yield + delete

# ANTI-PATTERN: Hardcoded credentials
@pytest.fixture(scope="session")
def api_client():
    return APIClient(token="abc123hardcoded")  # Use settings / env vars

# CORRECT: Credentials from environment config
@pytest.fixture(scope="session")
def api_client():
    return APIClient(token=settings.API_TOKEN)
```

---

## Factory Pattern (data_factory.py)

All test data must be generated via factories — never hardcoded inline in tests.

```python
# tests/utils/data_factory.py

class UserFactory:
    @staticmethod
    def create(**overrides) -> User:
        defaults = {
            "email": f"test.{uuid.uuid4().hex[:8]}@example.com",
            "password": "Test@1234!",
            "role": "standard",
            "active": True,
        }
        return User.create(**{**defaults, **overrides})

class OrderFactory:
    @staticmethod
    def create(user: User, **overrides) -> Order:
        defaults = {
            "user_id": user.id,
            "status": "PENDING",
            "items": [{"sku": "TEST-001", "qty": 1}],
        }
        return Order.create(**{**defaults, **overrides})
```

Factories are **owned by TAE** in `utils/data_factory.py` and reviewed during WF-7 Maintainability scoring.
