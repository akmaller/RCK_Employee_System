import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAppSettings, updateAppSettings } from '@/api/settings'
import type { AppSettings } from '@/api/settings'

export const SETTINGS_QUERY_KEY = ['app-settings']

export const useAppSettingsQuery = () =>
  useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: getAppSettings,
  })

export const useAppSettings = () => {
  const queryClient = useQueryClient()

  const settingsQuery = useAppSettingsQuery()

  const updateMutation = useMutation({
    mutationFn: (payload: FormData) => updateAppSettings(payload),
    onSuccess: (data: AppSettings) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEY, data)
    },
  })

  return { settingsQuery, updateMutation }
}
