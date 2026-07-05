import { Box, Tooltip, alpha, useTheme, Typography } from '@mui/material';
import { Build, Science, Draw, Notes, AttachFile, CalendarMonth, AccessTime, Warning } from '@mui/icons-material';
import type { WorksheetDraftValue } from '../types/worksheetDraft.types';

export const FT_LABELS: Record<string, string> = {
  TEXT: 'Text', TEXTAREA: 'Text Area', NUMBER: 'Number', ELN: 'ELN Note',
  INSTRUMENT: 'Instrument', CHEMICAL: 'Chemical', STANDARD: 'Standard',
  COLUMN: 'Column', DATE: 'Date', TIME: 'Time', DATETIME: 'Date & Time',
  SIGNATURE: 'Signature', ATTACHMENT: 'Attachment', RESULT: 'Result',
  INSTRUMENT_SELECTOR: 'Instrument', CHEMICAL_SELECTOR: 'Chemical',
};

export const FT_COLORS: Record<string, string> = {
  INSTRUMENT: '#1565c0', INSTRUMENT_SELECTOR: '#1565c0',
  CHEMICAL: '#b71c1c', CHEMICAL_SELECTOR: '#b71c1c',
  NUMBER: '#1b5e20', RESULT: '#1b5e20',
  SIGNATURE: '#4a148c',
  ELN: '#e65100', TEXTAREA: '#e65100',
  DATE: '#006064', TIME: '#006064', DATETIME: '#006064',
  ATTACHMENT: '#37474f',
  TEXT: '#546e7a',
};

interface InlineFieldChipProps {
  field: any;
  value: WorksheetDraftValue | undefined;
  onClick: () => void;
}

function FieldTypeIcon({ ft, color }: { ft: string; color: string }) {
  const sx = { fontSize: 11, color, flexShrink: 0 };
  if (ft === 'INSTRUMENT' || ft === 'INSTRUMENT_SELECTOR') return <Build sx={sx} />;
  if (ft === 'CHEMICAL' || ft === 'CHEMICAL_SELECTOR') return <Science sx={sx} />;
  if (ft === 'SIGNATURE') return <Draw sx={sx} />;
  if (ft === 'ELN' || ft === 'TEXTAREA') return <Notes sx={sx} />;
  if (ft === 'ATTACHMENT') return <AttachFile sx={sx} />;
  if (ft === 'DATE' || ft === 'DATETIME') return <CalendarMonth sx={sx} />;
  if (ft === 'TIME') return <AccessTime sx={sx} />;
  return null;
}

export default function InlineFieldChip({ field, value, onClick }: InlineFieldChipProps) {
  const theme = useTheme();
  const ft = (field.fieldType ?? '').toUpperCase();
  const color = FT_COLORS[ft] ?? theme.palette.primary.main;
  const typeLabel = FT_LABELS[ft] ?? ft;
  const unit = field.defaultUnit;
  const hasValue = !!value?.displayValue;

  const tooltip = [
    typeLabel,
    unit ? `Unit: ${unit}` : null,
    field.required ? 'Required' : null,
    field.confidence != null ? `${Math.round(field.confidence * 100)}% confidence` : null,
  ].filter(Boolean).join(' · ');

  return (
    <Tooltip title={tooltip} placement="top">
      <Box
        component="span"
        onClick={onClick}
        sx={{
          display: 'inline-flex', alignItems: 'center', gap: 0.4,
          mx: 0.25, px: 0.75, py: '1px',
          border: `1px solid ${hasValue ? alpha(color, 0.55) : alpha(color, 0.35)}`,
          borderRadius: '4px',
          bgcolor: hasValue ? alpha(color, 0.08) : alpha(color, 0.04),
          cursor: 'pointer', verticalAlign: 'middle',
          fontSize: 11, fontWeight: hasValue ? 600 : 400,
          color: hasValue ? color : alpha(color, 0.7),
          lineHeight: 1.7,
          transition: 'all 0.15s ease',
          '&:hover': { bgcolor: alpha(color, 0.14), borderColor: color },
        }}
      >
        <FieldTypeIcon ft={ft} color={hasValue ? color : alpha(color, 0.6)} />
        <span>
          {hasValue
            ? value!.displayValue
            : `${typeLabel}${unit ? ` (${unit})` : ''}`}
        </span>
        {field.required && !hasValue && (
          <Warning sx={{ fontSize: 10, color: 'error.main', ml: 0.15 }} />
        )}
      </Box>
    </Tooltip>
  );
}
