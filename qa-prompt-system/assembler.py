"""
qa-prompt-system/assembler.py

Dynamically assembles a role+workflow-specific prompt from modular .md files
by substituting all {placeholder} values in master_template.txt.

Usage:
    python assembler.py --role sqe  --workflow wf4_td
    python assembler.py --role tm   --workflow wf8_tr --output assembled/tm_release_gate.txt
    python assembler.py --role pe   --workflow wf9_nr
    python assembler.py --role se   --workflow wf9_nr
    python assembler.py --role tae  --workflow wf10_ps
    python assembler.py --role sqe  --workflow wf11_te
    python assembler.py --all       # Assembles all primary role+workflow combinations

Role codes (v3.2):
    po   Product Owner
    ba   Business Analyst
    jsqe Junior SQE Engineer
    sqe  SQE Engineer
    ssqe Senior SQE Engineer
    tae  Test Automation Engineer
    ql   QA Lead (technical team leader)
    tm   Test Manager (programme governance)
    pe   Performance Engineer
    se   Security Engineer
    qaa  QA Architect

Note: 'pse' (Performance & Security Engineer) is DEPRECATED. Use 'pe' or 'se'.
"""

import argparse
import re
from datetime import date
from pathlib import Path

# ---------------------------------------------------------------------------
# Valid role codes and their primary workflow codes  (v3.2)
# ---------------------------------------------------------------------------

ROLES = {
    # --- Requirements and business layer ---
    "po":   {"name": "Product Owner",                      "primary": ["wf5_at"]},
    "ba":   {"name": "Business Analyst",                   "primary": ["wf5_at", "wf8_tr"]},

    # --- Engineering layer ---
    "jsqe": {"name": "Junior SQE Engineer",                "primary": ["wf1_tmt"]},
    "sqe":  {"name": "SQE Engineer",                       "primary": ["wf4_td", "wf6_ta", "wf11_te"]},
    "ssqe": {"name": "Senior SQE Engineer",                "primary": ["wf7_rv", "wf5_at"]},
    "tae":  {"name": "Test Automation Engineer",           "primary": ["wf2_tf", "wf6_ta", "wf10_ps"]},

    # --- Specialist layer ---
    "pe":   {"name": "Performance Engineer",               "primary": ["wf9_nr"]},
    "se":   {"name": "Security Engineer",                  "primary": ["wf9_nr"]},

    # --- Leadership and governance layer ---
    "ql":   {"name": "QA Lead",                            "primary": ["wf7_rv", "wf4_td"]},
    "tm":   {"name": "Test Manager",                       "primary": ["wf8_tr", "wf3_ci"]},
    "qaa":  {"name": "QA Architect",                       "primary": ["wf2_tf", "wf3_ci", "wf7_rv", "wf10_ps"]},
}

WORKFLOWS = {
    "wf1_tmt":  "WF-1 Teach Me Testing",
    "wf2_tf":   "WF-2 Framework Setup",
    "wf3_ci":   "WF-3 CI/CD Integration",
    "wf4_td":   "WF-4 Test Design",
    "wf5_at":   "WF-5 ATDD",
    "wf6_ta":   "WF-6 Test Automation",
    "wf7_rv":   "WF-7 Test Review",
    "wf8_tr":   "WF-8 Requirements Tracing",
    "wf9_nr":   "WF-9 NFR Assessment",
    "wf10_ps":  "WF-10 Project Scaffolding",
    "wf11_te":  "WF-11 Test Execution",
}

# ---------------------------------------------------------------------------
# Core assembly function
# ---------------------------------------------------------------------------

ROOT = Path(__file__).parent

PLACEHOLDER_RE = re.compile(r"\{[a-z_]+\}")


def read(relative_path: str) -> str:
    """Read a module file and return its content, or a missing-file notice."""
    full_path = ROOT / relative_path
    if not full_path.exists():
        return f"[MODULE NOT FOUND: {relative_path}]"
    return full_path.read_text(encoding="utf-8")


