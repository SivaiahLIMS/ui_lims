import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField,
  InputAdornment, IconButton, CircularProgress, Alert, Tabs, Tab,
  Table, TableBody, TableCell, TableHead, TableRow, alpha, useTheme,
  Menu, MenuItem, Tooltip, Divider,
} from '@mui/material';
import {
  Add, Search, Refresh, Biotech, MoreVert, OpenInNew,
  Science, Assignment, Cancel, History, CheckCircle,
  Warning, HourglassEmpty, Block, PendingActions, Pending,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { samplesApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

type SampleStatus = 'REGISTERED' | 'IN_TESTING' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

const STATUS_CHIP: Record<string, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  REGISTERED:    'default',
  IN_TESTING:    'info',
  PENDING_REVIEW:'warning',
  APPROVED:      'success',
  REJECTED:      'error',
  CANCELLED:     'error',
};

interface Sample {
  id: number;
  arNumber: string;
  sampleNo: string;
  productName: string;
  batchNo: string;
  sampleType: string;
  status: string;
  receivedDate: string;
  dueDate: string;
  priority: string;
}

const TABS = [
  { label: 'All',            key: 'all',            filter: () => true },
  { label: 'Registered',     key: 'REGISTERED',     filter: (s: Sample) => s.status === 'REGISTERED' },
  { label: 'In Testing',     key: 'IN_TESTING',     filter: (s: Sample) => s.status === 'IN_TESTING' },
  { label: 'Pending Review', key: 'PENDING_REVIEW', filter: (s: Sample) => s.status === 'PENDING_REVIEW' },
  { label: 'Approved',       key: 'APPROVED',       filter: (s: Sample) => s.status === 'APPROVED' },
  { label: 'Rejected',       key: 'REJECTED',       filter: (s: Sample) => s.status === 'REJECTED' },
];

// ─── Actions Menu ─────────────────────────────────────────────────────────────
function SampleActionsMenu({ sample, onCancel }: { sample: Sample; onCancel: () => void }) {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);

  return (
    <>
      <IconButton size="small" onClick={(e) => { e.stopPropagation(); setAnchor(e.currentTarget); }}>
        <MoreVert sx={{ fontSize: 18 }} />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onClick={(e) => e.stopPropagation()}
        slotProps={{ paper: { sx: { minWidth: 200, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' } } }}
      >
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(sample.id)) navigate(`/samples/${sample.id}`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <OpenInNew sx={{ fontSize: 16 }} /> Open Sample
        </MenuItem>
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(sample.id)) navigate(`/samples/${sample.id}?tab=worksheets`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <Assignment sx={{ fontSize: 16 }} /> View Worksheets
        </MenuItem>
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(sample.id)) navigate(`/samples/${sample.id}?generate=true`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <Science sx={{ fontSize: 16 }} /> Generate Worksheet
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { setAnchor(null); if (Number.isFinite(sample.id)) navigate(`/samples/${sample.id}?tab=audit`); }} sx={{ fontSize: 13, gap: 1.5 }}>
          <History sx={{ fontSize: 16 }} /> Audit Trail
        </MenuItem>
        {sample.status === 'REGISTERED' && (
          <MenuItem onClick={() => { setAnchor(null); onCancel(); }} sx={{ fontSize: 13, gap: 1.5, color: 'error.main' }}>
            <Cancel sx={{ fontSize: 16 }} /> Cancel Sample
          </MenuItem>
        )}
      </Menu>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SamplesPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['samples', currentBranchId],
    queryFn: () => samplesApi.list(currentBranchId),
    retry: false,
  });

  const raw: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();

  const samples: Sample[] = raw.map((s: any) => ({
    id: Number(s.id ?? s.sampleId ?? s.sample_id),
    arNumber:    s.arNumber ?? s.ar_number ?? `AR-${String(s.id ?? '').padStart(6, '0')}`,
    sampleNo:    s.sampleNo ?? s.sampleCode ?? s.code ?? `SM-${s.id}`,
    productName: s.productName ?? s.product?.name ?? s.name ?? '—',
    batchNo:     s.batchNo ?? s.batchNumber ?? s.batch ?? '—',
    sampleType:  s.sampleType ?? s.testType ?? s.type ?? '—',
    status:      s.status ?? 'REGISTERED',
    receivedDate: s.receivedDate ?? s.receivedAt?.split('T')[0] ?? s.createdAt?.split('T')[0] ?? '—',
    dueDate:     s.dueDate ?? s.expectedCompletionDate ?? '—',
    priority:    s.priority ?? 'NORMAL',
  }));

  const counts = useMemo(() => ({
    all:           samples.length,
    registeredToday: samples.filter((s) => s.receivedDate === new Date().toISOString().split('T')[0]).length,
    pendingTesting: samples.filter((s) => s.status === 'REGISTERED').length,
    inProgress:    samples.filter((s) => s.status === 'IN_TESTING').length,
    pendingReview: samples.filter((s) => s.status === 'PENDING_REVIEW').length,
    approved:      samples.filter((s) => s.status === 'APPROVED').length,
    rejected:      samples.filter((s) => s.status === 'REJECTED').length,
    REGISTERED:    samples.filter((s) => s.status === 'REGISTERED').length,
    IN_TESTING:    samples.filter((s) => s.status === 'IN_TESTING').length,
    PENDING_REVIEW:samples.filter((s) => s.status === 'PENDING_REVIEW').length,
    APPROVED:      samples.filter((s) => s.status === 'APPROVED').length,
    REJECTED:      samples.filter((s) => s.status === 'REJECTED').length,
  }), [samples]);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => samplesApi.cancel(id, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['samples', currentBranchId] }),
  });

  const filtered = useMemo(() => {
    const tabFilter = TABS[activeTab].filter as (s: Sample) => boolean;
    return samples
      .filter(tabFilter)
      .filter((s) =>
        !search ||
        s.arNumber.toLowerCase().includes(search.toLowerCase()) ||
        s.sampleNo.toLowerCase().includes(search.toLowerCase()) ||
        s.productName.toLowerCase().includes(search.toLowerCase()) ||
        s.batchNo.toLowerCase().includes(search.toLowerCase())
      );
  }, [samples, activeTab, search]);

  const openSample = (id: number) => {
    if (!Number.isFinite(id)) return;
    navigate(`/samples/${id}`);
  };

  const PRIORITY_COLOR: Record<string, string> = {
    URGENT: theme.palette.error.main,
    HIGH:   theme.palette.warning.main,
    NORMAL: theme.palette.text.secondary,
    LOW:    theme.palette.text.disabled,
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Sample Registration</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Register, track, and manage laboratory samples through the testing workflow
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <Tooltip title="Reload"><IconButton size="small" onClick={() => refetch()}><Refresh /></IconButton></Tooltip>
          <Button variant="contained" startIcon={<Add />} onClick={() => navigate('/samples/register')}>
            Register Sample
          </Button>
        </Stack>
      </Stack>

      {isError && <Alert severity="warning" sx={{ mb: 2 }}>Could not load samples from server.</Alert>}

      {/* KPI Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mb: 3 }}>
        {[
          { label: 'Registered Today',  count: counts.registeredToday, icon: <Pending sx={{ fontSize: 22 }} />,        color: theme.palette.info.main },
          { label: 'Pending Testing',   count: counts.pendingTesting,  icon: <HourglassEmpty sx={{ fontSize: 22 }} />, color: theme.palette.warning.main },
          { label: 'In Progress',       count: counts.inProgress,      icon: <Science sx={{ fontSize: 22 }} />,        color: theme.palette.primary.main },
          { label: 'Pending Review',    count: counts.pendingReview,   icon: <PendingActions sx={{ fontSize: 22 }} />, color: theme.palette.warning.dark },
          { label: 'Approved/Released', count: counts.approved,        icon: <CheckCircle sx={{ fontSize: 22 }} />,    color: theme.palette.success.main },
          { label: 'Rejected',          count: counts.rejected,        icon: <Block sx={{ fontSize: 22 }} />,          color: theme.palette.error.main },
        ].map((stat) => (
          <Card key={stat.label} sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha(stat.color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                {stat.icon}
              </Box>
              <Box>
                <Typography variant="h5" fontWeight={700}>{stat.count}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3, display: 'block' }}>{stat.label}</Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Box>

      {/* Table Card */}
      <Card>
        {/* Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ minHeight: 44 }}>
            {TABS.map((t) => (
              <Tab
                key={t.key}
                label={`${t.label} (${t.key === 'all' ? counts.all : (counts as any)[t.key] ?? 0})`}
                sx={{ minHeight: 44, py: 0, fontSize: 13 }}
              />
            ))}
          </Tabs>
        </Box>

        {/* Search */}
        <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <TextField
            placeholder="Search by AR number, sample no, product, or batch..."
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ width: { xs: '100%', sm: 360 } }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18 }} /></InputAdornment> } }}
          />
        </Box>

        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>
        ) : filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Biotech sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
            <Typography color="text.secondary">
              {search ? 'No samples match your search.' : 'No samples in this category.'}
            </Typography>
            {activeTab === 0 && !search && (
              <Button variant="outlined" size="small" startIcon={<Add />} sx={{ mt: 2 }} onClick={() => navigate('/samples/register')}>
                Register First Sample
              </Button>
            )}
          </Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['AR Number', 'Sample No', 'Product', 'Batch No', 'Sample Type', 'Status', 'Received Date', 'Due Date', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s.id} hover sx={{ cursor: 'pointer' }} onClick={() => openSample(s.id)}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main', whiteSpace: 'nowrap' }}>
                        {s.arNumber}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: 12 }}>{s.sampleNo}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{s.productName}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{s.batchNo}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{s.sampleType}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={s.status.replace(/_/g, ' ')}
                        size="small"
                        color={STATUS_CHIP[s.status] ?? 'default'}
                        sx={{ height: 20, fontSize: 11, fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{s.receivedDate}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{s.dueDate}</Typography>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <SampleActionsMenu sample={s} onCancel={() => Number.isFinite(s.id) && cancelMutation.mutate(s.id)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}

        {!isLoading && filtered.length > 0 && (
          <Box sx={{ px: 2, py: 1.25, borderTop: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
            <Typography variant="caption" color="text.secondary">
              Showing {filtered.length} of {samples.length} samples
            </Typography>
          </Box>
        )}
      </Card>
    </Box>
  );
}
