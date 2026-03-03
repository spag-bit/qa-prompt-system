import { useState } from "react";

const workflows = [
  {
    id: "TMT", code: "TMT", name: "Teach Me Testing", category: "Learning",
    color: "#6366f1", icon: "📖",
    trigger: 'TMT or "teach me testing"',
    purpose: "Structured QA education — 7 sessions over 1–2 weeks",
    phases: ["Fundamentals", "Design Techniques", "Automation Pyramid", "Page Object Model", "API Testing", "CI/CD Gates", "Test Strategy"],
    samplePrompt: "TMT — Start session 1. I'm a developer new to testing, working with Python + Playwright.",
    outputs: ["Concept explanation", "Worked example", "Hands-on exercise", "Self-check quiz"]
  },
  {
    id: "TF", code: "TF", name: "Framework Setup", category: "Setup",
    color: "#8b5cf6", icon: "🏗️",
    trigger: 'TF or "set up framework"',
    purpose: "Scaffold a production-ready test framework from scratch",
    phases: ["Discovery Questions", "Scaffold Generation", "Config Files", "Quick Start"],
    samplePrompt: "TF — Set up a pytest + Playwright framework with Allure reporting, Docker support, and API testing via httpx.",
    outputs: ["Project structure", "Config files", "Dependencies", "Makefile", "Dockerfile"]
  },
  {
    id: "CI", code: "CI", name: "CI/CD Integration", category: "Setup",
    color: "#a78bfa", icon: "🔄",
    trigger: 'CI or "quality pipeline"',
    purpose: "Configure automated quality pipeline with gates",
    phases: ["Lint", "Unit", "Integration", "E2E", "Performance", "Security", "Report", "Gate"],
    samplePrompt: "CI — Set up a GitHub Actions pipeline for our pytest suite with quality gates: 80% coverage, P0 pass rate 100%, security scan.",
    outputs: ["Pipeline YAML", "Quality gate config", "Reporting setup", "Rollback triggers"]
  },
  {
    id: "TD", code: "TD", name: "Test Design", category: "Design",
    color: "#ec4899", icon: "🎯",
    trigger: 'TD or "design tests for [feature]"',
    purpose: "Risk-based test planning with full traceability",
    phases: ["Intake", "Risk Analysis (P0–P3)", "Technique Selection", "Test Case Generation", "Coverage Matrix"],
    samplePrompt: "TD — Design tests for a user registration flow: email signup, OAuth (Google/GitHub), email verification, password rules, rate limiting.",
    outputs: ["Risk assessment", "Test cases with traceability", "Coverage matrix", "Gap analysis"]
  },
  {
    id: "AT", code: "AT", name: "ATDD", category: "Design",
    color: "#f43f5e", icon: "🔴",
    trigger: 'AT or "acceptance tests first"',
    purpose: "Write failing acceptance tests BEFORE implementation (TDD)",
    phases: ["🔴 RED — Failing test", "🟡 STEP — Step definitions", "🟢 GREEN — Implement", "🔄 REFACTOR"],
    samplePrompt: "AT — Write ATDD acceptance tests for: 'As a user, I want to reset my password via email so I can regain access to my account.'",
    outputs: ["Gherkin scenarios", "Step definition skeletons", "Implementation guide", "Definition of Done"]
  },
  {
    id: "TA", code: "TA", name: "Test Automation", category: "Automation",
    color: "#f97316", icon: "🤖",
    trigger: 'TA or "automate tests for [area]"',
    purpose: "Expand automation coverage using the testing pyramid",
    phases: ["ROI Analysis", "Candidate Selection", "Code Generation", "Coverage Delta"],
    samplePrompt: "TA — Automate the checkout flow: cart → shipping → payment → confirmation. Use Playwright with POM pattern. Include negative cases.",
    outputs: ["Automation candidates table", "Runnable test code", "Page objects & fixtures", "Coverage delta"]
  },
  {
    id: "RV", code: "RV", name: "Test Review", category: "Review",
    color: "#14b8a6", icon: "🔍",
    trigger: 'RV or "audit test quality"',
    purpose: "Quality audit with quantified scoring (0–10, A–F grade)",
    phases: ["Coverage Audit", "Design Review", "Code Quality", "Reliability Check", "Scoring"],
    samplePrompt: "RV — Review the attached test suite. Score it on coverage, design, code quality, reliability, maintainability, performance, and documentation.",
    outputs: ["Scorecard (7 dimensions)", "Letter grade", "Strengths", "Findings by severity", "Improvement plan"]
  },
  {
    id: "TR", code: "TR", name: "Requirements Tracing", category: "Release",
    color: "#10b981", icon: "🗺️",
    trigger: 'TR or "trace requirements" or "release gate"',
    purpose: "Bidirectional traceability + GO/NO-GO release decision",
    phases: ["Map Requirements → Tests", "Execute & Collect Results", "Gate Evaluation", "Sign-off"],
    samplePrompt: "TR — Map these 12 requirements to our test suite and give me a GO/NO-GO for the v2.4 release. Here are the requirements: [paste list]",
    outputs: ["Traceability matrix", "Coverage summary (P0–P3)", "Release gate decision", "Sign-off recommendation"]
  },
  {
    id: "NR", code: "NR", name: "NFR Assessment", category: "Release",
    color: "#06b6d4", icon: "⚡",
    trigger: 'NR or "non-functional requirements"',
    purpose: "Evaluate performance, security, accessibility, and other NFRs",
    phases: ["NFR Inventory", "Test Planning", "Execution", "Risk Assessment", "Recommendations"],
    samplePrompt: "NR — Assess NFRs for our REST API: response time <200ms p95, 500 concurrent users, OWASP Top 10 compliance, WCAG 2.1 AA for the frontend.",
    outputs: ["NFR inventory table", "Test plan per category", "Results vs targets", "Risk assessment"]
  }
];

