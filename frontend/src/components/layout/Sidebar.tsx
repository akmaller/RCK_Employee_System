import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Drawer from '@mui/material/Drawer'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import Avatar from '@mui/material/Avatar'
import Toolbar from '@mui/material/Toolbar'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import { alpha, useTheme } from '@mui/material/styles'
import type { DrawerProps } from '@mui/material/Drawer'
import BadgeIcon from '@mui/icons-material/Badge'
import ArticleIcon from '@mui/icons-material/Article'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import TimerIcon from '@mui/icons-material/Timer'
import DashboardIcon from '@mui/icons-material/Dashboard'
import GroupAddIcon from '@mui/icons-material/GroupAdd'
import SettingsIcon from '@mui/icons-material/Settings'
import LogoutIcon from '@mui/icons-material/Logout'
import LightModeIcon from '@mui/icons-material/LightMode'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import KeyboardDoubleArrowLeftIcon from '@mui/icons-material/KeyboardDoubleArrowLeft'
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight'
import { useAuth } from '@/hooks/useAuth'
import { useThemeMode } from '@/providers/ThemeModeProvider'
import type { AppSettings } from '@/api/settings'

const drawerWidth = 260

interface SidebarProps {
  variant?: DrawerProps['variant']
  open?: boolean
  onClose?: () => void
  collapsed?: boolean
  onCollapseToggle?: () => void
  appSettings?: AppSettings | null
}

const menuItems = [
  {
    label: 'Dashboard',
    icon: <DashboardIcon />,
    path: '/dashboard',
  },
  {
    label: 'Data Pegawai',
    icon: <BadgeIcon />,
    path: '/employees',
  },
  {
    label: 'Jabatan & Struktur',
    icon: <GroupAddIcon />,
    path: '/positions',
  },
  {
    label: 'Kontrak Kerja',
    icon: <ArticleIcon />,
    path: '/contracts',
  },
  {
    label: 'Slip Gaji',
    icon: <ReceiptLongIcon />,
    path: '/salary-slips',
  },
  {
    label: 'Absensi & Lembur',
    icon: <TimerIcon />,
    path: '/attendance',
  },
  {
    label: 'Pengaturan',
    icon: <SettingsIcon />,
    path: '/settings',
  },
]

