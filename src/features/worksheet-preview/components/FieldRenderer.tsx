import { Box } from '@mui/material';
import type { WorksheetDraftValue, FieldContext } from '../types/worksheetDraft.types';
import InlineFieldChip from './InlineFieldChip';

interface FieldRendererProps {
  field: any;
  mode: 'readonly' | 'interactive';
  value: WorksheetDraftValue | undefined;
  context: FieldContext;
  onClick: (field: any, context: FieldContext) => void;
}

export default function FieldRenderer({ field, mode, value, context, onClick }: FieldRendererProps) {
  if (mode === 'readonly') {
    const placeholder = field.placeholderText?.trim() || field.label?.trim() || '______';
    return (
      <Box
        component="span"
        sx={{
          display: 'inline',
          borderBottom: '1.5px dotted #bbb',
          px: 0.5, mx: 0.25,
          fontSize: 13, color: 'text.disabled', fontStyle: 'italic',
          verticalAlign: 'baseline',
        }}
      >
        {placeholder}
      </Box>
    );
  }

  return (
    <InlineFieldChip
      field={field}
      value={value}
      onClick={() => onClick(field, context)}
    />
  );
}
