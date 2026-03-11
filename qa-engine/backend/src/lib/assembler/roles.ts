/**
 * Role definitions — ported from assembler.py (lines 40-59).
 *
 * Maps role codes to display names and primary workflow associations.
 */

import type { RoleCode, RoleInfo } from "./types.js";

export const ROLES: Record<RoleCode, RoleInfo> = {
  // --- Requirements and business layer ---
  po:   { name: "Product Owner",              primary: ["wf5_at"] },
  ba:   { name: "Business Analyst",           primary: ["wf5_at", "wf8_tr"] },

  // --- Engineering layer ---
  jsqe: { name: "Junior SQE Engineer",        primary: ["wf1_tmt"] },
  sqe:  { name: "SQE Engineer",               primary: ["wf4_td", "wf6_ta", "wf11_te"] },
  ssqe: { name: "Senior SQE Engineer",        primary: ["wf7_rv", "wf5_at"] },
  tae:  { name: "Test Automation Engineer",    primary: ["wf2_tf", "wf6_ta", "wf10_ps"] },

  // --- Specialist layer ---
  pe:   { name: "Performance Engineer",        primary: ["wf9_nr"] },
  se:   { name: "Security Engineer",           primary: ["wf9_nr"] },

  // --- Leadership and governance layer ---
  ql:   { name: "QA Lead",                     primary: ["wf7_rv", "wf4_td"] },
  tm:   { name: "Test Manager",                primary: ["wf8_tr", "wf3_ci"] },
  qaa:  { name: "QA Architect",                primary: ["wf2_tf", "wf3_ci", "wf7_rv", "wf10_ps"] },
};
