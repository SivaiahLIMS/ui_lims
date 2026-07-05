import React, { RefObject } from 'react';
import {
  Box, Typography, Stack, Chip, alpha, useTheme, Divider,
} from '@mui/material';
import { Functions, TableChart } from '@mui/icons-material';
import FieldRenderer from '../../features/worksheet-preview/components/FieldRenderer';
import type { WorksheetDraftValue, FieldContext } from '../../features/worksheet-preview/types/worksheetDraft.types';

// Re-export types so existing import sites keep working
export type { WorksheetDraftValue };

interface WorksheetRendererProps {
  mode: 'readonly' | 'interactive';
  tests: any[];
  fieldValues: Record<string, WorksheetDraftValue>;
  onFieldClick?: (field: any, context: FieldContext) => void;
  highlight?: string;
  highlightRef?: RefObject<HTMLDivElement | null>;
}

// ── PartsRenderer ─────────────────────────────────────────────────────────────

interface PartsRendererProps {
  parts: any[];
  mode: 'readonly' | 'interactive';
  fieldValues: Record<string, WorksheetDraftValue>;
  context: FieldContext;
  onFieldClick?: (field: any, context: FieldContext) => void;
}

function PartsRenderer({ parts, mode, fieldValues, context, onFieldClick }: PartsRendererProps) {
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'TEXT') {
          return (
            <Box key={i} component="span" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 2.2 }}>
              {part.value}
            </Box>
          );
        }
        if (part.type === 'FIELD' && part.field) {
          return (
            <FieldRenderer
              key={part.field.fieldId ?? i}
              field={part.field}
              mode={mode}
              value={fieldValues[part.field.fieldId]}
              context={context}
              onClick={onFieldClick ?? (() => {})}
            />
          );
        }
        return null;
      })}
    </>
  );
}

// ── BlockRenderer ─────────────────────────────────────────────────────────────

function extractRows(tableData: any): any[] {
  if (Array.isArray(tableData)) return tableData;
  if (tableData && Array.isArray(tableData.rows)) return tableData.rows;
  return [];
}

interface BlockRendererProps {
  block: any;
  mode: 'readonly' | 'interactive';
  fieldValues: Record<string, WorksheetDraftValue>;
  testId: string;
  onFieldClick?: (field: any, context: FieldContext) => void;
  isHighlighted?: boolean;
  highlightRef?: RefObject<HTMLDivElement | null>;
}

