import React, { useState, useMemo } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Select, FormControl, InputLabel, alpha, useTheme,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Tab, Tabs, Divider, Tooltip, Paper, Popper, ClickAwayListener,
  MenuList, ListItemText, Fade, Drawer, List, ListItem,
} from '@mui/material';
import {
  Add, Search, Refresh, Science, Warning, CheckCircle, Cancel,
  Send, Visibility, Delete, HourglassTop, AccessTime,
  Inventory2, LocalShipping, Assessment, Timeline,
  Biotech, VerifiedUser, Dangerous, ManageSearch,
  Gavel, Article, Download, Close, Lock, LockOpen, FolderOpen, CloudUpload,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { chemicalsApi, categoriesApi, gradesApi, suppliersApi, storageConditionsApi, uomsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ── Helpers ──────────────────────────────────────────────────────────────────
function unwrap(res: any): any[] {
  const d = res?.data ?? res;
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

// Resolve fields using exact backend entity field names
function chemName(m: any): string {
  return m?.chemicalName ?? m?.name ?? '—';
}
// function catName(m: any): string {
//   return m?.categoryName ?? m?.defaultCategory?.name ?? '—';
// }
// function gradeName(m: any): string {
//   // console.log('gradeName', m?.gradeName, m?.defaultGradeName?.name);
//   return m?.gradeName ?? m?.defaultGradeName?.name ?? '—';
// }

function catName(m: any): string {
  return m?.defaultCategoryName
      ?? m?.categoryName
      ?? m?.defaultCategory?.name
      ?? '—';
}

function gradeName(m: any): string {
  return m?.defaultGradeName
      ?? m?.gradeName
      ?? m?.defaultGrade?.name
      ?? '—';
}
const LAB_UNITS = ['mL', 'L', 'µL', 'mg', 'g', 'kg', 'µg', 'mol', 'mmol', 'U', 'IU', 'pcs', 'vial', 'ampoule'];

// Limits all dropdowns to 5 visible rows then scrolls
const MENU_PROPS = { PaperProps: { style: { maxHeight: 5 * 40 + 8 } } } as const;

// ── SearchableSelect ─────────────────────────────────────────────────────────
interface SearchableOption { id: number | string; label: string; sub?: string }
function SearchableSelect({
  label, value, options, onChange, required, placeholder,
}: {
  label: string; value: string | number; options: SearchableOption[];
  onChange: (val: string | number) => void; required?: boolean; placeholder?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const anchorRef = React.useRef<HTMLDivElement>(null);

  const selected = options.find((o) => String(o.id) === String(value));
  const filtered = useMemo(() => {
    const lower = q.toLowerCase();
    return options.filter((o) =>
      !lower || o.label.toLowerCase().includes(lower) || (o.sub ?? '').toLowerCase().includes(lower)
    );
  }, [options, q]);

  return (
    <ClickAwayListener onClickAway={() => { setOpen(false); setQ(''); }}>
      <Box ref={anchorRef} sx={{ position: 'relative' }}>
        <TextField
          size="small" fullWidth label={label} required={required}
          placeholder={placeholder}
          value={open ? q : (selected?.label ?? '')}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          sx={{ cursor: 'pointer' }}
          slotProps={{ input: { endAdornment: <InputAdornment position="end"><Search sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
        />
        <Popper open={open && options.length > 0} anchorEl={anchorRef.current} placement="bottom-start" transition style={{ zIndex: 1400, width: anchorRef.current?.offsetWidth }}>
          {({ TransitionProps }) => (
            <Fade {...TransitionProps} timeout={150}>
              <Paper elevation={8} sx={{ border: `1px solid ${theme.palette.divider}`, mt: 0.5, borderRadius: 1.5, overflow: 'hidden' }}>
                <MenuList dense disablePadding sx={{ maxHeight: 220, overflowY: 'auto', py: 0.5 }}>
                  {filtered.length === 0 ? (
                    <MenuItem disabled><ListItemText primary="No matches" /></MenuItem>
                  ) : filtered.map((o) => (
                    <MenuItem key={o.id} selected={String(o.id) === String(value)}
                      onClick={() => { onChange(o.id); setOpen(false); setQ(''); }}
                      sx={{ px: 1.5, py: 0.75 }}>
                      <Box>
                        <Typography variant="body2" fontWeight={String(o.id) === String(value) ? 700 : 400}>{o.label}</Typography>
                        {o.sub && <Typography variant="caption" color="text.secondary">{o.sub}</Typography>}
                      </Box>
                    </MenuItem>
                  ))}
                </MenuList>
              </Paper>
            </Fade>
          )}
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}

const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  RECEIVED: 'info', QUARANTINE: 'warning', QA_REVIEW_PENDING: 'warning',
  APPROVED: 'success', AVAILABLE: 'success', IN_USE: 'info',
  EXPIRED: 'error', DISPOSAL_PENDING: 'warning', DISPOSED: 'default', REJECTED: 'error',
};

const LIFECYCLE_STATUSES = [
  'RECEIVED', 'QUARANTINE', 'QA_REVIEW_PENDING', 'APPROVED',
  'AVAILABLE', 'IN_USE', 'EXPIRED', 'DISPOSAL_PENDING', 'DISPOSED', 'REJECTED',
];

const HAZARD_CLASSES = ['Flammable', 'Corrosive', 'Oxidizer', 'Toxic', 'Irritant', 'Carcinogen', 'Explosive', 'Environmental Hazard', 'Non-Hazardous'];
const GHS_CLASSES = ['GHS01 Explosive', 'GHS02 Flammable', 'GHS03 Oxidizer', 'GHS04 Compressed Gas', 'GHS05 Corrosive', 'GHS06 Toxic', 'GHS07 Irritant', 'GHS08 Health Hazard', 'GHS09 Environmental Hazard'];

const EMPTY_MASTER = {
  name: '', casNo: '', molecularFormula: '', molecularWeight: '',
  defaultCategoryId: '' as string | number, defaultGradeId: '' as string | number,
  storageConditions: '', hazardClass: '', ghsClassification: '',
  unNumber: '', defaultUnit: 'mL', density: '', purity: '', shelfLifeDays: '', retestFrequencyDays: '',
  requiresCoa: true, requiresSds: true, controlledSubstance: false, lightSensitive: false, temperatureSensitive: false,
};

const EMPTY_REG = {
  masterChemicalId: '', vendorLotNumber: '', manufacturerLotNumber: '', vendor: '',
  receiptDate: '', expiryDate: '', retestDate: '', receivedQuantity: '',
  uomId: '', containerCount: '1', storageLocationId: '',
  coaReceived: false, sdsReceived: false, notes: '',
};

const EMPTY_DISPOSAL = { disposalReason: '', disposalMethod: '', disposalVendor: '', notes: '' };

// ── Reusable sub-components ──────────────────────────────────────────────────
function StatusChip({ status }: { status?: string }) {
  if (!status) return <Chip label="—" size="small" />;
  return <Chip label={status.replace(/_/g, ' ')} size="small" color={STATUS_COLOR[status] ?? 'default'} />;
}

function ExpiryCell({ date }: { date?: string }) {
  if (!date) return <Typography variant="body2" color="text.secondary">—</Typography>;
  const d = new Date(date);
  const daysLeft = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const expired = daysLeft < 0;
  const expiring = daysLeft >= 0 && daysLeft <= 30;
  return (
    <Stack spacing={0}>
      <Typography variant="body2" sx={{ color: expired ? 'error.main' : expiring ? 'warning.main' : 'text.primary', fontWeight: expired || expiring ? 700 : 400 }}>
        {d.toLocaleDateString()}
      </Typography>
      {expired && <Typography variant="caption" color="error.main">Expired</Typography>}
      {expiring && <Typography variant="caption" color="warning.main">{daysLeft}d left</Typography>}
    </Stack>
  );
}

function KpiCard({ label, value, color, sub }: { label: string; value: number; color: string; sub?: string }) {
  const theme = useTheme();
  return (
    <Card sx={{ p: 2, flex: 1, minWidth: 110, borderTop: `3px solid ${color}` }}>
      <Typography variant="h4" fontWeight={800} sx={{ color, lineHeight: 1 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block', fontWeight: 600 }}>{label}</Typography>
      {sub && <Typography variant="caption" color="text.disabled">{sub}</Typography>}
    </Card>
  );
}

// ── 1. Dashboard Tab ─────────────────────────────────────────────────────────
function DashboardTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();

  const { data: stockData } = useQuery({ queryKey: ['chem-stock', currentBranchId], queryFn: () => chemicalsApi.getStock(currentBranchId), retry: false });
  const { data: qaData } = useQuery({ queryKey: ['chem-qa', currentBranchId], queryFn: () => chemicalsApi.getRegistrations(currentBranchId, 'QA_REVIEW_PENDING'), retry: false });
  const { data: disposalsData } = useQuery({ queryKey: ['chem-disposals', currentBranchId], queryFn: () => chemicalsApi.getDisposals(currentBranchId), retry: false });
  const { data: expiry30 } = useQuery({ queryKey: ['chem-expiry-30', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 30), retry: false });
  const { data: mastersData } = useQuery({ queryKey: ['chem-masters', currentBranchId], queryFn: () => chemicalsApi.getMasters(currentBranchId), retry: false });

  const stock = unwrap(stockData);
  const masters = unwrap(mastersData);
  const qa = unwrap(qaData);
  const disposals = unwrap(disposalsData);
  const expiring = unwrap(expiry30);

  const byStatus = (s: string) => stock.filter((r: any) => r.status === s).length;

  const kpis = [
    { label: 'Chemical Masters', value: masters.length, color: theme.palette.primary.main },
    { label: 'Total Lots', value: stock.length, color: theme.palette.info.main },
    { label: 'Received', value: byStatus('RECEIVED'), color: theme.palette.info.dark },
    { label: 'Quarantine', value: byStatus('QUARANTINE'), color: theme.palette.warning.dark },
    { label: 'QA Pending', value: qa.length, color: theme.palette.warning.main },
    { label: 'Available', value: byStatus('AVAILABLE'), color: theme.palette.success.main },
    { label: 'In Use', value: byStatus('IN_USE'), color: theme.palette.success.dark },
    { label: 'Expiring ≤30d', value: expiring.length, color: '#F59E0B' },
    { label: 'Expired', value: byStatus('EXPIRED'), color: theme.palette.error.main },
    { label: 'Disposal Queue', value: disposals.filter((d: any) => d.status === 'PENDING').length, color: theme.palette.error.dark },
  ];

  const recentReceipts = [...stock]
    .sort((a, b) => new Date(b.receiptDate ?? 0).getTime() - new Date(a.receiptDate ?? 0).getTime())
    .slice(0, 8);

  const criticalItems = [
    ...stock.filter((r: any) => r.status === 'EXPIRED'),
    ...stock.filter((r: any) => r.status === 'QA_REVIEW_PENDING'),
    ...stock.filter((r: any) => r.status === 'DISPOSAL_PENDING'),
  ].slice(0, 8);

  return (
    <Box sx={{ p: 2.5 }}>
      {/* KPI strip */}
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 3 }}>
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        {/* Recent receipts */}
        <Card sx={{ overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <LocalShipping sx={{ color: 'primary.main', fontSize: 18 }} />
            <Typography variant="subtitle2" fontWeight={700}>Recent Receipts</Typography>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableBody>
                {recentReceipts.length === 0 ? (
                  <TableRow><TableCell colSpan={3} align="center" sx={{ py: 4, color: 'text.secondary' }}>No receipts yet</TableCell></TableRow>
                ) : recentReceipts.map((r: any) => (
                  <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/chemicals/${r.id}`)}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{r.vendorLotNumber ?? '—'}</Typography>
                    </TableCell>
                    <TableCell><StatusChip status={r.status} /></TableCell>
                    <TableCell align="right"><Typography variant="caption" color="text.secondary">{r.receiptDate ? new Date(r.receiptDate).toLocaleDateString() : '—'}</Typography></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* Action required */}
        <Card sx={{ overflow: 'hidden' }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Warning sx={{ color: 'warning.main', fontSize: 18 }} />
            <Typography variant="subtitle2" fontWeight={700}>Action Required</Typography>
            {criticalItems.length > 0 && <Chip label={criticalItems.length} size="small" color="error" />}
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableBody>
                {criticalItems.length === 0 ? (
                  <TableRow><TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                    <CheckCircle sx={{ color: 'success.main', mb: 0.5, display: 'block', mx: 'auto' }} />
                    <Typography color="text.secondary" variant="body2">All clear</Typography>
                  </TableCell></TableRow>
                ) : criticalItems.map((r: any) => (
                  <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/chemicals/${r.id}`)}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                      <Typography variant="caption" color="text.secondary">{r.vendorLotNumber ?? '—'}</Typography>
                    </TableCell>
                    <TableCell><StatusChip status={r.status} /></TableCell>
                    <TableCell align="right"><ExpiryCell date={r.expiryDate} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    </Box>
  );
}

// ── 2. Chemical Master Tab ───────────────────────────────────────────────────
function MasterTab() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_MASTER);
  const f = (k: keyof typeof EMPTY_MASTER) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const { data, isLoading, refetch } = useQuery({ queryKey: ['chem-masters', currentBranchId], queryFn: () => chemicalsApi.getMasters(currentBranchId), retry: false });
  const { data: catData } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => { const r = await categoriesApi.list(); return Array.isArray(r) ? r : ((r as any)?.content ?? (r as any)?.data ?? []); },
    retry: false,
  });
  const { data: gradeData } = useQuery({
    queryKey: ['grades'],
    queryFn: async () => { const r = await gradesApi.list(); return Array.isArray(r) ? r : ((r as any)?.content ?? (r as any)?.data ?? []); },
    retry: false,
  });
  const { data: storageCondData } = useQuery({
    queryKey: ['storage-conditions'],
    queryFn: async () => { const r = await storageConditionsApi.listActive(); return Array.isArray(r) ? r : ((r as any)?.content ?? (r as any)?.data ?? []); },
    retry: false,
  });

  const masters = unwrap(data);
  const activeCats: any[] = ((catData as any[]) ?? []).filter((c: any) => c.active !== false);
  const activeGrades: any[] = ((gradeData as any[]) ?? []).filter((g: any) => g.active !== false);
  const storageCondOptions: string[] = ((storageCondData as any[]) ?? []).filter((s: any) => s.active !== false).map((s: any) => s.value ?? s.name ?? String(s));

  const createMutation = useMutation({
    mutationFn: () => chemicalsApi.createMaster({
      name: form.name,
      casNo: form.casNo || null,
      molecularFormula: form.molecularFormula || null,
      molecularWeight: form.molecularWeight ? Number(form.molecularWeight) : null,
      defaultCategoryId: form.defaultCategoryId ? Number(form.defaultCategoryId) : null,
      defaultGradeId: form.defaultGradeId ? Number(form.defaultGradeId) : null,
      storageConditions: form.storageConditions || null,
      hazardClass: form.hazardClass || null,
      ghsClassification: form.ghsClassification || null,
      unNumber: form.unNumber || null,
      defaultUnit: form.defaultUnit || 'mL',
      density: form.density ? Number(form.density) : null,
      purity: form.purity || null,
      shelfLifeDays: form.shelfLifeDays ? Number(form.shelfLifeDays) : null,
      retestFrequencyDays: form.retestFrequencyDays ? Number(form.retestFrequencyDays) : null,
      requiresCoa: form.requiresCoa, requiresSds: form.requiresSds,
      controlledSubstance: form.controlledSubstance, lightSensitive: form.lightSensitive,
      temperatureSensitive: form.temperatureSensitive,
    }),
    onSuccess: () => { setOpen(false); setForm(EMPTY_MASTER); queryClient.invalidateQueries({ queryKey: ['chem-masters', currentBranchId] }); },
  });

  const filtered = masters.filter((m: any) => {
    const q = search.toLowerCase();
    return !q || chemName(m).toLowerCase().includes(q) || (m.casNumber ?? m.casNo ?? '').toLowerCase().includes(q);
  });

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <TextField placeholder="Search name or CAS…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }} sx={{ width: 280 }} />
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
          <Button variant="contained" size="small" startIcon={<Add />} onClick={() => setOpen(true)}>New Chemical</Button>
        </Stack>
      </Stack>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Chemical Name', 'CAS Number', 'Category', 'Grade', 'Hazard', 'Storage Condition', 'Shelf Life', 'Docs Required', 'Flags'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                  <Science sx={{ fontSize: 36, mb: 1, display: 'block', mx: 'auto', opacity: 0.3 }} />
                  No chemical masters found. Create one to get started.
                </TableCell></TableRow>
              ) : filtered.map((m: any) => (
                <TableRow key={m.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{chemName(m)}</Typography>
                    {m.molecularFormula && <Typography variant="caption" color="text.secondary">{m.molecularFormula}</Typography>}
                  </TableCell>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{m.casNumber ?? m.casNo ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{catName(m)}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{gradeName(m)}</Typography></TableCell>
                  <TableCell>
                    {m.hazardClass ? <Chip label={m.hazardClass} size="small" color="warning" sx={{ fontSize: 10, height: 20 }} /> : <Typography variant="body2" color="text.secondary">—</Typography>}
                  </TableCell>
                  <TableCell><Typography variant="body2">{m.storageCondition ?? m.storageConditions ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{m.shelfLifeDays ? `${m.shelfLifeDays}d` : '—'}</Typography></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      {m.requiresCoa && <Chip label="COA" size="small" color="info" sx={{ height: 18, fontSize: 10 }} />}
                      {m.requiresSds && <Chip label="SDS" size="small" color="info" sx={{ height: 18, fontSize: 10 }} />}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" sx={{ maxWidth: 120 }}>
                      {m.controlledSubstance && <Chip label="Controlled" size="small" color="error" sx={{ height: 18, fontSize: 10 }} />}
                      {m.lightSensitive && <Chip label="Light" size="small" color="warning" sx={{ height: 18, fontSize: 10 }} />}
                      {m.temperatureSensitive && <Chip label="Temp" size="small" color="warning" sx={{ height: 18, fontSize: 10 }} />}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Create Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>New Chemical Master</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={2}>
              <TextField label="Chemical Name" fullWidth required size="small" value={form.name} onChange={f('name')} />
              <TextField label="CAS No" size="small" sx={{ width: 180 }} value={form.casNo} onChange={f('casNo')} placeholder="e.g. 67-56-1" />
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField label="Molecular Formula" fullWidth size="small" value={form.molecularFormula} onChange={f('molecularFormula')} placeholder="e.g. CH₃OH" />
              <TextField label="Molecular Weight (g/mol)" size="small" sx={{ width: 200 }} value={form.molecularWeight} onChange={f('molecularWeight')} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <SearchableSelect
                label="Default Category"
                value={form.defaultCategoryId}
                options={activeCats.map((c: any) => ({ id: c.id, label: c.name }))}
                onChange={(v) => setForm((p) => ({ ...p, defaultCategoryId: v }))}
              />
              <SearchableSelect
                label="Default Grade"
                value={form.defaultGradeId}
                options={activeGrades.map((g: any) => ({ id: g.id, label: g.name }))}
                onChange={(v) => setForm((p) => ({ ...p, defaultGradeId: v }))}
              />
            </Stack>
            <Stack direction="row" spacing={2}>
              <FormControl size="small" fullWidth>
                <InputLabel>Storage Conditions</InputLabel>
                <Select
                  value={form.storageConditions} label="Storage Conditions" MenuProps={MENU_PROPS}
                  onChange={(e) => setForm((p) => ({ ...p, storageConditions: e.target.value }))}
                >
                  <MenuItem value=""><em>None</em></MenuItem>
                  {storageCondOptions.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>Hazard Class</InputLabel>
                <Select value={form.hazardClass} label="Hazard Class" MenuProps={MENU_PROPS} onChange={(e) => setForm((p) => ({ ...p, hazardClass: e.target.value }))}>
                  <MenuItem value=""><em>None</em></MenuItem>
                  {HAZARD_CLASSES.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>
            <Stack direction="row" spacing={2}>
              <FormControl size="small" fullWidth>
                <InputLabel>GHS Classification</InputLabel>
                <Select value={form.ghsClassification} label="GHS Classification" MenuProps={MENU_PROPS} onChange={(e) => setForm((p) => ({ ...p, ghsClassification: e.target.value }))}>
                  <MenuItem value=""><em>None</em></MenuItem>
                  {GHS_CLASSES.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="UN Number" size="small" sx={{ width: 160 }} value={form.unNumber} onChange={f('unNumber')} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <FormControl size="small" sx={{ width: 130 }}>
                <InputLabel>Default Unit</InputLabel>
                <Select value={form.defaultUnit} label="Default Unit" MenuProps={MENU_PROPS} onChange={(e) => setForm((p) => ({ ...p, defaultUnit: e.target.value }))}>
                  {LAB_UNITS.map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Density (g/mL)" size="small" fullWidth value={form.density} onChange={f('density')} />
              <TextField label="Purity (%)" size="small" fullWidth value={form.purity} onChange={f('purity')} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField
                label="Shelf Life (days)" type="number" size="small" fullWidth
                value={form.shelfLifeDays} onChange={f('shelfLifeDays')}
                slotProps={{ htmlInput: { min: 0 } }}
                error={form.shelfLifeDays !== '' && Number(form.shelfLifeDays) < 0}
                helperText={form.shelfLifeDays !== '' && Number(form.shelfLifeDays) < 0 ? 'Must be ≥ 0' : ''}
              />
              <TextField
                label="Retest Frequency (days)" type="number" size="small" fullWidth
                value={form.retestFrequencyDays} onChange={f('retestFrequencyDays')}
                slotProps={{ htmlInput: { min: 0 } }}
                error={form.retestFrequencyDays !== '' && Number(form.retestFrequencyDays) < 0}
                helperText={form.retestFrequencyDays !== '' && Number(form.retestFrequencyDays) < 0 ? 'Must be ≥ 0' : ''}
              />
            </Stack>
            <Divider><Typography variant="caption" color="text.secondary">Compliance Flags</Typography></Divider>
            <Stack direction="row" spacing={1.5} flexWrap="wrap">
              {[
                { key: 'requiresCoa', label: 'Requires COA' }, { key: 'requiresSds', label: 'Requires SDS' },
                { key: 'controlledSubstance', label: 'Controlled Substance' },
                { key: 'lightSensitive', label: 'Light Sensitive' }, { key: 'temperatureSensitive', label: 'Temp Sensitive' },
              ].map(({ key, label }) => (
                <Button key={key} size="small" variant={form[key as keyof typeof form] ? 'contained' : 'outlined'}
                  color={form[key as keyof typeof form] ? 'primary' : 'inherit'}
                  onClick={() => setForm((p) => ({ ...p, [key]: !p[key as keyof typeof p] }))}>
                  {label}
                </Button>
              ))}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained"
            disabled={
              !form.name.trim() || createMutation.isPending ||
              (form.shelfLifeDays !== '' && Number(form.shelfLifeDays) < 0) ||
              (form.retestFrequencyDays !== '' && Number(form.retestFrequencyDays) < 0)
            }
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={() => createMutation.mutate()}>
            Create Master
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── Document upload component for step 2 of registration ────────────────────
const DOC_SLOTS = [
  { key: 'COA', label: 'Certificate of Analysis (COA)', required: true },
  { key: 'SDS', label: 'Safety Data Sheet (SDS)', required: true },
  { key: 'VENDOR_INVOICE', label: 'Vendor Invoice', required: false },
  { key: 'DELIVERY_RECEIPT', label: 'Delivery Receipt', required: false },
  { key: 'PACKING_LIST', label: 'Packing List', required: false },
  { key: 'OTHER', label: 'Other Document', required: false },
];

type DocMode = 'upload' | 'link' | 'skip';
interface DocSlotState {
  mode: DocMode;
  file: File | null;
  link: string;
  status: 'idle' | 'uploading' | 'done' | 'error';
  error?: string;
}

function RegistrationDocUpload({ registrationId, onDone }: { registrationId: number; onDone: () => void }) {
  const theme = useTheme();
  const [slots, setSlots] = useState<Record<string, DocSlotState>>(() =>
    Object.fromEntries(DOC_SLOTS.map((s) => [s.key, { mode: 'upload', file: null, link: '', status: 'idle' }]))
  );
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [anyUploading, setAnyUploading] = useState(false);

  const setMode = (key: string, mode: DocMode) =>
    setSlots((prev) => ({ ...prev, [key]: { ...prev[key], mode, status: 'idle', file: null, link: '', error: undefined } }));

  const pickFile = (key: string, file: File) =>
    setSlots((prev) => ({ ...prev, [key]: { ...prev[key], file, status: 'idle', error: undefined } }));

  const setLink = (key: string, link: string) =>
    setSlots((prev) => ({ ...prev, [key]: { ...prev[key], link, status: 'idle' } }));

  const submitSlot = async (key: string) => {
    const slot = slots[key];
    if (slot.mode === 'skip') { setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'done' } })); return; }
    if (slot.mode === 'link') {
      if (!slot.link.trim()) return;
      setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'uploading' } }));
      try {
        const fd = new FormData();
        fd.append('documentType', key);
        fd.append('fileUrl', slot.link.trim());
        fd.append('fileName', key.toLowerCase().replace('_', '-') + '-link');
        await chemicalsApi.uploadDocument(registrationId, fd);
        setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'done' } }));
      } catch (err: any) {
        setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'error', error: err?.response?.data?.message ?? err?.message ?? 'Failed' } }));
      }
      return;
    }
    // upload mode
    if (!slot.file) return;
    setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'uploading', error: undefined } }));
    try {
      const fd = new FormData();
      fd.append('file', slot.file);
      fd.append('documentType', key);
      fd.append('fileName', slot.file.name);
      await chemicalsApi.uploadDocument(registrationId, fd);
      setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'done' } }));
    } catch (err: any) {
      setSlots((prev) => ({ ...prev, [key]: { ...prev[key], status: 'error', error: err?.response?.data?.message ?? err?.message ?? 'Upload failed' } }));
    }
  };

  const submitAll = async () => {
    const pending = DOC_SLOTS.filter((s) => {
      const sl = slots[s.key];
      return sl.status === 'idle' && (sl.mode === 'skip' || (sl.mode === 'upload' && sl.file) || (sl.mode === 'link' && sl.link.trim()));
    });
    if (!pending.length) return;
    setAnyUploading(true);
    await Promise.all(pending.map((s) => submitSlot(s.key)));
    setAnyUploading(false);
  };

  const doneCount = DOC_SLOTS.filter((s) => slots[s.key].status === 'done').length;
  const readyCount = DOC_SLOTS.filter((s) => {
    const sl = slots[s.key];
    return sl.status === 'idle' && (sl.mode === 'skip' || (sl.mode === 'upload' && sl.file) || (sl.mode === 'link' && sl.link.trim()));
  }).length;
  const requiredMissing = DOC_SLOTS.filter((s) => s.required && slots[s.key].status !== 'done');

  const MODE_TABS: { value: DocMode; label: string; icon: React.ReactNode }[] = [
    { value: 'upload', label: 'Upload File', icon: <CloudUpload sx={{ fontSize: 14 }} /> },
    { value: 'link', label: 'Paste Link', icon: <Article sx={{ fontSize: 14 }} /> },
    { value: 'skip', label: 'Skip', icon: <Close sx={{ fontSize: 14 }} /> },
  ];

  return (
    <Box>
      <Alert severity="success" sx={{ mb: 2.5 }} icon={<CheckCircle />}>
        <Typography variant="body2" fontWeight={700}>Receipt registered — Registration #{registrationId}</Typography>
        <Typography variant="caption" color="text.secondary">
          For each document choose <strong>Upload File</strong>, <strong>Paste Link</strong>, or <strong>Skip</strong>. COA and SDS are required for QA approval.
        </Typography>
      </Alert>

      <Stack spacing={1.5}>
        {DOC_SLOTS.map((slot) => {
          const state = slots[slot.key];
          const isDone = state.status === 'done';
          const isErr = state.status === 'error';
          const isUploading = state.status === 'uploading';
          const canSubmit = !isDone && (state.mode === 'skip' || (state.mode === 'upload' && !!state.file) || (state.mode === 'link' && !!state.link.trim()));

          return (
            <Paper key={slot.key} variant="outlined" sx={{
              p: 2, borderRadius: 1.5,
              borderColor: isDone ? theme.palette.success.light : isErr ? theme.palette.error.light : theme.palette.divider,
              bgcolor: isDone ? alpha(theme.palette.success.main, 0.03) : 'background.paper',
              transition: 'border-color 0.2s',
            }}>
              <input
                ref={(el) => { fileInputRefs.current[slot.key] = el; }}
                type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
                style={{ display: 'none' }}
                onChange={(e) => { const file = e.target.files?.[0]; if (file) pickFile(slot.key, file); e.target.value = ''; }}
              />

              {/* Header row */}
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: isDone ? 0 : 1.5 }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ width: 34, height: 34, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    bgcolor: isDone ? alpha(theme.palette.success.main, 0.12) : isErr ? alpha(theme.palette.error.main, 0.08) : alpha(theme.palette.grey[500], 0.08) }}>
                    {isDone ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
                      : isErr ? <Warning sx={{ color: 'error.main', fontSize: 18 }} />
                      : <Article sx={{ color: 'text.secondary', fontSize: 18 }} />}
                  </Box>
                  <Box>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Typography variant="body2" fontWeight={700}>{slot.label}</Typography>
                      {slot.required && !isDone && <Chip label="Required" size="small" color="warning" sx={{ height: 16, fontSize: 10 }} />}
                      {isDone && state.mode !== 'skip' && <Chip label={state.mode === 'upload' ? 'Uploaded' : 'Link saved'} size="small" color="success" sx={{ height: 16, fontSize: 10 }} />}
                      {isDone && state.mode === 'skip' && <Chip label="Skipped" size="small" color="default" sx={{ height: 16, fontSize: 10 }} />}
                    </Stack>
                    {isErr && <Typography variant="caption" color="error.main">{state.error}</Typography>}
                  </Box>
                </Stack>
                {isDone && (
                  <Button size="small" variant="text" color="inherit" sx={{ color: 'text.secondary', fontSize: 11 }}
                    onClick={() => setSlots((prev) => ({ ...prev, [slot.key]: { mode: 'upload', file: null, link: '', status: 'idle' } }))}>
                    Change
                  </Button>
                )}
              </Stack>

              {!isDone && (
                <>
                  {/* Mode selector */}
                  <Stack direction="row" spacing={0} sx={{ mb: 1.5, border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5, overflow: 'hidden', display: 'inline-flex' }}>
                    {MODE_TABS.map(({ value, label, icon }) => (
                      <Box key={value} onClick={() => !isUploading && setMode(slot.key, value)}
                        sx={{
                          px: 1.5, py: 0.75, display: 'flex', alignItems: 'center', gap: 0.75, cursor: isUploading ? 'not-allowed' : 'pointer',
                          bgcolor: state.mode === value ? (value === 'skip' ? alpha(theme.palette.grey[500], 0.12) : alpha(theme.palette.primary.main, 0.1)) : 'transparent',
                          color: state.mode === value ? (value === 'skip' ? 'text.secondary' : 'primary.main') : 'text.secondary',
                          fontWeight: state.mode === value ? 700 : 400,
                          fontSize: 12, transition: 'all 0.15s',
                          borderRight: value !== 'skip' ? `1px solid ${theme.palette.divider}` : 'none',
                          '&:hover': isUploading ? {} : { bgcolor: state.mode === value ? undefined : alpha(theme.palette.grey[500], 0.06) },
                        }}>
                        {icon}
                        <Typography variant="caption" fontWeight="inherit" color="inherit">{label}</Typography>
                      </Box>
                    ))}
                  </Stack>

                  {/* Mode content */}
                  {state.mode === 'upload' && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button size="small" variant="outlined" startIcon={<FolderOpen sx={{ fontSize: 13 }} />}
                        onClick={() => fileInputRefs.current[slot.key]?.click()} disabled={isUploading} sx={{ flexShrink: 0 }}>
                        {state.file ? 'Change File' : 'Select File'}
                      </Button>
                      {state.file && (
                        <>
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1, minWidth: 0 }}>
                            {state.file.name} &nbsp;·&nbsp; {(state.file.size / 1024).toFixed(0)} KB
                          </Typography>
                          <Button size="small" variant="contained" color={isErr ? 'error' : 'primary'}
                            startIcon={isUploading ? <CircularProgress size={12} color="inherit" /> : <CloudUpload sx={{ fontSize: 13 }} />}
                            onClick={() => submitSlot(slot.key)} disabled={isUploading || anyUploading}>
                            {isUploading ? 'Uploading…' : isErr ? 'Retry' : 'Upload'}
                          </Button>
                        </>
                      )}
                    </Stack>
                  )}

                  {state.mode === 'link' && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <TextField
                        size="small" fullWidth placeholder="https://drive.google.com/… or SharePoint link…"
                        value={state.link} onChange={(e) => setLink(slot.key, e.target.value)}
                        disabled={isUploading}
                        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Article sx={{ fontSize: 15, color: 'text.disabled' }} /></InputAdornment> } }}
                      />
                      {state.link.trim() && (
                        <Button size="small" variant="contained"
                          startIcon={isUploading ? <CircularProgress size={12} color="inherit" /> : <CheckCircle sx={{ fontSize: 13 }} />}
                          onClick={() => submitSlot(slot.key)} disabled={isUploading || anyUploading} sx={{ flexShrink: 0 }}>
                          {isUploading ? 'Saving…' : isErr ? 'Retry' : 'Save Link'}
                        </Button>
                      )}
                    </Stack>
                  )}

                  {state.mode === 'skip' && (
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 1.5, py: 1, bgcolor: alpha(theme.palette.grey[500], 0.05), borderRadius: 1 }}>
                      <Warning sx={{ color: 'warning.main', fontSize: 18 }} />
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {slot.required
                            ? 'This is a required document. QA reviewer will not be able to verify it — approval may be blocked.'
                            : 'This document will be marked as not provided. You can add it later from the registration detail.'}
                        </Typography>
                      </Box>
                      <Button size="small" variant="outlined" color="warning" sx={{ flexShrink: 0 }}
                        onClick={() => submitSlot(slot.key)} disabled={isUploading || anyUploading}>
                        Confirm Skip
                      </Button>
                    </Stack>
                  )}
                </>
              )}
            </Paper>
          );
        })}
      </Stack>

      {readyCount > 0 && (
        <Button fullWidth variant="contained" sx={{ mt: 2 }}
          startIcon={anyUploading ? <CircularProgress size={16} color="inherit" /> : <CloudUpload />}
          onClick={submitAll} disabled={anyUploading}>
          {anyUploading ? 'Processing…' : `Submit All (${readyCount} pending)`}
        </Button>
      )}

      <Box sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
          <Box sx={{ flex: 1 }}>
            {requiredMissing.length > 0 && doneCount > 0 && (
              <Alert severity="warning" sx={{ py: 0.5 }}>
                <Typography variant="caption" fontWeight={600}>{requiredMissing.map((s) => s.label).join(' and ')} still pending.</Typography>
                <Typography variant="caption" color="text.secondary" display="block">QA reviewer will be unable to verify without these documents.</Typography>
              </Alert>
            )}
          </Box>
          <Button variant="contained" color={doneCount > 0 ? 'success' : 'inherit'}
            startIcon={doneCount > 0 ? <CheckCircle /> : undefined} onClick={onDone} sx={{ flexShrink: 0 }}>
            {doneCount > 0 ? `Done (${doneCount} saved)` : 'Skip All & Close'}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}

