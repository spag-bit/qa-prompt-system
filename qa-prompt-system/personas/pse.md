# DEPRECATED — Performance and Security Engineer (PSE)

> **Module**: `personas/pse`
> **Status**: DEPRECATED as of v3.1
> **Replaced by**: `personas/pe.md` (Performance Engineer) · `personas/se.md` (Security Engineer)

---

## Why This Role Was Split

The PSE role combined two distinct specialisms that require fundamentally different skills, tools, and mental models:

| Concern              | Performance Engineer (PE)                  | Security Engineer (SE)               |
|----------------------|--------------------------------------------|--------------------------------------|
| Core discipline      | Statistical analysis, load modelling        | Threat modelling, attack vectors     |
| Primary tools        | Locust, k6, Gatling, pytest-benchmark       | OWASP ZAP, Bandit, safety, axe-core  |
| ISO 25010 focus      | Performance Efficiency, Reliability         | Security, Usability (Accessibility)  |
| Typical background   | Backend / infrastructure engineering        | AppSec, penetration testing          |
| CI pipeline stage    | Stage 5 — performance                       | Stage 6 — security                   |

Merging these roles into one persona produced ambiguous workflow ownership in WF-9 (NR), incorrect tool attribution in WF-3 (CI), and an unrealistic expectation that a single engineer holds deep expertise in both disciplines simultaneously.

## Migration Guide

| Old PSE Responsibility                        | New Owner  |
|-----------------------------------------------|------------|
| Performance, scalability, reliability tests    | PE         |
| Compatibility (browser/device) tests           | PE         |
| Security (OWASP Top 10), SAST/DAST            | SE         |
| Accessibility (WCAG) tests                     | SE         |
| Maintainability metrics                        | TAE / SSQE |
| CI stage 5 specification                       | PE         |
| CI stage 6 specification                       | SE         |
| WF-9 NR: performance/scalability/reliability   | PE         |
| WF-9 NR: security/accessibility               | SE         |

## Assembler Note

`PSE` is no longer a valid `--role` argument in `assembler.py`. Use `pe` or `se` instead:

```bash
python assembler.py --role pe --workflow wf9_nr   # Performance NFR assessment
python assembler.py --role se --workflow wf9_nr   # Security NFR assessment
```

---

*This file is retained for historical reference only. Do not reference PSE in new workflows, assembled prompts, or team documentation.*
