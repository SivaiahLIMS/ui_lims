import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField, InputAdornment,
  CircularProgress, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  alpha, useTheme, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, Switch, FormControlLabel, Divider, Tooltip,
} from '@mui/material';
import {
  Add, Search, Refresh, Factory, Edit, PowerSettingsNew,
  Language, Email, Phone, Public,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { manufacturersApi } from '../../api/endpoints';
import { useSortedPaginated, SortableCell, PaginationBar, ModuleBreadcrumb } from '../../components/TableUtils';

// ─── TYPES ────────────────────────────────────────────────────────────────────
interface Manufacturer {
  id: string;
  manufacturerCode: string;
  manufacturerName: string;
  country?: string;
  website?: string;
  supportEmail?: string;
  supportPhone?: string;
  active: boolean;
}

// ─── FORM ─────────────────────────────────────────────────────────────────────
const EMPTY_FORM = {
  manufacturerCode:  '',
  manufacturerName:  '',
  country:           '',
  website:           '',
  supportEmail:      '',
  supportPhone:      '',
  active:            true,
};

type Form = typeof EMPTY_FORM;
type FormErrors = Partial<Record<keyof Form, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-().]{6,19}$/;

function validateForm(f: Form): FormErrors {
  const e: FormErrors = {};
  if (!f.manufacturerName.trim()) e.manufacturerName = 'Manufacturer name is required';
  if (f.supportEmail && !EMAIL_RE.test(f.supportEmail)) e.supportEmail = 'Enter a valid email address';
  if (f.supportPhone && !PHONE_RE.test(f.supportPhone)) e.supportPhone = 'Enter a valid phone number';
  if (f.website && !/^https?:\/\/.+/.test(f.website)) e.website = 'Enter a URL starting with http:// or https://';
  return e;
}

