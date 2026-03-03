# Scenario: User Login — JWT Authentication

> **Type**: End-to-end feature walkthrough
> **Feature**: `POST /api/v1/auth/login` · `/login` page
> **Sprint Goal**: Deliver secure, accessible login with JWT token issuance and brute-force lockout
> **Roles exercised**: PO → BA → SQE → SSQE → TAE → PE → SE → SSQE → TM
> **Workflows exercised**: WF-4 TD · WF-5 AT · WF-6 TA · WF-7 RV · WF-8 TR · WF-9 NR (PE + SE)
> **Final Gate Decision**: CONDITIONAL GO

---

## [PO] — User Story

> *Trigger: sprint planning. PO hands to BA for AC authorship.*

```
As a registered user,
I want to log in with my email and password,
So that I can access my personal account and data securely.

Definition of Done (PO level):
- User can log in and reach the dashboard
- Invalid credentials are rejected
- Account locks after repeated failures
- Tokens expire appropriately
```

---

## [BA] — Requirements (WF-5 AT · WF-4 TD)

> *Trigger: BA-AT. BA decomposes PO story into testable ACs with REQ-IDs.*

### Requirements: User Login — JWT Auth

#### User Story
As a registered user, I want to log in with my email and password, so that I can access my personal account securely.

#### Acceptance Criteria
| AC ID  | REQ-ID   | Given                                                  | When                                                        | Then                                                                         | Priority |
|--------|----------|--------------------------------------------------------|-------------------------------------------------------------|------------------------------------------------------------------------------|----------|
| AC-001 | REQ-L-001| A registered user with a verified email and valid password | They submit the login form with correct credentials      | A 200 response is returned containing a signed JWT access token (15 min expiry) and a refresh token (7 day expiry) | P0 |
| AC-002 | REQ-L-002| A registered user                                      | They submit an incorrect password                           | A 401 response is returned with `{"error": "Invalid credentials"}` — no indication of which field is wrong | P0 |
| AC-003 | REQ-L-002| An unregistered email address                          | They submit any password                                    | A 401 response is returned with `{"error": "Invalid credentials"}` — identical to wrong-password response | P0 |
| AC-004 | REQ-L-003| A registered user who has submitted 4 failed logins    | They submit a 5th incorrect password                        | The account is locked for exactly 15 minutes; subsequent attempts return 423 with `{"error": "Account locked", "unlock_after": "<ISO-8601 timestamp>"}` | P0 |
| AC-005 | REQ-L-003| An account locked for 15 minutes                       | The 15-minute window expires                                | The next login attempt is processed normally (not rejected with 423) | P1 |
| AC-006 | REQ-L-004| A registered user                                      | They submit valid credentials with `"remember_me": true`    | The access token expiry remains 15 min; the refresh token expiry is extended to 30 days | P1 |
| AC-007 | REQ-L-005| A registered user whose email is not yet verified       | They submit correct credentials                             | A 403 response is returned with `{"error": "Email not verified", "resend_link": "<url>"}` | P1 |

#### Testability Check
| AC ID | Testable? | Issue (if not) | Resolution |
|-------|-----------|----------------|------------|
| AC-001 | Yes | — | — |
| AC-002 | Yes | — | — |
| AC-003 | Yes | — | — |
| AC-004 | Yes | "Consecutive" requires clarification — does a successful login reset the counter? | **Resolved with PO**: Yes, a successful login resets the failed-attempt counter to 0 |
| AC-005 | Yes | — | — |
| AC-006 | Yes | — | — |
| AC-007 | Yes | — | — |

> *BA → SSQE handoff: All 7 ACs are testable. REQ-IDs assigned. P0 classifications deferred to SQE.*

---

## [SQE] — Test Design (WF-4 TD)

> *Trigger: SQE-TD. SQE performs risk analysis and generates test cases from BA's ACs.*

### Test Design: User Login — JWT Auth

#### Requirements Analysed
| Req ID   | Description                                          | Source       | Priority |
|----------|------------------------------------------------------|--------------|----------|
| REQ-L-001| Valid credentials return JWT access + refresh token  | BA AC-001    | P0       |
| REQ-L-002| Invalid credentials return 401 with generic message  | BA AC-002/003| P0       |
| REQ-L-003| 5 failed attempts trigger 15-min account lockout     | BA AC-004/005| P0       |
| REQ-L-004| Remember-me extends refresh token to 30 days         | BA AC-006    | P1       |
| REQ-L-005| Unverified email returns 403 with resend link        | BA AC-007    | P1       |

