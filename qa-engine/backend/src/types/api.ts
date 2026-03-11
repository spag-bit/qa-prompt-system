/**
 * API request/response types — DTOs for route handlers.
 */

/** Standard error response shape (all routes). */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** Pagination query parameters. */
export interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

/** Create session request body. */
export interface CreateSessionBody {
  roleCode: string;
  workflowCode: string;
  title?: string;
}

/** Send chat message request body. */
export interface ChatBody {
  sessionId: string;
  messages: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}

/** Assemble prompt request body. */
export interface AssemblyBody {
  roleCode: string;
  workflowCode: string;
}

/** Assembly response shape. */
export interface AssemblyResponse {
  content: string;
  tokenEstimate: number;
  hash: string;
}

/** Create/update module request body. */
export interface CreateModuleBody {
  category: string;
  slug: string;
  name: string;
  content: string;
  filePath: string;
}

export interface UpdateModuleBody {
  content: string;
  changeSummary?: string;
}

/** Update setting request body. */
export interface UpdateSettingBody {
  key: string;
  value: string;
}

/** Create integration config request body. */
export interface CreateIntegrationBody {
  provider: string;
  name: string;
  baseUrl: string;
  authToken: string;
  projectKey?: string;
  extraConfig?: Record<string, unknown>;
}

/** Export request body. */
export interface ExportBody {
  artifactType: string;
  filters?: {
    roleCode?: string;
    workflowCode?: string;
    dateFrom?: string;
    dateTo?: string;
    priority?: string[];
  };
}
