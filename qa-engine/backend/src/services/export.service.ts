/**
 * Export service — generates professionally-formatted .xlsx workbooks.
 *
 * Two data tiers:
 *   - DB-sourced (reliable): `sessions` (messages table), `modules` (modules table)
 *   - Content-parsed: `test_cases`, `traceability`, `reviews` are extracted from
 *     assistant message markdown. The response protocol and workflow output
 *     formats fix these shapes:
 *       · test_cases   — "[P0] name — rationale" P-tags (response_protocol §4)
 *       · traceability — the WF-8 matrix table (Req ID | … | Test IDs | Status | …)
 *       · reviews      — the WF-7 Scorecard / Findings / Improvement Plan tables
 *
 * `full_report` composes every implemented artifact into one workbook.
 *
 * Each artifact exposes a row-getter (reused by the preview endpoint) and an
 * `add*Sheets(wb, …)` helper (reused by full_report).
 */

import ExcelJS from "exceljs";
import { eq, and, gte, lte, asc, desc, type SQL } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { sessions, messages, modules } from "../db/schema.js";
import { ValidationError } from "../lib/errors.js";
import { EXPORT_ARTIFACT_TYPES, type ExportArtifactType } from "../lib/constants.js";
import { WORKFLOWS } from "../lib/assembler/workflows.js";

export interface ExportFilters {
  sessionId?: string;
  role?: string;
  workflow?: string;
  category?: string;
  priority?: string[];
  dateFrom?: string;
  dateTo?: string;
}

export interface ExportResult {
  buffer: Buffer;
  fileName: string;
  rowCount: number;
}

export interface ExportPreview {
  columns: Array<{ header: string; key: string }>;
  rows: Array<Record<string, unknown>>;
  total: number;
}

interface ColumnDef {
  header: string;
  key: string;
  width: number;
}

/** Artifact types with a working implementation. */
export const IMPLEMENTED_ARTIFACTS: ExportArtifactType[] = [
  "test_cases",
  "traceability",
  "sessions",
  "reviews",
  "modules",
  "full_report",
];

// ── Styling ──────────────────────────────────────────────

const HEADER_FILL = "FF1E293B"; // slate-800
const BORDER_COLOR = "FFE2E8F0"; // slate-200
const PRIORITY_FILL: Record<string, string> = {
  P0: "FFFECACA", // red-200
  P1: "FFFED7AA", // orange-200
  P2: "FFFEF08A", // yellow-200
  P3: "FFBBF7D0", // green-200
};
const SEVERITY_FILL: Record<string, string> = {
  high: "FFFECACA",
  medium: "FFFED7AA",
  med: "FFFED7AA",
  low: "FFFEF08A",
};

function setColumns(ws: ExcelJS.Worksheet, cols: ColumnDef[]): void {
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
}

function fillCell(row: ExcelJS.Row, key: string, argb: string | undefined): void {
  if (argb) {
    row.getCell(key).fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
  }
}

/** Apply header styling, thin borders, freeze panes, and an auto-filter. */
function finalizeSheet(ws: ExcelJS.Worksheet): void {
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
  header.alignment = { vertical: "middle" };
  header.height = 20;

  const thin = { style: "thin" as const, color: { argb: BORDER_COLOR } };
  ws.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = { top: thin, left: thin, bottom: thin, right: thin };
      cell.alignment = { ...cell.alignment, vertical: "top", wrapText: true };
    });
  });

  const colCount = ws.columnCount;
  if (colCount > 0) {
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colCount } };
  }
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

async function toBuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  const data = await wb.xlsx.writeBuffer();
  return Buffer.from(data as ArrayBuffer);
}

// ── Generic helpers ──────────────────────────────────────

function fmtDate(d: Date | string | null): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().replace("T", " ").slice(0, 19);
}

function workflowName(code: string): string {
  return WORKFLOWS[code as keyof typeof WORKFLOWS] ?? code;
}