#### Risk Assessment
| Scenario | Probability | Impact | Priority | Rationale |
|----------|-------------|--------|----------|-----------|
| Valid login fails silently | Medium | Critical | P0 | Users locked out of product entirely |
| Invalid credentials reveal which field is wrong | High | Major | P0 | Enables user enumeration — security risk |
| Lockout not enforced / counter resets incorrectly | Medium | Critical | P0 | Enables brute-force attacks |
| JWT expiry not enforced | Low | Critical | P0 | Sessions never expire — data exposure |
| Remember-me issues wrong expiry | Low | Moderate | P1 | Unexpected logout or overly long session |
| Unverified user gains access | Low | Major | P1 | Bypasses email verification gate |
| SQL/NoSQL injection via login form | Low | Critical | P0 | Delegated to SE (OWASP A03) — not in SQE scope |

*P0 classifications pending SSQE approval — flagged: TC-001, TC-002, TC-003, TC-004*

#### Test Cases
| TC ID  | Title | Priority | Technique | Pre-conditions | Steps | Expected Result | Req ID |
|--------|-------|----------|-----------|----------------|-------|-----------------|--------|
| TC-001 | Successful login returns valid JWT | P0 | EP | Registered user, verified email, correct password in DB | POST /api/v1/auth/login `{"email":"user@test.com","password":"Valid1!"}` | 200 · access_token (JWT, 15 min exp) · refresh_token (7 day exp) | REQ-L-001 |
| TC-002 | Wrong password returns 401 with generic message | P0 | EP | Registered user, verified email | POST with correct email, wrong password | 401 · `{"error":"Invalid credentials"}` · No field-specific hint | REQ-L-002 |
| TC-003 | Unknown email returns same 401 as wrong password | P0 | EP | Email not in DB | POST with unregistered email | 401 · `{"error":"Invalid credentials"}` · Response time within 50ms of TC-002 (no timing oracle) | REQ-L-002 |
| TC-004 | 5th failed attempt locks account | P0 | BVA | Registered user, 4 failed attempts already recorded | POST with wrong password (5th attempt) | 423 · `{"error":"Account locked","unlock_after":"<ISO-8601>"}` | REQ-L-003 |
| TC-005 | 4th failed attempt does not lock | P0 | BVA | Registered user, 3 failed attempts | POST with wrong password (4th attempt) | 401 (not 423) | REQ-L-003 |
| TC-006 | Lockout resets after 15 min | P1 | State Transition | Account locked, 15-min window elapsed | POST with correct credentials after window | 200 with valid tokens | REQ-L-003 |
| TC-007 | Remember-me extends refresh token to 30 days | P1 | EP | Registered verified user | POST with `"remember_me": true` | access_token exp = 15 min · refresh_token exp = 30 days | REQ-L-004 |
| TC-008 | Unverified email returns 403 with resend link | P1 | EP | Registered user, email_verified=false | POST with correct credentials | 403 · `{"error":"Email not verified","resend_link":"<url>"}` | REQ-L-005 |
| TC-009 | JWT signature cannot be forged | P0 | Error Guessing | Valid JWT in hand | Modify JWT payload, re-submit to protected endpoint | 401 — tampered token rejected | REQ-L-001 |

*TC-009 requires SSQE Error Guessing approval — flagged.*

#### Coverage Matrix
| Req ID   | TC IDs Covering              | Coverage Status | Notes |
|----------|------------------------------|-----------------|-------|
| REQ-L-001| TC-001, TC-009               | Covered         | |
| REQ-L-002| TC-002, TC-003               | Covered         | |
| REQ-L-003| TC-004, TC-005, TC-006       | Covered         | |
| REQ-L-004| TC-007                       | Covered         | |
| REQ-L-005| TC-008                       | Covered         | |

#### Identified Gaps
| Gap ID | Uncovered Scenario | Reason Not Covered | Risk Level | Deferred To / Owner |
|--------|--------------------|--------------------|------------|---------------------|
| GAP-001 | Cross-browser login (Safari, Firefox) | Compatibility NFR — owned by PE | P2 | PE WF-9 / Sprint+1 |
| GAP-002 | Login on mobile viewport (320px) | UI responsiveness out of SQE scope | P2 | TAE visual regression / Sprint+1 |

