import React, { useState } from 'react';
import {
  Box, Button, Typography, Chip, Stack, CircularProgress,
  Alert, Paper, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, Divider, alpha, useTheme, Stepper, Step,
  StepLabel, StepContent, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, FormControl, InputLabel, Select,
  MenuItem, IconButton, Tooltip,
} from '@mui/material';
import {
  ArrowBack, LocalShipping, CheckCircle, Place, Inventory2,
  Assignment, Timeline, Science, Print, Refresh,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { chemicalDistributionsApi, pickupLocationsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrapObj(res: any): any {
  return res?.data ?? res;
}
function unwrapList(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.lines ?? d?.data ?? []);
}

const COLLECTION_STATUS_COLOR: Record<string, 'default' | 'warning' | 'success' | 'error' | 'info'> = {
  NOT_PLACED: 'warning',
  PLACED_FOR_PICKUP: 'info',
  COLLECTED: 'success',
  RETURNED: 'default',
  EXPIRED: 'error',
  DISCARDED: 'default',
};
const COLLECTION_STATUS_LABELS: Record<string, string> = {
  NOT_PLACED: 'Not Placed',
  PLACED_FOR_PICKUP: 'Placed for Pickup',
  COLLECTED: 'Collected',
  RETURNED: 'Returned',
  EXPIRED: 'Expired',
  DISCARDED: 'Discarded',
};

const DROPDOWN_MENU_PROPS = { PaperProps: { style: { maxHeight: 260, overflowY: 'auto' as const } } };

// ─── Status Timeline ──────────────────────────────────────────────────────────
function DistributionTimeline({ distribution }: { distribution: any }) {
  const theme = useTheme();

  const steps = [
    {
      label: 'Issued',
      icon: <LocalShipping sx={{ fontSize: 20 }} />,
      done: true,
      timestamp: distribution.issuedAt,
      by: distribution.issuedByName ?? distribution.issuedBy,
      note: `Issued to ${distribution.receivedByName ?? distribution.analystName ?? '—'}`,
    },
    {
      label: 'Placed for Pickup',
      icon: <Place sx={{ fontSize: 20 }} />,
      done: ['PLACED_FOR_PICKUP', 'COLLECTED', 'RETURNED'].includes(distribution.collectionStatus),
      timestamp: distribution.placedAt,
      by: distribution.placedByName ?? distribution.placedBy,
      note: distribution.pickupLocationName
        ? `Location: ${distribution.pickupLocationName}`
        : distribution.pickupNote ?? '—',
    },
    {
      label: 'Collected',
      icon: <CheckCircle sx={{ fontSize: 20 }} />,
      done: ['COLLECTED'].includes(distribution.collectionStatus),
      timestamp: distribution.collectedAt,
      by: distribution.collectedByName ?? distribution.collectedBy,
      note: distribution.collectionRemarks ?? '—',
    },
  ];

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Distribution Timeline</Typography>
      <Stepper orientation="vertical" nonLinear>
        {steps.map((step, idx) => (
          <Step key={idx} active={step.done} completed={step.done}>
            <StepLabel
              StepIconProps={{
                sx: {
                  color: step.done ? 'success.main' : 'text.disabled',
                  '&.Mui-completed': { color: 'success.main' },
                  '&.Mui-active': { color: idx === 0 ? 'primary.main' : step.done ? 'success.main' : 'warning.main' },
                },
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="body2" fontWeight={700} color={step.done ? 'text.primary' : 'text.disabled'}>
                  {step.label}
                </Typography>
                {step.done && step.timestamp && (
                  <Typography variant="caption" color="text.secondary">
                    {new Date(step.timestamp).toLocaleString()}
                  </Typography>
                )}
                {!step.done && (
                  <Chip label="Pending" size="small" variant="outlined" sx={{ fontSize: 10, height: 18 }} />
                )}
              </Stack>
            </StepLabel>
            <StepContent>
              <Stack spacing={0.5} sx={{ pb: 1 }}>
                {step.by && (
                  <Typography variant="caption" color="text.secondary">
                    By: {step.by}
                  </Typography>
                )}
                {step.note && step.note !== '—' && (
                  <Typography variant="caption" color="text.secondary">
                    {step.note}
                  </Typography>
                )}
              </Stack>
            </StepContent>
          </Step>
        ))}
      </Stepper>
    </Paper>
  );
}

// ─── Place Pickup Dialog ──────────────────────────────────────────────────────
function PlacePickupDialog({ distribution, open, onClose, branchId }: {
  distribution: any; open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [pickupLocationId, setPickupLocationId] = useState('');
  const [pickupNote, setPickupNote] = useState('');

  const { data: locRaw } = useQuery({
    queryKey: ['pickup-locations', branchId],
    queryFn: () => pickupLocationsApi.list(branchId),
    enabled: open,
  });
  const locations = unwrapList(locRaw);

  const mutation = useMutation({
    mutationFn: () => chemicalDistributionsApi.markPlaced(distribution?.id, {
      pickupLocationId: Number(pickupLocationId),
      pickupNote,
    }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-distribution', String(distribution?.id)] });
      qc.invalidateQueries({ queryKey: ['chem-distributions'] });
      onClose();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Place sx={{ color: 'warning.main' }} />
          <Typography variant="h6" fontWeight={700}>Place for Pickup</Typography>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Stack spacing={2.5}>
          <Alert severity="info" variant="outlined">
            Place the chemical at a designated pickup location for late-night or next-day collection.
          </Alert>
          <FormControl size="small" fullWidth required>
            <InputLabel>Pickup Location</InputLabel>
            <Select value={pickupLocationId} label="Pickup Location"
              onChange={(e) => setPickupLocationId(String(e.target.value))}
              MenuProps={DROPDOWN_MENU_PROPS}>
              {locations.map((l: any) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.locationCode} — {l.locationName}
                  {l.locationType ? ` (${l.locationType})` : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField size="small" label="Placement Note" fullWidth multiline minRows={2}
            value={pickupNote} onChange={(e) => setPickupNote(e.target.value)}
            placeholder="e.g. Placed at Shelf B-2, slot 3" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button variant="contained" color="warning" size="small"
          disabled={!pickupLocationId || mutation.isPending}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Placing…' : 'Confirm Placement'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Collection Acknowledgment Dialog ─────────────────────────────────────────
function CollectionAcknowledgmentDialog({ distribution, open, onClose, branchId }: {
  distribution: any; open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [remarks, setRemarks] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const mutation = useMutation({
    mutationFn: () => chemicalDistributionsApi.markCollected(distribution?.id, { remarks }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-distribution', String(distribution?.id)] });
      qc.invalidateQueries({ queryKey: ['chem-distributions'] });
      onClose();
      setConfirmed(false);
      setRemarks('');
    },
  });

  if (!distribution) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <CheckCircle sx={{ color: 'success.main' }} />
          <Typography variant="h6" fontWeight={700}>Collection Acknowledgment</Typography>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Stack spacing={2.5}>
          {/* Summary card */}
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: alpha('#4caf50', 0.04) }}>
            <Stack spacing={1}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" color="text.secondary">Distribution No.</Typography>
                <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>
                  {distribution.distributionNo ?? `DIST-${distribution.id}`}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" color="text.secondary">Chemical</Typography>
                <Typography variant="body2" fontWeight={500}>{distribution.chemicalName ?? '—'}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" color="text.secondary">Qty Issued (base)</Typography>
                <Typography variant="body2" fontWeight={700} color="primary.main">
                  {distribution.issuedQuantityBase ?? '—'} units
                </Typography>
              </Stack>
              {distribution.pickupLocationName && (
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" color="text.secondary">Pickup Location</Typography>
                  <Typography variant="body2">{distribution.pickupLocationName}</Typography>
                </Stack>
              )}
            </Stack>
          </Paper>

          <TextField
            size="small" label="Collection Remarks" fullWidth multiline minRows={3}
            value={remarks} onChange={(e) => setRemarks(e.target.value)}
            placeholder="Describe intended use, e.g. Collected for HPLC analysis batch B-2026-07…"
          />

          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, bgcolor: alpha('#ff9800', 0.04), border: '1px solid', borderColor: 'warning.light' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <input
                type="checkbox"
                id="confirm-collection"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                style={{ width: 16, height: 16, cursor: 'pointer', accentColor: '#1976d2' }}
              />
              <label htmlFor="confirm-collection" style={{ cursor: 'pointer' }}>
                <Typography variant="body2">
                  I confirm that I have physically collected the above chemical from the designated location
                  and will use it for the stated purpose only.
                </Typography>
              </label>
            </Stack>
          </Paper>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button variant="contained" color="success" size="small"
          disabled={!confirmed || mutation.isPending}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Acknowledging…' : 'Acknowledge Collection'}
        </Button>
      </DialogActions>
      {mutation.isError && (
        <Alert severity="error" sx={{ mx: 3, mb: 2 }}>
          {(mutation.error as Error)?.message ?? 'Failed to confirm collection'}
        </Alert>
      )}
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalDistributionDetailPage() {
  const theme = useTheme();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [placeOpen, setPlaceOpen] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);

  const { data: rawDist, isLoading, error, refetch } = useQuery({
    queryKey: ['chem-distribution', id],
    queryFn: () => chemicalDistributionsApi.getById(Number(id), currentBranchId),
    enabled: !!id && !!currentBranchId,
  });
  const distribution = unwrapObj(rawDist);

  const { data: rawLines } = useQuery({
    queryKey: ['chem-distribution-lines', id],
    queryFn: () => chemicalDistributionsApi.getContainers(Number(id), currentBranchId),
    enabled: !!id && !!currentBranchId,
  });
  const lines = unwrapList(rawLines);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !distribution) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{(error as Error)?.message ?? 'Distribution not found'}</Alert>
        <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/chemicals/distribution')}>
          Back to Distributions
        </Button>
      </Box>
    );
  }

  const collStatus = distribution.collectionStatus;
  const canPlace = collStatus === 'NOT_PLACED';
  const canCollect = collStatus === 'PLACED_FOR_PICKUP';

  const metaRows = [
    ['Distribution No.', distribution.distributionNo ?? `DIST-${distribution.id}`],
    ['Request No.', distribution.requestNo ?? distribution.request?.requestNo ?? '—'],
    ['Chemical', distribution.chemicalName ?? distribution.chemical?.name ?? '—'],
    ['CAS No.', distribution.casNo ?? distribution.chemical?.casNo ?? '—'],
    ['Qty Issued (base)', `${distribution.issuedQuantityBase ?? '—'} base units`],
    ['Issued By (Store Keeper)', distribution.issuedByName ?? '—'],
    ['Received By (Analyst)', distribution.receivedByName ?? distribution.analystName ?? '—'],
    ['Issued At', distribution.issuedAt ? new Date(distribution.issuedAt).toLocaleString() : '—'],
    ['Pickup Location', distribution.pickupLocationName ?? distribution.pickupLocation?.locationName ?? '—'],
    ['Placed At', distribution.placedAt ? new Date(distribution.placedAt).toLocaleString() : '—'],
    ['Collected At', distribution.collectedAt ? new Date(distribution.collectedAt).toLocaleString() : '—'],
    ['Remarks', distribution.remarks ?? '—'],
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate('/chemicals/distribution')} size="small">
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="h5" fontWeight={700}>
              {distribution.distributionNo ?? `DIST-${distribution.id}`}
            </Typography>
            <Chip
              label={COLLECTION_STATUS_LABELS[collStatus] ?? collStatus ?? '—'}
              color={COLLECTION_STATUS_COLOR[collStatus] ?? 'default'}
              size="small"
              sx={{ fontWeight: 700 }}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {distribution.chemicalName ?? '—'} · Issued {distribution.issuedAt ? new Date(distribution.issuedAt).toLocaleString() : ''}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={() => refetch()}><Refresh sx={{ fontSize: 18 }} /></IconButton>
          </Tooltip>
          {canPlace && (
            <Button variant="outlined" color="warning" size="small" startIcon={<Place />}
              onClick={() => setPlaceOpen(true)}>
              Place for Pickup
            </Button>
          )}
          {canCollect && (
            <Button variant="contained" color="success" size="small" startIcon={<CheckCircle />}
              onClick={() => setCollectOpen(true)}>
              Acknowledge Collection
            </Button>
          )}
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3}>
        {/* Left column */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* Details card */}
          <Paper variant="outlined" sx={{ borderRadius: 2, mb: 3 }}>
            <Stack direction="row" spacing={1.5} alignItems="center"
              sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Assignment sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={700}>Distribution Details</Typography>
            </Stack>
            <Table size="small">
              <TableBody>
                {metaRows.map(([k, v]) => (
                  <TableRow key={k} sx={{ '&:last-child td': { border: 0 } }}>
                    <TableCell sx={{ fontWeight: 600, color: 'text.secondary', width: 200, py: 0.75, fontSize: 12 }}>
                      {k}
                    </TableCell>
                    <TableCell sx={{ py: 0.75, fontSize: 13 }}>{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>

          {/* Container Lines */}
          <Paper variant="outlined" sx={{ borderRadius: 2 }}>
            <Stack direction="row" spacing={1.5} alignItems="center"
              sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Inventory2 sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2" fontWeight={700}>Issued Containers</Typography>
              <Chip label={`${lines.length} container${lines.length !== 1 ? 's' : ''}`}
                size="small" variant="outlined" sx={{ fontSize: 11, ml: 'auto' }} />
            </Stack>

            {lines.length === 0 ? (
              <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                <Inventory2 sx={{ fontSize: 36, opacity: 0.3, mb: 1 }} />
                <Typography variant="body2">No container line items recorded</Typography>
              </Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                      {['Container No.', 'Batch', 'Expiry', 'Qty Before', 'Issued (base)', 'Qty After'].map(h => (
                        <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lines.map((l: any, i: number) => (
                      <TableRow key={l.id ?? i} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                            {l.containerNo ?? l.container?.containerNo ?? l.containerId}
                          </Typography>
                        </TableCell>
                        <TableCell>{l.batchNo ?? l.container?.batchNo ?? '—'}</TableCell>
                        <TableCell>
                          {l.expiryDate ? (
                            <Typography variant="caption"
                              color={new Date(l.expiryDate) < new Date() ? 'error' : 'text.primary'}>
                              {new Date(l.expiryDate).toLocaleDateString()}
                            </Typography>
                          ) : '—'}
                        </TableCell>
                        <TableCell>{l.quantityBeforeIssue ?? l.quantityBefore ?? '—'}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700} color="error.main">
                            -{l.issuedQuantityBase ?? l.issuedQty ?? '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600} color="success.main">
                            {l.quantityAfterIssue ?? l.quantityAfter ?? '—'}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Box>

        {/* Right column — Timeline */}
        <Box sx={{ width: { xs: '100%', lg: 320 }, flexShrink: 0 }}>
          <DistributionTimeline distribution={distribution} />

          {/* Quick info */}
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, mt: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Pickup Info</Typography>
            <Stack spacing={1.5}>
              {[
                ['Location', distribution.pickupLocationName ?? '—'],
                ['Placed At', distribution.placedAt ? new Date(distribution.placedAt).toLocaleString() : 'Not yet placed'],
                ['Placed By', distribution.placedByName ?? '—'],
                ['Pickup Note', distribution.pickupNote ?? '—'],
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

      <PlacePickupDialog distribution={distribution} open={placeOpen}
        onClose={() => setPlaceOpen(false)} branchId={currentBranchId} />
      <CollectionAcknowledgmentDialog distribution={distribution} open={collectOpen}
        onClose={() => setCollectOpen(false)} branchId={currentBranchId} />
    </Box>
  );
}
