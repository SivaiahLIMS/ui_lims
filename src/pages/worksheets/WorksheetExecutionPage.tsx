import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Button, Chip, Stack,
  TextField, Select, MenuItem, FormControl, InputLabel,
  CircularProgress, Alert, Tooltip, IconButton, Tab, Tabs,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, alpha, useTheme, Dialog, DialogTitle, DialogContent,
  DialogActions, Collapse, Divider, Snackbar, Accordion,
  AccordionSummary, AccordionDetails,
} from '@mui/material';
import {
  ArrowBack, Save, CheckCircle, Science, Build, Assignment,
  InfoOutlined, Warning, Cancel as CancelIcon, TaskAlt, Timer,
  ExpandMore, ExpandLess, UploadFile, ContentPaste, Download,
  AutoAwesome, Close as CloseIcon, AttachFile, Functions,
  Straighten, Send, School, Lock, LockOpen, CheckBox,
  PlayArrow, Stop, Visibility, VisibilityOff, PersonSearch,
  HourglassEmpty, DoneAll,
} from '@mui/icons-material';
import InputAdornment from '@mui/material/InputAdornment';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { worksheetsApi, chemicalsApi, instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';
import Stopwatch from '../../components/Stopwatch';
import {
  parseResultText,
  matchParsedToTestCases,
  generateResultTemplate,
} from '../../utils/worksheetResultParser';

// ── Types ─────────────────────────────────────────────────────────────────────
interface FieldEntry {
  fieldKey: string;
  value: string;
}

interface TestEntry {
  testId: string;
  fields: Record<string, string>;
  chemicalId: string;
  instrumentId: string;
  comments: string;
  saved: boolean;
}

type ValidationStatus = 'pass' | 'fail' | 'oot' | null;

const STATUS_CONFIG: Record<string, { label: string; color: 'default' | 'warning' | 'success' | 'error' | 'info' }> = {
  CREATED:              { label: 'Created',         color: 'default'  },
  ASSIGNED:             { label: 'Assigned',         color: 'info'     },
  IN_PROGRESS:          { label: 'In Progress',      color: 'warning'  },
  SUBMITTED_FOR_REVIEW: { label: 'In Review',        color: 'warning'  },
  UNDER_REVIEW:         { label: 'Under Review',     color: 'warning'  },
  APPROVED:             { label: 'Approved',         color: 'success'  },
  REJECTED:             { label: 'Rejected',         color: 'error'    },
  CLOSED:               { label: 'Closed',           color: 'default'  },
  // Legacy
  Draft:                { label: 'Draft',            color: 'default'  },
  'In Review':          { label: 'In Review',        color: 'warning'  },
  Approved:             { label: 'Approved',         color: 'success'  },
  Rejected:             { label: 'Rejected',         color: 'error'    },
  Submitted:            { label: 'Submitted',        color: 'info'     },
};

function evaluateValidation(value: string, rule: any): ValidationStatus {
  if (!rule || value === '') return null;
  const num = parseFloat(value);
  if (isNaN(num)) return null;
  if (rule.type === 'range') {
    if (num >= rule.min && num <= rule.max) return 'pass';
    if (rule.ootMin != null && rule.ootMax != null && num >= rule.ootMin && num <= rule.ootMax) return 'oot';
    return 'fail';
  }
  if (rule.type === 'max') {
    if (num <= rule.max) return 'pass';
    if (rule.ootMax != null && num <= rule.ootMax) return 'oot';
    return 'fail';
  }
  if (rule.type === 'min') {
    if (num >= rule.min) return 'pass';
    if (rule.ootMin != null && num >= rule.ootMin) return 'oot';
    return 'fail';
  }
  return null;
}

const VALIDATION_CFG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  pass: { icon: <TaskAlt />, color: '#2E7D32', label: 'Pass' },
  fail: { icon: <CancelIcon />, color: '#C62828', label: 'OOS' },
  oot:  { icon: <Warning />, color: '#E65100', label: 'OOT'  },
};

