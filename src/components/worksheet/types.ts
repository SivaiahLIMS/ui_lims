export type FieldType =
  | 'TEXT' | 'NUMBER' | 'DATE' | 'TIME' | 'DATETIME'
  | 'DROPDOWN' | 'CHECKBOX' | 'TEXTAREA'
  | 'INSTRUMENT_SELECTOR' | 'CHEMICAL_SELECTOR' | 'ATTACHMENT';

export interface ParsedVariable { symbol: string; name: string; unit: string; }
export interface ParsedFormula  { expression: string; resultSymbol: string; resultUnit: string; }
export interface ParsedLimit    { specMin?: string; specMax?: string; alertMin?: string; alertMax?: string; limitText?: string; }
export interface ParsedField    { fieldKey: string; fieldLabel: string; fieldType: FieldType; unit?: string; required?: boolean; }
export interface ParsedTest {
  testName: string; procedureText?: string;
  procedureBlocks?: any[];
  fields: ParsedField[]; variables: ParsedVariable[];
  formulas: ParsedFormula[]; limits: ParsedLimit[];
  requiresChemical?: boolean; requiresInstrument?: boolean; requiresAttachment?: boolean;
}
export interface ParsedSection  { sectionNo: string; sectionName: string; tests: ParsedTest[]; }

export const FIELD_TYPES: FieldType[] = [
  'TEXT', 'NUMBER', 'DATE', 'TIME', 'DATETIME', 'DROPDOWN', 'CHECKBOX', 'TEXTAREA',
  'INSTRUMENT_SELECTOR', 'CHEMICAL_SELECTOR', 'ATTACHMENT',
];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  TEXT: 'Text', NUMBER: 'Number', DATE: 'Date', TIME: 'Time', DATETIME: 'Date & Time',
  DROPDOWN: 'Dropdown', CHECKBOX: 'Checkbox', TEXTAREA: 'Text Area',
  INSTRUMENT_SELECTOR: 'Instrument', CHEMICAL_SELECTOR: 'Chemical', ATTACHMENT: 'Attachment',
};

export const FIELD_TYPE_COLORS: Partial<Record<FieldType, string>> = {
  NUMBER: '#1976d2', DATE: '#388e3c', DATETIME: '#388e3c', TIME: '#388e3c',
  INSTRUMENT_SELECTOR: '#7b1fa2', CHEMICAL_SELECTOR: '#e65100', ATTACHMENT: '#455a64',
  DROPDOWN: '#00838f', CHECKBOX: '#558b2f',
};

export function newTest(): ParsedTest {
  return {
    testName: 'New Test', procedureText: '', fields: [], variables: [],
    formulas: [], limits: [],
    requiresChemical: false, requiresInstrument: false, requiresAttachment: false,
  };
}

export function newSection(index: number): ParsedSection {
  return { sectionNo: String(index + 1), sectionName: 'New Section', tests: [newTest()] };
}
