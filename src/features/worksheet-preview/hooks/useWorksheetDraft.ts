import { useEffect, useState } from 'react';
import { worksheetDraftApi } from '../api/worksheetDraftApi';
import { useWorksheetFieldValues } from './useWorksheetFieldValues';
import type { WorksheetDraftValue } from '../types/worksheetDraft.types';

// Combines draft load/save with field value state. Uses Spring Boot exclusively.

export function useWorksheetDraft(templateId: number | undefined) {
  const {
    fieldValues,
    updateFieldValue,
    loadValues,
    getModifiedValues,
    clearModifiedFlags,
    isDirty,
    modifiedCount,
  } = useWorksheetFieldValues();

  const [isLoadingDraft, setIsLoadingDraft] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // Load draft on mount / templateId change
  useEffect(() => {
    if (!templateId) return;

    setIsLoadingDraft(true);
    worksheetDraftApi
      .getDraft(templateId)
      .then((res) => {
        const values = (res as any)?.values ?? {};
        if (Object.keys(values).length > 0) {
          loadValues(values as Record<string, WorksheetDraftValue>);
        }
      })
      .catch(() => {
        // No saved draft yet — start with empty state
      })
      .finally(() => setIsLoadingDraft(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  // Save draft — only modified fields sent
  const saveDraft = async (): Promise<number> => {
    if (!templateId) return 0;

    const modified = getModifiedValues();
    if (modified.length === 0) return 0;

    setIsSavingDraft(true);
    try {
      const res = await worksheetDraftApi.saveDraft(templateId, { values: modified });
      const savedCount = (res as any)?.savedCount ?? modified.length;
      clearModifiedFlags();
      return savedCount;
    } finally {
      setIsSavingDraft(false);
    }
  };

  return {
    fieldValues,
    updateFieldValue,
    isLoadingDraft,
    isSavingDraft,
    saveDraft,
    isDirty,
    modifiedCount,
    getModifiedValues,
  };
}
