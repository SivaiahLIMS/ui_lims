import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Stack, Chip, Drawer, IconButton,
  TextField, Autocomplete, CircularProgress, Divider, Button, alpha,
} from '@mui/material';
import {
  Close, CheckCircle, Warning, Build, Science,
  Draw, AttachFile, History,
} from '@mui/icons-material';
import { worksheetDraftApi } from '../api/worksheetDraftApi';
import { FT_COLORS, FT_LABELS } from './InlineFieldChip';
import type {
  WorksheetDraftValue, WorksheetLookups, FieldHistoryEntry,
} from '../types/worksheetDraft.types';

// ── FieldValueEditor ──────────────────────────────────────────────────────────

interface FieldValueEditorProps {
  field: any;
  value: WorksheetDraftValue | undefined;
  lookups: WorksheetLookups;
  onChange: (patch: Partial<WorksheetDraftValue>) => void;
}

function FieldValueEditor({ field, value, lookups, onChange }: FieldValueEditorProps) {
  const ft = (field.fieldType ?? '').toUpperCase();
  const unit = field.defaultUnit;

  switch (ft) {
    case 'NUMBER':
    case 'RESULT':
      return (
        <TextField
          label={field.label || 'Value'}
          type="number"
          size="small"
          fullWidth
          value={value?.value ?? ''}
          slotProps={{
            input: {
              endAdornment: unit
                ? <Typography fontSize={12} color="text.secondary" sx={{ pl: 0.5, whiteSpace: 'nowrap' }}>{unit}</Typography>
                : undefined,
            },
          }}
          onChange={(e) => {
            const n = e.target.value === '' ? null : Number(e.target.value);
            onChange({
              value: n,
              displayValue: n !== null ? `${n}${unit ? ` ${unit}` : ''}` : null,
              unit: unit ?? null,
            });
          }}
        />
      );

    case 'TEXT':
      return (
        <TextField
          label={field.label || 'Value'}
          size="small"
          fullWidth
          value={value?.value ?? ''}
          onChange={(e) => onChange({ value: e.target.value, displayValue: e.target.value })}
        />
      );

    case 'TEXTAREA':
    case 'ELN':
      return (
        <TextField
          label={field.label || 'Observation / Note'}
          multiline minRows={5}
          size="small"
          fullWidth
          value={value?.elnNote ?? value?.value ?? ''}
          onChange={(e) =>
            onChange({ value: e.target.value, elnNote: e.target.value, displayValue: 'Note' })
          }
        />
      );

    case 'INSTRUMENT':
    case 'INSTRUMENT_SELECTOR': {
      const selected = lookups.instruments.find((x) => x.id === value?.instrumentId) ?? null;
      return (
        <Autocomplete
          size="small"
          options={lookups.instruments}
          value={selected}
          loading={lookups.instrumentsLoading}
          getOptionLabel={(o) => o.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, sel) =>
            onChange({
              instrumentId: sel?.id ?? null,
              value: sel?.id ?? null,
              displayValue: sel?.label ?? null,
            })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Select Instrument"
              size="small"
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <>
                    <Build sx={{ fontSize: 14, color: FT_COLORS.INSTRUMENT, mr: 0.5 }} />
                    {params.InputProps?.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    {lookups.instrumentsLoading && <CircularProgress size={12} />}
                    {params.InputProps?.endAdornment}
                  </>
                ),
              }}
            />
          )}
          renderOption={(props, option) => (
            <Box component="li" {...props}>
              <Box>
                <Typography fontSize={13} fontWeight={500}>{option.label}</Typography>
                {option.sub && <Typography fontSize={11} color="text.secondary">{option.sub}</Typography>}
              </Box>
            </Box>
          )}
        />
      );
    }

    case 'CHEMICAL':
    case 'CHEMICAL_SELECTOR': {
      const selected = lookups.chemicals.find((x) => x.id === value?.chemicalInventoryId) ?? null;
      return (
        <Autocomplete
          size="small"
          options={lookups.chemicals}
          value={selected}
          loading={lookups.chemicalsLoading}
          getOptionLabel={(o) => o.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, sel) =>
            onChange({
              chemicalInventoryId: sel?.id ?? null,
              value: sel?.id ?? null,
              displayValue: sel ? `${sel.label}${sel.sub ? ` · ${sel.sub}` : ''}` : null,
            })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Select Chemical"
              size="small"
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <>
                    <Science sx={{ fontSize: 14, color: FT_COLORS.CHEMICAL, mr: 0.5 }} />
                    {params.InputProps?.startAdornment}
                  </>
                ),
                endAdornment: (
                  <>
                    {lookups.chemicalsLoading && <CircularProgress size={12} />}
                    {params.InputProps?.endAdornment}
                  </>
                ),
              }}
            />
          )}
          renderOption={(props, option) => (
            <Box component="li" {...props}>
              <Box>
                <Typography fontSize={13} fontWeight={500}>{option.label}</Typography>
                {option.sub && <Typography fontSize={11} color="text.secondary">{option.sub}</Typography>}
              </Box>
            </Box>
          )}
        />
      );
    }

    case 'DATE':
      return (
        <TextField
          type="date" size="small" fullWidth label="Date"
          InputLabelProps={{ shrink: true }}
          value={value?.value ?? ''}
          onChange={(e) => onChange({ value: e.target.value, displayValue: e.target.value })}
        />
      );

    case 'TIME':
      return (
        <TextField
          type="time" size="small" fullWidth label="Time"
          InputLabelProps={{ shrink: true }}
          value={value?.value ?? ''}
          onChange={(e) => onChange({ value: e.target.value, displayValue: e.target.value })}
        />
      );

    case 'DATETIME':
      return (
        <TextField
          type="datetime-local" size="small" fullWidth label="Date & Time"
          InputLabelProps={{ shrink: true }}
          value={value?.value ?? ''}
          onChange={(e) => onChange({ value: e.target.value, displayValue: e.target.value })}
        />
      );

    case 'SIGNATURE':
      return (
        <Box sx={{ border: `1px dashed ${alpha('#4a148c', 0.4)}`, borderRadius: 2, p: 3, textAlign: 'center', bgcolor: alpha('#4a148c', 0.02) }}>
          <Draw sx={{ fontSize: 28, color: alpha('#4a148c', 0.35), mb: 1 }} />
          <Typography fontSize={13} color="text.secondary">Signature capture not available in preview</Typography>
        </Box>
      );

    case 'ATTACHMENT':
      return (
        <Box sx={{ border: `1px dashed ${alpha('#37474f', 0.4)}`, borderRadius: 2, p: 3, textAlign: 'center', bgcolor: alpha('#37474f', 0.02) }}>
          <AttachFile sx={{ fontSize: 28, color: alpha('#37474f', 0.35), mb: 1 }} />
          <Typography fontSize={13} color="text.secondary">File upload not available in preview</Typography>
        </Box>
      );

    default:
      return (
        <TextField
          label={field.label || 'Value'}
          size="small"
          fullWidth
          value={value?.value ?? ''}
          onChange={(e) => onChange({ value: e.target.value, displayValue: e.target.value })}
        />
      );
  }
}

