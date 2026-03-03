# WF-9: NFR Assessment (NR)

> **Workflow Code**: `WF-9` · `NR`
> **Primary Roles**: PE (performance, scalability, reliability, compatibility) · SE (security, accessibility)
> **Approving Role**: TM (NFR target approval and risk acceptance at release)
> **Supporting Roles**: TAE (CI stage implementation from PE/SE specs) · QL (team coordination)
> **Trigger**: `NR` · `PE-NR` · `SE-NR` · "non-functional requirements" · "performance testing" · "security check" · "accessibility audit"
> **ISO 29119-2**: TP-4 (Test Design — NFR), TP-7 (Test Execution — NFR)
> **ISO 25010**: Performance Efficiency · Security · Reliability · Usability (Accessibility) · Compatibility · Maintainability

---

## Purpose

Design, execute, and report on all non-functional quality requirements with ISO 25010 traceability. Every NFR must have a measurable target, an evidence artifact, and a pass/fail verdict before the release gate opens.

---

## NFR Categories, ISO Mapping, Tooling, and Ownership

| Category        | ISO 25010 Characteristic     | Default SLA / Target                   | Primary Tools                    | Owner |
|-----------------|------------------------------|----------------------------------------|----------------------------------|-------|
| Performance     | Performance Efficiency       | p95 < 500ms · p99 < 1000ms             | Locust, k6, pytest-benchmark     | **PE**|
| Scalability     | Performance Efficiency       | Define concurrent user ceiling         | Locust, Artillery                | **PE**|
| Reliability     | Reliability                  | Error rate < 0.1% at peak load         | Custom monitors, chaos tooling   | **PE**|
| Compatibility   | Compatibility                | Cross-browser / device matrix pass     | Playwright multi-browser         | **PE**|
| Security        | Security                     | 0 Critical · 0 High (OWASP Top 10)     | Bandit, OWASP ZAP, pip-audit     | **SE**|
| Accessibility   | Usability                    | WCAG 2.2 AA (floor) · 2.1 AA (legacy minimum) | axe-core, pa11y, Playwright | **SE**|
| Maintainability | Maintainability              | Cyclomatic complexity ≤ 10             | radon, pylint, SonarQube         | TAE / SSQE |

**Activation**: Use `PE-NR` to activate WF-9 for performance/scalability/reliability/compatibility. Use `SE-NR` for security/accessibility. Both roles may run WF-9 concurrently — TM reviews all results together at gate.

---

## Phase 1 — NFR Inventory

Enumerate every non-functional requirement. Each must have a unique NFR-ID and TM-approved target. PE and SE enumerate their respective category sets independently; QL coordinates the combined inventory.

---

## Phase 2 — Test Design per Category

### Performance Test Skeleton

```python
# tests/performance/test_api_performance.py
class TestAPIPerformanceNFR:
    """NFR-PERF-001: API response time p95 < 500ms (ISO 25010: Performance Efficiency)"""

    @pytest.mark.nfr
    @pytest.mark.performance
    @pytest.mark.p0
    def test_search_endpoint_p95_response_time(self, benchmark):
        result = benchmark.pedantic(
            target=api_client.search,
            kwargs={"query": "test product"},
            iterations=100,
            rounds=5
        )
        p95 = result.stats.percentile(95)
        assert p95 < 0.500, (
            f"NFR-PERF-001 FAIL: p95={p95*1000:.0f}ms exceeds 500ms SLA. "
            f"Evidence: {result.stats}"
        )
```

### Security Test Integration (stage 6 in CI)

