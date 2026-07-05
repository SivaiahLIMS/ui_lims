import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Tab, Tabs, Divider, Tooltip, LinearProgress, Checkbox,
  Paper, Badge,
} from '@mui/material';
import {
  LockOutlined, LockOpen, QrCodeScanner, Refresh, Search,
  CheckCircle, Warning, Cancel, Science, Inventory2,
  LocalShipping, AccessTime, Delete, Visibility, Add,
  FlashOn, BarChart, PlayArrow, Timer, FilterList,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { chemicalLocksApi, containersApi, chemicalsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const LOCK_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  ACTIVE: 'warning', RELEASED: 'success', EXPIRED: 'error', CONVERTED_TO_USAGE: 'info',
};

const CONTAINER_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  AVAILABLE: 'success', RESERVED: 'warning', PARTIALLY_USED: 'info',
  QUARANTINE: 'warning', CONSUMED: 'default', EXPIRED: 'error',
  BLOCKED: 'error', DISPOSAL_PENDING: 'error', DISPOSED: 'default',
};

function StatusChip({ status, colorMap }: { status?: string; colorMap: Record<string, any> }) {
  if (!status) return <Chip label="—" size="small" />;
  return <Chip label={status.replace(/_/g, ' ')} size="small" color={colorMap[status] ?? 'default'} />;
}

function TimeLeft({ expiresAt }: { expiresAt?: string }) {
  if (!expiresAt) return <Typography variant="body2" color="text.secondary">—</Typography>;
  const diff = new Date(expiresAt).getTime() - Date.now();
  const mins = Math.floor(diff / 60000);
  if (diff < 0) return <Typography variant="caption" color="error.main" fontWeight={700}>Expired</Typography>;
  if (mins < 5) return <Typography variant="caption" color="error.main" fontWeight={700}>{mins}m left</Typography>;
  if (mins < 30) return <Typography variant="caption" color="warning.main" fontWeight={700}>{mins}m left</Typography>;
  return <Typography variant="caption" color="text.secondary">{mins}m left</Typography>;
}

function KpiCard({ label, value, color, icon }: { label: string; value: number | string; color: string; icon: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Card sx={{ p: 2.5, flex: 1, minWidth: 130, borderTop: `3px solid ${color}`, display: 'flex', alignItems: 'flex-start', gap: 2 }}>
      <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha(color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {React.cloneElement(icon as React.ReactElement, { sx: { color, fontSize: 22 } })}
      </Box>
      <Box>
        <Typography variant="h4" fontWeight={800} sx={{ color, lineHeight: 1 }}>{value}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mt: 0.25, display: 'block' }}>{label}</Typography>
      </Box>
    </Card>
  );
}

