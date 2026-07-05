import { useState } from 'react';
import type { WorksheetDraftValue } from '../types/worksheetDraft.types';

export function useWorksheetFieldValues() {
  const [fieldValues, setFieldValues] = useState<Record<string, WorksheetDraftValue>>({});

  const updateFieldValue = (fieldId: string, value: WorksheetDraftValue) => {
    setFieldValues((prev) => ({
      ...prev,
      [fieldId]: {
        ...prev[fieldId],
        ...value,
        fieldId,
        modified: true,
      },
    }));
  };

  const loadValues = (values: Record<string, WorksheetDraftValue>) => {
    setFieldValues(values ?? {});
  };

  const getModifiedValues = (): WorksheetDraftValue[] =>
    Object.values(fieldValues).filter((v) => v.modified);

  const clearModifiedFlags = () => {
    setFieldValues((prev) => {
      const copy = { ...prev };
      for (const key of Object.keys(copy)) {
        copy[key] = { ...copy[key], modified: false };
      }
      return copy;
    });
  };

  const isDirty = Object.values(fieldValues).some((v) => v.modified);
  const modifiedCount = Object.values(fieldValues).filter((v) => v.modified).length;

  return {
    fieldValues,
    updateFieldValue,
    loadValues,
    getModifiedValues,
    clearModifiedFlags,
    isDirty,
    modifiedCount,
  };
}
