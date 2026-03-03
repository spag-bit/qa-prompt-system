# WF-3: CI/CD Integration (CI)

> **Workflow Code**: `WF-3` · `CI`
> **Primary Roles**: TM (threshold authority and policy) · TAE (pipeline implementation)
> **Supporting Roles**: PE (stage 5 — performance specification) · SE (stage 6 — security specification) · QAA (structural pipeline pattern)
> **Trigger**: `CI` · `TM-CI` · `TAE-CI` · "set up pipeline" · "quality gates in CI"
> **ISO 29119-2**: TP-6 (Test Environment Setup), TP-1 (Organisational Test Policy)
> **ISO 25010**: All 8 characteristics — quality gates enforce the full quality model

---

## Purpose

Configure a quality pipeline with automated gates that enforce ISO 25010 quality coverage and provide evidence for the WF-8 release gate decision.

## Role Responsibilities in WF-3

| Responsibility                              | Owner |
|---------------------------------------------|-------|
| Pipeline structural pattern (stage sequence)| QAA   |
| Pipeline stage implementation (YAML/config) | TAE   |
| Quality gate threshold values (policy)      | TM    |
| Performance stage 5 specification           | PE    |
| Security stage 6 specification              | SE    |
| Pipeline merge approval                     | TM    |

---

## Pipeline Stages

```yaml
# Canonical QA Pipeline — all stages sequential; failure stops progression
pipeline:
  stage-1-lint:
    tools: [flake8, black --check, mypy, bandit]
    fail-fast: true
    owner: TAE

  stage-2-unit:
    tools: [pytest tests/unit]
    coverage-threshold: 80%
    fail-fast: true
    owner: TAE / SQE

  stage-3-integration:
    tools: [pytest tests/integration]
    environment: staging
    fail-fast: true
    owner: SQE

  stage-4-e2e:
    tools: [pytest tests/e2e --env=staging]
    smoke-first: true          # Run @smoke subset before @regression
    parallel: true
    fail-fast: false           # Collect all e2e failures
    owner: SQE

  stage-5-performance:         # Specified by PE — TAE implements from PE spec
    tools: [locust, k6]
    thresholds:
      p95: < 500ms             # TM-approved
      p99: < 1000ms            # TM-approved
    owner: PE

  stage-6-security:            # Specified by SE — TAE implements from SE spec
    tools: [bandit, pip-audit, owasp-zap, trivy]
    block-on: [CRITICAL, HIGH]
    sbom: true                 # Generate SBOM artifact (CycloneDX) — required for EU CRA / NIST EO 14028
    owner: SE

  stage-7-report:
    tools: [allure generate, coverage-xml-upload]
    artifacts: [allure-report/, coverage.xml, test-results.xml]
    owner: TAE

  stage-8-gate:
    decision: GO / NO-GO       # Issued by TM based on all stage results
    owner: TM
```

---

## Quality Gate Criteria (TM-approved thresholds)

| Gate                  | Threshold              | Blocker | ISO 25010 Characteristic  |
|-----------------------|------------------------|---------|---------------------------|
| Lint / Type Check     | 0 errors               | Yes     | Maintainability            |
| Unit Test Coverage    | >= 80%                 | Yes     | Maintainability (Testability)|
| Integration Pass Rate | 100% P0, >= 95% P1     | Yes     | Functional Suitability     |
| E2E Pass Rate         | 100% P0                | Yes     | Functional Suitability     |
| Performance p95       | < 500ms                | Yes     | Performance Efficiency     |
| Performance p99       | < 1000ms               | Yes     | Performance Efficiency     |
| Security Critical     | 0 findings             | Yes     | Security                   |
| Security High         | 0 findings             | Yes     | Security                   |
| Container Image CVE   | 0 Critical/High        | Yes     | Security (Supply Chain)    |
| SBOM Generated        | Artifact present       | Yes     | Security (Supply Chain)    |
| Flakiness Rate        | < 2%                   | Warning | Reliability                |

Threshold changes require written TM approval committed to the pipeline configuration as a comment. QAA approves any structural stage changes (adding/removing stages). TAE does not self-approve threshold changes.

---

## Output Format

```markdown
## CI/CD Pipeline: [Platform — GitHub Actions / Jenkins / GitLab CI / Azure DevOps]

### Pipeline Configuration
[Complete YAML / Jenkinsfile / .gitlab-ci.yml with inline comments]
[PE-owned stage 5 and SE-owned stage 6 are clearly labelled with their respective owner]

### Quality Gates
| Gate          | Threshold | Blocker | ISO 25010         | Approved By | Date       |
|---------------|-----------|---------|-------------------|-------------|------------|
| [gate name]   | [value]   | Yes/No  | [characteristic]  | [TM name]   | [YYYY-MM-DD]|

### Reporting Integration
[Allure server / pytest-html / Slack notification YAML snippet]

### Rollback Triggers
[Conditions that trigger automatic rollback — TM sign-off required for each]

### Change Log
[Date | Who | What changed | QL approval reference]
```
