import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'
import type { AppSettings } from '@/api/settings'

const drawerWidth = 260
const collapsedDrawerWidth = 84

export const AppLayout = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [defaultFavicon] = useState(() => {
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    return link?.href ?? ''
  })

  const settingsQuery = useAppSettingsQuery()
  const appSettings: AppSettings | null | undefined = settingsQuery.data

  const handleOpenMobileNav = () => setMobileNavOpen(true)
  const handleCloseMobileNav = () => setMobileNavOpen(false)
  const handleToggleSidebar = () => setSidebarCollapsed((prev) => !prev)

  const currentDrawerWidth = sidebarCollapsed ? collapsedDrawerWidth : drawerWidth

  useEffect(() => {
    const title = appSettings?.applicationName?.trim() || 'RCK Employee System'
    document.title = title
  }, [appSettings?.applicationName])

  useEffect(() => {
    const iconUrl = appSettings?.iconUrl || defaultFavicon
    if (!iconUrl) return
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = iconUrl
  }, [appSettings?.iconUrl, defaultFavicon])

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'fixed',
          inset: { xs: 'auto -40% 10% auto', md: 'auto -10% 20% auto' },
          width: { xs: 220, md: 380 },
          height: { xs: 220, md: 380 },
          borderRadius: '50%',
          pointerEvents: 'none',
          background:
            'linear-gradient(135deg, rgba(37, 99, 235, 0.08) 0%, rgba(14, 116, 144, 0.06) 45%, rgba(56, 189, 248, 0.05) 100%)',
          filter: 'blur(0px)',
        },
      }}
    >
      <Topbar
        onMenuToggle={handleOpenMobileNav}
        sidebarOffset={currentDrawerWidth}
        appSettings={appSettings}
      />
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
          position: 'relative',
          ml: { xs: 0, md: `${currentDrawerWidth}px` },
          px: { xs: 0, md: 0 },
          pb: { xs: 6, md: 8 },
        }}
      >
        <Toolbar />
        <Box
          sx={{
            width: '100%',
            py: { xs: 3, md: 4 },
            px: { xs: 1.5, md: 2, lg: 2.5 },
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}

export default AppLayout
