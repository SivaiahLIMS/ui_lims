import React, { useState, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip, Stack, Button,
  CircularProgress, Alert, Tab, Tabs, alpha, useTheme,
  Table, TableBody, TableCell, TableHead, TableRow,
  Divider, Avatar, IconButton, Tooltip, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Menu, MenuItem,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import Autocomplete from '@mui/material/Autocomplete';
import {
  ArrowBack, MedicalServices, CheckCircle, Block, Archive,
  Replay, Assignment, VerifiedUser, TrendingUp, Article,
  Science, History, Edit, Add, Upload, AutoAwesome,
  OpenInNew, ContentCopy, MoreVert, Close, Send,
  Visibility, Download, CompareArrows,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi, worksheetsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const STATUS_CFG: Record<string, { label: string; color: 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary' }> = {
  DRAFT:        { label: 'Draft',        color: 'default'  },
  ACTIVE:       { label: 'Active',       color: 'success'  },
  RETIRED:      { label: 'Retired',      color: 'error'    },
  ARCHIVED:     { label: 'Archived',     color: 'info'     },
  APPROVED:     { label: 'Approved',     color: 'success'  },
  UNDER_REVIEW: { label: 'Under Review', color: 'warning'  },
  PUBLISHED:    { label: 'Published',    color: 'info'     },
};

const MARKETS = ['US', 'EU', 'India', 'Canada', 'Australia', 'Japan', 'China', 'Global', 'ROW'];
const TEST_TYPES = ['Identity', 'Assay', 'Purity', 'Dissolution', 'Disintegration', 'Sterility', 'Endotoxin', 'Microbiology', 'Physical', 'Chemical', 'Other'];

function StatCard({ label, value, color, icon }: { label: string; value: string | number; color: string; icon: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Card sx={{ p: 2, border: '1px solid', borderColor: 'divider', flex: 1, minWidth: 0 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: alpha(color, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
          {icon}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" fontWeight={700}>{value}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>{label}</Typography>
        </Box>
      </Stack>
    </Card>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({ product, s }: { product: any; s: any }) {
  const theme = useTheme();
  const navigate = useNavigate();

  const markets = product.market ?? product.markets ?? '—';
  const rows = [
    { label: 'Product Code',   value: product.code ?? product.productCode ?? '—' },
    { label: 'Status',         value: <Chip label={STATUS_CFG[product.status]?.label ?? product.status ?? 'Draft'} size="small" color={STATUS_CFG[product.status]?.color ?? 'default'} /> },
    { label: 'Category',       value: product.category ?? '—' },
    { label: 'Product Type',   value: product.productType ?? product.type ?? '—' },
    { label: 'Dosage Form',    value: product.dosageForm ?? '—' },
    { label: 'Strength',       value: product.strength ?? '—' },
    { label: 'Markets',        value: markets },
    { label: 'Description',    value: product.description ?? '—' },
    { label: 'Registered On',  value: product.createdAt?.split('T')[0] ?? '—' },
  ];

  const specLabel = product.currentSpecVersion ?? product.specVersion ?? s.currentSpec ?? 'None';

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <StatCard label="Current Specification" value={specLabel} color={theme.palette.primary.main} icon={<Article sx={{ fontSize: 20 }} />} />
        <StatCard label="Active Worksheets"     value={s.activeWorksheets ?? 0}  color={theme.palette.success.main}  icon={<Assignment sx={{ fontSize: 20 }} />} />
        <StatCard label="COAs Issued"           value={s.coaCount ?? 0}          color={theme.palette.info.main}     icon={<VerifiedUser sx={{ fontSize: 20 }} />} />
        <StatCard label="Stability Studies"     value={s.stabilityCount ?? 0}    color={theme.palette.warning.main}  icon={<TrendingUp sx={{ fontSize: 20 }} />} />
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3}>
        <Card sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Product Information</Typography>
            <Divider sx={{ mb: 1.5 }} />
            <Stack spacing={0}>
              {rows.map((r) => (
                <Stack key={r.label} direction="row" sx={{ py: 0.875, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                  <Typography variant="body2" color="text.secondary" sx={{ width: 160, flexShrink: 0 }}>{r.label}</Typography>
                  {typeof r.value === 'string'
                    ? <Typography variant="body2" fontWeight={500}>{r.value}</Typography>
                    : r.value}
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>

        <Card sx={{ width: { xs: '100%', md: 300 }, flexShrink: 0 }}>
          <CardContent>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Recent Activity</Typography>
            <Divider sx={{ mb: 1.5 }} />
            {(s.recentActivity?.length
              ? s.recentActivity
              : [{ text: 'No recent activity yet', time: '' }]
            ).map((a: any, i: number) => (
              <Stack key={i} direction="row" spacing={1.5} alignItems="flex-start" sx={{ py: 0.875, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.75, flexShrink: 0 }} />
                <Box>
                  <Typography variant="body2" color="text.secondary">{a.text ?? a.description ?? a}</Typography>
                  {a.time && <Typography variant="caption" color="text.disabled">{a.time}</Typography>}
                </Box>
              </Stack>
            ))}
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
}

// ─── Upload Specification Dialog ──────────────────────────────────────────────
function UploadSpecDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [form, setForm] = useState({ specNo: '', version: '', markets: [] as string[], effectiveDate: '', remarks: '' });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('specNo', form.specNo);
      fd.append('version', form.version);
      fd.append('market', form.markets.join(', '));
      if (form.effectiveDate) fd.append('effectiveDate', form.effectiveDate);
      if (form.remarks)       fd.append('remarks', form.remarks);
      if (file)               fd.append('file', file);
      return productsApi.uploadSpecificationDocx(productId, fd, branchId);
    },
    onSuccess: () => {
      onSuccess();
      onClose();
      setForm({ specNo: '', version: '', markets: [], effectiveDate: '', remarks: '' });
      setFile(null);
    },
  });

  const canSubmit = form.specNo.trim() && form.version.trim() && form.markets.length > 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Article sx={{ color: 'primary.main' }} />
          <Typography fontWeight={700}>Upload Specification</Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}><Close /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={2.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Specification No. *" fullWidth size="small"
              value={form.specNo} onChange={(e) => setForm((p) => ({ ...p, specNo: e.target.value }))}
              placeholder="e.g., SPEC-BUD-001" />
            <TextField label="Version *" fullWidth size="small"
              value={form.version} onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
              placeholder="e.g., v1.0" />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Autocomplete
              multiple
              size="small"
              fullWidth
              options={MARKETS}
              value={form.markets}
              onChange={(_, value) => setForm((p) => ({ ...p, markets: value }))}
              disableCloseOnSelect
              ListboxProps={{ style: { maxHeight: 220 } }}
              renderInput={(params) => <TextField {...params} label="Markets *" />}
            />
            <TextField label="Effective Date" fullWidth size="small" type="date"
              value={form.effectiveDate} onChange={(e) => setForm((p) => ({ ...p, effectiveDate: e.target.value }))}
              slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          {/* File picker */}
          <Box>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.doc" hidden
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Button variant="outlined" size="small" startIcon={<Upload />}
                onClick={() => fileRef.current?.click()}>
                {file ? 'Change File' : 'Choose File'}
              </Button>
              {file
                ? <Typography variant="body2" color="text.secondary">{file.name}</Typography>
                : <Typography variant="body2" color="text.disabled">PDF or DOCX</Typography>}
            </Stack>
          </Box>
          <TextField label="Remarks" fullWidth multiline minRows={2} size="small"
            value={form.remarks} onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained"
          disabled={!canSubmit || mutation.isPending}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : <Upload />}
          onClick={() => mutation.mutate()}>
          Upload
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Copy Specification Dialog ────────────────────────────────────────────────
function CopySpecDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [sourceProductId, setSourceProductId] = useState<number | null>(null);
  const [sourceSpecId, setSourceSpecId] = useState<number | null>(null);

  const { data: productsData } = useQuery({
    queryKey: ['products-list', branchId],
    queryFn: () => productsApi.list(branchId),
    enabled: open,
    retry: false,
  });
  const allProducts: any[] = (() => {
    const d = productsData as any;
    const p = d?.data ?? d;
    const raw = Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
    return raw.filter((p: any) => Number(p.id) !== productId);
  })();

  const { data: specsData } = useQuery({
    queryKey: ['product-specs', sourceProductId, branchId],
    queryFn: () => productsApi.listSpecifications(sourceProductId!, branchId),
    enabled: sourceProductId !== null,
    retry: false,
  });
  const sourceSpecs: any[] = (() => {
    const d = specsData as any;
    const p = d?.data ?? d;
    return Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
  })();

  const mutation = useMutation({
    mutationFn: () => productsApi.copySpecification(productId, { sourceProductId: sourceProductId!, sourceSpecId: sourceSpecId! }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setSourceProductId(null); setSourceSpecId(null); },
  });

  const handleClose = () => { onClose(); setSourceProductId(null); setSourceSpecId(null); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Copy Existing Specification
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Autocomplete
            options={allProducts}
            getOptionLabel={(o: any) => `${o.code ?? ''} – ${o.name ?? o.productName ?? ''}`}
            value={allProducts.find((p: any) => Number(p.id) === sourceProductId) ?? null}
            onChange={(_, v) => { setSourceProductId(v ? Number(v.id) : null); setSourceSpecId(null); }}
            renderInput={(params) => <TextField {...params} label="Source Product" size="small" />}
          />
          <Autocomplete
            options={sourceSpecs}
            getOptionLabel={(s: any) => `${s.specNo ?? s.specificationNo ?? `SPEC-${s.id}`} – v${s.version ?? '?'} (${s.status ?? ''})`}
            value={sourceSpecs.find((s: any) => Number(s.id) === sourceSpecId) ?? null}
            onChange={(_, v) => setSourceSpecId(v ? Number(v.id) : null)}
            disabled={!sourceProductId}
            renderInput={(params) => <TextField {...params} label="Source Specification" size="small" />}
          />
          {(mutation as any).isError && (
            <Alert severity="error">Failed to copy specification. Please try again.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <ContentCopy />}
          disabled={!sourceProductId || !sourceSpecId || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Copy Specification
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Generate Specification by AI Dialog ──────────────────────────────────────
function GenerateSpecAIDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [prompt, setPrompt] = useState('');

  const mutation = useMutation({
    mutationFn: () => productsApi.generateSpecificationByAI(productId, { prompt }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setPrompt(''); },
  });

  const handleClose = () => { onClose(); setPrompt(''); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Generate Specification by AI
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Describe what the AI should generate. Include product type, key parameters, regulatory standard, or acceptance criteria.
          </Typography>
          <TextField
            label="Prompt"
            multiline
            minRows={4}
            size="small"
            fullWidth
            placeholder="e.g. Generate a finished product specification for a 1% w/v Diclofenac Gel including assay, pH, viscosity and microbial limits per USP..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          {(mutation as any).isError && (
            <Alert severity="error">AI generation failed. Please try again.</Alert>
          )}
          {(mutation as any).isSuccess && (
            <Alert severity="success">Specification draft created successfully.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <AutoAwesome />}
          disabled={!prompt.trim() || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Generate
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Specifications Tab ───────────────────────────────────────────────────────
function SpecificationsTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ el: HTMLElement; spec: any } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['product-specs', productId, currentBranchId],
    queryFn: () => productsApi.listSpecifications(productId, currentBranchId),
    enabled: Number.isFinite(productId),
    retry: false,
  });

  const specs: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    const raw: any[] = Array.isArray(payload) ? payload
      : Array.isArray(payload?.content) ? payload.content
      : [];
    return raw.map((s: any) => ({
      ...s,
      id: Number(s.id ?? s.specId ?? s.specDocId ?? s.specificationId ?? s.specification_id),
    }));
  })();

  const counts = {
    approved: specs.filter((s) => s.status === 'APPROVED').length,
    draft:    specs.filter((s) => s.status === 'DRAFT').length,
    review:   specs.filter((s) => s.status === 'UNDER_REVIEW').length,
    retired:  specs.filter((s) => s.status === 'RETIRED').length,
  };

  const submitMutation = useMutation({
    mutationFn: (specId: number) => productsApi.submitSpecificationReview(productId, specId, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-specs', productId] }),
  });

  const retireMutation = useMutation({
    mutationFn: (specId: number) => productsApi.retireSpecification(productId, specId, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-specs', productId] }),
  });

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Specifications</Typography>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="contained" startIcon={<Upload />} onClick={() => setUploadOpen(true)}>Upload</Button>
          <Button size="small" variant="outlined" startIcon={<ContentCopy />} onClick={() => setCopyOpen(true)}>Copy Existing</Button>
          <Button size="small" variant="outlined" startIcon={<AutoAwesome />} onClick={() => setAiOpen(true)}>Generate by AI</Button>
        </Stack>
      </Stack>

      {/* Status counters */}
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}>
        {[
          { label: 'Approved',    count: counts.approved, color: theme.palette.success.main },
          { label: 'Draft',       count: counts.draft,    color: theme.palette.grey[600] },
          { label: 'Under Review',count: counts.review,   color: theme.palette.warning.main },
          { label: 'Retired',     count: counts.retired,  color: theme.palette.error.main },
        ].map((s) => (
          <Box key={s.label} sx={{ px: 1.5, py: 0.5, borderRadius: 1.5, bgcolor: alpha(s.color, 0.1), border: '1px solid', borderColor: alpha(s.color, 0.2) }}>
            <Typography variant="caption" fontWeight={700} sx={{ color: s.color }}>
              {s.label}: {s.count}
            </Typography>
          </Box>
        ))}
      </Stack>

      <Card>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={28} /></Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Specification No.', 'Version', 'Market', 'Effective Date', 'Status', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {specs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ textAlign: 'center', py: 5 }}>
                        <Article sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
                        <Typography variant="body2" color="text.secondary">No specifications uploaded yet</Typography>
                        <Button variant="outlined" size="small" sx={{ mt: 2 }} startIcon={<Upload />}
                          onClick={() => setUploadOpen(true)}>
                          Upload First Specification
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : specs.map((spec: any) => {
                  const cfg = STATUS_CFG[spec.status] ?? { label: spec.status, color: 'default' as const };
                  return (
                    <TableRow key={spec.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>
                          {spec.specNo ?? spec.specificationNo ?? `SPEC-${spec.id}`}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{spec.version ?? '—'}</Typography>
                      </TableCell>
                      <TableCell><Typography variant="body2">{spec.market ?? '—'}</Typography></TableCell>
                      <TableCell><Typography variant="body2" color="text.secondary">{spec.effectiveDate?.split('T')[0] ?? '—'}</Typography></TableCell>
                      <TableCell><Chip label={cfg.label} size="small" color={cfg.color} sx={{ height: 20, fontSize: 11 }} /></TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          <Tooltip title="Parser Preview">
                            <IconButton size="small" onClick={() => {
                              if (Number.isFinite(spec.id)) {
                                navigate(`/products/${productId}/specifications/${spec.id}/parser-preview`);
                              }
                            }}>
                              <Visibility sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                          <IconButton size="small" onClick={(e) => setMenuAnchor({ el: e.currentTarget, spec })}>
                            <MoreVert sx={{ fontSize: 16 }} />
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

      {/* Row actions menu */}
      <Menu
        anchorEl={menuAnchor?.el ?? null}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 190, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' } } }}
      >
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }}
          onClick={() => {
            const specIdValue = menuAnchor?.spec.id;
            if (Number.isFinite(specIdValue)) {
              navigate(`/products/${productId}/specifications/${specIdValue}/parser-preview`);
            }
            setMenuAnchor(null);
          }}>
          <Visibility sx={{ fontSize: 16 }} /> View / Parser Preview
        </MenuItem>
        {menuAnchor?.spec.status === 'DRAFT' && (
          <MenuItem sx={{ fontSize: 13, gap: 1.5, color: 'warning.main' }}
            onClick={() => { submitMutation.mutate(menuAnchor.spec.id); setMenuAnchor(null); }}>
            <Send sx={{ fontSize: 16 }} /> Submit for Review
          </MenuItem>
        )}
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }}
          onClick={() => { setMenuAnchor(null); }}>
          <CompareArrows sx={{ fontSize: 16 }} /> Compare Versions
        </MenuItem>
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }}
          onClick={() => { setMenuAnchor(null); }}>
          <Download sx={{ fontSize: 16 }} /> Download
        </MenuItem>
        {menuAnchor?.spec.status === 'APPROVED' && (
          <MenuItem sx={{ fontSize: 13, gap: 1.5, color: 'error.main' }}
            onClick={() => { retireMutation.mutate(menuAnchor.spec.id); setMenuAnchor(null); }}>
            <Block sx={{ fontSize: 16 }} /> Retire
          </MenuItem>
        )}
      </Menu>

      <UploadSpecDialog
        productId={productId}
        branchId={currentBranchId}
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-specs', productId] })}
      />

      <CopySpecDialog
        productId={productId}
        branchId={currentBranchId}
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-specs', productId] })}
      />

      <GenerateSpecAIDialog
        productId={productId}
        branchId={currentBranchId}
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-specs', productId] })}
      />
    </Box>
  );
}

// ─── Upload Method Dialog ─────────────────────────────────────────────────────
function UploadMethodDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [form, setForm] = useState({ methodCode: '', methodName: '', version: '', testType: '' });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('methodCode', form.methodCode);
      fd.append('methodName', form.methodName);
      fd.append('version', form.version);
      fd.append('testType', form.testType);
      if (file) fd.append('file', file);
      return productsApi.uploadMethod(productId, fd, branchId);
    },
    onSuccess: () => {
      onSuccess();
      onClose();
      setForm({ methodCode: '', methodName: '', version: '', testType: '' });
      setFile(null);
    },
  });

  const canSubmit = form.methodCode.trim() && form.methodName.trim() && form.version.trim();

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Science sx={{ color: 'primary.main' }} />
          <Typography fontWeight={700}>Upload Method</Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}><Close /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={2.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Method Code *" fullWidth size="small"
              value={form.methodCode}
              onChange={(e) => setForm((p) => ({ ...p, methodCode: e.target.value.toUpperCase() }))}
              placeholder="e.g., MTH-BUD-001" />
            <TextField label="Version *" fullWidth size="small"
              value={form.version} onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
              placeholder="e.g., v1.0" />
          </Stack>
          <TextField label="Method Name *" fullWidth size="small"
            value={form.methodName} onChange={(e) => setForm((p) => ({ ...p, methodName: e.target.value }))}
            placeholder="e.g., Assay of Budesonide by HPLC" />
          <FormControl size="small" fullWidth>
            <InputLabel>Test Type</InputLabel>
            <Select value={form.testType} label="Test Type"
              onChange={(e) => setForm((p) => ({ ...p, testType: e.target.value }))}>
              {TEST_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <Box>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.doc" hidden
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Button variant="outlined" size="small" startIcon={<Upload />}
                onClick={() => fileRef.current?.click()}>
                {file ? 'Change File' : 'Choose File'}
              </Button>
              {file
                ? <Typography variant="body2" color="text.secondary">{file.name}</Typography>
                : <Typography variant="body2" color="text.disabled">PDF or DOCX</Typography>}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained"
          disabled={!canSubmit || mutation.isPending}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : <Upload />}
          onClick={() => mutation.mutate()}>
          Upload
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Copy Method Dialog ───────────────────────────────────────────────────────
function CopyMethodDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [sourceProductId, setSourceProductId] = useState<number | null>(null);
  const [sourceMethodId, setSourceMethodId] = useState<number | null>(null);

  const { data: productsData } = useQuery({
    queryKey: ['products-list', branchId],
    queryFn: () => productsApi.list(branchId),
    enabled: open,
    retry: false,
  });
  const allProducts: any[] = (() => {
    const d = productsData as any;
    const p = d?.data ?? d;
    const raw = Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
    return raw.filter((p: any) => Number(p.id) !== productId);
  })();

  const { data: methodsData } = useQuery({
    queryKey: ['product-methods', sourceProductId, branchId],
    queryFn: () => productsApi.listMethods(sourceProductId!, branchId),
    enabled: sourceProductId !== null,
    retry: false,
  });
  const sourceMethods: any[] = (() => {
    const d = methodsData as any;
    const p = d?.data ?? d;
    return Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
  })();

  const mutation = useMutation({
    mutationFn: () => productsApi.copyMethod(productId, { sourceProductId: sourceProductId!, sourceMethodId: sourceMethodId! }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setSourceProductId(null); setSourceMethodId(null); },
  });

  const handleClose = () => { onClose(); setSourceProductId(null); setSourceMethodId(null); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Copy Existing Method
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Autocomplete
            options={allProducts}
            getOptionLabel={(o: any) => `${o.code ?? ''} – ${o.name ?? o.productName ?? ''}`}
            value={allProducts.find((p: any) => Number(p.id) === sourceProductId) ?? null}
            onChange={(_, v) => { setSourceProductId(v ? Number(v.id) : null); setSourceMethodId(null); }}
            renderInput={(params) => <TextField {...params} label="Source Product" size="small" />}
          />
          <Autocomplete
            options={sourceMethods}
            getOptionLabel={(m: any) => `${m.methodCode ?? m.code ?? `MTH-${m.id}`} – ${m.methodName ?? m.name ?? ''} (${m.version ?? '?'})`}
            value={sourceMethods.find((m: any) => Number(m.id) === sourceMethodId) ?? null}
            onChange={(_, v) => setSourceMethodId(v ? Number(v.id) : null)}
            disabled={!sourceProductId}
            renderInput={(params) => <TextField {...params} label="Source Method" size="small" />}
          />
          {(mutation as any).isError && (
            <Alert severity="error">Failed to copy method. Please try again.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <ContentCopy />}
          disabled={!sourceProductId || !sourceMethodId || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Copy Method
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Generate Method by AI Dialog ─────────────────────────────────────────────
function GenerateMethodAIDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [prompt, setPrompt] = useState('');

  const mutation = useMutation({
    mutationFn: () => productsApi.generateMethodByAI(productId, { prompt }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setPrompt(''); },
  });

  const handleClose = () => { onClose(); setPrompt(''); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Generate Analytical Method by AI
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Describe the analytical method. Include analyte, technique (HPLC, GC, titration, etc.), regulatory standard, and acceptance criteria.
          </Typography>
          <TextField
            label="Prompt"
            multiline
            minRows={4}
            size="small"
            fullWidth
            placeholder="e.g. Generate an HPLC assay method for Diclofenac 1% w/v gel, C18 column, UV detection at 254 nm, per USP..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          {(mutation as any).isError && (
            <Alert severity="error">AI generation failed. Please try again.</Alert>
          )}
          {(mutation as any).isSuccess && (
            <Alert severity="success">Method draft created successfully.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <AutoAwesome />}
          disabled={!prompt.trim() || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Generate
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Methods Tab ──────────────────────────────────────────────────────────────
function MethodsTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ el: HTMLElement; method: any } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['product-methods', productId, currentBranchId],
    queryFn: () => productsApi.listMethods(productId, currentBranchId),
    enabled: Number.isFinite(productId),
    retry: false,
  });

  const methods: any[] = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Analytical Methods</Typography>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="contained" startIcon={<Upload />} onClick={() => setUploadOpen(true)}>Upload Method</Button>
          <Button size="small" variant="outlined" startIcon={<ContentCopy />} onClick={() => setCopyOpen(true)}>Copy Method</Button>
          <Button size="small" variant="outlined" startIcon={<AutoAwesome />} onClick={() => setAiOpen(true)}>Generate by AI</Button>
        </Stack>
      </Stack>

      <Card>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={28} /></Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Method Code', 'Method Name', 'Version', 'Test Type', 'Status', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {methods.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ textAlign: 'center', py: 5 }}>
                        <Science sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
                        <Typography variant="body2" color="text.secondary">No methods attached yet</Typography>
                        <Button variant="outlined" size="small" sx={{ mt: 2 }} startIcon={<Upload />}
                          onClick={() => setUploadOpen(true)}>
                          Upload Method Document
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : methods.map((m: any) => {
                  const cfg = STATUS_CFG[m.status] ?? { label: m.status, color: 'default' as const };
                  return (
                    <TableRow key={m.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>
                          {m.methodCode ?? m.code ?? `MTH-${m.id}`}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220 }}>
                        <Typography variant="body2" fontWeight={500} noWrap>{m.methodName ?? m.name ?? '—'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{m.version ?? '—'}</Typography>
                      </TableCell>
                      <TableCell>
                        {m.testType ? (
                          <Chip label={m.testType} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                        ) : (
                          <Typography variant="body2" color="text.disabled">—</Typography>
                        )}
                      </TableCell>
                      <TableCell><Chip label={cfg.label} size="small" color={cfg.color} sx={{ height: 20, fontSize: 11 }} /></TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          <Tooltip title="View">
                            <IconButton size="small"><Visibility sx={{ fontSize: 16 }} /></IconButton>
                          </Tooltip>
                          <IconButton size="small" onClick={(e) => setMenuAnchor({ el: e.currentTarget, method: m })}>
                            <MoreVert sx={{ fontSize: 16 }} />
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

      <Menu
        anchorEl={menuAnchor?.el ?? null}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 210, boxShadow: '0 4px 20px rgba(0,0,0,0.12)' } } }}
      >
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }} onClick={() => setMenuAnchor(null)}>
          <Visibility sx={{ fontSize: 16 }} /> View Method
        </MenuItem>
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }} onClick={() => setMenuAnchor(null)}>
          <CompareArrows sx={{ fontSize: 16 }} /> Compare Versions
        </MenuItem>
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }} onClick={() => setMenuAnchor(null)}>
          <Download sx={{ fontSize: 16 }} /> Download
        </MenuItem>
        <Divider />
        <MenuItem sx={{ fontSize: 13, gap: 1.5 }}
          onClick={() => {
            navigate(`/worksheets/templates?methodId=${menuAnchor?.method.id}&productId=${productId}`);
            setMenuAnchor(null);
          }}>
          <Assignment sx={{ fontSize: 16 }} /> Create Worksheet Template
        </MenuItem>
        <Divider />
        <MenuItem sx={{ fontSize: 13, gap: 1.5, color: 'error.main' }} onClick={() => setMenuAnchor(null)}>
          <Block sx={{ fontSize: 16 }} /> Retire
        </MenuItem>
      </Menu>

      <UploadMethodDialog
        productId={productId}
        branchId={currentBranchId}
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-methods', productId] })}
      />

      <CopyMethodDialog
        productId={productId}
        branchId={currentBranchId}
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-methods', productId] })}
      />

      <GenerateMethodAIDialog
        productId={productId}
        branchId={currentBranchId}
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-methods', productId] })}
      />
    </Box>
  );
}

