import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Button, Card, CardContent, Chip, Stack, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, FormControl,
  InputLabel, Select, MenuItem, Tabs, Tab, IconButton, Tooltip,
  Table, TableBody, TableRow, TableCell, TableHead, Divider,
  Alert, CircularProgress, LinearProgress, Radio, RadioGroup,
  FormControlLabel, FormLabel, alpha, useTheme, Avatar,
} from '@mui/material';
import {
  Add, CheckCircle, Cancel, Science, Build, Biotech,
  Tune, RocketLaunch, Assignment, ThumbUp, ThumbDown, Send, PlayArrow,
  AttachFile, Warning, Info, GavelOutlined, Delete, Edit,
  Computer, Description, Hub, ViewColumn, Inventory2,
  Person, HowToReg, SupervisorAccount, Timeline, AccessTime,
} from '@mui/icons-material';
import { instrumentOnboardingApi, instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ── Constants ────────────────────────────────────────────────────────────────
const SECTION_META: Record<string, { label: string; color: string; shortLabel: string }> = {
  INSTALLATION:        { label: 'Installation',                   color: '#0288d1', shortLabel: 'Install' },
  IQ:                  { label: 'IQ – Installation Qualification', color: '#388e3c', shortLabel: 'IQ' },
  OQ:                  { label: 'OQ – Operational Qualification',  color: '#1976d2', shortLabel: 'OQ' },
  PQ:                  { label: 'PQ – Performance Qualification',  color: '#7b1fa2', shortLabel: 'PQ' },
  INITIAL_CALIBRATION: { label: 'Initial Calibration',            color: '#f57c00', shortLabel: 'Cal.' },
  RELEASE:             { label: 'Release Checklist',               color: '#c62828', shortLabel: 'Release' },
};

const STATUS_CONFIG: Record<string, { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
  GENERATED:      { label: 'Generated',      color: 'default' },
  IN_PROGRESS:    { label: 'In Progress',    color: 'info' },
  REVIEW_PENDING: { label: 'Review Pending', color: 'warning' },
  APPROVED:       { label: 'Approved',       color: 'success' },
  REJECTED:       { label: 'Rejected',       color: 'error' },
  FAILED:         { label: 'Failed',         color: 'error' },
  CANCELLED:      { label: 'Cancelled',      color: 'default' },
  COMPLETED:      { label: 'Completed',      color: 'success' },
  ACTIVE:         { label: 'Active',         color: 'success' },
  INACTIVE:       { label: 'Inactive',       color: 'default' },
  DECOMMISSIONED: { label: 'Decommissioned', color: 'error' },
};

const RESOURCE_TYPES = [
  { key: 'CHEMICAL',  label: 'Chemical',  color: '#00897b', Icon: Science,     lotLabel: 'Lot Number',       showQty: true,  showExpiry: true  },
  { key: 'STANDARD',  label: 'Standard',  color: '#388e3c', Icon: Biotech,     lotLabel: 'Lot Number',       showQty: true,  showExpiry: true  },
  { key: 'COLUMN',    label: 'Column',    color: '#1565c0', Icon: ViewColumn,  lotLabel: 'Serial / Batch',   showQty: false, showExpiry: false },
  { key: 'ACCESSORY', label: 'Accessory', color: '#e65100', Icon: Build,       lotLabel: 'Serial Number',    showQty: false, showExpiry: false },
  { key: 'SOFTWARE',  label: 'Software',  color: '#4527a0', Icon: Computer,    lotLabel: 'Version',          showQty: false, showExpiry: false },
  { key: 'NETWORK',   label: 'Network',   color: '#6a1b9a', Icon: Hub,         lotLabel: 'Hostname / IP',    showQty: false, showExpiry: false },
  { key: 'DOCUMENT',  label: 'Document',  color: '#546e7a', Icon: Description, lotLabel: 'Reference Number', showQty: false, showExpiry: false },
];

interface ResourceForm {
  resourceType: string; resourceName: string; lotNumber: string;
  expiryDate: string; quantityUsed: string; unit: string; remarks: string;
}

const emptyResource = (): ResourceForm => ({
  resourceType: 'CHEMICAL', resourceName: '', lotNumber: '',
  expiryDate: '', quantityUsed: '', unit: '', remarks: '',
});

function resourceTypeMeta(key: string) {
  return RESOURCE_TYPES.find((r) => r.key === key) ?? RESOURCE_TYPES[0];
}

function unwrap(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as any;
  return r?.content ?? r?.data ?? [];
}

function statusChip(status: string, size: 'small' | 'medium' = 'small') {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: 'default' as const };
  return <Chip label={cfg.label} size={size} color={cfg.color} />;
}

function resultChip(result: string) {
  if (result === 'PASS') return <Chip label="PASS" size="small" color="success" />;
  if (result === 'FAIL') return <Chip label="FAIL" size="small" color="error" />;
  if (result === 'NA')   return <Chip label="N/A"  size="small" color="default" />;
  return <Chip label="Pending" size="small" variant="outlined" color="warning" />;
}

function userLabel(u: any) {
  if (!u) return '—';
  return u.fullName ?? u.name ?? u.username ?? u.email ?? String(u);
}

function fmtDate(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleString();
}

