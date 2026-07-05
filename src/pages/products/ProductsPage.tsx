import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, Typography, Button, Chip, Stack, TextField,
  CircularProgress, Alert, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, alpha, useTheme, MenuItem, Select,
  FormControl, InputLabel, Table, TableBody, TableCell,
  TableHead, TableRow, Menu, Tooltip, InputAdornment,
  Tab, Tabs, Divider,
} from '@mui/material';
import Autocomplete from '@mui/material/Autocomplete';
import {
  Add, Search, Refresh, MedicalServices, MoreVert, Close,
  OpenInNew, Archive, Replay, Block, History,
  CheckCircle, HourglassEmpty, Inventory2, Warning,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

type ProductStatus = 'DRAFT' | 'ACTIVE' | 'DISCONTINUED' | 'RETIRED' | 'ARCHIVED';

interface Product {
  id: number;
  code: string;
  name: string;
  category: string;
  productType: string;
  dosageForm: string;
  strength: string;
  market: string;
  currentSpec: string;
  status: ProductStatus;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary' }> = {
  DRAFT:         { label: 'Draft',         color: 'default'  },
  ACTIVE:        { label: 'Active',        color: 'success'  },
  DISCONTINUED:  { label: 'Discontinued',  color: 'warning'  },
  RETIRED:       { label: 'Retired',       color: 'error'    },
  ARCHIVED:      { label: 'Archived',      color: 'info'     },
  UNDER_REVIEW:  { label: 'Under Review',  color: 'warning'  },
  APPROVED:      { label: 'Approved',      color: 'success'  },
};

const TABS = [
  { label: 'All',      key: 'all',      filter: () => true },
  { label: 'Active',   key: 'active',   filter: (p: Product) => p.status === 'ACTIVE' },
  { label: 'Retired',  key: 'retired',  filter: (p: Product) => p.status === 'RETIRED' },
  { label: 'Archived', key: 'archived', filter: (p: Product) => p.status === 'ARCHIVED' },
];

const PRODUCT_TYPES = ['Drug Product', 'Drug Substance', 'Intermediate', 'In-Process', 'Raw Material', 'Reference Standard', 'Placebo'];
const DOSAGE_FORMS  = ['Tablet', 'Capsule', 'Suspension', 'Injection', 'Cream', 'Ointment', 'Gel', 'Lotion', 'Patch', 'Powder', 'Granules', 'Solution', 'Syrup', 'Drops', 'Emulsion', 'Suppository', 'Aerosol', 'Other'];
const CATEGORIES    = ['Finished Product', 'Raw Material', 'Packing Material', 'Reference Standard', 'Biological', 'Biosimilar'];
const MARKETS       = ['US', 'EU', 'India', 'Canada', 'Australia', 'Japan', 'China', 'Global', 'ROW'];
const STRENGTH_UOMS = ['mg', 'mg/mL', 'mg/g', 'µg', 'µg/mL', 'IU', 'IU/mL', '%w/v', '%w/w', 'mEq', 'mmol', 'g', 'g/L'];

// ─── Actions Menu ─────────────────────────────────────────────────────────────
function ProductActionsMenu({ product, onRetire, onArchive, onReactivate }: {
  product: Product;
  onRetire: () => void;
  onArchive: () => void;
  onReactivate: () => void;
}) {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);

  return (
    <>
      <IconButton size="small" onClick={(e) => { e.stopPropagation(); setAnchor(e.currentTarget); }}>
        <MoreVert sx={{ fontSize: 18 }} />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onClick={(e) => e.stopPropagation()}
        slotProps={{ paper: { sx: { minWidth: 190, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' } } }}
      >
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(product.id)) navigate(`/products/${product.id}`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <OpenInNew sx={{ fontSize: 16 }} /> Open Product
        </MenuItem>
        <Divider />
        {product.status === 'ACTIVE' && (
          <MenuItem onClick={() => { setAnchor(null); onRetire(); }} sx={{ fontSize: 13, gap: 1.5, color: 'error.main' }}>
            <Block sx={{ fontSize: 16 }} /> Retire Product
          </MenuItem>
        )}
        {(product.status === 'ACTIVE' || product.status === 'RETIRED') && (
          <MenuItem onClick={() => { setAnchor(null); onArchive(); }} sx={{ fontSize: 13, gap: 1.5 }}>
            <Archive sx={{ fontSize: 16 }} /> Archive Product
          </MenuItem>
        )}
        {product.status === 'ARCHIVED' && (
          <MenuItem onClick={() => { setAnchor(null); onReactivate(); }} sx={{ fontSize: 13, gap: 1.5, color: 'success.main' }}>
            <Replay sx={{ fontSize: 16 }} /> Reactivate Product
          </MenuItem>
        )}
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(product.id)) navigate(`/products/${product.id}?tab=audit`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <History sx={{ fontSize: 16 }} /> Audit Trail
        </MenuItem>
      </Menu>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ProductsPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState(0);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDosage, setFilterDosage] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{ action: 'retire' | 'archive' | 'reactivate'; product: Product } | null>(null);
  const [reason, setReason] = useState('');
  const [form, setForm] = useState({
    name: '', code: '', category: '', productType: 'Drug Product',
    dosageForm: '', strengthValue: '', strengthUom: 'mg', markets: [] as string[], description: '',
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['products', currentBranchId],
    queryFn: () => productsApi.list(currentBranchId),
    retry: false,
  });

  const raw: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  })();

  const products: Product[] = raw.map((p: any) => ({
    id: Number(p.id ?? p.productId ?? p.product_id),
    code: p.code ?? p.productCode ?? `PROD-${p.id ?? p.productId}`,
    name: p.name ?? 'Untitled',
    category: p.category ?? '—',
    productType: p.productType ?? p.type ?? '—',
    dosageForm: p.dosageForm ?? '—',
    strength: p.strength ?? '—',
    market: p.market ?? '—',
    currentSpec: p.currentSpecVersion ?? p.specVersion ?? p.specification?.version ?? '—',
    status: (p.status ?? 'DRAFT') as ProductStatus,
    createdAt: p.createdAt?.split('T')[0] ?? '—',
  }));

  const counts = {
    all:           products.length,
    active:        products.filter((p) => p.status === 'ACTIVE').length,
    retired:       products.filter((p) => p.status === 'RETIRED').length,
    archived:      products.filter((p) => p.status === 'ARCHIVED').length,
    pendingSpec:   products.filter((p) => p.status === 'ACTIVE' && p.currentSpec === '—').length,
    noSpec:        products.filter((p) => p.currentSpec === '—').length,
  };

  const filtered = products
    .filter(TABS[activeTab].filter)
    .filter((p) =>
      (!search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
      ) &&
      (!filterCategory || p.category === filterCategory) &&
      (!filterType     || p.productType === filterType) &&
      (!filterDosage   || p.dosageForm === filterDosage) &&
      (!filterStatus   || p.status === filterStatus)
    );

  const openProduct = (id: number) => {
    if (!Number.isFinite(id)) return;
    navigate(`/products/${id}`);
  };

  const createMutation = useMutation({
    mutationFn: () => productsApi.create({
      name: form.name,
      code: form.code.toUpperCase().replace(/\s+/g, '-'),
      category: form.category,
      productType: form.productType,
      dosageForm: form.dosageForm,
      strength: form.strengthValue ? `${form.strengthValue} ${form.strengthUom}` : '',
      market: form.markets.join(', '),
      description: form.description,
    }, currentBranchId),
    onSuccess: (response) => {
      const payload = (response as any)?.data ?? response;
      const newId = Number(payload?.id ?? payload?.productId ?? payload?.product_id);
      setCreateOpen(false);
      setForm({ name: '', code: '', category: '', productType: 'Drug Product', dosageForm: '', strengthValue: '', strengthUom: 'mg', markets: [], description: '' });
      queryClient.invalidateQueries({ queryKey: ['products', currentBranchId] });
      if (Number.isFinite(newId)) navigate(`/products/${newId}`);
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: ({ action, id }: { action: string; id: number }) => {
      if (action === 'retire')     return productsApi.update(id, { status: 'RETIRED',   retirementReason: reason }, currentBranchId);
      if (action === 'archive')    return productsApi.update(id, { status: 'ARCHIVED' }, currentBranchId);
      return productsApi.update(id, { status: 'ACTIVE' }, currentBranchId);
    },
    onSuccess: () => {
      setConfirmDialog(null);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['products', currentBranchId] });
    },
  });

  const CONFIRM_CONFIG = {
    retire:     { title: 'Retire Product', color: 'error.main', label: 'Retire', icon: <Block /> },
    archive:    { title: 'Archive Product', color: 'text.primary', label: 'Archive', icon: <Archive /> },
    reactivate: { title: 'Reactivate Product', color: 'success.main', label: 'Reactivate', icon: <Replay /> },
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Products</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Pharmaceutical products — specifications, methods, and testing workflows
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Tooltip title="Reload"><IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton></Tooltip>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
            Register Product
          </Button>
        </Stack>
      </Stack>

      {isError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load products from server.</Alert>}

      {/* KPI Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mb: 3 }}>
        {[
          { label: 'Active Products',              count: counts.active,      icon: <CheckCircle sx={{ fontSize: 22 }} />,    color: theme.palette.success.main },
          { label: 'Pending Specifications',        count: counts.pendingSpec,  icon: <Warning sx={{ fontSize: 22 }} />,        color: theme.palette.warning.main },
          { label: 'Products Without Specification',count: counts.noSpec,       icon: <HourglassEmpty sx={{ fontSize: 22 }} />, color: theme.palette.error.light },
          { label: 'Retired',                       count: counts.retired,      icon: <Block sx={{ fontSize: 22 }} />,          color: theme.palette.error.main },
          { label: 'Archived',                      count: counts.archived,     icon: <Archive sx={{ fontSize: 22 }} />,        color: theme.palette.info.main },
          { label: 'Methods Due Review',            count: 0,                   icon: <Inventory2 sx={{ fontSize: 22 }} />,     color: theme.palette.warning.dark },
        ].map((stat) => (
          <Card key={stat.label} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha(stat.color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                {stat.icon}
              </Box>
              <Box>
                <Typography variant="h5" fontWeight={700}>{stat.count}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3, display: 'block' }}>{stat.label}</Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Box>

      {/* Table card */}
      <Card>
        {/* Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ minHeight: 44 }}>
            {TABS.map((t) => (
              <Tab key={t.key} label={`${t.label} (${counts[t.key as keyof typeof counts]})`} sx={{ minHeight: 44, py: 0, fontSize: 13 }} />
            ))}
          </Tabs>
        </Box>

        {/* Search + filters */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap' }}>
          <TextField
            placeholder="Search by name, code, or category..."
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: { xs: '100%', sm: 260 } }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }}
          />
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <Select displayEmpty value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}
              renderValue={(v) => v || 'Category'} sx={{ fontSize: 13 }}>
              <MenuItem value=""><em>All Categories</em></MenuItem>
              {CATEGORIES.map((c) => <MenuItem key={c} value={c} sx={{ fontSize: 13 }}>{c}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <Select displayEmpty value={filterType} onChange={(e) => setFilterType(e.target.value)}
              renderValue={(v) => v || 'Product Type'} sx={{ fontSize: 13 }}>
              <MenuItem value=""><em>All Types</em></MenuItem>
              {PRODUCT_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ fontSize: 13 }}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <Select displayEmpty value={filterDosage} onChange={(e) => setFilterDosage(e.target.value)}
              renderValue={(v) => v || 'Dosage Form'} sx={{ fontSize: 13 }}>
              <MenuItem value=""><em>All Forms</em></MenuItem>
              {DOSAGE_FORMS.map((d) => <MenuItem key={d} value={d} sx={{ fontSize: 13 }}>{d}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 110 }}>
            <Select displayEmpty value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
              renderValue={(v) => v || 'Status'} sx={{ fontSize: 13 }}>
              <MenuItem value=""><em>All Statuses</em></MenuItem>
              {['DRAFT', 'ACTIVE', 'RETIRED', 'ARCHIVED'].map((s) => <MenuItem key={s} value={s} sx={{ fontSize: 13 }}>{s}</MenuItem>)}
            </Select>
          </FormControl>
          {(filterCategory || filterType || filterDosage || filterStatus) && (
            <Button size="small" variant="text" onClick={() => { setFilterCategory(''); setFilterType(''); setFilterDosage(''); setFilterStatus(''); }}
              sx={{ fontSize: 12, px: 1 }}>
              Clear filters
            </Button>
          )}
        </Stack>

        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>
        ) : filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <MedicalServices sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
            <Typography color="text.secondary">
              {search ? 'No products match your search.' : 'No products in this category.'}
            </Typography>
            <Button variant="outlined" sx={{ mt: 2 }} startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Register First Product
            </Button>
          </Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Code', 'Product Name', 'Category', 'Dosage Form', 'Strength', 'Current Spec', 'Status', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((p) => {
                  const statusCfg = STATUS_CONFIG[p.status] ?? { label: p.status, color: 'default' as const };
                  return (
                    <TableRow
                      key={p.id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => openProduct(p.id)}
                    >
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>{p.code}</Typography>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>{p.name}</Typography>
                        {p.productType !== '—' && (
                          <Typography variant="caption" color="text.secondary">{p.productType}</Typography>
                        )}
                      </TableCell>
                      <TableCell><Typography variant="body2">{p.category}</Typography></TableCell>
                      <TableCell><Typography variant="body2">{p.dosageForm}</Typography></TableCell>
                      <TableCell><Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>{p.strength}</Typography></TableCell>
                      <TableCell>
                        {p.currentSpec === '—' ? (
                          <Chip label="No Spec" size="small" color="warning" sx={{ height: 20, fontSize: 11 }} />
                        ) : (
                          <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600, color: 'success.main' }}>{p.currentSpec}</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <ProductActionsMenu
                          product={p}
                          onRetire={() => setConfirmDialog({ action: 'retire', product: p })}
                          onArchive={() => setConfirmDialog({ action: 'archive', product: p })}
                          onReactivate={() => setConfirmDialog({ action: 'reactivate', product: p })}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      {/* Register Product Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <MedicalServices sx={{ color: 'primary.main' }} />
            <Typography fontWeight={700}>Register Product</Typography>
          </Stack>
          <IconButton size="small" onClick={() => setCreateOpen(false)}><Close /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Stack spacing={2.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="Product Name *" fullWidth size="small"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Budesonide Suspension" />
              <TextField label="Product Code *" fullWidth size="small"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase().replace(/\s+/g, '-') }))}
                placeholder="e.g., BUD-001"
                helperText="Spaces auto-converted to dashes" />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Autocomplete
                size="small"
                fullWidth
                options={CATEGORIES}
                value={form.category || null}
                onChange={(_, v) => setForm((p) => ({ ...p, category: v ?? '' }))}
                ListboxProps={{ style: { maxHeight: 220 } }}
                renderInput={(params) => <TextField {...params} label="Category *" />}
              />
              <Autocomplete
                size="small"
                fullWidth
                options={PRODUCT_TYPES}
                value={form.productType || null}
                onChange={(_, v) => setForm((p) => ({ ...p, productType: v ?? '' }))}
                ListboxProps={{ style: { maxHeight: 220 } }}
                renderInput={(params) => <TextField {...params} label="Product Type *" />}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Autocomplete
                size="small"
                fullWidth
                options={DOSAGE_FORMS}
                value={form.dosageForm || null}
                onChange={(_, v) => setForm((p) => ({ ...p, dosageForm: v ?? '' }))}
                ListboxProps={{ style: { maxHeight: 220 } }}
                renderInput={(params) => <TextField {...params} label="Dosage Form" />}
              />
              <Autocomplete
                multiple
                size="small"
                fullWidth
                options={MARKETS}
                value={form.markets}
                onChange={(_, value) => setForm((p) => ({ ...p, markets: value }))}
                disableCloseOnSelect
                ListboxProps={{ style: { maxHeight: 220 } }}
                renderInput={(params) => <TextField {...params} label="Regulatory Markets" />}
              />
            </Stack>
            {/* Strength Value + Unit */}
            <Stack direction="row" spacing={1.5}>
              <TextField label="Strength Value" size="small" sx={{ flex: 1 }}
                value={form.strengthValue}
                onChange={(e) => setForm((p) => ({ ...p, strengthValue: e.target.value }))}
                placeholder="e.g., 0.5" />
              <Autocomplete
                size="small"
                sx={{ width: 160 }}
                options={STRENGTH_UOMS}
                value={form.strengthUom || null}
                onChange={(_, v) => setForm((p) => ({ ...p, strengthUom: v ?? 'mg' }))}
                ListboxProps={{ style: { maxHeight: 220 } }}
                renderInput={(params) => <TextField {...params} label="Strength Unit" />}
              />
            </Stack>
            <TextField label="Description" fullWidth multiline minRows={4} size="small"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              !form.name.trim() ||
              !form.code.trim() ||
              !form.category ||
              !form.productType ||
              createMutation.isPending
            }
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={() => createMutation.mutate()}
          >
            Register
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm lifecycle dialog */}
      {confirmDialog && (() => {
        const cfg = CONFIRM_CONFIG[confirmDialog.action];
        return (
          <Dialog open onClose={() => setConfirmDialog(null)} maxWidth="xs" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography fontWeight={700} sx={{ color: cfg.color }}>{cfg.title}</Typography>
              <IconButton size="small" onClick={() => setConfirmDialog(null)}><Close /></IconButton>
            </DialogTitle>
            <DialogContent sx={{ pt: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {confirmDialog.action === 'retire' && 'Retiring a product prevents new samples and worksheets from being created. Historical data is preserved.'}
                {confirmDialog.action === 'archive' && 'Archiving hides the product from normal operations. It is only visible under the Archived tab.'}
                {confirmDialog.action === 'reactivate' && 'This will reactivate the product and allow new samples and worksheets to be created again.'}
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                Product: <strong>{confirmDialog.product.name}</strong> ({confirmDialog.product.code})
              </Typography>
              {confirmDialog.action === 'retire' && (
                <TextField
                  label="Reason for retirement"
                  fullWidth size="small" multiline minRows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Product discontinued by manufacturer"
                />
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
              <Button variant="outlined" onClick={() => setConfirmDialog(null)}>Cancel</Button>
              <Button
                variant="contained"
                color={confirmDialog.action === 'retire' ? 'error' : confirmDialog.action === 'reactivate' ? 'success' : 'primary'}
                startIcon={lifecycleMutation.isPending ? <CircularProgress size={16} /> : cfg.icon}
                disabled={lifecycleMutation.isPending}
                onClick={() => lifecycleMutation.mutate({ action: confirmDialog.action, id: confirmDialog.product.id })}
              >
                {cfg.label}
              </Button>
            </DialogActions>
          </Dialog>
        );
      })()}
    </Box>
  );
}
