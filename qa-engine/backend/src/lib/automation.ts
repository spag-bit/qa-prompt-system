import { ValidationError } from "./errors.js";

const AUTOMATION_ROLES = [
  "button",
  "checkbox",
  "combobox",
  "heading",
  "link",
  "option",
  "radio",
  "textbox",
] as const;

export type AutomationRole = (typeof AUTOMATION_ROLES)[number];

export type AutomationLocator =
  | { by: "role"; role: AutomationRole; name: string; exact?: boolean }
  | {
      by: "label" | "placeholder" | "text" | "testId" | "css";
      value: string;
    };

interface AutomationStepBase {
  description: string;
}

export type AutomationStep =
  | (AutomationStepBase & {
      action: "click" | "expectVisible" | "check" | "uncheck";
      locator: AutomationLocator;
    })
  | (AutomationStepBase & {
      action: "fill" | "expectText" | "selectOption" | "press";
      locator: AutomationLocator;
      value: string;
    })
  | (AutomationStepBase & { action: "expectUrl"; value: string });

export interface AutomationStepResult {
  index: number;
  description: string;
  status: "passed" | "failed" | "skipped";
  error?: string;
}

const STEP_ACTIONS = [
  "click",
  "fill",
  "expectVisible",
  "expectText",
  "check",
  "uncheck",
  "selectOption",
  "press",
  "expectUrl",
] as const;

type AutomationAction = (typeof STEP_ACTIONS)[number];

function isAutomationAction(value: string): value is AutomationAction {
  return (STEP_ACTIONS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, name: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new ValidationError(
      `Automation ${name} must be a non-empty string of at most ${maxLength} characters.`,
    );
  }
  return value;
}

function parseLocator(value: unknown): AutomationLocator {
  if (!isRecord(value)) {
    throw new ValidationError(
      "Each automation step must include a valid locator.",
    );
  }

  if (value.by === "role") {
    if (
      typeof value.role !== "string" ||
      !AUTOMATION_ROLES.includes(value.role as AutomationRole)
    ) {
      throw new ValidationError("Automation locator uses an unsupported role.");
    }
    if (value.exact !== undefined && typeof value.exact !== "boolean") {
      throw new ValidationError("Automation locator exact must be a boolean.");
    }
    return {
      by: "role",
      role: value.role as AutomationRole,
      name: requiredText(value.name, "role name", 300),
      ...(value.exact === undefined ? {} : { exact: value.exact }),
    };
  }

  if (
    value.by === "label" ||
    value.by === "placeholder" ||
    value.by === "text" ||
    value.by === "testId" ||
    value.by === "css"
  ) {
    return {
      by: value.by,
      value: requiredText(value.value, "locator", 500),
    };
  }

  throw new ValidationError(
    "Automation step uses an unsupported locator type.",
  );
}

export function parseAutomationSteps(value: unknown): AutomationStep[] {
  const steps = isRecord(value) ? value.steps : value;
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > 25) {
    throw new ValidationError(
      "Automation plans must contain between 1 and 25 steps.",
    );
  }

  return steps.map((rawStep, index) => {
    if (!isRecord(rawStep) || typeof rawStep.action !== "string") {
      throw new ValidationError(`Automation step ${index + 1} is invalid.`);
    }
    if (!isAutomationAction(rawStep.action)) {
      throw new ValidationError(
        `Automation step ${index + 1} uses an unsupported action.`,
      );
    }

    const description = requiredText(
      rawStep.description,
      `step ${index + 1} description`,
      300,
    );
    if (rawStep.action === "expectUrl") {
      return {
        action: "expectUrl",
        description,
        value: requiredText(rawStep.value, `step ${index + 1} URL match`, 500),
      };
    }

    const locator = parseLocator(rawStep.locator);
    if (
      rawStep.action === "fill" ||
      rawStep.action === "expectText" ||
      rawStep.action === "selectOption" ||
      rawStep.action === "press"
    ) {
      return {
        action: rawStep.action,
        description,
        locator,
        value: requiredText(rawStep.value, `step ${index + 1} value`, 2_000),
      };
    }

    return {
      action: rawStep.action,
      description,
      locator,
    };
  });
}

export function normalizeAutomationUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ValidationError("Enter a valid HTTP or HTTPS test URL.");
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password
  ) {
    throw new ValidationError(
      "Test URLs must use HTTP or HTTPS and must not contain embedded credentials.",
    );
  }

  return url.toString();
}

function locatorCode(locator: AutomationLocator): string {
  switch (locator.by) {
    case "role":
      return `page.getByRole(${JSON.stringify(locator.role)}, { name: ${JSON.stringify(locator.name)}${locator.exact ? ", exact: true" : ""} })`;
    case "label":
      return `page.getByLabel(${JSON.stringify(locator.value)})`;
    case "placeholder":
      return `page.getByPlaceholder(${JSON.stringify(locator.value)})`;
    case "text":
      return `page.getByText(${JSON.stringify(locator.value)})`;
    case "testId":
      return `page.getByTestId(${JSON.stringify(locator.value)})`;
    case "css":
      return `page.locator(${JSON.stringify(locator.value)})`;
  }
}

export function buildPlaywrightCode(
  title: string,
  baseUrl: string,
  steps: AutomationStep[],
): string {
  const lines = [
    'import { test, expect } from "@playwright/test";',
    "",
    `test(${JSON.stringify(title)}, async ({ page }) => {`,
    `  await page.goto(${JSON.stringify(baseUrl)});`,
  ];

  for (const step of steps) {
    lines.push(
      `  // ${step.description.replace(/[\r\n]/g, " ").replace(/\*\//g, "* /")}`,
    );
    const locator = "locator" in step ? locatorCode(step.locator) : "";

    switch (step.action) {
      case "click":
        lines.push(`  await ${locator}.click();`);
        break;
      case "fill":
        lines.push(`  await ${locator}.fill(${JSON.stringify(step.value)});`);
        break;
      case "expectVisible":
        lines.push(`  await expect(${locator}).toBeVisible();`);
        break;
      case "expectText":
        lines.push(
          `  await expect(${locator}).toContainText(${JSON.stringify(step.value)});`,
        );
        break;
      case "check":
        lines.push(`  await ${locator}.check();`);
        break;
      case "uncheck":
        lines.push(`  await ${locator}.uncheck();`);
        break;
      case "selectOption":
        lines.push(
          `  await ${locator}.selectOption(${JSON.stringify(step.value)});`,
        );
        break;
      case "press":
        lines.push(`  await ${locator}.press(${JSON.stringify(step.value)});`);
        break;
      case "expectUrl":
        lines.push(
          `  await page.waitForURL((url) => url.href.includes(${JSON.stringify(step.value)}));`,
        );
        break;
    }
  }

  lines.push("});", "");
  return lines.join("\n");
}
