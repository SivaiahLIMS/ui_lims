import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Chip, Stack, CircularProgress,
  Alert, Divider, IconButton, TextField, Paper, alpha, useTheme,
  Dialog, DialogTitle, DialogContent, DialogActions, Tab, Tabs,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  InputAdornment, Tooltip, Card, CardContent,
} from '@mui/material';
import {
  ArrowBack, CheckCircle, Cancel, History, Assignment, AttachFile,
  Person, CalendarToday, Tag, Science, Build, Functions, Warning,
  TaskAlt, Cancel as CancelIcon, Draw, PictureAsPdf, Download,
  Print, Visibility, CompareArrows, Verified, Lock, VisibilityOff,
  RemoveRedEye,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { worksheetsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';

// ── Status config ─────────────────────────────────────────────────────────────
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
  'In Review':  { label: 'In Review',  color: 'warning' },
  Approved:     { label: 'Approved',   color: 'success' },
  Rejected:     { label: 'Rejected',   color: 'error'   },
  Submitted:    { label: 'Submitted',  color: 'info'    },
  Draft:        { label: 'Draft',      color: 'default' },
};

type ValidationStatus = 'pass' | 'fail' | 'oot' | null;

function evaluateValidation(value: string, rule: any): ValidationStatus {
  if (!rule || !value) return null;
  const num = parseFloat(value);
  if (isNaN(num)) return null;
  if (rule.type === 'range') {
    if (num >= rule.min && num <= rule.max) return 'pass';
    if (rule.ootMin != null && rule.ootMax != null && num >= rule.ootMin && num <= rule.ootMax) return 'oot';
    return 'fail';
  }
  if (rule.type === 'max') { return num <= rule.max ? 'pass' : (rule.ootMax != null && num <= rule.ootMax ? 'oot' : 'fail'); }
  if (rule.type === 'min') { return num >= rule.min ? 'pass' : (rule.ootMin != null && num >= rule.ootMin ? 'oot' : 'fail'); }
  return null;
}

const VAL_CFG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  pass: { icon: <TaskAlt sx={{ fontSize: 14 }} />, color: '#2E7D32', label: 'Pass' },
  fail: { icon: <CancelIcon sx={{ fontSize: 14 }} />, color: '#C62828', label: 'OOS'  },
  oot:  { icon: <Warning sx={{ fontSize: 14 }} />,    color: '#E65100', label: 'OOT'  },
};