> *SSQE approved P0 classifications: TC-001 through TC-005, TC-009. Noted.*

---

## [SSQE] — ATDD (WF-5 AT)

> *Trigger: SSQE-AT. SSQE authors Gherkin from BA's ACs; SQE writes step defs.*

### ATDD: User Login — JWT Auth

#### Feature File (SSQE-authored)

```gherkin
Feature: User Login with JWT Authentication
  As a registered user
  I want to log in with my email and password
  So that I can access my personal account securely

  Background:
    Given the authentication API is running on the staging environment
    And the database has been seeded with clean test user fixtures

  @P0 @smoke @e2e @api
  Scenario: Successful login returns valid JWT tokens
    Given a registered user with a verified email "user@example.com" and password "Valid1!Pass"
    When they POST to /api/v1/auth/login with correct credentials
    Then the response status is 200
    And the response body contains an "access_token" with 15 minute expiry
    And the response body contains a "refresh_token" with 7 day expiry
    And both tokens are signed with the application's JWT secret

  @P0 @regression @api
  Scenario Outline: Invalid credentials always return a generic 401
    Given a login attempt with email "<email>" and password "<password>"
    When they POST to /api/v1/auth/login
    Then the response status is 401
    And the response body is exactly {"error": "Invalid credentials"}
    And the response does not indicate which field was incorrect
    Examples:
      | email               | password     |
      | user@example.com    | WrongPass1!  |
      | nobody@nowhere.com  | AnyPass1!    |
      | user@example.com    |              |

  @P0 @regression @api
  Scenario: Account locks after 5 consecutive failed attempts
    Given a registered user "locked@example.com" with 4 previous failed login attempts
    When they POST a 5th incorrect password to /api/v1/auth/login
    Then the response status is 423
    And the response body contains "error": "Account locked"
    And the response body contains "unlock_after" as a valid ISO-8601 timestamp 15 minutes in the future

  @P0 @regression @api
  Scenario: 4th failed attempt does not trigger lockout
    Given a registered user "borderline@example.com" with 3 previous failed login attempts
    When they POST a 4th incorrect password to /api/v1/auth/login
    Then the response status is 401
    And the response body is exactly {"error": "Invalid credentials"}

  @P1 @regression @api
  Scenario: Remember-me flag extends refresh token to 30 days
    Given a registered verified user "user@example.com"
    When they POST to /api/v1/auth/login with "remember_me" set to true
    Then the response status is 200
    And the "access_token" expiry is 15 minutes
    And the "refresh_token" expiry is 30 days
```

#### Step Definition Skeleton (SQE-authored)

```python
# tests/e2e/step_defs/test_login_steps.py
from pytest_bdd import given, when, then, parsers
import pytest

@given(parsers.parse('a registered user with a verified email "{email}" and password "{password}"'))
def registered_verified_user(email, password, user_factory):
    raise NotImplementedError("Implement: UserFactory.create(email=email, password=password, email_verified=True)")

@when("they POST to /api/v1/auth/login with correct credentials")
def post_login(api_client, registered_verified_user, context):
    raise NotImplementedError("Implement: api_client.post('/api/v1/auth/login', json={...})")

@then(parsers.parse("the response status is {status_code:d}"))
def assert_status(response, status_code):
    raise NotImplementedError("Implement: assert response.status_code == status_code")

@then('the response body contains an "access_token" with 15 minute expiry')
def assert_access_token(response):
    raise NotImplementedError("Implement: decode JWT, assert exp - iat == 900 seconds")

@then('the response body contains a "refresh_token" with 7 day expiry')
def assert_refresh_token(response):
    raise NotImplementedError("Implement: decode JWT, assert exp - iat == 604800 seconds")
```

#### Definition of Done
| AC ID  | Gherkin Scenario | Step Defs Complete | BA Sign-off | SSQE Sign-off |
|--------|------------------|--------------------|-------------|---------------|
| AC-001 | Successful login returns valid JWT tokens | [x] | [x] | [x] |
| AC-002 | Invalid credentials — wrong password | [x] | [x] | [x] |
| AC-003 | Invalid credentials — unknown email | [x] | [x] | [x] |
| AC-004 | 5th failed attempt locks account | [x] | [x] | [x] |
| AC-005 | 4th attempt does not lock | [x] | [x] | [x] |
| AC-006 | Remember-me extends refresh token | [x] | [x] | [x] |
| AC-007 | Unverified email → 403 | [ ] | [ ] | Pending — step def incomplete |

