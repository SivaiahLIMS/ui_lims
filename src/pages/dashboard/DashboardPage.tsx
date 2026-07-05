import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip, Avatar, Divider,
  Stack, CircularProgress, alpha, useTheme, Tab, Tabs, Button,
  IconButton, Table, TableBody, TableCell, TableHead, TableRow,
  Paper,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  Assignment, Build, Warning, CheckCircle, Error as ErrorIcon,
  Science, VerifiedUser, TrendingUp, Notifications, ArrowForward,
  BiotechOutlined, RateReview, Inventory2,
  NoteAdd, PersonAdd, UploadFile, CalendarMonth, AutoAwesome,
  NoteAlt, WaterDrop, AccessTime, Circle,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, tasksApi, notificationsApi, worksheetsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { useAuthStore } from '../../store/authStore';

// ─── Role detection ──────────────────────────────────────────────────────────
function useRole(hasPermission: (p: string) => boolean) {
  if (hasPermission('USER_VIEW')) return 'admin';
  if (hasPermission('WORKSHEET_APPROVE') || hasPermission('COA_APPROVE') || hasPermission('DEVIATION_VIEW')) return 'qa';
  if (hasPermission('WORKSHEET_EXECUTE')) return 'analyst';
  return 'manager';
}

// ─── KPI card ──────────────────────────────────────────────────────────────────
interface KpiProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  alert?: boolean;
  link?: string;
}

