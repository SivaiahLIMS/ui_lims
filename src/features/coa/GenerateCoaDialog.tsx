import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Stack, CircularProgress,
  Autocomplete, Alert,
} from '@mui/material';
import { AutoAwesome } from '@mui/icons-material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { coaApi } from '../../api/coaApi';
import { worksheetsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

interface GenerateCoaDialogProps {
  open: boolean;
  defaultWorksheetId?: number;
  onClose: () => void;
}

export default function GenerateCoaDialog({ open, defaultWorksheetId, onClose }: GenerateCoaDialogProps) {
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const [worksheetId, setWorksheetId] = useState<number | null>(defaultWorksheetId ?? null);
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);

  // Worksheets (approved/closed)
  const { data: wsData } = useQuery({
    queryKey: ['worksheets-for-coa', currentBranchId],
    // queryFn: () => worksheetsApi.list(currentBranchId!),
    enabled: open,
    queryFn: () => worksheetsApi.list(currentBranchId ?? undefined),
  });
  const worksheets: any[] = Array.isArray(wsData)
    ? wsData
    : (wsData as any)?.content ?? [];

  // COA Templates
  const { data: tplData } = useQuery({
    queryKey: ['coa-templates', currentBranchId],
    queryFn: () => coaApi.templates(currentBranchId),
    enabled: open,
  });
  const templates: any[] = Array.isArray(tplData) ? tplData : (tplData as any)?.data ?? [];

  const mutation = useMutation({
    mutationFn: () => coaApi.generate(worksheetId!, templateId ?? undefined, currentBranchId),
    onSuccess: (res: any) => {
      const id = (res as any)?.data?.id ?? (res as any)?.id;
      onClose();
      if (id) navigate(`/coa/${id}/preview`);
    },
  });

  const handleGenerate = () => {
    setTouched(true);
    if (!worksheetId) return;
    mutation.mutate();
  };

  const handleClose = () => {
    setTouched(false);
    setWorksheetId(defaultWorksheetId ?? null);
    setTemplateId(null);
    onClose();
  };

  const noWorksheet = touched && !worksheetId;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <AutoAwesome sx={{ fontSize: 18, color: 'primary.main' }} />
          <span>Generate Certificate of Analysis</span>
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1.5 }}>
          <Autocomplete
            options={worksheets}
            getOptionLabel={(o: any) => `${o.worksheetNo ?? o.id} — ${o.title ?? o.name ?? ''}`}
            value={worksheets.find((w) => w.id === worksheetId) ?? null}
            onChange={(_, v) => setWorksheetId(v?.id ?? null)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Worksheet *"
                size="small"
                error={noWorksheet}
                helperText={noWorksheet ? 'Worksheet is required' : 'Select the approved worksheet to generate COA from'}
              />
            )}
          />
          <Autocomplete
            options={templates.filter((t: any) => t.active !== false)}
            getOptionLabel={(o: any) => `${o.templateCode} — ${o.templateName}`}
            value={templates.find((t: any) => t.id === templateId) ?? null}
            onChange={(_, v) => setTemplateId(v?.id ?? null)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="COA Template (optional)"
                size="small"
                helperText="Leave blank to use the default active template"
              />
            )}
          />
          {mutation.isError && (
            <Alert severity="error" sx={{ fontSize: 12 }}>
              {(mutation.error as Error)?.message ?? 'Generation failed'}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} size="small">Cancel</Button>
        <Button
          variant="contained"
          size="small"
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : <AutoAwesome sx={{ fontSize: 14 }} />}
          disabled={mutation.isPending}
          onClick={handleGenerate}
        >
          {mutation.isPending ? 'Generating…' : 'Generate COA'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