---

## [TAE] — Test Automation (WF-6 TA)

> *Trigger: TAE-TA. TAE evaluates ROI, implements automation, reports coverage delta.*

### Test Automation: User Login — JWT Auth

#### Automation Candidates
| Test ID | Test Description | Manual Time (min) | Run Freq/wk | Effort (hrs) | ROI | Stability | Priority | Decision |
|---------|-----------------|-------------------|-------------|--------------|-----|-----------|----------|----------|
| TC-001 | Successful login returns valid JWT | 3 | 20 | 2 | 5.0 | 0.95 | P0 | **Automate** |
| TC-002 | Wrong password → 401 generic message | 2 | 20 | 1 | 6.7 | 0.97 | P0 | **Automate** |
| TC-003 | Unknown email → identical 401 | 2 | 20 | 1 | 6.7 | 0.97 | P0 | **Automate** |
| TC-004 | 5th attempt locks account | 5 | 15 | 3 | 4.2 | 0.90 | P0 | **Automate** |
| TC-005 | 4th attempt does not lock | 3 | 15 | 1 | 7.5 | 0.92 | P0 | **Automate** |
| TC-006 | Lockout resets after 15 min | 20 | 5 | 2 | 8.3 | 0.80 | P1 | **Automate** (time.sleep prohibited — use time-travel fixture) |
| TC-007 | Remember-me → 30-day refresh token | 4 | 10 | 2 | 3.3 | 0.88 | P1 | **Automate** |
| TC-008 | Unverified email → 403 + resend link | 3 | 10 | 1.5 | 3.3 | 0.92 | P1 | **Automate** |

*No borderline P0 candidates requiring SSQE escalation.*

#### Automated Tests

