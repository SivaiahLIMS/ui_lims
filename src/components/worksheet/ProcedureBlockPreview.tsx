import React, { useState, useEffect, useRef } from 'react';
import {
  Box, alpha, useTheme, Tooltip,
  TextField, IconButton, Dialog, DialogTitle, DialogContent,
  Typography, Stack, CircularProgress, Autocomplete,
} from '@mui/material';
import {
  Science, Build, Notes, History, Functions, TableChart,
  Timer, TimerOff, Refresh, Close, Draw,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { chemicalsApi, instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';

// ── Robust array extractor — handles axios wrappers and various server shapes ─

function extractArray(data: unknown): any[] {
  if (!data) return [];
  const d = data as any;
  // Axios wraps: { data: [...] } or { data: { data: [...] } }
  const inner = d?.data ?? d;
  if (Array.isArray(inner)) return inner;
  // Spring-style pagination: { content: [...] }
  if (Array.isArray(inner?.content)) return inner.content;
  // { items: [...] } or { results: [...] }
  if (Array.isArray(inner?.items)) return inner.items;
  if (Array.isArray(inner?.results)) return inner.results;
  return [];
}

// ── Stopwatch ─────────────────────────────────────────────────────────────────

function Stopwatch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      interval.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (interval.current) clearInterval(interval.current);
    }
    return () => { if (interval.current) clearInterval(interval.current); };
  }, [running]);

  const fmt = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
  };

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { width: 300, borderRadius: 2 } }}>
      <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Timer color="primary" fontSize="small" />
          <Typography fontWeight={700} fontSize={14}>Stopwatch</Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ textAlign: 'center', pb: 3 }}>
        <Typography
          sx={{
            fontFamily: 'monospace', fontSize: 40, fontWeight: 700,
            letterSpacing: 4, color: running ? 'primary.main' : 'text.primary',
            my: 2,
          }}
        >
          {fmt(elapsed)}
        </Typography>
        <Stack direction="row" spacing={1} justifyContent="center">
          <IconButton
            onClick={() => setRunning((r) => !r)}
            sx={{
              bgcolor: running ? 'error.main' : 'primary.main', color: '#fff',
              '&:hover': { bgcolor: running ? 'error.dark' : 'primary.dark' },
              width: 48, height: 48,
            }}
          >
            {running ? <TimerOff /> : <Timer />}
          </IconButton>
          <IconButton
            onClick={() => { setRunning(false); setElapsed(0); }}
            sx={{ border: `1px solid`, borderColor: 'divider', width: 48, height: 48 }}
          >
            <Refresh />
          </IconButton>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

// ── ELN note dialog ──────────────────────────────────────────────────────────

function ELNDialog({ open, hint, onClose }: { open: boolean; hint?: string; onClose: () => void }) {
  const [note, setNote] = useState('');
  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { width: 420, borderRadius: 2 } }}>
      <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Notes color="secondary" fontSize="small" />
          <Typography fontWeight={700} fontSize={14}>ELN Observation{hint ? ` — ${hint}` : ''}</Typography>
        </Stack>
        <IconButton size="small" onClick={onClose}><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pb: 2 }}>
        <TextField
          multiline rows={5} fullWidth autoFocus
          placeholder="Enter observation, note, or result…"
          value={note} onChange={(e) => setNote(e.target.value)}
          sx={{ mt: 0.5 }}
        />
      </DialogContent>
    </Dialog>
  );
}

// ── Chemical Autocomplete dropdown ───────────────────────────────────────────

const ITEM_HEIGHT = 42; // px per list row

