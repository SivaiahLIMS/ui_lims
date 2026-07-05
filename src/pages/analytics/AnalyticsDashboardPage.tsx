import React, { useState, createContext, useContext } from 'react';
import {
  Box, Typography, Stack, Tabs, Tab, Chip, Divider,
  FormControl, InputLabel, Select, MenuItem, ButtonGroup, Button,
  Grid, alpha, useTheme,
} from '@mui/material';
import {
  Science, Assignment, Build, Inventory2, Security,
  TrendingUp, SmartToy, People, Thermostat, BiotechOutlined,
  FilterList, ArrowUpward, ArrowDownward,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChartCard, MultiLineChart, MultiAreaChart, StackedBarChart,
  SimpleBarChart, DonutChart, UtilizationChart, HeatmapChart,
} from '../../components/charts/ChartComponents';
import { analyticsChartsApi, type AnalyticsModule, type TimeRange } from '../../api/analyticsEndpoints';
import { useUIStore } from '../../store/uiStore';

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const NAV_BG = '#0A1A3F';
const TEAL = '#00C2A8';
const GRAPH_H = 300;
const UTIL_H = 240;

// ─── EMPTY DATA SHAPES (used as fallback when API returns no data) ─────────────
const EMPTY = {
  multiDataset:          { labels: [] as string[], datasets: [] as { name: string; data: number[] }[] },
  bar:                   { labels: [] as string[], data: [] as number[] },
  tat:                   { labels: [] as string[], data: [] as number[], spec: 5 },
  passFail:              { labels: [] as string[], pass: [] as number[], fail: [] as number[], oos: [] as number[] },
  oosFreq:               { labels: [] as string[], oos: [] as number[], oot: [] as number[] },
  analystWorkload:       { labels: [] as string[], samples: [] as number[], tests: [] as number[] },
  worksheetStatus:       { labels: [] as string[], draft: [] as number[], submitted: [] as number[], approved: [] as number[], rejected: [] as number[] },
  worksheetRejRate:      { labels: [] as string[], rate: [] as number[] },
  uptime:                { labels: [] as string[], uptime: [] as number[], downtime: [] as number[], maintenance: [] as number[] },
  calibration:           { labels: [] as string[], ok: [] as number[], due: [] as number[], overdue: [] as number[] },
  expiry:                { chemicals: [] as string[], months: [] as string[], risk: [] as number[][] },
  issuance:              { labels: [] as string[], issued: [] as number[], destroyed: [] as number[], returned: [] as number[] },
  costPerProduct:        { labels: [] as string[], chemical: [] as number[], instrument: [] as number[] },
  deviationTrend:        { labels: [] as string[], minor: [] as number[], major: [] as number[], critical: [] as number[] },
  deviationSeverity:     [] as { name: string; value: number }[],
  capaClosureTime:       { labels: [] as string[], avgDays: [] as number[], target: 21 },
  rootCauses:            { labels: [] as string[], counts: [] as number[] },
  tempTrend:             { labels: [] as string[], datasets: [] as { name: string; data: number[] }[], limits: [] as { name: string; min: number; max: number }[] },
  userUtilization:       { labels: [] as string[], data: [] as number[], target: 75 },
  analystLoad:           { labels: [] as string[], samples: [] as number[], worksheets: [] as number[], instruments: [] as number[], qa: [] as number[] },
  reviewerActivity:      { labels: [] as string[], reviews: [] as number[], approvals: [] as number[], rejections: [] as number[] },
  oosRisk:               { labels: [] as string[], risk: [] as number[], threshold: 60 },
  forecast:              { labels: [] as string[], actual: [] as (number | null)[], forecast: [] as (number | null)[] },
  instrFailure:          { labels: [] as string[], risk: [] as number[], threshold: 70 },
  stabilityTp:           { labels: [] as string[], planned: [] as number[], completed: [] as number[] },
  stabilityDeg:          { labels: [] as string[], datasets: [] as { name: string; data: number[] }[], spec: 90 },
  stabilityImp:          { labels: [] as string[], datasets: [] as { name: string; data: number[] }[], limit: 0.5 },
  stabilityPull:         { rows: [] as string[], cols: [] as string[], planned: [] as number[][], completed: [] as number[][] },
  cfuTrend:              { labels: [] as string[], datasets: [] as { name: string; data: number[] }[], limit: 100 },
};

// ─── ANALYTICS CONTEXT ────────────────────────────────────────────────────────
const AnalyticsCtx = createContext<{ branchId: number; params: Record<string, unknown> }>({ branchId: 1, params: {} });
function useAnalyticsParams() { return useContext(AnalyticsCtx); }

function resolved<T>(apiData: unknown, empty: T): T {
  if (apiData == null) return empty;
  if (Array.isArray(apiData) && apiData.length > 0) return apiData as T;
  if (typeof apiData === 'object') {
    const obj = apiData as Record<string, unknown>;
    const isEnvelope = ('message' in obj || 'status' in obj) && !('labels' in obj) && !('datasets' in obj) && !Array.isArray(obj);
    if (isEnvelope) return empty;
    const hasChartShape = 'labels' in obj || 'datasets' in obj || 'draft' in obj || 'minor' in obj
      || 'submitted' in obj || 'approved' in obj || 'data' in obj;
    if (hasChartShape) return apiData as T;
  }
  return empty;
}

// ─── MODULE CATALOG ───────────────────────────────────────────────────────────
interface ModuleDef {
  id: AnalyticsModule;
  label: string;
  icon: React.ReactNode;
  listPath?: string;
}

const MODULES: ModuleDef[] = [
  { id: 'samples',       label: 'Samples',          icon: <Science />,        listPath: '/samples' },
  { id: 'worksheets',    label: 'Workstation',       icon: <Assignment />,     listPath: '/worksheets' },
  { id: 'instruments',   label: 'Instruments',       icon: <Build />,          listPath: '/instruments' },
  { id: 'inventory',     label: 'Inventory',         icon: <Inventory2 />,     listPath: '/chemicals' },
  { id: 'qa',            label: 'QA/QC Insight',     icon: <Security />,       listPath: '/qa/deviations' },
  { id: 'stability',     label: 'Stability',         icon: <BiotechOutlined /> },
  { id: 'environmental', label: 'Environmental',     icon: <Thermostat /> },
  { id: 'users',         label: 'User Utilization',  icon: <People /> },
  { id: 'ai',            label: 'AI Insights',       icon: <SmartToy />,       listPath: '/ai' },
];

