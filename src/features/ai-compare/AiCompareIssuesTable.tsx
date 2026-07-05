import { useState } from 'react';
import {
  Box, Typography, Stack, Chip, alpha, useTheme,
  IconButton, TextField, InputAdornment, ToggleButtonGroup, ToggleButton,
  Tooltip, Paper,
} from '@mui/material';
import { Search, Visibility, VisibilityOff, TaskAlt } from '@mui/icons-material';
import type { AiCompareIssue, AiIssueSeverity } from '../../api/worksheetAiCompareApi';

const SEV: Record<AiIssueSeverity, { color: string; bg: string; order: number }> = {
  CRITICAL: { color: '#c62828', bg: alpha('#c62828', 0.1), order: 0 },
  MAJOR: { color: '#b76e00', bg: alpha('#b76e00', 0.1), order: 1 },
  MINOR: { color: '#1565c0', bg: alpha('#1565c0', 0.09), order: 2 },
  INFO: { color: '#37474f', bg: alpha('#37474f', 0.07), order: 3 },
};

function SeverityBadge({ severity }: { severity: AiIssueSeverity }) {
  const { color, bg } = SEV[severity] ?? SEV.INFO;

  return (
    <Chip
      label={severity}
      size="small"
      sx={{
        fontWeight: 700,
        fontSize: 10,
        letterSpacing: 0.5,
        bgcolor: bg,
        color,
        height: 20,
      }}
    />
  );
}

interface AiCompareIssuesTableProps {
  issues: AiCompareIssue[];
  onSelectIssue: (issue: AiCompareIssue) => void;
  onIgnore: (issue: AiCompareIssue) => void;
  onCreateTask: (issue: AiCompareIssue) => void;
}

