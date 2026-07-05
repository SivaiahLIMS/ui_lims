import React, { useState } from 'react';
import {
  Box, Card, Typography, Button, Chip, Stack, TextField,
  CircularProgress, Alert, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, alpha, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  MenuItem, Select, FormControl, InputLabel, FormHelperText,
  InputAdornment,
} from '@mui/material';
import {
  Add, Store, Star, StarBorder, Refresh, Business,
  Email, Phone, LocationOn, Badge, Category, Person,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { suppliersApi } from '../../api/endpoints';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const SUPPLIER_TYPES = [
  { value: 'CHEMICAL',      label: 'Chemical Supplier' },
  { value: 'EQUIPMENT',     label: 'Equipment / Instrument' },
  { value: 'REAGENT',       label: 'Reagent Supplier' },
  { value: 'PACKAGING',     label: 'Packaging Material' },
  { value: 'CONTRACT_LAB',  label: 'Contract Laboratory' },
  { value: 'SERVICE',       label: 'Service Provider' },
  { value: 'RAW_MATERIAL',  label: 'Raw Material' },
  { value: 'OTHER',         label: 'Other' },
];

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
  ACTIVE:            'success',
  INACTIVE:          'default',
  BLOCKED:           'error',
  PENDING_APPROVAL:  'warning',
};

// ─── VALIDATION ───────────────────────────────────────────────────────────────
const EMAIL_RE  = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE  = /^[+\d][\d\s\-().]{6,19}$/;

function validateEmail(v: string) {
  if (!v) return '';
  return EMAIL_RE.test(v) ? '' : 'Enter a valid email address';
}

function validatePhone(v: string) {
  if (!v) return '';
  return PHONE_RE.test(v) ? '' : 'Enter a valid phone number (7–20 digits, may include +, -, spaces)';
}

// ─── EMPTY FORM ───────────────────────────────────────────────────────────────
const EMPTY_FORM = {
  name:          '',
  code:          '',
  supplierType:  '',
  contactPerson: '',
  email:         '',
  phone:         '',
  address:       '',
  status:        'ACTIVE',
};

type Form = typeof EMPTY_FORM;
type FormErrors = Partial<Record<keyof Form, string>>;

function validateForm(f: Form): FormErrors {
  const errors: FormErrors = {};
  if (!f.name.trim())     errors.name  = 'Supplier name is required';
  if (f.email)            { const e = validateEmail(f.email);  if (e) errors.email = e; }
  if (f.phone)            { const e = validatePhone(f.phone);  if (e) errors.phone = e; }
  return errors;
}

