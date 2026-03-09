# WF-11: Test Execution (TE)

> **Workflow Code**: `WF-11` · `TE`
> **Primary Roles**: SQE (scripted execution) · JSQE (execution under supervision)
> **Supporting Roles**: SSQE (exploratory session design) · QL (execution sign-off and defect triage)
> **Trigger**: `TE` · `SQE-TE` · `JSQE-TE` · "execute tests" · "run manual tests" · "exploratory session" · "test execution"
> **ISO 29119-2**: TP-7 (Test Execution) · TP-8 (Test Completion — incident reporting)
> **ISO 29119-3**: Test Case Specification · Test Execution Log · Incident Report
> **ISO 25010**: Functional Suitability (Correctness, Completeness) · Reliability (Maturity)

---

## Purpose

Execute test cases (manual scripted, exploratory, or automated) with structured evidence collection, real-time defect logging, and ISO 29119-3 compliant execution logs. Every execution produces traceable evidence linking back to REQ-IDs (WF-4) and feeding into the release gate (WF-8).

---

## Execution Modes

| Mode | Description | Primary Role | When to Use |
|------|-------------|--------------|-------------|
| **Scripted Manual** | Execute pre-designed test cases from WF-4/WF-5 | SQE, JSQE | Regression cycles, release candidate validation |
| **Exploratory** | Session-based testing with charter, time-box, and notes | SQE, SSQE | New features, risk areas, areas with low scripted coverage |
| **Automated Run** | Trigger and monitor automated suite execution | TAE, SQE | CI/CD pipeline, nightly regression |
| **Smoke** | Quick critical-path validation | SQE, JSQE | Post-deployment, environment validation |

---

## Phase 1 — Execution Planning

### Pre-Execution Checklist

Before any test execution begins, verify:

| Check | Owner | Evidence |
|-------|-------|----------|
| Test environment is stable and accessible | TAE | Environment health check URL returns 200 |
| Test data is seeded or factories are ready | SQE | Data setup script ran or fixtures confirmed |
| Test cases are reviewed and approved | SSQE | WF-4/WF-5 sign-off complete |
| Defect tracking tool is accessible | SQE | Jira/Azure DevOps board link confirmed |
| Execution scope is defined (which TC-IDs) | QL | Execution plan document or sprint scope |
| Browser/device matrix is defined (if UI) | SQE | Matrix table agreed with QL |

### Execution Scope Document

```markdown
## Execution Scope: [Sprint/Release/Feature]

| Field | Value |
|-------|-------|
| Execution Date | [YYYY-MM-DD] |
| Environment | [staging / QA / UAT] |
| Build/Version | [v1.2.3 / commit SHA] |
| Executor | [Name, Role] |
| Scope | [Feature name or TC-ID range] |
| Mode | [Scripted / Exploratory / Smoke] |
| Time Budget | [hours] |
| Browser/Device Matrix | [Chrome 120+, Firefox 121+, Mobile Safari] |
```

---

## Phase 2 — Scripted Manual Execution

### Execution Log Format (ISO 29119-3 Test Execution Log)

For each test case from WF-4, record:

```markdown
### Execution Log Entry

| Field | Value |
|-------|-------|
| TC ID | TC-001 |
| Title | [Test case title from WF-4] |
| Priority | [P0/P1/P2/P3] |
| REQ ID | REQ-001 |
| Executor | [Name, Role] |
| Date/Time | [YYYY-MM-DD HH:MM] |
| Environment | [staging / QA] |
| Build | [v1.2.3] |
| Browser/Device | [Chrome 120 / Windows 11] |

#### Steps Executed
| Step # | Action | Expected Result | Actual Result | Status |
|--------|--------|-----------------|---------------|--------|
| 1 | [Action taken] | [Expected from WF-4] | [What actually happened] | PASS/FAIL |
| 2 | [Action taken] | [Expected from WF-4] | [What actually happened] | PASS/FAIL |

#### Result: PASS / FAIL / BLOCKED / SKIPPED

#### Evidence
- Screenshot: [path or attachment reference]
- Video: [path if recorded]
- Console log: [relevant error if FAIL]

#### Defect Raised (if FAIL)
- Defect ID: BUG-XXXX
- Summary: [one-line defect summary]
- Severity: [P0-P3]
- Steps to reproduce: [reference step # above]
```

