# QA Prompt System — Modular Architecture

> **Version**: 3.1 | **Standards**: ISO/IEC 29119-2 · ISO/IEC 25010
> **Roles**: 11 | **Workflows**: 9 | **Modules**: 34 files

A dynamic, role-aware QA prompt system. Each component is a standalone Markdown module. The assembler stitches them into a complete, role+workflow-specific system prompt at runtime — so the right AI agent shows up for the right job.

---

## Integration Guide — Step by Step

### Step 1 — Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| Python | >= 3.11 | `python --version` to check |
| uv *(recommended)* | latest | `pip install uv` — modern package manager |
| Claude access | any tier | Claude Projects, API, or Claude Code |

---

### Step 2 — Copy the system into your project

Place the `qa-prompt-system/` directory at the root of your repository:

```
your-project/
├── src/
├── tests/
├── qa-prompt-system/      ← copy here
│   ├── assembler.py
│   ├── master_template.txt
│   ├── personas/
│   ├── workflows/
│   ├── context/
│   ├── rules/
│   ├── response/
│   └── integration/
└── ...
```

Add the output folder to `.gitignore`:

```bash
echo "qa-prompt-system/assembled/" >> .gitignore
```

---

### Step 3 — Run the assembler

The assembler reads the modules and produces a ready-to-use prompt file for any role + workflow combination.

**Single prompt (most common — day-to-day use):**
```bash
# Format: python assembler.py --role <role_code> --workflow <workflow_code>

python assembler.py --role sqe --workflow wf4_td
# → prints the assembled SQE Test Design prompt to stdout
```

**Save to file (for API or Claude Projects use):**
```bash
python assembler.py --role sqe --workflow wf4_td --output assembled/sqe_test_design.txt
```

**Pre-build all primary combinations at once:**
```bash
python assembler.py --all
# → writes one .txt file per primary role+workflow combination (22) to assembled/
```

**Available role codes:** `po` `ba` `jsqe` `sqe` `ssqe` `tae` `pe` `se` `ql` `tm` `qaa`

**Available workflow codes:** `wf1_tmt` `wf2_tf` `wf3_ci` `wf4_td` `wf5_at` `wf6_ta` `wf7_rv` `wf8_tr` `wf9_nr` `wf10_ps` `wf11_te`

---

### Step 4 — Connect to your AI platform

Choose the integration method that matches how your team uses Claude:

---

#### Option A — Claude Projects *(recommended for teams)*

Best for: persistent team-wide context with no copy-paste each session.

1. Go to **claude.ai → Projects → New Project**
2. Open `assembled/[role]_[workflow].txt`
3. Paste the full contents into **Project Instructions**
4. Give the project a clear name: `QA Agent — SQE Test Design`
5. Repeat for each role your team uses — one Project per role

Each team member opens the relevant Project for the task they're working on. The context is persistent across all conversations in that Project.

---

#### Option B — CLAUDE.md *(recommended for Claude Code users)*

Best for: developers using Claude Code in the CLI or VSCode extension.

1. Assemble the prompt for your primary role:
   ```bash
   python assembler.py --role sqe --workflow wf4_td --output assembled/sqe_td.txt
   ```
2. Create or update `CLAUDE.md` at your project root:
   ```bash
   cat assembled/sqe_td.txt >> CLAUDE.md
   ```
3. Claude Code loads `CLAUDE.md` automatically at session start — no manual pasting required.

To switch roles, regenerate and replace the CLAUDE.md content:
```bash
python assembler.py --role tae --workflow wf6_ta > CLAUDE.md
```

---

#### Option C — API System Prompt *(for automated pipelines)*

Best for: CI/CD integrations, internal tooling, or scripted QA agents.

```python
import anthropic
from pathlib import Path

client = anthropic.Anthropic()

# Load the pre-assembled prompt for the role you need
system_prompt = Path("assembled/se_wf9_nr.txt").read_text()

response = client.messages.create(
    model="claude-opus-4-6",
    max_tokens=4096,
    system=system_prompt,
    messages=[
        {"role": "user", "content": "Run SE-NR for the login endpoint. Staging URL: https://staging.example.com"}
    ]
)
print(response.content[0].text)
```

Pre-build all prompts in CI so they're always fresh:
```yaml
# .github/workflows/build-prompts.yml
- name: Build QA prompts
  run: python qa-prompt-system/assembler.py --all
```

---

#### Option D — MCP Server *(advanced — dynamic assembly)*

Best for: teams who want to switch roles mid-conversation without manual file loading.

See `integration/integration_points.md` for the full MCP server configuration. The MCP approach exposes each assembled prompt as a tool that Claude can call dynamically based on the trigger code in the user's message.

---

### Step 5 — Activate a role in conversation

Once connected via any platform option above, activate a workflow using a trigger code:

