"use client";

/**
 * Module browser page — category tabs + searchable card list.
 *
 * Fetches modules from GET /api/modules with category filter.
 * Each module card links to the editor page.
 */

import { useState } from "react";
import Link from "next/link";
import { FileText, Search, RefreshCw, Users, GitBranch, ShieldCheck, BookOpen, MessageSquare, Plug, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import type { Module } from "@/types/domain";

/** Category tab definitions with icons. */
const CATEGORIES = [
  { id: "",            label: "All",          icon: FolderOpen },
  { id: "persona",     label: "Personas",     icon: Users },
  { id: "workflow",    label: "Workflows",    icon: GitBranch },
  { id: "rule",        label: "Rules",        icon: ShieldCheck },
  { id: "context",     label: "Context",      icon: BookOpen },
  { id: "response",    label: "Response",     icon: MessageSquare },
  { id: "integration", label: "Integration",  icon: Plug },
  { id: "scenario",    label: "Scenarios",    icon: FileText },
] as const;

interface ModulesResponse {
  data: Module[];
  total: number;
  hasMore: boolean;
}

export default function ModulesPage() {
  const [activeCategory, setActiveCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const queryParams = new URLSearchParams();
  if (activeCategory) queryParams.set("category", activeCategory);
  if (searchQuery) queryParams.set("search", searchQuery);
  queryParams.set("limit", "200");

  const { data, error, isLoading, refetch } = useApi<ModulesResponse>(
    `modules?${queryParams.toString()}`,
    [activeCategory, searchQuery]
  );

  const modules = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Modules</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse and edit personas, workflows, rules, and other prompt modules.
          </p>
        </div>
        <button
          onClick={refetch}
          className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title="Refresh modules"
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search modules by name..."
          className="w-full rounded-lg border border-input bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
        />
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Results count */}
      <p className="text-xs text-muted-foreground">
        {isLoading ? "Loading..." : `${total} module${total !== 1 ? "s" : ""} found`}
      </p>

      {/* Error state */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load modules: {error}
        </div>
      )}

      {/* Module cards */}
      {!isLoading && modules.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {modules.map((mod) => (
            <Link
              key={mod.id}
              href={`/modules/${mod.category}/${mod.slug}`}
              className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
            >
              <div className="flex items-start justify-between">
                <h3 className="text-sm font-medium text-card-foreground group-hover:text-primary">
                  {mod.name}
                </h3>
                <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  v{mod.version}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {mod.category} / {mod.slug}
              </p>
              <p className="mt-2 line-clamp-2 text-xs text-muted-foreground/80">
                {mod.content.slice(0, 120)}...
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && modules.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card py-16">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <h3 className="mt-3 text-sm font-medium text-foreground">No modules found</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {searchQuery
              ? "Try a different search term."
              : "Run the seed script to import modules from qa-prompt-system."}
          </p>
        </div>
      )}
    </div>
  );
}