function formatMs(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  const cs = Math.floor((ms % 1_000) / 10);
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

// ── Chemical Issuance Timer Panel ─────────────────────────────────────────────
interface ChemicalTimer { tcId: string; testName: string; chemicalLabel: string; startedAt: number; }

function ChemicalIssuanceTimerPanel({ timers, onStop }: { timers: ChemicalTimer[]; onStop: (id: string) => void }) {
  const theme = useTheme();
  const [elapsedMap, setElapsedMap] = useState<Record<string, number>>({});
  const [expanded, setExpanded] = useState(true);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tick = useCallback(() => {
    const now = Date.now();
    setElapsedMap(() => { const next: Record<string, number> = {}; timers.forEach((t) => { next[t.tcId] = now - t.startedAt; }); return next; });
  }, [timers]);
  useEffect(() => {
    if (timers.length === 0) { if (tickRef.current) clearInterval(tickRef.current); return; }
    tickRef.current = setInterval(tick, 100);
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, [timers, tick]);
  if (timers.length === 0) return null;
  return (
    <Card sx={{ mb: 2, border: `1px solid ${alpha(theme.palette.warning.main, 0.4)}`, bgcolor: alpha(theme.palette.warning.main, 0.03) }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 1.5, cursor: 'pointer' }} onClick={() => setExpanded((v) => !v)}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Timer sx={{ color: theme.palette.warning.main, fontSize: 18 }} />
          <Typography variant="subtitle2" color="warning.dark" fontWeight={700}>Chemical Issuance Timers</Typography>
          <Chip label={`${timers.length} active`} size="small" color="warning" sx={{ height: 18, fontSize: 10 }} />
        </Stack>
        <IconButton size="small">{expanded ? <ExpandLess /> : <ExpandMore />}</IconButton>
      </Stack>
      <Collapse in={expanded}>
        <Box sx={{ px: 2.5, pb: 2 }}>
          <Stack spacing={1}>
            {timers.map((t) => {
              const elapsed = elapsedMap[t.tcId] ?? 0;
              const isLong = elapsed > 30 * 60 * 1000;
              return (
                <Box key={t.tcId} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, borderRadius: 1.5,
                  bgcolor: isLong ? alpha(theme.palette.error.main, 0.06) : alpha(theme.palette.warning.main, 0.06),
                  border: `1px solid ${isLong ? alpha(theme.palette.error.main, 0.2) : alpha(theme.palette.warning.main, 0.2)}` }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Science sx={{ color: isLong ? 'error.main' : 'warning.main', fontSize: 18 }} />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>{t.chemicalLabel}</Typography>
                      <Typography variant="caption" color="text.secondary">Test: {t.testName}</Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Typography sx={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, color: isLong ? 'error.main' : 'warning.main', letterSpacing: 1 }}>
                      {formatMs(elapsed)}
                    </Typography>
                    {isLong && <Chip label="> 30 min" size="small" color="error" sx={{ height: 18, fontSize: 10 }} />}
                    <Button size="small" variant="outlined" color="warning" onClick={() => onStop(t.tcId)} sx={{ fontSize: 11 }}>Stop</Button>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        </Box>
      </Collapse>
    </Card>
  );
}

// ── Upload Results Dialog (unchanged logic) ───────────────────────────────────
function UploadResultsDialog({
  open, onClose, testCases, onApply,
}: { open: boolean; onClose: () => void; testCases: Array<{ id: string; name: string; unit: string; specification: string }>; onApply: (map: Record<string, { resultValue: string; comments: string }>) => void; }) {
  const theme = useTheme();
  const [mode, setMode] = useState<'upload' | 'paste'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [preview, setPreview] = useState<Array<{ tcId: string; name: string; resultValue: string; comments: string }>>([]);
  const [parseError, setParseError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleParseText = (text: string) => {
    setPasteText(text);
    setParseError('');
    if (!text.trim()) { setPreview([]); return; }
    try {
      const parsed = parseResultText(text);
      const mapped = matchParsedToTestCases(parsed, testCases);
      setPreview(testCases.map((tc) => ({ tcId: tc.id, name: tc.name, resultValue: mapped[tc.id]?.resultValue ?? '', comments: mapped[tc.id]?.comments ?? '' })));
    } catch { setParseError('Could not parse the pasted data.'); }
  };

  const handleFile = (file: File) => { const r = new FileReader(); r.onload = (e) => handleParseText(String(e.target?.result ?? '')); r.readAsText(file); };

  const filledCount = preview.filter((r) => r.resultValue).length;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <UploadFile sx={{ color: 'primary.main' }} />
          <Box>
            <Typography fontWeight={700}>Import Results</Typography>
            <Typography variant="caption" color="text.secondary">Upload CSV or paste from Excel/instrument exports</Typography>
          </Box>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
          <Button size="small" variant={mode === 'paste' ? 'contained' : 'outlined'} startIcon={<ContentPaste />} onClick={() => setMode('paste')}>Paste</Button>
          <Button size="small" variant={mode === 'upload' ? 'contained' : 'outlined'} startIcon={<UploadFile />} onClick={() => setMode('upload')}>Upload CSV</Button>
          <Box sx={{ flex: 1 }} />
          <Button size="small" variant="outlined" startIcon={<Download />}
            onClick={() => { const csv = generateResultTemplate(testCases); const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'worksheet_results_template.csv'; a.click(); URL.revokeObjectURL(url); }}>
            Template
          </Button>
        </Stack>
        {mode === 'paste' && (
          <TextField fullWidth multiline minRows={6} maxRows={14} placeholder="Paste from Excel…" value={pasteText}
            onChange={(e) => handleParseText(e.target.value)} slotProps={{ input: { style: { fontFamily: 'monospace', fontSize: 13 } } }} />
        )}
        {mode === 'upload' && (
          <Box onClick={() => fileRef.current?.click()} sx={{ p: 4, border: '2px dashed', borderColor: 'divider', borderRadius: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }}>
            <UploadFile sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" fontWeight={600}>Click to select CSV</Typography>
            <input ref={fileRef} type="file" accept=".csv,.txt,.tsv" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
          </Box>
        )}
        {parseError && <Alert severity="error" sx={{ mt: 1 }}>{parseError}</Alert>}
        {preview.length > 0 && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>{filledCount} of {testCases.length} matched</Typography>
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead><TableRow sx={{ bgcolor: alpha(useTheme().palette.primary.main, 0.04) }}>{['Test Case','Value','Comments','Status'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>)}</TableRow></TableHead>
                <TableBody>
                  {preview.map((r) => (
                    <TableRow key={r.tcId}>
                      <TableCell><Typography variant="body2" fontWeight={r.resultValue ? 600 : 400}>{r.name}</Typography></TableCell>
                      <TableCell><Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: r.resultValue ? 'primary.main' : 'text.disabled' }}>{r.resultValue || '—'}</Typography></TableCell>
                      <TableCell><Typography variant="body2" color="text.secondary">{r.comments || '—'}</Typography></TableCell>
                      <TableCell><Chip label={r.resultValue ? 'Matched' : 'Not found'} size="small" color={r.resultValue ? 'success' : 'default'} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained" startIcon={<CheckCircle />} disabled={filledCount === 0}
          onClick={() => { const map: Record<string, { resultValue: string; comments: string }> = {}; preview.forEach((r) => { if (r.resultValue) map[r.tcId] = { resultValue: r.resultValue, comments: r.comments }; }); onApply(map); onClose(); setPasteText(''); setPreview([]); }}>
          Apply {filledCount > 0 ? `${filledCount} Results` : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Test Card (structured field + result rendering) ────────────────────────────
function TestCard({
  tc, entry, chemicals, instruments, canEdit,
  onChange, onSave, isSaving,
}: {
  tc: any;
  entry: TestEntry;
  chemicals: { id: string; label: string }[];
  instruments: { id: string; label: string }[];
  canEdit: boolean;
  onChange: (partial: Partial<TestEntry>) => void;
  onSave: () => void;
  isSaving: boolean;
}) {
  const theme = useTheme();

  // Determine primary result: look for a NUMBER field or fall back to first field
  const primaryField = tc.fields?.find((f: any) => f.fieldType === 'NUMBER') ?? tc.fields?.[0];
  const primaryValue = primaryField ? (entry.fields[primaryField.fieldKey] ?? '') : entry.fields['result'] ?? '';
  const valStatus = evaluateValidation(primaryValue, tc.validationRule ?? tc.limits?.[0]);
  const valCfg = valStatus ? VALIDATION_CFG[valStatus] : null;

  const isDirty = !entry.saved;

  return (
    <Paper variant="outlined" sx={{
      mb: 1.5, borderRadius: 1.5, overflow: 'hidden',
      borderColor: valStatus === 'fail' ? theme.palette.error.light : valStatus === 'oot' ? theme.palette.warning.light : theme.palette.divider,
      bgcolor: valStatus === 'fail' ? alpha(theme.palette.error.main, 0.02) : valStatus === 'oot' ? alpha(theme.palette.warning.main, 0.02) : 'background.paper',
    }}>
      {/* Test header */}
      <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.grey[500], 0.03) }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="body2" fontWeight={700}>{tc.testName ?? tc.name}</Typography>
            {tc.method && <Chip label={tc.method} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />}
            {tc.requiresChemical && <Chip icon={<Science sx={{ fontSize: 12 }} />} label="Chemical" size="small" sx={{ height: 18, fontSize: 10 }} />}
            {tc.requiresInstrument && <Chip icon={<Build sx={{ fontSize: 12 }} />} label="Instrument" size="small" sx={{ height: 18, fontSize: 10 }} />}
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            {valCfg && (
              <Chip size="small" label={valCfg.label}
                sx={{ bgcolor: alpha(valCfg.color, 0.1), color: valCfg.color, fontWeight: 700, border: `1px solid ${alpha(valCfg.color, 0.3)}` }} />
            )}
            {isDirty && <Chip label="Unsaved" size="small" color="warning" sx={{ height: 18, fontSize: 10 }} />}
            {entry.saved && !isDirty && <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />}
          </Stack>
        </Stack>
      </Box>

      <Box sx={{ p: 2 }}>
        {/* Procedure text */}
        {tc.procedureText && (
          <Alert severity="info" icon={false} sx={{ mb: 1.5, py: 0.75, bgcolor: alpha(theme.palette.info.main, 0.04), border: `1px solid ${alpha(theme.palette.info.main, 0.2)}` }}>
            <Typography variant="caption" sx={{ fontStyle: 'italic', lineHeight: 1.6 }}>{tc.procedureText}</Typography>
          </Alert>
        )}

        {/* Specification limits */}
        {(tc.specification || tc.validationRule || tc.limits?.length > 0) && (
          <Box sx={{ mb: 1.5, px: 1.5, py: 0.75, bgcolor: alpha(theme.palette.grey[500], 0.04), borderRadius: 1, border: `1px solid ${theme.palette.divider}` }}>
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Straighten sx={{ fontSize: 14, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary" fontWeight={700}>Spec:</Typography>
                <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                  {tc.specification ?? (tc.validationRule?.type === 'range'
                    ? `${tc.validationRule.min}–${tc.validationRule.max}`
                    : tc.validationRule?.type === 'max' ? `≤ ${tc.validationRule.max}`
                    : tc.validationRule?.type === 'min' ? `≥ ${tc.validationRule.min}` : '—')}
                  {tc.unit ? ` ${tc.unit}` : ''}
                </Typography>
              </Stack>
              {tc.validationRule?.ootMin != null && (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Warning sx={{ fontSize: 14, color: 'warning.main' }} />
                  <Typography variant="caption" color="warning.main" fontWeight={600}>OOT: {tc.validationRule.ootMin}–{tc.validationRule.ootMax}</Typography>
                </Stack>
              )}
            </Stack>
          </Box>
        )}

        {/* Fields — rendered by type */}
        {tc.fields && tc.fields.length > 0 ? (
          <Stack spacing={1.5} sx={{ mb: canEdit || entry.comments ? 1.5 : 0 }}>
            {tc.fields.map((field: any) => {
              const val = entry.fields[field.fieldKey] ?? '';
              const isNumberField = field.fieldType === 'NUMBER';
              const fieldValStatus = isNumberField ? evaluateValidation(val, tc.validationRule ?? tc.limits?.[0]) : null;
              return (
                <Box key={field.fieldKey}>
                  <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                    {field.fieldLabel}{field.required && <span style={{ color: theme.palette.error.main }}> *</span>}
                    {field.unit && <span style={{ color: theme.palette.text.disabled }}> ({field.unit})</span>}
                  </Typography>
                  {canEdit ? (
                    <TextField
                      size="small" fullWidth
                      placeholder={field.placeholder ?? `Enter ${field.fieldLabel.toLowerCase()}…`}
                      value={val}
                      onChange={(e) => onChange({ fields: { ...entry.fields, [field.fieldKey]: e.target.value }, saved: false })}
                      type={isNumberField ? 'number' : 'text'}
                      multiline={field.fieldType === 'TEXTAREA'}
                      minRows={field.fieldType === 'TEXTAREA' ? 2 : undefined}
                      sx={{
                        '& .MuiOutlinedInput-root fieldset': {
                          borderColor: fieldValStatus === 'fail' ? theme.palette.error.main : fieldValStatus === 'oot' ? theme.palette.warning.main : undefined,
                          borderWidth: fieldValStatus ? 2 : 1,
                        },
                      }}
                    />
                  ) : (
                    <Typography variant="body2" sx={{ color: val ? 'text.primary' : 'text.disabled' }}>
                      {val || '—'}{val && field.unit ? ` ${field.unit}` : ''}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Stack>
        ) : (
          // Fallback: single result field (legacy flat structure)
          <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              Result{tc.unit ? ` (${tc.unit})` : ''}
            </Typography>
            {canEdit ? (
              <TextField
                size="small" sx={{ width: 180 }}
                type="number" placeholder="—"
                value={entry.fields['result'] ?? ''}
                onChange={(e) => onChange({ fields: { ...entry.fields, result: e.target.value }, saved: false })}
                slotProps={{ input: { endAdornment: tc.unit ? <Typography variant="caption" sx={{ pl: 0.5, color: 'text.secondary' }}>{tc.unit}</Typography> : undefined } }}
              />
            ) : (
              <Typography variant="body2" color={entry.fields['result'] ? 'text.primary' : 'text.disabled'}>
                {entry.fields['result'] || '—'}{entry.fields['result'] && tc.unit ? ` ${tc.unit}` : ''}
              </Typography>
            )}
          </Box>
        )}

        {/* Chemical + Instrument selectors */}
        {(tc.requiresChemical !== false || tc.requiresInstrument !== false) && (
          <Stack direction="row" spacing={1.5} sx={{ mb: 1.5 }} flexWrap="wrap">
            {tc.requiresChemical !== false && (
              <Box sx={{ flex: 1, minWidth: 180 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                  <Stack component="span" direction="row" spacing={0.5} alignItems="center" display="inline-flex">
                    <Science sx={{ fontSize: 12 }} /><span>Chemical Used</span>
                  </Stack>
                </Typography>
                {canEdit ? (
                  <FormControl size="small" fullWidth>
                    <Select displayEmpty value={entry.chemicalId}
                      onChange={(e) => onChange({ chemicalId: e.target.value, saved: false })}
                      renderValue={(val) => val ? chemicals.find((c) => c.id === val)?.label ?? val : <em style={{ color: '#aaa' }}>— select —</em>}>
                      <MenuItem value=""><em>None</em></MenuItem>
                      {chemicals.map((c) => <MenuItem key={c.id} value={c.id} sx={{ fontSize: 13 }}>{c.label}</MenuItem>)}
                    </Select>
                  </FormControl>
                ) : (
                  <Typography variant="body2" color={entry.chemicalId ? 'text.primary' : 'text.disabled'}>
                    {chemicals.find((c) => c.id === entry.chemicalId)?.label ?? '—'}
                  </Typography>
                )}
              </Box>
            )}
            {tc.requiresInstrument !== false && (
              <Box sx={{ flex: 1, minWidth: 180 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                  <Stack component="span" direction="row" spacing={0.5} alignItems="center" display="inline-flex">
                    <Build sx={{ fontSize: 12 }} /><span>Instrument Used</span>
                  </Stack>
                </Typography>
                {canEdit ? (
                  <FormControl size="small" fullWidth>
                    <Select displayEmpty value={entry.instrumentId}
                      onChange={(e) => onChange({ instrumentId: e.target.value, saved: false })}
                      renderValue={(val) => val ? instruments.find((i) => i.id === val)?.label ?? val : <em style={{ color: '#aaa' }}>— select —</em>}>
                      <MenuItem value=""><em>None</em></MenuItem>
                      {instruments.map((ins) => <MenuItem key={ins.id} value={ins.id} sx={{ fontSize: 13 }}>{ins.label}</MenuItem>)}
                    </Select>
                  </FormControl>
                ) : (
                  <Typography variant="body2" color={entry.instrumentId ? 'text.primary' : 'text.disabled'}>
                    {instruments.find((i) => i.id === entry.instrumentId)?.label ?? '—'}
                  </Typography>
                )}
              </Box>
            )}
          </Stack>
        )}

        {/* Comments + Save */}
        <Stack direction="row" spacing={1.5} alignItems="flex-end">
          {canEdit ? (
            <TextField size="small" sx={{ flex: 1 }} placeholder="Remarks / comments…" multiline minRows={1} maxRows={3}
              value={entry.comments} onChange={(e) => onChange({ comments: e.target.value, saved: false })} />
          ) : (
            entry.comments && <Typography variant="body2" color="text.secondary" sx={{ flex: 1, fontSize: 13 }}>{entry.comments}</Typography>
          )}
          {canEdit && (
            <Tooltip title={entry.saved ? 'Saved' : 'Save this test'}>
              <span>
                <Button size="small" variant={entry.saved ? 'outlined' : 'contained'}
                  color={entry.saved ? 'success' : 'primary'}
                  startIcon={isSaving ? <CircularProgress size={14} color="inherit" /> : entry.saved ? <CheckCircle sx={{ fontSize: 14 }} /> : <Save sx={{ fontSize: 14 }} />}
                  onClick={onSave} disabled={isSaving}
                  sx={{ flexShrink: 0, minWidth: 90 }}>
                  {entry.saved ? 'Saved' : 'Save'}
                </Button>
              </span>
            </Tooltip>
          )}
        </Stack>
      </Box>
    </Paper>
  );
}

// ── Tests Tab ─────────────────────────────────────────────────────────────────
function TestsTab({
  sections, testCases, entries, chemicals, instruments, canEdit,
  onUpdateEntry, onSave, isSaving, onImport,
}: {
  sections: any[];
  testCases: any[];
  entries: Record<string, TestEntry>;
  chemicals: { id: string; label: string }[];
  instruments: { id: string; label: string }[];
  canEdit: boolean;
  onUpdateEntry: (id: string, partial: Partial<TestEntry>) => void;
  onSave: (id: string) => void;
  isSaving: boolean;
  onImport: () => void;
}) {
  const theme = useTheme();
  const getEntry = (id: string): TestEntry =>
    entries[id] ?? { testId: id, fields: {}, chemicalId: '', instrumentId: '', comments: '', saved: false };

  // Flat list fallback (no sections)
  const useSections = sections.length > 0;

  if (!useSections && testCases.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Assignment sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
        <Typography color="text.secondary">No test cases found for this worksheet.</Typography>
      </Box>
    );
  }

  const renderTests = (tests: any[]) =>
    tests.map((tc: any) => {
      const tcId = String(tc.id ?? tc.testCaseId ?? tc.testId);
      const entry = getEntry(tcId);
      return (
        <TestCard key={tcId} tc={tc} entry={entry} chemicals={chemicals} instruments={instruments}
          canEdit={canEdit} onChange={(p) => onUpdateEntry(tcId, p)} onSave={() => onSave(tcId)} isSaving={isSaving} />
      );
    });

  if (useSections) {
    return (
      <Box>
        {canEdit && (
          <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
            <Button size="small" variant="outlined" startIcon={<ContentPaste />} onClick={onImport}>Paste / Import Results</Button>
          </Stack>
        )}
        {sections.map((sec: any, i: number) => (
          <Accordion key={i} defaultExpanded sx={{ mb: 1.5, border: `1px solid ${theme.palette.divider}`, '&::before': { display: 'none' }, borderRadius: '8px !important' }}>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Chip label={sec.sectionNo ?? `§${i + 1}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontWeight: 700 }} />
                <Typography variant="subtitle2" fontWeight={700}>{sec.sectionName ?? sec.name}</Typography>
                <Chip label={`${(sec.tests ?? []).length} test${(sec.tests ?? []).length !== 1 ? 's' : ''}`} size="small"
                  sx={{ bgcolor: alpha(theme.palette.grey[500], 0.1) }} />
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              {renderTests(sec.tests ?? [])}
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    );
  }

  return (
    <Box>
      {canEdit && (
        <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
          <Button size="small" variant="outlined" startIcon={<ContentPaste />} onClick={onImport}>Paste / Import Results</Button>
        </Stack>
      )}
      {renderTests(testCases)}
    </Box>
  );
}

// ── FEFO Chemical Usage Tab ────────────────────────────────────────────────────
function ChemicalUsageTab({ wsId, chemicals, entries, testCases, canEdit }: { wsId: string; chemicals: any[]; entries: Record<string, TestEntry>; testCases: any[]; canEdit: boolean }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const { data: chemUsageData, isLoading } = useQuery({
    queryKey: ['worksheet-chemicals-used', wsId],
    queryFn: () => worksheetsApi.getChemicalsUsed(Number(wsId), currentBranchId),
    retry: false,
  });

  const lockMutation = useMutation({
    mutationFn: (data: unknown) => worksheetsApi.lockChemical(Number(wsId), data, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['worksheet-chemicals-used', wsId] }),
  });

  const consumeMutation = useMutation({
    mutationFn: (data: unknown) => worksheetsApi.consumeChemical(Number(wsId), data, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['worksheet-chemicals-used', wsId] }),
  });

  const serverUsage: any[] = Array.isArray((chemUsageData as any)?.data)
    ? (chemUsageData as any).data
    : Array.isArray(chemUsageData) ? (chemUsageData as any) : [];

  // Merge server usage with local entries for display
  const localEntries = Object.entries(entries).filter(([, e]) => e.chemicalId);

  const rows = localEntries.map(([tcId, entry]) => {
    const tc = testCases.find((t) => String(t.id ?? t.testCaseId) === tcId);
    const chem = chemicals.find((c) => c.id === entry.chemicalId);
    const serverRec = serverUsage.find((s: any) => String(s.testCaseId) === tcId || String(s.chemicalRegistrationId) === entry.chemicalId);
    return { tcId, entry, tc, chem, serverRec };
  });

  if (isLoading) return <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="subtitle2" fontWeight={700}>FEFO Chemical Usage</Typography>
          <Typography variant="caption" color="text.secondary">
            Lock containers (FEFO order) before use, then consume quantity after testing
          </Typography>
        </Box>
        <Chip
          icon={<Science sx={{ fontSize: 14 }} />}
          label={`${rows.length} chemical${rows.length !== 1 ? 's' : ''}`}
          size="small"
          color="primary"
          variant="outlined"
        />
      </Stack>

      {rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Science sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography color="text.secondary">No chemicals selected. Assign chemicals to test cases in the Tests tab.</Typography>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {rows.map(({ tcId, entry, tc, chem, serverRec }) => {
            const isLocked = serverRec?.status === 'LOCKED' || serverRec?.locked;
            const isConsumed = serverRec?.status === 'CONSUMED' || serverRec?.consumed;
            const expiry = chem?.expiryDate ?? serverRec?.expiryDate;
            const lot = chem?.lotNumber ?? serverRec?.lotNumber ?? serverRec?.batchNumber;

            return (
              <Paper key={tcId} variant="outlined" sx={{
                p: 2, borderRadius: 1.5,
                borderColor: isConsumed ? theme.palette.success.light : isLocked ? theme.palette.primary.light : theme.palette.divider,
                bgcolor: isConsumed ? alpha(theme.palette.success.main, 0.03) : isLocked ? alpha(theme.palette.primary.main, 0.03) : 'background.paper',
              }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1 }}>
                    <Box sx={{
                      width: 36, height: 36, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      bgcolor: isConsumed ? alpha(theme.palette.success.main, 0.1) : alpha(theme.palette.primary.main, 0.1),
                      color: isConsumed ? 'success.main' : 'primary.main',
                      flexShrink: 0,
                    }}>
                      <Science sx={{ fontSize: 18 }} />
                    </Box>
                    <Box>
                      <Typography variant="body2" fontWeight={700}>{chem?.label ?? `Chemical #${entry.chemicalId}`}</Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Typography variant="caption" color="text.secondary">Test: {tc?.testName ?? tc?.name ?? tcId}</Typography>
                        {lot && <Typography variant="caption" color="text.secondary">· Lot: <strong>{lot}</strong></Typography>}
                        {expiry && <Typography variant="caption" color={new Date(expiry) < new Date() ? 'error.main' : 'text.secondary'}>· Exp: <strong>{expiry}</strong></Typography>}
                      </Stack>
                    </Box>
                  </Stack>

                  <Stack direction="row" spacing={1} alignItems="center">
                    {isConsumed ? (
                      <Chip icon={<DoneAll sx={{ fontSize: 14 }} />} label="Consumed" size="small" color="success" />
                    ) : isLocked ? (
                      <>
                        <Chip icon={<Lock sx={{ fontSize: 14 }} />} label="Locked" size="small" color="primary" />
                        {canEdit && (
                          <Button
                            size="small" variant="outlined" color="success"
                            startIcon={consumeMutation.isPending ? <CircularProgress size={12} /> : <CheckBox sx={{ fontSize: 14 }} />}
                            disabled={consumeMutation.isPending}
                            onClick={() => consumeMutation.mutate({ testCaseId: tcId, chemicalRegistrationId: entry.chemicalId })}
                          >
                            Consume
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Chip label="Pending" size="small" variant="outlined" />
                        {canEdit && (
                          <Button
                            size="small" variant="outlined" color="primary"
                            startIcon={lockMutation.isPending ? <CircularProgress size={12} /> : <Lock sx={{ fontSize: 14 }} />}
                            disabled={lockMutation.isPending}
                            onClick={() => lockMutation.mutate({ testCaseId: tcId, chemicalRegistrationId: entry.chemicalId })}
                          >
                            Lock (FEFO)
                          </Button>
                        )}
                      </>
                    )}
                  </Stack>
                </Stack>

                {serverRec?.quantityUsed && (
                  <Box sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${theme.palette.divider}` }}>
                    <Typography variant="caption" color="text.secondary">
                      Quantity used: <strong>{serverRec.quantityUsed} {serverRec.unit ?? ''}</strong>
                      {serverRec.consumedAt && ` · Consumed: ${new Date(serverRec.consumedAt).toLocaleString()}`}
                    </Typography>
                  </Box>
                )}
              </Paper>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

// ── Instrument Reservation Tab ─────────────────────────────────────────────────
function InstrumentUsageTab({ wsId, instruments, entries, testCases, canEdit }: { wsId: string; instruments: any[]; entries: Record<string, TestEntry>; testCases: any[]; canEdit: boolean }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [activeLog, setActiveLog] = useState<Record<string, number>>({}); // tcId -> startedAt

  const { data: instrUsageData, isLoading } = useQuery({
    queryKey: ['worksheet-instruments-used', wsId],
    queryFn: () => worksheetsApi.getInstrumentsUsed(Number(wsId), currentBranchId),
    retry: false,
  });

  const logMutation = useMutation({
    mutationFn: (data: unknown) => worksheetsApi.logInstrumentUse(Number(wsId), data, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['worksheet-instruments-used', wsId] }),
  });

  const serverUsage: any[] = Array.isArray((instrUsageData as any)?.data)
    ? (instrUsageData as any).data
    : Array.isArray(instrUsageData) ? (instrUsageData as any) : [];

  const localEntries = Object.entries(entries).filter(([, e]) => e.instrumentId);

  const rows = localEntries.map(([tcId, entry]) => {
    const tc = testCases.find((t) => String(t.id ?? t.testCaseId) === tcId);
    const ins = instruments.find((i) => i.id === entry.instrumentId);
    const serverRec = serverUsage.find((s: any) => String(s.testCaseId) === tcId || String(s.instrumentId) === entry.instrumentId);
    return { tcId, entry, tc, ins, serverRec };
  });

  if (isLoading) return <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="subtitle2" fontWeight={700}>Instrument Usage & Reservation</Typography>
          <Typography variant="caption" color="text.secondary">
            Log start/end times for instrument qualification tracking
          </Typography>
        </Box>
        <Chip
          icon={<Build sx={{ fontSize: 14 }} />}
          label={`${rows.length} instrument${rows.length !== 1 ? 's' : ''}`}
          size="small"
          color="primary"
          variant="outlined"
        />
      </Stack>

      {rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Build sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography color="text.secondary">No instruments selected. Assign instruments to test cases in the Tests tab.</Typography>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {rows.map(({ tcId, entry, tc, ins, serverRec }) => {
            const isActive = !!activeLog[tcId];
            const isCompleted = serverRec?.endTime || serverRec?.status === 'COMPLETED';
            const calStatus = ins?.calibrationStatus ?? serverRec?.calibrationStatus;
            const calDue = ins?.calibrationDue ?? serverRec?.calibrationDue;
            const isOverdue = calDue && new Date(calDue) < new Date();

            return (
              <Paper key={tcId} variant="outlined" sx={{
                p: 2, borderRadius: 1.5,
                borderColor: isCompleted ? theme.palette.success.light : isActive ? theme.palette.warning.light : theme.palette.divider,
                bgcolor: isCompleted ? alpha(theme.palette.success.main, 0.03) : isActive ? alpha(theme.palette.warning.main, 0.03) : 'background.paper',
              }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1 }}>
                    <Box sx={{
                      width: 36, height: 36, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      bgcolor: isCompleted ? alpha(theme.palette.success.main, 0.1) : alpha(theme.palette.primary.main, 0.1),
                      color: isCompleted ? 'success.main' : 'primary.main',
                      flexShrink: 0,
                    }}>
                      <Build sx={{ fontSize: 18 }} />
                    </Box>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2" fontWeight={700}>{ins?.label ?? `Instrument #${entry.instrumentId}`}</Typography>
                        {isOverdue && <Chip label="Cal. Overdue" size="small" color="error" sx={{ height: 18, fontSize: 10 }} />}
                        {calStatus === 'QUALIFIED' && <Chip label="Qualified" size="small" color="success" sx={{ height: 18, fontSize: 10 }} />}
                      </Stack>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Typography variant="caption" color="text.secondary">Test: {tc?.testName ?? tc?.name ?? tcId}</Typography>
                        {calDue && <Typography variant="caption" color={isOverdue ? 'error.main' : 'text.secondary'}>· Cal due: {calDue}</Typography>}
                      </Stack>
                    </Box>
                  </Stack>

                  <Stack direction="row" spacing={1} alignItems="center">
                    {isCompleted ? (
                      <>
                        <Chip icon={<DoneAll sx={{ fontSize: 14 }} />} label="Completed" size="small" color="success" />
                        {serverRec?.startTime && serverRec?.endTime && (
                          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                            {new Date(serverRec.startTime).toLocaleTimeString()} – {new Date(serverRec.endTime).toLocaleTimeString()}
                          </Typography>
                        )}
                      </>
                    ) : isActive ? (
                      <>
                        <Chip icon={<HourglassEmpty sx={{ fontSize: 14 }} />} label="In Use" size="small" color="warning" />
                        {canEdit && (
                          <Button
                            size="small" variant="outlined" color="error"
                            startIcon={logMutation.isPending ? <CircularProgress size={12} /> : <Stop sx={{ fontSize: 14 }} />}
                            disabled={logMutation.isPending}
                            onClick={() => {
                              const startedAt = activeLog[tcId];
                              setActiveLog((prev) => { const next = { ...prev }; delete next[tcId]; return next; });
                              logMutation.mutate({ testCaseId: tcId, instrumentId: entry.instrumentId, startTime: new Date(startedAt).toISOString(), endTime: new Date().toISOString() });
                            }}
                          >
                            End Use
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Chip label="Pending" size="small" variant="outlined" />
                        {canEdit && (
                          <Button
                            size="small" variant="outlined" color="primary"
                            startIcon={<PlayArrow sx={{ fontSize: 14 }} />}
                            onClick={() => setActiveLog((prev) => ({ ...prev, [tcId]: Date.now() }))}
                          >
                            Start Use
                          </Button>
                        )}
                      </>
                    )}
                  </Stack>
                </Stack>

                {serverRec?.notes && (
                  <Box sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${theme.palette.divider}` }}>
                    <Typography variant="caption" color="text.secondary">Notes: {serverRec.notes}</Typography>
                  </Box>
                )}
              </Paper>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

// ── Attachments Tab ────────────────────────────────────────────────────────────
function AttachmentsTab({ wsId, canEdit }: { wsId: string; canEdit: boolean }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const { data, refetch } = useQuery({
    queryKey: ['worksheet-attachments', wsId],
    queryFn: () => worksheetsApi.getAttachments(Number(wsId), currentBranchId),
    retry: false,
  });

  const attachments: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('attachmentType', 'GENERAL');
      fd.append('fileName', file.name);
      await worksheetsApi.uploadAttachment(Number(wsId), fd, currentBranchId);
      refetch();
    } finally { setUploading(false); }
  };

  return (
    <Box>
      {canEdit && (
        <Box sx={{ mb: 2 }}>
          <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }} />
          <Button variant="outlined" startIcon={uploading ? <CircularProgress size={16} /> : <AttachFile />}
            onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? 'Uploading…' : 'Attach File'}
          </Button>
        </Box>
      )}
      {attachments.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <AttachFile sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography color="text.secondary">{canEdit ? 'No attachments yet. Use the button above to attach files.' : 'No attachments for this worksheet.'}</Typography>
        </Box>
      ) : (
        <Stack spacing={1}>
          {attachments.map((a: any, i: number) => (
            <Paper key={i} variant="outlined" sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <AttachFile sx={{ color: 'text.secondary', fontSize: 20 }} />
                <Box>
                  <Typography variant="body2" fontWeight={600}>{a.fileName ?? a.name ?? `Attachment #${i + 1}`}</Typography>
                  <Typography variant="caption" color="text.secondary">{a.attachmentType ?? 'GENERAL'} · {a.uploadedAt ? new Date(a.uploadedAt).toLocaleString() : ''}</Typography>
                </Box>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );
}

// ── Calculations Tab ──────────────────────────────────────────────────────────
function CalculationsTab({ wsId, testCases, entries }: { wsId: string; testCases: any[]; entries: Record<string, TestEntry> }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const { data: resultsData, isLoading } = useQuery({
    queryKey: ['worksheet-results', wsId],
    queryFn: () => worksheetsApi.getResults(Number(wsId), currentBranchId),
    retry: false,
  });

  const calcMutation = useMutation({
    mutationFn: () => worksheetsApi.calculate(Number(wsId), currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['worksheet-results', wsId] }),
  });

  const results: any[] = Array.isArray((resultsData as any)?.data) ? (resultsData as any).data : Array.isArray(resultsData) ? (resultsData as any) : [];

  const getStatus = (r: any): ValidationStatus => {
    if (r.oos_flag || r.oosFlag || r.pass_fail === false || r.passFail === false) return 'fail';
    if (r.oot_flag || r.ootFlag) return 'oot';
    if (r.pass_fail === true || r.passFail === true) return 'pass';
    return null;
  };

  if (isLoading) return <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={700}>Calculated Results</Typography>
        <Button size="small" variant="outlined" startIcon={calcMutation.isPending ? <CircularProgress size={14} /> : <Functions />}
          onClick={() => calcMutation.mutate()} disabled={calcMutation.isPending}>
          {calcMutation.isPending ? 'Calculating…' : 'Recalculate'}
        </Button>
      </Stack>

      {results.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Functions sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography color="text.secondary">No calculated results yet. Click "Recalculate" after entering all field values.</Typography>
        </Box>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Test / Parameter', 'Symbol', 'Calculated Value', 'Unit', 'Spec Range', 'Result', 'OOS/OOT'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {results.map((r: any, i: number) => {
                const st = getStatus(r);
                const cfg = st ? VALIDATION_CFG[st] : null;
                return (
                  <TableRow key={i} sx={{ bgcolor: st === 'fail' ? alpha(theme.palette.error.main, 0.03) : st === 'oot' ? alpha(theme.palette.warning.main, 0.03) : 'transparent' }}>
                    <TableCell><Typography variant="body2" fontWeight={600}>{r.testName ?? r.test_name ?? `Test #${i + 1}`}</Typography></TableCell>
                    <TableCell><Typography sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.resultSymbol ?? r.result_symbol ?? '—'}</Typography></TableCell>
                    <TableCell><Typography sx={{ fontFamily: 'monospace', fontWeight: 700, color: cfg?.color ?? 'text.primary' }}>{r.calculatedValue ?? r.calculated_value ?? '—'}</Typography></TableCell>
                    <TableCell><Typography variant="body2" color="text.secondary">{r.unit ?? '—'}</Typography></TableCell>
                    <TableCell>
                      {r.specMin != null && r.specMax != null
                        ? <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{r.specMin} – {r.specMax}</Typography>
                        : <Typography variant="caption" color="text.disabled">—</Typography>}
                    </TableCell>
                    <TableCell>
                      {cfg ? (
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: cfg.color }}>
                          {cfg.icon}<Typography variant="caption" fontWeight={700} color="inherit">{cfg.label}</Typography>
                        </Stack>
                      ) : <Typography variant="caption" color="text.disabled">—</Typography>}
                    </TableCell>
                    <TableCell>
                      {r.oosFlag || r.oos_flag ? <Chip label="OOS" size="small" color="error" sx={{ height: 18 }} /> :
                       r.ootFlag || r.oot_flag ? <Chip label="OOT" size="small" color="warning" sx={{ height: 18 }} /> : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

// ── Witness Required Dialog (21 CFR Part 11) ──────────────────────────────────
interface WitnessData { witnessUsername: string; witnessPassword: string; comment: string; }

function WitnessDialog({
  open, stepName, onClose, onSubmit, isPending,
}: { open: boolean; stepName: string; onClose: () => void; onSubmit: (d: WitnessData) => void; isPending: boolean }) {
  const [form, setForm] = useState<WitnessData>({ witnessUsername: '', witnessPassword: '', comment: '' });
  const [showPw, setShowPw] = useState(false);

  useEffect(() => { if (!open) setForm({ witnessUsername: '', witnessPassword: '', comment: '' }); }, [open]);

  const valid = form.witnessUsername.trim() && form.witnessPassword.trim() && form.comment.trim();

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <PersonSearch sx={{ color: 'primary.main' }} />
          <Box>
            <Typography fontWeight={700}>Witness Required</Typography>
            <Typography variant="caption" color="text.secondary">A second person must witness and sign this step</Typography>
          </Box>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Alert severity="info" sx={{ mb: 2.5 }}>
          Step: <strong>{stepName}</strong>
        </Alert>
        <Stack spacing={2}>
          <TextField
            label="Witness Username" size="small" fullWidth required
            value={form.witnessUsername}
            onChange={(e) => setForm((p) => ({ ...p, witnessUsername: e.target.value }))}
          />
          <TextField
            label="Witness Password" size="small" fullWidth required
            type={showPw ? 'text' : 'password'}
            value={form.witnessPassword}
            onChange={(e) => setForm((p) => ({ ...p, witnessPassword: e.target.value }))}
            slotProps={{ input: { endAdornment: (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setShowPw((v) => !v)}>
                  {showPw ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Visibility sx={{ fontSize: 18 }} />}
                </IconButton>
              </InputAdornment>
            ) } }}
          />
          <TextField
            label="Witness Comment / Justification" size="small" fullWidth required
            multiline minRows={2}
            value={form.comment}
            onChange={(e) => setForm((p) => ({ ...p, comment: e.target.value }))}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} variant="outlined">Cancel</Button>
        <Button
          variant="contained"
          disabled={!valid || isPending}
          startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : <CheckCircle sx={{ fontSize: 16 }} />}
          onClick={() => onSubmit(form)}
        >
          Confirm Witness
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function WorksheetExecutionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { hasPermission } = useAuthStore();
  const queryClient = useQueryClient();

  const canEdit = hasPermission('WORKSHEET_EXECUTE') || hasPermission('WORKSHEET_FIELD_FILL');

  const [activeTab, setActiveTab] = useState(0);
  const [entries, setEntries] = useState<Record<string, TestEntry>>({});
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [stopwatchDialogOpen, setStopwatchDialogOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [chemicalTimers, setChemicalTimers] = useState<ChemicalTimer[]>([]);
  const [snack, setSnack] = useState('');
  const [witnessOpen, setWitnessOpen] = useState(false);
  const [witnessStep, setWitnessStep] = useState('');

  const { data: worksheet, isLoading: wsLoading, isError: wsError } = useQuery({
    queryKey: ['worksheet', id],
    queryFn: () => worksheetsApi.getById(Number(id), currentBranchId),
    enabled: !!id, retry: false,
  });

  const { data: execData } = useQuery({
    queryKey: ['worksheet-execution', id],
    queryFn: () => worksheetsApi.getExecutionData(Number(id), currentBranchId),
    enabled: !!id, retry: false,
  });

  const { data: chemicalsData } = useQuery({
    queryKey: ['chemicals-available', currentBranchId],
    queryFn: () => chemicalsApi.availableInBranch(currentBranchId),
    retry: false,
  });

  const { data: instrumentsData } = useQuery({
    queryKey: ['instruments-active', currentBranchId],
    queryFn: () => instrumentsApi.active(currentBranchId),
    retry: false,
  });

  const chemicals: { id: string; label: string }[] = Array.isArray(chemicalsData)
    ? (chemicalsData as any[]).map((c) => ({ id: String(c.id ?? c.registrationId), label: c.chemical?.name ?? c.name ?? `Chemical #${c.id}` }))
    : [];

  const instruments: { id: string; label: string }[] = Array.isArray(instrumentsData)
    ? (instrumentsData as any[]).map((ins) => ({ id: String(ins.id ?? ins.instrumentId), label: ins.name ?? ins.instrumentName ?? `Instrument #${ins.id}` }))
    : [];

  const raw = (execData as any) ?? {};
  const sections: any[] = Array.isArray(raw.sections) ? raw.sections : [];
  const testCases: any[] = Array.isArray(raw.testCases)
    ? raw.testCases.map((tc: any) => ({ ...tc, id: String(tc.id ?? tc.testCaseId), name: tc.name ?? tc.testName ?? 'Test' }))
    : sections.flatMap((s) => (s.tests ?? []).map((t: any) => ({ ...t, id: String(t.id ?? t.testId) })));

  useEffect(() => {
    const allTcs = testCases.length > 0 ? testCases :
      sections.flatMap((s) => (s.tests ?? []).map((t: any) => ({ ...t, id: String(t.id ?? t.testId) })));
    if (allTcs.length === 0) return;
    const prefilled: Record<string, TestEntry> = {};
    allTcs.forEach((tc: any) => {
      const tcId = String(tc.id ?? tc.testCaseId);
      if (tc.resultValue !== undefined || tc.fields) {
        const fields: Record<string, string> = {};
        if (tc.fields && Array.isArray(tc.fields)) {
          tc.fields.forEach((f: any) => { if (f.value !== undefined) fields[f.fieldKey] = String(f.value); });
        }
        if (tc.resultValue !== undefined) fields['result'] = String(tc.resultValue);
        prefilled[tcId] = { testId: tcId, fields, chemicalId: String(tc.chemicalId ?? ''), instrumentId: String(tc.instrumentId ?? ''), comments: tc.comments ?? '', saved: true };
      }
    });
    setEntries(prefilled);
  }, [execData]);

  const saveFieldMutation = useMutation({
    mutationFn: ({ tcId, data }: { tcId: string; data: unknown }) =>
      worksheetsApi.saveFieldValue(Number(id), Number(tcId) || 0, data, currentBranchId),
    onSuccess: (_, { tcId }) => {
      setEntries((prev) => ({ ...prev, [tcId]: { ...prev[tcId], saved: true } }));
      queryClient.invalidateQueries({ queryKey: ['worksheet-execution', id] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => worksheetsApi.submit(Number(id), currentBranchId),
    onSuccess: () => { setSubmitDialogOpen(false); queryClient.invalidateQueries({ queryKey: ['worksheet', id] }); },
  });

  const witnessMutation = useMutation({
    mutationFn: (data: WitnessData) => worksheetsApi.logInstrumentUse(Number(id), { ...data, type: 'WITNESS', step: witnessStep }, currentBranchId),
    onSuccess: () => { setWitnessOpen(false); setSnack('Witness recorded successfully.'); },
  });

  const getEntry = (tcId: string): TestEntry =>
    entries[tcId] ?? { testId: tcId, fields: {}, chemicalId: '', instrumentId: '', comments: '', saved: false };

  const updateEntry = (tcId: string, partial: Partial<TestEntry>) => {
    setEntries((prev) => {
      const current = getEntry(tcId);
      const updated = { ...current, ...partial };
      if (partial.chemicalId !== undefined && partial.chemicalId !== current.chemicalId) {
        const tc = testCases.find((t) => t.id === tcId);
        if (partial.chemicalId) {
          const chem = chemicals.find((c) => c.id === partial.chemicalId);
          setChemicalTimers((ts) => {
            const exists = ts.find((t) => t.tcId === tcId);
            if (exists) return ts.map((t) => t.tcId === tcId ? { ...t, chemicalLabel: chem?.label ?? partial.chemicalId! } : t);
            return [...ts, { tcId, testName: tc?.name ?? tcId, chemicalLabel: chem?.label ?? partial.chemicalId!, startedAt: Date.now() }];
          });
        } else {
          setChemicalTimers((ts) => ts.filter((t) => t.tcId !== tcId));
        }
      }
      return { ...prev, [tcId]: updated };
    });
  };

  const handleSave = (tcId: string) => {
    const entry = getEntry(tcId);
    const primaryResult = entry.fields['result'] ?? Object.values(entry.fields)[0] ?? '';
    saveFieldMutation.mutate({
      tcId,
      data: {
        testCaseId: tcId,
        fields: entry.fields,
        resultValue: primaryResult,
        chemicalId: entry.chemicalId || null,
        instrumentId: entry.instrumentId || null,
        comments: entry.comments || null,
      },
    });
    setEntries((prev) => ({ ...prev, [tcId]: { ...getEntry(tcId), ...entry, saved: true } }));
  };

  const handleImportApply = (map: Record<string, { resultValue: string; comments: string }>) => {
    setEntries((prev) => {
      const next = { ...prev };
      Object.entries(map).forEach(([tcId, { resultValue, comments }]) => {
        const current = getEntry(tcId);
        next[tcId] = { ...current, fields: { ...current.fields, result: resultValue }, comments, saved: false };
      });
      return next;
    });
    setSnack(`${Object.keys(map).length} result(s) imported.`);
  };

  const wsData = (worksheet as any) ?? null;
  const wsTitle = wsData?.title ?? wsData?.name ?? `Worksheet #${id}`;
  const wsStatus = wsData?.status ?? 'Draft';
  const wsCode = wsData?.worksheetCode ?? wsData?.code ?? `WS-${id}`;
  const statusCfg = STATUS_CONFIG[wsStatus] ?? { label: wsStatus, color: 'default' as const };
  const isReadOnly = ['APPROVED', 'Approved', 'REJECTED', 'Rejected', 'CLOSED', 'Submitted'].includes(wsStatus);
  const effectiveCanEdit = canEdit && !isReadOnly;

  const allPrimaryValues = testCases.map((tc) => {
    const e = getEntry(tc.id);
    const pf = tc.fields?.find((f: any) => f.fieldType === 'NUMBER') ?? tc.fields?.[0];
    return pf ? e.fields[pf.fieldKey] ?? '' : e.fields['result'] ?? '';
  });

  const oosCount = testCases.filter((tc, i) => evaluateValidation(allPrimaryValues[i], tc.validationRule) === 'fail').length;
  const ootCount = testCases.filter((tc, i) => evaluateValidation(allPrimaryValues[i], tc.validationRule) === 'oot').length;
  const dirtyCount = testCases.filter((tc) => !getEntry(tc.id).saved && Object.keys(getEntry(tc.id).fields).length > 0).length;

  const TABS = [
    { label: 'Tests', icon: <Assignment sx={{ fontSize: 16 }} />, count: testCases.length },
    { label: 'Chemical Usage', icon: <Science sx={{ fontSize: 16 }} /> },
    { label: 'Instrument Usage', icon: <Build sx={{ fontSize: 16 }} /> },
    { label: 'Attachments', icon: <AttachFile sx={{ fontSize: 16 }} /> },
    { label: 'Calculations', icon: <Functions sx={{ fontSize: 16 }} /> },
  ];

  if (wsLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" spacing={2} alignItems="flex-start" sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/worksheets')} size="small" sx={{ color: 'text.secondary', mt: 0.5 }}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
            <Typography variant="h5" fontWeight={700}>{wsTitle}</Typography>
            <Chip label={wsCode} size="small" variant="outlined" sx={{ fontWeight: 600, fontFamily: 'monospace' }} />
            <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
            {oosCount > 0 && <Chip label={`${oosCount} OOS`} size="small" color="error" icon={<CancelIcon sx={{ fontSize: 14 }} />} />}
            {ootCount > 0 && <Chip label={`${ootCount} OOT`} size="small" color="warning" icon={<Warning sx={{ fontSize: 14 }} />} />}
            {dirtyCount > 0 && <Chip label={`${dirtyCount} unsaved`} size="small" color="warning" />}
          </Stack>
          {wsData?.assignedTo && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Analyst: {wsData.assignedTo?.username ?? wsData.assignedTo}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1} flexShrink={0}>
          {effectiveCanEdit && (
            <Button variant="contained" startIcon={<Send sx={{ fontSize: 16 }} />} size="small"
              onClick={() => setSubmitDialogOpen(true)}>
              Submit for Review
            </Button>
          )}
          {effectiveCanEdit && (
            <Tooltip title="Record a witness for a critical step">
              <Button
                variant="outlined"
                size="small"
                startIcon={<PersonSearch sx={{ fontSize: 16 }} />}
                onClick={() => { setWitnessStep('Critical Step'); setWitnessOpen(true); }}
              >
                Witness
              </Button>
            </Tooltip>
          )}
          <Tooltip title="Analysis timer">
            <Chip icon={<Timer />} label="Timer" size="small" variant="outlined" onClick={() => setStopwatchDialogOpen(true)} sx={{ cursor: 'pointer' }} />
          </Tooltip>
          <Stopwatch dialogMode dialogOpen={stopwatchDialogOpen} onDialogClose={() => setStopwatchDialogOpen(false)} label="Analysis Timer" />
        </Stack>
      </Stack>

      {wsError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load worksheet from server. Showing default state.</Alert>}

      {/* Training Check Banner — shown when worksheet has training requirements */}
      {wsData?.trainingRequired && !wsData?.trainingCompleted && (
        <Alert
          severity="warning"
          icon={<School />}
          sx={{ mb: 2 }}
          action={
            <Button size="small" color="inherit" variant="outlined" sx={{ whiteSpace: 'nowrap' }}>
              View Training
            </Button>
          }
        >
          <Typography variant="body2" fontWeight={700}>Training Required</Typography>
          <Typography variant="caption">
            This procedure requires completed training before execution.
            {wsData?.requiredTraining && ` Required: ${Array.isArray(wsData.requiredTraining) ? wsData.requiredTraining.join(', ') : wsData.requiredTraining}`}
          </Typography>
        </Alert>
      )}

      {(oosCount > 0 || ootCount > 0) && (
        <Alert severity={oosCount > 0 ? 'error' : 'warning'} sx={{ mb: 2 }}>
          {oosCount > 0 && <><strong>{oosCount} OOS</strong> result{oosCount > 1 ? 's' : ''} outside specification. </>}
          {ootCount > 0 && <><strong>{ootCount} OOT</strong> result{ootCount > 1 ? 's' : ''} outside trend alert. </>}
          These are flagged automatically from template limits.
        </Alert>
      )}
      {isReadOnly && (
        <Alert severity="info" icon={<InfoOutlined />} sx={{ mb: 2 }}>
          This worksheet is {wsStatus.toLowerCase()} and is read-only.
        </Alert>
      )}

      <ChemicalIssuanceTimerPanel timers={chemicalTimers} onStop={(tcId) => setChemicalTimers((ts) => ts.filter((t) => t.tcId !== tcId))} />

      {/* Tabs */}
      <Paper variant="outlined" sx={{ mb: 0, borderBottom: 0, borderRadius: '8px 8px 0 0' }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ px: 2 }}>
          {TABS.map(({ label, icon, count }, i) => (
            <Tab key={i} value={i}
              label={
                <Stack direction="row" spacing={0.75} alignItems="center">
                  {icon}
                  <span>{label}</span>
                  {count != null && (
                    <Chip label={count} size="small"
                      sx={{ height: 16, fontSize: 10, minWidth: 20, bgcolor: activeTab === i ? alpha(theme.palette.primary.main, 0.15) : alpha(theme.palette.grey[500], 0.1) }} />
                  )}
                </Stack>
              }
              sx={{ minHeight: 48, fontSize: 13, textTransform: 'none' }}
            />
          ))}
        </Tabs>
      </Paper>

      <Paper variant="outlined" sx={{ borderTop: 0, borderRadius: '0 0 8px 8px', p: 2.5 }}>
        {activeTab === 0 && (
          <TestsTab sections={sections} testCases={testCases} entries={entries} chemicals={chemicals}
            instruments={instruments} canEdit={effectiveCanEdit} onUpdateEntry={updateEntry}
            onSave={handleSave} isSaving={saveFieldMutation.isPending} onImport={() => setUploadOpen(true)} />
        )}
        {activeTab === 1 && (
          <ChemicalUsageTab wsId={id!} chemicals={chemicals} entries={entries} testCases={testCases} canEdit={effectiveCanEdit} />
        )}
        {activeTab === 2 && (
          <InstrumentUsageTab wsId={id!} instruments={instruments} entries={entries} testCases={testCases} canEdit={effectiveCanEdit} />
        )}
        {activeTab === 3 && <AttachmentsTab wsId={id!} canEdit={effectiveCanEdit} />}
        {activeTab === 4 && <CalculationsTab wsId={id!} testCases={testCases} entries={entries} />}
      </Paper>

      {/* Bottom submit bar */}
      {effectiveCanEdit && (
        <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
          <Button variant="outlined" onClick={() => navigate('/worksheets')}>Back to List</Button>
          <Button variant="contained" color="primary" startIcon={<Send />} onClick={() => setSubmitDialogOpen(true)}>
            Submit Worksheet for Review
          </Button>
        </Box>
      )}

      {/* Import dialog */}
      <UploadResultsDialog open={uploadOpen} onClose={() => setUploadOpen(false)}
        testCases={testCases.map((tc) => ({ id: tc.id, name: tc.name ?? tc.testName ?? tc.id, unit: tc.unit ?? '', specification: tc.specification ?? '' }))}
        onApply={handleImportApply} />

      {/* Submit dialog */}
      <Dialog open={submitDialogOpen} onClose={() => setSubmitDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Submit Worksheet for Review</DialogTitle>
        <DialogContent>
          {(oosCount > 0 || ootCount > 0) ? (
            <Alert severity={oosCount > 0 ? 'error' : 'warning'} sx={{ mb: 2 }}>
              {oosCount > 0 && `${oosCount} OOS result(s). `}
              {ootCount > 0 && `${ootCount} OOT result(s). `}
              These will be highlighted for the reviewer.
            </Alert>
          ) : (
            <Alert severity="success" sx={{ mb: 2 }}>All validated fields are within specification.</Alert>
          )}
          {dirtyCount > 0 && <Alert severity="warning" sx={{ mb: 2 }}>{dirtyCount} test(s) have unsaved changes. Save before submitting.</Alert>}
          <Typography variant="body2" color="text.secondary">Once submitted, this worksheet will be locked and routed for QA review.</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setSubmitDialogOpen(false)} variant="outlined">Cancel</Button>
          <Button variant="contained"
            startIcon={submitMutation.isPending ? <CircularProgress size={16} /> : <Send />}
            onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
            Confirm Submit
          </Button>
        </DialogActions>
      </Dialog>

      <WitnessDialog
        open={witnessOpen}
        stepName={witnessStep}
        onClose={() => setWitnessOpen(false)}
        onSubmit={(d) => witnessMutation.mutate(d)}
        isPending={witnessMutation.isPending}
      />

      <Snackbar open={!!snack} autoHideDuration={5000} onClose={() => setSnack('')} message={snack}
        action={<IconButton size="small" onClick={() => setSnack('')} sx={{ color: 'inherit' }}><CloseIcon sx={{ fontSize: 18 }} /></IconButton>} />
    </Box>
  );
}
