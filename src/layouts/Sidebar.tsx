import React, { useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText,
  Collapse, Tooltip, Typography, Avatar, useTheme,
} from '@mui/material';
import {
  Dashboard, Science, Assignment, Article, Build,
  Storage, People, School, Biotech,
  TrendingUp, Security, AccountTree,
  ExpandLess, ExpandMore, ChevronLeft, ChevronRight,
  Assessment, Gavel, Radar, Shield, AdminPanelSettings,
  VerifiedUser, Category, PlaylistAddCheck,
  FolderSpecial, Straighten, Business,
  MedicalServices, Inventory, Settings,
  ReceiptLong, ScienceOutlined, HistoryEdu,
  LocalShipping, Inventory2, HourglassTop,
} from '@mui/icons-material';
import { useUIStore } from '../store/uiStore';
import { useAuthStore } from '../store/authStore';

const DRAWER_WIDTH = 260;
const COLLAPSED_WIDTH = 64;

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  children?: NavItem[];
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <Dashboard />, path: '/dashboard' },

  // ── Master Data ──────────────────────────────────────────────────────────────
  {
    id: 'master', label: 'Master Data', icon: <FolderSpecial />,
    children: [
      { id: 'products',   label: 'Products',   icon: <MedicalServices />, path: '/products',   permission: 'PRODUCT_VIEW' },
      { id: 'chemicals',  label: 'Chemicals',  icon: <Science />,         path: '/chemicals',  permission: 'CHEMICAL_VIEW' },
      { id: 'instruments-master', label: 'Instruments', icon: <Build />,  path: '/instruments', permission: 'INSTRUMENT_VIEW' },
      { id: 'suppliers',  label: 'Suppliers',  icon: <Business />,        path: '/suppliers',  permission: 'SUPPLIER_VIEW' },
    ],
  },

  // ── Laboratory ───────────────────────────────────────────────────────────────
  {
    id: 'lab', label: 'Laboratory', icon: <Science />,
    children: [
      { id: 'samples',         label: 'Sample Registration',  icon: <Biotech />,         path: '/samples',             permission: 'SAMPLE_VIEW' },
      { id: 'worksheets',      label: 'Worksheets',           icon: <Assignment />,      path: '/worksheets',          permission: 'WORKSHEET_VIEW' },
      { id: 'ws-templates',    label: 'Worksheet Templates',  icon: <PlaylistAddCheck />, path: '/worksheets/templates', permission: 'WORKSHEET_VIEW' },
      { id: 'coa',         label: 'COA',                 icon: <VerifiedUser />, path: '/qa/coa',         permission: 'COA_VIEW' },
      { id: 'stability',   label: 'Stability',           icon: <TrendingUp />,   path: '/stability',      permission: 'STABILITY_VIEW' },
      { id: 'oos',         label: 'OOS / OOT',           icon: <Radar />,        path: '/qa/oos',         permission: 'OOS_VIEW' },
    ],
  },

  // ── Inventory ────────────────────────────────────────────────────────────────
  {
    id: 'inventory', label: 'Inventory', icon: <Inventory />,
    children: [
      { id: 'chemical-inventory', label: 'Chemical Inventory', icon: <ScienceOutlined />, path: '/chemicals',         permission: 'CHEMICAL_VIEW' },
      { id: 'chem-requests',      label: 'Chemical Requests',  icon: <HourglassTop />,   path: '/chemicals/requests',     permission: 'CHEMICAL_VIEW' },
      { id: 'chem-distribution',  label: 'Distribution',       icon: <LocalShipping />,  path: '/chemicals/distribution', permission: 'CHEMICAL_VIEW' },
      { id: 'chem-stock',         label: 'Stock & Ledger',     icon: <Inventory2 />,     path: '/chemicals/stock',        permission: 'CHEMICAL_VIEW' },
      { id: 'storage',            label: 'Transactions',       icon: <Storage />,         path: '/storage',           permission: 'STORAGE_VIEW' },
      { id: 'standards',          label: 'Standards',          icon: <Straighten />,      path: '/containers',        permission: 'CONTAINER_VIEW' },
    ],
  },

  // ── Quality ──────────────────────────────────────────────────────────────────
  {
    id: 'quality', label: 'Quality', icon: <Shield />,
    children: [
      { id: 'documents',  label: 'Documents',            icon: <Article />,      path: '/documents',     permission: 'DOCUMENT_VIEW' },
      { id: 'training',   label: 'Training',             icon: <School />,       path: '/training',      permission: 'TRAINING_VIEW' },
      { id: 'audit',      label: 'Audit Trail',          icon: <Security />,     path: '/audit',         permission: 'AUDIT_VIEW' },
      { id: 'signatures', label: 'Electronic Signatures',icon: <HistoryEdu />,   path: '/audit',         permission: 'AUDIT_VIEW' },
    ],
  },

  // ── Administration ───────────────────────────────────────────────────────────
  {
    id: 'admin', label: 'Administration', icon: <AdminPanelSettings />,
    permission: 'USER_VIEW',
    children: [
      { id: 'admin-users', label: 'Users',    icon: <People />,   path: '/admin/users',       permission: 'USER_VIEW' },
      { id: 'admin-roles', label: 'Roles',    icon: <Shield />,   path: '/admin/roles',       permission: 'ROLE_VIEW' },
      { id: 'admin-settings', label: 'Settings', icon: <Settings />, path: '/admin/permissions', permission: 'PERMISSION_VIEW' },
    ],
  },
];