// ── 1. Inventory Dashboard Tab ───────────────────────────────────────────────
function InventoryDashboardTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();

  const { data: locksData } = useQuery({ queryKey: ['chem-locks-active', currentBranchId], queryFn: () => chemicalLocksApi.getActive(currentBranchId), retry: false });
  const { data: containersData } = useQuery({ queryKey: ['containers', currentBranchId], queryFn: () => containersApi.list(currentBranchId), retry: false });
  const { data: expiry30 } = useQuery({ queryKey: ['chem-expiry-30', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 30), retry: false });

  const locks = unwrap(locksData);
  const containers = unwrap(containersData);
  const expiringContainers = unwrap(expiry30);

  const byStatus = (s: string) => containers.filter((c: any) => c.status === s).length;
  const activeLocks = locks.filter((l: any) => l.status === 'ACTIVE').length;
  const expiredLocks = locks.filter((l: any) => l.status === 'EXPIRED').length;
  const consumedToday = locks.filter((l: any) => {
    const today = new Date().toDateString();
    return l.status === 'CONVERTED_TO_USAGE' && l.consumedAt && new Date(l.consumedAt).toDateString() === today;
  }).length;

  const totalAvailableQty = containers
    .filter((c: any) => c.status === 'AVAILABLE' || c.status === 'PARTIALLY_USED')
    .reduce((sum: number, c: any) => sum + (parseFloat(c.availableQuantity ?? 0) || 0), 0);

  const kpis = [
    { label: 'Available Containers', value: byStatus('AVAILABLE'), color: theme.palette.success.main, icon: <Inventory2 /> },
    { label: 'Locked / Reserved', value: byStatus('RESERVED'), color: theme.palette.warning.main, icon: <LockOutlined /> },
    { label: 'Active Locks', value: activeLocks, color: theme.palette.warning.dark, icon: <LockOutlined /> },
    { label: 'Expired Locks', value: expiredLocks, color: theme.palette.error.main, icon: <Cancel /> },
    { label: 'Consumed Today', value: consumedToday, color: theme.palette.info.main, icon: <CheckCircle /> },
    { label: 'Expiring ≤30d', value: expiringContainers.length, color: '#F59E0B', icon: <AccessTime /> },
    { label: 'Total Available Qty', value: `${totalAvailableQty.toFixed(0)} mL`, color: theme.palette.primary.main, icon: <BarChart /> },
  ];

  const recentLocks = [...locks].sort((a, b) => new Date(b.lockedAt ?? 0).getTime() - new Date(a.lockedAt ?? 0).getTime()).slice(0, 8);

  return (
    <Box sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 3 }}>
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        {/* Recent lock activity */}
        <Card sx={{ overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <LockOutlined sx={{ color: 'warning.main', fontSize: 18 }} />
            <Typography variant="subtitle2" fontWeight={700}>Recent Lock Activity</Typography>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableBody>
                {recentLocks.length === 0 ? (
                  <TableRow><TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary' }}>No lock activity yet.</TableCell></TableRow>
                ) : recentLocks.map((l: any) => (
                  <TableRow key={l.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace', fontSize: 12 }}>{l.lockGroupNo ?? '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">{l.chemicalMaster?.chemicalName ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{l.lockedQuantity} {l.unit}</Typography>
                    </TableCell>
                    <TableCell><StatusChip status={l.status} colorMap={LOCK_COLOR} /></TableCell>
                    <TableCell align="right"><TimeLeft expiresAt={l.expiresAt} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* Container status breakdown */}
        <Card sx={{ p: 2.5 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
            <Inventory2 sx={{ color: 'primary.main', fontSize: 18 }} />
            <Typography variant="subtitle2" fontWeight={700}>Container Status Breakdown</Typography>
          </Stack>
          <Stack spacing={1.5}>
            {[
              { label: 'Available', count: byStatus('AVAILABLE'), color: theme.palette.success.main },
              { label: 'Reserved', count: byStatus('RESERVED'), color: theme.palette.warning.main },
              { label: 'Partially Used', count: byStatus('PARTIALLY_USED'), color: theme.palette.info.main },
              { label: 'Quarantine', count: byStatus('QUARANTINE'), color: theme.palette.warning.dark },
              { label: 'Consumed', count: byStatus('CONSUMED'), color: theme.palette.text.secondary as string },
              { label: 'Expired', count: byStatus('EXPIRED'), color: theme.palette.error.main },
            ].map(({ label, count, color }) => (
              <Box key={label}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
                  <Typography variant="caption" fontWeight={700} sx={{ color }}>{count}</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={containers.length > 0 ? (count / containers.length) * 100 : 0}
                  sx={{ height: 6, borderRadius: 3, bgcolor: alpha(color, 0.1), '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 3 } }} />
              </Box>
            ))}
          </Stack>
        </Card>
      </Box>
    </Box>
  );
}

// ── 2. FEFO Lock Tab ─────────────────────────────────────────────────────────
function FefoLockTab() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    chemicalMasterId: '', quantity: '', unit: 'mL',
    purpose: '', referenceType: '', referenceId: '', lockMinutes: '30',
  });
  const [lockResult, setLockResult] = useState<any>(null);
  const [releaseForm, setReleaseForm] = useState({ reason: '' });
  const [consumeForm, setConsumeForm] = useState({ quantityConsumed: '', reason: '' });
  const [actionDialog, setActionDialog] = useState<'release' | 'consume' | null>(null);

  const { data: mastersData } = useQuery({ queryKey: ['chem-masters', currentBranchId], queryFn: () => chemicalsApi.getMasters(currentBranchId), retry: false });
  const masters = unwrap(mastersData);

  const lockMutation = useMutation({
    mutationFn: () => chemicalLocksApi.createFefoLock({
      chemicalMasterId: Number(form.chemicalMasterId),
      quantity: Number(form.quantity),
      unit: form.unit,
      purpose: form.purpose || undefined,
      referenceType: form.referenceType || undefined,
      referenceId: form.referenceId ? Number(form.referenceId) : undefined,
      lockMinutes: Number(form.lockMinutes),
    }),
    onSuccess: (res: any) => {
      setLockResult(res?.data ?? res);
      queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] });
      queryClient.invalidateQueries({ queryKey: ['containers', currentBranchId] });
    },
  });

  const releaseMutation = useMutation({
    mutationFn: () => chemicalLocksApi.release(lockResult?.lockGroupNo, releaseForm),
    onSuccess: () => { setLockResult(null); setActionDialog(null); queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] }); },
  });

  const consumeMutation = useMutation({
    mutationFn: () => chemicalLocksApi.consume(lockResult?.lockGroupNo, { ...consumeForm, quantityConsumed: Number(consumeForm.quantityConsumed) }),
    onSuccess: () => { setLockResult(null); setActionDialog(null); queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] }); },
  });

  const f = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Box sx={{ p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '400px 1fr' }, gap: 3, alignItems: 'start' }}>
      {/* Lock Form */}
      <Card sx={{ p: 2.5, border: `2px solid ${alpha(theme.palette.warning.main, 0.3)}` }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2.5 }}>
          <Box sx={{ width: 40, height: 40, bgcolor: alpha(theme.palette.warning.main, 0.1), borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <LockOutlined sx={{ color: 'warning.main', fontSize: 22 }} />
          </Box>
          <Box>
            <Typography variant="h6" fontWeight={700}>FEFO Reservation Lock</Typography>
            <Typography variant="caption" color="text.secondary">First Expired First Out — auto-selects containers</Typography>
          </Box>
        </Stack>

        <Stack spacing={2}>
          <FormControl size="small" fullWidth required>
            <InputLabel>Chemical</InputLabel>
            <Select value={form.chemicalMasterId} label="Chemical" onChange={(e) => setForm((p) => ({ ...p, chemicalMasterId: e.target.value }))}>
              {masters.map((m: any) => <MenuItem key={m.id} value={m.id}>{m.chemicalName ?? m.name ?? `Chemical #${m.id}`}</MenuItem>)}
            </Select>
          </FormControl>

          <Stack direction="row" spacing={1.5}>
            <TextField label="Quantity Required" type="number" size="small" fullWidth required value={form.quantity} onChange={f('quantity')} />
            <TextField label="Unit" size="small" sx={{ width: 100 }} value={form.unit} onChange={f('unit')} />
          </Stack>

          <TextField label="Purpose" size="small" fullWidth value={form.purpose} onChange={f('purpose')} placeholder="e.g. Analysis batch B-2025" />

          <Stack direction="row" spacing={1.5}>
            <TextField label="Reference Type" size="small" fullWidth value={form.referenceType} onChange={f('referenceType')} placeholder="e.g. WORKSHEET" />
            <TextField label="Reference ID" size="small" fullWidth value={form.referenceId} onChange={f('referenceId')} />
          </Stack>

          <TextField label="Lock Duration (minutes)" type="number" size="small" fullWidth value={form.lockMinutes} onChange={f('lockMinutes')} />

          <Box sx={{ p: 1.5, bgcolor: alpha(theme.palette.info.main, 0.06), borderRadius: 1.5, border: `1px solid ${alpha(theme.palette.info.main, 0.2)}` }}>
            <Typography variant="caption" color="info.main" fontWeight={700}>FEFO Logic</Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
              Containers are selected by earliest expiry first. Quantity is spread across containers if needed. Lock auto-expires after duration.
            </Typography>
          </Box>

          {lockMutation.isError && <Alert severity="error">Failed to create lock. Check available stock.</Alert>}

          <Button variant="contained" color="warning" size="large" fullWidth
            startIcon={lockMutation.isPending ? <CircularProgress size={18} color="inherit" /> : <FlashOn />}
            disabled={!form.chemicalMasterId || !form.quantity || lockMutation.isPending}
            onClick={() => lockMutation.mutate()}>
            Find & Lock by FEFO
          </Button>
        </Stack>
      </Card>

      {/* Lock Result */}
      {lockResult ? (
        <Card sx={{ p: 2.5, border: `2px solid ${alpha(theme.palette.success.main, 0.4)}` }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
            <CheckCircle sx={{ color: 'success.main', fontSize: 24 }} />
            <Box>
              <Typography variant="h6" fontWeight={700} color="success.main">Lock Created Successfully</Typography>
              <Typography variant="caption" color="text.secondary">Containers reserved via FEFO strategy</Typography>
            </Box>
          </Stack>

          <Box sx={{ p: 2, mb: 2, bgcolor: alpha(theme.palette.success.main, 0.05), borderRadius: 1.5, border: `1px solid ${alpha(theme.palette.success.main, 0.2)}` }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>Lock Group</Typography>
              <Typography variant="body2" fontWeight={800} sx={{ fontFamily: 'monospace', color: 'primary.main' }}>{lockResult.lockGroupNo}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>Total Locked</Typography>
              <Typography variant="body2" fontWeight={700}>{lockResult.totalLockedQuantity} {lockResult.unit}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="caption" color="text.secondary" fontWeight={700}>Expires At</Typography>
              <Typography variant="body2" color="warning.main" fontWeight={700}>
                {lockResult.expiresAt ? new Date(lockResult.expiresAt).toLocaleTimeString() : '—'}
              </Typography>
            </Stack>
          </Box>

          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Containers Locked</Typography>
          <TableContainer component={Box} sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 1, mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.success.main, 0.05) }}>
                  <TableCell sx={{ fontWeight: 700, fontSize: 12 }}>Container</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 12 }}>Locked Qty</TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: 12 }}>Expiry</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(lockResult.locks ?? []).map((line: any) => (
                  <TableRow key={line.lockId}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{line.containerNo ?? line.containerId}</Typography>
                      {line.barcode && <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>{line.barcode}</Typography>}
                    </TableCell>
                    <TableCell><Typography variant="body2" fontWeight={700}>{line.lockedQuantity} {lockResult.unit}</Typography></TableCell>
                    <TableCell>{line.expiryDate ? <Typography variant="body2" color="text.secondary">{new Date(line.expiryDate).toLocaleDateString()}</Typography> : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Stack direction="row" spacing={1.5}>
            <Button fullWidth variant="outlined" color="error" startIcon={<LockOpen />} onClick={() => setActionDialog('release')}>Release Lock</Button>
            <Button fullWidth variant="contained" color="success" startIcon={<CheckCircle />} onClick={() => setActionDialog('consume')}>Consume Lock</Button>
          </Stack>

          <Button fullWidth variant="text" sx={{ mt: 1 }} onClick={() => setLockResult(null)}>Create New Lock</Button>
        </Card>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, color: 'text.secondary' }}>
          <LockOutlined sx={{ fontSize: 56, opacity: 0.15, mb: 2 }} />
          <Typography color="text.secondary">Fill in the form and click "Find & Lock by FEFO"</Typography>
          <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5 }}>Lock result will appear here</Typography>
        </Box>
      )}

      {/* Release Dialog */}
      <Dialog open={actionDialog === 'release'} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <LockOpen color="error" /> Release Lock — {lockResult?.lockGroupNo}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Alert severity="info" sx={{ mb: 2 }}>Releasing the lock will restore all reserved quantities back to available.</Alert>
          <TextField label="Release Reason" fullWidth multiline minRows={3} value={releaseForm.reason} onChange={(e) => setReleaseForm({ reason: e.target.value })} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setActionDialog(null)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={releaseMutation.isPending} onClick={() => releaseMutation.mutate()}>Release Lock</Button>
        </DialogActions>
      </Dialog>

      {/* Consume Dialog */}
      <Dialog open={actionDialog === 'consume'} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircle color="success" /> Consume Lock — {lockResult?.lockGroupNo}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Alert severity="warning" sx={{ mb: 2 }}>This will permanently record consumption and reduce container stock.</Alert>
          <Stack spacing={2}>
            <TextField label={`Quantity Consumed (max ${lockResult?.totalLockedQuantity} ${lockResult?.unit})`}
              type="number" fullWidth value={consumeForm.quantityConsumed}
              onChange={(e) => setConsumeForm((p) => ({ ...p, quantityConsumed: e.target.value }))} />
            <TextField label="Reason / Notes" fullWidth multiline minRows={2} value={consumeForm.reason}
              onChange={(e) => setConsumeForm((p) => ({ ...p, reason: e.target.value }))} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setActionDialog(null)}>Cancel</Button>
          <Button variant="contained" color="success" disabled={!consumeForm.quantityConsumed || consumeMutation.isPending} onClick={() => consumeMutation.mutate()}>Confirm Consumption</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── 3. Active Locks Tab ──────────────────────────────────────────────────────
