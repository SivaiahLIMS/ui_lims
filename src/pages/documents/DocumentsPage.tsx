import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField,
  InputAdornment, CircularProgress, Alert, Dialog, DialogTitle,
  DialogContent, DialogActions, Tab, Tabs, IconButton, alpha,
  useTheme, MenuItem, Select, FormControl, InputLabel, Paper,
  Table, TableBody, TableCell, TableHead, TableRow,
} from '@mui/material';
import {
  Add, Search, Article, Description, CheckCircle,
  HourglassEmpty, Block, Visibility, Upload, Close,
  MoreVert, History, CompareArrows, CloudUpload, Edit,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import DocumentUploader from '../../components/DocumentUploader';

type DocStatus = 'Draft' | 'Under Review' | 'Approved' | 'Published' | 'Retired';

interface DocumentRow {
  id: string;
  docId: string;
  title: string;
  type: string;
  status: DocStatus;
  version: number;
  approvedBy: string;
  updatedAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: 'default' | 'warning' | 'success' | 'error' | 'info' }> = {
  Draft:          { label: 'Draft',         color: 'default'  },
  'Under Review': { label: 'Under Review',  color: 'warning'  },
  Approved:       { label: 'Approved',      color: 'success'  },
  Published:      { label: 'Published',     color: 'info'     },
  Retired:        { label: 'Retired',       color: 'error'    },
};

const TABS: { label: string; key: string; filter: (d: DocumentRow) => boolean }[] = [
  { label: 'All Documents', key: 'all', filter: () => true },
  { label: 'Draft',         key: 'draft',    filter: (d) => d.status === 'Draft' },
  { label: 'Under Review',  key: 'review',   filter: (d) => d.status === 'Under Review' },
  { label: 'Approved',      key: 'approved', filter: (d) => ['Approved', 'Published'].includes(d.status) },
  { label: 'Retired',       key: 'retired',  filter: (d) => d.status === 'Retired' },
];

export default function DocumentsPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [newDocDialog, setNewDocDialog] = useState(false);
  const [uploadTargetId, setUploadTargetId] = useState<number | null>(null);
  const [newDocForm, setNewDocForm] = useState({ title: '', type: 'SOP', description: '' });

  const { data: apiDocs, isLoading, isError } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
    retry: false,
  });

  const rows: DocumentRow[] = Array.isArray(apiDocs)
    ? (apiDocs as any[]).map((d) => {
        const rawStatus = d.status;
        const statusStr = typeof rawStatus === 'string' ? rawStatus : (rawStatus?.code ?? rawStatus?.name ?? rawStatus?.label ?? 'Draft');
        return {
          id: String(d.id),
          docId: d.documentCode ?? d.code ?? `DOC-${d.id}`,
          title: d.title ?? d.name ?? 'Untitled',
          type: typeof d.type === 'string' ? d.type : (d.type?.name ?? d.documentType ?? 'Document'),
          status: statusStr as DocStatus,
          version: d.currentVersion ?? d.version ?? 1,
          approvedBy: d.approvedBy?.username ?? d.approvedBy ?? '—',
          updatedAt: d.updatedAt?.split('T')[0] ?? d.updatedDate ?? '—',
        };
      })
    : [];

  const createMutation = useMutation({
    mutationFn: () => documentsApi.create({ ...newDocForm, name: newDocForm.title }),
    onSuccess: (data: any) => {
      setNewDocDialog(false);
      setNewDocForm({ title: '', type: 'SOP', description: '' });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      if (data?.id) setUploadTargetId(Number(data.id));
    },
  });

  const handleUpload = async (file: File) => {
    if (!uploadTargetId) throw new Error('No document selected');
    return documentsApi.uploadDocx(uploadTargetId, file, currentBranchId);
  };

  const filtered = rows
    .filter(TABS[activeTab].filter)
    .filter((d) =>
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.docId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.type.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const counts = {
    draft:    rows.filter((d) => d.status === 'Draft').length,
    review:   rows.filter((d) => d.status === 'Under Review').length,
    approved: rows.filter((d) => ['Approved', 'Published'].includes(d.status)).length,
    retired:  rows.filter((d) => d.status === 'Retired').length,
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Documents</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Controlled documents — SOPs, methods, protocols and procedures
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" startIcon={<Upload />}
            onClick={() => { if (!uploadTargetId) { alert('Select a document row first, then click Upload.'); return; } }}
          >
            Quick Upload
          </Button>
          <Button variant="contained" startIcon={<Add />} onClick={() => setNewDocDialog(true)}>
            New Document
          </Button>
        </Stack>
      </Stack>

      {/* Summary cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mb: 3 }}>
        {[
          { label: 'Draft', count: counts.draft, icon: <Description sx={{ fontSize: 22 }} />, color: theme.palette.grey[600] },
          { label: 'Under Review', count: counts.review, icon: <HourglassEmpty sx={{ fontSize: 22 }} />, color: theme.palette.warning.main },
          { label: 'Approved / Published', count: counts.approved, icon: <CheckCircle sx={{ fontSize: 22 }} />, color: theme.palette.success.main },
          { label: 'Retired', count: counts.retired, icon: <Block sx={{ fontSize: 22 }} />, color: theme.palette.error.main },
        ].map((stat) => (
          <Card key={stat.label} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha(stat.color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                {stat.icon}
              </Box>
              <Box>
                <Typography variant="h5" fontWeight={700}>{stat.count}</Typography>
                <Typography variant="caption" color="text.secondary">{stat.label}</Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Box>

      {/* Table card */}
      <Card>
        {/* Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ minHeight: 44 }}>
            {TABS.map((t) => (
              <Tab key={t.key} label={t.label} sx={{ minHeight: 44, py: 0, fontSize: 13 }} />
            ))}
          </Tabs>
        </Box>

        {/* Search bar */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <TextField
            placeholder="Search documents…"
            size="small"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ width: 280 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }}
          />
        </Stack>

        {isError && (
          <Alert severity="warning" sx={{ mx: 2, mt: 2 }}>
            Could not load documents from the server. Please try again.
          </Alert>
        )}

        {/* Data table */}
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>
        ) : filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Article sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
            <Typography color="text.secondary">
              {searchQuery ? 'No documents match your search.' : 'No documents in this category.'}
            </Typography>
            <Button variant="outlined" sx={{ mt: 2 }} startIcon={<Add />} onClick={() => setNewDocDialog(true)}>
              Create First Document
            </Button>
          </Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Code', 'Name', 'Version', 'Type', 'Status', 'Approved By', 'Effective Date', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((doc) => {
                  const statusCfg = STATUS_CONFIG[doc.status] ?? { label: doc.status, color: 'default' as const };
                  return (
                    <TableRow key={doc.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/documents/${doc.id}`)}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>{doc.docId}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>{doc.title}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>v{doc.version}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={doc.type} size="small" variant="outlined" sx={{ fontSize: 11, fontWeight: 600 }} />
                      </TableCell>
                      <TableCell>
                        <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{doc.approvedBy}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{doc.updatedAt}</Typography>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Stack direction="row" spacing={0.5}>
                          <IconButton size="small" title="View" onClick={() => navigate(`/documents/${doc.id}`)}>
                            <Visibility sx={{ fontSize: 16 }} />
                          </IconButton>
                          <DocumentUploader
                            compact
                            buttonLabel="Upload"
                            accept={['.docx', '.doc', '.pdf']}
                            onUpload={(file) => {
                              setUploadTargetId(Number(doc.id));
                              return documentsApi.uploadDocx(Number(doc.id), file, currentBranchId);
                            }}
                            onAllDone={() => queryClient.invalidateQueries({ queryKey: ['documents'] })}
                          />
                          <IconButton size="small" title="History" onClick={() => navigate(`/documents/${doc.id}`)}>
                            <History sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      {/* New Document Dialog */}
      <Dialog open={newDocDialog} onClose={() => setNewDocDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Article sx={{ color: 'primary.main' }} />
            <Typography fontWeight={700}>Create New Document</Typography>
          </Stack>
          <IconButton size="small" onClick={() => setNewDocDialog(false)}><Close /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Stack spacing={2.5}>
            <TextField
              label="Document Title" fullWidth required size="small"
              value={newDocForm.title}
              onChange={(e) => setNewDocForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., HPLC Method Validation Protocol"
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Document Type</InputLabel>
              <Select value={newDocForm.type} label="Document Type"
                onChange={(e) => setNewDocForm((p) => ({ ...p, type: e.target.value }))}>
                {['SOP', 'Method', 'Protocol', 'Procedure', 'Specification', 'Guideline', 'Policy', 'Form'].map((t) => (
                  <MenuItem key={t} value={t}>{t}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Description (optional)" fullWidth multiline minRows={2} size="small"
              value={newDocForm.description}
              onChange={(e) => setNewDocForm((p) => ({ ...p, description: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setNewDocDialog(false)} variant="outlined">Cancel</Button>
          <Button variant="contained"
            disabled={!newDocForm.title.trim() || createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={16} /> : <Add />}
            onClick={() => createMutation.mutate()}>
            Create Document
          </Button>
        </DialogActions>
      </Dialog>

      {/* Post-creation upload dialog */}
      <Dialog open={!!uploadTargetId && !newDocDialog} onClose={() => setUploadTargetId(null)} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <CloudUpload sx={{ color: 'primary.main' }} />
            <Typography fontWeight={700}>Upload Document File</Typography>
          </Stack>
          <IconButton size="small" onClick={() => setUploadTargetId(null)}><Close /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <DocumentUploader
            accept={['.docx', '.doc', '.pdf']}
            label="Drop your DOCX here or click to browse"
            subtitle="Supported: .docx, .doc, .pdf · Max 50 MB"
            onUpload={handleUpload}
            onAllDone={() => { queryClient.invalidateQueries({ queryKey: ['documents'] }); setUploadTargetId(null); }}
          />
        </DialogContent>
      </Dialog>
    </Box>
  );
}