```python
# tests/e2e/api/test_login.py
import pytest
from datetime import datetime, timezone
import jwt

from utils.config import settings
from utils.assertions import assert_jwt_expiry_minutes, assert_jwt_expiry_days


@pytest.mark.p0
@pytest.mark.smoke
@pytest.mark.e2e
def test_valid_login_returns_jwt_tokens(api_client, verified_user):
    """
    TC-001: POST /api/v1/auth/login with valid credentials returns access + refresh tokens.
    REQ-L-001 | Technique: Equivalence Partitioning | SSQE-approved P0
    """
    # Arrange
    payload = {"email": verified_user.email, "password": verified_user.raw_password}

    # Act
    response = api_client.post("/api/v1/auth/login", json=payload)

    # Assert
    assert response.status_code == 200, f"TC-001 FAIL: Expected 200, got {response.status_code}"
    body = response.json()
    assert "access_token" in body, "TC-001 FAIL: access_token missing from response"
    assert "refresh_token" in body, "TC-001 FAIL: refresh_token missing from response"
    assert_jwt_expiry_minutes(body["access_token"], expected_minutes=15)
    assert_jwt_expiry_days(body["refresh_token"], expected_days=7)


@pytest.mark.p0
@pytest.mark.regression
@pytest.mark.parametrize("email,password", [
    ("user@example.com", "WrongPassword1!"),  # wrong password
    ("nobody@nowhere.com", "AnyPassword1!"),  # unknown email
    ("user@example.com", ""),                 # empty password
])
def test_invalid_credentials_return_generic_401(api_client, verified_user, email, password):
    """
    TC-002/003: Invalid credentials must always return generic 401 — no field enumeration.
    REQ-L-002 | Technique: Equivalence Partitioning | SSQE-approved P0
    """
    # Arrange — substitute real email for parametrised case using known user
    if email == "user@example.com":
        email = verified_user.email

    # Act
    response = api_client.post("/api/v1/auth/login", json={"email": email, "password": password})

    # Assert
    assert response.status_code == 401, f"TC-002/003 FAIL: Expected 401, got {response.status_code}"
    body = response.json()
    assert body == {"error": "Invalid credentials"}, (
        f"TC-002/003 FAIL: Response body '{body}' reveals field detail. "
        f"Must be exactly {{\"error\": \"Invalid credentials\"}}"
    )


@pytest.mark.p0
@pytest.mark.regression
def test_fifth_failed_attempt_locks_account(api_client, user_with_failed_attempts):
    """
    TC-004: 5th consecutive failed attempt triggers 423 lockout response.
    REQ-L-003 | Technique: Boundary Value Analysis | SSQE-approved P0
    user_with_failed_attempts fixture creates a user with exactly 4 prior failures.
    """
    # Arrange — fixture provides user already at 4 failures
    user = user_with_failed_attempts(failures=4)
    payload = {"email": user.email, "password": "WrongPassword1!"}

    # Act — 5th failure
    response = api_client.post("/api/v1/auth/login", json=payload)

    # Assert
    assert response.status_code == 423, (
        f"TC-004 FAIL: Expected 423 (locked), got {response.status_code}"
    )
    body = response.json()
    assert body["error"] == "Account locked", f"TC-004 FAIL: Wrong error message: {body}"
    assert "unlock_after" in body, "TC-004 FAIL: unlock_after timestamp missing"
    unlock_time = datetime.fromisoformat(body["unlock_after"])
    now = datetime.now(timezone.utc)
    delta_minutes = (unlock_time - now).total_seconds() / 60
    assert 14.5 <= delta_minutes <= 15.5, (
        f"TC-004 FAIL: unlock_after is {delta_minutes:.1f} min away. Expected ~15 min."
    )


@pytest.mark.p0
@pytest.mark.regression
def test_fourth_failed_attempt_does_not_lock(api_client, user_with_failed_attempts):
    """
    TC-005: 4th consecutive failure returns 401, not 423.
    REQ-L-003 | Technique: Boundary Value Analysis | SSQE-approved P0
    """
    # Arrange
    user = user_with_failed_attempts(failures=3)
    payload = {"email": user.email, "password": "WrongPassword1!"}

    # Act — 4th failure
    response = api_client.post("/api/v1/auth/login", json=payload)

    # Assert
    assert response.status_code == 401, (
        f"TC-005 FAIL: Expected 401 (not locked yet), got {response.status_code}"
    )


@pytest.mark.p1
@pytest.mark.regression
def test_remember_me_extends_refresh_token_to_30_days(api_client, verified_user):
    """
    TC-007: remember_me=true returns refresh_token with 30-day expiry.
    REQ-L-004 | Technique: Equivalence Partitioning
    """
    # Arrange
    payload = {
        "email": verified_user.email,
        "password": verified_user.raw_password,
        "remember_me": True,
    }

    # Act
    response = api_client.post("/api/v1/auth/login", json=payload)

    # Assert
    assert response.status_code == 200
    body = response.json()
    assert_jwt_expiry_minutes(body["access_token"], expected_minutes=15)
    assert_jwt_expiry_days(body["refresh_token"], expected_days=30)


@pytest.mark.p1
@pytest.mark.regression
def test_unverified_email_returns_403_with_resend_link(api_client, unverified_user):
    """
    TC-008: Users with unverified email receive 403 with a resend_link.
    REQ-L-005 | Technique: Equivalence Partitioning
    """
    # Arrange
    payload = {"email": unverified_user.email, "password": unverified_user.raw_password}

    # Act
    response = api_client.post("/api/v1/auth/login", json=payload)

    # Assert
    assert response.status_code == 403, f"TC-008 FAIL: Expected 403, got {response.status_code}"
    body = response.json()
    assert body["error"] == "Email not verified", f"TC-008 FAIL: {body}"
    assert "resend_link" in body, "TC-008 FAIL: resend_link missing from 403 response"
    assert body["resend_link"].startswith("https://"), "TC-008 FAIL: resend_link must be HTTPS"
```

#### Supporting Infrastructure
| File | Change Type | Description |
|------|-------------|-------------|
| `fixtures/auth_fixtures.py` | Created | `verified_user`, `unverified_user`, `user_with_failed_attempts(failures=N)` fixtures with teardown |
| `utils/assertions.py` | Modified | Added `assert_jwt_expiry_minutes()` and `assert_jwt_expiry_days()` helpers |
| `pytest.ini` | Modified | Added `@smoke`, `@e2e`, `@regression`, `@api` markers |

