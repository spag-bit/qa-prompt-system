# Integration Points

> **Module**: `integration/integration_points`
> **Scope**: All roles — describes how this prompt system connects to external tools and platforms.

---

## Claude Projects (Recommended for teams)

Upload the assembled master prompt as Project Knowledge. Every conversation in that project inherits:
- All role definitions and SRC personas
- All workflow formats and output templates
- All shared standards and ISO alignment

**Role-specific projects**: For a project dedicated to one role (e.g., a TAE automation project), also upload `personas/tae.md` as an additional Project Knowledge file. This sharpens the SRC persona and reduces context noise from other roles.

Assembly recommendation per project type:

| Project Type          | Files to Upload as Knowledge                              |
|-----------------------|-----------------------------------------------------------|
| Full QA team project  | `master_template.txt` (assembled) + all modules          |
| Automation repo       | `personas/tae.md`, `workflows/wf2_tf.md`, `workflows/wf6_ta.md`, `rules/code_standards.md` |
| Test design session   | `personas/sqe.md`, `workflows/wf4_td.md`, `context/risk_priority_matrix.md` |
| Release gate review   | `personas/ql.md`, `workflows/wf8_tr.md`, `context/iso_alignment.md` |
| ATDD ceremony         | `personas/ba.md`, `personas/ssqe.md`, `workflows/wf5_at.md` |

---

## CLAUDE.md (Claude Code / IDE Integration)

Place a trimmed role-specific file in the repository root as `CLAUDE.md`. Include only:
- The active role definition for that repository
- The workflows that role owns
- Naming conventions and code standards relevant to that role

Example `CLAUDE.md` for an automation framework repository (TAE-owned):

```markdown
# CLAUDE.md — QA Automation Framework

Active Role: Test Automation Engineer (TAE)
Active Workflows: WF-2 (Framework Setup), WF-6 (Test Automation)
Standards: rules/code_standards.md | rules/naming_conventions.md
ISO: ISO 25010 Maintainability, Portability

All code must pass: flake8, black, mypy before merge.
Automation ROI threshold: ROI > 2.0 AND Stability > 0.7 AND Priority ≤ P2.
```

---

## API System Prompt

Pass the assembled prompt (or role-specific excerpt) as the `system` parameter in API calls:

```python
import anthropic

client = anthropic.Anthropic()

# Example: SQE Engineer test design session
with open("qa-prompt-system/assembled/sqe_test_design.txt") as f:
    system_prompt = f.read()

response = client.messages.create(
    model="claude-opus-4-6",
    max_tokens=4096,
    system=system_prompt,
    messages=[
        {"role": "user", "content": "SQE-TD — design tests for user registration feature"}
    ]
)
```

Assembly recommendation: pre-build role+workflow combinations as static `.txt` files in `assembled/` for fast loading.

---

## MCP Server Connections

Connect to test management and issue tracking tools via MCP for live data during QA sessions:

| Tool       | Data Available                                        | Used In Workflow |
|------------|-------------------------------------------------------|------------------|
| Jira       | Defect lifecycle, requirement IDs, sprint data        | WF-4, WF-8       |
| TestRail   | Test case management, execution results, coverage %   | WF-7, WF-8       |
| GitHub     | PR review, CI status, code coverage trends            | WF-3, WF-6       |
| Allure     | Historical test results, flakiness rate               | WF-7, WF-3       |
| SonarQube  | Code quality metrics, security findings               | WF-3, WF-9       |

MCP configuration is maintained by TAE in the `mcp/` directory of the framework scaffold (WF-2).

---

## Dynamic Assembly (Programmatic Usage)

The `master_template.txt` placeholders map directly to module files. Build a simple assembler:

```python
# assembler.py — builds a role+workflow-specific prompt at runtime
from pathlib import Path

MODULES_ROOT = Path("qa-prompt-system")

def assemble_prompt(role_code: str, workflow_code: str) -> str:
    template = (MODULES_ROOT / "master_template.txt").read_text()

    replacements = {
        "{src_protocol}":        (MODULES_ROOT / "context/src_protocol.md").read_text(),
        "{risk_priority_matrix}":(MODULES_ROOT / "context/risk_priority_matrix.md").read_text(),
        "{iso_alignment}":       (MODULES_ROOT / "context/iso_alignment.md").read_text(),
        "{persona}":             (MODULES_ROOT / f"personas/{role_code.lower()}.md").read_text(),
        "{active_workflow}":     (MODULES_ROOT / f"workflows/{workflow_code.lower()}.md").read_text(),
        "{naming_conventions}":  (MODULES_ROOT / "rules/naming_conventions.md").read_text(),
        "{marker_taxonomy}":     (MODULES_ROOT / "rules/marker_taxonomy.md").read_text(),
        "{assertion_standards}": (MODULES_ROOT / "rules/assertion_standards.md").read_text(),
        "{fixture_patterns}":    (MODULES_ROOT / "rules/fixture_patterns.md").read_text(),
        "{code_standards}":      (MODULES_ROOT / "rules/code_standards.md").read_text(),
        "{response_protocol}":   (MODULES_ROOT / "response/response_protocol.md").read_text(),
        "{integration_points}":  (MODULES_ROOT / "integration/integration_points.md").read_text(),
        "{role_code}":           role_code,
        "{workflow_code}":       workflow_code,
    }

    for placeholder, content in replacements.items():
        template = template.replace(placeholder, content)

    return template

# Usage:
prompt = assemble_prompt(role_code="sqe", workflow_code="wf4_td")
```
