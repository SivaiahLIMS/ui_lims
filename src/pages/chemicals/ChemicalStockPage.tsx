import React, { useState } from 'react';
import {
  Box, Button, Typography, Chip, Stack, TextField, CircularProgress,
  Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Paper, MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  IconButton, Tooltip, Divider, Tabs, Tab, InputAdornment,
} from '@mui/material';
import {
  Add, Refresh, Edit, Delete, Search, Inventory2,
  Place, Straighten, Assessment, ScienceOutlined,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chemicalsApi, chemicalStockApi, pickupLocationsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const DROPDOWN_MENU_PROPS = { PaperProps: { style: { maxHeight: 260, overflowY: 'auto' as const } } };
const LOCATION_TYPES = ['SHELF', 'CABINET', 'COLD_ROOM', 'COUNTER', 'LOCKER'];
const UNIT_TYPES = ['VOLUME', 'WEIGHT'];

// ─── Stock Summary Tab ────────────────────────────────────────────────────────
function StockSummaryTab({ branchId }: { branchId: number }) {
  const theme = useTheme();
  const [search, setSearch] = useState('');

  const { data: stockRaw, isLoading, error, refetch } = useQuery({
    queryKey: ['chem-branch-stock', branchId],
    queryFn: () => chemicalsApi.availableStock(branchId),
    enabled: !!branchId,
  });
  const stock = unwrap(stockRaw);

  const filtered = stock.filter((s: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (s.chemicalName ?? s.name ?? '').toLowerCase().includes(q) ||
      (s.uom ?? s.baseUom ?? '').toLowerCase().includes(q)
    );
  });

  const totalItems = filtered.length;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>
          Branch Stock — Available Chemicals
        </Typography>
        <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={() => refetch()}>
          Refresh
        </Button>
      </Stack>

      <TextField
        size="small" placeholder="Search chemical or UOM…"
        value={search} onChange={(e) => setSearch(e.target.value)} sx={{ mb: 2, width: 300 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
      />

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : error ? (
        <Alert severity="error">{(error as Error).message}</Alert>
      ) : (
        <>
          <Stack direction="row" spacing={2} sx={{ mb: 2 }} flexWrap="wrap">
            <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: 2, minWidth: 140, textAlign: 'center' }}>
              <Typography variant="h5" fontWeight={700} color="primary.main">{totalItems}</Typography>
              <Typography variant="caption" color="text.secondary">Chemicals Available</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: 2, minWidth: 140, textAlign: 'center' }}>
              <Typography variant="h5" fontWeight={700} color="success.main">
                {stock.filter((s: any) => (s.availableQty ?? s.currentQuantityBase ?? 0) > 0).length}
              </Typography>
              <Typography variant="caption" color="text.secondary">In Stock</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: 2, minWidth: 140, textAlign: 'center' }}>
              <Typography variant="h5" fontWeight={700} color="error.main">
                {stock.filter((s: any) => (s.availableQty ?? s.currentQuantityBase ?? 0) === 0).length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Out of Stock</Typography>
            </Paper>
          </Stack>

          <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                    {['Chemical', 'CAS No.', 'Category', 'Grade', 'UOM', 'Available Qty', 'Status'].map(h => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                        <Inventory2 sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                        No stock data available
                      </TableCell>
                    </TableRow>
                  ) : filtered.map((s: any, i: number) => {
                    const qty = s.availableQty ?? s.currentQuantityBase ?? s.totalAvailable ?? 0;
                    return (
                      <TableRow key={s.chemicalId ?? s.id ?? i} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>{s.chemicalName ?? s.name ?? '—'}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{s.casNo ?? '—'}</Typography>
                        </TableCell>
                        <TableCell>{s.categoryName ?? s.category ?? '—'}</TableCell>
                        <TableCell>{s.gradeName ?? s.grade ?? '—'}</TableCell>
                        <TableCell>
                          <Chip label={s.uom ?? s.baseUom ?? s.defaultUom ?? '—'}
                            size="small" variant="outlined" sx={{ fontSize: 11 }} />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}
                            color={qty > 0 ? 'success.main' : 'error.main'}>
                            {qty} {s.uom ?? s.baseUom ?? ''}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={qty > 0 ? 'In Stock' : 'Out of Stock'}
                            size="small"
                            color={qty > 0 ? 'success' : 'error'}
                            sx={{ fontWeight: 600, fontSize: 11 }}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}
    </Box>
  );
}

// ─── Pickup Locations Tab ─────────────────────────────────────────────────────
function PickupLocationsTab({ branchId }: { branchId: number }) {
  const theme = useTheme();
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [form, setForm] = useState({
    locationCode: '', locationName: '', locationType: 'SHELF', temperatureCondition: '',
  });

  const { data: locRaw, isLoading, refetch } = useQuery({
    queryKey: ['pickup-locations', branchId],
    queryFn: () => pickupLocationsApi.list(branchId),
    enabled: !!branchId,
  });
  const locations = unwrap(locRaw);

  const openCreate = () => { setEditTarget(null); setForm({ locationCode: '', locationName: '', locationType: 'SHELF', temperatureCondition: '' }); setDialogOpen(true); };
  const openEdit = (loc: any) => { setEditTarget(loc); setForm({ locationCode: loc.locationCode ?? '', locationName: loc.locationName ?? '', locationType: loc.locationType ?? 'SHELF', temperatureCondition: loc.temperatureCondition ?? '' }); setDialogOpen(true); };

  const saveMut = useMutation({
    mutationFn: () => editTarget
      ? pickupLocationsApi.update(editTarget.id, form, branchId)
      : pickupLocationsApi.create(form, branchId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pickup-locations', branchId] }); setDialogOpen(false); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => pickupLocationsApi.delete(id, branchId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pickup-locations', branchId] }),
  });

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Pickup Location Master</Typography>
        <Stack direction="row" spacing={1.5}>
          <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={() => refetch()}>Refresh</Button>
          <Button size="small" variant="contained" startIcon={<Add />} onClick={openCreate}>Add Location</Button>
        </Stack>
      </Stack>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Code', 'Location Name', 'Type', 'Temperature Condition', 'Active', ''].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {locations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      <Place sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                      No pickup locations defined
                    </TableCell>
                  </TableRow>
                ) : locations.map((l: any) => (
                  <TableRow key={l.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>
                        {l.locationCode}
                      </Typography>
                    </TableCell>
                    <TableCell>{l.locationName}</TableCell>
                    <TableCell>
                      <Chip label={l.locationType} size="small" variant="outlined" sx={{ fontSize: 11 }} />
                    </TableCell>
                    <TableCell>{l.temperatureCondition ?? '—'}</TableCell>
                    <TableCell>
                      <Chip label={l.active !== false ? 'Active' : 'Inactive'} size="small"
                        color={l.active !== false ? 'success' : 'default'} sx={{ fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(l)}><Edit sx={{ fontSize: 15 }} /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => deleteMut.mutate(l.id)}><Delete sx={{ fontSize: 15 }} /></IconButton></Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editTarget ? 'Edit Location' : 'Add Pickup Location'}</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Stack spacing={2}>
            <TextField size="small" label="Location Code" fullWidth required value={form.locationCode}
              onChange={(e) => setForm(p => ({ ...p, locationCode: e.target.value }))} />
            <TextField size="small" label="Location Name" fullWidth required value={form.locationName}
              onChange={(e) => setForm(p => ({ ...p, locationName: e.target.value }))} />
            <FormControl size="small" fullWidth>
              <InputLabel>Type</InputLabel>
              <Select value={form.locationType} label="Type"
                onChange={(e) => setForm(p => ({ ...p, locationType: e.target.value }))}
                MenuProps={DROPDOWN_MENU_PROPS}>
                {LOCATION_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField size="small" label="Temperature Condition" fullWidth value={form.temperatureCondition}
              onChange={(e) => setForm(p => ({ ...p, temperatureCondition: e.target.value }))}
              placeholder="e.g. 2-8°C, Room temp" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} variant="outlined" size="small">Cancel</Button>
          <Button variant="contained" size="small" disabled={!form.locationCode || !form.locationName || saveMut.isPending}
            onClick={() => saveMut.mutate()}>
            {saveMut.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ─── Unit Conversions Tab ─────────────────────────────────────────────────────
function UnitConversionsTab() {
  const theme = useTheme();
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [form, setForm] = useState({
    fromUnit: '', toUnit: '', factor: '', unitType: 'VOLUME',
  });

  const { data: convRaw, isLoading, refetch } = useQuery({
    queryKey: ['unit-conversions'],
    queryFn: () => chemicalStockApi.unitConversions(),
  });
  const conversions = unwrap(convRaw);

  const openCreate = () => { setEditTarget(null); setForm({ fromUnit: '', toUnit: '', factor: '', unitType: 'VOLUME' }); setDialogOpen(true); };
  const openEdit = (c: any) => { setEditTarget(c); setForm({ fromUnit: c.fromUnit ?? c.from_unit ?? '', toUnit: c.toUnit ?? c.to_unit ?? '', factor: String(c.factor ?? ''), unitType: c.unitType ?? c.unit_type ?? 'VOLUME' }); setDialogOpen(true); };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = { fromUnit: form.fromUnit, toUnit: form.toUnit, factor: Number(form.factor), unitType: form.unitType };
      return editTarget
        ? chemicalStockApi.updateUnitConversion(editTarget.id, payload)
        : chemicalStockApi.createUnitConversion(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['unit-conversions'] }); setDialogOpen(false); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => chemicalStockApi.deleteUnitConversion(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['unit-conversions'] }),
  });

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>Unit Conversion Master</Typography>
          <Typography variant="body2" color="text.secondary">
            Defines how user-entered units convert to base units (mL for volume, g for weight)
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={() => refetch()}>Refresh</Button>
          <Button size="small" variant="contained" startIcon={<Add />} onClick={openCreate}>Add Conversion</Button>
        </Stack>
      </Stack>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['From Unit', 'To Unit (Base)', 'Factor', 'Type', ''].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {conversions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      <Straighten sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                      No unit conversions defined
                    </TableCell>
                  </TableRow>
                ) : conversions.map((c: any) => (
                  <TableRow key={c.id} hover>
                    <TableCell>
                      <Chip label={c.fromUnit ?? c.from_unit} size="small" variant="outlined"
                        sx={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 12 }} />
                    </TableCell>
                    <TableCell>
                      <Chip label={c.toUnit ?? c.to_unit} size="small" color="primary" variant="outlined"
                        sx={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 12 }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>× {c.factor}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        1 {c.fromUnit ?? c.from_unit} = {c.factor} {c.toUnit ?? c.to_unit}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={c.unitType ?? c.unit_type} size="small"
                        color={(c.unitType ?? c.unit_type) === 'VOLUME' ? 'info' : 'warning'}
                        sx={{ fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(c)}><Edit sx={{ fontSize: 15 }} /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => deleteMut.mutate(c.id)}><Delete sx={{ fontSize: 15 }} /></IconButton></Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editTarget ? 'Edit Conversion' : 'Add Unit Conversion'}</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Stack spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>Unit Type</InputLabel>
              <Select value={form.unitType} label="Unit Type"
                onChange={(e) => setForm(p => ({ ...p, unitType: e.target.value }))}
                MenuProps={DROPDOWN_MENU_PROPS}>
                {UNIT_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField size="small" label="From Unit" fullWidth required value={form.fromUnit}
              onChange={(e) => setForm(p => ({ ...p, fromUnit: e.target.value }))}
              placeholder="e.g. L, kg, µL" />
            <TextField size="small" label="To Unit (Base)" fullWidth required value={form.toUnit}
              onChange={(e) => setForm(p => ({ ...p, toUnit: e.target.value }))}
              placeholder="e.g. mL, g" />
            <TextField size="small" label="Conversion Factor" type="number" fullWidth required value={form.factor}
              onChange={(e) => setForm(p => ({ ...p, factor: e.target.value }))}
              placeholder="e.g. 1000 (for L → mL)"
              slotProps={{ htmlInput: { step: 'any', min: 0 } }} />
            {form.fromUnit && form.toUnit && form.factor && (
              <Alert severity="info" sx={{ py: 0.5 }}>
                1 {form.fromUnit} = {form.factor} {form.toUnit}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} variant="outlined" size="small">Cancel</Button>
          <Button variant="contained" size="small"
            disabled={!form.fromUnit || !form.toUnit || !form.factor || saveMut.isPending}
            onClick={() => saveMut.mutate()}>
            {saveMut.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ─── Inventory Ledger Tab ─────────────────────────────────────────────────────
function InventoryLedgerTab({ branchId }: { branchId: number }) {
  const theme = useTheme();
  const [search, setSearch] = useState('');

  const { data: ledgerRaw, isLoading, refetch } = useQuery({
    queryKey: ['chem-inventory-ledger', branchId],
    queryFn: () => chemicalStockApi.inventoryLedger(branchId),
    enabled: !!branchId,
  });
  const ledger = unwrap(ledgerRaw);

  const filtered = ledger.filter((l: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (l.chemicalName ?? '').toLowerCase().includes(q) ||
      (l.containerNo ?? '').toLowerCase().includes(q) ||
      (l.transactionType ?? '').toLowerCase().includes(q)
    );
  });

  const TX_COLOR: Record<string, 'success' | 'error' | 'info' | 'warning' | 'default'> = {
    RECEIPT: 'success', ISSUE: 'error', RETURN: 'info', ADJUSTMENT: 'warning', WASTE: 'error',
  };

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Inventory Ledger</Typography>
        <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={() => refetch()}>Refresh</Button>
      </Stack>

      <TextField
        size="small" placeholder="Search chemical, container, transaction…"
        value={search} onChange={(e) => setSearch(e.target.value)} sx={{ mb: 2, width: 340 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
      />

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {['Chemical', 'Container', 'Transaction', 'Ref Type', 'Change (base)', 'Qty After', 'UOM', 'Date'].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04) }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      <Assessment sx={{ fontSize: 40, mb: 1, opacity: 0.3, display: 'block', mx: 'auto' }} />
                      No ledger entries found
                    </TableCell>
                  </TableRow>
                ) : filtered.map((l: any, i: number) => {
                  const change = l.quantityChangeBase ?? l.quantity_change_base ?? 0;
                  return (
                    <TableRow key={l.id ?? i} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>{l.chemicalName ?? '—'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                          {l.containerNo ?? l.containerId ?? '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={l.transactionType ?? '—'} size="small"
                          color={TX_COLOR[l.transactionType] ?? 'default'}
                          sx={{ fontWeight: 600, fontSize: 11 }} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {l.transactionRefType ?? '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}
                          color={change >= 0 ? 'success.main' : 'error.main'}>
                          {change >= 0 ? '+' : ''}{change}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{l.quantityAfterBase ?? l.quantity_after_base ?? '—'}</Typography>
                      </TableCell>
                      <TableCell>{l.uom ?? l.baseUom ?? '—'}</TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {l.createdAt ? new Date(l.createdAt).toLocaleString() : '—'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalStockPage() {
  const { currentBranchId } = useUIStore();
  const [tab, setTab] = useState(0);

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Chemical Inventory & Stock</Typography>
        <Typography variant="body2" color="text.secondary">
          Branch-wise stock summary · Pickup location master · Unit conversions · Inventory ledger
        </Typography>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Tab label="Stock Summary" icon={<Inventory2 sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 44, fontSize: 13 }} />
        <Tab label="Pickup Locations" icon={<Place sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 44, fontSize: 13 }} />
        <Tab label="Unit Conversions" icon={<Straighten sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 44, fontSize: 13 }} />
        <Tab label="Inventory Ledger" icon={<Assessment sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 44, fontSize: 13 }} />
      </Tabs>

      {tab === 0 && <StockSummaryTab branchId={currentBranchId} />}
      {tab === 1 && <PickupLocationsTab branchId={currentBranchId} />}
      {tab === 2 && <UnitConversionsTab />}
      {tab === 3 && <InventoryLedgerTab branchId={currentBranchId} />}
    </Box>
  );
}
