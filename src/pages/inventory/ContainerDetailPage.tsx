import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, CircularProgress,
  Alert, Tab, Tabs, Table, TableHead, TableRow, TableCell,
  TableBody, TableContainer, alpha, useTheme, Divider, LinearProgress,
  IconButton, Tooltip,
} from '@mui/material';
import {
  ArrowBack, Inventory2, LockOutlined, History, Storage,
  Timeline, CheckCircle, Warning, LockOpen, QrCodeScanner,
  LocalShipping, Science,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { containersApi, inventoryMovementsApi, chemicalLocksApi } from '../../api/endpoints';

function unwrap(res: any): any {
  return res?.data ?? res;
}
function unwrapList(res: any): any[] {
  const d = unwrap(res);
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const CONTAINER_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  AVAILABLE: 'success', RESERVED: 'warning', PARTIALLY_USED: 'info',
  QUARANTINE: 'warning', CONSUMED: 'default', EXPIRED: 'error',
  BLOCKED: 'error', DISPOSAL_PENDING: 'error', DISPOSED: 'default',
};

const LOCK_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  ACTIVE: 'warning', RELEASED: 'success', EXPIRED: 'error', CONVERTED_TO_USAGE: 'info',
};

const MOVEMENT_COLOR: Record<string, string> = {
  RECEIPT: '#2196F3', QA_RELEASE: '#4CAF50', LOCK_CREATED: '#FF9800',
  LOCK_RELEASED: '#9C27B0', LOCK_EXPIRED: '#F44336', CONSUMPTION: '#E91E63',
  ADJUSTMENT: '#607D8B', TRANSFER: '#00BCD4', DISPOSAL: '#795548',
};

function QuantityBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
        <Typography variant="caption" fontWeight={700} sx={{ color }}>{value.toFixed(2)}</Typography>
      </Stack>
      <LinearProgress variant="determinate" value={max > 0 ? Math.min((value / max) * 100, 100) : 0}
        sx={{ height: 8, borderRadius: 4, bgcolor: alpha(color, 0.1), '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 4 } }} />
    </Box>
  );
}

