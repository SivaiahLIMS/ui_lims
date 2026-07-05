import React, { useState } from 'react';
import {
  Box, Stack, Typography, IconButton, Select, MenuItem, FormControl,
  TableCell, TableSortLabel, Tooltip,
} from '@mui/material';
import {
  FirstPage, LastPage, ChevronLeft, ChevronRight,
} from '@mui/icons-material';

// ─── TYPES ────────────────────────────────────────────────────────────────────
export type SortDir = 'asc' | 'desc';

export interface SortState {
  field: string;
  dir:   SortDir;
}

// ─── HOOK: useSortedPaginated ─────────────────────────────────────────────────
export function useSortedPaginated<T extends Record<string, any>>(
  rows:         T[],
  defaultField: string,
  defaultDir:   SortDir = 'asc',
  defaultPageSize = 25,
) {
  const [sort, setSort]           = useState<SortState>({ field: defaultField, dir: defaultDir });
  const [page, setPageRaw]        = useState(0);
  const [pageSize, setPageSizeRaw] = useState(defaultPageSize);

  function handleSort(field: string) {
    setSort((s) =>
      s.field === field ? { field, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' },
    );
    setPageRaw(0);
  }

  const sorted = [...rows].sort((a, b) => {
    const av = a[sort.field] ?? '';
    const bv = b[sort.field] ?? '';
    const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
    return sort.dir === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage   = Math.min(page, totalPages - 1);
  const paged      = sorted.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function setPage(p: number) { setPageRaw(Math.max(0, Math.min(p, totalPages - 1))); }
  function setPageSize(s: number) { setPageSizeRaw(s); setPageRaw(0); }

  return { sorted, paged, page: safePage, totalPages, pageSize, sort, setPage, setPageSize, handleSort };
}

// ─── SORTABLE TABLE CELL ─────────────────────────────────────────────────────
interface SortableCellProps {
  label:     string;
  field:     string;
  sort:      SortState;
  onSort:    (f: string) => void;
  width?:    number | string;
  align?:    'left' | 'right' | 'center';
  tooltip?:  string;
}

export function SortableCell({ label, field, sort, onSort, width, align, tooltip }: SortableCellProps) {
  const active = sort.field === field;
  const cell = (
    <TableCell
      sortDirection={active ? sort.dir : false}
      sx={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', width, cursor: 'pointer', userSelect: 'none' }}
      align={align}
    >
      <TableSortLabel
        active={active}
        direction={active ? sort.dir : 'asc'}
        onClick={() => onSort(field)}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
  return tooltip ? <Tooltip title={tooltip} placement="top">{cell}</Tooltip> : cell;
}

// ─── PAGINATION BAR ───────────────────────────────────────────────────────────
interface PaginationBarProps {
  page:          number;
  pageSize:      number;
  totalPages:    number;
  total:         number;
  onPage:        (p: number) => void;
  onPageSize:    (s: number) => void;
  /** Optional: first/last code on page for code-range indicator */
  firstCode?:    string;
  lastCode?:     string;
  entityLabel?:  string;
}

export function PaginationBar({
  page, pageSize, totalPages, total,
  onPage, onPageSize,
  firstCode, lastCode, entityLabel = 'records',
}: PaginationBarProps) {
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to   = Math.min((page + 1) * pageSize, total);

  return (
    <Box sx={{
      px: 2, py: 1.25,
      borderTop: 1, borderColor: 'divider',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      bgcolor: 'background.paper', flexShrink: 0,
    }}>
      {/* Left: range indicator */}
      <Stack direction="row" spacing={1.5} alignItems="center">
        {firstCode && lastCode && firstCode !== lastCode ? (
          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main', bgcolor: 'primary.50', px: 1, py: 0.25, borderRadius: 1 }}>
            {firstCode} — {lastCode}
          </Typography>
        ) : firstCode ? (
          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'primary.main', bgcolor: 'primary.50', px: 1, py: 0.25, borderRadius: 1 }}>
            {firstCode}
          </Typography>
        ) : null}
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {from}–{to} of <strong>{total}</strong> {entityLabel}
        </Typography>
      </Stack>

      {/* Right: page size + nav */}
      <Stack direction="row" spacing={1} alignItems="center">
        <FormControl size="small" sx={{ minWidth: 90 }}>
          <Select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            sx={{ fontSize: 12, height: 30 }}
            MenuProps={{ PaperProps: { style: { maxHeight: 208 } } }}
          >
            {[10, 25, 50, 100].map((n) => (
              <MenuItem key={n} value={n} sx={{ fontSize: 12 }}>{n} / page</MenuItem>
            ))}
          </Select>
        </FormControl>

        <Stack direction="row" alignItems="center" spacing={0}>
          <IconButton size="small" disabled={page === 0} onClick={() => onPage(0)}>
            <FirstPage sx={{ fontSize: 16 }} />
          </IconButton>
          <IconButton size="small" disabled={page === 0} onClick={() => onPage(page - 1)}>
            <ChevronLeft sx={{ fontSize: 16 }} />
          </IconButton>
          <Typography variant="caption" sx={{ px: 1.5, whiteSpace: 'nowrap', fontWeight: 600 }}>
            {page + 1} / {totalPages}
          </Typography>
          <IconButton size="small" disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>
            <ChevronRight sx={{ fontSize: 16 }} />
          </IconButton>
          <IconButton size="small" disabled={page >= totalPages - 1} onClick={() => onPage(totalPages - 1)}>
            <LastPage sx={{ fontSize: 16 }} />
          </IconButton>
        </Stack>
      </Stack>
    </Box>
  );
}

// ─── BREADCRUMB NAV ───────────────────────────────────────────────────────────
interface BreadcrumbNavProps {
  module:   string;
  section:  string;
  moduleHref?: string;
}

export function ModuleBreadcrumb({ module, section, moduleHref }: BreadcrumbNavProps) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
      <Typography variant="caption" sx={{ color: moduleHref ? 'primary.main' : 'text.disabled', fontWeight: 600,
        cursor: moduleHref ? 'pointer' : 'default', '&:hover': moduleHref ? { textDecoration: 'underline' } : {} }}>
        {module}
      </Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>›</Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
        {section}
      </Typography>
    </Stack>
  );
}
