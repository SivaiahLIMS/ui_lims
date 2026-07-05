import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, alpha, useTheme, Tooltip,
} from '@mui/material';
import {
  Search, Refresh, CheckCircle, Warning, Error as ErrorIcon,
  ManageAccounts, AccountTree, QrCode2,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── TYPES ────────────────────────────────────────────────────────────────────
interface ActiveInstrument {
  id: number;
  instrumentCode: string;
  name?: string;
  instrumentName?: string;
  make?: string;
  model?: string;
  manufacturer?: { manufacturerName?: string; country?: string };
  department?: string;
  status?: string;
  barcodeValue?: string;
  nextCalibrationDate?: string;
  lastCalibrationDate?: string;
  calibrationDueDate?: string;
  availability?: string;
  isAvailable?: boolean;
  reservationStatus?: string;
}

// ─── CALIBRATION STATUS ───────────────────────────────────────────────────────
type CalibState = 'current' | 'due-soon' | 'overdue' | 'unknown';

function getCalibState(instrument: ActiveInstrument): CalibState {
  const due = instrument.nextCalibrationDate ?? instrument.calibrationDueDate;
  if (!due) return 'unknown';
  const days = Math.floor((new Date(due).getTime() - Date.now()) / 86_400_000);
  if (days < 0)  return 'overdue';
  if (days <= 90) return 'due-soon';
  return 'current';
}

function CalibChip({ instrument }: { instrument: ActiveInstrument }) {
  const due = instrument.nextCalibrationDate ?? instrument.calibrationDueDate;
  const state = getCalibState(instrument);

  if (!due) return <Typography variant="caption" sx={{ color: 'text.disabled' }}>Not set</Typography>;

  const days = Math.floor((new Date(due).getTime() - Date.now()) / 86_400_000);
  const label = days < 0
    ? `Overdue ${Math.abs(days)}d`
    : days === 0 ? 'Due today'
    : days <= 90 ? `Due in ${days}d`
    : new Date(due).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const colorMap: Record<CalibState, 'success' | 'warning' | 'error' | 'default'> = {
    current:  'success',
    'due-soon': 'warning',
    overdue:  'error',
    unknown:  'default',
  };

  const iconMap: Record<CalibState, React.ReactNode> = {
    current:    <CheckCircle sx={{ fontSize: 13 }} />,
    'due-soon': <Warning sx={{ fontSize: 13 }} />,
    overdue:    <ErrorIcon sx={{ fontSize: 13 }} />,
    unknown:    null,
  };

  return (
    <Chip
      size="small"
      icon={iconMap[state] as any}
      label={label}
      color={colorMap[state]}
      sx={{ fontWeight: 600, fontSize: 11 }}
    />
  );
}

function AvailabilityChip({ instrument }: { instrument: ActiveInstrument }) {
  const raw = (instrument.availability ?? instrument.reservationStatus ?? '').toUpperCase();
  const isAvail = instrument.isAvailable !== false && !raw.includes('RESERVED') && !raw.includes('MAINTENANCE');
  const label = raw.includes('RESERVED') ? 'Reserved'
    : raw.includes('MAINTENANCE') ? 'In Maintenance'
    : raw === 'AVAILABLE' ? 'Available'
    : isAvail ? 'Available' : 'Unavailable';
  const color: 'success' | 'warning' | 'default' = label === 'Available' ? 'success' : label === 'Reserved' ? 'warning' : 'default';
  return <Chip size="small" label={label} color={color} sx={{ fontWeight: 600, fontSize: 11 }} />;
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentManagementPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [filterState, setFilterState] = useState<'all' | CalibState>('all');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['instruments-active', currentBranchId],
    queryFn:  () => instrumentsApi.listActiveInstruments(currentBranchId!),
    enabled:  !!currentBranchId,
    retry:    false,
  });

  const rows: ActiveInstrument[] = Array.isArray(data) ? data : (data as any)?.content ?? [];

  const counts = {
    total:    rows.length,
    overdue:  rows.filter(r => getCalibState(r) === 'overdue').length,
    dueSoon:  rows.filter(r => getCalibState(r) === 'due-soon').length,
    current:  rows.filter(r => getCalibState(r) === 'current').length,
  };

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const name = (r.name ?? r.instrumentName ?? '').toLowerCase();
    const matchSearch = !q || name.includes(q) || r.instrumentCode.toLowerCase().includes(q)
      || (r.department ?? '').toLowerCase().includes(q);
    const matchFilter = filterState === 'all' || getCalibState(r) === filterState;
    return matchSearch && matchFilter;
  });

  const {
    paged, page, totalPages, pageSize, sort,
    setPage, setPageSize, handleSort,
  } = useSortedPaginated(filtered, 'instrumentCode');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Fixed header ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Active Instruments" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Active Instruments</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Production-ready instruments — manage calibration schedules, maintenance, and reservations.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="outlined" size="small" startIcon={<AccountTree />}
              onClick={() => navigate('/instruments/lifecycle')}>
              Pending Lifecycle
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 2 }}>
          {[
            { label: 'Total Active',   value: counts.total,   color: theme.palette.primary.main,  state: 'all' as const },
            { label: 'Cal. Overdue',   value: counts.overdue, color: theme.palette.error.main,    state: 'overdue' as const },
            { label: 'Cal. Due Soon',  value: counts.dueSoon, color: theme.palette.warning.main,  state: 'due-soon' as const },
            { label: 'Cal. Current',   value: counts.current, color: theme.palette.success.main,  state: 'current' as const },
          ].map((s) => (
            <Card key={s.label}
              onClick={() => { setFilterState(f => f === s.state ? 'all' : s.state); setPage(0); }}
              sx={{
                p: 1.5, cursor: 'pointer', transition: 'all 0.15s',
                outline: filterState === s.state ? `2px solid ${s.color}` : 'none',
                '&:hover': { boxShadow: 3 },
              }}>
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

        {/* Search row */}
        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1} sx={{ pb: 1.5 }}>
          {filterState !== 'all' && (
            <Chip size="small" label={`Filter: ${filterState}`}
              onDelete={() => setFilterState('all')} color="primary" variant="outlined" />
          )}
          <TextField
            placeholder="Search by code, name, or department…"
            size="small"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 300 }}
          />
        </Stack>
      </Box>

      {/* ── Scrollable table ── */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load active instruments.</Alert>}

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <SortableCell label="Code"             field="instrumentCode"       sort={sort} onSort={handleSort} width={120} />
                      <SortableCell label="Instrument"       field="name"                 sort={sort} onSort={handleSort} />
                      <SortableCell label="Department"       field="department"           sort={sort} onSort={handleSort} />
                      <SortableCell label="Last Calibration" field="lastCalibrationDate"  sort={sort} onSort={handleSort} />
                      <SortableCell label="Next Calibration" field="nextCalibrationDate"  sort={sort} onSort={handleSort} />
                      <TableCell sx={{ fontWeight: 700 }}>Availability</TableCell>
                      <TableCell sx={{ fontWeight: 700, width: 100 }} align="center">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          <Box sx={{ py: 8, textAlign: 'center' }}>
                            <ManageAccounts sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                              {rows.length === 0 ? 'No active instruments yet' : 'No instruments match the filter'}
                            </Typography>
                            <Typography variant="body2" sx={{ color: 'text.disabled', mt: 0.5 }}>
                              {rows.length === 0 && 'Complete instrument onboarding on the Pending Lifecycle screen to activate instruments.'}
                            </Typography>
                            {rows.length === 0 && (
                              <Button variant="contained" size="small" sx={{ mt: 2 }}
                                startIcon={<AccountTree />} onClick={() => navigate('/instruments/lifecycle')}>
                                Go to Pending Lifecycle
                              </Button>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ) : paged.map((row) => {
                      const name = row.name ?? row.instrumentName ?? '—';
                      const mfr  = row.manufacturer?.manufacturerName ?? row.make ?? '—';
                      const lastCal = row.lastCalibrationDate;
                      return (
                        <TableRow key={row.id} hover sx={{ '& td': { py: 1.5 } }}>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12.5, color: 'primary.main' }}>
                                {row.instrumentCode}
                              </Typography>
                              {row.barcodeValue && (
                                <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: 0.25 }}>
                                <QrCode2 sx={{ fontSize: 11 }} />{row.barcodeValue}
                              </Typography>
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack spacing={0.25}>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{name}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                              {[mfr, row.model].filter(v => v && v !== '—').join(' · ') || '—'}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {row.department || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {lastCal ? new Date(lastCal).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <CalibChip instrument={row} />
                        </TableCell>
                        <TableCell>
                          <AvailabilityChip instrument={row} />
                        </TableCell>
                        <TableCell align="center">
                          <Tooltip title="Manage instrument lifecycle, calibration, and maintenance">
                            <Button size="small" variant="outlined"
                              startIcon={<ManageAccounts sx={{ fontSize: 14 }} />}
                              onClick={() => navigate(`/instruments/${row.id}/lifecycle`)}
                              sx={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
                              Manage
                            </Button>
                          </Tooltip>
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
