import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, Typography, Stack, Button, TextField,
  CircularProgress, Alert, Divider, IconButton, Tooltip,
  FormHelperText,
} from '@mui/material';
import Autocomplete from '@mui/material/Autocomplete';
import { ArrowBack, Science, Assignment } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { samplesApi, productsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ─── Option lists ─────────────────────────────────────────────────────────────
const SAMPLE_TYPE_OPTIONS = [
  'Finished Product', 'In-Process', 'Raw Material', 'Stability',
  'Retain', 'Reference Standard', 'Validation', 'Environmental', 'Other',
];

const UNIT_OPTIONS = ['g', 'mg', 'kg', 'mL', 'L', 'units', 'tablets', 'capsules'];

const STORAGE_OPTIONS = [
  'Ambient', 'Refrigerator (2–8°C)', 'Freezer (-20°C)',
  'Deep Freezer (-70°C)', 'Controlled Room Temp', 'Other',
];

const PRIORITY_OPTIONS = [
  { label: 'Low',    value: 'LOW' },
  { label: 'Normal', value: 'NORMAL' },
  { label: 'High',   value: 'HIGH' },
  { label: 'Urgent', value: 'URGENT' },
];

// ─── Date helpers ─────────────────────────────────────────────────────────────
const today = () => new Date().toISOString().split('T')[0];
const toDate = (s: string) => (s ? new Date(s) : null);
const isAfter = (a: string, b: string) => !!a && !!b && new Date(a) > new Date(b);
const isBefore = (a: string, b: string) => !!a && !!b && new Date(a) < new Date(b);

// ─── Form state ───────────────────────────────────────────────────────────────
const EMPTY_FORM = {
  productId:       null as number | null,
  productName:     '',
  batchNo:         '',
  sampleType:      '',
  quantity:        '',
  unit:            'g',
  receivedDate:    today(),
  dueDate:         '',
  priority:        'NORMAL',
  mfgDate:         '',
  expiryDate:      '',
  storageLocation: '',
  remarks:         '',
};

type FormState = typeof EMPTY_FORM;

// ─── Validate ─────────────────────────────────────────────────────────────────
function validate(form: FormState) {
  const errors: Partial<Record<keyof FormState, string>> = {};

  if (form.receivedDate && isAfter(form.receivedDate, today())) {
    errors.receivedDate = 'Received date cannot be in the future.';
  }

  if (form.dueDate && isBefore(form.dueDate, form.receivedDate)) {
    errors.dueDate = 'Due date must be on or after the received date.';
  }

  if (form.mfgDate && form.expiryDate && isAfter(form.mfgDate, form.expiryDate)) {
    errors.expiryDate = 'Expiry date must be after the manufacturing date.';
  }

  if (form.expiryDate && isBefore(form.expiryDate, today())) {
    errors.expiryDate = (errors.expiryDate ?? '') + ' Expiry date is in the past.';
  }

  if (form.mfgDate && isAfter(form.mfgDate, today())) {
    errors.mfgDate = 'Manufacturing date cannot be in the future.';
  }

  if (form.receivedDate && form.mfgDate && isBefore(form.receivedDate, form.mfgDate)) {
    errors.receivedDate = (errors.receivedDate ? errors.receivedDate + ' ' : '') +
      'Received date cannot be before manufacturing date.';
  }

  return errors;
}

// ─── Autocomplete helper for simple string lists ──────────────────────────────
function StringAutocomplete({
  label, options, value, onChange, required, minWidth = 200,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  minWidth?: number;
}) {
  return (
    <Autocomplete
      size="small"
      fullWidth
      options={options}
      value={value || null}
      onChange={(_, v) => onChange(v ?? '')}
      onInputChange={(_, v, reason) => { if (reason === 'input') onChange(v); }}
      freeSolo
      ListboxProps={{ style: { minWidth } }}
      renderInput={(params) => (
        <TextField {...params} label={required ? `${label} *` : label} />
      )}
    />
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const toProductOption = (p: any) => ({
  id:    Number(p.id ?? p.productId ?? p.product_id),
  label: String(p.name ?? p.productName ?? 'Untitled'),
  code:  String(p.code ?? p.productCode ?? ''),
});

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SampleRegisterPage() {
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});

  const set = (key: keyof FormState, value: string | number | null) =>
    setForm((p) => ({ ...p, [key]: value }));

  const touch = (key: keyof FormState) =>
    setTouched((p) => ({ ...p, [key]: true }));

  const errors = useMemo(() => validate(form), [form]);
  const visibleErrors = Object.fromEntries(
    Object.entries(errors).filter(([k]) => touched[k as keyof FormState])
  ) as typeof errors;

  const hasErrors = Object.keys(errors).length > 0;
  const canSubmit = form.productName.trim() && form.batchNo.trim() && form.sampleType && form.receivedDate && !hasErrors;

  // ─── Products dropdown ────────────────────────────────────────────────────
  const { data: productsData, isLoading: productsLoading, isError: productsError } = useQuery({
    queryKey: ['products', currentBranchId],
    queryFn: () => productsApi.list(currentBranchId),
    enabled: !!currentBranchId,
    staleTime: 60_000,
    retry: 1,
  });

  const productList: { id: number; label: string; code: string }[] = (() => {
    const d = productsData as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload.map(toProductOption);
    if (Array.isArray(payload?.content)) return payload.content.map(toProductOption);
    if (Array.isArray(payload?.items))   return payload.items.map(toProductOption);
    return [];
  })();

  const selectedProduct = productList.find((p) => p.id === form.productId) ?? null;

  // ─── Mutation ─────────────────────────────────────────────────────────────
  const registerMutation = useMutation({
    mutationFn: (generateWorksheet: boolean) => samplesApi.register({
      productId:       form.productId,
      productName:     form.productName,
      batchNo:         form.batchNo,
      sampleType:      form.sampleType,
      quantity:        form.quantity,
      unit:            form.unit,
      receivedDate:    form.receivedDate,
      dueDate:         form.dueDate   || null,
      priority:        form.priority,
      mfgDate:         form.mfgDate   || null,
      expiryDate:      form.expiryDate || null,
      storageLocation: form.storageLocation,
      remarks:         form.remarks,
      generateWorksheet,
    }, currentBranchId),
    onSuccess: (response, generateWorksheet) => {
      const payload = (response as any)?.data ?? response;
      const newId = Number(payload?.id ?? payload?.sampleId ?? payload?.sample_id);
      queryClient.invalidateQueries({ queryKey: ['samples', currentBranchId] });
      if (Number.isFinite(newId)) {
        navigate(generateWorksheet ? `/samples/${newId}?generate=true` : `/samples/${newId}`);
      } else {
        navigate('/samples');
      }
    },
  });

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <Tooltip title="Back to Samples">
          <IconButton onClick={() => navigate('/samples')}><ArrowBack /></IconButton>
        </Tooltip>
        <Box>
          <Typography variant="h5" fontWeight={700}>Register Sample</Typography>
          <Typography variant="body2" color="text.secondary">
            AR Number and Sample No will be auto-generated upon registration
          </Typography>
        </Box>
      </Stack>

      {registerMutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>Failed to register sample. Please try again.</Alert>
      )}

      <Card sx={{ p: 3 }}>
        {/* ── Section: Sample Identity ── */}
        <Typography variant="overline" fontWeight={700} color="text.secondary" sx={{ letterSpacing: 1 }}>
          Sample Identity
        </Typography>
        <Divider sx={{ my: 1.5 }} />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
          {/* Product */}
          <Box>
            <Autocomplete
              size="small"
              fullWidth
              options={productList}
              value={selectedProduct}
              onChange={(_, opt) => {
                set('productId', opt?.id ?? null);
                set('productName', opt?.label ?? '');
                touch('productName');
              }}
              onBlur={() => touch('productName')}
              getOptionLabel={(opt) => opt.code ? `${opt.code} — ${opt.label}` : opt.label}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              loading={productsLoading}
              noOptionsText={
                productsLoading ? 'Loading products…'
                  : productsError ? 'Failed to load products'
                  : 'No products found'
              }
              ListboxProps={{ style: { minWidth: 380 } }}
              filterOptions={(opts, state) => {
                const q = state.inputValue.toLowerCase();
                return q ? opts.filter((o) =>
                  o.label.toLowerCase().includes(q) || o.code.toLowerCase().includes(q)
                ) : opts;
              }}
              renderOption={(props, opt) => (
                <li {...props} key={opt.id}>
                  <Box>
                    <Typography variant="body2" fontWeight={500}>{opt.label}</Typography>
                    {opt.code && (
                      <Typography variant="caption" color="text.secondary">{opt.code}</Typography>
                    )}
                  </Box>
                </li>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Product *"
                  placeholder={productsLoading ? 'Loading…' : 'Search by name or code'}
                  error={productsError}
                />
              )}
            />
            {productsError && (
              <FormHelperText error>Could not load products. Check your connection.</FormHelperText>
            )}
          </Box>

          {/* Batch No */}
          <TextField
            label="Batch No *"
            size="small"
            fullWidth
            value={form.batchNo}
            onChange={(e) => set('batchNo', e.target.value)}
            placeholder="e.g. BUD-2026-001"
          />

          {/* Sample Type */}
          <StringAutocomplete
            label="Sample Type"
            options={SAMPLE_TYPE_OPTIONS}
            value={form.sampleType}
            onChange={(v) => set('sampleType', v)}
            required
            minWidth={280}
          />

          {/* Priority */}
          <Autocomplete
            size="small"
            fullWidth
            options={PRIORITY_OPTIONS}
            value={PRIORITY_OPTIONS.find((o) => o.value === form.priority) ?? PRIORITY_OPTIONS[1]}
            onChange={(_, opt) => { if (opt) set('priority', opt.value); }}
            getOptionLabel={(opt) => opt.label}
            isOptionEqualToValue={(opt, val) => opt.value === val.value}
            disableClearable
            ListboxProps={{ style: { minWidth: 200 } }}
            renderInput={(params) => <TextField {...params} label="Priority" />}
          />
        </Box>

        {/* ── Section: Quantity & Storage ── */}
        <Typography variant="overline" fontWeight={700} color="text.secondary" sx={{ letterSpacing: 1 }}>
          Quantity &amp; Storage
        </Typography>
        <Divider sx={{ my: 1.5 }} />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
          {/* Quantity + Unit */}
          <Stack direction="row" spacing={1.5}>
            <TextField
              label="Quantity"
              size="small"
              value={form.quantity}
              onChange={(e) => set('quantity', e.target.value)}
              sx={{ flex: 2 }}
              placeholder="e.g. 100"
              type="number"
              slotProps={{ htmlInput: { min: 0 } }}
            />
            <Autocomplete
              size="small"
              options={UNIT_OPTIONS}
              value={form.unit}
              onChange={(_, v) => set('unit', v ?? 'g')}
              onInputChange={(_, v, reason) => { if (reason === 'input') set('unit', v); }}
              freeSolo
              disableClearable
              sx={{ flex: 1 }}
              ListboxProps={{ style: { minWidth: 140 } }}
              renderInput={(params) => <TextField {...params} label="Unit" />}
            />
          </Stack>

          {/* Storage Location */}
          <StringAutocomplete
            label="Storage Location"
            options={STORAGE_OPTIONS}
            value={form.storageLocation}
            onChange={(v) => set('storageLocation', v)}
            minWidth={280}
          />
        </Box>

        {/* ── Section: Dates ── */}
        <Typography variant="overline" fontWeight={700} color="text.secondary" sx={{ letterSpacing: 1 }}>
          Dates
        </Typography>
        <Divider sx={{ my: 1.5 }} />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5, mb: 3 }}>
          {/* Received Date */}
          <Box>
            <TextField
              label="Received Date *"
              size="small"
              fullWidth
              type="date"
              value={form.receivedDate}
              onChange={(e) => { set('receivedDate', e.target.value); touch('receivedDate'); }}
              onBlur={() => touch('receivedDate')}
              error={!!visibleErrors.receivedDate}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today() } }}
            />
            {visibleErrors.receivedDate && (
              <FormHelperText error>{visibleErrors.receivedDate}</FormHelperText>
            )}
          </Box>

          {/* Due Date */}
          <Box>
            <TextField
              label="Due Date"
              size="small"
              fullWidth
              type="date"
              value={form.dueDate}
              onChange={(e) => { set('dueDate', e.target.value); touch('dueDate'); }}
              onBlur={() => touch('dueDate')}
              error={!!visibleErrors.dueDate}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.receivedDate || undefined } }}
            />
            {visibleErrors.dueDate && (
              <FormHelperText error>{visibleErrors.dueDate}</FormHelperText>
            )}
          </Box>

          {/* Manufacturing Date */}
          <Box>
            <TextField
              label="Manufacturing Date"
              size="small"
              fullWidth
              type="date"
              value={form.mfgDate}
              onChange={(e) => { set('mfgDate', e.target.value); touch('mfgDate'); }}
              onBlur={() => touch('mfgDate')}
              error={!!visibleErrors.mfgDate}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: form.receivedDate || today() } }}
            />
            {visibleErrors.mfgDate && (
              <FormHelperText error>{visibleErrors.mfgDate}</FormHelperText>
            )}
          </Box>

          {/* Expiry Date */}
          <Box>
            <TextField
              label="Expiry Date"
              size="small"
              fullWidth
              type="date"
              value={form.expiryDate}
              onChange={(e) => { set('expiryDate', e.target.value); touch('expiryDate'); }}
              onBlur={() => touch('expiryDate')}
              error={!!visibleErrors.expiryDate}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: form.mfgDate || undefined } }}
            />
            {visibleErrors.expiryDate && (
              <FormHelperText error>{visibleErrors.expiryDate.trim()}</FormHelperText>
            )}
          </Box>
        </Box>

        {/* ── Section: Remarks ── */}
        <Typography variant="overline" fontWeight={700} color="text.secondary" sx={{ letterSpacing: 1 }}>
          Remarks
        </Typography>
        <Divider sx={{ my: 1.5 }} />

        <TextField
          label="Remarks"
          size="small"
          fullWidth
          multiline
          minRows={3}
          value={form.remarks}
          onChange={(e) => set('remarks', e.target.value)}
          placeholder="Additional notes, special handling instructions..."
        />

        {/* ── Actions ── */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="flex-end" sx={{ mt: 3 }}>
          <Button variant="outlined" onClick={() => navigate('/samples')} disabled={registerMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="outlined"
            startIcon={registerMutation.isPending ? <CircularProgress size={16} /> : <Assignment />}
            disabled={!canSubmit || registerMutation.isPending}
            onClick={() => { setTouched({ receivedDate: true, dueDate: true, mfgDate: true, expiryDate: true }); if (canSubmit) registerMutation.mutate(false); }}
          >
            Register Sample
          </Button>
          <Button
            variant="contained"
            startIcon={registerMutation.isPending ? <CircularProgress size={16} /> : <Science />}
            disabled={!canSubmit || registerMutation.isPending}
            onClick={() => { setTouched({ receivedDate: true, dueDate: true, mfgDate: true, expiryDate: true }); if (canSubmit) registerMutation.mutate(true); }}
          >
            Register &amp; Generate Worksheet
          </Button>
        </Stack>
      </Card>
    </Box>
  );
}
