import api, { withBranch } from './client';
// import type { WorksheetFieldValue } from '../components/worksheet/worksheetDraftTypes';

// // ─── WORKSHEET DRAFT TYPES ────────────────────────────────────────────────────

// export interface SaveWorksheetDraftValueRequest {
//   fieldId: string;
//   fieldType?: string;
//   label?: string;
//   value?: string | number | boolean | null;
//   displayValue?: string | null;
//   unit?: string | null;
//   instrumentId?: number | null;
//   chemicalInventoryId?: number | null;
//   standardId?: number | null;
//   columnId?: number | null;
//   attachmentFileId?: number | null;
//   elnNote?: string | null;
// }

// export interface SaveWorksheetDraftRequest {
//   templateId: number;
//   values: SaveWorksheetDraftValueRequest[];
// }

// export interface WorksheetDraftResponse {
//   draftId: number;
//   templateId: number;
//   status: string;
//   savedCount?: number;
//   savedAt?: string;
//   values?: Record<string, WorksheetFieldValue>;
// }

// /** Convert internal WorksheetFieldValue to the backend request shape. */
// export function toSaveDraftValueRequest(v: WorksheetFieldValue): SaveWorksheetDraftValueRequest {
//   // Resolve the canonical primitive value from the appropriate typed field
//   const ft = (v.fieldType ?? '').toUpperCase();
//   let value: string | number | boolean | null | undefined;
//   if (ft === 'NUMBER' || ft === 'RESULT')       value = v.valueNumber ?? null;
//   else if (ft === 'DATE')                        value = v.valueDate ?? null;
//   else if (ft === 'TIME')                        value = v.valueTime ?? null;
//   else if (ft === 'DATETIME')                    value = v.valueDatetime ?? null;
//   else if (ft === 'CHECKBOX')                    value = v.valueBoolean ?? null;
//   else                                           value = v.valueText ?? null;

//   return {
//     fieldId:              v.fieldId,
//     fieldType:            v.fieldType,
//     label:                v.label ?? null,
//     value,
//     displayValue:         v.displayValue ?? null,
//     unit:                 v.unit ?? null,
//     instrumentId:         v.instrumentId ?? null,
//     chemicalInventoryId:  v.chemicalInventoryId ?? null,
//     elnNote:              v.elnNote ?? null,
//   };
// }

// ─── AUTH ───────────────────────────────────────────────────────────────────
export const authApi = {
  login: (data: { username: string; password: string; branchId?: number }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  refresh: (refreshToken: string) => api.post('/auth/refresh', { refreshToken }),
};

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
export const dashboardApi = {
  getSummary: (branchId: number) => api.get('/dashboard/summary', withBranch(branchId)),
  getWidgets: (branchId: number) => api.get('/dashboard/widgets', withBranch(branchId)),
};

// ─── WORKSHEETS ──────────────────────────────────────────────────────────────
export const worksheetsApi = {
  list: (branchId: number) => api.get('/worksheets', withBranch(branchId)),
  search: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/worksheets/search', { ...withBranch(branchId), params }),
  byStatus: (branchId: number, status: string) =>
    api.get('/worksheets/by-status', { ...withBranch(branchId), params: { status } }),
  archived: (branchId: number) => api.get('/worksheets/archived', withBranch(branchId)),
  assignedTo: (userId: number, branchId: number) =>
    api.get(`/worksheets/assigned-to/${userId}`, withBranch(branchId)),
  getById: (id: number, branchId: number) => api.get(`/worksheets/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/worksheets', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) =>
    api.put(`/worksheets/${id}`, data, withBranch(branchId)),
  submit: (id: number, branchId: number) =>
    api.post(`/worksheets/${id}/submit`, {}, withBranch(branchId)),
  approve: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/approve`, data, withBranch(branchId)),
  reject: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/reject`, data, withBranch(branchId)),
  startReview: (id: number, branchId: number) =>
    api.post(`/worksheets/${id}/start-review`, {}, withBranch(branchId)),
  close: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/close`, data, withBranch(branchId)),
  archive: (id: number, branchId: number) =>
    api.post(`/worksheets/${id}/archive`, {}, withBranch(branchId)),
  unarchive: (id: number, branchId: number) =>
    api.post(`/worksheets/${id}/unarchive`, {}, withBranch(branchId)),
  assign: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/assign`, data, withBranch(branchId)),
  getTemplate: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/template`, withBranch(branchId)),
  getReviewHistory: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/review-history`, withBranch(branchId)),
  getExecutionData: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/execution-data`, withBranch(branchId)),
  getExecutionView: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/execution-view`, withBranch(branchId)),
  getOriginalView: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/original-view`, withBranch(branchId)),
  saveFieldValue: (worksheetId: number, slotId: number, data: unknown, branchId: number) =>
    api.put(`/worksheets/${worksheetId}/fields/${slotId}`, data, withBranch(branchId)),
  replaceExecutionData: (id: number, data: unknown, branchId: number) =>
    api.put(`/worksheets/${id}/execution-data`, data, withBranch(branchId)),
  addExecutionData: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/execution-data`, data, withBranch(branchId)),
  calculate: (id: number, branchId: number) =>
    api.post(`/worksheets/${id}/calculate`, {}, withBranch(branchId)),
  getResults: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/results`, withBranch(branchId)),
  reviewTestCaseResult: (id: number, tcId: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/test-cases/${tcId}/review`, data, withBranch(branchId)),
  computeTestCaseResult: (id: number, tcId: number, branchId: number) =>
    api.post(`/worksheets/${id}/test-cases/${tcId}/compute`, {}, withBranch(branchId)),
  getValidationEvents: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/validation-events`, withBranch(branchId)),
  getFieldValidationRule: (id: number, slotId: number, branchId: number) =>
    api.get(`/worksheets/${id}/fields/${slotId}/validation-rule`, withBranch(branchId)),
  validateField: (id: number, slotId: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/fields/${slotId}/validate`, data, withBranch(branchId)),
  // Chemical usage
  getChemicalsUsed: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/chemicals-used`, withBranch(branchId)),
  lockChemical: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/chemical-lock`, data, withBranch(branchId)),
  consumeChemical: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/chemical-consume`, data, withBranch(branchId)),
  // Instrument usage
  getInstrumentsUsed: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/instruments-used`, withBranch(branchId)),
  logInstrumentUse: (id: number, data: unknown, branchId: number) =>
    api.post(`/worksheets/${id}/instrument-use`, data, withBranch(branchId)),
  // Attachments
  getAttachments: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/attachments`, withBranch(branchId)),
  uploadAttachment: (id: number, data: FormData, branchId: number) =>
    api.post(`/worksheets/${id}/attachments`, data, withBranch(branchId)),
  // Audit trail
  getAuditTrail: (id: number, branchId: number) =>
    api.get(`/worksheets/${id}/audit-trail`, withBranch(branchId)),
};