function ChemicalSelect({ hint }: { hint?: string }) {
  const theme = useTheme();
  const branchId = useUIStore((s) => s.currentBranchId);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['chemicals-available', branchId],
    queryFn:  () => chemicalsApi.availableStock(branchId),
    staleTime: 120_000,
    retry: 1,
  });
  const items = extractArray(data).map((item: any) => ({
    id:    item.registrationId ?? item.id ?? '',
    label: item.chemicalName ?? item.name ?? `ID:${item.registrationId ?? item.id}`,
    lot:   item.lotNumber ?? item.batchNo ?? '',
  }));

  const [selected, setSelected] = useState<{ id: any; label: string; lot: string } | null>(null);

  return (
    <Autocomplete
      size="small"
      options={items}
      value={selected}
      onChange={(_, v) => setSelected(v)}
      loading={isLoading}
      noOptionsText={isError ? 'Failed to load' : 'No chemicals'}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      ListboxProps={{ style: { maxHeight: ITEM_HEIGHT * 5 + 8, overflow: 'auto' } }}
      sx={{ minWidth: 150, maxWidth: 190 }}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Chemical…"
          size="small"
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <>
                <Science sx={{ fontSize: 13, color: '#b71c1c', mr: 0.25, flexShrink: 0 }} />
                {params.InputProps?.startAdornment}
              </>
            ),
            endAdornment: (
              <>
                {isLoading ? <CircularProgress color="inherit" size={10} /> : null}
                {params.InputProps?.endAdornment}
              </>
            ),
          }}
          sx={{
            '& .MuiInputBase-root': {
              fontSize: 11, height: 28, bgcolor: '#fff3e0', pl: 0.5,
              '& fieldset': { borderColor: alpha('#b71c1c', 0.35) },
              '&:hover fieldset': { borderColor: '#b71c1c' },
              '&.Mui-focused fieldset': { borderColor: '#b71c1c' },
            },
            '& .MuiInputBase-input': { py: 0, fontSize: 11 },
          }}
        />
      )}
      renderOption={(props, option) => (
        <Box component="li" {...props} sx={{ py: '6px !important', px: '10px !important' }}>
          <Stack spacing={0}>
            <Typography fontSize={12} fontWeight={500} lineHeight={1.4}>{option.label}</Typography>
            {option.lot && <Typography fontSize={10} color="text.secondary" lineHeight={1.2}>Lot: {option.lot}</Typography>}
          </Stack>
        </Box>
      )}
    />
  );
}

// ── Instrument Autocomplete dropdown ─────────────────────────────────────────

function InstrumentSelect({ hint }: { hint?: string }) {
  const theme = useTheme();
  const branchId = useUIStore((s) => s.currentBranchId);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['instruments-active', branchId],
    queryFn:  () => instrumentsApi.active(branchId),
    staleTime: 120_000,
    retry: 1,
  });
  const items = extractArray(data).map((item: any) => ({
    id:    item.instrumentId ?? item.id ?? '',
    label: item.instrumentName ?? item.name ?? `ID:${item.instrumentId ?? item.id}`,
    code:  item.instrumentCode ?? item.code ?? '',
  }));

  const [selected, setSelected] = useState<{ id: any; label: string; code: string } | null>(null);

  return (
    <Autocomplete
      size="small"
      options={items}
      value={selected}
      onChange={(_, v) => setSelected(v)}
      loading={isLoading}
      noOptionsText={isError ? 'Failed to load' : 'No instruments'}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      ListboxProps={{ style: { maxHeight: ITEM_HEIGHT * 5 + 8, overflow: 'auto' } }}
      sx={{ minWidth: 150, maxWidth: 190 }}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Instrument…"
          size="small"
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <>
                <Build sx={{ fontSize: 13, color: theme.palette.primary.dark, mr: 0.25, flexShrink: 0 }} />
                {params.InputProps?.startAdornment}
              </>
            ),
            endAdornment: (
              <>
                {isLoading ? <CircularProgress color="inherit" size={10} /> : null}
                {params.InputProps?.endAdornment}
              </>
            ),
          }}
          sx={{
            '& .MuiInputBase-root': {
              fontSize: 11, height: 28,
              bgcolor: alpha(theme.palette.primary.main, 0.06), pl: 0.5,
              '& fieldset': { borderColor: alpha(theme.palette.primary.main, 0.35) },
              '&:hover fieldset': { borderColor: theme.palette.primary.main },
              '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
            },
            '& .MuiInputBase-input': { py: 0, fontSize: 11 },
          }}
        />
      )}
      renderOption={(props, option) => (
        <Box component="li" {...props} sx={{ py: '6px !important', px: '10px !important' }}>
          <Stack spacing={0}>
            <Typography fontSize={12} fontWeight={500} lineHeight={1.4}>{option.label}</Typography>
            {option.code && <Typography fontSize={10} color="text.secondary" lineHeight={1.2}>{option.code}</Typography>}
          </Stack>
        </Box>
      )}
    />
  );
}

