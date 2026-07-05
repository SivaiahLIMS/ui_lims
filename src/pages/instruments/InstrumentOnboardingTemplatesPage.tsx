import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Button, Card, CardContent, Chip, Stack, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, FormControl,
  InputLabel, Select, MenuItem, Tabs, Tab, IconButton, Tooltip,
  Table, TableBody, TableRow, TableCell, TableHead, Divider,
  Alert, CircularProgress, Collapse, Badge, Switch, FormControlLabel,
  alpha, useTheme,
} from '@mui/material';
import {
  Add, CheckCircle, ContentCopy, Delete, ExpandLess, ExpandMore,
  Science, Edit, Approval, Build, Biotech, VerifiedUser, Tune,
  RocketLaunch, Assignment, AttachFile, Comment, Block,
} from '@mui/icons-material';
import { instrumentOnboardingApi, instrumentTypesApi } from '../../api/endpoints';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';

const SECTION_TYPES = [
  { key: 'INSTALLATION',       label: 'Installation',                   icon: <Build sx={{ fontSize: 16 }} />,        color: '#0288d1' },
  { key: 'IQ',                 label: 'IQ – Installation Qualification', icon: <Science sx={{ fontSize: 16 }} />,      color: '#388e3c' },
  { key: 'OQ',                 label: 'OQ – Operational Qualification',  icon: <Biotech sx={{ fontSize: 16 }} />,      color: '#1976d2' },
  { key: 'PQ',                 label: 'PQ – Performance Qualification',  icon: <VerifiedUser sx={{ fontSize: 16 }} />, color: '#7b1fa2' },
  { key: 'INITIAL_CALIBRATION', label: 'Initial Calibration',            icon: <Tune sx={{ fontSize: 16 }} />,         color: '#f57c00' },
  { key: 'RELEASE',            label: 'Release Checklist',               icon: <RocketLaunch sx={{ fontSize: 16 }} />, color: '#c62828' },
];

const INPUT_TYPES = ['TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'PASS_FAIL', 'FILE_UPLOAD', 'CHECKBOX', 'DROPDOWN'];

interface TestCaseForm {
  testCode: string;
  testName: string;
  description: string;
  procedureText: string;
  expectedResult: string;
  acceptanceCriteria: string;
  inputType: string;
  unitOfMeasure: string;
  isMandatory: boolean;
  allowNA: boolean;
  requiresAttachment: boolean;
  attachmentMandatoryOnFail: boolean;
  requiresCommentOnFail: boolean;
  sequenceNo: number;
  dropdownOptions: string;
}

const emptyTestCase = (): TestCaseForm => ({
  testCode: '', testName: '', description: '', procedureText: '',
  expectedResult: '', acceptanceCriteria: '', inputType: 'PASS_FAIL',
  unitOfMeasure: '', isMandatory: true, allowNA: false,
  requiresAttachment: false, attachmentMandatoryOnFail: true, requiresCommentOnFail: true,
  sequenceNo: 1, dropdownOptions: '',
});

function DropdownOptionsField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [input, setInput] = React.useState('');
  const options = value ? value.split(',').map((s) => s.trim()).filter(Boolean) : [];

  const addOption = () => {
    const trimmed = input.trim();
    if (!trimmed || options.includes(trimmed)) { setInput(''); return; }
    onChange([...options, trimmed].join(', '));
    setInput('');
  };

  const removeOption = (opt: string) => {
    onChange(options.filter((o) => o !== opt).join(', '));
  };

  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75, display: 'block', fontWeight: 600 }}>
        Dropdown Options <Typography component="span" color="error.main">*</Typography>
      </Typography>
      {options.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}>
          {options.map((opt) => (
            <Chip
              key={opt}
              label={opt}
              size="small"
              onDelete={() => removeOption(opt)}
              sx={{ fontWeight: 500 }}
            />
          ))}
        </Box>
      )}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField
          size="small"
          placeholder="Type an option and press Enter or Add"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOption(); } }}
          sx={{ flex: 1 }}
          helperText={options.length === 0 ? 'Add at least one option for the dropdown' : `${options.length} option${options.length !== 1 ? 's' : ''} added`}
        />
        <Button
          variant="outlined"
          size="small"
          disabled={!input.trim()}
          onClick={addOption}
          sx={{ height: 40, whiteSpace: 'nowrap' }}
        >
          Add
        </Button>
      </Box>
    </Box>
  );
}

