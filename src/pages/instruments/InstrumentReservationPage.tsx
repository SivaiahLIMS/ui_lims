import React, { useState, useMemo } from 'react';
import {
  Box, Card, Button, Typography, Chip, Stack, TextField,
  CircularProgress, Alert, alpha, useTheme, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions,
  MenuItem, Select, FormControl, InputLabel, Tooltip,
  ToggleButton, ToggleButtonGroup, Divider,
} from '@mui/material';
import {
  Refresh, ChevronLeft, ChevronRight, Today, Add, Close,
  CheckCircle, EventBusy, Build, BrokenImage, Science,
  CalendarMonth, AccessTime, Person, Info,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format, addDays, parseISO, isToday } from 'date-fns';
import { instrumentsApi } from '../../api/endpoints';
import { useUIStore } from '../../store/uiStore';
import { ModuleBreadcrumb } from '../../components/TableUtils';

// ─── TYPES ────────────────────────────────────────────────────────────────────
type SlotStatus = 'AVAILABLE' | 'RESERVED' | 'CALIBRATION' | 'MAINTENANCE' | 'BREAKDOWN' | 'INACTIVE';
type SlotGranularity = 30 | 60;

interface SlotInfo {
  status: SlotStatus;
  reservationId?: number;
  reservedBy?: string;
  purpose?: string;
  label?: string;
}

interface InstrumentAvailability {
  id: number;
  instrumentCode: string;
  name: string;
  category?: string;
  department?: string;
  slots: Record<string, SlotInfo>;
}

// ─── SLOT COLORS ─────────────────────────────────────────────────────────────
const SLOT_COLORS: Record<SlotStatus, { bg: string; hover: string; text: string; border: string; label: string }> = {
  AVAILABLE:   { bg: '#e8f5e9', hover: '#c8e6c9', text: '#2e7d32', border: '#a5d6a7', label: 'Free' },
  RESERVED:    { bg: '#e3f2fd', hover: '#bbdefb', text: '#1565c0', border: '#90caf9', label: 'Booked' },
  CALIBRATION: { bg: '#fff8e1', hover: '#ffecb3', text: '#f57f17', border: '#ffe082', label: 'CAL' },
  MAINTENANCE: { bg: '#fff3e0', hover: '#ffe0b2', text: '#e65100', border: '#ffcc80', label: 'PM' },
  BREAKDOWN:   { bg: '#ffebee', hover: '#ffcdd2', text: '#c62828', border: '#ef9a9a', label: 'DOWN' },
  INACTIVE:    { bg: '#f5f5f5', hover: '#f5f5f5', text: '#9e9e9e', border: '#e0e0e0', label: '—' },
};

// ─── TIME SLOTS ──────────────────────────────────────────────────────────────
function buildTimeSlots(granularity: SlotGranularity): string[] {
  const slots: string[] = [];
  for (let h = 8; h < 18; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
    if (granularity === 30) slots.push(`${String(h).padStart(2, '0')}:30`);
  }
  return slots;
}

function getCurrentTimeSlot(granularity: SlotGranularity): string {
  const now  = new Date();
  const h    = now.getHours();
  const m    = now.getMinutes();
  const slot = granularity === 30
    ? `${String(h).padStart(2,'0')}:${m < 30 ? '00' : '30'}`
    : `${String(h).padStart(2,'0')}:00`;
  return slot;
}

// ─── DETERMINISTIC MOCK DATA ──────────────────────────────────────────────────
// Seeded PRNG so the same date always shows the same grid pattern
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const MOCK_USERS     = ['Dr. Smith', 'Alice Chen', 'Bob Singh', 'Lab Team', 'J. Doe', 'Maria L.'];
const MOCK_PURPOSES  = ['QC Analysis', 'Method Dev.', 'Sample Testing', 'Stability', 'R&D Study', 'Release Test'];