// ── Executed Data Tab ─────────────────────────────────────────────────────────
function ExecutedDataTab({ testCases, sections }: { testCases: any[]; sections: any[] }) {
  const theme = useTheme();

  const renderTable = (tests: any[]) => (
    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
            {['Test / Parameter', 'Method', 'Specification', 'Result', 'Unit', 'Chemical', 'Instrument', 'Status'].map((h) => (
              <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, whiteSpace: 'nowrap' }}>{h}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {tests.map((tc: any) => {
            const val = evaluateValidation(tc.resultValue ?? '', tc.validationRule);
            const cfg = val ? VAL_CFG[val] : null;
            return (
              <TableRow key={tc.id} sx={{ bgcolor: val === 'fail' ? alpha(theme.palette.error.main, 0.03) : val === 'oot' ? alpha(theme.palette.warning.main, 0.03) : 'transparent' }}>
                <TableCell sx={{ fontWeight: 600 }}>{tc.name ?? tc.testName}</TableCell>
                <TableCell sx={{ color: 'text.secondary', fontStyle: 'italic', fontSize: 12 }}>{tc.method ?? tc.methodReference ?? '—'}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontSize: 11.5 }}>{tc.specification ?? tc.acceptanceCriteria ?? '—'}</TableCell>
                <TableCell sx={{ fontWeight: 700, color: cfg?.color ?? theme.palette.primary.dark }}>
                  {tc.resultValue != null ? String(tc.resultValue) : <em style={{ color: '#aaa' }}>—</em>}
                </TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>{tc.unit || '—'}</TableCell>
                <TableCell>{tc.chemical?.name ?? tc.chemicalName ?? '—'}</TableCell>
                <TableCell>{tc.instrument?.name ?? tc.instrumentName ?? '—'}</TableCell>
                <TableCell>
                  {cfg ? (
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: cfg.color }}>
                      {cfg.icon}
                      <Typography variant="caption" fontWeight={700} color="inherit">{cfg.label}</Typography>
                    </Stack>
                  ) : <Typography variant="caption" color="text.disabled">—</Typography>}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );

  if (sections.length > 0) {
    return (
      <Box>
        {sections.map((sec: any, i: number) => (
          <Box key={i} sx={{ mb: 3 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
              <Chip label={sec.sectionNo ?? `§${i + 1}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontWeight: 700 }} />
              <Typography variant="subtitle2" fontWeight={700}>{sec.sectionName ?? sec.name}</Typography>
            </Stack>
            {renderTable(sec.tests ?? [])}
          </Box>
        ))}
      </Box>
    );
  }

  if (testCases.length === 0) {
    return <Box sx={{ textAlign: 'center', py: 6 }}><Assignment sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No test data available.</Typography></Box>;
  }
  return renderTable(testCases);
}

// ── Chemicals Used Tab ────────────────────────────────────────────────────────
function ChemicalsUsedTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-chemicals-used', wsId],
    queryFn: () => worksheetsApi.getChemicalsUsed(Number(wsId), currentBranchId),
    retry: false,
  });
  const chemicals: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;
  if (chemicals.length === 0) return <Box sx={{ textAlign: 'center', py: 6 }}><Science sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No chemical usage recorded.</Typography></Box>;
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead><TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
          {['Chemical', 'Container', 'Quantity Used', 'UOM', 'Purpose', 'Used By', 'Used At'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>
          {chemicals.map((c: any, i: number) => (
            <TableRow key={i} hover>
              <TableCell><Stack direction="row" spacing={1} alignItems="center"><Science sx={{ fontSize: 16, color: 'text.secondary' }} /><Typography variant="body2" fontWeight={600}>{c.chemicalName ?? c.chemical?.name ?? `#${c.chemicalMasterId}`}</Typography></Stack></TableCell>
              <TableCell><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{c.containerId ?? '—'}</Typography></TableCell>
              <TableCell><Typography variant="body2" fontWeight={600}>{c.quantityUsed ?? '—'}</Typography></TableCell>
              <TableCell><Typography variant="body2" color="text.secondary">{c.uom ?? c.uomId ?? '—'}</Typography></TableCell>
              <TableCell><Typography variant="body2" color="text.secondary">{c.purpose ?? '—'}</Typography></TableCell>
              <TableCell><Typography variant="body2">{c.usedBy?.username ?? c.usedByName ?? '—'}</Typography></TableCell>
              <TableCell><Typography variant="caption" color="text.secondary">{c.usedAt ? new Date(c.usedAt).toLocaleString() : '—'}</Typography></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// ── Instruments Used Tab ──────────────────────────────────────────────────────
function InstrumentsUsedTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-instruments-used', wsId],
    queryFn: () => worksheetsApi.getInstrumentsUsed(Number(wsId), currentBranchId),
    retry: false,
  });
  const instruments: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;
  if (instruments.length === 0) return <Box sx={{ textAlign: 'center', py: 6 }}><Build sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No instrument usage recorded.</Typography></Box>;
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead><TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
          {['Instrument', 'Usage Start', 'Usage End', 'Duration', 'Used By', 'Remarks'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>
          {instruments.map((ins: any, i: number) => {
            const start = ins.usageStart ? new Date(ins.usageStart) : null;
            const end = ins.usageEnd ? new Date(ins.usageEnd) : null;
            const durMin = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : null;
            return (
              <TableRow key={i} hover>
                <TableCell><Stack direction="row" spacing={1} alignItems="center"><Build sx={{ fontSize: 16, color: 'text.secondary' }} /><Typography variant="body2" fontWeight={600}>{ins.instrumentName ?? ins.instrument?.name ?? `#${ins.instrumentId}`}</Typography></Stack></TableCell>
                <TableCell><Typography variant="caption">{start ? start.toLocaleString() : '—'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{end ? end.toLocaleString() : '—'}</Typography></TableCell>
                <TableCell>{durMin != null ? <Chip label={`${durMin} min`} size="small" sx={{ height: 18, fontSize: 10 }} /> : <Typography variant="caption" color="text.disabled">—</Typography>}</TableCell>
                <TableCell><Typography variant="body2">{ins.usedBy?.username ?? ins.usedByName ?? '—'}</Typography></TableCell>
                <TableCell><Typography variant="body2" color="text.secondary">{ins.remarks ?? '—'}</Typography></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// ── Attachments Tab ───────────────────────────────────────────────────────────
function AttachmentsReviewTab({ wsId }: { wsId: string }) {
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-attachments', wsId],
    queryFn: () => worksheetsApi.getAttachments(Number(wsId), currentBranchId),
    retry: false,
  });
  const attachments: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;
  if (attachments.length === 0) return <Box sx={{ textAlign: 'center', py: 6 }}><AttachFile sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No attachments uploaded.</Typography></Box>;
  return (
    <Stack spacing={1}>
      {attachments.map((a: any, i: number) => (
        <Paper key={i} variant="outlined" sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 1.5 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <AttachFile sx={{ color: 'text.secondary', fontSize: 20 }} />
            <Box>
              <Typography variant="body2" fontWeight={600}>{a.fileName ?? a.name ?? `Attachment #${i + 1}`}</Typography>
              <Typography variant="caption" color="text.secondary">{a.attachmentType ?? 'GENERAL'} · {a.uploadedAt ? new Date(a.uploadedAt).toLocaleString() : ''} · {a.uploadedBy?.username ?? a.uploadedByName ?? ''}</Typography>
            </Box>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

// ── Calculations Tab ──────────────────────────────────────────────────────────
function CalculationsReviewTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-results', wsId],
    queryFn: () => worksheetsApi.getResults(Number(wsId), currentBranchId),
    retry: false,
  });
  const results: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;
  if (results.length === 0) return <Box sx={{ textAlign: 'center', py: 6 }}><Functions sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No calculated results available.</Typography></Box>;
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead><TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
          {['Test / Parameter', 'Symbol', 'Calculated Value', 'Unit', 'Spec Range', 'Result', 'OOS', 'OOT'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>
          {results.map((r: any, i: number) => {
            const isOos = r.oosFlag ?? r.oos_flag ?? r.passFail === false;
            const isOot = r.ootFlag ?? r.oot_flag;
            const cfg = isOos ? VAL_CFG.fail : isOot ? VAL_CFG.oot : r.passFail === true ? VAL_CFG.pass : null;
            return (
              <TableRow key={i} sx={{ bgcolor: isOos ? alpha(theme.palette.error.main, 0.03) : isOot ? alpha(theme.palette.warning.main, 0.03) : 'transparent' }}>
                <TableCell sx={{ fontWeight: 600 }}>{r.testName ?? r.test_name ?? `#${i + 1}`}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.resultSymbol ?? r.result_symbol ?? '—'}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700, color: cfg?.color ?? 'text.primary' }}>{r.calculatedValue ?? r.calculated_value ?? '—'}</TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>{r.unit ?? '—'}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontSize: 11 }}>{r.specMin != null && r.specMax != null ? `${r.specMin} – ${r.specMax}` : '—'}</TableCell>
                <TableCell>{cfg ? <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: cfg.color }}>{cfg.icon}<Typography variant="caption" fontWeight={700} color="inherit">{cfg.label}</Typography></Stack> : <Typography variant="caption" color="text.disabled">—</Typography>}</TableCell>
                <TableCell>{isOos ? <Chip label="OOS" size="small" color="error" sx={{ height: 18 }} /> : null}</TableCell>
                <TableCell>{isOot ? <Chip label="OOT" size="small" color="warning" sx={{ height: 18 }} /> : null}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// ── Audit Trail Tab ───────────────────────────────────────────────────────────
function AuditTrailTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-audit-trail', wsId],
    queryFn: () => worksheetsApi.getAuditTrail(Number(wsId), currentBranchId),
    retry: false,
  });
  const entries: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;
  if (entries.length === 0) return <Box sx={{ textAlign: 'center', py: 6 }}><History sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} /><Typography color="text.secondary">No audit trail entries.</Typography></Box>;
  return (
    <Stack spacing={1}>
      {entries.map((e: any, i: number) => (
        <Paper key={i} variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gap={1}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Chip label={e.action ?? 'ACTION'} size="small" color="default" sx={{ height: 20, fontSize: 10, fontWeight: 700 }} />
              <Box>
                <Typography variant="body2" fontWeight={600}>{e.performedBy?.username ?? e.performedByName ?? 'System'}</Typography>
                {e.entityType && <Typography variant="caption" color="text.secondary">{e.entityType}</Typography>}
              </Box>
            </Stack>
            <Typography variant="caption" color="text.secondary">{e.performedAt ? new Date(e.performedAt).toLocaleString() : ''}</Typography>
          </Stack>
          {(e.oldValue || e.newValue) && (
            <Stack direction="row" spacing={2} sx={{ mt: 0.75 }}>
              {e.oldValue && <Typography variant="caption" color="text.secondary">Before: <strong>{e.oldValue}</strong></Typography>}
              {e.newValue && <Typography variant="caption" color="text.secondary">After: <strong>{e.newValue}</strong></Typography>}
            </Stack>
          )}
          {e.remarks && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{e.remarks}</Typography>}
        </Paper>
      ))}
    </Stack>
  );
}

// ── Original Document Tab ─────────────────────────────────────────────────────
function OriginalDocumentTab({ wsId, wsTitle, wsCode, wsData }: { wsId: string; wsTitle: string; wsCode: string; wsData: any }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-original-view', wsId],
    queryFn: () => worksheetsApi.getOriginalView(Number(wsId), currentBranchId),
    retry: false,
  });

  const originalText: string = (data as any)?.data?.originalText ?? (data as any)?.originalText ?? '';

  if (isLoading) return <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>;

  return (
    <Box>
      {/* Document-style header */}
      <Paper elevation={2} sx={{ bgcolor: '#fff', border: '1px solid #e0e0e0', borderRadius: 1, overflow: 'hidden', fontFamily: '"Times New Roman", Times, serif', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
        <Box sx={{ bgcolor: '#1a3a5c', color: '#fff', px: 5, py: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <Box>
            <Typography sx={{ fontFamily: 'inherit', fontSize: 11, letterSpacing: 2, opacity: 0.7, textTransform: 'uppercase', mb: 0.5 }}>Laboratory Information Management System</Typography>
            <Typography sx={{ fontFamily: '"Times New Roman", Times, serif', fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>Analytical Worksheet</Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontFamily: 'inherit', fontSize: 13, fontWeight: 700, opacity: 0.9 }}>{wsCode}</Typography>
          </Box>
        </Box>
        <Box sx={{ px: 5, py: 3 }}>
          <Typography sx={{ fontFamily: '"Times New Roman", Times, serif', fontSize: 18, fontWeight: 700, textAlign: 'center', mb: 2, color: '#1a1a1a' }}>{wsTitle}</Typography>
          <Divider sx={{ mb: 3, borderColor: '#1a3a5c', borderWidth: 2 }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, mb: 3, border: '1px solid #c0c0c0' }}>
            {[
              { icon: <Tag fontSize="small" />, label: 'Document No.', value: wsCode },
              { icon: <CalendarToday fontSize="small" />, label: 'Date', value: wsData?.createdAt?.split('T')[0] ?? new Date().toISOString().split('T')[0] },
              { icon: <Person fontSize="small" />, label: 'Analyst', value: wsData?.assignedTo?.username ?? wsData?.assignedToName ?? 'Unassigned' },
              { icon: <Assignment fontSize="small" />, label: 'Status', value: typeof wsData?.status === 'string' ? wsData.status : (wsData?.status?.code ?? wsData?.status?.name ?? wsData?.status?.label ?? '—') },
            ].map((item, idx) => (
              <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 1.5, borderRight: idx % 2 === 0 ? '1px solid #c0c0c0' : 'none', borderBottom: idx < 2 ? '1px solid #c0c0c0' : 'none', bgcolor: idx % 4 < 2 ? alpha('#1a3a5c', 0.03) : '#fff' }}>
                <Box sx={{ color: '#1a3a5c', display: 'flex', mt: 0.2 }}>{item.icon}</Box>
                <Box><Typography sx={{ fontSize: 10, color: '#666', textTransform: 'uppercase', letterSpacing: 0.8 }}>{item.label}</Typography><Typography sx={{ fontSize: 13, fontWeight: 600, color: '#1a1a1a' }}>{item.value}</Typography></Box>
              </Box>
            ))}
          </Box>
          {originalText ? (
            <Box>
              <Typography sx={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, color: '#1a3a5c', borderBottom: '2px solid #1a3a5c', pb: 0.5, mb: 2 }}>Original Document Content</Typography>
              <Box sx={{ p: 2.5, bgcolor: alpha(theme.palette.grey[50], 0.8), border: `1px solid ${theme.palette.divider}`, borderRadius: 1, fontFamily: '"Times New Roman", Times, serif', fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-wrap', color: '#222' }}>
                {originalText}
              </Box>
            </Box>
          ) : (
            <Alert severity="info">No original document text available for this worksheet.</Alert>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, mt: 4, mb: 2 }}>
            {['Analyst', 'Reviewer / Approver'].map((role) => (
              <Box key={role}><Typography sx={{ fontSize: 11.5, color: '#555', mb: 3 }}>{role}</Typography><Box sx={{ borderTop: '1px solid #333', mb: 1 }} /><Typography sx={{ fontSize: 11, color: '#888' }}>Signature &amp; Date</Typography></Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ borderTop: '1px solid #c0c0c0', px: 5, py: 1.5, display: 'flex', justifyContent: 'space-between', bgcolor: '#f8f8f8' }}>
          <Typography sx={{ fontSize: 10, color: '#888' }}>LIMS — Analytical Worksheet {wsCode}</Typography>
          <Typography sx={{ fontSize: 10, color: '#888' }}>Confidential — For internal use only</Typography>
          <Typography sx={{ fontSize: 10, color: '#888' }}>Page 1 of 1</Typography>
        </Box>
      </Paper>
    </Box>
  );
}

// ── Review History Section ────────────────────────────────────────────────────
function ReviewHistorySection({ wsId }: { wsId: string }) {
  const { currentBranchId } = useUIStore();
  const { data } = useQuery({
    queryKey: ['worksheet-review-history', wsId],
    queryFn: () => worksheetsApi.getReviewHistory(Number(wsId), currentBranchId),
    enabled: !!wsId,
    retry: false,
  });
  const history: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];
  if (history.length === 0) return null;
  return (
    <Box sx={{ mt: 3 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <History sx={{ color: 'text.secondary', fontSize: 20 }} />
        <Typography variant="subtitle1" fontWeight={700}>Review History</Typography>
      </Stack>
      <Stack spacing={1}>
        {history.map((h: any, i: number) => (
          <Paper key={i} variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Stack direction="row" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gap={1}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Chip label={h.action ?? h.decision ?? 'Review'} size="small"
                  color={h.action === 'APPROVED' || h.action === 'Approved' ? 'success' : h.action === 'REJECTED' || h.action === 'Rejected' ? 'error' : 'default'}
                  sx={{ height: 20, fontSize: 10 }} />
                <Typography variant="body2" fontWeight={600}>{h.reviewedBy?.username ?? h.reviewerName ?? 'Unknown'}</Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">{h.reviewedAt ? new Date(h.reviewedAt).toLocaleString() : ''}</Typography>
            </Stack>
            {h.comments && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>{h.comments}</Typography>}
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

// ── PDF Report Tab ────────────────────────────────────────────────────────────
function PDFReportTab({ wsId, wsCode, wsTitle }: { wsId: string; wsCode: string; wsTitle: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-reports', wsId],
    queryFn: () => worksheetsApi.getReports ? worksheetsApi.getReports(Number(wsId), currentBranchId) : Promise.resolve([]),
    retry: false,
  });
  const reports: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];

  const generateMutation = useMutation({
    mutationFn: () => worksheetsApi.generateReport ? worksheetsApi.generateReport(Number(wsId), currentBranchId) : Promise.reject(new Error('Not implemented')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['worksheet-reports', wsId] }),
  });

  const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error'> = {
    GENERATED: 'success', PENDING: 'warning', FAILED: 'error',
  };

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>PDF Reports</Typography>
          <Typography variant="caption" color="text.secondary">Generate and download controlled PDF reports for this worksheet</Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={generateMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <PictureAsPdf />}
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
        >
          Generate PDF
        </Button>
      </Stack>

      {generateMutation.isError && (
        <Alert severity="warning" sx={{ mb: 2 }}>PDF generation is handled by the backend. The report will appear in the list once generated.</Alert>
      )}

      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>
      ) : reports.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2, borderStyle: 'dashed' }}>
          <PictureAsPdf sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography variant="subtitle2" fontWeight={600} color="text.secondary">No reports generated yet</Typography>
          <Typography variant="caption" color="text.disabled">Click "Generate PDF" to create a controlled copy</Typography>
        </Paper>
      ) : (
        <Stack spacing={1.5}>
          {reports.map((r: any, i: number) => (
            <Paper key={i} variant="outlined" sx={{ p: 2, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Box sx={{ width: 40, height: 40, borderRadius: 1.5, bgcolor: alpha(theme.palette.error.main, 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PictureAsPdf sx={{ color: 'error.main', fontSize: 22 }} />
                </Box>
                <Box>
                  <Typography variant="body2" fontWeight={700}>{r.reportNo ?? r.fileName ?? `Report #${i + 1}`}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Generated: {r.generatedAt ? new Date(r.generatedAt).toLocaleString() : '—'} · By: {r.generatedBy?.username ?? r.generatedByName ?? '—'}
                  </Typography>
                </Box>
                <Chip label={r.status ?? 'GENERATED'} size="small" color={STATUS_COLOR[r.status ?? 'GENERATED'] ?? 'default'} />
              </Stack>
              <Stack direction="row" spacing={1}>
                <Tooltip title="Preview"><IconButton size="small"><Visibility /></IconButton></Tooltip>
                <Tooltip title="Download"><IconButton size="small" onClick={() => { if (r.fileUrl) window.open(r.fileUrl, '_blank'); }}><Download /></IconButton></Tooltip>
                <Tooltip title="Print Controlled Copy"><IconButton size="small"><Print /></IconButton></Tooltip>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {/* Controlled copy watermark notice */}
      <Alert severity="info" icon={<Lock sx={{ fontSize: 16 }} />} sx={{ mt: 2, borderRadius: 1.5 }}>
        <Typography variant="caption">
          PDF reports are digitally signed and watermarked as controlled copies. Each copy is uniquely numbered ({wsCode}).
        </Typography>
      </Alert>
    </Box>
  );
}

// ── Version Compare Tab ───────────────────────────────────────────────────────
function VersionCompareTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const [fromVersion, setFromVersion] = useState('1');
  const [toVersion, setToVersion] = useState('2');

  const { data: versionsData } = useQuery({
    queryKey: ['worksheet-template-versions', wsId],
    queryFn: () => worksheetsApi.getTemplateVersions ? worksheetsApi.getTemplateVersions(Number(wsId), currentBranchId) : Promise.resolve([]),
    retry: false,
  });
  const versions: any[] = Array.isArray(versionsData) ? versionsData : [];

  const { data: compareData, isLoading, refetch } = useQuery({
    queryKey: ['worksheet-version-compare', wsId, fromVersion, toVersion],
    queryFn: () => worksheetsApi.compareVersions ? worksheetsApi.compareVersions(Number(wsId), Number(fromVersion), Number(toVersion), currentBranchId) : Promise.resolve(null),
    enabled: false,
    retry: false,
  });

  const changes: any[] = (compareData as any)?.changes ?? [];

  const CHANGE_COLOR: Record<string, { bg: string; border: string; chip: 'success' | 'error' | 'warning' }> = {
    ADDED:    { bg: alpha('#2e7d32', 0.04), border: alpha('#2e7d32', 0.2), chip: 'success' },
    REMOVED:  { bg: alpha('#c62828', 0.04), border: alpha('#c62828', 0.2), chip: 'error' },
    MODIFIED: { bg: alpha('#e65100', 0.04), border: alpha('#e65100', 0.2), chip: 'warning' },
  };

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>Version Comparison</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        Compare template versions to identify what changed between revisions
      </Typography>

      <Stack direction="row" spacing={2} alignItems="flex-end" sx={{ mb: 3 }}>
        <TextField
          label="From Version" size="small" type="number" value={fromVersion}
          onChange={(e) => setFromVersion(e.target.value)} sx={{ width: 140 }}
        />
        <CompareArrows sx={{ color: 'text.secondary', mb: 0.5 }} />
        <TextField
          label="To Version" size="small" type="number" value={toVersion}
          onChange={(e) => setToVersion(e.target.value)} sx={{ width: 140 }}
        />
        <Button variant="outlined" startIcon={isLoading ? <CircularProgress size={14} /> : <CompareArrows />}
          onClick={() => refetch()} disabled={isLoading}>
          Compare
        </Button>
      </Stack>

      {versions.length > 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Available versions: {versions.map((v: any) => `v${v.versionNumber ?? v.version}`).join(', ')}
        </Alert>
      )}

      {changes.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderRadius: 2, borderStyle: 'dashed' }}>
          <CompareArrows sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
          <Typography variant="subtitle2" fontWeight={600} color="text.secondary">Select versions and click Compare</Typography>
          <Typography variant="caption" color="text.disabled">Differences will appear here</Typography>
        </Paper>
      ) : (
        <Stack spacing={1.5}>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            {changes.length} change{changes.length !== 1 ? 's' : ''} found between v{fromVersion} and v{toVersion}
          </Typography>
          {changes.map((c: any, i: number) => {
            const cfg = CHANGE_COLOR[c.changeType ?? 'MODIFIED'];
            return (
              <Paper key={i} variant="outlined" sx={{ p: 2, borderRadius: 1.5, bgcolor: cfg.bg, borderColor: cfg.border }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                  <Stack spacing={0.5}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip label={c.changeType ?? 'MODIFIED'} size="small" color={cfg.chip} />
                      <Typography variant="body2" fontWeight={700}>{c.section}</Typography>
                      <Typography variant="caption" color="text.secondary">— {c.field}</Typography>
                    </Stack>
                    {c.oldValue !== undefined && (
                      <Typography variant="caption" color="text.secondary">
                        Before: <strong style={{ fontFamily: 'monospace' }}>{c.oldValue}</strong>
                      </Typography>
                    )}
                    {c.newValue !== undefined && (
                      <Typography variant="caption" color="text.primary">
                        After: <strong style={{ fontFamily: 'monospace' }}>{c.newValue}</strong>
                      </Typography>
                    )}
                  </Stack>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

// ── Witness History Tab ───────────────────────────────────────────────────────
function WitnessHistoryTab({ wsId }: { wsId: string }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { data, isLoading } = useQuery({
    queryKey: ['worksheet-witnesses', wsId],
    queryFn: () => worksheetsApi.getWitnesses ? worksheetsApi.getWitnesses(Number(wsId), currentBranchId) : Promise.resolve([]),
    retry: false,
  });
  const witnesses: any[] = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? (data as any) : [];

  if (isLoading) return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress /></Box>;

  if (witnesses.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Verified sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
        <Typography color="text.secondary">No witness records for this worksheet.</Typography>
      </Box>
    );
  }

  return (
    <Stack spacing={1.5}>
      {witnesses.map((w: any, i: number) => (
        <Paper key={i} variant="outlined" sx={{ p: 2, borderRadius: 1.5, border: `1px solid ${alpha(theme.palette.success.main, 0.25)}`, bgcolor: alpha(theme.palette.success.main, 0.02) }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1}>
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Verified sx={{ color: 'success.main', fontSize: 18 }} />
                <Typography variant="body2" fontWeight={700}>Witnessed by: {w.witnessedBy?.username ?? w.witnessedByName ?? '—'}</Typography>
                <Chip label={w.action ?? 'WITNESS'} size="small" color="success" sx={{ height: 18, fontSize: 10 }} />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Performed by: {w.performedBy?.username ?? w.performedByName ?? '—'} · {w.witnessedAt ? new Date(w.witnessedAt).toLocaleString() : '—'}
              </Typography>
              {w.meaning && <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>{w.meaning}</Typography>}
              {w.remarks && <Typography variant="caption" color="text.secondary">{w.remarks}</Typography>}
            </Stack>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

// ── E-Sign Dialog ─────────────────────────────────────────────────────────────
function ESignDialog({
  open, onClose, onConfirm, title, action, meaning, isPending,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: { username: string; password: string; meaning: string; reason: string }) => void;
  title: string;
  action: string;
  meaning: string;
  isPending: boolean;
}) {
  const [form, setForm] = useState({ username: '', password: '', meaning, reason: '' });
  const [showPassword, setShowPassword] = useState(false);
  const { user } = useAuthStore();

  React.useEffect(() => {
    if (open) setForm({ username: user?.email?.split('@')[0] ?? user?.username ?? '', password: '', meaning, reason: '' });
  }, [open, meaning, user]);

  const canSubmit = form.username.trim() && form.password.trim() && form.meaning.trim() && form.reason.trim();

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={{ width: 36, height: 36, borderRadius: 1.5, bgcolor: alpha('#1565C0', 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Draw sx={{ color: 'primary.main', fontSize: 20 }} />
          </Box>
          <Box>
            <Typography fontWeight={700}>{title}</Typography>
            <Typography variant="caption" color="text.secondary">Electronic Signature — FDA 21 CFR Part 11 Compliant</Typography>
          </Box>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Alert severity="info" sx={{ mb: 2.5, borderRadius: 1.5 }}>
          <Typography variant="caption">
            By signing, you confirm: <strong>{action}</strong>. This action is legally binding and will be permanently recorded in the audit trail.
          </Typography>
        </Alert>
        <Stack spacing={2}>
          <TextField
            label="Username"
            size="small" fullWidth required
            value={form.username}
            onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Person sx={{ fontSize: 18, color: 'text.secondary' }} /></InputAdornment> } }}
          />
          <TextField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            size="small" fullWidth required
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            slotProps={{ input: {
              startAdornment: <InputAdornment position="start"><Lock sx={{ fontSize: 18, color: 'text.secondary' }} /></InputAdornment>,
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setShowPassword((v) => !v)}>
                    {showPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <RemoveRedEye sx={{ fontSize: 18 }} />}
                  </IconButton>
                </InputAdornment>
              ),
            } }}
          />
          <TextField
            label="Meaning of Signature"
            size="small" fullWidth required
            value={form.meaning}
            onChange={(e) => setForm((p) => ({ ...p, meaning: e.target.value }))}
            placeholder="e.g. I approve this worksheet as compliant"
          />
          <TextField
            label="Reason / Justification"
            size="small" fullWidth required multiline minRows={2}
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            placeholder="Provide your reason for this action"
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={onClose} variant="outlined">Cancel</Button>
        <Button
          variant="contained"
          startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : <Draw />}
          onClick={() => onConfirm(form)}
          disabled={!canSubmit || isPending}
        >
          Sign & {action.split(' ')[0]}
        </Button>
      </DialogActions>
    </Dialog>
  );
}


// ── Main Page ─────────────────────────────────────────────────────────────────
export default function WorksheetReviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const { hasPermission } = useAuthStore();
  const queryClient = useQueryClient();

  const canReview = hasPermission('WORKSHEET_REVIEW') || hasPermission('WORKSHEET_APPROVE');

  const [activeTab, setActiveTab] = useState(0);
  const [approveESignOpen, setApproveESignOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState('');

  const { data: worksheet, isLoading: wsLoading, isError: wsError } = useQuery({
    queryKey: ['worksheet', id],
    queryFn: () => worksheetsApi.getById(Number(id), currentBranchId),
    enabled: !!id,
    retry: false,
  });

  const { data: execData } = useQuery({
    queryKey: ['worksheet-execution', id],
    queryFn: () => worksheetsApi.getExecutionData(Number(id), currentBranchId),
    enabled: !!id,
    retry: false,
  });

  const approveMutation = useMutation({
    mutationFn: (eSign: { username: string; password: string; meaning: string; reason: string }) =>
      worksheetsApi.approve(Number(id), { comments: eSign.reason, eSignature: eSign }, currentBranchId),
    onSuccess: () => {
      setApproveESignOpen(false);
      queryClient.invalidateQueries({ queryKey: ['worksheet', id] });
      queryClient.invalidateQueries({ queryKey: ['worksheet-review-history', id] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => worksheetsApi.reject(Number(id), { comments: reviewComment }, currentBranchId),
    onSuccess: () => {
      setRejectDialogOpen(false);
      setReviewComment('');
      queryClient.invalidateQueries({ queryKey: ['worksheet', id] });
      queryClient.invalidateQueries({ queryKey: ['worksheet-review-history', id] });
    },
  });

  const wsData = (worksheet as any) ?? null;
  const wsTitle = wsData?.title ?? wsData?.name ?? `Worksheet #${id}`;
  const rawStatus = wsData?.status;
  const wsStatus: string = typeof rawStatus === 'string' ? rawStatus : (rawStatus?.code ?? rawStatus?.name ?? rawStatus?.label ?? String(rawStatus ?? 'In Review'));
  const wsCode = wsData?.worksheetCode ?? wsData?.code ?? `WS-${id}`;
  const statusCfg = STATUS_CONFIG[wsStatus] ?? { label: wsStatus, color: 'default' as const };
  const isFinalized = ['Approved', 'APPROVED', 'Rejected', 'REJECTED', 'CLOSED'].includes(wsStatus);

  const raw = (execData as any) ?? {};
  const sections: any[] = Array.isArray(raw.sections) ? raw.sections : [];
  const testCases: any[] = Array.isArray(raw.testCases)
    ? raw.testCases.map((tc: any) => ({ ...tc, id: String(tc.id ?? tc.testCaseId), name: tc.name ?? tc.testName ?? 'Test' }))
    : sections.flatMap((s: any) => (s.tests ?? []).map((t: any) => ({ ...t, id: String(t.id ?? t.testId) })));

  const TABS = [
    { label: 'Original Document', icon: <Assignment sx={{ fontSize: 16 }} /> },
    { label: 'Executed Data',     icon: <Assignment sx={{ fontSize: 16 }} /> },
    { label: 'Chemicals Used',    icon: <Science sx={{ fontSize: 16 }} /> },
    { label: 'Instruments Used',  icon: <Build sx={{ fontSize: 16 }} /> },
    { label: 'Attachments',       icon: <AttachFile sx={{ fontSize: 16 }} /> },
    { label: 'Calculations',      icon: <Functions sx={{ fontSize: 16 }} /> },
    { label: 'PDF Report',        icon: <PictureAsPdf sx={{ fontSize: 16 }} /> },
    { label: 'Version Compare',   icon: <CompareArrows sx={{ fontSize: 16 }} /> },
    { label: 'Witnesses',         icon: <Verified sx={{ fontSize: 16 }} /> },
    { label: 'Audit Trail',       icon: <History sx={{ fontSize: 16 }} /> },
  ];

  if (wsLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" spacing={2} alignItems="flex-start" sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/worksheets')} size="small" sx={{ color: 'text.secondary', mt: 0.5 }}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="overline" sx={{ letterSpacing: 1.5, color: 'text.secondary' }}>Worksheet Review</Typography>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ mt: 0.25 }}>
            <Typography variant="h5" fontWeight={700}>{wsTitle}</Typography>
            <Chip label={wsCode} size="small" variant="outlined" sx={{ fontWeight: 600, fontFamily: 'monospace' }} />
            <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
          </Stack>
          {wsData?.assignedTo && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Analyst: {wsData.assignedTo?.username ?? wsData.assignedTo?.name ?? (typeof wsData.assignedTo === 'string' ? wsData.assignedTo : null)}
            </Typography>
          )}
        </Box>
        {canReview && !isFinalized && (
          <Stack direction="row" spacing={1.5} flexShrink={0}>
            <Button variant="outlined" color="error" startIcon={<Cancel />} size="small" onClick={() => setRejectDialogOpen(true)}>Reject</Button>
            <Button variant="contained" color="success" startIcon={<Draw />} size="small" onClick={() => setApproveESignOpen(true)}>
              Sign &amp; Approve
            </Button>
          </Stack>
        )}
        {isFinalized && (
          <Chip
            label={wsStatus === 'APPROVED' || wsStatus === 'Approved' ? 'Approved' : 'Rejected'}
            color={wsStatus === 'APPROVED' || wsStatus === 'Approved' ? 'success' : 'error'}
            icon={wsStatus === 'APPROVED' || wsStatus === 'Approved' ? <Verified sx={{ fontSize: 16 }} /> : undefined}
          />
        )}
      </Stack>

      {wsError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load worksheet from server.</Alert>}

      <Paper variant="outlined" sx={{ mb: 0, borderBottom: 0, borderRadius: '8px 8px 0 0' }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 2 }}>
          {TABS.map(({ label, icon }, i) => (
            <Tab key={i} value={i}
              label={<Stack direction="row" spacing={0.75} alignItems="center">{icon}<span>{label}</span></Stack>}
              sx={{ minHeight: 48, fontSize: 13, textTransform: 'none' }} />
          ))}
        </Tabs>
      </Paper>

      <Paper variant="outlined" sx={{ borderTop: 0, borderRadius: '0 0 8px 8px', p: 2.5 }}>
        {activeTab === 0 && <OriginalDocumentTab wsId={id!} wsTitle={wsTitle} wsCode={wsCode} wsData={wsData} />}
        {activeTab === 1 && <ExecutedDataTab testCases={testCases} sections={sections} />}
        {activeTab === 2 && <ChemicalsUsedTab wsId={id!} />}
        {activeTab === 3 && <InstrumentsUsedTab wsId={id!} />}
        {activeTab === 4 && <AttachmentsReviewTab wsId={id!} />}
        {activeTab === 5 && <CalculationsReviewTab wsId={id!} />}
        {activeTab === 6 && <PDFReportTab wsId={id!} wsCode={wsCode} wsTitle={wsTitle} />}
        {activeTab === 7 && <VersionCompareTab wsId={id!} />}
        {activeTab === 8 && <WitnessHistoryTab wsId={id!} />}
        {activeTab === 9 && <AuditTrailTab wsId={id!} />}
      </Paper>

      <ReviewHistorySection wsId={id!} />

      <ESignDialog
        open={approveESignOpen}
        onClose={() => setApproveESignOpen(false)}
        onConfirm={(data) => approveMutation.mutate(data)}
        title="Approve Worksheet"
        action={`Approve worksheet ${wsCode}`}
        meaning={`I approve worksheet ${wsCode} confirming all test results are satisfactory and comply with specifications.`}
        isPending={approveMutation.isPending}
      />

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onClose={() => setRejectDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Reject Worksheet</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Rejecting <strong>{wsCode}</strong>. Please provide a reason.
          </Typography>
          <TextField label="Reason for rejection" multiline minRows={3} fullWidth required size="small"
            value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button onClick={() => setRejectDialogOpen(false)} variant="outlined">Cancel</Button>
          <Button variant="contained" color="error"
            startIcon={rejectMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <Cancel />}
            onClick={() => rejectMutation.mutate()} disabled={rejectMutation.isPending || !reviewComment.trim()}>
            Confirm Rejection
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