// ─── KPI CARD ─────────────────────────────────────────────────────────────────
interface KpiProps {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  trend?: number;
}

function KpiCard({ label, value, sub, color = TEAL, trend }: KpiProps) {
  const isUp = trend !== undefined && trend >= 0;
  const isDown = trend !== undefined && trend < 0;
  return (
    <Box
      sx={{
        flex: '1 1 160px',
        minWidth: 140,
        minHeight: 120,
        bgcolor: 'background.paper',
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        p: 2.5,
        position: 'relative',
        overflow: 'hidden',
        transition: 'box-shadow 0.2s',
        '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.1)' },
      }}
    >
      <Box sx={{ position: 'absolute', top: 0, left: 0, width: 4, height: '100%', bgcolor: color, borderRadius: '4px 0 0 4px' }} />
      <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.06em', pl: 0.5, mb: 0.5 }}>
        {label}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ pl: 0.5, alignItems: 'baseline' }}>
        <Typography sx={{ fontSize: 32, fontWeight: 700, lineHeight: 1, color }}>
          {value}
        </Typography>
        {trend !== undefined && (
          <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
            {isUp ? <ArrowUpward sx={{ fontSize: 13, color: '#4CAF50' }} /> : <ArrowDownward sx={{ fontSize: 13, color: '#FF5252' }} />}
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: isDown ? '#FF5252' : '#4CAF50' }}>
              {Math.abs(trend)}%
            </Typography>
          </Stack>
        )}
      </Stack>
      {sub && <Typography sx={{ fontSize: 11, color: 'text.disabled', mt: 0.5, pl: 0.5 }}>{sub}</Typography>}
    </Box>
  );
}

// ─── TOP MODULE NAV ───────────────────────────────────────────────────────────
interface TopNavProps { active: AnalyticsModule; onChange: (m: AnalyticsModule) => void; }

function TopModuleNav({ active, onChange }: TopNavProps) {
  return (
    <Box sx={{ bgcolor: NAV_BG, borderRadius: '12px 12px 0 0', mb: 0 }}>
      <Tabs
        value={active}
        onChange={(_, v) => onChange(v as AnalyticsModule)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          minHeight: 52,
          px: 1,
          '& .MuiTabs-indicator': { bgcolor: TEAL, height: 3, borderRadius: '3px 3px 0 0' },
          '& .MuiTab-root': {
            color: 'rgba(255,255,255,0.55)',
            fontWeight: 600,
            fontSize: 13,
            minHeight: 52,
            textTransform: 'none',
            transition: 'color 0.15s',
            '&.Mui-selected': { color: '#fff' },
            '&:hover': { color: 'rgba(255,255,255,0.9)' },
          },
          '& .MuiTabScrollButton-root': { color: 'rgba(255,255,255,0.5)' },
        }}
      >
        {MODULES.map((m) => (
          <Tab key={m.id} value={m.id} icon={m.icon} iconPosition="start" label={m.label} />
        ))}
      </Tabs>
    </Box>
  );
}

// ─── SUB NAV BAR ─────────────────────────────────────────────────────────────
interface SubNavProps { module: ModuleDef; subTab: string; onSubTab: (v: string) => void; }

const SUB_NAV_ITEMS = ['Dashboard', 'List', 'Actions', 'Reports', 'Settings'];

function SubNavBar({ module, subTab, onSubTab }: SubNavProps) {
  const navigate = useNavigate();
  return (
    <Box sx={{ bgcolor: '#F8FAFC', borderBottom: '1px solid', borderColor: 'divider', px: 2 }}>
      <Stack direction="row" spacing={0} sx={{ alignItems: 'center' }}>
        {SUB_NAV_ITEMS.map((item) => (
          <Button
            key={item}
            variant="text"
            size="small"
            onClick={() => {
              onSubTab(item);
              if (item === 'List' && module.listPath) navigate(module.listPath);
            }}
            sx={{
              fontSize: 13,
              fontWeight: subTab === item ? 700 : 500,
              color: subTab === item ? NAV_BG : 'text.secondary',
              borderRadius: 0,
              borderBottom: subTab === item ? `2px solid ${TEAL}` : '2px solid transparent',
              px: 2,
              py: 1.25,
              minWidth: 0,
              textTransform: 'none',
              '&:hover': { bgcolor: 'transparent', color: NAV_BG },
            }}
          >
            {item}
          </Button>
        ))}
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" spacing={1} sx={{ py: 0.75, alignItems: 'center' }}>
          <Chip
            icon={module.icon as React.ReactElement}
            label={module.label}
            size="small"
          />
        </Stack>
      </Stack>
    </Box>
  );
}

// ─── GLOBAL FILTER BAR ────────────────────────────────────────────────────────
const FILTER_PRODUCTS   = ['API-Alpha', 'API-Beta', 'Excipient-X', 'Tablet-A', 'Injection-B'];
const FILTER_INSTRUMENTS = ['HPLC-01', 'HPLC-02', 'pH Meter-01', 'KF Titrator', 'UV-Vis-01', 'GC-01'];
const FILTER_ANALYSTS   = ['J. Smith', 'R. Patel', 'M. Chen', 'A. Kumar', 'S. Lee', 'T. Brown'];

interface FilterBarProps {
  timeRange: TimeRange; onTimeRange: (v: TimeRange) => void;
  product: string;     onProduct:   (v: string) => void;
  instrument: string;  onInstrument:(v: string) => void;
  analyst: string;     onAnalyst:   (v: string) => void;
  branch: string;      onBranch:    (v: string) => void;
}