// ── Composite blank widget ────────────────────────────────────────────────────

function BlankWidget({ hint }: { hint?: string }) {
  const theme = useTheme();
  const [elnOpen,  setElnOpen]  = useState(false);
  const [swOpen,   setSwOpen]   = useState(false);

  return (
    <>
      <Box
        component="span"
        sx={{
          display: 'inline-flex', alignItems: 'center', gap: 0.5,
          mx: 0.5, px: 0.5, py: 0.25,
          border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`,
          borderRadius: 1.5,
          bgcolor: alpha(theme.palette.grey[50], 0.9),
          verticalAlign: 'middle',
          flexWrap: 'nowrap',
        }}
      >
        <ChemicalSelect hint={hint} />
        <InstrumentSelect hint={hint} />

        {/* Value text input */}
        <Box
          component="input"
          placeholder="value"
          sx={{
            border: 'none',
            borderBottom: `2px solid ${theme.palette.primary.main}`,
            bgcolor: 'transparent',
            outline: 'none',
            width: 56, px: 0.5, py: 0,
            fontSize: 11, fontStyle: 'italic',
            color: theme.palette.primary.dark,
            lineHeight: 1.6,
            cursor: 'text',
            borderRadius: '2px 2px 0 0',
            '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.04) },
          }}
        />

        {/* ELN button */}
        <Tooltip title="Open ELN / Observation">
          <IconButton
            size="small"
            onClick={() => setElnOpen(true)}
            sx={{
              width: 22, height: 22, p: 0,
              bgcolor: alpha(theme.palette.secondary.main, 0.1),
              border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}`,
              borderRadius: 0.75,
              color: theme.palette.secondary.dark,
              '&:hover': { bgcolor: alpha(theme.palette.secondary.main, 0.2) },
            }}
          >
            <Notes sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>

        {/* Stopwatch button */}
        <Tooltip title="Stopwatch — time the procedure step">
          <IconButton
            size="small"
            onClick={() => setSwOpen(true)}
            sx={{
              width: 22, height: 22, p: 0,
              bgcolor: alpha(theme.palette.info.main, 0.08),
              border: `1px solid ${alpha(theme.palette.info.main, 0.25)}`,
              borderRadius: 0.75,
              color: theme.palette.info.dark,
              '&:hover': { bgcolor: alpha(theme.palette.info.main, 0.18) },
            }}
          >
            <Timer sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>

        {/* History tooltip */}
        <Tooltip title={hint ? `History — ${hint}` : 'View field history'} placement="top">
          <Box
            component="span"
            sx={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 20, height: 20, borderRadius: '50%',
              bgcolor: alpha(theme.palette.grey[500], 0.12),
              cursor: 'pointer', flexShrink: 0,
              '&:hover': { bgcolor: alpha(theme.palette.grey[500], 0.22) },
            }}
          >
            <History sx={{ fontSize: 12, color: 'text.secondary' }} />
          </Box>
        </Tooltip>
      </Box>

      <ELNDialog open={elnOpen} hint={hint} onClose={() => setElnOpen(false)} />
      <Stopwatch open={swOpen} onClose={() => setSwOpen(false)} />
    </>
  );
}

// ── Remarks widget — always textarea + ELN ────────────────────────────────────