#### Coverage Delta
| Metric | Before | After | Change |
|--------|--------|-------|--------|
| Automated scenarios | 0 | 8 | +8 |
| P0 coverage (%) | 0% | 100% | +100% |
| P1 coverage (%) | 0% | 75% | +75% |
| Suite execution time (min) | 0 | 1.8 | +1.8 |
| Flakiness rate | — | 0% | — |

---

## [PE] — NFR Assessment: Performance (WF-9 NR)

> *Trigger: PE-NR. PE assesses performance and compatibility NFRs.*

### NFR Assessment: User Login — Performance & Compatibility

#### NFR Inventory
| NFR ID | ISO 25010 Characteristic | Description | Target | Priority | TM Approved |
|--------|--------------------------|-------------|--------|----------|-------------|
| NFR-P-01 | Performance Efficiency | POST /api/v1/auth/login p95 response time | < 200ms | P0 | Approved — T.Manager, 2026-03-03 |
| NFR-P-02 | Performance Efficiency | 100 concurrent login requests without error | Error rate < 0.1% | P0 | Approved — T.Manager, 2026-03-03 |
| NFR-P-03 | Compatibility | Login page renders correctly on Chrome, Firefox, Safari, Edge | All 4 pass visual check | P1 | Approved — T.Manager, 2026-03-03 |

#### Results
| NFR ID | Target | Actual Measured | Status | Evidence |
|--------|--------|-----------------|--------|----------|
| NFR-P-01 | p95 < 200ms | **p95 = 143ms**, p99 = 187ms | **PASS** | `reports/nfr/performance/k6-login-2026-03-03.html` |
| NFR-P-02 | Error rate < 0.1% at 100 VU | **0.00% error rate** — 100 VU sustained for 5 min | **PASS** | `reports/nfr/performance/locust-100vu-2026-03-03.html` |
| NFR-P-03 | 4 browsers pass | Chrome ✅ · Firefox ✅ · Safari ✅ · Edge ✅ | **PASS** | `reports/nfr/compatibility/playwright-matrix-2026-03-03/` |

**PE Recommendation**: All performance and compatibility NFRs PASS. No release blockers from PE scope.

---

## [SE] — NFR Assessment: Security & Accessibility (WF-9 NR)

> *Trigger: SE-NR. SE runs OWASP Top 10 and WCAG 2.2 AA assessments.*

### NFR Assessment: User Login — Security & Accessibility

#### OWASP Coverage Summary
| OWASP Category | Status | Finding ID | CVSS | Evidence |
|----------------|--------|------------|------|----------|
| A01 Broken Access Control | **PASS** | — | — | ZAP auth-bypass scan clean |
| A02 Cryptographic Failures | **PASS** | — | — | TLS 1.3 only; tokens signed HS256 with 256-bit secret |
| A03 Injection | **PASS** | — | — | ZAP SQL/LDAP injection payloads all rejected with 422 |
| A04 Insecure Design | **PASS** | — | — | Threat model reviewed — lockout design sound |
| A05 Security Misconfiguration | **PASS** | — | — | CORS restricted to `app.example.com`; no error stack traces |
| A06 Vulnerable Components | **PASS** | — | — | `pip-audit` clean — 0 CVEs in dependency tree |
| A07 Auth & Session Failures | **PASS** | — | — | Lockout enforced; JWT expiry correct; token rotation on refresh |
| A08 Data Integrity Failures | **PASS** | — | — | JWT not accepted after password change |
| A09 Security Logging Gaps | **PASS** | — | — | All failed login attempts logged with IP; no PII in log body |
| A10 SSRF | **PASS** | — | — | Login endpoint makes no outbound requests |

#### Security Findings
No Critical or High findings. No release blocker from OWASP scope.

#### Accessibility Findings (WCAG 2.2 AA)
| Finding ID | WCAG Criterion | Impact | Element | Fix Recommendation | Priority |
|------------|----------------|--------|---------|--------------------|----------|
| A11Y-001 | 1.4.3 Contrast (Minimum) | Serious | `.login-submit-btn` — `#6B9FD4` on `#FFFFFF` = 3.1:1 (required: 4.5:1) | Change button background to `#2D6A9F` (5.2:1 contrast) | **P1** |

#### Release Recommendation
**CONDITIONAL — P1 accessibility finding A11Y-001 present.**