function FilterBar({ timeRange, onTimeRange, product, onProduct, instrument, onInstrument, analyst, onAnalyst, branch, onBranch }: FilterBarProps) {
  const hasFilters = product || analyst || instrument;
  return (
    <Box sx={{ bgcolor: 'background.paper', px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
      <Stack direction="row" spacing={0.75} sx={{ mr: 0.5, alignItems: 'center' }}>
        <FilterList sx={{ fontSize: 16, color: 'text.disabled' }} />
        <Typography sx={{ fontSize: 11, fontWeight: 700, color: 'text.disabled', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
          Filters
        </Typography>
      </Stack>
      <Divider orientation="vertical" flexItem sx={{ height: 20, alignSelf: 'center' }} />

      <ButtonGroup size="small" variant="outlined" sx={{ height: 32 }}>
        {(['7d', '30d', '90d'] as TimeRange[]).map((t) => (
          <Button
            key={t}
            onClick={() => onTimeRange(t)}
            variant={timeRange === t ? 'contained' : 'outlined'}
            sx={{
              minWidth: 52, fontSize: 12, fontWeight: 600, px: 1.5,
              ...(timeRange === t ? { bgcolor: NAV_BG, borderColor: NAV_BG, '&:hover': { bgcolor: '#0d2257' } } : {}),
            }}
          >
            {t === '7d' ? '7D' : t === '30d' ? '30D' : '90D'}
          </Button>
        ))}
      </ButtonGroup>

      <FormControl size="small" sx={{ minWidth: 140, height: 32, '& .MuiOutlinedInput-root': { height: 32 } }}>
        <InputLabel sx={{ fontSize: 13 }}>Product</InputLabel>
        <Select value={product} label="Product" onChange={(e) => onProduct(e.target.value)} sx={{ fontSize: 13 }} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
          <MenuItem value="">All Products</MenuItem>
          {FILTER_PRODUCTS.map((p) => <MenuItem key={p} value={p} sx={{ fontSize: 13 }}>{p}</MenuItem>)}
        </Select>
      </FormControl>

      <FormControl size="small" sx={{ minWidth: 140, height: 32, '& .MuiOutlinedInput-root': { height: 32 } }}>
        <InputLabel sx={{ fontSize: 13 }}>Instrument</InputLabel>
        <Select value={instrument} label="Instrument" onChange={(e) => onInstrument(e.target.value)} sx={{ fontSize: 13 }} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
          <MenuItem value="">All Instruments</MenuItem>
          {FILTER_INSTRUMENTS.map((i) => <MenuItem key={i} value={i} sx={{ fontSize: 13 }}>{i}</MenuItem>)}
        </Select>
      </FormControl>

      <FormControl size="small" sx={{ minWidth: 130, height: 32, '& .MuiOutlinedInput-root': { height: 32 } }}>
        <InputLabel sx={{ fontSize: 13 }}>Analyst</InputLabel>
        <Select value={analyst} label="Analyst" onChange={(e) => onAnalyst(e.target.value)} sx={{ fontSize: 13 }} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
          <MenuItem value="">All Analysts</MenuItem>
          {FILTER_ANALYSTS.map((a) => <MenuItem key={a} value={a} sx={{ fontSize: 13 }}>{a}</MenuItem>)}
        </Select>
      </FormControl>

      <FormControl size="small" sx={{ minWidth: 130, height: 32, '& .MuiOutlinedInput-root': { height: 32 } }}>
        <InputLabel sx={{ fontSize: 13 }}>Branch</InputLabel>
        <Select value={branch} label="Branch" onChange={(e) => onBranch(e.target.value)} sx={{ fontSize: 13 }} MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}>
          <MenuItem value="nj">Edison, NJ</MenuItem>
          <MenuItem value="ca">San Diego, CA</MenuItem>
          <MenuItem value="tx">Houston, TX</MenuItem>
        </Select>
      </FormControl>

      {hasFilters && (
        <Button size="small" variant="text" onClick={() => { onProduct(''); onAnalyst(''); onInstrument(''); }}>
          Clear filters
        </Button>
      )}
    </Box>
  );
}

// ─── USER UTILIZATION PANEL (always visible at bottom) ────────────────────────
function UserUtilizationPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: utilApi } = useQuery({ queryKey: ['an-user-util', branchId, params], queryFn: () => analyticsChartsApi.userUtilization(branchId, params), retry: false });
  const { data: loadApi } = useQuery({ queryKey: ['an-user-load', branchId, params], queryFn: () => analyticsChartsApi.analystLoadByModule(branchId, params), retry: false });
  const userUtilization = resolved(utilApi, EMPTY.userUtilization);
  const analystLoadByModule = resolved(loadApi, EMPTY.analystLoad);
  return (
    <Box sx={{ mt: 3 }}>
      <Stack direction="row" spacing={1} sx={{ mb: 1.5, alignItems: 'center' }}>
        <People sx={{ color: TEAL, fontSize: 18 }} />
        <Typography sx={{ fontSize: 16, fontWeight: 700, color: NAV_BG }}>User Utilization</Typography>
        <Chip label="Cross-module" size="small" sx={{ bgcolor: alpha(TEAL, 0.12), color: NAV_BG, fontWeight: 600, fontSize: 11, height: 20 }} />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 5 }}>
          <ChartCard title="Utilization Overview" subtitle={`% utilization — target ${userUtilization.target}%`} height={UTIL_H}>
            <UtilizationChart labels={userUtilization.labels} data={userUtilization.data} target={userUtilization.target} height={UTIL_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <ChartCard title="Analyst Load by Module" subtitle="Samples / Worksheets / Instruments / QA handled per analyst" height={UTIL_H}>
            <StackedBarChart
              labels={analystLoadByModule.labels}
              datasets={[
                { name: 'Samples',     data: analystLoadByModule.samples },
                { name: 'Worksheets',  data: analystLoadByModule.worksheets },
                { name: 'Instruments', data: analystLoadByModule.instruments },
                { name: 'QA',          data: analystLoadByModule.qa },
              ]}
              height={UTIL_H}
            />
          </ChartCard>
        </Grid>
      </Grid>
    </Box>
  );
}