// ─── DOCUMENTS ───────────────────────────────────────────────────────────────
export const documentsApi = {
  list: () => api.get('/documents'),
  getById: (id: number) => api.get(`/documents/${id}`),
  create: (data: unknown) => api.post('/documents', data),
  update: (id: number, data: unknown) => api.put(`/documents/${id}`, data),
  getVersions: (id: number) => api.get(`/documents/${id}/versions`),
  getVersion: (id: number, v: number) => api.get(`/documents/${id}/versions/${v}`),
  uploadDocx: (id: number, file: File, branchId: number) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/documents/${id}/versions`, form, withBranch(branchId));
  },
  submitForReview: (id: number, v: number) =>
    api.post(`/documents/${id}/versions/${v}/submit-review`),
  approve: (id: number, v: number, data: unknown) =>
    api.post(`/documents/${id}/versions/${v}/approve`, data),
  reject: (id: number, v: number, data: unknown) =>
    api.post(`/documents/${id}/versions/${v}/reject`, data),
  publish: (id: number, v: number) => api.post(`/documents/${id}/versions/${v}/publish`),
  retire: (id: number, v: number) => api.post(`/documents/${id}/versions/${v}/retire`),
  getParsed: (id: number, v: number) => api.get(`/documents/${id}/versions/${v}/parsed`),
  getFields: (id: number, v: number) => api.get(`/documents/${id}/versions/${v}/fields`),
  underReview: () => api.get('/documents/lists/under-review'),
  approvedForTesting: () => api.get('/documents/lists/approved-for-testing'),
  assignedToMe: () => api.get('/documents/lists/assigned-to-me'),
  unassignedReviewQueue: () => api.get('/documents/lists/unassigned-review-queue'),
  // ── Document Field CRUD (GET /documents/{id}/fields) ──────────────────────
  // GET    /documents/{id}/fields                   → list all fields
  // POST   /documents/{id}/fields                   → create field
  // PUT    /documents/{id}/fields/{fieldId}         → update field
  // DELETE /documents/{id}/fields/{fieldId}/deactivate → audit-safe deactivate
  listFields: (documentId: number) =>
    api.get(`/documents/${documentId}/fields`),
  createField: (documentId: number, data: unknown) =>
    api.post(`/documents/${documentId}/fields`, data),
  updateField: (documentId: number, fieldId: string, data: unknown) =>
    api.put(`/documents/${documentId}/fields/${fieldId}`, data),
  deactivateField: (documentId: number, fieldId: string) =>
    api.patch(`/documents/${documentId}/fields/${fieldId}/deactivate`, {}),
};

// ─── DOCUMENT EXECUTIONS ─────────────────────────────────────────────────────
export const documentExecutionsApi = {
  create: (data: unknown) => api.post('/document-executions', data),
  getById: (id: number) => api.get(`/document-executions/${id}`),
  update: (id: number, data: unknown) => api.put(`/document-executions/${id}`, data),
  approve: (id: number, data: unknown) =>
    api.post(`/document-executions/${id}/approve`, data),
  reject: (id: number, data: unknown) =>
    api.post(`/document-executions/${id}/reject`, data),
  submit: (id: number) => api.post(`/document-executions/${id}/submit`),
  listAll: (branchId: number) => api.get('/document-executions', withBranch(branchId)),
  listPendingApproval: (branchId: number) =>
    api.get('/document-executions/pending-approval', withBranch(branchId)),
  listMyPending: () => api.get('/document-executions/my-pending'),
  listRejected: (branchId: number) =>
    api.get('/document-executions/rejected', withBranch(branchId)),
  getFieldValues: (id: number) => api.get(`/document-executions/${id}/field-values`),
  saveFieldValue: (id: number, fieldId: number, data: unknown) =>
    api.put(`/document-executions/${id}/field-values/${fieldId}`, data),
  getReviewHistory: (id: number) => api.get(`/document-executions/${id}/review-history`),
};

// ─── WORKSHEET TEMPLATES ──────────────────────────────────────────────────────
export const worksheetTemplatesApi = {
  list: (branchId?: number) =>
    branchId ? api.get('/worksheet-templates', withBranch(branchId)) : api.get('/worksheet-templates'),
  getById: (id: number) => api.get(`/worksheet-templates/${id}`),
  // Creation modes
  uploadDocx: (data: FormData, branchId?: number) =>
    branchId ? api.post('/worksheet-templates/upload', data, withBranch(branchId)) : api.post('/worksheet-templates/upload', data),
  paste: (data: unknown, branchId?: number) =>
    branchId ? api.post('/worksheet-templates/paste', data, withBranch(branchId)) : api.post('/worksheet-templates/paste', data),
  autoGenerate: (data: unknown, branchId?: number) =>
    branchId ? api.post('/worksheet-templates/generate', data, withBranch(branchId)) : api.post('/worksheet-templates/generate', data),
  create: (data: unknown) => api.post('/worksheet-templates', data),
  update: (id: number, data: unknown) => api.put(`/worksheet-templates/${id}`, data),
  // Parser preview — save only; preview data comes from getById
  saveParserPreview: (id: number, data: unknown, branchId?: number) =>
    api.put(`/worksheet-templates/${id}/parser-preview`, data, branchId ? withBranch(branchId) : {}),
  // Approval lifecycle — all use body-based endpoints (no ID in path)
  submitForApproval: (id: number) =>
    api.post(`/worksheet-templates/submit-for-review`, { templateId: id }),
  approve: (id: number, data: unknown) =>
    api.post(`/worksheet-templates/approve`, { templateId: id, ...(data as object) }),
  reject: (id: number, data: unknown) =>
    api.post(`/worksheet-templates/reject`, { templateId: id, ...(data as object) }),
  retire: (id: number, data?: unknown) =>
    api.post(`/worksheet-templates/${id}/retire`, data ?? {}),
  // Field rules
  getFieldRule: (templateId: number, fieldId: number) =>
    api.get(`/worksheet-templates/${templateId}/fields/${fieldId}/rule`),
  upsertFieldRule: (templateId: number, fieldId: number, data: unknown) =>
    api.put(`/worksheet-templates/${templateId}/fields/${fieldId}/rule`, data),
  deleteFieldRule: (templateId: number, fieldId: number) =>
    api.delete(`/worksheet-templates/${templateId}/fields/${fieldId}/rule`),
  listFieldRules: (templateId: number) =>
    api.get(`/worksheet-templates/${templateId}/field-rules`),
  // Draft values — save user-entered field values without modifying template JSON
  // saveDraftValues: (templateId: number, data: SaveWorksheetDraftRequest, branchId?: number) =>
  //   api.put(`/worksheet-templates/${templateId}/draft-values`, data, branchId ? withBranch(branchId) : {}),
  // getDraftValues: (templateId: number, branchId?: number) =>
  //   api.get(`/worksheet-templates/${templateId}/draft-values`, branchId ? withBranch(branchId) : {}),
};

// ─── CHEMICALS ───────────────────────────────────────────────────────────────
export const chemicalsApi = {
  // Master
  getMasters: (branchId?: number) =>
    branchId ? api.get('/chemicals/masters', withBranch(branchId)) : api.get('/chemicals/masters'),
  getMasterById: (id: number) => api.get(`/chemicals/masters/${id}`),
  createMaster: (data: unknown) => api.post('/chemicals/masters', data),
  updateMaster: (id: number, data: unknown) => api.put(`/chemicals/masters/${id}`, data),

  // Registrations (stock lots)
  getStock: (branchId: number) => api.get('/chemicals/stock', withBranch(branchId)),
  getRegistrations: (branchId: number, status?: string) =>
    api.get('/chemicals/registrations', { ...withBranch(branchId), params: { status } }),
  getRegistrationById: (id: number) => api.get(`/chemicals/registrations/${id}`),
  register: (data: unknown, branchId: number) =>
    api.post('/chemicals/registrations', data, withBranch(branchId)),
  updateRegistration: (id: number, data: unknown) =>
    api.put(`/chemicals/registrations/${id}`, data),

  // QA approval flow
  submitReview: (id: number) =>
    api.post(`/chemicals/registrations/${id}/submit-review`, {}),
  approveRegistration: (id: number, data: unknown) =>
    api.post(`/chemicals/registrations/${id}/approve`, data),
  rejectRegistration: (id: number, data: unknown) =>
    api.post(`/chemicals/registrations/${id}/reject`, data),
  getRegistrationReview: (id: number) =>
    api.get(`/chemicals/registrations/${id}/review`),

  // Documents (COA, SDS, Vendor Cert, etc.)
  getDocuments: (registrationId: number) =>
    api.get(`/chemicals/registrations/${registrationId}/documents`),
  uploadDocument: (registrationId: number, formData: FormData) =>
    api.post(`/chemicals/registrations/${registrationId}/documents`, formData),
  deleteDocument: (registrationId: number, documentId: number) =>
    api.delete(`/chemicals/registrations/${registrationId}/documents/${documentId}`),

  // Usage history
  getUsageHistory: (registrationId: number, branchId: number) =>
    api.get(`/chemicals/registrations/${registrationId}/usage-history`, withBranch(branchId)),

  // Issue / consume
  issue: (registrationId: number, data: unknown, branchId: number) =>
    api.post(`/chemicals/${registrationId}/issue`, data, withBranch(branchId)),

  // Disposal workflow
  requestDisposal: (registrationId: number, data: unknown) =>
    api.post(`/chemicals/${registrationId}/disposal-request`, data),
  getDisposals: (branchId: number, status?: string) =>
    api.get('/chemicals/disposals', { ...withBranch(branchId), params: { status } }),
  approveDisposal: (disposalId: number, data: unknown) =>
    api.post(`/chemicals/disposals/${disposalId}/approve`, data),
  rejectDisposal: (disposalId: number, data: unknown) =>
    api.post(`/chemicals/disposals/${disposalId}/reject`, data),
  completeDisposal: (disposalId: number, data: unknown) =>
    api.post(`/chemicals/disposals/${disposalId}/complete`, data),

  // Audit trail
  getAuditTrail: (registrationId: number) =>
    api.get(`/chemicals/registrations/${registrationId}/audit`),

  // Expiry / alerts
  expiryAlerts: (daysAhead = 30) =>
    api.get('/chemicals/expiry-alerts', { params: { daysAhead } }),
  expiryDashboard: (branchId: number) =>
    api.get('/chemicals/expiry-dashboard', withBranch(branchId)),
  search: (name: string, minVolume = 0) =>
    api.get('/chemicals/search', { params: { name, minVolume } }),
  availableStock: (branchId: number) =>
    api.get('/chemicals/lists/available-stock', withBranch(branchId)),
  getLabel: (registrationId: number) =>
    api.get(`/chemicals/registrations/${registrationId}/label`),
  batchLabels: (registrationIds: number[]) =>
    api.post('/chemicals/registrations/batch-labels', { registrationIds }),
  getQrCode: (registrationId: number) =>
    api.get(`/chemicals/registrations/${registrationId}/qr-code`),
  availableInBranch: (branchId: number) =>
    api.get('/chemicals/available-in-branch', withBranch(branchId)),
  expiringInBranch: (branchId: number, daysAhead = 30) =>
    api.get('/chemicals/expiring-in-branch', { ...withBranch(branchId), params: { daysAhead } }),
};

// ─── CHEMICAL REQUESTS ────────────────────────────────────────────────────────
export const chemicalRequestsApi = {
  list: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/chemical-requests', { ...withBranch(branchId), params }),
  getById: (id: number, branchId: number) =>
    api.get(`/chemical-requests/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/chemical-requests', data, withBranch(branchId)),
  approve: (id: number, data: unknown, branchId: number) =>
    api.post(`/chemical-requests/${id}/approve`, data, withBranch(branchId)),
  reject: (id: number, data: unknown, branchId: number) =>
    api.post(`/chemical-requests/${id}/reject`, data, withBranch(branchId)),
  cancel: (id: number, branchId: number) =>
    api.post(`/chemical-requests/${id}/cancel`, {}, withBranch(branchId)),
};

