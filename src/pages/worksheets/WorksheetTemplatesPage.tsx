import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, Chip, Stack, Paper, alpha, useTheme,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Tab, Tabs, IconButton, Tooltip, CircularProgress, Alert,
  MenuItem, FormControl, InputLabel, Select, Divider,
} from '@mui/material';
import {
  Add, Article, AutoAwesome, CheckCircle, CloudUpload,
  ContentPaste, ManageSearch, Cancel, Archive, Visibility,
  Edit, Send, ArrowBack,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { worksheetTemplatesApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ── Types ─────────────────────────────────────────────────────────────────────
type SourceType = 'DOCX_UPLOAD' | 'COPY_PASTE' | 'AUTO_GENERATED' | 'MANUAL';
type TemplateStatus =
  | 'DRAFT' | 'PARSER_REVIEW' | 'SUBMITTED_FOR_APPROVAL'
  | 'APPROVED' | 'REJECTED' | 'RETIRED';
type CreateMode = 'upload' | 'paste' | 'auto' | 'manual';

const STATUS_CFG: Record<TemplateStatus, { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
  DRAFT:                   { label: 'Draft',           color: 'default'  },
  PARSER_REVIEW:           { label: 'Parser Review',   color: 'info'     },
  SUBMITTED_FOR_APPROVAL:  { label: 'Pending Approval',color: 'warning'  },
  APPROVED:                { label: 'Approved',        color: 'success'  },
  REJECTED:                { label: 'Rejected',        color: 'error'    },
  RETIRED:                 { label: 'Retired',         color: 'default'  },
};

const SOURCE_CFG: Record<SourceType, { label: string; icon: React.ReactNode }> = {
  DOCX_UPLOAD:    { label: 'Word Upload',    icon: <CloudUpload  sx={{ fontSize: 14 }} /> },
  COPY_PASTE:     { label: 'Copy / Paste',   icon: <ContentPaste sx={{ fontSize: 14 }} /> },
  AUTO_GENERATED: { label: 'Auto Generated', icon: <AutoAwesome  sx={{ fontSize: 14 }} /> },
  MANUAL:         { label: 'Manual Builder', icon: <Edit         sx={{ fontSize: 14 }} /> },
};

const STATUS_TABS = [
  { value: 'ALL',                  label: 'All'            },
  { value: 'DRAFT',                label: 'Draft'          },
  { value: 'PARSER_REVIEW',        label: 'Parser Review'  },
  { value: 'SUBMITTED_FOR_APPROVAL', label: 'Pending'      },
  { value: 'APPROVED',             label: 'Approved'       },
  { value: 'REJECTED',             label: 'Rejected'       },
];

// ── New Template Dialog ────────────────────────────────────────────────────────
function NewTemplateDialog({ open, onClose, branchId }: { open: boolean; onClose: () => void; branchId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<CreateMode>('upload');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [manualForm, setManualForm] = useState({ templateName: '', productName: '', sampleType: '', stpNo: '', revisionNo: '1' });
  const [error, setError] = useState('');

  const uploadMutation = useMutation({
    mutationFn: (fd: FormData) => worksheetTemplatesApi.uploadDocx(fd, branchId),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['worksheet-templates'] });
      onClose();
      navigate(`/worksheets/templates/${res?.data?.id ?? res?.id}/parser-preview`);
    },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Upload failed'),
  });

  const pasteMutation = useMutation({
    mutationFn: (text: string) => worksheetTemplatesApi.paste({ content: text }, branchId),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['worksheet-templates'] });
      onClose();
      navigate(`/worksheets/templates/${res?.data?.id ?? res?.id}/parser-preview`);
    },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Parse failed'),
  });

  const createMutation = useMutation({
    mutationFn: (data: unknown) => worksheetTemplatesApi.create(data),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['worksheet-templates'] });
      onClose();
      navigate(`/worksheets/templates/${res?.data?.id ?? res?.id}`);
    },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Failed to create'),
  });

  const autoGenerateMutation = useMutation({
    mutationFn: (data: unknown) => worksheetTemplatesApi.autoGenerate(data, branchId),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['worksheet-templates'] });
      onClose();
      navigate(`/worksheets/templates/${res?.data?.id ?? res?.id}/parser-preview`);
    },
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Auto-generate failed'),
  });

  const isPending = uploadMutation.isPending || pasteMutation.isPending || createMutation.isPending || autoGenerateMutation.isPending;

  const handleSubmit = () => {
    setError('');
    if (mode === 'upload') {
      if (!selectedFile) { setError('Select a .docx file first'); return; }
      const fd = new FormData();
      fd.append('file', selectedFile);
      uploadMutation.mutate(fd);
    } else if (mode === 'paste') {
      if (!pasteText.trim()) { setError('Paste worksheet content first'); return; }
      pasteMutation.mutate(pasteText);
    } else if (mode === 'auto') {
      if (!manualForm.templateName.trim()) { setError('Template name is required'); return; }
      autoGenerateMutation.mutate({ ...manualForm, sourceType: 'AUTO_GENERATED' });
    } else {
      if (!manualForm.templateName.trim()) { setError('Template name is required'); return; }
      createMutation.mutate({ ...manualForm, sourceType: 'MANUAL' });
    }
  };

  const MODE_TABS: { value: CreateMode; label: string; icon: React.ReactNode }[] = [
    { value: 'upload', label: 'Upload Word', icon: <CloudUpload sx={{ fontSize: 16 }} /> },
    { value: 'paste',  label: 'Copy / Paste', icon: <ContentPaste sx={{ fontSize: 16 }} /> },
    { value: 'auto',   label: 'Auto Generate', icon: <AutoAwesome sx={{ fontSize: 16 }} /> },
    { value: 'manual', label: 'Manual Builder', icon: <Edit sx={{ fontSize: 16 }} /> },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>New Worksheet Template</DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        {/* Mode selector */}
        <Stack direction="row" spacing={0} sx={{ mb: 2.5, border: `1px solid ${theme.palette.divider}`, borderRadius: 1.5, overflow: 'hidden', display: 'inline-flex', width: '100%' }}>
          {MODE_TABS.map(({ value, label, icon }, i) => (
            <Box key={value} onClick={() => !isPending && setMode(value)}
              sx={{
                flex: 1, px: 1, py: 1.25, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5,
                cursor: isPending ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
                bgcolor: mode === value ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                color: mode === value ? 'primary.main' : 'text.secondary',
                borderRight: i < MODE_TABS.length - 1 ? `1px solid ${theme.palette.divider}` : 'none',
                '&:hover': isPending ? {} : { bgcolor: mode === value ? undefined : alpha(theme.palette.grey[500], 0.06) },
              }}>
              {icon}
              <Typography variant="caption" fontWeight={mode === value ? 700 : 400} color="inherit" sx={{ textAlign: 'center', lineHeight: 1.2 }}>{label}</Typography>
            </Box>
          ))}
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {/* Upload mode */}
        {mode === 'upload' && (
          <Box>
            <input ref={fileRef} type="file" accept=".docx" style={{ display: 'none' }}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) setSelectedFile(f); e.target.value = ''; }} />
            <Box onClick={() => fileRef.current?.click()}
              sx={{ p: 4, border: `2px dashed ${theme.palette.divider}`, borderRadius: 2, textAlign: 'center', cursor: 'pointer',
                    '&:hover': { borderColor: theme.palette.primary.main, bgcolor: alpha(theme.palette.primary.main, 0.03) } }}>
              <CloudUpload sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" fontWeight={600}>{selectedFile ? selectedFile.name : 'Click to select .docx file'}</Typography>
              <Typography variant="caption" color="text.secondary">Worksheet procedure document in Word format</Typography>
            </Box>
            {selectedFile && (
              <Alert severity="info" sx={{ mt: 1.5 }} icon={<Article />}>
                <Typography variant="caption">File will be parsed and a structured template preview will be generated. You can correct the parsed output before saving.</Typography>
              </Alert>
            )}
          </Box>
        )}

        {/* Paste mode */}
        {mode === 'paste' && (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Paste the full worksheet text. The parser will extract sections, tests, fields, formulas, and limits.
            </Typography>
            <TextField fullWidth multiline minRows={8} maxRows={18}
              placeholder={"Paste worksheet content here...\n\nExample:\n1. Description\n   Appearance: Clear liquid\n\n2. pH\n   Specification: 4.0 – 5.0\n   Method: USP <791>"}
              value={pasteText} onChange={(e) => setPasteText(e.target.value)}
              slotProps={{ input: { style: { fontFamily: 'monospace', fontSize: 13 } } }} />
          </Box>
        )}

        {/* Auto generate mode */}
        {mode === 'auto' && (
          <Stack spacing={2}>
            <Alert severity="info">Auto-generate creates a structured template from product specifications and method references.</Alert>
            <TextField label="Template Name" size="small" fullWidth required value={manualForm.templateName}
              onChange={(e) => setManualForm((p) => ({ ...p, templateName: e.target.value }))} />
            <TextField label="Product Name" size="small" fullWidth value={manualForm.productName}
              onChange={(e) => setManualForm((p) => ({ ...p, productName: e.target.value }))} />
            <TextField label="Sample Type" size="small" fullWidth value={manualForm.sampleType}
              onChange={(e) => setManualForm((p) => ({ ...p, sampleType: e.target.value }))} />
            <TextField label="STP Number" size="small" fullWidth value={manualForm.stpNo}
              onChange={(e) => setManualForm((p) => ({ ...p, stpNo: e.target.value }))} />
          </Stack>
        )}

        {/* Manual builder mode */}
        {mode === 'manual' && (
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">Create a blank template and build sections, tests, and fields manually.</Typography>
            <TextField label="Template Name" size="small" fullWidth required value={manualForm.templateName}
              onChange={(e) => setManualForm((p) => ({ ...p, templateName: e.target.value }))} />
            <TextField label="Product Name" size="small" fullWidth value={manualForm.productName}
              onChange={(e) => setManualForm((p) => ({ ...p, productName: e.target.value }))} />
            <Stack direction="row" spacing={2}>
              <TextField label="STP No." size="small" fullWidth value={manualForm.stpNo}
                onChange={(e) => setManualForm((p) => ({ ...p, stpNo: e.target.value }))} />
              <TextField label="Revision No." size="small" sx={{ width: 120 }} value={manualForm.revisionNo}
                onChange={(e) => setManualForm((p) => ({ ...p, revisionNo: e.target.value }))} />
            </Stack>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained"
          startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : mode === 'upload' ? <CloudUpload /> : mode === 'paste' ? <ContentPaste /> : <Add />}
          onClick={handleSubmit} disabled={isPending}>
          {mode === 'upload' ? 'Upload & Parse' : mode === 'paste' ? 'Parse Content' : 'Create Template'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Action buttons per row ─────────────────────────────────────────────────────
function TemplateActions({ row, onRefetch }: { row: any; onRefetch: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');

  const run = async (action: () => Promise<unknown>, label: string) => {
    setBusy(label);
    try { await action(); onRefetch(); } finally { setBusy(''); }
  };

  const status: TemplateStatus = row.status ?? 'DRAFT';

  return (
    <Stack direction="row" spacing={0.5} flexWrap="wrap">
      <Tooltip title="View detail">
        <IconButton size="small" onClick={() => navigate(`/worksheets/templates/${row.id}`)}>
          <Visibility sx={{ fontSize: 16 }} />
        </IconButton>
      </Tooltip>
      {['DRAFT', 'REJECTED'].includes(status) && (
        <Tooltip title="Edit draft">
          <IconButton size="small" onClick={() => navigate(`/worksheets/templates/${row.id}`)}>
            <Edit sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      )}
      {['DRAFT', 'PARSER_REVIEW'].includes(status) && (
        <Tooltip title="Parser preview">
          <IconButton size="small" onClick={() => navigate(`/worksheets/templates/${row.id}/parser-preview`)}>
            <ManageSearch sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      )}
      {['DRAFT', 'PARSER_REVIEW', 'REJECTED'].includes(status) && (
        <Tooltip title="Submit for approval">
          <IconButton size="small" color="primary" disabled={!!busy}
            onClick={() => run(() => worksheetTemplatesApi.submitForApproval(row.id), 'submit')}>
            {busy === 'submit' ? <CircularProgress size={14} /> : <Send sx={{ fontSize: 16 }} />}
          </IconButton>
        </Tooltip>
      )}
      {status === 'SUBMITTED_FOR_APPROVAL' && (
        <>
          <Tooltip title="Approve">
            <IconButton size="small" color="success" disabled={!!busy}
              onClick={() => run(() => worksheetTemplatesApi.approve(row.id, {}), 'approve')}>
              {busy === 'approve' ? <CircularProgress size={14} /> : <CheckCircle sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Reject">
            <IconButton size="small" color="error" disabled={!!busy}
              onClick={() => run(() => worksheetTemplatesApi.reject(row.id, {}), 'reject')}>
              {busy === 'reject' ? <CircularProgress size={14} /> : <Cancel sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
        </>
      )}
      {status === 'APPROVED' && (
        <Tooltip title="Retire template">
          <IconButton size="small" disabled={!!busy}
            onClick={() => run(() => worksheetTemplatesApi.retire(row.id), 'retire')}>
            {busy === 'retire' ? <CircularProgress size={14} /> : <Archive sx={{ fontSize: 16 }} />}
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function WorksheetTemplatesPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [newDialog, setNewDialog] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['worksheet-templates', currentBranchId],
    queryFn: () => worksheetTemplatesApi.list(currentBranchId),
    retry: false,
  });

  const templates: any[] = Array.isArray((data as any)?.data)
    ? (data as any).data
    : Array.isArray(data)
    ? (data as any)
    : [];

  const filtered = templates.filter((t) => {
    const matchesStatus = statusTab === 'ALL' || t.status === statusTab;
    const q = search.toLowerCase();
    const matchesSearch = !q || (t.templateName ?? t.name ?? '').toLowerCase().includes(q)
      || (t.templateCode ?? t.code ?? '').toLowerCase().includes(q)
      || (t.productName ?? '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const countFor = (s: string) => s === 'ALL' ? templates.length : templates.filter((t) => t.status === s).length;

  return (
    <Box sx={{ p: 3 }}>
      {/* Page header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <IconButton size="small" onClick={() => navigate('/worksheets')} sx={{ color: 'text.secondary' }}>
            <ArrowBack />
          </IconButton>
          <Box>
            <Typography variant="h5" fontWeight={700}>Worksheet Templates</Typography>
            <Typography variant="body2" color="text.secondary">
              Create and manage reusable worksheet templates for analyst execution
            </Typography>
          </Box>
        </Stack>
        <Button variant="contained" startIcon={<Add />} onClick={() => setNewDialog(true)}>
          New Template
        </Button>
      </Stack>

      {/* Stat chips */}
      <Stack direction="row" spacing={1.5} sx={{ mb: 2.5, flexWrap: 'wrap' }}>
        {(['DRAFT', 'SUBMITTED_FOR_APPROVAL', 'APPROVED', 'REJECTED'] as TemplateStatus[]).map((s) => {
          const cfg = STATUS_CFG[s];
          const n = countFor(s);
          return n > 0 ? (
            <Chip key={s} label={`${cfg.label}: ${n}`} size="small" color={cfg.color}
              onClick={() => setStatusTab(s)} variant={statusTab === s ? 'filled' : 'outlined'} />
          ) : null;
        })}
      </Stack>

      {/* Search + tabs */}
      <Paper variant="outlined" sx={{ mb: 0, borderBottom: 0, borderRadius: '8px 8px 0 0' }}>
        <Box sx={{ px: 2, pt: 1.5, pb: 0 }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <TextField
              size="small" placeholder="Search by name, code, or product…"
              value={search} onChange={(e) => setSearch(e.target.value)}
              sx={{ width: 320 }}
            />
          </Stack>
        </Box>
        <Tabs value={statusTab} onChange={(_, v) => setStatusTab(v)} sx={{ px: 2 }}>
          {STATUS_TABS.map(({ value, label }) => (
            <Tab key={value} value={value}
              label={<Stack direction="row" spacing={0.75} alignItems="center">
                <span>{label}</span>
                <Chip label={countFor(value)} size="small"
                  sx={{ height: 16, fontSize: 10, minWidth: 20,
                        bgcolor: statusTab === value ? alpha(theme.palette.primary.main, 0.15) : alpha(theme.palette.grey[500], 0.1) }} />
              </Stack>}
              sx={{ minHeight: 44, fontSize: 13, textTransform: 'none' }}
            />
          ))}
        </Tabs>
      </Paper>

      {/* Table */}
      <Paper variant="outlined" sx={{ borderTop: 0, borderRadius: '0 0 8px 8px' }}>
        {isLoading ? (
          <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>
        ) : isError ? (
          <Alert severity="error" sx={{ m: 2 }}>Failed to load templates. Check your connection and try again.</Alert>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Template Code', 'Template Name', 'Product', 'Source', 'Version', 'Status', 'Approved By', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                      <Article sx={{ fontSize: 36, color: 'text.disabled', mb: 1, display: 'block', mx: 'auto' }} />
                      <Typography color="text.secondary">
                        {search ? 'No templates match your search.' : 'No templates yet. Click "New Template" to get started.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : filtered.map((t: any) => {
                  const statusCfg = STATUS_CFG[t.status as TemplateStatus] ?? { label: t.status, color: 'default' as const };
                  const sourceCfg = SOURCE_CFG[t.sourceType as SourceType];
                  return (
                    <TableRow key={t.id} hover>
                      <TableCell>
                        <Typography sx={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 600 }}>
                          {t.templateCode ?? t.code ?? `TPL-${t.id}`}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer', color: 'primary.main' }}
                          onClick={() => navigate(`/worksheets/templates/${t.id}`)}>
                          {t.templateName ?? t.name ?? '—'}
                        </Typography>
                        {t.stpNo && <Typography variant="caption" color="text.secondary">STP: {t.stpNo}</Typography>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{t.productName ?? t.product?.name ?? '—'}</Typography>
                        {t.sampleType && <Typography variant="caption" color="text.secondary">{t.sampleType}</Typography>}
                      </TableCell>
                      <TableCell>
                        {sourceCfg ? (
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            {sourceCfg.icon}
                            <Typography variant="caption">{sourceCfg.label}</Typography>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">{t.sourceType ?? '—'}</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                          v{t.versionNo ?? t.version ?? '1'}.{t.revisionNo ?? '0'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {t.approvedBy?.username ?? t.approvedByName ?? (t.approvedBy ? `#${t.approvedBy}` : '—')}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <TemplateActions row={t} onRefetch={() => queryClient.invalidateQueries({ queryKey: ['worksheet-templates'] })} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <NewTemplateDialog open={newDialog} onClose={() => setNewDialog(false)} branchId={currentBranchId} />
    </Box>
  );
}
