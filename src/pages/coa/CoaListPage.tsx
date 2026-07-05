import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Stack, Button, TextField, InputAdornment, IconButton,
  Chip, alpha, useTheme, CircularProgress, Alert, Paper,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Tooltip, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
  Search, Refresh, Visibility, PictureAsPdf, Download, AutoAwesome,
  Settings, Add,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { coaApi, type CoaStatus } from '../../api/coaApi';
import { useUIStore } from '../../store/uiStore';
import { ActionGuard } from '../../components/PermissionGuard';
import CoaStatusChip from '../../features/coa/CoaStatusChip';
import GenerateCoaDialog from '../../features/coa/GenerateCoaDialog';

const STATUS_FILTERS: (CoaStatus | 'ALL')[] = ['ALL', 'DRAFT', 'QA_REVIEW_PENDING', 'APPROVED', 'REJECTED', 'RELEASED'];

const STATUS_LABEL: Partial<Record<CoaStatus | 'ALL', string>> = {
  ALL: 'All', DRAFT: 'Draft', QA_REVIEW_PENDING: 'QA Review', APPROVED: 'Approved',
  REJECTED: 'Rejected', RELEASED: 'Released',
};

export default function CoaListPage() {
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CoaStatus | 'ALL'>('ALL');
  const [generateOpen, setGenerateOpen] = useState(false);

  const downloadRowPdf = (row: any, e: React.MouseEvent) => {
    e.stopPropagation();
    coaApi.pdf(row.id, currentBranchId).then((res: any) => {
      const blob = res?.data ?? res;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${row.coaNo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['coa-list', currentBranchId],
    queryFn: () => coaApi.list(currentBranchId),
    retry: false,
  });

  const rows: any[] = useMemo(() => {
    const raw: any[] = Array.isArray(data) ? data : (data as any)?.data ?? (data as any)?.content ?? [];
    return raw
      .filter((r) => statusFilter === 'ALL' || r.status === statusFilter)
      .filter((r) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          (r.coaNo ?? '').toLowerCase().includes(q) ||
          (r.productName ?? '').toLowerCase().includes(q) ||
          (r.batchNo ?? '').toLowerCase().includes(q) ||
          (r.sampleNo ?? '').toLowerCase().includes(q)
        );
      });
  }, [data, search, statusFilter]);

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* Fixed header */}
      <Box sx={{ px: 3, pt: 2.5, pb: 0, flexShrink: 0, bgcolor: 'background.default' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={800} fontSize={20}>Certificate of Analysis</Typography>
            <Typography fontSize={13} color="text.secondary">
              Generate, review, approve, and release COAs for tested samples.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Settings sx={{ fontSize: 15 }} />}
              onClick={() => navigate('/coa/templates')}
              sx={{ fontSize: 12 }}
            >
              Templates
            </Button>
            <ActionGuard permission="COA_GENERATE" label="generate COA">
              <Button
                variant="contained"
                size="small"
                startIcon={<AutoAwesome sx={{ fontSize: 15 }} />}
                onClick={() => setGenerateOpen(true)}
                sx={{ fontSize: 12 }}
              >
                Generate COA
              </Button>
            </ActionGuard>
          </Stack>
        </Stack>

        {/* Filters */}
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ pb: 2 }} flexWrap="wrap" gap={1}>
        <TextField
          size="small"
          placeholder="Search COA No, product, batch…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16 }} /></InputAdornment> }}
          sx={{ width: 280, '& .MuiInputBase-root': { fontSize: 13 } }}
        />
        <ToggleButtonGroup
          size="small"
          exclusive
          value={statusFilter}
          onChange={(_, v) => v && setStatusFilter(v)}
        >
          {STATUS_FILTERS.map((s) => (
            <ToggleButton key={s} value={s} sx={{ fontSize: 11, px: 1.5, textTransform: 'none' }}>
              {STATUS_LABEL[s] ?? s}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <IconButton size="small" onClick={() => refetch()} disabled={isLoading} sx={{ ml: 'auto' }}>
          <Refresh fontSize="small" />
        </IconButton>
      </Stack>
      </Box>{/* end fixed header */}

      {/* Scrollable body */}
      <Box sx={{ flex: 1, overflowY: 'auto', px: 3, pb: 3 }}>

        {/* Error */}
        {isError && (
          <Alert severity="error" sx={{ mb: 2, fontSize: 13 }}>
            Failed to load COAs. The backend may not have the COA endpoints yet.
          </Alert>
        )}

        {/* Table */}
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <TableContainer sx={{ flex: 1 }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                {['COA No', 'Product', 'Batch No', 'Sample No', 'Status', 'Version', 'Generated By', 'Generated At', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'text.secondary', bgcolor: alpha(theme.palette.grey[500], 0.07), py: 1.25 }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} sx={{ textAlign: 'center', py: 6 }}>
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} sx={{ textAlign: 'center', py: 6 }}>
                    <AutoAwesome sx={{ fontSize: 36, color: 'text.disabled', mb: 1.5, display: 'block', mx: 'auto' }} />
                    <Typography fontSize={14} color="text.secondary" gutterBottom>No COAs found</Typography>
                    <Typography fontSize={12} color="text.disabled">Generate a COA from an approved worksheet to get started.</Typography>
                  </TableCell>
                </TableRow>
              ) : rows.map((row) => (
                <TableRow
                  key={row.id}
                  hover
                  onClick={() => navigate(`/coa/${row.id}`)}
                  sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 0 } }}
                >
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: 'primary.main' }}>{row.coaNo}</TableCell>
                  <TableCell sx={{ fontSize: 13 }}>{row.productName ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 12, fontFamily: 'monospace' }}>{row.batchNo ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 12 }}>{row.sampleNo ?? '—'}</TableCell>
                  <TableCell><CoaStatusChip status={row.status} /></TableCell>
                  <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>v{row.version}</TableCell>
                  <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>{row.generatedByName ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 11, color: 'text.secondary' }}>
                    {row.generatedAt ? new Date(row.generatedAt).toLocaleDateString() : '—'}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="View Detail">
                        <IconButton size="small" onClick={() => navigate(`/coa/${row.id}`)}>
                          <Visibility sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Preview COA">
                        <IconButton size="small" onClick={() => navigate(`/coa/${row.id}/preview`)}>
                          <PictureAsPdf sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      {row.pdfFileId && (
                        <Tooltip title="Download PDF">
                          <IconButton size="small" onClick={(e) => downloadRowPdf(row, e)}>
                            <Download sx={{ fontSize: 15 }} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Row count footer */}
        {rows.length > 0 && (
          <Box sx={{ px: 2, py: 1, borderTop: `1px solid ${theme.palette.divider}`, bgcolor: alpha(theme.palette.grey[500], 0.03) }}>
            <Typography fontSize={11} color="text.secondary">{rows.length} COA{rows.length !== 1 ? 's' : ''} shown</Typography>
          </Box>
        )}
      </Paper>
      </Box>{/* end scrollable body */}

      <GenerateCoaDialog open={generateOpen} onClose={() => setGenerateOpen(false)} />
    </Box>
  );
}
