import { Box, Typography, Divider, Stack, alpha, Table, TableHead, TableRow, TableCell, TableBody } from '@mui/material';
import { QrCode2, VerifiedUser } from '@mui/icons-material';
import type { CoaResponse, CoaStatus } from '../../api/coaApi';

// ── Watermark ─────────────────────────────────────────────────────────────────

const WATERMARK: Partial<Record<CoaStatus, string>> = {
  DRAFT: 'DRAFT',
  QA_REVIEW_PENDING: 'QA REVIEW',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

function Watermark({ status }: { status: CoaStatus }) {
  const text = WATERMARK[status];
  if (!text) return null;
  const colors: Record<string, string> = {
    DRAFT: 'rgba(100,100,100,0.08)',
    QA_REVIEW_PENDING: 'rgba(183,110,0,0.08)',
    REJECTED: 'rgba(198,40,40,0.08)',
    CANCELLED: 'rgba(100,100,100,0.08)',
  };
  return (
    <Box sx={{
      position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 0,
    }}>
      <Typography sx={{
        transform: 'rotate(-35deg)',
        fontSize: 96, fontWeight: 900, color: colors[status] ?? 'rgba(100,100,100,0.07)',
        userSelect: 'none', letterSpacing: 8, whiteSpace: 'nowrap',
      }}>
        {text}
      </Typography>
    </Box>
  );
}

// ── Label / Value row ─────────────────────────────────────────────────────────

function LabelValue({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
      <Typography fontSize={11} fontWeight={700} color="text.secondary" sx={{ minWidth: 120, textTransform: 'uppercase', letterSpacing: 0.3 }}>
        {label}:
      </Typography>
      <Typography fontSize={12} color="text.primary">{value ?? '—'}</Typography>
    </Box>
  );
}

// ── Conclusion logic ──────────────────────────────────────────────────────────

function conclusion(coa: CoaResponse): { text: string; color: string } {
  if (!coa.results?.length) return { text: 'No test results on record.', color: '#546e7a' };
  const hasFail = coa.results.some((r) => r.status === 'FAIL');
  if (hasFail) return { text: 'This batch does NOT comply with the specified requirements.', color: '#c62828' };
  return { text: 'This batch complies with the specified requirements and is released for use.', color: '#1b7a45' };
}

// ── Main document ─────────────────────────────────────────────────────────────

interface CoaPreviewDocumentProps {
  coa: CoaResponse;
  companyName?: string;
  companyAddress?: string;
}

export default function CoaPreviewDocument({
  coa,
  companyName = 'Sivaya Laboratories Pvt. Ltd.',
  companyAddress = '123 Science Park, Hyderabad — 500 032, India',
}: CoaPreviewDocumentProps) {
  const sorted = [...(coa.results ?? [])].sort((a, b) => (a.sequenceNo ?? 0) - (b.sequenceNo ?? 0));
  const { text: conclusionText, color: conclusionColor } = conclusion(coa);

  return (
    <Box
      id="coa-print-area"
      sx={{
        position: 'relative',
        maxWidth: 860,
        mx: 'auto',
        bgcolor: '#fff',
        border: '1px solid #ddd',
        borderRadius: 2,
        overflow: 'hidden',
        fontFamily: '"Inter", "Segoe UI", sans-serif',
        color: '#1a1a1a',
        p: 0,
      }}
    >
      <Watermark status={coa.status} />

      {/* ── Company header ───────────────────────────────────────────────────── */}
      <Box sx={{
        position: 'relative', zIndex: 1,
        bgcolor: '#0d2b45',
        px: 5, py: 3,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <Box>
          <Typography sx={{ color: '#fff', fontSize: 18, fontWeight: 800, letterSpacing: 0.5 }}>
            {companyName}
          </Typography>
          <Typography sx={{ color: 'rgba(255,255,255,0.65)', fontSize: 11, mt: 0.25 }}>
            {companyAddress}
          </Typography>
        </Box>
        <Box sx={{
          bgcolor: 'rgba(255,255,255,0.12)',
          px: 2, py: 1, borderRadius: 1,
          border: '1px solid rgba(255,255,255,0.2)',
          textAlign: 'right',
        }}>
          <Typography sx={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, textTransform: 'uppercase', letterSpacing: 1 }}>Version</Typography>
          <Typography sx={{ color: '#fff', fontWeight: 800, fontSize: 18, lineHeight: 1 }}>{coa.version}</Typography>
        </Box>
      </Box>

      {/* ── COA title bar ────────────────────────────────────────────────────── */}
      <Box sx={{
        position: 'relative', zIndex: 1,
        bgcolor: '#f0f4f8',
        borderBottom: '2px solid #0d2b45',
        px: 5, py: 1.5,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#0d2b45', letterSpacing: 0.5, textTransform: 'uppercase' }}>
          Certificate of Analysis
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography sx={{ fontSize: 11, color: '#546e7a', fontWeight: 600 }}>COA No:</Typography>
          <Typography sx={{ fontSize: 14, fontWeight: 800, color: '#0d2b45', fontFamily: 'monospace' }}>
            {coa.coaNo}
          </Typography>
        </Stack>
      </Box>

      {/* ── Body ─────────────────────────────────────────────────────────────── */}
      <Box sx={{ position: 'relative', zIndex: 1, px: 5, py: 3 }}>

        {/* Product / Sample details — 2 columns */}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, mb: 3 }}>
          <Box sx={{ p: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 1.5 }}>
            <Typography fontSize={11} fontWeight={800} color="#0d2b45" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, mb: 1.25 }}>
              Product Details
            </Typography>
            <LabelValue label="Product Name" value={coa.productName} />
            <LabelValue label="Batch No" value={coa.batchNo} />
            <LabelValue label="Sample No" value={coa.sampleNo} />
            <LabelValue label="AR No" value={coa.arNo} />
          </Box>
          <Box sx={{ p: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 1.5 }}>
            <Typography fontSize={11} fontWeight={800} color="#0d2b45" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, mb: 1.25 }}>
              Date Details
            </Typography>
            <LabelValue label="Mfg. Date" value={coa.mfgDate} />
            <LabelValue label="Exp. Date" value={coa.expDate} />
            <LabelValue label="Analysis Date" value={coa.analysisDate} />
            <LabelValue label="Release Date" value={coa.releaseDate} />
          </Box>
        </Box>

        {/* Test results */}
        <Typography fontSize={11} fontWeight={800} color="#0d2b45" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, mb: 1.25 }}>
          Test Results
        </Typography>
        <Box sx={{ mb: 3, border: '1px solid #e2e8f0', borderRadius: 1.5, overflow: 'hidden' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#f0f4f8' }}>
                {['#', 'Test / Parameter', 'Method', 'Specification', 'Result', 'Unit', 'Status'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 10, color: '#546e7a', textTransform: 'uppercase', letterSpacing: 0.4, py: 1, borderColor: '#e2e8f0' }}>
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} sx={{ textAlign: 'center', py: 3, fontSize: 12, color: '#999', fontStyle: 'italic' }}>
                    No test results recorded.
                  </TableCell>
                </TableRow>
              ) : sorted.map((row, i) => (
                <TableRow key={row.id ?? i} sx={{ '&:last-child td': { borderBottom: 0 }, bgcolor: row.status === 'FAIL' ? alpha('#c62828', 0.03) : 'transparent' }}>
                  <TableCell sx={{ fontSize: 11, color: '#546e7a', py: 0.75, borderColor: '#f0f0f0' }}>{row.sequenceNo ?? i + 1}</TableCell>
                  <TableCell sx={{ fontSize: 12, fontWeight: 600, py: 0.75, borderColor: '#f0f0f0' }}>{row.testName}</TableCell>
                  <TableCell sx={{ fontSize: 11, fontFamily: 'monospace', color: '#546e7a', py: 0.75, borderColor: '#f0f0f0' }}>{row.methodNo ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 11, py: 0.75, borderColor: '#f0f0f0' }}>{row.specification ?? '—'}</TableCell>
                  <TableCell sx={{ fontSize: 12, fontWeight: row.status === 'FAIL' ? 700 : 400, color: row.status === 'FAIL' ? '#c62828' : '#1a1a1a', py: 0.75, borderColor: '#f0f0f0' }}>
                    {row.resultValue ?? '—'}
                  </TableCell>
                  <TableCell sx={{ fontSize: 11, color: '#546e7a', py: 0.75, borderColor: '#f0f0f0' }}>{row.resultUnit ?? '—'}</TableCell>
                  <TableCell sx={{ py: 0.75, borderColor: '#f0f0f0' }}>
                    {row.status ? (
                      <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: 1, fontSize: 10, fontWeight: 700,
                        bgcolor: row.status === 'PASS' ? 'rgba(27,122,69,0.1)' : row.status === 'FAIL' ? 'rgba(198,40,40,0.1)' : 'rgba(84,110,122,0.1)',
                        color: row.status === 'PASS' ? '#1b7a45' : row.status === 'FAIL' ? '#c62828' : '#546e7a',
                      }}>{row.status}</Box>
                    ) : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>

        {/* Conclusion */}
        <Box sx={{ mb: 3, p: 2, border: `1px solid ${conclusionColor}30`, borderRadius: 1.5, bgcolor: `${conclusionColor}08` }}>
          <Typography fontSize={11} fontWeight={800} color={conclusionColor} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, mb: 0.5 }}>
            Conclusion
          </Typography>
          <Typography fontSize={12} color={conclusionColor} lineHeight={1.6}>{conclusionText}</Typography>
        </Box>

        {/* Approver + QR row */}
        <Box sx={{ display: 'grid', gridTemplateColumns: coa.qrPayload ? '1fr auto' : '1fr', gap: 3, mb: 2 }}>
          <Box>
            <Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 1.5 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <VerifiedUser sx={{ fontSize: 14, color: '#0d2b45' }} />
                <Typography fontSize={11} fontWeight={800} color="#0d2b45" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Authorisation
                </Typography>
              </Stack>
              {coa.approvedByName ? (
                <Box>
                  <Box sx={{ mt: 2, mb: 1, width: 140, borderBottom: '1px solid #999', pb: 0.5 }} />
                  <Typography fontSize={11} fontWeight={600}>{coa.approvedByName}</Typography>
                  <Typography fontSize={10} color="text.secondary">QA Manager</Typography>
                  <Typography fontSize={10} color="text.secondary">{coa.approvedAt ? new Date(coa.approvedAt).toLocaleDateString() : ''}</Typography>
                </Box>
              ) : (
                <Typography fontSize={11} color="text.disabled" fontStyle="italic">Pending approval</Typography>
              )}
            </Box>
          </Box>

          {/* QR payload */}
          {coa.qrPayload && (
            <Box sx={{ p: 2, border: '1px solid #e2e8f0', borderRadius: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <QrCode2 sx={{ fontSize: 14, color: '#0d2b45' }} />
                <Typography fontSize={10} fontWeight={700} color="#546e7a" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Verify
                </Typography>
              </Stack>
              <Box sx={{
                width: 80, height: 80, bgcolor: '#f8fafc', border: '1px solid #e2e8f0',
                display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 1,
              }}>
                <Typography sx={{ fontSize: 7, fontFamily: 'monospace', textAlign: 'center', wordBreak: 'break-all', color: '#333', px: 0.5 }}>
                  {coa.qrPayload.substring(0, 48)}{coa.qrPayload.length > 48 ? '…' : ''}
                </Typography>
              </Box>
              <Typography fontSize={9} color="text.secondary">Scan to verify</Typography>
            </Box>
          )}
        </Box>

        {/* Footer */}
        <Divider sx={{ borderColor: '#0d2b45', opacity: 0.3, mb: 1.5 }} />
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography fontSize={9} color="text.secondary">
            Generated: {coa.generatedAt ? new Date(coa.generatedAt).toLocaleString() : '—'}
            {coa.generatedByName ? ` · By: ${coa.generatedByName}` : ''}
          </Typography>
          <Typography fontSize={9} color="text.secondary">
            COA No: {coa.coaNo} · v{coa.version} · {coa.status}
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}
