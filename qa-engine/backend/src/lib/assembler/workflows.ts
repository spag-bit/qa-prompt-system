/**
 * Workflow definitions — ported from assembler.py (lines 61-73).
 *
 * Maps workflow codes to display names.
 */

import type { WorkflowCode } from "./types.js";

export const WORKFLOWS: Record<WorkflowCode, string> = {
  wf1_tmt:  "WF-1 Teach Me Testing",
  wf2_tf:   "WF-2 Framework Setup",
  wf3_ci:   "WF-3 CI/CD Integration",
  wf4_td:   "WF-4 Test Design",
  wf5_at:   "WF-5 ATDD",
  wf6_ta:   "WF-6 Test Automation",
  wf7_rv:   "WF-7 Test Review",
  wf8_tr:   "WF-8 Requirements Tracing",
  wf9_nr:   "WF-9 NFR Assessment",
  wf10_ps:  "WF-10 Project Scaffolding",
  wf11_te:  "WF-11 Test Execution",
};