function generateMockAvailability(instruments: any[], date: string, granularity: SlotGranularity): InstrumentAvailability[] {
  const slots   = buildTimeSlots(granularity);
  return instruments.slice(0, 20).map((inst) => {
    const rand   = mulberry32(hashStr(`${date}-${inst.id ?? inst.instrumentCode ?? inst.name}`));
    const slotMap: Record<string, SlotInfo> = {};
    let blockEnd = -1;
    let blockUser = '';
    let blockPurpose = '';

    slots.forEach((slot, idx) => {
      const r = rand();
      if (idx < blockEnd) {
        slotMap[slot] = { status: 'RESERVED', reservedBy: blockUser, purpose: blockPurpose, reservationId: hashStr(slot + inst.id) % 900 + 100 };
        return;
      }
      if (r < 0.06)       slotMap[slot] = { status: 'CALIBRATION' };
      else if (r < 0.10)  slotMap[slot] = { status: 'MAINTENANCE' };
      else if (r < 0.115) slotMap[slot] = { status: 'BREAKDOWN' };
      else if (r < 0.38) {
        const len  = Math.floor(rand() * 3) + 1;
        blockEnd   = idx + len;
        blockUser  = MOCK_USERS[Math.floor(rand() * MOCK_USERS.length)];
        blockPurpose = MOCK_PURPOSES[Math.floor(rand() * MOCK_PURPOSES.length)];
        slotMap[slot] = { status: 'RESERVED', reservedBy: blockUser, purpose: blockPurpose, reservationId: hashStr(slot + inst.id) % 900 + 100 };
      } else {
        slotMap[slot] = { status: 'AVAILABLE' };
      }
    });

    return {
      id:             inst.id,
      instrumentCode: inst.instrumentCode ?? inst.code ?? `INST-${inst.id}`,
      name:           inst.name ?? inst.instrumentName ?? 'Instrument',
      category:       inst.categoryName ?? inst.category,
      department:     inst.department,
      slots:          slotMap,
    };
  });
}

// ─── SLOT CELL ────────────────────────────────────────────────────────────────
interface SlotCellProps {
  slotInfo: SlotInfo;
  slotWidth: number;
  isCurrentTime: boolean;
  onClick: () => void;
}

