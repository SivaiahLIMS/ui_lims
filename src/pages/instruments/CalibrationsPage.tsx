import React, { useState } from 'react';
import {
  Box, Card, Typography, Button, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, alpha, useTheme, MenuItem, Select,
  FormControl, InputLabel, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tab, Tabs, Tooltip,
  Divider, Paper,
} from '@mui/material';
import {
  Add, Build, Refresh, PlayArrow, RateReview, Search,
  CheckCircle, Timeline as TimelineIcon, Schedule, Warning,
  HourglassEmpty, Close,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { calibrationsApi, instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  SCHEDULED: 'info',
  IN_PROGRESS: 'warning',
  RESULTS_ADDED: 'warning',
  UNDER_REVIEW: 'warning',
  PENDING_APPROVAL: 'warning',
  COMPLETED: 'success',
  APPROVED: 'success',
  OVERDUE: 'error',
  REJECTED: 'error',
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  SCHEDULED:        <Schedule sx={{ fontSize: 14 }} />,
  IN_PROGRESS:      <PlayArrow sx={{ fontSize: 14 }} />,
  RESULTS_ADDED:    <Add sx={{ fontSize: 14 }} />,
  UNDER_REVIEW:     <RateReview sx={{ fontSize: 14 }} />,
  PENDING_APPROVAL: <HourglassEmpty sx={{ fontSize: 14 }} />,
  COMPLETED:        <CheckCircle sx={{ fontSize: 14 }} />,
  APPROVED:         <CheckCircle sx={{ fontSize: 14 }} />,
  OVERDUE:          <Warning sx={{ fontSize: 14 }} />,
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function fmtDate(v: unknown) {
  if (!v) return '—';
  return new Date(v as string).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateTime(v: unknown) {
  if (!v) return '—';
  return new Date(v as string).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function extractArray(d: unknown): any[] {
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') {
    const o = d as Record<string, unknown>;
    if (Array.isArray(o.data)) return o.data as any[];
    if (Array.isArray(o.content)) return o.content as any[];
  }
  return [];
}

// ─── LIFECYCLE MODAL ──────────────────────────────────────────────────────────
function LifecycleModal({ cal, open, onClose }: { cal: any; open: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['cal-lifecycle', cal?.instrumentId, cal?.id],
    queryFn: () => instrumentsApi.getCalibrationLifecycle(
      cal?.instrumentId ?? cal?.instrument?.id,
      cal?.id,
    ),
    enabled: open && !!cal,
    retry: false,
  });

  const events: any[] = extractArray(data);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
        <TimelineIcon color="primary" />
        Calibration Lifecycle — CAL-{cal?.id}
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Stack spacing={0.5} sx={{ mb: 2 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            <strong>Instrument:</strong> {cal?.instrument?.name ?? cal?.instrumentName ?? `Instrument #${cal?.instrumentId}`}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            <strong>Type:</strong> {cal?.type ?? cal?.calibrationType ?? '—'}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            <strong>Scheduled:</strong> {fmtDate(cal?.scheduledDate)}
          </Typography>
        </Stack>
        <Divider sx={{ mb: 2 }} />

        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : events.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <TimelineIcon sx={{ fontSize: 36, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" sx={{ color: 'text.disabled' }}>No lifecycle events recorded yet.</Typography>
          </Box>
        ) : (
          <Box sx={{ position: 'relative', pl: 3 }}>
            <Box sx={{ position: 'absolute', left: 11, top: 8, bottom: 8, width: 2, bgcolor: 'divider' }} />
            <Stack spacing={2.5}>
              {events.map((ev: any, i: number) => {
                const color = STATUS_COLOR[ev.toStatus ?? ev.status ?? ''] ?? 'default';
                const colorVal = color === 'error' ? theme.palette.error.main
                  : color === 'success' ? theme.palette.success.main
                  : color === 'warning' ? theme.palette.warning.main
                  : color === 'info' ? theme.palette.info.main
                  : theme.palette.grey[400];
                return (
                  <Box key={i} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <Box sx={{
                      width: 22, height: 22, borderRadius: '50%',
                      bgcolor: alpha(colorVal, 0.15),
                      border: `2px solid ${colorVal}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, mt: 0.25, zIndex: 1,
                      color: colorVal, fontSize: 11,
                    }}>
                      {STATUS_ICON[ev.toStatus ?? ev.status ?? ''] ?? <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: colorVal }} />}
                    </Box>
                    <Paper variant="outlined" sx={{ flex: 1, p: 1.5, borderRadius: 2 }}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {ev.toStatus ?? ev.status ?? ev.eventType ?? `Step ${i + 1}`}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                          {fmtDateTime(ev.createdAt ?? ev.timestamp ?? ev.eventTime)}
                        </Typography>
                      </Stack>
                      {ev.performedBy && (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          By: {ev.performedBy?.username ?? ev.performedBy?.name ?? ev.performedBy}
                        </Typography>
                      )}
                      {ev.notes ?? ev.comments ? (
                        <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary', fontStyle: 'italic' }}>
                          "{ev.notes ?? ev.comments}"
                        </Typography>
                      ) : null}
                      {ev.result ?? ev.measurementValue ? (
                        <Chip
                          label={`Result: ${ev.result ?? ev.measurementValue}${ev.unit ? ` ${ev.unit}` : ''}`}
                          size="small"
                          sx={{ mt: 0.75 }}
                        />
                      ) : null}
                    </Paper>
                  </Box>
                );
              })}
            </Stack>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} variant="outlined">Close</Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── ADD RESULTS DIALOG ───────────────────────────────────────────────────────
function AddResultsDialog({ cal, open, onClose, onDone }: { cal: any; open: boolean; onClose: () => void; onDone: () => void }) {
  const { currentBranchId } = useUIStore();
  const [form, setForm] = useState({
    measurementValue: '', unit: '', referenceValue: '', tolerance: '',
    passFailStatus: 'PASS', technician: '', notes: '', calibrationDate: new Date().toISOString().split('T')[0],
  });

  const mutation = useMutation({
    mutationFn: () => instrumentsApi.addCalibrationResult(
      cal?.instrumentId ?? cal?.instrument?.id,
      cal?.id,
      {
        measurementValue: form.measurementValue ? Number(form.measurementValue) : undefined,
        unit: form.unit,
        referenceValue: form.referenceValue ? Number(form.referenceValue) : undefined,
        tolerance: form.tolerance ? Number(form.tolerance) : undefined,
        passFailStatus: form.passFailStatus,
        technician: form.technician,
        notes: form.notes,
        calibrationDate: form.calibrationDate,
      },
      currentBranchId,
    ),
    onSuccess: () => { onDone(); onClose(); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Add Calibration Results — CAL-{cal?.id}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Alert severity="info" sx={{ mb: 2 }}>
          Recording results for {cal?.instrument?.name ?? `Instrument #${cal?.instrumentId}`}
        </Alert>
        {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Failed to save results. Please try again.</Alert>}
        <Stack spacing={2}>
          <Stack direction="row" spacing={2}>
            <TextField label="Measurement Value" type="number" value={form.measurementValue} onChange={(e) => setForm((p) => ({ ...p, measurementValue: e.target.value }))} fullWidth />
            <TextField label="Unit" value={form.unit} onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} sx={{ width: 120 }} placeholder="mV, °C…" />
          </Stack>
          <Stack direction="row" spacing={2}>
            <TextField label="Reference Value" type="number" value={form.referenceValue} onChange={(e) => setForm((p) => ({ ...p, referenceValue: e.target.value }))} fullWidth />
            <TextField label="Tolerance (%)" type="number" value={form.tolerance} onChange={(e) => setForm((p) => ({ ...p, tolerance: e.target.value }))} fullWidth />
          </Stack>
          <FormControl fullWidth>
            <InputLabel>Pass / Fail Status</InputLabel>
            <Select value={form.passFailStatus} label="Pass / Fail Status" onChange={(e) => setForm((p) => ({ ...p, passFailStatus: e.target.value }))} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
              <MenuItem value="PASS">PASS</MenuItem>
              <MenuItem value="FAIL">FAIL</MenuItem>
              <MenuItem value="CONDITIONAL">CONDITIONAL</MenuItem>
            </Select>
          </FormControl>
          <TextField label="Calibration Date" type="date" value={form.calibrationDate} onChange={(e) => setForm((p) => ({ ...p, calibrationDate: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} fullWidth />
          <TextField label="Technician Name" value={form.technician} onChange={(e) => setForm((p) => ({ ...p, technician: e.target.value }))} fullWidth />
          <TextField label="Notes / Observations" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} fullWidth multiline minRows={2} placeholder="Record any observations or deviations…" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : <Add />}
        >
          Save Results
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── REVIEW DIALOG ────────────────────────────────────────────────────────────
function ReviewDialog({ cal, open, onClose, onDone }: { cal: any; open: boolean; onClose: () => void; onDone: () => void }) {
  const { currentBranchId } = useUIStore();
  const [outcome, setOutcome] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [comments, setComments] = useState('');

  const mutation = useMutation({
    mutationFn: () => instrumentsApi.reviewCalibration(
      cal?.instrumentId ?? cal?.instrument?.id,
      cal?.id,
      { outcome, comments },
      currentBranchId,
    ),
    onSuccess: () => { onDone(); onClose(); setComments(''); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Review Calibration — CAL-{cal?.id}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Review action failed.</Alert>}
        <Stack spacing={2.5}>
          <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Typography variant="body2"><strong>Instrument:</strong> {cal?.instrument?.name ?? `Instrument #${cal?.instrumentId}`}</Typography>
            <Typography variant="body2"><strong>Type:</strong> {cal?.type ?? '—'}</Typography>
            <Typography variant="body2"><strong>Scheduled:</strong> {fmtDate(cal?.scheduledDate)}</Typography>
          </Box>
          <FormControl fullWidth>
            <InputLabel>Review Outcome</InputLabel>
            <Select value={outcome} label="Review Outcome" onChange={(e) => setOutcome(e.target.value as 'APPROVE' | 'REJECT')} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
              <MenuItem value="APPROVE">Approve — proceed to calibration approval</MenuItem>
              <MenuItem value="REJECT">Reject — return for re-work</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Review Comments"
            fullWidth multiline minRows={3}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Provide justification or observations…"
            required={outcome === 'REJECT'}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button
          variant="contained"
          color={outcome === 'REJECT' ? 'error' : 'success'}
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || (outcome === 'REJECT' && !comments.trim())}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : outcome === 'APPROVE' ? <CheckCircle /> : <Close />}
        >
          {outcome === 'APPROVE' ? 'Approve Review' : 'Reject & Return'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── APPROVE DIALOG ───────────────────────────────────────────────────────────
function ApproveDialog({ cal, open, onClose, onDone }: { cal: any; open: boolean; onClose: () => void; onDone: () => void }) {
  const { currentBranchId } = useUIStore();
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [comments, setComments] = useState('');
  const [nextCalDate, setNextCalDate] = useState('');

  const mutation = useMutation({
    mutationFn: () => instrumentsApi.approveCalibration(
      cal?.instrumentId ?? cal?.instrument?.id,
      cal?.id,
      { decision, comments, nextCalibrationDate: nextCalDate || undefined },
      currentBranchId,
    ),
    onSuccess: () => { onDone(); onClose(); setComments(''); setNextCalDate(''); },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Approve Calibration — CAL-{cal?.id}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Approval action failed.</Alert>}
        <Stack spacing={2.5}>
          <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Typography variant="body2"><strong>Instrument:</strong> {cal?.instrument?.name ?? `Instrument #${cal?.instrumentId}`}</Typography>
            <Typography variant="body2"><strong>Type:</strong> {cal?.type ?? '—'}</Typography>
          </Box>
          <FormControl fullWidth>
            <InputLabel>Decision</InputLabel>
            <Select value={decision} label="Decision" onChange={(e) => setDecision(e.target.value as 'APPROVED' | 'REJECTED')} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
              <MenuItem value="APPROVED">APPROVED — calibration accepted</MenuItem>
              <MenuItem value="REJECTED">REJECTED — calibration failed</MenuItem>
            </Select>
          </FormControl>
          {decision === 'APPROVED' && (
            <TextField
              label="Next Calibration Date"
              type="date"
              value={nextCalDate}
              onChange={(e) => setNextCalDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
              helperText="Leave blank to auto-calculate from calibration frequency"
            />
          )}
          <TextField
            label="Approver Comments"
            fullWidth multiline minRows={3}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Approval justification or rejection reason…"
            required={decision === 'REJECTED'}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button
          variant="contained"
          color={decision === 'REJECTED' ? 'error' : 'success'}
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || (decision === 'REJECTED' && !comments.trim())}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : <CheckCircle />}
        >
          {decision === 'APPROVED' ? 'Confirm Approval' : 'Confirm Rejection'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── CALIBRATION TABLE ────────────────────────────────────────────────────────
function CalibrationTable({
  rows,
  onLifecycle,
  onAddResults,
  onReview,
  onApprove,
}: {
  rows: any[];
  onLifecycle: (cal: any) => void;
  onAddResults: (cal: any) => void;
  onReview: (cal: any) => void;
  onApprove: (cal: any) => void;
}) {
  const theme = useTheme();
  const [search, setSearch] = useState('');

  const filtered = rows.filter((c) => {
    const q = search.toLowerCase();
    if (!q) return true;
    const name = (c.instrument?.name ?? c.instrumentName ?? '').toLowerCase();
    const code = (c.instrument?.instrumentCode ?? c.instrumentCode ?? '').toLowerCase();
    return name.includes(q) || code.includes(q) || `cal-${c.id}`.includes(q);
  });

  const {
    paged, page, totalPages, pageSize, sort,
    setPage, setPageSize, handleSort,
  } = useSortedPaginated(filtered, 'id');

  if (rows.length === 0) {
    return (
      <Box sx={{ py: 8, textAlign: 'center' }}>
        <Build sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
        <Typography variant="h6" sx={{ color: 'text.secondary' }}>No calibrations found</Typography>
      </Box>
    );
  }

  return (
    <>
      {/* Search bar inside table section */}
      <Box sx={{ flexShrink: 0, px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
        <TextField
          placeholder="Search by instrument name, code, or CAL ID…"
          size="small"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
          sx={{ width: 340 }}
        />
      </Box>

      <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <SortableCell label="ID"              field="id"            sort={sort} onSort={handleSort} width={90} />
              <SortableCell label="Instrument"      field="instrumentName" sort={sort} onSort={handleSort} />
              <SortableCell label="Type"            field="type"          sort={sort} onSort={handleSort} width={160} />
              <SortableCell label="Scheduled Date"  field="scheduledDate" sort={sort} onSort={handleSort} width={140} />
              <SortableCell label="Completed Date"  field="completedDate" sort={sort} onSort={handleSort} width={140} />
              <SortableCell label="Status"          field="status"        sort={sort} onSort={handleSort} width={160} />
              <TableCell sx={{ fontWeight: 700, width: 120 }} align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
                  No results match the search
                </TableCell>
              </TableRow>
            ) : paged.map((cal: any) => {
              const status = cal.status ?? 'SCHEDULED';
              const canAddResults   = ['SCHEDULED', 'IN_PROGRESS'].includes(status);
              const canReview       = ['RESULTS_ADDED', 'UNDER_REVIEW'].includes(status);
              const canApprove      = ['PENDING_APPROVAL', 'UNDER_REVIEW'].includes(status);
              return (
                <TableRow
                  key={cal.id}
                  hover
                  sx={{ '& td': { py: 1.5 }, bgcolor: status === 'OVERDUE' ? alpha(theme.palette.error.main, 0.02) : 'transparent' }}
                >
                  <TableCell>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>
                      CAL-{cal.id}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {cal.instrument?.name ?? cal.instrumentName ?? `Instrument #${cal.instrumentId}`}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                      {cal.instrument?.instrumentCode ?? cal.instrumentCode ?? ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{cal.type ?? cal.calibrationType ?? '—'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: status === 'OVERDUE' ? 'error.main' : 'text.secondary' }}>
                      {fmtDate(cal.scheduledDate)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {fmtDate(cal.completedDate ?? cal.completedAt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={status}
                      size="small"
                      color={STATUS_COLOR[status] ?? 'default'}
                      icon={STATUS_ICON[status] as any}
                      sx={{ fontWeight: 600, fontSize: 11 }}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={0.5} justifyContent="center">
                      <Tooltip title="View Lifecycle">
                        <IconButton size="small" onClick={() => onLifecycle(cal)} sx={{ color: 'primary.main' }}>
                          <TimelineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {canAddResults && (
                        <Tooltip title="Add Results">
                          <IconButton size="small" onClick={() => onAddResults(cal)} sx={{ color: 'info.main' }}>
                            <PlayArrow fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {canReview && (
                        <Tooltip title="Review">
                          <IconButton size="small" onClick={() => onReview(cal)} sx={{ color: 'warning.main' }}>
                            <RateReview fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {canApprove && (
                        <Tooltip title="Approve / Reject">
                          <IconButton size="small" onClick={() => onApprove(cal)} sx={{ color: 'success.main' }}>
                            <CheckCircle fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <PaginationBar
        page={page} pageSize={pageSize} totalPages={totalPages} total={filtered.length}
        onPage={setPage} onPageSize={setPageSize}
        firstCode={paged[0] ? `CAL-${paged[0].id}` : undefined}
        lastCode={paged[paged.length - 1] ? `CAL-${paged[paged.length - 1].id}` : undefined}
        entityLabel="calibrations"
      />
    </>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function CalibrationsPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ instrumentId: '', scheduledDate: '', type: '' });

  const [lifecycleCal, setLifecycleCal] = useState<any | null>(null);
  const [resultsCal, setResultsCal]     = useState<any | null>(null);
  const [reviewCal, setReviewCal]       = useState<any | null>(null);
  const [approveCal, setApproveCal]     = useState<any | null>(null);

  const allQuery     = useQuery({ queryKey: ['calibrations', currentBranchId],          queryFn: () => calibrationsApi.list(currentBranchId),                          retry: false });
  const readyQuery   = useQuery({ queryKey: ['cal-ready', currentBranchId],             queryFn: () => instrumentsApi.readyForCalibration(currentBranchId),            retry: false });
  const overdueQuery = useQuery({ queryKey: ['cal-overdue', currentBranchId],           queryFn: () => instrumentsApi.overdueCalibration(currentBranchId),             retry: false });
  const pendingQuery = useQuery({ queryKey: ['cal-pending-approval', currentBranchId],  queryFn: () => instrumentsApi.pendingCalibrationApproval(currentBranchId),     retry: false });

  const allCals     = extractArray(allQuery.data);
  const readyCals   = extractArray(readyQuery.data);
  const overdueCals = extractArray(overdueQuery.data);
  const pendingCals = extractArray(pendingQuery.data);

  const tabData    = [allCals, readyCals, overdueCals, pendingCals];
  const tabLoading = [allQuery.isLoading, readyQuery.isLoading, overdueQuery.isLoading, pendingQuery.isLoading];
  const tabError   = [allQuery.isError,   readyQuery.isError,   overdueQuery.isError,   pendingQuery.isError];

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['calibrations', currentBranchId] });
    queryClient.invalidateQueries({ queryKey: ['cal-ready', currentBranchId] });
    queryClient.invalidateQueries({ queryKey: ['cal-overdue', currentBranchId] });
    queryClient.invalidateQueries({ queryKey: ['cal-pending-approval', currentBranchId] });
  };

  const createMutation = useMutation({
    mutationFn: () => calibrationsApi.create({
      instrumentId: Number(form.instrumentId),
      scheduledDate: form.scheduledDate,
      type: form.type,
    }, currentBranchId),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({ instrumentId: '', scheduledDate: '', type: '' });
      invalidateAll();
    },
  });

  const TAB_LABELS = [
    { label: 'All Calibrations',     count: allCals.length },
    { label: 'Ready for Calibration', count: readyCals.length,  color: 'info'    as const },
    { label: 'Overdue',               count: overdueCals.length, color: 'error'   as const },
    { label: 'Pending Approval',      count: pendingCals.length, color: 'warning' as const },
  ];

  const rows     = tabData[tab];
  const loading  = tabLoading[tab];
  const hasError = tabError[tab];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Fixed header ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Calibrations" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Calibration Management</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Schedule, track, and manage the full calibration lifecycle for all instruments.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton size="small" onClick={invalidateAll}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Schedule Calibration
            </Button>
          </Stack>
        </Stack>

        {/* KPI cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 2 }}>
          {[
            { label: 'Total Calibrations', value: allCals.length,     color: theme.palette.primary.main },
            { label: 'Ready',              value: readyCals.length,    color: theme.palette.info.main },
            { label: 'Overdue',            value: overdueCals.length,  color: theme.palette.error.main },
            { label: 'Pending Approval',   value: pendingCals.length,  color: theme.palette.warning.main },
          ].map((kpi) => (
            <Card key={kpi.label} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 8, height: 34, borderRadius: 1, bgcolor: kpi.color, flexShrink: 0 }} />
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>
                    {allQuery.isLoading ? '—' : kpi.value}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{kpi.label}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        {/* Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ minHeight: 44 }}>
            {TAB_LABELS.map((t, i) => (
              <Tab
                key={i}
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <span>{t.label}</span>
                    {t.count > 0 && (
                      <Chip label={t.count} size="small" color={t.color ?? 'default'}
                        sx={{ height: 18, fontSize: 11, fontWeight: 700 }} />
                    )}
                  </Stack>
                }
                sx={{ textTransform: 'none', fontWeight: 600, fontSize: 13, minHeight: 44 }}
              />
            ))}
          </Tabs>
        </Box>
      </Box>

      {/* ── Scrollable table ── */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {hasError && <Alert severity="warning" sx={{ m: 2 }}>Could not load calibration data.</Alert>}

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
          ) : (
            <CalibrationTable
              rows={rows}
              onLifecycle={setLifecycleCal}
              onAddResults={setResultsCal}
              onReview={setReviewCal}
              onApprove={setApproveCal}
            />
          )}
        </Card>
      </Box>

      {/* Schedule Calibration Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Schedule Calibration</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {createMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Failed to schedule calibration.</Alert>}
          <Stack spacing={2.5}>
            <TextField
              label="Instrument ID"
              fullWidth
              value={form.instrumentId}
              onChange={(e) => setForm((p) => ({ ...p, instrumentId: e.target.value }))}
              type="number"
              required
              helperText="Enter the numeric instrument ID"
            />
            <FormControl fullWidth>
              <InputLabel>Calibration Type</InputLabel>
              <Select value={form.type} label="Calibration Type" onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                <MenuItem value="FULL">Full Calibration</MenuItem>
                <MenuItem value="VERIFICATION">Verification</MenuItem>
                <MenuItem value="PERFORMANCE_CHECK">Performance Check</MenuItem>
                <MenuItem value="PREVENTIVE_MAINTENANCE">Preventive Maintenance</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Scheduled Date"
              type="date"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              value={form.scheduledDate}
              onChange={(e) => setForm((p) => ({ ...p, scheduledDate: e.target.value }))}
              required
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => createMutation.mutate()}
            disabled={!form.instrumentId || !form.scheduledDate || createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
          >
            Schedule
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modals */}
      <LifecycleModal cal={lifecycleCal} open={!!lifecycleCal} onClose={() => setLifecycleCal(null)} />
      <AddResultsDialog cal={resultsCal} open={!!resultsCal} onClose={() => setResultsCal(null)} onDone={invalidateAll} />
      <ReviewDialog cal={reviewCal} open={!!reviewCal} onClose={() => setReviewCal(null)} onDone={invalidateAll} />
      <ApproveDialog cal={approveCal} open={!!approveCal} onClose={() => setApproveCal(null)} onDone={invalidateAll} />
    </Box>
  );
}