/** Light markdown → plain text for spreadsheet cells. */
function toPlainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " [code block] ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>]/g, "")
    .replace(/\|/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function fileNameFor(artifactType: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `qa-export-${artifactType}-${date}.xlsx`;
}

// ── Markdown table parsing ───────────────────────────────

interface MdTable {
  headers: string[];
  rows: string[][];
}

function splitRow(line: string): string[] {
  return line
    .replace(/^\s*\|/, "")
    .replace(/\|\s*$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isSeparatorRow(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-");
}

/** Extract all GitHub-flavored markdown tables from a block of text. */
function parseMarkdownTables(content: string): MdTable[] {
  const lines = content.split("\n");
  const tables: MdTable[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = (lines[i] ?? "").trim();
    if (line.startsWith("|")) {
      const block: string[] = [];
      let j = i;
      while (j < lines.length && (lines[j] ?? "").trim().startsWith("|")) {
        block.push((lines[j] ?? "").trim());
        j++;
      }
      if (block.length >= 2 && isSeparatorRow(block[1]!)) {
        const headers = splitRow(block[0]!);
        const rows = block
          .slice(2)
          .map(splitRow)
          .filter((r) => r.some((c) => c.length > 0));
        tables.push({ headers, rows });
      }
      i = j;
    } else {
      i++;
    }
  }
  return tables;
}

const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Find the first table whose headers contain all required keywords. */
function findTable(tables: MdTable[], required: string[]): MdTable | null {
  for (const table of tables) {
    const headerNorms = table.headers.map(norm);
    if (required.every((req) => headerNorms.some((h) => h.includes(norm(req))))) {
      return table;
    }
  }
  return null;
}

/** Index of the first header containing a keyword (-1 if none / empty keyword). */
function colIndex(table: MdTable, keyword: string): number {
  const target = norm(keyword);
  if (!target) return -1;
  return table.headers.findIndex((h) => norm(h).includes(target));
}

function cleanCell(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*`]/g, "")
    .trim();
}

function cell(row: string[], idx: number): string {
  if (idx < 0 || idx >= row.length) return "";
  return cleanCell(row[idx] ?? "");
}

// ── Assistant message source ─────────────────────────────

interface AssistantMessage {
  content: string;
  createdAt: Date;
  role: string;
  workflow: string;
  sessionTitle: string;
}

async function getAssistantMessages(
  db: Database,
  filters: ExportFilters
): Promise<AssistantMessage[]> {
  const conds: SQL[] = [eq(messages.role, "assistant")];
  if (filters.sessionId) conds.push(eq(messages.sessionId, filters.sessionId));
  if (filters.role) conds.push(eq(sessions.roleCode, filters.role));
  if (filters.workflow) conds.push(eq(sessions.workflowCode, filters.workflow));
  if (filters.dateFrom) conds.push(gte(messages.createdAt, new Date(filters.dateFrom)));
  if (filters.dateTo) conds.push(lte(messages.createdAt, new Date(filters.dateTo)));

  const rows = await db
    .select({
      content: messages.content,
      createdAt: messages.createdAt,
      role: sessions.roleCode,
      workflow: sessions.workflowCode,
      sessionTitle: sessions.title,
    })
    .from(messages)
    .innerJoin(sessions, eq(messages.sessionId, sessions.id))
    .where(and(...conds))
    .orderBy(asc(messages.createdAt));

  return rows;
}

// ── Test cases (content-parsed) ──────────────────────────

const TEST_CASE_COLUMNS: ColumnDef[] = [
  { header: "TC-ID", key: "tcId", width: 10 },
  { header: "Test Name", key: "testName", width: 50 },
  { header: "Priority", key: "priority", width: 10 },
  { header: "Linked REQ", key: "linkedReq", width: 14 },
  { header: "Notes / Rationale", key: "notes", width: 50 },
  { header: "Status", key: "status", width: 12 },
  { header: "Role", key: "role", width: 10 },
  { header: "Workflow", key: "workflow", width: 24 },
  { header: "Created", key: "createdAt", width: 20 },
];

const P_TAG_RE = /\[(P[0-3])\]\s*(.+)/;

interface TestCaseRow {
  [key: string]: string;
  tcId: string;
  testName: string;
  priority: string;
  linkedReq: string;
  notes: string;
  status: string;
  role: string;
  workflow: string;
  createdAt: string;
}

async function getTestCaseRows(db: Database, filters: ExportFilters): Promise<TestCaseRow[]> {
  const sources = await getAssistantMessages(db, filters);
  const priorityFilter =
    filters.priority && filters.priority.length > 0 ? new Set(filters.priority) : null;
  const out: TestCaseRow[] = [];

  for (const src of sources) {
    for (const rawLine of src.content.split("\n")) {
      const line = rawLine.replace(/^[\s>*+\-]+/, "").trim();
      const match = line.match(P_TAG_RE);
      if (!match) continue;

      const priority = match[1]!;
      if (priorityFilter && !priorityFilter.has(priority)) continue;

      const rest = match[2]!.trim();
      let testName = rest;
      let notes = "";
      const dashIdx = rest.search(/\s[—–-]\s/);
      if (dashIdx >= 0) {
        testName = rest.slice(0, dashIdx).trim();
        notes = rest.slice(dashIdx).replace(/^\s[—–-]\s/, "").trim();
      }
      const reqMatch = rest.match(/REQ-\d+/i);

      out.push({
        tcId: "",
        testName: cleanCell(testName),
        priority,
        linkedReq: reqMatch?.[0]?.toUpperCase() ?? "",
        notes: cleanCell(notes),
        status: "Not Run",
        role: src.role.toUpperCase(),
        workflow: workflowName(src.workflow),
        createdAt: fmtDate(src.createdAt),
      });
    }
  }

  out.forEach((tc, i) => {
    tc.tcId = `TC-${String(i + 1).padStart(3, "0")}`;
  });
  return out;
}

async function addTestCaseSheets(db: Database, filters: ExportFilters, wb: ExcelJS.Workbook): Promise<number> {
  const rows = await getTestCaseRows(db, filters);

  const ws = wb.addWorksheet("Test Cases", { properties: { tabColor: { argb: "FF2563EB" } } });
  setColumns(ws, TEST_CASE_COLUMNS);
  for (const row of rows) {
    fillCell(ws.addRow(row), "priority", PRIORITY_FILL[row.priority]);
  }
  finalizeSheet(ws);

  const dist = wb.addWorksheet("Priority Distribution", {
    properties: { tabColor: { argb: "FF64748B" } },
  });
  setColumns(dist, [
    { header: "Priority", key: "priority", width: 12 },
    { header: "Count", key: "count", width: 10 },
  ]);
  for (const p of ["P0", "P1", "P2", "P3"]) {
    fillCell(dist.addRow({ priority: p, count: rows.filter((r) => r.priority === p).length }), "priority", PRIORITY_FILL[p]);
  }
  finalizeSheet(dist);

  return rows.length;
}

// ── Sessions (DB-sourced) ────────────────────────────────

const SESSION_COLUMNS: ColumnDef[] = [
  { header: "Title", key: "title", width: 44 },
  { header: "Role", key: "role", width: 10 },
  { header: "Workflow", key: "workflow", width: 24 },
  { header: "Status", key: "status", width: 12 },
  { header: "Messages", key: "messageCount", width: 12 },
  { header: "Created", key: "createdAt", width: 20 },
];

const MESSAGE_COLUMNS: ColumnDef[] = [
  { header: "Timestamp", key: "timestamp", width: 20 },
  { header: "Sender", key: "sender", width: 12 },
  { header: "Persona", key: "persona", width: 10 },
  { header: "Workflow", key: "workflow", width: 24 },
  { header: "Message", key: "message", width: 90 },
  { header: "Tokens", key: "tokens", width: 10 },
];

function sessionConds(filters: ExportFilters): SQL[] {
  const conds: SQL[] = [];
  if (filters.sessionId) conds.push(eq(sessions.id, filters.sessionId));
  if (filters.role) conds.push(eq(sessions.roleCode, filters.role));
  if (filters.workflow) conds.push(eq(sessions.workflowCode, filters.workflow));
  if (filters.dateFrom) conds.push(gte(sessions.createdAt, new Date(filters.dateFrom)));
  if (filters.dateTo) conds.push(lte(sessions.createdAt, new Date(filters.dateTo)));
  return conds;
}

async function getMessageRows(
  db: Database,
  filters: ExportFilters
): Promise<Array<Record<string, unknown>>> {
  const conds = sessionConds(filters);
  const rows = await db
    .select({
      timestamp: messages.createdAt,
      sender: messages.role,
      content: messages.content,
      tokens: messages.tokenCount,
      persona: sessions.roleCode,
      workflow: sessions.workflowCode,
    })
    .from(messages)
    .innerJoin(sessions, eq(messages.sessionId, sessions.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(messages.createdAt));

  return rows.map((r) => ({
    timestamp: fmtDate(r.timestamp),
    sender: r.sender,
    persona: r.persona.toUpperCase(),
    workflow: workflowName(r.workflow),
    message: toPlainText(r.content),
    tokens: r.tokens ?? "",
  }));
}

async function addSessionSheets(db: Database, filters: ExportFilters, wb: ExcelJS.Workbook): Promise<number> {
  const conds = sessionConds(filters);
  const sessionRows = await db
    .select()
    .from(sessions)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(sessions.createdAt));

  const summary = wb.addWorksheet("Sessions", { properties: { tabColor: { argb: "FF2563EB" } } });
  setColumns(summary, SESSION_COLUMNS);
  for (const s of sessionRows) {
    summary.addRow({
      title: s.title,
      role: s.roleCode.toUpperCase(),
      workflow: workflowName(s.workflowCode),
      status: s.status,
      messageCount: s.messageCount,
      createdAt: fmtDate(s.createdAt),
    });
  }
  finalizeSheet(summary);

  const messageRows = await getMessageRows(db, filters);
  const msgSheet = wb.addWorksheet("Messages", { properties: { tabColor: { argb: "FF64748B" } } });
  setColumns(msgSheet, MESSAGE_COLUMNS);
  for (const m of messageRows) msgSheet.addRow(m);
  finalizeSheet(msgSheet);

  return messageRows.length;
}

// ── Modules (DB-sourced) ─────────────────────────────────

const MODULE_COLUMNS: ColumnDef[] = [
  { header: "Name", key: "name", width: 36 },
  { header: "Slug", key: "slug", width: 24 },
  { header: "Version", key: "version", width: 10 },
  { header: "Content", key: "content", width: 90 },
  { header: "Last Updated", key: "updatedAt", width: 20 },
];

async function addModuleSheets(db: Database, filters: ExportFilters, wb: ExcelJS.Workbook): Promise<number> {
  const conds: SQL[] = [eq(modules.isActive, true)];
  if (filters.category) conds.push(eq(modules.category, filters.category));

  const rows = await db
    .select()
    .from(modules)
    .where(and(...conds))
    .orderBy(asc(modules.category), asc(modules.slug));

  const byCategory = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byCategory.get(row.category) ?? [];
    list.push(row);
    byCategory.set(row.category, list);
  }

  if (byCategory.size === 0) {
    const empty = wb.addWorksheet("Modules");
    setColumns(empty, MODULE_COLUMNS);
    finalizeSheet(empty);
  } else {
    for (const [category, list] of byCategory) {
      const title = category.charAt(0).toUpperCase() + category.slice(1);
      const ws = wb.addWorksheet(title, { properties: { tabColor: { argb: "FF2563EB" } } });
      setColumns(ws, MODULE_COLUMNS);
      for (const m of list) {
        ws.addRow({
          name: m.name,
          slug: m.slug,
          version: m.version,
          content: m.content,
          updatedAt: fmtDate(m.updatedAt),
        });
      }
      finalizeSheet(ws);
    }
  }

  return rows.length;
}

async function getModuleRows(
  db: Database,
  filters: ExportFilters
): Promise<Array<Record<string, unknown>>> {
  const conds: SQL[] = [eq(modules.isActive, true)];
  if (filters.category) conds.push(eq(modules.category, filters.category));
  const rows = await db
    .select()
    .from(modules)
    .where(and(...conds))
    .orderBy(asc(modules.category), asc(modules.slug));
  return rows.map((m) => ({
    category: m.category,
    name: m.name,
    slug: m.slug,
    version: m.version,
    content: toPlainText(m.content).slice(0, 200),
    updatedAt: fmtDate(m.updatedAt),
  }));
}

// ── Traceability (content-parsed) ────────────────────────

const TRACE_COLUMNS: ColumnDef[] = [
  { header: "Req ID", key: "reqId", width: 12 },
  { header: "Description", key: "description", width: 44 },
  { header: "Priority", key: "priority", width: 10 },
  { header: "Test IDs", key: "testIds", width: 24 },
  { header: "Status", key: "status", width: 12 },
  { header: "Defects", key: "defects", width: 16 },
  { header: "Evidence", key: "evidence", width: 24 },
  { header: "Source", key: "source", width: 28 },
];

function isUntested(testIds: string, status: string): boolean {
  const t = testIds.trim();
  const noTc = t === "" || t === "—" || t === "-" || t === "N/A";
  return noTc || /no\s*test|gap/i.test(status);
}

async function getTraceabilityRows(
  db: Database,
  filters: ExportFilters
): Promise<Array<Record<string, string>>> {
  const sources = await getAssistantMessages(db, filters);
  const out: Array<Record<string, string>> = [];

  for (const src of sources) {
    const tables = parseMarkdownTables(src.content);
    const matrix = findTable(tables, ["req", "test", "status"]);
    if (!matrix) continue;

    const idx = {
      reqId: colIndex(matrix, "req"),
      description: colIndex(matrix, "desc"),
      priority: colIndex(matrix, "priority"),
      testIds: colIndex(matrix, "test"),
      status: colIndex(matrix, "status"),
      defects: colIndex(matrix, "defect"),
      evidence: colIndex(matrix, "evidence"),
    };

    for (const row of matrix.rows) {
      const reqId = cell(row, idx.reqId);
      if (!reqId) continue;
      out.push({
        reqId,
        description: cell(row, idx.description),
        priority: cell(row, idx.priority),
        testIds: cell(row, idx.testIds),
        status: cell(row, idx.status),
        defects: cell(row, idx.defects),
        evidence: cell(row, idx.evidence),
        source: src.sessionTitle,
      });
    }
  }
  return out;
}

async function addTraceabilitySheets(db: Database, filters: ExportFilters, wb: ExcelJS.Workbook): Promise<number> {
  const rows = await getTraceabilityRows(db, filters);

  const matrix = wb.addWorksheet("Traceability Matrix", {
    properties: { tabColor: { argb: "FF2563EB" } },
  });
  setColumns(matrix, TRACE_COLUMNS);
  for (const row of rows) {
    fillCell(matrix.addRow(row), "priority", PRIORITY_FILL[row.priority ?? ""]);
  }
  finalizeSheet(matrix);

  const gaps = rows.filter((r) => isUntested(r.testIds ?? "", r.status ?? ""));
  const gapSheet = wb.addWorksheet("Gap Analysis", { properties: { tabColor: { argb: "FFDC2626" } } });
  setColumns(gapSheet, TRACE_COLUMNS);
  for (const row of gaps) {
    const added = gapSheet.addRow(row);
    fillCell(added, "reqId", "FFFECACA");
  }
  finalizeSheet(gapSheet);

  // Coverage summary computed from the matrix
  const coverage = wb.addWorksheet("Coverage Summary", {
    properties: { tabColor: { argb: "FF64748B" } },
  });
  setColumns(coverage, [
    { header: "Priority", key: "priority", width: 12 },
    { header: "Total Requirements", key: "total", width: 18 },
    { header: "Tested", key: "tested", width: 10 },
    { header: "Passing", key: "passing", width: 10 },
    { header: "Coverage %", key: "coverage", width: 12 },
  ]);
  const buckets = ["P0", "P1", "P2", "P3"];
  const summarize = (subset: Array<Record<string, string>>) => {
    const total = subset.length;
    const tested = subset.filter((r) => !isUntested(r.testIds ?? "", r.status ?? "")).length;
    const passing = subset.filter((r) => /pass/i.test(r.status ?? "")).length;
    return { total, tested, passing, coverage: total ? Math.round((tested / total) * 100) : 0 };
  };
  for (const p of buckets) {
    const subset = rows.filter((r) => (r.priority ?? "").toUpperCase().includes(p));
    if (subset.length === 0) continue;
    const s = summarize(subset);
    fillCell(coverage.addRow({ priority: p, ...s }), "priority", PRIORITY_FILL[p]);
  }
  const overall = summarize(rows);
  coverage.addRow({ priority: "Overall", ...overall });
  finalizeSheet(coverage);

  return rows.length;
}

// ── Reviews (content-parsed) ─────────────────────────────

const SCORECARD_COLUMNS: ColumnDef[] = [
  { header: "Source", key: "source", width: 28 },
  { header: "Dimension", key: "dimension", width: 20 },
  { header: "Score /10", key: "score", width: 10 },
  { header: "Weight", key: "weight", width: 10 },
  { header: "Weighted", key: "weighted", width: 10 },
  { header: "Grade", key: "grade", width: 8 },
  { header: "Evidence", key: "evidence", width: 40 },
];

const FINDINGS_COLUMNS: ColumnDef[] = [
  { header: "Source", key: "source", width: 28 },
  { header: "#", key: "num", width: 6 },
  { header: "Finding", key: "finding", width: 44 },
  { header: "Dimension", key: "dimension", width: 18 },
  { header: "Severity", key: "severity", width: 12 },
  { header: "ISO Ref", key: "isoRef", width: 18 },
  { header: "Recommendation", key: "recommendation", width: 44 },
];

const IMPROVEMENT_COLUMNS: ColumnDef[] = [
  { header: "Source", key: "source", width: 28 },
  { header: "Priority", key: "priority", width: 10 },
  { header: "Action", key: "action", width: 44 },
  { header: "Owner", key: "owner", width: 14 },
  { header: "Effort", key: "effort", width: 12 },
  { header: "Target Date", key: "targetDate", width: 14 },
  { header: "Status", key: "status", width: 10 },
];

interface ReviewData {
  scorecard: Array<Record<string, string>>;
  findings: Array<Record<string, string>>;
  improvement: Array<Record<string, string>>;
}

function extractGrade(content: string): string {
  const match = content.match(/grade[^a-zA-Z]*([A-F])\b/i);
  return match?.[1]?.toUpperCase() ?? "";
}

async function getReviewData(db: Database, filters: ExportFilters): Promise<ReviewData> {
  const sources = await getAssistantMessages(db, filters);
  const data: ReviewData = { scorecard: [], findings: [], improvement: [] };

  for (const src of sources) {
    const tables = parseMarkdownTables(src.content);
    const source = src.sessionTitle;

    const scorecard = findTable(tables, ["dimension", "score"]);
    if (scorecard) {
      const grade = extractGrade(src.content);
      const di = colIndex(scorecard, "dimension");
      const si = colIndex(scorecard, "score");
      const wi = colIndex(scorecard, "weight");
      const wgi = colIndex(scorecard, "weighted");
      const ei = colIndex(scorecard, "evidence");
      for (const row of scorecard.rows) {
        const dimension = cell(row, di);
        if (!dimension) continue;
        data.scorecard.push({
          source,
          dimension,
          score: cell(row, si),
          weight: cell(row, wi),
          weighted: cell(row, wgi),
          grade,
          evidence: cell(row, ei),
        });
      }
    }

    const findings = findTable(tables, ["finding", "severity"]);
    if (findings) {
      const numI = findings.headers.findIndex((h) => h.trim() === "#");
      const fi = colIndex(findings, "finding");
      const dimI = colIndex(findings, "dimension");
      const sevI = colIndex(findings, "severity");
      const isoI = colIndex(findings, "iso");
      const recI = colIndex(findings, "recommend");
      for (const row of findings.rows) {
        const finding = cell(row, fi);
        if (!finding) continue;
        data.findings.push({
          source,
          num: cell(row, numI >= 0 ? numI : 0),
          finding,
          dimension: cell(row, dimI),
          severity: cell(row, sevI),
          isoRef: cell(row, isoI),
          recommendation: cell(row, recI),
        });
      }
    }

    const improvement = findTable(tables, ["action", "owner"]);
    if (improvement) {
      const pi = colIndex(improvement, "priority");
      const ai = colIndex(improvement, "action");
      const oi = colIndex(improvement, "owner");
      const efi = colIndex(improvement, "effort");
      const ti = colIndex(improvement, "target");
      const sti = colIndex(improvement, "status");
      for (const row of improvement.rows) {
        const action = cell(row, ai);
        if (!action) continue;
        data.improvement.push({
          source,
          priority: cell(row, pi),
          action,
          owner: cell(row, oi),
          effort: cell(row, efi),
          targetDate: cell(row, ti),
          status: cell(row, sti),
        });
      }
    }
  }
  return data;
}

async function addReviewSheets(db: Database, filters: ExportFilters, wb: ExcelJS.Workbook): Promise<number> {
  const data = await getReviewData(db, filters);

  const scorecard = wb.addWorksheet("Scorecard", { properties: { tabColor: { argb: "FF2563EB" } } });
  setColumns(scorecard, SCORECARD_COLUMNS);
  for (const row of data.scorecard) scorecard.addRow(row);
  finalizeSheet(scorecard);

  const findings = wb.addWorksheet("Findings", { properties: { tabColor: { argb: "FFDC2626" } } });
  setColumns(findings, FINDINGS_COLUMNS);
  for (const row of data.findings) {
    fillCell(findings.addRow(row), "severity", SEVERITY_FILL[norm(row.severity ?? "")]);
  }
  finalizeSheet(findings);

  const improvement = wb.addWorksheet("Improvement Plan", {
    properties: { tabColor: { argb: "FF64748B" } },
  });
  setColumns(improvement, IMPROVEMENT_COLUMNS);
  for (const row of data.improvement) improvement.addRow(row);
  finalizeSheet(improvement);

  return data.scorecard.length + data.findings.length + data.improvement.length;
}

// ── Dispatch ─────────────────────────────────────────────

function assertImplemented(artifactType: string): asserts artifactType is ExportArtifactType {
  if (!EXPORT_ARTIFACT_TYPES.includes(artifactType as ExportArtifactType)) {
    throw new ValidationError(
      `Unknown artifact type '${artifactType}'. Valid: ${EXPORT_ARTIFACT_TYPES.join(", ")}`
    );
  }
  if (!IMPLEMENTED_ARTIFACTS.includes(artifactType as ExportArtifactType)) {
    throw new ValidationError(
      `Export '${artifactType}' is not implemented yet. Available: ${IMPLEMENTED_ARTIFACTS.join(", ")}`
    );
  }
}

/** Generate the .xlsx workbook for an artifact type + filters. */
export async function generateExport(
  db: Database,
  artifactType: string,
  filters: ExportFilters
): Promise<ExportResult> {
  assertImplemented(artifactType);
  const wb = new ExcelJS.Workbook();
  let rowCount = 0;

  switch (artifactType) {
    case "test_cases":
      rowCount = await addTestCaseSheets(db, filters, wb);
      break;
    case "sessions":
      rowCount = await addSessionSheets(db, filters, wb);
      break;
    case "modules":
      rowCount = await addModuleSheets(db, filters, wb);
      break;
    case "traceability":
      rowCount = await addTraceabilitySheets(db, filters, wb);
      break;
    case "reviews":
      rowCount = await addReviewSheets(db, filters, wb);
      break;
    case "full_report":
      rowCount =
        (await addTestCaseSheets(db, filters, wb)) +
        (await addSessionSheets(db, filters, wb)) +
        (await addTraceabilitySheets(db, filters, wb)) +
        (await addReviewSheets(db, filters, wb)) +
        (await addModuleSheets(db, filters, wb));
      break;
    default:
      throw new ValidationError(`Export '${artifactType}' is not implemented yet`);
  }

  return { buffer: await toBuffer(wb), fileName: fileNameFor(artifactType), rowCount };
}

/** First rows of the primary sheet for an artifact, for the UI preview. */
export async function previewExport(
  db: Database,
  artifactType: string,
  filters: ExportFilters,
  limit = 10
): Promise<ExportPreview> {
  assertImplemented(artifactType);

  let columns: Array<{ header: string; key: string }>;
  let rows: Array<Record<string, unknown>>;

  switch (artifactType) {
    case "test_cases":
      columns = TEST_CASE_COLUMNS;
      rows = await getTestCaseRows(db, filters);
      break;
    case "sessions":
      columns = MESSAGE_COLUMNS;
      rows = await getMessageRows(db, filters);
      break;
    case "modules":
      columns = [
        { header: "Category", key: "category", width: 14 },
        ...MODULE_COLUMNS.filter((c) => c.key !== "content"),
        { header: "Content (excerpt)", key: "content", width: 60 },
      ];
      rows = await getModuleRows(db, filters);
      break;
    case "traceability":
      columns = TRACE_COLUMNS;
      rows = await getTraceabilityRows(db, filters);
      break;
    case "reviews":
      columns = SCORECARD_COLUMNS;
      rows = (await getReviewData(db, filters)).scorecard;
      break;
    case "full_report": {
      const [tc, msg, mod, trace, review] = await Promise.all([
        getTestCaseRows(db, filters),
        getMessageRows(db, filters),
        getModuleRows(db, filters),
        getTraceabilityRows(db, filters),
        getReviewData(db, filters),
      ]);
      const summary = [
        { artifact: "Test Cases", rows: tc.length },
        { artifact: "Messages", rows: msg.length },
        { artifact: "Traceability", rows: trace.length },
        { artifact: "Review (scorecard)", rows: review.scorecard.length },
        { artifact: "Modules", rows: mod.length },
      ];
      return {
        columns: [
          { header: "Artifact", key: "artifact" },
          { header: "Rows", key: "rows" },
        ],
        rows: summary,
        total: summary.reduce((sum, s) => sum + s.rows, 0),
      };
    }
    default:
      throw new ValidationError(`Export '${artifactType}' is not implemented yet`);
  }

  return {
    columns: columns.map((c) => ({ header: c.header, key: c.key })),
    rows: rows.slice(0, limit),
    total: rows.length,
  };
}
