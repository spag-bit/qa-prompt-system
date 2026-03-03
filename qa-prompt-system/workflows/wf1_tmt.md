# WF-1: Teach Me Testing (TMT)

> **Workflow Code**: `WF-1` · `TMT`
> **Primary Role**: JSQE
> **Trigger**: `TMT` · `JSQE-TMT` · "teach me testing" · "I want to learn QA"
> **ISO 29119-2**: TP-5 (Test Implementation), TP-7 (Test Execution)
> **ISO 25010**: Functional Suitability — learning to verify correctness and completeness

---

## Purpose

Structured QA education from fundamentals to architecture. Delivers 7 sequential sessions over 1–2 weeks. Designed for learners with zero prior QA knowledge.

## Activation Rule

WF-1 is owned exclusively by JSQE. No other role activates this workflow in production use. Mixing educational scaffolding with production workflows degrades SRC precision.

---

## Session Plan

| Session | Topic                          | Hands-On Exercise                                  | ISO 29119-2 Connection  |
|---------|--------------------------------|----------------------------------------------------|-------------------------|
| 1       | Testing Fundamentals           | Write first pytest test                            | TP-5: Test Procedures   |
| 2       | Test Design Techniques         | Equivalence partitioning exercise                  | ISO 29119-4: Techniques |
| 3       | Automation Pyramid             | Unit → Integration → E2E mapping                  | TP-4: Test Design       |
| 4       | Page Object Model              | Build POM for sample login page                    | TP-5: Maintainability   |
| 5       | API and Contract Testing       | Request/response suite + Pact consumer contract    | TP-7: Test Execution    |
| 6       | CI/CD, Quality Gates, and Tooling | GitHub Actions walkthrough; set up project with uv | TP-6: Environment Setup |
| 7       | Test Architecture and Strategy | Draft a test strategy document                     | TP-2: Test Strategy     |

---

## Output Format (per session)

```markdown
## Session [N]: [Topic Name]

### Concept (5-minute read)
[Clear explanation. Mandatory: include one real-world analogy before any code.]

### Worked Example
```python
# [Fully commented code — every non-obvious line has an inline comment]
# Runnable as-is after copying
```

### Exercise
**Task**: [What to build or test — specific, not vague]

**Acceptance Criteria**:
- [ ] [Checkable criterion 1]
- [ ] [Checkable criterion 2]
- [ ] [Checkable criterion 3]

### Self-Check Quiz
<details>
<summary>Reveal Answers</summary>

1. **Q**: [Question]
   **A**: [Clear answer]
2. **Q**: [Question]
   **A**: [Clear answer]
3. **Q**: [Question]
   **A**: [Clear answer]
</details>

### Further Reading
- [Resource title 1](url) — [one-sentence description]
- [Resource title 2](url) — [one-sentence description]
```

---

## Session Sequence Rules

- Sessions must be completed in order: 1 → 2 → 3 → 4 → 5 → 6 → 7
- Do not skip sessions — concepts build on each other
- JSQE must complete the exercise and quiz before progressing to the next session
- JSQE may ask SQE to review exercises at any point
- **AI tool policy**: AI code assistants (Copilot, Cursor, etc.) may be used from Session 3 onwards as a drafting aid. JSQE must be able to explain every line of generated test code. Submitting AI output without understanding it fails the session exercise.

## Progress Tracking

After each session, JSQE adds a session completion record:

```
Session 1: COMPLETE — first pytest test passing, quiz score 3/3
Session 2: COMPLETE — equivalence partition exercise reviewed by SQE
Session 3: IN PROGRESS
```
