// Core value type stored per field

export interface WorksheetDraftValue {
  // Location context within the document tree
  testId?: string | null;
  blockId?: string | null;
  tableId?: string | null;
  rowId?: string | null;
  cellId?: string | null;

  // Field identity
  fieldId: string;
  fieldType: string;
  label: string;

  // Value — a single `any` that maps to the correct DB column server-side
  value?: any;
  displayValue?: string | null;
  unit?: string | null;

  // Entity references (resolved server-side)
  instrumentId?: number | null;
  chemicalInventoryId?: number | null;
  standardId?: number | null;
  columnId?: number | null;
  attachmentFileId?: number | null;

  elnNote?: string | null;
  modified?: boolean;
}

// Context passed from the document tree when a field chip is clicked
export interface FieldContext {
  testId?: string | null;
  blockId?: string | null;
  tableId?: string | null;
  rowId?: string | null;
  cellId?: string | null;
}

// Lookup items used by autocomplete controls in FieldEditDrawer
export interface LookupItem {
  id: any;
  label: string;
  sub?: string;
}

export interface WorksheetLookups {
  instruments: LookupItem[];
  chemicals: LookupItem[];
  instrumentsLoading?: boolean;
  chemicalsLoading?: boolean;
}

// API shapes

export interface SaveWorksheetDraftRequest {
  values: WorksheetDraftValue[];
}

export interface LoadWorksheetDraftResponse {
  draftId: number;
  templateId: number;
  status: string;
  values: Record<string, WorksheetDraftValue>;
}

export interface FieldHistoryEntry {
  value?: any;
  displayValue?: string | null;
  modifiedBy?: string | null;
  modifiedAt?: string | null;
  action?: string | null;
}
