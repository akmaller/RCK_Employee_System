import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Drawer from '@mui/material/Drawer'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Avatar from '@mui/material/Avatar'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import { alpha, useTheme } from '@mui/material/styles'
import type { DrawerProps } from '@mui/material/Drawer'
import BadgeIcon from '@mui/icons-material/Badge'
import ArticleIcon from '@mui/icons-material/Article'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import TimerIcon from '@mui/icons-material/Timer'
import DashboardIcon from '@mui/icons-material/Dashboard'
import GroupAddIcon from '@mui/icons-material/GroupAdd'
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts'
import SettingsIcon from '@mui/icons-material/Settings'
import LogoutIcon from '@mui/icons-material/Logout'
import LightModeIcon from '@mui/icons-material/LightMode'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import KeyboardDoubleArrowLeftIcon from '@mui/icons-material/KeyboardDoubleArrowLeft'
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight'
import CloseIcon from '@mui/icons-material/Close'
import { useAuth } from '@/hooks/useAuth'
import { useThemeMode } from '@/providers/ThemeModeProvider'
import type { AppSettings } from '@/api/settings'
import { resolveFileUrl } from '@/api/client'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'

const expandedWidth = 248
const collapsedWidth = 78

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
    icon: <DashboardIcon fontSize="small" />,
    path: '/dashboard',
  },
  {
    label: 'Data Pegawai',
    icon: <BadgeIcon fontSize="small" />,
    path: '/employees',
  },
  {
    label: 'Jabatan & Struktur',
    icon: <GroupAddIcon fontSize="small" />,
    path: '/positions',
  },
  {
    label: 'Kontrak Kerja',
    icon: <ArticleIcon fontSize="small" />,
    path: '/contracts',
  },
  {
    label: 'Slip Gaji',
    icon: <ReceiptLongIcon fontSize="small" />,
    path: '/salary-slips',
  },
  {
    label: 'Absensi & Lembur',
    icon: <TimerIcon fontSize="small" />,
    path: '/attendance',
  },
  {
    label: 'Pengaturan',
    icon: <SettingsIcon fontSize="small" />,
    path: '/settings',
  },
  { label: 'Pengaturan User', icon: <ManageAccountsIcon fontSize="small" />, path: '/settings/users' },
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
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const sidebarWidth = variant === 'permanent' ? (collapsed ? collapsedWidth : expandedWidth) : expandedWidth
  const isPermanent = variant === 'permanent'
  const location = useLocation()
  const navigate = useNavigate()

  const activePath = useMemo(() => {
    const match = [...menuItems].sort((a, b) => b.path.length - a.path.length).find((item) => location.pathname.startsWith(item.path))
    return match?.path ?? '/dashboard'
  }, [location.pathname])

  const applicationName = appSettings?.applicationName?.trim() || 'Sistem Pegawai'
  const applicationDescription = appSettings?.applicationDescription?.trim() || 'Panel administrasi'
  const brandImageUrl = resolveFileUrl(appSettings?.iconUrl || appSettings?.logoUrl)
  const footerText = appSettings?.footerText ?? `© ${new Date().getFullYear()} ${applicationName}`
  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
  const selectedBackground =
    theme.palette.mode === 'light'
      ? 'rgba(18, 183, 166, 0.09)'
      : alpha(theme.palette.primary.main, 0.16)
  const hoverBackground =
    theme.palette.mode === 'light'
      ? 'rgba(18, 183, 166, 0.05)'
      : alpha(theme.palette.primary.main, 0.1)
  const utilityButtonSx = {
    width: 36,
    height: 36,
    border: '1px solid',
    borderColor: 'divider',
    bgcolor: 'background.paper',
    color: 'text.secondary',
    flexShrink: 0,
    '&:hover': {
      bgcolor: hoverBackground,
      color: 'primary.main',
      borderColor: alpha(theme.palette.primary.main, 0.24),
    },
  } as const
  const primaryUtilityButtonSx = {
    width: 36,
    height: 36,
    bgcolor: 'primary.main',
    color: 'primary.contrastText',
    flexShrink: 0,
    '&:hover': {
      bgcolor: 'primary.dark',
    },
  } as const

  const handleNavigate = (path: string) => {
    navigate(path)
    if (!isPermanent) {
      onClose?.()
    }
  }

  const handleModeToggle = () => {
    toggleMode()
  }

  const handleLogout = () => {
    logout()
    setLogoutDialogOpen(false)
    if (!isPermanent) {
      onClose?.()
    }
  }

  return (
    <>
      <Drawer
        variant={variant}
        sx={{
          width: sidebarWidth,
          flexShrink: 0,
          display: isPermanent ? { xs: 'none', md: 'contents' } : { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            width: sidebarWidth,
            boxSizing: 'border-box',
            overflowX: 'hidden',
            transition: 'width 180ms ease',
            ...(isPermanent
              ? null
              : {
                  width: 'min(86vw, 320px)',
                  boxShadow: '0 24px 60px rgba(17, 63, 66, 0.18)',
                }),
          },
        }}
        ModalProps={{ keepMounted: true }}
        open={isPermanent ? true : open}
        onClose={onClose}
      >
      <Box sx={{ px: collapsed ? 1.25 : 2, pt: 1.25, pb: 1 }}>
        <Stack
          direction="row"
          spacing={collapsed ? 0 : 1}
          alignItems="flex-start"
          justifyContent={collapsed ? 'center' : 'space-between'}
        >
          <Stack
            direction="row"
            spacing={collapsed ? 0 : 1.25}
            alignItems="center"
            sx={{ minWidth: 0, flex: 1 }}
          >
            {brandImageUrl ? (
              <Avatar
                variant="square"
                src={brandImageUrl}
                alt={applicationName}
                sx={{
                  width: collapsed ? 30 : 36,
                  height: collapsed ? 30 : 36,
                  bgcolor: 'background.paper',
                  flexShrink: 0,
                  '& img': { objectFit: 'contain' },
                }}
              />
            ) : (
              <Box
                sx={{
                  width: 8,
                  height: 34,
                  background: 'linear-gradient(180deg, #12B7A6 0%, #2DA8F6 100%)',
                  flexShrink: 0,
                }}
              />
            )}
            {!collapsed && (
              <Box sx={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
                <Typography
                  variant="subtitle2"
                  noWrap
                  sx={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}
                >
                  {applicationName}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    mt: 0.25,
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitBoxOrient: 'vertical',
                    WebkitLineClamp: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    wordBreak: 'break-word',
                  }}
                >
                  {applicationDescription}
                </Typography>
                <Typography
                  variant="caption"
                  color="primary.main"
                  sx={{
                    mt: 0.75,
                    display: 'inline-flex',
                    maxWidth: '100%',
                    px: 0.75,
                    py: 0.35,
                    bgcolor: alpha(theme.palette.primary.main, 0.08),
                    fontWeight: 700,
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {todayLabel}
                </Typography>
              </Box>
            )}
          </Stack>

          {!isPermanent && (
            <IconButton
              size="small"
              onClick={onClose}
              aria-label="Tutup navigasi"
              sx={utilityButtonSx}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          )}

          {isPermanent && onCollapseToggle && !collapsed && (
            <Tooltip title="Sembunyikan sidebar" placement="right">
              <IconButton
                size="small"
                onClick={onCollapseToggle}
                aria-label="Sembunyikan sidebar"
                sx={utilityButtonSx}
              >
                <KeyboardDoubleArrowLeftIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {isPermanent && onCollapseToggle && collapsed && (
            <Tooltip title="Perbesar sidebar" placement="right">
              <IconButton
                size="small"
                onClick={onCollapseToggle}
                aria-label="Perbesar sidebar"
                sx={utilityButtonSx}
              >
                <KeyboardDoubleArrowRightIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      </Box>

      <List sx={{ px: collapsed ? 0.75 : 1.5, pt: 0.5 }}>
        {menuItems.map((item) => {
          const selected = activePath === item.path

          return (
            <ListItem key={item.path} disablePadding>
              <Tooltip title={collapsed ? item.label : ''} placement="right">
                <ListItemButton
                  selected={selected}
                  onClick={() => handleNavigate(item.path)}
                  sx={{
                    position: 'relative',
                    px: collapsed ? 1 : item.path === '/settings/users' ? 3 : 1.35,
                    py: 0.95,
                    minHeight: 40,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    '& .MuiListItemIcon-root': {
                      minWidth: collapsed ? 0 : 34,
                      color: selected ? 'primary.main' : 'text.secondary',
                      justifyContent: 'center',
                    },
                    '&::before': selected
                      ? {
                          content: '""',
                          position: 'absolute',
                          inset: '0 auto 0 0',
                          width: 3,
                          background: 'linear-gradient(180deg, #12B7A6 0%, #2DA8F6 100%)',
                        }
                      : undefined,
                    '&.Mui-selected': {
                      bgcolor: selectedBackground,
                      color: 'text.primary',
                    },
                    '&.Mui-selected:hover': {
                      bgcolor: selectedBackground,
                    },
                    '&:hover': {
                      bgcolor: hoverBackground,
                    },
                  }}
                >
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  {!collapsed && (
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{
                        noWrap: true,
                        fontSize: '0.88rem',
                        fontWeight: selected ? 700 : 600,
                      }}
                    />
                  )}
                </ListItemButton>
              </Tooltip>
            </ListItem>
          )
        })}
      </List>

      <Box sx={{ mt: 'auto', px: collapsed ? 1.25 : 2, pb: 1.75, pt: 1.25 }}>
        <Stack spacing={1.25}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent={collapsed ? 'center' : 'space-between'}
          >
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ minWidth: 0, flex: collapsed ? '0 0 auto' : 1 }}
            >
              <Avatar
                variant="square"
                sx={{
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  width: 36,
                  height: 36,
                  fontWeight: 700,
                  fontSize: '1rem',
                }}
              >
                {user?.fullName?.[0]?.toUpperCase() ?? 'A'}
              </Avatar>
              {!collapsed && (
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                    {user?.fullName ?? 'Administrator'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {user?.role ?? 'ADMIN'}
                  </Typography>
                </Box>
              )}
            </Stack>

            {!collapsed && (
              <Stack direction="row" spacing={0.75}>
                <Tooltip title={mode === 'light' ? 'Mode Gelap' : 'Mode Terang'} placement="top">
                  <IconButton
                    size="small"
                    onClick={handleModeToggle}
                    aria-label={mode === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
                    sx={utilityButtonSx}
                  >
                    {mode === 'light' ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
                <Tooltip title="Keluar" placement="top">
                  <IconButton
                    size="small"
                    onClick={() => setLogoutDialogOpen(true)}
                    aria-label="Keluar"
                    sx={primaryUtilityButtonSx}
                  >
                    <LogoutIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            )}
          </Stack>

          {collapsed && (
            <Stack direction="row" spacing={0.75} justifyContent="center">
              <Tooltip title={mode === 'light' ? 'Mode Gelap' : 'Mode Terang'} placement="right">
                <IconButton
                  size="small"
                  onClick={handleModeToggle}
                  aria-label={mode === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
                  sx={utilityButtonSx}
                >
                  {mode === 'light' ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
              <Tooltip title="Keluar" placement="right">
                <IconButton
                  size="small"
                  onClick={() => setLogoutDialogOpen(true)}
                  aria-label="Keluar"
                  sx={primaryUtilityButtonSx}
                >
                  <LogoutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          )}

          {!collapsed && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                lineHeight: 1.45,
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                wordBreak: 'break-word',
              }}
            >
              {footerText}
            </Typography>
          )}
        </Stack>
      </Box>
      </Drawer>
      <ConfirmationDialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={handleLogout}
        title="Akhiri sesi admin?"
        description="Anda akan keluar dari panel administrasi dan perlu login kembali untuk melanjutkan pekerjaan."
        confirmLabel="Keluar"
        confirmColor="primary"
      />
    </>
  )
}

export default Sidebar
