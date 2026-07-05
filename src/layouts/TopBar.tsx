import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar, Toolbar, IconButton, Badge, Avatar, Menu, MenuItem,
  Typography, Box, Divider, Tooltip, alpha, useTheme,
  ListItemIcon, Chip, InputBase, Paper, List, ListItem,
  ListItemText, ListItemButton, CircularProgress,
} from '@mui/material';
import {
  NotificationsNone, AccountCircle, Logout, Settings,
  Person, KeyboardArrowDown, Search, Close,
  Science, Build, Article, Assignment, VerifiedUser,
  Inventory2, QrCode,
} from '@mui/icons-material';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';

const DRAWER_WIDTH = 260;
const COLLAPSED_WIDTH = 64;

// ─── Search categories configuration ─────────────────────────────────────────
const SEARCH_CATEGORIES = [
  { key: 'ar',         label: 'AR Number',       icon: <Assignment sx={{ fontSize: 16 }} />,   placeholder: 'AR-001234',       path: '/samples' },
  { key: 'worksheet',  label: 'Worksheet No.',    icon: <Science sx={{ fontSize: 16 }} />,      placeholder: 'WS-000021',       path: '/worksheets' },
  { key: 'coa',        label: 'COA Number',       icon: <VerifiedUser sx={{ fontSize: 16 }} />, placeholder: 'COA-2024-001',    path: '/qa/coa' },
  { key: 'product',    label: 'Product Code',     icon: <QrCode sx={{ fontSize: 16 }} />,       placeholder: 'PROD-BUD-001',    path: '/products' },
  { key: 'batch',      label: 'Batch Number',     icon: <Inventory2 sx={{ fontSize: 16 }} />,   placeholder: 'BT-2024-045',     path: '/samples' },
  { key: 'chemical',   label: 'Chemical',         icon: <Science sx={{ fontSize: 16 }} />,      placeholder: 'Acetonitrile',    path: '/chemicals' },
  { key: 'instrument', label: 'Instrument',       icon: <Build sx={{ fontSize: 16 }} />,        placeholder: 'HPLC-01',         path: '/instruments' },
  { key: 'document',   label: 'Document No.',     icon: <Article sx={{ fontSize: 16 }} />,      placeholder: 'SOP-QC-001',      path: '/documents' },
];