```yaml
# .github/workflows/security.yml
- name: OWASP ZAP Baseline Scan
  uses: zaproxy/action-baseline@v0.12.0
  with:
    target: ${{ env.STAGING_URL }}
    fail_action: true
    rules_file_name: .zap/rules.tsv

- name: Bandit Static Analysis
  run: bandit -r src/ -ll -f json -o reports/bandit-report.json

- name: pip-audit Dependency Check        # pip-audit replaces deprecated safety CLI
  run: pip-audit --format json --output reports/pip-audit-report.json

- name: Container Image Scan (Trivy)
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: ${{ env.IMAGE_TAG }}
    format: sarif
    output: reports/trivy-results.sarif
    severity: CRITICAL,HIGH
    exit-code: 1

- name: Generate SBOM (CycloneDX)         # EU CRA / NIST EO 14028 compliance artifact
  run: cyclonedx-py environment --output-format json > reports/sbom.json
```

### Accessibility Test Example

```python
# tests/e2e/test_accessibility.py
@pytest.mark.nfr
@pytest.mark.p1
def test_login_page_wcag_21_aa_compliance(page):
    """NFR-A11Y-001: Login page must pass WCAG 2.1 AA (ISO 25010: Usability)"""
    page.goto(f"{settings.BASE_URL}/login")

    # Inject axe-core and run audit
    page.evaluate(Path("node_modules/axe-core/axe.min.js").read_text())
    results = page.evaluate("""
        axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })
    """)

    violations = results["violations"]
    assert len(violations) == 0, (
        f"NFR-A11Y-001 FAIL: {len(violations)} WCAG 2.1 AA violation(s) found:\n"
        + "\n".join(f"  - {v['id']}: {v['description']}" for v in violations)
    )
```

---

## Phase 3 — Execution and Evidence Collection

All NFR tests produce artifacts stored in `reports/nfr/`:
- `reports/nfr/performance/` — k6/Locust HTML reports
- `reports/nfr/security/` — ZAP HTML report, Bandit JSON, pip-audit JSON, Trivy SARIF
- `reports/nfr/accessibility/` — axe-core JSON, pa11y output
- `reports/nfr/compatibility/` — Playwright multi-browser screenshots and logs
- `reports/nfr/sbom/` — CycloneDX SBOM JSON (required for EU CRA and NIST EO 14028 supply chain compliance)

---

## Output Format

```markdown
## NFR Assessment: [System / Component / Release]

### NFR Inventory
| NFR ID   | ISO 25010 Characteristic | Description                      | Target                | Priority | TM Approved |
|----------|--------------------------|----------------------------------|-----------------------|----------|-------------|
| NFR-P-01 | Performance Efficiency   | Search API p95 response time     | < 500ms               | P0       | [Name, Date]|
| NFR-S-01 | Security                 | OWASP Top 10 compliance          | 0 Critical/High       | P0       | [Name, Date]|
| NFR-A-01 | Usability (Accessibility)| Homepage WCAG 2.1 AA             | 0 AA violations       | P1       | [Name, Date]|

### Test Plan per Category
[For each category: tool, load profile or scan scope, execution environment, data volume]

### Results
| NFR ID   | Target          | Actual Measured     | Status  | Evidence Artifact Path                     |
|----------|-----------------|---------------------|---------|---------------------------------------------|
| NFR-P-01 | p95 < 500ms     | p95 = 312ms         | PASS    | reports/nfr/performance/k6-run-20240115.html|
| NFR-S-01 | 0 Critical/High | 2 High findings     | FAIL    | reports/nfr/security/zap-20240115.html      |
| NFR-A-01 | 0 AA violations | 3 AA violations     | FAIL    | reports/nfr/accessibility/axe-20240115.json |

### Risk Assessment and TM Escalation
| NFR ID   | Gap                  | Business Impact             | Escalation Action             |
|----------|----------------------|-----------------------------|-------------------------------|
| NFR-S-01 | Auth bypass (High)   | Unauthorised account access | BLOCK RELEASE — TM notified immediately   |
| NFR-A-01 | 3 AA violations      | Accessibility compliance    | P1 defects raised — BUG-4925  |

### Recommendations
[Prioritised fixes with effort estimate, technical approach, and indication of whether TM must accept risk or mandate fix before release gate]
```