// ─── STAR RENDERER ────────────────────────────────────────────────────────────
function StarRating({ score, theme }: { score: number; theme: any }) {
  return (
    <Stack direction="row" spacing={0.25} alignItems="center">
      {Array.from({ length: 5 }).map((_, i) =>
        i < score
          ? <Star key={i} sx={{ color: '#F59E0B', fontSize: 18 }} />
          : <StarBorder key={i} sx={{ color: theme.palette.divider, fontSize: 18 }} />,
      )}
      <Typography variant="caption" sx={{ ml: 0.5, color: 'text.secondary' }}>
        ({Number(score).toFixed(1)})
      </Typography>
    </Stack>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function SuppliersPage() {
  const theme = useTheme();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen]   = useState(false);
  const [rateTarget, setRateTarget]   = useState<any | null>(null);
  const [rating, setRating]           = useState('');
  const [rateComment, setRateComment] = useState('');
  const [form, setForm]               = useState<Form>(EMPTY_FORM);
  const [errors, setErrors]           = useState<FormErrors>({});
  const [touched, setTouched]         = useState<Partial<Record<keyof Form, boolean>>>({});

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['suppliers'],
    queryFn:  () => suppliersApi.list(),
    retry:    false,
  });

  const suppliers: any[] = Array.isArray((data as any)?.data ?? data)
    ? ((data as any)?.data ?? data)
    : [];

  // ── Mutations ─────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: () => suppliersApi.create({
      name:          form.name.trim(),
      supplierName:  form.name.trim(),
      code:          form.code.trim() || undefined,
      supplierCode:  form.code.trim() || undefined,
      supplierType:  form.supplierType || undefined,
      contactPerson: form.contactPerson.trim() || undefined,
      email:         form.email.trim() || undefined,
      phone:         form.phone.trim() || undefined,
      address:       form.address.trim() || undefined,
      status:        form.status,
    }),
    onSuccess: () => {
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setErrors({});
      setTouched({});
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });

  const rateMutation = useMutation({
    mutationFn: (id: number) =>
      suppliersApi.rateSupplier(id, { rating: Number(rating), comment: rateComment }),
    onSuccess: () => {
      setRateTarget(null);
      setRating('');
      setRateComment('');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
  });

  // ── Helpers ────────────────────────────────────────────────────────────────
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
    const errs = validateForm(form);
    setErrors((p) => ({ ...p, [key]: errs[key] ?? '' }));
  }

  function handleCreate() {
    const allTouched = Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, true]));
    setTouched(allTouched as any);
    const errs = validateForm(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    createMutation.mutate();
  }

  function handleCloseCreate() {
    setCreateOpen(false);
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched({});
  }

  const supplierTypeLabel = (v: string) =>
    SUPPLIER_TYPES.find((t) => t.value === v)?.label ?? v;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" sx={{ mb: 3, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Suppliers</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
            Manage approved suppliers and vendor performance ratings.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => refetch()} sx={{ color: 'text.secondary' }}>
            <Refresh />
          </IconButton>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
            Add Supplier
          </Button>
        </Stack>
      </Stack>

      {isError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load suppliers from server.</Alert>}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : suppliers.length === 0 ? (
        <Card sx={{ textAlign: 'center', py: 8 }}>
          <Store sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" sx={{ color: 'text.secondary' }}>No suppliers registered</Typography>
          <Button variant="contained" startIcon={<Add />} sx={{ mt: 2 }} onClick={() => setCreateOpen(true)}>
            Add Supplier
          </Button>
        </Card>
      ) : (
        <TableContainer
          component={Box}
          sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 2, overflow: 'hidden' }}
        >
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                <TableCell sx={{ fontWeight: 700 }}>Supplier</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Contact Person</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Contact Details</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Address</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Rating</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {suppliers.map((s: any) => (
                <TableRow key={s.id} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.supplierName ?? s.name}</Typography>
                    {(s.supplierCode ?? s.code) && (
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>
                        {s.supplierCode ?? s.code}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {s.supplierType ? (
                      <Chip
                        label={supplierTypeLabel(s.supplierType)}
                        size="small"
                        variant="outlined"
                        sx={{ fontSize: 11 }}
                      />
                    ) : (
                      <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{s.contactPerson ?? '—'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{s.email ?? s.contactEmail ?? '—'}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {s.phone ?? ''}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>
                    <Typography variant="body2" sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {s.address ?? '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={s.status ?? 'ACTIVE'}
                      size="small"
                      color={STATUS_COLOR[s.status ?? 'ACTIVE'] ?? 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    {s.averageRating != null ? (
                      <StarRating score={Math.round(s.averageRating)} theme={theme} />
                    ) : (
                      <Typography variant="caption" sx={{ color: 'text.disabled' }}>Not rated</Typography>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Star sx={{ fontSize: 14 }} />}
                      onClick={() => setRateTarget(s)}
                    >
                      Rate
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* ── Create Dialog ───────────────────────────────────────────────────── */}
      <Dialog open={createOpen} onClose={handleCloseCreate} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Business color="primary" />
          Add Supplier
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {createMutation.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>Failed to create supplier. Please try again.</Alert>
          )}
          <Stack spacing={2.5}>
            {/* Name + Code */}
            <Stack direction="row" spacing={2}>
              <TextField
                label="Supplier Name"
                sx={{ flex: 1 }}
                required
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                onBlur={() => touch('name')}
                error={!!errors.name}
                helperText={errors.name}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Business sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
              />
              <TextField
                label="Supplier Code"
                sx={{ width: 200 }}
                value={form.code}
                onChange={(e) => setField('code', e.target.value)}
                onBlur={() => touch('code')}
                placeholder="e.g. SUP-001"
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Badge sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
              />
            </Stack>

            {/* Supplier Type */}
            <FormControl fullWidth>
              <InputLabel>Supplier Type</InputLabel>
              <Select
                value={form.supplierType}
                label="Supplier Type"
                onChange={(e) => setField('supplierType', e.target.value)}
                startAdornment={<InputAdornment position="start"><Category sx={{ fontSize: 18, color: 'text.disabled', ml: 1 }} /></InputAdornment>}
              >
                <MenuItem value=""><em>Select a type…</em></MenuItem>
                {SUPPLIER_TYPES.map((t) => (
                  <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Contact Person */}
            <TextField
              label="Contact Person"
              fullWidth
              value={form.contactPerson}
              onChange={(e) => setField('contactPerson', e.target.value)}
              placeholder="Name of primary contact"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Person sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
            />

            {/* Email */}
            <TextField
              label="Email Address"
              type="email"
              fullWidth
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              onBlur={() => touch('email')}
              error={!!errors.email}
              helperText={errors.email || 'Format: contact@company.com'}
              placeholder="contact@supplier.com"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Email sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
            />

            {/* Phone */}
            <TextField
              label="Phone Number"
              fullWidth
              value={form.phone}
              onChange={(e) => setField('phone', e.target.value)}
              onBlur={() => touch('phone')}
              error={!!errors.phone}
              helperText={errors.phone || 'Format: +1 (555) 000-0000'}
              placeholder="+1 555 000 0000"
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Phone sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
            />

            {/* Address */}
            <TextField
              label="Address"
              fullWidth
              multiline
              minRows={2}
              value={form.address}
              onChange={(e) => setField('address', e.target.value)}
              placeholder="Street, City, Country"
              slotProps={{ input: { startAdornment: <InputAdornment position="start" sx={{ mt: '10px', alignSelf: 'flex-start' }}><LocationOn sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment> } }}
            />

            {/* Status */}
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={form.status}
                label="Status"
                onChange={(e) => setField('status', e.target.value)}
              >
                <MenuItem value="ACTIVE">Active</MenuItem>
                <MenuItem value="INACTIVE">Inactive</MenuItem>
                <MenuItem value="PENDING_APPROVAL">Pending Approval</MenuItem>
                <MenuItem value="BLOCKED">Blocked</MenuItem>
              </Select>
              <FormHelperText>Default is Active for newly approved suppliers</FormHelperText>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={handleCloseCreate}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleCreate}
            disabled={createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
          >
            Create Supplier
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Rate Dialog ─────────────────────────────────────────────────────── */}
      <Dialog open={!!rateTarget} onClose={() => setRateTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Star sx={{ color: '#F59E0B' }} />
          Rate Supplier
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ mb: 2.5, color: 'text.secondary' }}>
            Submitting performance rating for <strong>{rateTarget?.name}</strong>.
          </Typography>

          {/* Visual stars */}
          <Stack direction="row" spacing={0.5} sx={{ mb: 2, justifyContent: 'center' }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <IconButton
                key={i}
                size="small"
                onClick={() => setRating(String(i + 1))}
                sx={{ p: 0.5 }}
              >
                {i < Number(rating)
                  ? <Star sx={{ color: '#F59E0B', fontSize: 32 }} />
                  : <StarBorder sx={{ color: theme.palette.divider, fontSize: 32 }} />}
              </IconButton>
            ))}
          </Stack>

          <TextField
            label="Rating (1–5)"
            type="number"
            fullWidth
            size="small"
            slotProps={{ htmlInput: { min: 1, max: 5 } }}
            value={rating}
            onChange={(e) => {
              const v = Math.min(5, Math.max(1, Number(e.target.value)));
              setRating(String(v));
            }}
            error={!!rating && (Number(rating) < 1 || Number(rating) > 5)}
            helperText="1 = Poor, 5 = Excellent"
            sx={{ mb: 2 }}
          />
          <TextField
            label="Comment (optional)"
            fullWidth
            multiline
            minRows={2}
            size="small"
            value={rateComment}
            onChange={(e) => setRateComment(e.target.value)}
            placeholder="Describe delivery quality, responsiveness…"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setRateTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => rateMutation.mutate(rateTarget?.id)}
            disabled={!rating || Number(rating) < 1 || Number(rating) > 5 || rateMutation.isPending}
            startIcon={rateMutation.isPending ? <CircularProgress size={16} /> : <Star />}
          >
            Submit Rating
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
