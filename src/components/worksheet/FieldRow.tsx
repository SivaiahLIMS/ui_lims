import React from 'react';
import {
  Stack, TextField, FormControl, InputLabel, Select, MenuItem,
  Chip, IconButton, Tooltip, Typography,
} from '@mui/material';
import { Delete } from '@mui/icons-material';
import {
  ParsedField, FieldType, FIELD_TYPES, FIELD_TYPE_LABELS, FIELD_TYPE_COLORS,
} from './types';

interface Props {
  field: ParsedField;
  onChange: (f: ParsedField) => void;
  onDelete: () => void;
}

export default function FieldRow({ field, onChange, onDelete }: Props) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 0.5 }}>
      <TextField
        size="small" label="Label" value={field.fieldLabel} sx={{ flex: 2 }}
        onChange={(e) => onChange({ ...field, fieldLabel: e.target.value })}
      />
      <FormControl size="small" sx={{ flex: 1.5 }}>
        <InputLabel>Type</InputLabel>
        <Select
          label="Type" value={field.fieldType}
          onChange={(e) => onChange({ ...field, fieldType: e.target.value as FieldType })}
          renderValue={(v) => (
            <Typography variant="body2" sx={{ color: FIELD_TYPE_COLORS[v as FieldType] ?? 'text.primary', fontWeight: 600 }}>
              {FIELD_TYPE_LABELS[v as FieldType]}
            </Typography>
          )}
        >
          {FIELD_TYPES.map((t) => (
            <MenuItem key={t} value={t}>
              <Typography variant="body2" sx={{ color: FIELD_TYPE_COLORS[t] ?? 'text.primary', fontWeight: 500 }}>
                {FIELD_TYPE_LABELS[t]}
              </Typography>
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <TextField
        size="small" label="Unit" value={field.unit ?? ''} sx={{ width: 72 }}
        onChange={(e) => onChange({ ...field, unit: e.target.value })}
      />
      <Chip
        label={field.required ? 'Req.' : 'Opt.'} size="small"
        color={field.required ? 'warning' : 'default'}
        onClick={() => onChange({ ...field, required: !field.required })}
        sx={{ cursor: 'pointer', flexShrink: 0, height: 22, fontSize: 11 }}
      />
      <Tooltip title="Remove field">
        <IconButton size="small" onClick={onDelete} sx={{ color: 'error.light', flexShrink: 0 }}>
          <Delete sx={{ fontSize: 15 }} />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
