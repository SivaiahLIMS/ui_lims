import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  alpha, useTheme, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, Switch, FormControlLabel, Tooltip,
} from '@mui/material';
import { Add, Search, Refresh, Edit, PowerSettingsNew, Grading } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gradesApi } from '../../api/endpoints';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

interface Grade {
  id: number;
  name: string;
  active: boolean;
}

const EMPTY_FORM = { name: '', active: true };
type Form = typeof EMPTY_FORM;

function unwrap(res: unknown): Grade[] {
  if (Array.isArray(res)) return res;
  const r = res as any;
  return r?.content ?? r?.data ?? [];
}

// Preset grade colors for visual differentiation
const GRADE_COLORS: Record<string, string> = {
  'AR': '#1565c0',
  'HPLC': '#2e7d32',
  'ACS': '#6a1b9a',
  'GC': '#bf360c',
  'LC-MS': '#00838f',
  'NMR': '#4e342e',
};

function gradeColor(name: string, fallback: string) {
  const key = Object.keys(GRADE_COLORS).find((k) => name.toUpperCase().includes(k));
  return key ? GRADE_COLORS[key] : fallback;
}

export default function GradesPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Grade | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [nameError, setNameError] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['grades'],
    queryFn: async () => {
      const res = await gradesApi.list();
      return unwrap(res);
    },
    retry: false,
  });

  const rows: Grade[] = data ?? [];
  const filtered = rows.filter((r) =>
    !search || r.name.toLowerCase().includes(search.toLowerCase()),
  );

  const { paged, page, totalPages, pageSize, sort, setPage, setPageSize, handleSort } =
    useSortedPaginated(filtered, 'name');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['grades'] });

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? gradesApi.update(editing.id, { name: form.name.trim(), active: form.active })
        : gradesApi.create({ name: form.name.trim(), active: form.active }),
    onSuccess: () => { closeDialog(); invalidate(); },
  });

  const toggleMutation = useMutation({
    mutationFn: (g: Grade) => gradesApi.update(g.id, { name: g.name, active: !g.active }),
    onSuccess: invalidate,
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setNameError('');
    setDialogOpen(true);
  }

  function openEdit(g: Grade) {
    setEditing(g);
    setForm({ name: g.name, active: g.active });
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
    if (!form.name.trim()) { setNameError('Grade name is required'); return; }
    setNameError('');
    saveMutation.mutate();
  }

  const activeCount = rows.filter((r) => r.active).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* Sticky Header */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Administration" section="Grades" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Chemical Grades</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              Master list of chemical purity grades (e.g. AR, HPLC, ACS, GC) used in chemical registration.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={openCreate}>Add Grade</Button>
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
            placeholder="Search grades…" size="small" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 280 }}
          />
        </Stack>
      </Box>

      {/* Scrollable Table */}
      <Box sx={{ flex: 1, minHeight: 0, px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load grades.</Alert>}
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, width: 70 }}>#</TableCell>
                      <SortableCell label="Grade Name" field="name" sort={sort} onSort={handleSort} />
                      <TableCell sx={{ fontWeight: 700 }}>Preview</TableCell>
                      <SortableCell label="Status" field="active" sort={sort} onSort={handleSort} width={100} />
                      <TableCell sx={{ fontWeight: 700, width: 90 }} align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                          {rows.length === 0 ? 'No grades yet. Add your first grade.' : 'No grades match the search.'}
                        </TableCell>
                      </TableRow>
                    ) : paged.map((g, idx) => {
                      const color = gradeColor(g.name, theme.palette.primary.main);
                      return (
                        <TableRow key={g.id} hover>
                          <TableCell>
                            <Typography variant="caption" color="text.disabled" fontFamily="monospace">
                              {page * pageSize + idx + 1}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                              <Box sx={{
                                width: 30, height: 30, borderRadius: 1.5,
                                bgcolor: alpha(color, 0.1),
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}>
                                <Grading sx={{ fontSize: 15, color }} />
                              </Box>
                              <Typography variant="body2" fontWeight={600}>{g.name}</Typography>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={g.name}
                              size="small"
                              sx={{
                                fontWeight: 700,
                                fontSize: 11,
                                bgcolor: alpha(color, 0.1),
                                color,
                                border: `1px solid ${alpha(color, 0.25)}`,
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={g.active ? 'Active' : 'Inactive'}
                              color={g.active ? 'success' : 'default'}
                              sx={{ fontWeight: 600 }}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Stack direction="row" spacing={0.5} justifyContent="center">
                              <Tooltip title="Edit">
                                <IconButton size="small" onClick={() => openEdit(g)}>
                                  <Edit sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title={g.active ? 'Deactivate' : 'Activate'}>
                                <IconButton
                                  size="small"
                                  onClick={() => toggleMutation.mutate(g)}
                                  sx={{ color: g.active ? 'error.main' : 'success.main' }}
                                >
                                  <PowerSettingsNew sx={{ fontSize: 16 }} />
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
              <PaginationBar
                page={page} pageSize={pageSize} totalPages={totalPages} total={filtered.length}
                onPage={setPage} onPageSize={setPageSize}
                entityLabel="grades"
              />
            </>
          )}
        </Card>
      </Box>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Grading color="primary" />
          {editing ? 'Edit Grade' : 'Add Grade'}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {saveMutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>Failed to save. Please try again.</Alert>
          )}
          <Stack spacing={2.5}>
            <TextField
              label="Grade Name" required fullWidth size="small" autoFocus
              value={form.name}
              onChange={(e) => { setForm((p) => ({ ...p, name: e.target.value })); setNameError(''); }}
              error={!!nameError}
              helperText={nameError || 'e.g. AR Grade, HPLC Grade, ACS Reagent, GC Grade'}
              placeholder="e.g. HPLC Grade"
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
            {editing ? 'Save Changes' : 'Add Grade'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
