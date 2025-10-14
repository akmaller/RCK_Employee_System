import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AuthUser } from '@/api/types'
import { getCurrentUser, logoutSession } from '@/api/auth'

interface AuthState {
  user: AuthUser | null
}

interface AuthContextValue extends AuthState {
  isAuthenticated: boolean
  isLoading: boolean
  login: (user: AuthUser) => void
  logout: () => void
}

const STORAGE_KEY = 'rck_auth_state'

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const loadState = (): AuthState => {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { user: null }
  }

  try {
    return JSON.parse(raw) as AuthState
  } catch (error) {
    console.warn('Failed to parse auth state', error)
    return { user: null }
  }
}

const persistState = (state: AuthState) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>(() => loadState())
  const [isLoading, setIsLoading] = useState<boolean>(true)

  useEffect(() => {
    let active = true
    const hydrate = async () => {
      if (state.user) {
        setIsLoading(false)
        return
      }
      try {
        const user = await getCurrentUser()
        if (!active) return
        setState({ user })
        persistState({ user })
      } catch {
        if (!active) return
        setState({ user: null })
        localStorage.removeItem(STORAGE_KEY)
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void hydrate()

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = useCallback((user: AuthUser) => {
    setState({ user })
    persistState({ user })
    setIsLoading(false)
  }, [])

  const logout = useCallback(() => {
    void logoutSession().catch((error) => {
      console.warn('Failed to revoke session', error)
    })
    setState({ user: null })
    localStorage.removeItem(STORAGE_KEY)
    setIsLoading(false)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      isAuthenticated: Boolean(state.user),
      isLoading,
      login,
      logout,
    }),
    [isLoading, login, logout, state.user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuthContext = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuthContext must be used within AuthProvider')
  }
  return context
}
