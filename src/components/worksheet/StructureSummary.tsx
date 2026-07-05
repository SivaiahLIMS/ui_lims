import React from 'react';
import { Stack, Typography, alpha, useTheme } from '@mui/material';
import { ParsedSection } from './types';

interface Props { sections: ParsedSection[]; }

export default function StructureSummary({ sections }: Props) {
  const theme = useTheme();

  const totalTests    = sections.reduce((s, sec) => s + sec.tests.length, 0);
  const totalFields   = sections.reduce((s, sec) => s + sec.tests.reduce((a, t) => a + t.fields.length, 0), 0);
  const totalFormulas = sections.reduce((s, sec) => s + sec.tests.reduce((a, t) => a + t.formulas.length, 0), 0);
  const totalLimits   = sections.reduce((s, sec) => s + sec.tests.reduce((a, t) => a + t.limits.length, 0), 0);

  const stats = [
    { label: 'Sections', value: sections.length, color: theme.palette.primary.main },
    { label: 'Tests',    value: totalTests,       color: theme.palette.secondary.main },
    { label: 'Fields',   value: totalFields,      color: theme.palette.success.main },
    { label: 'Formulas', value: totalFormulas,    color: theme.palette.info.main },
    { label: 'Limits',   value: totalLimits,      color: theme.palette.warning.main },
  ];

  return (
    <Stack direction="row" spacing={2} sx={{ px: 2.5, py: 1, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.grey[50], 0.8) }}>
      {stats.map((s) => (
        <Stack key={s.label} direction="row" spacing={0.5} alignItems="center">
          <Typography variant="caption" color="text.secondary">{s.label}:</Typography>
          <Typography variant="caption" fontWeight={700} sx={{ color: s.value > 0 ? s.color : 'text.disabled' }}>
            {s.value}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}