export const Sidebar = ({
  variant = 'permanent',
  open = false,
  onClose,
  collapsed = false,
  onCollapseToggle,
  appSettings,
}: SidebarProps) => {
  const { user, logout } = useAuth()
  const { mode, toggleMode } = useThemeMode()
  const theme = useTheme()
  const isDarkMode = theme.palette.mode === 'dark'
  const sidebarWidth = collapsed ? 84 : drawerWidth
  
  const hoverBg = isDarkMode
    ? alpha(theme.palette.primary.main, 0.12)
    : 'rgba(37, 99, 235, 0.08)'
  const selectedBoxShadow = isDarkMode
    ? '0 12px 24px rgba(12, 74, 110, 0.45)'
    : '0 12px 24px rgba(37, 99, 235, 0.25)'
  const modeToggleLabel = mode === 'light' ? 'Mode Gelap' : 'Mode Terang'
  const collapseLabel = collapsed ? 'Perbesar Sidebar' : 'Sembunyikan Sidebar'
  const logoutLabel = 'Keluar'
  const applicationName = appSettings?.applicationName ?? 'Sistem Pegawai'
  
  const footerText = appSettings?.footerText ?? `© ${new Date().getFullYear()} ${applicationName}`
  
  const location = useLocation()
  const navigate = useNavigate()

  const activePath = useMemo(() => {
    const match = menuItems.find((item) => location.pathname.startsWith(item.path))
    return match?.path ?? '/dashboard'
  }, [location.pathname])

  const isPermanent = variant === 'permanent'

  return (
    <Drawer
      variant={variant}
      sx={{
        width: sidebarWidth,
        flexShrink: 0,
        display: isPermanent ? { xs: 'none', md: 'contents' } : { xs: 'block', md: 'none' },
        '& .MuiDrawer-paper': {
          width: sidebarWidth,
          boxSizing: 'border-box',
          borderRight: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.paper,
          display: 'flex',
          flexDirection: 'column',
          overflowX: 'hidden',
          transition: 'width 200ms ease',
        },
      }}
      ModalProps={{ keepMounted: true }}
      open={isPermanent ? true : open}
      onClose={onClose}
    >
      <Toolbar sx={{ minHeight: { xs: 64, md: 15 }, px: 0 }} />
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          justifyContent: collapsed ? 'center' : 'flex-end',
          px: 2,
          pb: 1,
        }}
      >
        {isPermanent && onCollapseToggle && (
          <Tooltip title={collapseLabel} placement="right">
            <Button
              size="small"
              variant="outlined"
              onClick={onCollapseToggle}
              startIcon={collapsed ? <KeyboardDoubleArrowRightIcon /> : <KeyboardDoubleArrowLeftIcon />}
              aria-label={collapseLabel}
              sx={{
                borderRadius: 999,
                px: 2,
                minWidth: 0,
                justifyContent: 'center',
                '& .MuiButton-startIcon': {
                  margin: 0,
                },
              }}
            >
              {!collapsed && collapseLabel}
            </Button>
          </Tooltip>
        )}
      </Box>
      <Box sx={{ px: collapsed ? 1.5 : 3, pb: 2 }}>
        
      </Box>

      <Divider sx={{ mx: collapsed ? 1.5 : 3, mb: 1, borderColor: theme.palette.divider }} />

      <List sx={{ px: collapsed ? 0.5 : 1 }}>
        {menuItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <ListItemButton
              selected={activePath === item.path}
              onClick={() => {
                navigate(item.path)
                if (!isPermanent) {
                  onClose?.()
                }
              }}
              sx={{
                mx: collapsed ? 1 : 2,
                my: 0.5,
                borderRadius: 2,
                px: 2,
                py: 1.2,
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                transition: (theme) =>
                  theme.transitions.create(['background-color', 'transform'], {
                    duration: theme.transitions.duration.shorter,
                  }),
                '& .MuiListItemIcon-root': {
                  color: theme.palette.text.secondary,
                  minWidth: collapsed ? 0 : 36,
                  justifyContent: 'center',
                },
                '&.Mui-selected': {
                  bgcolor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                  boxShadow: selectedBoxShadow,
                  transform: 'translateY(-2px)',
                  '& .MuiListItemIcon-root': {
                    color: theme.palette.primary.contrastText,
                  },
                },
                '&:hover': {
                  bgcolor: hoverBg,
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              {!collapsed && (
                <ListItemText
                  primary={
                    <Typography variant="body1" fontWeight={600}>
                      {item.label}
                    </Typography>
                  }
                />
              )}
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      <Box sx={{ mt: 'auto', px: collapsed ? 1.5 : 3, pb: 2 }}>
        <Divider sx={{ mb: 2, borderColor: theme.palette.divider }} />
        <Stack spacing={1.5} alignItems={collapsed ? 'center' : 'stretch'}>
          {collapsed ? (
            <Tooltip title={modeToggleLabel} placement="right">
              <Button
                variant="outlined"
                startIcon={mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
                onClick={toggleMode}
                fullWidth={false}
                aria-label={modeToggleLabel}
                sx={{
                  px: 1,
                  minWidth: 0,
                  justifyContent: 'center',
                }}
              />
            </Tooltip>
          ) : (
            <Button
              variant="outlined"
              startIcon={mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
              onClick={toggleMode}
              fullWidth
              aria-label={modeToggleLabel}
              sx={{ justifyContent: 'flex-start' }}
            >
              {modeToggleLabel}
            </Button>
          )}
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar sx={{ bgcolor: 'secondary.main', width: 44, height: 44, fontWeight: 600 }}>
              {user?.fullName?.[0]?.toUpperCase() ?? 'R'}
            </Avatar>
            {!collapsed && (
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" fontWeight={600} noWrap>
                  {user?.fullName ?? 'Administrator'}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {user?.role ?? 'ADMIN'}
                </Typography>
              </Box>
            )}
          </Stack>
          {collapsed ? (
            <Tooltip title={logoutLabel} placement="right">
              <Button
                variant="contained"
                color="primary"
                startIcon={<LogoutIcon />}
                onClick={logout}
                fullWidth={false}
                aria-label={logoutLabel}
                sx={{
                  px: 1.25,
                  minWidth: 0,
                  justifyContent: 'center',
                }}
              />
            </Tooltip>
          ) : (
            <Button
              variant="contained"
              color="primary"
              startIcon={<LogoutIcon />}
              onClick={logout}
              fullWidth
              aria-label={logoutLabel}
            >
              {logoutLabel}
            </Button>
          )}
          {!collapsed && (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              {footerText}
            </Typography>
          )}
        </Stack>
      </Box>
    </Drawer>
  )
}

export default Sidebar
