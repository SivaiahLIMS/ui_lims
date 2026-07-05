import React, { useState } from 'react';
import {
  Box, Button, Typography, Chip, Stack, TextField, CircularProgress,
  Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Paper, MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  IconButton, Tooltip, InputAdornment, Divider, Checkbox, FormControlLabel,
  List, ListItem, ListItemText, ListItemSecondaryAction, Badge,
} from '@mui/material';
import {
  Add, Search, Refresh, LocalShipping, Inventory2, CheckCircle,
  FilterList, Place, HourglassTop, Visibility, Assignment,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  chemicalDistributionsApi, chemicalRequestsApi,
  chemicalsApi, pickupLocationsApi,
} from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const STATUS_COLOR: Record<string, 'default' | 'warning' | 'success' | 'error' | 'info'> = {
  NOT_PLACED: 'warning',
  PLACED_FOR_PICKUP: 'info',
  COLLECTED: 'success',
  RETURNED: 'default',
  EXPIRED: 'error',
  DISCARDED: 'default',
};

const STATUS_LABELS: Record<string, string> = {
  NOT_PLACED: 'Not Placed',
  PLACED_FOR_PICKUP: 'Placed',
  COLLECTED: 'Collected',
  RETURNED: 'Returned',
  EXPIRED: 'Expired',
  DISCARDED: 'Discarded',
};

const UOM_OPTIONS = ['mL', 'L', 'µL', 'mg', 'g', 'kg', 'µg', 'mol', 'mmol', 'pcs', 'vial'];
const DROPDOWN_MENU_PROPS = { PaperProps: { style: { maxHeight: 260, overflowY: 'auto' as const } } };

