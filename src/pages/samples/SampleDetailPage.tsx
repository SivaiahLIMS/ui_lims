import React, { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Box, Card, Typography, Stack, Button, Chip, CircularProgress,
  Alert, Tab, Tabs, alpha, useTheme, IconButton, Divider,
  Table, TableBody, TableCell, TableHead, TableRow, Tooltip,
} from '@mui/material';
import {
  ArrowBack, Science, Assignment, Edit, Biotech,
  CheckCircle, Cancel, History, AttachFile, Pending,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { samplesApi, worksheetsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

const STATUS_CHIP: Record<string, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  REGISTERED:    'default',
  IN_TESTING:    'info',
  PENDING_REVIEW:'warning',
  APPROVED:      'success',
  REJECTED:      'error',
  CANCELLED:     'error',
};

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({ sample }: { sample: any }) {
  const theme = useTheme();

  const fields = [
    { label: 'AR Number',         value: sample.arNumber },
    { label: 'Sample No',         value: sample.sampleNo },
    { label: 'Product',           value: sample.productName },
    { label: 'Batch No',          value: sample.batchNo },
    { label: 'Sample Type',       value: sample.sampleType },
    { label: 'Quantity',          value: sample.quantity ? `${sample.quantity} ${sample.unit ?? ''}`.trim() : '—' },
    { label: 'Priority',          value: sample.priority ?? 'NORMAL' },
    { label: 'Received Date',     value: sample.receivedDate ?? '—' },
    { label: 'Due Date',          value: sample.dueDate ?? '—' },
    { label: 'Manufacturing Date',value: sample.mfgDate ?? '—' },
    { label: 'Expiry Date',       value: sample.expiryDate ?? '—' },
    { label: 'Storage Location',  value: sample.storageLocation ?? '—' },
    { label: 'Received By',       value: sample.receivedBy ?? '—' },
  ];

  return (
    <Box>
      <Card sx={{ p: 2.5, mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Sample Information</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
          {fields.map(({ label, value }) => (
            <Box key={label}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>{label}</Typography>
              <Typography variant="body2" fontWeight={value === '—' ? 400 : 500} color={value === '—' ? 'text.disabled' : 'text.primary'}>
                {value || '—'}
              </Typography>
            </Box>
          ))}
        </Box>
      </Card>

      {sample.remarks && (
        <Card sx={{ p: 2.5 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Remarks</Typography>
          <Typography variant="body2" color="text.secondary">{sample.remarks}</Typography>
        </Card>
      )}
    </Box>
  );
}

// ─── Worksheets Tab ───────────────────────────────────────────────────────────
function WorksheetsTab({ sampleId }: { sampleId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['sample-worksheets', sampleId, currentBranchId],
    queryFn: () => samplesApi.listWorksheets(sampleId, currentBranchId),
    enabled: Number.isFinite(sampleId),
    retry: false,
  });

  const worksheets: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();

  const generateMutation = useMutation({
    mutationFn: () => samplesApi.generateWorksheet(sampleId, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sample-worksheets', sampleId] }),
  });

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Worksheets</Typography>
        <Button size="small" variant="contained" startIcon={<Science />}
          disabled={generateMutation.isPending}
          onClick={() => generateMutation.mutate()}>
          Generate Worksheet
        </Button>
      </Stack>

      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>
      ) : worksheets.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
          <Science sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>No worksheets generated yet.</Typography>
          <Button variant="outlined" size="small" startIcon={<Science />}
            disabled={generateMutation.isPending}
            onClick={() => generateMutation.mutate()}>
            Generate First Worksheet
          </Button>
        </Card>
      ) : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Worksheet No', 'Template', 'Analyst', 'Status', 'Created', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {worksheets.map((w: any) => {
                const wId = Number(w.id ?? w.worksheetId);
                const canNavigate = Number.isFinite(wId);
                return (
                  <TableRow
                    key={wId}
                    hover
                    sx={{ cursor: canNavigate ? 'pointer' : 'default' }}
                    onClick={() => canNavigate && navigate(`/worksheets/${wId}/execute`)}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main', textDecoration: canNavigate ? 'underline' : 'none' }}>
                        {w.worksheetNo ?? w.code ?? `WS-${wId}`}
                      </Typography>
                    </TableCell>
                    <TableCell><Typography variant="body2">{w.templateName ?? w.template?.name ?? '—'}</Typography></TableCell>
                    <TableCell><Typography variant="body2">{w.analystName ?? w.analyst?.username ?? '—'}</Typography></TableCell>
                    <TableCell>
                      <Chip label={(w.status ?? '—').replace(/_/g, ' ')} size="small"
                        color={w.status === 'APPROVED' ? 'success' : w.status === 'REJECTED' ? 'error' : 'default'}
                        sx={{ height: 20, fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{w.createdAt?.split('T')[0] ?? '—'}</Typography>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {canNavigate && (
                        <Button size="small" variant="text" onClick={() => navigate(`/worksheets/${wId}/execute`)}>
                          Open
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </Box>
  );
}

// ─── Audit Tab ────────────────────────────────────────────────────────────────
function AuditTab({ sampleId }: { sampleId: number }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();

  const { data, isLoading } = useQuery({
    queryKey: ['sample-audit', sampleId, currentBranchId],
    queryFn: () => samplesApi.getAuditTrail(sampleId, currentBranchId),
    enabled: Number.isFinite(sampleId),
    retry: false,
  });

  const events: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Audit Trail</Typography>
      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>
      ) : events.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center', border: '1px dashed', borderColor: 'divider' }}>
          <History sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" color="text.secondary">No audit events recorded yet.</Typography>
        </Card>
      ) : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Timestamp', 'Action', 'User', 'Details'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {events.map((e: any, i: number) => (
                <TableRow key={i} hover>
                  <TableCell><Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{e.timestamp ?? e.createdAt ?? '—'}</Typography></TableCell>
                  <TableCell><Chip label={e.action ?? e.event ?? '—'} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} /></TableCell>
                  <TableCell><Typography variant="body2">{e.user?.username ?? e.performedBy ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{e.details ?? e.remarks ?? '—'}</Typography></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </Box>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SampleDetailPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const parsedId = id ? Number(id) : NaN;
  const validId = Number.isFinite(parsedId);

  const TAB_MAP: Record<string, number> = { overview: 0, worksheets: 1, results: 2, attachments: 3, audit: 4 };
  const TAB_KEYS = ['overview', 'worksheets', 'results', 'attachments', 'audit'];
  const activeTab = TAB_MAP[searchParams.get('tab') ?? ''] ?? 0;
  const setActiveTab = (idx: number) => setSearchParams({ tab: TAB_KEYS[idx] ?? 'overview' }, { replace: true });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['sample', parsedId, currentBranchId],
    queryFn: () => samplesApi.getById(parsedId, currentBranchId),
    enabled: validId,
    retry: false,
  });

  if (!validId) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">Invalid sample route. Sample ID is missing or invalid.</Alert>
        <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/samples')}>
          Back to Samples
        </Button>
      </Box>
    );
  }

  if (isLoading) return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <CircularProgress />
    </Box>
  );

  if (isError) return (
    <Box sx={{ p: 3 }}>
      <Alert severity="warning">Could not load sample details.</Alert>
      <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/samples')}>
        Back to Samples
      </Button>
    </Box>
  );

  const raw = (data as any)?.data ?? data;
  const sample = {
    id:            parsedId,
    arNumber:      raw?.arNumber ?? raw?.ar_number ?? `AR-${String(parsedId).padStart(6, '0')}`,
    sampleNo:      raw?.sampleNo ?? raw?.sampleCode ?? raw?.code ?? `SM-${parsedId}`,
    productName:   raw?.productName ?? raw?.product?.name ?? '—',
    batchNo:       raw?.batchNo ?? raw?.batchNumber ?? '—',
    sampleType:    raw?.sampleType ?? raw?.type ?? '—',
    status:        raw?.status ?? 'REGISTERED',
    quantity:      raw?.quantity,
    unit:          raw?.unit,
    receivedDate:  raw?.receivedDate ?? raw?.receivedAt?.split('T')[0] ?? '—',
    dueDate:       raw?.dueDate ?? '—',
    mfgDate:       raw?.mfgDate ?? raw?.manufacturingDate ?? '—',
    expiryDate:    raw?.expiryDate ?? '—',
    storageLocation: raw?.storageLocation ?? '—',
    priority:      raw?.priority ?? 'NORMAL',
    receivedBy:    raw?.receivedBy?.username ?? raw?.receivedByName ?? '—',
    remarks:       raw?.remarks ?? '',
  };

  const statusColor = STATUS_CHIP[sample.status] ?? 'default';

  const PRIORITY_COLOR: Record<string, string> = {
    URGENT: theme.palette.error.main,
    HIGH:   theme.palette.warning.main,
    NORMAL: theme.palette.text.secondary,
    LOW:    theme.palette.text.disabled,
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="flex-start" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/samples')} sx={{ mt: 0.5 }}>
          <ArrowBack />
        </IconButton>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={1.5} flexWrap="wrap">
            <Typography variant="h5" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{sample.arNumber}</Typography>
            <Chip label={sample.status.replace(/_/g, ' ')} color={statusColor} size="small" sx={{ fontWeight: 700 }} />
            {sample.priority !== 'NORMAL' && (
              <Chip
                label={sample.priority}
                size="small"
                variant="outlined"
                sx={{ color: PRIORITY_COLOR[sample.priority], borderColor: PRIORITY_COLOR[sample.priority], fontWeight: 700 }}
              />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {sample.productName} &middot; Batch {sample.batchNo} &middot; {sample.sampleType}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} flexShrink={0}>
          <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => navigate(`/samples/${parsedId}/edit`)}>
            Edit
          </Button>
          <Button size="small" variant="contained" startIcon={<Science />}
            onClick={() => navigate(`/samples/${parsedId}?tab=worksheets`)}>
            Worksheets
          </Button>
        </Stack>
      </Stack>

      {/* Tabs */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ minHeight: 44 }}>
            {[
              { label: 'Overview',    icon: <Biotech sx={{ fontSize: 16 }} /> },
              { label: 'Worksheets',  icon: <Assignment sx={{ fontSize: 16 }} /> },
              { label: 'Results',     icon: <CheckCircle sx={{ fontSize: 16 }} /> },
              { label: 'Attachments', icon: <AttachFile sx={{ fontSize: 16 }} /> },
              { label: 'Audit Trail', icon: <History sx={{ fontSize: 16 }} /> },
            ].map((t, i) => (
              <Tab key={t.label} label={t.label} icon={t.icon} iconPosition="start"
                sx={{ minHeight: 44, py: 0, fontSize: 13, gap: 0.5 }} />
            ))}
          </Tabs>
        </Box>

        <Box sx={{ p: 2.5 }}>
          {activeTab === 0 && <OverviewTab sample={sample} />}
          {activeTab === 1 && <WorksheetsTab sampleId={parsedId} />}
          {activeTab === 2 && (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <CheckCircle sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
              <Typography color="text.secondary">Results will appear here once worksheets are completed.</Typography>
            </Box>
          )}
          {activeTab === 3 && (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <AttachFile sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
              <Typography color="text.secondary">No attachments yet.</Typography>
            </Box>
          )}
          {activeTab === 4 && <AuditTab sampleId={parsedId} />}
        </Box>
      </Card>
    </Box>
  );
}