// ── 3. Receipt / Registration Tab ────────────────────────────────────────────
function ReceiptTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('RECEIVED');
  const [open, setOpen] = useState(false);
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [newRegId, setNewRegId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_REG);
  const f = (k: keyof typeof EMPTY_REG) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const { data: stockData, isLoading, refetch } = useQuery({
    queryKey: ['chem-stock', currentBranchId, statusFilter],
    queryFn: () => statusFilter ? chemicalsApi.getRegistrations(currentBranchId, statusFilter) : chemicalsApi.getStock(currentBranchId),
    retry: false,
  });
  const { data: mastersData } = useQuery({ queryKey: ['chem-masters', currentBranchId], queryFn: () => chemicalsApi.getMasters(currentBranchId), retry: false });
  const { data: suppliersData } = useQuery({ queryKey: ['suppliers-active'], queryFn: () => suppliersApi.listActive(), retry: false });
  const { data: uomsData } = useQuery({ queryKey: ['uoms'], queryFn: () => uomsApi.list(), retry: false });
  const rows = unwrap(stockData);
  const masters = unwrap(mastersData);
  const uoms: { id: number; code: string; name: string }[] = unwrap(uomsData);
  const supplierOptions: SearchableOption[] = unwrap(suppliersData).map((s: any) => ({
    id: s.name ?? s.id,
    label: s.name ?? `Supplier #${s.id}`,
    sub: s.email ?? s.contactEmail ?? undefined,
  }));

  const registerMutation = useMutation({
    mutationFn: () => chemicalsApi.register({
      masterChemicalId: Number(form.masterChemicalId),
      vendorLotNumber: form.vendorLotNumber,
      manufacturerLotNumber: form.manufacturerLotNumber || undefined,
      supplierId: form.vendor ? Number(form.vendor) || undefined : undefined,
      vendor: form.vendor || undefined,
      containerCount: Number(form.containerCount),
      receivedQuantity: Number(form.receivedQuantity),
      uomId: Number(form.uomId),
      receiptDate: form.receiptDate || undefined,
      expiryDate: form.expiryDate || undefined,
      retestDate: form.retestDate || undefined,
      storageLocationId: form.storageLocationId ? Number(form.storageLocationId) : undefined,
      coaReceived: form.coaReceived,
      sdsReceived: form.sdsReceived,
      notes: form.notes || undefined,
    }, currentBranchId),
    onSuccess: (res: any) => {
      const id: number = res?.data?.id ?? res?.id;
      queryClient.invalidateQueries({ queryKey: ['chem-stock', currentBranchId] });
      if (id) { setNewRegId(id); setRegStep(2); }
      else { setOpen(false); setForm(EMPTY_REG); setRegStep(1); setNewRegId(null); }
    },
  });

  const submitReviewMutation = useMutation({
    mutationFn: (id: number) => chemicalsApi.submitReview(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chem-stock', currentBranchId] }),
  });

  const filtered = rows.filter((r: any) => {
    const q = search.toLowerCase();
    return !q || (r.chemicalName ?? r.masterChemical?.name ?? '').toLowerCase().includes(q) || (r.vendorLotNumber ?? '').toLowerCase().includes(q);
  });

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ gap: 1 }}>
          <TextField placeholder="Search name or lot…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }} sx={{ width: 250 }} />
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Status Filter</InputLabel>
            <Select value={statusFilter} label="Status Filter" MenuProps={MENU_PROPS} onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              {LIFECYCLE_STATUSES.map((s) => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
            </Select>
          </FormControl>
        </Stack>
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
          <Button variant="contained" size="small" startIcon={<Add />} onClick={() => setOpen(true)}>Register Receipt</Button>
        </Stack>
      </Stack>

      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Chemical', 'Vendor Lot', 'Qty / Unit', 'Vendor', 'Receipt Date', 'Expiry', 'COA', 'SDS', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={10} align="center" sx={{ py: 5, color: 'text.secondary' }}>No registrations found.</TableCell></TableRow>
              ) : filtered.map((r: any) => (
                <TableRow key={r.id} hover>
                  <TableCell onClick={() => navigate(`/chemicals/${r.id}`)} sx={{ cursor: 'pointer' }}>
                    <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{r.masterChemical?.defaultGrade?.name ?? ''}</Typography>
                  </TableCell>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.vendorLotNumber ?? '—'}</Typography></TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {r.receivedQuantity ?? r.quantityReceived ?? r.currentQuantity ?? '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {r.uom?.code ?? r.uomCode ?? r.uomName ?? r.receivedUnit ?? r.unit ?? ''}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography variant="body2">
                      {r.vendor ?? r.supplierName ?? r.supplier?.name ?? '—'}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {(r.receiptDate ?? r.receivedDate)
                        ? new Date(r.receiptDate ?? r.receivedDate).toLocaleDateString()
                        : '—'}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <ExpiryCell date={r.expiryDate} />
                  </TableCell>

                  <TableCell>
                    {r.coaReceived
                      ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
                      : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}
                  </TableCell>

                  <TableCell>
                    {r.sdsReceived
                      ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
                      : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}
                  </TableCell>

                  <TableCell>
                    <StatusChip status={r.status} />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="View Detail"><IconButton size="small" onClick={() => navigate(`/chemicals/${r.id}`)}><Visibility sx={{ fontSize: 16 }} /></IconButton></Tooltip>
                      {(r.status === 'RECEIVED' || r.status === 'QUARANTINE') && (
                        <Tooltip title="Submit for QA Review">
                          <IconButton size="small" color="primary" onClick={() => submitReviewMutation.mutate(r.id)} disabled={submitReviewMutation.isPending}>
                            <Send sx={{ fontSize: 16 }} />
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
      )}

      {/* Register Receipt Dialog */}
      <Dialog open={open} onClose={() => { if (regStep === 1 || !registerMutation.isPending) { setOpen(false); setForm(EMPTY_REG); setRegStep(1); setNewRegId(null); } }} maxWidth="md" fullWidth>
        <DialogTitle sx={{ pb: 0 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography fontWeight={700}>{regStep === 1 ? 'Register Chemical Receipt (GRN)' : 'Upload Supporting Documents'}</Typography>
            <Stack direction="row" spacing={0.5}>
              {([1, 2] as const).map((s) => (
                <Box key={s} sx={{ width: s === regStep ? 24 : 8, height: 8, borderRadius: 4, bgcolor: s === regStep ? 'primary.main' : s < regStep ? 'success.main' : 'grey.300', transition: 'all 0.3s' }} />
              ))}
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {regStep === 1 ? 'Step 1 of 2 — Fill receipt details' : `Step 2 of 2 — Upload COA, SDS, and other documents for registration #${newRegId}`}
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {regStep === 1 ? (
          <Stack spacing={2.5}>
            <Alert severity="info">Chemical will enter QUARANTINE and require QA release before use.</Alert>

            <SearchableSelect
              label="Chemical Master" required
              value={form.masterChemicalId}
              placeholder="Type to search chemical…"
              options={masters.map((m: any) => ({
                id: m.id,
                label: chemName(m),
                sub: [m.casNo, gradeName(m) !== '—' ? gradeName(m) : null].filter(Boolean).join(' · '),
              }))}
              onChange={(v) => setForm((p) => ({ ...p, masterChemicalId: String(v) }))}
            />

            <Stack direction="row" spacing={2}>
              <TextField label="Vendor Lot Number" fullWidth size="small" required value={form.vendorLotNumber} onChange={f('vendorLotNumber')} />
              <TextField label="Manufacturer Lot Number" fullWidth size="small" value={form.manufacturerLotNumber} onChange={f('manufacturerLotNumber')} />
            </Stack>

            <Stack direction="row" spacing={2}>
              <SearchableSelect
                label="Vendor / Supplier"
                value={form.vendor}
                placeholder="Search or type supplier…"
                options={supplierOptions}
                onChange={(v) => setForm((p) => ({ ...p, vendor: String(v) }))}
              />
              <TextField
                label="Container Count" type="number" size="small" sx={{ width: 160 }}
                value={form.containerCount}
                onChange={(e) => setForm((p) => ({ ...p, containerCount: String(Math.max(1, Number(e.target.value))) }))}
                slotProps={{ htmlInput: { min: 1 } }}
              />
            </Stack>

            <Stack direction="row" spacing={2}>
              <TextField label="Total Received Quantity" type="number" fullWidth size="small" required value={form.receivedQuantity} onChange={f('receivedQuantity')} slotProps={{ htmlInput: { min: 0 } }}
                helperText={form.receivedQuantity && Number(form.containerCount) > 1 ? `${(Number(form.receivedQuantity) / Number(form.containerCount)).toFixed(2).replace(/\.?0+$/, '')} per container` : ''} />
              <FormControl size="small" sx={{ minWidth: 180 }} required>
                <InputLabel>Unit (UOM)</InputLabel>
                <Select
                  value={form.uomId} label="Unit (UOM)" MenuProps={MENU_PROPS}
                  onChange={(e) => setForm((p) => ({ ...p, uomId: String(e.target.value) }))}
                >
                  <MenuItem value=""><em>Select unit…</em></MenuItem>
                  {uoms.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2" fontWeight={700}>{u.code}</Typography>
                        <Typography variant="caption" color="text.secondary">— {u.name}</Typography>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <Stack direction="row" spacing={2}>
              <TextField
                label="Receipt Date" type="date" fullWidth size="small"
                slotProps={{ inputLabel: { shrink: true } }}
                value={form.receiptDate} onChange={f('receiptDate')}
              />
              <TextField
                label="Expiry Date" type="date" fullWidth size="small"
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.receiptDate || undefined } }}
                value={form.expiryDate} onChange={f('expiryDate')}
                error={!!(form.receiptDate && form.expiryDate && form.expiryDate < form.receiptDate)}
                helperText={form.receiptDate && form.expiryDate && form.expiryDate < form.receiptDate ? 'Must be after Receipt Date' : ''}
              />
              <TextField
                label="Retest Date" type="date" fullWidth size="small"
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.receiptDate || undefined, max: form.expiryDate || undefined } }}
                value={form.retestDate} onChange={f('retestDate')}
                error={!!(form.retestDate && ((form.receiptDate && form.retestDate < form.receiptDate) || (form.expiryDate && form.retestDate > form.expiryDate)))}
                helperText={
                  form.retestDate && form.receiptDate && form.retestDate < form.receiptDate ? 'Must be after Receipt Date'
                  : form.retestDate && form.expiryDate && form.retestDate > form.expiryDate ? 'Must be before Expiry Date'
                  : ''
                }
              />
            </Stack>

            <Stack direction="row" spacing={2}>
              <Button size="small" variant={form.coaReceived ? 'contained' : 'outlined'} color={form.coaReceived ? 'success' : 'inherit'}
                onClick={() => setForm((p) => ({ ...p, coaReceived: !p.coaReceived }))}>
                {form.coaReceived ? '✓ COA Received' : 'COA Received?'}
              </Button>
              <Button size="small" variant={form.sdsReceived ? 'contained' : 'outlined'} color={form.sdsReceived ? 'success' : 'inherit'}
                onClick={() => setForm((p) => ({ ...p, sdsReceived: !p.sdsReceived }))}>
                {form.sdsReceived ? '✓ SDS Received' : 'SDS Received?'}
              </Button>
            </Stack>

            {/* Document links */}
            <TextField label="Notes" fullWidth size="small" multiline minRows={2} value={form.notes} onChange={f('notes')} />
          </Stack>
          ) : (
          /* ── Step 2: Document Upload ── */
          <RegistrationDocUpload registrationId={newRegId!} onDone={() => { setOpen(false); setForm(EMPTY_REG); setRegStep(1); setNewRegId(null); }} />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          {regStep === 1 ? (
            <>
              <Button onClick={() => { setOpen(false); setForm(EMPTY_REG); setRegStep(1); setNewRegId(null); }}>Cancel</Button>
              <Button variant="contained"
                disabled={
                  !form.masterChemicalId || !form.receivedQuantity || !form.uomId || registerMutation.isPending ||
                  !!(form.receiptDate && form.expiryDate && form.expiryDate < form.receiptDate) ||
                  !!(form.retestDate && form.receiptDate && form.retestDate < form.receiptDate) ||
                  !!(form.retestDate && form.expiryDate && form.retestDate > form.expiryDate)
                }
                startIcon={registerMutation.isPending ? <CircularProgress size={16} /> : <Add />}
                onClick={() => registerMutation.mutate()}>
                Register Receipt &amp; Continue
              </Button>
            </>
          ) : null}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── 4. QA Release Queue Tab ──────────────────────────────────────────────────
// function QAQueueTab() {
//   const theme = useTheme();
//   const navigate = useNavigate();
//   const { currentBranchId } = useUIStore();
//   const queryClient = useQueryClient();

//   // Which row IDs have been reviewed in this session
//   const [reviewedIds, setReviewedIds] = useState<Set<number>>(new Set());
//   // Which row IDs have had their documents explicitly verified
//   const [docsVerifiedIds, setDocsVerifiedIds] = useState<Set<number>>(new Set());
//   // Review drawer
//   const [reviewDrawer, setReviewDrawer] = useState<{ id: number; row: any } | null>(null);
//   // Approval / rejection dialog
//   const [approvalDialog, setApprovalDialog] = useState<{ id: number; row: any; action: 'approve' | 'reject' } | null>(null);
//   const [remarks, setRemarks] = useState('');

//   const { data, isLoading, refetch } = useQuery({
//     queryKey: ['chem-qa', currentBranchId],
//     queryFn: () => chemicalsApi.getRegistrations(currentBranchId, 'QA_REVIEW_PENDING'),
//     retry: false,
//   });
//   const queue = unwrap(data);

//   // Fetch full review data when drawer is open
//   const { data: reviewData, isLoading: reviewLoading } = useQuery({
//     queryKey: ['chem-reg-review', reviewDrawer?.id],
//     queryFn: () => chemicalsApi.getRegistrationReview(reviewDrawer!.id),
//     enabled: !!reviewDrawer,
//     retry: false,
//   });
//   const reviewPayload: any = (reviewData as any)?.data ?? reviewData ?? {};
//   const reviewReg: any = reviewPayload?.registration ?? reviewDrawer?.row ?? {};
//   const reviewContainers: any[] = reviewPayload?.containers ?? [];
//   const reviewDocuments: any[] = reviewPayload?.documents ?? [];
//   const reviewAudit: any = reviewPayload?.audit ?? {};

//   const invalidate = () => {
//     queryClient.invalidateQueries({ queryKey: ['chem-qa', currentBranchId] });
//     queryClient.invalidateQueries({ queryKey: ['chem-stock', currentBranchId] });
//   };

//   const approveMutation = useMutation({
//     mutationFn: ({ id, data }: { id: number; data: unknown }) => chemicalsApi.approveRegistration(id, data),
//     onSuccess: () => { invalidate(); setApprovalDialog(null); setRemarks(''); },
//   });
//   const rejectMutation = useMutation({
//     mutationFn: ({ id, data }: { id: number; data: unknown }) => chemicalsApi.rejectRegistration(id, data),
//     onSuccess: () => { invalidate(); setApprovalDialog(null); setRemarks(''); },
//   });

//   const getIssues = (r: any) => {
//     const issues: string[] = [];
//     if (!r.coaReceived) issues.push('COA not received');
//     if (!r.sdsReceived) issues.push('SDS not received');
//     if (!r.expiryDate) issues.push('Expiry date missing');
//     return issues;
//   };

//   const openReview = (id: number, row: any) => {
//     setReviewDrawer({ id, row });
//     setReviewedIds((prev) => new Set([...prev, id]));
//   };

//   const CONTAINER_STATUS_COLOR: Record<string, any> = {
//     QUARANTINE: 'warning', AVAILABLE: 'success', APPROVED: 'success',
//     REJECTED: 'error', DISPOSED: 'default',
//   };

//   return (
//     <Box>
//       <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
//         <Stack direction="row" spacing={1} alignItems="center">
//           <HourglassTop sx={{ color: 'warning.main', fontSize: 20 }} />
//           <Typography variant="subtitle2" fontWeight={700}>Pending QA Release</Typography>
//           <Chip label={queue.length} size="small" color={queue.length > 0 ? 'warning' : 'default'} />
//         </Stack>
//         <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
//       </Stack>

//       {/* ── Info banner ── */}
//       <Box sx={{ px: 2, pb: 1.5 }}>
//         <Alert severity="info" icon={<Gavel sx={{ fontSize: 18 }} />} sx={{ py: 0.75 }}>
//           <Typography variant="caption" fontWeight={700}>Evidence-based approval required.</Typography>
//           <Typography variant="caption" color="text.secondary" display="block">
//             Click <strong>Review</strong> to inspect receipt details, containers, and documents before Approve becomes available.
//           </Typography>
//         </Alert>
//       </Box>

//       {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
//         <TableContainer>
//           <Table size="small">
//             <TableHead>
//               <TableRow sx={{ bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
//                 {['Chemical', 'Lot Number', 'Vendor', 'Received Qty', 'Containers', 'Received Date', 'Expiry', 'COA', 'SDS', 'Documents', 'Review', 'Issues', 'Actions'].map((h) => (
//                   <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
//                 ))}
//               </TableRow>
//             </TableHead>
//             <TableBody>
//               {queue.length === 0 ? (
//                 <TableRow><TableCell colSpan={13} align="center" sx={{ py: 6 }}>
//                   <CheckCircle sx={{ color: 'success.main', fontSize: 36, mb: 1, display: 'block', mx: 'auto' }} />
//                   <Typography color="text.secondary">QA queue is clear.</Typography>
//                 </TableCell></TableRow>
//               ) : queue.map((r: any) => {
//                 const issues = getIssues(r);
//                 const isReviewed = reviewedIds.has(r.id);
//                 const isDocsVerified = docsVerifiedIds.has(r.id);
//                 const canApprove = isReviewed && isDocsVerified;
//                 return (
//                   <TableRow key={r.id} hover sx={{ borderLeft: isReviewed ? `3px solid ${theme.palette.success.main}` : `3px solid transparent` }}>
//                     <TableCell>
//                       <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer', color: 'primary.main' }} onClick={() => navigate(`/chemicals/${r.id}`)}>
//                         {r.chemicalName ?? r.masterChemical?.name ?? '—'}
//                       </Typography>
//                       <Typography variant="caption" color="text.secondary">{r.masterChemical?.defaultGrade?.name ?? ''}</Typography>
//                     </TableCell>
//                     <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.vendorLotNumber ?? '—'}</Typography></TableCell>
//                     <TableCell>
//                         <Typography variant="body2">
//                           {r.vendor ?? r.supplierName ?? r.supplier?.name ?? '—'}
//                         </Typography>
//                     </TableCell>
//                     <TableCell>
//                     {(() => {
//                         const qty = Number(r.receivedQuantity ?? 0);
//                         const cnt = Number(r.containerCount ?? 1);
//                         const uomCode = r.uom?.code ?? r.receivedUnit ?? r.unit ?? '';
//                         const perContainer = cnt > 1 ? (qty / cnt).toFixed(2).replace(/\.?0+$/, '') : null;
//                         return (
//                           <>
//                             <Typography variant="body2" fontWeight={700}>{qty > 0 ? qty : '—'} {uomCode}</Typography>
//                             {perContainer && <Typography variant="caption" color="text.secondary">{perContainer} {uomCode}/container</Typography>}
//                           </>
//                         );
//                       })()}
//                     </TableCell>
//                     <TableCell>
//                       <Typography variant="body2" fontWeight={600}>{r.containerCount ?? r.containers?.length ?? '—'}</Typography>
//                     </TableCell>
//                     <TableCell><Typography variant="body2" color="text.secondary">{r.receiptDate ? new Date(r.receiptDate).toLocaleDateString() : '—'}</Typography></TableCell>
//                     <TableCell><ExpiryCell date={r.expiryDate} /></TableCell>
//                     <TableCell>{r.coaReceived ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} /> : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}</TableCell>
//                     <TableCell>{r.sdsReceived ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} /> : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}</TableCell>
//                     <TableCell>
//                       {/* Document count badge — clicking opens the review drawer directly */}
//                       {(() => {
//                         const docCount = r.documentCount ?? r.documents?.length ?? 0;
//                         return (
//                           <Tooltip title={docCount > 0 ? `${docCount} document${docCount > 1 ? 's' : ''} attached — click Review to view` : 'No documents uploaded yet'} arrow>
//                             <Chip
//                               label={docCount > 0 ? `${docCount} doc${docCount > 1 ? 's' : ''}` : 'None'}
//                               size="small"
//                               color={docCount >= 2 ? 'success' : docCount === 1 ? 'warning' : 'default'}
//                               onClick={() => openReview(r.id, r)}
//                               sx={{ cursor: 'pointer', fontWeight: 600 }}
//                             />
//                           </Tooltip>
//                         );
//                       })()}
//                     </TableCell>
//                     <TableCell>
//                       <Button size="small"
//                         variant={isReviewed ? 'contained' : 'outlined'}
//                         color={isReviewed ? 'success' : 'primary'}
//                         startIcon={isReviewed ? <CheckCircle sx={{ fontSize: 14 }} /> : <ManageSearch sx={{ fontSize: 14 }} />}
//                         onClick={() => openReview(r.id, r)}
//                         sx={{ minWidth: 90, fontSize: 12 }}
//                       >
//                         {isReviewed ? 'Reviewed' : 'Review'}
//                       </Button>
//                     </TableCell>
//                     <TableCell>
//                       {issues.length > 0
//                         ? <Tooltip title={issues.join(', ')}><Chip label={`${issues.length} issue${issues.length > 1 ? 's' : ''}`} size="small" color="warning" sx={{ cursor: 'help' }} /></Tooltip>
//                         : <Chip label="Ready" size="small" color="success" />}
//                     </TableCell>
//                     <TableCell>
//                       <Stack direction="row" spacing={0.5}>
//                         <Tooltip title={!isReviewed ? 'Review receipt first' : !isDocsVerified ? 'Verify documents in Review drawer to enable approval' : ''} arrow>
//                           <span>
//                             <Button size="small" variant="contained" color="success"
//                               startIcon={<CheckCircle sx={{ fontSize: 14 }} />}
//                               disabled={!canApprove}
//                               onClick={() => { setApprovalDialog({ id: r.id, row: r, action: 'approve' }); setRemarks(''); }}>
//                               Approve
//                             </Button>
//                           </span>
//                         </Tooltip>
//                         <Button size="small" variant="outlined" color="error"
//                           startIcon={<Cancel sx={{ fontSize: 14 }} />}
//                           onClick={() => { setApprovalDialog({ id: r.id, row: r, action: 'reject' }); setRemarks(''); }}>
//                           Reject
//                         </Button>
//                       </Stack>
//                     </TableCell>
//                   </TableRow>
//                 );
//               })}
//             </TableBody>
//           </Table>
//         </TableContainer>
//       )}

//       {/* ── Review Drawer ── */}
//       <Drawer
//         anchor="right"
//         open={!!reviewDrawer}
//         onClose={() => setReviewDrawer(null)}
//         PaperProps={{ sx: { width: { xs: '100vw', sm: 580 }, overflow: 'hidden', display: 'flex', flexDirection: 'column' } }}
//       >
//         {/* Drawer header */}
//         <Box sx={{ px: 3, py: 2.5, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.primary.main, 0.04), flexShrink: 0 }}>
//           <Stack direction="row" alignItems="center" justifyContent="space-between">
//             <Stack direction="row" spacing={1.5} alignItems="center">
//               <Box sx={{ width: 40, height: 40, bgcolor: alpha(theme.palette.primary.main, 0.1), borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
//                 <Gavel sx={{ color: 'primary.main', fontSize: 20 }} />
//               </Box>
//               <Box>
//                 <Typography variant="h6" fontWeight={700}>Receipt Review</Typography>
//                 <Typography variant="caption" color="text.secondary">
//                   {reviewDrawer?.row?.chemicalName ?? reviewDrawer?.row?.masterChemical?.name ?? '—'}
//                 </Typography>
//               </Box>
//             </Stack>
//             <IconButton onClick={() => setReviewDrawer(null)}><Close /></IconButton>
//           </Stack>
//           {reviewDrawer && docsVerifiedIds.has(reviewDrawer.id) ? (
//             <Alert severity="success" sx={{ mt: 1.5, py: 0.5 }} icon={<CheckCircle sx={{ fontSize: 16 }} />}>
//               <Typography variant="caption" fontWeight={700}>Documents verified — Approve is now unlocked.</Typography>
//             </Alert>
//           ) : (
//             <Alert severity="warning" sx={{ mt: 1.5, py: 0.5 }} icon={<Warning sx={{ fontSize: 16 }} />}>
//               <Typography variant="caption" fontWeight={700}>Open and verify all documents, then click "Mark as Verified" to unlock Approve.</Typography>
//             </Alert>
//           )}
//         </Box>

//         {/* Drawer body */}
//         <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
//           {reviewLoading ? (
//             <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
//           ) : (
//             <Stack spacing={3}>
//               {/* ── Section 1: Receipt Information ── */}
//               <Box>
//                 <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
//                   <Article sx={{ color: 'primary.main', fontSize: 18 }} />
//                   <Typography variant="subtitle2" fontWeight={700} color="primary.main">Receipt Information</Typography>
//                 </Stack>
//                 <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
//                   {[
//                     { label: 'Registration No.', value: reviewReg.registrationNumber ?? reviewReg.id ?? '—' },
//                     { label: 'Chemical', value: reviewReg.chemicalName ?? reviewReg.masterChemical?.name ?? '—' },
//                     { label: 'CAS Number', value: reviewReg.casNumber ?? reviewReg.casNo ?? reviewReg.masterChemical?.casNumber ?? '—' },
//                     { label: 'Vendor Lot Number', value: reviewReg.vendorLotNumber ?? '—' },
//                     { label: 'Manufacturer Lot Number', value: reviewReg.manufacturerLotNumber ?? '—' },
//                     { label: 'Supplier', value: reviewReg.vendor ?? reviewReg.supplierName ?? reviewReg.supplier?.name ?? '—' },
//                     { label: 'Manufacturer', value: reviewReg.manufacturer ?? reviewReg.manufacturerName ?? '—' },
//                     { label: 'Received Quantity (Total)', value: (() => {
//                         const qty = Number(reviewReg.receivedQuantity ?? 0);
//                         const cnt = Number(reviewReg.containerCount ?? 1);
//                         const uomCode = reviewReg.uom?.code ?? reviewReg.receivedUnit ?? reviewReg.unit ?? '';
//                         if (!qty) return '—';
//                         const perContainer = cnt > 1 ? ` (${(qty / cnt).toFixed(2).replace(/\.?0+$/, '')} ${uomCode}/container)` : '';
//                         return `${qty} ${uomCode}${perContainer}`;
//                       })() },
//                     { label: 'Container Count', value: reviewReg.containerCount ?? reviewContainers.length ?? '—' },
//                     { label: 'Receipt Date', value: reviewReg.receiptDate ? new Date(reviewReg.receiptDate).toLocaleDateString() : '—' },
//                     { label: 'Expiry Date', value: reviewReg.expiryDate ? new Date(reviewReg.expiryDate).toLocaleDateString() : '—' },
//                     { label: 'Retest Date', value: reviewReg.retestDate ? new Date(reviewReg.retestDate).toLocaleDateString() : '—' },
//                     { label: 'Storage Condition', value: reviewReg.storageCondition ?? reviewReg.storageConditions ?? '—' },
//                   ].map(({ label, value }, idx) => (
//                     <Stack key={label} direction="row" alignItems="center" justifyContent="space-between"
//                       sx={{ px: 2, py: 1, bgcolor: idx % 2 === 0 ? 'transparent' : alpha(theme.palette.primary.main, 0.02), borderBottom: idx < 12 ? `1px solid ${theme.palette.divider}` : 'none' }}>
//                       <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ minWidth: 170 }}>{label}</Typography>
//                       <Typography variant="body2" fontWeight={500} sx={{ textAlign: 'right', fontFamily: ['Registration No.', 'Vendor Lot Number', 'CAS Number', 'Manufacturer Lot Number'].includes(label) ? 'monospace' : 'inherit', fontSize: ['Registration No.', 'Vendor Lot Number', 'CAS Number'].includes(label) ? 13 : 14 }}>
//                         {value}
//                       </Typography>
//                     </Stack>
//                   ))}
//                 </Paper>
//               </Box>

//               {/* ── Section 2: Container Information ── */}
//               <Box>
//                 <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
//                   <Inventory2 sx={{ color: 'warning.main', fontSize: 18 }} />
//                   <Typography variant="subtitle2" fontWeight={700} color="warning.dark">Container Information</Typography>
//                   <Chip label={reviewContainers.length} size="small" color="warning" sx={{ height: 18, fontSize: 11 }} />
//                 </Stack>
//                 {reviewContainers.length === 0 ? (
//                   <Paper variant="outlined" sx={{ p: 2.5, textAlign: 'center', borderRadius: 1.5 }}>
//                     <Typography variant="body2" color="text.secondary">No container data returned by server.</Typography>
//                     <Typography variant="caption" color="text.disabled">Containers may be available after API is updated.</Typography>
//                   </Paper>
//                 ) : (
//                   <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
//                     <TableContainer>
//                       <Table size="small">
//                         <TableHead>
//                           <TableRow sx={{ bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
//                             {['Container No', 'Barcode', 'Quantity', 'Status'].map((h) => (
//                               <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11 }}>{h}</TableCell>
//                             ))}
//                           </TableRow>
//                         </TableHead>
//                         <TableBody>
//                           {reviewContainers.map((c: any, i: number) => (
//                             <TableRow key={c.id ?? i} hover>
//                               <TableCell><Typography variant="body2" fontWeight={600}>{c.containerNo ?? `#${c.id}`}</Typography></TableCell>
//                               <TableCell><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{c.barcode ?? '—'}</Typography></TableCell>
//                               <TableCell><Typography variant="body2" fontWeight={600}>{c.availableQuantity ?? c.receivedQuantity ?? '—'} {c.unit ?? ''}</Typography></TableCell>
//                               <TableCell><Chip label={c.status ?? '—'} size="small" color={CONTAINER_STATUS_COLOR[c.status] ?? 'default'} sx={{ height: 20, fontSize: 10 }} /></TableCell>
//                             </TableRow>
//                           ))}
//                         </TableBody>
//                       </Table>
//                     </TableContainer>
//                   </Paper>
//                 )}
//               </Box>

//               {/* ── Section 3: Documents ── */}
//               <Box>
//                 <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
//                   <Article sx={{ color: 'info.main', fontSize: 18 }} />
//                   <Typography variant="subtitle2" fontWeight={700} color="info.dark">Documents</Typography>
//                 </Stack>
//                 {/* Build document list: registration links + API documents */}
//                 {(() => {
//                   const row = reviewDrawer?.row ?? reviewReg;
//                   const regDocs = [
//                     { label: 'Certificate of Analysis (COA)', received: row.coaReceived, url: row.coaUrl ?? reviewReg.coaUrl },
//                     { label: 'Safety Data Sheet (SDS)', received: row.sdsReceived, url: row.sdsUrl ?? reviewReg.sdsUrl },
//                     ...(row.vendorInvoiceUrl ?? reviewReg.vendorInvoiceUrl ? [{ label: 'Vendor Invoice', received: true, url: row.vendorInvoiceUrl ?? reviewReg.vendorInvoiceUrl }] : []),
//                     ...(row.deliveryReceiptUrl ?? reviewReg.deliveryReceiptUrl ? [{ label: 'Delivery Receipt', received: true, url: row.deliveryReceiptUrl ?? reviewReg.deliveryReceiptUrl }] : []),
//                   ];
//                   return (
//                     <Stack spacing={1}>
//                       {regDocs.map(({ label, received, url }) => (
//                         <Paper key={label} variant="outlined" sx={{ px: 2, py: 1.25, borderRadius: 1.5, borderColor: received ? (url ? theme.palette.success.light : theme.palette.info.light) : theme.palette.warning.light }}>
//                           <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
//                             <Stack direction="row" spacing={1} alignItems="center">
//                               {received
//                                 ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
//                                 : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}
//                               <Box>
//                                 <Typography variant="body2" fontWeight={600}>{label}</Typography>
//                                 {url && (
//                                   <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all', display: 'block', maxWidth: 260 }}>
//                                     {url}
//                                   </Typography>
//                                 )}
//                               </Box>
//                             </Stack>
//                             <Stack direction="row" spacing={0.5} alignItems="center">
//                               {!url && <Chip label={received ? 'Received (no link)' : 'Missing'} size="small" color={received ? 'info' : 'warning'} sx={{ height: 20, fontSize: 11 }} />}
//                               {url && (
//                                 <Button size="small" variant="contained" color="info"
//                                   startIcon={<Visibility sx={{ fontSize: 13 }} />}
//                                   href={url} target="_blank" rel="noopener noreferrer"
//                                   sx={{ fontSize: 11, py: 0.5 }}>
//                                   Open &amp; Verify
//                                 </Button>
//                               )}
//                             </Stack>
//                           </Stack>
//                         </Paper>
//                       ))}
//                       {/* Additional documents from API */}
//                       {reviewDocuments.map((doc: any, i: number) => (
//                         <Paper key={doc.id ?? `api-${i}`} variant="outlined" sx={{ px: 2, py: 1.25, borderRadius: 1.5 }}>
//                           <Stack direction="row" alignItems="center" justifyContent="space-between">
//                             <Stack direction="row" spacing={1} alignItems="center">
//                               <Article sx={{ color: 'text.secondary', fontSize: 18 }} />
//                               <Box>
//                                 <Typography variant="body2" fontWeight={600}>{doc.fileName ?? doc.name ?? doc.documentType ?? `Document #${i + 1}`}</Typography>
//                                 {doc.documentType && doc.fileName && <Typography variant="caption" color="text.secondary">{doc.documentType}</Typography>}
//                               </Box>
//                             </Stack>
//                             <Stack direction="row" spacing={0.5}>
//                               {doc.fileUrl && <Button size="small" variant="outlined" startIcon={<Visibility sx={{ fontSize: 13 }} />} href={doc.fileUrl} target="_blank" sx={{ fontSize: 11, py: 0.25 }}>View</Button>}
//                               {doc.fileUrl && <Button size="small" variant="outlined" startIcon={<Download sx={{ fontSize: 13 }} />} href={doc.fileUrl} download sx={{ fontSize: 11, py: 0.25 }}>Download</Button>}
//                             </Stack>
//                           </Stack>
//                         </Paper>
//                       ))}
//                     </Stack>
//                   );
//                 })()}

//                 {/* Documents verified gate */}
//                 {reviewDrawer && (() => {
//                   const verified = docsVerifiedIds.has(reviewDrawer.id);
//                   return (
//                     <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1.5, border: `1px solid ${verified ? theme.palette.success.light : theme.palette.warning.light}`, bgcolor: verified ? alpha(theme.palette.success.main, 0.04) : alpha(theme.palette.warning.main, 0.04) }}>
//                       <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
//                         <Stack direction="row" spacing={1} alignItems="center">
//                           {verified
//                             ? <CheckCircle sx={{ color: 'success.main', fontSize: 20 }} />
//                             : <Warning sx={{ color: 'warning.main', fontSize: 20 }} />}
//                           <Box>
//                             <Typography variant="body2" fontWeight={700} color={verified ? 'success.dark' : 'warning.dark'}>
//                               {verified ? 'Documents Verified' : 'Documents Not Yet Verified'}
//                             </Typography>
//                             <Typography variant="caption" color="text.secondary">
//                               {verified
//                                 ? 'You have confirmed all documents were reviewed. Approve is now enabled.'
//                                 : 'Open each document above and compare against the receipt data, then confirm below.'}
//                             </Typography>
//                           </Box>
//                         </Stack>
//                         {!verified ? (
//                           <Button variant="contained" color="warning" size="small" startIcon={<CheckCircle sx={{ fontSize: 14 }} />} sx={{ flexShrink: 0 }}
//                             onClick={() => setDocsVerifiedIds((prev) => new Set([...prev, reviewDrawer.id]))}>
//                             Mark as Verified
//                           </Button>
//                         ) : (
//                           <Button variant="outlined" color="success" size="small" disabled sx={{ flexShrink: 0 }}>
//                             Verified
//                           </Button>
//                         )}
//                       </Stack>
//                     </Box>
//                   );
//                 })()}
//               </Box>

//               {/* ── Section 4: Audit ── */}
//               <Box>
//                 <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
//                   <Timeline sx={{ color: 'text.secondary', fontSize: 18 }} />
//                   <Typography variant="subtitle2" fontWeight={700} color="text.secondary">Audit Information</Typography>
//                 </Stack>
//                 <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
//                   {[
//                     { label: 'Received By', value: reviewAudit.receivedBy ?? reviewReg.receivedBy ?? reviewReg.createdByName ?? '—' },
//                     { label: 'Received On', value: (reviewAudit.receivedOn ?? reviewReg.receivedOn ?? reviewReg.createdAt) ? new Date(reviewAudit.receivedOn ?? reviewReg.receivedOn ?? reviewReg.createdAt).toLocaleString() : '—' },
//                     { label: 'Modified By', value: reviewAudit.modifiedBy ?? reviewReg.modifiedBy ?? reviewReg.updatedByName ?? '—' },
//                     { label: 'Modified On', value: (reviewAudit.modifiedOn ?? reviewReg.modifiedOn ?? reviewReg.updatedAt) ? new Date(reviewAudit.modifiedOn ?? reviewReg.modifiedOn ?? reviewReg.updatedAt).toLocaleString() : '—' },
//                   ].map(({ label, value }, idx) => (
//                     <Stack key={label} direction="row" alignItems="center" justifyContent="space-between"
//                       sx={{ px: 2, py: 1, bgcolor: idx % 2 === 0 ? 'transparent' : alpha(theme.palette.primary.main, 0.02), borderBottom: idx < 3 ? `1px solid ${theme.palette.divider}` : 'none' }}>
//                       <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ minWidth: 130 }}>{label}</Typography>
//                       <Typography variant="body2">{value}</Typography>
//                     </Stack>
//                   ))}
//                 </Paper>
//               </Box>
//             </Stack>
//           )}
//         </Box>

//         {/* Drawer footer actions */}
//         <Box sx={{ px: 3, py: 2, borderTop: `1px solid ${theme.palette.divider}`, flexShrink: 0, bgcolor: 'background.paper' }}>
//           {reviewDrawer && !docsVerifiedIds.has(reviewDrawer.id) && (
//             <Alert severity="warning" sx={{ mb: 1.5, py: 0.5 }}>
//               <Typography variant="caption">Scroll up to the Documents section and click <strong>Mark as Verified</strong> before approving.</Typography>
//             </Alert>
//           )}
//           <Stack direction="row" spacing={1.5}>
//             <Button fullWidth variant="outlined" color="error"
//               startIcon={<Cancel />}
//               onClick={() => { setReviewDrawer(null); setApprovalDialog({ id: reviewDrawer!.id, row: reviewDrawer!.row, action: 'reject' }); setRemarks(''); }}>
//               Reject
//             </Button>
//             <Tooltip title={reviewDrawer && !docsVerifiedIds.has(reviewDrawer.id) ? 'Mark documents as verified first' : ''} arrow>
//               <span style={{ flex: 1 }}>
//                 <Button fullWidth variant="contained" color="success"
//                   startIcon={<CheckCircle />}
//                   disabled={!reviewDrawer || !docsVerifiedIds.has(reviewDrawer.id)}
//                   onClick={() => { setReviewDrawer(null); setApprovalDialog({ id: reviewDrawer!.id, row: reviewDrawer!.row, action: 'approve' }); setRemarks(''); }}>
//                   Approve &amp; Release
//                 </Button>
//               </span>
//             </Tooltip>
//           </Stack>
//         </Box>
//       </Drawer>

//       {/* ── Approve / Reject confirmation dialog ── */}
//       <Dialog open={!!approvalDialog} onClose={() => { setApprovalDialog(null); setRemarks(''); }} maxWidth="sm" fullWidth>
//         <DialogTitle fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
//           {approvalDialog?.action === 'approve'
//             ? <><CheckCircle sx={{ color: 'success.main' }} /> Approve Chemical for Use</>
//             : <><Cancel sx={{ color: 'error.main' }} /> Reject Chemical</>}
//         </DialogTitle>
//         <DialogContent sx={{ pt: '16px !important' }}>
//           <Stack spacing={2}>
//             <Box sx={{ p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), borderRadius: 1.5, border: `1px solid ${theme.palette.divider}` }}>
//               <Typography variant="body2" fontWeight={600}>{approvalDialog?.row?.chemicalName ?? approvalDialog?.row?.masterChemical?.name ?? '—'}</Typography>
//               <Typography variant="caption" color="text.secondary">Lot: {approvalDialog?.row?.vendorLotNumber ?? '—'}</Typography>
//             </Box>
//             {approvalDialog?.action === 'approve' && (
//               <Box sx={{ p: 1.5, bgcolor: alpha(theme.palette.success.main, 0.05), borderRadius: 1, border: `1px solid ${alpha(theme.palette.success.main, 0.2)}` }}>
//                 <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 0.5, color: 'success.dark' }}>Meaning of Electronic Signature</Typography>
//                 <Typography variant="caption" color="text.secondary">
//                   By approving, you confirm you have reviewed the receipt evidence including Certificate of Analysis, vendor lot number, expiry date, container quantities, and authorize release per QA procedures.
//                 </Typography>
//               </Box>
//             )}
//             {approvalDialog?.action === 'reject' && <Alert severity="error">Chemical will be REJECTED and blocked from all workflows.</Alert>}
//             {approvalDialog?.row && (() => {
//               const issues = getIssues(approvalDialog.row);
//               return issues.length > 0 ? (
//                 <Alert severity="warning">
//                   <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>Missing requirements:</Typography>
//                   <ul style={{ margin: 0, paddingLeft: 16 }}>{issues.map((i) => <li key={i}><Typography variant="body2">{i}</Typography></li>)}</ul>
//                 </Alert>
//               ) : <Alert severity="success">All requirements met.</Alert>;
//             })()}
//             <TextField
//               label={approvalDialog?.action === 'reject' ? 'Rejection Reason (required)' : 'Remarks (optional)'}
//               fullWidth multiline minRows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
//           </Stack>
//         </DialogContent>
//         <DialogActions sx={{ px: 3, pb: 2.5 }}>
//           <Button onClick={() => { setApprovalDialog(null); setRemarks(''); }}>Cancel</Button>
//           <Button variant="contained" color={approvalDialog?.action === 'approve' ? 'success' : 'error'}
//             disabled={(approvalDialog?.action === 'reject' && !remarks.trim()) || approveMutation.isPending || rejectMutation.isPending}
//             startIcon={(approveMutation.isPending || rejectMutation.isPending) ? <CircularProgress size={16} color="inherit" /> : undefined}
//             onClick={() => {
//               if (!approvalDialog) return;
//               const payload = { remarks };
//               if (approvalDialog.action === 'approve') approveMutation.mutate({ id: approvalDialog.id, data: payload });
//               else rejectMutation.mutate({ id: approvalDialog.id, data: payload });
//             }}>
//             {approvalDialog?.action === 'approve' ? 'Approve & Release' : 'Reject'}
//           </Button>
//         </DialogActions>
//       </Dialog>
//     </Box>
//   );
// }
function QAQueueTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [reviewedIds, setReviewedIds] = useState<Set<number>>(new Set());
  const [docsVerifiedIds, setDocsVerifiedIds] = useState<Set<number>>(new Set());
  const [reviewDrawer, setReviewDrawer] = useState<{ id: number; row: any } | null>(null);
  const [approvalDialog, setApprovalDialog] =
    useState<{ id: number; row: any; action: 'approve' | 'reject' } | null>(null);
  const [remarks, setRemarks] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['chem-qa', currentBranchId],
    queryFn: () => chemicalsApi.getRegistrations(currentBranchId, 'QA_REVIEW_PENDING'),
    retry: false,
  });

  const queue = unwrap(data);

  const { data: reviewData, isLoading: reviewLoading } = useQuery({
    queryKey: ['chem-reg-review', reviewDrawer?.id],
    queryFn: () => chemicalsApi.getRegistrationReview(reviewDrawer!.id),
    enabled: !!reviewDrawer,
    retry: false,
  });

  const reviewPayload: any = (reviewData as any)?.data ?? reviewData ?? {};
  const reviewReg: any = reviewPayload?.registration ?? reviewDrawer?.row ?? {};
  const reviewContainers: any[] = reviewPayload?.containers ?? [];
  const reviewDocuments: any[] = reviewPayload?.documents ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['chem-qa', currentBranchId] });
    queryClient.invalidateQueries({ queryKey: ['chem-stock', currentBranchId] });
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: unknown }) =>
      chemicalsApi.approveRegistration(id, data),
    onSuccess: () => {
      invalidate();
      setApprovalDialog(null);
      setRemarks('');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: unknown }) =>
      chemicalsApi.rejectRegistration(id, data),
    onSuccess: () => {
      invalidate();
      setApprovalDialog(null);
      setRemarks('');
    },
  });

  const getIssues = (r: any) => {
    const issues: string[] = [];
    if (!r.coaReceived) issues.push('COA not received');
    if (!r.sdsReceived) issues.push('SDS not received');
    if (!(r.expiryDate ?? r.expiry_date)) issues.push('Expiry date missing');
    return issues;
  };

  const openReview = (id: number, row: any) => {
    setReviewDrawer({ id, row });
    setReviewedIds((prev) => new Set([...prev, id]));
  };

  const getChemicalName = (r: any) =>
    r.chemicalName ?? r.name ?? r.masterChemical?.name ?? r.chemical?.name ?? '—';

  const getGradeName = (r: any) =>
    r.defaultGradeName ?? r.gradeName ?? r.masterChemical?.defaultGrade?.name ?? r.grade?.name ?? '';

  const getLotNo = (r: any) =>
    r.vendorLotNumber ?? r.lotNo ?? r.lot_no ?? r.manufacturerLotNumber ?? '—';

  const getSupplierName = (r: any) =>
    r.vendor ?? r.supplierName ?? r.supplier?.name ?? r.manufacturerName ?? '—';

  const getQty = (r: any) =>
    r.receivedQuantity ?? r.quantityReceived ?? r.quantity_received ?? r.currentQuantity ?? '—';

  const getUom = (r: any) =>
    r.uom?.code ?? r.uomCode ?? r.uomName ?? r.receivedUnit ?? r.unit ?? '';

  const getReceivedDate = (r: any) =>
    r.receiptDate ?? r.receivedDate ?? r.received_date ?? null;

  const getContainerCount = (r: any) =>
    r.containerCount ?? r.noOfContainers ?? r.no_of_containers ?? reviewContainers.length ?? '—';

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <HourglassTop sx={{ color: 'warning.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={700}>Pending QA Release</Typography>
          <Chip label={queue.length} size="small" color={queue.length > 0 ? 'warning' : 'default'} />
        </Stack>
        <IconButton size="small" onClick={() => refetch()}>
          <Refresh />
        </IconButton>
      </Stack>

      <Box sx={{ px: 2, pb: 1.5 }}>
        <Alert severity="info" icon={<Gavel sx={{ fontSize: 18 }} />} sx={{ py: 0.75 }}>
          <Typography variant="caption" fontWeight={700}>Evidence-based approval required.</Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            Click <strong>Review</strong> to inspect receipt details, containers, and documents before approval.
          </Typography>
        </Alert>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
                {[
                  'Chemical',
                  'Lot Number',
                  'Vendor',
                  'Received Qty',
                  'Containers',
                  'Received Date',
                  'Expiry',
                  'COA',
                  'SDS',
                  'Review',
                  'Issues',
                  'Actions',
                ].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {queue.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={12} align="center" sx={{ py: 6 }}>
                    <CheckCircle sx={{ color: 'success.main', fontSize: 36, mb: 1, display: 'block', mx: 'auto' }} />
                    <Typography color="text.secondary">QA queue is clear.</Typography>
                  </TableCell>
                </TableRow>
              ) : queue.map((r: any) => {
                const issues = getIssues(r);
                const isReviewed = reviewedIds.has(r.id);
                const isDocsVerified = docsVerifiedIds.has(r.id);
                const canApprove = isReviewed && isDocsVerified;
                const receivedDate = getReceivedDate(r);

                return (
                  <TableRow key={r.id} hover>
                    <TableCell>
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        sx={{ cursor: 'pointer', color: 'primary.main' }}
                        onClick={() => navigate(`/chemicals/${r.id}`)}
                      >
                        {getChemicalName(r)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {getGradeName(r)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                        {getLotNo(r)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2">
                        {getSupplierName(r)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {getQty(r)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {getUom(r)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2">
                        {getContainerCount(r)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {receivedDate ? new Date(receivedDate).toLocaleDateString() : '—'}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <ExpiryCell date={r.expiryDate ?? r.expiry_date} />
                    </TableCell>

                    <TableCell>
                      {r.coaReceived
                        ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
                        : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}
                    </TableCell>

                    <TableCell>
                      {r.sdsReceived
                        ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
                        : <Warning sx={{ color: 'warning.main', fontSize: 18 }} />}
                    </TableCell>

                    <TableCell>
                      {isReviewed ? (
                        <Chip label="Reviewed" size="small" color="success" />
                      ) : (
                        <Chip label="Pending" size="small" color="warning" />
                      )}
                    </TableCell>

                    <TableCell>
                      {issues.length === 0 ? (
                        <Chip label="OK" size="small" color="success" />
                      ) : (
                        <Tooltip title={issues.join(', ')}>
                          <Chip label={`${issues.length} issue(s)`} size="small" color="warning" />
                        </Tooltip>
                      )}
                    </TableCell>

                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Review">
                          <IconButton size="small" color="primary" onClick={() => openReview(r.id, r)}>
                            <ManageSearch sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>

                        <Tooltip title={canApprove ? 'Approve & Release' : 'Review and verify documents first'}>
                          <span>
                            <IconButton
                              size="small"
                              color="success"
                              disabled={!canApprove}
                              onClick={() => {
                                setApprovalDialog({ id: r.id, row: r, action: 'approve' });
                                setRemarks('');
                              }}
                            >
                              <CheckCircle sx={{ fontSize: 16 }} />
                            </IconButton>
                          </span>
                        </Tooltip>

                        <Tooltip title="Reject">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => {
                              setApprovalDialog({ id: r.id, row: r, action: 'reject' });
                              setRemarks('');
                            }}
                          >
                            <Cancel sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Drawer
        anchor="right"
        open={!!reviewDrawer}
        onClose={() => setReviewDrawer(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, p: 2.5 } }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h6" fontWeight={700}>QA Review</Typography>
            <Typography variant="caption" color="text.secondary">
              {getChemicalName(reviewReg)} · Lot {getLotNo(reviewReg)}
            </Typography>
          </Box>
          <IconButton onClick={() => setReviewDrawer(null)}>
            <Close />
          </IconButton>
        </Stack>

        {reviewLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={2}>
            <Card variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                Receipt Details
              </Typography>

              <Stack spacing={0.75}>
                <Typography variant="body2"><strong>Chemical:</strong> {getChemicalName(reviewReg)}</Typography>
                <Typography variant="body2"><strong>Grade:</strong> {getGradeName(reviewReg) || '—'}</Typography>
                <Typography variant="body2"><strong>Lot:</strong> {getLotNo(reviewReg)}</Typography>
                <Typography variant="body2"><strong>Vendor:</strong> {getSupplierName(reviewReg)}</Typography>
                <Typography variant="body2"><strong>Quantity:</strong> {getQty(reviewReg)} {getUom(reviewReg)}</Typography>
                <Typography variant="body2">
                  <strong>Received Date:</strong>{' '}
                  {getReceivedDate(reviewReg) ? new Date(getReceivedDate(reviewReg)).toLocaleDateString() : '—'}
                </Typography>
                <Typography variant="body2">
                  <strong>Expiry:</strong>{' '}
                  {(reviewReg.expiryDate ?? reviewReg.expiry_date)
                    ? new Date(reviewReg.expiryDate ?? reviewReg.expiry_date).toLocaleDateString()
                    : '—'}
                </Typography>
              </Stack>
            </Card>

            <Card variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                Containers
              </Typography>

              {reviewContainers.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No containers found.</Typography>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Container</TableCell>
                      <TableCell>Qty</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {reviewContainers.map((c: any) => (
                      <TableRow key={c.id}>
                        <TableCell>{c.containerCode ?? c.containerNo ?? c.id}</TableCell>
                        <TableCell>{c.quantity ?? c.currentQuantity ?? '—'} {c.uomCode ?? c.unit ?? ''}</TableCell>
                        <TableCell><StatusChip status={c.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>

            <Card variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  Documents
                </Typography>
                <Button
                  size="small"
                  variant={reviewDrawer && docsVerifiedIds.has(reviewDrawer.id) ? 'contained' : 'outlined'}
                  color="success"
                  onClick={() => {
                    if (!reviewDrawer) return;
                    setDocsVerifiedIds((prev) => new Set([...prev, reviewDrawer.id]));
                  }}
                >
                  Verify Documents
                </Button>
              </Stack>

              {reviewDocuments.length === 0 ? (
                <Alert severity="warning">No documents uploaded.</Alert>
              ) : (
                <Stack spacing={1}>
                  {reviewDocuments.map((d: any) => (
                    <Paper key={d.id ?? d.fileName} variant="outlined" sx={{ p: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        {d.documentType ?? d.type ?? 'Document'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {d.fileName ?? d.name ?? d.fileUrl ?? '—'}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
              )}
            </Card>

            <Stack direction="row" spacing={1}>
              <Button
                fullWidth
                variant="outlined"
                color="error"
                startIcon={<Cancel />}
                onClick={() => {
                  setReviewDrawer(null);
                  setApprovalDialog({ id: reviewDrawer!.id, row: reviewDrawer!.row, action: 'reject' });
                  setRemarks('');
                }}
              >
                Reject
              </Button>

              <Button
                fullWidth
                variant="contained"
                color="success"
                startIcon={<CheckCircle />}
                disabled={!reviewDrawer || !docsVerifiedIds.has(reviewDrawer.id)}
                onClick={() => {
                  setReviewDrawer(null);
                  setApprovalDialog({ id: reviewDrawer!.id, row: reviewDrawer!.row, action: 'approve' });
                  setRemarks('');
                }}
              >
                Approve & Release
              </Button>
            </Stack>
          </Stack>
        )}
      </Drawer>

      <Dialog
        open={!!approvalDialog}
        onClose={() => {
          setApprovalDialog(null);
          setRemarks('');
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {approvalDialog?.action === 'approve'
            ? <><CheckCircle sx={{ color: 'success.main' }} /> Approve Chemical for Use</>
            : <><Cancel sx={{ color: 'error.main' }} /> Reject Chemical</>}
        </DialogTitle>

        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            <Box sx={{ p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), borderRadius: 1.5, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="body2" fontWeight={600}>
                {approvalDialog ? getChemicalName(approvalDialog.row) : '—'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Lot: {approvalDialog ? getLotNo(approvalDialog.row) : '—'}
              </Typography>
            </Box>

            {approvalDialog?.action === 'approve' && (
              <Alert severity="success">
                By approving, you confirm that COA/SDS, lot, expiry, quantity, and container details were reviewed.
              </Alert>
            )}

            {approvalDialog?.action === 'reject' && (
              <Alert severity="error">
                Chemical will be REJECTED and blocked from use.
              </Alert>
            )}

            <TextField
              label={approvalDialog?.action === 'reject' ? 'Rejection Reason (required)' : 'Remarks (optional)'}
              fullWidth
              multiline
              minRows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => {
            setApprovalDialog(null);
            setRemarks('');
          }}>
            Cancel
          </Button>

          <Button
            variant="contained"
            color={approvalDialog?.action === 'approve' ? 'success' : 'error'}
            disabled={
              (approvalDialog?.action === 'reject' && !remarks.trim()) ||
              approveMutation.isPending ||
              rejectMutation.isPending
            }
            startIcon={
              (approveMutation.isPending || rejectMutation.isPending)
                ? <CircularProgress size={16} color="inherit" />
                : undefined
            }
            onClick={() => {
              if (!approvalDialog) return;
              const payload = { remarks };

              if (approvalDialog.action === 'approve') {
                approveMutation.mutate({ id: approvalDialog.id, data: payload });
              } else {
                rejectMutation.mutate({ id: approvalDialog.id, data: payload });
              }
            }}
          >
            {approvalDialog?.action === 'approve' ? 'Approve & Release' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── 5. Stock / Containers Tab ────────────────────────────────────────────────
function StockContainersTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('AVAILABLE');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['chem-stock', currentBranchId, statusFilter],
    queryFn: () => statusFilter
      ? chemicalsApi.getRegistrations(currentBranchId, statusFilter)
      : chemicalsApi.getStock(currentBranchId),
    retry: false,
  });
  const rows = unwrap(data);

  const filtered = rows.filter((r: any) => {
    const q = search.toLowerCase();
    return !q || (r.chemicalName ?? r.masterChemical?.name ?? '').toLowerCase().includes(q) || (r.vendorLotNumber ?? '').toLowerCase().includes(q);
  });

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ gap: 1 }}>
          <TextField placeholder="Search chemical or lot…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }} sx={{ width: 260 }} />
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" MenuProps={MENU_PROPS} onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              {LIFECYCLE_STATUSES.map((s) => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
            </Select>
          </FormControl>
        </Stack>
        <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
      </Stack>

      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.success.main, 0.04) }}>
                {['Chemical', 'Lot / Container', 'Category / Grade', 'Qty Available', 'Qty Received', 'Vendor', 'Expiry', 'Storage', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={10} align="center" sx={{ py: 6, color: 'text.secondary' }}>No stock found for selected filter.</TableCell></TableRow>
              ) : filtered.map((r: any) => (
                <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/chemicals/${r.id}`)}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                    {r.masterChemical?.casNo && <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{r.masterChemical.casNo}</Typography>}
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.vendorLotNumber ?? r.lotNumber ?? '—'}</Typography>
                    {r.manufacturerLotNumber && <Typography variant="caption" color="text.disabled">{r.manufacturerLotNumber}</Typography>}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{r.masterChemical?.defaultCategory?.name ?? '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">{r.masterChemical?.defaultGrade?.name ?? ''}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700} color="success.main">
                      {r.currentQuantity ?? r.availableQuantity ?? '—'} {r.receivedUnit ?? r.unit ?? ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{r.receivedQuantity ?? '—'} {r.receivedUnit ?? ''}</Typography>
                  </TableCell>
                  <TableCell><Typography variant="body2">{r.vendor ?? '—'}</Typography></TableCell>
                  <TableCell><ExpiryCell date={r.expiryDate} /></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{r.storageLocation?.name ?? r.storageLocationId ?? '—'}</Typography></TableCell>
                  <TableCell><StatusChip status={r.status} /></TableCell>
                  <TableCell>
                    <Tooltip title="View Detail">
                      <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate(`/chemicals/${r.id}`); }}><Visibility sx={{ fontSize: 16 }} /></IconButton>
                    </Tooltip>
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

// ── 6. Expiry / Retest Tab ───────────────────────────────────────────────────
function ExpiryRetestTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [activeFilter, setActiveFilter] = useState<'expired' | '7d' | '30d' | '90d' | 'retest'>('30d');

  const { data: expiredData } = useQuery({ queryKey: ['chem-expiry-0', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 0), retry: false });
  const { data: expiring7 } = useQuery({ queryKey: ['chem-expiry-7', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 7), retry: false });
  const { data: expiring30 } = useQuery({ queryKey: ['chem-expiry-30', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 30), retry: false });
  const { data: expiring90 } = useQuery({ queryKey: ['chem-expiry-90', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 90), retry: false });

  const expired = unwrap(expiredData);
  const within7 = unwrap(expiring7);
  const within30 = unwrap(expiring30);
  const within90 = unwrap(expiring90);
  const retestDue = within90.filter((r: any) => r.retestDate && new Date(r.retestDate) < new Date());

  const buckets = [
    { key: 'expired' as const, label: 'Expired', count: expired.length, color: theme.palette.error.main, bg: alpha(theme.palette.error.main, 0.08) },
    { key: '7d' as const, label: '≤7 days', count: within7.length, color: theme.palette.error.main, bg: alpha(theme.palette.error.main, 0.06) },
    { key: '30d' as const, label: '≤30 days', count: within30.length, color: theme.palette.warning.main, bg: alpha(theme.palette.warning.main, 0.08) },
    { key: '90d' as const, label: '≤90 days', count: within90.length, color: theme.palette.info.main, bg: alpha(theme.palette.info.main, 0.06) },
    { key: 'retest' as const, label: 'Retest Due', count: retestDue.length, color: theme.palette.secondary?.main ?? theme.palette.primary.main, bg: alpha(theme.palette.primary.main, 0.05) },
  ];

  const dataMap: Record<string, any[]> = { expired, '7d': within7, '30d': within30, '90d': within90, retest: retestDue };
  const activeData = dataMap[activeFilter] ?? [];
  const activeBucket = buckets.find((b) => b.key === activeFilter);

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 1.5, mb: 2.5 }}>
        {buckets.map((b) => (
          <Card key={b.key} onClick={() => setActiveFilter(b.key)} sx={{
            p: 2, cursor: 'pointer', textAlign: 'center',
            bgcolor: activeFilter === b.key ? b.bg : 'background.paper',
            border: '2px solid', borderColor: activeFilter === b.key ? b.color : 'transparent',
            transition: 'all 0.15s', '&:hover': { bgcolor: b.bg, borderColor: b.color },
          }}>
            <Typography variant="h4" fontWeight={800} sx={{ color: b.color }}>{b.count}</Typography>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>{b.label}</Typography>
          </Card>
        ))}
      </Box>

      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        {activeBucket && <AccessTime sx={{ fontSize: 18, color: activeBucket.color }} />}
        <Typography variant="subtitle2" fontWeight={700} sx={{ color: activeBucket?.color }}>
          {activeBucket?.label} — {activeData.length} lot{activeData.length !== 1 ? 's' : ''}
        </Typography>
      </Stack>

      {activeData.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <CheckCircle sx={{ fontSize: 40, color: 'success.main', mb: 1 }} />
          <Typography color="text.secondary">No chemicals in this category.</Typography>
        </Box>
      ) : (
        <TableContainer component={Card} sx={{ border: `1px solid ${alpha(activeBucket?.color ?? theme.palette.divider, 0.3)}` }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(activeBucket?.color ?? theme.palette.primary.main, 0.04) }}>
                {['Chemical', 'Lot', 'Vendor', activeFilter === 'retest' ? 'Retest Date' : 'Expiry Date', 'Status', 'Action'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {activeData.map((r: any) => (
                <TableRow key={r.id} hover>
                  <TableCell onClick={() => navigate(`/chemicals/${r.id}`)} sx={{ cursor: 'pointer' }}>
                    <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                  </TableCell>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.vendorLotNumber ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{r.vendor ?? '—'}</Typography></TableCell>
                  <TableCell><ExpiryCell date={activeFilter === 'retest' ? r.retestDate : r.expiryDate} /></TableCell>
                  <TableCell><StatusChip status={r.status} /></TableCell>
                  <TableCell><Button size="small" variant="text" onClick={() => navigate(`/chemicals/${r.id}`)}>View</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

// ── 7. Disposal Tab ──────────────────────────────────────────────────────────
function DisposalTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [requestOpen, setRequestOpen] = useState(false);
  const [selectedRegId, setSelectedRegId] = useState('');
  const [disposalForm, setDisposalForm] = useState(EMPTY_DISPOSAL);
  const [actionDialog, setActionDialog] = useState<{ id: number; action: 'approve' | 'reject' | 'complete' } | null>(null);
  const [remarks, setRemarks] = useState('');

  const { data: disposalsData, isLoading, refetch } = useQuery({
    queryKey: ['chem-disposals', currentBranchId],
    queryFn: () => chemicalsApi.getDisposals(currentBranchId),
    retry: false,
  });
  const { data: stockData } = useQuery({
    queryKey: ['chem-stock', currentBranchId],
    queryFn: () => chemicalsApi.getStock(currentBranchId),
    retry: false,
  });
  const disposals = unwrap(disposalsData);
  const availableForDisposal = unwrap(stockData).filter((r: any) => ['AVAILABLE', 'EXPIRED', 'REJECTED', 'IN_USE'].includes(r.status));

  const invalidate = () => { queryClient.invalidateQueries({ queryKey: ['chem-disposals'] }); refetch(); };

  const requestMutation = useMutation({
    mutationFn: () => chemicalsApi.requestDisposal(Number(selectedRegId), disposalForm),
    onSuccess: () => { setRequestOpen(false); setSelectedRegId(''); setDisposalForm(EMPTY_DISPOSAL); invalidate(); },
  });
  const approveMutation = useMutation({ mutationFn: ({ id, data }: any) => chemicalsApi.approveDisposal(id, data), onSuccess: () => { invalidate(); setActionDialog(null); setRemarks(''); } });
  const rejectMutation = useMutation({ mutationFn: ({ id, data }: any) => chemicalsApi.rejectDisposal(id, data), onSuccess: () => { invalidate(); setActionDialog(null); setRemarks(''); } });
  const completeMutation = useMutation({ mutationFn: ({ id, data }: any) => chemicalsApi.completeDisposal(id, data), onSuccess: () => { invalidate(); setActionDialog(null); setRemarks(''); } });

  const DISPOSAL_COLOR: Record<string, any> = { PENDING: 'warning', APPROVED: 'info', COMPLETED: 'success', REJECTED: 'error' };

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Delete sx={{ color: 'error.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={700}>Disposal Queue</Typography>
          <Chip label={disposals.filter((d: any) => d.status === 'PENDING').length} size="small" color="warning" />
        </Stack>
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
          <Button variant="outlined" color="error" size="small" startIcon={<Add />} onClick={() => setRequestOpen(true)}>Request Disposal</Button>
        </Stack>
      </Stack>

      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.error.main, 0.04) }}>
                {['Chemical', 'Lot', 'Disposal Reason', 'Method', 'Vendor', 'Requested', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {disposals.length === 0 ? (
                <TableRow><TableCell colSpan={8} align="center" sx={{ py: 5, color: 'text.secondary' }}>No disposal requests found.</TableCell></TableRow>
              ) : disposals.map((d: any) => (
                <TableRow key={d.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer', color: 'primary.main' }} onClick={() => navigate(`/chemicals/${d.registrationId}`)}>
                      {d.chemicalName ?? d.registration?.chemicalName ?? '—'}
                    </Typography>
                  </TableCell>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{d.lotNumber ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{d.disposalReason ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{d.disposalMethod ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{d.disposalVendor ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '—'}</Typography></TableCell>
                  <TableCell><Chip label={d.status ?? 'PENDING'} size="small" color={DISPOSAL_COLOR[d.status] ?? 'default'} /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      {d.status === 'PENDING' && (
                        <>
                          <Button size="small" variant="contained" color="warning" onClick={() => { setActionDialog({ id: d.id, action: 'approve' }); setRemarks(''); }}>Approve</Button>
                          <Button size="small" variant="outlined" color="error" onClick={() => { setActionDialog({ id: d.id, action: 'reject' }); setRemarks(''); }}>Reject</Button>
                        </>
                      )}
                      {d.status === 'APPROVED' && (
                        <Button size="small" variant="contained" color="success" onClick={() => { setActionDialog({ id: d.id, action: 'complete' }); setRemarks(''); }}>Complete</Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Request Disposal Dialog */}
      <Dialog open={requestOpen} onClose={() => setRequestOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Request Disposal</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2.5}>
            <Alert severity="warning">Disposal requires QA approval before physical disposal.</Alert>
            <FormControl size="small" fullWidth required>
              <InputLabel>Chemical / Registration</InputLabel>
              <Select value={selectedRegId} label="Chemical / Registration" MenuProps={MENU_PROPS} onChange={(e) => setSelectedRegId(e.target.value)}>
                {availableForDisposal.map((r: any) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.chemicalName ?? r.masterChemical?.name ?? `Reg #${r.id}`} — {r.vendorLotNumber ?? '?'} ({r.status})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField label="Disposal Reason" fullWidth size="small" required multiline minRows={2} value={disposalForm.disposalReason} onChange={(e) => setDisposalForm((p) => ({ ...p, disposalReason: e.target.value }))} />
            <Stack direction="row" spacing={2}>
              <TextField label="Disposal Method" fullWidth size="small" value={disposalForm.disposalMethod} onChange={(e) => setDisposalForm((p) => ({ ...p, disposalMethod: e.target.value }))} placeholder="e.g. Incineration" />
              <TextField label="Disposal Vendor" fullWidth size="small" value={disposalForm.disposalVendor} onChange={(e) => setDisposalForm((p) => ({ ...p, disposalVendor: e.target.value }))} />
            </Stack>
            <TextField label="Notes" fullWidth size="small" multiline minRows={2} value={disposalForm.notes} onChange={(e) => setDisposalForm((p) => ({ ...p, notes: e.target.value }))} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRequestOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={!selectedRegId || !disposalForm.disposalReason.trim() || requestMutation.isPending}
            startIcon={requestMutation.isPending ? <CircularProgress size={16} /> : undefined}
            onClick={() => requestMutation.mutate()}>Submit Request</Button>
        </DialogActions>
      </Dialog>

      {/* Action Dialog */}
      <Dialog open={!!actionDialog} onClose={() => { setActionDialog(null); setRemarks(''); }} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>
          {actionDialog?.action === 'approve' ? 'Approve Disposal' : actionDialog?.action === 'reject' ? 'Reject Disposal' : 'Complete Disposal'}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <TextField label="Remarks" fullWidth multiline minRows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => { setActionDialog(null); setRemarks(''); }}>Cancel</Button>
          <Button variant="contained" color={actionDialog?.action === 'approve' ? 'warning' : actionDialog?.action === 'reject' ? 'error' : 'success'}
            disabled={approveMutation.isPending || rejectMutation.isPending || completeMutation.isPending}
            onClick={() => {
              if (!actionDialog) return;
              const payload = { remarks };
              if (actionDialog.action === 'approve') approveMutation.mutate({ id: actionDialog.id, data: payload });
              else if (actionDialog.action === 'reject') rejectMutation.mutate({ id: actionDialog.id, data: payload });
              else completeMutation.mutate({ id: actionDialog.id, data: payload });
            }}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── 8. Audit Trail Tab ───────────────────────────────────────────────────────
function AuditTrailTab() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['chem-stock', currentBranchId],
    queryFn: () => chemicalsApi.getStock(currentBranchId),
    retry: false,
  });
  const rows = unwrap(data);
  const filtered = rows.filter((r: any) => {
    const q = search.toLowerCase();
    return !q || (r.chemicalName ?? r.masterChemical?.name ?? '').toLowerCase().includes(q) || (r.vendorLotNumber ?? '').toLowerCase().includes(q);
  });

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ p: 2, pb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Timeline sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={700}>Chemical Audit Trail</Typography>
          <Typography variant="caption" color="text.secondary">Click any row to view full audit history</Typography>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <TextField placeholder="Search…" size="small" value={search} onChange={(e) => setSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }} sx={{ width: 220 }} />
          <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
        </Stack>
      </Stack>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Chemical', 'Lot', 'Vendor', 'Receipt Date', 'Current Status', 'Expiry', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>No records found.</TableCell></TableRow>
              ) : filtered.map((r: any) => (
                <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/chemicals/${r.id}`)}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{r.chemicalName ?? r.masterChemical?.name ?? '—'}</Typography>
                  </TableCell>
                  <TableCell><Typography sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.vendorLotNumber ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{r.vendor ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{r.receiptDate ? new Date(r.receiptDate).toLocaleDateString() : '—'}</Typography></TableCell>
                  <TableCell><StatusChip status={r.status} /></TableCell>
                  <TableCell><ExpiryCell date={r.expiryDate} /></TableCell>
                  <TableCell>
                    <Button size="small" variant="text" startIcon={<ManageSearch sx={{ fontSize: 16 }} />}
                      onClick={(e) => { e.stopPropagation(); navigate(`/chemicals/${r.id}`); }}>
                      Audit
                    </Button>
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

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ChemicalsPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const [tab, setTab] = useState(0);

  const { data: qaData } = useQuery({ queryKey: ['chem-qa', currentBranchId], queryFn: () => chemicalsApi.getRegistrations(currentBranchId, 'QA_REVIEW_PENDING'), retry: false });
  const { data: disposalsData } = useQuery({ queryKey: ['chem-disposals', currentBranchId], queryFn: () => chemicalsApi.getDisposals(currentBranchId), retry: false });
  const { data: expiry30 } = useQuery({ queryKey: ['chem-expiry-30', currentBranchId], queryFn: () => chemicalsApi.expiringInBranch(currentBranchId, 30), retry: false });

  const qaCount = unwrap(qaData).length;
  const disposalPendingCount = unwrap(disposalsData).filter((d: any) => d.status === 'PENDING').length;
  const expiryCount = unwrap(expiry30).length;

  const TABS = [
    { label: 'Dashboard', icon: <Assessment sx={{ fontSize: 16 }} /> },
    { label: 'Chemical Master', icon: <Science sx={{ fontSize: 16 }} /> },
    { label: 'Receipt / Registration', icon: <LocalShipping sx={{ fontSize: 16 }} /> },
    { label: qaCount > 0 ? `QA Release (${qaCount})` : 'QA Release', icon: <VerifiedUser sx={{ fontSize: 16 }} /> },
    { label: 'Stock / Containers', icon: <Inventory2 sx={{ fontSize: 16 }} /> },
    { label: expiryCount > 0 ? `Expiry / Retest (${expiryCount})` : 'Expiry / Retest', icon: <AccessTime sx={{ fontSize: 16 }} /> },
    { label: disposalPendingCount > 0 ? `Disposal (${disposalPendingCount})` : 'Disposal', icon: <Dangerous sx={{ fontSize: 16 }} /> },
    { label: 'Audit Trail', icon: <Timeline sx={{ fontSize: 16 }} /> },
  ];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 3, justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Chemicals & Reagents</Typography>
          <Typography variant="body2" color="text.secondary">Full lifecycle — receipt, QA release, stock tracking, disposal.</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <Biotech sx={{ color: 'primary.main', fontSize: 22 }} />
          <Typography variant="body2" color="text.secondary" fontWeight={600}>Chemical Module</Typography>
        </Stack>
      </Stack>

      <Card>
        <Box sx={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
            sx={{ px: 1, '& .MuiTab-root': { minHeight: 48, fontSize: 12.5, fontWeight: 600, textTransform: 'none', gap: 0.5 } }}>
            {TABS.map((t) => (
              <Tab key={t.label} label={t.label} icon={t.icon} iconPosition="start" />
            ))}
          </Tabs>
        </Box>
        {tab === 0 && <DashboardTab />}
        {tab === 1 && <MasterTab />}
        {tab === 2 && <ReceiptTab />}
        {tab === 3 && <QAQueueTab />}
        {tab === 4 && <StockContainersTab />}
        {tab === 5 && <ExpiryRetestTab />}
        {tab === 6 && <DisposalTab />}
        {tab === 7 && <AuditTrailTab />}
      </Card>
    </Box>
  );
}