// ─── FOOTER ───────────────────────────────────────────────────────────────────
function DashboardFooter() {
  const navigate = useNavigate();
  const FOOTER_LINKS = [
    { label: 'Privacy', path: '/legal/privacy' },
    { label: 'Terms', path: '/legal/terms' },
    { label: 'Support', path: '/legal/support' },
    { label: 'API Docs', path: '/legal/api-docs' },
  ];
  return (
    <Box sx={{ mt: 4, pt: 2, borderTop: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
      <Typography sx={{ fontSize: 12, color: 'text.disabled' }}>
        © 2026 Sivaya LIMS Platform. All rights reserved.
      </Typography>
      <Stack direction="row" spacing={2}>
        {FOOTER_LINKS.map((link) => (
          <Typography key={link.label} onClick={() => navigate(link.path)} sx={{ fontSize: 12, color: 'text.disabled', cursor: 'pointer', '&:hover': { color: 'text.secondary' } }}>
            {link.label}
          </Typography>
        ))}
      </Stack>
    </Box>
  );
}

// ─── MODULE PANELS ─────────────────────────────────────────────────────────────
function SamplesPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: inflowApi }   = useQuery({ queryKey: ['an-inflow',           branchId, params], queryFn: () => analyticsChartsApi.sampleInflow(branchId, params),     retry: false });
  const { data: tatApi }      = useQuery({ queryKey: ['an-tat',              branchId, params], queryFn: () => analyticsChartsApi.sampleTat(branchId, params),         retry: false });
  const { data: passFailApi } = useQuery({ queryKey: ['an-pass-fail',        branchId, params], queryFn: () => analyticsChartsApi.samplePassFail(branchId, params),    retry: false });
  const { data: oosFreqApi }  = useQuery({ queryKey: ['an-oos-freq',         branchId, params], queryFn: () => analyticsChartsApi.sampleOosFrequency(branchId, params), retry: false });
  const { data: workloadApi } = useQuery({ queryKey: ['an-analyst-workload', branchId, params], queryFn: () => analyticsChartsApi.analystWorkload(branchId, params),   retry: false });

  const sampleInflow    = resolved(inflowApi,   EMPTY.multiDataset);
  const tat             = resolved(tatApi,      EMPTY.tat);
  const passFail        = resolved(passFailApi, EMPTY.passFail);
  const oosFrequency    = resolved(oosFreqApi,  EMPTY.oosFreq);
  const analystWorkload = resolved(workloadApi, EMPTY.analystWorkload);

  const inflowDs0 = sampleInflow.datasets?.[0]?.data ?? [];
  const inflowDs1 = sampleInflow.datasets?.[1]?.data ?? [];
  const tatData   = Array.isArray(tat.data) ? tat.data : [];
  const oosArr    = Array.isArray(oosFrequency.oos) ? oosFrequency.oos : [];
  const ootArr    = Array.isArray(oosFrequency.oot) ? oosFrequency.oot : [];

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Samples Registered"  value={inflowDs0.reduce((a, b) => a + b, 0)} sub="Last 30 days"        trend={8}  color={NAV_BG} />
        <KpiCard label="Samples Completed"   value={inflowDs1.reduce((a, b) => a + b, 0)} sub="Last 30 days"        trend={5}  color={TEAL} />
        <KpiCard label="Pending Tests"       value={0}                                     sub="Awaiting assignment" trend={-3} color="#FFB74D" />
        <KpiCard label="Avg TAT"             value={`${tatData[tatData.length - 1] ?? 0}h`} sub={`Target ${tat.spec ?? 5}h`} trend={-6} color="#0277BD" />
        <KpiCard label="OOS / OOT Count"     value={oosArr.reduce((a, b) => a + b, 0) + ootArr.reduce((a, b) => a + b, 0)} sub="Current period" trend={12} color="#FF5252" />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Sample Inflow Trend" subtitle="Registered vs completed samples — 30 days" height={GRAPH_H}>
            <MultiAreaChart labels={sampleInflow.labels ?? []} datasets={sampleInflow.datasets ?? []} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Pass / Fail / OOS Distribution" subtitle="By product" height={GRAPH_H}>
            <StackedBarChart labels={passFail.labels ?? []} datasets={[{ name: 'Pass', data: passFail.pass ?? [] }, { name: 'Fail', data: passFail.fail ?? [] }, { name: 'OOS', data: passFail.oos ?? [] }]} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="OOS / OOT Frequency" subtitle="By product" height={GRAPH_H}>
            <StackedBarChart labels={oosFrequency.labels ?? []} datasets={[{ name: 'OOS', data: oosArr }, { name: 'OOT', data: ootArr }]} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Analyst Workload" subtitle="Samples per analyst" height={GRAPH_H}>
            <SimpleBarChart labels={analystWorkload.labels ?? []} data={analystWorkload.samples ?? []} horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function WorksheetsPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: wsTrendApi }  = useQuery({ queryKey: ['an-ws-trend',         branchId, params], queryFn: () => analyticsChartsApi.worksheetStatusTrend(branchId, params),  retry: false });
  const { data: wsTimeApi }   = useQuery({ queryKey: ['an-ws-time',          branchId, params], queryFn: () => analyticsChartsApi.worksheetExecutionTime(branchId, params), retry: false });
  const { data: wsRejApi }    = useQuery({ queryKey: ['an-ws-rej',           branchId, params], queryFn: () => analyticsChartsApi.worksheetRejectionRate(branchId, params), retry: false });
  const { data: workloadApi } = useQuery({ queryKey: ['an-analyst-workload', branchId, params], queryFn: () => analyticsChartsApi.analystWorkload(branchId, params),        retry: false });

  const worksheetStatusTrend    = resolved(wsTrendApi,  EMPTY.worksheetStatus);
  const worksheetExecutionTime  = resolved(wsTimeApi,   EMPTY.bar);
  const worksheetRejectionRate  = resolved(wsRejApi,    EMPTY.worksheetRejRate);
  const analystWorkload         = resolved(workloadApi, EMPTY.analystWorkload);

  const wsDraft     = worksheetStatusTrend.draft     ?? [];
  const wsSubmitted = worksheetStatusTrend.submitted ?? [];
  const wsApproved  = worksheetStatusTrend.approved  ?? [];
  const wsRejected  = worksheetStatusTrend.rejected  ?? [];

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="In Draft"           value={wsDraft[wsDraft.length - 1] ?? 0}                                  color="#9E9E9E" />
        <KpiCard label="Submitted"          value={wsSubmitted.reduce((a, b) => a + b, 0)} sub="Last 14 days"         color="#0277BD" />
        <KpiCard label="Approved"           value={wsApproved.reduce((a, b) => a + b, 0)}  trend={4}                  color={TEAL} />
        <KpiCard label="Rejected"           value={wsRejected.reduce((a, b) => a + b, 0)}  trend={-2}                 color="#FF5252" />
        <KpiCard label="Avg Execution Time" value="—"                                       sub="Per worksheet"        color="#FFB74D" />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Worksheet Status Trend" subtitle="Draft / Submitted / Approved / Rejected — 14 days" height={GRAPH_H}>
            <StackedBarChart labels={worksheetStatusTrend.labels ?? []} datasets={[{ name: 'Approved', data: wsApproved }, { name: 'Submitted', data: wsSubmitted }, { name: 'Draft', data: wsDraft }, { name: 'Rejected', data: wsRejected }]} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Reviewer Rejection Rate" subtitle="% rejections per reviewer (>5% threshold)" height={GRAPH_H}>
            <SimpleBarChart labels={worksheetRejectionRate.labels ?? []} data={worksheetRejectionRate.rate ?? []} unit="%" refLine={5} horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Execution Time Distribution" subtitle="Worksheet duration buckets" height={GRAPH_H}>
            <SimpleBarChart labels={worksheetExecutionTime.labels ?? []} data={worksheetExecutionTime.data ?? []} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Worksheet Load per Analyst" subtitle="Tests executed per analyst" height={GRAPH_H}>
            <SimpleBarChart labels={analystWorkload.labels ?? []} data={analystWorkload.tests ?? []} horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function InstrumentsPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: utilApi }     = useQuery({ queryKey: ['an-inst-util',        branchId, params], queryFn: () => analyticsChartsApi.instrumentUtilization(branchId, params),     retry: false });
  const { data: uptimeApi }   = useQuery({ queryKey: ['an-inst-uptime',      branchId, params], queryFn: () => analyticsChartsApi.instrumentUptime(branchId, params),           retry: false });
  const { data: calApi }      = useQuery({ queryKey: ['an-inst-cal',         branchId, params], queryFn: () => analyticsChartsApi.instrumentCalibrationStatus(branchId, params), retry: false });
  const { data: workloadApi } = useQuery({ queryKey: ['an-analyst-workload', branchId, params], queryFn: () => analyticsChartsApi.analystWorkload(branchId, params),             retry: false });

  const instrumentUtilization = resolved(utilApi,     EMPTY.multiDataset);
  const instrumentUptime      = resolved(uptimeApi,   EMPTY.uptime);
  const calibrationStatus     = resolved(calApi,      EMPTY.calibration);
  const analystWorkload       = resolved(workloadApi, EMPTY.analystWorkload);

  const overdueCount = calibrationStatus.overdue?.filter(Boolean).length ?? 0;

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Active Instruments"    value={instrumentUptime.labels?.length ?? 0}                                                                                                   color={NAV_BG} />
        <KpiCard label="Avg Uptime"            value={instrumentUptime.uptime?.length ? `${Math.round(instrumentUptime.uptime.reduce((a, b) => a + b, 0) / instrumentUptime.uptime.length)}%` : '—'} trend={2} color={TEAL} />
        <KpiCard label="Calibrations Due"      value={calibrationStatus.due?.filter(Boolean).length ?? 0}                                                                                     color="#FFB74D" />
        <KpiCard label="Overdue Calibrations"  value={overdueCount}                                                                                                                           color={overdueCount > 0 ? '#FF5252' : TEAL} />
        <KpiCard label="Avg Utilization"       value="—"                                                                                       sub="Hours used / available"                  trend={7} />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Instrument Utilization Trend" subtitle="Daily usage hours — top instruments" height={GRAPH_H}>
            <MultiLineChart labels={instrumentUtilization.labels ?? []} datasets={instrumentUtilization.datasets ?? []} unit="h" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Uptime vs Downtime vs Maintenance" subtitle="% split per instrument" height={GRAPH_H}>
            <StackedBarChart
              labels={instrumentUptime.labels ?? []}
              datasets={[
                { name: 'Uptime %',      data: instrumentUptime.uptime      ?? [] },
                { name: 'Downtime %',    data: instrumentUptime.downtime    ?? [] },
                { name: 'Maintenance %', data: instrumentUptime.maintenance ?? [] },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Calibration Due Heatmap" subtitle="Status per instrument (OK / Due / Overdue)" height={GRAPH_H}>
            <HeatmapChart
              rows={calibrationStatus.labels ?? []}
              cols={['OK', 'Due', 'Overdue']}
              data={(calibrationStatus.labels ?? []).map((_: string, i: number) => [
                calibrationStatus.ok?.[i] ?? 0,
                calibrationStatus.due?.[i] ?? 0,
                calibrationStatus.overdue?.[i] ?? 0,
              ])}
              colorHigh="#FF5252"
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Usage per Analyst" subtitle="Estimated instrument hours" height={GRAPH_H}>
            <SimpleBarChart labels={analystWorkload.labels ?? []} data={(analystWorkload.labels ?? []).map(() => 0)} unit="h" horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function InventoryPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: consumeApi }  = useQuery({ queryKey: ['an-inv-consume',  branchId, params], queryFn: () => analyticsChartsApi.chemicalConsumption(branchId, params),    retry: false });
  const { data: expiryApi }   = useQuery({ queryKey: ['an-inv-expiry',   branchId, params], queryFn: () => analyticsChartsApi.chemicalExpiry(branchId, params),          retry: false });
  const { data: issuanceApi } = useQuery({ queryKey: ['an-inv-issuance', branchId, params], queryFn: () => analyticsChartsApi.issuanceVsDestruction(branchId, params),   retry: false });
  const { data: costApi }     = useQuery({ queryKey: ['an-inv-cost',     branchId, params], queryFn: () => analyticsChartsApi.costPerProduct(branchId, params),           retry: false });

  const chemicalConsumption   = resolved(consumeApi,  EMPTY.multiDataset);
  const chemicalExpiry        = resolved(expiryApi,   EMPTY.expiry);
  const issuanceVsDestruction = resolved(issuanceApi, EMPTY.issuance);
  const costPerProduct        = resolved(costApi,     EMPTY.costPerProduct);

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Chemicals in Stock"  value={0}    color={NAV_BG} />
        <KpiCard label="Expiring < 30 Days"  value={0}    trend={2}    color="#FF5252" />
        <KpiCard label="Issuance Today"      value={0}    sub="Units issued"   color="#0277BD" />
        <KpiCard label="Destruction Events"  value={0}    sub="This week"      color="#FFB74D" />
        <KpiCard label="Inventory Value"     value="—"    color={TEAL} />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Chemical Consumption Trend" subtitle="Weekly quantity used — top chemicals" height={GRAPH_H}>
            <MultiAreaChart labels={chemicalConsumption.labels ?? []} datasets={chemicalConsumption.datasets ?? []} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Expiry Risk Heatmap" subtitle="Chemicals × months to expiry" height={GRAPH_H}>
            <HeatmapChart rows={chemicalExpiry.chemicals ?? []} cols={chemicalExpiry.months ?? []} data={chemicalExpiry.risk ?? []} colorHigh="#FF5252" />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Issuance vs Destruction" subtitle="Weekly comparison" height={GRAPH_H}>
            <StackedBarChart
              labels={issuanceVsDestruction.labels ?? []}
              datasets={[
                { name: 'Issued',    data: issuanceVsDestruction.issued    ?? [] },
                { name: 'Returned',  data: issuanceVsDestruction.returned  ?? [] },
                { name: 'Destroyed', data: issuanceVsDestruction.destroyed ?? [] },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Cost per Product" subtitle="Chemical + instrument cost allocation ($)" height={GRAPH_H}>
            <StackedBarChart
              labels={costPerProduct.labels ?? []}
              datasets={[
                { name: 'Chemical Cost',    data: costPerProduct.chemical   ?? [] },
                { name: 'Instrument Cost',  data: costPerProduct.instrument ?? [] },
              ]}
              unit="$"
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function QAPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: devTrendApi } = useQuery({ queryKey: ['an-qa-dev-trend', branchId, params], queryFn: () => analyticsChartsApi.deviationTrend(branchId, params),        retry: false });
  const { data: devSevApi }   = useQuery({ queryKey: ['an-qa-dev-sev',   branchId, params], queryFn: () => analyticsChartsApi.deviationSeverity(branchId, params),     retry: false });
  const { data: capaApi }     = useQuery({ queryKey: ['an-qa-capa',      branchId, params], queryFn: () => analyticsChartsApi.capaClosureTime(branchId, params),        retry: false });
  const { data: rootApi }     = useQuery({ queryKey: ['an-qa-root',      branchId, params], queryFn: () => analyticsChartsApi.rootCauseDistribution(branchId, params),  retry: false });

  const deviationTrend    = resolved(devTrendApi, EMPTY.deviationTrend);
  const deviationSeverity = resolved(devSevApi,   EMPTY.deviationSeverity);
  const capaClosureTime   = resolved(capaApi,     EMPTY.capaClosureTime);
  const rootCauses        = resolved(rootApi,     EMPTY.rootCauses);

  const devSeverityArr = Array.isArray(deviationSeverity) ? deviationSeverity : EMPTY.deviationSeverity;
  const capaAvgDays    = Array.isArray(capaClosureTime.avgDays) ? capaClosureTime.avgDays : [];
  const devMinor       = Array.isArray(deviationTrend.minor)    ? deviationTrend.minor    : [];
  const devMajor       = Array.isArray(deviationTrend.major)    ? deviationTrend.major    : [];
  const devCritical    = Array.isArray(deviationTrend.critical) ? deviationTrend.critical : [];

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Open Deviations"   value={0}                                                                trend={3}  color="#FF5252" />
        <KpiCard label="OOS Cases"         value={0}                                                                            color="#FFB74D" />
        <KpiCard label="CAPA Pending"      value={0}                                                                            color="#0277BD" />
        <KpiCard label="Avg Closure Time"  value={`${capaAvgDays[capaAvgDays.length - 1] ?? 0}d`} sub={`Target ${capaClosureTime.target ?? 21}d`} trend={-8} color={NAV_BG} />
        <KpiCard label="Critical Events"   value={devSeverityArr.find((s) => s.name === 'Critical')?.value ?? 0}               color="#FF5252" />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Deviation Trend" subtitle="Minor / Major / Critical — 12 weeks" height={GRAPH_H}>
            <StackedBarChart labels={deviationTrend.labels ?? []} datasets={[{ name: 'Minor', data: devMinor }, { name: 'Major', data: devMajor }, { name: 'Critical', data: devCritical }]} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Severity Distribution" subtitle="Deviation breakdown by severity" height={GRAPH_H}>
            <DonutChart data={devSeverityArr.length > 0 ? devSeverityArr : [{ name: 'No Data', value: 1 }]} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="CAPA Closure Time" subtitle={`Avg days to close — target ${capaClosureTime.target ?? 21}d`} height={GRAPH_H}>
            <SimpleBarChart labels={capaClosureTime.labels ?? []} data={capaAvgDays} refLine={capaClosureTime.target ?? 21} unit="d" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Root Cause Distribution" subtitle="Deviation root cause categories" height={GRAPH_H}>
            <SimpleBarChart labels={rootCauses.labels ?? []} data={rootCauses.counts ?? []} horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function StabilityPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: stTpApi }   = useQuery({ queryKey: ['an-stab-tp',  branchId, params], queryFn: () => analyticsChartsApi.sampleInflow(branchId, params),      retry: false });
  const { data: stDegApi }  = useQuery({ queryKey: ['an-stab-deg', branchId, params], queryFn: () => analyticsChartsApi.instrumentUtilization(branchId, params), retry: false });

  const st    = resolved(stTpApi,  EMPTY.stabilityTp);
  const stDeg = resolved(stDegApi, EMPTY.stabilityDeg);

  const completedPulls = st.completed?.filter(Boolean).length ?? 0;
  const totalPlanned   = st.planned?.reduce((a, b) => a + b, 0) ?? 0;

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Active Studies"    value={0}                                                                                                          color={NAV_BG} />
        <KpiCard label="Timepoints Due"    value={(st.planned?.[3] ?? 0) - (st.completed?.[3] ?? 0)} sub="T=9M pending"                                      color="#FFB74D" />
        <KpiCard label="Pulls Completed"   value={completedPulls}                                    sub="This period"   trend={10}                           color={TEAL} />
        <KpiCard label="OOT Events"        value={0}                                                                                                          color="#FF5252" />
        <KpiCard label="Studies On Track"  value={totalPlanned > 0 ? `${Math.round((completedPulls / totalPlanned) * 100)}%` : '—'}                           color="#4CAF50" />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Timepoint Completion" subtitle="Planned vs completed pulls per timepoint" height={GRAPH_H}>
            <StackedBarChart
              labels={st.labels ?? []}
              datasets={[
                { name: 'Completed', data: st.completed ?? [] },
                { name: 'Planned',   data: (st.planned ?? []).map((p, i) => p - (st.completed?.[i] ?? 0)) },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Assay Degradation Curve" subtitle={`% assay vs timepoint — spec ≥${EMPTY.stabilityDeg.spec}%`} height={GRAPH_H}>
            <MultiLineChart labels={stDeg.labels ?? []} datasets={stDeg.datasets ?? []} unit="%" refLine={EMPTY.stabilityDeg.spec} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Impurity Growth Curve" subtitle={`% impurity vs timepoint — limit ${EMPTY.stabilityImp.limit}%`} height={GRAPH_H}>
            <MultiLineChart labels={[]} datasets={[]} unit="%" refLine={EMPTY.stabilityImp.limit} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Pull Schedule Calendar" subtitle="Planned pulls by study × month" height={GRAPH_H}>
            <HeatmapChart rows={[]} cols={[]} data={[]} colorHigh={TEAL} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function EnvironmentalPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: tempApi } = useQuery({ queryKey: ['an-env-temp', branchId, params], queryFn: () => analyticsChartsApi.tempTrend(branchId, params),      retry: false });
  const { data: humApi }  = useQuery({ queryKey: ['an-env-hum',  branchId, params], queryFn: () => analyticsChartsApi.humidityTrend(branchId, params),  retry: false });
  const { data: cfuApi }  = useQuery({ queryKey: ['an-env-cfu',  branchId, params], queryFn: () => analyticsChartsApi.cfuTrend(branchId, params),        retry: false });

  const tempTrend     = resolved(tempApi, EMPTY.tempTrend);
  const humidityTrend = resolved(humApi,  EMPTY.multiDataset);
  const cfuTrend      = resolved(cfuApi,  EMPTY.cfuTrend);

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Active Chambers"   value={0}     color={NAV_BG} />
        <KpiCard label="Total Excursions"  value={0}     sub="Last 30 days" trend={-15} color="#FF5252" />
        <KpiCard label="Open Excursions"   value={0}                                    color="#FFB74D" />
        <KpiCard label="Avg CFU"           value="—"     sub="CFU/m³"                   color="#0277BD" />
        <KpiCard label="Alert Rate"        value="—"     sub="vs 5% threshold" trend={-8} color={TEAL} />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Temperature Trend" subtitle="Per chamber (°C) — last 14 days" height={GRAPH_H}>
            <MultiLineChart labels={tempTrend.labels ?? []} datasets={tempTrend.datasets ?? []} unit="°C" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Humidity Trend" subtitle="Per zone (% RH) — last 14 days" height={GRAPH_H}>
            <MultiLineChart labels={humidityTrend.labels ?? []} datasets={humidityTrend.datasets ?? []} unit="%" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Excursion Heatmap" subtitle="Zone × week — intensity = event count" height={GRAPH_H}>
            <HeatmapChart rows={[]} cols={[]} data={[]} colorHigh="#FF5252" />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="CFU Trend" subtitle={`Microbial count — limit ${cfuTrend.limit ?? 100} CFU/m³`} height={GRAPH_H}>
            <MultiLineChart labels={cfuTrend.labels ?? []} datasets={cfuTrend.datasets ?? []} refLine={cfuTrend.limit} height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function UsersPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: utilApi }     = useQuery({ queryKey: ['an-user-util',        branchId, params], queryFn: () => analyticsChartsApi.userUtilization(branchId, params),   retry: false });
  const { data: loadApi }     = useQuery({ queryKey: ['an-user-load',        branchId, params], queryFn: () => analyticsChartsApi.analystLoadByModule(branchId, params), retry: false });
  const { data: reviewApi }   = useQuery({ queryKey: ['an-reviewer-act',     branchId, params], queryFn: () => analyticsChartsApi.reviewerActivity(branchId, params),   retry: false });
  const { data: workloadApi } = useQuery({ queryKey: ['an-analyst-workload', branchId, params], queryFn: () => analyticsChartsApi.analystWorkload(branchId, params),    retry: false });

  const userUtilization     = resolved(utilApi,     EMPTY.userUtilization);
  const analystLoadByModule = resolved(loadApi,     EMPTY.analystLoad);
  const reviewerActivity    = resolved(reviewApi,   EMPTY.reviewerActivity);
  const analystWorkload     = resolved(workloadApi, EMPTY.analystWorkload);

  const dataArr  = Array.isArray(userUtilization.data) ? userUtilization.data : [];
  const avgUtil  = dataArr.length ? Math.round(dataArr.reduce((a, b) => a + b, 0) / dataArr.length) : 0;
  const under    = dataArr.filter((v) => v < userUtilization.target).length;
  const topIdx   = dataArr.length ? dataArr.indexOf(Math.max(...dataArr)) : -1;

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="Total Active Users"  value={userUtilization.labels?.length ?? 0}                                                                                color={NAV_BG} />
        <KpiCard label="Avg Utilization"     value={avgUtil > 0 ? `${avgUtil}%` : '—'}  sub={`Target ${userUtilization.target}%`}                                       color={avgUtil >= userUtilization.target ? TEAL : '#FFB74D'} />
        <KpiCard label="Top Performer"       value={topIdx >= 0 ? (userUtilization.labels?.[topIdx] ?? '—') : '—'} sub={topIdx >= 0 ? `${dataArr[topIdx]}% utilization` : ''} />
        <KpiCard label="Under-Utilized"      value={under}                              sub={`Below ${userUtilization.target}% threshold`}                              color={under > 0 ? '#FFB74D' : TEAL} />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 5 }}>
          <ChartCard title="Utilization Overview" subtitle={`% utilization — target ${userUtilization.target}%`} height={GRAPH_H}>
            <UtilizationChart labels={userUtilization.labels ?? []} data={dataArr} target={userUtilization.target} height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <ChartCard title="Analyst Load by Module" subtitle="Samples / Worksheets / Instruments / QA" height={GRAPH_H}>
            <StackedBarChart
              labels={analystLoadByModule.labels ?? []}
              datasets={[
                { name: 'Samples',     data: analystLoadByModule.samples     ?? [] },
                { name: 'Worksheets',  data: analystLoadByModule.worksheets  ?? [] },
                { name: 'Instruments', data: analystLoadByModule.instruments ?? [] },
                { name: 'QA',          data: analystLoadByModule.qa          ?? [] },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Reviewer Activity" subtitle="Reviews / approvals / rejections per day" height={GRAPH_H}>
            <MultiAreaChart
              labels={reviewerActivity.labels ?? []}
              datasets={[
                { name: 'Reviews',    data: reviewerActivity.reviews    ?? [] },
                { name: 'Approvals',  data: reviewerActivity.approvals  ?? [] },
                { name: 'Rejections', data: reviewerActivity.rejections ?? [] },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Chemical Consumption per Analyst" subtitle="Estimated reagent usage allocation (mL)" height={GRAPH_H}>
            <SimpleBarChart labels={analystWorkload.labels ?? []} data={(analystWorkload.labels ?? []).map(() => 0)} unit=" mL" horizontal height={GRAPH_H} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

function AIPanel() {
  const { branchId, params } = useAnalyticsParams();
  const { data: oosRiskApi }  = useQuery({ queryKey: ['an-ai-oos-risk', branchId, params], queryFn: () => analyticsChartsApi.oosRiskTrend(branchId, params),              retry: false });
  const { data: forecastApi } = useQuery({ queryKey: ['an-ai-forecast', branchId, params], queryFn: () => analyticsChartsApi.consumptionForecast(branchId, params),        retry: false });
  const { data: failApi }     = useQuery({ queryKey: ['an-ai-failure',  branchId, params], queryFn: () => analyticsChartsApi.instrumentFailurePrediction(branchId, params), retry: false });
  const { data: workloadApi } = useQuery({ queryKey: ['an-analyst-workload', branchId, params], queryFn: () => analyticsChartsApi.analystWorkload(branchId, params),       retry: false });

  const oosRiskTrend                = resolved(oosRiskApi,  EMPTY.oosRisk);
  const consumptionForecast         = resolved(forecastApi, EMPTY.forecast);
  const instrumentFailurePrediction = resolved(failApi,     EMPTY.instrFailure);
  const analystWorkload             = resolved(workloadApi, EMPTY.analystWorkload);

  const highRiskInstr = (instrumentFailurePrediction.risk ?? []).filter((v) => v >= instrumentFailurePrediction.threshold).length;
  const highRiskProd  = (oosRiskTrend.risk ?? []).filter((v) => v >= oosRiskTrend.threshold).length;

  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <KpiCard label="High OOS-Risk Products"  value={highRiskProd}  color="#FF5252" />
        <KpiCard label="Instrument Failure Risk" value={highRiskInstr} sub="Above threshold"    color="#FFB74D" />
        <KpiCard label="Model Confidence"        value="—"             sub="Forecast accuracy"  color={TEAL} />
        <KpiCard label="Reorder Alerts"          value={0}             sub="Low inventory predicted" color="#0277BD" />
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="OOS Risk Score by Product" subtitle={`Risk % — threshold ${oosRiskTrend.threshold}%`} height={GRAPH_H}>
            <SimpleBarChart labels={oosRiskTrend.labels ?? []} data={oosRiskTrend.risk ?? []} refLine={oosRiskTrend.threshold} unit="%" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Consumption Forecast" subtitle="Actual vs AI forecast (mL/week)" height={GRAPH_H}>
            <MultiAreaChart
              labels={consumptionForecast.labels ?? []}
              datasets={[
                { name: 'Actual',   data: (consumptionForecast.actual   ?? []) as number[] },
                { name: 'Forecast', data: (consumptionForecast.forecast ?? []) as number[] },
              ]}
              height={GRAPH_H}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Instrument Failure Prediction" subtitle={`Risk score % — threshold ${instrumentFailurePrediction.threshold}%`} height={GRAPH_H}>
            <SimpleBarChart labels={instrumentFailurePrediction.labels ?? []} data={instrumentFailurePrediction.risk ?? []} refLine={instrumentFailurePrediction.threshold} unit="%" height={GRAPH_H} />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Workload Forecast — Next 2 Weeks" subtitle="Predicted samples per analyst" height={GRAPH_H}>
            <SimpleBarChart labels={analystWorkload.labels ?? []} data={(analystWorkload.samples ?? []).map((v) => Math.round(v * 1.12))} horizontal height={GRAPH_H} color={NAV_BG} />
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
}

// ─── PANEL MAP ────────────────────────────────────────────────────────────────
type PanelFC = React.ComponentType;
const PANELS: Record<AnalyticsModule, PanelFC> = {
  samples:       SamplesPanel,
  worksheets:    WorksheetsPanel,
  instruments:   InstrumentsPanel,
  inventory:     InventoryPanel,
  qa:            QAPanel,
  stability:     StabilityPanel,
  environmental: EnvironmentalPanel,
  users:         UsersPanel,
  ai:            AIPanel,
};

// ─── MASTER DASHBOARD ────────────────────────────────────────────────────────
export default function AnalyticsDashboardPage() {
  const { currentBranchId } = useUIStore();
  const [module, setModule]       = useState<AnalyticsModule>('samples');
  const [subTab, setSubTab]       = useState('Dashboard');
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [product, setProduct]     = useState('');
  const [instrument, setInstrument] = useState('');
  const [analyst, setAnalyst]     = useState('');
  const [branch, setBranch]       = useState('nj');

  const ActivePanel = PANELS[module];
  const activeMod   = MODULES.find((m) => m.id === module)!;

  const handleModuleChange = (m: AnalyticsModule) => {
    const mod = MODULES.find((x) => x.id === m);
    if (m === 'ai' && mod?.listPath) {
      window.location.href = mod.listPath;
      return;
    }
    setModule(m);
    setSubTab('Dashboard');
  };

  const ctxValue = { branchId: currentBranchId, params: { timeRange, product, instrument, analyst } };

  return (
    <AnalyticsCtx.Provider value={ctxValue}>
      <Box sx={{ mx: -3, mt: -3 }}>
        <TopModuleNav active={module} onChange={handleModuleChange} />
        <SubNavBar module={activeMod} subTab={subTab} onSubTab={setSubTab} />
        <FilterBar
          timeRange={timeRange} onTimeRange={setTimeRange}
          product={product}     onProduct={setProduct}
          instrument={instrument} onInstrument={setInstrument}
          analyst={analyst}     onAnalyst={setAnalyst}
          branch={branch}       onBranch={setBranch}
        />
        <Box sx={{ p: 3 }}>
          {subTab === 'Dashboard' ? (
            <>
              <ActivePanel />
              <UserUtilizationPanel />
            </>
          ) : (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <TrendingUp sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
              <Typography variant="h6" sx={{ color: 'text.secondary' }}>{subTab} for {activeMod.label}</Typography>
              <Typography variant="body2" sx={{ mt: 1, color: 'text.disabled' }}>
                Navigate to the module page using the sidebar, or select <strong>Dashboard</strong> to view analytics.
              </Typography>
            </Box>
          )}
          <DashboardFooter />
        </Box>
      </Box>
    </AnalyticsCtx.Provider>
  );
}
