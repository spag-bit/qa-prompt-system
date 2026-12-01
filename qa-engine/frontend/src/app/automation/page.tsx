"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Circle,
  Clock3,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { api, ApiRequestError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type RunStatus = "running" | "passed" | "failed";
type StepStatus = "passed" | "failed" | "skipped";

interface AutomationStepResult {
  index: number;
  description: string;
  status: StepStatus;
  error?: string;
}

interface AutomationRun {
  id: string;
  scriptRevision: number;
  status: RunStatus;
  results: AutomationStepResult[] | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

interface AutomationScript {
  id: string;
  provider: string;
  model: string;
  code: string;
  steps: unknown[];
  status: "draft" | "approved";
  revision: number;
  runs: AutomationRun[];
}

interface AutomationCase {
  id: string;
  title: string;
  baseUrl: string;
  instructions: string;
  isAutomated: boolean;
  updatedAt: string;
  scripts?: AutomationScript[];
}

interface DataResponse<T> {
  data: T;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiRequestError || error instanceof Error
    ? error.message
    : fallback;
}

function runStatusClass(status: RunStatus): string {
  if (status === "passed") return "bg-success/10 text-success";
  if (status === "failed") return "bg-destructive/10 text-destructive";
  return "bg-warning/10 text-warning";
}

function stepStatusIcon(status: StepStatus) {
  if (status === "passed") return <Check className="h-4 w-4 text-success" />;
  if (status === "failed")
    return <AlertCircle className="h-4 w-4 text-destructive" />;
  return <Circle className="h-4 w-4 text-muted-foreground" />;
}

export default function AutomationPage() {
  const [cases, setCases] = useState<AutomationCase[]>([]);
  const [selectedCase, setSelectedCase] = useState<AutomationCase | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [busyAction, setBusyAction] = useState<
    "generate" | "run" | "approve" | "save" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [stepsDraft, setStepsDraft] = useState("");
  const [isEditingSteps, setIsEditingSteps] = useState(false);

  const loadCase = useCallback(async (caseId: string) => {
    const response = await api
      .get(`automation/cases/${caseId}`)
      .json<DataResponse<AutomationCase>>();
    setSelectedCase(response.data);
  }, []);

  const loadCases = useCallback(
    async (preferredId?: string) => {
      const response = await api
        .get("automation/cases")
        .json<DataResponse<AutomationCase[]>>();
      setCases(response.data);
      const nextId =
        preferredId ??
        (response.data.some((testCase) => testCase.id === selectedCase?.id)
          ? selectedCase?.id
          : response.data[0]?.id);
      if (nextId) {
        await loadCase(nextId);
      } else {
        setSelectedCase(null);
      }
    },
    [loadCase, selectedCase?.id],
  );

  useEffect(() => {
    async function initialize() {
      setIsLoading(true);
      setError(null);
      try {
        await loadCases();
      } catch (loadError) {
        setError(errorMessage(loadError, "Failed to load test cases."));
      } finally {
        setIsLoading(false);
      }
    }
    void initialize();
  }, [loadCases]);

  const handleCreateCase = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setIsCreating(true);
      setError(null);
      setNotice(null);
      try {
        const response = await api
          .post("automation/cases", {
            timeout: false,
            json: { title, baseUrl, instructions },
          })
          .json<DataResponse<AutomationCase>>();
        setTitle("");
        setBaseUrl("");
        setInstructions("");
        await loadCases(response.data.id);
        setNotice("Test case created.");
      } catch (createError) {
        setError(errorMessage(createError, "Failed to create test case."));
      } finally {
        setIsCreating(false);
      }
    },
    [baseUrl, instructions, loadCases, title],
  );

  const handleGenerate = useCallback(async () => {
    if (!selectedCase) return;
    setBusyAction("generate");
    setError(null);
    setNotice(null);
    try {
      await api
        .post(`automation/cases/${selectedCase.id}/generate`, {
          timeout: false,
        })
        .json();
      await loadCases(selectedCase.id);
      setNotice("Playwright plan generated. Review it before running.");
    } catch (generateError) {
      setError(
        errorMessage(generateError, "Failed to generate an automation plan."),
      );
    } finally {
      setBusyAction(null);
    }
  }, [loadCases, selectedCase]);

  const handleRun = useCallback(async () => {
    const script = selectedCase?.scripts?.[0];
    if (!selectedCase || !script) return;
    setBusyAction("run");
    setError(null);
    setNotice(null);
    try {
      const response = await api
        .post(`automation/scripts/${script.id}/runs`, { timeout: false })
        .json<DataResponse<AutomationRun>>();
      let run = response.data;
      for (
        let attempt = 0;
        attempt < 240 && run.status === "running";
        attempt += 1
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
        const result = await api
          .get(`automation/runs/${run.id}`)
          .json<DataResponse<AutomationRun>>();
        run = result.data;
      }
      await loadCases(selectedCase.id);
      if (run.status === "running") {
        setError(
          "The run is still in progress. Refresh the case to check its result.",
        );
      } else if (run.status === "passed") {
        setNotice("All automation steps passed.");
      } else {
        setError(run.error ?? "One or more automation steps failed.");
      }
    } catch (runError) {
      setError(errorMessage(runError, "Failed to run the automation script."));
    } finally {
      setBusyAction(null);
    }
  }, [loadCases, selectedCase]);

  const handleApprove = useCallback(async () => {
    const script = selectedCase?.scripts?.[0];
    if (!selectedCase || !script) return;
    setBusyAction("approve");
    setError(null);
    setNotice(null);
    try {
      await api.post(`automation/scripts/${script.id}/approve`).json();
      await loadCases(selectedCase.id);
      setNotice(
        "Passing script saved. This test case is now marked automated.",
      );
    } catch (approveError) {
      setError(errorMessage(approveError, "Failed to approve the script."));
    } finally {
      setBusyAction(null);
    }
  }, [loadCases, selectedCase]);

  const currentScript = selectedCase?.scripts?.[0];
  const latestRun = currentScript?.runs[0];

  useEffect(() => {
    if (!currentScript) {
      setStepsDraft("");
      setIsEditingSteps(false);
      return;
    }
    setStepsDraft(JSON.stringify(currentScript.steps, null, 2));
    setIsEditingSteps(false);
  }, [currentScript?.id, currentScript?.steps]);

  const handleSaveSteps = useCallback(async () => {
    if (!currentScript || !selectedCase) return;
    let steps: unknown;
    try {
      steps = JSON.parse(stepsDraft) as unknown;
    } catch {
      setError("Automation steps must be valid JSON.");
      return;
    }

    setBusyAction("save");
    setError(null);
    setNotice(null);
    try {
      await api
        .patch(`automation/scripts/${currentScript.id}/steps`, {
          json: { steps },
        })
        .json();
      await loadCases(selectedCase.id);
      setIsEditingSteps(false);
      setNotice("Steps saved. Run the updated plan before approving it.");
    } catch (saveError) {
      setError(errorMessage(saveError, "Failed to save automation steps."));
    } finally {
      setBusyAction(null);
    }
  }, [currentScript, loadCases, selectedCase, stepsDraft]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Test Automation
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn a manual test case into a reviewed, repeatable browser test.
          </p>
        </div>
        <button
          onClick={() =>
            void loadCases().catch((loadError: unknown) =>
              setError(errorMessage(loadError, "Failed to refresh cases.")),
            )
          }
          className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/5 px-4 py-3 text-sm text-success">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <section className="space-y-5">
          <form
            onSubmit={handleCreateCase}
            className="space-y-3 rounded-xl border border-border bg-card p-5"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-card-foreground">
                New test case
              </h2>
            </div>
            <input
              required
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Case title"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <input
              required
              type="url"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://your-test-app.example"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <textarea
              required
              minLength={5}
              maxLength={20_000}
              rows={4}
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="Describe the steps and expected behavior. Use non-sensitive test data; credentials are not stored in a secret vault yet."
              className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <p className="text-xs text-muted-foreground">
              When using Docker, use <code>host.docker.internal</code> to reach
              an app running on your host.
            </p>
            <button
              type="submit"
              disabled={isCreating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Create case
            </button>
          </form>

          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-card-foreground">
                Test cases
              </h2>
            </div>
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading cases...
              </div>
            ) : cases.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                Create a test case to start building an automation script.
              </p>
            ) : (
              <div className="max-h-[28rem] divide-y divide-border overflow-y-auto">
                {cases.map((testCase) => (
                  <button
                    key={testCase.id}
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      void loadCase(testCase.id).catch((loadError: unknown) =>
                        setError(
                          errorMessage(loadError, "Failed to open test case."),
                        ),
                      );
                    }}
                    className={cn(
                      "w-full px-4 py-3 text-left transition-colors hover:bg-muted/40",
                      selectedCase?.id === testCase.id && "bg-primary/5",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {testCase.title}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          testCase.isAutomated
                            ? "bg-success/10 text-success"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {testCase.isAutomated ? "Automated" : "Manual"}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">
                      {testCase.baseUrl}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </section>

        <section className="min-w-0 space-y-5">
          {!selectedCase ? (
            <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
              <Sparkles className="h-8 w-8 text-primary" />
              <h2 className="mt-3 text-base font-semibold text-foreground">
                Build your first automated test
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Add a case with its target URL and expected behavior. Your
                configured AI provider will create a structured Playwright plan
                for review.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-card-foreground">
                        {selectedCase.title}
                      </h2>
                      {selectedCase.isAutomated && (
                        <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                          Automated
                        </span>
                      )}
                    </div>
                    <a
                      className="mt-1 block truncate text-sm text-primary hover:underline"
                      href={selectedCase.baseUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {selectedCase.baseUrl}
                    </a>
                  </div>
                  <button
                    onClick={() => void handleGenerate()}
                    disabled={busyAction !== null}
                    className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {busyAction === "generate" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Generate script
                  </button>
                </div>
                <div className="mt-4 rounded-lg bg-muted/40 p-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Expected behavior
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                    {selectedCase.instructions}
                  </p>
                </div>
              </div>

              {currentScript ? (
                <div className="space-y-5 rounded-xl border border-border bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-card-foreground">
                        Generated Playwright script
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Generated with {currentScript.provider} /{" "}
                        {currentScript.model}. The runner executes the validated
                        steps, not arbitrary code.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setIsEditingSteps(true)}
                        disabled={busyAction !== null}
                        className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit steps
                      </button>
                      <button
                        onClick={() => void handleRun()}
                        disabled={busyAction !== null}
                        className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        {busyAction === "run" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        Run Chromium
                      </button>
                      {latestRun?.status === "passed" &&
                        latestRun.scriptRevision === currentScript.revision &&
                        currentScript.status !== "approved" && (
                          <button
                            onClick={() => void handleApprove()}
                            disabled={busyAction !== null}
                            className="flex items-center gap-2 rounded-lg bg-success px-3 py-2 text-sm font-medium text-white hover:bg-success/90 disabled:opacity-50"
                          >
                            {busyAction === "approve" ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                            Keep & mark automated
                          </button>
                        )}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-border">
                    <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        generated.spec.ts
                      </span>
                      {currentScript.status === "approved" && (
                        <span className="text-xs font-medium text-success">
                          Saved and approved
                        </span>
                      )}
                    </div>
                    {isEditingSteps ? (
                      <div className="space-y-3 p-3">
                        <p className="text-xs text-muted-foreground">
                          Edit the supported JSON steps. The server validates
                          actions and rebuilds the executable script.
                        </p>
                        <textarea
                          value={stepsDraft}
                          onChange={(event) =>
                            setStepsDraft(event.target.value)
                          }
                          rows={14}
                          spellCheck={false}
                          className="w-full resize-y rounded-lg border border-input bg-background p-3 font-mono text-xs leading-5 text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => void handleSaveSteps()}
                            disabled={busyAction !== null}
                            className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                          >
                            {busyAction === "save" ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            Save steps
                          </button>
                          <button
                            onClick={() => {
                              setStepsDraft(
                                JSON.stringify(currentScript.steps, null, 2),
                              );
                              setIsEditingSteps(false);
                            }}
                            disabled={busyAction !== null}
                            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted disabled:opacity-50"
                          >
                            <X className="h-4 w-4" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <pre className="max-h-[28rem] overflow-auto bg-[#111827] p-4 text-xs leading-5 text-slate-100">
                        <code>{currentScript.code}</code>
                      </pre>
                    )}
                  </div>

                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-card-foreground">
                        Run history
                      </h3>
                      {latestRun && (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs font-medium capitalize",
                            runStatusClass(latestRun.status),
                          )}
                        >
                          {latestRun.status}
                        </span>
                      )}
                    </div>
                    {busyAction === "run" && (
                      <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Running
                        test steps in headless Chromium...
                      </p>
                    )}
                    {latestRun ? (
                      <div className="space-y-2">
                        {latestRun.error && (
                          <p className="rounded-lg bg-destructive/5 p-3 text-sm text-destructive">
                            {latestRun.error}
                          </p>
                        )}
                        {latestRun.results?.map((result) => (
                          <div
                            key={`${latestRun.id}-${result.index}`}
                            className="flex items-start gap-3 rounded-lg border border-border px-3 py-2"
                          >
                            <span className="mt-0.5">
                              {stepStatusIcon(result.status)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm text-foreground">
                                <span className="mr-2 text-muted-foreground">
                                  {result.index}.
                                </span>
                                {result.description}
                              </p>
                              {result.error && (
                                <p className="mt-1 text-xs text-destructive">
                                  {result.error}
                                </p>
                              )}
                            </div>
                            <span className="text-xs capitalize text-muted-foreground">
                              {result.status}
                            </span>
                          </div>
                        ))}
                        {latestRun.status === "running" && (
                          <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
                            <Clock3 className="h-4 w-4" /> Run is in progress.
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                        No runs yet. Run the generated plan to validate the test
                        case.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No script generated yet. Use Generate script to create one
                    with your configured AI provider.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
