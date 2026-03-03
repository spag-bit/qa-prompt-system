# Naming Conventions

> **Module**: `rules/naming_conventions`
> **Scope**: All roles — enforced in code review (WF-7) and automation (WF-6).
> **ISO 25010**: Maintainability — Analysability, Readability.

---

## File and Module Naming

```python
# Test files:       test_<module>_<area>.py
# Example:          test_payment_checkout.py
#                   test_user_auth.py
#                   test_product_search.py

# Page Object files: <page_name>_page.py
# Example:           login_page.py
#                    checkout_page.py

# API Client files:  <service>_client.py
# Example:           payment_client.py
#                    user_client.py

# Fixture files:     <scope>_fixtures.py
# Example:           db_fixtures.py
#                    auth_fixtures.py
```

## Class Naming

```python
# Test classes:     Test<Feature><Scenario>
class TestPaymentCheckout:      ...
class TestUserAuthLogin:        ...
class TestProductSearchFilters: ...

# Page Objects:     <Page>Page
class LoginPage:    ...
class CheckoutPage: ...

# API Clients:      <Service>Client
class PaymentClient: ...
class UserClient:    ...
```

## Method and Function Naming

```python
# Test methods:  test_<unit>_<condition>_<expected_outcome>
def test_login_with_valid_credentials_returns_200():          ...
def test_login_with_expired_token_returns_401():              ...
def test_checkout_with_empty_cart_shows_error_message():      ...
def test_search_with_special_characters_returns_no_results(): ...

# Fixtures:      <scope>_<resource>
@pytest.fixture(scope="session")
def session_db(): ...

@pytest.fixture(scope="function")
def function_user(): ...

@pytest.fixture(scope="module")
def module_authenticated_session(): ...
```

## Constant and Variable Naming

```python
# Constants (module level):    UPPER_SNAKE_CASE
BASE_URL = "https://api.example.com"
DEFAULT_TIMEOUT = 30
MAX_RETRY_ATTEMPTS = 3

# Local variables:             lower_snake_case
expected_status_code = 200
actual_response_body = response.json()
```

## Violations Caught in WF-7 Review

The following patterns are flagged during test review (WF-7, Code Quality dimension):

| Violation                    | Example                     | Correct Form                              |
|------------------------------|-----------------------------|-------------------------------------------|
| Non-descriptive test name    | `test_login()`              | `test_login_with_valid_email_returns_200()`|
| Missing condition in name    | `test_payment_success()`    | `test_payment_with_3ds_returns_confirmed()`|
| Abbreviated variable names   | `r = client.get(url)`       | `response = api_client.get(endpoint_url)` |
| Hardcoded test data in name  | `test_user_john_doe()`      | `test_user_with_standard_role_can_login()` |
