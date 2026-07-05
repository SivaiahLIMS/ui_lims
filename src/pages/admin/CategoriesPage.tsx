import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  alpha, useTheme, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, Switch, FormControlLabel, Tooltip,
} from '@mui/material';
import { Add, Search, Refresh, Category, Edit, PowerSettingsNew } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoriesApi } from '../../api/endpoints';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

interface Category {
  id: number;
  name: string;
  active: boolean;
}

const EMPTY_FORM = { name: '', active: true };
type Form = typeof EMPTY_FORM;

function unwrap(res: unknown): Category[] {
  if (Array.isArray(res)) return res;
  const r = res as any;
  return r?.content ?? r?.data ?? [];
}

export default function CategoriesPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [nameError, setNameError] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await categoriesApi.list();
      return unwrap(res);
    },
    retry: false,
  });

  const rows: Category[] = data ?? [];
  const filtered = rows.filter((r) =>
    !search || r.name.toLowerCase().includes(search.toLowerCase()),
  );

  const { paged, page, totalPages, pageSize, sort, setPage, setPageSize, handleSort } =
    useSortedPaginated(filtered, 'name');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['categories'] });

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? categoriesApi.update(editing.id, { name: form.name.trim(), active: form.active })
        : categoriesApi.create({ name: form.name.trim(), active: form.active }),
    onSuccess: () => { closeDialog(); invalidate(); },
  });

  const toggleMutation = useMutation({
    mutationFn: (c: Category) => categoriesApi.update(c.id, { name: c.name, active: !c.active }),
    onSuccess: invalidate,
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setNameError('');
    setDialogOpen(true);
  }

  function openEdit(c: Category) {
    setEditing(c);
    setForm({ name: c.name, active: c.active });
    setNameError('');
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setNameError('');
  }

  function handleSave() {
    if (!form.name.trim()) { setNameError('Category name is required'); return; }
    setNameError('');
    saveMutation.mutate();
  }

  const activeCount = rows.filter((r) => r.active).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* Sticky Header */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Administration" section="Categories" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Chemical Categories</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              Master list of chemical categories used in chemical registration and filtering.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={openCreate}>Add Category</Button>
          </Stack>
        </Stack>

        {/* KPI cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, mb: 2 }}>
          {[
            { l: 'Total',    v: rows.length,              c: theme.palette.primary.main },
            { l: 'Active',   v: activeCount,              c: theme.palette.success.main },
            { l: 'Inactive', v: rows.length - activeCount, c: theme.palette.text.disabled },
          ].map((s) => (
            <Card key={s.l} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 8, height: 34, borderRadius: 1, bgcolor: s.c, flexShrink: 0 }} />
                <Box>
                  <Typography variant="h5" fontWeight={700} lineHeight={1}>{s.v}</Typography>
                  <Typography variant="caption" color="text.secondary">{s.l}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        <Stack direction="row" justifyContent="flex-end" sx={{ pb: 1.5 }}>
          <TextField
            placeholder="Search categories…" size="small" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 280 }}
          />
        </Stack>
      </Box>

      {/* Scrollable Table */}
      <Box sx={{ flex: 1, minHeight: 0, px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load categories.</Alert>}
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, width: 70 }}>#</TableCell>
                      <SortableCell label="Category Name" field="name" sort={sort} onSort={handleSort} />
                      <SortableCell label="Status" field="active" sort={sort} onSort={handleSort} width={100} />
                      <TableCell sx={{ fontWeight: 700, width: 90 }} align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                          {rows.length === 0 ? 'No categories yet. Add your first category.' : 'No categories match the search.'}
                        </TableCell>
                      </TableRow>
                    ) : paged.map((c, idx) => (
                      <TableRow key={c.id} hover>
                        <TableCell>
                          <Typography variant="caption" color="text.disabled" fontFamily="monospace">
                            {page * pageSize + idx + 1}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Box sx={{
                              width: 30, height: 30, borderRadius: 1.5,
                              bgcolor: alpha(theme.palette.primary.main, 0.08),
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                              <Category sx={{ fontSize: 15, color: 'primary.main' }} />
                            </Box>
                            <Typography variant="body2" fontWeight={600}>{c.name}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={c.active ? 'Active' : 'Inactive'}
                            color={c.active ? 'success' : 'default'}
                            sx={{ fontWeight: 600 }}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            <Tooltip title="Edit">
                              <IconButton size="small" onClick={() => openEdit(c)}>
                                <Edit sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title={c.active ? 'Deactivate' : 'Activate'}>
                              <IconButton
                                size="small"
                                onClick={() => toggleMutation.mutate(c)}
                                sx={{ color: c.active ? 'error.main' : 'success.main' }}
                              >
                                <PowerSettingsNew sx={{ fontSize: 16 }} />
                              </IconButton>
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
                entityLabel="categories"
              />
            </>
          )}
        </Card>
      </Box>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Category color="primary" />
          {editing ? 'Edit Category' : 'Add Category'}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {saveMutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>Failed to save. Please try again.</Alert>
          )}
          <Stack spacing={2.5}>
            <TextField
              label="Category Name" required fullWidth size="small" autoFocus
              value={form.name}
              onChange={(e) => { setForm((p) => ({ ...p, name: e.target.value })); setNameError(''); }}
              error={!!nameError}
              helperText={nameError || 'e.g. Solvent, Reagent, Standard, Buffer'}
              placeholder="e.g. Solvent"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={form.active}
                  onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                />
              }
              label="Active"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={closeDialog}>Cancel</Button>
          <Button
            variant="contained"
            disabled={saveMutation.isPending}
            startIcon={saveMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={handleSave}
          >
            {editing ? 'Save Changes' : 'Add Category'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
