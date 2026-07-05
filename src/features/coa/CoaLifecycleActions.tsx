import { Stack, Button, CircularProgress,  useTheme } from '@mui/material';
import {
  Send, CheckCircle, Cancel, PictureAsPdf, Publish, Download, NewReleases,
} from '@mui/icons-material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { coaApi, type CoaResponse } from '../../api/coaApi';
import { ActionGuard } from '../../components/PermissionGuard';
import { useUIStore } from '../../store/uiStore';

interface CoaLifecycleActionsProps {
  coa: CoaResponse;
  onRefresh: () => void;
  onSubmitReview: () => void;
  onApprove: () => void;
  onReject: () => void;
  compact?: boolean;
}

export default function CoaLifecycleActions({
  coa, onRefresh, onSubmitReview, onApprove, onReject, compact = false,
}: CoaLifecycleActionsProps) {
  // const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const sz = compact ? 'small' : 'medium';

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['coa', String(coa.id)] });
    queryClient.invalidateQueries({ queryKey: ['coa-list'] });
    onRefresh();
  };

  const generatePdfMutation = useMutation({
    mutationFn: () => coaApi.generatePdf(coa.id, currentBranchId),
    onSuccess: invalidate,
  });

  const releaseMutation = useMutation({
    mutationFn: () => coaApi.release(coa.id, currentBranchId),
    onSuccess: invalidate,
  });

  const downloadPdf = () => {
    coaApi.pdf(coa.id, currentBranchId).then((blob: any) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${coa.coaNo}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const { status } = coa;

  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>

      {/* Submit Review — only for DRAFT */}
      {status === 'DRAFT' && (
        <ActionGuard permission="COA_SUBMIT" label="submit COA for review">
          <Button
            variant="contained"
            size={sz}
            startIcon={<Send sx={{ fontSize: 15 }} />}
            onClick={onSubmitReview}
            sx={{ fontSize: 12 }}
          >
            Submit Review
          </Button>
        </ActionGuard>
      )}

      {/* Approve / Reject — only for QA_REVIEW_PENDING */}
      {status === 'QA_REVIEW_PENDING' && (
        <>
          <ActionGuard permission="COA_APPROVE" label="approve COA">
            <Button
              variant="contained"
              color="success"
              size={sz}
              startIcon={<CheckCircle sx={{ fontSize: 15 }} />}
              onClick={onApprove}
              sx={{ fontSize: 12 }}
            >
              Approve
            </Button>
          </ActionGuard>
          <ActionGuard permission="COA_APPROVE" label="reject COA">
            <Button
              variant="outlined"
              color="error"
              size={sz}
              startIcon={<Cancel sx={{ fontSize: 15 }} />}
              onClick={onReject}
              sx={{ fontSize: 12 }}
            >
              Reject
            </Button>
          </ActionGuard>
        </>
      )}

      {/* Generate PDF — for APPROVED without PDF */}
      {status === 'APPROVED' && !coa.pdfFileId && (
        <ActionGuard permission="COA_PDF_GENERATE" label="generate PDF">
          <Button
            variant="contained"
            size={sz}
            startIcon={generatePdfMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <PictureAsPdf sx={{ fontSize: 15 }} />}
            disabled={generatePdfMutation.isPending}
            onClick={() => generatePdfMutation.mutate()}
            sx={{ fontSize: 12 }}
          >
            {generatePdfMutation.isPending ? 'Generating…' : 'Generate PDF'}
          </Button>
        </ActionGuard>
      )}

      {/* Release — APPROVED with PDF */}
      {status === 'APPROVED' && coa.pdfFileId && (
        <ActionGuard permission="COA_RELEASE" label="release COA">
          <Button
            variant="contained"
            color="success"
            size={sz}
            startIcon={releaseMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <Publish sx={{ fontSize: 15 }} />}
            disabled={releaseMutation.isPending}
            onClick={() => releaseMutation.mutate()}
            sx={{ fontSize: 12 }}
          >
            {releaseMutation.isPending ? 'Releasing…' : 'Release COA'}
          </Button>
        </ActionGuard>
      )}

      {/* Download PDF — RELEASED */}
      {status === 'RELEASED' && (
        <ActionGuard permission="COA_PDF_DOWNLOAD" label="download PDF">
          <Button
            variant="contained"
            size={sz}
            startIcon={<Download sx={{ fontSize: 15 }} />}
            onClick={downloadPdf}
            sx={{ fontSize: 12, bgcolor: '#1565c0', '&:hover': { bgcolor: '#0d47a1' } }}
          >
            Download PDF
          </Button>
        </ActionGuard>
      )}

      {/* Rejected — show hint only */}
      {status === 'REJECTED' && (
        <Button
          variant="outlined"
          size={sz}
          startIcon={<NewReleases sx={{ fontSize: 15 }} />}
          disabled
          sx={{ fontSize: 12 }}
        >
          Generate New Version
        </Button>
      )}
    </Stack>
  );
}
