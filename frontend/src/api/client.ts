import axios, { type AxiosRequestConfig } from 'axios'

const normalizeApiBaseUrl = (value: string) => value.replace(/\/$/, '')
const normalizeRootUrl = (value: string) => value.replace(/\/api\/?$/i, '').replace(/\/$/, '')

const upgradeToSecureUrl = (value: string) => {
  if (typeof window === 'undefined' || window.location.protocol !== 'https:') {
    return value
  }

  try {
    const url = new URL(value, window.location.origin)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
    }
    return url.toString()
  } catch {
    return value
  }
}

const resolveApiBaseUrl = () => {
  const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim()
  if (configuredBaseUrl) {
    return normalizeApiBaseUrl(configuredBaseUrl)
  }

  if (import.meta.env.DEV) {
    return 'http://localhost:4040/api'
  }

  return '/api'
}

export const API_BASE_URL = resolveApiBaseUrl()
const API_ROOT_URL = normalizeRootUrl(API_BASE_URL)

const resolveUploadsBaseUrl = () => {
  const configuredUploadsUrl = import.meta.env.VITE_UPLOADS_URL?.trim()
  if (configuredUploadsUrl) {
    return normalizeRootUrl(configuredUploadsUrl)
  }
  return API_ROOT_URL
}

const UPLOADS_BASE_URL = resolveUploadsBaseUrl()

const buildAbsoluteUrl = (baseUrl: string, path: string) => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  if (!baseUrl) return normalizedPath

  try {
    return new URL(normalizedPath, `${baseUrl}/`).toString()
  } catch {
    return `${baseUrl}${normalizedPath}`
  }
}

const rewriteManagedUploadUrl = (value: string) => {
  try {
    const url = new URL(
      value,
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
    )
    if (!url.pathname.startsWith('/uploads/')) {
      return value
    }
    return buildAbsoluteUrl(UPLOADS_BASE_URL, `${url.pathname}${url.search}${url.hash}`)
  } catch {
    return value
  }
}

export const resolveFileUrl = (path?: string | null): string | null => {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) {
    return upgradeToSecureUrl(rewriteManagedUploadUrl(path))
  }
  const targetBase = path.startsWith('/uploads/') ? UPLOADS_BASE_URL : API_ROOT_URL
  return upgradeToSecureUrl(buildAbsoluteUrl(targetBase, path))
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
