"use client";

/**
 * Connection form modal — create or edit an integration connection.
 *
 * Fields are driven by the provider metadata (lib/integrations.ts). The user
 * can test the connection before saving; on edit the token is left blank and
 * only re-sent when changed.
 */

import { useState } from "react";
import { X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api-client";
import { PROVIDERS, type ProviderId } from "@/lib/integrations";
import type { IntegrationConfig, TestConnectionResult } from "@/types/domain";

interface ConnectionFormProps {
  provider: ProviderId;
  existing?: IntegrationConfig;
  onClose: () => void;
  onSaved: () => void;
}

export function ConnectionForm({ provider, existing, onClose, onSaved }: ConnectionFormProps) {
  const meta = PROVIDERS[provider];
  const isEdit = Boolean(existing);

  const [name, setName] = useState(existing?.name ?? "");
  const [baseUrl, setBaseUrl] = useState(existing?.baseUrl ?? "");
  const [authToken, setAuthToken] = useState("");
  const [projectKey, setProjectKey] = useState(existing?.projectKey ?? "");
  const [extra, setExtra] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const field of meta.extraFields) {
      const value = existing?.extraConfig?.[field.key];
      initial[field.key] = typeof value === "string" ? value : "";
    }
    return initial;
  });

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildExtraConfig = (): Record<string, string> => {
    const cfg: Record<string, string> = {};
    for (const field of meta.extraFields) {
      const value = extra[field.key]?.trim();
      if (value) cfg[field.key] = value;
    }
    return cfg;
  };

  const handleTest = async () => {
    setError(null);
    setTestResult(null);
    if (!baseUrl.trim() || !authToken.trim()) {
      setError("Base URL and token are required to test the connection.");
      return;
    }
    setTesting(true);
    try {
      const res = await api
        .post("integrations/test-connection", {
          json: {
            provider,
            baseUrl: baseUrl.trim(),
            authToken: authToken.trim(),
            projectKey: projectKey.trim() || undefined,
            extraConfig: buildExtraConfig(),
          },
        })
        .json<{ data: TestConnectionResult }>();
      setTestResult(res.data);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof ApiRequestError ? err.message : "Connection test failed",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    if (!name.trim() || !baseUrl.trim()) {
      setError("Name and base URL are required.");
      return;
    }
    if (!isEdit && !authToken.trim()) {
      setError("A token is required for a new connection.");
      return;
    }
    setSaving(true);
    try {
      if (isEdit && existing) {
        const body: Record<string, unknown> = {
          name: name.trim(),
          baseUrl: baseUrl.trim(),
          projectKey: projectKey.trim() || null,
          extraConfig: buildExtraConfig(),
        };
        if (authToken.trim()) body.authToken = authToken.trim();
        await api.patch(`integrations/${existing.id}`, { json: body }).json();
      } else {
        await api
          .post("integrations", {
            json: {
              provider,
              name: name.trim(),
              baseUrl: baseUrl.trim(),
              authToken: authToken.trim(),
              projectKey: projectKey.trim() || undefined,
              extraConfig: buildExtraConfig(),
            },
          })
          .json();
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to save connection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-card-foreground">
            {isEdit ? "Edit" : "Connect"} {meta.name}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          <Field label="Connection name" required>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`${meta.name} production`}
              className={inputClass}
            />
          </Field>

          <Field label="Base URL" required>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={meta.baseUrlPlaceholder}
              className={inputClass}
            />
          </Field>

          <Field
            label={meta.tokenLabel}
            required={!isEdit}
            help={isEdit ? "Leave blank to keep the existing token." : meta.tokenHelp}
          >
            <input
              type="password"
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder={isEdit ? "••••••••" : "Paste token"}
              className={inputClass}
            />
          </Field>

          {meta.extraFields.map((field) => (
            <Field key={field.key} label={field.label} required={field.required} help={field.help}>
              <input
                type={field.type === "password" ? "password" : "text"}
                value={extra[field.key] ?? ""}
                onChange={(e) => setExtra((prev) => ({ ...prev, [field.key]: e.target.value }))}
                placeholder={field.placeholder}
                className={inputClass}
              />
            </Field>
          ))}

          {meta.projectKeyLabel && (
            <Field label={meta.projectKeyLabel} help="Optional default for actions.">
              <input
                value={projectKey}
                onChange={(e) => setProjectKey(e.target.value)}
                placeholder={meta.projectKeyPlaceholder}
                className={inputClass}
              />
            </Field>
          )}

          {/* Test result */}
          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                testResult.ok
                  ? "border-success/30 bg-success/5 text-success"
                  : "border-destructive/30 bg-destructive/5 text-destructive"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <button
            onClick={handleTest}
            disabled={testing}
            className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {testing && <Loader2 className="h-4 w-4 animate-spin" />}
            Test connection
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Save connection"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20";

function Field({
  label,
  required,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      {children}
      {help && <p className="mt-1 text-xs text-muted-foreground">{help}</p>}
    </div>
  );
}