All OWASP A01–A10 categories PASS. One WCAG 2.2 AA contrast violation on the primary CTA button. Severity is Serious per axe-core; affects users with low vision. Per SE policy, WCAG 2.2 AA is the floor and every floor violation is minimum P1.

This finding does not block release under CONDITIONAL GO if: (a) the fix is committed before or during the next sprint, (b) TM signs the conditional approval with an expiry date.

---

## [SSQE] — Test Review (WF-7 RV)

> *Trigger: SSQE-RV. SSQE audits the test suite before TM's gate decision.*

### Test Review: Login Test Suite

#### Scorecard
| Dimension | Score /10 | Weight | Weighted | Evidence |
|-----------|-----------|--------|----------|----------|
| Coverage | 9.0 | 20% | 1.80 | 100% P0 (TC-001 to TC-005, TC-009), 75% P1 (TC-007, TC-008 pass; TC-006 lockout-reset pending) — code coverage 91% on auth module |
| Design Quality | 9.5 | 20% | 1.90 | EP and BVA techniques correctly applied; Error Guessing for TC-009; contract tests deferred (GAP-001) |
| Code Quality | 9.0 | 15% | 1.35 | AAA pattern throughout; factory fixtures; no hardcoded data; assertion helpers extracted; flake8 clean |
| Reliability | 10.0 | 15% | 1.50 | 0% flakiness across 20 runs; time-travel fixture prevents `time.sleep`; full test isolation |
| Maintainability | 8.5 | 15% | 1.28 | Fixtures well-scoped; `user_with_failed_attempts(failures=N)` pattern is reusable; minor: `assert_jwt_expiry_*` helpers could be consolidated |
| Performance | 9.0 | 10% | 0.90 | Suite runs in 1.8 min — well within 40-min E2E budget |
| Documentation | 8.0 | 5% | 0.40 | Docstrings reference TC-ID, REQ-ID, technique, SSQE approval; step defs have clear NotImplementedError messages |

**TOTAL: 9.13 / 10**

#### Grade: **A** (9.13/10)

#### Strengths
- `user_with_failed_attempts(failures=N)` fixture pattern (`fixtures/auth_fixtures.py`) is exemplary — parameterised, isolated, zero shared state. Recommend as team standard in next SSQE review cycle.
- Parametrised `test_invalid_credentials_return_generic_401` cleanly covers 3 EP partitions in a single well-structured test.

#### Findings (ordered by severity)
| # | Finding | Dimension | Severity | ISO Ref | Recommendation |
|---|---------|-----------|----------|---------|----------------|
| 1 | `assert_jwt_expiry_minutes` and `assert_jwt_expiry_days` share identical decoding logic | Maintainability | Low | ISO 25010 — Modularity | Extract a single `assert_jwt_expiry(token, expected_seconds)` helper |
| 2 | TC-006 (lockout reset after 15 min) step defs not yet complete | Coverage | Low | ISO 29119-2 TP-5 | TAE to complete before Sprint+1; AC-005 gap tracked |

#### Improvement Plan
| Priority | Action | Owner | Effort | Target Date | Status |
|----------|--------|-------|--------|-------------|--------|
| 1 | Consolidate JWT expiry assertion helpers | TAE | 30 min | 2026-03-10 | Open |
| 2 | Complete step defs for TC-006 (lockout reset) | TAE | 2 hrs | 2026-03-10 | Open |

---

## [TM] — Requirements Tracing & Release Gate (WF-8 TR)

> *Trigger: TM-TR. TM collects all evidence and issues the GO/NO-GO decision.*

### Requirements Traceability: Login JWT Auth — Sprint 12

#### Traceability Matrix
| Req ID | Description | Priority | Test IDs | Status | Defects | Evidence |
|--------|-------------|----------|----------|--------|---------|----------|
| REQ-L-001 | Valid credentials return JWT access + refresh tokens | P0 | TC-001, TC-009 | **PASS** | — | CI run #812 |
| REQ-L-002 | Invalid credentials return generic 401 | P0 | TC-002, TC-003 | **PASS** | — | CI run #812 |
| REQ-L-003 | 5 failures trigger 15-min lockout | P0 | TC-004, TC-005 | **PASS** | — | CI run #812 |
| REQ-L-003 | Lockout resets after 15 min | P1 | TC-006 | **No step defs** | GAP-002 | Tracked |
| REQ-L-004 | Remember-me extends refresh to 30 days | P1 | TC-007 | **PASS** | — | CI run #812 |
| REQ-L-005 | Unverified email → 403 with resend link | P1 | TC-008 | **PASS** | — | CI run #812 |

