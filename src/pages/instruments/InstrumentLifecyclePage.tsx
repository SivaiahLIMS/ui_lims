import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, alpha, useTheme, Tooltip,
} from '@mui/material';
import {
  Search, Refresh, CheckCircle, RadioButtonUnchecked, PlayArrow,
  AccountTree, HourglassTop,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── TYPES ────────────────────────────────────────────────────────────────────
export type LifecycleStatus =
  | 'DRAFT'
  | 'REGISTRATION_PENDING'
  | 'REGISTERED'
  | 'INSTALLATION_IN_PROGRESS'
  | 'INSTALLATION_COMPLETED'
  | 'IQ_COMPLETED'
  | 'OQ_COMPLETED'
  | 'QUALIFICATION_COMPLETED'
  | 'CALIBRATION_COMPLETED'
  | 'ACTIVE'
  | 'RETIRED'
  | string;

interface InstrumentRow {
  id: number | string;
  instrumentCode: string;
  name?: string;
  instrumentName?: string;
  make?: string;
  model?: string;
  department?: string;
  status?: string;
  lifecycleStatus?: string;
}

// ─── LIFECYCLE PHASES (mini stepper) ─────────────────────────────────────────
// 5 phases shown in the table row — IQ/OQ/PQ are grouped as "Qualify"
const PHASES = [
  { key: 'registration', label: 'Register' },
  { key: 'installation', label: 'Install' },
  { key: 'qualification', label: 'Qualify' },
  { key: 'calibration',  label: 'Calibrate' },
  { key: 'activate',     label: 'Activate' },
];

type StepState = 'done' | 'current' | 'pending';

function getPhaseStates(status: string): StepState[] {
  const s = status.toUpperCase();
  if (s === 'CALIBRATION_COMPLETED')     return ['done', 'done', 'done', 'done', 'current'];
  if (s === 'QUALIFICATION_COMPLETED')   return ['done', 'done', 'done', 'current', 'pending'];
  if (s === 'IQ_COMPLETED' || s === 'OQ_COMPLETED') return ['done', 'done', 'current', 'pending', 'pending'];
  if (s === 'INSTALLATION_COMPLETED')    return ['done', 'done', 'current', 'pending', 'pending'];
  if (s === 'REGISTERED' || s.includes('INSTALLATION')) return ['done', 'current', 'pending', 'pending', 'pending'];
  // DRAFT, REGISTRATION_PENDING
  return ['current', 'pending', 'pending', 'pending', 'pending'];
}

function getCurrentStepLabel(status: string): string {
  switch (status.toUpperCase()) {
    case 'DRAFT':                    return 'Draft';
    case 'REGISTRATION_PENDING':     return 'Awaiting Approval';
    case 'REGISTERED':               return 'Awaiting Install';
    case 'INSTALLATION_IN_PROGRESS': return 'Installing';
    case 'INSTALLATION_COMPLETED':   return 'Awaiting IQ';
    case 'IQ_COMPLETED':             return 'Awaiting OQ';
    case 'OQ_COMPLETED':             return 'Awaiting PQ';
    case 'QUALIFICATION_COMPLETED':  return 'Awaiting Calibration';
    case 'CALIBRATION_COMPLETED':    return 'Ready to Activate';
    default: return status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
}

// ─── MINI STEPPER ─────────────────────────────────────────────────────────────
function LifecycleStepper({ status }: { status: string }) {
  const theme  = useTheme();
  const states = getPhaseStates(status);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      {PHASES.map((phase, idx) => {
        const state  = states[idx];
        const isLast = idx === PHASES.length - 1;
        const dotBg  = state === 'done'    ? theme.palette.success.main
          : state === 'current' ? theme.palette.primary.main
          : alpha(theme.palette.text.disabled, 0.15);
        const dotColor = state === 'done' || state === 'current' ? '#fff' : theme.palette.text.disabled;

        return (
          <React.Fragment key={phase.key}>
            <Tooltip title={phase.label} arrow>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}>
                <Box sx={{
                  width: 26, height: 26, borderRadius: '50%', bgcolor: dotBg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: dotColor,
                  fontSize: 13, fontWeight: 700, flexShrink: 0, transition: 'background-color 0.2s',
                  boxShadow: state === 'current' ? `0 0 0 3px ${alpha(theme.palette.primary.main, 0.2)}` : 'none',
                }}>
                  {state === 'done'    ? <CheckCircle sx={{ fontSize: 15 }} />
                   : state === 'current' ? <PlayArrow sx={{ fontSize: 13 }} />
                   : <RadioButtonUnchecked sx={{ fontSize: 13 }} />}
                </Box>
                <Typography variant="caption" sx={{
                  fontSize: 9, fontWeight: state === 'current' ? 700 : 400,
                  color: state === 'done' ? 'success.main' : state === 'current' ? 'primary.main' : 'text.disabled',
                  lineHeight: 1, whiteSpace: 'nowrap',
                }}>
                  {phase.label}
                </Typography>
              </Box>
            </Tooltip>
            {!isLast && (
              <Box sx={{
                width: 18, height: 2,
                bgcolor: states[idx] === 'done' ? theme.palette.success.main : theme.palette.divider,
                mb: 1.5, mx: 0.25, flexShrink: 0, transition: 'background-color 0.2s',
              }} />
            )}
          </React.Fragment>
        );
      })}
    </Box>
  );
}

