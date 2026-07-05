import React, { useState, useRef } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField,
  CircularProgress, Alert, alpha, useTheme, IconButton,
  LinearProgress, Tab, Tabs, MenuItem, Select,
  FormControl, InputLabel, Divider, Dialog, DialogTitle,
  DialogContent, DialogActions, Table, TableBody, TableRow,
  TableCell, TableHead, Radio, RadioGroup, FormControlLabel,
  FormLabel, Tooltip,
} from '@mui/material';
import {
  ArrowBack, Refresh, CheckCircle, RadioButtonUnchecked, Build,
  FlashOn, Archive, AccountTree, Warning, Engineering, BrokenImage,
  HowToReg, Science, Biotech, VerifiedUser, Tune, PlayArrow,
  PendingActions, TaskAlt, AttachFile, CloudUpload, Description,
  InsertDriveFile, PictureAsPdf, FolderOpen, Send, ThumbUp,
  ThumbDown, Add, OpenInNew, Info,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { instrumentsApi, instrumentOnboardingApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ─── TYPES ────────────────────────────────────────────────────────────────────
interface Instrument {
  id: string | number;
  instrumentCode: string;
  name: string;
  serialNo?: string;
  make?: string;
  model?: string;
  department?: string;
  installedAt?: string;
  lifecycleStatus?: string;
  status?: string;
  categoryName?: string;
  warrantyExpiry?: string;
}

interface LifecycleEvent {
  id?: number;
  eventType?: string;
  type?: string;
  status?: string;
  toStatus?: string;
  comments?: string;
  notes?: string;
  description?: string;
  performedByName?: string;
  performedBy?: string | { name?: string; username?: string };
  performedAt?: string;
  createdAt?: string;
  date?: string;
}

interface LifecycleDocument {
  id: number;
  documentType: string;
  fileName: string;
  fileSize?: number;
  uploadedBy?: string;
  uploadedAt?: string;
  url?: string;
  notes?: string;
}

// ─── LIFECYCLE STEPS ─────────────────────────────────────────────────────────
const STEPS = [
  { key: 'registration', label: 'Registration', icon: <HowToReg sx={{ fontSize: 18 }} /> },
  { key: 'installation', label: 'Installation', icon: <Build sx={{ fontSize: 18 }} /> },
  { key: 'iq',           label: 'IQ',           icon: <Science sx={{ fontSize: 18 }} /> },
  { key: 'oq',           label: 'OQ',           icon: <Biotech sx={{ fontSize: 18 }} /> },
  { key: 'pq',           label: 'PQ',           icon: <VerifiedUser sx={{ fontSize: 18 }} /> },
  { key: 'calibration',  label: 'Calibration',  icon: <Tune sx={{ fontSize: 18 }} /> },
  { key: 'active',       label: 'Active',       icon: <CheckCircle sx={{ fontSize: 18 }} /> },
];

function getActiveStep(ls: string): number {
  const s = ls.toUpperCase();
  if (s === 'ACTIVE' || s === 'RETIRED')    return 7;
  if (s === 'CALIBRATION_COMPLETED')        return 6;
  if (s === 'QUALIFICATION_COMPLETED')      return 5;
  if (s === 'OQ_COMPLETED')                 return 4;
  if (s === 'IQ_COMPLETED')                 return 3;
  if (s === 'INSTALLATION_COMPLETED')       return 2;
  if (s.includes('INSTALLATION') || s === 'REGISTERED') return 1;
  return 0;
}

function getSubStateLabel(ls: string): string {
  switch (ls.toUpperCase()) {
    case 'DRAFT':                    return 'Draft — submit to begin registration';
    case 'REGISTRATION_PENDING':     return 'Awaiting manager approval';
    case 'REGISTERED':               return 'Approved — ready to start installation';
    case 'INSTALLATION_IN_PROGRESS': return 'Installation in progress';
    case 'INSTALLATION_COMPLETED':   return 'Installation complete — IQ pending';
    case 'IQ_COMPLETED':             return 'IQ passed — OQ pending';
    case 'OQ_COMPLETED':             return 'OQ passed — PQ pending';
    case 'QUALIFICATION_COMPLETED':  return 'All qualifications passed — calibration setup pending';
    case 'CALIBRATION_COMPLETED':    return 'Initial calibration complete — ready to activate';
    case 'ACTIVE':                   return 'Instrument is operational and in service';
    case 'RETIRED':                  return 'Instrument has been retired from service';
    default:                         return ls.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
}

// ─── ACTION DEFINITIONS ───────────────────────────────────────────────────────
interface ActionField {
  key: string;
  label: string;
  type: 'text' | 'date' | 'select';
  options?: string[];
  required?: boolean;
}

interface ActionDef {
  label: string;
  description: string;
  enabledWhen: (ls: string) => boolean;
  fields: ActionField[];
  apiFn: (id: string | number, data: unknown) => Promise<unknown>;
  danger?: boolean;
  secondary?: boolean;
}

const QUAL_FIELDS: ActionField[] = [
  { key: 'qualificationDate', label: 'Date',               type: 'date',   required: true },
  { key: 'performedBy',       label: 'Performed By',        type: 'text' },
  { key: 'result',            label: 'Result',              type: 'select', options: ['PASS', 'FAIL', 'CONDITIONAL_PASS'], required: true },
  { key: 'documentRef',       label: 'Protocol / Ref No',  type: 'text' },
  { key: 'comments',          label: 'Comments',            type: 'text' },
];

const LIFECYCLE_ACTIONS: ActionDef[] = [
  // ── Registration ─────────────────────────────────────────────────────────
  {
    label:       'Submit for Registration',
    description: 'Submit this instrument record for manager approval to officially begin the onboarding lifecycle.',
    enabledWhen: (ls) => ls.toUpperCase() === 'DRAFT',
    fields: [{ key: 'comments', label: 'Comments', type: 'text' }],
    apiFn: (id, data) => instrumentsApi.submitRegistration(id, data),
  },
  {
    label:       'Approve Registration',
    description: 'Approve the registration request — the instrument will proceed to the installation phase.',
    enabledWhen: (ls) => ls.toUpperCase() === 'REGISTRATION_PENDING',
    fields: [
      { key: 'approvedBy', label: 'Approved By', type: 'text', required: true },
      { key: 'comments',   label: 'Comments',    type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.approveRegistration(id, data),
  },
  {
    label:       'Reject Registration',
    description: 'Reject the registration request and return the instrument record to draft for revision.',
    enabledWhen: (ls) => ls.toUpperCase() === 'REGISTRATION_PENDING',
    danger:      true,
    fields: [
      { key: 'reason',   label: 'Rejection Reason', type: 'text', required: true },
      { key: 'comments', label: 'Comments',          type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.rejectRegistration(id, data),
  },
  // ── Installation ──────────────────────────────────────────────────────────
  {
    label:       'Start Installation',
    description: 'Begin the physical installation of the instrument on-site.',
    enabledWhen: (ls) => ls.toUpperCase() === 'REGISTERED',
    fields: [
      { key: 'startDate',      label: 'Start Date',       type: 'date', required: true },
      { key: 'leadEngineer',   label: 'Lead Engineer',    type: 'text' },
      { key: 'vendorEngineer', label: 'Vendor Engineer',  type: 'text' },
      { key: 'location',       label: 'Location / Room',  type: 'text' },
      { key: 'comments',       label: 'Comments',         type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.startInstallation(id, data),
  },
  {
    label:       'Complete Installation',
    description: 'Mark the physical installation as complete — IQ qualification will begin next.',
    enabledWhen: (ls) => ls.toUpperCase() === 'INSTALLATION_IN_PROGRESS',
    fields: [
      { key: 'completionDate', label: 'Completion Date', type: 'date', required: true },
      { key: 'completedBy',    label: 'Completed By',    type: 'text' },
      { key: 'comments',       label: 'Comments',        type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.completeInstallation(id, data),
  },
  // ── Qualification ─────────────────────────────────────────────────────────
  // IQ / OQ / PQ are handled by the onboarding panel (see QualificationPanel below)
  // kept here only so getActiveStep mapping remains consistent
  // ── Calibration Setup ─────────────────────────────────────────────────────
  {
    label:       'Setup & Complete Initial Calibration',
    description: 'Define the calibration program and record the first calibration event. This establishes the calibration baseline for all future periodic calibrations.',
    enabledWhen: (ls) => ls.toUpperCase() === 'QUALIFICATION_COMPLETED',
    fields: [
      // Setup parameters
      { key: 'calibrationFrequency', label: 'Calibration Frequency',   type: 'select', options: ['MONTHLY', 'QUARTERLY', 'SEMI_ANNUALLY', 'ANNUALLY'], required: true },
      { key: 'calibrationMethod',    label: 'Method / SOP Reference',  type: 'text' },
      { key: 'calibrationLab',       label: 'Calibration Lab',         type: 'select', options: ['INTERNAL', 'EXTERNAL', 'ACCREDITED_EXTERNAL'] },
      // Execution record
      { key: 'calibrationDate',      label: 'Calibration Date',        type: 'date', required: true },
      { key: 'nextCalibrationDate',  label: 'Next Calibration Due',    type: 'date' },
      { key: 'performedBy',          label: 'Performed By',            type: 'text' },
      { key: 'certificateNo',        label: 'Certificate No.',         type: 'text' },
      { key: 'result',               label: 'Result',                  type: 'select', options: ['PASS', 'FAIL', 'ADJUSTED'], required: true },
      { key: 'comments',             label: 'Comments',                type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.completeCalibration(id, data),
  },
  // ── Activation ────────────────────────────────────────────────────────────
  {
    label:       'Activate Instrument',
    description: 'Formally activate the instrument — it will become available for experiments, ELN entries, and reservations.',
    enabledWhen: (ls) => ls.toUpperCase() === 'CALIBRATION_COMPLETED',
    fields: [
      { key: 'activationDate', label: 'Activation Date', type: 'date', required: true },
      { key: 'authorizedBy',   label: 'Authorized By',   type: 'text', required: true },
      { key: 'comments',       label: 'Comments',        type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.activateInstrument(id, data),
  },
];

const OPERATIONAL_ACTIONS: ActionDef[] = [
  {
    label:       'Log Maintenance',
    description: 'Log a scheduled or unscheduled maintenance event.',
    enabledWhen: (ls) => ls.toUpperCase() === 'ACTIVE',
    secondary:   true,
    fields: [
      { key: 'maintenanceDate', label: 'Date',             type: 'date',   required: true },
      { key: 'maintenanceType', label: 'Maintenance Type', type: 'select', options: ['PREVENTIVE', 'CORRECTIVE', 'EMERGENCY'] },
      { key: 'performedBy',     label: 'Performed By',     type: 'text' },
      { key: 'comments',        label: 'Description',      type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.logMaintenance(id, data),
  },
  {
    label:       'Log Breakdown',
    description: 'Record an instrument breakdown or failure event.',
    enabledWhen: (ls) => ls.toUpperCase() === 'ACTIVE',
    secondary:   true,
    danger:      true,
    fields: [
      { key: 'breakdownDate', label: 'Breakdown Date', type: 'date', required: true },
      { key: 'description',   label: 'Description',    type: 'text', required: true },
      { key: 'reportedBy',    label: 'Reported By',    type: 'text' },
    ],
    apiFn: (id, data) => instrumentsApi.logBreakdown(id, data),
  },
];

const RETIRE_ACTION: ActionDef = {
  label:       'Retire Instrument',
  description: 'Permanently retire this instrument from service. This action cannot be undone.',
  enabledWhen: (ls) => !['DRAFT', 'RETIRED'].includes(ls.toUpperCase()),
  danger:      true,
  fields: [
    { key: 'retirementDate', label: 'Retirement Date', type: 'date', required: true },
    { key: 'reason',         label: 'Reason',          type: 'select', options: ['END_OF_LIFE', 'BEYOND_REPAIR', 'REPLACED', 'DECOMMISSIONED', 'OTHER'] },
    { key: 'comments',       label: 'Comments',        type: 'text' },
  ],
  apiFn: (id, data) => instrumentsApi.retire(id, data),
};

// ─── DOCUMENT TYPES ───────────────────────────────────────────────────────────
const DOCUMENT_TYPES = [
  { value: 'IQ_PROTOCOL',             label: 'IQ Protocol / Report' },
  { value: 'OQ_PROTOCOL',             label: 'OQ Protocol / Report' },
  { value: 'PQ_PROTOCOL',             label: 'PQ Protocol / Report' },
  { value: 'CALIBRATION_CERTIFICATE', label: 'Calibration Certificate' },
  { value: 'INSTALLATION_REPORT',     label: 'Installation Report' },
  { value: 'SOP_REFERENCE',           label: 'SOP Reference' },
  { value: 'OTHER',                   label: 'Other' },
];

function docTypeLabel(val: string): string {
  return DOCUMENT_TYPES.find(d => d.value === val)?.label ?? val.replace(/_/g, ' ');
}

function fileIcon(name: string) {
  const ext = (name ?? '').split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return <PictureAsPdf sx={{ fontSize: 18, color: '#e53935' }} />;
  if (['doc','docx'].includes(ext ?? '')) return <Description sx={{ fontSize: 18, color: '#1565c0' }} />;
  return <InsertDriveFile sx={{ fontSize: 18, color: '#757575' }} />;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

// ─── SUB-COMPONENTS ───────────────────────────────────────────────────────────
function InfoField({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: 10 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>{value || '—'}</Typography>
    </Box>
  );
}

function LifecycleStepper({ ls }: { ls: string }) {
  const theme  = useTheme();
  const active = getActiveStep(ls);
  return (
    <Box sx={{ overflowX: 'auto', pb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', minWidth: 600 }}>
        {STEPS.map((step, idx) => {
          const done    = active > idx;
          const current = active === idx;
          const color   = done ? theme.palette.success.main : current ? theme.palette.primary.main : theme.palette.text.disabled;
          const isLast  = idx === STEPS.length - 1;
          return (
            <React.Fragment key={step.key}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: 70 }}>
                <Box sx={{
                  width: 42, height: 42, borderRadius: '50%',
                  bgcolor: done ? alpha(theme.palette.success.main, 0.12)
                    : current ? alpha(theme.palette.primary.main, 0.1)
                    : alpha(theme.palette.text.disabled, 0.07),
                  border: `2px solid ${done ? theme.palette.success.main : current ? theme.palette.primary.main : theme.palette.divider}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color,
                  transition: 'all 0.25s',
                  boxShadow: current ? `0 0 0 4px ${alpha(theme.palette.primary.main, 0.15)}` : 'none',
                }}>
                  {done ? <CheckCircle sx={{ fontSize: 20 }} /> : current ? step.icon : <RadioButtonUnchecked sx={{ fontSize: 20, opacity: 0.35 }} />}
                </Box>
                <Typography variant="caption" sx={{ mt: 1, textAlign: 'center', lineHeight: 1.3, fontSize: 11, fontWeight: done || current ? 700 : 400, color: done ? 'success.main' : current ? 'primary.main' : 'text.disabled' }}>
                  {step.label}
                </Typography>
                {current && (
                  <Box sx={{ mt: 0.5, px: 0.75, py: 0.25, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
                    <Typography variant="caption" sx={{ color: 'primary.main', fontSize: 9.5, fontWeight: 700, whiteSpace: 'nowrap' }}>Current</Typography>
                  </Box>
                )}
              </Box>
              {!isLast && (
                <Box sx={{ flex: 1, height: 2, mt: '20px', minWidth: 8, bgcolor: done ? theme.palette.success.main : theme.palette.divider, transition: 'background-color 0.25s' }} />
              )}
            </React.Fragment>
          );
        })}
      </Box>
    </Box>
  );
}

interface ActionFormProps { action: ActionDef; instrumentId: string | number; onSuccess: () => void; }

function ActionForm({ action, instrumentId, onSuccess }: ActionFormProps) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError]   = useState('');
  const mutation = useMutation({
    mutationFn: () => action.apiFn(instrumentId, fields),
    onSuccess,
    onError: (err: Error) => {
      const msg = err.message ?? '';
      setError(msg.toLowerCase().includes('404') || msg.toLowerCase().includes('not found')
        ? 'This endpoint is not yet available on the server.'
        : `Failed: ${msg}`);
    },
  });
  const setField = (k: string, v: string) => setFields(f => ({ ...f, [k]: v }));
  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 2, mb: 2.5 }}>
        {action.fields.map((f) => (
          <Box key={f.key}>
            {f.type === 'select' ? (
              <FormControl size="small" fullWidth>
                <InputLabel>{f.label}{f.required ? ' *' : ''}</InputLabel>
                <Select value={fields[f.key] ?? ''} label={`${f.label}${f.required ? ' *' : ''}`} onChange={(e) => setField(f.key, e.target.value)} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
                  {f.options!.map(o => <MenuItem key={o} value={o}>{o.replace(/_/g, ' ')}</MenuItem>)}
                </Select>
              </FormControl>
            ) : (
              <TextField
                size="small" fullWidth
                label={`${f.label}${f.required ? ' *' : ''}`}
                type={f.type} value={fields[f.key] ?? ''}
                onChange={(e) => setField(f.key, e.target.value)}
                slotProps={f.type === 'date' ? { inputLabel: { shrink: true } } : undefined}
              />
            )}
          </Box>
        ))}
      </Box>
      {mutation.isPending && <LinearProgress sx={{ mb: 2, borderRadius: 1 }} />}
      <Stack direction="row" spacing={1.5}>
        <Button variant={action.danger ? 'outlined' : 'contained'} color={action.danger ? 'error' : 'primary'} size="small"
          disabled={mutation.isPending}
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : action.danger ? <Warning /> : <TaskAlt />}
          onClick={() => { setError(''); mutation.mutate(); }} sx={{ fontWeight: 700 }}>
          {action.label}
        </Button>
      </Stack>
    </Box>
  );
}

function EventIcon({ type }: { type?: string }) {
  const t = (type ?? '').toUpperCase();
  if (t.includes('REGISTR'))   return <HowToReg sx={{ fontSize: 16 }} />;
  if (t.includes('INSTALL'))   return <Build sx={{ fontSize: 16 }} />;
  if (t.includes('IQ'))        return <Science sx={{ fontSize: 16 }} />;
  if (t.includes('OQ'))        return <Biotech sx={{ fontSize: 16 }} />;
  if (t.includes('PQ') || t.includes('QUALIF')) return <VerifiedUser sx={{ fontSize: 16 }} />;
  if (t.includes('CALIBR'))    return <Tune sx={{ fontSize: 16 }} />;
  if (t.includes('ACTIV'))     return <FlashOn sx={{ fontSize: 16 }} />;
  if (t.includes('MAINTAIN'))  return <Engineering sx={{ fontSize: 16 }} />;
  if (t.includes('BREAKDOWN')) return <BrokenImage sx={{ fontSize: 16 }} />;
  if (t.includes('RETIRE'))    return <Archive sx={{ fontSize: 16 }} />;
  return <AccountTree sx={{ fontSize: 16 }} />;
}

function HistoryItem({ event, isLast }: { event: LifecycleEvent; isLast: boolean }) {
  const theme     = useTheme();
  const performer = typeof event.performedBy === 'object'
    ? (event.performedBy?.name ?? event.performedBy?.username ?? '—')
    : (event.performedBy ?? event.performedByName ?? '—');
  const ts    = event.performedAt ?? event.createdAt ?? event.date;
  const label = (event.eventType ?? event.type ?? event.toStatus ?? 'Event').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const notes = event.comments ?? event.notes ?? event.description;
  const ll    = label.toLowerCase();
  const color = ll.includes('breakdown') || ll.includes('reject') ? theme.palette.error.main
    : ll.includes('retire') ? theme.palette.text.disabled
    : ll.includes('activ') || ll.includes('pass') ? theme.palette.success.main
    : theme.palette.primary.main;
  return (
    <Box sx={{ display: 'flex', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: alpha(color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
          <EventIcon type={event.eventType ?? event.type} />
        </Box>
        {!isLast && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', mt: 0.5, mb: 0.5 }} />}
      </Box>
      <Box sx={{ pb: isLast ? 0 : 3, flex: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>{label}</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          By <strong>{performer}</strong>{ts && ` · ${new Date(ts).toLocaleString()}`}
        </Typography>
        {notes && (
          <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary', fontStyle: 'italic', bgcolor: alpha(color, 0.04), px: 1.5, py: 0.75, borderRadius: 1, borderLeft: `3px solid ${color}` }}>
            {notes}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

// ─── LIFECYCLE DOCUMENTS CARD ────────────────────────────────────────────────
interface LifecycleDocumentsCardProps {
  instrumentId: string | number;
  ls: string;
}

function LifecycleDocumentsCard({ instrumentId, ls }: LifecycleDocumentsCardProps) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType,     setDocType]   = useState('');
  const [docNotes,    setDocNotes]  = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver,    setDragOver]  = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const docsQuery = useQuery({
    queryKey: ['instrument-lifecycle-docs', instrumentId],
    queryFn: async () => {
      try { return await instrumentsApi.getLifecycleDocuments(instrumentId); } catch { return []; }
    },
    enabled: !!instrumentId,
    retry:   false,
  });

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!selectedFile || !docType) throw new Error('File and document type required');
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('documentType', docType);
      if (docNotes) fd.append('notes', docNotes);
      return instrumentsApi.uploadLifecycleDocument(instrumentId, fd);
    },
    onSuccess: () => {
      setUploadOpen(false);
      setSelectedFile(null);
      setDocType('');
      setDocNotes('');
      queryClient.invalidateQueries({ queryKey: ['instrument-lifecycle-docs', instrumentId] });
    },
  });

  const docs: LifecycleDocument[] = Array.isArray(docsQuery.data) ? docsQuery.data
    : (docsQuery.data as any)?.content ?? [];

  const showUpload = !['DRAFT', 'REGISTRATION_PENDING'].includes(ls.toUpperCase());

  // Group docs by type for display
  const docsByType = docs.reduce<Record<string, LifecycleDocument[]>>((acc, d) => {
    const key = d.documentType ?? 'OTHER';
    if (!acc[key]) acc[key] = [];
    acc[key].push(d);
    return acc;
  }, {});

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) setSelectedFile(file);
  };

  return (
    <Card sx={{ p: 3, mb: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <AttachFile sx={{ fontSize: 16, color: 'text.secondary' }} />
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, flex: 1 }}>
          Lifecycle Documents
        </Typography>
        {docs.length > 0 && <Chip size="small" label={`${docs.length} file${docs.length === 1 ? '' : 's'}`} />}
        {showUpload && (
          <Button variant="outlined" size="small" startIcon={<CloudUpload sx={{ fontSize: 14 }} />} onClick={() => setUploadOpen(true)} sx={{ fontWeight: 700, fontSize: 12 }}>
            Upload Document
          </Button>
        )}
      </Stack>

      {docsQuery.isLoading && <CircularProgress size={20} />}

      {!docsQuery.isLoading && docs.length === 0 && (
        <Box sx={{ py: 3, textAlign: 'center', bgcolor: alpha(theme.palette.text.disabled, 0.04), borderRadius: 2, border: `1px dashed ${theme.palette.divider}` }}>
          <FolderOpen sx={{ fontSize: 32, color: 'text.disabled', mb: 1 }} />
          <Typography variant="body2" sx={{ color: 'text.disabled' }}>
            {showUpload ? 'No documents uploaded yet.' : 'Documents can be uploaded after registration is approved.'}
          </Typography>
        </Box>
      )}

      {Object.entries(docsByType).map(([type, typeDocs]) => (
        <Box key={type} sx={{ mb: 2 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.06em' }}>
            {docTypeLabel(type)}
          </Typography>
          <Table size="small" sx={{ mt: 0.75 }}>
            <TableBody>
              {typeDocs.map((doc) => (
                <TableRow key={doc.id} sx={{ '&:last-child td': { border: 0 } }}>
                  <TableCell sx={{ pl: 0, width: 28, verticalAlign: 'middle' }}>
                    {fileIcon(doc.fileName)}
                  </TableCell>
                  <TableCell sx={{ pl: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>{doc.fileName}</Typography>
                    {doc.notes && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{doc.notes}</Typography>}
                  </TableCell>
                  <TableCell align="right" sx={{ color: 'text.secondary', whiteSpace: 'nowrap', fontSize: 12 }}>
                    {doc.fileSize ? formatBytes(doc.fileSize) : ''}
                  </TableCell>
                  <TableCell align="right" sx={{ color: 'text.secondary', whiteSpace: 'nowrap', fontSize: 12 }}>
                    {doc.uploadedBy && <span>By <strong>{doc.uploadedBy}</strong></span>}
                    {doc.uploadedAt && ` · ${new Date(doc.uploadedAt).toLocaleDateString()}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ))}

      {/* Upload dialog */}
      <Dialog open={uploadOpen} onClose={() => !uploadMutation.isPending && setUploadOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Upload Lifecycle Document</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <FormControl size="small" fullWidth required>
              <InputLabel>Document Type *</InputLabel>
              <Select value={docType} label="Document Type *" onChange={(e) => setDocType(e.target.value)} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
                {DOCUMENT_TYPES.map(d => <MenuItem key={d.value} value={d.value}>{d.label}</MenuItem>)}
              </Select>
            </FormControl>

            {/* Drop zone */}
            <Box
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              sx={{
                p: 3, textAlign: 'center', cursor: 'pointer', borderRadius: 2,
                border: `2px dashed ${dragOver ? theme.palette.primary.main : selectedFile ? theme.palette.success.main : theme.palette.grey[300]}`,
                bgcolor: dragOver ? alpha(theme.palette.primary.main, 0.04)
                  : selectedFile ? alpha(theme.palette.success.main, 0.04)
                  : alpha(theme.palette.text.disabled, 0.03),
                transition: 'all 0.2s',
                '&:hover': { borderColor: theme.palette.primary.main, bgcolor: alpha(theme.palette.primary.main, 0.03) },
              }}
            >
              <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg" style={{ display: 'none' }}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) setSelectedFile(f); e.target.value = ''; }} />
              {selectedFile ? (
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center">
                  {fileIcon(selectedFile.name)}
                  <Box sx={{ textAlign: 'left' }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{selectedFile.name}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{formatBytes(selectedFile.size)}</Typography>
                  </Box>
                  <Chip label="Change" size="small" variant="outlined" />
                </Stack>
              ) : (
                <>
                  <CloudUpload sx={{ fontSize: 32, color: 'text.disabled', mb: 1 }} />
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Drop file here or click to browse</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>PDF, Word, Excel, or image files</Typography>
                </>
              )}
            </Box>

            <TextField
              size="small" fullWidth multiline minRows={2}
              label="Notes (optional)"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="Description or reference number…"
            />
          </Stack>
          {uploadMutation.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>{(uploadMutation.error as Error)?.message ?? 'Upload failed'}</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => { setUploadOpen(false); setSelectedFile(null); setDocType(''); setDocNotes(''); }} disabled={uploadMutation.isPending}>
            Cancel
          </Button>
          <Button variant="contained" disabled={!selectedFile || !docType || uploadMutation.isPending}
            startIcon={uploadMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <CloudUpload />}
            onClick={() => uploadMutation.mutate()} sx={{ fontWeight: 700 }}>
            {uploadMutation.isPending ? 'Uploading…' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

// ─── QUALIFICATION SECTION TYPE MAP ──────────────────────────────────────────
const QUAL_STATUS_TO_SECTION: Record<string, string> = {
  INSTALLATION_COMPLETED: 'IQ',
  IQ_COMPLETED:           'OQ',
  OQ_COMPLETED:           'PQ',
};

const SECTION_META: Record<string, { label: string; color: string; description: string }> = {
  IQ: {
    label: 'IQ — Installation Qualification',
    color: '#388e3c',
    description: 'Verifies the instrument was installed correctly and meets design specifications.',
  },
  OQ: {
    label: 'OQ — Operational Qualification',
    color: '#1976d2',
    description: 'Verifies the instrument operates within defined limits under all anticipated conditions.',
  },
  PQ: {
    label: 'PQ — Performance Qualification',
    color: '#7b1fa2',
    description: 'Verifies the instrument consistently performs as intended under real-world conditions.',
  },
};

// ─── TEST CASE EXECUTION ROW ──────────────────────────────────────────────────
function resultChip(r: string) {
  if (r === 'PASS') return <Chip label="PASS" size="small" color="success" />;
  if (r === 'FAIL') return <Chip label="FAIL" size="small" color="error" />;
  if (r === 'NA')   return <Chip label="N/A"  size="small" />;
  return <Chip label="Pending" size="small" variant="outlined" color="warning" />;
}

function TestCaseExecutionRow({ tc, onSave, readOnly }: {
  tc: any;
  onSave: (testCode: string, data: { actualValue: string; result: string; deviationNotes: string; failureReason?: string; correctiveAction?: string }) => void;
  readOnly: boolean;
}) {
  const [open, setOpen]               = useState(false);
  const [actualValue, setActualValue] = useState(tc.actualValue ?? '');
  const [result, setResult]           = useState(tc.result ?? 'PENDING');
  const [notes, setNotes]             = useState(tc.deviationNotes ?? '');
  const [failureReason, setFailureReason]     = useState(tc.failureReason ?? '');
  const [correctiveAction, setCorrectiveAction] = useState(tc.correctiveAction ?? '');

  const isFail = result === 'FAIL';
  const canSave = result !== 'PENDING' && (!isFail || failureReason.trim());

  const needsAttachment = tc.requiresAttachment;
  const isDone = tc.result && tc.result !== 'PENDING';

  return (
    <>
      <TableRow
        hover={!readOnly}
        onClick={() => setOpen(true)}
        sx={{ cursor: 'pointer', bgcolor: tc.result === 'FAIL' ? 'rgba(211,47,47,0.04)' : undefined }}
      >
        <TableCell sx={{ fontSize: 11, fontFamily: 'monospace', color: 'text.secondary', width: 80, verticalAlign: 'top', pt: 1.5 }}>
          {tc.testCode}
        </TableCell>
        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" fontWeight={500}>{tc.testName}</Typography>
              {tc.acceptanceCriteria && (
                <Typography variant="caption" color="text.secondary">{tc.acceptanceCriteria}</Typography>
              )}
            </Box>
            <Stack direction="row" spacing={0.5}>
              {tc.isMandatory && <Chip label="Required" size="small" color="error" sx={{ fontSize: 10, height: 18 }} />}
              {needsAttachment && <Chip label="Attach" size="small" color="warning" sx={{ fontSize: 10, height: 18 }} />}
            </Stack>
          </Box>
          {tc.result === 'FAIL' && tc.failureReason && (
            <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 0.5, fontStyle: 'italic' }}>
              Failure: {tc.failureReason}
            </Typography>
          )}
        </TableCell>
        <TableCell sx={{ width: 110 }}>{resultChip(tc.result ?? 'PENDING')}</TableCell>
      </TableRow>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Chip label={tc.testCode} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
            {tc.testName}
            {readOnly && <Chip label="Read Only" size="small" color="default" sx={{ ml: 'auto' }} />}
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <Stack spacing={2}>
            {tc.description && (
              <Alert severity="info" icon={<Info fontSize="small" />} sx={{ py: 0.5 }}>
                {tc.description}
              </Alert>
            )}
            {tc.procedureText && (
              <Box>
                <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Procedure</Typography>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-line', bgcolor: 'grey.50', p: 1.5, borderRadius: 1 }}>
                  {tc.procedureText}
                </Typography>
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
            <Divider />
            {/* Result input */}
            {tc.inputType === 'PASS_FAIL' ? (
              <FormControl disabled={readOnly}>
                <FormLabel sx={{ fontSize: 13, fontWeight: 600 }}>Result *</FormLabel>
                <RadioGroup row value={result} onChange={(e) => !readOnly && setResult(e.target.value)}>
                  <FormControlLabel value="PASS" control={<Radio color="success" />} label="PASS" />
                  <FormControlLabel value="FAIL" control={<Radio color="error" />} label="FAIL" />
                  <FormControlLabel value="NA" control={<Radio />} label="N/A" />
                </RadioGroup>
              </FormControl>
            ) : (
              <TextField
                label={`Actual Result${tc.unitOfMeasure ? ` (${tc.unitOfMeasure})` : ''} *`}
                size="small" fullWidth
                multiline={tc.inputType === 'TEXTAREA'}
                rows={tc.inputType === 'TEXTAREA' ? 3 : 1}
                type={tc.inputType === 'NUMBER' ? 'number' : tc.inputType === 'DATE' ? 'date' : 'text'}
                value={actualValue}
                onChange={(e) => !readOnly && setActualValue(e.target.value)}
                InputLabelProps={tc.inputType === 'DATE' ? { shrink: true } : undefined}
                disabled={readOnly}
              />
            )}
            {tc.inputType !== 'PASS_FAIL' && (
              <FormControl size="small" disabled={readOnly}>
                <InputLabel>Result *</InputLabel>
                <Select value={result} label="Result *" onChange={(e) => !readOnly && setResult(e.target.value as string)} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
                  <MenuItem value="PASS">PASS</MenuItem>
                  <MenuItem value="FAIL">FAIL</MenuItem>
                  <MenuItem value="NA">N/A</MenuItem>
                </Select>
              </FormControl>
            )}
            {/* FAIL-specific mandatory fields */}
            {isFail && (
              <Box sx={{ p: 2, border: '1px solid', borderColor: 'error.light', borderRadius: 1.5, bgcolor: 'rgba(211,47,47,0.04)' }}>
                <Typography variant="caption" fontWeight={700} color="error.main" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', mb: 1.5 }}>
                  Failure Investigation (required for FAIL)
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    label="Failure Reason *" size="small" fullWidth multiline rows={2}
                    value={failureReason}
                    onChange={(e) => !readOnly && setFailureReason(e.target.value)}
                    disabled={readOnly}
                    error={!failureReason.trim()}
                    helperText={!failureReason.trim() ? 'Required for FAIL results' : undefined}
                  />
                  <TextField
                    label="Corrective Action" size="small" fullWidth multiline rows={2}
                    value={correctiveAction}
                    onChange={(e) => !readOnly && setCorrectiveAction(e.target.value)}
                    disabled={readOnly}
                    placeholder="Describe the corrective action or reference a deviation record…"
                  />
                </Stack>
              </Box>
            )}
            <TextField
              label={isFail ? 'Additional Remarks' : 'Remarks / Notes (optional)'}
              size="small" multiline rows={2}
              value={notes}
              onChange={(e) => !readOnly && setNotes(e.target.value)}
              disabled={readOnly}
            />
            {needsAttachment && (
              <Alert severity="warning" sx={{ py: 0.5 }}>
                This test case requires an attachment. Upload evidence via the Lifecycle Documents section below.
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>
            {readOnly ? 'Close' : 'Cancel'}
          </Button>
          {!readOnly && (
            <Button
              variant="contained"
              disabled={!canSave}
              onClick={() => {
                onSave(tc.testCode, { actualValue, result, deviationNotes: notes, failureReason, correctiveAction });
                setOpen(false);
              }}
            >
              Save Result
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}

// ─── QUALIFICATION PANEL ──────────────────────────────────────────────────────
function QualificationPanel({
  instrumentId,
  sectionType,
  onSuccess,
}: {
  instrumentId: string | number;
  sectionType: 'IQ' | 'OQ' | 'PQ';
  onSuccess: () => void;
}) {
  const theme = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meta = SECTION_META[sectionType];

  const [approvalDialog, setApprovalDialog] = useState<'approve' | 'reject' | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const onboardingListQuery = useQuery({
    queryKey: ['instrument-onboardings-by-instrument', instrumentId],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listByInstrument(String(instrumentId));
      return (res.data ?? []) as any[];
    },
    enabled: !!instrumentId,
    retry: false,
  });

  const allOnboardings: any[] = onboardingListQuery.data ?? [];
  const activeOnboarding = allOnboardings.find(
    (ob: any) => !['CANCELLED', 'COMPLETED'].includes(ob.status)
  ) ?? allOnboardings[0] ?? null;

  const detailQuery = useQuery({
    queryKey: ['onboarding-detail', activeOnboarding?.id],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.getOnboarding(activeOnboarding.id);
      return res.data;
    },
    enabled: !!activeOnboarding?.id,
    retry: false,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['onboarding-detail', activeOnboarding?.id] });
    queryClient.invalidateQueries({ queryKey: ['instrument-onboardings-by-instrument', instrumentId] });
  };

  const recordMutation = useMutation({
    mutationFn: ({ sectionId, testCode, data }: { sectionId: number; testCode: string; data: any }) =>
      instrumentOnboardingApi.recordResults(activeOnboarding.id, sectionId, {
        results: [{ testCode, ...data }],
      }),
    onSuccess: invalidate,
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      if (sectionType === 'IQ') return instrumentOnboardingApi.submitIqReview(activeOnboarding.id);
      if (sectionType === 'OQ') return instrumentOnboardingApi.submitOqReview(activeOnboarding.id);
      return instrumentOnboardingApi.submitPqReview(activeOnboarding.id);
    },
    onSuccess: () => { invalidate(); onSuccess(); },
  });

  const approveMutation = useMutation({
    mutationFn: (data: any) => {
      if (sectionType === 'IQ') return instrumentOnboardingApi.approveIq(activeOnboarding.id, data);
      if (sectionType === 'OQ') return instrumentOnboardingApi.approveOq(activeOnboarding.id, data);
      return instrumentOnboardingApi.approvePq(activeOnboarding.id, data);
    },
    onSuccess: () => { invalidate(); setApprovalDialog(null); onSuccess(); },
  });

  const rejectMutation = useMutation({
    mutationFn: (data: any) => {
      if (sectionType === 'IQ') return instrumentOnboardingApi.rejectIq(activeOnboarding.id, data);
      if (sectionType === 'OQ') return instrumentOnboardingApi.rejectOq(activeOnboarding.id, data);
      return instrumentOnboardingApi.rejectPq(activeOnboarding.id, data);
    },
    onSuccess: () => { invalidate(); setApprovalDialog(null); onSuccess(); },
  });

  const templatesQuery = useQuery({
    queryKey: ['onboarding-templates-approved'],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listTemplates(true);
      return (res.data ?? []) as any[];
    },
    enabled: generateOpen,
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      instrumentOnboardingApi.generate(String(instrumentId), { templateId: selectedTemplateId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instrument-onboardings-by-instrument', instrumentId] });
      setGenerateOpen(false);
    },
  });

  if (onboardingListQuery.isLoading) {
    return <Box sx={{ py: 3, textAlign: 'center' }}><CircularProgress size={24} /></Box>;
  }

  if (!activeOnboarding) {
    return (
      <Box>
        <Alert severity="warning" sx={{ mb: 2 }}>
          No onboarding protocol found for this instrument. Generate one from an approved template to begin {sectionType} qualification.
        </Alert>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<Add />} onClick={() => setGenerateOpen(true)}>
            Generate Onboarding Protocol
          </Button>
          <Button variant="outlined" startIcon={<OpenInNew />} onClick={() => navigate('/instruments/onboarding/templates')}>
            Manage Templates
          </Button>
        </Stack>
        <Dialog open={generateOpen} onClose={() => setGenerateOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>Generate Onboarding Protocol</DialogTitle>
          <DialogContent sx={{ pt: '16px !important' }}>
            <Stack spacing={2}>
              <Alert severity="info">
                Select an approved onboarding template. Test cases for all sections (IQ, OQ, PQ, Calibration, Release) will be auto-generated.
              </Alert>
              <FormControl size="small" required>
                <InputLabel>Onboarding Template</InputLabel>
                <Select value={selectedTemplateId} label="Onboarding Template" onChange={(e) => setSelectedTemplateId(e.target.value)}>
                  {(templatesQuery.data ?? []).map((t: any) => (
                    <MenuItem key={t.id} value={t.id}>{t.templateName} (v{t.version})</MenuItem>
                  ))}
                </Select>
              </FormControl>
              {(templatesQuery.data ?? []).length === 0 && !templatesQuery.isLoading && (
                <Alert severity="warning">
                  No approved templates found.{' '}
                  <Button size="small" onClick={() => navigate('/instruments/onboarding/templates')}>Create one first</Button>
                </Alert>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setGenerateOpen(false)}>Cancel</Button>
            <Button variant="contained" disabled={!selectedTemplateId || generateMutation.isPending} onClick={() => generateMutation.mutate()}>
              Generate Protocol
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  const ob = detailQuery.data;
  if (detailQuery.isLoading) return <Box sx={{ py: 3, textAlign: 'center' }}><CircularProgress size={24} /></Box>;
  if (!ob) return <Alert severity="error">Failed to load onboarding protocol.</Alert>;

  const sections: any[] = ob.sections ?? [];
  const section = sections.find((s: any) => s.sectionType === sectionType);
  if (!section) {
    return (
      <Alert severity="info">
        No {sectionType} section found in protocol <strong>{ob.onboardingCode}</strong>. The template may not include an {sectionType} section.
      </Alert>
    );
  }

  const testResults: any[] = section.testResults ?? [];
  const passCount    = testResults.filter(r => r.result === 'PASS').length;
  const failCount    = testResults.filter(r => r.result === 'FAIL').length;
  const naCount      = testResults.filter(r => r.result === 'NA').length;
  const pendingCount = testResults.filter(r => !r.result || r.result === 'PENDING').length;
  const allDone      = pendingCount === 0 && testResults.length > 0;

  // FAIL cases missing reason block submit
  const failsWithoutReason = testResults.filter(r => r.result === 'FAIL' && !r.failureReason?.trim()).length;
  const canSubmit = allDone && failsWithoutReason === 0;

  const approvedAt = sectionType === 'IQ' ? ob.iqApprovedAt : sectionType === 'OQ' ? ob.oqApprovedAt : ob.pqApprovedAt;
  const approvedBy = sectionType === 'IQ' ? ob.iqApprovedBy : sectionType === 'OQ' ? ob.oqApprovedBy : ob.pqApprovedBy;
  const rejectedRemarks = sectionType === 'IQ' ? ob.iqRemarks : sectionType === 'OQ' ? ob.oqRemarks : ob.pqRemarks;

  // Lock editing once submitted for review or approved
  const isReadOnly = !!approvedAt || ob.status === 'REVIEW_PENDING' || ob.status === 'CANCELLED';
  const isReviewPending = ob.status === 'REVIEW_PENDING';

  // Section status chips for all phases (progress overview)
  const PHASE_SECTIONS = ['IQ', 'OQ', 'PQ'] as const;

  return (
    <Box>
      {/* Protocol header row */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <Chip label={ob.onboardingCode} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontWeight: 700 }} />
        <Chip
          label={ob.status.replace(/_/g, ' ')}
          size="small"
          color={ob.status === 'APPROVED' ? 'success' : ob.status === 'REVIEW_PENDING' ? 'warning' : ob.status === 'REJECTED' ? 'error' : 'info'}
        />
        <Box sx={{ flex: 1 }} />
        {/* Phase status mini-chips */}
        {PHASE_SECTIONS.map((ph) => {
          const phApproved = ph === 'IQ' ? ob.iqApprovedAt : ph === 'OQ' ? ob.oqApprovedAt : ob.pqApprovedAt;
          const phSec = sections.find((s: any) => s.sectionType === ph);
          const phResults: any[] = phSec?.testResults ?? [];
          const phDone = phResults.length > 0 && phResults.every((r: any) => r.result && r.result !== 'PENDING');
          return (
            <Chip
              key={ph}
              label={ph}
              size="small"
              variant={ph === sectionType ? 'filled' : 'outlined'}
              color={phApproved ? 'success' : phDone ? 'warning' : ph === sectionType ? 'primary' : 'default'}
              sx={{ fontSize: 10, fontWeight: 700 }}
            />
          );
        })}
        <Tooltip title="Open full onboarding record">
          <IconButton size="small" onClick={() => navigate('/instruments/onboarding')}>
            <OpenInNew fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Rejected notice */}
      {rejectedRemarks && !approvedAt && (
        <Alert severity="error" sx={{ mb: 2 }}>
          <strong>{sectionType} Rejected:</strong> {rejectedRemarks}. Update the test results and resubmit for review.
        </Alert>
      )}

      {/* Approved notice */}
      {approvedAt && (
        <Alert severity="success" icon={<CheckCircle fontSize="small" />} sx={{ mb: 2 }}>
          {sectionType} approved{approvedBy ? ` by ${approvedBy.username ?? approvedBy.name}` : ''} on {new Date(approvedAt).toLocaleDateString()}.
        </Alert>
      )}

      {/* Review-pending lock notice */}
      {isReviewPending && !approvedAt && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {sectionType} submitted for review. Test cases are locked. Awaiting reviewer approval.
        </Alert>
      )}

      {/* Summary stats */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5, mb: 2 }}>
        {[
          { label: 'Passed',  value: passCount,    color: '#388e3c' },
          { label: 'Failed',  value: failCount,    color: '#d32f2f' },
          { label: 'N/A',     value: naCount,      color: '#757575' },
          { label: 'Pending', value: pendingCount, color: '#f57c00' },
        ].map(({ label, value, color }) => (
          <Box key={label} sx={{ textAlign: 'center', p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: alpha(color, 0.05) }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color, lineHeight: 1 }}>{value}</Typography>
            <Typography variant="caption" color="text.secondary">{label}</Typography>
          </Box>
        ))}
      </Box>

      {/* Test cases table */}
      {testResults.length === 0 ? (
        <Alert severity="info">No test cases in this section.</Alert>
      ) : (
        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', mb: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(meta.color, 0.06) }}>
                <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 80 }}>Code</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: 11 }}>Test Case</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 110 }}>Result</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {testResults.map((tc: any) => (
                <TestCaseExecutionRow
                  key={tc.id ?? tc.testCode}
                  tc={tc}
                  readOnly={isReadOnly}
                  onSave={(testCode, data) =>
                    recordMutation.mutate({ sectionId: section.id, testCode, data })
                  }
                />
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {/* Submit validation warnings */}
      {!isReadOnly && !isReviewPending && allDone && failsWithoutReason > 0 && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {failsWithoutReason} failed test case{failsWithoutReason > 1 ? 's are' : ' is'} missing a failure reason. Click the test case to add one before submitting.
        </Alert>
      )}

      {/* Actions bar */}
      {!isReadOnly && !approvedAt && (
        <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
          {!isReviewPending && (
            <Tooltip title={!canSubmit ? (pendingCount > 0 ? `${pendingCount} test case${pendingCount > 1 ? 's' : ''} still pending` : 'Fix failed test cases first') : ''}>
              <span>
                <Button
                  variant="contained"
                  startIcon={submitMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <Send />}
                  disabled={!canSubmit || submitMutation.isPending}
                  onClick={() => submitMutation.mutate()}
                >
                  Submit {sectionType} for Review
                </Button>
              </span>
            </Tooltip>
          )}
          {isReviewPending && (
            <>
              <Button
                variant="contained" color="success" startIcon={<ThumbUp />}
                disabled={approveMutation.isPending}
                onClick={() => { setApprovalRemarks(''); setApprovalDialog('approve'); }}
              >
                Approve {sectionType}
              </Button>
              <Button
                variant="outlined" color="error" startIcon={<ThumbDown />}
                disabled={rejectMutation.isPending}
                onClick={() => { setApprovalRemarks(''); setApprovalDialog('reject'); }}
              >
                Reject {sectionType}
              </Button>
            </>
          )}
          {!isReviewPending && !allDone && (
            <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center', ml: 1 }}>
              {pendingCount} pending test case{pendingCount !== 1 ? 's' : ''} remaining.
            </Typography>
          )}
        </Stack>
      )}

      {/* Approval dialog */}
      <Dialog open={!!approvalDialog} onClose={() => setApprovalDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ color: approvalDialog === 'approve' ? 'success.main' : 'error.main' }}>
          {approvalDialog === 'approve'
            ? <><ThumbUp sx={{ mr: 1, fontSize: 18, verticalAlign: 'middle' }} />Approve {sectionType}</>
            : <><ThumbDown sx={{ mr: 1, fontSize: 18, verticalAlign: 'middle' }} />Reject {sectionType}</>
          }
        </DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          {approvalDialog === 'approve' && (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Approving {sectionType} will advance the instrument lifecycle to the next qualification phase.
              </Alert>
              {/* Review summary */}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 1, mb: 2 }}>
                {[{ label: 'Passed', v: passCount, color: '#388e3c' }, { label: 'Failed', v: failCount, color: '#d32f2f' }, { label: 'N/A', v: naCount, color: '#757575' }]
                  .map(({ label, v, color }) => (
                    <Box key={label} sx={{ textAlign: 'center', p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color }}>{v}</Typography>
                      <Typography variant="caption" color="text.secondary">{label}</Typography>
                    </Box>
                  ))}
              </Box>
            </>
          )}
          <TextField
            label={approvalDialog === 'approve' ? 'Approval Remarks (optional)' : 'Rejection Reason (required)'}
            size="small" fullWidth multiline rows={3} autoFocus
            value={approvalRemarks}
            onChange={(e) => setApprovalRemarks(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApprovalDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={approvalDialog === 'approve' ? 'success' : 'error'}
            disabled={(approvalDialog === 'reject' && !approvalRemarks.trim()) || approveMutation.isPending || rejectMutation.isPending}
            onClick={() => {
              const data = { remarks: approvalRemarks };
              if (approvalDialog === 'approve') approveMutation.mutate(data);
              else rejectMutation.mutate(data);
            }}
          >
            {approvalDialog === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentLifecycleDetailPage() {
  const theme      = useTheme();
  const navigate   = useNavigate();
  const { id }     = useParams<{ id: string }>();
  const instrumentId = id!;
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [workflowTab,    setWorkflowTab]    = useState(0);
  const [operationalTab, setOperationalTab] = useState(0);
  const [showRetireForm, setShowRetireForm] = useState(false);

  const instQuery = useQuery({
    queryKey: ['instrument-detail', instrumentId, currentBranchId],
    queryFn:  () => instrumentsApi.getById(instrumentId, currentBranchId!),
    enabled:  !!instrumentId && !!currentBranchId,
    retry:    false,
  });

  const lifecycleQuery = useQuery({
    queryKey: ['instrument-lifecycle', instrumentId],
    queryFn:  async () => {
      try { return await instrumentsApi.getLifecycle(instrumentId); } catch { return []; }
    },
    enabled:  !!instrumentId,
    retry:    false,
  });

  const instrument: Instrument | null = instQuery.data as Instrument | null;
  const events: LifecycleEvent[] = Array.isArray(lifecycleQuery.data) ? lifecycleQuery.data
    : (lifecycleQuery.data as any)?.content ?? (lifecycleQuery.data as any)?.events ?? [];

  const ls        = instrument?.lifecycleStatus ?? instrument?.status ?? 'REGISTERED';
  const isRetired = ls.toUpperCase() === 'RETIRED';
  const isActive  = ls.toUpperCase() === 'ACTIVE';

  const workflowActions    = LIFECYCLE_ACTIONS.filter(a => a.enabledWhen(ls));
  const operationalActions = OPERATIONAL_ACTIONS.filter(a => a.enabledWhen(ls));
  const canRetire          = RETIRE_ACTION.enabledWhen(ls);

  function handleSuccess() {
    queryClient.invalidateQueries({ queryKey: ['instrument-detail', instrumentId] });
    queryClient.invalidateQueries({ queryKey: ['instrument-lifecycle', instrumentId] });
    queryClient.invalidateQueries({ queryKey: ['instruments-pending'] });
    setWorkflowTab(0);
    setOperationalTab(0);
    setShowRetireForm(false);
  }

  if (instQuery.isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}><CircularProgress /></Box>;
  }

  if (instQuery.isError || !instrument) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">Could not load instrument details.</Alert>
        <Button sx={{ mt: 2 }} startIcon={<ArrowBack />} onClick={() => navigate('/instruments/lifecycle')}>Back to Lifecycle List</Button>
      </Box>
    );
  }

  const statusColor =
    isActive || ls.includes('COMPLETED') ? theme.palette.success.main
    : isRetired ? theme.palette.text.disabled
    : ls.includes('PENDING') || ls === 'DRAFT' ? theme.palette.warning.main
    : theme.palette.primary.main;

  const activeStep  = getActiveStep(ls);

  return (
    <Box sx={{ p: 3, overflow: 'auto', height: 'calc(100vh - 64px)' }}>
      {/* ── Header ── */}
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 3 }}>
        <IconButton size="small" onClick={() => navigate('/instruments/lifecycle')}><ArrowBack /></IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Instrument Lifecycle</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{instrument.instrumentCode} — {instrument.name}</Typography>
        </Box>
        <Chip label={ls.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} sx={{ fontWeight: 700, fontSize: 12, bgcolor: alpha(statusColor, 0.12), color: statusColor }} />
        <IconButton size="small" onClick={() => { instQuery.refetch(); lifecycleQuery.refetch(); }}><Refresh /></IconButton>
      </Stack>

      {/* ── Instrument Summary ── */}
      <Card sx={{ p: 3, mb: 3 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, display: 'block', mb: 2 }}>
          Instrument Summary
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 2.5 }}>
          <InfoField label="Code"          value={instrument.instrumentCode} />
          <InfoField label="Name"          value={instrument.name} />
          <InfoField label="Serial No"     value={instrument.serialNo} />
          <InfoField label="Manufacturer"  value={instrument.make} />
          <InfoField label="Model"         value={instrument.model} />
          <InfoField label="Department"    value={instrument.department} />
          <InfoField label="Location"      value={instrument.installedAt} />
          <InfoField label="Category"      value={instrument.categoryName} />
          {instrument.warrantyExpiry && <InfoField label="Warranty Expiry" value={new Date(instrument.warrantyExpiry).toLocaleDateString()} />}
        </Box>
      </Card>

      {/* ── Lifecycle Progress ── */}
      <Card sx={{ p: 3, mb: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
            Lifecycle Progress
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            {Math.min(activeStep, STEPS.length)} / {STEPS.length} phases
          </Typography>
        </Stack>
        <LifecycleStepper ls={ls} />
        <Box sx={{ mt: 2.5, pt: 2.5, borderTop: `1px solid ${theme.palette.divider}` }}>
          <Stack direction="row" spacing={1} alignItems="center">
            {isActive ? <CheckCircle sx={{ color: 'success.main', fontSize: 18 }} />
              : isRetired ? <Archive sx={{ fontSize: 18, color: 'text.disabled' }} />
              : <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0, animation: 'pulse 2s infinite', '@keyframes pulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } } }} />}
            <Typography variant="body2" sx={{ color: isActive ? 'success.main' : isRetired ? 'text.disabled' : 'text.secondary', fontWeight: isActive ? 600 : 400 }}>
              {getSubStateLabel(ls)}
            </Typography>
          </Stack>
        </Box>
      </Card>

      {/* ── Workflow Actions ── */}
      {workflowActions.length > 0 && (
        <Card sx={{ p: 3, mb: 3 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
            <PendingActions sx={{ fontSize: 16, color: 'primary.main' }} />
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10 }}>
              Required Action
            </Typography>
          </Stack>
          {workflowActions.length > 1 && (
            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.5 }}>
              <Tabs value={workflowTab} onChange={(_, v) => setWorkflowTab(v)} sx={{ minHeight: 38 }}>
                {workflowActions.map((a) => (
                  <Tab key={a.label} label={a.label} sx={{ minHeight: 38, fontSize: 12, fontWeight: 600, color: a.danger ? 'error.main' : undefined }} />
                ))}
              </Tabs>
            </Box>
          )}
          {workflowActions.map((action, i) => (
            <Box key={action.label} hidden={workflowTab !== i}>
              <Alert severity={action.danger ? 'error' : 'info'} variant="outlined" icon={false} sx={{ mb: 2.5, py: 0.75 }}>
                <Typography variant="body2">{action.description}</Typography>
              </Alert>
              <ActionForm action={action} instrumentId={instrumentId} onSuccess={handleSuccess} />
            </Box>
          ))}
        </Card>
      )}

      {/* ── IQ / OQ / PQ Qualification Panel ── */}
      {QUAL_STATUS_TO_SECTION[ls.toUpperCase()] && (
        <Card sx={{ p: 3, mb: 3 }}>
          {(() => {
            const sectionType = QUAL_STATUS_TO_SECTION[ls.toUpperCase()] as 'IQ' | 'OQ' | 'PQ';
            const meta = SECTION_META[sectionType];
            return (
              <>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                  {sectionType === 'IQ' && <Science sx={{ fontSize: 16, color: meta.color }} />}
                  {sectionType === 'OQ' && <Biotech sx={{ fontSize: 16, color: meta.color }} />}
                  {sectionType === 'PQ' && <VerifiedUser sx={{ fontSize: 16, color: meta.color }} />}
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, flex: 1 }}>
                    {meta.label}
                  </Typography>
                </Stack>
                <Alert severity="info" variant="outlined" icon={false} sx={{ mb: 2.5, py: 0.75 }}>
                  <Typography variant="body2">{meta.description} Click any test case row to record the result.</Typography>
                </Alert>
                <QualificationPanel
                  instrumentId={instrumentId}
                  sectionType={sectionType}
                  onSuccess={handleSuccess}
                />
              </>
            );
          })()}
        </Card>
      )}

      {/* ── Operational Actions ── */}
      {isActive && operationalActions.length > 0 && (
        <Card sx={{ p: 3, mb: 3 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, display: 'block', mb: 2 }}>
            Operational Events
          </Typography>
          <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.5 }}>
            <Tabs value={operationalTab} onChange={(_, v) => setOperationalTab(v)} sx={{ minHeight: 38 }}>
              {operationalActions.map((a) => (
                <Tab key={a.label} label={a.label} sx={{ minHeight: 38, fontSize: 12, fontWeight: 600, color: a.danger ? 'error.main' : undefined }} />
              ))}
            </Tabs>
          </Box>
          {operationalActions.map((action, i) => (
            <Box key={action.label} hidden={operationalTab !== i}>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{action.description}</Typography>
              <ActionForm action={action} instrumentId={instrumentId} onSuccess={handleSuccess} />
            </Box>
          ))}
        </Card>
      )}

      {/* ── Lifecycle Documents ── */}
      <LifecycleDocumentsCard instrumentId={instrumentId} ls={ls} />

      {/* ── Lifecycle History ── */}
      <Card sx={{ p: 3, mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, flex: 1 }}>
            Lifecycle History
          </Typography>
          {events.length > 0 && <Chip size="small" label={`${events.length} event${events.length === 1 ? '' : 's'}`} />}
        </Stack>
        {lifecycleQuery.isLoading && <CircularProgress size={20} />}
        {!lifecycleQuery.isLoading && events.length === 0 && (
          <Typography variant="body2" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>No lifecycle events recorded yet.</Typography>
        )}
        {events.map((ev, idx) => (
          <HistoryItem key={ev.id ?? idx} event={ev} isLast={idx === events.length - 1} />
        ))}
      </Card>

      {/* ── Danger Zone ── */}
      {canRetire && (
        <Card sx={{ p: 3, border: `1px solid ${alpha(theme.palette.error.main, 0.25)}` }}>
          <Typography variant="caption" sx={{ color: 'error.main', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: 10, display: 'block', mb: 1.5 }}>
            Danger Zone
          </Typography>
          {!showRetireForm ? (
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>Permanently retire this instrument. This removes it from active service.</Typography>
              <Button variant="outlined" color="error" size="small" startIcon={<Archive />} onClick={() => setShowRetireForm(true)} sx={{ fontWeight: 700, ml: 2, flexShrink: 0 }}>
                Retire Instrument
              </Button>
            </Stack>
          ) : (
            <Box>
              <Divider sx={{ mb: 2 }} />
              <ActionForm action={RETIRE_ACTION} instrumentId={instrumentId} onSuccess={handleSuccess} />
              <Button size="small" onClick={() => setShowRetireForm(false)} sx={{ mt: 1 }}>Cancel</Button>
            </Box>
          )}
        </Card>
      )}
    </Box>
  );
}
