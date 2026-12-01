import { chromium, expect, type Locator, type Page } from "@playwright/test";
import type { FastifyBaseLogger } from "fastify";
import type {
  AutomationLocator,
  AutomationStep,
  AutomationStepResult,
} from "../lib/automation.js";

interface AutomationTestCase {
  title: string;
  baseUrl: string;
}

interface AutomationRunResult {
  status: "passed" | "failed";
  results: AutomationStepResult[];
  error: string | null;
}

function readableError(error: unknown, fallback: string): string {
  return (error instanceof Error ? error.message : fallback).slice(0, 2_000);
}

function getLocator(page: Page, locator: AutomationLocator): Locator {
  switch (locator.by) {
    case "role":
      return page.getByRole(locator.role, {
        name: locator.name,
        exact: locator.exact,
      });
    case "label":
      return page.getByLabel(locator.value);
    case "placeholder":
      return page.getByPlaceholder(locator.value);
    case "text":
      return page.getByText(locator.value);
    case "testId":
      return page.getByTestId(locator.value);
    case "css":
      return page.locator(locator.value);
  }
}

async function executeStep(page: Page, step: AutomationStep): Promise<void> {
  if (step.action === "expectUrl") {
    await page.waitForURL((url) => url.href.includes(step.value));
    return;
  }

  const locator = getLocator(page, step.locator);
  switch (step.action) {
    case "click":
      await locator.click();
      return;
    case "fill":
      await locator.fill(step.value);
      return;
    case "expectVisible":
      await expect(locator).toBeVisible({ timeout: 10_000 });
      return;
    case "expectText":
      await expect(locator).toContainText(step.value, { timeout: 10_000 });
      return;
    case "check":
      await locator.check();
      return;
    case "uncheck":
      await locator.uncheck();
      return;
    case "selectOption":
      await locator.selectOption(step.value);
      return;
    case "press":
      await locator.press(step.value);
      return;
  }
}

export async function runAutomationPlan(
  testCase: AutomationTestCase,
  steps: AutomationStep[],
  websocketEndpoint: string | undefined,
  logger: FastifyBaseLogger,
): Promise<AutomationRunResult> {
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  const results: AutomationStepResult[] = [];

  try {
    browser = websocketEndpoint
      ? await chromium.connect(websocketEndpoint)
      : await chromium.launch({ headless: true });

    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.setDefaultTimeout(10_000);
    page.setDefaultNavigationTimeout(20_000);
    await page.goto(testCase.baseUrl, { waitUntil: "domcontentloaded" });

    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index]!;
      try {
        await executeStep(page, step);
        results.push({
          index: index + 1,
          description: step.description,
          status: "passed",
        });
      } catch (error) {
        results.push({
          index: index + 1,
          description: step.description,
          status: "failed",
          error: readableError(error, "The step failed."),
        });
        for (let skipped = index + 1; skipped < steps.length; skipped += 1) {
          results.push({
            index: skipped + 1,
            description: steps[skipped]!.description,
            status: "skipped",
          });
        }
        break;
      }
    }

    const failed = results.some((result) => result.status === "failed");
    return { status: failed ? "failed" : "passed", results, error: null };
  } catch (error) {
    return {
      status: "failed",
      results,
      error: readableError(error, "The browser run failed."),
    };
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (error) {
        logger.warn({ err: error }, "Failed to close the automation browser");
      }
    }
  }
}
