import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Stack, Button, Chip, alpha, useTheme,
  IconButton, CircularProgress, Alert, Divider, Paper, Grid, Tooltip,
} from '@mui/material';
import {
  ArrowBack, Visibility, Person, AccessTime, Comment,
  QrCode2, PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { coaApi } from '../../api/coaApi';
import { useUIStore } from '../../store/uiStore';
import CoaStatusChip from '../../features/coa/CoaStatusChip';
import CoaResultsTable from '../../features/coa/CoaResultsTable';
import CoaLifecycleActions from '../../features/coa/CoaLifecycleActions';
import { SubmitReviewDialog, ApprovalDialog, RejectDialog } from '../../features/coa/CoaDialogs';

// ── Small helpers ─────────────────────────────────────────────────────────────

function MetaCard({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, height: '100%' }}>
      <Typography fontSize={11} fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5, mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  );
}

function LabelValue({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, mb: 0.75 }}>
      <Typography fontSize={11} fontWeight={600} color="text.secondary" sx={{ minWidth: 130 }}>{label}</Typography>
      <Typography fontSize={12}>{value ?? '—'}</Typography>
    </Box>
  );
}

function PersonEvent({ by, at, label }: { by?: string; at?: string; label: string }) {
  if (!by && !at) return <Typography fontSize={12} color="text.disabled" fontStyle="italic">Not yet</Typography>;
  return (
    <Box sx={{ mb: 0.75 }}>
      <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.4, mb: 0.25 }}>{label}</Typography>
      <Stack direction="row" spacing={1.5}>
        {by && <Stack direction="row" spacing={0.5} alignItems="center"><Person sx={{ fontSize: 12, color: 'text.disabled' }} /><Typography fontSize={12}>{by}</Typography></Stack>}
        {at && <Stack direction="row" spacing={0.5} alignItems="center"><AccessTime sx={{ fontSize: 12, color: 'text.disabled' }} /><Typography fontSize={12}>{new Date(at).toLocaleString()}</Typography></Stack>}
      </Stack>
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function CoaDetailPage() {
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

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><CircularProgress /></Box>;
  }

  if (isError || !coa) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ fontSize: 13 }}>
          COA not found or failed to load. {isError ? 'The backend endpoint may not be available yet.' : ''}
        </Alert>
        <Button sx={{ mt: 2 }} startIcon={<ArrowBack />} onClick={() => navigate('/coa')}>Back to List</Button>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>

      {/* ── Top bar ───────────────────────────────────────────────────────────── */}
      <Box>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gap={2}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton size="small" onClick={() => navigate('/coa')} sx={{ color: 'text.secondary' }}>
              <ArrowBack />
            </IconButton>
            <Box>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography fontWeight={800} fontSize={20} sx={{ fontFamily: 'monospace' }}>{coa.coaNo}</Typography>
                <CoaStatusChip status={coa.status} size="medium" />
                <Chip label={`v${coa.version}`} size="small" variant="outlined" sx={{ fontSize: 11 }} />
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.5 }}>
                {coa.generatedByName && <Stack direction="row" spacing={0.5} alignItems="center"><Person sx={{ fontSize: 12, color: 'text.disabled' }} /><Typography fontSize={12} color="text.secondary">{coa.generatedByName}</Typography></Stack>}
                {coa.generatedAt && <Stack direction="row" spacing={0.5} alignItems="center"><AccessTime sx={{ fontSize: 12, color: 'text.disabled' }} /><Typography fontSize={12} color="text.secondary">{new Date(coa.generatedAt).toLocaleString()}</Typography></Stack>}
              </Stack>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" gap={1}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Visibility sx={{ fontSize: 14 }} />}
              onClick={() => navigate(`/coa/${coaId}/preview`)}
              sx={{ fontSize: 12 }}
            >
              Preview
            </Button>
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

      {/* ── Content grid ─────────────────────────────────────────────────────── */}
      <Grid container spacing={2.5}>

        {/* Product / Sample */}
        <Grid item xs={12} md={6}>
          <MetaCard title="Product & Sample">
            <LabelValue label="Product Name" value={coa.productName} />
            <LabelValue label="Batch No" value={coa.batchNo} />
            <LabelValue label="Sample No" value={coa.sampleNo} />
            <LabelValue label="AR No" value={coa.arNo} />
          </MetaCard>
        </Grid>

        {/* Dates */}
        <Grid item xs={12} md={6}>
          <MetaCard title="Dates">
            <LabelValue label="Mfg. Date" value={coa.mfgDate} />
            <LabelValue label="Exp. Date" value={coa.expDate} />
            <LabelValue label="Analysis Date" value={coa.analysisDate} />
            <LabelValue label="Release Date" value={coa.releaseDate} />
          </MetaCard>
        </Grid>

        {/* Test Results */}
        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
            <Typography fontSize={11} fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5, mb: 2 }}>
              Test Results
            </Typography>
            <CoaResultsTable results={coa.results ?? []} />
          </Paper>
        </Grid>

        {/* Review / Approval lifecycle */}
        <Grid item xs={12} md={8}>
          <MetaCard title="Review & Approval History">
            <Stack spacing={2}>
              <PersonEvent by={coa.generatedByName} at={coa.generatedAt} label="Generated" />
              <Divider />
              <PersonEvent by={coa.reviewedByName} at={coa.reviewedAt} label="Reviewed" />
              {coa.reviewRemarks && (
                <Stack direction="row" spacing={0.75} alignItems="flex-start">
                  <Comment sx={{ fontSize: 13, color: 'text.disabled', mt: 0.25 }} />
                  <Typography fontSize={12} color="text.secondary" fontStyle="italic">{coa.reviewRemarks}</Typography>
                </Stack>
              )}
              <Divider />
              {coa.status === 'REJECTED' ? (
                <>
                  <PersonEvent by={coa.rejectedByName} at={coa.rejectedAt} label="Rejected" />
                  {coa.rejectionReason && (
                    <Box sx={{ p: 1.25, borderRadius: 1.5, bgcolor: alpha('#c62828', 0.05), border: `1px solid ${alpha('#c62828', 0.2)}` }}>
                      <Typography fontSize={12} color="error.main">{coa.rejectionReason}</Typography>
                    </Box>
                  )}
                </>
              ) : (
                <>
                  <PersonEvent by={coa.approvedByName} at={coa.approvedAt} label="Approved" />
                  {coa.approvalRemarks && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start">
                      <Comment sx={{ fontSize: 13, color: 'text.disabled', mt: 0.25 }} />
                      <Typography fontSize={12} color="text.secondary" fontStyle="italic">{coa.approvalRemarks}</Typography>
                    </Stack>
                  )}
                </>
              )}
            </Stack>
          </MetaCard>
        </Grid>

        {/* QR / PDF */}
        <Grid item xs={12} md={4}>
          <MetaCard title="Document">
            <Stack spacing={1.5}>
              {coa.pdfFileId ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <PdfIcon sx={{ fontSize: 16, color: '#c62828' }} />
                  <Typography fontSize={12}>PDF File ID: {coa.pdfFileId}</Typography>
                </Stack>
              ) : (
                <Typography fontSize={12} color="text.disabled" fontStyle="italic">PDF not generated yet</Typography>
              )}
              {coa.qrPayload && (
                <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: alpha(theme.palette.grey[500], 0.06), border: `1px solid ${theme.palette.divider}` }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                    <QrCode2 sx={{ fontSize: 14, color: 'text.secondary' }} />
                    <Typography fontSize={10} fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>
                      QR Payload
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontFamily: 'monospace', fontSize: 10, wordBreak: 'break-all', color: 'text.secondary' }}>
                    {coa.qrPayload}
                  </Typography>
                </Box>
              )}
            </Stack>
          </MetaCard>
        </Grid>
      </Grid>

      {/* ── Dialogs ───────────────────────────────────────────────────────────── */}
      <SubmitReviewDialog open={submitOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setSubmitOpen(false)} onSuccess={refresh} />
      <ApprovalDialog open={approveOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setApproveOpen(false)} onSuccess={refresh} />
      <RejectDialog open={rejectOpen} coaId={coaId} coaNo={coa.coaNo} onClose={() => setRejectOpen(false)} onSuccess={refresh} />
    </Box>
  );
}
