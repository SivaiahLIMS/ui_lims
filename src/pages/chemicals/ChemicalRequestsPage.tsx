import React, { useState } from 'react';
import {
  Box, Button, Typography, Chip, Stack, TextField, CircularProgress,
  Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Paper, MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  IconButton, Tooltip, InputAdornment, Divider,
} from '@mui/material';
import {
  Add, Search, Refresh, CheckCircle, Cancel, Visibility,
  HourglassTop, Science, Assignment, FilterList,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { chemicalRequestsApi, chemicalsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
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
  DRAFT: 'Draft', RAISED: 'Raised', APPROVED: 'Approved',
  REJECTED: 'Rejected', PARTIALLY_DISTRIBUTED: 'Partial', DISTRIBUTED: 'Distributed', CANCELLED: 'Cancelled',
};

const UOM_OPTIONS = ['mL', 'L', 'µL', 'mg', 'g', 'kg', 'µg', 'mol', 'mmol', 'pcs', 'vial'];
const DROPDOWN_MENU_PROPS = { PaperProps: { style: { maxHeight: 260, overflowY: 'auto' as const } } };

// ─── Create Request Dialog ────────────────────────────────────────────────────
function CreateRequestDialog({ open, onClose, branchId }: {
  open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    chemicalId: '', requestedQuantity: '', requestedUom: 'mL', purpose: '',
  });

  const { data: mastersRaw, isLoading: mastersLoading } = useQuery({
    queryKey: ['chem-masters', branchId],
    queryFn: () => chemicalsApi.getMasters(branchId),
    enabled: open,
  });
  const masters = unwrap(mastersRaw);

  const mutation = useMutation({
    mutationFn: () => chemicalRequestsApi.create({
      chemicalId: Number(form.chemicalId),
      requestedQuantity: Number(form.requestedQuantity),
      requestedUom: form.requestedUom,
      purpose: form.purpose,
    }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-requests'] });
      onClose();
      setForm({ chemicalId: '', requestedQuantity: '', requestedUom: 'mL', purpose: '' });
    },
  });

  const valid = form.chemicalId && Number(form.requestedQuantity) > 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Science sx={{ color: 'primary.main' }} />
          <Typography variant="h6" fontWeight={700}>New Chemical Request</Typography>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Stack spacing={2.5}>
          <FormControl size="small" fullWidth required>
            <InputLabel>Chemical</InputLabel>
            <Select
              value={form.chemicalId}
              label="Chemical"
              onChange={(e) => setForm(p => ({ ...p, chemicalId: String(e.target.value) }))}
              MenuProps={DROPDOWN_MENU_PROPS}
            >
              {mastersLoading ? (
                <MenuItem disabled>Loading…</MenuItem>
              ) : masters.map((m: any) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.chemicalName ?? m.name} {m.casNo ? `(${m.casNo})` : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Stack direction="row" spacing={2}>
            <TextField
              size="small" label="Requested Quantity" type="number" required
              value={form.requestedQuantity} sx={{ flex: 1 }}
              onChange={(e) => setForm(p => ({ ...p, requestedQuantity: e.target.value }))}
              slotProps={{ htmlInput: { min: 0.001, step: 'any' } }}
            />
            <FormControl size="small" sx={{ width: 120 }}>
              <InputLabel>Unit</InputLabel>
              <Select value={form.requestedUom} label="Unit"
                onChange={(e) => setForm(p => ({ ...p, requestedUom: e.target.value }))}
                MenuProps={DROPDOWN_MENU_PROPS}>
                {UOM_OPTIONS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>

          <TextField
            size="small" label="Purpose / Experiment" fullWidth multiline minRows={2}
            value={form.purpose}
            onChange={(e) => setForm(p => ({ ...p, purpose: e.target.value }))}
            placeholder="Describe the intended use…"
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button
          variant="contained" size="small" disabled={!valid || mutation.isPending}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Submitting…' : 'Submit Request'}
        </Button>
      </DialogActions>
      {mutation.isError && (
        <Alert severity="error" sx={{ mx: 3, mb: 2 }}>
          {(mutation.error as Error)?.message ?? 'Failed to submit request'}
        </Alert>
      )}
    </Dialog>
  );
}

// ─── View/Approve Dialog ──────────────────────────────────────────────────────
function RequestDetailDialog({ request, open, onClose, branchId }: {
  request: any; open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [rejReason, setRejReason] = useState('');
  const [showReject, setShowReject] = useState(false);

  const approveMut = useMutation({
    mutationFn: () => chemicalRequestsApi.approve(request?.id, {}, branchId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['chem-requests'] }); onClose(); },
  });

  const rejectMut = useMutation({
    mutationFn: () => chemicalRequestsApi.reject(request?.id, { rejectionReason: rejReason }, branchId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['chem-requests'] }); onClose(); setShowReject(false); },
  });

  if (!request) return null;

  const canApprove = request.status === 'RAISED';
  const rows = [
    ['Request No.', request.requestNo ?? request.id],
    ['Chemical', request.chemicalName ?? request.chemical?.name ?? '—'],
    ['Requested Qty', `${request.requestedQuantity} ${request.requestedUom}`],
    ['Purpose', request.purpose ?? '—'],
    ['Raised By', request.raisedByName ?? request.raisedBy ?? '—'],
    ['Raised At', request.raisedAt ? new Date(request.raisedAt).toLocaleString() : '—'],
    ['Approved By', request.approvedByName ?? '—'],
    ['Approved At', request.approvedAt ? new Date(request.approvedAt).toLocaleString() : '—'],
    ['Rejection Reason', request.rejectionReason ?? '—'],
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Assignment sx={{ color: 'primary.main' }} />
            <Typography variant="h6" fontWeight={700}>Request Detail</Typography>
          </Stack>
          <Chip label={STATUS_LABELS[request.status] ?? request.status} size="small"
            color={STATUS_COLOR[request.status] ?? 'default'} />
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2 }}>
        <Table size="small">
          <TableBody>
            {rows.map(([k, v]) => (
              <TableRow key={k} sx={{ '&:last-child td': { border: 0 } }}>
                <TableCell sx={{ fontWeight: 600, color: 'text.secondary', width: 160, py: 0.75 }}>{k}</TableCell>
                <TableCell sx={{ py: 0.75 }}>{v}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {showReject && (
          <Box sx={{ mt: 2 }}>
            <TextField
              size="small" label="Rejection Reason" fullWidth multiline minRows={2} required
              value={rejReason} onChange={(e) => setRejReason(e.target.value)}
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button onClick={onClose} variant="outlined" size="small">Close</Button>
        {canApprove && !showReject && (
          <>
            <Button variant="outlined" color="error" size="small" startIcon={<Cancel />}
              onClick={() => setShowReject(true)}>Reject</Button>
            <Button variant="contained" color="success" size="small" startIcon={<CheckCircle />}
              disabled={approveMut.isPending} onClick={() => approveMut.mutate()}>
              {approveMut.isPending ? 'Approving…' : 'Approve'}
            </Button>
          </>
        )}
        {showReject && (
          <>
            <Button variant="outlined" size="small" onClick={() => setShowReject(false)}>Back</Button>
            <Button variant="contained" color="error" size="small"
              disabled={!rejReason.trim() || rejectMut.isPending}
              onClick={() => rejectMut.mutate()}>
              {rejectMut.isPending ? 'Rejecting…' : 'Confirm Reject'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalRequestsPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const { data: rawData, isLoading, error, refetch } = useQuery({
    queryKey: ['chem-requests', currentBranchId, statusFilter],
    queryFn: () => chemicalRequestsApi.list(currentBranchId, statusFilter ? { status: statusFilter } : {}),
    enabled: !!currentBranchId,
  });

  const requests = unwrap(rawData);

  const filtered = requests.filter((r: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (r.requestNo ?? '').toLowerCase().includes(s) ||
      (r.chemicalName ?? r.chemical?.name ?? '').toLowerCase().includes(s) ||
      (r.raisedByName ?? '').toLowerCase().includes(s)
    );
  });

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Chemical Requests</Typography>
          <Typography variant="body2" color="text.secondary">
            Analyst requests for chemicals — raise, approve, and track distribution
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" size="small" startIcon={<Refresh />} onClick={() => refetch()}>
            Refresh
          </Button>
          <Button variant="contained" size="small" startIcon={<Add />}
            onClick={() => setCreateOpen(true)}>
            New Request
          </Button>
        </Stack>
      </Stack>

      {/* Filters */}
      <Stack direction="row" spacing={2} sx={{ mb: 2.5 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small" placeholder="Search request, chemical, analyst…"
          value={search} onChange={(e) => setSearch(e.target.value)} sx={{ width: 320 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
        />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} label="Status"
            onChange={(e) => setStatusFilter(e.target.value)}
            startAdornment={<FilterList sx={{ ml: 1, fontSize: 18, color: 'text.disabled' }} />}
            MenuProps={DROPDOWN_MENU_PROPS}>
            <MenuItem value="">All</MenuItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <MenuItem key={k} value={k}>{v}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <Chip
          label={`${filtered.length} request${filtered.length !== 1 ? 's' : ''}`}
          variant="outlined" size="small" sx={{ alignSelf: 'center' }}
        />
      </Stack>

      {/* Table */}
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      ) : error ? (
        <Alert severity="error">{(error as Error).message}</Alert>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Request No.', 'Chemical', 'Qty Requested', 'Purpose', 'Raised By', 'Raised At', 'Status', ''].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      <HourglassTop sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                      No requests found
                    </TableCell>
                  </TableRow>
                ) : filtered.map((r: any) => (
                  <TableRow key={r.id} hover>
                    <TableCell sx={{ fontWeight: 600, fontSize: 13, fontFamily: 'monospace' }}>
                      {r.requestNo ?? `REQ-${r.id}`}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>
                        {r.chemicalName ?? r.chemical?.name ?? '—'}
                      </Typography>
                      {r.chemical?.casNo && (
                        <Typography variant="caption" color="text.secondary">{r.chemical.casNo}</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{r.requestedQuantity} {r.requestedUom}</Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 180 }}>
                      <Typography variant="body2" noWrap title={r.purpose}>{r.purpose ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{r.raisedByName ?? r.raisedBy ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {r.raisedAt ? new Date(r.raisedAt).toLocaleString() : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={STATUS_LABELS[r.status] ?? r.status ?? '—'}
                        size="small"
                        color={STATUS_COLOR[r.status] ?? 'default'}
                        sx={{ fontWeight: 600, fontSize: 11 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Tooltip title="View detail">
                        <IconButton size="small" onClick={() => navigate(`/chemicals/requests/${r.id}`)}>
                          <Visibility sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <CreateRequestDialog open={createOpen} onClose={() => setCreateOpen(false)} branchId={currentBranchId} />
    </Box>
  );
}
