import {
  Box, Typography, Stack, Chip, Drawer, IconButton, Divider, Button, alpha,
} from '@mui/material';
import { Close, ContentCopy, RuleFolder } from '@mui/icons-material';
import type { AiCompareIssue, AiIssueSeverity } from '../../api/worksheetAiCompareApi';

const SEV_CONFIG: Record<AiIssueSeverity, { color: string; bg: string }> = {
  CRITICAL: { color: '#c62828', bg: alpha('#c62828', 0.08) },
  MAJOR:    { color: '#b76e00', bg: alpha('#b76e00', 0.08) },
  MINOR:    { color: '#1565c0', bg: alpha('#1565c0', 0.07) },
  INFO:     { color: '#37474f', bg: alpha('#37474f', 0.06) },
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography fontSize={10} fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, mb: 0.75 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function CodeBlock({ content, label }: { content: string; label?: string }) {
  const copy = () => navigator.clipboard.writeText(content).catch(() => {});
  return (
    <Box sx={{ position: 'relative', bgcolor: alpha('#000', 0.04), border: `1px solid ${alpha('#000', 0.08)}`, borderRadius: 1.5, overflow: 'hidden' }}>
      {label && (
        <Box sx={{ px: 1.5, py: 0.5, borderBottom: `1px solid ${alpha('#000', 0.06)}`, bgcolor: alpha('#000', 0.03) }}>
          <Typography fontSize={10} color="text.secondary" fontWeight={600}>{label}</Typography>
        </Box>
      )}
      <Box sx={{ px: 1.5, py: 1, overflowX: 'auto' }}>
        <Typography
          component="pre"
          sx={{ fontFamily: '"Fira Code", "Cascadia Code", monospace', fontSize: 11.5, lineHeight: 1.7, m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'text.primary' }}
        >
          {content}
        </Typography>
      </Box>
      <IconButton
        size="small"
        onClick={copy}
        sx={{ position: 'absolute', top: 6, right: 6, opacity: 0.5, '&:hover': { opacity: 1 } }}
      >
        <ContentCopy sx={{ fontSize: 13 }} />
      </IconButton>
    </Box>
  );
}

interface AiCompareIssueDrawerProps {
  open: boolean;
  issue: AiCompareIssue | null;
  onClose: () => void;
  onIgnore: (issue: AiCompareIssue) => void;
  onMarkReviewed: (issue: AiCompareIssue) => void;
}

export default function AiCompareIssueDrawer({
  open, issue, onClose, onIgnore, onMarkReviewed,
}: AiCompareIssueDrawerProps) {
  if (!issue) return null;

  const { color, bg } = SEV_CONFIG[issue.severity] ?? SEV_CONFIG.INFO;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: 480, boxShadow: '0 0 48px rgba(0,0,0,0.14)' } }}
    >
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <Box sx={{ px: 3, pt: 3, pb: 2, borderBottom: `1px solid ${alpha(color, 0.2)}`, bgcolor: bg, flexShrink: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Chip
                  label={issue.severity}
                  size="small"
                  sx={{ bgcolor: alpha(color, 0.15), color, fontWeight: 800, fontSize: 10, height: 20, letterSpacing: 0.5 }}
                />
                <Chip
                  label={issue.issueType.replace(/_/g, ' ')}
                  size="small"
                  variant="outlined"
                  sx={{ fontSize: 10, height: 20, fontFamily: 'monospace' }}
                />
              </Stack>
              <Typography fontWeight={700} fontSize={15} lineHeight={1.4}>{issue.message}</Typography>
              {issue.location && (
                <Typography fontSize={11} color="text.secondary" sx={{ mt: 0.5 }}>
                  Location: {issue.location}
                </Typography>
              )}
            </Box>
            <IconButton size="small" onClick={onClose} sx={{ mt: -0.5, flexShrink: 0 }}>
              <Close fontSize="small" />
            </IconButton>
          </Stack>
        </Box>

        {/* Scrollable body */}
        <Box sx={{ flex: 1, overflowY: 'auto', px: 3, py: 2.5 }}>

          {issue.suggestion && (
            <>
              <Section title="Suggestion">
                <Box sx={{ px: 1.5, py: 1.25, borderRadius: 2, bgcolor: alpha('#1b7a45', 0.06), border: `1px solid ${alpha('#1b7a45', 0.2)}` }}>
                  <Typography fontSize={13} lineHeight={1.65} color="text.primary">{issue.suggestion}</Typography>
                </Box>
              </Section>
              <Divider sx={{ my: 2 }} />
            </>
          )}

          {issue.originalText && (
            <>
              <Section title="Original SOP / STP Section">
                <CodeBlock content={issue.originalText} label="Source document" />
              </Section>
              <Divider sx={{ my: 2 }} />
            </>
          )}

          {issue.generatedJson && (
            <>
              <Section title="Generated Worksheet JSON">
                <CodeBlock
                  content={(() => {
                    try { return JSON.stringify(JSON.parse(issue.generatedJson), null, 2); }
                    catch { return issue.generatedJson; }
                  })()}
                  label="Template JSON"
                />
              </Section>
              <Divider sx={{ my: 2 }} />
            </>
          )}

          {issue.expectedCorrection && (
            <Section title="Expected Correction">
              <CodeBlock content={issue.expectedCorrection} label="Corrected output" />
            </Section>
          )}

          {/* Apply Suggestion — disabled until backend supports auto-patch */}
          <Divider sx={{ my: 2 }} />
          <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha('#000', 0.03), border: `1px dashed ${alpha('#000', 0.1)}` }}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
              <RuleFolder sx={{ fontSize: 14, color: 'text.disabled' }} />
              <Typography fontSize={11} fontWeight={700} color="text.disabled">Auto-patch</Typography>
            </Stack>
            <Typography fontSize={11} color="text.disabled" lineHeight={1.5}>
              Apply Suggestion will be enabled once the backend supports auto-patching the template JSON.
            </Typography>
          </Box>
        </Box>

        {/* Footer */}
        <Box sx={{ px: 3, py: 2, borderTop: `1px solid ${alpha('#000', 0.07)}`, flexShrink: 0 }}>
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              size="small"
              fullWidth
              disabled
              sx={{ fontSize: 12 }}
            >
              Apply Suggestion
            </Button>
            <Button
              variant="outlined"
              size="small"
              sx={{ fontSize: 12, flexShrink: 0, whiteSpace: 'nowrap' }}
              onClick={() => { onMarkReviewed(issue); onClose(); }}
            >
              Mark Reviewed
            </Button>
            <Button
              variant="outlined"
              size="small"
              color="warning"
              sx={{ fontSize: 12, flexShrink: 0 }}
              onClick={() => { onIgnore(issue); onClose(); }}
            >
              Ignore
            </Button>
          </Stack>
        </Box>
      </Box>
    </Drawer>
  );
}
