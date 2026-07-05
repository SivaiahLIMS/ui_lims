import client, { withBranch } from './client';

// ── Types ─────────────────────────────────────────────────────────────────────

export type AiCompareStatus = 'PASS' | 'WARNING' | 'FAIL';
export type AiIssueSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR' | 'INFO';

export interface AiCompareIssue {
  issueId?: string;
  severity: AiIssueSeverity;
  issueType: string;
  location: string;
  message: string;
  suggestion?: string;
  originalText?: string;
  generatedJson?: string;
  expectedCorrection?: string;
  ignored?: boolean;
}

export interface AiCompareResult {
  compareId: number;
  templateId: number;
  score: number;
  status: AiCompareStatus;
  summary: string;
  issues: AiCompareIssue[];
  createdAt: string;
  createdByName?: string;
}

// ── API ───────────────────────────────────────────────────────────────────────

export const worksheetAiCompareApi = {
  // Trigger a new AI compare run
  run: (templateId: number, branchId?: number) =>
    client.post<AiCompareResult>(
      `/worksheet-templates/${templateId}/ai-compare`,
      {},
      branchId ? withBranch(branchId) : {},
    ),

  // Fetch the latest result without triggering a new run
  latest: (templateId: number, branchId?: number) =>
    client.get<AiCompareResult>(
      `/worksheet-templates/${templateId}/ai-compare/latest`,
      branchId ? withBranch(branchId) : {},
    ),
  history: (templateId: number, branchId?: number) =>
      client.get(`/worksheet-templates/${templateId}/ai-compare/history`, branchId ? withBranch(branchId) : {}),

  ignore: (templateId: number, compareId: number, issueId: string, branchId?: number) =>
      client.post(`/worksheet-templates/${templateId}/ai-compare/${compareId}/issues/${issueId}/ignore`, {}, branchId ? withBranch(branchId) : {}),

  unignore: (templateId: number, compareId: number, issueId: string, branchId?: number) =>
      client.post(`/worksheet-templates/${templateId}/ai-compare/${compareId}/issues/${issueId}/unignore`, {}, branchId ? withBranch(branchId) : {}),
};