// ─── Attach Document Dialog ───────────────────────────────────────────────────
function AttachDocumentDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const DOC_TYPES = ['SOP', 'Protocol', 'Validation', 'Training', 'Forms', 'Policy'];
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ title: '', docType: 'SOP', version: '', remarks: '' });
  const canSubmit = form.title.trim() && file;

  const mutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('file', file!);
      fd.append('title', form.title);
      fd.append('docType', form.docType);
      fd.append('version', form.version);
      fd.append('remarks', form.remarks);
      return productsApi.attachProductDocument(productId, fd, branchId);
    },
    onSuccess: () => {
      onSuccess();
      onClose();
      setFile(null);
      setForm({ title: '', docType: 'SOP', version: '', remarks: '' });
    },
  });

  const handleClose = () => {
    onClose();
    setFile(null);
    setForm({ title: '', docType: 'SOP', version: '', remarks: '' });
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Article sx={{ color: 'primary.main' }} />
          <Typography fontWeight={700}>Attach Document</Typography>
        </Stack>
        <IconButton size="small" onClick={handleClose}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <TextField label="Document Title *" fullWidth size="small"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., SOP-DIC-001 Manufacturing SOP" />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>Document Type</InputLabel>
              <Select value={form.docType} label="Document Type"
                onChange={(e) => setForm((p) => ({ ...p, docType: e.target.value }))}>
                {DOC_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Version" fullWidth size="small"
              value={form.version}
              onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
              placeholder="e.g., v1.0" />
          </Stack>
          <Box>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.doc,.xlsx,.xls" hidden
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Button variant="outlined" size="small" startIcon={<Upload />}
                onClick={() => fileRef.current?.click()}>
                {file ? 'Change File' : 'Choose File'}
              </Button>
              {file
                ? <Typography variant="body2" color="text.secondary">{file.name}</Typography>
                : <Typography variant="body2" color="text.disabled">PDF, DOCX, or XLSX</Typography>}
            </Stack>
          </Box>
          <TextField label="Remarks" fullWidth multiline minRows={2} size="small"
            value={form.remarks}
            onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))} />
          {(mutation as any).isError && (
            <Alert severity="error">Failed to attach document. Please try again.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained"
          disabled={!canSubmit || mutation.isPending}
          startIcon={mutation.isPending ? <CircularProgress size={16} /> : <Add />}
          onClick={() => mutation.mutate()}>
          Attach
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Documents Tab ────────────────────────────────────────────────────────────
function DocumentsTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [attachOpen, setAttachOpen] = useState(false);
  const [activeType, setActiveType] = useState<string | null>(null);
  const DOC_TYPES = ['SOP', 'Protocol', 'Validation', 'Training', 'Forms', 'Policy'];

  const { data, isLoading } = useQuery({
    queryKey: ['product-documents', productId, currentBranchId],
    queryFn: async () => {
      try {
        return await productsApi.listProductDocuments(productId, currentBranchId);
      } catch {
        return [];
      }
    },
    retry: false,
    throwOnError: false,
  });
  const docs: any[] = (() => {
    try {
      const d = data as any;
      const p = d?.data ?? d;
      return Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
    } catch {
      return [];
    }
  })();

  const detachMutation = useMutation({
    mutationFn: (docId: number) => productsApi.detachProductDocument(productId, docId, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-documents', productId] }),
  });

  const filtered = activeType ? docs.filter((d: any) => d.docType === activeType) : docs;

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Documents</Typography>
        <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => setAttachOpen(true)}>
          Attach Document
        </Button>
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Chip
          label={`All (${docs.length})`}
          size="small"
          variant={activeType === null ? 'filled' : 'outlined'}
          color={activeType === null ? 'primary' : 'default'}
          onClick={() => setActiveType(null)}
          sx={{ cursor: 'pointer' }}
        />
        {DOC_TYPES.map((t) => {
          const count = docs.filter((d: any) => d.docType === t).length;
          return (
            <Chip key={t} label={`${t} (${count})`} size="small"
              variant={activeType === t ? 'filled' : 'outlined'}
              color={activeType === t ? 'primary' : 'default'}
              onClick={() => setActiveType(activeType === t ? null : t)}
              sx={{ cursor: 'pointer' }}
            />
          );
        })}
      </Stack>

      <Card>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={28} /></Box>
        ) : filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Article sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
            <Typography variant="body2" color="text.secondary">No documents attached</Typography>
            <Button variant="outlined" size="small" sx={{ mt: 2 }} startIcon={<Add />}
              onClick={() => setAttachOpen(true)}>
              Attach First Document
            </Button>
          </Box>
        ) : (
          <Box sx={{ overflow: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                  {['Title', 'Type', 'Version', 'Uploaded By', 'Date', 'Actions'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((doc: any) => (
                  <TableRow key={doc.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600} sx={{ color: 'primary.main' }}>
                        {doc.title ?? doc.name ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={doc.docType ?? doc.type ?? '—'} size="small" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{doc.version ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{doc.uploadedBy ?? doc.createdByName ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Download">
                          <IconButton size="small"><Download sx={{ fontSize: 16 }} /></IconButton>
                        </Tooltip>
                        <Tooltip title="Detach">
                          <IconButton size="small" color="error"
                            disabled={detachMutation.isPending}
                            onClick={() => detachMutation.mutate(Number(doc.id))}>
                            <Close sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      <AttachDocumentDialog
        productId={productId}
        branchId={currentBranchId}
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-documents', productId] })}
      />
    </Box>
  );
}

// ─── Copy Worksheet Template Dialog ──────────────────────────────────────────
function CopyWorksheetTemplateDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [sourceProductId, setSourceProductId] = useState<number | null>(null);
  const [sourceTemplateId, setSourceTemplateId] = useState<number | null>(null);

  const { data: productsData } = useQuery({
    queryKey: ['products-list', branchId],
    queryFn: () => productsApi.list(branchId),
    enabled: open,
    retry: false,
  });
  const allProducts: any[] = (() => {
    const d = productsData as any;
    const p = d?.data ?? d;
    const raw = Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
    return raw.filter((p: any) => Number(p.id) !== productId);
  })();

  const { data: templatesData } = useQuery({
    queryKey: ['product-templates', sourceProductId, branchId],
    queryFn: () => productsApi.listWorksheetTemplates(sourceProductId!, branchId),
    enabled: sourceProductId !== null,
    retry: false,
  });
  const sourceTemplates: any[] = (() => {
    const d = templatesData as any;
    const p = d?.data ?? d;
    return Array.isArray(p) ? p : Array.isArray(p?.content) ? p.content : [];
  })();

  const mutation = useMutation({
    mutationFn: () => productsApi.copyWorksheetTemplate(productId, { sourceProductId: sourceProductId!, sourceTemplateId: sourceTemplateId! }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setSourceProductId(null); setSourceTemplateId(null); },
  });

  const handleClose = () => { onClose(); setSourceProductId(null); setSourceTemplateId(null); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Copy Worksheet Template
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Autocomplete
            options={allProducts}
            getOptionLabel={(o: any) => `${o.code ?? ''} – ${o.name ?? o.productName ?? ''}`}
            value={allProducts.find((p: any) => Number(p.id) === sourceProductId) ?? null}
            onChange={(_, v) => { setSourceProductId(v ? Number(v.id) : null); setSourceTemplateId(null); }}
            renderInput={(params) => <TextField {...params} label="Source Product" size="small" />}
          />
          <Autocomplete
            options={sourceTemplates}
            getOptionLabel={(t: any) => `${t.templateCode ?? t.code ?? `TPL-${t.id}`} – ${t.templateName ?? t.name ?? ''}`}
            value={sourceTemplates.find((t: any) => Number(t.id) === sourceTemplateId) ?? null}
            onChange={(_, v) => setSourceTemplateId(v ? Number(v.id) : null)}
            disabled={!sourceProductId}
            renderInput={(params) => <TextField {...params} label="Source Template" size="small" />}
          />
          {(mutation as any).isError && (
            <Alert severity="error">Failed to copy template. Please try again.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <ContentCopy />}
          disabled={!sourceProductId || !sourceTemplateId || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Copy Template
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Generate Worksheet Template by AI Dialog ─────────────────────────────────
function GenerateWorksheetTemplateAIDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const [prompt, setPrompt] = useState('');

  const mutation = useMutation({
    mutationFn: () => productsApi.generateWorksheetTemplateByAI(productId, { prompt }, branchId),
    onSuccess: () => { onSuccess(); onClose(); setPrompt(''); },
  });

  const handleClose = () => { onClose(); setPrompt(''); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Generate Worksheet Template by AI
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Describe the worksheet. Include test parameters, instruments, formulas, acceptance criteria, and any regulatory context.
          </Typography>
          <TextField
            label="Prompt"
            multiline
            minRows={4}
            size="small"
            fullWidth
            placeholder="e.g. Generate a worksheet template for HPLC assay of Diclofenac 1% Gel with system suitability checks, 5 injections, RSD ≤ 2%..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          {(mutation as any).isError && (
            <Alert severity="error">AI generation failed. Please try again.</Alert>
          )}
          {(mutation as any).isSuccess && (
            <Alert severity="success">Worksheet template draft created successfully.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <AutoAwesome />}
          disabled={!prompt.trim() || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Generate
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Manual Builder Dialog ────────────────────────────────────────────────────
function ManualBuilderDialog({ productId, branchId, open, onClose, onSuccess }: {
  productId: number; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const TEST_TYPES = ['ASSAY', 'IDENTIFICATION', 'RELATED_SUBSTANCES', 'DISSOLUTION', 'MICROBIAL', 'PHYSICAL', 'OTHER'];
  const [form, setForm] = useState({ templateCode: '', templateName: '', testType: 'ASSAY', parameters: '' });
  const canSubmit = form.templateCode.trim() && form.templateName.trim();

  const mutation = useMutation({
    mutationFn: () => productsApi.createWorksheetTemplateManual(productId, form, branchId),
    onSuccess: () => { onSuccess(); onClose(); setForm({ templateCode: '', templateName: '', testType: 'ASSAY', parameters: '' }); },
  });

  const handleClose = () => { onClose(); setForm({ templateCode: '', templateName: '', testType: 'ASSAY', parameters: '' }); };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Manual Template Builder
        <IconButton size="small" onClick={handleClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Template Code *" fullWidth size="small"
              value={form.templateCode}
              onChange={(e) => setForm((p) => ({ ...p, templateCode: e.target.value.toUpperCase() }))}
              placeholder="e.g., TPL-DIC-HPLC-001" />
            <FormControl size="small" fullWidth>
              <InputLabel>Test Type</InputLabel>
              <Select value={form.testType} label="Test Type"
                onChange={(e) => setForm((p) => ({ ...p, testType: e.target.value }))}>
                {TEST_TYPES.map((t) => <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
          <TextField label="Template Name *" fullWidth size="small"
            value={form.templateName}
            onChange={(e) => setForm((p) => ({ ...p, templateName: e.target.value }))}
            placeholder="e.g., HPLC Assay Worksheet – Diclofenac Gel" />
          <TextField label="Parameters / Test Steps" fullWidth multiline minRows={4} size="small"
            value={form.parameters}
            onChange={(e) => setForm((p) => ({ ...p, parameters: e.target.value }))}
            placeholder={"Parameter 1: Assay (limit: 98.0–102.0%)\nParameter 2: pH (limit: 6.0–7.5)\nParameter 3: Viscosity (limit: 20–40 Pa·s)"} />
          {(mutation as any).isError && (
            <Alert severity="error">Failed to create template. Please try again.</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose}>Cancel</Button>
        <Button variant="contained" startIcon={(mutation as any).isPending ? <CircularProgress size={16} /> : <Edit />}
          disabled={!canSubmit || (mutation as any).isPending}
          onClick={() => mutation.mutate()}>
          Create Template
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Worksheet Templates Tab ──────────────────────────────────────────────────
function WorksheetTemplatesTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [copyOpen, setCopyOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['product-templates', productId, currentBranchId],
    queryFn: async () => {
      try { return await productsApi.listWorksheetTemplates(productId, currentBranchId); } catch { return []; }
    },
    enabled: Number.isFinite(productId),
    retry: false,
    throwOnError: false,
  });

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Worksheet Templates</Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button size="small" variant="outlined" startIcon={<Upload />}
            onClick={() => navigate(`/worksheets/templates?productId=${productId}`)}>Upload DOCX</Button>
          <Button size="small" variant="outlined" startIcon={<ContentCopy />} onClick={() => setCopyOpen(true)}>Copy / Paste</Button>
          <Button size="small" variant="outlined" startIcon={<AutoAwesome />} onClick={() => setAiOpen(true)}>Generate by AI</Button>
          <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => setManualOpen(true)}>Manual Builder</Button>
        </Stack>
      </Stack>
      <Card>
        <Box sx={{ overflow: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Template Code', 'Template Name', 'Based On Method', 'Version', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell colSpan={6}>
                  <Box sx={{ textAlign: 'center', py: 5 }}>
                    <Assignment sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
                    <Typography variant="body2" color="text.secondary">No worksheet templates linked to this product</Typography>
                    <Button variant="outlined" size="small" sx={{ mt: 2 }} startIcon={<Upload />}
                      onClick={() => navigate(`/worksheets/templates?productId=${productId}`)}>
                      Create Template
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Box>
      </Card>

      <CopyWorksheetTemplateDialog
        productId={productId}
        branchId={currentBranchId}
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-templates', productId] })}
      />

      <GenerateWorksheetTemplateAIDialog
        productId={productId}
        branchId={currentBranchId}
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-templates', productId] })}
      />

      <ManualBuilderDialog
        productId={productId}
        branchId={currentBranchId}
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['product-templates', productId] })}
      />
    </Box>
  );
}

// ─── Worksheets Tab ───────────────────────────────────────────────────────────
function WorksheetsTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: ['product-worksheets', productId, currentBranchId],
    queryFn: async () => {
      try { return await worksheetsApi.list(currentBranchId); } catch { return []; }
    },
    retry: false,
    throwOnError: false,
  });
  const worksheetRaw = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();
  const all: any[] = worksheetRaw;
  const rows = all.filter((w: any) => String(w.productId ?? w.product?.id) === String(productId)).slice(0, 20);

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Worksheets</Typography>
        <Stack direction="row" spacing={1.5}>
          <Button size="small" variant="outlined" startIcon={<Add />}
            onClick={() => navigate(`/samples/register?productId=${productId}`)}>
            Register Sample
          </Button>
          <Button size="small" variant="contained" startIcon={<Add />}
            onClick={() => navigate(`/worksheets?productId=${productId}`)}>
            Generate Worksheet
          </Button>
        </Stack>
      </Stack>
      <Card>
        <Box sx={{ overflow: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Worksheet No.', 'AR Number', 'Batch', 'Status', 'Analyst', 'Approved By', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25, whiteSpace: 'nowrap' }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={7}>
                  <Box sx={{ textAlign: 'center', py: 5 }}>
                    <Assignment sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
                    <Typography variant="body2" color="text.secondary">No worksheets for this product</Typography>
                    <Button variant="outlined" size="small" sx={{ mt: 2 }} startIcon={<Add />}
                      onClick={() => navigate(`/worksheets?productId=${productId}`)}>
                      Generate First Worksheet
                    </Button>
                  </Box>
                </TableCell></TableRow>
              ) : rows.map((w: any) => (
                <TableRow key={w.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/worksheets/${w.id}/review`)}>
                  <TableCell><Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main' }}>{w.worksheetCode ?? `WS-${w.id}`}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{w.sampleCode ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2">{w.batchNo ?? '—'}</Typography></TableCell>
                  <TableCell><Chip label={w.status} size="small" sx={{ height: 20, fontSize: 11 }} /></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{w.assignedTo?.username ?? w.assignedToName ?? '—'}</Typography></TableCell>
                  <TableCell><Typography variant="body2" color="text.secondary">{w.approvedBy?.username ?? '—'}</Typography></TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <IconButton size="small" onClick={() => navigate(`/worksheets/${w.id}/review`)}>
                      <OpenInNew sx={{ fontSize: 16 }} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Box>
  );
}

// ─── COA Tab ──────────────────────────────────────────────────────────────────
function COATab({ productId }: { productId: number }) {
  const navigate = useNavigate();
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Certificates of Analysis</Typography>
        <Button size="small" variant="outlined" startIcon={<OpenInNew />} onClick={() => navigate('/qa/coa')}>View All COAs</Button>
      </Stack>
      <Card>
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <VerifiedUser sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
          <Typography variant="body2" color="text.secondary">No COAs issued for this product</Typography>
        </Box>
      </Card>
    </Box>
  );
}

// ─── Stability Tab ────────────────────────────────────────────────────────────
function StabilityTab({ productId }: { productId: number }) {
  const theme = useTheme();
  const navigate = useNavigate();
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700}>Stability Studies</Typography>
        <Button size="small" variant="outlined" startIcon={<OpenInNew />} onClick={() => navigate('/stability')}>View All Studies</Button>
      </Stack>
      <Card>
        <Box sx={{ overflow: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                {['Study No.', 'Condition', 'Timepoint', 'Status', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow><TableCell colSpan={5}>
                <Box sx={{ textAlign: 'center', py: 5 }}>
                  <TrendingUp sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
                  <Typography variant="body2" color="text.secondary">No stability studies registered</Typography>
                </Box>
              </TableCell></TableRow>
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Box>
  );
}

// ─── Audit Trail Tab ──────────────────────────────────────────────────────────
function AuditTrailTab({ productId, branchId }: { productId: number; branchId: number }) {
  const theme = useTheme();
  const { data, isLoading } = useQuery({
    queryKey: ['product-audit', productId],
    queryFn: () => productsApi.getAuditTrail(productId, branchId),
    retry: false,
  });
  const eventsRaw = (() => {
    const d = data as any;
    const payload = d?.data ?? d;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.content)) return payload.content;
    return [];
  })();
  const events: any[] = eventsRaw;

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Audit Trail</Typography>
      {isLoading ? (
        <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={28} /></Box>
      ) : (
        <Card>
          {events.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <History sx={{ fontSize: 44, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary">No audit events recorded</Typography>
            </Box>
          ) : (
            <Box sx={{ overflow: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: alpha(theme.palette.primary.main, 0.04) }}>
                    {['Timestamp', 'Action', 'Performed By', 'Details'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12, py: 1.25 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {events.map((e: any, i: number) => (
                    <TableRow key={i} hover>
                      <TableCell><Typography variant="body2" color="text.secondary">{e.timestamp ?? e.createdAt ?? '—'}</Typography></TableCell>
                      <TableCell><Chip label={e.action ?? e.eventType ?? 'CHANGED'} size="small" variant="outlined" sx={{ fontSize: 11 }} /></TableCell>
                      <TableCell><Typography variant="body2">{e.performedBy ?? e.changedBy ?? '—'}</Typography></TableCell>
                      <TableCell><Typography variant="body2" color="text.secondary">{e.details ?? e.description ?? '—'}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </Card>
      )}
    </Box>
  );
}

// ─── Edit Product Dialog ──────────────────────────────────────────────────────
const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Injection', 'Suspension', 'Syrup', 'Gel', 'Cream', 'Ointment', 'Solution', 'Powder', 'Lotion', 'Drops'];
const THERAPEUTIC_CATEGORIES = ['Analgesic', 'Antibiotic', 'Antihistamine', 'Antacid', 'Antidiabetic', 'Cardiovascular', 'Dermatology', 'Ophthalmic', 'Respiratory', 'CNS'];
const STORAGE_CONDITIONS = [
  'Controlled Room Temperature (20-25°C)',
  'Refrigerated (2-8°C)',
  'Frozen (-20°C)',
  'Protect from Light',
  'Protect from Moisture',
  'Store below 30°C',
  'Store below 25°C',
];
const REGULATORY_STATUSES = ['Development', 'Clinical Trial', 'Commercial', 'Approved', 'Discontinued', 'Retired'];
const SHELF_LIFE_OPTIONS = ['12 Months', '18 Months', '24 Months', '36 Months', '48 Months', '60 Months'];

const DROPDOWN_MENU_PROPS = {
  PaperProps: {
    style: { maxHeight: 260, overflowY: 'auto' as const },
  },
};

function EditProductDialog({ product, branchId, open, onClose, onSuccess }: {
  product: any; branchId: number;
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const queryClient = useQueryClient();

  const buildForm = (p: any) => ({
    name: p?.name ?? p?.productName ?? '',
    code: p?.code ?? p?.productCode ?? '',
    dosageForm: p?.dosageForm ?? '',
    strength: p?.strength ?? '',
    description: p?.description ?? '',
    manufacturer: p?.manufacturer ?? '',
    therapeuticCategory: p?.therapeuticCategory ?? '',
    storageConditions: p?.storageConditions ?? p?.storageCondition ?? '',
    shelfLife: p?.shelfLife ?? '',
    regulatoryStatus: p?.regulatoryStatus ?? '',
  });

  const [form, setForm] = useState(() => buildForm(product));

  React.useEffect(() => {
    if (open) setForm(buildForm(product));
  }, [open, product]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));
  const setSelect = (k: string) => (e: any) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const productNumId = Number(product?.id);

  const mutation = useMutation({
    mutationFn: () => productsApi.update(productNumId, form, branchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product', String(productNumId)] });
      onSuccess();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        Edit Product
        <IconButton size="small" onClick={onClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Product Name *" value={form.name} onChange={set('name')} fullWidth size="small" />
            <TextField label="Product Code" value={form.code} onChange={set('code')} fullWidth size="small" />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>Dosage Form</InputLabel>
              <Select value={form.dosageForm} label="Dosage Form" onChange={setSelect('dosageForm')} MenuProps={DROPDOWN_MENU_PROPS}>
                <MenuItem value=""><em>— Select —</em></MenuItem>
                {DOSAGE_FORMS.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Strength" value={form.strength} onChange={set('strength')} fullWidth size="small"
              placeholder="e.g. 500 mg, 1% w/v" />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Manufacturer" value={form.manufacturer} onChange={set('manufacturer')} fullWidth size="small" />
            <FormControl size="small" fullWidth>
              <InputLabel>Therapeutic Category</InputLabel>
              <Select value={form.therapeuticCategory} label="Therapeutic Category" onChange={setSelect('therapeuticCategory')} MenuProps={DROPDOWN_MENU_PROPS}>
                <MenuItem value=""><em>— Select —</em></MenuItem>
                {THERAPEUTIC_CATEGORIES.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>Storage Conditions</InputLabel>
              <Select value={form.storageConditions} label="Storage Conditions" onChange={setSelect('storageConditions')} MenuProps={DROPDOWN_MENU_PROPS}>
                <MenuItem value=""><em>— Select —</em></MenuItem>
                {STORAGE_CONDITIONS.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>Shelf Life</InputLabel>
              <Select value={form.shelfLife} label="Shelf Life" onChange={setSelect('shelfLife')} MenuProps={DROPDOWN_MENU_PROPS}>
                <MenuItem value=""><em>— Select —</em></MenuItem>
                {SHELF_LIFE_OPTIONS.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </Select>
            </FormControl>
          </Stack>
          <FormControl size="small" fullWidth>
            <InputLabel>Regulatory Status</InputLabel>
            <Select value={form.regulatoryStatus} label="Regulatory Status" onChange={setSelect('regulatoryStatus')} MenuProps={DROPDOWN_MENU_PROPS}>
              <MenuItem value=""><em>— Select —</em></MenuItem>
              {REGULATORY_STATUSES.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Description" value={form.description} onChange={set('description')} fullWidth size="small"
            multiline minRows={3} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button variant="outlined" size="small" onClick={onClose}>Cancel</Button>
        <Button variant="contained" size="small"
          disabled={mutation.isPending || !form.name.trim() || !Number.isFinite(productNumId)}
          onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Saving…' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const TAB_DEFS = [
  { label: 'Overview',            key: 'overview' },
  { label: 'Specifications',      key: 'specifications' },
  { label: 'Methods',             key: 'methods' },
  { label: 'Documents',           key: 'documents' },
  { label: 'Worksheet Templates', key: 'templates' },
  { label: 'Worksheets',          key: 'worksheets' },
  { label: 'COA',                 key: 'coa' },
  { label: 'Stability',           key: 'stability' },
  { label: 'Audit Trail',         key: 'audit' },
];

export default function ProductDetailPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { currentBranchId } = useUIStore();

  const defaultTab = TAB_DEFS.findIndex((t) => t.key === searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState(defaultTab >= 0 ? defaultTab : 0);
  const [editOpen, setEditOpen] = useState(false);

  const { data: productData, isLoading, isError } = useQuery({
    queryKey: ['product', id, currentBranchId],
    queryFn: () => productsApi.getById(Number(id), currentBranchId),
    enabled: !!id,
    retry: false,
  });

  const product = (() => {
    const d = productData as any;
    return d?.data ?? d ?? {};
  })();
  const s = product?.summary ?? {};
  const statusCfg = STATUS_CFG[product?.status] ?? { label: product?.status ?? 'Draft', color: 'default' as const };

  if (isLoading) return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <CircularProgress />
    </Box>
  );

  if (isError) return (
    <Box sx={{ p: 3 }}>
      <Alert severity="error">Failed to load product. It may not exist or you may not have permission.</Alert>
      <Button startIcon={<ArrowBack />} sx={{ mt: 2 }} onClick={() => navigate('/products')}>Back to Products</Button>
    </Box>
  );

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="flex-start" spacing={2} sx={{ mb: 3 }}>
        <Tooltip title="Back to Products">
          <IconButton onClick={() => navigate('/products')} sx={{ mt: 0.5 }}>
            <ArrowBack />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 0.5 }}>
            <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 40, height: 40 }}>
              <MedicalServices />
            </Avatar>
            <Box>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="h5" fontWeight={700}>{product?.name ?? 'Product Details'}</Typography>
                <Chip label={statusCfg.label} size="small" color={statusCfg.color} />
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                  {product?.code ?? product?.productCode ?? `PROD-${id}`}
                </Typography>
                {product?.dosageForm && (
                  <Typography variant="body2" color="text.disabled">&middot; {product.dosageForm}</Typography>
                )}
                {product?.strength && (
                  <Typography variant="body2" color="text.disabled">&middot; {product.strength}</Typography>
                )}
              </Stack>
            </Box>
          </Stack>
        </Box>
        <Stack direction="row" spacing={1}>
          {product?.status === 'DRAFT' && (
            <Button size="small" variant="outlined" startIcon={<Edit />} onClick={() => setEditOpen(true)}>Edit</Button>
          )}
          <Button size="small" variant="outlined" startIcon={<History />}
            onClick={() => setActiveTab(TAB_DEFS.length - 1)}>
            Audit Trail
          </Button>
        </Stack>
      </Stack>

      {/* Tabs */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}
            variant="scrollable" scrollButtons="auto" sx={{ minHeight: 44 }}>
            {TAB_DEFS.map((t) => (
              <Tab key={t.key} label={t.label} sx={{ minHeight: 44, py: 0, fontSize: 13, whiteSpace: 'nowrap' }} />
            ))}
          </Tabs>
        </Box>

        <Box sx={{ p: 3 }}>
          {activeTab === 0 && <OverviewTab product={product} s={s} />}
          {activeTab === 1 && <SpecificationsTab productId={Number(id)} />}
          {activeTab === 2 && <MethodsTab productId={Number(id)} />}
          {activeTab === 3 && <DocumentsTab productId={Number(id)} />}
          {activeTab === 4 && <WorksheetTemplatesTab productId={Number(id)} />}
          {activeTab === 5 && <WorksheetsTab productId={Number(id)} />}
          {activeTab === 6 && <COATab productId={Number(id)} />}
          {activeTab === 7 && <StabilityTab productId={Number(id)} />}
          {activeTab === 8 && <AuditTrailTab productId={Number(id)} branchId={currentBranchId} />}
        </Box>
      </Card>

      {editOpen && (
        <EditProductDialog
          product={product}
          branchId={currentBranchId}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSuccess={() => setEditOpen(false)}
        />
      )}
    </Box>
  );
}
