import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Divider, Tabs, Tab,
} from '@mui/material';
import {
  Add, Search, Refresh, Build, Warning, QrCode2,
  CalendarMonth, Business, LocationOn, Inventory2, Factory,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { instrumentsApi, suppliersApi, manufacturersApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const STATUS_OPTS = [
  { value: 'REGISTERED',        label: 'Registered' },
  { value: 'ACTIVE',            label: 'Active' },
  { value: 'INACTIVE',          label: 'Inactive' },
  { value: 'UNDER_MAINTENANCE', label: 'Under Maintenance' },
  { value: 'CALIBRATION_DUE',   label: 'Calibration Due' },
  { value: 'OUT_OF_SERVICE',    label: 'Out of Service' },
];

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
  REGISTERED:        'default',
  ACTIVE:            'success',
  INACTIVE:          'default',
  UNDER_MAINTENANCE: 'warning',
  CALIBRATION_DUE:   'warning',
  OUT_OF_SERVICE:    'error',
};

const EMPTY_FORM = {
  name:             '',
  instrumentCode:   '',
  categoryId:       '',
  manufacturerId:   '',
  make:             '',
  model:            '',
  serialNo:         '',
  purchaseDate:     '',
  installedAt:      '',
  installedOn:      '',
  location:         '',
  department:       '',
  supplierId:       '',
  warrantyExpiry:   '',
  status:           'REGISTERED',
  barcodeValue:     '',
  remarks:          '',
};

type Form = typeof EMPTY_FORM;

function validateDates(f: Form): Record<string, string> {
  const errs: Record<string, string> = {};
  if (f.installedOn && f.purchaseDate && f.installedOn < f.purchaseDate)
    errs.installedOn = 'Installation date must be on or after the purchase date';
  if (f.warrantyExpiry && f.purchaseDate && f.warrantyExpiry < f.purchaseDate)
    errs.warrantyExpiry = 'Warranty expiry must be on or after the purchase date';
  return errs;
}
function SectionLabel({ label }: { label: string }) {
  return (
    <Typography variant="caption"
      sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.secondary', mt: 0.5 }}>
      {label}
    </Typography>
  );
}

function WarrantyBadge({ expiry }: { expiry?: string }) {
  if (!expiry) return <Typography variant="body2" sx={{ color: 'text.disabled' }}>—</Typography>;
  const days = Math.floor((new Date(expiry).getTime() - Date.now()) / 86_400_000);
  const color = days < 0 ? 'error.main' : days < 90 ? 'warning.main' : 'text.secondary';
  const label = days < 0 ? `Expired` : expiry;
  return <Typography variant="body2" sx={{ color, fontWeight: days < 90 ? 700 : 400, fontSize: 12 }}>{label}</Typography>;
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentsPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [search, setSearch]         = useState('');
  const [tab, setTab]               = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm]             = useState<Form>(EMPTY_FORM);
  const [dateErrors, setDateErrors] = useState<Record<string, string>>({});
  const [formError, setFormError]   = useState('');

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['instruments', currentBranchId],
    queryFn:  () => instrumentsApi.list(currentBranchId),
    retry:    false,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['instrument-categories'],
    queryFn:  () => instrumentsApi.listCategories(),
    retry:    false,
  });

  const { data: manufacturersData } = useQuery({
    queryKey: ['manufacturers-active'],
    queryFn:  () => manufacturersApi.listActive(),
    retry:    false,
    enabled:  createOpen,
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers-active', currentBranchId],
    queryFn:  () => suppliersApi.listActive(currentBranchId!),
    retry:    false,
    enabled:  createOpen && !!currentBranchId,
  });

  const allRows: any[]       = Array.isArray(data) ? data : (data as any)?.content ?? [];
  const categories: any[]    = Array.isArray(categoriesData) ? categoriesData : (categoriesData as any)?.content ?? [];
  const manufacturers: any[] = Array.isArray(manufacturersData) ? manufacturersData : (manufacturersData as any)?.content ?? [];
  const suppliers: any[]     = Array.isArray(suppliersData) ? suppliersData
    : (suppliersData as any)?.content ?? (suppliersData as any)?.data ?? [];

  // ── Tab + search filtering ─────────────────────────────────────────────────
  const tabFiltered = allRows.filter((r: any) => {
    const status = (r.status ?? '').toUpperCase();
    if (tab === 1) return status === 'ACTIVE';
    if (tab === 2) return ['CALIBRATION_DUE', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE'].includes(status);
    return true;
  });

  const searched = tabFiltered.filter((r: any) => {
    const q = search.toLowerCase();
    if (!q) return true;
    const name = (r.name ?? r.instrumentName ?? '').toLowerCase();
    return name.includes(q)
      || (r.instrumentCode ?? '').toLowerCase().includes(q)
      || (r.department ?? '').toLowerCase().includes(q);
  });

  // ── Sort + paginate ────────────────────────────────────────────────────────
  const {
    paged, page, totalPages, pageSize, sort,
    setPage, setPageSize, handleSort,
  } = useSortedPaginated(searched, 'instrumentCode');

  // ── Create mutation ────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        name:           form.name.trim(),
        instrumentCode: form.instrumentCode.trim() || undefined,
        make:           form.make.trim() || undefined,
        model:          form.model.trim() || undefined,
        serialNo:       form.serialNo.trim() || undefined,
        purchaseDate:   form.purchaseDate || undefined,
        installedAt:    form.installedAt.trim() || undefined,
        installedOn:    form.installedOn || undefined,
        location:       form.location.trim() || undefined,
        department:     form.department.trim() || undefined,
        warrantyExpiry: form.warrantyExpiry || undefined,
        status:         form.status,
        barcodeValue:   form.barcodeValue.trim() || undefined,
        remarks:        form.remarks.trim() || undefined,
        branchId:       currentBranchId,
      };
      if (form.categoryId)     payload.categoryId     = Number(form.categoryId);
      if (form.supplierId)     payload.supplierId     = Number(form.supplierId);
      if (form.manufacturerId) payload.manufacturerId = form.manufacturerId;
      return instrumentsApi.create(payload, currentBranchId);
    },
    onSuccess: () => {
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setFormError('');
      setDateErrors({});
      queryClient.invalidateQueries({ queryKey: ['instruments', currentBranchId] });
    },
    onError: () => setFormError('Failed to create instrument. Please try again.'),
  });

  function setField<K extends keyof Form>(key: K, value: Form[K]) {
    let next = { ...form, [key]: value };
    // If purchase date shifts later than already-set dependent dates, clear them
    if (key === 'purchaseDate' && typeof value === 'string') {
      if (next.installedOn && next.installedOn < value)   next = { ...next, installedOn: '' };
      if (next.warrantyExpiry && next.warrantyExpiry < value) next = { ...next, warrantyExpiry: '' };
    }
    setForm(next);
    setDateErrors(validateDates(next));
  }

  function handleCreate() {
    if (!form.name.trim()) { setFormError('Instrument name is required.'); return; }
    const de = validateDates(form);
    setDateErrors(de);
    if (Object.values(de).some(Boolean)) { setFormError('Please fix date validation errors.'); return; }
    setFormError('');
    createMutation.mutate();
  }

  function handleClose() {
    setCreateOpen(false);
    setForm(EMPTY_FORM);
    setFormError('');
    setDateErrors({});
  }

  const attentionCount = allRows.filter((r: any) =>
    ['CALIBRATION_DUE', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE'].includes((r.status ?? '').toUpperCase()),
  ).length;

  const firstCode = paged[0]?.instrumentCode;
  const lastCode  = paged[paged.length - 1]?.instrumentCode;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>

      {/* ── STICKY HEADER ─────────────────────────────────────────────────── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Registration" />

        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Instruments</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Lab instruments, calibration status, and maintenance records.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Add Instrument
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 2 }}>
          {[
            { l: 'Total',       v: allRows.length,                                                            c: theme.palette.primary.main, icon: <Build sx={{ fontSize: 18 }} /> },
            { l: 'Active',      v: allRows.filter((r: any) => r.status === 'ACTIVE').length,                  c: theme.palette.success.main, icon: <Build sx={{ fontSize: 18 }} /> },
            { l: 'Cal. Due',    v: allRows.filter((r: any) => r.status === 'CALIBRATION_DUE').length,          c: theme.palette.warning.main, icon: <Warning sx={{ fontSize: 18 }} /> },
            { l: 'Maintenance', v: allRows.filter((r: any) => r.status === 'UNDER_MAINTENANCE').length,        c: theme.palette.error.main,   icon: <Warning sx={{ fontSize: 18 }} /> },
          ].map((s) => (
            <Card key={s.l} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: alpha(s.c, 0.1),
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.c, flexShrink: 0 }}>
                  {s.icon}
                </Box>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1 }}>{s.v}</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.l}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        {/* Tabs + search row */}
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ pb: 0 }}>
          <Tabs value={tab} onChange={(_, v) => { setTab(v); setPage(0); }} sx={{ minHeight: 40 }}>
            <Tab label={`All (${allRows.length})`} sx={{ minHeight: 40, fontSize: 13 }} />
            <Tab label={`Active (${allRows.filter((r: any) => r.status === 'ACTIVE').length})`} sx={{ minHeight: 40, fontSize: 13 }} />
            <Tab label={`Attention (${attentionCount})`} sx={{ minHeight: 40, fontSize: 13 }} />
          </Tabs>
          <TextField
            placeholder="Search by name, code, or department…"
            size="small"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 280, mb: 0.5 }}
          />
        </Stack>
      </Box>

      {/* ── SCROLLABLE TABLE ────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50', px: 3, pt: 2, pb: 3 }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load instruments.</Alert>}

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <SortableCell label="Code"             field="instrumentCode" sort={sort} onSort={handleSort} width={120} />
                      <SortableCell label="Name"             field="name"           sort={sort} onSort={handleSort} />
                      <SortableCell label="Category"         field="category"       sort={sort} onSort={handleSort} />
                      <SortableCell label="Manufacturer / Make" field="make"        sort={sort} onSort={handleSort} />
                      <SortableCell label="Model"            field="model"          sort={sort} onSort={handleSort} />
                      <SortableCell label="Serial No."       field="serialNo"       sort={sort} onSort={handleSort} width={130} />
                      <SortableCell label="Department"       field="department"     sort={sort} onSort={handleSort} />
                      <SortableCell label="Installed At"     field="installedAt"    sort={sort} onSort={handleSort} />
                      <SortableCell label="Warranty"         field="warrantyExpiry" sort={sort} onSort={handleSort} width={110} />
                      <TableCell sx={{ fontWeight: 700, fontSize: 13 }}>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                          {allRows.length === 0 ? 'No instruments registered yet.' : 'No instruments match the current filter.'}
                        </TableCell>
                      </TableRow>
                    ) : paged.map((d: any) => {
                      const mfrName = d.manufacturer?.manufacturerName ?? d.make ?? '—';
                      return (
                        <TableRow key={d.id} hover>
                          <TableCell>
                            <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: 'primary.main' }}>
                              {d.instrumentCode ?? `INST-${d.id}`}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{d.name ?? d.instrumentName ?? '—'}</Typography>
                              {d.barcodeValue && (
                                <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                  <QrCode2 sx={{ fontSize: 11 }} />{d.barcodeValue}
                                </Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                              {d.type?.typeName ?? d.category?.categoryName ?? d.category?.name ?? '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>{mfrName}</Typography>
                              {d.manufacturer?.country && (
                                <Typography variant="caption" sx={{ color: 'text.disabled' }}>{d.manufacturer.country}</Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell><Typography variant="body2" sx={{ color: 'text.secondary' }}>{d.model || '—'}</Typography></TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 11 }}>
                              {d.serialNo ?? d.serialNumber ?? '—'}
                            </Typography>
                          </TableCell>
                          <TableCell><Typography variant="body2" sx={{ color: 'text.secondary' }}>{d.department ?? '—'}</Typography></TableCell>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{d.installedAt ?? d.location ?? '—'}</Typography>
                              {d.installedOn && <Typography variant="caption" sx={{ color: 'text.disabled' }}>{d.installedOn}</Typography>}
                            </Stack>
                          </TableCell>
                          <TableCell><WarrantyBadge expiry={d.warrantyExpiry} /></TableCell>
                          <TableCell>
                            <Chip label={d.status ?? 'REGISTERED'} size="small" color={STATUS_COLOR[d.status] ?? 'default'} sx={{ fontWeight: 600 }} />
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
                firstCode={firstCode} lastCode={lastCode}
                entityLabel="instruments"
              />
            </>
          )}
        </Card>
      </Box>

      {/* ── ADD INSTRUMENT DIALOG ──────────────────────────────────────────── */}
      <Dialog open={createOpen} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Build color="primary" /> Add Instrument
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2}>
            <SectionLabel label="Identity" />
            <Stack direction="row" spacing={2}>
              <TextField label="Instrument Name" required sx={{ flex: 1 }} size="small"
                value={form.name} onChange={(e) => setField('name', e.target.value)} />
              <TextField label="Instrument Code" sx={{ width: 200 }} size="small"
                value={form.instrumentCode} onChange={(e) => setField('instrumentCode', e.target.value)}
                placeholder="e.g. HPLC-001"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Inventory2 sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>Category / Type</InputLabel>
                <Select value={form.categoryId} label="Category / Type" onChange={(e) => setField('categoryId', e.target.value)}>
                  <MenuItem value=""><em>None</em></MenuItem>
                  {categories.filter((c: any) => c.isActive !== false).map((c: any) => (
                    <MenuItem key={c.id} value={String(c.id)}>{c.categoryName ?? c.name}{c.categoryCode ? ` (${c.categoryCode})` : ''}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField label="Department" sx={{ flex: 1 }} size="small"
                value={form.department} onChange={(e) => setField('department', e.target.value)}
                placeholder="e.g. QC Lab"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Business sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>
            <Alert severity="info" icon={false} sx={{ py: 0.5, fontSize: 12 }}>
              Newly registered instruments start as <strong>REGISTERED</strong> and advance through Installation → Qualification → Calibration before becoming Active. Status is managed through the lifecycle screen.
            </Alert>

            <Divider />
            <SectionLabel label="Manufacturer & Hardware" />
            <Stack direction="row" spacing={2}>
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>Manufacturer</InputLabel>
                <Select value={form.manufacturerId} label="Manufacturer" onChange={(e) => setField('manufacturerId', e.target.value)}>
                  <MenuItem value=""><em>Not listed — enter manually</em></MenuItem>
                  {manufacturers.map((m: any) => (
                    <MenuItem key={m.id} value={String(m.id)}>{m.manufacturerName}{m.country ? ` (${m.country})` : ''}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField label="Make (if not listed above)" sx={{ flex: 1 }} size="small"
                value={form.make} onChange={(e) => setField('make', e.target.value)}
                placeholder="e.g. Waters Corporation"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Factory sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField label="Model" sx={{ flex: 1 }} size="small"
                value={form.model} onChange={(e) => setField('model', e.target.value)} placeholder="e.g. Alliance e2695" />
              <TextField label="Serial No." sx={{ flex: 1 }} size="small"
                value={form.serialNo} onChange={(e) => setField('serialNo', e.target.value)} placeholder="e.g. HPLC-001-001" />
            </Stack>

            <Divider />
            <SectionLabel label="Purchase & Installation" />
            <Stack direction="row" spacing={2}>
              <TextField label="Purchase Date" type="date" sx={{ flex: 1 }} size="small"
                value={form.purchaseDate} onChange={(e) => setField('purchaseDate', e.target.value)}
                helperText="Set this first to unlock other dates"
                slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><CalendarMonth sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
              <TextField label="Installation Date" type="date" sx={{ flex: 1 }} size="small"
                value={form.installedOn} onChange={(e) => setField('installedOn', e.target.value)}
                disabled={!form.purchaseDate}
                helperText={!form.purchaseDate ? 'Enter purchase date first' : undefined}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.purchaseDate || undefined }, input: { startAdornment: <InputAdornment position="start"><CalendarMonth sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
              <TextField label="Warranty Expiry" type="date" sx={{ flex: 1 }} size="small"
                value={form.warrantyExpiry} onChange={(e) => setField('warrantyExpiry', e.target.value)}
                disabled={!form.purchaseDate}
                helperText={!form.purchaseDate ? 'Enter purchase date first' : 'On or after purchase date'}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.purchaseDate || undefined }, input: { startAdornment: <InputAdornment position="start"><CalendarMonth sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>

            <Divider />
            <SectionLabel label="Location" />
            <Stack direction="row" spacing={2}>
              <TextField label="Installed At (Room / Area)" sx={{ flex: 1 }} size="small"
                value={form.installedAt} onChange={(e) => setField('installedAt', e.target.value)} placeholder="e.g. Room #1"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><LocationOn sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
              <TextField label="Location (Position within room)" sx={{ flex: 1 }} size="small"
                value={form.location} onChange={(e) => setField('location', e.target.value)} placeholder="e.g. Bench 3, Shelf B"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><LocationOn sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>

            <Divider />
            <SectionLabel label="Supplier & Other" />
            <Stack direction="row" spacing={2}>
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>Supplier (optional)</InputLabel>
                <Select value={form.supplierId} label="Supplier (optional)" onChange={(e) => setField('supplierId', e.target.value)}>
                  <MenuItem value=""><em>None</em></MenuItem>
                  {suppliers.map((s: any) => (
                    <MenuItem key={s.id} value={String(s.id)}>
                      {s.supplierName ?? s.name}{s.supplierCode ?? s.code ? ` (${s.supplierCode ?? s.code})` : ''}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField label="Barcode Value" sx={{ flex: 1 }} size="small"
                value={form.barcodeValue} onChange={(e) => setField('barcodeValue', e.target.value)}
                placeholder="e.g. INS-001"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><QrCode2 sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }} />
            </Stack>
            <TextField label="Remarks" fullWidth multiline minRows={2} size="small"
              value={form.remarks} onChange={(e) => setField('remarks', e.target.value)}
              placeholder="Additional notes or observations…" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={handleClose}>Cancel</Button>
          <Button variant="contained" disabled={createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={handleCreate}>
            Add Instrument
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
