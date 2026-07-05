import React, { useState } from 'react';
import {
  Box, Stack, Typography, Chip, Button, IconButton,
  Tooltip, alpha, useTheme, Collapse,
} from '@mui/material';
import { Add, Delete, ContentCopy, Tune, ExpandMore, ExpandLess, FunctionsRounded } from '@mui/icons-material';
import TextField from '@mui/material/TextField';
import ProcedureBlockPreview from './ProcedureBlockPreview';
import FieldRow from './FieldRow';
import { ParsedTest, ParsedField, ParsedFormula, ParsedLimit } from './types';

interface Props {
  test: ParsedTest;
  onChange: (t: ParsedTest) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function EmptySlot({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <Box sx={{
      py: 1, px: 1.5, borderRadius: 1, textAlign: 'center',
      bgcolor: alpha(theme.palette.grey[500], 0.04),
      border: `1px dashed ${theme.palette.divider}`,
    }}>
      <Typography variant="caption" color="text.disabled">{label}</Typography>
    </Box>
  );
}

export default function TestCard({ test, onChange, onDelete, onDuplicate }: Props) {
  const theme = useTheme();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const updateField   = (i: number, f: ParsedField)   => { const a = [...test.fields];   a[i] = f; onChange({ ...test, fields: a }); };
  const deleteField   = (i: number)                   => onChange({ ...test, fields: test.fields.filter((_, j) => j !== i) });
  const addField      = ()                            => onChange({ ...test, fields: [...test.fields, { fieldKey: `field_${Date.now()}`, fieldLabel: 'New Field', fieldType: 'TEXT' as const, required: false }] });

  const updateFormula = (i: number, f: ParsedFormula) => { const a = [...test.formulas]; a[i] = f; onChange({ ...test, formulas: a }); };
  const deleteFormula = (i: number)                   => onChange({ ...test, formulas: test.formulas.filter((_, j) => j !== i) });
  const addFormula    = ()                            => onChange({ ...test, formulas: [...test.formulas, { expression: '', resultSymbol: 'result', resultUnit: '' }] });

  const updateLimit   = (i: number, l: ParsedLimit)   => { const a = [...test.limits];   a[i] = l; onChange({ ...test, limits: a }); };
  const deleteLimit   = (i: number)                   => onChange({ ...test, limits: test.limits.filter((_, j) => j !== i) });
  const addLimit      = ()                            => onChange({ ...test, limits: [...test.limits, {}] });

  const hasBlocks    = Array.isArray(test.procedureBlocks) && test.procedureBlocks.length > 0;
  const hasProcedure = hasBlocks || (test.procedureText?.trim().length ?? 0) > 0;

  return (
    <Box sx={{ mb: 2 }}>
      {/* Inline toolbar — just duplicate + delete, very subtle */}
      <Stack direction="row" justifyContent="flex-end" spacing={0.25} sx={{ mb: 0.25 }}>
        <Tooltip title="Duplicate test">
          <IconButton size="small" onClick={onDuplicate} sx={{ opacity: 0.45 }}>
            <ContentCopy sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete test">
          <IconButton size="small" onClick={onDelete} sx={{ color: 'error.light', opacity: 0.55 }}>
            <Delete sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>
      </Stack>

      {/* Procedure preview — primary content */}
      {hasProcedure && (
        <Box
          sx={{
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 1.5, p: 1.75, mb: 1,
            bgcolor: '#fafafa', lineHeight: 2.2,
          }}
        >
          <ProcedureBlockPreview
            blocks={hasBlocks ? test.procedureBlocks : undefined}
            procedureText={!hasBlocks ? test.procedureText : undefined}
          />
        </Box>
      )}

      {/* Advanced toggle */}
      <Box
        sx={{
          display: 'flex', alignItems: 'center', gap: 0.75, cursor: 'pointer',
          color: 'text.disabled', mb: showAdvanced ? 1 : 0, userSelect: 'none',
        }}
        onClick={() => setShowAdvanced((p) => !p)}
      >
        <Tune sx={{ fontSize: 13 }} />
        <Typography variant="caption" fontWeight={700} sx={{ letterSpacing: 0.5 }}>
          ADVANCED
        </Typography>
        {test.formulas.length > 0 && (
          <Chip label={`${test.formulas.length} formula`} size="small" color="info"
            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.75 } }} />
        )}
        {test.limits.length > 0 && (
          <Chip label={`${test.limits.length} limit`} size="small" color="warning"
            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.75 } }} />
        )}
        {showAdvanced
          ? <ExpandLess sx={{ fontSize: 14, ml: 'auto' }} />
          : <ExpandMore sx={{ fontSize: 14, ml: 'auto' }} />}
      </Box>

      <Collapse in={showAdvanced}>
        {/* Fields */}
        <Box sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Typography variant="caption" fontWeight={700} color="text.secondary">FIELDS</Typography>
              <Chip label={test.fields.length} size="small" sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.75 } }} />
            </Stack>
            <Button size="small" startIcon={<Add sx={{ fontSize: 13 }} />} onClick={addField} sx={{ fontSize: 11, py: 0.25 }}>
              Add Field
            </Button>
          </Stack>
          {test.fields.length === 0
            ? <EmptySlot label="No fields" />
            : test.fields.map((f, i) => (
                <FieldRow key={f.fieldKey} field={f}
                  onChange={(upd) => updateField(i, upd)}
                  onDelete={() => deleteField(i)} />
              ))
          }
        </Box>

        {/* Formulas */}
        <Box sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Typography variant="caption" fontWeight={700} color="text.secondary">FORMULAS</Typography>
              <Chip label={test.formulas.length} size="small" color={test.formulas.length > 0 ? 'info' : 'default'}
                sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.75 } }} />
            </Stack>
            <Button size="small" startIcon={<Add sx={{ fontSize: 13 }} />} onClick={addFormula} sx={{ fontSize: 11, py: 0.25 }}>
              Add Formula
            </Button>
          </Stack>
          {test.formulas.length === 0
            ? <EmptySlot label="No formulas" />
            : test.formulas.map((f, i) => (
                <Stack key={i} direction="row" spacing={1} alignItems="center" sx={{ py: 0.5 }}>
                  <FunctionsRounded sx={{ color: 'info.main', fontSize: 16, flexShrink: 0 }} />
                  <TextField size="small" fullWidth label="Expression" value={f.expression}
                    onChange={(e) => updateFormula(i, { ...f, expression: e.target.value })}
                    slotProps={{ input: { style: { fontFamily: 'monospace', fontSize: 12 } } }} />
                  <TextField size="small" label="Symbol" value={f.resultSymbol} sx={{ width: 90 }}
                    onChange={(e) => updateFormula(i, { ...f, resultSymbol: e.target.value })} />
                  <TextField size="small" label="Unit" value={f.resultUnit} sx={{ width: 72 }}
                    onChange={(e) => updateFormula(i, { ...f, resultUnit: e.target.value })} />
                  <Tooltip title="Remove">
                    <IconButton size="small" onClick={() => deleteFormula(i)} sx={{ color: 'error.light' }}>
                      <Delete sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ))
          }
        </Box>

        {/* Limits */}
        <Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Typography variant="caption" fontWeight={700} color="text.secondary">SPEC LIMITS</Typography>
              <Chip label={test.limits.length} size="small" color={test.limits.length > 0 ? 'warning' : 'default'}
                sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.75 } }} />
            </Stack>
            <Button size="small" startIcon={<Add sx={{ fontSize: 13 }} />} onClick={addLimit} sx={{ fontSize: 11, py: 0.25 }}>
              Add Limit
            </Button>
          </Stack>
          {test.limits.length === 0
            ? <EmptySlot label="No spec limits" />
            : test.limits.map((lim, i) => (
                <Box key={i} sx={{
                  p: 1.5, mb: 0.75, borderRadius: 1,
                  bgcolor: alpha(theme.palette.warning.main, 0.04),
                  border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`,
                }}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                    {[
                      { key: 'specMin', label: 'Spec Min' }, { key: 'specMax', label: 'Spec Max' },
                      { key: 'alertMin', label: 'OOT Min' }, { key: 'alertMax', label: 'OOT Max' },
                    ].map(({ key, label }) => (
                      <TextField key={key} size="small" label={label} value={(lim as any)[key] ?? ''} sx={{ width: 95 }}
                        onChange={(e) => updateLimit(i, { ...lim, [key]: e.target.value })} />
                    ))}
                    <TextField size="small" label="Limit Text" value={lim.limitText ?? ''} sx={{ flex: 1, minWidth: 160 }}
                      onChange={(e) => updateLimit(i, { ...lim, limitText: e.target.value })} />
                    <Tooltip title="Remove">
                      <IconButton size="small" onClick={() => deleteLimit(i)} sx={{ color: 'error.light' }}>
                        <Delete sx={{ fontSize: 15 }} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Box>
              ))
          }
        </Box>
      </Collapse>
    </Box>
  );
}
