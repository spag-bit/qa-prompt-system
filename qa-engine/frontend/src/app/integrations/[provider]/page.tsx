"use client";

/**
 * Integration provider detail page.
 *
 * Phase 1: Placeholder.
 * Phase 6: Full implementation with provider-specific dashboard.
 */

import { useParams } from "next/navigation";

export default function IntegrationProviderPage() {
  const params = useParams();
  const provider = params.provider as string;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground capitalize">
          {provider}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Provider dashboard and management.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
        <p className="text-sm text-muted-foreground">
          {provider} integration dashboard will be built in Phase 6.
        </p>
      </div>
    </div>
  );
}