function KpiCard({ title, value, icon, color, alert, link }: KpiProps) {
  const navigate = useNavigate();
  const theme = useTheme();
  return (
    <Card
      onClick={() => link && navigate(link)}
      sx={{
        cursor: link ? 'pointer' : 'default',
        border: alert ? `1.5px solid ${color}` : '1px solid',
        borderColor: alert ? color : 'divider',
        transition: 'box-shadow 0.18s, transform 0.18s',
        '&:hover': link ? {
          boxShadow: `0 4px 20px ${alpha(color, 0.18)}`,
          transform: 'translateY(-2px)',
        } : {},
      }}
    >
      <CardContent sx={{ p: 2, pb: '12px !important' }}>
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Box sx={{
            width: 44, height: 44, borderRadius: 2,
            bgcolor: alpha(color, 0.1),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color,
          }}>
            {icon}
          </Box>
          {alert && (
            <Box sx={{
              width: 8, height: 8, borderRadius: '50%', bgcolor: color, mt: 0.5,
            }} />
          )}
        </Stack>
        <Typography variant="h4" fontWeight={800} sx={{ color, lineHeight: 1 }}>{value}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={500} sx={{ display: 'block', mt: 0.5, lineHeight: 1.3 }}>
          {title}
        </Typography>
        {link && (
          <Typography variant="caption" sx={{ color, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.3, mt: 0.75 }}>
            View all <ArrowForward sx={{ fontSize: 11 }} />
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Status chip ──────────────────────────────────────────────────────────────
function StatusChip({ status }: { status: string }) {
  const s = status?.toLowerCase() ?? '';
  const color =
    s.includes('progress') ? 'primary' :
    s.includes('review') || s.includes('submitted') ? 'warning' :
    s.includes('approved') ? 'success' :
    s.includes('reject') ? 'error' : 'default';
  return <Chip label={status} size="small" color={color as any} sx={{ height: 20, fontSize: 11 }} />;
}

// ─── Priority chip ─────────────────────────────────────────────────────────────
function PriorityChip({ priority }: { priority: string }) {
  const p = priority?.toLowerCase() ?? 'normal';
  const cfg: Record<string, { color: 'error' | 'warning' | 'default' | 'success' }> = {
    urgent: { color: 'error' }, high: { color: 'error' },
    normal: { color: 'warning' }, medium: { color: 'warning' },
    low: { color: 'success' },
  };
  const c = cfg[p] ?? { color: 'default' as const };
  return <Chip label={priority} size="small" color={c.color} sx={{ height: 20, fontSize: 11, fontWeight: 700 }} />;
}

// ─── Inline bar chart ─────────────────────────────────────────────────────────
function BarChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <Stack spacing={1.25}>
      {data.map((d) => (
        <Box key={d.label}>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.4 }}>
            <Typography variant="caption" color="text.secondary">{d.label}</Typography>
            <Typography variant="caption" fontWeight={700}>{d.value}</Typography>
          </Stack>
          <Box sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', overflow: 'hidden' }}>
            <Box sx={{
              height: '100%', borderRadius: 3,
              bgcolor: d.color,
              width: `${(d.value / max) * 100}%`,
              transition: 'width 0.5s ease',
            }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

// ─── Donut chart ──────────────────────────────────────────────────────────────
function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) return (
    <Box sx={{ textAlign: 'center', py: 2 }}>
      <Typography variant="caption" color="text.disabled">No data</Typography>
    </Box>
  );
  let offset = 0;
  const R = 44, CX = 60, CY = 60, strokeW = 16;
  const circ = 2 * Math.PI * R;
  const segments = data.map((d) => {
    const dash = (d.value / total) * circ;
    const seg = { ...d, dash, offset };
    offset += dash;
    return seg;
  });
  return (
    <Stack direction="row" spacing={2} alignItems="center">
      <Box sx={{ flexShrink: 0 }}>
        <svg width="120" height="120" viewBox="0 0 120 120">
          {segments.map((seg, i) => (
            <circle key={i} cx={CX} cy={CY} r={R} fill="none" stroke={seg.color}
              strokeWidth={strokeW} strokeDasharray={`${seg.dash} ${circ - seg.dash}`}
              strokeDashoffset={-seg.offset + circ / 4} />
          ))}
          <text x={CX} y={CY - 4} textAnchor="middle" style={{ fontSize: 18, fontWeight: 700, fill: '#1a1a2e' }}>{total}</text>
          <text x={CX} y={CY + 12} textAnchor="middle" style={{ fontSize: 9, fill: '#888' }}>Total</text>
        </svg>
      </Box>
      <Stack spacing={0.75} sx={{ flex: 1 }}>
        {data.map((d) => (
          <Stack key={d.label} direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: d.color, flexShrink: 0 }} />
            <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{d.label}</Typography>
            <Typography variant="caption" fontWeight={700}>{d.value}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

// ─── Notification item ────────────────────────────────────────────────────────
function NotifItem({ icon, color, text, time }: { icon: React.ReactNode; color: string; text: string; time?: string }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: alpha(color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
        {icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ lineHeight: 1.4 }}>{text}</Typography>
        {time && <Typography variant="caption" color="text.disabled">{time}</Typography>}
      </Box>
    </Stack>
  );
}

// ─── Quick action button ──────────────────────────────────────────────────────
function QuickAction({ label, icon, color, onClick }: { label: string; icon: React.ReactNode; color: string; onClick: () => void }) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{
        p: 2, cursor: 'pointer', borderRadius: 2, textAlign: 'center',
        transition: 'all 0.15s ease',
        '&:hover': { bgcolor: alpha(color, 0.06), borderColor: color, transform: 'translateY(-2px)', boxShadow: `0 4px 12px ${alpha(color, 0.15)}` },
      }}
    >
      <Box sx={{ color, mb: 0.75, display: 'flex', justifyContent: 'center' }}>{icon}</Box>
      <Typography variant="caption" fontWeight={600} sx={{ lineHeight: 1.3, display: 'block', color: 'text.primary' }}>
        {label}
      </Typography>
    </Paper>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────
export default function DashboardPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const { user, hasPermission } = useAuthStore();
  const role = useRole(hasPermission);
  const [wsTab, setWsTab] = useState(0);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const { data: summary } = useQuery({
    queryKey: ['dashboard-summary', currentBranchId],
    queryFn: () => dashboardApi.getSummary(currentBranchId),
    retry: false,
  });
  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['my-tasks'],
    queryFn: () => tasksApi.getMy(),
    retry: false,
  });
  const { data: notificationsData, isLoading: notifLoading } = useQuery({
    queryKey: ['notifications', user?.userId],
    queryFn: () => notificationsApi.list(user?.userId),
    retry: false,
  });
  const { data: worksheetsData, isLoading: wsLoading } = useQuery({
    queryKey: ['my-worksheets', currentBranchId],
    queryFn: () => worksheetsApi.assignedTo(user?.userId ?? 0, currentBranchId),
    enabled: !!user?.userId,
    retry: false,
  });

  const s = (summary as Record<string, any> | undefined) ?? {};

  // ── Role-centric KPI cards ──────────────────────────────────────────────────
  const kpisByRole: Record<string, KpiProps[]> = {
    analyst: [
      { title: 'Assigned Worksheets', value: s.assignedWorksheets ?? 0, icon: <Assignment />, color: '#1565c0', link: '/worksheets' },
      { title: 'Pending Execution', value: s.pendingExecution ?? 0, icon: <BiotechOutlined />, color: '#6a1b9a', link: '/worksheets' },
      { title: 'Chemical Locks', value: s.chemicalLocks ?? 0, icon: <WaterDrop />, color: '#00695c', alert: (s.chemicalLocks ?? 0) > 0 },
      { title: 'Instrument Reservations', value: s.instrumentReservations ?? 0, icon: <Build />, color: '#e65100' },
      { title: 'Overdue', value: s.overdueWorksheets ?? 0, icon: <AccessTime />, color: '#c62828', alert: (s.overdueWorksheets ?? 0) > 0, link: '/worksheets' },
    ],
    qa: [
      { title: 'Pending Reviews', value: s.worksheetsPendingReview ?? 0, icon: <RateReview />, color: '#1565c0', alert: (s.worksheetsPendingReview ?? 0) > 0, link: '/worksheets' },
      { title: 'Pending COAs', value: s.pendingCoas ?? 0, icon: <VerifiedUser />, color: '#00695c', link: '/qa/coa' },
      { title: 'Pending Specifications', value: s.pendingSpecifications ?? 0, icon: <NoteAlt />, color: '#6a1b9a' },
      { title: 'Open OOS', value: s.openOosCount ?? 0, icon: <ErrorIcon />, color: '#c62828', alert: (s.openOosCount ?? 0) > 0, link: '/qa/oos' },
    ],
    manager: [
      { title: "Today's Samples", value: s.todaySamples ?? 0, icon: <Science />, color: '#1565c0', link: '/samples' },
      { title: 'Pending Worksheets', value: s.pendingWorksheets ?? 0, icon: <Assignment />, color: '#6a1b9a', link: '/worksheets' },
      { title: 'Low Inventory', value: s.lowStockChemicals ?? 0, icon: <Inventory2 />, color: '#e65100', alert: (s.lowStockChemicals ?? 0) > 0, link: '/chemicals' },
      { title: 'Calibration Due', value: s.calibrationDue ?? 0, icon: <Build />, color: '#c62828', alert: (s.calibrationDue ?? 0) > 0, link: '/calibrations' },
    ],
    admin: [
      { title: 'Total Users', value: s.totalUsers ?? 0, icon: <PersonAdd />, color: '#1565c0', link: '/admin/users' },
      { title: 'Active Sessions', value: s.activeSessions ?? 0, icon: <Circle />, color: '#2e7d32' },
      { title: 'Open OOS', value: s.openOosCount ?? 0, icon: <ErrorIcon />, color: '#c62828', alert: (s.openOosCount ?? 0) > 0, link: '/qa/oos' },
      { title: 'Low Inventory', value: s.lowStockChemicals ?? 0, icon: <Inventory2 />, color: '#e65100', alert: (s.lowStockChemicals ?? 0) > 0, link: '/chemicals' },
    ],
  };
  const kpis = kpisByRole[role] ?? kpisByRole.manager;

  // ── Quick actions ───────────────────────────────────────────────────────────
  const quickActions = [
    { label: 'Register Sample', icon: <PersonAdd sx={{ fontSize: 22 }} />, color: '#2e7d32', path: '/samples' },
    { label: 'Create Product', icon: <NoteAlt sx={{ fontSize: 22 }} />, color: '#1565c0', path: '/products' },
    { label: 'Upload Document', icon: <UploadFile sx={{ fontSize: 22 }} />, color: '#e65100', path: '/documents' },
    { label: 'Generate Worksheet', icon: <AutoAwesome sx={{ fontSize: 22 }} />, color: '#6a1b9a', path: '/worksheets' },
    { label: 'Generate COA', icon: <VerifiedUser sx={{ fontSize: 22 }} />, color: '#00695c', path: '/qa/coa' },
    { label: 'Start Stability Study', icon: <TrendingUp sx={{ fontSize: 22 }} />, color: '#c62828', path: '/stability' },
  ];

  // ── My work queue ───────────────────────────────────────────────────────────
  const allWs: any[] = Array.isArray(worksheetsData) ? worksheetsData : [];
  const today_str = new Date().toISOString().split('T')[0];
  const wsRows = allWs.map((w: any) => {
    const rawStatus = w.status;
    const status = typeof rawStatus === 'string' ? rawStatus : (rawStatus?.code ?? rawStatus?.name ?? 'Assigned');
    const dueRaw = w.dueDate ?? '';
    const dueDate = dueRaw ? dueRaw.split('T')[0] : '—';
    const isOverdue = dueDate !== '—' && dueDate < today_str && !status.toLowerCase().includes('approved');
    const isDueToday = dueDate === today_str;
    return {
      id: String(w.id),
      wsId: w.worksheetCode ?? w.code ?? `WS-${w.id}`,
      product: w.productName ?? w.product?.name ?? w.sampleName ?? '—',
      method: w.testType ?? w.method ?? w.templateName ?? '—',
      dueDate,
      dueDateLabel: isDueToday ? 'Today' : isOverdue ? `${dueDate} (Overdue)` : dueDate,
      isOverdue,
      isDueToday,
      status,
      priority: w.priority ?? 'Normal',
    };
  });

  const wsTabDefs = [
    { label: 'All', key: 'all', filter: () => true },
    { label: 'In Progress', key: 'progress', filter: (w: any) => w.status?.toLowerCase().includes('progress') },
    { label: 'Due Today', key: 'today', filter: (w: any) => w.isDueToday },
    { label: 'Overdue', key: 'overdue', filter: (w: any) => w.isOverdue },
  ];
  const filteredWs = wsRows.filter(wsTabDefs[wsTab].filter).slice(0, 8);

  // ── Approval queue ──────────────────────────────────────────────────────────
  const tasks: any[] = Array.isArray(tasksData) ? tasksData : [];
  const approvalRows = tasks.slice(0, 6).map((t: any) => ({
    id: String(t.id),
    type: t.type ?? 'Worksheet',
    reference: t.taskTitle ?? t.title ?? `WS-${t.id}`,
    product: t.productName ?? t.product ?? '—',
    submittedBy: t.submittedBy ?? t.createdBy ?? '—',
    waitingSince: t.createdAt ? (() => {
      const ms = Date.now() - new Date(t.createdAt).getTime();
      const h = Math.floor(ms / 3600000);
      return h < 24 ? `${h} Hour${h !== 1 ? 's' : ''}` : `${Math.floor(h / 24)} Day${Math.floor(h / 24) !== 1 ? 's' : ''}`;
    })() : '—',
  }));

  // ── Notifications ───────────────────────────────────────────────────────────
  const notifList: any[] = Array.isArray(notificationsData) ? notificationsData : [];
  const recentActivity = notifList.slice(0, 6).map((n: any) => ({
    id: String(n.id),
    text: n.message ?? n.title ?? 'System notification',
    time: n.createdAt ? new Date(n.createdAt).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) : '',
  }));

  // Built-in notification items (fallback when no API data)
  const notifItems = [
    { text: `${s.worksheetsPendingReview ?? 0} Worksheets Awaiting Review`, icon: <RateReview sx={{ fontSize: 16 }} />, color: '#1565c0', show: (s.worksheetsPendingReview ?? 0) > 0 },
    { text: `${s.calibrationDue ?? 0} Instruments Due for Calibration`, icon: <Build sx={{ fontSize: 16 }} />, color: '#e65100', show: (s.calibrationDue ?? 0) > 0 },
    { text: `${s.nearExpiry ?? 0} Chemicals Near Expiry`, icon: <Warning sx={{ fontSize: 16 }} />, color: '#f57c00', show: (s.nearExpiry ?? 0) > 0 },
    { text: `${s.upcomingTimepoints ?? 0} Stability Pull Due`, icon: <TrendingUp sx={{ fontSize: 16 }} />, color: '#00695c', show: (s.upcomingTimepoints ?? 0) > 0 },
    { text: `${s.openOosCount ?? 0} OOS Investigation Open`, icon: <ErrorIcon sx={{ fontSize: 16 }} />, color: '#c62828', show: (s.openOosCount ?? 0) > 0 },
  ].filter((n) => n.show);

  // ── Charts ──────────────────────────────────────────────────────────────────
  const wsStatusData = [
    { label: 'Assigned', value: s.assignedWorksheets ?? 4, color: '#1565c0' },
    { label: 'In Progress', value: s.inProgressWorksheets ?? 7, color: '#6a1b9a' },
    { label: 'In Review', value: s.worksheetsPendingReview ?? 3, color: '#e65100' },
    { label: 'Approved', value: s.approvedWorksheets ?? 12, color: '#2e7d32' },
  ];
  const instrUtil = [
    { label: 'HPLC-01', value: s.hplc01Util ?? 85, color: '#1565c0' },
    { label: 'Balance-01', value: s.balance01Util ?? 62, color: '#2e7d32' },
    { label: 'UV-Vis-01', value: s.uvvis01Util ?? 44, color: '#6a1b9a' },
    { label: 'GC-01', value: s.gc01Util ?? 31, color: '#e65100' },
  ];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={700}>Dashboard</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {today} &nbsp;&middot;&nbsp; Welcome back, <strong>{user?.username}</strong>
          </Typography>
        </Box>
        <Chip
          label={role === 'qa' ? 'QA Reviewer' : role === 'analyst' ? 'Analyst' : role === 'admin' ? 'Administrator' : 'Lab Manager'}
          size="small"
          sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', fontWeight: 700, fontSize: 12 }}
        />
      </Stack>

      {/* ── Row 1: Summary Cards ─────────────────────────────────────────── */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {kpis.map((kpi, i) => (
          <Grid key={i} size={{ xs: 12, sm: 6, md: 12 / kpis.length }}>
            <KpiCard {...kpi} />
          </Grid>
        ))}
      </Grid>

      {/* ── Row 2: Quick Actions ─────────────────────────────────────────── */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ pb: '16px !important' }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Quick Actions</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 1.5 }}>
            {quickActions.map((a) => (
              <QuickAction key={a.label} label={a.label} icon={a.icon} color={a.color} onClick={() => navigate(a.path)} />
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* ── Row 3: Work Queue + Notifications ───────────────────────────── */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Work Queue */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ pb: '0 !important' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h6" fontWeight={700}>
                  {role === 'qa' ? 'Approval Queue' : 'My Work Queue'}
                </Typography>
                <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 14 }} />} onClick={() => navigate('/worksheets')}>
                  View all
                </Button>
              </Stack>
              {role === 'qa' ? (
                /* QA: approval queue */
                <Box sx={{ overflow: 'auto' }}>
                  {tasksLoading ? (
                    <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>
                  ) : approvalRows.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 5 }}>
                      <CheckCircle sx={{ fontSize: 40, color: 'success.light', mb: 1 }} />
                      <Typography variant="body2" color="text.secondary">No pending approvals</Typography>
                    </Box>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                          {['Worksheet', 'Product', 'Submitted By', 'Waiting Since'].map((h) => (
                            <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25 }}>{h}</TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {approvalRows.map((r) => (
                          <TableRow key={r.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/worksheets/${r.id}/review`)}>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>{r.reference}</Typography>
                            </TableCell>
                            <TableCell><Typography variant="body2">{r.product}</Typography></TableCell>
                            <TableCell><Typography variant="body2" color="text.secondary">{r.submittedBy}</Typography></TableCell>
                            <TableCell>
                              <Chip label={r.waitingSince} size="small" color={r.waitingSince.includes('Day') ? 'warning' : 'default'} sx={{ height: 20, fontSize: 11 }} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Box>
              ) : (
                /* Analyst / Manager: worksheet queue */
                <>
                  <Tabs value={wsTab} onChange={(_, v) => setWsTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 38 }}>
                    {wsTabDefs.map((t, i) => {
                      const count = wsRows.filter(t.filter).length;
                      return (
                        <Tab key={t.key} label={`${t.label} (${count})`} sx={{
                          minHeight: 38, fontSize: 12, py: 0,
                          color: (t.key === 'overdue' && count > 0) ? 'error.main' : undefined,
                          '&.Mui-selected': { color: t.key === 'overdue' && count > 0 ? 'error.main' : undefined },
                        }} />
                      );
                    })}
                  </Tabs>
                  <Box sx={{ overflow: 'auto' }}>
                    {wsLoading ? (
                      <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>
                    ) : filteredWs.length === 0 ? (
                      <Box sx={{ textAlign: 'center', py: 5 }}>
                        <Assignment sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
                        <Typography variant="body2" color="text.secondary">No worksheets in this category</Typography>
                      </Box>
                    ) : (
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                            {['AR Number', 'Product', 'Status', 'Due', 'Priority', ''].map((h) => (
                              <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25 }}>{h}</TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {filteredWs.map((w) => (
                            <TableRow key={w.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/worksheets/${w.id}/execute`)}>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>{w.wsId}</Typography>
                              </TableCell>
                              <TableCell><Typography variant="body2">{w.product}</Typography></TableCell>
                              <TableCell><StatusChip status={w.status} /></TableCell>
                              <TableCell>
                                <Typography variant="body2" sx={{ color: w.isOverdue ? 'error.main' : w.isDueToday ? 'warning.main' : 'text.secondary', fontWeight: (w.isOverdue || w.isDueToday) ? 600 : 400 }}>
                                  {w.dueDateLabel}
                                </Typography>
                              </TableCell>
                              <TableCell><PriorityChip priority={w.priority} /></TableCell>
                              <TableCell>
                                <Button size="small" variant="text" onClick={(e) => { e.stopPropagation(); navigate(`/worksheets/${w.id}/execute`); }}>
                                  {w.status?.toLowerCase().includes('progress') ? 'Continue' : 'Start'}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </Box>
                </>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Notifications Panel */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Notifications sx={{ color: 'primary.main', fontSize: 20 }} />
                  <Typography variant="h6" fontWeight={700}>Notifications</Typography>
                </Stack>
                {notifItems.length > 0 && (
                  <Chip label={notifItems.length} size="small" color="error" sx={{ height: 18, fontSize: 11, fontWeight: 700 }} />
                )}
              </Stack>
              <Divider sx={{ mb: 1.5 }} />
              {notifItems.length === 0 && recentActivity.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <CheckCircle sx={{ fontSize: 36, color: 'success.light', mb: 1 }} />
                  <Typography variant="body2" color="text.secondary">All clear — no alerts</Typography>
                </Box>
              ) : (
                <Stack spacing={0}>
                  {notifItems.map((n, i) => (
                    <NotifItem key={i} icon={n.icon} color={n.color} text={n.text} />
                  ))}
                  {recentActivity.length > 0 && notifItems.length > 0 && <Divider sx={{ my: 1.5 }} />}
                  {recentActivity.length > 0 && (
                    <>
                      <Typography variant="caption" color="text.disabled" fontWeight={600} sx={{ textTransform: 'uppercase', letterSpacing: '0.07em', mb: 0.75 }}>
                        Recent Activity
                      </Typography>
                      {recentActivity.map((a) => (
                        <NotifItem key={a.id} icon={<Circle sx={{ fontSize: 8 }} />} color="#1565c0" text={a.text} time={a.time} />
                      ))}
                    </>
                  )}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ── Row 4: Charts ────────────────────────────────────────────────── */}
      {(role === 'manager' || role === 'qa' || role === 'admin') && (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          {/* Worksheet Status */}
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Worksheet Status</Typography>
                  <Button size="small" sx={{ fontSize: 11 }} endIcon={<ArrowForward sx={{ fontSize: 12 }} />} onClick={() => navigate('/worksheets')}>View</Button>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                <DonutChart data={wsStatusData} />
              </CardContent>
            </Card>
          </Grid>

          {/* Instrument Utilization */}
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Instrument Utilization</Typography>
                  <Button size="small" sx={{ fontSize: 11 }} endIcon={<ArrowForward sx={{ fontSize: 12 }} />} onClick={() => navigate('/instruments')}>View</Button>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                <BarChart data={instrUtil.map((d) => ({ ...d, label: `${d.label} ${d.value}%` }))} />
              </CardContent>
            </Card>
          </Grid>

          {/* Inventory Alerts */}
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Inventory Alerts</Typography>
                  <Button size="small" sx={{ fontSize: 11 }} endIcon={<ArrowForward sx={{ fontSize: 12 }} />} onClick={() => navigate('/chemicals')}>View</Button>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                {[
                  { label: 'Low Stock', value: s.lowStockChemicals ?? 0, color: '#e65100' },
                  { label: 'Near Expiry', value: s.nearExpiry ?? 0, color: '#f57c00' },
                  { label: 'Expired', value: s.expiredItems ?? 0, color: '#c62828' },
                ].map((row) => (
                  <Stack key={row.label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: row.color }} />
                      <Typography variant="body2" color="text.secondary">{row.label}</Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} sx={{ color: row.value > 0 ? row.color : 'text.primary' }}>{row.value}</Typography>
                  </Stack>
                ))}
              </CardContent>
            </Card>
          </Grid>

          {/* OOS Trend */}
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" fontWeight={700}>OOS Trend</Typography>
                  <Button size="small" sx={{ fontSize: 11 }} endIcon={<ArrowForward sx={{ fontSize: 12 }} />} onClick={() => navigate('/qa/oos')}>View</Button>
                </Stack>
                <Divider sx={{ mb: 2 }} />
                {[
                  { label: 'Open OOS', value: s.openOosCount ?? 0, color: '#c62828' },
                  { label: 'Open OOT', value: s.openOotCount ?? 0, color: '#e65100' },
                  { label: 'Under Investigation', value: s.oosUnderInvestigation ?? 0, color: '#6a1b9a' },
                  { label: 'Closed (30 Days)', value: s.oosClosed30Days ?? 0, color: '#2e7d32' },
                ].map((row) => (
                  <Stack key={row.label} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: row.color }} />
                      <Typography variant="body2" color="text.secondary">{row.label}</Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} sx={{ color: row.value > 0 && row.label !== 'Closed (30 Days)' ? row.color : 'text.primary' }}>{row.value}</Typography>
                  </Stack>
                ))}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* ── Row 5: Recent Activity ────────────────────────────────────────── */}
      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <AccessTime sx={{ color: 'primary.main', fontSize: 20 }} />
              <Typography variant="h6" fontWeight={700}>Recent Activity</Typography>
            </Stack>
          </Stack>
          <Divider sx={{ mb: 1.5 }} />
          {notifLoading ? (
            <Box sx={{ textAlign: 'center', py: 3 }}><CircularProgress size={24} /></Box>
          ) : recentActivity.length === 0 ? (
            /* Placeholder activity rows when no API data */
            <Stack spacing={0}>
              {[
                'Analyst completed worksheet WS-000012',
                'QA approved COA-000001 for Budesonide batch',
                'Instrument HPLC-01 calibrated by John',
                'Stability pull completed for Study STB-003',
              ].map((text, i) => (
                <Stack key={i} direction="row" spacing={1.5} alignItems="center" sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                  <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Circle sx={{ fontSize: 8, color: 'primary.main' }} />
                  </Box>
                  <Typography variant="body2" color="text.secondary">{text}</Typography>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Stack spacing={0}>
              {recentActivity.map((a) => (
                <Stack key={a.id} direction="row" spacing={1.5} alignItems="center" sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                  <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Circle sx={{ fontSize: 8, color: 'primary.main' }} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2">{a.text}</Typography>
                    {a.time && <Typography variant="caption" color="text.disabled">{a.time}</Typography>}
                  </Box>
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
