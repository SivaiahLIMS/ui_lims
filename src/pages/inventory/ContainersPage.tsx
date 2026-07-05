import React, { useState } from 'react';
import {
  Box, Card, Typography, Button, Chip, Stack, TextField,
  CircularProgress, Alert, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, alpha, useTheme, MenuItem, Select,
  FormControl, InputLabel, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Tabs, Tab,
  Drawer, Divider, Tooltip,
} from '@mui/material';
import {
  Add, Inventory2, Refresh, QrCodeScanner, Search, Close,
  MoveDown, CheckCircle, Cancel, History, ArrowForward, Block,
  DeleteOutline, VerifiedUser,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { containersApi, storageApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const LIFECYCLE_STATUSES = [
  'CREATED', 'QUARANTINE', 'APPROVED', 'AVAILABLE', 'RESERVED',
  'PARTIALLY_USED', 'CONSUMED', 'EXPIRED', 'DISPOSAL_PENDING', 'DISPOSED', 'BLOCKED',
];

const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  CREATED: 'info',
  QUARANTINE: 'warning',
  APPROVED: 'success',
  AVAILABLE: 'success',
  RESERVED: 'warning',
  PARTIALLY_USED: 'info',
  CONSUMED: 'default',
  EXPIRED: 'error',
  DISPOSAL_PENDING: 'warning',
  DISPOSED: 'default',
  BLOCKED: 'error',
};

const MOVEMENT_COLORS: Record<string, 'default' | 'success' | 'info' | 'warning' | 'error'> = {
  RECEIPT: 'success', RESERVATION: 'warning', RESERVATION_CANCELLED: 'default',
  ISSUE: 'info', CONSUMPTION: 'info', ADJUSTMENT: 'warning',
  TRANSFER: 'info', DISPOSAL: 'error', EXPIRY_BLOCK: 'error',
};

// ── Container Movement History Drawer ────────────────────────────────────────
function MovementDrawer({ containerId, open, onClose }: { containerId: number; open: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['container-movements', containerId],
    queryFn: () => containersApi.getMovements(containerId),
    enabled: open && !!containerId,
    retry: false,
  });
  const movements = unwrap(data);

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: 480, p: 0 } }}>
      <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack spacing={0}>
          <Typography variant="subtitle1" fontWeight={700}>Movement History</Typography>
          <Typography variant="caption" color="text.secondary">Container #{containerId}</Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}><Close /></IconButton>
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
        ) : movements.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <History sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
            <Typography color="text.secondary">No movements recorded.</Typography>
          </Box>
        ) : (
          <Stack spacing={0}>
            {movements.map((m: any, i: number) => {
              const color = theme.palette[MOVEMENT_COLORS[m.movementType] === 'success' ? 'success' : MOVEMENT_COLORS[m.movementType] === 'error' ? 'error' : MOVEMENT_COLORS[m.movementType] === 'warning' ? 'warning' : 'info']?.main ?? theme.palette.text.secondary;
              return (
                <Box key={m.id ?? i} sx={{ display: 'flex', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 28, flexShrink: 0 }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, mt: 1.5 }} />
                    {i < movements.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', mt: 0.5 }} />}
                  </Box>
                  <Box sx={{ pb: 2, flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Chip label={m.movementType ?? '—'} size="small" color={MOVEMENT_COLORS[m.movementType] ?? 'default'} />
                      {m.quantity != null && (
                        <Typography variant="body2" fontWeight={600}
                          sx={{ color: m.movementType === 'RECEIPT' ? 'success.main' : 'error.main' }}>
                          {m.movementType === 'RECEIPT' || m.movementType === 'ADJUSTMENT' ? '+' : '-'}{m.quantity} {m.unit ?? ''}
                        </Typography>
                      )}
                    </Stack>
                    {m.reason && <Typography variant="caption" color="text.secondary">{m.reason}</Typography>}
                    {m.referenceType && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        Ref: {m.referenceType} #{m.referenceId}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.disabled">
                      {m.performedBy ?? '—'} · {m.performedAt ? new Date(m.performedAt).toLocaleString() : '—'}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}

// ── Transfer Dialog ──────────────────────────────────────────────────────────
function TransferDialog({ container, open, onClose }: { container: any; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { currentBranchId } = useUIStore();
  const [form, setForm] = useState({ toLocationId: '', reason: '' });

  const { data: locData } = useQuery({
    queryKey: ['storage-locations', currentBranchId],
    queryFn: () => storageApi.getLocations(currentBranchId),
    enabled: open,
    retry: false,
  });
  const locations = unwrap(locData);

  const transferMutation = useMutation({
    mutationFn: () => containersApi.transfer(container?.id, {
      fromLocationId: container?.storageLocationId ?? container?.location?.id,
      toLocationId: Number(form.toLocationId),
      reason: form.reason,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['containers'] });
      queryClient.invalidateQueries({ queryKey: ['container-movements', container?.id] });
      onClose();
      setForm({ toLocationId: '', reason: '' });
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle fontWeight={700}>Transfer Container</DialogTitle>
      <DialogContent sx={{ pt: '16px !important' }}>
        <Stack spacing={2.5}>
          <Alert severity="info">
            Container <strong>{container?.barcode ?? `#${container?.id}`}</strong> will be moved to a new storage location.
          </Alert>
          {container?.location && (
            <Box sx={{ p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
              <Typography variant="caption" color="text.secondary">Current Location</Typography>
              <Typography variant="body2" fontWeight={600}>{container.location?.name ?? container.locationName ?? '—'}</Typography>
            </Box>
          )}
          <FormControl size="small" fullWidth required>
            <InputLabel>New Location</InputLabel>
            <Select value={form.toLocationId} label="New Location" onChange={(e) => setForm((p) => ({ ...p, toLocationId: e.target.value }))}>
              {locations.map((loc: any) => <MenuItem key={loc.id} value={loc.id}>{loc.name} ({loc.type ?? '—'})</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Reason for Transfer" fullWidth size="small" multiline minRows={2}
            value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!form.toLocationId || transferMutation.isPending}
          startIcon={transferMutation.isPending ? <CircularProgress size={16} /> : <ArrowForward />}
          onClick={() => transferMutation.mutate()}>
          Transfer
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Reservations Tab ─────────────────────────────────────────────────────────
function ReservationsTab() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['container-reservations', currentBranchId, statusFilter],
    queryFn: () => containersApi.getReservations(currentBranchId, statusFilter || undefined),
    retry: false,
  });
  const reservations = unwrap(data);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => containersApi.cancelReservation(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['container-reservations'] }),
  });
  const convertMutation = useMutation({
    mutationFn: ({ id }: { id: number }) => containersApi.convertReservation(id, {}, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['container-reservations'] }),
  });

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="CONVERTED">Converted</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
            <MenuItem value="EXPIRED">Expired</MenuItem>
          </Select>
        </FormControl>
        <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
      </Stack>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Reservation #', 'Container', 'Chemical', 'Qty Reserved', 'Purpose', 'Reserved By', 'Expires At', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {reservations.length === 0 ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 5, color: 'text.secondary' }}>No reservations found.</TableCell></TableRow>
              ) : reservations.map((r: any) => (
                <TableRow key={r.id} hover>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.reservationNumber ?? `RES-${r.id}`}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{r.container?.barcode ?? r.containerId ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{r.chemicalName ?? r.container?.chemical?.name ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" fontWeight={600}>{r.reservedQuantity ?? r.quantity ?? '—'} {r.unit ?? ''}</Typography></TableCell>
                  <TableCell>
                    <Stack spacing={0}>
                      <Typography variant="body2">{r.purpose ?? '—'}</Typography>
                      {r.reservedForType && <Typography variant="caption" color="text.secondary">{r.reservedForType} #{r.reservedForId}</Typography>}
                    </Stack>
                  </TableCell>
                  <TableCell><Typography variant="body2">{r.reservedBy ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{r.expiresAt ? new Date(r.expiresAt).toLocaleString() : '—'}</Typography></TableCell>
                  <TableCell>
                    <Chip label={r.status ?? '—'} size="small"
                      color={r.status === 'ACTIVE' ? 'warning' : r.status === 'CONVERTED' ? 'success' : r.status === 'CANCELLED' ? 'default' : 'error'} />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      {r.status === 'ACTIVE' && (
                        <>
                          <Tooltip title="Convert to usage"><IconButton size="small" color="success" onClick={() => convertMutation.mutate({ id: r.id })}><CheckCircle sx={{ fontSize: 16 }} /></IconButton></Tooltip>
                          <Tooltip title="Cancel reservation"><IconButton size="small" color="error" onClick={() => cancelMutation.mutate(r.id)}><Cancel sx={{ fontSize: 16 }} /></IconButton></Tooltip>
                        </>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function ContainersPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeResult, setBarcodeResult] = useState<any>(null);
  const [barcodeError, setBarcodeError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ barcode: '', type: '', capacity: '', unit: '', chemicalId: '' });
  const [movementDrawer, setMovementDrawer] = useState<number | null>(null);
  const [transferDialog, setTransferDialog] = useState<any | null>(null);
  const [approveDialog, setApproveDialog] = useState<any | null>(null);
  const [approveRemarks, setApproveRemarks] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['containers', currentBranchId, statusFilter],
    queryFn: () => containersApi.list(currentBranchId, statusFilter || undefined),
    retry: false,
  });

  const containers: any[] = unwrap(data);

  const filtered = containers.filter((c: any) => {
    const q = search.toLowerCase();
    const bc = (c.barcode ?? c.containerId ?? '').toLowerCase();
    const name = (c.chemical?.name ?? c.chemicalName ?? '').toLowerCase();
    return !q || bc.includes(q) || name.includes(q);
  });

  const stats = [
    { label: 'Total', value: containers.length, color: theme.palette.primary.main },
    { label: 'Available', value: containers.filter((c) => c.status === 'AVAILABLE').length, color: theme.palette.success.main },
    { label: 'Reserved', value: containers.filter((c) => c.status === 'RESERVED').length, color: theme.palette.warning.main },
    { label: 'Expired', value: containers.filter((c) => c.status === 'EXPIRED').length, color: theme.palette.error.main },
    { label: 'Quarantine', value: containers.filter((c) => c.status === 'QUARANTINE').length, color: theme.palette.warning.dark ?? theme.palette.warning.main },
  ];

  const createMutation = useMutation({
    mutationFn: () => containersApi.create({
      barcode: form.barcode, type: form.type,
      capacity: Number(form.capacity), unit: form.unit,
    }, currentBranchId),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({ barcode: '', type: '', capacity: '', unit: '', chemicalId: '' });
      queryClient.invalidateQueries({ queryKey: ['containers', currentBranchId] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: unknown }) => containersApi.approve(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['containers', currentBranchId] }); setApproveDialog(null); setApproveRemarks(''); },
  });

  const barcodeLookupMutation = useMutation({
    mutationFn: (barcode: string) => containersApi.lookupBarcode(barcode),
    onSuccess: (res) => { setBarcodeResult(res?.data ?? res); setBarcodeError(''); },
    onError: () => { setBarcodeResult(null); setBarcodeError('Container not found for this barcode.'); },
  });

  const handleBarcodeScan = () => {
    if (!barcodeInput.trim()) return;
    barcodeLookupMutation.mutate(barcodeInput.trim());
  };

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" sx={{ mb: 3, alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Container Management</Typography>
          <Typography variant="body2" color="text.secondary">Full lifecycle — receipt, QA release, FEFO reservation, movement tracking, transfer.</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <IconButton size="small" onClick={() => refetch()} sx={{ color: 'text.secondary' }}><Refresh /></IconButton>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>Add Container</Button>
        </Stack>
      </Stack>

      {/* KPI row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 2, mb: 3 }}>
        {stats.map((s) => (
          <Card key={s.label} sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" fontWeight={700} sx={{ color: s.color }}>{s.value}</Typography>
            <Typography variant="caption" color="text.secondary">{s.label}</Typography>
          </Card>
        ))}
      </Box>

      {/* Barcode lookup */}
      <Card sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <QrCodeScanner sx={{ color: 'primary.main', fontSize: 22 }} />
          <Typography variant="subtitle2" fontWeight={600} sx={{ width: 140, flexShrink: 0 }}>Barcode / QR Lookup</Typography>
          <TextField
            size="small" placeholder="Scan or enter barcode…" sx={{ flex: 1, maxWidth: 320 }}
            value={barcodeInput} onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleBarcodeScan()}
            slotProps={{ input: { startAdornment: <Search sx={{ fontSize: 18, mr: 0.5, color: 'text.secondary' }} /> } }}
          />
          <Button variant="contained" size="small" onClick={handleBarcodeScan} disabled={barcodeLookupMutation.isPending}>
            {barcodeLookupMutation.isPending ? <CircularProgress size={16} /> : 'Lookup'}
          </Button>
          {barcodeResult && <Button size="small" variant="text" onClick={() => { setBarcodeResult(null); setBarcodeInput(''); }}>Clear</Button>}
        </Stack>
        {barcodeError && <Alert severity="error" sx={{ mt: 1.5 }}>{barcodeError}</Alert>}
        {barcodeResult && (
          <Box sx={{ mt: 1.5, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
            <Stack direction="row" spacing={3} flexWrap="wrap" gap={1.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">Container</Typography>
                <Typography variant="body2" fontWeight={700}>{barcodeResult.barcode ?? barcodeResult.containerId}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Chemical</Typography>
                <Typography variant="body2" fontWeight={600}>{barcodeResult.chemical?.name ?? barcodeResult.chemicalName ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Lot</Typography>
                <Typography variant="body2">{barcodeResult.lotNumber ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Available Qty</Typography>
                <Typography variant="body2" fontWeight={700} color="success.main">{barcodeResult.availableQuantity ?? barcodeResult.currentQuantity ?? '—'} {barcodeResult.unit ?? ''}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Expiry</Typography>
                <Typography variant="body2" sx={{ color: barcodeResult.expiryDate && new Date(barcodeResult.expiryDate) < new Date() ? 'error.main' : 'text.primary' }}>
                  {barcodeResult.expiryDate ? new Date(barcodeResult.expiryDate).toLocaleDateString() : '—'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Location</Typography>
                <Typography variant="body2">{barcodeResult.location?.name ?? barcodeResult.locationName ?? '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Status</Typography>
                <Chip label={barcodeResult.status ?? '—'} size="small" color={STATUS_COLOR[barcodeResult.status] ?? 'default'} />
              </Box>
            </Stack>
          </Box>
        )}
      </Card>

      {isError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load containers from server.</Alert>}

      <Card>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, px: 2 }}>
          <Tab label="All Containers" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
          <Tab label="Reservations" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
        </Tabs>

        {tab === 0 && (
          <Box>
            <Stack direction="row" spacing={1.5} sx={{ p: 2, pb: 1.5, alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <TextField placeholder="Search barcode or chemical…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
                slotProps={{ input: { startAdornment: <Search sx={{ fontSize: 18, mr: 0.5 }} /> } }} sx={{ width: 260 }} />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Status</InputLabel>
                <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
                  <MenuItem value="">All</MenuItem>
                  {LIFECYCLE_STATUSES.map((s) => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>

            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
            ) : filtered.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <Inventory2 sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">No containers found</Typography>
                <Button variant="contained" startIcon={<Add />} sx={{ mt: 2 }} onClick={() => setCreateOpen(true)}>Add Container</Button>
              </Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                      {['Barcode', 'Chemical', 'Type', 'Available Qty', 'Initial Qty', 'Expiry', 'Location', 'Status', 'Actions'].map((h) => (
                        <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filtered.map((c: any) => {
                      const isExpired = c.expiryDate && new Date(c.expiryDate) < new Date();
                      const isExpiring = c.expiryDate && !isExpired && new Date(c.expiryDate) < new Date(Date.now() + 30 * 86400000);
                      return (
                        <TableRow key={c.id ?? c.barcode} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                              {c.barcode ?? c.containerId ?? c.id}
                            </Typography>
                            {c.containerNumber && <Typography variant="caption" color="text.secondary">{c.containerNumber}</Typography>}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>{c.chemical?.name ?? c.chemicalName ?? '—'}</Typography>
                            {c.lotNumber && <Typography variant="caption" color="text.secondary">Lot: {c.lotNumber}</Typography>}
                          </TableCell>
                          <TableCell><Typography variant="body2">{c.type ?? c.containerType ?? '—'}</Typography></TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight={700} color={c.availableQuantity === 0 ? 'text.disabled' : 'success.main'}>
                              {c.availableQuantity ?? c.currentQuantity ?? '—'} {c.unit ?? ''}
                            </Typography>
                            {c.reservedQuantity > 0 && (
                              <Typography variant="caption" color="warning.main">{c.reservedQuantity} reserved</Typography>
                            )}
                          </TableCell>
                          <TableCell><Typography variant="body2">{c.initialQuantity ?? c.capacity ? `${c.initialQuantity ?? c.capacity} ${c.unit ?? ''}` : '—'}</Typography></TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ color: isExpired ? 'error.main' : isExpiring ? 'warning.main' : 'text.secondary', fontWeight: isExpired || isExpiring ? 700 : 400 }}>
                              {c.expiryDate ? new Date(c.expiryDate).toLocaleDateString() : '—'}
                            </Typography>
                            {isExpired && <Typography variant="caption" color="error.main">Expired</Typography>}
                            {isExpiring && <Typography variant="caption" color="warning.main">&lt;30d</Typography>}
                          </TableCell>
                          <TableCell><Typography variant="body2" color="text.secondary">{c.location?.name ?? c.locationName ?? '—'}</Typography></TableCell>
                          <TableCell>
                            <Chip label={c.status ?? 'UNKNOWN'} size="small" color={STATUS_COLOR[c.status] ?? 'default'} />
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.25}>
                              <Tooltip title="Movement History">
                                <IconButton size="small" onClick={() => setMovementDrawer(c.id)}><History sx={{ fontSize: 16 }} /></IconButton>
                              </Tooltip>
                              <Tooltip title="Transfer to Location">
                                <IconButton size="small" color="primary" onClick={() => setTransferDialog(c)}><MoveDown sx={{ fontSize: 16 }} /></IconButton>
                              </Tooltip>
                              {(c.status === 'QUARANTINE' || c.status === 'CREATED') && (
                                <Tooltip title="Approve for Use">
                                  <IconButton size="small" color="success"
                                    onClick={() => { setApproveDialog(c); setApproveRemarks(''); }}>
                                    <VerifiedUser sx={{ fontSize: 16 }} />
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
            )}
          </Box>
        )}

        {tab === 1 && <ReservationsTab />}
      </Card>

      {/* Create Container Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Add Container</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2.5}>
            <Alert severity="info">Containers receive a unique barcode for tracking. Format: TENANT-BRANCH-CHEM-CONT</Alert>
            <TextField label="Barcode / QR Code" fullWidth value={form.barcode} onChange={(e) => setForm((p) => ({ ...p, barcode: e.target.value }))} required
              placeholder="e.g. SVH-NJ-METHANOL-000001" />
            <FormControl size="small" fullWidth>
              <InputLabel>Container Type</InputLabel>
              <Select value={form.type} label="Container Type" onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}>
                {['Vial', 'Flask', 'Bottle', 'Drum', 'Carboy', 'Bag', 'Can', 'Cylinder', 'Other'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <Stack direction="row" spacing={2}>
              <TextField label="Initial Capacity" type="number" fullWidth value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} />
              <TextField label="Unit" fullWidth value={form.unit} onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} placeholder="mL, L, g, kg" />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createMutation.mutate()}
            disabled={!form.barcode.trim() || createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Approve Container dialog */}
      <Dialog open={!!approveDialog} onClose={() => setApproveDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Approve Container for Use</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Alert severity="success" sx={{ mb: 2 }}>
            Container <strong>{approveDialog?.barcode}</strong> will be set to APPROVED / AVAILABLE.
          </Alert>
          <TextField label="Remarks (optional)" fullWidth multiline minRows={2} value={approveRemarks} onChange={(e) => setApproveRemarks(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setApproveDialog(null)}>Cancel</Button>
          <Button variant="contained" color="success" disabled={approveMutation.isPending}
            startIcon={approveMutation.isPending ? <CircularProgress size={16} /> : <CheckCircle />}
            onClick={() => approveMutation.mutate({ id: approveDialog.id, data: { remarks: approveRemarks } })}>
            Approve
          </Button>
        </DialogActions>
      </Dialog>

      {/* Movement History Drawer */}
      {movementDrawer !== null && (
        <MovementDrawer containerId={movementDrawer} open={movementDrawer !== null} onClose={() => setMovementDrawer(null)} />
      )}

      {/* Transfer Dialog */}
      {transferDialog && (
        <TransferDialog container={transferDialog} open={!!transferDialog} onClose={() => setTransferDialog(null)} />
      )}
    </Box>
  );
}
