import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Stack,
  Button,
  Chip,
  alpha,
  useTheme,
  IconButton,
  CircularProgress,
  Alert,
  Divider,
  Tooltip,
} from "@mui/material";
import {
  ArrowBack,
  SmartToy,
  Refresh,
  OpenInNew,
  CheckCircle,
  Warning,
  Cancel,
} from "@mui/icons-material";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  worksheetAiCompareApi,
  type AiCompareIssue,
  type AiCompareStatus,
} from "../../api/worksheetAiCompareApi";
import { worksheetTemplatesApi } from "../../api/endpoints";
import { useUIStore } from "../../store/uiStore";
import AiCompareSummaryCard from "../../features/ai-compare/AiCompareSummaryCard";
import AiCompareIssuesTable from "../../features/ai-compare/AiCompareIssuesTable";
import AiCompareIssueDrawer from "../../features/ai-compare/AiCompareIssueDrawer";
import { ActionGuard } from "../../components/PermissionGuard";

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_ICON: Record<AiCompareStatus, React.ReactNode> = {
  PASS: <CheckCircle sx={{ fontSize: 15, color: "#1b7a45" }} />,
  WARNING: <Warning sx={{ fontSize: 15, color: "#b76e00" }} />,
  FAIL: <Cancel sx={{ fontSize: 15, color: "#c62828" }} />,
};

const STATUS_COLOR: Record<AiCompareStatus, string> = {
  PASS: "#1b7a45",
  WARNING: "#b76e00",
  FAIL: "#c62828",
};