function sectionMeta(type: string) {
  return SECTION_TYPES.find((s) => s.key === type)
    ?? { key: type, label: type, icon: <Assignment sx={{ fontSize: 16 }} />, color: '#546e7a' };
}

function unwrap(res: unknown): any[] {
  if (Array.isArray(res)) return res;
  const r = res as any;
  return r?.content ?? r?.data ?? [];
}

export default function InstrumentOnboardingTemplatesPage() {
  const navigate = useNavigate();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const tenantId = useAuthStore((s) => s.user?.tenantId);
  const currentBranchId = useUIStore((s) => s.currentBranchId);

  const [tab, setTab] = useState<'all' | 'approved'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null);
  const [addSectionOpen, setAddSectionOpen] = useState<{ templateId: string; templateName: string } | null>(null);
  const [addTestCaseOpen, setAddTestCaseOpen] = useState<{ sectionId: number; sectionName: string } | null>(null);
  const [cloneOpen, setCloneOpen] = useState<{ templateId: string; currentVersion: string } | null>(null);
  const [newVersion, setNewVersion] = useState('');
  const [approveConfirmId, setApproveConfirmId] = useState<string | null>(null);

  const [newTemplate, setNewTemplate] = useState({
    templateCode: '', templateName: '', description: '', version: '1.0', instrumentTypeId: '',
  });
  const [newSection, setNewSection] = useState({
    sectionType: 'INSTALLATION', sectionName: 'Installation', description: '', isMandatory: true, sequenceNo: 1,
  });
  const [newTestCase, setNewTestCase] = useState<TestCaseForm>(emptyTestCase());

  // ── Queries ────────────────────────────────────────────────────────────────
  const templatesQuery = useQuery({
    queryKey: ['onboarding-templates', tab],
    queryFn: async () => {
      const res = await instrumentOnboardingApi.listTemplates(tab === 'approved');
      return unwrap(res);
    },
  });

  const instrumentTypesQuery = useQuery({
    queryKey: ['instrument-types'],
    queryFn: async () => {
      const res = await instrumentTypesApi.listActive();
      return unwrap(res);
    },
  });

  // ── Mutations ──────────────────────────────────────────────────────────────
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['onboarding-templates'] });

  const createMutation = useMutation({
    mutationFn: (data: unknown) => instrumentOnboardingApi.createTemplate(data),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      setNewTemplate({ templateCode: '', templateName: '', description: '', version: '1.0', instrumentTypeId: '' });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => instrumentOnboardingApi.approveTemplate(id),
    onSuccess: () => { invalidate(); setApproveConfirmId(null); },
  });

  const cloneMutation = useMutation({
    mutationFn: ({ id, ver }: { id: string; ver: string }) =>
      instrumentOnboardingApi.cloneTemplate(id, ver),
    onSuccess: () => { invalidate(); setCloneOpen(null); setNewVersion(''); },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => instrumentOnboardingApi.deactivateTemplate(id),
    onSuccess: invalidate,
  });

  const addSectionMutation = useMutation({
    mutationFn: ({ templateId, data }: { templateId: string; data: unknown }) =>
      instrumentOnboardingApi.addSection(templateId, data),
    onSuccess: () => { invalidate(); setAddSectionOpen(null); },
  });

  const addTestCaseMutation = useMutation({
    mutationFn: ({ sectionId, data }: { sectionId: number; data: unknown }) =>
      instrumentOnboardingApi.addTestCase(sectionId, data),
    onSuccess: () => { invalidate(); setAddTestCaseOpen(null); setNewTestCase(emptyTestCase()); },
  });

  const templates: any[] = templatesQuery.data ?? [];

  const statusColor = (approved: boolean) => approved ? 'success' : 'warning';
  const statusLabel = (approved: boolean) => approved ? 'Approved' : 'Draft';

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Instrument Onboarding Templates</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Manage IQ / OQ / PQ qualification templates per instrument type. Templates auto-generate onboarding protocols when instruments are registered.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
          New Template
        </Button>
      </Box>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="All Templates" value="all" />
        <Tab label="Approved Only" value="approved" />
      </Tabs>

      {templatesQuery.isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      )}

      {!templatesQuery.isLoading && templates.length === 0 && (
        <Card variant="outlined" sx={{ p: 6, textAlign: 'center', borderStyle: 'dashed' }}>
          <Science sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>No templates yet</Typography>
          <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
            Create your first onboarding template for an instrument type (e.g. HPLC, GC, Analytical Balance).
          </Typography>
          <Button variant="outlined" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
            Create Template
          </Button>
        </Card>
      )}

      <Stack spacing={2}>
        {templates.map((tmpl: any) => {
          const isExpanded = expandedTemplate === tmpl.id;
          const sections: any[] = tmpl.sections ?? [];
          const totalTests = sections.reduce((n: number, s: any) => n + (s.testCases?.length ?? 0), 0);

          return (
            <Card key={tmpl.id} variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ pb: '12px !important' }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle1" fontWeight={700}>{tmpl.templateName}</Typography>
                      <Chip label={tmpl.templateCode} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 11 }} />
                      <Chip label={`v${tmpl.version}`} size="small" color="default" />
                      <Chip label={statusLabel(tmpl.isApproved)} size="small" color={statusColor(tmpl.isApproved)} />
                      {tmpl.isSystem && <Chip label="System" size="small" color="info" />}
                    </Box>
                    {tmpl.instrumentType && (
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                        Instrument Type: {tmpl.instrumentType?.typeName ?? tmpl.instrumentType?.name ?? tmpl.instrumentTypeCode}
                      </Typography>
                    )}
                    {tmpl.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{tmpl.description}</Typography>
                    )}
                    <Typography variant="caption" color="text.disabled">
                      {sections.length} section{sections.length !== 1 ? 's' : ''} · {totalTests} test cases
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    {!tmpl.isApproved && (
                      <Tooltip title="Approve template">
                        <IconButton size="small" color="success" onClick={() => setApproveConfirmId(tmpl.id)}>
                          <Approval fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Clone as new version">
                      <IconButton size="small" onClick={() => setCloneOpen({ templateId: tmpl.id, currentVersion: tmpl.version })}>
                        <ContentCopy fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="View onboardings using this template">
                      <IconButton size="small" onClick={() => navigate(`/instruments/onboarding?templateId=${tmpl.id}`)}>
                        <Assignment fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <IconButton size="small" onClick={() => setExpandedTemplate(isExpanded ? null : tmpl.id)}>
                      {isExpanded ? <ExpandLess /> : <ExpandMore />}
                    </IconButton>
                  </Stack>
                </Box>

                <Collapse in={isExpanded}>
                  <Divider sx={{ mt: 2, mb: 2 }} />
                  {sections.length === 0 && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      No sections added yet. Add sections for Installation, IQ, OQ, PQ, Calibration, and Release.
                    </Alert>
                  )}
                  <Stack spacing={1.5}>
                    {sections.map((sec: any) => {
                      const meta = sectionMeta(sec.sectionType);
                      const testCases: any[] = sec.testCases ?? [];
                      return (
                        <Box key={sec.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
                          {/* Section header */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1, bgcolor: 'grey.50' }}>
                            <Box sx={{ color: meta.color, display: 'flex', alignItems: 'center' }}>{meta.icon}</Box>
                            <Typography variant="body2" fontWeight={600}>{sec.sectionName}</Typography>
                            <Chip label={meta.label} size="small" sx={{ ml: 'auto', fontSize: 10 }} />
                            <Chip label={`${testCases.length} tests`} size="small" variant="outlined" sx={{ fontSize: 10 }} />
                          </Box>
                          {/* Test cases table */}
                          {testCases.length > 0 && (
                            <Table size="small">
                              <TableHead>
                                <TableRow>
                                  <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 90 }}>Code</TableCell>
                                  <TableCell sx={{ fontWeight: 600, fontSize: 11 }}>Test Case</TableCell>
                                  <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 90 }}>Input</TableCell>
                                  <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 70 }}>Req.</TableCell>
                                  <TableCell sx={{ fontWeight: 600, fontSize: 11, width: 100 }}>Flags</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {testCases.map((tc: any) => (
                                  <TableRow key={tc.id} hover>
                                    <TableCell sx={{ fontSize: 11, fontFamily: 'monospace', color: 'text.secondary' }}>{tc.testCode}</TableCell>
                                    <TableCell>
                                      <Typography variant="body2" fontWeight={500} sx={{ fontSize: 12 }}>{tc.testName}</Typography>
                                      {tc.description && (
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                                          {tc.description}
                                        </Typography>
                                      )}
                                    </TableCell>
                                    <TableCell>
                                      <Chip label={tc.inputType} size="small" variant="outlined" sx={{ fontSize: 10 }} />
                                    </TableCell>
                                    <TableCell>
                                      <Chip
                                        label={tc.isMandatory ? 'Req.' : 'Opt.'}
                                        size="small"
                                        color={tc.isMandatory ? 'error' : 'default'}
                                        sx={{ fontSize: 10 }}
                                      />
                                    </TableCell>
                                    <TableCell>
                                      <Stack direction="row" spacing={0.25}>
                                        {tc.requiresAttachment && (
                                          <Tooltip title="Requires attachment"><AttachFile sx={{ fontSize: 14, color: 'warning.main' }} /></Tooltip>
                                        )}
                                        {tc.requiresCommentOnFail && (
                                          <Tooltip title="Comment required on fail"><Comment sx={{ fontSize: 14, color: 'info.main' }} /></Tooltip>
                                        )}
                                        {tc.allowNA && (
                                          <Tooltip title="N/A allowed"><Block sx={{ fontSize: 14, color: 'text.disabled' }} /></Tooltip>
                                        )}
                                      </Stack>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          )}
                          {/* Add test case button — only on DRAFT templates */}
                          {!tmpl.isApproved && (
                            <Box sx={{ px: 2, py: 1, bgcolor: alpha(theme.palette.primary.main, 0.02), borderTop: testCases.length ? '1px solid' : 'none', borderColor: 'divider' }}>
                              <Button
                                size="small"
                                startIcon={<Add />}
                                onClick={() => {
                                  setNewTestCase({ ...emptyTestCase(), sequenceNo: testCases.length + 1 });
                                  setAddTestCaseOpen({ sectionId: sec.id, sectionName: sec.sectionName });
                                }}
                              >
                                Add Test Case
                              </Button>
                            </Box>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                  {!tmpl.isApproved && (
                    <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Add />}
                        onClick={() => {
                          const existingTypes = sections.map((s: any) => s.sectionType);
                          const next = SECTION_TYPES.find((st) => !existingTypes.includes(st.key)) ?? SECTION_TYPES[0];
                          setAddSectionOpen({ templateId: tmpl.id, templateName: tmpl.templateName });
                          setNewSection({
                            sectionType: next.key, sectionName: next.label,
                            description: '', isMandatory: true, sequenceNo: sections.length + 1,
                          });
                        }}
                      >
                        Add Section
                      </Button>
                    </Box>
                  )}
                  {tmpl.isApproved && (
                    <Alert severity="success" icon={<CheckCircle fontSize="small" />} sx={{ mt: 2 }}>
                      This template is approved. Clone it to create a new version if changes are needed.
                    </Alert>
                  )}
                </Collapse>
              </CardContent>
            </Card>
          );
        })}
      </Stack>

      {/* ── Create Template Dialog ───────────────────────────────────────────── */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>New Onboarding Template</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Template Code" required size="small" sx={{ flex: 1 }}
                value={newTemplate.templateCode}
                onChange={(e) => setNewTemplate((p) => ({ ...p, templateCode: e.target.value }))}
                placeholder="e.g. HPLC-ONB-V1"
                inputProps={{ style: { fontFamily: 'monospace' } }}
              />
              <TextField
                label="Version" size="small" sx={{ width: 100 }}
                value={newTemplate.version}
                onChange={(e) => setNewTemplate((p) => ({ ...p, version: e.target.value }))}
              />
            </Box>
            <TextField
              label="Template Name" required size="small"
              value={newTemplate.templateName}
              onChange={(e) => setNewTemplate((p) => ({ ...p, templateName: e.target.value }))}
              placeholder="e.g. HPLC Onboarding Template"
            />
            <FormControl size="small">
              <InputLabel>Instrument Type</InputLabel>
              <Select
                value={newTemplate.instrumentTypeId}
                label="Instrument Type"
                onChange={(e) => setNewTemplate((p) => ({ ...p, instrumentTypeId: e.target.value }))}
              >
                <MenuItem value=""><em>None / Universal</em></MenuItem>
                {(instrumentTypesQuery.data ?? []).map((t: any) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.typeCode} — {t.typeName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Description" size="small" multiline rows={2}
              value={newTemplate.description}
              onChange={(e) => setNewTemplate((p) => ({ ...p, description: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!newTemplate.templateCode || !newTemplate.templateName || createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={14} /> : <Add />}
            onClick={() => createMutation.mutate({
              templateCode: newTemplate.templateCode,
              templateName: newTemplate.templateName,
              description: newTemplate.description,
              version: newTemplate.version,
              tenantId,
              branchId: currentBranchId,
              instrumentTypeId: newTemplate.instrumentTypeId || null,
            })}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Add Section Dialog ───────────────────────────────────────────────── */}
      <Dialog open={!!addSectionOpen} onClose={() => setAddSectionOpen(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Add Section — {addSectionOpen?.templateName}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2}>
            <FormControl size="small" required>
              <InputLabel>Section Type</InputLabel>
              <Select
                value={newSection.sectionType}
                label="Section Type"
                onChange={(e) => {
                  const meta = sectionMeta(e.target.value);
                  setNewSection((p) => ({ ...p, sectionType: e.target.value, sectionName: meta.label }));
                }}
              >
                {SECTION_TYPES.map((s) => (
                  <MenuItem key={s.key} value={s.key}>{s.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Section Name" size="small" required
              value={newSection.sectionName}
              onChange={(e) => setNewSection((p) => ({ ...p, sectionName: e.target.value }))}
            />
            <TextField
              label="Description" size="small" multiline rows={2}
              value={newSection.description}
              onChange={(e) => setNewSection((p) => ({ ...p, description: e.target.value }))}
            />
            <TextField
              label="Sequence No." size="small" type="number"
              value={newSection.sequenceNo}
              onChange={(e) => setNewSection((p) => ({ ...p, sequenceNo: Number(e.target.value) }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setAddSectionOpen(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!newSection.sectionName || addSectionMutation.isPending}
            startIcon={addSectionMutation.isPending ? <CircularProgress size={14} /> : <Add />}
            onClick={() => addSectionOpen && addSectionMutation.mutate({
              templateId: addSectionOpen.templateId,
              data: {
                sectionType: newSection.sectionType,
                sectionName: newSection.sectionName,
                description: newSection.description,
                isMandatory: newSection.isMandatory,
                sequenceNo: newSection.sequenceNo,
              },
            })}
          >
            Add Section
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Add Test Case Dialog ─────────────────────────────────────────────── */}
      <Dialog open={!!addTestCaseOpen} onClose={() => { setAddTestCaseOpen(null); setNewTestCase(emptyTestCase()); }} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>
          Add Test Case — <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}>{addTestCaseOpen?.sectionName}</Typography>
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Stack spacing={2.5}>
            {/* Code + Name */}
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Test Code" required size="small" sx={{ width: 140 }}
                value={newTestCase.testCode}
                onChange={(e) => setNewTestCase((p) => ({ ...p, testCode: e.target.value.toUpperCase() }))}
                placeholder="IQ-001"
                inputProps={{ style: { fontFamily: 'monospace', fontWeight: 700 } }}
              />
              <TextField
                label="Test Case Name" required size="small" sx={{ flex: 1 }}
                value={newTestCase.testName}
                onChange={(e) => setNewTestCase((p) => ({ ...p, testName: e.target.value }))}
                placeholder="e.g. Verify serial number matches purchase order"
              />
            </Box>

            {/* Description */}
            <TextField
              label="Description" size="small" multiline rows={2}
              value={newTestCase.description}
              onChange={(e) => setNewTestCase((p) => ({ ...p, description: e.target.value }))}
              helperText="What this test case checks (shown as an info note to the technician)"
            />

            {/* Procedure */}
            <TextField
              label="Procedure" size="small" multiline rows={3}
              value={newTestCase.procedureText}
              onChange={(e) => setNewTestCase((p) => ({ ...p, procedureText: e.target.value }))}
              helperText="Step-by-step instructions for the technician"
            />

            <Box sx={{ display: 'flex', gap: 2 }}>
              {/* Expected Result */}
              <TextField
                label="Expected Result" size="small" sx={{ flex: 1 }}
                value={newTestCase.expectedResult}
                onChange={(e) => setNewTestCase((p) => ({ ...p, expectedResult: e.target.value }))}
                placeholder="e.g. Serial number matches"
              />
              {/* Acceptance Criteria */}
              <TextField
                label="Acceptance Criteria" size="small" sx={{ flex: 1 }}
                value={newTestCase.acceptanceCriteria}
                onChange={(e) => setNewTestCase((p) => ({ ...p, acceptanceCriteria: e.target.value }))}
                placeholder="e.g. Pass if SN matches certificate"
              />
            </Box>

            <Divider />

            {/* Input Type + Unit + Sequence */}
            <Box sx={{ display: 'flex', gap: 2 }}>
              <FormControl size="small" required sx={{ width: 180 }}>
                <InputLabel>Input Type</InputLabel>
                <Select
                  value={newTestCase.inputType}
                  label="Input Type"
                  onChange={(e) => setNewTestCase((p) => ({ ...p, inputType: e.target.value }))}
                >
                  {INPUT_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField
                label="Unit of Measure" size="small" sx={{ width: 140 }}
                value={newTestCase.unitOfMeasure}
                onChange={(e) => setNewTestCase((p) => ({ ...p, unitOfMeasure: e.target.value }))}
                placeholder="e.g. ml/min, °C"
              />
              <TextField
                label="Sequence No." size="small" type="number" sx={{ width: 120 }}
                value={newTestCase.sequenceNo}
                onChange={(e) => setNewTestCase((p) => ({ ...p, sequenceNo: Number(e.target.value) }))}
              />
            </Box>

            {newTestCase.inputType === 'DROPDOWN' && (
              <DropdownOptionsField
                value={newTestCase.dropdownOptions}
                onChange={(v) => setNewTestCase((p) => ({ ...p, dropdownOptions: v }))}
              />
            )}

            <Divider />

            {/* Flags */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <FormControlLabel
                control={<Switch checked={newTestCase.isMandatory} size="small" onChange={(e) => setNewTestCase((p) => ({ ...p, isMandatory: e.target.checked }))} />}
                label={<Box><Typography variant="body2" fontWeight={600}>Mandatory</Typography><Typography variant="caption" color="text.secondary">Must be completed before section can be submitted</Typography></Box>}
              />
              <FormControlLabel
                control={<Switch checked={newTestCase.allowNA} size="small" onChange={(e) => setNewTestCase((p) => ({ ...p, allowNA: e.target.checked }))} />}
                label={<Box><Typography variant="body2" fontWeight={600}>Allow N/A</Typography><Typography variant="caption" color="text.secondary">Technician can mark as Not Applicable</Typography></Box>}
              />
              <FormControlLabel
                control={<Switch checked={newTestCase.requiresAttachment} size="small" color="warning" onChange={(e) => setNewTestCase((p) => ({ ...p, requiresAttachment: e.target.checked }))} />}
                label={<Box><Typography variant="body2" fontWeight={600}>Requires Attachment</Typography><Typography variant="caption" color="text.secondary">Evidence document or photo is always required</Typography></Box>}
              />
              <FormControlLabel
                control={<Switch checked={newTestCase.attachmentMandatoryOnFail} size="small" color="warning" onChange={(e) => setNewTestCase((p) => ({ ...p, attachmentMandatoryOnFail: e.target.checked }))} />}
                label={<Box><Typography variant="body2" fontWeight={600}>Attachment on Fail</Typography><Typography variant="caption" color="text.secondary">Attachment required when result is FAIL</Typography></Box>}
              />
              <FormControlLabel
                control={<Switch checked={newTestCase.requiresCommentOnFail} size="small" color="info" onChange={(e) => setNewTestCase((p) => ({ ...p, requiresCommentOnFail: e.target.checked }))} />}
                label={<Box><Typography variant="body2" fontWeight={600}>Comment on Fail</Typography><Typography variant="caption" color="text.secondary">Failure reason required when result is FAIL</Typography></Box>}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => { setAddTestCaseOpen(null); setNewTestCase(emptyTestCase()); }}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!newTestCase.testCode || !newTestCase.testName || addTestCaseMutation.isPending}
            startIcon={addTestCaseMutation.isPending ? <CircularProgress size={14} /> : <Add />}
            onClick={() => addTestCaseOpen && addTestCaseMutation.mutate({
              sectionId: addTestCaseOpen.sectionId,
              data: {
                testCode: newTestCase.testCode,
                testName: newTestCase.testName,
                description: newTestCase.description,
                procedureText: newTestCase.procedureText,
                expectedResult: newTestCase.expectedResult,
                acceptanceCriteria: newTestCase.acceptanceCriteria,
                inputType: newTestCase.inputType,
                unitOfMeasure: newTestCase.unitOfMeasure,
                isMandatory: newTestCase.isMandatory,
                allowNA: newTestCase.allowNA,
                requiresAttachment: newTestCase.requiresAttachment,
                attachmentMandatoryOnFail: newTestCase.attachmentMandatoryOnFail,
                requiresCommentOnFail: newTestCase.requiresCommentOnFail,
                sequenceNo: newTestCase.sequenceNo,
                dropdownOptions: newTestCase.dropdownOptions
                  ? newTestCase.dropdownOptions.split(',').map((s) => s.trim()).filter(Boolean)
                  : [],
              },
            })}
          >
            Add Test Case
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Clone Dialog ─────────────────────────────────────────────────────── */}
      <Dialog open={!!cloneOpen} onClose={() => setCloneOpen(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Clone Template as New Version</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Current version: <strong>v{cloneOpen?.currentVersion}</strong>. All sections and test cases will be copied to the new version.
          </Typography>
          <TextField
            label="New Version" size="small" fullWidth autoFocus
            value={newVersion}
            onChange={(e) => setNewVersion(e.target.value)}
            placeholder="e.g. 1.1"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setCloneOpen(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!newVersion || cloneMutation.isPending}
            onClick={() => cloneOpen && cloneMutation.mutate({ id: cloneOpen.templateId, ver: newVersion })}
          >
            Clone
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Approve Confirm Dialog ───────────────────────────────────────────── */}
      <Dialog open={!!approveConfirmId} onClose={() => setApproveConfirmId(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Approve Template</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1 }}>
            Once approved, this template cannot be edited. Clone it to create a new version if changes are needed.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setApproveConfirmId(null)}>Cancel</Button>
          <Button
            variant="contained" color="success"
            disabled={approveMutation.isPending}
            startIcon={approveMutation.isPending ? <CircularProgress size={14} /> : <CheckCircle />}
            onClick={() => approveConfirmId && approveMutation.mutate(approveConfirmId)}
          >
            Approve
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