function SectionLabel({ label }: { label: string }) {
  return (
    <Typography variant="caption"
      sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.secondary', mt: 0.5 }}>
      {label}
    </Typography>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function ManufacturersPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [search, setSearch]       = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing]     = useState<Manufacturer | null>(null);
  const [form, setForm]           = useState<Form>(EMPTY_FORM);
  const [errors, setErrors]       = useState<FormErrors>({});
  const [touched, setTouched]     = useState<Partial<Record<keyof Form, boolean>>>({});

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['manufacturers'],
    queryFn:  () => manufacturersApi.list(),
    retry:    false,
  });

  const rows: Manufacturer[] = Array.isArray(data) ? data : (data as any)?.content ?? [];

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    return !q
      || r.manufacturerName.toLowerCase().includes(q)
      || r.manufacturerCode.toLowerCase().includes(q)
      || (r.country ?? '').toLowerCase().includes(q);
  });

  const {
    paged, page, totalPages, pageSize, sort,
    setPage, setPageSize, handleSort,
  } = useSortedPaginated(filtered, 'manufacturerCode');

  // ── Mutations ─────────────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: () => editing
      ? manufacturersApi.update(editing.id, {
          manufacturerCode: form.manufacturerCode.trim() || undefined,
          manufacturerName: form.manufacturerName.trim(),
          country:          form.country.trim() || undefined,
          website:          form.website.trim() || undefined,
          supportEmail:     form.supportEmail.trim() || undefined,
          supportPhone:     form.supportPhone.trim() || undefined,
          active:           form.active,
        })
      : manufacturersApi.create({
          manufacturerCode: form.manufacturerCode.trim() || undefined,
          manufacturerName: form.manufacturerName.trim(),
          country:          form.country.trim() || undefined,
          website:          form.website.trim() || undefined,
          supportEmail:     form.supportEmail.trim() || undefined,
          supportPhone:     form.supportPhone.trim() || undefined,
          active:           form.active,
        }),
    onSuccess: () => {
      handleCloseDialog();
      queryClient.invalidateQueries({ queryKey: ['manufacturers'] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (m: Manufacturer) =>
      m.active ? manufacturersApi.deactivate(m.id) : manufacturersApi.activate(m.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['manufacturers'] }),
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched({});
    setDialogOpen(true);
  }

  function openEdit(m: Manufacturer) {
    setEditing(m);
    setForm({
      manufacturerCode: m.manufacturerCode ?? '',
      manufacturerName: m.manufacturerName ?? '',
      country:          m.country ?? '',
      website:          m.website ?? '',
      supportEmail:     m.supportEmail ?? '',
      supportPhone:     m.supportPhone ?? '',
      active:           m.active ?? true,
    });
    setErrors({});
    setTouched({});
    setDialogOpen(true);
  }

  function handleCloseDialog() {
    setDialogOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched({});
  }

  function setField<K extends keyof Form>(key: K, value: Form[K]) {
    const next = { ...form, [key]: value };
    setForm(next);
    if (touched[key]) {
      const errs = validateForm(next);
      setErrors((p) => ({ ...p, [key]: errs[key] ?? '' }));
    }
  }

  function touch(key: keyof Form) {
    setTouched((p) => ({ ...p, [key]: true }));
    setErrors((p) => ({ ...p, [key]: validateForm(form)[key] ?? '' }));
  }

  function handleSave() {
    const allTouched = Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, true]));
    setTouched(allTouched as any);
    const errs = validateForm(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    saveMutation.mutate();
  }

  const activeCount   = rows.filter((r) => r.active).length;
  const inactiveCount = rows.length - activeCount;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Sticky Header ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Manufacturers" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Manufacturers</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Global master list of instrument and equipment manufacturers.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton>
            <Button variant="contained" startIcon={<Add />} onClick={openCreate}>Add Manufacturer</Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, mb: 2 }}>
          {[
            { l: 'Total',    v: rows.length,   c: theme.palette.primary.main },
            { l: 'Active',   v: activeCount,   c: theme.palette.success.main },
            { l: 'Inactive', v: inactiveCount, c: theme.palette.text.disabled },
          ].map((s) => (
            <Card key={s.l} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 8, height: 34, borderRadius: 1, bgcolor: s.c, flexShrink: 0 }} />
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1 }}>{s.v}</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.l}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        {/* Search */}
        <Stack direction="row" justifyContent="flex-end" sx={{ pb: 1.5 }}>
          <TextField placeholder="Search by name, code, or country…" size="small"
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> } }}
            sx={{ width: 300 }} />
        </Stack>
      </Box>

      {/* ── Scrollable Table ── */}
      <Box sx={{ flex: 1, minHeight: 0, px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {isError && <Alert severity="warning" sx={{ m: 2 }}>Could not load manufacturers.</Alert>}
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
          ) : (
            <>
              <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <SortableCell label="Code"            field="manufacturerCode" sort={sort} onSort={handleSort} width={130} />
                      <SortableCell label="Manufacturer"    field="manufacturerName" sort={sort} onSort={handleSort} />
                      <SortableCell label="Country"         field="country"          sort={sort} onSort={handleSort} />
                      <TableCell sx={{ fontWeight: 700 }}>Website</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Support Contact</TableCell>
                      <SortableCell label="Status"          field="active"           sort={sort} onSort={handleSort} width={90} />
                      <TableCell sx={{ fontWeight: 700, width: 80 }} align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paged.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                          {rows.length === 0 ? 'No manufacturers added yet.' : 'No manufacturers match the search.'}
                        </TableCell>
                      </TableRow>
                    ) : paged.map((m) => (
                      <TableRow key={m.id} hover>
                        <TableCell>
                          <Typography sx={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: theme.palette.primary.main }}>
                            {m.manufacturerCode || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.08),
                              display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Factory sx={{ fontSize: 14, color: 'primary.main' }} />
                            </Box>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.manufacturerName}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            {m.country && <Public sx={{ fontSize: 13, color: 'text.disabled' }} />}
                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{m.country || '—'}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          {m.website ? (
                            <Typography component="a" href={m.website} target="_blank" rel="noopener noreferrer"
                              variant="body2" sx={{ color: 'primary.main', textDecoration: 'none', '&:hover': { textDecoration: 'underline' },
                                maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                              {m.website.replace(/^https?:\/\//, '')}
                            </Typography>
                          ) : <Typography variant="body2" sx={{ color: 'text.disabled' }}>—</Typography>}
                        </TableCell>
                        <TableCell>
                          <Stack spacing={0.25}>
                            {m.supportEmail && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}><Email sx={{ fontSize: 12 }} />{m.supportEmail}</Typography>}
                            {m.supportPhone && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}><Phone sx={{ fontSize: 12 }} />{m.supportPhone}</Typography>}
                            {!m.supportEmail && !m.supportPhone && <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>}
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip size="small" label={m.active ? 'Active' : 'Inactive'} color={m.active ? 'success' : 'default'} sx={{ fontWeight: 600 }} />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={0.5} justifyContent="center">
                            <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(m)}><Edit sx={{ fontSize: 16 }} /></IconButton></Tooltip>
                            <Tooltip title={m.active ? 'Deactivate' : 'Activate'}>
                              <IconButton size="small" onClick={() => toggleMutation.mutate(m)} sx={{ color: m.active ? 'error.main' : 'success.main' }}>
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
                firstCode={paged[0]?.manufacturerCode} lastCode={paged[paged.length - 1]?.manufacturerCode}
                entityLabel="manufacturers"
              />
            </>
          )}
        </Card>
      </Box>

      {/* ── Create / Edit Dialog ── */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Factory color="primary" />
          {editing ? 'Edit Manufacturer' : 'Add Manufacturer'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {saveMutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>Failed to save manufacturer. Please try again.</Alert>
          )}
          <Stack spacing={2}>
            <SectionLabel label="Identity" />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Manufacturer Name"
                required
                sx={{ flex: 1 }}
                size="small"
                value={form.manufacturerName}
                onChange={(e) => setField('manufacturerName', e.target.value)}
                onBlur={() => touch('manufacturerName')}
                error={!!errors.manufacturerName}
                helperText={errors.manufacturerName}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Factory sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
              />
              <TextField
                label="Manufacturer Code"
                sx={{ width: 180 }}
                size="small"
                value={form.manufacturerCode}
                onChange={(e) => setField('manufacturerCode', e.target.value)}
                placeholder="e.g. MFR-001"
              />
            </Stack>
            <Stack direction="row" spacing={2} alignItems="center">
              <TextField
                label="Country"
                sx={{ flex: 1 }}
                size="small"
                value={form.country}
                onChange={(e) => setField('country', e.target.value)}
                placeholder="e.g. United States"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Public sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
              />
              <FormControlLabel
                control={<Switch checked={form.active} onChange={(e) => setField('active', e.target.checked)} />}
                label="Active"
                sx={{ flexShrink: 0 }}
              />
            </Stack>

            <Divider />
            <SectionLabel label="Online Presence" />
            <TextField
              label="Website"
              fullWidth
              size="small"
              value={form.website}
              onChange={(e) => setField('website', e.target.value)}
              onBlur={() => touch('website')}
              error={!!errors.website}
              helperText={errors.website || 'e.g. https://www.waters.com'}
              placeholder="https://www.example.com"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Language sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
            />

            <Divider />
            <SectionLabel label="Support Contact" />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Support Email"
                type="email"
                sx={{ flex: 1 }}
                size="small"
                value={form.supportEmail}
                onChange={(e) => setField('supportEmail', e.target.value)}
                onBlur={() => touch('supportEmail')}
                error={!!errors.supportEmail}
                helperText={errors.supportEmail}
                placeholder="support@manufacturer.com"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Email sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
              />
              <TextField
                label="Support Phone"
                sx={{ flex: 1 }}
                size="small"
                value={form.supportPhone}
                onChange={(e) => setField('supportPhone', e.target.value)}
                onBlur={() => touch('supportPhone')}
                error={!!errors.supportPhone}
                helperText={errors.supportPhone}
                placeholder="+1 800 000 0000"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Phone sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment> } }}
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={handleCloseDialog}>Cancel</Button>
          <Button
            variant="contained"
            disabled={saveMutation.isPending}
            startIcon={saveMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={handleSave}
          >
            {editing ? 'Save Changes' : 'Add Manufacturer'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
