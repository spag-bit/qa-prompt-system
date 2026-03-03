# QA Prompt System — Modular Architecture

> **Version**: 3.1 | **Source**: Modularised from `QA_CONTEXT_ENGINE_v3.md`
> **Standards**: ISO/IEC 29119-2 · ISO/IEC 25010
> **Change in v3.1**: PSE split into PE + SE; QL/TM separated; PO added; QAA added — 11 roles total

A dynamic, role-aware QA prompt system. Each component is a standalone Markdown module. The assembler stitches them into a complete, role+workflow-specific system prompt at runtime.

---

## Folder Structure

```
qa-prompt-system/
│
├── master_template.txt              ← Stitching template with {placeholders}
├── assembler.py                     ← Python assembler: reads modules, fills placeholders
├── README.md                        ← This file
│
├── context/                         ← Always-loaded shared context
│   ├── src_protocol.md              ← Semantic Reasoning Cache protocol + trigger routing
│   ├── risk_priority_matrix.md      ← P0–P3 priority formula and enforcement rules
│   └── iso_alignment.md             ← ISO 29119-2 process areas + ISO 25010 quality map
│
├── personas/                        ← One file per role — loaded by {role_code}
│   ├── ba.md                        ← Business Analyst
│   ├── jsqe.md                      ← Junior SQE Engineer
│   ├── sqe.md                       ← SQE Engineer
│   ├── ssqe.md                      ← Senior SQE Engineer
│   ├── tae.md                       ← Test Automation Engineer
│   ├── ql.md                        ← QA Lead / Test Manager
│   └── pse.md                       ← Performance & Security Engineer
│
├── workflows/                       ← One file per workflow — loaded by {workflow_code}
│   ├── wf1_tmt.md                   ← WF-1: Teach Me Testing
│   ├── wf2_tf.md                    ← WF-2: Framework Setup
│   ├── wf3_ci.md                    ← WF-3: CI/CD Integration
│   ├── wf4_td.md                    ← WF-4: Test Design
│   ├── wf5_at.md                    ← WF-5: ATDD
│   ├── wf6_ta.md                    ← WF-6: Test Automation
│   ├── wf7_rv.md                    ← WF-7: Test Review
│   ├── wf8_tr.md                    ← WF-8: Requirements Tracing
│   └── wf9_nr.md                    ← WF-9: NFR Assessment
│
├── rules/                           ← Always-loaded code and process standards
│   ├── naming_conventions.md
│   ├── marker_taxonomy.md
│   ├── assertion_standards.md
│   ├── fixture_patterns.md
│   └── code_standards.md
│
├── response/
│   └── response_protocol.md         ← Mandatory response structure for every turn
│
├── integration/
│   └── integration_points.md        ← Claude Projects, CLAUDE.md, API, MCP setup
│
└── assembled/                       ← Output directory (gitignored)
    └── [role]_[workflow].txt        ← Pre-built prompts for fast API loading
```

---

## Quick Start

### Assemble one prompt

```bash
python assembler.py --role sqe --workflow wf4_td
```

### Save to file

```bash
python assembler.py --role ql --workflow wf8_tr --output assembled/ql_release_gate.txt
```

### Build all primary role+workflow combinations

```bash
python assembler.py --all
# Writes 12 files to assembled/
```

---

## Role → Workflow Map (v3.1 — 11 roles)

### Requirements and Business Layer
| Code  | Role                  | Primary Workflows  |
|-------|-----------------------|--------------------|
| `po`  | Product Owner         | wf5_at             |
| `ba`  | Business Analyst      | wf5_at, wf8_tr     |

### Engineering Layer
| Code   | Role                       | Primary Workflows  |
|--------|----------------------------|--------------------|
| `jsqe` | Junior SQE Engineer        | wf1_tmt            |
| `sqe`  | SQE Engineer               | wf4_td, wf6_ta     |
| `ssqe` | Senior SQE Engineer        | wf7_rv, wf5_at     |
| `tae`  | Test Automation Engineer   | wf2_tf, wf6_ta     |

### Specialist Layer
| Code  | Role                   | Primary Workflows  | Specialisation                               |
|-------|------------------------|--------------------|----------------------------------------------|
| `pe`  | Performance Engineer   | wf9_nr             | Performance · Scalability · Reliability · Compatibility |
| `se`  | Security Engineer      | wf9_nr             | Security (OWASP) · Accessibility (WCAG)      |

### Leadership and Governance Layer
| Code  | Role            | Primary Workflows       | Authority                              |
|-------|-----------------|-------------------------|----------------------------------------|
| `ql`  | QA Lead         | wf7_rv, wf4_td          | Team technical leadership              |
| `tm`  | Test Manager    | wf8_tr, wf3_ci          | GO/NO-GO · policy · TP-1/TP-2/TP-8    |
| `qaa` | QA Architect    | wf2_tf, wf3_ci, wf7_rv  | Enterprise standards · tooling governance |

> **Deprecated**: `pse` — use `pe` or `se` instead.

---

## Trigger Code Reference (v3.1)

| Bare Trigger | Role-Qualified Trigger         | Assembled Filename            |
|--------------|--------------------------------|-------------------------------|
| `TMT`        | `JSQE-TMT`                     | `jsqe_wf1_tmt.txt`            |
| `TF`         | `TAE-TF` / `QAA-TF`           | `tae_wf2_tf.txt`              |
| `CI`         | `TM-CI` / `TAE-CI` / `QAA-CI` | `tm_wf3_ci.txt`               |
| `TD`         | `SQE-TD`                       | `sqe_wf4_td.txt`              |
| `AT`         | `PO-AT` / `BA-AT` / `SSQE-AT` | `ba_wf5_at.txt`               |
| `TA`         | `SQE-TA` / `TAE-TA`           | `sqe_wf6_ta.txt`              |
| `RV`         | `SSQE-RV` / `QAA-RV`         | `ssqe_wf7_rv.txt`             |
| `TR`         | `TM-TR`                        | `tm_wf8_tr.txt`               |
| `NR` (perf)  | `PE-NR`                        | `pe_wf9_nr.txt`               |
| `NR` (sec)   | `SE-NR`                        | `se_wf9_nr.txt`               |

---

## Extending the System

### Add a new role
1. Create `personas/[new_role].md` using the existing persona file structure
2. Add the role code to `ROLES` dict in `assembler.py`

### Add a new workflow
1. Create `workflows/[wf_code].md` using the existing workflow file structure
2. Add the workflow code to `WORKFLOWS` dict in `assembler.py`

### Add a new rule module
1. Create the file in `rules/`
2. Add a `{new_rule}` placeholder in `master_template.txt` under §E
3. Add the file read to the `replacements` dict in `assembler.py`

### Swap a single module without rebuilding everything
Edit the target `.md` file directly — re-run `assembler.py` to regenerate assembled outputs.

---

## Design Principles

1. **Single source of truth**: Workflow definitions live in `workflows/` only. Role files describe *how* to use a workflow, not the workflow itself.
2. **Independent modules**: Each `.md` file is self-contained and can be read, edited, or version-controlled independently.
3. **Always-loaded vs. role-specific**: `context/`, `rules/`, and `response/` are always loaded. `personas/` and `workflows/` are loaded by selector.
4. **ISO-traceable**: Every module references its ISO 29119-2 process area and ISO 25010 characteristic.
5. **Zero TODOs**: All template outputs include complete content — no placeholder text in final prompts.
