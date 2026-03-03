# WF-5: ATDD — Acceptance Test Driven Development (AT)

> **Workflow Code**: `WF-5` · `AT`
> **Primary Roles**: SSQE (Gherkin authorship) · BA (story and AC authorship)
> **Supporting Role**: SQE (step definition implementation)
> **Trigger**: `AT` · `BA-AT` · `SSQE-AT` · "acceptance tests first" · "ATDD for [feature]"
> **ISO 29119-2**: TP-4 (Test Design), TP-3 (Test Planning)
> **ISO 25010**: Functional Suitability — Completeness, Correctness

---

## Purpose

Write failing acceptance tests BEFORE implementation begins. Cross-role ceremony: BA writes the story, SSQE authors Gherkin, SQE codes step definitions.

---

## Red–Green–Refactor Cycle

```
Step 1: RED    — SSQE writes failing acceptance test(s) from BA user story
Step 2: STEP   — SQE writes step definitions that fail with NotImplementedError
Step 3: GREEN  — Developer implements the minimum code to pass
Step 4: REFACTOR — Clean up without breaking tests (SSQE reviews)
```

---

## Role Responsibilities in WF-5

| Phase                    | BA                          | SSQE                     | SQE                       |
|--------------------------|-----------------------------|--------------------------|---------------------------|
| User Story               | Authors                     | Reviews for testability  | Reads for context         |
| Acceptance Criteria (AC) | Authors — Given/When/Then   | Reviews + adds edge cases| Reviews                   |
| Gherkin Feature File     | Provides input and AC       | Authors and owns         | Reviews syntax             |
| Step Definitions         | N/A                         | Reviews structure        | Authors implementation     |
| Definition of Done       | Signs off on all ACs met    | Signs off on Gherkin     | Signs off on step defs     |

---

## Gherkin Feature File Format (SSQE-authored)

```gherkin
Feature: [Feature Name — readable by non-technical stakeholders]
  As a [business role — not a technical role]
  I want [specific capability]
  So that [measurable business value]

  Background:
    Given [shared precondition applying to all scenarios]

  @P0 @smoke @e2e
  Scenario: Happy path — [concise description]
    Given [measurable, observable precondition]
    When  [specific, single action]
    Then  [observable, verifiable outcome]
    And   [additional verification if needed]

  @P1 @regression
  Scenario Outline: [Parameterised case — e.g., invalid input variants]
    Given [precondition with <parameter>]
    When  [action with <input>]
    Then  [expected outcome with <expected>]
    Examples:
      | parameter | input        | expected                    |
      | standard  | valid@co.com | Welcome back message shown  |
      | empty     |              | "Email required" shown      |
      | malformed | @notvalid    | "Invalid email format" shown|

  @P2 @regression
  Scenario: Edge case — [description]
    Given [edge case precondition]
    When  [action]
    Then  [expected outcome]
```

Gherkin rules:
- Scenarios must be readable by a Product Owner without QA knowledge
- Each `When` contains exactly one action — split if "and" appears in a `When` step
- Scenarios are tagged with P-level AND category markers (`@smoke`, `@regression`, `@e2e`, `@api`)

---

## Step Definition Skeleton (SQE-authored)

```python
# tests/e2e/step_defs/test_[feature]_steps.py
from pytest_bdd import given, when, then, parsers
import pytest

@given("a registered user with a verified email address")
def registered_user(clean_user):
    assert clean_user.email_verified, "Fixture must provide a verified user"

@when(parsers.parse('the user submits the login form with email "{email}"'))
def submit_login_form(page, email, login_page):
    raise NotImplementedError("Implement: LoginPage.login(email, password)")

@then("the dashboard is displayed")
def dashboard_displayed(page, dashboard_page):
    raise NotImplementedError("Implement: DashboardPage.is_loaded()")
```

---

## Output Format

```markdown
## ATDD: [User Story Title]

### User Story (BA-authored)
As a [role], I want [capability], so that [benefit].

**REQ-IDs**: REQ-001, REQ-002

### Acceptance Criteria (BA-authored, SSQE-reviewed)
| AC ID  | Given                | When             | Then                         | Priority |
|--------|----------------------|------------------|------------------------------|----------|
| AC-001 | [precondition]       | [action]         | [verifiable outcome]         | P0       |

### Feature File (SSQE-authored)
[Full .feature file content — tagged, with Background if applicable]

### Step Definition Skeleton (SQE-authored)
[Python step defs — raise NotImplementedError with TODO description]

### Definition of Done
| AC ID  | Gherkin Scenario | Step Defs Complete | BA Sign-off | SSQE Sign-off |
|--------|------------------|--------------------|-------------|---------------|
| AC-001 | Scenario: [name] | [ ] / [x]          | [ ] / [x]   | [ ] / [x]     |
```