function ActiveLocksTab() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [actionDialog, setActionDialog] = useState<{ lockGroupNo: string; action: 'release' | 'consume'; totalQty: number; unit: string } | null>(null);
  const [reason, setReason] = useState('');
  const [consumeQty, setConsumeQty] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['chem-locks-active', currentBranchId],
    queryFn: () => chemicalLocksApi.getActive(currentBranchId),
    retry: false,
  });
  const allLocks = unwrap(data);
  const locks = allLocks.filter((l: any) => {
    const matchStatus = !statusFilter || l.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch = !q || (l.lockGroupNo ?? '').toLowerCase().includes(q)
      || (l.chemicalMaster?.chemicalName ?? '').toLowerCase().includes(q)
      || (l.purpose ?? '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const groupedLocks = locks.reduce((acc: Record<string, any[]>, l: any) => {
    const grp = l.lockGroupNo ?? `lock-${l.id}`;
    if (!acc[grp]) acc[grp] = [];
    acc[grp].push(l);
    return acc;
  }, {});

  const releaseMutation = useMutation({
    mutationFn: ({ lockGroupNo, data }: any) => chemicalLocksApi.release(lockGroupNo, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] }); setActionDialog(null); setReason(''); },
  });
  const consumeMutation = useMutation({
    mutationFn: ({ lockGroupNo, data }: any) => chemicalLocksApi.consume(lockGroupNo, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] }); setActionDialog(null); setReason(''); setConsumeQty(''); },
  });

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1 }}>
          <TextField placeholder="Search group, chemical, purpose…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }} sx={{ width: 280 }} />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              <MenuItem value="ACTIVE">Active</MenuItem>
              <MenuItem value="RELEASED">Released</MenuItem>
              <MenuItem value="EXPIRED">Expired</MenuItem>
              <MenuItem value="CONVERTED_TO_USAGE">Consumed</MenuItem>
            </Select>
          </FormControl>
        </Stack>
        <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
      </Stack>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : Object.keys(groupedLocks).length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <LockOpen sx={{ fontSize: 48, opacity: 0.2, mb: 1 }} />
          <Typography color="text.secondary">No locks found.</Typography>
        </Box>
      ) : (
        <Box sx={{ px: 2 }}>
          {Object.entries(groupedLocks).map(([groupNo, groupLocks]: [string, any[]]) => {
            const first = groupLocks[0];
            const totalLocked = groupLocks.reduce((s, l) => s + parseFloat(l.lockedQuantity ?? 0), 0);
            const isActive = first?.status === 'ACTIVE';
            return (
              <Card key={groupNo} sx={{ mb: 2, border: `1px solid ${alpha(isActive ? theme.palette.warning.main : theme.palette.divider, 0.4)}`, overflow: 'hidden' }}>
                <Box sx={{ px: 2, py: 1.5, bgcolor: alpha(isActive ? theme.palette.warning.main : theme.palette.primary.main, 0.04), display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <LockOutlined sx={{ color: isActive ? 'warning.main' : 'text.disabled', fontSize: 20 }} />
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{groupNo}</Typography>
                      <Typography variant="caption" color="text.secondary">{first?.chemicalMaster?.chemicalName ?? '—'}</Typography>
                    </Box>
                    <StatusChip status={first?.status} colorMap={LOCK_COLOR} />
                    <Chip label={`${totalLocked.toFixed(2)} ${first?.unit ?? ''} total`} size="small" variant="outlined" />
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <TimeLeft expiresAt={first?.expiresAt} />
                    {first?.purpose && <Chip label={first.purpose} size="small" variant="outlined" sx={{ fontSize: 11, maxWidth: 160 }} />}
                    {isActive && (
                      <>
                        <Button size="small" variant="outlined" color="error" startIcon={<LockOpen sx={{ fontSize: 14 }} />}
                          onClick={() => { setActionDialog({ lockGroupNo: groupNo, action: 'release', totalQty: totalLocked, unit: first?.unit ?? '' }); setReason(''); }}>
                          Release
                        </Button>
                        <Button size="small" variant="contained" color="success" startIcon={<CheckCircle sx={{ fontSize: 14 }} />}
                          onClick={() => { setActionDialog({ lockGroupNo: groupNo, action: 'consume', totalQty: totalLocked, unit: first?.unit ?? '' }); setConsumeQty(String(totalLocked)); setReason(''); }}>
                          Consume
                        </Button>
                      </>
                    )}
                  </Stack>
                </Box>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Container</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Locked Qty</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Locked By</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Locked At</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Expires At</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: 11 }}>Reference</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {groupLocks.map((l: any) => (
                        <TableRow key={l.id} hover>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>{l.container?.containerNo ?? l.container?.barcode ?? `Container #${l.containerId}`}</Typography>
                            {l.container?.barcode && <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>{l.container.barcode}</Typography>}
                          </TableCell>
                          <TableCell><Typography variant="body2" fontWeight={700}>{l.lockedQuantity} {l.unit}</Typography></TableCell>
                          <TableCell><Typography variant="body2">{l.lockedByName ?? l.lockedBy ?? '—'}</Typography></TableCell>
                          <TableCell><Typography variant="caption" color="text.secondary">{l.lockedAt ? new Date(l.lockedAt).toLocaleString() : '—'}</Typography></TableCell>
                          <TableCell><TimeLeft expiresAt={l.expiresAt} /></TableCell>
                          <TableCell>
                            {l.referenceType && <Chip label={`${l.referenceType} #${l.referenceId}`} size="small" variant="outlined" sx={{ fontSize: 10, height: 20 }} />}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Card>
            );
          })}
        </Box>
      )}

      {/* Release/Consume Dialogs */}
      <Dialog open={!!actionDialog} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>
          {actionDialog?.action === 'release' ? `Release Lock — ${actionDialog?.lockGroupNo}` : `Consume Lock — ${actionDialog?.lockGroupNo}`}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            {actionDialog?.action === 'consume' && (
              <TextField label={`Quantity Consumed (max ${actionDialog.totalQty} ${actionDialog.unit})`}
                type="number" fullWidth value={consumeQty} onChange={(e) => setConsumeQty(e.target.value)} />
            )}
            {actionDialog?.action === 'release' && <Alert severity="info">All reserved quantities will be released back to available.</Alert>}
            <TextField label={actionDialog?.action === 'release' ? 'Release Reason' : 'Notes'}
              fullWidth multiline minRows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setActionDialog(null)}>Cancel</Button>
          <Button variant="contained" color={actionDialog?.action === 'release' ? 'error' : 'success'}
            disabled={releaseMutation.isPending || consumeMutation.isPending}
            onClick={() => {
              if (!actionDialog) return;
              if (actionDialog.action === 'release') releaseMutation.mutate({ lockGroupNo: actionDialog.lockGroupNo, data: { reason } });
              else consumeMutation.mutate({ lockGroupNo: actionDialog.lockGroupNo, data: { quantityConsumed: Number(consumeQty), reason } });
            }}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── 4. Container Finder & Quick Lock Tab ─────────────────────────────────────
const COUNTDOWN_SECONDS = 30;

function ContainerFinderTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  // Search / filter state
  const [chemSearch, setChemSearch] = useState('');
  const [reqVol, setReqVol] = useState('');
  const [reqUnit, setReqUnit] = useState('mL');
  const [statusFilter, setStatusFilter] = useState('AVAILABLE');

  // Selection
  const [selected, setSelected] = useState<Set<number>>(new Set());

  // Lock countdown overlay
  const [lockActive, setLockActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [lockedGroup, setLockedGroup] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Lock form
  const [purpose, setPurpose] = useState('');
  const [lockMins, setLockMins] = useState('30');
  const [lockDialogOpen, setLockDialogOpen] = useState(false);

  // Data
  const { data: mastersData } = useQuery({ queryKey: ['chem-masters', currentBranchId], queryFn: () => chemicalsApi.getMasters(currentBranchId), retry: false });
  const { data: containersData, isLoading, refetch } = useQuery({
    queryKey: ['containers', currentBranchId, statusFilter],
    queryFn: () => containersApi.list(currentBranchId, statusFilter || undefined),
    retry: false,
  });

  const masters = unwrap(mastersData);
  const allContainers: any[] = unwrap(containersData);

  // Filter containers by chemical name search + required volume
  const filteredContainers = allContainers.filter((c: any) => {
    const name = (c.chemicalMaster?.chemicalName ?? c.chemicalMaster?.name ?? c.chemicalName ?? '').toLowerCase();
    const matchName = !chemSearch.trim() || name.includes(chemSearch.trim().toLowerCase());
    const available = parseFloat(c.availableQuantity ?? 0);
    const required = parseFloat(reqVol);
    const matchVol = !reqVol || !isNaN(required) ? (!reqVol ? true : available >= required) : true;
    return matchName && matchVol;
  });

  const totalSelected = filteredContainers
    .filter((c: any) => selected.has(c.id))
    .reduce((sum: number, c: any) => sum + parseFloat(c.availableQuantity ?? 0), 0);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === filteredContainers.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filteredContainers.map((c: any) => c.id)));
    }
  };

  // Countdown logic
  const startCountdown = useCallback(() => {
    setSecondsLeft(COUNTDOWN_SECONDS);
    setLockActive(true);
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current!);
          setLockActive(false);
          setLockedGroup(null);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const lockMutation = useMutation({
    mutationFn: () => chemicalLocksApi.createFefoLock({
      chemicalMasterId: null,
      containerIds: Array.from(selected),
      quantity: totalSelected,
      unit: reqUnit,
      purpose: purpose || undefined,
      lockMinutes: Number(lockMins),
    }),
    onSuccess: (res: any) => {
      const data = res?.data ?? res;
      setLockedGroup(data?.lockGroupNo ?? null);
      setLockDialogOpen(false);
      setSelected(new Set());
      queryClient.invalidateQueries({ queryKey: ['containers', currentBranchId] });
      queryClient.invalidateQueries({ queryKey: ['chem-locks-active', currentBranchId] });
      startCountdown();
    },
  });

  const earlyUnlock = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setLockActive(false);
    setLockedGroup(null);
    setSecondsLeft(0);
  };

  const pct = (secondsLeft / COUNTDOWN_SECONDS) * 100;
  const circumference = 2 * Math.PI * 54;

  return (
    <Box sx={{ p: 2.5, position: 'relative' }}>
      {/* ── Countdown Overlay ── */}
      {lockActive && (
        <Box sx={{
          position: 'fixed', inset: 0, zIndex: 1400,
          bgcolor: alpha(theme.palette.grey[900], 0.82),
          backdropFilter: 'blur(8px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 3,
        }}>
          <Box sx={{ position: 'relative', width: 160, height: 160 }}>
            {/* SVG ring */}
            <svg width="160" height="160" style={{ transform: 'rotate(-90deg)', position: 'absolute', top: 0, left: 0 }}>
              <circle cx="80" cy="80" r="54" fill="none" stroke={alpha(theme.palette.warning.main, 0.2)} strokeWidth="10" />
              <circle cx="80" cy="80" r="54" fill="none" stroke={theme.palette.warning.main} strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - (pct / 100) * circumference}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 0.9s linear', filter: 'drop-shadow(0 0 8px rgba(237,108,2,0.7))' }}
              />
            </svg>
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <Typography variant="h2" fontWeight={800} sx={{ color: 'white', lineHeight: 1 }}>{secondsLeft}</Typography>
              <Typography variant="caption" sx={{ color: alpha('#fff', 0.6), fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase' }}>seconds</Typography>
            </Box>
          </Box>

          <Box sx={{ textAlign: 'center' }}>
            {lockedGroup && (
              <Chip label={`Lock Group: ${lockedGroup}`} sx={{ mb: 1.5, bgcolor: alpha(theme.palette.warning.main, 0.2), color: 'warning.light', fontFamily: 'monospace', fontWeight: 700 }} />
            )}
            <Typography variant="h5" fontWeight={700} sx={{ color: 'white', mb: 0.5 }}>Containers Locked</Typography>
            <Typography variant="body2" sx={{ color: alpha('#fff', 0.6), mb: 3 }}>
              Screen will unlock automatically when timer reaches zero
            </Typography>
            <Button variant="outlined" sx={{ color: 'white', borderColor: alpha('#fff', 0.4), '&:hover': { borderColor: 'white', bgcolor: alpha('#fff', 0.08) } }}
              startIcon={<LockOpen />} onClick={earlyUnlock}>
              Unlock Now
            </Button>
          </Box>
        </Box>
      )}

      {/* ── Header ── */}
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2.5, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>Container Finder</Typography>
          <Typography variant="body2" color="text.secondary">Search chemicals by name or required volume — select containers to lock.</Typography>
        </Box>
        <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
      </Stack>

      {/* ── Filters ── */}
      <Card sx={{ p: 2, mb: 2, border: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
          <FilterList sx={{ fontSize: 18, color: 'text.secondary' }} />
          <Typography variant="subtitle2" fontWeight={700}>Search Criteria</Typography>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 140px 100px 140px' }, gap: 1.5, alignItems: 'flex-start' }}>
          <TextField
            label="Chemical Name" size="small" fullWidth
            placeholder="Type to filter by chemical…"
            value={chemSearch} onChange={(e) => setChemSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 17 }} /></InputAdornment> } }}
          />
          <TextField
            label="Required Volume" size="small" type="number"
            placeholder="e.g. 50"
            value={reqVol} onChange={(e) => setReqVol(e.target.value)}
            slotProps={{ htmlInput: { min: 0 } }}
            helperText="Shows containers ≥ this qty"
          />
          <FormControl size="small">
            <InputLabel>Unit</InputLabel>
            <Select value={reqUnit} label="Unit" MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}
              onChange={(e) => setReqUnit(e.target.value)}>
              {['mL', 'L', 'µL', 'mg', 'g', 'kg', 'µg', 'mol', 'mmol'].map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small">
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}
              onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              <MenuItem value="AVAILABLE">Available</MenuItem>
              <MenuItem value="PARTIALLY_USED">Partially Used</MenuItem>
              <MenuItem value="RESERVED">Reserved</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Card>

      {/* ── Container Table ── */}
      <Card sx={{ mb: selected.size > 0 ? 10 : 0 }}>
        <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="subtitle2" fontWeight={700}>
            {filteredContainers.length} container{filteredContainers.length !== 1 ? 's' : ''} found
            {chemSearch && <Chip label={chemSearch} size="small" onDelete={() => setChemSearch('')} sx={{ ml: 1, height: 20, fontSize: 11 }} />}
            {reqVol && <Chip label={`≥ ${reqVol} ${reqUnit}`} size="small" onDelete={() => setReqVol('')} sx={{ ml: 0.5, height: 20, fontSize: 11 }} />}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {selected.size > 0 && <span style={{ color: theme.palette.primary.main, fontWeight: 700 }}>{selected.size} selected · {totalSelected.toFixed(2)} {reqUnit} total</span>}
          </Typography>
        </Box>
        {isLoading ? (
          <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>
        ) : filteredContainers.length === 0 ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Inventory2 sx={{ fontSize: 48, opacity: 0.15, mb: 1 }} />
            <Typography color="text.secondary">No containers match the search criteria.</Typography>
            <Typography variant="caption" color="text.disabled">Try adjusting the chemical name or required volume.</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.03) }}>
                  <TableCell padding="checkbox" sx={{ pl: 1.5 }}>
                    <Checkbox
                      size="small"
                      indeterminate={selected.size > 0 && selected.size < filteredContainers.length}
                      checked={filteredContainers.length > 0 && selected.size === filteredContainers.length}
                      onChange={toggleAll}
                    />
                  </TableCell>
                  {['Chemical', 'Container No.', 'Available Qty', 'Expiry', 'Storage', 'Status'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredContainers.map((c: any) => {
                  const isSelected = selected.has(c.id);
                  const avail = parseFloat(c.availableQuantity ?? 0);
                  const initial = parseFloat(c.initialQuantity ?? 0);
                  const usedPct = initial > 0 ? ((initial - avail) / initial) * 100 : 0;
                  const expiryDate = c.expiryDate ? new Date(c.expiryDate) : null;
                  const daysToExpiry = expiryDate ? Math.ceil((expiryDate.getTime() - Date.now()) / 86400000) : null;
                  return (
                    <TableRow
                      key={c.id} hover selected={isSelected}
                      onClick={() => toggleSelect(c.id)}
                      sx={{ cursor: 'pointer', bgcolor: isSelected ? alpha(theme.palette.primary.main, 0.06) : undefined }}
                    >
                      <TableCell padding="checkbox" sx={{ pl: 1.5 }}>
                        <Checkbox size="small" checked={isSelected} onChange={() => toggleSelect(c.id)} onClick={(e) => e.stopPropagation()} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{c.chemicalMaster?.chemicalName ?? c.chemicalMaster?.name ?? c.chemicalName ?? '—'}</Typography>
                        <Typography variant="caption" color="text.secondary">{c.chemicalMaster?.defaultGrade?.name ?? ''}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{c.containerNo ?? c.barcode ?? `#${c.id}`}</Typography>
                        {c.barcode && c.containerNo && <Typography variant="caption" color="text.disabled" sx={{ fontFamily: 'monospace' }}>{c.barcode}</Typography>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700} color={avail > 0 ? 'success.main' : 'text.disabled'}>
                          {avail.toFixed(2)} {c.unit ?? reqUnit}
                        </Typography>
                        {initial > 0 && (
                          <Box sx={{ mt: 0.5, width: 70 }}>
                            <LinearProgress variant="determinate" value={usedPct}
                              sx={{ height: 4, borderRadius: 2, bgcolor: alpha(theme.palette.success.main, 0.15),
                                '& .MuiLinearProgress-bar': { borderRadius: 2, bgcolor: usedPct > 80 ? 'error.main' : 'success.main' } }} />
                          </Box>
                        )}
                      </TableCell>
                      <TableCell>
                        {daysToExpiry !== null ? (
                          <Typography variant="body2"
                            sx={{ color: daysToExpiry < 0 ? 'error.main' : daysToExpiry < 30 ? 'warning.main' : 'text.secondary', fontWeight: daysToExpiry < 30 ? 700 : 400 }}>
                            {daysToExpiry < 0 ? 'Expired' : `${daysToExpiry}d`}
                          </Typography>
                        ) : <Typography variant="body2" color="text.disabled">—</Typography>}
                        {expiryDate && <Typography variant="caption" color="text.disabled">{expiryDate.toLocaleDateString()}</Typography>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{c.storageLocation?.name ?? '—'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={c.status ?? '—'} size="small" color={CONTAINER_COLOR[c.status] ?? 'default'} sx={{ fontSize: 11, height: 20 }} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {/* ── Sticky Lock Bar ── */}
      {selected.size > 0 && (
        <Paper elevation={12} sx={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          zIndex: 1200, borderRadius: 3, overflow: 'hidden',
          border: `2px solid ${alpha(theme.palette.warning.main, 0.5)}`,
          minWidth: 460, maxWidth: '90vw',
        }}>
          <Box sx={{ px: 3, py: 2, bgcolor: alpha(theme.palette.warning.main, 0.08), display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <LockOutlined sx={{ color: 'warning.main', fontSize: 22 }} />
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle2" fontWeight={700}>
                {selected.size} container{selected.size !== 1 ? 's' : ''} selected
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Total available: {totalSelected.toFixed(2)} {reqUnit}
              </Typography>
            </Box>
            <Button size="small" variant="outlined" color="inherit" sx={{ borderColor: alpha('#000', 0.2) }}
              onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button
              variant="contained" color="warning"
              startIcon={<LockOutlined />}
              onClick={() => setLockDialogOpen(true)}
            >
              Lock {selected.size} Container{selected.size !== 1 ? 's' : ''}
            </Button>
          </Box>
        </Paper>
      )}

      {/* ── Lock Confirm Dialog ── */}
      <Dialog open={lockDialogOpen} onClose={() => setLockDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <LockOutlined sx={{ color: 'warning.main' }} /> Confirm Container Lock
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Alert severity="warning" sx={{ mb: 2 }}>
            {selected.size} container{selected.size !== 1 ? 's' : ''} will be locked. A 30-second countdown will start and the screen will unlock automatically.
          </Alert>
          <Stack spacing={2}>
            <Box sx={{ p: 1.5, bgcolor: alpha(theme.palette.warning.main, 0.05), borderRadius: 1.5, border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}` }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" color="text.secondary" fontWeight={700}>Containers to Lock</Typography>
                <Typography variant="body2" fontWeight={700} color="warning.main">{selected.size}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>Total Volume</Typography>
                <Typography variant="body2" fontWeight={700}>{totalSelected.toFixed(2)} {reqUnit}</Typography>
              </Stack>
            </Box>
            <TextField label="Purpose / Reference" size="small" fullWidth placeholder="e.g. Assay run, Batch B-2025…"
              value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            <TextField label="Lock Duration (minutes)" type="number" size="small" fullWidth
              value={lockMins} onChange={(e) => setLockMins(e.target.value)}
              slotProps={{ htmlInput: { min: 1 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setLockDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" color="warning"
            disabled={lockMutation.isPending}
            startIcon={lockMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <LockOutlined />}
            onClick={() => lockMutation.mutate()}>
            Lock &amp; Start Countdown
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function InventoryLockPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const [tab, setTab] = useState(0);

  const { data: locksData } = useQuery({ queryKey: ['chem-locks-active', currentBranchId], queryFn: () => chemicalLocksApi.getActive(currentBranchId), retry: false });
  const activeLockCount = unwrap(locksData).filter((l: any) => l.status === 'ACTIVE').length;

  const TABS = [
    { label: 'Dashboard', icon: <BarChart sx={{ fontSize: 16 }} /> },
    { label: 'FEFO Lock', icon: <FlashOn sx={{ fontSize: 16 }} /> },
    { label: activeLockCount > 0 ? `Active Locks (${activeLockCount})` : 'Active Locks', icon: <LockOutlined sx={{ fontSize: 16 }} /> },
    { label: 'Container Finder', icon: <Search sx={{ fontSize: 16 }} /> },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 3, justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Inventory Reservation & Locks</Typography>
          <Typography variant="body2" color="text.secondary">FEFO-based container locking — lock, consume, release, and track inventory movements.</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <LockOutlined sx={{ color: 'warning.main', fontSize: 22 }} />
          <Typography variant="body2" color="text.secondary" fontWeight={600}>Inventory Lock V1</Typography>
        </Stack>
      </Stack>

      <Card>
        <Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{ px: 1, '& .MuiTab-root': { minHeight: 48, fontSize: 12.5, fontWeight: 600, textTransform: 'none', gap: 0.5 } }}>
            {TABS.map((t) => <Tab key={t.label} label={t.label} icon={t.icon} iconPosition="start" />)}
          </Tabs>
        </Box>
        {tab === 0 && <InventoryDashboardTab />}
        {tab === 1 && <FefoLockTab />}
        {tab === 2 && <ActiveLocksTab />}
        {tab === 3 && <ContainerFinderTab />}
      </Card>
    </Box>
  );
}