// ─── CHEMICAL DISTRIBUTIONS ──────────────────────────────────────────────────
export const chemicalDistributionsApi = {
  list: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/chemical-distributions', { ...withBranch(branchId), params }),
  getById: (id: number, branchId: number) =>
    api.get(`/chemical-distributions/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/chemical-distributions', data, withBranch(branchId)),
  markPlaced: (id: number, data: unknown, branchId: number) =>
    api.post(`/chemical-distributions/${id}/place`, data, withBranch(branchId)),
  markCollected: (id: number, data: unknown, branchId: number) =>
    api.post(`/chemical-distributions/${id}/collect`, data, withBranch(branchId)),
  getContainers: (id: number, branchId: number) =>
    api.get(`/chemical-distributions/${id}/containers`, withBranch(branchId)),
  availableContainers: (branchId: number, chemicalId: number) =>
    api.get('/chemical-distributions/available-containers', {
      ...withBranch(branchId), params: { chemicalId },
    }),
};

// ─── PICKUP LOCATIONS ────────────────────────────────────────────────────────
export const pickupLocationsApi = {
  list: (branchId: number) => api.get('/pickup-locations', withBranch(branchId)),
  getById: (id: number, branchId: number) =>
    api.get(`/pickup-locations/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/pickup-locations', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) =>
    api.put(`/pickup-locations/${id}`, data, withBranch(branchId)),
  delete: (id: number, branchId: number) =>
    api.delete(`/pickup-locations/${id}`, withBranch(branchId)),
};

// ─── CHEMICAL STOCK SUMMARY ──────────────────────────────────────────────────
export const chemicalStockApi = {
  branchSummary: (branchId: number) =>
    api.get('/chemicals/stock/branch-summary', withBranch(branchId)),
  containerLedger: (containerId: number, branchId: number) =>
    api.get(`/chemicals/containers/${containerId}/ledger`, withBranch(branchId)),
  inventoryLedger: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/chemicals/inventory-ledger', { ...withBranch(branchId), params }),
  unitConversions: () => api.get('/unit-conversions'),
  createUnitConversion: (data: unknown) => api.post('/unit-conversions', data),
  updateUnitConversion: (id: number, data: unknown) =>
    api.put(`/unit-conversions/${id}`, data),
  deleteUnitConversion: (id: number) => api.delete(`/unit-conversions/${id}`),
};

export const chemicalLocksApi = {
  createFefoLock: (data: unknown) => api.post('/chemical-locks/fefo', data),
  getActive: (branchId: number) => api.get('/chemical-locks/active', withBranch(branchId)),
  getByGroup: (lockGroupNo: string) => api.get(`/chemical-locks/group/${lockGroupNo}`),
  release: (lockGroupNo: string, data: unknown) =>
    api.post(`/chemical-locks/${lockGroupNo}/release`, data),
  consume: (lockGroupNo: string, data: unknown) =>
    api.post(`/chemical-locks/${lockGroupNo}/consume`, data),
};

// ─── CHEMICAL INVENTORY MOVEMENTS ────────────────────────────────────────────
export const inventoryMovementsApi = {
  list: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/chemical-inventory-movements', { ...withBranch(branchId), params }),
  getByContainer: (containerId: number) =>
    api.get(`/chemical-inventory-movements/container/${containerId}`),
  getByLock: (lockId: number) =>
    api.get(`/chemical-inventory-movements/lock/${lockId}`),
};

// ─── INSTRUMENT CATEGORIES ───────────────────────────────────────────────────
export const instrumentCategoriesApi = {
  list: (branchId?: number) =>
    api.get('/instrument-categories', branchId ? withBranch(branchId) : {}),
  listActive: (branchId?: number) =>
    api.get('/instrument-categories/active', branchId ? withBranch(branchId) : {}),
  getById: (id: number) => api.get(`/instrument-categories/${id}`),
  create: (data: unknown) => api.post('/instrument-categories', data),
  update: (id: number, data: unknown) => api.put(`/instrument-categories/${id}`, data),
  delete: (id: number) => api.delete(`/instrument-categories/${id}`),
};

// ─── INSTRUMENT TYPES ────────────────────────────────────────────────────────
export const instrumentTypesApi = {
  list: () => api.get('/instrument-types'),
  listActive: () => api.get('/instrument-types/active'),
  listByCategory: (categoryId: number) =>
    api.get('/instrument-types', { params: { categoryId } }),
  listActiveByCategory: (categoryId: number) =>
    api.get('/instrument-types/active', { params: { categoryId } }),
  getById: (id: number) => api.get(`/instrument-types/${id}`),
  create: (data: unknown) => api.post('/instrument-types', data),
  update: (id: number, data: unknown) => api.put(`/instrument-types/${id}`, data),
  delete: (id: number) => api.delete(`/instrument-types/${id}`),
};

// ─── INSTRUMENTS ─────────────────────────────────────────────────────────────
export const instrumentsApi = {
  list: (branchId: number) => api.get('/instruments', withBranch(branchId)),
  create: (data: unknown, branchId: number) => api.post('/instruments', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) => api.put(`/instruments/${id}`, data, withBranch(branchId)),
  getById: (id: string | number, branchId: number) => api.get(`/instruments/${id}`, withBranch(branchId)),
  listCategories: () => api.get('/instrument-categories/active'),
  active: (branchId: number) => api.get('/instruments/lists/active', withBranch(branchId)),
  overdueCalibration: (branchId: number) =>
    api.get('/instruments/lists/overdue-calibration', withBranch(branchId)),
  readyForCalibration: (branchId: number) =>
    api.get('/instruments/lists/ready-for-calibration', withBranch(branchId)),
  pendingCalibrationApproval: (branchId: number) =>
    api.get('/instruments/lists/pending-calibration-approval', withBranch(branchId)),
  createCalibration: (instrumentId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/calibrations`, data, withBranch(branchId)),
  createReservation: (instrumentId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/reservations`, data, withBranch(branchId)),
  logDowntime: (instrumentId: number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/downtime`, data),
  getReservations: (instrumentId: number, branchId: number) =>
    api.get(`/instruments/${instrumentId}/reservations`, withBranch(branchId)),
  getLimits: (instrumentId: number) =>
    api.get(`/instruments/${instrumentId}/limits`),
  createLimitSet: (instrumentId: number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/limits`, data),
  approveReservation: (instrumentId: number, reservationId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/reservations/${reservationId}/approve`, data, withBranch(branchId)),
  reviewCalibration: (instrumentId: number, calibrationId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/calibrations/${calibrationId}/review`, data, withBranch(branchId)),
  addCalibrationResult: (instrumentId: number, calibrationId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/calibrations/${calibrationId}/results`, data, withBranch(branchId)),
  approveCalibration: (instrumentId: number, calibrationId: number, data: unknown, branchId: number) =>
    api.post(`/instruments/${instrumentId}/calibrations/${calibrationId}/approve`, data, withBranch(branchId)),
  getCalibrationLifecycle: (instrumentId: number, calibrationId: number) =>
    api.get(`/instruments/${instrumentId}/calibrations/${calibrationId}/lifecycle`),
  listDueForDelivery: (daysAhead = 30) =>
    api.get('/instruments/due-for-delivery', { params: { daysAhead } }),
  // ── Instrument Lifecycle ──────────────────────────────────────────────────
  listPending: (branchId: number) =>
    api.get('/instruments/pending', withBranch(branchId)),
  listActiveInstruments: (branchId: number) =>
    api.get('/instruments/active', withBranch(branchId)),
  getLifecycle: (instrumentId: string | number) =>
    api.get(`/instruments/${instrumentId}/lifecycle`),
  // Registration
  submitRegistration: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/submit-registration`, data),
  approveRegistration: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/approve-registration`, data),
  rejectRegistration: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/reject-registration`, data),
  // Installation
  startInstallation: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/installation/start`, data),
  completeInstallation: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/installation/complete`, data),
  // Qualification (IQ → OQ → PQ)
  completeIQ: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/qualification/iq/complete`, data),
  completeOQ: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/qualification/oq/complete`, data),
  completePQ: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/qualification/pq/complete`, data),
  // Calibration
  completeCalibration: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/calibration/complete`, data),
  // Activation
  activateInstrument: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/activate`, data),
  // Operational (active instruments)
  logMaintenance: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/maintenance`, data),
  logBreakdown: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/breakdown`, data),
  retire: (instrumentId: string | number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/retire`, data),
  // Lifecycle documents
  getLifecycleDocuments: (instrumentId: string | number) =>
    api.get(`/instruments/${instrumentId}/lifecycle-documents`),
  uploadLifecycleDocument: (instrumentId: string | number, formData: FormData) =>
    api.post(`/instruments/${instrumentId}/lifecycle-documents`, formData),
  // Availability grid (reservation page)
  getAvailability: (params: { date: string; branchId: number }) =>
    api.get('/instruments/active/availability', { params }),
  // Reservation management
  cancelReservation: (instrumentId: number, reservationId: number) =>
    api.patch(`/instruments/${instrumentId}/reservations/${reservationId}/cancel`, {}),
  completeReservation: (instrumentId: number, reservationId: number) =>
    api.patch(`/instruments/${instrumentId}/reservations/${reservationId}/complete`, {}),
  // Usage tracking
  startUsage: (instrumentId: number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/usage/start`, data),
  endUsage: (instrumentId: number, data: unknown) =>
    api.post(`/instruments/${instrumentId}/usage/end`, data),
};

// ─── INSTRUMENT ONBOARDING ───────────────────────────────────────────────────
export const instrumentOnboardingApi = {
  // Templates
  createTemplate: (data: unknown) => api.post('/instrument-onboarding/templates', data),
  listTemplates: (approvedOnly = false) =>
    api.get('/instrument-onboarding/templates', { params: { approvedOnly } }),
  getTemplate: (templateId: string) =>
    api.get(`/instrument-onboarding/templates/${templateId}`),
  listTemplatesByType: (instrumentTypeId: string) =>
    api.get(`/instrument-onboarding/templates/by-instrument-type/${instrumentTypeId}`),
  approveTemplate: (templateId: string) =>
    api.post(`/instrument-onboarding/templates/${templateId}/approve`, {}),
  cloneTemplate: (templateId: string, newVersion: string) =>
    api.post(`/instrument-onboarding/templates/${templateId}/clone`, null, { params: { newVersion } }),
  deactivateTemplate: (templateId: string) =>
    api.delete(`/instrument-onboarding/templates/${templateId}`),
  // Template sections & test cases
  addSection: (templateId: string, data: unknown) =>
    api.post(`/instrument-onboarding/templates/${templateId}/sections`, data),
  addTestCase: (sectionId: number, data: unknown) =>
    api.post(`/instrument-onboarding/templates/sections/${sectionId}/test-cases`, data),
  updateTestCase: (testCaseId: number, data: unknown) =>
    api.put(`/instrument-onboarding/templates/test-cases/${testCaseId}`, data),
  deleteTestCase: (testCaseId: number) =>
    api.delete(`/instrument-onboarding/templates/test-cases/${testCaseId}`),
  // Protocol generation
  generate: (instrumentId: string, data: unknown, branchId?: number) =>
    api.post(`/instrument-onboarding/instruments/${instrumentId}/generate`, data,
      branchId ? { headers: { 'X-Branch-Id': String(branchId) } } : {}),
  listByInstrument: (instrumentId: string) =>
    api.get(`/instrument-onboarding/instruments/${instrumentId}`),
  getOnboarding: (onboardingId: number) =>
    api.get(`/instrument-onboarding/${onboardingId}`),
  listByTenant: (status?: string) =>
    api.get('/instrument-onboarding', { params: { status } }),
  // Initiate protocol
  initiate: (onboardingId: number) =>
    api.post(`/instrument-onboarding/${onboardingId}/initiate`, {}),
  // Test results
  recordResults: (onboardingId: number, sectionId: number, data: unknown) =>
    api.post(`/instrument-onboarding/${onboardingId}/sections/${sectionId}/results`, data),
  // Attachment upload for a test result
  uploadAttachment: (onboardingId: number, sectionId: number, formData: FormData) =>
    api.post(`/instrument-onboarding/${onboardingId}/sections/${sectionId}/attachments`, formData),
  // Resources (chemicals, standards, columns, accessories, software, network, documents)
  listResources: (onboardingId: number, sectionType?: string) =>
    api.get(`/instrument-onboarding/${onboardingId}/resources`, { params: { sectionType } }),
  addResource: (onboardingId: number, data: unknown) =>
    api.post(`/instrument-onboarding/${onboardingId}/resources`, data),
  updateResource: (resourceId: number, data: unknown) =>
    api.put(`/instrument-onboarding/resources/${resourceId}`, data),
  deleteResource: (resourceId: number) =>
    api.delete(`/instrument-onboarding/resources/${resourceId}`),
  // Allowed actions (drives button visibility — backend is source of truth)
  getAllowedActions: (onboardingId: number) =>
    api.get(`/instrument-onboarding/${onboardingId}/allowed-actions`),
  // Audit trail
  getAuditTrail: (onboardingId: number) =>
    api.get(`/instrument-onboarding/${onboardingId}/audit`),
  // Section lifecycle — uses UPPERCASE enum (INSTALLATION, IQ, OQ, PQ, INITIAL_CALIBRATION, RELEASE)
  submitSectionReview: (onboardingId: number, sectionType: string) =>
    api.post(`/instrument-onboarding/${onboardingId}/sections/${sectionType}/submit-review`, {}),
  approveSection: (onboardingId: number, sectionType: string, data: unknown) =>
    api.post(`/instrument-onboarding/${onboardingId}/sections/${sectionType}/approve`, data),
  rejectSection: (onboardingId: number, sectionType: string, data: unknown) =>
    api.post(`/instrument-onboarding/${onboardingId}/sections/${sectionType}/reject`, data),
  // Final
  complete: (onboardingId: number) =>
    api.post(`/instrument-onboarding/${onboardingId}/complete`, {}),
  cancel: (onboardingId: number, reason?: string) =>
    api.post(`/instrument-onboarding/${onboardingId}/cancel`, null, { params: { reason } }),
};

// ─── CALIBRATIONS ────────────────────────────────────────────────────────────
export const calibrationsApi = {
  list: (branchId: number, status?: string) =>
    api.get('/calibrations', { ...withBranch(branchId), params: { status } }),
  getById: (id: number) => api.get(`/calibrations/${id}`),
  create: (data: unknown, branchId: number) =>
    api.post('/calibrations', data, withBranch(branchId)),
  complete: (id: number, data: unknown, branchId: number) =>
    api.post(`/calibrations/${id}/complete`, data, withBranch(branchId)),
};

// ─── SAMPLES ─────────────────────────────────────────────────────────────────
export const samplesApi = {
  list: (branchId: number) => api.get('/samples', withBranch(branchId)),
  getById: (id: number, branchId: number) => api.get(`/samples/${id}`, withBranch(branchId)),
  register: (data: unknown, branchId: number) => api.post('/samples', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) =>
    api.put(`/samples/${id}`, data, withBranch(branchId)),
  cancel: (id: number, branchId: number) =>
    api.post(`/samples/${id}/cancel`, {}, withBranch(branchId)),
  generateWorksheet: (id: number, branchId: number) =>
    api.post(`/samples/${id}/generate-worksheet`, undefined, {
      headers: { 'X-Branch-Id': String(branchId), 'Content-Type': undefined },
    }),
  listWorksheets: (id: number, branchId: number) =>
    api.get(`/samples/${id}/worksheet`, withBranch(branchId)),
  getAuditTrail: (id: number, branchId: number) =>
    api.get(`/samples/${id}/audit`, withBranch(branchId)),
  assignTest: (sampleId: number, data: unknown) =>
    api.post(`/samples/${sampleId}/tests`, data),
  enterResult: (sampleTestId: number, data: unknown) =>
    api.post(`/samples/tests/${sampleTestId}/results`, data),
  reviewResult: (resultId: number) => api.post(`/samples/results/${resultId}/review`),
  generateCoa: (sampleId: number, branchId: number) =>
    api.post(`/samples/${sampleId}/coa/generate`, {}, withBranch(branchId)),
  approveCoa: (coaId: number) => api.post(`/samples/coa/${coaId}/approve`),
};

// ─── CATEGORIES ──────────────────────────────────────────────────────────────
export const categoriesApi = {
  list: () => api.get('/categories'),
  create: (data: unknown) => api.post('/categories', data),
  update: (id: number, data: unknown) => api.put(`/categories/${id}`, data),
};

// ─── GRADES ──────────────────────────────────────────────────────────────────
export const gradesApi = {
  list: () => api.get('/grades'),
  create: (data: unknown) => api.post('/grades', data),
  update: (id: number, data: unknown) => api.put(`/grades/${id}`, data),
};

// ─── QA/QC ───────────────────────────────────────────────────────────────────
export const qaApi = {
  getDeviations: (branchId: number) => api.get('/qa/deviations', withBranch(branchId)),
  createDeviation: (data: unknown) => api.post('/qa/deviations', data),
  closeDeviation: (id: number, data: unknown) => api.post(`/qa/deviations/${id}/close`, data),
  getOos: (branchId: number) => api.get('/qa/oos', withBranch(branchId)),
  createOos: (data: unknown) => api.post('/qa/oos', data),
  getCapa: () => api.get('/qa/capa'),
  createCapa: (data: unknown) => api.post('/qa/capa', data),
  closeCapa: (id: number, data: unknown) => api.post(`/qa/capa/${id}/close`, data),
};

// ─── STORAGE ─────────────────────────────────────────────────────────────────
export const storageApi = {
  getLocations: (branchId: number) => api.get('/storage/locations', withBranch(branchId)),
  createLocation: (data: unknown, branchId: number) =>
    api.post('/storage/locations', data, withBranch(branchId)),
  updateLocation: (id: number, data: unknown) =>
    api.put(`/storage/locations/${id}`, data),
  getViolations: (branchId: number, openOnly = false) =>
    api.get('/storage/violations', { ...withBranch(branchId), params: { openOnly } }),
  placeContainer: (containerId: number, data: unknown) =>
    api.post(`/storage/containers/${containerId}/place`, data),
  moveContainer: (containerId: number, data: unknown) =>
    api.post(`/storage/containers/${containerId}/move`, data),
  getContainerHistory: (containerId: number) =>
    api.get(`/storage/containers/${containerId}/history`),
  getLocation: (locationId: number) =>
    api.get(`/storage/locations/${locationId}`),
  createViolation: (data: unknown, branchId: number) =>
    api.post('/storage/violations', data, withBranch(branchId)),
  resolveViolation: (violationId: number, data: unknown) =>
    api.post(`/storage/violations/${violationId}/resolve`, data),
};

// ─── CONTAINERS ──────────────────────────────────────────────────────────────
export const containersApi = {
  list: (branchId: number, status?: string) =>
    api.get('/containers', { ...withBranch(branchId), params: { status } }),
  create: (data: unknown, branchId: number) =>
    api.post('/containers', data, withBranch(branchId)),
  getById: (id: number) => api.get(`/containers/${id}`),
  update: (id: number, data: unknown) => api.put(`/containers/${id}`, data),
  lookupBarcode: (barcodeValue: string) =>
    api.get(`/containers/barcode/${encodeURIComponent(barcodeValue)}`),
  getByBarcode: (barcode: string, branchId: number) =>
    api.get(`/containers/barcode/${encodeURIComponent(barcode)}`, withBranch(branchId)),
  getMovements: (id: number) => api.get(`/containers/${id}/movements`),
  getLocks: (id: number) => api.get(`/containers/${id}/locks`),
  transfer: (id: number, data: unknown) => api.post(`/containers/${id}/move`, data),
  approve: (id: number, data: unknown) => api.post(`/containers/${id}/approve`, data),
  reject: (id: number, data: unknown) => api.post(`/containers/${id}/reject`, data),
  block: (id: number, data: unknown) => api.post(`/containers/${id}/block`, data),
  dispose: (id: number, data: unknown) => api.post(`/containers/${id}/dispose`, data),
  reserve: (data: unknown, branchId: number) =>
    api.post('/containers/reservations', data, withBranch(branchId)),
  getReservations: (branchId: number, status?: string) =>
    api.get('/containers/reservations', { ...withBranch(branchId), params: { status } }),
  cancelReservation: (reservationId: number) =>
    api.post(`/containers/reservations/${reservationId}/cancel`, {}),
  fefoSelect: (chemicalId: number, branchId: number) =>
    api.get('/containers/reservations/fefo-select', {
      ...withBranch(branchId),
      params: { chemicalId },
    }),
  convertReservation: (reservationId: number, data: unknown, branchId: number) =>
    api.post(`/containers/reservations/${reservationId}/convert`, data, withBranch(branchId)),
};

// ─── EMPLOYEES ───────────────────────────────────────────────────────────────
export const employeesApi = {
  list: (branchId: number) => api.get('/employees', withBranch(branchId)),
  listActive: (branchId: number) => api.get('/employees/active', withBranch(branchId)),
  getById: (id: number, branchId: number) => api.get(`/employees/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/employees', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) =>
    api.put(`/employees/${id}`, data, withBranch(branchId)),
  deactivate: (id: number, branchId: number) =>
    api.post(`/employees/${id}/deactivate`, {}, withBranch(branchId)),
  activate: (id: number, branchId: number) =>
    api.post(`/employees/${id}/activate`, {}, withBranch(branchId)),
  getHierarchy: (id: number, branchId: number) =>
    api.get(`/employees/${id}/hierarchy`, withBranch(branchId)),
  getAudit: (id: number, branchId: number) =>
    api.get(`/employees/${id}/audit`, withBranch(branchId)),
  assignReviewer: (id: number, data: unknown, branchId: number) =>
    api.post(`/employees/${id}/assign-reviewer`, data, withBranch(branchId)),
  assignManager: (id: number, data: unknown, branchId: number) =>
    api.post(`/employees/${id}/assign-manager`, data, withBranch(branchId)),
  removeManager: (id: number, branchId: number) =>
    api.delete(`/employees/${id}/manager`, withBranch(branchId)),
  getDirectReports: (id: number, branchId: number) =>
    api.get(`/employees/${id}/direct-reports`, withBranch(branchId)),
  getEligibleForAssignment: (branchId: number) =>
    api.get('/employees/eligible-for-assignment', withBranch(branchId)),
};