| What you want | Type this | Role that responds |
|---------------|-----------|-------------------|
| Design tests for a feature | `SQE-TD` | SQE Engineer |
| Write Gherkin acceptance tests | `SSQE-AT` | Senior SQE |
| Set up the test framework | `TAE-TF` | Test Automation Engineer |
| Run a performance assessment | `PE-NR` | Performance Engineer |
| Run a security assessment | `SE-NR` | Security Engineer |
| Make a release gate decision | `TM-TR` | Test Manager |
| Review test suite quality | `SSQE-RV` | Senior SQE |
| Set up CI/CD quality gates | `TM-CI` | Test Manager + TAE |

Natural language also works:
```
"Design tests for the checkout flow"     → triggers WF-4 TD
"Set up our test framework with Playwright" → triggers WF-2 TF
"I want to learn API testing"            → triggers WF-1 TMT
```

---

### Step 6 — Run your first workflow

Here is a minimal working example — test design for a new feature:

```
User: SQE-TD

Feature: Password Reset
- User requests reset via email
- Token expires after 60 minutes
- Token is single-use
```

The SQE agent will respond with:
- Requirements table with REQ-IDs
- Risk assessment (Probability × Impact = Priority)
- Test cases with P-tags, ISO 29119-4 technique, and REQ-ID links
- Coverage matrix
- Identified gaps section

---

### Step 7 — Chain roles for a full feature

Run multiple roles in sequence to cover the full SDLC for any feature. See [scenarios/login_jwt_auth.md](scenarios/login_jwt_auth.md) for a complete worked example showing all 9 handoffs.

Recommended chain for a new feature:

```
PO → story
  BA (BA-AT) → acceptance criteria + REQ-IDs
    SQE (SQE-TD) → test cases + risk matrix
      SSQE (SSQE-AT) → Gherkin feature file
        TAE (TAE-TA) → ROI analysis + automated test code
          PE (PE-NR) → performance + compatibility NFRs
          SE (SE-NR) → security + accessibility NFRs
            SSQE (SSQE-RV) → test suite review + grade
              TM (TM-TR) → traceability matrix + GO / NO-GO decision
```

---

## Folder Structure

```
qa-prompt-system/
│
├── master_template.txt              ← Stitching template with {placeholders}
├── assembler.py                     ← Python CLI: reads modules, fills placeholders
├── README.md                        ← This file
│
├── context/                         ← Always-loaded — every prompt includes these
│   ├── src_protocol.md              ← Semantic Reasoning Cache (SRC) protocol
│   ├── risk_priority_matrix.md      ← P0–P3 priority formula and enforcement rules
│   └── iso_alignment.md             ← ISO 29119-2 process map · ISO 25010 quality map
│
├── personas/                        ← Role-selected — one file loaded per session
│   ├── po.md                        ← Product Owner
│   ├── ba.md                        ← Business Analyst
│   ├── jsqe.md                      ← Junior SQE Engineer
│   ├── sqe.md                       ← SQE Engineer
│   ├── ssqe.md                      ← Senior SQE Engineer
│   ├── tae.md                       ← Test Automation Engineer
│   ├── pe.md                        ← Performance Engineer
│   ├── se.md                        ← Security Engineer
│   ├── ql.md                        ← QA Lead
│   ├── tm.md                        ← Test Manager
│   ├── qaa.md                       ← QA Architect
│   └── pse.md                       ← ⚠ DEPRECATED — use pe.md or se.md
│
├── workflows/                       ← Workflow-selected — one file loaded per session
│   ├── wf1_tmt.md                   ← WF-1: Teach Me Testing (JSQE education)
│   ├── wf2_tf.md                    ← WF-2: Framework Setup (scaffold generation)
│   ├── wf3_ci.md                    ← WF-3: CI/CD Integration (quality gates)
│   ├── wf4_td.md                    ← WF-4: Test Design (risk-based)
│   ├── wf5_at.md                    ← WF-5: ATDD (Gherkin + step defs)
│   ├── wf6_ta.md                    ← WF-6: Test Automation (ROI + pyramid)
│   ├── wf7_rv.md                    ← WF-7: Test Review (scorecard + grading)
│   ├── wf8_tr.md                    ← WF-8: Requirements Tracing (release gate)
│   └── wf9_nr.md                    ← WF-9: NFR Assessment (perf + security)
│
├── rules/                           ← Always-loaded — coding and process standards
│   ├── naming_conventions.md
│   ├── marker_taxonomy.md
│   ├── assertion_standards.md
│   ├── fixture_patterns.md
│   └── code_standards.md
│
├── response/
│   └── response_protocol.md         ← Mandatory 6-part response structure
│
├── integration/
│   └── integration_points.md        ← Claude Projects · CLAUDE.md · API · MCP setup
│
├── scenarios/                       ← Worked examples — real feature end-to-end
│   └── login_jwt_auth.md            ← JWT login — all 9 role handoffs, CONDITIONAL GO
│
└── assembled/                       ← Output directory (gitignored)
    └── [role]_[workflow].txt        ← Pre-built prompts ready for API or Projects
```

