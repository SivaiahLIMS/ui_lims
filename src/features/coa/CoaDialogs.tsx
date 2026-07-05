import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Stack, CircularProgress, alpha, Chip,
} from '@mui/material';
import { Send } from '@mui/icons-material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { coaApi } from '../../api/coaApi';
import { useUIStore } from '../../store/uiStore';

interface SubmitReviewDialogProps {
  open: boolean;
  coaId: number;
  coaNo: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function SubmitReviewDialog({ open, coaId, coaNo, onClose, onSuccess }: SubmitReviewDialogProps) {
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState('');

  const mutation = useMutation({
    mutationFn: () => coaApi.submitReview(coaId, remarks || undefined, currentBranchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa', String(coaId)] });
      queryClient.invalidateQueries({ queryKey: ['coa-list'] });
      setRemarks('');
      onSuccess();
      onClose();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>Submit COA for Review</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography fontSize={13} color="text.secondary">COA:</Typography>
            <Chip label={coaNo} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 12 }} />
          </Stack>
          <TextField
            label="Remarks (optional)"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            multiline
            rows={3}
            size="small"
            fullWidth
            placeholder="Add any notes for the reviewer…"
          />
        </Stack>
        {mutation.isError && (
          <Typography color="error" fontSize={12} sx={{ mt: 1.5 }}>
            {(mutation.error as Error)?.message ?? 'Failed to submit'}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} size="small">Cancel</Button>
        <Button
          variant="contained"
          size="small"
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : <Send sx={{ fontSize: 14 }} />}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Submitting…' : 'Submit for Review'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface ApprovalDialogProps {
  open: boolean;
  coaId: number;
  coaNo: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function ApprovalDialog({ open, coaId, coaNo, onClose, onSuccess }: ApprovalDialogProps) {
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState('');

  const mutation = useMutation({
    mutationFn: () => coaApi.approve(coaId, remarks || undefined, currentBranchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa', String(coaId)] });
      queryClient.invalidateQueries({ queryKey: ['coa-list'] });
      setRemarks('');
      onSuccess();
      onClose();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 16, color: '#1b7a45' }}>Approve COA</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography fontSize={13} color="text.secondary">COA:</Typography>
            <Chip label={coaNo} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 12 }} />
          </Stack>
          <TextField
            label="Approval remarks (optional)"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            multiline
            rows={3}
            size="small"
            fullWidth
            placeholder="Add approval notes…"
          />
        </Stack>
        {mutation.isError && (
          <Typography color="error" fontSize={12} sx={{ mt: 1.5 }}>
            {(mutation.error as Error)?.message ?? 'Approval failed'}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} size="small">Cancel</Button>
        <Button
          variant="contained"
          color="success"
          size="small"
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : null}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Approving…' : 'Approve COA'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface RejectDialogProps {
  open: boolean;
  coaId: number;
  coaNo: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function RejectDialog({ open, coaId, coaNo, onClose, onSuccess }: RejectDialogProps) {
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const isInvalid = touched && !reason.trim();

  const mutation = useMutation({
    mutationFn: () => coaApi.reject(coaId, reason.trim(), currentBranchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa', String(coaId)] });
      queryClient.invalidateQueries({ queryKey: ['coa-list'] });
      setReason('');
      setTouched(false);
      onSuccess();
      onClose();
    },
  });

  const handleSubmit = () => {
    setTouched(true);
    if (!reason.trim()) return;
    mutation.mutate();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 16, color: '#c62828' }}>Reject COA</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography fontSize={13} color="text.secondary">COA:</Typography>
            <Chip label={coaNo} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 12 }} />
          </Stack>
          <TextField
            label="Rejection reason *"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            multiline
            rows={4}
            size="small"
            fullWidth
            error={isInvalid}
            helperText={isInvalid ? 'Rejection reason is required' : ''}
            placeholder="Describe why this COA is being rejected…"
          />
        </Stack>
        {mutation.isError && (
          <Typography color="error" fontSize={12} sx={{ mt: 1.5 }}>
            {(mutation.error as Error)?.message ?? 'Rejection failed'}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} size="small">Cancel</Button>
        <Button
          variant="contained"
          color="error"
          size="small"
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : null}
          disabled={mutation.isPending}
          onClick={handleSubmit}
        >
          {mutation.isPending ? 'Rejecting…' : 'Reject COA'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
