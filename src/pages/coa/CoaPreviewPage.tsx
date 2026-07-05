import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Stack, Button, IconButton, CircularProgress, Alert, alpha, useTheme, Paper,
} from '@mui/material';
import { ArrowBack, Download } from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { coaApi } from '../../api/coaApi';
import { useUIStore } from '../../store/uiStore';
import CoaStatusChip from '../../features/coa/CoaStatusChip';
import CoaPreviewDocument from '../../features/coa/CoaPreviewDocument';
import CoaLifecycleActions from '../../features/coa/CoaLifecycleActions';
import { SubmitReviewDialog, ApprovalDialog, RejectDialog } from '../../features/coa/CoaDialogs';

export default function CoaPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const coaId = Number(id);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['coa', id],
    queryFn: () => coaApi.get(coaId, currentBranchId),
    enabled: !!id,
    retry: false,
  });

  const coa: any = (data as any)?.data ?? data;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['coa', id] });
    refetch();
  };

  const downloadPdf = () => {
    if (!coa?.pdfFileId) return;
    coaApi.pdf(coaId, currentBranchId).then((res: any) => {
      const blob = res?.data ?? res;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${coa.coaNo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><CircularProgress /></Box>;
  }

  if (isError || !coa) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ fontSize: 13 }}>
          COA not found or failed to load.
        </Alert>
        <Button sx={{ mt: 2 }} startIcon={<ArrowBack />} onClick={() => navigate('/coa')}>Back to List</Button>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: alpha(theme.palette.grey[500], 0.06) }}>

      {/* ── Toolbar ───────────────────────────────────────────────────────────── */}
      <Box sx={{ px: 3, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper', flexShrink: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton size="small" onClick={() => navigate(`/coa/${coaId}`)} sx={{ color: 'text.secondary' }}>
              <ArrowBack />
            </IconButton>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography fontWeight={700} fontSize={15} sx={{ fontFamily: 'monospace' }}>{coa.coaNo}</Typography>
              <CoaStatusChip status={coa.status} />
              <Typography fontSize={12} color="text.secondary">v{coa.version}</Typography>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" gap={1}>
            {coa.pdfFileId && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<Download sx={{ fontSize: 14 }} />}
                onClick={downloadPdf}
                sx={{ fontSize: 12 }}
              >
                Download PDF
              </Button>
            )}
            <CoaLifecycleActions
              coa={coa}
              onRefresh={refresh}
              onSubmitReview={() => setSubmitOpen(true)}
              onApprove={() => setApproveOpen(true)}
              onReject={() => setRejectOpen(true)}
              compact
            />
          </Stack>
        </Stack>
      </Box>

      {/* ── Document area ─────────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
        <CoaPreviewDocument coa={coa} />
      </Box>

      {/* Dialogs */}
      <SubmitReviewDialog open={submitOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setSubmitOpen(false)} onSuccess={refresh} />
      <ApprovalDialog open={approveOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setApproveOpen(false)} onSuccess={refresh} />
      <RejectDialog open={rejectOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setRejectOpen(false)} onSuccess={refresh} />
    </Box>
  );
}