// ── TestCaseRow ──────────────────────────────────────────────────────────────
// Handles upload-then-save internally so the parent never touches file state.
function TestCaseRow({ tc, onboardingId, sectionId, readOnly }: {
  tc: any; onboardingId: number; sectionId: number; readOnly?: boolean;
}) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [actualValue, setActualValue] = useState(tc.actualValue ?? '');
  const [result, setResult] = useState(tc.result ?? 'PENDING');
  const [notes, setNotes] = useState(tc.deviationNotes ?? '');
  const [failureReason, setFailureReason] = useState(tc.failureReason ?? '');
  const [correctiveAction, setCorrectiveAction] = useState(tc.correctiveAction ?? '');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isFail = result === 'FAIL';
  const needsAttachment = tc.requiresAttachment || (isFail && tc.attachmentMandatoryOnFail);
  const needsComment = isFail && tc.requiresCommentOnFail;
  const attachmentSatisfied = !!attachmentFile || !!tc.attachmentId || !!tc.attachmentPath;
  const canSave = result !== 'PENDING'
    && (!needsAttachment || attachmentSatisfied)
    && (!needsComment || !!failureReason.trim());

  const handleSave = async () => {
    setSaving(true);
    try {
      let attachmentPath: string | undefined;
      if (attachmentFile) {
        const fd = new FormData();
        fd.append('file', attachmentFile);
        const uploadRes = await instrumentOnboardingApi.uploadAttachment(onboardingId, sectionId, fd) as any;
        attachmentPath = uploadRes?.path ?? uploadRes?.filePath
          ?? uploadRes?.data?.path ?? uploadRes?.data?.filePath ?? uploadRes?.data?.documentId;
      }
      await instrumentOnboardingApi.recordResults(onboardingId, sectionId, {
        results: [{
          testResultId: tc.id,
          actualValue,
          result,
          deviationNotes: notes,
          failureReason,
          correctiveAction,
          ...(attachmentPath ? { attachmentPath } : {}),
        }],
      });
      queryClient.invalidateQueries({ queryKey: ['onboarding-detail', onboardingId] });
      queryClient.invalidateQueries({ queryKey: ['onboarding-allowed-actions', onboardingId] });
      setOpen(false);
    } catch (err) {
      // error surfaces to user via React Query
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TableRow hover onClick={() => setOpen(true)} sx={{ cursor: 'pointer' }}>
        <TableCell sx={{ fontSize: 11, fontFamily: 'monospace', color: 'text.secondary', width: 80 }}>
          {tc.testCode}
        </TableCell>
        <TableCell>
          <Typography variant="body2" fontWeight={500}>{tc.testName}</Typography>
          {tc.acceptanceCriteria && (
            <Typography variant="caption" color="text.secondary">{tc.acceptanceCriteria}</Typography>
          )}
        </TableCell>
        <TableCell sx={{ width: 120 }}>{resultChip(tc.result ?? 'PENDING')}</TableCell>
        <TableCell sx={{ width: 70 }}>
          <Chip label={tc.isMandatory ? 'Req.' : 'Opt.'} size="small" color={tc.isMandatory ? 'error' : 'default'} sx={{ fontSize: 10 }} />
        </TableCell>
        <TableCell sx={{ width: 80 }}>
          <Stack direction="row" spacing={0.25}>
            {tc.requiresAttachment && <Tooltip title="Attachment required"><AttachFile sx={{ fontSize: 14, color: 'warning.main' }} /></Tooltip>}
            {tc.requiresCommentOnFail && <Tooltip title="Comment required on fail"><Warning sx={{ fontSize: 14, color: 'info.main' }} /></Tooltip>}
            {tc.executedBy && <Tooltip title={`Executed by ${userLabel(tc.executedBy)}`}><Person sx={{ fontSize: 14, color: 'text.disabled' }} /></Tooltip>}
          </Stack>
        </TableCell>
      </TableRow>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Chip label={tc.testCode} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
            {tc.testName}
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <Stack spacing={2}>
            {tc.description && <Alert severity="info" icon={<Info fontSize="small" />} sx={{ py: 0.5 }}>{tc.description}</Alert>}
            {tc.procedureText && (
              <Box>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Procedure</Typography>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-line', bgcolor: 'grey.50', p: 1.5, borderRadius: 1 }}>{tc.procedureText}</Typography>
              </Box>
            )}
            {tc.expectedResult && (
              <Box>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Expected Result</Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{tc.expectedResult}</Typography>
              </Box>
            )}
            {tc.acceptanceCriteria && (
              <Box>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Acceptance Criteria</Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{tc.acceptanceCriteria}</Typography>
              </Box>
            )}

            {readOnly ? (
              <Box sx={{ bgcolor: 'grey.50', p: 1.5, borderRadius: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recorded Result</Typography>
                <Box sx={{ mt: 0.5 }}>{resultChip(tc.result ?? 'PENDING')}</Box>
                {tc.actualValue && <Typography variant="body2" sx={{ mt: 1 }}>Actual: {tc.actualValue}</Typography>}
                {tc.deviationNotes && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Notes: {tc.deviationNotes}</Typography>}
                {tc.failureReason && <Typography variant="body2" color="error" sx={{ mt: 0.5 }}>Failure Reason: {tc.failureReason}</Typography>}
                {tc.correctiveAction && <Typography variant="body2" sx={{ mt: 0.5 }}>Corrective Action: {tc.correctiveAction}</Typography>}
                {(tc.attachmentPath || tc.attachmentId) && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                    <AttachFile sx={{ fontSize: 14, color: 'text.secondary' }} />
                    {tc.attachmentPath
                      ? <Typography variant="caption" component="a" href={tc.attachmentPath} target="_blank" rel="noopener noreferrer" sx={{ color: 'primary.main' }}>View Attachment</Typography>
                      : <Typography variant="caption" color="text.secondary">Attachment on file (ID: {tc.attachmentId})</Typography>}
                  </Box>
                )}
                {tc.executedBy && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                    <Person sx={{ fontSize: 14, color: 'text.secondary' }} />
                    <Typography variant="caption" color="text.secondary">Executed by: {userLabel(tc.executedBy)} · {fmtDate(tc.executedAt)}</Typography>
                  </Box>
                )}
              </Box>
            ) : (
              <>
                <Divider />
                {tc.inputType === 'PASS_FAIL' ? (
                  <FormControl>
                    <FormLabel sx={{ fontSize: 13, fontWeight: 600 }}>Result *</FormLabel>
                    <RadioGroup row value={result} onChange={(e) => setResult(e.target.value)}>
                      <FormControlLabel value="PASS" control={<Radio color="success" />} label="PASS" />
                      <FormControlLabel value="FAIL" control={<Radio color="error" />} label="FAIL" />
                      {tc.allowNA && <FormControlLabel value="NA" control={<Radio />} label="N/A" />}
                    </RadioGroup>
                  </FormControl>
                ) : (
                  <>
                    <TextField
                      label={`Actual Result${tc.unitOfMeasure ? ` (${tc.unitOfMeasure})` : ''}`}
                      size="small" fullWidth
                      multiline={tc.inputType === 'TEXTAREA'} rows={tc.inputType === 'TEXTAREA' ? 3 : 1}
                      type={tc.inputType === 'NUMBER' ? 'number' : tc.inputType === 'DATE' ? 'date' : 'text'}
                      value={actualValue} onChange={(e) => setActualValue(e.target.value)}
                      InputLabelProps={tc.inputType === 'DATE' ? { shrink: true } : undefined}
                    />
                    <FormControl size="small">
                      <InputLabel>Result *</InputLabel>
                      <Select value={result} label="Result *" onChange={(e) => setResult(e.target.value)}>
                        <MenuItem value="PASS">PASS</MenuItem>
                        <MenuItem value="FAIL">FAIL</MenuItem>
                        {tc.allowNA && <MenuItem value="NA">N/A</MenuItem>}
                      </Select>
                    </FormControl>
                  </>
                )}

                <TextField label="Deviation Notes / Remarks" size="small" multiline rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />

                {isFail && (
                  <Box sx={{ bgcolor: alpha(theme.palette.error.main, 0.04), border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`, borderRadius: 1, p: 2 }}>
                    <Typography variant="caption" fontWeight={700} color="error" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', mb: 1.5 }}>Failure Details</Typography>
                    <Stack spacing={1.5}>
                      <TextField
                        label={`Failure Reason${needsComment ? ' *' : ''}`}
                        size="small" fullWidth multiline rows={2}
                        required={needsComment} error={needsComment && !failureReason.trim()}
                        helperText={needsComment && !failureReason.trim() ? 'Required when result is FAIL' : ''}
                        value={failureReason} onChange={(e) => setFailureReason(e.target.value)}
                      />
                      <TextField label="Corrective Action" size="small" fullWidth multiline rows={2} value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} />
                    </Stack>
                  </Box>
                )}

                {/* Attachment upload */}
                {(tc.requiresAttachment || isFail) && (
                  <Box>
                    <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Evidence Attachment {(needsAttachment && !attachmentSatisfied) ? '*' : '(optional)'}
                    </Typography>
                    <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)} />
                    <Box sx={{ mt: 0.5, display: 'flex', gap: 1, alignItems: 'center' }}>
                      <Button size="small" variant="outlined" startIcon={<AttachFile />} onClick={() => fileRef.current?.click()}>
                        {attachmentFile ? 'Change File' : 'Upload Evidence'}
                      </Button>
                      {attachmentFile && <Chip label={attachmentFile.name} size="small" onDelete={() => setAttachmentFile(null)} />}
                      {!attachmentFile && (tc.attachmentId || tc.attachmentPath) && (
                        <Chip label="Attachment on file" size="small" color="success" icon={<CheckCircle fontSize="small" />} />
                      )}
                    </Box>
                    {needsAttachment && !attachmentSatisfied && (
                      <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                        {isFail ? 'Attachment required when result is FAIL' : 'Attachment is required for this test case'}
                      </Typography>
                    )}
                  </Box>
                )}
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
          {!readOnly && (
            <Button variant="contained" disabled={!canSave || saving}
              startIcon={saving ? <CircularProgress size={14} /> : undefined}
              onClick={handleSave}>
              Save Result
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}

// ── SectionResources ─────────────────────────────────────────────────────────
function SectionResources({ onboardingId, sectionType, readOnly }: { onboardingId: number; sectionType: string; readOnly?: boolean }) {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm] = useState<ResourceForm>(emptyResource());

  const qKey = ['onboarding-resources', onboardingId, sectionType];
  const { data: resources = [], isLoading } = useQuery({
    queryKey: qKey,
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listResources(onboardingId, sectionType);
      return unwrap(res);
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qKey });
  const addMutation    = useMutation({ mutationFn: (d: unknown) => instrumentOnboardingApi.addResource(onboardingId, d), onSuccess: () => { invalidate(); setAddOpen(false); setForm(emptyResource()); } });
  const updateMutation = useMutation({ mutationFn: ({ id, d }: { id: number; d: unknown }) => instrumentOnboardingApi.updateResource(id, d), onSuccess: () => { invalidate(); setEditItem(null); } });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => instrumentOnboardingApi.deleteResource(id),
    onSuccess: () => { invalidate(); setDeleteTarget(null); },
  });

  const openEdit = (r: any) => {
    setEditItem(r);
    setForm({ resourceType: r.resourceType ?? 'CHEMICAL', resourceName: r.resourceName ?? '', lotNumber: r.lotNumber ?? '', expiryDate: r.expiryDate ?? '', quantityUsed: r.quantityUsed ?? '', unit: r.unit ?? '', remarks: r.remarks ?? '' });
  };

  const activeMeta = resourceTypeMeta(form.resourceType);
  const payload = () => ({ ...form, sectionType, quantityUsed: form.quantityUsed ? Number(form.quantityUsed) : null });

  const FormFields = () => (
    <Stack spacing={2}>
      <FormControl size="small" required>
        <InputLabel>Resource Type</InputLabel>
        <Select value={form.resourceType} label="Resource Type" onChange={(e) => setForm((p) => ({ ...p, resourceType: e.target.value }))}>
          {RESOURCE_TYPES.map((rt) => (
            <MenuItem key={rt.key} value={rt.key}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <rt.Icon sx={{ fontSize: 16, color: rt.color }} /> {rt.label}
              </Box>
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <TextField label="Name *" size="small" required value={form.resourceName} onChange={(e) => setForm((p) => ({ ...p, resourceName: e.target.value }))} />
      <TextField label={activeMeta.lotLabel} size="small" value={form.lotNumber} onChange={(e) => setForm((p) => ({ ...p, lotNumber: e.target.value }))} />
      {activeMeta.showExpiry && <TextField label="Expiry Date" size="small" type="date" value={form.expiryDate} onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))} InputLabelProps={{ shrink: true }} />}
      {activeMeta.showQty && (
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField label="Quantity Used" size="small" type="number" sx={{ flex: 1 }} value={form.quantityUsed} onChange={(e) => setForm((p) => ({ ...p, quantityUsed: e.target.value }))} />
          <TextField label="Unit" size="small" sx={{ width: 120 }} value={form.unit} placeholder="mL, g, mg" onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} />
        </Box>
      )}
      <TextField label="Remarks" size="small" multiline rows={2} value={form.remarks} onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))} />
    </Stack>
  );

  const grouped = RESOURCE_TYPES.map((rt) => ({ ...rt, items: resources.filter((r: any) => r.resourceType === rt.key) })).filter((g) => g.items.length > 0);

  if (isLoading) return <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>Resources Used</Typography>
          <Typography variant="body2" color="text.secondary">Chemicals, standards, columns, accessories, software, network, and documents used in this phase.</Typography>
        </Box>
        {!readOnly && <Button variant="contained" size="small" startIcon={<Add />} onClick={() => { setForm(emptyResource()); setAddOpen(true); }}>Add Resource</Button>}
      </Box>

      {resources.length === 0 && (
        <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 4, textAlign: 'center' }}>
          <Inventory2 sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" color="text.secondary">No resources recorded for this phase.</Typography>
          {!readOnly && <Button size="small" variant="outlined" startIcon={<Add />} sx={{ mt: 2 }} onClick={() => { setForm(emptyResource()); setAddOpen(true); }}>Add First Resource</Button>}
        </Box>
      )}

      <Stack spacing={2}>
        {grouped.map((group) => (
          <Box key={group.key}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <group.Icon sx={{ fontSize: 16, color: group.color }} />
              <Typography variant="body2" fontWeight={700} sx={{ color: group.color }}>{group.label}</Typography>
              <Chip label={group.items.length} size="small" sx={{ height: 18, fontSize: 10, bgcolor: alpha(group.color, 0.1), color: group.color }} />
            </Box>
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: 'grey.50' }}>
                    <TableCell sx={{ fontWeight: 600, fontSize: 11 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 150 }}>{resourceTypeMeta(group.key).lotLabel}</TableCell>
                    {group.showExpiry && <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 120 }}>Expiry</TableCell>}
                    {group.showQty && <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 120 }}>Qty Used</TableCell>}
                    <TableCell sx={{ fontWeight: 600, fontSize: 11 }}>Remarks</TableCell>
                    {!readOnly && <TableCell sx={{ width: 80 }} />}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {group.items.map((r: any) => {
                    const isExpired = r.expiryDate && new Date(r.expiryDate) < new Date();
                    return (
                      <TableRow key={r.id} hover>
                        <TableCell><Typography variant="body2" fontWeight={500}>{r.resourceName}</Typography></TableCell>
                        <TableCell><Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.lotNumber || '—'}</Typography></TableCell>
                        {group.showExpiry && (
                          <TableCell>
                            {r.expiryDate
                              ? <Chip label={new Date(r.expiryDate).toLocaleDateString()} size="small" color={isExpired ? 'error' : 'default'} variant={isExpired ? 'filled' : 'outlined'} sx={{ fontSize: 10 }} />
                              : '—'}
                          </TableCell>
                        )}
                        {group.showQty && <TableCell><Typography variant="body2">{r.quantityUsed ? `${r.quantityUsed} ${r.unit ?? ''}`.trim() : '—'}</Typography></TableCell>}
                        <TableCell><Typography variant="caption" color="text.secondary">{r.remarks || '—'}</Typography></TableCell>
                        {!readOnly && (
                          <TableCell>
                            <Stack direction="row" spacing={0.25}>
                              <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(r)}><Edit sx={{ fontSize: 14 }} /></IconButton></Tooltip>
                              <Tooltip title="Remove"><IconButton size="small" color="error" onClick={() => setDeleteTarget(r)}><Delete sx={{ fontSize: 14 }} /></IconButton></Tooltip>
                            </Stack>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          </Box>
        ))}
      </Stack>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700} sx={{ color: 'error.main' }}>Remove Resource</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1 }}>
            This will permanently remove <strong>{deleteTarget?.resourceName}</strong> from the qualification record. This action is audit-sensitive and cannot be undone.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="contained" color="error"
            disabled={deleteMutation.isPending}
            startIcon={deleteMutation.isPending ? <CircularProgress size={14} /> : <Delete />}
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Add Resource</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}><FormFields /></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!form.resourceName || addMutation.isPending}
            startIcon={addMutation.isPending ? <CircularProgress size={14} /> : <Add />}
            onClick={() => addMutation.mutate(payload())}>Add Resource</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!editItem} onClose={() => setEditItem(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Edit Resource</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}><FormFields /></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setEditItem(null)}>Cancel</Button>
          <Button variant="contained" disabled={!form.resourceName || updateMutation.isPending}
            startIcon={updateMutation.isPending ? <CircularProgress size={14} /> : undefined}
            onClick={() => editItem && updateMutation.mutate({ id: editItem.id, d: payload() })}>Save Changes</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ── SectionAuditTrail ────────────────────────────────────────────────────────
function SectionAuditTrail({ onboardingId, sectionType }: { onboardingId: number; sectionType: string }) {
  const { data: auditEvents = [], isLoading } = useQuery({
    queryKey: ['onboarding-audit', onboardingId],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.getAuditTrail(onboardingId);
      return unwrap(res);
    },
  });

  const sectionEvents = auditEvents.filter((e: any) => !e.sectionType || e.sectionType === sectionType);

  if (isLoading) return <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>;

  if (sectionEvents.length === 0) {
    return (
      <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 4, textAlign: 'center' }}>
        <Timeline sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
        <Typography variant="body2" color="text.secondary">No audit events yet for this section.</Typography>
      </Box>
    );
  }

  return (
    <Stack spacing={0}>
      {sectionEvents.map((evt: any, i: number) => (
        <Box key={evt.id ?? i} sx={{ display: 'flex', gap: 2, pb: 2 }}>
          {/* Timeline spine */}
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 32, flexShrink: 0 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0, mt: 0.5 }} />
            {i < sectionEvents.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', mt: 0.25 }} />}
          </Box>
          {/* Event content */}
          <Box sx={{ flex: 1, pb: 1, borderBottom: i < sectionEvents.length - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="body2" fontWeight={600}>{evt.action ?? evt.event ?? 'Event'}</Typography>
              {evt.sectionType && <Chip label={evt.sectionType} size="small" variant="outlined" sx={{ fontSize: 10 }} />}
            </Box>
            {evt.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{evt.description}</Typography>}
            {evt.comment && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontStyle: 'italic' }}>"{evt.comment}"</Typography>}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
              <AccessTime sx={{ fontSize: 12, color: 'text.disabled' }} />
              <Typography variant="caption" color="text.disabled">{fmtDate(evt.performedAt ?? evt.createdAt)}</Typography>
              {evt.performedBy && <>
                <Typography variant="caption" color="text.disabled">·</Typography>
                <Typography variant="caption" color="text.secondary">{userLabel(evt.performedBy)}</Typography>
              </>}
            </Box>
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

// ── ApprovalDialog ───────────────────────────────────────────────────────────
function ApprovalDialog({ open, phase, action, onClose, onSubmit, isPending }: {
  open: boolean; phase: string; action: 'approve' | 'reject';
  onClose: () => void; onSubmit: (data: { remarks: string; meaning: string }) => void;
  isPending: boolean;
}) {
  const [remarks, setRemarks] = useState('');
  const [meaning, setMeaning] = useState('');
  const isApprove = action === 'approve';
  const secLabel = SECTION_META[phase]?.label ?? phase;

  useEffect(() => {
    if (open) {
      setRemarks('');
      setMeaning(isApprove ? `I approve the ${secLabel} qualification results.` : '');
    }
  }, [open, action, phase]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ color: isApprove ? 'success.main' : 'error.main', fontWeight: 700 }}>
        {isApprove
          ? <><ThumbUp sx={{ mr: 1, fontSize: 18, verticalAlign: 'middle' }} />Approve {secLabel}</>
          : <><ThumbDown sx={{ mr: 1, fontSize: 18, verticalAlign: 'middle' }} />Reject {secLabel}</>}
      </DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}>
        <Stack spacing={2}>
          {isApprove && <Alert severity="info">Approving {secLabel} will unlock the next qualification phase.</Alert>}
          <Box>
            <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
              <GavelOutlined sx={{ fontSize: 14 }} /> Meaning of Signature *
            </Typography>
            <TextField size="small" fullWidth value={meaning} onChange={(e) => setMeaning(e.target.value)}
              helperText="Declare the intent of your approval / rejection" />
          </Box>
          <TextField
            label={isApprove ? 'Approval Remarks (optional)' : 'Rejection Reason *'}
            size="small" fullWidth multiline rows={3} autoFocus
            required={!isApprove} error={!isApprove && !remarks.trim()}
            value={remarks} onChange={(e) => setRemarks(e.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" color={isApprove ? 'success' : 'error'}
          disabled={isPending || !meaning.trim() || (!isApprove && !remarks.trim())}
          startIcon={isPending ? <CircularProgress size={16} /> : undefined}
          onClick={() => onSubmit({ remarks, meaning })}>
          {isApprove ? 'Approve' : 'Reject'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── OnboardingDetailView ─────────────────────────────────────────────────────
function OnboardingDetailView({ onboardingId, onClose }: { onboardingId: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [sectionSubTab, setSectionSubTab] = useState<'test-cases' | 'resources' | 'overview' | 'audit'>('test-cases');
  const [approvalDialog, setApprovalDialog] = useState<{ phase: string; action: 'approve' | 'reject' } | null>(null);

  useEffect(() => { setSectionSubTab('test-cases'); }, [activeSectionIdx]);

  const query = useQuery({
    queryKey: ['onboarding-detail', onboardingId],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.getOnboarding(onboardingId);
      return (res as any)?.data ?? res;
    },
  });

  const allowedActionsQuery = useQuery({
    queryKey: ['onboarding-allowed-actions', onboardingId],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.getAllowedActions(onboardingId);
      return (res as any)?.data ?? res ?? {};
    },
    // Don't block UI if this endpoint is missing yet
    retry: false,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['onboarding-detail', onboardingId] });
    queryClient.invalidateQueries({ queryKey: ['onboarding-allowed-actions', onboardingId] });
  };

  const initiateMutation = useMutation({ mutationFn: () => instrumentOnboardingApi.initiate(onboardingId), onSuccess: invalidate });
  const submitMutation   = useMutation({
    mutationFn: ({ sectionType }: { sectionType: string }) =>
      instrumentOnboardingApi.submitSectionReview(onboardingId, sectionType),
    onSuccess: invalidate,
  });
  const approveMutation  = useMutation({
    mutationFn: ({ sectionType, data }: { sectionType: string; data: unknown }) =>
      instrumentOnboardingApi.approveSection(onboardingId, sectionType, data),
    onSuccess: () => { invalidate(); setApprovalDialog(null); },
  });
  const rejectMutation   = useMutation({
    mutationFn: ({ sectionType, data }: { sectionType: string; data: unknown }) =>
      instrumentOnboardingApi.rejectSection(onboardingId, sectionType, data),
    onSuccess: () => { invalidate(); setApprovalDialog(null); },
  });
  const completeMutation = useMutation({ mutationFn: () => instrumentOnboardingApi.complete(onboardingId), onSuccess: invalidate });
  const cancelMutation   = useMutation({ mutationFn: () => instrumentOnboardingApi.cancel(onboardingId), onSuccess: () => { invalidate(); onClose(); } });

  const ob = (query.data as any)?.data ?? query.data;
  if (query.isLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>;
  if (!ob) return <Alert severity="error">Failed to load onboarding protocol.</Alert>;

  const sections: any[] = ob.sections ?? [];
  const allowedActions: string[] = (allowedActionsQuery.data as any)?.allowedActions ?? [];
  const validationSummary = (allowedActionsQuery.data as any)?.validationSummary;

  const pendingCount = (sec: any) => (sec.testResults ?? []).filter((r: any) => !r.result || r.result === 'PENDING').length;
  const passCount    = (sec: any) => (sec.testResults ?? []).filter((r: any) => r.result === 'PASS').length;
  const failCount    = (sec: any) => (sec.testResults ?? []).filter((r: any) => r.result === 'FAIL').length;
  const sectionIsApproved     = (sec: any) => sec.sectionStatus === 'APPROVED' || sec.isApproved;
  const sectionIsReviewPending = (sec: any) => sec.sectionStatus === 'REVIEW_PENDING';

  const currentSection = sections[activeSectionIdx];
  const secMeta = currentSection
    ? (SECTION_META[currentSection.sectionType] ?? { label: currentSection.sectionType, color: '#546e7a', shortLabel: currentSection.sectionType })
    : null;

  const isReadOnly = currentSection
    ? ['REVIEW_PENDING', 'APPROVED'].includes(currentSection.sectionStatus ?? '') || ob.status === 'COMPLETED'
    : true;

  // Button visibility — backend allowedActions is the sole source of truth for all three actions.
  const canSubmit  = allowedActions.includes('SUBMIT_REVIEW');
  // Approve / Reject only ever come from allowedActions — never guessed locally.
  const canApprove = allowedActions.includes('APPROVE');
  const canReject  = allowedActions.includes('REJECT');

  const handleApproval = (data: { remarks: string; meaning: string }) => {
    if (!approvalDialog || !currentSection) return;
    const { action } = approvalDialog;
    if (action === 'approve') approveMutation.mutate({ sectionType: currentSection.sectionType, data });
    else rejectMutation.mutate({ sectionType: currentSection.sectionType, data });
  };

  return (
    <Box>
      {/* ── Header ── */}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', mb: 2.5 }}>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="h6" fontWeight={700}>{ob.onboardingCode}</Typography>
            {statusChip(ob.status)}
            <Chip label={`v${ob.templateVersion ?? '?'}`} size="small" />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            <strong>{ob.instrument?.instrumentCode}</strong> — {ob.instrument?.name}
          </Typography>
          {/* Both statuses */}
          <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
            {ob.instrument?.registrationStatus && (
              <Chip
                size="small" variant="outlined" icon={<Assignment sx={{ fontSize: 14 }} />}
                label={`Registration: ${ob.instrument.registrationStatus}`}
              />
            )}
            {ob.instrument?.lifecycleStatus && (
              <Chip
                size="small" variant="outlined" icon={<RocketLaunch sx={{ fontSize: 14 }} />}
                label={`Lifecycle: ${ob.instrument.lifecycleStatus}`}
              />
            )}
          </Box>
          {ob.startedAt && (
            <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
              Started: {fmtDate(ob.startedAt)}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1}>
          {ob.status === 'GENERATED' && (
            <Button variant="contained" startIcon={initiateMutation.isPending ? <CircularProgress size={14} /> : <PlayArrow />}
              disabled={initiateMutation.isPending} onClick={() => initiateMutation.mutate()}>
              Initiate
            </Button>
          )}
          {ob.status === 'APPROVED' && !ob.completedAt && (
            <Button variant="contained" color="success" onClick={() => completeMutation.mutate()}>Mark Complete</Button>
          )}
        </Stack>
      </Box>

      {/* Validation summary banner */}
      {validationSummary?.missingAttachments > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {validationSummary.missingAttachments} test case(s) are missing required attachments.
        </Alert>
      )}

      {/* Phase progress bar */}
      <Box sx={{ display: 'flex', gap: 0.5, mb: 2.5 }}>
        {sections.map((sec: any, i: number) => {
          const meta = SECTION_META[sec.sectionType] ?? { color: '#546e7a', label: sec.sectionType };
          const approved = sectionIsApproved(sec);
          const hasFail = failCount(sec) > 0;
          return (
            <Tooltip key={sec.id} title={meta.label}>
              <Box sx={{ flex: 1, height: 8, borderRadius: 1, cursor: 'pointer', transition: 'all 0.2s',
                bgcolor: hasFail ? '#ef9a9a' : approved ? meta.color : activeSectionIdx === i ? meta.color + '80' : 'grey.200' }}
                onClick={() => setActiveSectionIdx(i)} />
            </Tooltip>
          );
        })}
      </Box>

      {/* Section tabs */}
      <Tabs value={activeSectionIdx} onChange={(_, v) => setActiveSectionIdx(v)} variant="scrollable" scrollButtons="auto"
        sx={{ borderBottom: 1, borderColor: 'divider' }}>
        {sections.map((sec: any, i: number) => {
          const meta = SECTION_META[sec.sectionType] ?? { shortLabel: sec.sectionType, color: '#546e7a' };
          const total = (sec.testResults ?? []).length;
          const done  = passCount(sec) + failCount(sec);
          const pct   = total > 0 ? Math.round((done / total) * 100) : 0;
          const approved = sectionIsApproved(sec);
          return (
            <Tab key={sec.id} label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <span style={{ color: approved ? meta.color : undefined }}>{meta.shortLabel}</span>
                {approved
                  ? <CheckCircle sx={{ fontSize: 14, color: meta.color }} />
                  : done > 0 && <Chip label={`${pct}%`} size="small" sx={{ height: 16, fontSize: 9, '& .MuiChip-label': { px: 0.5 }, bgcolor: meta.color + '20', color: meta.color }} />}
              </Box>
            } />
          );
        })}
      </Tabs>

      {currentSection && secMeta && (
        <Box sx={{ mt: 2 }}>
          {/* Section header + actions */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} sx={{ color: secMeta.color }}>{secMeta.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {passCount(currentSection)} passed · {failCount(currentSection)} failed · {pendingCount(currentSection)} pending
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              {sectionIsApproved(currentSection) && (
                <Chip icon={<CheckCircle fontSize="small" />} label="Approved" color="success" size="small" />
              )}
              {sectionIsReviewPending(currentSection) && <Chip label="Review Pending" color="warning" size="small" />}
              {canSubmit && (
                <Button size="small" variant="outlined" startIcon={<Send />} disabled={submitMutation.isPending}
                  onClick={() => submitMutation.mutate({ sectionType: currentSection.sectionType })}>
                  Submit for Review
                </Button>
              )}
              {canApprove && (
                <Button size="small" variant="contained" color="success" startIcon={<ThumbUp />}
                  onClick={() => setApprovalDialog({ phase: currentSection.sectionType, action: 'approve' })}>
                  Approve
                </Button>
              )}
              {canReject && (
                <Button size="small" variant="outlined" color="error" startIcon={<ThumbDown />}
                  onClick={() => setApprovalDialog({ phase: currentSection.sectionType, action: 'reject' })}>
                  Reject
                </Button>
              )}
            </Stack>
          </Box>

          {/* Section sub-tabs */}
          <Tabs value={sectionSubTab} onChange={(_, v) => setSectionSubTab(v)}
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider', minHeight: 36, '& .MuiTab-root': { minHeight: 36, py: 0.5, fontSize: 13 } }}>
            <Tab value="test-cases" label="Test Cases" />
            <Tab value="resources" label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                Resources <Inventory2 sx={{ fontSize: 14, color: 'text.secondary' }} />
              </Box>
            } />
            <Tab value="overview" label="Overview" />
            <Tab value="audit" label="Audit Trail" />
          </Tabs>

          {/* ── Test Cases ── */}
          {sectionSubTab === 'test-cases' && (
            (currentSection.testResults ?? []).length === 0 ? (
              <Alert severity="info">No test cases in this section.</Alert>
            ) : (
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'grey.50' }}>
                      <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 80 }}>Code</TableCell>
                      <TableCell sx={{ fontWeight: 600, fontSize: 11 }}>Test Case</TableCell>
                      <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 120 }}>Result</TableCell>
                      <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 70 }}>Required</TableCell>
                      <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 80 }}>Flags</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {currentSection.testResults.map((tc: any) => (
                      <TestCaseRow
                        key={tc.id} tc={tc} readOnly={isReadOnly}
                        onboardingId={onboardingId} sectionId={currentSection.id}
                      />
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )
          )}

          {/* ── Resources ── */}
          {sectionSubTab === 'resources' && (
            <SectionResources onboardingId={onboardingId} sectionType={currentSection.sectionType} readOnly={isReadOnly} />
          )}

          {/* ── Overview ── */}
          {sectionSubTab === 'overview' && (
            <Stack spacing={2}>
              {/* Stats */}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
                {[
                  { label: 'Section', value: currentSection.sectionType },
                  { label: 'Status', value: currentSection.sectionStatus ?? 'N/A' },
                  { label: 'Total Tests', value: (currentSection.testResults ?? []).length },
                  { label: 'Passed', value: passCount(currentSection) },
                  { label: 'Failed', value: failCount(currentSection) },
                  { label: 'Pending', value: pendingCount(currentSection) },
                ].map((item) => (
                  <Box key={item.label} sx={{ bgcolor: 'grey.50', borderRadius: 1.5, p: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</Typography>
                    <Typography variant="body1" fontWeight={700} sx={{ mt: 0.25 }}>{item.value}</Typography>
                  </Box>
                ))}
              </Box>

              {/* People */}
              {(currentSection.performedBy || currentSection.submittedBy || currentSection.approvedBy || currentSection.reviewedBy) && (
                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2 }}>
                  <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', mb: 1.5 }}>Personnel</Typography>
                  <Stack spacing={1}>
                    {currentSection.performedBy && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Person sx={{ fontSize: 16, color: 'text.secondary' }} />
                        <Box>
                          <Typography variant="caption" color="text.secondary">Performed by</Typography>
                          <Typography variant="body2" fontWeight={600}>{userLabel(currentSection.performedBy)}</Typography>
                          {currentSection.performedAt && <Typography variant="caption" color="text.disabled">{fmtDate(currentSection.performedAt)}</Typography>}
                        </Box>
                      </Box>
                    )}
                    {currentSection.submittedBy && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Send sx={{ fontSize: 16, color: 'info.main' }} />
                        <Box>
                          <Typography variant="caption" color="text.secondary">Submitted by</Typography>
                          <Typography variant="body2" fontWeight={600}>{userLabel(currentSection.submittedBy)}</Typography>
                          {currentSection.submittedAt && <Typography variant="caption" color="text.disabled">{fmtDate(currentSection.submittedAt)}</Typography>}
                        </Box>
                      </Box>
                    )}
                    {(currentSection.reviewedBy || currentSection.approvedBy) && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <HowToReg sx={{ fontSize: 16, color: 'success.main' }} />
                        <Box>
                          <Typography variant="caption" color="text.secondary">Approved by</Typography>
                          <Typography variant="body2" fontWeight={600}>{userLabel(currentSection.approvedBy ?? currentSection.reviewedBy)}</Typography>
                          {(currentSection.approvedAt ?? currentSection.reviewedAt) && (
                            <Typography variant="caption" color="text.disabled">{fmtDate(currentSection.approvedAt ?? currentSection.reviewedAt)}</Typography>
                          )}
                        </Box>
                      </Box>
                    )}
                  </Stack>
                </Box>
              )}

              {/* Onboarding-level personnel */}
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2 }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', mb: 1.5 }}>Onboarding Personnel</Typography>
                <Stack spacing={1}>
                  {ob.createdBy && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <SupervisorAccount sx={{ fontSize: 16, color: 'text.secondary' }} />
                      <Box>
                        <Typography variant="caption" color="text.secondary">Generated by</Typography>
                        <Typography variant="body2" fontWeight={600}>{userLabel(ob.createdBy)}</Typography>
                        {ob.createdAt && <Typography variant="caption" color="text.disabled">{fmtDate(ob.createdAt)}</Typography>}
                      </Box>
                    </Box>
                  )}
                  {ob.startedBy && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PlayArrow sx={{ fontSize: 16, color: 'info.main' }} />
                      <Box>
                        <Typography variant="caption" color="text.secondary">Initiated by</Typography>
                        <Typography variant="body2" fontWeight={600}>{userLabel(ob.startedBy)}</Typography>
                        {ob.startedAt && <Typography variant="caption" color="text.disabled">{fmtDate(ob.startedAt)}</Typography>}
                      </Box>
                    </Box>
                  )}
                </Stack>
              </Box>
            </Stack>
          )}

          {/* ── Audit Trail ── */}
          {sectionSubTab === 'audit' && (
            <SectionAuditTrail onboardingId={onboardingId} sectionType={currentSection.sectionType} />
          )}
        </Box>
      )}

      {approvalDialog && (
        <ApprovalDialog
          open={!!approvalDialog}
          phase={approvalDialog.phase}
          action={approvalDialog.action}
          onClose={() => setApprovalDialog(null)}
          isPending={approveMutation.isPending || rejectMutation.isPending}
          onSubmit={handleApproval}
        />
      )}
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function InstrumentOnboardingPage() {
  const navigate = useNavigate();
  const currentBranchId = useUIStore((s) => s.currentBranchId);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genForm, setGenForm] = useState({ instrumentId: '', templateId: '' });
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['onboardings', statusFilter],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listByTenant(statusFilter || undefined);
      return unwrap(res);
    },
  });

  const activeInstrumentsQuery = useQuery({
    queryKey: ['instruments-all', currentBranchId],
    queryFn: async () => {
      const res = await instrumentsApi.list(currentBranchId);
      return unwrap(res);
    },
  });

  // Derive selected instrument to show its type and to load matching templates
  const instruments: any[] = activeInstrumentsQuery.data ?? [];
  const selectedInstrument = instruments.find((i: any) => String(i.id) === String(genForm.instrumentId));
  const selectedInstrumentTypeId = selectedInstrument?.instrumentTypeId ?? selectedInstrument?.instrumentType?.id;

  const templatesQuery = useQuery({
    queryKey: ['onboarding-templates-by-type', selectedInstrumentTypeId],
    enabled: !!selectedInstrumentTypeId,
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listTemplatesByType(String(selectedInstrumentTypeId));
      return unwrap(res).filter((t: any) => t.status === 'APPROVED' || t.isApproved);
    },
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      instrumentOnboardingApi.generate(genForm.instrumentId, { templateId: genForm.templateId }, currentBranchId ?? undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboardings'] });
      setGenerateOpen(false);
      setGenForm({ instrumentId: '', templateId: '' });
    },
  });

  const onboardings: any[] = listQuery.data ?? [];
  const STATUS_TABS = ['', 'GENERATED', 'IN_PROGRESS', 'REVIEW_PENDING', 'APPROVED', 'REJECTED'];

  return (
    <Box sx={{ p: 3, display: 'flex', gap: 3, height: '100%' }}>
      {/* Left: list */}
      <Box sx={{ width: selectedId ? 360 : '100%', flexShrink: 0, transition: 'width 0.2s' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Instrument Onboarding</Typography>
            <Typography variant="body2" color="text.secondary">IQ / OQ / PQ qualification protocols.</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" size="small" startIcon={<Assignment />} onClick={() => navigate('/instruments/onboarding/templates')}>
              Templates
            </Button>
            <Button variant="contained" startIcon={<Add />} onClick={() => setGenerateOpen(true)}>
              Generate Protocol
            </Button>
          </Stack>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
          {STATUS_TABS.map((s) => (
            <Chip key={s || 'all'} label={s ? (STATUS_CONFIG[s]?.label ?? s) : 'All'} size="small"
              variant={statusFilter === s ? 'filled' : 'outlined'} color={statusFilter === s ? 'primary' : 'default'}
              onClick={() => setStatusFilter(s)} />
          ))}
        </Box>

        {listQuery.isLoading && <LinearProgress sx={{ mb: 2 }} />}

        {!listQuery.isLoading && onboardings.length === 0 && (
          <Card variant="outlined" sx={{ p: 5, textAlign: 'center', borderStyle: 'dashed' }}>
            <Assignment sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body1" color="text.secondary" gutterBottom>No onboarding protocols found</Typography>
            <Button variant="outlined" startIcon={<Add />} onClick={() => setGenerateOpen(true)}>Generate First Protocol</Button>
          </Card>
        )}

        <Stack spacing={1.5}>
          {onboardings.map((ob: any) => {
            const sections: any[] = ob.sections ?? [];
            const totalTc = sections.reduce((n: number, s: any) => n + (s.testResults?.length ?? 0), 0);
            const doneTc  = sections.reduce((n: number, s: any) => n + (s.testResults?.filter((r: any) => r.result && r.result !== 'PENDING').length ?? 0), 0);
            const pct = totalTc > 0 ? Math.round((doneTc / totalTc) * 100) : 0;
            const isSelected = selectedId === ob.id;
            return (
              <Card key={ob.id} variant="outlined" onClick={() => setSelectedId(isSelected ? null : ob.id)}
                sx={{ cursor: 'pointer', borderRadius: 2, borderColor: isSelected ? 'primary.main' : 'divider', borderWidth: isSelected ? 2 : 1, '&:hover': { borderColor: 'primary.light', boxShadow: 1 }, transition: 'all 0.15s' }}>
                <CardContent sx={{ pb: '12px !important' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center', mb: 0.5 }}>
                        <Typography variant="subtitle2" fontWeight={700} noWrap>{ob.onboardingCode}</Typography>
                        {statusChip(ob.status)}
                      </Box>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {ob.instrument?.instrumentCode} — {ob.instrument?.name}
                      </Typography>
                      {/* Registration + lifecycle status */}
                      {(ob.instrument?.registrationStatus || ob.instrument?.lifecycleStatus) && (
                        <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                          {ob.instrument?.registrationStatus && (
                            <Chip size="small" variant="outlined" label={ob.instrument.registrationStatus} sx={{ fontSize: 9, height: 16 }} />
                          )}
                          {ob.instrument?.lifecycleStatus && (
                            <Chip size="small" variant="outlined" label={ob.instrument.lifecycleStatus} sx={{ fontSize: 9, height: 16 }} />
                          )}
                        </Box>
                      )}
                      <Box sx={{ display: 'flex', gap: 0.5, mt: 1 }}>
                        {sections.map((sec: any) => {
                          const meta = SECTION_META[sec.sectionType] ?? { color: '#546e7a' };
                          const approved = sec.sectionStatus === 'APPROVED' || sec.isApproved;
                          const failed = (sec.testResults ?? []).some((r: any) => r.result === 'FAIL');
                          return (
                            <Tooltip key={sec.id} title={sec.sectionName ?? sec.sectionType}>
                              <Box sx={{ width: 20, height: 6, borderRadius: 0.5, bgcolor: failed ? '#ef9a9a' : approved ? meta.color : 'grey.200' }} />
                            </Tooltip>
                          );
                        })}
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                      <Typography variant="caption" color="text.secondary">{doneTc}/{totalTc} tests</Typography>
                      <LinearProgress variant="determinate" value={pct} sx={{ mt: 0.5, width: 60, height: 4, borderRadius: 2 }} />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      </Box>

      {/* Right: detail panel */}
      {selectedId && (
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Card variant="outlined" sx={{ borderRadius: 2, height: '100%', overflow: 'auto' }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                <IconButton size="small" onClick={() => setSelectedId(null)}><Cancel fontSize="small" /></IconButton>
              </Box>
              <OnboardingDetailView onboardingId={selectedId} onClose={() => setSelectedId(null)} />
            </CardContent>
          </Card>
        </Box>
      )}

      {/* Generate Protocol Dialog */}
      <Dialog open={generateOpen} onClose={() => setGenerateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Generate Onboarding Protocol</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            <Alert severity="info">Select an instrument — templates will be filtered to its type automatically.</Alert>
            <FormControl size="small" required>
              <InputLabel>Instrument</InputLabel>
              <Select value={genForm.instrumentId} label="Instrument"
                onChange={(e) => setGenForm({ instrumentId: e.target.value, templateId: '' })}>
                {instruments.map((ins: any) => (
                  <MenuItem key={ins.id} value={ins.id}>{ins.instrumentCode} — {ins.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            {selectedInstrument && (
              <Box sx={{ bgcolor: 'grey.50', borderRadius: 1, p: 1.5, display: 'flex', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">Instrument Type</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedInstrument.instrumentType?.name ?? selectedInstrument.instrumentTypeName ?? '—'}
                  </Typography>
                </Box>
                {selectedInstrument.registrationStatus && (
                  <Box>
                    <Typography variant="caption" color="text.secondary">Registration</Typography>
                    <Typography variant="body2" fontWeight={600}>{selectedInstrument.registrationStatus}</Typography>
                  </Box>
                )}
                {selectedInstrument.lifecycleStatus && (
                  <Box>
                    <Typography variant="caption" color="text.secondary">Lifecycle</Typography>
                    <Typography variant="body2" fontWeight={600}>{selectedInstrument.lifecycleStatus}</Typography>
                  </Box>
                )}
              </Box>
            )}
            <FormControl size="small" required disabled={!genForm.instrumentId}>
              <InputLabel>Onboarding Template</InputLabel>
              <Select value={genForm.templateId} label="Onboarding Template"
                onChange={(e) => setGenForm((p) => ({ ...p, templateId: e.target.value }))}>
                {!selectedInstrumentTypeId && (
                  <MenuItem disabled value=""><em>Select an instrument first</em></MenuItem>
                )}
                {templatesQuery.isLoading && (
                  <MenuItem disabled value=""><em>Loading templates…</em></MenuItem>
                )}
                {!templatesQuery.isLoading && selectedInstrumentTypeId && (templatesQuery.data ?? []).length === 0 && (
                  <MenuItem disabled value=""><em>No approved templates for this instrument type</em></MenuItem>
                )}
                {(templatesQuery.data ?? []).map((tmpl: any) => (
                  <MenuItem key={tmpl.id} value={tmpl.id}>{tmpl.templateName} (v{tmpl.version})</MenuItem>
                ))}
              </Select>
            </FormControl>
            {!templatesQuery.isLoading && selectedInstrumentTypeId && (templatesQuery.data ?? []).length === 0 && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'grey.50', border: '1px solid', borderColor: 'warning.main', borderRadius: 1, p: 1.5 }}>
                <Typography variant="body2" color="text.secondary">No approved templates for this instrument type.</Typography>
                <Button size="small" variant="outlined" color="warning" startIcon={<Add />}
                  onClick={() => { setGenerateOpen(false); navigate('/instruments/onboarding/templates'); }}>
                  Create Template
                </Button>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setGenerateOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!genForm.instrumentId || !genForm.templateId || generateMutation.isPending}
            startIcon={generateMutation.isPending ? <CircularProgress size={16} /> : undefined}
            onClick={() => generateMutation.mutate()}>
            Generate Protocol
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
