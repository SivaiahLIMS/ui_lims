import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Chip, Stack, Paper, alpha, useTheme,
  IconButton, Alert, Tooltip, Skeleton, LinearProgress,
  Divider, Snackbar, CircularProgress,
} from '@mui/material';
import {
  ArrowBack, Save, CheckCircle, Warning, Article, Send,
  SmartToy, PictureAsPdf, DataObject,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { worksheetTemplatesApi, instrumentsApi, chemicalsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useWorksheetDraft } from '../../features/worksheet-preview/hooks/useWorksheetDraft';
import FieldEditDrawer from '../../features/worksheet-preview/components/FieldEditDrawer';
import WorksheetRenderer from '../../components/worksheet/WorksheetRenderer';
import type { FieldContext, WorksheetLookups } from '../../features/worksheet-preview/types/worksheetDraft.types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractArray(data: unknown): any[] {
  if (!data) return [];
  const d = data as any;
  const inner = d?.data ?? d;
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.content)) return inner.content;
  if (Array.isArray(inner?.items)) return inner.items;
  if (Array.isArray(inner?.results)) return inner.results;
  return [];
}

function parseRawJson(raw: unknown): unknown {
  if (typeof raw === 'string') { try { return JSON.parse(raw); } catch { return null; } }
  return raw ?? null;
}

function computeStats(tests: any[]) {
  let tables = 0, paragraphs = 0, fields = 0, warnings = 0;
  for (const test of tests) {
    const blocks: any[] = Array.isArray(test.blocks) ? test.blocks : [];
    for (const block of blocks) {
      if (block.blockType === 'TABLE') tables++;
      else if (block.blockType === 'PARAGRAPH') paragraphs++;
      const sentences: any[] = Array.isArray(block.sentences) ? block.sentences : [];
      const rows = block.table
        ? (Array.isArray(block.table) ? block.table : block.table?.rows ?? [])
        : [];
      const allParts = [
        ...sentences.flatMap((s: any) => s.parts ?? []),
        ...rows.flatMap((r: any) => (r.cells ?? []).flatMap((c: any) => c.parts ?? [])),
      ];
      for (const part of allParts) {
        if (part.type === 'FIELD') {
          fields++;
          if (part.field?.required && !part.field?.placeholderText) warnings++;
        }
      }
    }
  }
  return { tables, paragraphs, fields, warnings };
}

// ── Sub-components ────────────────────────────────────────────────────────────

