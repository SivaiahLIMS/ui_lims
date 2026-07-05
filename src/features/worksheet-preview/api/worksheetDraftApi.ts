import client from '../../../api/client';
import type {
  SaveWorksheetDraftRequest,
  LoadWorksheetDraftResponse,
  FieldHistoryEntry,
} from '../types/worksheetDraft.types';

// The axios client already unwraps response.data via the response interceptor,
// so these functions return the payload directly — no `.data` accessor needed.

export const worksheetDraftApi = {
  // 1. Load template structure (tests, blocks, fields)
  getTemplate: (templateId: number) =>
    client.get(`/worksheet-templates/${templateId}`),

  // 2. Load saved draft values for a template
  getDraft: (templateId: number): Promise<LoadWorksheetDraftResponse> =>
    client.get(`/worksheet-templates/${templateId}/draft-values`),

  // 3. Save (upsert) draft values — only modified fields are sent
  saveDraft: (templateId: number, payload: SaveWorksheetDraftRequest) =>
    client.put(`/worksheet-templates/${templateId}/draft-values`, payload),

  // 4. Load change history for a specific field
  getFieldHistory: (templateId: number, fieldId: string): Promise<FieldHistoryEntry[]> =>
    client.get(`/worksheet-templates/${templateId}/fields/${fieldId}/history`),
};
