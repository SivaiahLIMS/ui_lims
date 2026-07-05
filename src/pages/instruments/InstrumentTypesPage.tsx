import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Tabs, Tab, alpha, useTheme, Switch, FormControlLabel,
  Tooltip, Divider, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import {
  Add, Search, Refresh, Edit, Delete, Science,
  CheckCircle, Category, ArrowForward,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { instrumentTypesApi, instrumentCategoriesApi } from '../../api/endpoints';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

interface InstrumentType {
  id: number;
  categoryId: number;
  typeCode: string;
  typeName: string;
  description: string;
  isActive: boolean;
  category?: { id: number; categoryCode: string; categoryName: string };
}

interface Category {
  id: number;
  categoryCode: string;
  categoryName: string;
  isActive: boolean;
}

const EMPTY_FORM = {
  categoryId: '' as string | number,
  typeCode: '',
  typeName: '',
  description: '',
  isActive: true,
};

type Form = typeof EMPTY_FORM;
type FormErrors = Partial<Record<'categoryId' | 'typeCode' | 'typeName', string>>;

function validate(f: Form): FormErrors {
  const e: FormErrors = {};
  if (!f.categoryId) e.categoryId = 'Category is required';
  if (!f.typeCode.trim()) e.typeCode = 'Type code is required';
  else if (!/^[A-Z0-9_-]{1,50}$/i.test(f.typeCode.trim())) e.typeCode = 'Only letters, numbers, _ and - allowed';
  if (!f.typeName.trim()) e.typeName = 'Type name is required';
  return e;
}

export default function InstrumentTypesPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | ''>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<InstrumentType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InstrumentType | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>({});
  const [serverError, setServerError] = useState('');

  const { data: typesData, isLoading, isError, refetch } = useQuery({
    queryKey: ['instrument-types'],
    queryFn: () => instrumentTypesApi.list(),
    retry: false,
  });

  const categoriesQuery = useQuery({
    queryKey: ['instrument-categories'],
    queryFn: () => instrumentCategoriesApi.list(),
  });

  const rawTypes: any = typesData;
  const rows: InstrumentType[] = Array.isArray(rawTypes)
    ? rawTypes
    : (rawTypes as any)?.content ?? (rawTypes as any)?.data ?? [];

  const categories: Category[] = Array.isArray(categoriesQuery.data)
    ? categoriesQuery.data
    : (categoriesQuery.data as any)?.content ?? (categoriesQuery.data as any)?.data ?? [];

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const matchSearch = !q
      || r.typeCode.toLowerCase().includes(q)
      || r.typeName.toLowerCase().includes(q)
      || (r.category?.categoryName ?? '').toLowerCase().includes(q);
    const matchCat = !categoryFilter || r.categoryId === categoryFilter;
    if (tab === 1) return matchSearch && matchCat && r.isActive;
    if (tab === 2) return matchSearch && matchCat && !r.isActive;
    return matchSearch && matchCat;
  });

  const createMutation = useMutation({
    mutationFn: () => instrumentTypesApi.create({
      categoryId: Number(form.categoryId),
      typeCode: form.typeCode.trim().toUpperCase(),
      typeName: form.typeName.trim(),
      description: form.description.trim(),
      isActive: form.isActive,
    }),
    onSuccess: () => {
      setCreateOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['instrument-types'] });
    },
    onError: () => setServerError('Failed to create instrument type. Code may already exist.'),
  });

  const updateMutation = useMutation({
    mutationFn: () => instrumentTypesApi.update(editTarget!.id, {
      categoryId: Number(form.categoryId),
      typeCode: form.typeCode.trim().toUpperCase(),
      typeName: form.typeName.trim(),
      description: form.description.trim(),
      isActive: form.isActive,
    }),
    onSuccess: () => {
      setEditTarget(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['instrument-types'] });
    },
    onError: () => setServerError('Failed to update instrument type.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => instrumentTypesApi.delete(deleteTarget!.id),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['instrument-types'] });
    },
    onError: () => setServerError('Cannot deactivate — this type may be in use.'),
  });

  function resetForm() {
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched({});
    setServerError('');
  }

  function setField<K extends keyof Form>(key: K, value: Form[K]) {
    const next = { ...form, [key]: value };
    setForm(next);
    if (touched[key]) {
      const errs = validate(next);
      setErrors((p) => ({ ...p, [key]: errs[key] ?? '' }));
    }
  }

  function touchField(key: keyof Form) {
    setTouched((p) => ({ ...p, [key]: true }));
    const errs = validate(form);
    setErrors((p) => ({ ...p, [key]: errs[key] ?? '' }));
  }

  function handleSubmit(mode: 'create' | 'edit') {
    setTouched({ categoryId: true, typeCode: true, typeName: true });
    const errs = validate(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setServerError('');
    mode === 'create' ? createMutation.mutate() : updateMutation.mutate();
  }

  function openEdit(t: InstrumentType) {
    setForm({
      categoryId: t.categoryId,
      typeCode: t.typeCode,
      typeName: t.typeName,
      description: t.description ?? '',
      isActive: t.isActive,
    });
    setErrors({});
    setTouched({});
    setServerError('');
    setEditTarget(t);
  }

  function closeCreate() { setCreateOpen(false); resetForm(); }
  function closeEdit() { setEditTarget(null); resetForm(); }

  const isPending = createMutation.isPending || updateMutation.isPending;
  const activeCount = rows.filter((r) => r.isActive).length;
  const inactiveCount = rows.filter((r) => !r.isActive).length;

  // Group count by category for stat display
  const categoryCount = new Set(rows.map((r) => r.categoryId)).size;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* Fixed header */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Instrument Types" />

        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={2}
          sx={{ mb: 2, justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Instrument Types</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Specific instrument families within each category (e.g., HPLC, FTIR, Analytical Balance).
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Add Type
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 2, mb: 2 }}>
          {[
            { l: 'Total Types', v: rows.length, c: theme.palette.primary.main, icon: <Science /> },
            { l: 'Active', v: activeCount, c: theme.palette.success.main, icon: <CheckCircle /> },
            { l: 'Inactive', v: inactiveCount, c: theme.palette.text.disabled, icon: <Science /> },
            { l: 'Categories Used', v: categoryCount, c: theme.palette.warning.main, icon: <Category /> },
          ].map((s) => (
            <Card key={s.l} sx={{ p: 2 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{
                  width: 36, height: 36, borderRadius: 2, bgcolor: alpha(s.c, 0.1),
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.c,
                }}>
                  {s.icon}
                </Box>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>{s.v}</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.l}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>
      </Box>

      {/* Scrollable table */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pb: 3, pt: 2, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <Box sx={{ flexShrink: 0, px: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ minHeight: 44 }}>
              <Tab label={`All (${rows.length})`} sx={{ minHeight: 44, fontSize: 13 }} />
              <Tab label={`Active (${activeCount})`} sx={{ minHeight: 44, fontSize: 13 }} />
              <Tab label={`Inactive (${inactiveCount})`} sx={{ minHeight: 44, fontSize: 13 }} />
            </Tabs>
          </Box>

          <Box sx={{ flexShrink: 0, p: 2, borderBottom: `1px solid ${theme.palette.divider}`, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              placeholder="Search by code, name or category…"
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }}
              sx={{ width: 300 }}
            />
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Filter by Category</InputLabel>
              <Select
                value={categoryFilter}
                label="Filter by Category"
                onChange={(e) => setCategoryFilter(e.target.value as number | '')}
              >
                <MenuItem value="">All Categories</MenuItem>
                {categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.categoryCode} — {c.categoryName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load instrument types.</Alert>}

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <TypesTableBody
              filtered={filtered}
              onEdit={openEdit}
              onDelete={(t) => setDeleteTarget(t)}
            />
          )}
        </Card>
      </Box>

      {/* Create Dialog */}
      <TypeFormDialog
        open={createOpen}
        mode="create"
        form={form}
        errors={errors}
        serverError={serverError}
        isPending={isPending}
        categories={categories}
        setField={setField}
        touchField={touchField}
        onSubmit={() => handleSubmit('create')}
        onClose={closeCreate}
      />

      {/* Edit Dialog */}
      <TypeFormDialog
        open={!!editTarget}
        mode="edit"
        form={form}
        errors={errors}
        serverError={serverError}
        isPending={isPending}
        categories={categories}
        setField={setField}
        touchField={touchField}
        onSubmit={() => handleSubmit('edit')}
        onClose={closeEdit}
        editCode={editTarget?.typeCode}
      />

      {/* Delete Confirm */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Deactivate Instrument Type</DialogTitle>
        <DialogContent>
          {serverError && <Alert severity="error" sx={{ mb: 2 }}>{serverError}</Alert>}
          <Typography variant="body2" color="text.secondary">
            Are you sure you want to deactivate <strong>{deleteTarget?.typeName}</strong>?
            It will no longer appear in instrument registration or onboarding template dropdowns.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained" color="error"
            disabled={deleteMutation.isPending}
            startIcon={deleteMutation.isPending ? <CircularProgress size={16} /> : <Delete />}
            onClick={() => deleteMutation.mutate()}
          >
            Deactivate
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ─── TABLE BODY ───────────────────────────────────────────────────────────────
function TypesTableBody({
  filtered,
  onEdit,
  onDelete,
}: {
  filtered: InstrumentType[];
  onEdit: (t: InstrumentType) => void;
  onDelete: (t: InstrumentType) => void;
}) {
  const theme = useTheme();
  const { paged, page, totalPages, pageSize, sort, setPage, setPageSize, handleSort } =
    useSortedPaginated(filtered, 'typeCode');

  return (
    <>
      <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <SortableCell label="Type Code"  field="typeCode"  sort={sort} onSort={handleSort} width={140} />
              <SortableCell label="Type Name"  field="typeName"  sort={sort} onSort={handleSort} />
              <TableCell sx={{ fontWeight: 700, width: 200 }}>Category</TableCell>
              <SortableCell label="Description" field="description" sort={sort} onSort={handleSort} />
              <SortableCell label="Status"     field="isActive"  sort={sort} onSort={handleSort} width={110} />
              <TableCell sx={{ fontWeight: 700, width: 100 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  No instrument types found
                </TableCell>
              </TableRow>
            ) : paged.map((t) => (
              <TableRow key={t.id} hover sx={{ '& td': { py: 1.5 } }}>
                <TableCell>
                  <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: theme.palette.primary.main }}>
                    {t.typeCode}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight={600}>{t.typeName}</Typography>
                </TableCell>
                <TableCell>
                  {t.category ? (
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Chip
                        label={t.category.categoryCode}
                        size="small"
                        sx={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, bgcolor: alpha(theme.palette.primary.main, 0.08), color: 'primary.main' }}
                      />
                      <ArrowForward sx={{ fontSize: 12, color: 'text.disabled' }} />
                      <Typography variant="caption" color="text.secondary">{t.category.categoryName}</Typography>
                    </Stack>
                  ) : (
                    <Typography variant="caption" color="text.disabled">—</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 240 }}>
                    {t.description || '—'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={t.isActive ? 'Active' : 'Inactive'}
                    size="small"
                    color={t.isActive ? 'success' : 'default'}
                  />
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="Edit type">
                      <IconButton size="small" onClick={() => onEdit(t)} sx={{ color: 'primary.main' }}>
                        <Edit sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={!t.isActive ? 'Already inactive' : 'Deactivate type'}>
                      <span>
                        <IconButton
                          size="small"
                          disabled={!t.isActive}
                          onClick={() => onDelete(t)}
                          sx={{ color: !t.isActive ? 'text.disabled' : 'error.main' }}
                        >
                          <Delete sx={{ fontSize: 18 }} />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <PaginationBar
        page={page} pageSize={pageSize} totalPages={totalPages} total={filtered.length}
        onPage={setPage} onPageSize={setPageSize}
        firstCode={paged[0]?.typeCode} lastCode={paged[paged.length - 1]?.typeCode}
        entityLabel="types"
      />
    </>
  );
}

// ─── FORM DIALOG ──────────────────────────────────────────────────────────────
interface TypeFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  form: Form;
  errors: FormErrors;
  serverError: string;
  isPending: boolean;
  categories: Category[];
  editCode?: string;
  setField: <K extends keyof Form>(key: K, value: Form[K]) => void;
  touchField: (key: keyof Form) => void;
  onSubmit: () => void;
  onClose: () => void;
}

function TypeFormDialog({
  open, mode, form, errors, serverError, isPending, categories,
  editCode, setField, touchField, onSubmit, onClose,
}: TypeFormDialogProps) {
  const theme = useTheme();
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Science color="primary" />
        {mode === 'create' ? 'Add Instrument Type' : (
          <>
            Edit Type —{' '}
            <Typography component="span" sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 16, color: 'primary.main' }}>
              {editCode}
            </Typography>
          </>
        )}
      </DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        {serverError && <Alert severity="error" sx={{ mb: 2 }}>{serverError}</Alert>}

        {/* Hierarchy hint */}
        <Box sx={{ mb: 2.5, p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.04), borderRadius: 1, border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Category sx={{ fontSize: 16, color: 'primary.main' }} />
            <Typography variant="caption" color="primary.main" fontWeight={600}>
              Instrument Category &rarr; Instrument Type &rarr; Manufacturer &rarr; Model &rarr; Instrument
            </Typography>
          </Stack>
        </Box>

        <Stack spacing={2.5}>
          <FormControl size="small" required error={!!errors.categoryId}>
            <InputLabel>Instrument Category</InputLabel>
            <Select
              value={form.categoryId}
              label="Instrument Category"
              onChange={(e) => setField('categoryId', e.target.value)}
              onBlur={() => touchField('categoryId')}
            >
              {categories.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: 'primary.main' }}>
                      {c.categoryCode}
                    </Typography>
                    <Typography variant="body2">— {c.categoryName}</Typography>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
            {errors.categoryId && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>{errors.categoryId}</Typography>
            )}
          </FormControl>

          <Stack direction="row" spacing={2}>
            <TextField
              label="Type Code"
              required
              sx={{ width: 160 }}
              size="small"
              value={form.typeCode}
              onChange={(e) => setField('typeCode', e.target.value.toUpperCase())}
              onBlur={() => touchField('typeCode')}
              error={!!errors.typeCode}
              helperText={errors.typeCode || 'e.g. HPLC, FTIR, UV-VIS'}
              inputProps={{ style: { fontFamily: 'monospace', fontWeight: 700 } }}
            />
            <TextField
              label="Type Name"
              required
              sx={{ flex: 1 }}
              size="small"
              value={form.typeName}
              onChange={(e) => setField('typeName', e.target.value)}
              onBlur={() => touchField('typeName')}
              error={!!errors.typeName}
              helperText={errors.typeName || 'Full descriptive name'}
            />
          </Stack>

          <TextField
            label="Description"
            size="small"
            multiline
            rows={2}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            helperText="Optional — describe the instrument family, typical use, or qualification requirements"
          />

          <Divider />

          <FormControlLabel
            control={
              <Switch
                checked={form.isActive}
                onChange={(e) => setField('isActive', e.target.checked)}
                size="small"
              />
            }
            label={
              <Box>
                <Typography variant="body2" fontWeight={600}>Active</Typography>
                <Typography variant="caption" color="text.secondary">
                  Inactive types are hidden from instrument registration and onboarding template dropdowns
                </Typography>
              </Box>
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={isPending}
          startIcon={isPending ? <CircularProgress size={16} /> : (mode === 'create' ? <Add /> : <Edit />)}
          onClick={onSubmit}
        >
          {mode === 'create' ? 'Create Type' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