// ─── STATUS BADGE ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  const label = s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const color: 'default' | 'primary' | 'secondary' | 'warning' | 'info' | 'success' | 'error' =
    s === 'DRAFT'                    ? 'default'
    : s === 'REGISTRATION_PENDING'   ? 'warning'
    : s === 'REGISTERED'             ? 'default'
    : s === 'INSTALLATION_IN_PROGRESS' ? 'primary'
    : s === 'INSTALLATION_COMPLETED' ? 'info'
    : s === 'IQ_COMPLETED'           ? 'info'
    : s === 'OQ_COMPLETED'           ? 'info'
    : s === 'QUALIFICATION_COMPLETED' ? 'secondary'
    : s === 'CALIBRATION_COMPLETED'  ? 'success'
    : 'default';

  return (
    <Chip
      size="small" label={label} color={color}
      sx={{ fontWeight: 600, fontSize: 10, maxWidth: 220, mt: 0.5 }}
    />
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentLifecyclePage() {
  const theme    = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['instruments-pending', currentBranchId],
    queryFn:  () => instrumentsApi.listPending(currentBranchId!),
    enabled:  !!currentBranchId,
    retry:    false,
  });

  const rows: InstrumentRow[] = Array.isArray(data) ? data : (data as any)?.content ?? [];

  const searched = rows.filter((r) => {
    const q    = search.toLowerCase();
    const name = (r.name ?? r.instrumentName ?? '').toLowerCase();
    return !q || name.includes(q) || r.instrumentCode.toLowerCase().includes(q)
      || (r.department ?? '').toLowerCase().includes(q);
  });

  const { paged, page, totalPages, pageSize, sort, setPage, setPageSize, handleSort } =
    useSortedPaginated(searched, 'instrumentCode');

  const counts = {
    total:         rows.length,
    registration:  rows.filter(r => ['DRAFT', 'REGISTRATION_PENDING'].includes((r.status ?? r.lifecycleStatus ?? '').toUpperCase())).length,
    installation:  rows.filter(r => {
      const s = (r.status ?? r.lifecycleStatus ?? '').toUpperCase();
      return ['REGISTERED', 'INSTALLATION_IN_PROGRESS', 'INSTALLATION_COMPLETED'].includes(s);
    }).length,
    qualification: rows.filter(r => {
      const s = (r.status ?? r.lifecycleStatus ?? '').toUpperCase();
      return ['IQ_COMPLETED', 'OQ_COMPLETED', 'QUALIFICATION_COMPLETED'].includes(s);
    }).length,
    activation:    rows.filter(r => (r.status ?? r.lifecycleStatus ?? '').toUpperCase() === 'CALIBRATION_COMPLETED').length,
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Fixed header ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Pending Lifecycle" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Pending Lifecycle</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Track instruments from registration through qualification, calibration, and activation.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="outlined" size="small" startIcon={<AccountTree />}
              onClick={() => navigate('/instruments/active')}>
              Active Instruments
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 2 }}>
          {[
            { label: 'Total Pending',      value: counts.total,        color: theme.palette.primary.main },
            { label: 'In Registration',    value: counts.registration, color: theme.palette.warning.main },
            { label: 'In Installation',    value: counts.installation, color: theme.palette.info.main },
            { label: 'In Qualification',   value: counts.qualification, color: theme.palette.secondary.main },
          ].map((s) => (
            <Card key={s.label} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 8, height: 34, borderRadius: 1, bgcolor: s.color, flexShrink: 0 }} />
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>{s.value}</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.label}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        {/* Search */}
        <Stack direction="row" alignItems="center" justifyContent="flex-end" sx={{ pb: 1.5 }}>
          <TextField
            placeholder="Search by code, name, or department…"
            size="small" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 300 }}
          />
        </Stack>
      </Box>

      {/* ── Scrollable table ── */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load pending instruments.</Alert>}

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <SortableCell label="Code"         field="instrumentCode" sort={sort} onSort={handleSort} width={120} />
                      <SortableCell label="Instrument"   field="name"           sort={sort} onSort={handleSort} />
                      <TableCell sx={{ fontWeight: 700, width: 300 }}>Lifecycle Progress</TableCell>
                      <SortableCell label="Current Step" field="status"         sort={sort} onSort={handleSort} width={180} />
                      <SortableCell label="Dept."        field="department"     sort={sort} onSort={handleSort} width={90} />
                      <TableCell sx={{ fontWeight: 700, width: 110 }} align="center">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6}>
                          <Box sx={{ py: 8, textAlign: 'center' }}>
                            <CheckCircle sx={{ fontSize: 48, color: 'success.light', mb: 1.5 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                              {rows.length === 0 ? 'No instruments in onboarding' : 'No results match the search'}
                            </Typography>
                            {rows.length === 0 && (
                              <Typography variant="body2" sx={{ color: 'text.disabled', mt: 0.5 }}>
                                All registered instruments have completed their initial lifecycle and are active.
                              </Typography>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ) : paged.map((row) => {
                      const status = row.status ?? row.lifecycleStatus ?? 'DRAFT';
                      const name   = row.name ?? row.instrumentName ?? '—';
                      return (
                        <TableRow key={row.id} hover sx={{ '& td': { py: 1.5 } }}>
                          <TableCell>
                            <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12.5, color: 'primary.main' }}>
                              {row.instrumentCode}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography variant="body2" sx={{ fontWeight: 700 }}>{name}</Typography>
                              {(row.make || row.model) && (
                                <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                                  {[row.make, row.model].filter(Boolean).join(' · ')}
                                </Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell><LifecycleStepper status={status} /></TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <HourglassTop sx={{ fontSize: 14, color: 'primary.main' }} />
                              <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main', fontSize: 12 }}>
                                {getCurrentStepLabel(status)}
                              </Typography>
                            </Stack>
                            <StatusBadge status={status} />
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>{row.department || '—'}</Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Button
                              size="small" variant="contained"
                              startIcon={<PlayArrow sx={{ fontSize: 14 }} />}
                              onClick={() => navigate(`/instruments/${row.id}/lifecycle`)}
                              sx={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}
                            >
                              Continue
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <PaginationBar
                page={page} pageSize={pageSize} totalPages={totalPages} total={searched.length}
                onPage={setPage} onPageSize={setPageSize}
                firstCode={paged[0]?.instrumentCode} lastCode={paged[paged.length - 1]?.instrumentCode}
                entityLabel="instruments"
              />
            </>
          )}
        </Card>
      </Box>
    </Box>
  );
}