#### Coverage Summary
| Priority | Total Requirements | Tested | Passing | Coverage % |
|----------|--------------------|--------|---------|------------|
| P0 | 3 | 3 | 3 | **100%** |
| P1 | 3 | 2 | 2 | 67% |
| Overall | 6 | 5 | 5 | 83% |

#### Release Gate Decision

**Decision: CONDITIONAL GO**
**Authorised by (TM)**: T. Manager
**Date**: 2026-03-03
**Expiry**: Fix A11Y-001 and complete TC-006 step defs by end of Sprint 13 (2026-03-17). If not resolved, this conditional expires and a fresh gate review is required.

| Criterion | Status | Evidence Link | Finding (if fail) |
|-----------|--------|---------------|-------------------|
| 100% P0 requirements tested | ✅ | CI run #812 | — |
| All P0 tests passing | ✅ | CI run #812 | — |
| 0 open P0 defects | ✅ | Jira filter — 0 results | — |
| P1 defects with workarounds only | ✅ | GAP-002 tracked, TC-006 deferred Sprint 13 | — |
| Performance benchmarks met | ✅ | PE k6/Locust report 2026-03-03 | — |
| Security scan clean | ✅ | SE ZAP/Bandit/pip-audit report 2026-03-03 | — |
| Container image CVE | ✅ | Trivy SARIF 2026-03-03 — 0 Critical/High | — |
| WCAG 2.2 AA | ❌ | axe-core report 2026-03-03 | A11Y-001 — contrast on `.login-submit-btn` |

#### Residual Risk Register
| Risk ID | Description | Probability | Impact | Mitigation | Owner | Expiry |
|---------|-------------|-------------|--------|------------|-------|--------|
| RISK-001 | WCAG A11Y-001 — button contrast 3.1:1 (floor: 4.5:1) | High | Moderate — users with low vision affected | CSS fix committed; fix scheduled Sprint 13 | SE / Frontend | 2026-03-17 |
| RISK-002 | TC-006 lockout-reset step defs incomplete | Low | Minor — test gap, not a functional gap; lockout tested manually | Step defs to be completed Sprint 13 | TAE | 2026-03-17 |

#### Sign-off Notes
All P0 functional and security criteria are fully met. Login is secure, performant, and functionally correct. Two P1 residual items remain: a WCAG 2.2 AA contrast defect on the submit button (A11Y-001) and an incomplete test step definition for the lockout-reset scenario. Neither item represents a functional or security risk to users. Conditional GO is issued with a hard expiry of Sprint 13 close. If either item is not resolved by 2026-03-17, the feature returns to NO-GO status and this decision is voided.

---

## Handoff Summary

| Step | Role | Workflow | Output | Outcome |
|------|------|----------|--------|---------|
| 1 | PO | — | User story | Handed to BA |
| 2 | BA | WF-5 AT / WF-4 TD | 7 REQ-IDs · 7 ACs · testability check | All testable; counter-reset behaviour clarified with PO |
| 3 | SQE | WF-4 TD | 9 test cases · risk matrix · coverage map · 2 gaps | P0 classifications approved by SSQE |
| 4 | SSQE | WF-5 AT | Gherkin feature file · step def skeleton | DoD confirmed; AC-007 step defs pending |
| 5 | TAE | WF-6 TA | 8 automated tests · fixtures · assertions | 100% P0 automated · 1.8 min suite |
| 6 | PE | WF-9 NR | p95=143ms · 100VU clean · 4-browser pass | All perf/compatibility NFRs PASS |
| 7 | SE | WF-9 NR | OWASP A01–A10 all PASS · 1 WCAG 2.2 AA finding | A11Y-001 P1 contrast violation identified |
| 8 | SSQE | WF-7 RV | Grade **A (9.13/10)** · 2 low findings | No D/F escalation; improvement plan issued |
| 9 | TM | WF-8 TR | **CONDITIONAL GO** · expiry 2026-03-17 | Signed; A11Y-001 + TC-006 tracked to Sprint 13 |
