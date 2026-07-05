import {
  Box, Typography, Chip, alpha, useTheme, Table, TableHead, TableRow,
  TableCell, TableBody, TableContainer, Paper,
} from '@mui/material';
import type { CoaTestResult } from '../../api/coaApi';

const RESULT_STATUS: Record<string, { color: string; bg: string }> = {
  PASS: { color: '#1b7a45', bg: 'rgba(27,122,69,0.1)' },
  FAIL: { color: '#c62828', bg: 'rgba(198,40,40,0.1)' },
  NA:   { color: '#546e7a', bg: 'rgba(84,110,122,0.1)' },
};

function ResultStatusBadge({ status }: { status?: 'PASS' | 'FAIL' | 'NA' }) {
  if (!status) return <Typography fontSize={12} color="text.disabled">—</Typography>;
  const cfg = RESULT_STATUS[status] ?? RESULT_STATUS.NA;
  return (
    <Chip
      label={status}
      size="small"
      sx={{ fontWeight: 700, fontSize: 10, height: 20, letterSpacing: 0.4, bgcolor: cfg.bg, color: cfg.color }}
    />
  );
}

interface CoaResultsTableProps {
  results: CoaTestResult[];
  compact?: boolean;
}

export default function CoaResultsTable({ results, compact = false }: CoaResultsTableProps) {
  const theme = useTheme();

  if (results.length === 0) {
    return (
      <Box sx={{ py: 4, textAlign: 'center' }}>
        <Typography fontSize={13} color="text.secondary" fontStyle="italic">No test results available.</Typography>
      </Box>
    );
  }

  const sorted = [...results].sort((a, b) => (a.sequenceNo ?? 0) - (b.sequenceNo ?? 0));

  return (
    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
      <Table size={compact ? 'small' : 'medium'}>
        <TableHead>
          <TableRow sx={{ bgcolor: alpha(theme.palette.grey[500], 0.07) }}>
            {['#', 'Test Name', 'Method No.', 'Specification', 'Result', 'Unit', 'Status'].map((h) => (
              <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.4, py: compact ? 0.75 : 1.25 }}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((row, i) => (
            <TableRow
              key={row.id ?? i}
              sx={{
                '&:last-child td': { borderBottom: 0 },
                bgcolor: row.status === 'FAIL' ? alpha('#c62828', 0.03) : 'transparent',
              }}
            >
              <TableCell sx={{ fontSize: 12, color: 'text.secondary', py: compact ? 0.5 : 1 }}>
                {row.sequenceNo ?? i + 1}
              </TableCell>
              <TableCell sx={{ fontSize: 13, fontWeight: 600, py: compact ? 0.5 : 1 }}>
                {row.testName}
              </TableCell>
              <TableCell sx={{ fontSize: 12, color: 'text.secondary', fontFamily: 'monospace', py: compact ? 0.5 : 1 }}>
                {row.methodNo ?? '—'}
              </TableCell>
              <TableCell sx={{ fontSize: 12, py: compact ? 0.5 : 1 }}>
                {row.specification ?? '—'}
              </TableCell>
              <TableCell sx={{ fontSize: 13, fontWeight: row.status === 'FAIL' ? 700 : 400, py: compact ? 0.5 : 1, color: row.status === 'FAIL' ? '#c62828' : 'text.primary' }}>
                {row.resultValue ?? '—'}
              </TableCell>
              <TableCell sx={{ fontSize: 12, color: 'text.secondary', py: compact ? 0.5 : 1 }}>
                {row.resultUnit ?? '—'}
              </TableCell>
              <TableCell sx={{ py: compact ? 0.5 : 1 }}>
                <ResultStatusBadge status={row.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
