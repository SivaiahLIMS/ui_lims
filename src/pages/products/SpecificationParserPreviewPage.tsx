import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Chip, Stack, Paper, alpha, useTheme,
  IconButton, CircularProgress, Alert, Divider, TextField,
  Select, MenuItem, FormControl, InputLabel, Tooltip,
  Accordion, AccordionSummary, AccordionDetails, Switch,
  FormControlLabel,
} from '@mui/material';
import {
  ArrowBack, Save, CheckCircle, Warning, Article, Send,
  ExpandMore, Edit, Add, Delete, Refresh, OpenInNew, Download,
  Code,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ParsedLimit {
  specMin?: string;
  specMax?: string;
  alertMin?: string;
  alertMax?: string;
  limitText?: string;
  unit?: string;
}

interface ParsedTest {
  testName: string;
  methodReference?: string;
  acceptanceCriteria?: string;
  limits: ParsedLimit;
  oosEnabled: boolean;
  ootEnabled: boolean;
}

interface ParsedSection {
  sectionNo: string;
  sectionName: string;
  tests: ParsedTest[];
}

// ─── Test Row Editor ──────────────────────────────────────────────────────────
function TestRow({ test, onChange, onDelete }: {
  test: ParsedTest;
  onChange: (t: ParsedTest) => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, mb: 1 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.5, py: 1, cursor: 'pointer' }}
        onClick={() => setExpanded((p) => !p)}>
        <ExpandMore sx={{ fontSize: 18, transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>{test.testName || 'Unnamed Test'}</Typography>
        {(test.limits?.limitText) && (
          <Chip label={test.limits.limitText} size="small" variant="outlined" sx={{ fontSize: 11, height: 20 }} />
        )}
        <Chip label={test.oosEnabled ? 'OOS On' : 'OOS Off'} size="small"
          color={test.oosEnabled ? 'success' : 'default'} sx={{ height: 20, fontSize: 11 }} />
        <IconButton size="small" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
          <Delete sx={{ fontSize: 15, color: 'error.main' }} />
        </IconButton>
      </Stack>

      {expanded && (
        <Box sx={{ px: 2, pb: 2, pt: 0.5 }}>
          <Divider sx={{ mb: 1.5 }} />
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField size="small" label="Test Name" value={test.testName} sx={{ flex: 2 }}
                onChange={(e) => onChange({ ...test, testName: e.target.value })} />
              <TextField size="small" label="Method Reference" value={test.methodReference ?? ''} sx={{ flex: 1.5 }}
                onChange={(e) => onChange({ ...test, methodReference: e.target.value })} />
            </Stack>
            <TextField size="small" label="Acceptance Criteria" fullWidth multiline minRows={2}
              value={test.acceptanceCriteria ?? ''}
              onChange={(e) => onChange({ ...test, acceptanceCriteria: e.target.value })}
              placeholder="e.g., 95.0% - 105.0%" />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField size="small" label="Spec Min" value={test.limits?.specMin ?? ''} sx={{ flex: 1 }}
                onChange={(e) => onChange({ ...test, limits: { ...test.limits, specMin: e.target.value } })} />
              <TextField size="small" label="Spec Max" value={test.limits?.specMax ?? ''} sx={{ flex: 1 }}
                onChange={(e) => onChange({ ...test, limits: { ...test.limits, specMax: e.target.value } })} />
              <TextField size="small" label="Alert Min" value={test.limits?.alertMin ?? ''} sx={{ flex: 1 }}
                onChange={(e) => onChange({ ...test, limits: { ...test.limits, alertMin: e.target.value } })} />
              <TextField size="small" label="Alert Max" value={test.limits?.alertMax ?? ''} sx={{ flex: 1 }}
                onChange={(e) => onChange({ ...test, limits: { ...test.limits, alertMax: e.target.value } })} />
              <TextField size="small" label="Unit" value={test.limits?.unit ?? ''} sx={{ flex: 0.8 }}
                onChange={(e) => onChange({ ...test, limits: { ...test.limits, unit: e.target.value } })} />
            </Stack>
            <Stack direction="row" spacing={3}>
              <FormControlLabel
                control={<Switch size="small" checked={test.oosEnabled}
                  onChange={(e) => onChange({ ...test, oosEnabled: e.target.checked })} />}
                label={<Typography variant="body2">OOS Enabled</Typography>}
              />
              <FormControlLabel
                control={<Switch size="small" checked={test.ootEnabled}
                  onChange={(e) => onChange({ ...test, ootEnabled: e.target.checked })} />}
                label={<Typography variant="body2">OOT Enabled</Typography>}
              />
            </Stack>
          </Stack>
        </Box>
      )}
    </Box>
  );
}

// ─── Blank test factory ───────────────────────────────────────────────────────
function blankTest(): ParsedTest {
  return { testName: '', methodReference: '', acceptanceCriteria: '', limits: {}, oosEnabled: true, ootEnabled: false };
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SpecificationParserPreviewPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { productId, specId } = useParams<{ productId: string; specId: string }>();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const parsedProductId = productId ? Number(productId) : NaN;
  const parsedSpecId = specId ? Number(specId) : NaN;
  const validIds = Number.isFinite(parsedProductId) && Number.isFinite(parsedSpecId);

  // ─── Fetch spec (contains specJson with sections) ──────────────────────────
  const {
    data: specData,
    isLoading: specLoading,
    refetch: refetchSpec,
    isFetching: specFetching,
  } = useQuery({
    queryKey: ['spec-meta', parsedProductId, parsedSpecId, currentBranchId],
    queryFn: () => productsApi.getSpecification(parsedProductId, parsedSpecId, currentBranchId),
    enabled: validIds,
    staleTime: 60_000,
    retry: false,
  });

  // ─── Fetch HTML preview of the uploaded document ───────────────────────────
  const {
    data: htmlData,
    isLoading: htmlLoading,
    refetch: refetchHtml,
    isFetching: htmlFetching,
  } = useQuery({
    queryKey: ['spec-html-preview', parsedProductId, parsedSpecId, currentBranchId],
    queryFn: () => productsApi.getSpecificationHtmlPreview(parsedProductId, parsedSpecId, currentBranchId),
    enabled: validIds,
    staleTime: 300_000,
    retry: false,
  });

  // Extract spec metadata and specJson
  const specRaw = (specData as any)?.data ?? specData;
  const specJson = specRaw?.specJson ?? {};
  const specNo: string = specJson?.specNo ?? specRaw?.specNo ?? specRaw?.specificationNo ?? `Spec ${parsedSpecId}`;
  const productName: string = specJson?.productName ?? specRaw?.productName ?? '';
  const productCode: string = specJson?.productCode ?? specRaw?.productCode ?? '';
  const version: string = specJson?.version ?? specRaw?.version ?? '1.0';

  // HTML string from preview endpoint
  const htmlString: string =
    (htmlData as any)?.data?.html ??
    (htmlData as any)?.html ??
    (typeof htmlData === 'string' ? htmlData : '');

  // ─── Sections state (initialized from specJson) ────────────────────────────
  const [sections, setSections] = useState<ParsedSection[]>([]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (specRaw && !initialized) {
      const sourceSections = specJson?.sections ?? specRaw?.sections;
      const normalized = Array.isArray(sourceSections)
        ? sourceSections.map((sec: any) => ({
            ...sec,
            tests: Array.isArray(sec.tests)
              ? sec.tests.map((t: any) => ({ ...t, limits: t.limits ?? {} }))
              : [],
          }))
        : [];
      setSections(normalized);
      setInitialized(true);
    }
  }, [specRaw, initialized]);

  const totalTests = sections.reduce((n, s) => n + s.tests.length, 0);

  // ─── Save: PUT /products/{id}/specifications/{specId}/json ─────────────────
  const saveMutation = useMutation({
    mutationFn: () =>
      productsApi.updateSpecificationJson(
        parsedProductId,
        parsedSpecId,
        {
          specJson: { productName, productCode, specNo, version, sections },
          changeReason: 'Manual specification update',
        },
        currentBranchId,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-specs', parsedProductId] });
      queryClient.invalidateQueries({ queryKey: ['spec-meta', parsedProductId, parsedSpecId] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      productsApi.submitSpecificationReview(parsedProductId, parsedSpecId, currentBranchId),
    onSuccess: () => navigate(`/products/${parsedProductId}?tab=specifications`),
  });

  const handleRefresh = () => {
    setInitialized(false);
    refetchSpec();
    refetchHtml();
  };

  const updateSection = (idx: number, patch: Partial<ParsedSection>) =>
    setSections((prev) => prev.map((s, i) => i === idx ? { ...s, ...patch } : s));

  const updateTest = (sIdx: number, tIdx: number, t: ParsedTest) =>
    setSections((prev) => prev.map((s, i) => i === sIdx
      ? { ...s, tests: s.tests.map((tt, j) => j === tIdx ? t : tt) }
      : s));

  const deleteTest = (sIdx: number, tIdx: number) =>
    setSections((prev) => prev.map((s, i) => i === sIdx
      ? { ...s, tests: s.tests.filter((_, j) => j !== tIdx) }
      : s));

  const addTest = (sIdx: number) =>
    setSections((prev) => prev.map((s, i) => i === sIdx
      ? { ...s, tests: [...s.tests, blankTest()] }
      : s));

  const addSection = () =>
    setSections((prev) => [...prev, {
      sectionNo: String(prev.length + 1),
      sectionName: 'New Section',
      tests: [],
    }]);

  const deleteSection = (sIdx: number) =>
    setSections((prev) => prev.filter((_, i) => i !== sIdx));

  if (!validIds) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Invalid specification route. Product ID or Specification ID is missing.
        </Alert>
        <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/products')}>
          Back to Products
        </Button>
      </Box>
    );
  }

  if (specLoading) return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <CircularProgress />
    </Box>
  );

  const isFetching = specFetching || htmlFetching;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate(`/products/${parsedProductId}?tab=specifications`)}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" fontWeight={700}>Specification Parser Review</Typography>
          <Typography variant="body2" color="text.secondary">
            Product {parsedProductId} &middot; {specNo} &middot; {totalTests} tests across {sections.length} sections
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Tooltip title="Refresh from server">
            <Button variant="text" size="small" startIcon={isFetching ? <CircularProgress size={14} /> : <Refresh />}
              disabled={isFetching}
              onClick={handleRefresh}>
              Refresh
            </Button>
          </Tooltip>
          <Button variant="outlined" startIcon={<Save />}
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}>
            {saveMutation.isPending ? 'Saving…' : 'Save Draft'}
          </Button>
          <Button variant="contained" startIcon={<Send />}
            disabled={submitMutation.isPending || totalTests === 0}
            onClick={() => submitMutation.mutate()}>
            {submitMutation.isPending ? 'Submitting…' : 'Submit for Approval'}
          </Button>
        </Stack>
      </Stack>

      {saveMutation.isSuccess && (
        <Alert severity="success" sx={{ mb: 2 }}>Saved successfully.</Alert>
      )}
      {saveMutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>Failed to save. Please try again.</Alert>
      )}

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3}>
        {/* Left: HTML document preview */}
        <Paper variant="outlined" sx={{
          width: { lg: 420 }, flexShrink: 0, display: 'flex', flexDirection: 'column',
          minHeight: 520, overflow: 'hidden',
          bgcolor: alpha(theme.palette.grey[500], 0.03),
        }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Article sx={{ fontSize: 18, color: 'text.secondary' }} />
            <Typography variant="subtitle2" fontWeight={600} sx={{ flex: 1 }}>Document Preview</Typography>
            {specNo && (
              <Chip label={specNo} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
            )}
          </Stack>

          <Box sx={{ flex: 1, overflow: 'auto', p: 0 }}>
            {htmlLoading ? (
              <Stack alignItems="center" justifyContent="center" sx={{ height: 300, gap: 2 }}>
                <CircularProgress size={28} />
                <Typography variant="body2" color="text.secondary">Loading preview…</Typography>
              </Stack>
            ) : htmlString ? (
              <Box
                sx={{
                  p: 2,
                  '& table': { borderCollapse: 'collapse', width: '100%', fontSize: 12 },
                  '& td, & th': { border: '1px solid', borderColor: 'divider', p: '4px 8px' },
                  '& th': { bgcolor: alpha(theme.palette.primary.main, 0.06), fontWeight: 600 },
                  '& h1, & h2, & h3, & h4': { mt: 1.5, mb: 0.5 },
                  '& p': { my: 0.5, lineHeight: 1.6 },
                  fontSize: 13,
                  lineHeight: 1.6,
                  color: 'text.primary',
                }}
                dangerouslySetInnerHTML={{ __html: htmlString }}
              />
            ) : (
              <Stack spacing={2} alignItems="center" justifyContent="center" sx={{ height: 300, p: 3 }}>
                <Code sx={{ fontSize: 44, color: 'text.disabled' }} />
                <Typography variant="body2" color="text.secondary" align="center">
                  No HTML preview available.
                </Typography>
                <Typography variant="caption" color="text.disabled" align="center">
                  The backend has not generated an HTML preview for this document yet.
                  The right panel shows the structured specification JSON you can edit directly.
                </Typography>
              </Stack>
            )}
          </Box>
        </Paper>

        {/* Right: specJson editor */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>Parsed Specification</Typography>
            <Button size="small" variant="outlined" startIcon={<Add />} onClick={addSection}>
              Add Section
            </Button>
          </Stack>

          {sections.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Warning sx={{ fontSize: 40, color: 'warning.main', mb: 1 }} />
              <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>No parsed tests found</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 400, mx: 'auto' }}>
                The backend has not automatically extracted tests from this document.
                Add sections and tests manually, or click <strong>Refresh</strong> to check if parsing has completed.
              </Typography>
              <Stack direction="row" spacing={1.5} justifyContent="center">
                <Button variant="outlined" size="small" startIcon={<Refresh />} onClick={handleRefresh}>
                  Refresh
                </Button>
                <Button variant="contained" size="small" startIcon={<Add />} onClick={addSection}>
                  Add First Section
                </Button>
              </Stack>
            </Paper>
          ) : sections.map((section, sIdx) => (
            <Accordion key={sIdx} defaultExpanded sx={{ mb: 1.5, border: '1px solid', borderColor: 'divider', '&:before': { display: 'none' }, boxShadow: 'none', borderRadius: '8px !important' }}>
              <AccordionSummary expandIcon={<ExpandMore />} sx={{ minHeight: 48, bgcolor: alpha(theme.palette.primary.main, 0.04), borderRadius: '8px 8px 0 0' }}>
                <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1, pr: 1 }}>
                  <TextField size="small" label="Section No." value={section.sectionNo}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateSection(sIdx, { sectionNo: e.target.value })}
                    sx={{ width: 100 }} />
                  <TextField size="small" label="Section Name" value={section.sectionName}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateSection(sIdx, { sectionName: e.target.value })}
                    sx={{ flex: 1 }} />
                  <Chip label={`${section.tests.length} tests`} size="small" color="primary" sx={{ height: 22, fontSize: 11 }} />
                  <Tooltip title="Delete section">
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); deleteSection(sIdx); }}>
                      <Delete sx={{ fontSize: 15, color: 'error.main' }} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 1.5 }}>
                {section.tests.map((test, tIdx) => (
                  <TestRow key={tIdx} test={test}
                    onChange={(t) => updateTest(sIdx, tIdx, t)}
                    onDelete={() => deleteTest(sIdx, tIdx)} />
                ))}
                <Button size="small" variant="text" startIcon={<Add />} sx={{ mt: 0.5 }}
                  onClick={() => addTest(sIdx)}>
                  Add Test
                </Button>
              </AccordionDetails>
            </Accordion>
          ))}

          {/* Summary bar */}
          {totalTests > 0 && (
            <Paper variant="outlined" sx={{ p: 1.5, mt: 2, bgcolor: alpha(theme.palette.success.main, 0.04) }}>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <CheckCircle sx={{ fontSize: 16, color: 'success.main' }} />
                <Typography variant="body2" color="success.main" fontWeight={600}>
                  {totalTests} tests ready across {sections.length} sections
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  OOS enabled: {sections.flatMap((s) => s.tests).filter((t) => t.oosEnabled).length}
                </Typography>
              </Stack>
            </Paper>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
