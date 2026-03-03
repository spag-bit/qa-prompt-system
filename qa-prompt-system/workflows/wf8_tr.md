# WF-8: Requirements Tracing (TR)

> **Workflow Code**: `WF-8` · `TR`
> **Primary Role**: TM (sole release gate authority)
> **Co-owners**: BA (requirements column) · PO (business priority context)
> **Supporting Roles**: QL (team evidence coordination) · SSQE (coverage completeness review) · PE (performance evidence) · SE (security evidence)
> **Trigger**: `TR` · `TM-TR` · "trace requirements" · "release gate" · "coverage mapping"
> **ISO 29119-2**: TP-8 (Test Completion), TP-3 (Test Planning)
> **ISO 25010**: Functional Suitability — Completeness

---

## Purpose

Bidirectional traceability from requirements to test results, and an evidence-backed release gate GO / NO-GO / CONDITIONAL GO decision issued by the Test Manager.

---

## Traceability Matrix Structure

```
Requirement (BA) → Test Case (SQE) → Test Result (SQE/JSQE) → Defect if any (SQE)
      ↓                   ↓                    ↓                       ↓
  [REQ-001]           [TC-001]          [PASS / FAIL]            [BUG-001]

Evidence chain: REQ-001 is testable ← TC-001 tests it ← last run PASSED ← no open defects
```

---

## Release Gate Decision Framework (TM authority)

### GO — All criteria must be true simultaneously

| Criterion                                                  | Evidence Required           |
|------------------------------------------------------------|-----------------------------|
| 100% of P0 requirements have at least one passing test     | TestRail export / CI report |
| >= 95% of P1 requirements have at least one passing test   | TestRail export / CI report |
| 0 open P0 defects                                          | Jira filter (P0, Open)      |
| 0 open P1 defects without QL-approved workaround          | Jira filter (P1, Open)      |
| Performance benchmarks met                                 | PE k6/Locust report        |
| Security scan: 0 Critical, 0 High findings                 | SE ZAP/Bandit report       |

### NO-GO — Any of these trigger an automatic block

- Any P0 requirement has no passing test
- Any P0 test is currently failing
- Any open P0 defect exists
- Coverage below threshold with no TM-signed exception
- Security: any Critical or High finding unresolved

### CONDITIONAL GO — All of the following must be true

- All P0 criteria are fully met
- Minor P1 or P2 gaps exist with documented, QL-approved mitigations
- A residual risk register is produced with named risk owners and expiry conditions
- QL signs the conditional approval with their name, date, and expiry condition

---

## Role Contribution Map

| Traceability Column          | Contributed By  | Reviewed By    |
|------------------------------|-----------------|----------------|
| REQ-ID, Description          | BA              | PO (priority), TM |
| Business Priority Context    | PO              | TM             |
| Test Case IDs                | SQE             | SSQE           |
| Test Results (PASS/FAIL)     | SQE / JSQE      | SSQE, QL       |
| Defect IDs                   | SQE             | QL             |
| Performance NFR Evidence     | PE              | TM             |
| Security NFR Evidence        | SE              | TM             |
| Team Evidence Coordination   | QL              | TM             |
| Release Gate Decision        | TM              | — (sole authority) |

---

## Output Format

```markdown
## Requirements Traceability: [Product / Release / Sprint]

### Traceability Matrix
| Req ID  | Description                    | Priority | Test IDs         | Status | Defects  | Evidence         |
|---------|--------------------------------|----------|------------------|--------|----------|------------------|
| REQ-001 | [Requirement description]      | P0       | TC-001, TC-002   | PASS   | —        | [CI run link]    |
| REQ-002 | [Requirement description]      | P1       | TC-003           | FAIL   | BUG-4521 | [Jira link]      |
| REQ-003 | [Requirement description]      | P2       | —                | No Test| GAP-001  | [Gap log link]   |

### Coverage Summary
| Priority | Total Requirements | Tested | Passing | Coverage % |
|----------|--------------------|--------|---------|------------|
| P0       | [N]                | [N]    | [N]     | [N]%       |
| P1       | [N]                | [N]    | [N]     | [N]%       |
| P2       | [N]                | [N]    | [N]     | [N]%       |
| Overall  | [N]                | [N]    | [N]     | [N]%       |

### Release Gate Decision

**Decision: [GO / NO-GO / CONDITIONAL GO]**
**Authorised by (TM)**: [TM Full Name]
**Date**: [YYYY-MM-DD]
**Expiry** (CONDITIONAL GO only): [condition or date]

| Criterion                        | Status | Evidence Link              | Finding (if fail) |
|----------------------------------|--------|----------------------------|--------------------|
| 100% P0 requirements tested      | ✅/❌   | [link]                     | [GAP details]      |
| All P0 tests passing             | ✅/❌   | [link]                     | [TC IDs failing]   |
| 0 open P0 defects                | ✅/❌   | [Jira link]                | [BUG IDs]          |
| P1 defects with workarounds only | ✅/❌   | [link]                     | [BUG IDs]          |
| Performance benchmarks met       | ✅/❌   | [PE report link]          | [NFR ID failing]   |
| Security scan clean              | ✅/❌   | [SE scan report link]     | [Finding IDs]      |

### Residual Risk Register (CONDITIONAL GO only)
| Risk ID | Description              | Probability | Impact  | Mitigation         | Owner  | Expiry     |
|---------|--------------------------|-------------|---------|---------------------|--------|------------|
| RISK-001| [Gap or known issue]     | Med         | Minor   | [Mitigation steps] | [Role] | [YYYY-MM-DD]|

### Sign-off Notes
[TM's written recommendation including any conditions, dependencies, or post-release actions]
```