// ─── TRAINING ────────────────────────────────────────────────────────────────
export const trainingApi = {
  getMaterials: (branchId: number) => api.get('/training/material', withBranch(branchId)),
  createMaterial: (data: unknown, branchId: number) =>
    api.post('/training/material', data, withBranch(branchId)),
  getMaterial: (id: number) => api.get(`/training/material/${id}`),
  assign: (data: unknown, branchId: number) =>
    api.post('/training/assign', data, withBranch(branchId)),
  getUserTraining: (userId: number) => api.get(`/training/user/${userId}`),
  complete: (id: number, data: unknown) =>
    api.post(`/training/records/${id}/complete`, data),
  approve: (id: number, data: unknown) =>
    api.post(`/training/records/${id}/approve`, data),
  updateMaterial: (id: number, data: unknown, branchId: number) =>
    api.put(`/training/material/${id}`, data, withBranch(branchId)),
};

// ─── PRODUCTS ────────────────────────────────────────────────────────────────
export const productsApi = {
  list: (branchId: number, params?: Record<string, unknown>) =>
    api.get('/products', { ...withBranch(branchId), params }),
  getById: (id: number, branchId: number) => api.get(`/products/${id}`, withBranch(branchId)),
  create: (data: unknown, branchId: number) =>
    api.post('/products', data, withBranch(branchId)),
  update: (id: number, data: unknown, branchId: number) =>
    api.put(`/products/${id}`, data, withBranch(branchId)),
  submit: (id: number, branchId: number) =>
    api.post(`/products/${id}/submit`, {}, withBranch(branchId)),
  approve: (id: number, data: unknown, branchId: number) =>
    api.post(`/products/${id}/approve`, data, withBranch(branchId)),
  reject: (id: number, data: unknown, branchId: number) =>
    api.post(`/products/${id}/reject`, data, withBranch(branchId)),
  getSpec: (id: number, branchId: number) =>
    api.get(`/products/${id}/specification`, withBranch(branchId)),
  upsertSpec: (id: number, data: unknown, branchId: number) =>
    api.put(`/products/${id}/specification`, data, withBranch(branchId)),
  getComposition: (id: number, branchId: number) =>
    api.get(`/products/${id}/composition`, withBranch(branchId)),
  addIngredient: (id: number, data: unknown, branchId: number) =>
    api.post(`/products/${id}/composition`, data, withBranch(branchId)),
  getAttachments: (id: number, branchId: number) =>
    api.get(`/products/${id}/attachments`, withBranch(branchId)),
  addAttachment: (id: number, data: unknown, branchId: number) =>
    api.post(`/products/${id}/attachments`, data, withBranch(branchId)),
  removeIngredient: (productId: number, ingredientId: number, branchId: number) =>
    api.delete(`/products/${productId}/composition/${ingredientId}`, withBranch(branchId)),
  deleteAttachment: (productId: number, attachmentId: number, branchId: number) =>
    api.delete(`/products/${productId}/attachments/${attachmentId}`, withBranch(branchId)),
  getWorkflowHistory: (id: number, branchId: number) =>
    api.get(`/products/${id}/workflow-history`, withBranch(branchId)),
  getAuditTrail: (id: number, branchId: number) =>
    api.get(`/products/${id}/audit-trail`, withBranch(branchId)),

  // ── Specifications (versioned) ────────────────────────────────────────────
  listSpecifications: (productId: number, branchId: number) =>
    api.get(`/products/${productId}/specifications`, withBranch(branchId)),
  getCurrentSpecification: (productId: number, branchId: number) =>
    api.get(`/products/${productId}/specifications/current`, withBranch(branchId)),
  uploadSpecificationDocx: (productId: number, formData: FormData, branchId: number) =>
    api.post(`/products/${productId}/specifications/upload-docx`, formData, withBranch(branchId)),
  getSpecification: (productId: number, specId: number, branchId: number) =>
    api.get(`/products/${productId}/specifications/${specId}`, withBranch(branchId)),
  getSpecificationHtmlPreview: (productId: number, specId: number, branchId: number) =>
    api.get(`/products/${productId}/specifications/${specId}/html-preview`, withBranch(branchId)),
  updateSpecificationJson: (productId: number, specId: number, data: unknown, branchId: number) =>
    api.put(`/products/${productId}/specifications/${specId}/json`, data, withBranch(branchId)),
  submitSpecificationReview: (productId: number, specId: number, branchId: number) =>
    api.post(`/products/${productId}/specifications/${specId}/submit-review`, {}, withBranch(branchId)),
  approveSpecification: (productId: number, specId: number, data: unknown, branchId: number) =>
    api.post(`/products/${productId}/specifications/${specId}/approve`, data, withBranch(branchId)),
  retireSpecification: (productId: number, specId: number, branchId: number) =>
    api.post(`/products/${productId}/specifications/${specId}/retire`, {}, withBranch(branchId)),
  // Aliases kept for callers that haven't migrated yet
  getSpecificationParsed: (productId: number, specId: number, branchId: number) =>
    api.get(`/products/${productId}/specifications/${specId}`, withBranch(branchId)),
  saveSpecificationParsed: (productId: number, specId: number, data: unknown, branchId: number) =>
    api.put(`/products/${productId}/specifications/${specId}/json`, data, withBranch(branchId)),
  compareSpecifications: (productId: number, specIdA: number, specIdB: number, branchId: number) =>
    api.get(`/products/${productId}/specifications/compare`, {
      ...withBranch(branchId),
      params: { specIdA, specIdB },
    }),

  copySpecification: (productId: number, data: { sourceProductId: number; sourceSpecId: number }, branchId: number) =>
    api.post(`/products/${productId}/specifications/copy`, data, withBranch(branchId)),
  generateSpecificationByAI: (productId: number, data: { prompt: string }, branchId: number) =>
    api.post(`/products/${productId}/specifications/generate-ai`, data, withBranch(branchId)),

  // ── Methods (documents with type=METHOD linked to product) ───────────────
  listMethods: (productId: number, branchId: number) =>
    api.get(`/products/${productId}/methods`, withBranch(branchId)),
  uploadMethod: (productId: number, formData: FormData, branchId: number) =>
    api.post(`/products/${productId}/methods`, formData, withBranch(branchId)),
  getMethod: (productId: number, methodId: number, branchId: number) =>
    api.get(`/products/${productId}/methods/${methodId}`, withBranch(branchId)),
  retireMethod: (productId: number, methodId: number, branchId: number) =>
    api.post(`/products/${productId}/methods/${methodId}/retire`, {}, withBranch(branchId)),
  copyMethod: (productId: number, data: { sourceProductId: number; sourceMethodId: number }, branchId: number) =>
    api.post(`/products/${productId}/methods/copy`, data, withBranch(branchId)),
  generateMethodByAI: (productId: number, data: { prompt: string }, branchId: number) =>
    api.post(`/products/${productId}/methods/generate-ai`, data, withBranch(branchId)),

  // ── Worksheet Templates linked to product ────────────────────────────────
  listWorksheetTemplates: (productId: number, branchId: number) =>
    api.get(`/products/${productId}/worksheet-templates`, withBranch(branchId)),
  copyWorksheetTemplate: (productId: number, data: { sourceProductId: number; sourceTemplateId: number }, branchId: number) =>
    api.post(`/products/${productId}/worksheet-templates/copy`, data, withBranch(branchId)),
  generateWorksheetTemplateByAI: (productId: number, data: { prompt: string }, branchId: number) =>
    api.post(`/products/${productId}/worksheet-templates/generate-ai`, data, withBranch(branchId)),
  createWorksheetTemplateManual: (productId: number, data: { templateCode: string; templateName: string; testType: string; parameters: string }, branchId: number) =>
    api.post(`/products/${productId}/worksheet-templates`, data, withBranch(branchId)),

  // ── Documents linked to product ───────────────────────────────────────────
  listProductDocuments: (productId: number, branchId: number) =>
    api.get(`/products/${productId}/documents`, withBranch(branchId)),
  attachProductDocument: (productId: number, formData: FormData, branchId: number) =>
    api.post(`/products/${productId}/documents`, formData, withBranch(branchId)),
  detachProductDocument: (productId: number, documentId: number, branchId: number) =>
    api.delete(`/products/${productId}/documents/${documentId}`, withBranch(branchId)),
};

