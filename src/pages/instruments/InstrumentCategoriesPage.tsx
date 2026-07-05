import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Tabs, Tab, alpha, useTheme, Switch, FormControlLabel,
  Tooltip, Divider,
} from '@mui/material';
import {
  Add, Search, Refresh, Category, Edit, Delete,
  Lock, CheckCircle,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { instrumentCategoriesApi } from '../../api/endpoints';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── TYPES ────────────────────────────────────────────────────────────────────
interface Category {
  id: number;
  categoryCode: string;
  categoryName: string;
  isSystemDefined: boolean;
  isEditable: boolean;
  isActive: boolean;
  tenantId: number;
}

const EMPTY_FORM = {
  categoryCode:    '',
  categoryName:    '',
  isSystemDefined: false,
  isEditable:      true,
  isActive:        true,
};

type Form = typeof EMPTY_FORM;
type FormErrors = Partial<Record<'categoryCode' | 'categoryName', string>>;

function validate(f: Form): FormErrors {
  const e: FormErrors = {};
  if (!f.categoryCode.trim()) e.categoryCode = 'Category code is required';
  else if (!/^[A-Z0-9_-]{1,50}$/i.test(f.categoryCode.trim())) e.categoryCode = 'Only letters, numbers, _ and - allowed';
  if (!f.categoryName.trim()) e.categoryName = 'Category name is required';
  return e;
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentCategoriesPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [tab, setTab]               = useState(0);
  const [search, setSearch]         = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [form, setForm]             = useState<Form>(EMPTY_FORM);
  const [errors, setErrors]         = useState<FormErrors>({});
  const [touched, setTouched]       = useState<Partial<Record<keyof Form, boolean>>>({});
  const [serverError, setServerError] = useState('');

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['instrument-categories'],
    queryFn: () => instrumentCategoriesApi.list(),
    retry: false,
  });

  const rows: Category[] = Array.isArray(data) ? data : (data as any)?.content ?? [];

  // ── Filtered rows ─────────────────────────────────────────────────────────
  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const match = !q
      || r.categoryCode.toLowerCase().includes(q)
      || r.categoryName.toLowerCase().includes(q);
    if (tab === 1) return match && r.isActive;
    if (tab === 2) return match && !r.isActive;
    return match;
  });

  // ── Mutations ─────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: () => instrumentCategoriesApi.create({
      categoryCode:    form.categoryCode.trim().toUpperCase(),
      categoryName:    form.categoryName.trim(),
      isSystemDefined: form.isSystemDefined,
      isEditable:      form.isEditable,
      isActive:        form.isActive,
    }),
    onSuccess: () => {
      setCreateOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['instrument-categories'] });
    },
    onError: () => setServerError('Failed to create category. Code may already exist.'),
  });

  const updateMutation = useMutation({
    mutationFn: () => instrumentCategoriesApi.update(editTarget!.id, {
      categoryCode:    form.categoryCode.trim().toUpperCase(),
      categoryName:    form.categoryName.trim(),
      isSystemDefined: form.isSystemDefined,
      isEditable:      form.isEditable,
      isActive:        form.isActive,
    }),
    onSuccess: () => {
      setEditTarget(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['instrument-categories'] });
    },
    onError: () => setServerError('Failed to update category.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => instrumentCategoriesApi.delete(deleteTarget!.id),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['instrument-categories'] });
    },
    onError: () => setServerError('Failed to deactivate category.'),
  });

  // ── Helpers ────────────────────────────────────────────────────────────────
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
    const allTouched = { categoryCode: true, categoryName: true };
    setTouched(allTouched);
    const errs = validate(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setServerError('');
    mode === 'create' ? createMutation.mutate() : updateMutation.mutate();
  }

  function openEdit(cat: Category) {
    setForm({
      categoryCode:    cat.categoryCode,
      categoryName:    cat.categoryName,
      isSystemDefined: cat.isSystemDefined,
      isEditable:      cat.isEditable,
      isActive:        cat.isActive,
    });
    setErrors({});
    setTouched({});
    setServerError('');
    setEditTarget(cat);
  }

  function closeCreate() { setCreateOpen(false); resetForm(); }
  function closeEdit()   { setEditTarget(null);  resetForm(); }

  const isPending = createMutation.isPending || updateMutation.isPending;

  const activeCount   = rows.filter((r) => r.isActive).length;
  const inactiveCount = rows.filter((r) => !r.isActive).length;
  const sysCount      = rows.filter((r) => r.isSystemDefined).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Fixed top section ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Categories" />
        {/* Header */}
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={2}
          sx={{ mb: 2, justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Instrument Categories</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Manage instrument classification categories used across the lab.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Add Category
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 2, mb: 2 }}>
          {[
            { l: 'Total',          v: rows.length,   c: theme.palette.primary.main,  icon: <Category /> },
            { l: 'Active',         v: activeCount,   c: theme.palette.success.main,  icon: <CheckCircle /> },
            { l: 'Inactive',       v: inactiveCount, c: theme.palette.text.disabled, icon: <Category /> },
            { l: 'System Defined', v: sysCount,      c: theme.palette.warning.main,  icon: <Lock /> },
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

      {/* ── Scrollable table section ── */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pb: 3, pt: 2, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* Tabs + Search — sticky inside card */}
          <Box sx={{ flexShrink: 0, px: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tab} onChange={(_, v) => { setTab(v); }} sx={{ minHeight: 44 }}>
              <Tab label={`All (${rows.length})`} sx={{ minHeight: 44, fontSize: 13 }} />
              <Tab label={`Active (${activeCount})`} sx={{ minHeight: 44, fontSize: 13 }} />
              <Tab label={`Inactive (${inactiveCount})`} sx={{ minHeight: 44, fontSize: 13 }} />
            </Tabs>
          </Box>

          <Box sx={{ flexShrink: 0, p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
            <TextField
              placeholder="Search by code or name…"
              size="small"
              value={search}
              onChange={(e) => { setSearch(e.target.value); }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }}
              sx={{ width: 300 }}
            />
          </Box>

          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load categories.</Alert>}

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <CategoriesTableBody
              filtered={filtered}
              onEdit={openEdit}
              onDelete={(cat) => setDeleteTarget(cat)}
            />
          )}
        </Card>
      </Box>

      {/* ── Create Dialog ───────────────────────────────────────────────────── */}
      <Dialog open={createOpen} onClose={closeCreate} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Category color="primary" />
          Add Instrument Category
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {serverError && <Alert severity="error" sx={{ mb: 2 }}>{serverError}</Alert>}
          <CategoryForm form={form} errors={errors} setField={setField} touchField={touchField} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={closeCreate}>Cancel</Button>
          <Button
            variant="contained"
            disabled={isPending}
            startIcon={isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={() => handleSubmit('create')}
          >
            Create Category
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Edit Dialog ─────────────────────────────────────────────────────── */}
      <Dialog open={!!editTarget} onClose={closeEdit} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Edit color="primary" />
          Edit Category — <Typography component="span" sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 16, color: 'primary.main' }}>{editTarget?.categoryCode}</Typography>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {serverError && <Alert severity="error" sx={{ mb: 2 }}>{serverError}</Alert>}
          <CategoryForm form={form} errors={errors} setField={setField} touchField={touchField} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={closeEdit}>Cancel</Button>
          <Button
            variant="contained"
            disabled={isPending}
            startIcon={isPending ? <CircularProgress size={16} /> : <Edit />}
            onClick={() => handleSubmit('edit')}
          >
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Delete Confirm Dialog ────────────────────────────────────────────── */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Deactivate Category</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Are you sure you want to deactivate{' '}
            <strong>{deleteTarget?.categoryName}</strong>? It will no longer appear in
            instrument registration dropdowns. This action can be reversed by editing the category.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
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

