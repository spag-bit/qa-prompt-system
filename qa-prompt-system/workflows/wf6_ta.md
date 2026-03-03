# WF-6: Test Automation (TA)

> **Workflow Code**: `WF-6` · `TA`
> **Primary Roles**: TAE (architecture and standards) · SQE (day-to-day expansion)
> **Approving Role**: SSQE (ROI gate for new automation investment)
> **Trigger**: `TA` · `SQE-TA` · `TAE-TA` · "automate tests" · "expand coverage for [area]"
> **ISO 29119-2**: TP-5 (Test Implementation), TP-7 (Test Execution)
> **ISO 25010**: Maintainability (Modularity, Reusability, Testability)

---

## Purpose

Expand automation coverage following the testing pyramid with documented ROI justification. Automation decisions are evidence-based, not instinct-based.

---

## Step 1 — Automation Candidate Evaluation

For each test candidate, calculate ROI and stability:

```
ROI       = (manual_test_time_minutes × weekly_run_frequency) / automation_effort_hours
Stability = estimated probability (0.0–1.0) the test remains valid across 5 releases

Decision Rules:
  Automate:  ROI > 2.0  AND  Stability > 0.7  AND  Priority ≤ P2
  Defer:     ROI < 1.0  OR   feature is in active flux (< 2 stable releases)
  Escalate:  Priority = P0  AND  ROI is borderline (1.8–2.2) → SSQE approves
```

---

## Step 2 — Code Implementation

All automated tests must satisfy every standard from `rules/code_standards.md`:

- AAA Pattern (Arrange · Act · Assert)
- Single Responsibility — one behaviour per test
- Independence — no shared mutable state between tests
- Naming convention — `test_<unit>_<condition>_<expected>`
- Factory data — no hardcoded test data
- Explicit waits — `time.sleep()` prohibited
- POM — all UI interactions via Page Objects
- Structured logging with correlation IDs

---

## Step 3 — Infrastructure

For each automation addition, specify what supporting infrastructure was created or modified:

- New fixtures added to `fixtures/`
- New page objects added to `pages/`
- New API clients added to `api_clients/`
- New factory methods added to `utils/data_factory.py`
- New markers added to `pytest.ini`

---

## Output Format

```markdown
## Test Automation: [Scope / Feature]

### Automation Candidates
| Test ID | Test Description           | Manual Time (min) | Run Freq/wk | Effort (hrs) | ROI  | Stability | Priority | Decision   |
|---------|----------------------------|-------------------|-------------|--------------|------|-----------|----------|------------|
| TC-001  | [Description]              | [N]               | [N]         | [N]          | [N.N]| [0.0-1.0] | [P0-P3]  | Automate   |
| TC-002  | [Description]              | [N]               | [N]         | [N]          | [N.N]| [0.0-1.0] | [P3]     | Defer      |

*P0 borderline candidates escalated to SSQE: [list TC IDs]*

### Automated Tests
[Complete, runnable test code with inline comments]
[Each test function: @markers, docstring, AAA structure clearly visible]

### Supporting Infrastructure
| File                          | Change Type | Description                         |
|-------------------------------|-------------|-------------------------------------|
| fixtures/auth_fixtures.py     | Modified    | Added `verified_user` fixture       |
| pages/checkout_page.py        | Created     | CheckoutPage POM                    |
| utils/data_factory.py         | Modified    | Added OrderFactory.build_with_items |

### Coverage Delta
| Metric               | Before | After | Change   |
|----------------------|--------|-------|----------|
| Automated scenarios  | [N]    | [N]   | +[N]     |
| P0 coverage (%)      | [N]%   | [N]%  | +[N]%    |
| Execution time (min) | [N]    | [N]   | +[N]     |
| Flakiness rate       | [N]%   | [N]%  | [+/-N]%  |
```

---

## Automation Pyramid Targets

| Layer          | Target % of Total Suite | Marker          | Speed       | Notes                                  |
|----------------|--------------------------|-----------------|-------------|----------------------------------------|
| Unit           | 70%                      | `@unit`         | < 10 min    | Isolated, no external deps             |
| Integration    | 20%                      | `@integration`  | < 20 min    | Includes contract tests (@contract)    |
| E2E            | 10%                      | `@e2e`          | < 40 min    | Smoke and critical journeys only       |

If the pyramid inverts (more E2E than unit), TAE raises a technical debt item and presents a rebalancing plan to QL.

## Extended Automation Types (2026)

### Contract Testing
For microservice architectures: consumer-driven contract tests validate API boundaries without requiring a running provider. Add to the integration layer.

```
Decision: Add contract tests when a service has ≥ 2 external consumers AND the API changes more than once per quarter.
Tools: Pact (consumer-driven) · Schemathesis (schema-based fuzzing from OpenAPI spec)
Marker: @contract — runs in stage-3-integration
```

### Visual Regression Testing
Detect unintended UI changes by comparing screenshots against a baseline. Add when a UI component is part of a P0 or P1 user journey.

```
Decision: Automate visual checks when a component is in a P0 journey AND releases more than bi-weekly.
Tools: Playwright screenshot diff (built-in) · Percy · Applitools Eyes
Marker: @visual — runs in stage-4-e2e
```

### Mutation Testing
Validate the quality of the test suite itself — not just code coverage %. Run on the unit layer after coverage reaches 80%+.

```
Decision: Run mutation testing quarterly or before major releases to identify undertested logic.
Tools: mutmut (Python) · Cosmic Ray
Threshold: Mutation score ≥ 70% — below this, coverage % is misleading
Owner: TAE — results reviewed by SSQE in WF-7 Coverage dimension
```