function PaneLabel({ icon, title, subtitle, extra }: {
  icon: React.ReactNode; title: string; subtitle?: string; extra?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Box sx={{ px: 2.5, py: 1.25, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.grey[500], 0.03), flexShrink: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1} alignItems="center">
          {icon}
          <Box>
            <Typography variant="subtitle2" fontWeight={700} fontSize={13}>{title}</Typography>
            {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
          </Box>
        </Stack>
        {extra}
      </Stack>
    </Box>
  );
}

function DocHeaderCard({ header }: { header: Record<string, string> }) {
  const theme = useTheme();
  const rows = [
    ['Product', header.productName],
    ['Code', header.productCode],
    ['Spec ID', header.specificationId],
    ['Rev.', header.revisionNo],
    ['STP No.', header.stpNo],
  ].filter(([, v]) => v);
  if (rows.length === 0) return null;
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: alpha(theme.palette.primary.main, 0.02), borderRadius: 2 }}>
      <Stack direction="row" flexWrap="wrap" gap={2}>
        {rows.map(([label, value]) => (
          <Box key={label}>
            <Typography fontSize={10} color="text.secondary" fontWeight={600} textTransform="uppercase" letterSpacing={0.5}>{label}</Typography>
            <Typography fontSize={13} fontWeight={700}>{value}</Typography>
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

function StatsBadge({ label, value, color }: { label: string; value: number; color?: string }) {
  const theme = useTheme();
  const c = color ?? theme.palette.primary.main;
  return (
    <Box sx={{ textAlign: 'center', px: 1.5 }}>
      <Typography fontSize={18} fontWeight={800} lineHeight={1} sx={{ color: c }}>{value}</Typography>
      <Typography fontSize={10} color="text.secondary" fontWeight={500} textTransform="uppercase" letterSpacing={0.5}>{label}</Typography>
    </Box>
  );
}

function LoadingSkeleton() {
  return (
    <Box>
      <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />
      {[1, 2, 3].map((n) => (
        <Box key={n} sx={{ mb: 3 }}>
          <Skeleton variant="text" width={140} height={16} sx={{ mb: 1 }} />
          <Skeleton variant="rounded" height={48} sx={{ mb: 0.75 }} />
          <Skeleton variant="rounded" height={36} sx={{ mb: 0.75 }} />
          <Skeleton variant="rounded" height={36} />
        </Box>
      ))}
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function WorksheetParserPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const templateId = Number(id);

  // Draft state + save/load
  const {
    fieldValues,
    updateFieldValue,
    isLoadingDraft,
    isSavingDraft,
    saveDraft,
    isDirty,
    modifiedCount,
  } = useWorksheetDraft(templateId);

  // Drawer state
  const [selectedField, setSelectedField] = useState<any | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{ open: boolean; message: string; error?: boolean }>({ open: false, message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Field click handler — embeds context into field so drawer can read it
  const handleFieldClick = (field: any, context: FieldContext) => {
    setSelectedField({ ...field, context });
    setDrawerOpen(true);
  };

  // Drawer change handler — updates local field value state only (no backend call)
  const handleDrawerChange = (fieldId: string, value: any) => {
    updateFieldValue(fieldId, value);
  };

  // Save Draft — sends only modified fields to backend
  const handleSaveDraft = async () => {
    try {
      const savedCount = await saveDraft();
      setToast({ open: true, message: `Draft saved — ${savedCount} field${savedCount !== 1 ? 's' : ''} updated.` });
    } catch (err: any) {
      setToast({ open: true, message: `Save failed: ${err.message}`, error: true });
    }
  };

  // Submit for approval
  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await worksheetTemplatesApi.submitForApproval(templateId);
      navigate('/worksheets/templates');
    } catch (err: any) {
      setToast({ open: true, message: `Submit failed: ${err.message}`, error: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Template data ──────────────────────────────────────────────────────────
  const { data: templateData, isLoading } = useQuery({
    queryKey: ['worksheet-template', id],
    queryFn: () => worksheetTemplatesApi.getById(templateId),
    enabled: !!id,
    retry: false,
  });

  const template = (templateData as any)?.data ?? templateData;

  const parsedContent = (() => {
    const candidates = [template?.parsedJson, template?.parsedData, template?.templateJson];
    for (const c of candidates) {
      const obj = parseRawJson(c);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj as Record<string, any>;
    }
    return null;
  })();

  const tests: any[] | null = (() => {
    if (parsedContent?.tests && Array.isArray(parsedContent.tests) && parsedContent.tests.length > 0)
      return parsedContent.tests;
    if (template?.tests && Array.isArray(template.tests) && template.tests.length > 0)
      return template.tests;
    const raw = parseRawJson(template?.templateJson ?? template?.parsedJson ?? template?.parsedData);
    if (Array.isArray(raw) && raw.length > 0 && raw[0].blocks !== undefined) return raw;
    return null;
  })();

  const docHeader: Record<string, string> | null = parsedContent?.header ?? template?.header ?? null;
  const originalText: string = parsedContent?.originalText ?? template?.originalText ?? template?.sourceText ?? '';
  const rawStats = template?.statistics ?? parsedContent?.statistics ?? null;
  const computedStats = tests ? computeStats(tests) : null;
  const stats = rawStats ?? computedStats;

  // ── Lookups ────────────────────────────────────────────────────────────────
  const { data: instrData, isLoading: instrLoading } = useQuery({
    queryKey: ['instruments-active', currentBranchId],
    queryFn: () => instrumentsApi.active(currentBranchId),
    staleTime: 120_000, retry: 1,
  });
  const { data: chemData, isLoading: chemLoading } = useQuery({
    queryKey: ['chemicals-available', currentBranchId],
    queryFn: () => chemicalsApi.availableStock(currentBranchId),
    staleTime: 120_000, retry: 1,
  });

  const lookups: WorksheetLookups = {
    instruments: extractArray(instrData).map((item: any) => ({
      id: item.instrumentId ?? item.id,
      label: item.instrumentName ?? item.name ?? `ID:${item.instrumentId ?? item.id}`,
      sub: item.instrumentCode ?? item.code,
    })),
    chemicals: extractArray(chemData).map((item: any) => ({
      id: item.registrationId ?? item.id,
      label: item.chemicalName ?? item.name ?? `ID:${item.registrationId ?? item.id}`,
      sub: item.lotNumber ?? item.batchNo,
    })),
    instrumentsLoading: instrLoading,
    chemicalsLoading: chemLoading,
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>

      {/* ── Top bar ─────────────────────────────────────────────────────────── */}
      <Box sx={{ px: 2.5, py: 1.25, borderBottom: `1px solid ${theme.palette.divider}`, flexShrink: 0, bgcolor: 'background.paper' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <IconButton size="small" onClick={() => navigate('/worksheets/templates')} sx={{ color: 'text.secondary' }}>
              <ArrowBack />
            </IconButton>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h6" fontWeight={700} fontSize={16}>Parser Preview</Typography>
                {template?.templateCode && (
                  <Chip label={template.templateCode} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 11 }} />
                )}
                {isDirty && (
                  <Chip label={`${modifiedCount} unsaved`} size="small" color="warning" sx={{ fontSize: 10 }} />
                )}
                {(isLoadingDraft) && <CircularProgress size={14} sx={{ ml: 0.5 }} />}
              </Stack>
              <Typography variant="body2" color="text.secondary" fontSize={12}>
                {template?.templateName ?? 'Loading\u2026'}
              </Typography>
            </Box>
          </Stack>

          {stats && (
            <Stack direction="row" divider={<Divider orientation="vertical" flexItem />} sx={{ mx: 2 }}>
              <StatsBadge label="Tests" value={tests?.length ?? 0} color={theme.palette.primary.main} />
              <StatsBadge label="Tables" value={stats.tables ?? stats.tableCount ?? 0} color={theme.palette.info.main} />
              <StatsBadge label="Fields" value={stats.fields ?? stats.fieldCount ?? 0} color={theme.palette.success.dark} />
              {(stats.warnings ?? stats.warningCount ?? 0) > 0 && (
                <StatsBadge label="Warnings" value={stats.warnings ?? stats.warningCount ?? 0} color={theme.palette.warning.main} />
              )}
            </Stack>
          )}

          <Stack direction="row" spacing={1} alignItems="center">
            <Button
              variant="outlined"
              size="small"
              startIcon={<SmartToy sx={{ fontSize: 15 }} />}
              onClick={() => navigate(`/worksheets/templates/${id}/ai-compare`)}
              sx={{ fontSize: 12 }}
            >
              AI Compare
            </Button>
            <Tooltip title="Preview PDF (coming soon)">
              <span>
                <Button variant="outlined" size="small" startIcon={<PictureAsPdf sx={{ fontSize: 15 }} />} disabled sx={{ fontSize: 12 }}>
                  Preview PDF
                </Button>
              </span>
            </Tooltip>
            <Button
              variant="outlined"
              size="small"
              startIcon={isSavingDraft ? <CircularProgress size={13} /> : <Save sx={{ fontSize: 15 }} />}
              disabled={!isDirty || isSavingDraft}
              onClick={handleSaveDraft}
              sx={{ fontSize: 12 }}
            >
              {isSavingDraft ? 'Saving…' : 'Save Draft'}
            </Button>
            <Tooltip title={!tests ? 'Template must be parsed before submitting' : ''}>
              <span>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={isSubmitting ? <CircularProgress size={13} color="inherit" /> : <Send sx={{ fontSize: 15 }} />}
                  disabled={isSubmitting || !tests}
                  onClick={handleSubmit}
                  sx={{ fontSize: 12 }}
                >
                  Submit for Approval
                </Button>
              </span>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* ── Split body ───────────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* LEFT — Read-only */}
        <Box sx={{ width: '50%', flexShrink: 0, borderRight: `1px solid ${theme.palette.divider}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <PaneLabel
            icon={<Article sx={{ color: 'text.secondary', fontSize: 17 }} />}
            title="Original Document"
            subtitle="Read-only — blanks show placeholder text"
          />
          <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
            {isLoading ? <LoadingSkeleton /> : (
              <>
                {docHeader && <DocHeaderCard header={docHeader} />}
                {tests ? (
                  <WorksheetRenderer mode="readonly" tests={tests} fieldValues={{}} />
                ) : originalText ? (
                  <Paper variant="outlined" sx={{ p: 2.5, fontFamily: '"Georgia", serif', fontSize: 13, lineHeight: 1.9, whiteSpace: 'pre-wrap', color: 'text.primary', bgcolor: alpha(theme.palette.grey[50], 0.5) }}>
                    {originalText}
                  </Paper>
                ) : (
                  <Alert severity="info" icon={<Article />}>No original document text available.</Alert>
                )}
              </>
            )}
          </Box>
        </Box>

        {/* RIGHT — Interactive */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <PaneLabel
            icon={<DataObject sx={{ color: 'primary.main', fontSize: 17 }} />}
            title="Interactive Fields"
            subtitle="Click any field chip to enter values"
            extra={tests ? (
              <Chip
                label={`${tests.length} test${tests.length !== 1 ? 's' : ''}`}
                size="small"
                sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', fontWeight: 600, fontSize: 11 }}
              />
            ) : undefined}
          />
          <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
            {isLoading ? <LoadingSkeleton /> : !tests ? (
              <Box sx={{ textAlign: 'center', py: 8 }}>
                <Warning sx={{ fontSize: 40, color: 'text.disabled', mb: 1.5 }} />
                <Typography variant="h6" color="text.secondary" gutterBottom>No parsed structure found</Typography>
                <Typography variant="body2" color="text.disabled">
                  The document may still be processing, or the parser returned no test blocks.
                </Typography>
              </Box>
            ) : (
              <>
                {docHeader && <DocHeaderCard header={docHeader} />}
                <WorksheetRenderer
                  mode="interactive"
                  tests={tests}
                  fieldValues={fieldValues}
                  onFieldClick={handleFieldClick}
                />
              </>
            )}
          </Box>
        </Box>
      </Box>

      {/* ── Field Edit Drawer ────────────────────────────────────────────────── */}
      <FieldEditDrawer
        open={drawerOpen}
        templateId={templateId}
        field={selectedField}
        value={selectedField ? fieldValues[selectedField.fieldId] : undefined}
        lookups={lookups}
        onClose={() => setDrawerOpen(false)}
        onChange={handleDrawerChange}
      />

      {/* ── Toast ─────────────────────────────────────────────────────────────── */}
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Box sx={{
          px: 2.5, py: 1.25, borderRadius: 2,
          bgcolor: toast.error ? theme.palette.error.main : theme.palette.success.main,
          color: '#fff', display: 'flex', alignItems: 'center', gap: 1, fontSize: 13, fontWeight: 500,
          boxShadow: '0 4px 20px rgba(0,0,0,0.18)',
        }}>
          {!toast.error && <CheckCircle sx={{ fontSize: 18 }} />}
          {toast.message}
        </Box>
      </Snackbar>
    </Box>
  );
}