function BlockRenderer({ block, mode, fieldValues, testId, onFieldClick, isHighlighted: blockHighlighted, highlightRef }: BlockRendererProps) {
  const theme = useTheme();
  const blockType: string = block.blockType ?? '';
  const blockId: string = block.blockId ?? '';
  const sentences: any[] = Array.isArray(block.sentences) ? block.sentences : [];
  const baseCtx: FieldContext = { testId, blockId };

  const highlightSx = blockHighlighted ? {
    outline: `2px solid ${theme.palette.warning.main}`,
    borderRadius: 1.5,
    bgcolor: alpha(theme.palette.warning.main, 0.06),
  } : {};

  if (blockType === 'FORMULA') {
    const text = sentences.flatMap((s) => s.parts ?? []).filter((p) => p.type === 'TEXT').map((p) => p.value).join('');
    return (
      <Box sx={{ px: 1.5, py: 0.75, borderRadius: 1, bgcolor: alpha(theme.palette.info.main, 0.06), border: `1px solid ${alpha(theme.palette.info.main, 0.25)}`, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Functions sx={{ fontSize: 15, color: 'info.main', flexShrink: 0 }} />
        <Box component="span" sx={{ fontFamily: 'monospace', color: 'info.dark', fontWeight: 600, fontSize: 12, wordBreak: 'break-all' }}>
          {text}
        </Box>
      </Box>
    );
  }

  if (blockType === 'PASS_LIMIT') {
    const limitText = block.title ?? sentences.flatMap((s) => (s.parts ?? []).map((p: any) => p.value ?? '')).join('');
    return (
      <Box sx={{ px: 1.5, py: 0.5, borderRadius: 1, bgcolor: alpha(theme.palette.warning.main, 0.07), border: `1px solid ${alpha(theme.palette.warning.main, 0.3)}`, display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Box component="span" sx={{ fontSize: 11, fontWeight: 700, color: 'warning.dark', flexShrink: 0 }}>Spec Limit:</Box>
        <Box component="span" sx={{ fontSize: 12, color: 'warning.dark' }}>{limitText}</Box>
      </Box>
    );
  }

  if (blockType === 'TABLE' && block.table) {
    const rows = extractRows(block.table);
    const tableId = block.table?.tableId ?? blockId;
    const caption = block.table?.caption ?? block.title;
    return (
      <Box
        ref={blockHighlighted ? (el: HTMLDivElement | null) => { if (highlightRef) (highlightRef as any).current = el; } : undefined}
        sx={{ borderRadius: 1, overflow: 'hidden', border: `1px solid ${theme.palette.divider}`, my: 0.5, ...highlightSx }}
      >
        <Box sx={{ px: 1.5, py: 0.5, bgcolor: alpha(theme.palette.grey[500], 0.07), display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TableChart sx={{ fontSize: 13, color: 'text.secondary' }} />
          <Box component="span" sx={{ fontSize: 11, fontWeight: 700, color: 'text.secondary' }}>{caption || 'Table'}</Box>
        </Box>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <Box component="tbody">
            {rows.map((row: any, ri: number) => {
              const isHeader = row.rowType === 'HEADER' || (ri === 0 && !row.rowType);
              const rowId = `${tableId}-R${row.rowNo ?? ri + 1}`;
              return (
                <Box component="tr" key={row.rowNo ?? ri} sx={{ '&:nth-of-type(even)': { bgcolor: alpha(theme.palette.grey[500], 0.025) } }}>
                  {(row.cells ?? []).map((cell: any, ci: number) => {
                    const cellCtx: FieldContext = { testId, blockId, tableId, rowId, cellId: cell.cellId ?? String(ci) };
                    return (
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
                          textAlign: 'left', verticalAlign: 'middle', lineHeight: 2.2,
                          fontSize: isHeader ? 11 : 12,
                          color: isHeader ? 'text.secondary' : 'text.primary',
                          letterSpacing: isHeader ? 0.3 : 0,
                        }}
                      >
                        <PartsRenderer parts={cell.parts ?? []} mode={mode} fieldValues={fieldValues} context={cellCtx} onFieldClick={onFieldClick} />
                      </Box>
                    );
                  })}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  }

  const isNote = blockType === 'NOTE';
  const isResult = blockType === 'RESULT';
  return (
    <Box
      ref={blockHighlighted ? (el: HTMLDivElement | null) => { if (highlightRef) (highlightRef as any).current = el; } : undefined}
      sx={{
        pl: (isNote || isResult) ? 1.5 : 0,
        py: (isNote || isResult) ? 0.25 : 0,
        borderLeft: isNote ? `3px solid ${theme.palette.warning.light}` : isResult ? `3px solid ${theme.palette.success.light}` : 'none',
        bgcolor: isNote ? alpha(theme.palette.warning.main, 0.04) : isResult ? alpha(theme.palette.success.main, 0.03) : 'transparent',
        borderRadius: (isNote || isResult) ? '0 4px 4px 0' : 0,
        lineHeight: 2.2,
        ...highlightSx,
      }}
    >
      {sentences.map((sentence, si) => (
        <React.Fragment key={si}>
          <PartsRenderer parts={sentence.parts ?? []} mode={mode} fieldValues={fieldValues} context={baseCtx} onFieldClick={onFieldClick} />
          {si < sentences.length - 1 && <br />}
        </React.Fragment>
      ))}
    </Box>
  );
}

// ── WorksheetRenderer ─────────────────────────────────────────────────────────

export default function WorksheetRenderer({ mode, tests, fieldValues, onFieldClick, highlight, highlightRef }: WorksheetRendererProps) {
  const theme = useTheme();
  const sorted = [...tests].sort((a, b) => (a.orderNo ?? 0) - (b.orderNo ?? 0));

  // Loosely match highlight string against a candidate string (case-insensitive substring)
  const isHighlighted = (candidate: string) => {
    if (!highlight) return false;
    const h = highlight.toLowerCase();
    const c = candidate.toLowerCase();
    return c.includes(h) || h.includes(c);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
      {sorted.map((test, ti) => {
        const blocks: any[] = Array.isArray(test.blocks) ? test.blocks : [];
        const testId = `T${test.testNo ?? ti + 1}`;
        const testMatches = isHighlighted(test.testName ?? '');
        return (
          <Box
            key={test.testNo ?? ti}
            ref={testMatches ? (el) => { if (highlightRef) (highlightRef as any).current = el; } : undefined}
            sx={testMatches ? {
              outline: `2px solid ${theme.palette.warning.main}`,
              borderRadius: 1,
              animation: 'pulse-highlight 1.5s ease-out',
              '@keyframes pulse-highlight': {
                '0%': { outlineColor: theme.palette.warning.main, bgcolor: alpha(theme.palette.warning.main, 0.12) },
                '100%': { outlineColor: alpha(theme.palette.warning.main, 0.4), bgcolor: 'transparent' },
              },
            } : {}}
          >
            <Box sx={{
              position: 'sticky', top: 0, zIndex: 1,
              px: 2, py: 1,
              bgcolor: mode === 'readonly'
                ? alpha(theme.palette.grey[500], 0.06)
                : alpha(theme.palette.primary.main, 0.04),
              borderBottom: `2px solid ${mode === 'readonly'
                ? alpha(theme.palette.grey[500], 0.15)
                : alpha(theme.palette.primary.main, 0.15)}`,
            }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Chip
                  label={`${test.testNo ?? ti + 1}`}
                  size="small"
                  sx={{
                    height: 20, fontSize: 10, fontWeight: 700, minWidth: 28,
                    bgcolor: mode === 'readonly'
                      ? alpha(theme.palette.grey[600], 0.12)
                      : alpha(theme.palette.primary.main, 0.12),
                    color: mode === 'readonly' ? 'text.secondary' : 'primary.main',
                  }}
                />
                <Typography variant="subtitle2" fontWeight={700} fontSize={13}
                  color={mode === 'readonly' ? 'text.primary' : 'primary.dark'}>
                  {test.testName ?? `Test ${ti + 1}`}
                </Typography>
              </Stack>
            </Box>

            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {blocks.length === 0
                ? <Typography fontSize={12} color="text.disabled" fontStyle="italic">No content blocks.</Typography>
                : blocks.map((block, bi) => {
                    const blockLabel = block.title ?? block.table?.caption ?? block.blockId ?? '';
                    const blockHit = isHighlighted(blockLabel) || isHighlighted(block.blockId ?? '');
                    return (
                      <BlockRenderer
                        key={block.blockId ?? bi}
                        block={block}
                        mode={mode}
                        fieldValues={fieldValues}
                        testId={testId}
                        onFieldClick={mode === 'interactive' ? onFieldClick : undefined}
                        isHighlighted={blockHit}
                        highlightRef={blockHit ? highlightRef : undefined}
                      />
                    );
                  })
              }
            </Box>

            {ti < sorted.length - 1 && <Divider />}
          </Box>
        );
      })}
    </Box>
  );
}