// ─── Container Selection Dialog ───────────────────────────────────────────────
function ContainerSelectionDialog({
  open, onClose, chemicalId, branchId, issuedQuantityBase,
  onSelect,
}: {
  open: boolean; onClose: () => void; chemicalId: number; branchId: number;
  issuedQuantityBase: number; onSelect: (lines: any[]) => void;
}) {
  const theme = useTheme();
  const [selected, setSelected] = useState<Record<number, number>>({});

  const { data: containersRaw, isLoading } = useQuery({
    queryKey: ['avail-containers', chemicalId, branchId],
    queryFn: () => chemicalDistributionsApi.availableContainers(branchId, chemicalId),
    enabled: open && !!chemicalId,
  });
  const containers = unwrap(containersRaw);

  const totalSelected = Object.values(selected).reduce((s, q) => s + q, 0);

  const toggleContainer = (containerId: number, available: number) => {
    setSelected(prev => {
      if (prev[containerId] !== undefined) {
        const next = { ...prev };
        delete next[containerId];
        return next;
      }
      return { ...prev, [containerId]: Math.min(available, issuedQuantityBase - totalSelected) };
    });
  };

  const handleConfirm = () => {
    const lines = Object.entries(selected)
      .filter(([, qty]) => qty > 0)
      .map(([containerId, qty]) => ({
        containerId: Number(containerId),
        issuedQuantityBase: qty,
      }));
    onSelect(lines);
    onClose();
    setSelected({});
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Inventory2 sx={{ color: 'primary.main' }} />
          <Box>
            <Typography variant="h6" fontWeight={700}>Select Containers</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose bottle(s) to issue — Required: {issuedQuantityBase} base units
            </Typography>
          </Box>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
        ) : containers.length === 0 ? (
          <Alert severity="warning">No available containers for this chemical in this branch.</Alert>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['', 'Container No.', 'Batch No.', 'Expiry', 'Available (base)', 'Qty to Issue'].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {containers.map((c: any) => {
                  const isChecked = selected[c.id] !== undefined;
                  const avail = c.currentQuantityBase ?? c.availableQty ?? 0;
                  return (
                    <TableRow key={c.id} hover selected={isChecked}>
                      <TableCell>
                        <Checkbox size="small" checked={isChecked}
                          onChange={() => toggleContainer(c.id, avail)} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                          {c.containerNo ?? c.containerCode ?? c.id}
                        </Typography>
                      </TableCell>
                      <TableCell>{c.batchNo ?? '—'}</TableCell>
                      <TableCell>
                        {c.expiryDate ? (
                          <Typography variant="caption" color={new Date(c.expiryDate) < new Date() ? 'error' : 'text.primary'}>
                            {new Date(c.expiryDate).toLocaleDateString()}
                          </Typography>
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>
                          {avail} {c.baseUom ?? 'mL'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {isChecked && (
                          <TextField
                            size="small" type="number" sx={{ width: 90 }}
                            value={selected[c.id]}
                            onChange={(e) => setSelected(prev => ({ ...prev, [c.id]: Math.min(Number(e.target.value), avail) }))}
                            slotProps={{ htmlInput: { min: 1, max: avail } }}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {totalSelected > 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Selected: {totalSelected} units across {Object.keys(selected).length} container(s)
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button variant="contained" size="small" disabled={totalSelected === 0}
          onClick={handleConfirm}>
          Confirm Selection
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Issue Distribution Dialog ─────────────────────────────────────────────────
function IssueDialog({ open, onClose, branchId }: {
  open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    requestId: '', remarks: '',
  });
  const [lines, setLines] = useState<any[]>([]);
  const [containerDialogOpen, setContainerDialogOpen] = useState(false);

  const { data: reqRaw } = useQuery({
    queryKey: ['chem-requests', branchId, 'APPROVED'],
    queryFn: () => chemicalRequestsApi.list(branchId, { status: 'APPROVED' }),
    enabled: open,
  });
  const approvedRequests = unwrap(reqRaw);

  const selectedReq = approvedRequests.find((r: any) => String(r.id) === String(form.requestId));

  const mutation = useMutation({
    mutationFn: () => chemicalDistributionsApi.create({
      requestId: Number(form.requestId),
      remarks: form.remarks,
      lines,
    }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-distributions'] });
      qc.invalidateQueries({ queryKey: ['chem-requests'] });
      onClose();
      setForm({ requestId: '', remarks: '' });
      setLines([]);
    },
  });

  const valid = form.requestId && lines.length > 0;

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <LocalShipping sx={{ color: 'primary.main' }} />
            <Typography variant="h6" fontWeight={700}>Issue Chemical</Typography>
          </Stack>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Stack spacing={2.5}>
            <FormControl size="small" fullWidth required>
              <InputLabel>Approved Request</InputLabel>
              <Select
                value={form.requestId} label="Approved Request"
                onChange={(e) => { setForm(p => ({ ...p, requestId: String(e.target.value) })); setLines([]); }}
                MenuProps={DROPDOWN_MENU_PROPS}
              >
                {approvedRequests.length === 0 ? (
                  <MenuItem disabled>No approved requests</MenuItem>
                ) : approvedRequests.map((r: any) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.requestNo ?? `REQ-${r.id}`} — {r.chemicalName ?? r.chemical?.name} ({r.requestedQuantity} {r.requestedUom})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {selectedReq && (
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: alpha('#1976d2', 0.04) }}>
                <Typography variant="caption" color="text.secondary">Requested by</Typography>
                <Typography variant="body2" fontWeight={500}>
                  {selectedReq.raisedByName ?? '—'} · {selectedReq.requestedQuantity} {selectedReq.requestedUom}
                </Typography>
                <Typography variant="caption" color="text.secondary">{selectedReq.purpose}</Typography>
              </Paper>
            )}

            {/* Container Lines */}
            {form.requestId && (
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Containers to Issue</Typography>
                  <Button size="small" variant="outlined" startIcon={<Inventory2 />}
                    onClick={() => setContainerDialogOpen(true)}>
                    Select Containers
                  </Button>
                </Stack>
                {lines.length === 0 ? (
                  <Alert severity="info" variant="outlined">
                    Click "Select Containers" to choose which bottles to issue
                  </Alert>
                ) : (
                  <List dense disablePadding>
                    {lines.map((l: any, i) => (
                      <ListItem key={i} sx={{ px: 1, py: 0.5, bgcolor: alpha('#4caf50', 0.05), borderRadius: 1, mb: 0.5 }}>
                        <ListItemText
                          primary={`Container #${l.containerId}`}
                          secondary={`Issue qty: ${l.issuedQuantityBase} base units`}
                          primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                          secondaryTypographyProps={{ variant: 'caption' }}
                        />
                      </ListItem>
                    ))}
                  </List>
                )}
              </Box>
            )}

            <TextField
              size="small" label="Remarks" fullWidth multiline minRows={2}
              value={form.remarks}
              onChange={(e) => setForm(p => ({ ...p, remarks: e.target.value }))}
              placeholder="Any notes for this distribution…"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
          <Button variant="contained" size="small" disabled={!valid || mutation.isPending}
            onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Issuing…' : 'Issue Chemical'}
          </Button>
        </DialogActions>
        {mutation.isError && (
          <Alert severity="error" sx={{ mx: 3, mb: 2 }}>
            {(mutation.error as Error)?.message ?? 'Failed to issue chemical'}
          </Alert>
        )}
      </Dialog>

      <ContainerSelectionDialog
        open={containerDialogOpen} onClose={() => setContainerDialogOpen(false)}
        chemicalId={selectedReq?.chemicalId ?? 0}
        branchId={branchId}
        issuedQuantityBase={selectedReq?.requestedQuantity ?? 0}
        onSelect={setLines}
      />
    </>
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
  const locations = unwrap(locRaw);

  const mutation = useMutation({
    mutationFn: () => chemicalDistributionsApi.markPlaced(distribution?.id, {
      pickupLocationId: Number(pickupLocationId),
      pickupNote,
    }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-distributions'] });
      onClose();
    },
  });

  if (!distribution) return null;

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
            Placing chemical for late-night or next-day collection at a designated pickup point.
          </Alert>
          <FormControl size="small" fullWidth required>
            <InputLabel>Pickup Location</InputLabel>
            <Select value={pickupLocationId} label="Pickup Location"
              onChange={(e) => setPickupLocationId(String(e.target.value))}
              MenuProps={DROPDOWN_MENU_PROPS}>
              {locations.map((l: any) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.locationCode} — {l.locationName} ({l.locationType})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField size="small" label="Placement Note" fullWidth multiline minRows={2}
            value={pickupNote} onChange={(e) => setPickupNote(e.target.value)}
            placeholder="e.g. Placed at shelf B-2, slot 3…" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button variant="contained" size="small" color="warning"
          disabled={!pickupLocationId || mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Placing…' : 'Confirm Placement'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Collect Dialog ──────────────────────────────────────────────────────────
function CollectDialog({ distribution, open, onClose, branchId }: {
  distribution: any; open: boolean; onClose: () => void; branchId: number;
}) {
  const qc = useQueryClient();
  const [remarks, setRemarks] = useState('');

  const mutation = useMutation({
    mutationFn: () => chemicalDistributionsApi.markCollected(distribution?.id, { remarks }, branchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chem-distributions'] });
      onClose();
    },
  });

  if (!distribution) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <CheckCircle sx={{ color: 'success.main' }} />
          <Typography variant="h6" fontWeight={700}>Confirm Collection</Typography>
        </Stack>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2.5 }}>
        <Stack spacing={2}>
          <Alert severity="success" variant="outlined">
            Analyst is collecting chemical <strong>{distribution.chemicalName ?? ''}</strong>.
          </Alert>
          <TextField size="small" label="Collection Remarks" fullWidth multiline minRows={2}
            value={remarks} onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Collected for HPLC analysis…" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} variant="outlined" size="small">Cancel</Button>
        <Button variant="contained" color="success" size="small"
          disabled={mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Confirming…' : 'Confirm Collected'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalDistributionPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [placeTarget, setPlaceTarget] = useState<any>(null);
  const [collectTarget, setCollectTarget] = useState<any>(null);

  const { data: rawData, isLoading, error, refetch } = useQuery({
    queryKey: ['chem-distributions', currentBranchId, statusFilter],
    queryFn: () => chemicalDistributionsApi.list(currentBranchId, statusFilter ? { status: statusFilter } : {}),
    enabled: !!currentBranchId,
  });
  const distributions = unwrap(rawData);

  const filtered = distributions.filter((d: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (d.distributionNo ?? '').toLowerCase().includes(s) ||
      (d.chemicalName ?? d.chemical?.name ?? '').toLowerCase().includes(s) ||
      (d.issuedByName ?? '').toLowerCase().includes(s)
    );
  });

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Chemical Distribution</Typography>
          <Typography variant="body2" color="text.secondary">
            Issue chemicals from inventory · Track placement and collection
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" size="small" startIcon={<Refresh />} onClick={() => refetch()}>
            Refresh
          </Button>
          <Button variant="contained" size="small" startIcon={<LocalShipping />}
            onClick={() => setIssueOpen(true)}>
            Issue Chemical
          </Button>
        </Stack>
      </Stack>

      {/* Filters */}
      <Stack direction="row" spacing={2} sx={{ mb: 2.5 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small" placeholder="Search distribution, chemical…"
          value={search} onChange={(e) => setSearch(e.target.value)} sx={{ width: 300 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
        />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Collection Status</InputLabel>
          <Select value={statusFilter} label="Collection Status"
            onChange={(e) => setStatusFilter(e.target.value)}
            MenuProps={DROPDOWN_MENU_PROPS}>
            <MenuItem value="">All</MenuItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <MenuItem key={k} value={k}>{v}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <Chip label={`${filtered.length} record${filtered.length !== 1 ? 's' : ''}`}
          variant="outlined" size="small" sx={{ alignSelf: 'center' }} />
      </Stack>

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
                  {['Distribution No.', 'Chemical', 'Qty Issued', 'Issued By', 'Analyst', 'Issued At', 'Collection Status', 'Pickup Location', ''].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      <LocalShipping sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                      No distributions found
                    </TableCell>
                  </TableRow>
                ) : filtered.map((d: any) => (
                  <TableRow key={d.id} hover>
                    <TableCell sx={{ fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>
                      {d.distributionNo ?? `DIST-${d.id}`}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>
                        {d.chemicalName ?? d.chemical?.name ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {d.issuedQuantityBase != null ? `${d.issuedQuantityBase} (base)` : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>{d.issuedByName ?? '—'}</TableCell>
                    <TableCell>{d.receivedByName ?? d.analystName ?? '—'}</TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {d.issuedAt ? new Date(d.issuedAt).toLocaleString() : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={STATUS_LABELS[d.collectionStatus] ?? d.collectionStatus ?? '—'}
                        size="small"
                        color={STATUS_COLOR[d.collectionStatus] ?? 'default'}
                        sx={{ fontWeight: 600, fontSize: 11 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {d.pickupLocationName ?? d.pickupLocation?.locationName ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="View detail">
                          <IconButton size="small" onClick={() => navigate(`/chemicals/distribution/${d.id}`)}>
                            <Visibility sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                        {d.collectionStatus === 'NOT_PLACED' && (
                          <Tooltip title="Place for pickup">
                            <IconButton size="small" color="warning" onClick={() => setPlaceTarget(d)}>
                              <Place sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        )}
                        {d.collectionStatus === 'PLACED_FOR_PICKUP' && (
                          <Tooltip title="Confirm collected">
                            <IconButton size="small" color="success" onClick={() => setCollectTarget(d)}>
                              <CheckCircle sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <IssueDialog open={issueOpen} onClose={() => setIssueOpen(false)} branchId={currentBranchId} />
      <PlacePickupDialog distribution={placeTarget} open={!!placeTarget}
        onClose={() => setPlaceTarget(null)} branchId={currentBranchId} />
      <CollectDialog distribution={collectTarget} open={!!collectTarget}
        onClose={() => setCollectTarget(null)} branchId={currentBranchId} />
    </Box>
  );
}