// ── HistoryPanel ──────────────────────────────────────────────────────────────

interface HistoryPanelProps {
  templateId: number;
  fieldId: string;
}

function HistoryPanel({ templateId, fieldId }: HistoryPanelProps) {
  const [entries, setEntries] = useState<FieldHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    worksheetDraftApi
      .getFieldHistory(templateId, fieldId)
      .then((res) => setEntries(Array.isArray(res) ? res : []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [templateId, fieldId]);

  if (loading) {
    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <CircularProgress size={12} />
        <Typography fontSize={12} color="text.secondary">Loading history…</Typography>
      </Stack>
    );
  }

  if (entries.length === 0) {
    return (
      <Typography fontSize={12} color="text.disabled" fontStyle="italic">
        No previous entries.
      </Typography>
    );
  }

  return (
    <Stack spacing={1}>
      {entries.map((entry, i) => (
        <Box key={i} sx={{ px: 1.5, py: 1, borderRadius: 1, bgcolor: alpha('#000', 0.03), border: `1px solid ${alpha('#000', 0.06)}` }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline">
            <Typography fontSize={13} fontWeight={600}>{entry.displayValue ?? String(entry.value ?? '—')}</Typography>
            {entry.action && (
              <Chip label={entry.action} size="small" sx={{ fontSize: 9, height: 16 }} />
            )}
          </Stack>
          {(entry.modifiedBy || entry.modifiedAt) && (
            <Typography fontSize={11} color="text.secondary" sx={{ mt: 0.25 }}>
              {[entry.modifiedBy, entry.modifiedAt].filter(Boolean).join(' · ')}
            </Typography>
          )}
        </Box>
      ))}
    </Stack>
  );
}

// ── FieldEditDrawer ───────────────────────────────────────────────────────────

interface FieldEditDrawerProps {
  open: boolean;
  templateId: number;
  field: any | null;
  value: WorksheetDraftValue | undefined;
  lookups: WorksheetLookups;
  onClose: () => void;
  onChange: (fieldId: string, patch: WorksheetDraftValue) => void;
}

export default function FieldEditDrawer({
  open,
  templateId,
  field,
  value,
  lookups,
  onClose,
  onChange,
}: FieldEditDrawerProps) {
  // Local patch accumulated while drawer is open — committed on Done
  const [patch, setPatch] = useState<Partial<WorksheetDraftValue>>({});

  // Reset patch when a new field is opened
  useEffect(() => {
    if (open) setPatch({});
  }, [open, field?.fieldId]);

  if (!field) return null;

  const ft = (field.fieldType ?? '').toUpperCase();
  const color = FT_COLORS[ft] ?? '#1976d2';
  const typeLabel = FT_LABELS[ft] ?? ft;
  const merged: WorksheetDraftValue = {
    fieldId: field.fieldId,
    fieldType: ft,
    label: field.label ?? '',
    ...value,
    ...patch,
  };

  const handleUpdate = (p: Partial<WorksheetDraftValue>) => {
    setPatch((prev) => ({ ...prev, ...p }));
  };

  const handleDone = () => {
    if (Object.keys(patch).length > 0) {
      onChange(field.fieldId, {
        ...merged,
        ...patch,
        fieldId: field.fieldId,
        fieldType: ft,
        label: field.label ?? '',
        modified: true,
      });
    }
    onClose();
  };

  const handleCancel = () => {
    setPatch({});
    onClose();
  };

  const showElnNote = !['TEXTAREA', 'ELN', 'SIGNATURE', 'ATTACHMENT'].includes(ft);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={handleDone}
      PaperProps={{ sx: { width: 420, boxShadow: '0 0 48px rgba(0,0,0,0.14)' } }}
    >
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <Box sx={{ px: 3, pt: 3, pb: 2, borderBottom: `1px solid ${alpha(color, 0.18)}`, bgcolor: alpha(color, 0.03), flexShrink: 0 }}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Chip
                label={typeLabel}
                size="small"
                sx={{ bgcolor: alpha(color, 0.12), color, fontWeight: 700, fontSize: 10, mb: 1 }}
              />
              <Typography fontWeight={700} fontSize={16} lineHeight={1.3} sx={{ wordBreak: 'break-word' }}>
                {field.label?.trim() || field.placeholderText || field.fieldId || 'Field'}
              </Typography>
              <Typography fontSize={10} color="text.secondary" sx={{ mt: 0.5, fontFamily: 'monospace' }}>
                {field.fieldId}
              </Typography>
            </Box>
            <IconButton size="small" onClick={handleDone} sx={{ mt: -0.5, flexShrink: 0 }}>
              <Close fontSize="small" />
            </IconButton>
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
            {field.required && (
              <Chip label="Required" size="small" color="error" sx={{ fontSize: 10, height: 20 }} />
            )}
            {field.defaultUnit && (
              <Chip label={`Unit: ${field.defaultUnit}`} size="small" variant="outlined" sx={{ fontSize: 10, height: 20 }} />
            )}
            {field.confidence != null && (
              <Chip
                icon={<CheckCircle sx={{ fontSize: 11 }} />}
                label={`${Math.round(field.confidence * 100)}% confidence`}
                size="small"
                color={field.confidence > 0.8 ? 'success' : 'warning'}
                sx={{ fontSize: 10, height: 20 }}
              />
            )}
            {field.classifiedBy && (
              <Chip label={`By: ${field.classifiedBy}`} size="small" variant="outlined" sx={{ fontSize: 10, height: 20 }} />
            )}
          </Stack>
        </Box>

        {/* Scrollable body */}
        <Box sx={{ flex: 1, overflowY: 'auto', px: 3, py: 2.5 }}>

          <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ mb: 1.25, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Value
          </Typography>
          <FieldValueEditor
            field={field}
            value={merged}
            lookups={lookups}
            onChange={handleUpdate}
          />

          {showElnNote && (
            <>
              <Divider sx={{ my: 2.5 }} />
              <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ mb: 1.25, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                ELN Note
              </Typography>
              <TextField
                multiline minRows={4}
                size="small"
                fullWidth
                placeholder="Enter observation, note, or result…"
                value={patch.elnNote ?? value?.elnNote ?? ''}
                onChange={(e) => handleUpdate({ elnNote: e.target.value })}
                sx={{ '& .MuiInputBase-root': { fontSize: 13 } }}
              />
            </>
          )}

          {field.tooltip && (
            <>
              <Divider sx={{ my: 2.5 }} />
              <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ mb: 0.75, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Guidance
              </Typography>
              <Typography fontSize={12} color="text.secondary" sx={{ lineHeight: 1.6 }}>
                {field.tooltip}
              </Typography>
            </>
          )}

          <Divider sx={{ my: 2.5 }} />
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1.5 }}>
            <History sx={{ fontSize: 14, color: 'text.secondary' }} />
            <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
              History
            </Typography>
          </Stack>
          <HistoryPanel templateId={templateId} fieldId={field.fieldId} />
        </Box>

        {/* Footer */}
        <Box sx={{ px: 3, py: 2, borderTop: `1px solid ${alpha('#000', 0.07)}`, flexShrink: 0 }}>
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained" size="small" fullWidth
              onClick={handleDone}
              sx={{ bgcolor: color, '&:hover': { bgcolor: alpha(color, 0.85) } }}
            >
              Done
            </Button>
            <Button variant="outlined" size="small" sx={{ flexShrink: 0 }} onClick={handleCancel}>
              Cancel
            </Button>
          </Stack>
        </Box>
      </Box>
    </Drawer>
  );
}