// ─── CATEGORIES TABLE BODY ────────────────────────────────────────────────────
function CategoriesTableBody({
  filtered,
  onEdit,
  onDelete,
}: {
  filtered: Category[];
  onEdit: (cat: Category) => void;
  onDelete: (cat: Category) => void;
}) {
  const theme = useTheme();

  const {
    paged, page, totalPages, pageSize, sort,
    setPage, setPageSize, handleSort,
  } = useSortedPaginated(filtered, 'categoryCode');

  return (
    <>
      <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <SortableCell label="Code"           field="categoryCode"    sort={sort} onSort={handleSort} width={140} />
              <SortableCell label="Name"           field="categoryName"    sort={sort} onSort={handleSort} />
              <SortableCell label="System Defined" field="isSystemDefined" sort={sort} onSort={handleSort} width={150} />
              <SortableCell label="Editable"       field="isEditable"      sort={sort} onSort={handleSort} width={120} />
              <SortableCell label="Status"         field="isActive"        sort={sort} onSort={handleSort} width={110} />
              <TableCell sx={{ fontWeight: 700, width: 100 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paged.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  No categories found
                </TableCell>
              </TableRow>
            ) : paged.map((cat) => {
              const editBlocked   = cat.isSystemDefined && !cat.isEditable;
              const deleteBlocked = cat.isSystemDefined;
              return (
                <TableRow key={cat.id} hover sx={{ '& td': { py: 1.5 } }}>
                  <TableCell>
                    <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: theme.palette.primary.main }}>
                      {cat.categoryCode}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{cat.categoryName}</Typography>
                      {cat.isSystemDefined && (
                        <Tooltip title="System-defined — protected by the platform">
                          <Lock sx={{ fontSize: 14, color: theme.palette.warning.main }} />
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={cat.isSystemDefined ? 'Yes' : 'No'}
                      size="small"
                      color={cat.isSystemDefined ? 'warning' : 'default'}
                      variant={cat.isSystemDefined ? 'filled' : 'outlined'}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={cat.isEditable ? 'Editable' : 'Read-only'}
                      size="small"
                      color={cat.isEditable ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={cat.isActive ? 'Active' : 'Inactive'}
                      size="small"
                      color={cat.isActive ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title={editBlocked ? 'System-defined and non-editable' : 'Edit category'}>
                        <span>
                          <IconButton
                            size="small"
                            disabled={editBlocked}
                            onClick={() => onEdit(cat)}
                            sx={{ color: editBlocked ? 'text.disabled' : 'primary.main' }}
                          >
                            <Edit sx={{ fontSize: 18 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={deleteBlocked ? 'System-defined categories cannot be deleted' : 'Deactivate category'}>
                        <span>
                          <IconButton
                            size="small"
                            disabled={deleteBlocked || !cat.isActive}
                            onClick={() => onDelete(cat)}
                            sx={{ color: deleteBlocked || !cat.isActive ? 'text.disabled' : 'error.main' }}
                          >
                            <Delete sx={{ fontSize: 18 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <PaginationBar
        page={page} pageSize={pageSize} totalPages={totalPages} total={filtered.length}
        onPage={setPage} onPageSize={setPageSize}
        firstCode={paged[0]?.categoryCode} lastCode={paged[paged.length - 1]?.categoryCode}
        entityLabel="categories"
      />
    </>
  );
}

// ─── SHARED FORM COMPONENT ────────────────────────────────────────────────────
interface CategoryFormProps {
  form: Form;
  errors: FormErrors;
  setField: <K extends keyof Form>(key: K, value: Form[K]) => void;
  touchField: (key: keyof Form) => void;
}

function CategoryForm({ form, errors, setField, touchField }: CategoryFormProps) {
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={2}>
        <TextField
          label="Category Code"
          required
          sx={{ width: 180 }}
          size="small"
          value={form.categoryCode}
          onChange={(e) => setField('categoryCode', e.target.value.toUpperCase())}
          onBlur={() => touchField('categoryCode')}
          error={!!errors.categoryCode}
          helperText={errors.categoryCode || 'Unique identifier (e.g. HPLC)'}
          inputProps={{ style: { fontFamily: 'monospace', fontWeight: 700 } }}
        />
        <TextField
          label="Category Name"
          required
          sx={{ flex: 1 }}
          size="small"
          value={form.categoryName}
          onChange={(e) => setField('categoryName', e.target.value)}
          onBlur={() => touchField('categoryName')}
          error={!!errors.categoryName}
          helperText={errors.categoryName || 'Display name shown in dropdowns'}
        />
      </Stack>

      <Divider />

      <Stack spacing={1}>
        <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.secondary' }}>
          Flags
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={form.isSystemDefined}
              onChange={(e) => setField('isSystemDefined', e.target.checked)}
              size="small"
            />
          }
          label={
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>System Defined</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Platform-protected category — deletion will be blocked
              </Typography>
            </Box>
          }
        />
        <FormControlLabel
          control={
            <Switch
              checked={form.isEditable}
              onChange={(e) => setField('isEditable', e.target.checked)}
              size="small"
            />
          }
          label={
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Editable</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Allow users to modify this category after creation
              </Typography>
            </Box>
          }
        />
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
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Active</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Inactive categories are hidden from instrument registration dropdowns
              </Typography>
            </Box>
          }
        />
      </Stack>
    </Stack>
  );
}