---

## Role → Workflow Map (v3.1 — 11 roles)

### Requirements and Business Layer
| Code  | Role                  | Primary Workflows  | Key Authority |
|-------|-----------------------|--------------------|---------------|
| `po`  | Product Owner         | wf5_at             | Story + DoD ownership |
| `ba`  | Business Analyst      | wf5_at, wf8_tr     | AC authorship + REQ-IDs |

### Engineering Layer
| Code   | Role                       | Primary Workflows  | Key Authority |
|--------|----------------------------|--------------------|---------------|
| `jsqe` | Junior SQE Engineer        | wf1_tmt            | Supervised test execution |
| `sqe`  | SQE Engineer               | wf4_td, wf6_ta     | Test design + automation expansion |
| `ssqe` | Senior SQE Engineer        | wf7_rv, wf5_at     | P0 classification approval · Gherkin authorship |
| `tae`  | Test Automation Engineer   | wf2_tf, wf6_ta     | Framework architecture + CI implementation |

### Specialist Layer
| Code  | Role                   | Primary Workflows  | Specialisation |
|-------|------------------------|--------------------|----------------|
| `pe`  | Performance Engineer   | wf9_nr             | Performance · Scalability · Reliability · Compatibility |
| `se`  | Security Engineer      | wf9_nr             | OWASP Top 10 · WCAG 2.2 AA · Supply chain |

### Leadership and Governance Layer
| Code  | Role            | Primary Workflows       | Key Authority |
|-------|-----------------|-------------------------|---------------|
| `ql`  | QA Lead         | wf7_rv, wf4_td          | Technical team leadership · D/F grade escalation |
| `tm`  | Test Manager    | wf8_tr, wf3_ci          | Sole GO/NO-GO authority · policy · threshold approval |
| `qaa` | QA Architect    | wf2_tf, wf3_ci, wf7_rv  | Enterprise tooling governance · pipeline structure |

> **Deprecated**: `pse` — redirects to `pe` or `se`. See `personas/pse.md` for migration guide.

---

## Trigger Code Reference (v3.1)

| Bare Trigger | Role-Qualified Trigger         | Assembled File                |
|--------------|--------------------------------|-------------------------------|
| `TMT`        | `JSQE-TMT`                     | `jsqe_wf1_tmt.txt`            |
| `TF`         | `TAE-TF` · `QAA-TF`           | `tae_wf2_tf.txt`              |
| `CI`         | `TM-CI` · `TAE-CI` · `QAA-CI` | `tm_wf3_ci.txt`               |
| `TD`         | `SQE-TD`                       | `sqe_wf4_td.txt`              |
| `AT`         | `PO-AT` · `BA-AT` · `SSQE-AT` | `ba_wf5_at.txt`               |
| `TA`         | `SQE-TA` · `TAE-TA`           | `sqe_wf6_ta.txt`              |
| `RV`         | `SSQE-RV` · `QAA-RV`         | `ssqe_wf7_rv.txt`             |
| `TR`         | `TM-TR`                        | `tm_wf8_tr.txt`               |
| `NR` (perf)  | `PE-NR`                        | `pe_wf9_nr.txt`               |
| `NR` (sec)   | `SE-NR`                        | `se_wf9_nr.txt`               |

---

## Extending the System

### Add a new role
1. Create `personas/[new_role].md` — use any existing persona file as a template
2. Add the role code to `ROLES` dict in `assembler.py`
3. Map it to its primary workflows in the same dict entry

### Add a new workflow
1. Create `workflows/[wf_code].md` — use any existing workflow file as a template
2. Add the workflow code to `WORKFLOWS` dict in `assembler.py`

### Add a new rule module
1. Create the file in `rules/`
2. Add a `{new_rule}` placeholder to `master_template.txt` under §E
3. Add the file read to the `replacements` dict in `assembler.py`

### Update a single module
Edit the `.md` file directly — then re-run the assembler to regenerate:
```bash
python assembler.py --all
```

---

## Design Principles

1. **Role separation over role merging**: A Security Engineer and a QA Lead have different mandates, tooling, and escalation paths. Never merge them into one context.
2. **Single source of truth**: Workflow definitions live in `workflows/` only. Persona files describe *how* a role uses a workflow, not the workflow itself.
3. **Always-loaded vs. role-selected**: `context/`, `rules/`, and `response/` load every time. `personas/` and `workflows/` are selected per session.
4. **ISO-traceable outputs**: Every module references its ISO 29119-2 process area and ISO 25010 quality characteristic. All outputs carry these references.
5. **Evidence over assertion**: Every workflow produces evidence artifacts (tables, test cases, scores, reports). No role issues a decision without citing evidence.
6. **Zero TODOs in assembled output**: All template content is complete — no placeholder text survives into a final prompt.
