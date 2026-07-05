import { useState, useEffect } from 'react';
import {
  Box, Typography, Stack, Button, Chip, alpha, useTheme, CircularProgress,
  Alert, Paper, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, FormControlLabel, Switch, Tooltip,
} from '@mui/material';
import { Add, Edit, CheckCircle, Cancel, Refresh } from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { coaApi, type CoaTemplate } from '../../api/coaApi';
import { useUIStore } from '../../store/uiStore';
import { ActionGuard } from '../../components/PermissionGuard';

// ── Template form dialog ──────────────────────────────────────────────────────

interface TemplateFormDialogProps {
  open: boolean;
  template?: CoaTemplate | null;
  onClose: () => void;
  onSuccess: () => void;
}

function TemplateFormDialog({ open, template, onClose, onSuccess }: TemplateFormDialogProps) {
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const isEdit = !!template;

  const [form, setForm] = useState({
    templateCode: template?.templateCode ?? '',
    templateName: template?.templateName ?? '',
    productType: template?.productType ?? '',
    headerText: template?.headerText ?? '',
    footerText: template?.footerText ?? '',
    active: template?.active ?? true,
  });

  // Sync form when the edited template changes (e.g. user clicks Edit on a different row)
  useEffect(() => {
    setForm({
      templateCode: template?.templateCode ?? '',
      templateName: template?.templateName ?? '',
      productType: template?.productType ?? '',
      headerText: template?.headerText ?? '',
      footerText: template?.footerText ?? '',
      active: template?.active ?? true,
    });
  }, [template?.id]);

  const update = (k: string, v: any) => setForm((prev) => ({ ...prev, [k]: v }));

  const mutation = useMutation({
    mutationFn: () => isEdit
      ? coaApi.updateTemplate(template!.id, form, currentBranchId)
      : coaApi.createTemplate(form, currentBranchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coa-templates'] });
      onSuccess();
      onClose();
    },
  });

  const handleClose = () => {
    setForm({ templateCode: '', templateName: '', productType: '', headerText: '', footerText: '', active: true });
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>{isEdit ? 'Edit' : 'Create'} COA Template</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1.5 }}>
          <Stack direction="row" spacing={2}>
            <TextField
              label="Template Code *"
              value={form.templateCode}
              onChange={(e) => update('templateCode', e.target.value)}
              size="small"
              fullWidth
              disabled={isEdit}
            />
            <TextField
              label="Product Type"
              value={form.productType}
              onChange={(e) => update('productType', e.target.value)}
              size="small"
              fullWidth
            />
          </Stack>
          <TextField
            label="Template Name *"
            value={form.templateName}
            onChange={(e) => update('templateName', e.target.value)}
            size="small"
            fullWidth
          />
          <TextField
            label="Header Text"
            value={form.headerText}
            onChange={(e) => update('headerText', e.target.value)}
            multiline
            rows={2}
            size="small"
            fullWidth
            placeholder="Company header or disclaimer text shown at top of COA…"
          />
          <TextField
            label="Footer Text"
            value={form.footerText}
            onChange={(e) => update('footerText', e.target.value)}
            multiline
            rows={2}
            size="small"
            fullWidth
            placeholder="Footer disclaimer or legal text…"
          />
          <FormControlLabel
            control={<Switch checked={form.active} onChange={(e) => update('active', e.target.checked)} size="small" />}
            label={<Typography fontSize={13}>Active</Typography>}
          />
          {mutation.isError && (
            <Alert severity="error" sx={{ fontSize: 12 }}>
              {(mutation.error as Error)?.message ?? 'Save failed'}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} size="small">Cancel</Button>
        <Button
          variant="contained"
          size="small"
          disabled={mutation.isPending || !form.templateCode || !form.templateName}
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : null}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Saving…' : isEdit ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function CoaTemplatesPage() {
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CoaTemplate | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['coa-templates', currentBranchId],
    queryFn: () => coaApi.templates(currentBranchId),
    retry: false,
  });

  const templates: CoaTemplate[] = Array.isArray(data) ? data : (data as any)?.data ?? [];

  const toggleMutation = useMutation({
    mutationFn: (t: CoaTemplate) =>
      t.active ? coaApi.deactivateTemplate(t.id, currentBranchId) : coaApi.activateTemplate(t.id, currentBranchId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coa-templates'] }),
  });

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (t: CoaTemplate) => { setEditing(t); setFormOpen(true); };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography variant="h5" fontWeight={800} fontSize={20}>COA Templates</Typography>
          <Typography fontSize={13} color="text.secondary">Manage layout templates for Certificate of Analysis generation.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <IconButton size="small" onClick={() => refetch()} disabled={isLoading}>
            <Refresh fontSize="small" />
          </IconButton>
          <ActionGuard permission="COA_TEMPLATE_MANAGE" label="create COA template">
            <Button variant="contained" size="small" startIcon={<Add />} onClick={openCreate} sx={{ fontSize: 12 }}>
              New Template
            </Button>
          </ActionGuard>
        </Stack>
      </Stack>

      {isError && (
        <Alert severity="error" sx={{ fontSize: 13 }}>
          Failed to load COA templates. Backend endpoint may not be available yet.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: alpha(theme.palette.grey[500], 0.07) }}>
                {['Template Code', 'Template Name', 'Product Type', 'Version', 'Active', 'Actions'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: 'text.secondary', py: 1.25 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={22} /></TableCell></TableRow>
              ) : templates.length === 0 ? (
                <TableRow><TableCell colSpan={6} sx={{ textAlign: 'center', py: 5 }}>
                  <Typography fontSize={13} color="text.secondary">No templates found. Create one to get started.</Typography>
                </TableCell></TableRow>
              ) : templates.map((t) => (
                <TableRow key={t.id} sx={{ '&:last-child td': { borderBottom: 0 } }}>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: 'primary.main' }}>{t.templateCode}</TableCell>
                  <TableCell sx={{ fontSize: 13, fontWeight: 600 }}>{t.templateName}</TableCell>
                  <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>{t.productType ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>v{t.version}</TableCell>
                  <TableCell>
                    <Chip
                      label={t.active ? 'Active' : 'Inactive'}
                      size="small"
                      sx={{
                        fontWeight: 700, fontSize: 10, height: 20,
                        bgcolor: t.active ? 'rgba(27,122,69,0.1)' : 'rgba(84,110,122,0.1)',
                        color: t.active ? '#1b7a45' : '#546e7a',
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      <ActionGuard permission="COA_TEMPLATE_MANAGE" label="edit template">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => openEdit(t)}><Edit sx={{ fontSize: 15 }} /></IconButton>
                        </Tooltip>
                      </ActionGuard>
                      <ActionGuard permission="COA_TEMPLATE_MANAGE" label="toggle template">
                        <Tooltip title={t.active ? 'Deactivate' : 'Activate'}>
                          <IconButton
                            size="small"
                            disabled={toggleMutation.isPending}
                            onClick={() => toggleMutation.mutate(t)}
                            sx={{ color: t.active ? 'error.main' : 'success.main' }}
                          >
                            {t.active ? <Cancel sx={{ fontSize: 15 }} /> : <CheckCircle sx={{ fontSize: 15 }} />}
                          </IconButton>
                        </Tooltip>
                      </ActionGuard>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <TemplateFormDialog open={formOpen} template={editing} onClose={() => setFormOpen(false)} onSuccess={() => {}} />
    </Box>
  );
}
