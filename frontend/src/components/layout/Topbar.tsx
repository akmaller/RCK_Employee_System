import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Avatar from '@mui/material/Avatar'
import MenuIcon from '@mui/icons-material/Menu'
import CloseIcon from '@mui/icons-material/Close'
import type { AppSettings } from '@/api/settings'
import { resolveFileUrl } from '@/api/client'

interface TopbarProps {
  onMenuToggle: () => void
  mobileNavOpen: boolean
  sidebarOffset: number
  appSettings?: AppSettings | null
}

export const Topbar = ({ onMenuToggle, mobileNavOpen, sidebarOffset, appSettings }: TopbarProps) => {
  const title = appSettings?.applicationName ?? 'Sistem Informasi Pegawai'
  const subtitle = appSettings?.applicationDescription ?? 'Panel administrasi'
  const iconUrl = resolveFileUrl(appSettings?.iconUrl || appSettings?.logoUrl)
  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        zIndex: (theme) => theme.zIndex.drawer + 1,
        width: { md: `calc(100% - ${sidebarOffset}px)` },
        ml: { md: `${sidebarOffset}px` },
      }}
    >
      <Toolbar
        sx={{
          gap: 2,
          minHeight: 64,
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 1.25, md: 2.5 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuToggle}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
            aria-label={mobileNavOpen ? 'Tutup navigasi' : 'Buka navigasi'}
          >
            {mobileNavOpen ? <CloseIcon fontSize="small" /> : <MenuIcon fontSize="small" />}
          </IconButton>
          {iconUrl ? (
            <Avatar variant="square" src={iconUrl} alt={title} sx={{ width: 28, height: 28, '& img': { objectFit: 'contain' } }} />
          ) : (
            <Box
              sx={{
                width: 12,
                height: 28,
                background: 'linear-gradient(180deg, #12B7A6 0%, #2DA8F6 100%)',
                flexShrink: 0,
              }}
            />
          )}
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              {title}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: { xs: 'none', sm: 'block' } }}>
              {subtitle}
            </Typography>
          </Box>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center">
          <Box
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              px: 1.25,
              py: 0.75,
              bgcolor: 'rgba(18, 183, 166, 0.08)',
              color: 'primary.dark',
              typography: 'caption',
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            Admin Panel
          </Box>
          <Box
            sx={{
              px: { xs: 1, sm: 1.25 },
              py: 0.75,
              bgcolor: 'background.paper',
              boxShadow: '0 8px 20px rgba(17, 63, 66, 0.06)',
              typography: 'caption',
              color: 'text.secondary',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {todayLabel}
          </Box>
        </Stack>
      </Toolbar>
    </AppBar>
  )
}

export default Topbar