// ─── ORDER REQUESTS ──────────────────────────────────────────────────────────
export const orderRequestsApi = {
  list: (branchId: number, status?: string) =>
    api.get('/order-requests', { ...withBranch(branchId), params: { status } }),
  getById: (id: number) => api.get(`/order-requests/${id}`),
  create: (data: unknown, branchId: number) =>
    api.post('/order-requests', data, withBranch(branchId)),
  submit: (id: number) => api.post(`/order-requests/${id}/submit`),
  approve: (id: number, data: unknown) =>
    api.post(`/order-requests/${id}/approve`, data),
  reject: (id: number, data: unknown) =>
    api.post(`/order-requests/${id}/reject`, data),
  placeOrder: (id: number, data: unknown) =>
    api.post(`/order-requests/${id}/place-order`, data),
  receive: (id: number, data: unknown) =>
    api.post(`/order-requests/${id}/receive`, data),
  close: (id: number, data: unknown) =>
    api.post(`/order-requests/${id}/close`, data),
  dueForDelivery: (daysAhead = 30) =>
    api.get('/order-requests/due-for-delivery', { params: { daysAhead } }),
  getHistory: (id: number) => api.get(`/order-requests/${id}/history`),
};

// ─── UOMS ─────────────────────────────────────────────────────────────────────
export const uomsApi = {
  list: () => api.get('/uoms'),
};

