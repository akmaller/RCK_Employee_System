import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import MenuIcon from '@mui/icons-material/Menu'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'
import type { AppSettings } from '@/api/settings'
import { resolveFileUrl } from '@/api/client'

const drawerWidth = 248
const collapsedDrawerWidth = 78

export const AppLayout = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [defaultFavicon] = useState(() => {
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    return link?.href ?? ''
  })

  const settingsQuery = useAppSettingsQuery()
  const appSettings: AppSettings | null | undefined = settingsQuery.data

  const handleOpenMobileNav = () => setMobileNavOpen((prev) => !prev)
  const handleCloseMobileNav = () => setMobileNavOpen(false)
  const handleToggleSidebar = () => setSidebarCollapsed((prev) => !prev)

  const currentDrawerWidth = sidebarCollapsed ? collapsedDrawerWidth : drawerWidth

  useEffect(() => {
    const title = appSettings?.applicationName?.trim() || 'RCK Employee System'
    document.title = title
  }, [appSettings?.applicationName])

  useEffect(() => {
    const iconUrl = resolveFileUrl(appSettings?.iconUrl || appSettings?.logoUrl) || defaultFavicon
    if (!iconUrl) return
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    // Uploaded branding can be PNG/JPEG as well as SVG. Let the browser detect it.
    link.removeAttribute('type')
    link.href = iconUrl
  }, [appSettings?.iconUrl, appSettings?.logoUrl, defaultFavicon])

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
        position: 'relative',
        overflowX: 'clip',
        '&::before': {
          content: '""',
          position: 'fixed',
          inset: '0 0 auto 0',
          height: { xs: 140, md: 180 },
          pointerEvents: 'none',
          background:
            'linear-gradient(135deg, rgba(18, 183, 166, 0.16) 0%, rgba(45, 168, 246, 0.08) 52%, rgba(255, 255, 255, 0) 100%)',
        },
      }}
    >
      <Sidebar
        variant="permanent"
        collapsed={sidebarCollapsed}
        onCollapseToggle={handleToggleSidebar}
        appSettings={appSettings}
      />
      <Sidebar
        variant="temporary"
        open={mobileNavOpen}
        onClose={handleCloseMobileNav}
        collapsed={false}
        appSettings={appSettings}
      />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          position: 'relative',
          ml: { xs: 0, md: `${currentDrawerWidth}px` },
          pb: { xs: 4, md: 5 },
        }}
      >
        <IconButton
          onClick={handleOpenMobileNav}
          aria-label="Buka navigasi"
          sx={{
            display: { xs: mobileNavOpen ? 'none' : 'inline-flex', md: 'none' },
            position: 'fixed',
            top: 12,
            left: 12,
            zIndex: (theme) => theme.zIndex.drawer + 2,
            width: 38,
            height: 38,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            boxShadow: '0 10px 28px rgba(17, 63, 66, 0.12)',
            '&:hover': {
              bgcolor: 'background.paper',
            },
          }}
        >
          <MenuIcon fontSize="small" />
        </IconButton>
        <Box
          sx={{
            width: '100%',
            maxWidth: 1600,
            mx: 'auto',
            minWidth: 0,
            py: { xs: 1.5, md: 2.5 },
            px: { xs: 1.25, sm: 1.5, md: 2.5 },
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}

export default AppLayout
