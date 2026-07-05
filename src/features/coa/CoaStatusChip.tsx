import { Chip } from '@mui/material';
import type { CoaStatus } from '../../api/coaApi';

const STATUS_MAP: Record<CoaStatus, { label: string; color: string; bg: string }> = {
  DRAFT:              { label: 'Draft',           color: '#546e7a', bg: 'rgba(84,110,122,0.1)'  },
  QA_REVIEW_PENDING:  { label: 'QA Review',       color: '#b76e00', bg: 'rgba(183,110,0,0.1)'  },
  APPROVED:           { label: 'Approved',         color: '#1b7a45', bg: 'rgba(27,122,69,0.1)'  },
  REJECTED:           { label: 'Rejected',         color: '#c62828', bg: 'rgba(198,40,40,0.1)'  },
  RELEASED:           { label: 'Released',         color: '#1565c0', bg: 'rgba(21,101,192,0.1)' },
  SUPERSEDED:         { label: 'Superseded',       color: '#6a1b9a', bg: 'rgba(106,27,154,0.1)' },
  CANCELLED:          { label: 'Cancelled',        color: '#757575', bg: 'rgba(117,117,117,0.1)'},
};

interface CoaStatusChipProps {
  status: CoaStatus;
  size?: 'small' | 'medium';
}

export default function CoaStatusChip({ status, size = 'small' }: CoaStatusChipProps) {
  const cfg = STATUS_MAP[status] ?? { label: status, color: '#546e7a', bg: 'rgba(84,110,122,0.1)' };
  return (
    <Chip
      label={cfg.label}
      size={size}
      sx={{
        fontWeight: 700,
        fontSize: size === 'small' ? 10 : 12,
        letterSpacing: 0.4,
        height: size === 'small' ? 22 : 28,
        bgcolor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.color}30`,
      }}
    />
  );
}
