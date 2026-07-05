import React, { useState } from 'react';
import {
  Box, Button, Typography, Chip, Stack, CircularProgress,
  Alert, Paper, Table, TableRow, TableCell, TableBody,
  Divider, alpha, useTheme, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
} from '@mui/material';
import {
  ArrowBack, CheckCircle, Cancel, Assignment, LocalShipping,
  Science, Refresh, HourglassTop, Person,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { chemicalRequestsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrapObj(res: any): any {
  return res?.data ?? res;
}

const STATUS_COLOR: Record<string, 'default' | 'warning' | 'success' | 'error' | 'info'> = {
  DRAFT: 'default',
  RAISED: 'info',
  APPROVED: 'success',
  REJECTED: 'error',
  PARTIALLY_DISTRIBUTED: 'warning',
  DISTRIBUTED: 'success',
  CANCELLED: 'default',
};
const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft', RAISED: 'Pending Approval', APPROVED: 'Approved',
  REJECTED: 'Rejected', PARTIALLY_DISTRIBUTED: 'Partially Distributed',
  DISTRIBUTED: 'Distributed', CANCELLED: 'Cancelled',
};

// ─── Approval Dialog ──────────────────────────────────────────────────────────
function ApproveRejectDialog({ request, open, onClose, branchId }: {
  request: any; open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<'approve' | 'reject'>('approve');
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => mode === 'approve'
      ? chemicalRequestsApi.approve(request?.id, {}, branchId)
      : chemicalRequestsApi.reject(request?.id, { rejectionReason: reason }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-request', String(request?.id)] });
      qc.invalidateQueries({ queryKey: ['chem-requests'] });
      onClose();
      setReason('');
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1}>
          {mode === 'approve'
            ? <CheckCircle sx={{ color: 'success.main' }} />
            : <Cancel sx={{ color: 'error.main' }} />}
          <Typography variant="h6" fontWeight={700}>
            {mode === 'approve' ? 'Approve Request' : 'Reject Request'}
          </Typography>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Typography variant="body2" fontWeight={600}>
              {request?.requestNo ?? `REQ-${request?.id}`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {request?.chemicalName ?? '—'} · {request?.requestedQuantity} {request?.requestedUom}
            </Typography>
          </Paper>

          {/* Mode switcher */}
          <Stack direction="row" spacing={1}>
            <Button size="small" fullWidth
              variant={mode === 'approve' ? 'contained' : 'outlined'}
              color="success" onClick={() => setMode('approve')} startIcon={<CheckCircle />}>
              Approve
            </Button>
            <Button size="small" fullWidth
              variant={mode === 'reject' ? 'contained' : 'outlined'}
              color="error" onClick={() => setMode('reject')} startIcon={<Cancel />}>
              Reject
            </Button>
          </Stack>

          {mode === 'reject' && (
            <TextField size="small" label="Rejection Reason" fullWidth multiline minRows={3} required
              value={reason} onChange={(e) => setReason(e.target.value)} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button
          variant="contained"
          color={mode === 'approve' ? 'success' : 'error'}
          size="small"
          disabled={(mode === 'reject' && !reason.trim()) || mutation.isPending}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Processing…' : mode === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
        </Button>
      </DialogActions>
      {mutation.isError && (
        <Alert severity="error" sx={{ mx: 3, mb: 2 }}>
          {(mutation.error as Error)?.message ?? 'Action failed'}
        </Alert>
      )}
    </Dialog>
  );
}

// ─── Workflow Steps ───────────────────────────────────────────────────────────
function WorkflowSteps({ request }: { request: any }) {
  const theme = useTheme();
  const status = request.status;

  const steps = [
    {
      key: 'RAISED',
      label: 'Request Raised',
      icon: <Assignment sx={{ fontSize: 18 }} />,
      active: true,
      timestamp: request.raisedAt,
      by: request.raisedByName ?? request.raisedBy,
    },
    {
      key: 'APPROVED',
      label: status === 'REJECTED' ? 'Rejected' : 'Approved',
      icon: status === 'REJECTED'
        ? <Cancel sx={{ fontSize: 18 }} />
        : <CheckCircle sx={{ fontSize: 18 }} />,
      active: ['APPROVED', 'REJECTED', 'PARTIALLY_DISTRIBUTED', 'DISTRIBUTED'].includes(status),
      error: status === 'REJECTED',
      timestamp: request.approvedAt ?? request.rejectedAt,
      by: request.approvedByName ?? request.rejectedByName,
      note: request.rejectionReason,
    },
    {
      key: 'DISTRIBUTED',
      label: status === 'PARTIALLY_DISTRIBUTED' ? 'Partially Distributed' : 'Distributed',
      icon: <LocalShipping sx={{ fontSize: 18 }} />,
      active: ['PARTIALLY_DISTRIBUTED', 'DISTRIBUTED'].includes(status),
      timestamp: request.distributedAt,
      by: request.issuedByName,
    },
  ];

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Request Workflow</Typography>
      <Stack spacing={0}>
        {steps.map((step, i) => (
          <Stack key={step.key} direction="row" spacing={2} alignItems="flex-start">
            {/* Timeline connector */}
            <Stack alignItems="center" sx={{ pt: 0.5 }}>
              <Box sx={{
                width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: step.active
                  ? step.error ? alpha(theme.palette.error.main, 0.12) : alpha(theme.palette.success.main, 0.12)
                  : alpha(theme.palette.grey[500], 0.1),
                color: step.active
                  ? step.error ? 'error.main' : 'success.main'
                  : 'text.disabled',
              }}>
                {step.icon}
              </Box>
              {i < steps.length - 1 && (
                <Box sx={{ width: 2, flex: 1, minHeight: 20, bgcolor: step.active ? alpha(theme.palette.success.main, 0.3) : 'divider', my: 0.5 }} />
              )}
            </Stack>

            <Box sx={{ pb: 2.5, flex: 1 }}>
              <Typography variant="body2" fontWeight={700}
                color={step.active ? (step.error ? 'error.main' : 'text.primary') : 'text.disabled'}>
                {step.label}
              </Typography>
              {step.timestamp && (
                <Typography variant="caption" color="text.secondary">
                  {new Date(step.timestamp).toLocaleString()}
                </Typography>
              )}
              {step.by && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  By: {step.by}
                </Typography>
              )}
              {step.note && (
                <Paper variant="outlined" sx={{ px: 1.5, py: 0.75, mt: 0.75, borderRadius: 1, bgcolor: alpha(theme.palette.error.main, 0.04) }}>
                  <Typography variant="caption" color="error.main">{step.note}</Typography>
                </Paper>
              )}
              {!step.active && (
                <Chip label="Pending" size="small" variant="outlined" sx={{ fontSize: 10, height: 18, mt: 0.5 }} />
              )}
            </Box>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalRequestDetailPage() {
  const theme = useTheme();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [approveOpen, setApproveOpen] = useState(false);

  const { data: rawReq, isLoading, error, refetch } = useQuery({
    queryKey: ['chem-request', id],
    queryFn: () => chemicalRequestsApi.getById(Number(id), currentBranchId),
    enabled: !!id && !!currentBranchId,
  });
  const request = unwrapObj(rawReq);

  const cancelMutation = useMutation({
    mutationFn: () => chemicalRequestsApi.cancel(Number(id), currentBranchId),
    onSuccess: () => {
      refetch();
    },
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !request) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{(error as Error)?.message ?? 'Request not found'}</Alert>
        <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/chemicals/requests')}>
          Back to Requests
        </Button>
      </Box>
    );
  }

  const canApprove = request.status === 'RAISED';
  const canCancel = ['DRAFT', 'RAISED'].includes(request.status);

  const metaRows = [
    ['Request No.', request.requestNo ?? `REQ-${request.id}`],
    ['Chemical', request.chemicalName ?? request.chemical?.name ?? '—'],
    ['CAS No.', request.casNo ?? request.chemical?.casNo ?? '—'],
    ['Qty Requested', `${request.requestedQuantity} ${request.requestedUom}`],
    ['Purpose', request.purpose ?? '—'],
    ['Raised By', request.raisedByName ?? request.raisedBy ?? '—'],
    ['Raised At', request.raisedAt ? new Date(request.raisedAt).toLocaleString() : '—'],
    ['Approved By', request.approvedByName ?? '—'],
    ['Approved At', request.approvedAt ? new Date(request.approvedAt).toLocaleString() : '—'],
    ['Rejection Reason', request.rejectionReason ?? '—'],
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/chemicals/requests')} size="small">
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="h5" fontWeight={700}>
              {request.requestNo ?? `REQ-${request.id}`}
            </Typography>
            <Chip
              label={STATUS_LABELS[request.status] ?? request.status ?? '—'}
              color={STATUS_COLOR[request.status] ?? 'default'}
              size="small" sx={{ fontWeight: 700 }}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {request.chemicalName ?? '—'} · {request.requestedQuantity} {request.requestedUom}
            {request.raisedByName ? ` · By ${request.raisedByName}` : ''}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={() => refetch()}><Refresh sx={{ fontSize: 18 }} /></IconButton>
          </Tooltip>
          {canCancel && (
            <Button variant="outlined" color="error" size="small" startIcon={<Cancel />}
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}>
              Cancel Request
            </Button>
          )}
          {canApprove && (
            <Button variant="contained" size="small" startIcon={<CheckCircle />}
              onClick={() => setApproveOpen(true)}>
              Review & Approve
            </Button>
          )}
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3}>
        {/* Left — Details */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Paper variant="outlined" sx={{ borderRadius: 2, mb: 3 }}>
            <Stack direction="row" spacing={1.5} alignItems="center"
              sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Science sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={700}>Request Details</Typography>
            </Stack>
            <Table size="small">
              <TableBody>
                {metaRows.map(([k, v]) => (
                  <TableRow key={k} sx={{ '&:last-child td': { border: 0 } }}>
                    <TableCell sx={{ fontWeight: 600, color: 'text.secondary', width: 180, py: 0.75, fontSize: 12 }}>
                      {k}
                    </TableCell>
                    <TableCell sx={{ py: 0.75, fontSize: 13 }}>{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>

          {/* Purpose highlight box */}
          {request.purpose && (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, mb: 3, bgcolor: alpha(theme.palette.info.main, 0.04), borderColor: 'info.light' }}>
              <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
                Purpose / Experiment
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.75 }}>{request.purpose}</Typography>
            </Paper>
          )}

          {/* Distribution Info (if already distributed) */}
          {['PARTIALLY_DISTRIBUTED', 'DISTRIBUTED'].includes(request.status) && (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, bgcolor: alpha(theme.palette.success.main, 0.04) }}>
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                <LocalShipping sx={{ fontSize: 18, color: 'success.main' }} />
                <Typography variant="subtitle2" fontWeight={700}>Distribution Summary</Typography>
              </Stack>
              <Stack direction="row" spacing={3} flexWrap="wrap">
                <Box>
                  <Typography variant="caption" color="text.secondary">Distribution No.</Typography>
                  <Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                    {request.distributionNo ?? '—'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Qty Issued</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {request.issuedQuantity ?? request.issuedQuantityBase ?? '—'}
                  </Typography>
                </Box>
              </Stack>
              {request.distributionId && (
                <Button size="small" variant="outlined" sx={{ mt: 1.5 }} startIcon={<LocalShipping />}
                  onClick={() => navigate(`/chemicals/distribution/${request.distributionId}`)}>
                  View Distribution
                </Button>
              )}
            </Paper>
          )}
        </Box>

        {/* Right — Workflow */}
        <Box sx={{ width: { xs: '100%', lg: 300 }, flexShrink: 0 }}>
          <WorkflowSteps request={request} />

          {/* Requester info */}
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, mt: 2.5 }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
              <Person sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={700}>Requester Info</Typography>
            </Stack>
            <Stack spacing={1.5}>
              {[
                ['Name', request.raisedByName ?? '—'],
                ['Role', request.raisedByRole ?? 'Analyst'],
                ['Department', request.department ?? '—'],
                ['Submitted', request.raisedAt ? new Date(request.raisedAt).toLocaleString() : '—'],
              ].map(([label, value]) => (
                <Box key={label}>
                  <Typography variant="caption" color="text.secondary">{label}</Typography>
                  <Typography variant="body2" fontWeight={500}>{value}</Typography>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Box>
      </Stack>

      <ApproveRejectDialog
        request={request} open={approveOpen}
        onClose={() => setApproveOpen(false)} branchId={currentBranchId}
      />
    </Box>
  );
}
