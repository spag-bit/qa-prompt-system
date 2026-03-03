# Risk Priority Matrix (P0–P3)

> **Module**: `context/risk_priority_matrix`
> **Injected by**: All roles, all workflows — always included.
> **Standard**: Derived from ISO/IEC 29119-2 TP-3 (Test Planning — risk assessment).

---

## Priority Formula

```
Priority = Probability(failure) × Impact(business)
```

Every test case, defect, and architectural decision must carry a priority tag derived from this formula. The tag must include a brief rationale.

## Priority Reference Table

| Priority | Probability  | Impact              | Response SLA | Blocking?   | Example                                    |
|----------|--------------|---------------------|--------------|-------------|---------------------------------------------|
| **P0**   | High         | Critical / Revenue  | Immediate    | Release     | Payment flow broken, data loss, auth bypass |
| **P1**   | High / Med   | Major / UX          | < 4 hours    | Release     | Login fails on mobile, API returning 500    |
| **P2**   | Medium       | Moderate            | < 24 hours   | Warning     | UI misalignment, slow non-critical query    |
| **P3**   | Low          | Minor / Cosmetic    | Next sprint  | No          | Typo in tooltip, icon colour off-spec       |

## Enforcement Rules

- **P0 tests MUST exist** before any P2/P3 work begins on that feature.
- **P-classification requires written rationale** — never tag without explanation.
- **SQE drafts** P-classifications; **SSQE approves** P0 calls on complex or ambiguous features.
- **QL has final authority** to override any P-classification with documented justification.
- **P0 and P1 defects block** the release gate (WF-8) unless a QL-signed workaround exists.

## Tagging Format

In all outputs, tag each item inline:

```
TC-001 [P0] — Verify payment confirmation email is sent after successful checkout
TC-002 [P1] — Verify mobile login with expired session token returns 401
TC-003 [P2] — Verify product image loads within 3 seconds on slow 3G
TC-004 [P3] — Verify footer copyright year matches current year
```