export default function Sidebar() {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const { user, hasPermission } = useAuthStore();
  const [expanded, setExpanded] = useState<string[]>(['lab', 'master']);

  const drawerWidth = sidebarCollapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;

  const toggleExpand = (id: string) => {
    setExpanded((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const isActive = (path?: string) => !!path && location.pathname === path;
  const isParentActive = (item: NavItem): boolean =>
    item.children?.some((c) => isActive(c.path) || isParentActive(c)) ?? false;

  const filterByPermission = (items: NavItem[]): NavItem[] => {
    // If no permissions loaded yet, show all items (avoids blank sidebar on slow auth)
    const permissionsLoaded = Array.isArray(user?.permissions) && user.permissions.length > 0;
    if (!permissionsLoaded) return items;
    return items
      .filter((item) => !item.permission || hasPermission(item.permission))
      .map((item) =>
        item.children
          ? { ...item, children: filterByPermission(item.children) }
          : item
      )
      .filter((item) => !item.children || item.children.length > 0);
  };

  const visibleNavItems = useMemo(
    () => filterByPermission(NAV_ITEMS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.permissions]
  );

  const renderNavItem = (item: NavItem, depth = 0): React.ReactNode => {
    const hasChildren = !!item.children?.length;
    const active = isActive(item.path);
    const parentActive = isParentActive(item);
    const isExpanded = expanded.includes(item.id);

    const buttonSx = {
      minHeight: 44,
      pl: depth > 0 ? 4 : 1.5,
      pr: 1.5,
      justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
      borderRadius: 0,
      '&.Mui-selected': {
        bgcolor: 'rgba(255,255,255,0.15) !important',
        color: '#fff !important',
      },
      '&:hover': {
        bgcolor: 'rgba(255,255,255,0.08) !important',
        color: '#fff !important',
      },
    };

    if (hasChildren && sidebarCollapsed) {
      return (
        <Tooltip key={item.id} title={item.label} placement="right">
          <ListItemButton onClick={toggleSidebar} sx={{ ...buttonSx, justifyContent: 'center' }}>
            <ListItemIcon sx={{ minWidth: 0, color: parentActive ? '#fff' : 'rgba(255,255,255,0.6)' }}>
              {item.icon}
            </ListItemIcon>
          </ListItemButton>
        </Tooltip>
      );
    }

    return (
      <React.Fragment key={item.id}>
        <Tooltip title={sidebarCollapsed ? item.label : ''} placement="right">
          <ListItemButton
            selected={active}
            onClick={() => hasChildren ? toggleExpand(item.id) : item.path && navigate(item.path)}
            sx={{
              ...buttonSx,
              color: active ? '#fff' : parentActive ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.65)',
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: sidebarCollapsed ? 0 : 36,
                mr: sidebarCollapsed ? 0 : 1,
                color: 'inherit',
                '& svg': { fontSize: depth > 0 ? 18 : 22 },
              }}
            >
              {item.icon}
            </ListItemIcon>
            {!sidebarCollapsed && (
              <>
                <ListItemText
                  primary={item.label}
                  slotProps={{ primary: {
                    noWrap: true,
                    sx: {
                      fontSize: depth > 0 ? 13 : 14,
                      fontWeight: active || parentActive ? 600 : 500,
                    },
                  } }}
                />
 {hasChildren && (isExpanded ? <ExpandLess /> : <ExpandMore />)}
              </>
            )}
          </ListItemButton>
        </Tooltip>
        {hasChildren && !sidebarCollapsed && (
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {item.children!.map((child) => renderNavItem(child, depth + 1))}
            </List>
          </Collapse>
        )}
      </React.Fragment>
    );
  };

  const initials = useMemo(() => (user?.username || 'U').slice(0, 2).toUpperCase(), [user]);

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          background: 'linear-gradient(180deg, #0F4C75 0%, #0A3254 100%)',
          color: 'white',
          overflow: 'hidden',
          transition: theme.transitions.create('width', {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          borderRight: 'none',
        },
      }}
    >
      {/* Logo */}
      <Box
        sx={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          px: sidebarCollapsed ? 1 : 2.5,
          gap: 1.5,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          flexShrink: 0,
        }}
      >
        <Box
          sx={{
            width: 36, height: 36, borderRadius: 2,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Science sx={{ fontSize: 20, color: '#fff' }} />
        </Box>
        {!sidebarCollapsed && (
          <Box>
            <Typography variant="h6" sx={{ color: '#fff', lineHeight: 1.1, fontWeight: 700, fontSize: 15 }}>
              Sivaya
            </Typography>
            <Typography sx={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              LIMS Platform
            </Typography>
          </Box>
        )}
      </Box>

      {/* Nav */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          pt: 1,
          pb: 1,
          '&::-webkit-scrollbar': { width: 4 },
          '&::-webkit-scrollbar-thumb': { background: 'rgba(255,255,255,0.15)', borderRadius: 2 },
        }}
      >
        <List component="nav" disablePadding>
          {visibleNavItems.map((item) => renderNavItem(item))}
        </List>
      </Box>

      {/* Footer */}
      <Box sx={{ borderTop: '1px solid rgba(255,255,255,0.1)', p: 1 }}>
        {!sidebarCollapsed && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1, mb: 0.5 }}>
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'rgba(255,255,255,0.2)', fontSize: 12, fontWeight: 700 }}>
              {initials}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ color: '#fff', fontSize: 13, fontWeight: 600 }} noWrap>
                {user?.username || 'User'}
              </Typography>
              <Typography sx={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>
                Tenant #{user?.tenantId}
              </Typography>
            </Box>
          </Box>
        )}
        <Tooltip title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
          <ListItemButton
            onClick={toggleSidebar}
            sx={{
              borderRadius: 1,
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              color: 'rgba(255,255,255,0.5)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.08)', color: '#fff' },
              px: 1.5,
              minHeight: 36,
            }}
          >
            <ListItemIcon sx={{ minWidth: sidebarCollapsed ? 0 : 36, mr: sidebarCollapsed ? 0 : 1, color: 'inherit' }}>
 {sidebarCollapsed ? <ChevronRight /> : <ChevronLeft />}
            </ListItemIcon>
            {!sidebarCollapsed && (
              <ListItemText primary="Collapse" slotProps={{ primary: { sx: { fontSize: 12, fontWeight: 500 } } }} />
            )}
          </ListItemButton>
        </Tooltip>
      </Box>
    </Drawer>
  );
}
