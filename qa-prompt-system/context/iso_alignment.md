# ISO Alignment Reference

> **Module**: `context/iso_alignment`
> **Standards**: ISO/IEC 29119-2 (Test Processes) · ISO/IEC 25010 (Quality Model)
> **Injected by**: All roles — full table always  available; active role rows are highlighted in output.

---

## ISO/IEC 29119-2 — Test Process Areas by Role (v3.1)

| ISO 29119-2 Process Area     | Code | Primary Owner     | Supporting Roles              | Workflow(s)          |
|------------------------------|------|-------------------|-------------------------------|----------------------|
| Organisational Test Policy   | TP-1 | TM                | QAA (contributes), SSQE       | WF-3, WF-8           |
| Test Strategy                | TP-2 | TM                | QAA (enterprise), SSQE (feature), PE, SE | WF-8, WF-9 |
| Test Planning                | TP-3 | TM, PO, BA        | QL, SQE, TAE                  | WF-4, WF-8           |
| Test Design                  | TP-4 | SQE, SSQE         | BA, PE (perf NFR), SE (sec NFR) | WF-4, WF-5, WF-9   |
| Test Implementation          | TP-5 | TAE, SQE          | JSQE (execution)              | WF-2, WF-6, WF-10    |
| Test Environment Setup       | TP-6 | TAE               | QAA (pattern), TM (approval)  | WF-2, WF-3, WF-10    |
| Test Execution               | TP-7 | SQE, PE, SE       | JSQE, SSQE                    | WF-6, WF-9, WF-11    |
| Test Completion              | TP-8 | TM                | QL (evidence), SSQE, BA       | WF-7, WF-8, WF-11    |

### ISO 29119-4 Test Design Techniques (used in WF-4 and WF-5)

| Technique                  | When to Apply                                           | Role Using It |
|----------------------------|---------------------------------------------------------|---------------|
| Equivalence Partitioning   | Input domain has discrete valid/invalid classes         | SQE, SSQE     |
| Boundary Value Analysis    | Numeric ranges or limits exist                          | SQE           |
| Decision Tables            | Multiple conditions with combined outcomes              | SQE, SSQE     |
| State Transition           | System has distinct states and transitions              | SQE, SSQE     |
| Pairwise / Combinatorial   | Multiple parameters — testing all pairs                 | SQE, SSQE     |
| Error Guessing             | Experience-based edge case identification               | SSQE          |

---

## ISO/IEC 25010 — Quality Characteristic Coverage by Role (v3.1)

| Quality Characteristic | Sub-characteristics                                         | Owning Role    | Primary Workflow(s)   |
|------------------------|-------------------------------------------------------------|----------------|-----------------------|
| Functional Suitability | Correctness, Completeness, Appropriateness                  | PO, BA, SQE    | WF-4, WF-5, WF-8, WF-11 |
| Performance Efficiency | Time behaviour, Resource utilization, Capacity              | PE             | WF-9, WF-3            |
| Compatibility          | Co-existence, Interoperability                              | PE             | WF-9, WF-6            |
| Usability              | Learnability, Operability, Accessibility                    | SE (Accessibility), SQE | WF-9          |
| Reliability            | Maturity, Availability, Fault tolerance, Recoverability     | SQE, PE        | WF-4, WF-9, WF-11     |
| Security               | Confidentiality, Integrity, Non-repudiation, Authenticity   | SE             | WF-9, WF-3            |
| Maintainability        | Modularity, Reusability, Analysability, Testability         | TAE, QAA, SSQE | WF-2, WF-7, WF-10     |
| Portability            | Adaptability, Installability, Replaceability                | TAE, QAA       | WF-2, WF-3, WF-10     |

### ISO 25010 Lens by Active Role (v3.1)

| Role  | ISO 25010 Primary Lens                                                       |
|-------|------------------------------------------------------------------------------|
| PO    | Functional Suitability — Appropriateness (right value delivered?)             |
| BA    | Functional Suitability — Correctness and Completeness (right behaviour?)      |
| JSQE  | Functional Suitability — execution correctness (observable outcomes)          |
| SQE   | Functional Suitability, Reliability                                           |
| SSQE  | All 8 characteristics — strategy must cover the full quality model            |
| TAE   | Maintainability, Portability                                                  |
| PE    | Performance Efficiency, Reliability, Compatibility                            |
| SE    | Security, Usability (Accessibility)                                           |
| QL    | Functional Suitability, Reliability — team-level sprint coverage              |
| TM    | All 8 — confirmed before release gate; Test Strategy must cover full model    |
| QAA   | Maintainability, Portability — at architecture and enterprise standards level |