function RemarksWidget() {
  const theme = useTheme();
  const [elnOpen, setElnOpen] = useState(false);
  return (
    <>
      <Box
        component="span"
        sx={{
          display: 'inline-flex', alignItems: 'flex-start', gap: 0.5,
          mx: 0.5, verticalAlign: 'middle',
        }}
      >
        <Box
          component="textarea"
          placeholder="Enter remarks…"
          rows={2}
          sx={{
            border: `1px solid ${alpha(theme.palette.grey[500], 0.35)}`,
            borderRadius: 1, p: '4px 6px', fontSize: 12,
            fontFamily: 'inherit', resize: 'vertical', outline: 'none',
            bgcolor: '#fafafa', color: 'text.primary', width: 200,
            '&:focus': { borderColor: theme.palette.primary.main },
          }}
        />
        <Tooltip title="Open ELN / Observation">
          <IconButton
            size="small"
            onClick={() => setElnOpen(true)}
            sx={{
              width: 24, height: 24, mt: 0.25,
              bgcolor: alpha(theme.palette.secondary.main, 0.1),
              border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}`,
              borderRadius: 0.75, color: theme.palette.secondary.dark,
              '&:hover': { bgcolor: alpha(theme.palette.secondary.main, 0.2) },
            }}
          >
            <Notes sx={{ fontSize: 14 }} />
          </IconButton>
        </Tooltip>
      </Box>
      <ELNDialog open={elnOpen} onClose={() => setElnOpen(false)} />
    </>
  );
}

// ── Signature placeholder ──────────────────────────────────────────────────

function SignatureField({ hint }: { hint?: string }) {
  const theme = useTheme();
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.5,
        border: `1px dashed ${alpha(theme.palette.grey[500], 0.5)}`,
        borderRadius: 1, px: 1.5, py: 0.25, mx: 0.5,
        verticalAlign: 'middle', minWidth: 100,
        bgcolor: alpha(theme.palette.grey[50], 0.7),
        cursor: 'default',
      }}
    >
      <Draw sx={{ fontSize: 13, color: 'text.disabled' }} />
      <Typography fontSize={11} color="text.disabled" fontStyle="italic">
        {hint || 'Signature'}
      </Typography>
    </Box>
  );
}

// ── Number input with optional unit ──────────────────────────────────────────

function NumberInput({ hint, unit }: { hint?: string; unit?: string }) {
  const theme = useTheme();
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.25,
        mx: 0.5, verticalAlign: 'middle',
      }}
    >
      <Tooltip title={hint || 'Enter numeric value'} placement="top">
        <Box
          component="input"
          type="number"
          placeholder="0.000"
          sx={{
            border: 'none',
            borderBottom: `2px solid ${theme.palette.primary.main}`,
            bgcolor: 'transparent',
            outline: 'none',
            width: 72, px: 0.5, py: 0,
            fontSize: 12, textAlign: 'right',
            color: theme.palette.primary.dark,
            lineHeight: 1.8,
            borderRadius: '2px 2px 0 0',
            '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.04) },
            '&:focus': { bgcolor: alpha(theme.palette.primary.main, 0.06) },
          }}
        />
      </Tooltip>
      {unit && (
        <Typography
          component="span"
          fontSize={11}
          fontWeight={500}
          sx={{ color: 'text.secondary', ml: 0.25 }}
        >
          {unit}
        </Typography>
      )}
    </Box>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Returns rows array from either the old array format or new object { rows: [] } format
function extractRows(tableData: any): any[] {
  if (Array.isArray(tableData)) return tableData;
  if (tableData && Array.isArray(tableData.rows)) return tableData.rows;
  return [];
}

// Returns true when preceding text ends with "Remarks" label
function isRemarksContext(precedingText: string): boolean {
  return /remarks?\s*[:\-]?\s*$/i.test(precedingText.trim());
}

// Renders the right widget for a FIELD part based on fieldType
function FieldWidget({ field, precedingText = '' }: { field: any; precedingText?: string }) {
  const ft = (field.fieldType ?? '').toUpperCase();
  const hint = field.label?.trim() || field.placeholderText || undefined;
  const unit = field.defaultUnit;

  if (ft === 'INSTRUMENT' || ft === 'INSTRUMENT_SELECTOR') return <InstrumentSelect hint={hint} />;
  if (ft === 'CHEMICAL'   || ft === 'CHEMICAL_SELECTOR')   return <ChemicalSelect hint={hint} />;
  if (ft === 'SIGNATURE')   return <SignatureField hint={hint} />;
  if (ft === 'NUMBER' || ft === 'RESULT')                  return <NumberInput hint={hint} unit={unit} />;
  if (ft === 'TEXTAREA' || ft === 'ELN' || isRemarksContext(precedingText)) return <RemarksWidget />;
  return <BlankWidget hint={hint} />;
}

// ── Renders raw text, replacing blanks with widgets ──────────────────────────

const BLANK_RE = /_{2,}|-{3,}/g;

function TextWithBlanks({ text, precedingText = '' }: { text: string; precedingText?: string }) {
  const segments: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  let accumulated = precedingText;

  BLANK_RE.lastIndex = 0;
  while ((match = BLANK_RE.exec(text)) !== null) {
    const before = text.slice(last, match.index);
    if (before) {
      accumulated += before;
      segments.push(
        <Box key={key++} component="span" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'text.primary' }}>
          {before}
        </Box>
      );
    }
    if (isRemarksContext(accumulated)) {
      segments.push(<RemarksWidget key={key++} />);
    } else {
      segments.push(<BlankWidget key={key++} />);
    }
    last = BLANK_RE.lastIndex;
  }
  if (last < text.length) {
    segments.push(
      <Box key={key++} component="span" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'text.primary' }}>
        {text.slice(last)}
      </Box>
    );
  }
  return <>{segments}</>;
}

// ── Renders block parts (TEXT + FIELD) inline ─────────────────────────────────

function PartsLine({ parts, precedingText = '' }: { parts: any[]; precedingText?: string }) {
  let accumulated = precedingText;
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'TEXT' && part.value) {
          const node = <TextWithBlanks key={i} text={part.value} precedingText={accumulated} />;
          accumulated += part.value;
          return node;
        }
        if (part.type === 'FIELD' && part.field) {
          const node = <FieldWidget key={i} field={part.field} precedingText={accumulated} />;
          accumulated += ` [${part.field.label ?? 'field'}] `;
          return node;
        }
        return null;
      })}
    </>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

interface Props {
  blocks?: any[];
  procedureText?: string;
}

export default function ProcedureBlockPreview({ blocks, procedureText }: Props) {
  const theme = useTheme();

  // ── Raw-text fallback ──────────────────────────────────────────────────────
  if (!blocks || blocks.length === 0) {
    if (!procedureText) return null;
    return (
      <Box sx={{ lineHeight: 2.4, fontSize: 13 }}>
        {procedureText.split('\n').map((line, i) => (
          <Box key={i} component="div" sx={{ mb: 0.25 }}>
            <TextWithBlanks text={line} />
          </Box>
        ))}
      </Box>
    );
  }

  // ── Block rendering ────────────────────────────────────────────────────────
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {blocks.map((block, bi) => {
        const blockType: string = block.blockType ?? '';
        const sentences: any[] = Array.isArray(block.sentences) ? block.sentences : [];

        if (blockType === 'FORMULA') {
          const textVal = sentences
            .flatMap((s: any) => (s.parts ?? []))
            .filter((p: any) => p.type === 'TEXT')
            .map((p: any) => p.value)
            .join('');
          return (
            <Box
              key={block.blockId ?? bi}
              sx={{
                px: 1.5, py: 0.75, borderRadius: 1,
                bgcolor: alpha(theme.palette.info.main, 0.06),
                border: `1px solid ${alpha(theme.palette.info.main, 0.25)}`,
                display: 'flex', alignItems: 'center', gap: 1,
              }}
            >
              <Functions sx={{ fontSize: 15, color: 'info.main', flexShrink: 0 }} />
              <Box component="span" sx={{ fontFamily: 'monospace', color: 'info.dark', fontWeight: 600, fontSize: 12, wordBreak: 'break-all' }}>
                {textVal}
              </Box>
            </Box>
          );
        }

        if (blockType === 'PASS_LIMIT') {
          const limitText = block.title
            ?? sentences.flatMap((s: any) => (s.parts ?? []).map((p: any) => p.value ?? '')).join('');
          return (
            <Box
              key={block.blockId ?? bi}
              sx={{
                px: 1.5, py: 0.5, borderRadius: 1,
                bgcolor: alpha(theme.palette.warning.main, 0.07),
                border: `1px solid ${alpha(theme.palette.warning.main, 0.3)}`,
                display: 'flex', alignItems: 'baseline', gap: 1,
              }}
            >
              <Box component="span" sx={{ fontSize: 11, fontWeight: 700, color: 'warning.dark', flexShrink: 0 }}>Spec Limit:</Box>
              <Box component="span" sx={{ fontSize: 12, color: 'warning.dark' }}>{limitText}</Box>
            </Box>
          );
        }

        if (blockType === 'TABLE' && block.table) {
          const rows = extractRows(block.table);
          const caption = block.table?.caption ?? block.title;
          return (
            <Box key={block.blockId ?? bi} sx={{ borderRadius: 1, overflow: 'hidden', border: `1px solid ${theme.palette.divider}` }}>
              <Box sx={{ px: 1.5, py: 0.5, bgcolor: alpha(theme.palette.grey[500], 0.06), display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <TableChart sx={{ fontSize: 13, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontSize: 11, fontWeight: 700, color: 'text.secondary' }}>
                  {caption || 'Table'}
                </Box>
              </Box>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <Box component="tbody">
                  {rows.map((row: any, ri: number) => {
                    const isHeader = row.rowType === 'HEADER' || (ri === 0 && !row.rowType);
                    return (
                      <Box
                        component="tr" key={row.rowNo ?? ri}
                        sx={{ '&:nth-of-type(even)': { bgcolor: alpha(theme.palette.grey[500], 0.025) } }}
                      >
                        {(row.cells ?? []).map((cell: any, ci: number) => (
                          <Box
                            component={isHeader ? 'th' : 'td'}
                            key={cell.cellId ?? ci}
                            rowSpan={cell.rowSpan ?? 1}
                            colSpan={cell.colSpan ?? 1}
                            sx={{
                              px: 1.5, py: 0.6,
                              border: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
                              fontWeight: isHeader ? 700 : 400,
                              bgcolor: isHeader ? alpha(theme.palette.primary.main, 0.05) : 'transparent',
                              textAlign: 'left', verticalAlign: 'middle', lineHeight: 2.4,
                              fontSize: isHeader ? 11 : 12,
                              color: isHeader ? 'text.secondary' : 'text.primary',
                              letterSpacing: isHeader ? 0.3 : 0,
                            }}
                          >
                            <PartsLine parts={cell.parts ?? []} />
                          </Box>
                        ))}
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Box>
          );
        }

        // PARAGRAPH / NOTE / RESULT / fallthrough
        const isNote   = blockType === 'NOTE';
        const isResult = blockType === 'RESULT';

        return (
          <Box
            key={block.blockId ?? bi}
            sx={{
              pl: (isNote || isResult) ? 1.5 : 0,
              py: (isNote || isResult) ? 0.25 : 0,
              borderLeft: isNote
                ? `3px solid ${theme.palette.warning.light}`
                : isResult ? `3px solid ${theme.palette.success.light}` : 'none',
              bgcolor: isNote
                ? alpha(theme.palette.warning.main, 0.04)
                : isResult ? alpha(theme.palette.success.main, 0.03) : 'transparent',
              borderRadius: (isNote || isResult) ? '0 4px 4px 0' : 0,
              lineHeight: 2.4,
            }}
          >
            {sentences.map((sentence: any, si: number) => (
              <React.Fragment key={si}>
                <PartsLine parts={sentence.parts ?? []} />
                {si < sentences.length - 1 && <br />}
              </React.Fragment>
            ))}
          </Box>
        );
      })}
    </Box>
  );
}
