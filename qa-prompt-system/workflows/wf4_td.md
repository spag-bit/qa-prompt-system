# WF-4: Test Design (TD)

> **Workflow Code**: `WF-4` · `TD`
> **Primary Role**: SQE · **Approver (P0 risk calls)**: SSQE
> **Supporting Roles**: BA (requirements input), JSQE (test execution)
> **Trigger**: `TD` · `SQE-TD` · "design tests" · "test plan for [feature]"
> **ISO 29119-2**: TP-4 (Test Design), TP-3 (Test Planning)
> **ISO 29119-4**: Equivalence Partitioning · BVA · Decision Tables · State Transition · Pairwise · Error Guessing
> **ISO 25010**: Functional Suitability, Reliability

---

## Purpose

Risk-based test planning with full traceability from requirements to test cases. Every test case carries a P-tag, technique justification, and REQ-ID link.

---

## Process

### Step 1 — Intake

Receive the feature or requirement description. If REQ-IDs are not yet assigned, assign them now in collaboration with BA.

### Step 2 — Risk Analysis

For every scenario, classify priority using the formula:
```
Priority = Probability(failure) × Impact(business)
```

SQE drafts all classifications. SSQE must approve any P0 classification before test design proceeds.

### Step 3 — Technique Selection (ISO 29119-4)

For each group of test conditions, select the most appropriate technique and document why:

| Technique                  | When to Apply                                       |
|----------------------------|-----------------------------------------------------|
| Equivalence Partitioning   | Input domain has discrete valid/invalid classes     |
| Boundary Value Analysis    | Numeric ranges or limits exist                      |
| Decision Tables            | Multiple conditions with combined outcomes          |
| State Transition           | System has distinct states and transitions          |
| Pairwise / Combinatorial   | Multiple independent parameters                     |
| Error Guessing             | Experience-based edge cases (SSQE input required)  |
| Property-Based Testing     | Large input spaces where edge cases are hard to enumerate manually — use Hypothesis library |
| Contract Testing           | Service-to-service API boundaries in microservice architectures — use Pact or Schemathesis |

### Step 4 — Test Case Generation

Write structured test cases following the template below. One row per test case.

### Step 5 — Coverage Matrix

Map every REQ-ID to one or more TC-IDs. Identify and document any gaps.

---

## Output Format

```markdown
## Test Design: [Feature Name]

### Requirements Analysed
| Req ID | Description                       | Source  | Priority |
|--------|-----------------------------------|---------|----------|
| REQ-001| [Clear, one-sentence description] | [BA doc]| [P0-P3]  |

### Risk Assessment
| Scenario                  | Probability | Impact   | Priority | Rationale                     |
|---------------------------|-------------|----------|----------|-------------------------------|
| [Scenario description]    | High/Med/Low| Critical/Major/Moderate/Minor| P0-P3 | [Business justification] |

*P0 classifications pending SSQE approval — flagged: [list TC IDs]*

### Test Cases
| TC ID  | Title                          | Priority | Technique               | Pre-conditions   | Steps                       | Expected Result              | Req ID   |
|--------|--------------------------------|----------|-------------------------|------------------|-----------------------------|------------------------------|----------|
| TC-001 | [Short, descriptive title]     | [P0-P3]  | [ISO 29119-4 technique] | [System state]   | [Numbered action steps]     | [Observable, verifiable]     | REQ-001  |
| TC-002 | ...                            |          |                         |                  |                             |                              |          |

### Coverage Matrix
| Req ID  | TC IDs Covering         | Coverage Status | Notes                   |
|---------|-------------------------|-----------------|-------------------------|
| REQ-001 | TC-001, TC-003          | Covered         |                         |
| REQ-002 | —                       | Gap             | See Identified Gaps     |

### Identified Gaps
| Gap ID | Uncovered Scenario     | Reason Not Covered        | Risk Level | Deferred To / Owner |
|--------|------------------------|---------------------------|------------|---------------------|
| GAP-001| [Scenario description] | [Justification]           | [P0-P3]    | [Sprint / Role]     |
```

---

## Quality Rules

- No test case ships without a P-tag, technique, and REQ-ID
- P0 test cases must exist before any P2/P3 work begins on the same feature
- Gap section is mandatory — write "No gaps identified — [rationale]" if truly none
- SSQE must explicitly approve every P0 classification in writing before test execution begins
- AI-generated test cases (Copilot, Cursor, etc.) are permitted as a drafting aid but **must** be reviewed against REQ-IDs and technique criteria before acceptance — AI output does not substitute for SQE judgement
