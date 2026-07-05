import React, { useState } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, CircularProgress,
  Alert, Dialog, DialogTitle, DialogContent, DialogActions, Tab, Tabs,
  Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  IconButton, Divider, TextField, FormControl, InputLabel, Select,
  MenuItem, alpha, useTheme, Tooltip, Stepper, Step, StepLabel,
} from '@mui/material';
import {
  ArrowBack, CheckCircle, Cancel, Send, Upload, Delete,
  Science, History, OpenInNew, Warning, Inventory2,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { chemicalsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

function unwrap(res: any): any {
  return res?.data ?? res;
}
function unwrapList(res: any): any[] {
  const d = unwrap(res);
  return Array.isArray(d) ? d : (d?.content ?? d?.data ?? []);
}

const STATUS_COLOR: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  RECEIVED: 'info', QUARANTINE: 'warning', QA_REVIEW_PENDING: 'warning',
  APPROVED: 'success', AVAILABLE: 'success', IN_USE: 'info',
  EXPIRED: 'error', DISPOSAL_PENDING: 'warning', DISPOSED: 'default', REJECTED: 'error',
};

const DOC_TYPES = ['COA', 'SDS', 'MSDS', 'VENDOR_CERTIFICATE', 'DISPOSAL_CERTIFICATE'];
const DOC_TYPE_LABEL: Record<string, string> = {
  COA: 'Certificate of Analysis', SDS: 'Safety Data Sheet', MSDS: 'MSDS',
  VENDOR_CERTIFICATE: 'Vendor Certificate', DISPOSAL_CERTIFICATE: 'Disposal Certificate',
};

// ── Lifecycle Stepper ────────────────────────────────────────────────────────
const NORMAL_STEPS = [
  { key: 'RECEIVED', label: 'Received' },
  { key: 'QUARANTINE', label: 'Quarantine' },
  { key: 'QA_REVIEW_PENDING', label: 'QA Review' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'IN_USE', label: 'In Use' },
  { key: 'DISPOSED', label: 'Disposed' },
];

function LifecycleStepper({ status }: { status?: string }) {
  const theme = useTheme();
  if (!status) return null;

  const isRejected = status === 'REJECTED';
  const isExpired = status === 'EXPIRED';
  const isDisposalPending = status === 'DISPOSAL_PENDING';
  const terminalError = isRejected || isExpired;

  const activeIdx = NORMAL_STEPS.findIndex((s) => s.key === status);
  // For DISPOSAL_PENDING treat as between IN_USE and DISPOSED
  const effectiveIdx = isDisposalPending ? 5.5 : activeIdx;

  return (
    <Card sx={{ px: 3, py: 2, mb: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Lifecycle Progress
        </Typography>
        {terminalError && (
          <Chip label={isRejected ? 'REJECTED' : 'EXPIRED'} size="small" color="error" />
        )}
        {isDisposalPending && (
          <Chip label="DISPOSAL PENDING" size="small" color="warning" />
        )}
      </Stack>
      <Stepper activeStep={terminalError ? -1 : Math.min(activeIdx, NORMAL_STEPS.length - 1)} alternativeLabel
        sx={{
          '& .MuiStepLabel-label': { fontSize: 11 },
          '& .MuiStepConnector-line': { borderTopWidth: 2 },
        }}>
        {NORMAL_STEPS.map((step, i) => {
          const done = !terminalError && activeIdx > i;
          const current = !terminalError && activeIdx === i;
          const isErrorStep = terminalError && i === Math.max(0, activeIdx);
          return (
            <Step key={step.key} completed={done}>
              <StepLabel
                error={isErrorStep}
                sx={{
                  '& .MuiStepLabel-label': {
                    fontWeight: current ? 700 : 500,
                    color: current ? theme.palette.primary.main : done ? theme.palette.success.main : 'text.secondary',
                  },
                  '& .MuiStepIcon-root': {
                    color: done ? theme.palette.success.main : current ? theme.palette.primary.main : undefined,
                  },
                }}>
                {step.label}
              </StepLabel>
            </Step>
          );
        })}
      </Stepper>
    </Card>
  );
}

// ── Stock Summary mini-panel ─────────────────────────────────────────────────
function StockSummary({ reg }: { reg: any }) {
  const theme = useTheme();
  const available = reg.currentQuantity ?? reg.availableQuantity ?? null;
  const reserved = reg.reservedQuantity ?? null;
  const consumed = reg.consumedQuantity ?? null;
  const initial = reg.receivedQuantity ?? reg.initialQuantity ?? null;
  const unit = reg.receivedUnit ?? reg.unit ?? '';

  return (
    <Card sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.03), border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}` }}>
      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 1.5 }}>
        <Inventory2 sx={{ fontSize: 16, color: 'primary.main' }} />
        <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.secondary' }}>
          Stock Summary
        </Typography>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5 }}>
        {[
          { label: 'Received', value: initial, color: theme.palette.text.primary },
          { label: 'Available', value: available, color: theme.palette.success.main },
          { label: 'Reserved', value: reserved, color: theme.palette.warning.main },
          { label: 'Consumed', value: consumed, color: theme.palette.info.main },
        ].map(({ label, value, color }) => (
          <Box key={label} sx={{ textAlign: 'center', p: 1, bgcolor: 'background.paper', borderRadius: 1, border: `1px solid ${theme.palette.divider}` }}>
            <Typography variant="h6" fontWeight={700} sx={{ color: value != null ? color : 'text.disabled' }}>
              {value != null ? `${value}` : '—'}
            </Typography>
            {value != null && unit && <Typography variant="caption" color="text.secondary">{unit}</Typography>}
            <Typography variant="caption" display="block" color="text.secondary">{label}</Typography>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

// ── Overview tab ────────────────────────────────────────────────────────────
function OverviewTab({ reg }: { reg: any }) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [submitConfirm, setSubmitConfirm] = useState(false);
  const [approvalDialog, setApprovalDialog] = useState<'approve' | 'reject' | null>(null);
  const [disposalDialog, setDisposalDialog] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [disposalForm, setDisposalForm] = useState({ disposalReason: '', disposalMethod: '', disposalVendor: '' });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['chemical-detail', reg.id] });

  const submitMutation = useMutation({
    mutationFn: () => chemicalsApi.submitReview(reg.id),
    onSuccess: () => { invalidate(); setSubmitConfirm(false); },
  });
  const approveMutation = useMutation({
    mutationFn: (data: unknown) => chemicalsApi.approveRegistration(reg.id, data),
    onSuccess: () => { invalidate(); setApprovalDialog(null); setRemarks(''); },
  });
  const rejectMutation = useMutation({
    mutationFn: (data: unknown) => chemicalsApi.rejectRegistration(reg.id, data),
    onSuccess: () => { invalidate(); setApprovalDialog(null); setRemarks(''); },
  });
  const disposalMutation = useMutation({
    mutationFn: (data: unknown) => chemicalsApi.requestDisposal(reg.id, data),
    onSuccess: () => { invalidate(); setDisposalDialog(false); },
  });

  const master = reg.masterChemical ?? {};
  const canSubmit = ['RECEIVED', 'QUARANTINE'].includes(reg.status);
  const canApprove = reg.status === 'QA_REVIEW_PENDING';
  const canDispose = ['AVAILABLE', 'EXPIRED', 'REJECTED', 'IN_USE'].includes(reg.status);

  // Validation checks for approval
  const validationIssues: string[] = [];
  if (!reg.coaReceived && master.requiresCoa) validationIssues.push('COA not received — required per chemical master');
  if (!reg.sdsReceived && master.requiresSds) validationIssues.push('SDS not received — required per chemical master');
  if (!reg.expiryDate) validationIssues.push('Expiry date not set');
  if (!reg.storageLocationId && !reg.storageLocation) validationIssues.push('Storage location not assigned');
  if (!reg.containerCount || reg.containerCount < 1) validationIssues.push('No containers created for this registration');

  const InfoRow = ({ label, value }: { label: string; value?: string | number | null }) => (
    <Box sx={{ display: 'flex', py: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
      <Typography variant="body2" color="text.secondary" sx={{ width: 200, flexShrink: 0 }}>{label}</Typography>
      <Typography variant="body2" fontWeight={500}>{value ?? '—'}</Typography>
    </Box>
  );

  return (
    <Box sx={{ p: 2 }}>
      {/* Action bar */}
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
        {canSubmit && (
          <Button variant="outlined" startIcon={<Send />} onClick={() => setSubmitConfirm(true)}>
            Submit for QA Review
          </Button>
        )}
        {canApprove && (
          <>
            <Button variant="contained" color="success" startIcon={<CheckCircle />}
              onClick={() => { setApprovalDialog('approve'); setRemarks(''); }}>
              Approve &amp; Release
            </Button>
            <Button variant="outlined" color="error" startIcon={<Cancel />}
              onClick={() => { setApprovalDialog('reject'); setRemarks(''); }}>
              Reject
            </Button>
          </>
        )}
        {canDispose && (
          <Button variant="outlined" color="error" startIcon={<Delete />} onClick={() => setDisposalDialog(true)}>
            Request Disposal
          </Button>
        )}
      </Stack>

      {/* QA pre-check warning */}
      {canApprove && validationIssues.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}
          icon={<Warning />}>
          <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>Missing requirements before approval:</Typography>
          <Stack component="ul" spacing={0.25} sx={{ m: 0, pl: 2 }}>
            {validationIssues.map((issue) => (
              <li key={issue}><Typography variant="body2">{issue}</Typography></li>
            ))}
          </Stack>
        </Alert>
      )}

      {/* Stock summary */}
      <StockSummary reg={reg} />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, mt: 2 }}>
        {/* Registration Details */}
        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Registration Details</Typography>
          <InfoRow label="Chemical Name" value={reg.chemicalName ?? master.chemicalName} />
          <InfoRow label="Vendor Lot Number" value={reg.vendorLotNumber ?? reg.lotNumber} />
          <InfoRow label="Manufacturer Lot" value={reg.manufacturerLotNumber} />
          <InfoRow label="Vendor / Supplier" value={reg.vendor ?? reg.supplier} />
          <InfoRow label="Received Quantity" value={reg.receivedQuantity ? `${reg.receivedQuantity} ${reg.receivedUnit ?? ''}` : null} />
          <InfoRow label="Container Count" value={reg.containerCount} />
          <InfoRow label="Receipt Date" value={reg.receiptDate ? new Date(reg.receiptDate).toLocaleDateString() : null} />
          <InfoRow label="Expiry Date" value={reg.expiryDate ? new Date(reg.expiryDate).toLocaleDateString() : null} />
          <InfoRow label="Retest Date" value={reg.retestDate ? new Date(reg.retestDate).toLocaleDateString() : null} />
          <InfoRow label="QA Release Date" value={reg.qaReleaseDate ? new Date(reg.qaReleaseDate).toLocaleDateString() : null} />
          <Box sx={{ display: 'flex', py: 1, gap: 1, alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 200, flexShrink: 0 }}>Documents</Typography>
            <Chip label={reg.coaReceived ? 'COA ✓' : 'COA Missing'} size="small"
              color={reg.coaReceived ? 'success' : 'warning'} variant={reg.coaReceived ? 'filled' : 'outlined'} />
            <Chip label={reg.sdsReceived ? 'SDS ✓' : 'SDS Missing'} size="small"
              color={reg.sdsReceived ? 'success' : 'warning'} variant={reg.sdsReceived ? 'filled' : 'outlined'} />
          </Box>
        </Card>

        {/* Chemical Master Properties */}
        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Chemical Properties</Typography>
          <InfoRow label="CAS Number" value={master.casNumber} />
          <InfoRow label="Molecular Formula" value={master.molecularFormula} />
          <InfoRow label="Molecular Weight" value={master.molecularWeight ? `${master.molecularWeight} g/mol` : null} />
          <InfoRow label="Category" value={master.category} />
          <InfoRow label="Grade" value={master.grade} />
          <InfoRow label="Storage Condition" value={master.storageCondition} />
          <InfoRow label="Hazard Class" value={master.hazardClass} />
          <InfoRow label="GHS Classification" value={master.ghsClassification} />
          <InfoRow label="UN Number" value={master.unNumber} />
          <InfoRow label="Purity" value={master.purity ? `${master.purity}%` : null} />
          <InfoRow label="Density" value={master.density ? `${master.density} g/mL` : null} />
          <InfoRow label="Shelf Life" value={master.shelfLifeDays ? `${master.shelfLifeDays} days` : null} />
          <Box sx={{ display: 'flex', py: 1, gap: 0.5, flexWrap: 'wrap' }}>
            {master.requiresCoa && <Chip label="Requires COA" size="small" color="info" />}
            {master.requiresSds && <Chip label="Requires SDS" size="small" color="info" />}
            {master.controlledSubstance && <Chip label="Controlled" size="small" color="error" />}
            {master.lightSensitive && <Chip label="Light Sensitive" size="small" color="warning" />}
            {master.temperatureSensitive && <Chip label="Temp Sensitive" size="small" color="warning" />}
          </Box>
        </Card>
      </Box>

      {reg.notes && (
        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2"><strong>Notes:</strong> {reg.notes}</Typography>
        </Alert>
      )}

      {/* Submit for review confirmation */}
      <Dialog open={submitConfirm} onClose={() => setSubmitConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Submit for QA Review</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Typography variant="body2">
            This will move the chemical to <strong>QA_REVIEW_PENDING</strong> status. A QA reviewer must approve before it can be issued.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setSubmitConfirm(false)}>Cancel</Button>
          <Button variant="contained" disabled={submitMutation.isPending}
            startIcon={submitMutation.isPending ? <CircularProgress size={16} /> : <Send />}
            onClick={() => submitMutation.mutate()}>Submit</Button>
        </DialogActions>
      </Dialog>

      {/* Approve / Reject dialog */}
      <Dialog open={!!approvalDialog} onClose={() => { setApprovalDialog(null); setRemarks(''); }} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>
          {approvalDialog === 'approve' ? 'Approve & Release Chemical' : 'Reject Chemical'}
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            {approvalDialog === 'approve' && validationIssues.length > 0 && (
              <Alert severity="warning">
                <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>Proceed with caution — missing items:</Typography>
                <Stack component="ul" spacing={0} sx={{ m: 0, pl: 2 }}>
                  {validationIssues.map((issue) => (
                    <li key={issue}><Typography variant="caption">{issue}</Typography></li>
                  ))}
                </Stack>
              </Alert>
            )}
            {approvalDialog === 'approve' && validationIssues.length === 0 && (
              <Alert severity="success" icon={<CheckCircle />}>
                All requirements met. Chemical is ready for release.
              </Alert>
            )}
            {approvalDialog === 'reject' && (
              <Alert severity="error">
                Chemical will be set to <strong>REJECTED</strong> and blocked from all workflows.
              </Alert>
            )}
            {approvalDialog === 'approve' && (
              <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1, border: `1px solid`, borderColor: 'divider' }}>
                <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 0.5 }}>Meaning of Signature</Typography>
                <Typography variant="caption" color="text.secondary">
                  By approving, you confirm that you have reviewed the Certificate of Analysis, verified the vendor lot number against purchase order,
                  checked the expiry date, and authorize release of this chemical for laboratory use in accordance with your organization's QA procedures.
                </Typography>
              </Box>
            )}
            <TextField
              label={approvalDialog === 'reject' ? 'Rejection Reason (required)' : 'Approval Remarks (optional)'}
              fullWidth multiline minRows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => { setApprovalDialog(null); setRemarks(''); }}>Cancel</Button>
          <Button variant="contained" color={approvalDialog === 'approve' ? 'success' : 'error'}
            disabled={(approvalDialog === 'reject' && !remarks.trim()) || approveMutation.isPending || rejectMutation.isPending}
            startIcon={(approveMutation.isPending || rejectMutation.isPending) ? <CircularProgress size={16} /> : undefined}
            onClick={() => {
              const payload = { remarks };
              if (approvalDialog === 'approve') approveMutation.mutate(payload);
              else rejectMutation.mutate(payload);
            }}>
            {approvalDialog === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Disposal request dialog */}
      <Dialog open={disposalDialog} onClose={() => setDisposalDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Request Disposal</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            <Alert severity="warning">Disposal requires QA approval. Physical disposal must not occur until approved.</Alert>

            {/* Disposal impact preview */}
            <Box sx={{ p: 2, bgcolor: alpha('#f44336', 0.04), border: `1px solid`, borderColor: 'error.light', borderRadius: 1 }}>
              <Typography variant="caption" fontWeight={700} display="block" color="error.main" sx={{ mb: 1 }}>Disposal Impact Preview</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1.5 }}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h6" fontWeight={700}>{reg.currentQuantity ?? reg.receivedQuantity ?? '—'} {reg.unit ?? reg.receivedUnit ?? ''}</Typography>
                  <Typography variant="caption" color="text.secondary">Current Quantity</Typography>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h6" fontWeight={700} color="error.main">{reg.currentQuantity ?? reg.receivedQuantity ?? '—'} {reg.unit ?? reg.receivedUnit ?? ''}</Typography>
                  <Typography variant="caption" color="text.secondary">Quantity to Dispose</Typography>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h6" fontWeight={700} color="text.disabled">0 {reg.unit ?? reg.receivedUnit ?? ''}</Typography>
                  <Typography variant="caption" color="text.secondary">Remaining</Typography>
                </Box>
              </Box>
            </Box>

            <Alert severity="info" icon={false}>
              <Typography variant="caption" fontWeight={700}>Disposal certificate required.</Typography>
              {' '}
              <Typography variant="caption">Upload a disposal certificate in the Documents tab once disposal is complete.</Typography>
            </Alert>

            <TextField label="Disposal Reason" fullWidth size="small" required multiline minRows={2}
              value={disposalForm.disposalReason} onChange={(e) => setDisposalForm((p) => ({ ...p, disposalReason: e.target.value }))} />
            <Stack direction="row" spacing={2}>
              <TextField label="Disposal Method" fullWidth size="small" value={disposalForm.disposalMethod}
                onChange={(e) => setDisposalForm((p) => ({ ...p, disposalMethod: e.target.value }))}
                placeholder="e.g. Incineration, Neutralization" />
              <TextField label="Disposal Vendor" fullWidth size="small" value={disposalForm.disposalVendor}
                onChange={(e) => setDisposalForm((p) => ({ ...p, disposalVendor: e.target.value }))} />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDisposalDialog(false)}>Cancel</Button>
          <Button variant="contained" color="error"
            disabled={!disposalForm.disposalReason.trim() || disposalMutation.isPending}
            onClick={() => disposalMutation.mutate(disposalForm)}>
            Submit Disposal Request
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── Documents tab ────────────────────────────────────────────────────────────
function DocumentsTab({ registrationId, reg }: { registrationId: number; reg: any }) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType, setDocType] = useState('COA');
  const [file, setFile] = useState<File | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['chemical-documents', registrationId],
    queryFn: () => chemicalsApi.getDocuments(registrationId),
    retry: false,
  });
  const docs = unwrapList(data);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['chemical-documents', registrationId] });

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('No file selected');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      return chemicalsApi.uploadDocument(registrationId, fd);
    },
    onSuccess: () => { invalidate(); setUploadOpen(false); setFile(null); setDocType('COA'); },
  });

  const deleteMutation = useMutation({
    mutationFn: (docId: number) => chemicalsApi.deleteDocument(registrationId, docId),
    onSuccess: () => { invalidate(); setDeleteConfirm(null); },
  });

  // Compute per-type status
  const master = reg?.masterChemical ?? {};
  const docStatuses = [
    { type: 'COA', label: 'Certificate of Analysis', required: master.requiresCoa ?? true },
    { type: 'SDS', label: 'Safety Data Sheet', required: master.requiresSds ?? true },
    { type: 'VENDOR_CERTIFICATE', label: 'Vendor Certificate', required: false },
  ].map((d) => ({
    ...d,
    uploaded: docs.some((doc: any) => doc.documentType === d.type),
    doc: docs.find((doc: any) => doc.documentType === d.type),
  }));

  return (
    <Box sx={{ p: 2 }}>
      {/* COA / SDS / Vendor Cert status banner */}
      {!isLoading && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, mb: 2 }}>
          {docStatuses.map((d) => (
            <Card key={d.type} sx={{
              p: 1.5,
              border: `1px solid`,
              borderColor: d.uploaded ? 'success.light' : d.required ? 'warning.light' : 'divider',
              bgcolor: d.uploaded ? alpha(theme.palette.success.main, 0.04) : d.required ? alpha(theme.palette.warning.main, 0.04) : 'background.paper',
            }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                {d.uploaded
                  ? <CheckCircle sx={{ fontSize: 18, color: 'success.main' }} />
                  : <Warning sx={{ fontSize: 18, color: d.required ? 'warning.main' : 'text.disabled' }} />}
                <Typography variant="body2" fontWeight={700}>{d.type}</Typography>
                {d.required && !d.uploaded && <Chip label="Required" size="small" color="warning" sx={{ height: 16, fontSize: 10 }} />}
              </Stack>
              <Typography variant="caption" color="text.secondary">{d.label}</Typography>
              {d.uploaded && d.doc && (
                <Typography variant="caption" display="block" color="success.main" sx={{ mt: 0.25 }}>
                  Uploaded {d.doc.uploadedAt ? new Date(d.doc.uploadedAt).toLocaleDateString() : ''}
                </Typography>
              )}
              {!d.uploaded && (
                <Typography variant="caption" display="block" color={d.required ? 'warning.main' : 'text.disabled'} sx={{ mt: 0.25 }}>
                  {d.required ? 'Missing — upload required' : 'Not uploaded'}
                </Typography>
              )}
            </Card>
          ))}
        </Box>
      )}

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle2" fontWeight={700}>All Attached Documents</Typography>
        <Button variant="contained" size="small" startIcon={<Upload />} onClick={() => setUploadOpen(true)}>Upload Document</Button>
      </Stack>

      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Type', 'File Name', 'Uploaded By', 'Uploaded At', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {docs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                    No documents attached yet. Upload COA, SDS, or other certificates.
                  </TableCell>
                </TableRow>
              ) : docs.map((d: any) => (
                <TableRow key={d.id} hover>
                  <TableCell>
                    <Chip label={DOC_TYPE_LABEL[d.documentType] ?? d.documentType ?? '—'} size="small" color="info" />
                  </TableCell>
                  <TableCell><Typography variant="body2">{d.fileName ?? d.name ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{d.uploadedBy ?? d.createdBy ?? '—'}</Typography></TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {d.uploadedAt ? new Date(d.uploadedAt).toLocaleString() : '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      {(d.path ?? d.url) && (
                        <Tooltip title="Open document">
                          <IconButton size="small" component="a" href={d.path ?? d.url} target="_blank" rel="noopener">
                            <OpenInNew sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => setDeleteConfirm(d.id)}>
                          <Delete sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Upload dialog */}
      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Upload Document</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2.5}>
            <FormControl size="small" fullWidth required>
              <InputLabel>Document Type</InputLabel>
              <Select value={docType} label="Document Type" onChange={(e) => setDocType(e.target.value)} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
                {DOC_TYPES.map((t) => <MenuItem key={t} value={t}>{DOC_TYPE_LABEL[t] ?? t}</MenuItem>)}
              </Select>
            </FormControl>
            <Button variant="outlined" component="label" startIcon={<Upload />}>
              {file ? file.name : 'Choose File'}
              <input type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Button>
            {file && <Alert severity="info">Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setUploadOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!file || uploadMutation.isPending}
            startIcon={uploadMutation.isPending ? <CircularProgress size={16} /> : <Upload />}
            onClick={() => uploadMutation.mutate()}>Upload</Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Delete Document</DialogTitle>
        <DialogContent>
          <Alert severity="error">This action is irreversible. The document will be permanently deleted.</Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={deleteMutation.isPending}
            onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── Usage History tab ────────────────────────────────────────────────────────
function UsageHistoryTab({ registrationId }: { registrationId: number }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();

  const { data, isLoading } = useQuery({
    queryKey: ['chemical-usage', registrationId],
    queryFn: () => chemicalsApi.getUsageHistory(registrationId, currentBranchId),
    retry: false,
  });
  const history = unwrapList(data);

  const MOVE_COLOR: Record<string, 'default' | 'success' | 'info' | 'warning' | 'error'> = {
    RECEIPT: 'success', ISSUE: 'info', CONSUMPTION: 'info', RESERVATION: 'warning',
    RESERVATION_CANCELLED: 'default', ADJUSTMENT: 'warning', DISPOSAL: 'error', EXPIRY_BLOCK: 'error',
  };

  return (
    <Box sx={{ p: 2 }}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Movement Type', 'Quantity', 'Reference', 'Purpose', 'Performed By', 'Date'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {history.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                    No usage history recorded yet.
                  </TableCell>
                </TableRow>
              ) : history.map((h: any, i: number) => (
                <TableRow key={h.id ?? i} hover>
                  <TableCell>
                    <Chip label={h.movementType ?? h.type ?? '—'} size="small"
                      color={MOVE_COLOR[h.movementType ?? ''] ?? 'default'} />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}
                      sx={{ color: ['RECEIPT', 'ADJUSTMENT'].includes(h.movementType) ? 'success.main' : 'error.main' }}>
                      {h.quantity != null ? (['RECEIPT', 'ADJUSTMENT'].includes(h.movementType) ? '+' : '-') + h.quantity : '—'} {h.unit ?? ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {h.referenceType ? (
                      <Stack spacing={0}>
                        <Typography variant="caption" color="text.secondary">{h.referenceType}</Typography>
                        <Typography variant="body2">{h.referenceId ?? '—'}</Typography>
                      </Stack>
                    ) : <Typography variant="body2" color="text.secondary">—</Typography>}
                  </TableCell>
                  <TableCell><Typography variant="body2">{h.purpose ?? h.reason ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{h.performedBy ?? h.usedBy ?? '—'}</Typography></TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {(h.performedAt ?? h.usedAt ?? h.createdAt) ? new Date(h.performedAt ?? h.usedAt ?? h.createdAt).toLocaleString() : '—'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

// ── Audit Trail tab ──────────────────────────────────────────────────────────
function AuditTrailTab({ registrationId }: { registrationId: number }) {
  const theme = useTheme();

  const { data, isLoading } = useQuery({
    queryKey: ['chemical-audit', registrationId],
    queryFn: () => chemicalsApi.getAuditTrail(registrationId),
    retry: false,
  });
  const events = unwrapList(data);

  const EVENT_COLORS: Record<string, string> = {
    REGISTERED: theme.palette.primary.main,
    COA_UPLOADED: theme.palette.info.main,
    SUBMITTED_FOR_REVIEW: theme.palette.warning.main,
    APPROVED: theme.palette.success.main,
    REJECTED: theme.palette.error.main,
    ISSUED: theme.palette.info.main,
    CONSUMED: theme.palette.info.main,
    EXPIRED: theme.palette.error.main,
    DISPOSAL_REQUESTED: theme.palette.warning.main,
    DISPOSAL_APPROVED: theme.palette.success.main,
    DISPOSED: theme.palette.error.main,
  };

  // Canonical expected events for this chemical
  const EXPECTED_EVENTS = [
    { key: 'REGISTERED', label: 'Registered' },
    { key: 'SUBMITTED_FOR_REVIEW', label: 'Submitted for Review' },
    { key: 'APPROVED', label: 'Approved / Released' },
    { key: 'ISSUED', label: 'Issued / Used' },
    { key: 'DISPOSAL_REQUESTED', label: 'Disposal Requested' },
    { key: 'DISPOSED', label: 'Disposed' },
  ];

  return (
    <Box sx={{ p: 2 }}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
      ) : events.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <History sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">No audit events recorded yet.</Typography>
        </Box>
      ) : (
        <Stack spacing={0}>
          {events.map((ev: any, i: number) => {
            const color = EVENT_COLORS[ev.eventType ?? ev.action] ?? theme.palette.text.secondary;
            const isError = ['REJECTED', 'EXPIRED'].includes(ev.eventType ?? ev.action ?? '');
            const isSuccess = ['APPROVED', 'DISPOSED'].includes(ev.eventType ?? ev.action ?? '');
            return (
              <Box key={ev.id ?? i} sx={{ display: 'flex', gap: 2, position: 'relative' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 32, flexShrink: 0 }}>
                  <Box sx={{
                    width: 12, height: 12, borderRadius: '50%', bgcolor: color, mt: 1.5, flexShrink: 0,
                    boxShadow: `0 0 0 3px ${alpha(color, 0.2)}`,
                  }} />
                  {i < events.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', mt: 0.5 }} />}
                </Box>
                <Box sx={{
                  pb: 2.5, flex: 1,
                  p: 1.5, mb: 0.5,
                  bgcolor: isError ? alpha(theme.palette.error.main, 0.04) : isSuccess ? alpha(theme.palette.success.main, 0.04) : 'transparent',
                  borderRadius: 1,
                  border: isError || isSuccess ? `1px solid ${alpha(color, 0.2)}` : 'none',
                }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Typography variant="body2" fontWeight={700} sx={{ color }}>
                      {(ev.eventType ?? ev.action ?? '—').replace(/_/g, ' ')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {(ev.performedAt ?? ev.timestamp ?? ev.createdAt)
                        ? new Date(ev.performedAt ?? ev.timestamp ?? ev.createdAt).toLocaleString()
                        : ''}
                    </Typography>
                  </Stack>
                  {ev.performedBy && (
                    <Typography variant="caption" color="text.secondary">
                      By: <strong>{ev.performedBy}</strong>
                    </Typography>
                  )}
                  {ev.remarks && (
                    <Box sx={{ mt: 0.75, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
                      <Typography variant="caption" sx={{ fontStyle: 'italic' }}>"{ev.remarks}"</Typography>
                    </Box>
                  )}
                </Box>
              </Box>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function ChemicalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);

  const regId = Number(id);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['chemical-detail', regId],
    queryFn: () => chemicalsApi.getRegistrationById(regId),
    retry: false,
    enabled: !!regId,
  });
  const reg = unwrap(data);

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  if (isError || !reg) return <Alert severity="error" sx={{ m: 3 }}>Chemical registration not found.</Alert>;

  const status = reg.status;
  const statusColor: 'default' | 'success' | 'warning' | 'error' | 'info' = STATUS_COLOR[status] ?? 'default';
  const name = reg.chemicalName ?? reg.masterChemical?.chemicalName ?? `Registration #${regId}`;
  const lot = reg.vendorLotNumber ?? reg.lotNumber ?? '—';

  return (
    <Box sx={{ p: 3 }}>
      {/* Breadcrumb / header */}
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
        <IconButton size="small" onClick={() => navigate('/chemicals')}><ArrowBack /></IconButton>
        <Science sx={{ color: 'primary.main', fontSize: 20 }} />
        <Box>
          <Typography variant="h6" fontWeight={700}>{name}</Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="caption" color="text.secondary">Lot: {lot}</Typography>
            <Chip label={status?.replace(/_/g, ' ') ?? '—'} size="small" color={statusColor} />
            {reg.masterChemical?.grade && <Chip label={reg.masterChemical.grade} size="small" variant="outlined" />}
          </Stack>
        </Box>
      </Stack>

      {/* Lifecycle stepper */}
      <LifecycleStepper status={status} />

      <Card>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tab label="Overview" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
          <Tab label="Documents" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
          <Tab label="Usage History" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
          <Tab label="Audit Trail" sx={{ minHeight: 48, fontSize: 13, fontWeight: 600 }} />
        </Tabs>
        {tab === 0 && <OverviewTab reg={reg} />}
        {tab === 1 && <DocumentsTab registrationId={regId} reg={reg} />}
        {tab === 2 && <UsageHistoryTab registrationId={regId} />}
        {tab === 3 && <AuditTrailTab registrationId={regId} />}
      </Card>
    </Box>
  );
}