// ─── STORAGE CONDITIONS ───────────────────────────────────────────────────────
export const storageConditionsApi = {
  listActive: () => api.get('/storage-conditions/active'),
};

// ─── MANUFACTURERS ────────────────────────────────────────────────────────────
export const manufacturersApi = {
  list:       ()                   => api.get('/manufacturers'),
  listActive: ()                   => api.get('/manufacturers/active'),
  getById:    (id: string | number) => api.get(`/manufacturers/${id}`),
  create:     (data: unknown)       => api.post('/manufacturers', data),
  update:     (id: string | number, data: unknown) => api.put(`/manufacturers/${id}`, data),
  activate:   (id: string | number) => api.patch(`/manufacturers/${id}/activate`),
  deactivate: (id: string | number) => api.patch(`/manufacturers/${id}/deactivate`),
};

// ─── SUPPLIERS ───────────────────────────────────────────────────────────────
export const suppliersApi = {
  list:       () => api.get('/suppliers'),
  listActive: () => api.get('/suppliers/active'),
  getById:    (id: string | number) => api.get(`/suppliers/${id}`),
  create:     (data: unknown) => api.post('/suppliers', data),
  update:     (id: string | number, data: unknown) => api.put(`/suppliers/${id}`, data),
  activate:   (id: string | number) => api.patch(`/suppliers/${id}/activate`),
  deactivate: (id: string | number) => api.patch(`/suppliers/${id}/deactivate`),
  getDocuments: (supplierId: number) =>
    api.get(`/suppliers/${supplierId}/documents`),
  uploadDocument: (supplierId: number, data: unknown) =>
    api.post(`/suppliers/${supplierId}/documents`, data),
  rateSupplier: (supplierId: number, data: unknown) =>
    api.post(`/suppliers/${supplierId}/rating`, data),
};