def assemble_prompt(role_code: str, workflow_code: str) -> str:
    """
    Assemble a complete, role+workflow-specific prompt string by
    reading all module files and substituting placeholders in master_template.txt.

    Args:
        role_code:     One of: po, ba, jsqe, sqe, ssqe, tae, pe, se, ql, tm, qaa
        workflow_code: One of: wf1_tmt, wf2_tf, wf3_ci, wf4_td, wf5_at,
                               wf6_ta, wf7_rv, wf8_tr, wf9_nr, wf10_ps, wf11_te

    Returns:
        Assembled prompt string ready for use as a system prompt.
    """
    role_code = role_code.lower()
    workflow_code = workflow_code.lower()

    if role_code not in ROLES:
        raise ValueError(f"Unknown role '{role_code}'. Valid roles: {list(ROLES)}")
    if workflow_code not in WORKFLOWS:
        raise ValueError(f"Unknown workflow '{workflow_code}'. Valid workflows: {list(WORKFLOWS)}")

    template = read("master_template.txt")

    replacements = {
        "{build_date}":           date.today().isoformat(),
        "{role_code}":            role_code.upper(),
        "{workflow_code}":        WORKFLOWS[workflow_code],
        "{src_protocol}":         read("context/src_protocol.md"),
        "{risk_priority_matrix}": read("context/risk_priority_matrix.md"),
        "{iso_alignment}":        read("context/iso_alignment.md"),
        "{persona}":              read(f"personas/{role_code}.md"),
        "{active_workflow}":      read(f"workflows/{workflow_code}.md"),
        "{naming_conventions}":   read("rules/naming_conventions.md"),
        "{marker_taxonomy}":      read("rules/marker_taxonomy.md"),
        "{assertion_standards}":  read("rules/assertion_standards.md"),
        "{fixture_patterns}":     read("rules/fixture_patterns.md"),
        "{code_standards}":       read("rules/code_standards.md"),
        "{flakiness_detection}":  read("rules/flakiness_detection.md"),
        "{response_protocol}":    read("response/response_protocol.md"),
        "{integration_points}":   read("integration/integration_points.md"),
    }

    # Single pass: injected module content is never re-scanned, so literal
    # {placeholder} text inside a module (e.g. code samples) is left intact.
    return PLACEHOLDER_RE.sub(lambda m: replacements.get(m.group(0), m.group(0)), template)


# ---------------------------------------------------------------------------
# CLI entrypoint
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Assemble a QA prompt from modular .md files."
    )
    parser.add_argument(
        "--role", "-r",
        choices=list(ROLES.keys()),
        help="Active role code (e.g. sqe, tae, ql)"
    )
    parser.add_argument(
        "--workflow", "-w",
        choices=list(WORKFLOWS.keys()),
        help="Active workflow code (e.g. wf4_td, wf8_tr)"
    )
    parser.add_argument(
        "--output", "-o",
        default=None,
        help="Output file path. Defaults to stdout."
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Assemble all primary role+workflow combinations into assembled/"
    )
    args = parser.parse_args()

    if args.all:
        output_dir = ROOT / "assembled"
        output_dir.mkdir(exist_ok=True)
        for role_code, role_info in ROLES.items():
            for wf_code in role_info["primary"]:
                prompt = assemble_prompt(role_code, wf_code)
                out_path = output_dir / f"{role_code}_{wf_code}.txt"
                out_path.write_text(prompt, encoding="utf-8")
                print(f"  Written: {out_path}")
        print(f"\nAll {sum(len(r['primary']) for r in ROLES.values())} combinations assembled.")
        return

    if not args.role or not args.workflow:
        parser.error("--role and --workflow are required unless --all is specified.")

    prompt = assemble_prompt(args.role, args.workflow)

    if args.output:
        out_path = Path(args.output)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(prompt, encoding="utf-8")
        print(f"Written to: {out_path}")
    else:
        print(prompt)


if __name__ == "__main__":
    main()