const categories = ["Learning", "Setup", "Design", "Automation", "Review", "Release"];
const categoryColors = {
  Learning: "#6366f1", Setup: "#8b5cf6", Design: "#ec4899",
  Automation: "#f97316", Review: "#14b8a6", Release: "#10b981"
};

const feedMethods = [
  {
    title: "Claude Projects",
    icon: "🗂️",
    best: true,
    steps: [
      "Go to claude.ai → Projects → New Project",
      "Upload QA_CONTEXT_ENGINE.md as Project Knowledge",
      "All conversations in this project inherit the workflows",
      "Type any trigger code (TMT, TD, TA…) to activate a workflow"
    ]
  },
  {
    title: "Claude Code (CLAUDE.md)",
    icon: "💻",
    steps: [
      "Place QA_CONTEXT_ENGINE.md in your repo root as CLAUDE.md",
      "Claude Code reads it automatically when working in the repo",
      "Best for: inline test generation while coding"
    ]
  },
  {
    title: "API System Prompt",
    icon: "🔌",
    steps: [
      "Pass the knowledge base as the system parameter",
      "Works with any Claude model via the Messages API",
      "Best for: programmatic test generation pipelines"
    ]
  },
  {
    title: "Copy-Paste per Chat",
    icon: "📋",
    steps: [
      "Paste the full knowledge base at the start of a conversation",
      "Follow up with trigger codes to activate workflows",
      "Best for: quick one-off sessions"
    ]
  }
];