// ─── OMS ─────────────────────────────────────────────────────────────────────
export const omsApi = {
  getOrders: (branchId: number) => api.get('/oms/orders', withBranch(branchId)),
  createOrder: (data: unknown) => api.post('/oms/orders', data),
  approveOrder: (poId: number) => api.post(`/oms/orders/${poId}/approve`),
  getGrns: (branchId: number) => api.get('/oms/grn', withBranch(branchId)),
  createGrn: (data: unknown) => api.post('/oms/grn', data),
};

// ─── OOS/OOT ─────────────────────────────────────────────────────────────────
export const oosApi = {
  list: (branchId: number) => api.get('/oos', withBranch(branchId)),
  byWorksheet: (worksheetId: number) => api.get(`/oos/worksheet/${worksheetId}`),
  investigate: (testResultId: number, data: unknown, branchId: number) =>
    api.post(`/oos/${testResultId}/investigate`, data, withBranch(branchId)),
  approveTask: (taskId: number, data: unknown, branchId: number) =>
    api.post(`/oos/tasks/${taskId}/approve`, data, withBranch(branchId)),
};

// ─── ANALYTICS ───────────────────────────────────────────────────────────────
export const analyticsApi = {
  getPredictiveAlerts: (branchId: number, openOnly = false) =>
    api.get('/analytics/predictive-alerts', { ...withBranch(branchId), params: { openOnly } }),
  acknowledgeAlert: (id: number) =>
    api.post(`/analytics/predictive-alerts/${id}/acknowledge`),
  getTaskMetrics: (branchId: number) =>
    api.get('/analytics/tasks/metrics', withBranch(branchId)),
  getOosTrend: (id: number, branchId: number, from?: string, to?: string) =>
    api.get(`/analytics/products/${id}/oos-trend`, {
      ...withBranch(branchId),
      params: { from, to },
    }),
  getInstrumentUtilization: (id: number, from?: string, to?: string) =>
    api.get(`/analytics/instruments/${id}/utilization`, { params: { from, to } }),
};

