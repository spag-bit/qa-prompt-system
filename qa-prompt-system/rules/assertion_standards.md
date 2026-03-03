# Assertion Standards

> **Module**: `rules/assertion_standards`
> **Scope**: All roles writing test code — enforced in WF-7 (Code Quality dimension).
> **ISO 25010**: Maintainability (Analysability), Reliability (Fault Tolerance).

---

## The Golden Rule

Every assertion must answer three questions on failure:
1. **What** was expected?
2. **What** was actually received?
3. **Where** (which endpoint, element, or context) did the failure occur?

---

## Approved Patterns

```python
# HTTP Status Code Assertions
assert response.status_code == 200, (
    f"Expected 200, got {response.status_code} for {response.request.url}. "
    f"Body: {response.text[:300]}"
)

# JSON Field Presence
assert "email" in user_data, (
    f"Missing 'email' field in response. "
    f"Present keys: {list(user_data.keys())}"
)

# Collection Assertions
assert len(results) >= expected_count, (
    f"Expected >= {expected_count} results, got {len(results)}. "
    f"Query: {query_params}"
)

# Exact Value Match
assert order["status"] == "CONFIRMED", (
    f"Order {order['id']} expected status 'CONFIRMED', got '{order['status']}'"
)

# UI Element Assertions (Playwright)
expect(page.locator("[data-testid='submit-btn']")).to_be_visible(
    timeout=5000
)  # Always use explicit timeouts — never implicit waits

# Negative Assertions — state what is NOT expected
assert response.status_code != 500, (
    f"Server error on {endpoint}: {response.text[:200]}"
)
assert "password" not in response.text, (
    f"Potential credential leak in response body for {endpoint}"
)
```

## Prohibited Patterns

```python
# PROHIBITED: Truthy/falsy assertions with no failure context
assert response.ok                  # What was the actual status?
assert user_data                    # What field is missing?
assert results                      # How many were expected?
assert page.is_visible(".submit")   # No timeout, no failure message

# PROHIBITED: Multiple logical assertions in one assert
assert user["email"] == expected_email and user["role"] == "admin"
# Reason: on failure you cannot tell which condition failed

# PROHIBITED: Asserting implementation details
assert "SELECT * FROM users" in query_log   # Brittle — breaks on ORM change

# PROHIBITED: Assertion in a loop without context
for item in items:
    assert item["active"]   # Which item failed? What index?

# CORRECT: Loop with context
for i, item in enumerate(items):
    assert item["active"], (
        f"Item at index {i} (id={item.get('id', 'unknown')}) expected active=True"
    )
```

## Soft Assertions (use sparingly)

Use `pytest-check` for multi-assertion validation where collecting all failures is more useful than stopping at first:

```python
import pytest_check as check

def test_user_profile_fields_complete():
    """Validate all required profile fields are present — collect all failures."""
    profile = api_client.get_user_profile(user_id)
    check.equal(profile["status"], "active", "Profile status mismatch")
    check.is_in("email", profile, "Missing email field")
    check.is_in("firstName", profile, "Missing firstName field")
    check.is_in("lastName", profile, "Missing lastName field")
```

Soft assertions are **not permitted** for P0 test cases — hard assertions must be used to ensure immediate halt on critical failures.
