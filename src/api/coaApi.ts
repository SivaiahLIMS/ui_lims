import client, { withBranch } from './client';

// ── Types ─────────────────────────────────────────────────────────────────────

export type CoaStatus =
  | 'DRAFT'
  | 'QA_REVIEW_PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'RELEASED'
  | 'SUPERSEDED'
  | 'CANCELLED';

export interface CoaTestResult {
  id?: number;
  testName: string;
  methodNo?: string;
  specification?: string;
  resultValue?: string;
  resultUnit?: string;
  status?: 'PASS' | 'FAIL' | 'NA';
  sequenceNo?: number;
}

export interface CoaResponse {
  id: number;
  coaNo: string;
  worksheetId?: number;
  status: CoaStatus;
  version: number;

  productName?: string;
  batchNo?: string;
  sampleNo?: string;
  arNo?: string;

  mfgDate?: string;
  expDate?: string;
  analysisDate?: string;
  releaseDate?: string;

  results: CoaTestResult[];

  qrPayload?: string;
  pdfFileId?: number;

  generatedAt?: string;
  generatedByName?: string;

  reviewedAt?: string;
  reviewedByName?: string;
  reviewRemarks?: string;

  approvedAt?: string;
  approvedByName?: string;
  approvalRemarks?: string;

  rejectedAt?: string;
  rejectedByName?: string;
  rejectionReason?: string;
}

export interface CoaTemplate {
  id: number;
  templateCode: string;
  templateName: string;
  productType?: string;
  headerText?: string;
  footerText?: string;
  active: boolean;
  version: number;
}

// ── API ───────────────────────────────────────────────────────────────────────

export const coaApi = {
  list: (branchId?: number) =>
    client.get<CoaResponse[]>('/coa', branchId ? withBranch(branchId) : {}),

  get: (id: number, branchId?: number) =>
    client.get<CoaResponse>(`/coa/${id}`, branchId ? withBranch(branchId) : {}),

  generate: (worksheetId: number, coaTemplateId?: number, branchId?: number) =>
    client.post<CoaResponse>(
      '/coa/generate',
      { worksheetId, coaTemplateId },
      branchId ? withBranch(branchId) : {},
    ),

  submitReview: (id: number, remarks?: string, branchId?: number) =>
    client.post<CoaResponse>(
      `/coa/${id}/submit-review`,
      { remarks },
      branchId ? withBranch(branchId) : {},
    ),

  approve: (id: number, remarks?: string, branchId?: number) =>
    client.post<CoaResponse>(
      `/coa/${id}/approve`,
      { remarks },
      branchId ? withBranch(branchId) : {},
    ),

  reject: (id: number, reason: string, branchId?: number) =>
    client.post<CoaResponse>(
      `/coa/${id}/reject`,
      { reason },
      branchId ? withBranch(branchId) : {},
    ),

  release: (id: number, branchId?: number) =>
    client.post<CoaResponse>(
      `/coa/${id}/release`,
      {},
      branchId ? withBranch(branchId) : {},
    ),

  generatePdf: (id: number, branchId?: number) =>
    client.post<CoaResponse>(
      `/coa/${id}/generate-pdf`,
      {},
      branchId ? withBranch(branchId) : {},
    ),

  pdf: (id: number, branchId?: number) =>
    client.get<Blob>(
      `/coa/${id}/pdf`,
      branchId
        ? { ...withBranch(branchId), responseType: 'blob' }
        : { responseType: 'blob' },
    ),

  templates: (branchId?: number) =>
    client.get<CoaTemplate[]>('/coa/templates', branchId ? withBranch(branchId) : {}),

  createTemplate: (data: Partial<CoaTemplate>, branchId?: number) =>
    client.post<CoaTemplate>('/coa/templates', data, branchId ? withBranch(branchId) : {}),

  updateTemplate: (id: number, data: Partial<CoaTemplate>, branchId?: number) =>
    client.put<CoaTemplate>(`/coa/templates/${id}`, data, branchId ? withBranch(branchId) : {}),

  activateTemplate: (id: number, branchId?: number) =>
    client.post<CoaTemplate>(`/coa/templates/${id}/activate`, {}, branchId ? withBranch(branchId) : {}),

  deactivateTemplate: (id: number, branchId?: number) =>
    client.post<CoaTemplate>(`/coa/templates/${id}/deactivate`, {}, branchId ? withBranch(branchId) : {}),
};
