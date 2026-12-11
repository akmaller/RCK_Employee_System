import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import App from './App'
import './index.css'
import { AuthProvider } from './providers/AuthProvider'
import { NotificationProvider } from './providers/NotificationProvider'
import { ThemeModeProvider } from './providers/ThemeModeProvider'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeModeProvider>
          <NotificationProvider>
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="id">
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </LocalizationProvider>
          </NotificationProvider>
        </ThemeModeProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
