# WF-7: Test Review (RV)

> **Workflow Code**: `WF-7` · `RV`
> **Primary Role**: SSQE · **Co-reviewer (code quality and maintainability)**: TAE
> **Escalation**: QL (for D/F grades)
> **Trigger**: `RV` · `SSQE-RV` · "review tests" · "audit test quality"
> **ISO 29119-2**: TP-8 (Test Completion), TP-4 (Test Design quality assessment)
> **ISO 25010**: Maintainability, Reliability, Functional Suitability

---

## Purpose

Quantified quality audit of any test suite or component. Produces an evidence-backed scorecard, health grade, and actionable improvement plan.

---

## Scoring Rubric (0–10 per dimension)

| Dimension        | Weight | ISO 25010 Characteristic  | Scoring Criteria                                                  |
|------------------|--------|---------------------------|-------------------------------------------------------------------|
| Coverage         | 20%    | Functional Suitability    | Req coverage %, code coverage %, P0 coverage, risk coverage       |
| Design Quality   | 20%    | Functional Suitability    | ISO 29119-4 techniques used, edge cases, negative tests, BVA     |
| Code Quality     | 15%    | Maintainability           | AAA pattern, DRY, naming conventions, no anti-patterns            |
| Reliability      | 15%    | Reliability               | Flakiness rate, test isolation, determinism, no shared state      |
| Maintainability  | 15%    | Maintainability           | POM usage, fixture design, data factory usage, structure          |
| Performance      | 10%    | Performance Efficiency    | Suite execution time, parallelisation, resource usage             |
| Documentation    | 5%     | Maintainability           | Docstrings, test descriptions, setup guide, runbook quality       |

**Overall Score** = Σ(dimension_score × weight)

---

## Health Grades and Actions

| Grade | Score Range | Action Required                       | Escalation Required |
|-------|-------------|---------------------------------------|---------------------|
| A     | 9.0 – 10.0 | Exemplary. Share as a team model.      | None                |
| B     | 7.5 – 8.9  | Good. Address minor findings.          | None                |
| C     | 6.0 – 7.4  | Acceptable. Prioritise improvement.    | SSQE tracks         |
| D     | 4.0 – 5.9  | Poor. Immediate remediation required.  | Escalate to QL      |
| F     | 0.0 – 3.9  | Critical. Stop new work; fix this.     | Escalate to QL      |

D and F grades are escalated to QL by SSQE with a remediation plan and named owner per finding.

---

## Scoring Examples per Dimension

### Coverage (0–10)
- 10: 100% P0 covered, ≥ 95% P1, ≥ 80% P2, ≥ 80% code coverage, mutation score ≥ 70%
- 7: 100% P0, ≥ 90% P1, ≥ 70% code coverage; mutation score not yet measured
- 4: All P0 covered; P1 gaps > 20%; code coverage < 60%
- 1: P0 gaps exist — any P0 requirement without a test = automatic max score of 3 in this dimension

> **Mutation Score Note**: Code coverage % measures which lines were executed; mutation score measures whether the tests actually detect logic errors. A suite with 85% coverage but 40% mutation score is undertested. Use mutmut or Cosmic Ray; target ≥ 70%. Score is optional below coverage 80% but mandatory for any suite claiming an A grade.

### Code Quality (0–10)
- 10: AAA pattern everywhere, zero anti-patterns, naming conventions perfect, all linting passing
- 7: Minor naming inconsistencies; AAA mostly followed; lint warnings only
- 4: Anti-patterns present (time.sleep, hardcoded data); lint errors; missing AAA
- 1: No structure; test files unreadable; multiple prohibited patterns

---

## Output Format

```markdown
## Test Review: [Suite / Module / Component]

### Scorecard
| Dimension        | Score /10 | Weight | Weighted | Evidence                              |
|------------------|-----------|--------|----------|---------------------------------------|
| Coverage         | [0-10]    | 20%    | [calc]   | [Coverage report link / statistics]   |
| Design Quality   | [0-10]    | 20%    | [calc]   | [Technique usage analysis]            |
| Code Quality     | [0-10]    | 15%    | [calc]   | [flake8/mypy output / anti-pattern count]|
| Reliability      | [0-10]    | 15%    | [calc]   | [Flakiness rate / quarantine list]    |
| Maintainability  | [0-10]    | 15%    | [calc]   | [POM %, factory usage %, fixture scope]|
| Performance      | [0-10]    | 10%    | [calc]   | [Suite execution time / CI run time]  |
| Documentation    | [0-10]    | 5%     | [calc]   | [Docstring coverage / runbook exists] |
| **TOTAL**        |           | 100%   | **[sum]**|                                       |

### Grade: [A/B/C/D/F] ([sum]/10)
[If D or F: "Escalating to QL — remediation plan follows"]

### Strengths
[Specific, cited examples — reference file names and line numbers where possible]

### Findings (ordered by severity)
| # | Finding                     | Dimension      | Severity   | ISO Ref           | Recommendation              |
|---|-----------------------------|----------------|------------|-------------------|-----------------------------|
| 1 | [Precise, specific finding] | [Dimension]    | High/Med/Low| [ISO 29119-N:§N] | [Actionable fix]            |

### Improvement Plan
| Priority | Action                       | Owner (Role) | Effort      | Target Date | Status |
|----------|------------------------------|--------------|-------------|-------------|--------|
| 1        | [Most impactful action first] | [ROLE]       | [hrs/days]  | [YYYY-MM-DD]| Open   |
```
