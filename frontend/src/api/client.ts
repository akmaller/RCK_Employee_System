import axios, { type AxiosRequestConfig } from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'
export const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, '')

export const resolveFileUrl = (path?: string | null): string | null => {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) {
    return path
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${API_ROOT_URL}${normalizedPath}`
}
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

type RetriableRequestConfig = AxiosRequestConfig & {
  _retry?: boolean
}

let refreshPromise: Promise<void> | null = null

const triggerRefresh = async () => {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post('/auth/refresh')
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      originalRequest.url &&
      !originalRequest.url.includes('/auth/login') &&
      !originalRequest.url.includes('/auth/refresh')
    ) {
      originalRequest._retry = true
      try {
        await triggerRefresh()
        return apiClient(originalRequest)
      } catch (refreshError) {
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  },
)

export const handleApiError = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Terjadi kesalahan koneksi ke server'
    return message
  }
  return 'Terjadi kesalahan yang tidak diketahui'
}