// ─── Global Search ─────────────────────────────────────────────────────────────
function GlobalSearch() {
  const theme = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const showDropdown = focused && (query.length > 0 || true);

  // Detect matches based on prefix patterns
  const getMatchedCategories = (q: string) => {
    if (!q) return SEARCH_CATEGORIES;
    const lower = q.toLowerCase();
    return SEARCH_CATEGORIES.filter((cat) =>
      cat.label.toLowerCase().includes(lower) ||
      cat.placeholder.toLowerCase().includes(lower) ||
      q.match(/^AR-/i) && cat.key === 'ar' ||
      q.match(/^WS-/i) && cat.key === 'worksheet' ||
      q.match(/^COA-/i) && cat.key === 'coa' ||
      q.match(/^BT-/i) && cat.key === 'batch' ||
      q.match(/^SOP-|STP-|STD-/i) && cat.key === 'document' ||
      (q.match(/^[A-Z]{2,}-/) && ['ar', 'product', 'worksheet'].includes(cat.key))
    );
  };

  const matched = query ? getMatchedCategories(query) : SEARCH_CATEGORIES;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSelect = (cat: typeof SEARCH_CATEGORIES[0]) => {
    setFocused(false);
    setQuery('');
    navigate(`${cat.path}?search=${encodeURIComponent(query)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setFocused(false); setQuery(''); }
    if (e.key === 'Enter' && query && matched.length > 0) handleSelect(matched[0]);
  };

  return (
    <Box ref={containerRef} sx={{ position: 'relative', flex: 1, maxWidth: 480, mx: 3 }}>
      {/* Search input */}
      <Box
        sx={{
          display: 'flex', alignItems: 'center', gap: 1,
          px: 1.5, py: 0.625,
          borderRadius: 2,
          bgcolor: focused ? 'background.paper' : alpha(theme.palette.primary.main, 0.06),
          border: '1.5px solid',
          borderColor: focused ? 'primary.main' : 'transparent',
          transition: 'all 0.15s ease',
          cursor: 'text',
          '&:hover': { bgcolor: focused ? 'background.paper' : alpha(theme.palette.primary.main, 0.09) },
        }}
        onClick={() => { setFocused(true); inputRef.current?.focus(); }}
      >
        <Search sx={{ fontSize: 18, color: focused ? 'primary.main' : 'text.disabled', flexShrink: 0 }} />
        <InputBase
          inputRef={inputRef}
          placeholder="Search AR, Worksheet, COA, Product, Batch, Chemical..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          sx={{ flex: 1, fontSize: 13, '& input': { p: 0 } }}
        />
        {query && (
          <IconButton size="small" sx={{ p: 0.25 }} onClick={(e) => { e.stopPropagation(); setQuery(''); inputRef.current?.focus(); }}>
            <Close sx={{ fontSize: 14, color: 'text.disabled' }} />
          </IconButton>
        )}
        <Typography variant="caption" sx={{ color: 'text.disabled', display: { xs: 'none', md: 'block' }, fontFamily: 'monospace', fontSize: 11, px: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 0.75, lineHeight: 1.6 }}>
          /
        </Typography>
      </Box>

      {/* Dropdown */}
      {focused && (
        <Paper
          elevation={8}
          sx={{
            position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0,
            zIndex: 1400, borderRadius: 2, overflow: 'hidden',
            border: '1px solid', borderColor: 'divider',
            boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          }}
        >
          {/* Category hint */}
          {!query && (
            <Box sx={{ px: 2, py: 1, bgcolor: alpha(theme.palette.primary.main, 0.03), borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.disabled" fontWeight={600} sx={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Search across
              </Typography>
            </Box>
          )}
          {query && (
            <Box sx={{ px: 2, py: 1, bgcolor: alpha(theme.palette.primary.main, 0.03), borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.secondary">
                Press <strong>Enter</strong> to search in {matched[0]?.label ?? 'all categories'} — or select below
              </Typography>
            </Box>
          )}
          <List dense disablePadding>
            {(query ? matched : SEARCH_CATEGORIES).map((cat) => (
              <ListItemButton
                key={cat.key}
                onClick={() => handleSelect(cat)}
                sx={{
                  px: 2, py: 0.875,
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.06) },
                }}
              >
                <Box sx={{ mr: 1.5, color: 'primary.main', display: 'flex', alignItems: 'center' }}>{cat.icon}</Box>
                <ListItemText
                  primary={cat.label}
                  secondary={query ? `Search "${query}" in ${cat.label}` : cat.placeholder}
                  slotProps={{
                    primary: { sx: { fontSize: 13, fontWeight: 500 } },
                    secondary: { sx: { fontSize: 11 } },
                  }}
                />
                {query && (
                  <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 600, ml: 1 }}>Go</Typography>
                )}
              </ListItemButton>
            ))}
          </List>
        </Paper>
      )}
    </Box>
  );
}

// ─── TopBar ───────────────────────────────────────────────────────────────────
export default function TopBar() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { sidebarCollapsed, notifications, currentBranchId, setCurrentBranchId } = useUIStore();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null);

  const drawerWidth = sidebarCollapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;
  const handleLogout = () => { setAnchorEl(null); logout(); navigate('/login'); };
  const initials = user?.username ? user.username.slice(0, 2).toUpperCase() : 'U';

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        width: `calc(100% - ${drawerWidth}px)`,
        ml: `${drawerWidth}px`,
        transition: theme.transitions.create(['width', 'margin'], {
          easing: theme.transitions.easing.sharp,
          duration: theme.transitions.duration.enteringScreen,
        }),
        bgcolor: 'background.paper',
        color: 'text.primary',
        borderBottom: '1px solid',
        borderColor: 'divider',
        zIndex: theme.zIndex.drawer - 1,
      }}
    >
      <Toolbar sx={{ minHeight: '64px !important', gap: 1 }}>
        {/* Global Search */}
        <GlobalSearch />

        <Box sx={{ flex: 1 }} />

        {/* Notifications */}
        <Tooltip title="Notifications">
          <IconButton
            size="small"
            onClick={(e) => setNotifAnchor(e.currentTarget)}
            sx={{ color: 'text.secondary', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.06) } }}
          >
            <Badge badgeContent={notifications || null} max={99} color="error">
              <NotificationsNone />
            </Badge>
          </IconButton>
        </Tooltip>

        {/* Settings shortcut */}
        <Tooltip title="Settings">
          <IconButton
            size="small"
            onClick={() => navigate('/settings')}
            sx={{ color: 'text.secondary', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.06) } }}
          >
            <Settings />
          </IconButton>
        </Tooltip>

        {/* User menu */}
        <Box
          onClick={(e) => setAnchorEl(e.currentTarget)}
          sx={{
            display: 'flex', alignItems: 'center', gap: 1,
            cursor: 'pointer', px: 1, py: 0.5, borderRadius: 1.5,
            '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.06) },
          }}
        >
          <Avatar sx={{ width: 30, height: 30, bgcolor: theme.palette.primary.main, fontSize: 12, fontWeight: 700 }}>
            {initials}
          </Avatar>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, lineHeight: 1.2 }}>{user?.username}</Typography>
            <Typography sx={{ fontSize: 11, color: 'text.secondary', lineHeight: 1 }}>
              {user?.permissions?.includes('USER_VIEW') ? 'Administrator' : user?.permissions?.includes('WORKSHEET_APPROVE') ? 'QA Reviewer' : 'Analyst'}
            </Typography>
          </Box>
          <KeyboardArrowDown sx={{ fontSize: 16, color: 'text.secondary' }} />
        </Box>

        {/* User dropdown */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => setAnchorEl(null)}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          slotProps={{ paper: { sx: { mt: 0.5, minWidth: 200, boxShadow: '0 4px 24px rgba(0,0,0,0.12)' } } }}
        >
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{user?.username}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Tenant #{user?.tenantId}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setAnchorEl(null); navigate('/profile'); }} sx={{ fontSize: 13, gap: 1.5 }}>
            <ListItemIcon><Person fontSize="small" /></ListItemIcon>
            My Profile
          </MenuItem>
          <MenuItem onClick={() => { setAnchorEl(null); navigate('/settings'); }} sx={{ fontSize: 13, gap: 1.5 }}>
            <ListItemIcon><Settings fontSize="small" /></ListItemIcon>
            Settings
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleLogout} sx={{ fontSize: 13, gap: 1.5, color: 'error.main' }}>
            <ListItemIcon><Logout sx={{ color: 'error.main' }} fontSize="small" /></ListItemIcon>
            Sign Out
          </MenuItem>
        </Menu>

        {/* Notifications dropdown */}
        <Menu
          anchorEl={notifAnchor}
          open={Boolean(notifAnchor)}
          onClose={() => setNotifAnchor(null)}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          slotProps={{ paper: { sx: { mt: 0.5, width: 340, boxShadow: '0 4px 24px rgba(0,0,0,0.12)' } } }}
        >
          <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography sx={{ fontWeight: 600, fontSize: 14 }}>Notifications</Typography>
            {notifications > 0 && <Chip label={notifications} size="small" color="error" sx={{ height: 20, fontSize: 11 }} />}
          </Box>
          <Divider />
          {[
            { text: 'Worksheets awaiting review', count: 5, color: '#1565c0' },
            { text: 'Instruments due for calibration', count: 2, color: '#e65100' },
            { text: 'Chemicals near expiry', count: 3, color: '#f57c00' },
          ].map((n) => (
            <MenuItem key={n.text} sx={{ fontSize: 13, gap: 1.5, py: 1 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: n.color, flexShrink: 0 }} />
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontSize: 13 }}>{n.text}</Typography>
              </Box>
              <Chip label={n.count} size="small" sx={{ height: 18, fontSize: 11, fontWeight: 700 }} />
            </MenuItem>
          ))}
          <Divider />
          <Box sx={{ px: 2, py: 1, textAlign: 'center' }}>
            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 600, cursor: 'pointer' }} onClick={() => { setNotifAnchor(null); navigate('/dashboard'); }}>
              View all notifications
            </Typography>
          </Box>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
