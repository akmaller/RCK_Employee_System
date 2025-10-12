import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import MenuIcon from '@mui/icons-material/Menu'
import Avatar from '@mui/material/Avatar'
import type { AppSettings } from '@/api/settings'

interface TopbarProps {
  onMenuToggle: () => void
  sidebarOffset: number
  appSettings?: AppSettings | null
}

export const Topbar = ({ onMenuToggle, sidebarOffset, appSettings }: TopbarProps) => {
  const title = appSettings?.applicationName ?? 'Sistem Informasi Pegawai'
  const subtitle = appSettings?.applicationDescription ?? 'RCK Employee System'
  const iconUrl = appSettings?.iconUrl ?? null

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        zIndex: (theme) => theme.zIndex.drawer,
        borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
        width: { md: `calc(100% - ${sidebarOffset}px)` },
        ml: { md: `${sidebarOffset}px` },
      }}
    >
      <Toolbar
        sx={{
          gap: 2,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          py: { xs: 1, md: 1.5 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuToggle}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              borderRadius: 2,
              border: '1px solid rgba(148, 163, 184, 0.35)',
            }}
            aria-label="Buka navigasi"
          >
            <MenuIcon />
          </IconButton>
          <Box sx={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 1 }}> 
            {iconUrl && (
              <Avatar
                src={iconUrl}
                alt="Aplikasi"
                sx={{ width: 32, height: 32, display: { xs: 'none', sm: 'inline-flex' } }}
              />
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" fontWeight={700} noWrap>
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {subtitle}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Toolbar>
    </AppBar>
  )
}

export default Topbar