### Execution Status Definitions

| Status | Definition | Action Required |
|--------|------------|-----------------|
| **PASS** | All steps executed as expected, all assertions met | None — record evidence |
| **FAIL** | One or more steps produced unexpected results | Raise defect immediately with evidence |
| **BLOCKED** | Cannot execute due to environment, dependency, or prior defect | Log blocker, escalate to QL |
| **SKIPPED** | Intentionally not executed (QL-approved reason required) | Document skip reason and QL approval |
| **DEFERRED** | Moved to next cycle (QL-approved) | Document deferral reason and target cycle |

---

## Phase 3 — Exploratory Testing

### Session-Based Test Management (SBTM)

Exploratory testing follows a structured charter-based approach. Each session is time-boxed and documented.

### Session Charter Template

```markdown
## Exploratory Session Charter

| Field | Value |
|-------|-------|
| Session ID | EXP-[NNN] |
| Charter | "Explore [area] with [resources] to discover [information]" |
| Tester | [Name, Role] |
| Date | [YYYY-MM-DD] |
| Time Box | [60/90/120 minutes] |
| Area Under Test | [Feature/module/page] |
| Risk Focus | [What risk are we investigating?] |
| Environment | [staging / QA] |
| Build | [v1.2.3] |

### Session Notes (real-time)

**[HH:MM]** — [Observation, action taken, or finding]
**[HH:MM]** — [Observation, action taken, or finding]
**[HH:MM]** — [Bug found: brief description → BUG-XXXX raised]
**[HH:MM]** — [Interesting behaviour: [description] — not a bug but worth noting]

### Session Debrief
| Metric | Value |
|--------|-------|
| Duration (actual) | [minutes] |
| Bugs Found | [N] (list BUG IDs) |
| Questions Raised | [list questions for BA/PO] |
| Areas Not Covered | [what was in scope but not reached] |
| Risk Assessment Change | [did risk perception change? up/down/same] |
| Confidence Level | [High/Medium/Low] — in the area tested |

### Coverage Areas Touched
| Area | Depth | Notes |
|------|-------|-------|
| [Sub-feature 1] | Deep / Surface | [finding summary] |
| [Sub-feature 2] | Deep / Surface | [finding summary] |
```

---

## Phase 4 — Defect Reporting (ISO 29119-3 Incident Report)

Every defect raised during execution must follow this structure:

```markdown
## Defect Report

| Field | Value |
|-------|-------|
| Defect ID | BUG-[NNNN] |
| Title | [Verb + noun: "Login fails when..." / "Dashboard shows incorrect..."] |
| Priority | [P0/P1/P2/P3] — using Risk Priority Matrix formula |
| Severity | [Critical/Major/Moderate/Minor] |
| Status | Open |
| Reporter | [Name, Role] |
| Date Found | [YYYY-MM-DD] |
| Found In | [Build version / commit SHA] |
| Environment | [staging / QA / production] |
| Browser/Device | [Chrome 120 / Windows 11 / iPhone 15] |

### Steps to Reproduce
1. [Precise, numbered steps — another tester must be able to reproduce]
2. [Include exact data used, URLs, and user state]
3. [State what was observed vs. what was expected]

### Expected Result
[What should have happened — reference REQ-ID if applicable]

### Actual Result
[What actually happened — be specific, include error messages verbatim]

### Evidence
- Screenshot: [attachment]
- Video: [attachment if available]
- Console errors: [paste relevant errors]
- Network log: [relevant API responses if applicable]

### Impact Assessment
- **User Impact**: [How many users affected? Which user journey?]
- **Business Impact**: [Revenue risk? Compliance risk? Reputation risk?]
- **Workaround Available**: [Yes/No — describe if yes]

### Related
- REQ ID: [REQ-XXX if traceable]
- TC ID: [TC-XXX that found this]
- Related Bugs: [BUG-XXX if related]
```

