import { describe, expect, it } from "vitest";
import {
  buildPlaywrightCode,
  normalizeAutomationUrl,
  parseAutomationSteps,
} from "./automation.js";

describe("automation plan validation", () => {
  it("accepts supported browser actions and creates a Playwright script", () => {
    const steps = parseAutomationSteps({
      steps: [
        {
          action: "fill",
          description: "Enter the account name",
          locator: { by: "label", value: "Username" },
          value: "qa-user",
        },
        {
          action: "click",
          description: "Submit the login form",
          locator: { by: "role", role: "button", name: "Log in" },
        },
        {
          action: "expectText",
          description: "Verify the welcome message",
          locator: { by: "text", value: "Welcome" },
          value: "Welcome back",
        },
      ],
    });

    expect(steps).toHaveLength(3);
    expect(
      buildPlaywrightCode("Login case", "https://example.test/", steps),
    ).toContain('await page.getByLabel("Username").fill("qa-user");');
  });

  it("rejects unsupported actions, locator roles, and oversized plans", () => {
    expect(() =>
      parseAutomationSteps([
        {
          action: "evaluate",
          description: "Run arbitrary code",
          value: "window.alert(1)",
        },
      ]),
    ).toThrow("unsupported action");

    expect(() =>
      parseAutomationSteps([
        {
          action: "click",
          description: "Click a control",
          locator: { by: "role", role: "script", name: "bad" },
        },
      ]),
    ).toThrow("unsupported role");

    expect(() =>
      parseAutomationSteps(
        Array.from({ length: 26 }, (_, index) => ({
          action: "expectUrl",
          description: `Step ${index + 1}`,
          value: "/",
        })),
      ),
    ).toThrow("between 1 and 25");
  });

  it("accepts HTTP(S) targets and rejects embedded credentials or other schemes", () => {
    expect(normalizeAutomationUrl("http://host.docker.internal:3000")).toBe(
      "http://host.docker.internal:3000/",
    );
    expect(() => normalizeAutomationUrl("file:///etc/passwd")).toThrow(
      "HTTP or HTTPS",
    );
    expect(() =>
      normalizeAutomationUrl("https://user:password@example.test"),
    ).toThrow("embedded credentials");
  });
});