export default function AiCompareIssuesTable({
  issues,
  onSelectIssue,
  onIgnore,
  onCreateTask,
}: AiCompareIssuesTableProps) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<AiIssueSeverity | 'ALL'>('ALL');
  const [showIgnored, setShowIgnored] = useState(false);

  const filtered = issues
    .filter((i) => showIgnored || !i.ignored)
    .filter((i) => severityFilter === 'ALL' || i.severity === severityFilter)
    .filter((i) => {
      if (!search) return true;

      const q = search.toLowerCase();

      return (
        (i.message ?? '').toLowerCase().includes(q) ||
        (i.location ?? '').toLowerCase().includes(q) ||
        (i.issueType ?? '').toLowerCase().includes(q) ||
        (i.suggestion ?? '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (SEV[a.severity]?.order ?? 9) - (SEV[b.severity]?.order ?? 9));

  const counts = {
    CRITICAL: 0,
    MAJOR: 0,
    MINOR: 0,
    INFO: 0,
  } as Record<AiIssueSeverity, number>;

  for (const issue of issues) {
    counts[issue.severity] = (counts[issue.severity] ?? 0) + 1;
  }

  return (
    <Box>
      <Stack
        direction="row"
        spacing={1.5}
        alignItems="center"
        sx={{ mb: 2 }}
        flexWrap="wrap"
        gap={1}
      >
        <TextField
          size="small"
          variant="outlined"
          placeholder="Search issues…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search sx={{ fontSize: 16 }} />
              </InputAdornment>
            ),
          }}
          sx={{ width: 240, '& .MuiInputBase-root': { fontSize: 13 } }}
        />

        <ToggleButtonGroup
          size="small"
          exclusive
          value={severityFilter}
          onChange={(_, v) => v && setSeverityFilter(v)}
        >
          <ToggleButton value="ALL" sx={{ fontSize: 11, px: 1.5, textTransform: 'none' }}>
            All ({issues.length})
          </ToggleButton>

          {(Object.keys(SEV) as AiIssueSeverity[])
            .filter((s) => counts[s] > 0)
            .map((s) => (
              <ToggleButton
                key={s}
                value={s}
                sx={{
                  fontSize: 11,
                  px: 1.25,
                  textTransform: 'none',
                  color: SEV[s].color,
                }}
              >
                {s} ({counts[s]})
              </ToggleButton>
            ))}
        </ToggleButtonGroup>

        <Tooltip title={showIgnored ? 'Hide ignored' : 'Show ignored'}>
          <IconButton
            size="small"
            onClick={() => setShowIgnored((v) => !v)}
            sx={{ color: showIgnored ? 'primary.main' : 'text.disabled' }}
          >
            {showIgnored ? <Visibility fontSize="small" /> : <VisibilityOff fontSize="small" />}
          </IconButton>
        </Tooltip>

        <Typography fontSize={12} color="text.secondary" sx={{ ml: 'auto' }}>
          {filtered.length} of {issues.length} issue{issues.length !== 1 ? 's' : ''}
        </Typography>
      </Stack>

      {filtered.length === 0 ? (
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <TaskAlt sx={{ fontSize: 40, color: 'success.light', mb: 1.5 }} />
          <Typography color="text.secondary" fontSize={14}>
            No issues match the current filter.
          </Typography>
        </Box>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '100px 190px 180px 1fr 80px',
              px: 2,
              py: 1,
              bgcolor: alpha(theme.palette.grey[500], 0.07),
              borderBottom: `1px solid ${theme.palette.divider}`,
            }}
          >
            {['Severity', 'Type', 'Location', 'Message', 'Actions'].map((h) => (
              <Typography
                key={h}
                fontSize={11}
                fontWeight={700}
                color="text.secondary"
                sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
              >
                {h}
              </Typography>
            ))}
          </Box>

          {filtered.map((issue, i) => (
            <Box
              key={issue.issueId ?? `${issue.issueType}-${issue.location}-${i}`}
              onClick={() => onSelectIssue(issue)}
              sx={{
                display: 'grid',
                gridTemplateColumns: '100px 190px 180px 1fr 80px',
                px: 2,
                py: 1.5,
                alignItems: 'center',
                borderBottom:
                  i < filtered.length - 1
                    ? `1px solid ${alpha(theme.palette.divider, 0.5)}`
                    : 'none',
                cursor: 'pointer',
                transition: 'background 0.12s ease',
                opacity: issue.ignored ? 0.45 : 1,
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.04) },
              }}
            >
              <Box>
                <SeverityBadge severity={issue.severity} />
              </Box>

              <Tooltip title={issue.issueType || '-'}>
                <Chip
                  size="small"
                  label={(issue.issueType || '-').replace(/_/g, ' ')}
                  sx={{
                    maxWidth: 175,
                    height: 24,
                    fontSize: 10,
                    fontWeight: 700,
                    justifyContent: 'flex-start',
                    '& .MuiChip-label': {
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  }}
                />
              </Tooltip>

              <Tooltip title={issue.location || '-'}>
                <Typography
                  fontSize={12}
                  color="text.secondary"
                  sx={{
                    maxWidth: 165,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    pr: 1,
                  }}
                >
                  {issue.location || '-'}
                </Typography>
              </Tooltip>

              <Box sx={{ pr: 1 }}>
                <Typography fontSize={12} lineHeight={1.5} sx={{ wordBreak: 'break-word' }}>
                  {issue.message}
                </Typography>

                {issue.suggestion && (
                  <Typography
                    fontSize={11}
                    color="text.secondary"
                    sx={{ mt: 0.25, fontStyle: 'italic' }}
                  >
                    Suggestion: {issue.suggestion}
                  </Typography>
                )}
              </Box>

              <Stack direction="row" spacing={0.5} onClick={(e) => e.stopPropagation()}>
                <Chip
                  label="View"
                  size="small"
                  variant="outlined"
                  onClick={() => onSelectIssue(issue)}
                  sx={{ fontSize: 10, height: 22, cursor: 'pointer' }}
                />

                {/* Enable after backend endpoints are ready */}
                {/*
                <Chip
                  label={issue.ignored ? 'Unignore' : 'Ignore'}
                  size="small"
                  variant="outlined"
                  onClick={() => onIgnore(issue)}
                  sx={{ fontSize: 10, height: 22, cursor: 'pointer', color: 'text.secondary' }}
                />

                <Chip
                  label="Task"
                  size="small"
                  variant="outlined"
                  onClick={() => onCreateTask(issue)}
                  sx={{ fontSize: 10, height: 22, cursor: 'pointer', color: 'primary.main' }}
                />
                */}
              </Stack>
            </Box>
          ))}
        </Paper>
      )}
    </Box>
  );
}