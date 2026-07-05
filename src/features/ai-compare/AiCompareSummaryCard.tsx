import { Box, Typography, Stack, Chip, alpha, useTheme, CircularProgress } from '@mui/material';
import { CheckCircle, Warning, Cancel, AccessTime, Person } from '@mui/icons-material';
import type { AiCompareIssue, AiCompareStatus, AiIssueSeverity } from '../../api/worksheetAiCompareApi';

interface AiCompareSummaryCardProps {
  score: number;
  status: AiCompareStatus;
  criticalCount: number;
  majorCount: number;
  minorCount: number;
  infoCount?: number;
  lastRunAt?: string;
  lastRunBy?: string;
  summary?: string;
}

const STATUS_CONFIG: Record<AiCompareStatus, { color: string; bgColor: string; label: string; Icon: any }> = {
  PASS:    { color: '#1b7a45', bgColor: '#e6f7ec', label: 'PASS',    Icon: CheckCircle },
  WARNING: { color: '#b76e00', bgColor: '#fff4e5', label: 'WARNING', Icon: Warning },
  FAIL:    { color: '#c62828', bgColor: '#fdecea', label: 'FAIL',    Icon: Cancel },
};

function ScoreGauge({ score, status }: { score: number; status: AiCompareStatus }) {
  const { color, bgColor } = STATUS_CONFIG[status];
  const circumference = 2 * Math.PI * 40;
  const progress = (score / 100) * circumference;

  return (
    <Box sx={{ position: 'relative', width: 100, height: 100, flexShrink: 0 }}>
      <svg width="100" height="100" viewBox="0 0 100 100">
        {/* Track */}
        <circle cx="50" cy="50" r="40" fill="none" stroke={alpha(color, 0.15)} strokeWidth="10" />
        {/* Progress */}
        <circle
          cx="50" cy="50" r="40"
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          strokeDashoffset={circumference * 0.25}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </svg>
      <Box sx={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        bgcolor: bgColor, borderRadius: '50%', m: '7px',
      }}>
        <Typography fontWeight={800} fontSize={22} lineHeight={1} sx={{ color }}>
          {score}
        </Typography>
        <Typography fontSize={9} fontWeight={700} sx={{ color, letterSpacing: 0.5, textTransform: 'uppercase' }}>
          score
        </Typography>
      </Box>
    </Box>
  );
}

function CountBadge({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
  return (
    <Box sx={{ textAlign: 'center', px: 2, py: 1, borderRadius: 2, bgcolor: bg, minWidth: 64 }}>
      <Typography fontSize={22} fontWeight={800} lineHeight={1} sx={{ color }}>{value}</Typography>
      <Typography fontSize={10} fontWeight={600} sx={{ color: alpha(color, 0.75), textTransform: 'uppercase', letterSpacing: 0.4, mt: 0.25 }}>
        {label}
      </Typography>
    </Box>
  );
}

export default function AiCompareSummaryCard({
  score, status, criticalCount, majorCount, minorCount, infoCount = 0,
  lastRunAt, lastRunBy, summary,
}: AiCompareSummaryCardProps) {
  const theme = useTheme();
  const { color, bgColor, label, Icon } = STATUS_CONFIG[status];

  return (
    <Box sx={{
      p: 3, borderRadius: 3,
      border: `1.5px solid ${alpha(color, 0.3)}`,
      bgcolor: bgColor,
    }}>
      <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" gap={2}>

        {/* Gauge */}
        <ScoreGauge score={score} status={status} />

        {/* Status + counts */}
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <Icon sx={{ fontSize: 18, color }} />
            <Chip
              label={label}
              size="small"
              sx={{ fontWeight: 800, fontSize: 11, bgcolor: alpha(color, 0.15), color, letterSpacing: 0.5 }}
            />
          </Stack>

          <Stack direction="row" spacing={1.5} flexWrap="wrap" gap={1}>
            {criticalCount > 0 && (
              <CountBadge label="Critical" value={criticalCount} color="#c62828" bg={alpha('#c62828', 0.08)} />
            )}
            <CountBadge label="Major" value={majorCount} color="#b76e00" bg={alpha('#b76e00', 0.08)} />
            <CountBadge label="Minor" value={minorCount} color="#1565c0" bg={alpha('#1565c0', 0.08)} />
            {infoCount > 0 && (
              <CountBadge label="Info" value={infoCount} color="#37474f" bg={alpha('#37474f', 0.07)} />
            )}
          </Stack>
        </Box>

        {/* Meta + summary */}
        <Box sx={{ flex: 2, minWidth: 200 }}>
          {summary && (
            <Typography fontSize={13} lineHeight={1.65} sx={{ color: alpha(color, 0.85), mb: 1.25 }}>
              {summary}
            </Typography>
          )}
          <Stack direction="row" spacing={2}>
            {lastRunBy && (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Person sx={{ fontSize: 13, color: 'text.secondary' }} />
                <Typography fontSize={11} color="text.secondary">{lastRunBy}</Typography>
              </Stack>
            )}
            {lastRunAt && (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <AccessTime sx={{ fontSize: 13, color: 'text.secondary' }} />
                <Typography fontSize={11} color="text.secondary">
                  {new Date(lastRunAt).toLocaleString()}
                </Typography>
              </Stack>
            )}
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