// ─── AI ──────────────────────────────────────────────────────────────────────
export const aiApi = {
  getWorkload: (branchId: number) => api.get('/ai/workload', withBranch(branchId)),
  getOosRisk: (branchId: number) => api.get('/ai/oos-risk', withBranch(branchId)),
  getInventoryForecast: (branchId: number) =>
    api.get('/ai/inventory-forecast', withBranch(branchId)),
  getInstrumentTrend: (instrumentId: number) =>
    api.get('/ai/instrument-trend', { params: { instrumentId } }),
  autoInitiateForecast: (data: unknown) => api.post('/ai/orders/auto-initiate', data),
};

// ─── ELN ─────────────────────────────────────────────────────────────────────
export const elnApi = {
  list: (branchId: number, worksheetId?: number) =>
    api.get('/eln', { ...withBranch(branchId), params: { worksheetId } }),
  create: (data: unknown, branchId: number) =>
    api.post('/eln', data, withBranch(branchId)),
  getById: (id: number) => api.get(`/eln/${id}`),
  update: (id: number, data: unknown) => api.put(`/eln/${id}`, data),
  delete: (id: number) => api.delete(`/eln/${id}`),
};

// ─── NOTIFICATIONS ───────────────────────────────────────────────────────────
export const notificationsApi = {
  list: (userId?: number) => api.get('/notifications', { params: { userId } }),
  markRead: (id: number) => api.put(`/notifications/${id}/read`),
  getEmailLog: (branchId: number) => api.get('/notifications/emails', withBranch(branchId)),
  getSettings: () => api.get('/notifications/settings'),
};

// ─── USERS ───────────────────────────────────────────────────────────────────
export const usersApi = {
  getById: (id: number) => api.get(`/users/${id}`),
  list: () => api.get('/users'),
  create: (data: unknown) => api.post('/users', data),
  update: (id: number, data: unknown) => api.put(`/users/${id}`, data),
  assignRole: (userId: number, data: unknown) =>
    api.post(`/users/${userId}/roles`, data),
  removeRole: (userId: number, roleId: number) =>
    api.delete(`/users/${userId}/roles/${roleId}`),
  lockUser: (userId: number) => api.post(`/users/${userId}/lock`),
  unlockUser: (userId: number) => api.post(`/users/${userId}/unlock`),
  resetPassword: (userId: number, data: unknown) =>
    api.post(`/users/${userId}/reset-password`, data),
  getWorkload: (userId: number) => api.get(`/users/${userId}/workload`),
  getByTenant: (tenantId: number) => api.get(`/users/tenant/${tenantId}`),
  getFullReport: () => api.get('/users/reports/full'),
  getReportByRole: () => api.get('/users/reports/by-role'),
  getReportByRoleId: (roleId: number) => api.get(`/users/reports/by-role/${roleId}`),
  getReportByPermission: (permission: string) =>
    api.get('/users/reports/by-permission', { params: { permission } }),
  getUserSkills: (userId: number) => api.get(`/users/${userId}/skills`),
  addUserSkill: (userId: number, data: unknown) =>
    api.post(`/users/${userId}/skills`, data),
};

// ─── ROLES ───────────────────────────────────────────────────────────────────
export const rolesApi = {
  list: () => api.get('/roles'),
  getById: (id: number) => api.get(`/roles/${id}`),
  create: (data: { code: string; name: string; description: string }) =>
    api.post('/roles', data),
  update: (id: number, data: { name?: string; description?: string }) =>
    api.put(`/roles/${id}`, data),
  // PATCH /roles/{id}/deactivate  — sets active=false / status='INACTIVE', never deletes (audit trail)
  deactivate: (id: number) => api.patch(`/roles/${id}/deactivate`, {}),
  // GET  /roles/{id}/permissions  → returns list of permissions for a role
  getPermissions: (id: number) => api.get(`/roles/${id}/permissions`),
  // PUT  /roles/{id}/permissions  → replace the full permission set
  // Body: { permissionCodes: string[] },
  setPermissions: (id: number, permissionCodes: string[]) =>
    api.put(`/roles/${id}/permissions`, { permissionCodes }),
  // POST /roles/{id}/permissions  → add a single permission
  // Body: { permissionCode: string },
  addPermission: (id: number, permissionCode: string) =>
    api.post(`/roles/${id}/permissions`, { permissionCode }),
  // DELETE /roles/{id}/permissions/{permissionCode},
  removePermission: (id: number, permissionCode: string) =>
    api.delete(`/roles/${id}/permissions/${permissionCode}`),
};

// ─── PERMISSIONS ─────────────────────────────────────────────────────────────
export const permissionsApi = {
  // GET /permissions → returns all permissions (fixed catalog)
  // Expected response: [{ id, code, description, module }]
  list: () => api.get('/permissions'),
  getById: (id: number) => api.get(`/permissions/${id}`),
};

// ─── AUDIT ───────────────────────────────────────────────────────────────────
export const auditApi = {
  getAll: () => api.get('/audit'),
  getForEntity: (entityType: string, entityId: number) =>
    api.get(`/audit/${entityType}/${entityId}`),
};

// ─── TENANTS & BRANCHES ───────────────────────────────────────────────────────
export const tenantsApi = {
  list: () => api.get('/tenants'),
  create: (data: unknown) => api.post('/tenants', data),
  getBranches: (tenantId: number) => api.get(`/tenants/${tenantId}/branches`),
  createBranch: (tenantId: number, data: unknown) =>
    api.post(`/tenants/${tenantId}/branches`, data),
};

// ─── BARCODE ─────────────────────────────────────────────────────────────────
export const barcodeApi = {
  scanAny: (barcodeValue: string, branchId: number) =>
    api.post('/barcode/scan', { barcodeValue }, withBranch(branchId)),
  scanContainer: (barcodeValue: string) =>
    api.post('/barcode/scan/container', { barcodeValue }),
  scanInstrument: (barcodeValue: string) =>
    api.post('/barcode/scan/instrument', { barcodeValue }),
  scanLocation: (barcodeValue: string, branchId: number) =>
    api.post('/barcode/scan/location', { barcodeValue }, withBranch(branchId)),
};

// ─── TASKS ───────────────────────────────────────────────────────────────────
export const tasksApi = {
  list: (branchId: number, status?: string) =>
    api.get('/tasks', { ...withBranch(branchId), params: { status } }),
  getMy: () => api.get('/tasks/my'),
  getById: (id: number) => api.get(`/tasks/${id}`),
  create: (data: unknown, branchId: number) =>
    api.post('/tasks', data, withBranch(branchId)),
  start: (id: number, data: unknown) => api.post(`/tasks/${id}/start`, data),
  complete: (id: number, data: unknown) => api.post(`/tasks/${id}/complete`, data),
  accept: (id: number, data: unknown) => api.post(`/tasks/${id}/accept`, data),
  approve: (id: number, data: unknown) => api.post(`/tasks/${id}/approve`, data),
  reject: (id: number, data: unknown) => api.post(`/tasks/${id}/reject`, data),
  getHistory: (id: number) => api.get(`/tasks/${id}/history`),
};