function EmptyState({
  onRun,
  isRunning,
}: {
  onRun: () => void;
  isRunning: boolean;
}) {
  const theme = useTheme();
  return (
    <Box
      sx={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 6,
      }}
    >
      <Box sx={{ textAlign: "center", maxWidth: 420 }}>
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: "50%",
            mx: "auto",
            mb: 3,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: alpha(theme.palette.primary.main, 0.08),
            border: `2px dashed ${alpha(theme.palette.primary.main, 0.3)}`,
          }}
        >
          <SmartToy
            sx={{ fontSize: 36, color: "primary.main", opacity: 0.7 }}
          />
        </Box>
        <Typography variant="h6" fontWeight={700} gutterBottom>
          No AI Compare Results
        </Typography>
        <Typography
          color="text.secondary"
          fontSize={13}
          lineHeight={1.7}
          sx={{ mb: 3 }}
        >
          Run AI Compare to automatically detect missing fields, low-confidence
          areas, and compliance issues in your worksheet template.
        </Typography>
        <ActionGuard permission="WORKSHEET_AI_COMPARE" label="run AI compare">
          <Button
            variant="contained"
            size="large"
            startIcon={
              isRunning ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SmartToy />
              )
            }
            disabled={isRunning}
            onClick={onRun}
            sx={{ px: 4 }}
          >
            {isRunning ? "Running AI Compare…" : "Run AI Compare"}
          </Button>
        </ActionGuard>
      </Box>
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function WorksheetAiComparePage() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();
  const tid = Number(templateId);

  const [selectedIssue, setSelectedIssue] = useState<AiCompareIssue | null>(
    null,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Load template name
  const { data: templateData } = useQuery({
    queryKey: ["worksheet-template", templateId],
    queryFn: () => worksheetTemplatesApi.getById(tid),
    enabled: !!templateId,
    retry: 1,
  });
  const template = (templateData as any)?.data ?? templateData;

  // Load latest result
  const {
    data: resultData,
    isLoading: resultLoading,
    refetch,
  } = useQuery({
    queryKey: ["ai-compare-latest", templateId],
    queryFn: () => worksheetAiCompareApi.latest(tid, currentBranchId),
    enabled: !!templateId,
    retry: false,
  });

  const result = (resultData as any)?.data ?? resultData;

  // Run mutation
  const runMutation = useMutation({
    mutationFn: () => worksheetAiCompareApi.run(tid, currentBranchId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ai-compare-latest", templateId],
      });
    },
  });

  const ignoreMutation = useMutation({
    mutationFn: (issue: AiCompareIssue) => {
      if (!result?.compareId || !issue.issueId) {
        throw new Error(
          "Missing compareId or issueId for AI Compare issue update",
        );
      }

      return issue.ignored
        ? worksheetAiCompareApi.unignore(
            tid,
            result.compareId,
            issue.issueId,
            currentBranchId,
          )
        : worksheetAiCompareApi.ignore(
            tid,
            result.compareId,
            issue.issueId,
            currentBranchId,
          );
    },
    onSuccess: (response) => {
      const updatedResult = (response as any)?.data ?? response;

      queryClient.setQueryData(
        ["ai-compare-latest", templateId],
        updatedResult,
      );
      queryClient.invalidateQueries({
        queryKey: ["ai-compare-latest", templateId],
      });
      queryClient.invalidateQueries({
        queryKey: ["ai-compare-history", templateId],
      });
    },
  });

  const handleRun = () => runMutation.mutate();

  const handleIgnore = (issue: AiCompareIssue) => {
    ignoreMutation.mutate(issue);
  };

  const handleMarkReviewed = (_issue: AiCompareIssue) => {
    // Optimistic — will be persisted when backend supports it
  };

  const handleCreateTask = (issue: AiCompareIssue) => {
    navigate(
      `/tasks?title=Fix+AI+Issue:+${encodeURIComponent(issue.issueType)}&templateId=${tid}`,
    );
  };

  const issues: AiCompareIssue[] = result?.issues ?? [];

  const criticalCount = issues.filter((i) => i.severity === "CRITICAL").length;
  const majorCount = issues.filter((i) => i.severity === "MAJOR").length;
  const minorCount = issues.filter((i) => i.severity === "MINOR").length;
  const infoCount = issues.filter((i) => i.severity === "INFO").length;

  const isRunning = runMutation.isPending;
  const hasResult = !!result;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 64px)",
        overflow: "hidden",
        bgcolor: "background.default",
      }}
    >
      {/* ── Top bar ───────────────────────────────────────────────────────────── */}
      <Box
        sx={{
          px: 3,
          py: 1.5,
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: "background.paper",
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <IconButton
              size="small"
              onClick={() => navigate(-1)}
              sx={{ color: "text.secondary" }}
            >
              <ArrowBack />
            </IconButton>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <SmartToy sx={{ fontSize: 18, color: "primary.main" }} />
                <Typography variant="h6" fontWeight={700} fontSize={16}>
                  AI Compare
                </Typography>
                {template?.templateCode && (
                  <Chip
                    label={template.templateCode}
                    size="small"
                    variant="outlined"
                    sx={{ fontFamily: "monospace", fontSize: 11 }}
                  />
                )}
                {hasResult && result.status && (
                  <Chip
                    icon={STATUS_ICON[result.status as AiCompareStatus]}
                    label={`${result.status} · ${result.score}%`}
                    size="small"
                    sx={{
                      fontWeight: 700,
                      fontSize: 11,
                      bgcolor: alpha(
                        STATUS_COLOR[result.status as AiCompareStatus],
                        0.1,
                      ),
                      color: STATUS_COLOR[result.status as AiCompareStatus],
                    }}
                  />
                )}
              </Stack>
              <Typography fontSize={12} color="text.secondary">
                {template?.templateName ?? "Worksheet Template"}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1}>
            <Tooltip title="Back to template">
              <Button
                variant="outlined"
                size="small"
                startIcon={<OpenInNew sx={{ fontSize: 14 }} />}
                onClick={() =>
                  navigate(`/worksheets/templates/${tid}/parser-preview`)
                }
                sx={{ fontSize: 12 }}
              >
                Open Template
              </Button>
            </Tooltip>
            {hasResult && (
              <Tooltip title="Refresh latest result">
                <IconButton
                  size="small"
                  onClick={() => refetch()}
                  disabled={resultLoading}
                >
                  <Refresh fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <ActionGuard
              permission="WORKSHEET_AI_COMPARE"
              label={hasResult ? "re-run AI compare" : "run AI compare"}
            >
              <Button
                variant="contained"
                size="small"
                startIcon={
                  isRunning ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <SmartToy sx={{ fontSize: 15 }} />
                  )
                }
                disabled={isRunning}
                onClick={handleRun}
                sx={{ fontSize: 12 }}
              >
                {isRunning
                  ? "Running…"
                  : hasResult
                    ? "Re-run"
                    : "Run AI Compare"}
              </Button>
            </ActionGuard>
          </Stack>
        </Stack>
      </Box>

      {/* ── Body ─────────────────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, overflowY: "auto", p: 3 }}>
        {/* Approval gate banner */}
        {hasResult && result.status === "FAIL" && (
          <Alert
            severity="error"
            sx={{ mb: 2.5, borderRadius: 2, fontWeight: 600, fontSize: 13 }}
          >
            Approval is blocked — critical issues must be resolved before this
            template can be submitted.
          </Alert>
        )}
        {hasResult && result.status === "WARNING" && (
          <Alert
            severity="warning"
            sx={{ mb: 2.5, borderRadius: 2, fontSize: 13 }}
          >
            Approval requires a reviewer comment — please document your
            justification before submitting.
          </Alert>
        )}
        {hasResult && result.status === "PASS" && (
          <Alert
            severity="success"
            sx={{ mb: 2.5, borderRadius: 2, fontSize: 13 }}
          >
            All checks passed — this template is ready for approval submission.
          </Alert>
        )}

        {runMutation.isError && (
          <Alert
            severity="error"
            sx={{ mb: 2.5, borderRadius: 2, fontSize: 13 }}
          >
            AI Compare failed:{" "}
            {(runMutation.error as Error)?.message ?? "Unknown error"}
          </Alert>
        )}

        {ignoreMutation.isError && (
          <Alert
            severity="error"
            sx={{ mb: 2.5, borderRadius: 2, fontSize: 13 }}
          >
            Issue update failed:{" "}
            {(ignoreMutation.error as Error)?.message ?? "Unknown error"}
          </Alert>
        )}

        {/* Loading state */}
        {(resultLoading || isRunning) && (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <CircularProgress sx={{ mb: 2 }} />
            <Typography color="text.secondary" fontSize={13}>
              {isRunning
                ? "Running AI analysis — this may take a moment…"
                : "Loading results…"}
            </Typography>
          </Box>
        )}

        {/* Empty state */}
        {!resultLoading && !isRunning && !hasResult && (
          <EmptyState onRun={handleRun} isRunning={isRunning} />
        )}

        {/* Results */}
        {!resultLoading && !isRunning && hasResult && (
          <>
            {/* Score card */}
            <AiCompareSummaryCard
              score={result.score}
              status={result.status}
              criticalCount={criticalCount}
              majorCount={majorCount}
              minorCount={minorCount}
              infoCount={infoCount}
              lastRunAt={result.createdAt}
              lastRunBy={result.createdByName}
              summary={result.summary}
            />

            <Divider sx={{ my: 3 }} />

            {/* Issues */}
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ mb: 2 }}
            >
              <Stack direction="row" spacing={1} alignItems="baseline">
                <Typography variant="subtitle1" fontWeight={700} fontSize={15}>
                  Issues
                </Typography>

                <Typography fontSize={12} color="text.secondary">
                  {issues.length} total ·{" "}
                  {issues.filter((i) => !i.ignored).length} active
                </Typography>
              </Stack>

              {/* Future buttons can go here */}
            </Stack>

            <AiCompareIssuesTable
              issues={issues}
              onSelectIssue={(issue) => {
                setSelectedIssue(issue);
                setDrawerOpen(true);
              }}
              onIgnore={handleIgnore}
              onCreateTask={handleCreateTask}
            />
          </>
        )}
      </Box>

      {/* ── Issue Detail Drawer ───────────────────────────────────────────────── */}
      <AiCompareIssueDrawer
        open={drawerOpen}
        issue={selectedIssue}
        onClose={() => setDrawerOpen(false)}
        onIgnore={handleIgnore}
        onMarkReviewed={handleMarkReviewed}
      />
    </Box>
  );
}