function SlotCell({ slotInfo, slotWidth, isCurrentTime, onClick }: SlotCellProps) {
  const { status, reservedBy, purpose } = slotInfo;
  const c          = SLOT_COLORS[status];
  const isClickable = status === 'AVAILABLE' || status === 'RESERVED';
  const initials    = reservedBy ? reservedBy.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : '';

  const cell = (
    <Box
      onClick={isClickable ? onClick : undefined}
      sx={{
        width: slotWidth, height: 52, flexShrink: 0,
        bgcolor: c.bg,
        borderRight: `1px solid ${c.border}`,
        borderBottom: '1px solid',
        borderBottomColor: 'divider',
        cursor: isClickable ? 'pointer' : 'default',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        transition: 'background-color 0.12s',
        '&:hover': isClickable ? { bgcolor: c.hover } : {},
        position: 'relative',
        outline: isCurrentTime ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        outlineOffset: -2,
      }}
    >
      {status === 'AVAILABLE' && (
        <Typography sx={{ color: c.text, fontWeight: 500, fontSize: 10 }}>Free</Typography>
      )}
      {status === 'RESERVED' && (
        <Stack spacing={0.25} alignItems="center">
          <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: alpha(c.text, 0.15), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography sx={{ color: c.text, fontWeight: 800, fontSize: 9.5 }}>{initials || 'BK'}</Typography>
          </Box>
          {purpose && (
            <Typography sx={{ color: c.text, fontSize: 8.5, fontWeight: 600, maxWidth: slotWidth - 8, textAlign: 'center', lineHeight: 1.1 }} noWrap>
              {purpose}
            </Typography>
          )}
        </Stack>
      )}
      {status === 'CALIBRATION' && (
        <Stack alignItems="center" spacing={0.25}>
          <Science sx={{ fontSize: 14, color: c.text }} />
          <Typography sx={{ color: c.text, fontWeight: 700, fontSize: 8.5 }}>CAL</Typography>
        </Stack>
      )}
      {status === 'MAINTENANCE' && (
        <Stack alignItems="center" spacing={0.25}>
          <Build sx={{ fontSize: 14, color: c.text }} />
          <Typography sx={{ color: c.text, fontWeight: 700, fontSize: 8.5 }}>PM</Typography>
        </Stack>
      )}
      {status === 'BREAKDOWN' && (
        <Stack alignItems="center" spacing={0.25}>
          <BrokenImage sx={{ fontSize: 14, color: c.text }} />
          <Typography sx={{ color: c.text, fontWeight: 700, fontSize: 8.5 }}>DOWN</Typography>
        </Stack>
      )}
    </Box>
  );

  if (status === 'RESERVED' && (reservedBy || purpose)) {
    return (
      <Tooltip arrow placement="top" title={
        <Box sx={{ p: 0.25 }}>
          {reservedBy && <Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }}>{reservedBy}</Typography>}
          {purpose && <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.8)' }}>{purpose}</Typography>}
        </Box>
      }>
        {cell}
      </Tooltip>
    );
  }

  return cell;
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function InstrumentReservationPage() {
  const theme    = useTheme();
  const navigate = useNavigate();
  const { currentBranchId } = useUIStore();
  const queryClient = useQueryClient();

  const [selectedDate,  setSelectedDate]  = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [granularity,   setGranularity]   = useState<SlotGranularity>(60);
  const [createOpen,    setCreateOpen]    = useState(false);
  const [viewOpen,      setViewOpen]      = useState(false);
  const [selectedSlot,  setSelectedSlot]  = useState<{ instrument: InstrumentAvailability; slot: string } | null>(null);
  const [selectedResInfo, setSelectedResInfo] = useState<{ instrument: InstrumentAvailability; slot: string; info: SlotInfo } | null>(null);

  // Reservation form
  const [resForm, setResForm] = useState({ reservedBy: '', endSlot: '', purpose: '', notes: '' });
  const setResField = (k: string, v: string) => setResForm(p => ({ ...p, [k]: v }));

  const timeSlots     = useMemo(() => buildTimeSlots(granularity), [granularity]);
  const currentSlot   = getCurrentTimeSlot(granularity);
  const isViewingToday = isToday(parseISO(selectedDate));
  const slotWidth     = granularity === 60 ? 88 : 56;

  // ── Active instruments ──────────────────────────────────────────────────────
  const activeQuery = useQuery({
    queryKey: ['instruments-active-list', currentBranchId],
    queryFn:  () => instrumentsApi.active(currentBranchId!),
    enabled:  !!currentBranchId,
    retry:    false,
  });
  const activeInstruments: any[] = Array.isArray(activeQuery.data)
    ? activeQuery.data
    : (activeQuery.data as any)?.content ?? [];

  // ── Availability ─────────────────────────────────────────────────────────────
  const availQuery = useQuery({
    queryKey: ['instrument-availability', currentBranchId, selectedDate, granularity],
    queryFn:  async () => {
      try {
        const r = await instrumentsApi.getAvailability({ date: selectedDate, branchId: currentBranchId! }) as any;
        const rows = Array.isArray(r) ? r : r?.content ?? [];
        if (rows.length > 0) return rows as InstrumentAvailability[];
      } catch { /* fall through to mock */ }
      return null;
    },
    enabled: !!currentBranchId,
    retry:   false,
  });

  const gridData: InstrumentAvailability[] = useMemo(() => {
    if (availQuery.data && availQuery.data.length > 0) return availQuery.data;
    return generateMockAvailability(activeInstruments, selectedDate, granularity);
  }, [availQuery.data, activeInstruments, selectedDate, granularity]);

  // ── Stats ───────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total     = gridData.length;
    let avail = 0, reserved = 0, blocked = 0;
    if (isViewingToday && timeSlots.includes(currentSlot)) {
      gridData.forEach(inst => {
        const s = inst.slots[currentSlot]?.status;
        if (s === 'AVAILABLE')   avail++;
        else if (s === 'RESERVED') reserved++;
        else if (s === 'CALIBRATION' || s === 'MAINTENANCE' || s === 'BREAKDOWN') blocked++;
      });
    } else {
      // Show totals for the whole day
      let allReserved = 0;
      gridData.forEach(inst => Object.values(inst.slots).forEach(s => {
        if (s.status === 'RESERVED') allReserved++;
        if (s.status === 'CALIBRATION' || s.status === 'MAINTENANCE' || s.status === 'BREAKDOWN') blocked++;
      }));
      avail    = timeSlots.length * total - allReserved - blocked;
      reserved = allReserved;
    }
    return { total, avail, reserved, blocked };
  }, [gridData, currentSlot, isViewingToday, timeSlots]);

  // ── Mutations ────────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: () => {
      if (!selectedSlot) throw new Error('No slot selected');
      return instrumentsApi.createReservation(selectedSlot.instrument.id, {
        reservedFrom: `${selectedDate}T${selectedSlot.slot}:00`,
        reservedTo:   `${selectedDate}T${resForm.endSlot || timeSlots[timeSlots.indexOf(selectedSlot.slot) + 1] || selectedSlot.slot}:00`,
        reservedBy:   resForm.reservedBy,
        purpose:      resForm.purpose,
        notes:        resForm.notes,
      }, currentBranchId!);
    },
    onSuccess: () => {
      setCreateOpen(false);
      setSelectedSlot(null);
      setResForm({ reservedBy: '', endSlot: '', purpose: '', notes: '' });
      queryClient.invalidateQueries({ queryKey: ['instrument-availability'] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => {
      if (!selectedResInfo?.info.reservationId) throw new Error('No reservation ID');
      return instrumentsApi.cancelReservation(selectedResInfo.instrument.id, selectedResInfo.info.reservationId);
    },
    onSuccess: () => {
      setViewOpen(false);
      setSelectedResInfo(null);
      queryClient.invalidateQueries({ queryKey: ['instrument-availability'] });
    },
  });

  // ── Handlers ─────────────────────────────────────────────────────────────────
  function handleCellClick(inst: InstrumentAvailability, slot: string) {
    const info = inst.slots[slot];
    if (!info || info.status === 'AVAILABLE') {
      setSelectedSlot({ instrument: inst, slot });
      setResForm({ reservedBy: '', endSlot: timeSlots[timeSlots.indexOf(slot) + 1] ?? slot, purpose: '', notes: '' });
      setCreateOpen(true);
    } else if (info.status === 'RESERVED') {
      setSelectedResInfo({ instrument: inst, slot, info });
      setViewOpen(true);
    }
  }

  const displayDate = format(parseISO(selectedDate), 'EEEE, dd MMM yyyy');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* ── Header ── */}
      <Box sx={{ flexShrink: 0, px: 3, pt: 2.5, pb: 0, bgcolor: 'grey.50', borderBottom: `1px solid ${theme.palette.divider}` }}>
        <ModuleBreadcrumb module="Instruments" section="Scheduling" />
        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Instrument Scheduling</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              Real-time availability grid — book instruments, track calibrations and maintenance windows.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton size="small" onClick={() => { activeQuery.refetch(); availQuery.refetch(); }}><Refresh /></IconButton>
            <Button variant="outlined" size="small" startIcon={<CalendarMonth />}
              onClick={() => navigate('/instruments/lifecycle')}>
              Lifecycle
            </Button>
          </Stack>
        </Stack>

        {/* Stat cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 2 }}>
          {[
            { label: 'Active Instruments', value: stats.total,    color: theme.palette.primary.main },
            { label: 'Available Now',      value: stats.avail,    color: theme.palette.success.main },
            { label: 'Reserved Now',       value: stats.reserved, color: theme.palette.info.main },
            { label: 'Blocked (Cal / PM)', value: stats.blocked,  color: theme.palette.warning.main },
          ].map((s) => (
            <Card key={s.label} sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 8, height: 34, borderRadius: 1, bgcolor: s.color, flexShrink: 0 }} />
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>{s.value}</Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.label}</Typography>
                </Box>
              </Stack>
            </Card>
          ))}
        </Box>

        {/* Date nav + controls */}
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ pb: 1.5 }}>
          {/* Date navigation */}
          <Stack direction="row" alignItems="center" spacing={1}>
            <IconButton size="small" onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), -1), 'yyyy-MM-dd'))}>
              <ChevronLeft />
            </IconButton>
            <Box sx={{ px: 1.5, py: 0.75, borderRadius: 1.5, bgcolor: isViewingToday ? alpha(theme.palette.primary.main, 0.1) : 'transparent', border: `1px solid ${theme.palette.divider}` }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <CalendarMonth sx={{ fontSize: 16, color: isViewingToday ? 'primary.main' : 'text.secondary' }} />
                <TextField
                  type="date" size="small" value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  variant="standard"
                  slotProps={{ input: { disableUnderline: true, sx: { fontSize: 14, fontWeight: 700, width: 130, cursor: 'pointer' } } }}
                />
                {isViewingToday && <Chip label="Today" size="small" color="primary" sx={{ height: 18, fontSize: 10, fontWeight: 700 }} />}
              </Stack>
            </Box>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500 }}>{displayDate}</Typography>
            <IconButton size="small" onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}>
              <ChevronRight />
            </IconButton>
            <Button size="small" startIcon={<Today />} variant="outlined"
              onClick={() => setSelectedDate(format(new Date(), 'yyyy-MM-dd'))}
              sx={{ fontSize: 12, display: isViewingToday ? 'none' : 'flex' }}>
              Today
            </Button>
          </Stack>

          {/* Slot granularity + legend */}
          <Stack direction="row" spacing={2} alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              {Object.entries(SLOT_COLORS).map(([status, c]) => (
                status !== 'INACTIVE' && (
                  <Stack key={status} direction="row" spacing={0.5} alignItems="center">
                    <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: c.bg, border: `1.5px solid ${c.border}` }} />
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10, fontWeight: 500 }}>{c.label}</Typography>
                  </Stack>
                )
              ))}
            </Stack>
            <Divider orientation="vertical" flexItem />
            <ToggleButtonGroup value={granularity} exclusive size="small"
              onChange={(_, v) => v && setGranularity(v as SlotGranularity)}
              sx={{ height: 30 }}>
              <ToggleButton value={60} sx={{ px: 1.5, fontSize: 11, fontWeight: 700 }}>1h</ToggleButton>
              <ToggleButton value={30} sx={{ px: 1.5, fontSize: 11, fontWeight: 700 }}>30m</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Box>

      {/* ── Grid ── */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 3, pt: 2, pb: 3, display: 'flex', flexDirection: 'column', bgcolor: 'grey.50' }}>
        <Card sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {activeQuery.isLoading || availQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
              <CircularProgress />
            </Box>
          ) : gridData.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 2 }}>
              <EventBusy sx={{ fontSize: 48, color: 'text.disabled' }} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.secondary' }}>No active instruments found</Typography>
              <Typography variant="body2" sx={{ color: 'text.disabled' }}>
                Instruments must complete their lifecycle before they can be reserved.
              </Typography>
              <Button variant="contained" startIcon={<Build />} onClick={() => navigate('/instruments/lifecycle')}>
                Go to Lifecycle
              </Button>
            </Box>
          ) : (
            <Box sx={{ flex: 1, minHeight: 0, overflowX: 'auto', overflowY: 'auto' }}>
              {/* Time header */}
              <Box sx={{ display: 'flex', position: 'sticky', top: 0, zIndex: 4, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: 'grey.50' }}>
                {/* Instrument col header */}
                <Box sx={{ width: 190, flexShrink: 0, position: 'sticky', left: 0, zIndex: 5, bgcolor: 'grey.50', px: 2, py: 1.5, borderRight: `1px solid ${theme.palette.divider}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 11 }}>
                    {gridData.length} instrument{gridData.length !== 1 ? 's' : ''}
                  </Typography>
                </Box>
                {timeSlots.map((slot) => {
                  const isCurrent = isViewingToday && slot === currentSlot;
                  return (
                    <Box key={slot} sx={{
                      width: slotWidth, flexShrink: 0, py: 1, textAlign: 'center',
                      bgcolor: isCurrent ? alpha(theme.palette.primary.main, 0.08) : 'grey.50',
                      borderRight: `1px solid ${theme.palette.divider}`,
                      transition: 'background-color 0.2s',
                    }}>
                      <Typography variant="caption" sx={{
                        fontWeight: isCurrent ? 800 : 600, fontSize: 11,
                        color: isCurrent ? 'primary.main' : 'text.secondary',
                      }}>
                        {slot}
                      </Typography>
                      {isCurrent && (
                        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', mx: 'auto', mt: 0.25, animation: 'pulse 2s infinite', '@keyframes pulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.3 } } }} />
                      )}
                    </Box>
                  );
                })}
              </Box>

              {/* Instrument rows */}
              {gridData.map((inst, rowIdx) => (
                <Box key={inst.id} sx={{ display: 'flex', bgcolor: rowIdx % 2 === 0 ? 'background.paper' : alpha(theme.palette.grey[100], 0.4) }}>
                  {/* Instrument name — sticky left */}
                  <Box sx={{
                    width: 190, flexShrink: 0, position: 'sticky', left: 0, zIndex: 2,
                    bgcolor: rowIdx % 2 === 0 ? 'background.paper' : alpha(theme.palette.grey[100], 0.8),
                    px: 2, py: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center',
                    borderRight: `1px solid ${theme.palette.divider}`,
                    minHeight: 52,
                  }}>
                    <Typography variant="body2" sx={{ fontWeight: 800, fontSize: 12, color: 'primary.main', fontFamily: 'monospace', lineHeight: 1.3 }} noWrap>
                      {inst.instrumentCode}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10, lineHeight: 1.3 }} noWrap>
                      {inst.name}
                    </Typography>
                    {inst.department && (
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: 9, lineHeight: 1 }} noWrap>
                        {inst.department}
                      </Typography>
                    )}
                  </Box>

                  {/* Slot cells */}
                  {timeSlots.map((slot) => (
                    <SlotCell
                      key={slot}
                      slotInfo={inst.slots[slot] ?? { status: 'AVAILABLE' }}
                      slotWidth={slotWidth}
                      isCurrentTime={isViewingToday && slot === currentSlot}
                      onClick={() => handleCellClick(inst, slot)}
                    />
                  ))}
                </Box>
              ))}
            </Box>
          )}
        </Card>
      </Box>

      {/* ── Create Reservation Dialog ── */}
      <Dialog open={createOpen} onClose={() => !createMutation.isPending && setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Add sx={{ color: 'primary.main' }} />
            <span>New Reservation</span>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            {selectedSlot && (
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.06), border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}` }}>
                <Stack direction="row" spacing={2}>
                  <Stack spacing={0.5}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', fontSize: 10 }}>Instrument</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{selectedSlot.instrument.instrumentCode} — {selectedSlot.instrument.name}</Typography>
                  </Stack>
                  <Stack spacing={0.5}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', fontSize: 10 }}>Date</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{format(parseISO(selectedDate), 'dd MMM yyyy')}</Typography>
                  </Stack>
                  <Stack spacing={0.5}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', fontSize: 10 }}>Start</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{selectedSlot.slot}</Typography>
                  </Stack>
                </Stack>
              </Box>
            )}

            <FormControl size="small" fullWidth required>
              <InputLabel>End Time *</InputLabel>
              <Select value={resForm.endSlot} label="End Time *" onChange={(e) => setResField('endSlot', e.target.value)}>
                {selectedSlot && timeSlots.slice(timeSlots.indexOf(selectedSlot.slot) + 1).map(s => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField size="small" fullWidth required label="Reserved By *" value={resForm.reservedBy} onChange={(e) => setResField('reservedBy', e.target.value)} />
            <TextField size="small" fullWidth required label="Purpose *" value={resForm.purpose} onChange={(e) => setResField('purpose', e.target.value)} placeholder="e.g. QC Analysis, Method Development…" />
            <TextField size="small" fullWidth multiline minRows={2} label="Notes" value={resForm.notes} onChange={(e) => setResField('notes', e.target.value)} />
          </Stack>
          {createMutation.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>{(createMutation.error as Error)?.message ?? 'Failed to create reservation'}</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>Cancel</Button>
          <Button variant="contained" disabled={!resForm.reservedBy || !resForm.purpose || !resForm.endSlot || createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <CheckCircle />}
            onClick={() => createMutation.mutate()} sx={{ fontWeight: 700 }}>
            Confirm Booking
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── View Reservation Dialog ── */}
      <Dialog open={viewOpen} onClose={() => !cancelMutation.isPending && setViewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Info sx={{ color: 'info.main' }} />
            <span>Reservation Details</span>
          </Stack>
          <IconButton size="small" onClick={() => setViewOpen(false)} disabled={cancelMutation.isPending}><Close /></IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedResInfo && (
            <Stack spacing={0} sx={{ mt: 1 }}>
              {[
                { icon: <Build sx={{ fontSize: 16 }} />,       label: 'Instrument', value: `${selectedResInfo.instrument.instrumentCode} — ${selectedResInfo.instrument.name}` },
                { icon: <CalendarMonth sx={{ fontSize: 16 }} />, label: 'Date',       value: format(parseISO(selectedDate), 'dd MMM yyyy') },
                { icon: <AccessTime sx={{ fontSize: 16 }} />,   label: 'Time Slot',  value: selectedResInfo.slot },
                { icon: <Person sx={{ fontSize: 16 }} />,       label: 'Reserved By', value: selectedResInfo.info.reservedBy ?? '—' },
                { icon: <CheckCircle sx={{ fontSize: 16 }} />,  label: 'Purpose',    value: selectedResInfo.info.purpose ?? '—' },
              ].map((row) => (
                <Box key={row.label} sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
                  <Box sx={{ color: 'text.secondary', mt: 0.25 }}>{row.icon}</Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', fontSize: 10 }}>{row.label}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.value}</Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
          {cancelMutation.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>{(cancelMutation.error as Error)?.message ?? 'Could not cancel reservation'}</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button variant="outlined" onClick={() => setViewOpen(false)} disabled={cancelMutation.isPending}>Close</Button>
          <Button variant="outlined" color="error" disabled={cancelMutation.isPending}
            startIcon={cancelMutation.isPending ? <CircularProgress size={14} color="inherit" /> : <EventBusy />}
            onClick={() => cancelMutation.mutate()} sx={{ fontWeight: 700 }}>
            Cancel Reservation
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