// ── 1. Overview Tab ──────────────────────────────────────────────────────────
function OverviewTab({ container }: { container: any }) {
  const theme = useTheme();
  const initial = parseFloat(container?.initialQuantity ?? 0);
  const available = parseFloat(container?.availableQuantity ?? 0);
  const reserved = parseFloat(container?.reservedQuantity ?? 0);
  const consumed = parseFloat(container?.consumedQuantity ?? 0);

  const fields = [
    { label: 'Barcode', value: container?.barcode ?? '—' },
    { label: 'Container No', value: container?.containerNo ?? '—' },
    { label: 'Chemical', value: container?.chemicalMaster?.chemicalName ?? container?.chemicalName ?? '—' },
    { label: 'CAS Number', value: container?.chemicalMaster?.casNumber ?? '—' },
    { label: 'Grade', value: container?.chemicalMaster?.grade?.name ?? container?.grade ?? '—' },
    { label: 'Category', value: container?.chemicalMaster?.category?.name ?? container?.category ?? '—' },
    { label: 'Lot Number', value: container?.vendorLotNumber ?? container?.lotNumber ?? '—' },
    { label: 'Vendor', value: container?.vendor ?? '—' },
    { label: 'Unit', value: container?.unit ?? '—' },
    { label: 'Storage Location', value: container?.storageLocation?.name ?? container?.storageLocationId ?? '—' },
    { label: 'Expiry Date', value: container?.expiryDate ? new Date(container.expiryDate).toLocaleDateString() : '—' },
    { label: 'Retest Date', value: container?.retestDate ? new Date(container.retestDate).toLocaleDateString() : '—' },
    { label: 'Opened Date', value: container?.openedDate ? new Date(container.openedDate).toLocaleDateString() : 'Not opened' },
    { label: 'Status', value: null, chip: container?.status },
  ];

  return (
    <Box sx={{ p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
      {/* Info grid */}
      <Card sx={{ p: 2.5 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Container Details</Typography>
        <Stack divider={<Divider />} spacing={0}>
          {fields.map(({ label, value, chip }) => (
            <Stack key={label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1 }}>
              <Typography variant="body2" color="text.secondary">{label}</Typography>
              {chip
                ? <Chip label={chip.replace(/_/g, ' ')} size="small" color={CONTAINER_COLOR[chip] ?? 'default'} />
                : <Typography variant="body2" fontWeight={600}>{value}</Typography>}
            </Stack>
          ))}
        </Stack>
      </Card>

      {/* Quantity breakdown */}
      <Box>
        <Card sx={{ p: 2.5, mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Stock Quantities</Typography>
          <Stack spacing={2}>
            <QuantityBar label="Initial" value={initial} max={initial} color={theme.palette.primary.main} />
            <QuantityBar label="Available" value={available} max={initial} color={theme.palette.success.main} />
            <QuantityBar label="Reserved / Locked" value={reserved} max={initial} color={theme.palette.warning.main} />
            <QuantityBar label="Consumed" value={consumed} max={initial} color={theme.palette.error.main} />
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">Utilization</Typography>
            <Typography variant="body2" fontWeight={700} color={initial > 0 ? (((consumed + reserved) / initial) > 0.8 ? 'error.main' : 'primary.main') : 'text.secondary'}>
              {initial > 0 ? `${(((consumed + reserved) / initial) * 100).toFixed(1)}%` : '—'}
            </Typography>
          </Stack>
        </Card>

        {reserved > 0 && (
          <Alert severity="warning" icon={<LockOutlined />} sx={{ mb: 2 }}>
            <Typography variant="body2" fontWeight={700}>{reserved} {container?.unit} currently locked</Typography>
            <Typography variant="caption">Check the Locks tab for active reservation details</Typography>
          </Alert>
        )}

        {container?.expiryDate && new Date(container.expiryDate) < new Date() && (
          <Alert severity="error">This container has expired on {new Date(container.expiryDate).toLocaleDateString()}.</Alert>
        )}
      </Box>
    </Box>
  );
}

// ── 2. Locks / Reservations Tab ──────────────────────────────────────────────
function LocksTab({ containerId }: { containerId: number }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['container-locks', containerId],
    queryFn: () => containersApi.getLocks(containerId),
    retry: false,
  });
  const locks = unwrapList(data);

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center' }}>
        <LockOutlined sx={{ color: 'warning.main', fontSize: 18 }} />
        <Typography variant="subtitle2" fontWeight={700}>Lock / Reservation History</Typography>
        <Chip label={locks.filter((l: any) => l.status === 'ACTIVE').length + ' active'} size="small" color="warning" />
      </Stack>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.warning.main, 0.05) }}>
                {['Lock Group', 'Locked Qty', 'Purpose', 'Locked By', 'Locked At', 'Expires At', 'Status', 'Reference'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {locks.length === 0 ? (
                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>No locks recorded for this container.</TableCell></TableRow>
              ) : locks.map((l: any) => (
                <TableRow key={l.id} hover>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 600 }}>{l.lockGroupNo ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" fontWeight={700}>{l.lockedQuantity} {l.unit}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{l.purpose ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{l.lockedByName ?? l.lockedBy ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="caption" color="text.secondary">{l.lockedAt ? new Date(l.lockedAt).toLocaleString() : '—'}</Typography></TableCell>
                  <TableCell><Typography variant="caption" color={l.status === 'ACTIVE' ? 'warning.main' : 'text.secondary'}>{l.expiresAt ? new Date(l.expiresAt).toLocaleString() : '—'}</Typography></TableCell>
                  <TableCell><Chip label={l.status?.replace(/_/g, ' ')} size="small" color={LOCK_COLOR[l.status] ?? 'default'} /></TableCell>
                  <TableCell>
                    {l.referenceType && <Chip label={`${l.referenceType} #${l.referenceId}`} size="small" variant="outlined" sx={{ fontSize: 10, height: 18 }} />}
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

// ── 3. Movements Tab ─────────────────────────────────────────────────────────
function MovementsTab({ containerId }: { containerId: number }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['container-movements', containerId],
    queryFn: () => containersApi.getMovements(containerId),
    retry: false,
  });
  const movements = unwrapList(data);

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center' }}>
        <History sx={{ color: 'primary.main', fontSize: 18 }} />
        <Typography variant="subtitle2" fontWeight={700}>Inventory Movements</Typography>
        <Chip label={movements.length} size="small" color="default" />
      </Stack>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Type', 'Quantity', 'Balance Before', 'Balance After', 'Reference', 'Purpose / Reason', 'Performed By', 'Date'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {movements.length === 0 ? (
                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>No movements recorded.</TableCell></TableRow>
              ) : movements.map((m: any) => {
                const color = MOVEMENT_COLOR[m.movementType] ?? theme.palette.text.secondary;
                return (
                  <TableRow key={m.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
                        <Chip label={m.movementType?.replace(/_/g, ' ')} size="small" sx={{ bgcolor: alpha(color, 0.12), color, fontWeight: 700, fontSize: 11, border: `1px solid ${alpha(color, 0.3)}` }} />
                      </Box>
                    </TableCell>
                    <TableCell><Typography variant="body2" fontWeight={700} sx={{ color }}>{m.quantity} {m.unit}</Typography></TableCell>
                    <TableCell><Typography variant="body2" color="text.secondary">{m.balanceBefore ?? '—'}</Typography></TableCell>
                    <TableCell><Typography variant="body2" fontWeight={600}>{m.balanceAfter ?? '—'}</Typography></TableCell>
                    <TableCell>
                      {m.referenceType && <Chip label={`${m.referenceType} #${m.referenceId}`} size="small" variant="outlined" sx={{ fontSize: 10, height: 18 }} />}
                    </TableCell>
                    <TableCell><Typography variant="body2" color="text.secondary">{m.reason ?? m.purpose ?? '—'}</Typography></TableCell>
                    <TableCell><Typography variant="body2">{m.performedByName ?? m.performedBy ?? '—'}</Typography></TableCell>
                    <TableCell><Typography variant="caption" color="text.secondary">{m.performedAt ? new Date(m.performedAt).toLocaleString() : '—'}</Typography></TableCell>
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

// ── 4. Storage Tab ───────────────────────────────────────────────────────────
function StorageTab({ container }: { container: any }) {
  const theme = useTheme();
  const location = container?.storageLocation;

  return (
    <Box sx={{ p: 2.5, maxWidth: 600 }}>
      <Card sx={{ p: 2.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Storage sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={700}>Storage Information</Typography>
        </Stack>
        {location ? (
          <Stack divider={<Divider />} spacing={0}>
            {[
              { label: 'Location Name', value: location.name ?? '—' },
              { label: 'Location Code', value: location.locationCode ?? location.code ?? '—' },
              { label: 'Type', value: location.type ?? location.storageType ?? '—' },
              { label: 'Temperature', value: location.temperature ?? '—' },
              { label: 'Humidity', value: location.humidity ?? '—' },
              { label: 'Description', value: location.description ?? '—' },
            ].map(({ label, value }) => (
              <Stack key={label} direction="row" justifyContent="space-between" sx={{ py: 1.25 }}>
                <Typography variant="body2" color="text.secondary">{label}</Typography>
                <Typography variant="body2" fontWeight={600}>{value}</Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Storage sx={{ fontSize: 36, opacity: 0.2, mb: 1 }} />
            <Typography color="text.secondary">No storage location assigned.</Typography>
            <Typography variant="caption" color="text.disabled">Location: {container?.storageLocationId ?? 'Unassigned'}</Typography>
          </Box>
        )}
      </Card>

      {container?.chemicalMaster?.storageCondition && (
        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2" fontWeight={700}>Recommended Storage Condition</Typography>
          <Typography variant="body2">{container.chemicalMaster.storageCondition}</Typography>
        </Alert>
      )}
    </Box>
  );
}

// ── 5. Audit Tab ─────────────────────────────────────────────────────────────
function AuditTab({ containerId }: { containerId: number }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['container-audit', containerId],
    queryFn: () => inventoryMovementsApi.getByContainer(containerId),
    retry: false,
  });
  const events = unwrapList(data);

  return (
    <Box sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
        <Timeline sx={{ color: 'primary.main', fontSize: 20 }} />
        <Typography variant="subtitle2" fontWeight={700}>Audit Trail</Typography>
        <Chip label={events.length + ' events'} size="small" />
      </Stack>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : events.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Timeline sx={{ fontSize: 40, opacity: 0.2, mb: 1 }} />
          <Typography color="text.secondary">No audit events recorded.</Typography>
        </Box>
      ) : (
        <Box sx={{ position: 'relative', pl: 4 }}>
          <Box sx={{ position: 'absolute', left: 15, top: 0, bottom: 0, width: 2, bgcolor: alpha(theme.palette.primary.main, 0.15), borderRadius: 1 }} />
          {events.map((e: any, idx: number) => {
            const color = MOVEMENT_COLOR[e.movementType] ?? theme.palette.primary.main;
            return (
              <Box key={e.id ?? idx} sx={{ position: 'relative', mb: 2.5 }}>
                <Box sx={{ position: 'absolute', left: -25, top: 2, width: 20, height: 20, borderRadius: '50%', bgcolor: alpha(color, 0.15), border: `2px solid ${color}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
                </Box>
                <Card sx={{ p: 1.5, border: `1px solid ${alpha(color, 0.2)}` }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Chip label={e.movementType?.replace(/_/g, ' ')} size="small"
                        sx={{ bgcolor: alpha(color, 0.12), color, fontWeight: 700, fontSize: 11, mb: 0.5 }} />
                      <Typography variant="body2" fontWeight={600}>{e.quantity} {e.unit}</Typography>
                      {(e.reason || e.purpose) && <Typography variant="caption" color="text.secondary">{e.reason ?? e.purpose}</Typography>}
                      {e.referenceType && <Typography variant="caption" color="text.disabled" display="block">{e.referenceType} #{e.referenceId}</Typography>}
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="caption" color="text.secondary">{e.performedAt ? new Date(e.performedAt).toLocaleString() : '—'}</Typography>
                      <Typography variant="caption" color="text.disabled" display="block">{e.performedByName ?? e.performedBy ?? '—'}</Typography>
                      {e.balanceAfter != null && (
                        <Typography variant="caption" fontWeight={700} sx={{ color }}>Balance: {e.balanceAfter}</Typography>
                      )}
                    </Box>
                  </Stack>
                </Card>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ContainerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const [tab, setTab] = useState(0);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['container', id],
    queryFn: () => containersApi.getById(Number(id)),
    enabled: !!id,
    retry: false,
  });
  const container = unwrap(data);

  const TABS = [
    { label: 'Overview', icon: <Inventory2 sx={{ fontSize: 16 }} /> },
    { label: 'Locks / Reservations', icon: <LockOutlined sx={{ fontSize: 16 }} /> },
    { label: 'Movements', icon: <History sx={{ fontSize: 16 }} /> },
    { label: 'Storage', icon: <Storage sx={{ fontSize: 16 }} /> },
    { label: 'Audit Trail', icon: <Timeline sx={{ fontSize: 16 }} /> },
  ];

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}><CircularProgress /></Box>;
  if (isError || !container) return <Box sx={{ p: 3 }}><Alert severity="error">Container not found.</Alert></Box>;

  const expiryDate = container.expiryDate ? new Date(container.expiryDate) : null;
  const isExpired = expiryDate && expiryDate < new Date();
  const daysToExpiry = expiryDate ? Math.ceil((expiryDate.getTime() - Date.now()) / 86400000) : null;

  return (
    <Box sx={{ p: 3 }}>
      {/* Back + header */}
      <Stack direction="row" spacing={2} alignItems="flex-start" sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate(-1)} sx={{ mt: 0.25 }}><ArrowBack /></IconButton>
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" sx={{ gap: 1 }}>
            <Box sx={{ width: 48, height: 48, bgcolor: alpha(theme.palette.primary.main, 0.1), borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Inventory2 sx={{ color: 'primary.main', fontSize: 26 }} />
            </Box>
            <Box>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                <Typography variant="h5" fontWeight={700}>{container.containerNo ?? container.barcode ?? `Container #${id}`}</Typography>
                <Chip label={(container.status ?? '—').replace(/_/g, ' ')} color={CONTAINER_COLOR[container.status] ?? 'default'} />
                {isExpired && <Chip label="Expired" color="error" size="small" />}
                {!isExpired && daysToExpiry !== null && daysToExpiry <= 30 && (
                  <Chip label={`Expires in ${daysToExpiry}d`} color="warning" size="small" />
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {container.chemicalMaster?.chemicalName ?? container.chemicalName ?? '—'}
                {container.vendorLotNumber ? ` · Lot: ${container.vendorLotNumber}` : ''}
                {container.barcode ? ` · ${container.barcode}` : ''}
              </Typography>
            </Box>
          </Stack>
        </Box>

        {/* Quick stats */}
        <Stack direction="row" spacing={1.5} sx={{ flexShrink: 0 }}>
          {[
            { label: 'Available', value: `${container.availableQuantity ?? '—'} ${container.unit ?? ''}`, color: theme.palette.success.main },
            { label: 'Reserved', value: `${container.reservedQuantity ?? '0'} ${container.unit ?? ''}`, color: theme.palette.warning.main },
            { label: 'Consumed', value: `${container.consumedQuantity ?? '0'} ${container.unit ?? ''}`, color: theme.palette.info.main },
          ].map(({ label, value, color }) => (
            <Card key={label} sx={{ px: 2, py: 1, textAlign: 'center', borderTop: `3px solid ${color}`, minWidth: 110 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600} display="block">{label}</Typography>
              <Typography variant="h6" fontWeight={800} sx={{ color }}>{value}</Typography>
            </Card>
          ))}
        </Stack>
      </Stack>

      <Card>
        <Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{ px: 1, '& .MuiTab-root': { minHeight: 48, fontSize: 12.5, fontWeight: 600, textTransform: 'none', gap: 0.5 } }}>
            {TABS.map((t) => <Tab key={t.label} label={t.label} icon={t.icon} iconPosition="start" />)}
          </Tabs>
        </Box>
        {tab === 0 && <OverviewTab container={container} />}
        {tab === 1 && <LocksTab containerId={Number(id)} />}
        {tab === 2 && <MovementsTab containerId={Number(id)} />}
        {tab === 3 && <StorageTab container={container} />}
        {tab === 4 && <AuditTab containerId={Number(id)} />}
      </Card>
    </Box>
  );
}
