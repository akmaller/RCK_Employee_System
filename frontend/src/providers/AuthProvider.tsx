import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { AuthUser } from '@/api/types'

interface AuthState {
  token: string | null
  user: AuthUser | null
}

interface AuthContextValue extends AuthState {
  isAuthenticated: boolean
  login: (payload: { token: string; user: AuthUser }) => void
  logout: () => void
}

const STORAGE_KEY = 'rck_auth_state'

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const loadState = (): AuthState => {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { token: null, user: null }
  }

  try {
    return JSON.parse(raw) as AuthState
  } catch (error) {
    console.warn('Failed to parse auth state', error)
    return { token: null, user: null }
  }
}

const persistState = (state: AuthState) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>(() => loadState())

  const login = useCallback((payload: { token: string; user: AuthUser }) => {
    setState({ token: payload.token, user: payload.user })
    persistState({ token: payload.token, user: payload.user })
  }, [])

  const logout = useCallback(() => {
    setState({ token: null, user: null })
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      token: state.token,
      user: state.user,
      isAuthenticated: Boolean(state.token),
      login,
      logout,
    }),
    [login, logout, state.token, state.user],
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