export default function QAWorkflowRouter() {
  const [selectedWF, setSelectedWF] = useState(null);
  const [view, setView] = useState("workflows");
  const [copied, setCopied] = useState(null);

  const copyPrompt = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div style={{
      fontFamily: "'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif",
      background: "#0a0a0f",
      color: "#e2e8f0",
      minHeight: "100vh",
      padding: "0"
    }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #0f0f1a 100%)",
        borderBottom: "1px solid #1e293b",
        padding: "24px 32px"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "4px" }}>
          <span style={{ fontSize: "28px" }}>🧠</span>
          <h1 style={{
            fontSize: "22px", fontWeight: "700", margin: 0,
            background: "linear-gradient(135deg, #818cf8, #c084fc, #f472b6)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
          }}>
            QA Context Engine
          </h1>
        </div>
        <p style={{ color: "#64748b", fontSize: "13px", margin: "4px 0 16px 40px" }}>
          Semantic Reasoning Cache · 9 Workflows · Risk-Based Prioritization
        </p>

        {/* Tab Navigation */}
        <div style={{ display: "flex", gap: "4px", marginLeft: "40px" }}>
          {["workflows", "how-to-feed", "architecture"].map(tab => (
            <button key={tab} onClick={() => { setView(tab); setSelectedWF(null); }} style={{
              padding: "8px 16px", borderRadius: "8px 8px 0 0", border: "none", cursor: "pointer",
              fontSize: "13px", fontWeight: "600", transition: "all 0.2s",
              background: view === tab ? "#1e293b" : "transparent",
              color: view === tab ? "#e2e8f0" : "#64748b"
            }}>
              {tab === "workflows" ? "⚡ Workflows" : tab === "how-to-feed" ? "🔗 How to Feed to Claude" : "🏛️ Architecture"}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "24px 32px", maxWidth: "1200px" }}>

        {/* ========== WORKFLOWS VIEW ========== */}
        {view === "workflows" && !selectedWF && (
          <div>
            {categories.map(cat => {
              const catWFs = workflows.filter(w => w.category === cat);
              return (
                <div key={cat} style={{ marginBottom: "28px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <div style={{
                      width: "10px", height: "10px", borderRadius: "50%",
                      background: categoryColors[cat]
                    }} />
                    <span style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "1.5px", color: "#94a3b8" }}>
                      {cat}
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "12px" }}>
                    {catWFs.map(wf => (
                      <button key={wf.id} onClick={() => setSelectedWF(wf)} style={{
                        background: "#111827", border: "1px solid #1e293b", borderRadius: "12px",
                        padding: "16px 20px", cursor: "pointer", textAlign: "left", transition: "all 0.2s",
                        display: "flex", gap: "14px", alignItems: "flex-start"
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = wf.color; e.currentTarget.style.boxShadow = `0 0 20px ${wf.color}22`; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = "#1e293b"; e.currentTarget.style.boxShadow = "none"; }}
                      >
                        <span style={{ fontSize: "24px", lineHeight: 1 }}>{wf.icon}</span>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{
                              fontSize: "10px", fontWeight: "800", padding: "2px 6px", borderRadius: "4px",
                              background: `${wf.color}22`, color: wf.color, fontFamily: "monospace"
                            }}>{wf.code}</span>
                            <span style={{ fontSize: "14px", fontWeight: "600", color: "#e2e8f0" }}>{wf.name}</span>
                          </div>
                          <p style={{ fontSize: "12px", color: "#64748b", margin: "6px 0 0", lineHeight: "1.5" }}>
                            {wf.purpose}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ========== WORKFLOW DETAIL ========== */}
        {view === "workflows" && selectedWF && (
          <div>
            <button onClick={() => setSelectedWF(null)} style={{
              background: "none", border: "none", color: "#818cf8", cursor: "pointer",
              fontSize: "13px", padding: "0", marginBottom: "20px", display: "flex", alignItems: "center", gap: "4px"
            }}>← Back to all workflows</button>

            <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "24px" }}>
              <span style={{ fontSize: "36px" }}>{selectedWF.icon}</span>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{
                    fontSize: "12px", fontWeight: "800", padding: "3px 8px", borderRadius: "6px",
                    background: `${selectedWF.color}22`, color: selectedWF.color, fontFamily: "monospace"
                  }}>{selectedWF.code}</span>
                  <h2 style={{ margin: 0, fontSize: "20px" }}>{selectedWF.name}</h2>
                </div>
                <p style={{ color: "#94a3b8", fontSize: "14px", margin: "4px 0 0" }}>{selectedWF.purpose}</p>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              {/* Phases */}
              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h3 style={{ fontSize: "13px", fontWeight: "700", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "1px", marginTop: 0 }}>
                  Phases
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {selectedWF.phases.map((p, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{
                        width: "22px", height: "22px", borderRadius: "50%", display: "flex",
                        alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700",
                        background: `${selectedWF.color}22`, color: selectedWF.color, flexShrink: 0
                      }}>{i + 1}</div>
                      <span style={{ fontSize: "13px", color: "#cbd5e1" }}>{p}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Outputs */}
              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h3 style={{ fontSize: "13px", fontWeight: "700", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "1px", marginTop: 0 }}>
                  Outputs
                </h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {selectedWF.outputs.map((o, i) => (
                    <span key={i} style={{
                      fontSize: "12px", padding: "4px 10px", borderRadius: "6px",
                      background: "#1e293b", color: "#94a3b8"
                    }}>{o}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Sample Prompt */}
            <div style={{
              background: "#111827", borderRadius: "12px", padding: "20px",
              border: `1px solid ${selectedWF.color}33`, position: "relative"
            }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", color: selectedWF.color, marginTop: 0 }}>
                📋 Sample Prompt — Copy & Paste into Claude
              </h3>
              <div style={{
                background: "#0a0a0f", borderRadius: "8px", padding: "16px",
                fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px",
                lineHeight: "1.6", color: "#cbd5e1", whiteSpace: "pre-wrap"
              }}>
                {selectedWF.samplePrompt}
              </div>
              <button onClick={() => copyPrompt(selectedWF.samplePrompt)} style={{
                position: "absolute", top: "16px", right: "16px",
                background: copied === selectedWF.samplePrompt ? "#10b981" : "#1e293b",
                color: copied === selectedWF.samplePrompt ? "#fff" : "#94a3b8",
                border: "none", borderRadius: "6px", padding: "6px 12px",
                fontSize: "12px", cursor: "pointer", fontWeight: "600", transition: "all 0.2s"
              }}>
                {copied === selectedWF.samplePrompt ? "✓ Copied" : "Copy"}
              </button>

              <div style={{ marginTop: "16px" }}>
                <span style={{ fontSize: "11px", color: "#64748b" }}>
                  <strong style={{ color: "#94a3b8" }}>Trigger code:</strong> {selectedWF.trigger}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ========== HOW TO FEED VIEW ========== */}
        {view === "how-to-feed" && (
          <div>
            <p style={{ color: "#94a3b8", fontSize: "14px", lineHeight: "1.7", marginTop: "4px", marginBottom: "28px" }}>
              The knowledge base file (<code style={{ color: "#818cf8", background: "#1e293b", padding: "2px 6px", borderRadius: "4px" }}>QA_CONTEXT_ENGINE.md</code>) is your single source of truth.
              Here are four ways to feed it to Claude, from most to least persistent:
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {feedMethods.map((m, i) => (
                <div key={i} style={{
                  background: "#111827", borderRadius: "12px", padding: "20px",
                  border: m.best ? "1px solid #818cf833" : "1px solid #1e293b",
                  position: "relative"
                }}>
                  {m.best && (
                    <span style={{
                      position: "absolute", top: "-8px", right: "16px",
                      background: "linear-gradient(135deg, #818cf8, #c084fc)", color: "#fff",
                      fontSize: "10px", fontWeight: "800", padding: "2px 10px", borderRadius: "4px",
                      textTransform: "uppercase", letterSpacing: "1px"
                    }}>Recommended</span>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "20px" }}>{m.icon}</span>
                    <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "700" }}>{m.title}</h3>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginLeft: "30px" }}>
                    {m.steps.map((s, j) => (
                      <div key={j} style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                        <span style={{
                          width: "18px", height: "18px", borderRadius: "50%",
                          background: "#1e293b", color: "#64748b", display: "flex",
                          alignItems: "center", justifyContent: "center",
                          fontSize: "10px", fontWeight: "700", flexShrink: 0, marginTop: "2px"
                        }}>{j + 1}</span>
                        <span style={{ fontSize: "13px", color: "#cbd5e1", lineHeight: "1.5" }}>{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========== ARCHITECTURE VIEW ========== */}
        {view === "architecture" && (
          <div>
            <div style={{
              background: "#111827", borderRadius: "12px", padding: "24px",
              border: "1px solid #1e293b", marginBottom: "20px"
            }}>
              <h3 style={{ margin: "0 0 16px", fontSize: "16px", color: "#818cf8" }}>Context Engineering Flow</h3>
              <div style={{
                fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px",
                lineHeight: "1.8", color: "#94a3b8", whiteSpace: "pre", overflowX: "auto"
              }}>
{`┌──────────────┐     ┌───────────────┐     ┌──────────────────┐     ┌──────────────┐
│   User says   │────▶│   Workflow     │────▶│  Semantic Cache   │────▶│  Structured  │
│   "TD — ..."  │     │   Router      │     │  Lookup + Reason  │     │  Output      │
└──────────────┘     └───────────────┘     └──────────────────┘     └──────────────┘
                           │                        ▲  │
                           ▼                        │  ▼
                     ┌───────────────┐     ┌──────────────────┐
                     │  Knowledge    │◀───▶│  Risk Matrix     │
                     │  Base (.md)   │     │  P0 → P3         │
                     └───────────────┘     └──────────────────┘`}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h4 style={{ margin: "0 0 12px", color: "#f472b6", fontSize: "14px" }}>🧠 Semantic Reasoning Cache</h4>
                <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
                  The SRC maintains consistency across responses. Every time Claude makes a decision (e.g., "we use pytest markers for priority tagging"),
                  it emits an <code style={{ color: "#818cf8" }}>[SRC-UPDATE]</code> block. Future responses reference these cached decisions,
                  ensuring all 9 workflows produce standards-compliant outputs.
                </p>
              </div>

              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h4 style={{ margin: "0 0 12px", color: "#f97316", fontSize: "14px" }}>🎯 Risk-Based Prioritization</h4>
                <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
                  Every test case, defect, and decision is tagged P0–P3 using <code style={{ color: "#818cf8" }}>Probability × Impact</code>.
                  This drives test ordering, coverage requirements, release gate criteria, and CI/CD quality thresholds.
                  P0 tests always exist before any P2/P3 work begins.
                </p>
              </div>

              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h4 style={{ margin: "0 0 12px", color: "#10b981", fontSize: "14px" }}>🚦 Release Gates</h4>
                <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
                  The TR workflow evaluates GO/NO-GO decisions using evidence-based criteria: 100% P0 coverage, P0 test pass rate,
                  open defect status, performance benchmarks, and security scans. Every criterion links to traceable evidence.
                </p>
              </div>

              <div style={{ background: "#111827", borderRadius: "12px", padding: "20px", border: "1px solid #1e293b" }}>
                <h4 style={{ margin: "0 0 12px", color: "#06b6d4", fontSize: "14px" }}>📐 Consistent Standards</h4>
                <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
                  Naming conventions, marker taxonomy, assertion patterns, and fixture templates are defined once in the knowledge base.
                  All workflows reference these shared standards, ensuring consistency whether you're using TMT to learn or TA to automate.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