### Defect Lifecycle

```
Reporter (SQE) → QL Triage → Assigned to Dev → Dev Fix → SQE Verify → QL Close
     ↓                ↓              ↓              ↓           ↓          ↓
   OPEN          TRIAGED        IN PROGRESS      RESOLVED    VERIFIED    CLOSED
                    ↓                                           ↓
              DEFERRED (QL)                              REOPENED (if fix fails)
```

### Defect Triage Rules (QL authority)

| Priority | Triage SLA | Assignment SLA | Fix SLA | Verification SLA |
|----------|-----------|----------------|---------|-------------------|
| P0 | Immediate | Same day | 24 hours | Same day as fix |
| P1 | < 4 hours | < 8 hours | 48 hours | Next business day |
| P2 | < 24 hours | Next sprint planning | Current or next sprint | Within sprint |
| P3 | < 48 hours | Backlog | Best effort | Within 2 sprints |

---

## Phase 5 — Execution Summary and Reporting

### Test Execution Summary Report

```markdown
## Test Execution Summary: [Sprint/Release/Feature]

### Execution Overview
| Metric | Value |
|--------|-------|
| Execution Date Range | [YYYY-MM-DD to YYYY-MM-DD] |
| Environment | [staging] |
| Build/Version | [v1.2.3] |
| Total Test Cases | [N] |
| Executed | [N] |
| Passed | [N] ([N]%) |
| Failed | [N] ([N]%) |
| Blocked | [N] ([N]%) |
| Skipped | [N] ([N]%) |
| Deferred | [N] ([N]%) |

### Pass Rate by Priority
| Priority | Total | Passed | Failed | Blocked | Pass Rate |
|----------|-------|--------|--------|---------|-----------|
| P0 | [N] | [N] | [N] | [N] | [N]% |
| P1 | [N] | [N] | [N] | [N] | [N]% |
| P2 | [N] | [N] | [N] | [N] | [N]% |
| P3 | [N] | [N] | [N] | [N] | [N]% |

### Defect Summary
| Priority | New | Open | In Progress | Verified | Closed |
|----------|-----|------|-------------|----------|--------|
| P0 | [N] | [N] | [N] | [N] | [N] |
| P1 | [N] | [N] | [N] | [N] | [N] |
| P2 | [N] | [N] | [N] | [N] | [N] |
| P3 | [N] | [N] | [N] | [N] | [N] |

### Exploratory Sessions Summary
| Session ID | Charter | Duration | Bugs Found | Confidence |
|-----------|---------|----------|------------|------------|
| EXP-001 | [charter summary] | [N min] | [N] | [H/M/L] |

### Blockers and Risks
| ID | Description | Impact | Owner | Status |
|----|-------------|--------|-------|--------|
| [BLK-001] | [blocker description] | [impact] | [role] | [Open/Resolved] |

### Recommendation for Release Gate (WF-8)
- **P0 Coverage**: [N]% — [GO/NO-GO commentary]
- **P1 Coverage**: [N]% — [GO/NO-GO commentary]
- **Open Critical Defects**: [N] — [list BUG IDs]
- **Overall Confidence**: [High/Medium/Low]
- **Recommendation**: [Proceed to WF-8 / Requires additional testing / Block pending fixes]
```

---

## Quality Rules

- Every executed test case must produce an execution log entry — no "silent" executions
- FAIL status requires an immediate defect report with evidence — never log FAIL without BUG-ID
- BLOCKED and SKIPPED require QL-approved justification — SQE cannot self-approve skips
- Exploratory sessions must follow the charter template — unstructured "ad-hoc testing" is not permitted
- P0 test failures must be communicated to QL within 1 hour of discovery
- Execution summary feeds directly into WF-8 release gate — TM uses this as primary evidence
- JSQE executions must be reviewed by SQE before execution evidence is accepted for WF-8
- Defect reports must include steps to reproduce — "it doesn't work" is never acceptable
- Re-execution after fix must reference the original BUG-ID and confirm resolution
- Evidence (screenshots, logs) must be attached to every FAIL — no text-only failure reports
