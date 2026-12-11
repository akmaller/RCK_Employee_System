import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import type { AlertColor } from '@mui/material/Alert'

export interface NotificationPayload {
  type?: AlertColor
  message: string
  duration?: number
}

interface NotificationContextValue {
  notify: (payload: NotificationPayload) => void
  success: (message: string, duration?: number) => void
  error: (message: string, duration?: number) => void
  warning: (message: string, duration?: number) => void
  info: (message: string, duration?: number) => void
}

interface QueueItem extends Required<NotificationPayload> {
  id: number
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [current, setCurrent] = useState<QueueItem | null>(null)
  const [open, setOpen] = useState(false)

  const notify = useCallback((payload: NotificationPayload) => {
    setQueue((previous) => [
      ...previous,
      {
        id: Date.now() + previous.length,
        type: payload.type ?? 'info',
        message: payload.message,
        duration: payload.duration ?? 4000,
      },
    ])
  }, [])

  useEffect(() => {
    if (current || queue.length === 0) return
    setCurrent(queue[0])
    setQueue((previous) => previous.slice(1))
    setOpen(true)
  }, [current, queue])

  const handleClose = (_event?: SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') return
    setOpen(false)
  }

  const value = useMemo<NotificationContextValue>(
    () => ({
      notify,
      success: (message, duration) => notify({ type: 'success', message, duration }),
      error: (message, duration) => notify({ type: 'error', message, duration }),
      warning: (message, duration) => notify({ type: 'warning', message, duration }),
      info: (message, duration) => notify({ type: 'info', message, duration }),
    }),
    [notify],
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={current?.duration ?? 4000}
        onClose={handleClose}
        TransitionProps={{
          onExited: () => {
            setCurrent(null)
          },
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={current?.type ?? 'info'}
          onClose={handleClose}
          variant="filled"
          sx={{ width: '100%', alignItems: 'center' }}
        >
          {current?.message}
        </Alert>
      </Snackbar>
    </NotificationContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useNotificationContext = () => {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotificationContext must be used within NotificationProvider')
  }
  return context
}
