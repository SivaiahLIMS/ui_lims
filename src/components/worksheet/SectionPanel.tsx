import React from 'react';
import {
  Box, Stack, Typography, Button, IconButton, Tooltip, alpha, useTheme, Divider,
} from '@mui/material';
import { Add, Delete, ContentCopy, AddCircleOutlined } from '@mui/icons-material';
import TestCard from './TestCard';
import { ParsedSection, ParsedTest, newTest } from './types';

interface Props {
  section: ParsedSection;
  sectionIdx: number;
  onChange: (s: ParsedSection) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

export default function SectionPanel({ section, onChange, onDelete, onDuplicate }: Props) {
  const theme = useTheme();

  const addTest       = ()                           => onChange({ ...section, tests: [...section.tests, newTest()] });
  const updateTest    = (ti: number, t: ParsedTest)  => { const tests = [...section.tests]; tests[ti] = t; onChange({ ...section, tests }); };
  const deleteTest    = (ti: number)                 => onChange({ ...section, tests: section.tests.filter((_, j) => j !== ti) });
  const duplicateTest = (ti: number)                 => {
    const copy  = { ...section.tests[ti], testName: `${section.tests[ti].testName} (copy)` };
    const tests = [...section.tests];
    tests.splice(ti + 1, 0, copy);
    onChange({ ...section, tests });
  };

  return (
    <Box sx={{ mb: 3 }}>
      {/* Section heading — minimal, no accordion */}
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Typography
          variant="caption"
          fontWeight={800}
          sx={{
            letterSpacing: 0.8, textTransform: 'uppercase',
            color: 'primary.main', fontSize: 11,
          }}
        >
          {section.sectionName || `Section ${section.sectionNo}`}
        </Typography>
        <Divider sx={{ flex: 1 }} />
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Duplicate section">
            <IconButton size="small" onClick={onDuplicate} sx={{ opacity: 0.5 }}>
              <ContentCopy sx={{ fontSize: 13 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete section">
            <IconButton size="small" onClick={onDelete} sx={{ color: 'error.light', opacity: 0.6 }}>
              <Delete sx={{ fontSize: 13 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Tests */}
      {section.tests.length === 0 ? (
        <Box sx={{
          py: 2.5, textAlign: 'center', borderRadius: 1,
          border: `1px dashed ${theme.palette.divider}`,
          bgcolor: alpha(theme.palette.grey[500], 0.03),
        }}>
          <Typography variant="body2" color="text.disabled">No tests in this section</Typography>
          <Button size="small" startIcon={<AddCircleOutlined />} onClick={addTest} sx={{ mt: 1 }}>
            Add First Test
          </Button>
        </Box>
      ) : (
        section.tests.map((test, ti) => (
          <TestCard
            key={ti}
            test={test}
            onChange={(upd) => updateTest(ti, upd)}
            onDelete={() => deleteTest(ti)}
            onDuplicate={() => duplicateTest(ti)}
          />
        ))
      )}
      <Button size="small" startIcon={<Add />} onClick={addTest} sx={{ mt: 0.5, opacity: 0.65 }}>
        Add Test
      </Button>
    </Box>
  );
}
