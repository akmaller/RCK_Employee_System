import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import FormControl from '@mui/material/FormControl'
import RadioGroup from '@mui/material/RadioGroup'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import UploadIcon from '@mui/icons-material/Upload'
import CloudDownloadIcon from '@mui/icons-material/CloudDownload'
import RestoreIcon from '@mui/icons-material/Restore'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import FormSection from '@/components/ui/FormSection'
import LoadingState from '@/components/ui/LoadingState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
import { useAppSettings, SETTINGS_QUERY_KEY } from '@/hooks/useAppSettings'
import { useNotifier } from '@/hooks/useNotifier'
import { handleApiError } from '@/api/client'
import type { CardOrientation, EmployeeCardFieldKey } from '@/api/settings'
import {
  exportDatabase,
  importDatabase,
  updateAdminAccount,
  type AdminAccountPayload,
} from '@/api/settings'

const FIELD_OPTIONS: Array<{ value: EmployeeCardFieldKey; label: string }> = [
  { value: 'fullName', label: 'Nama Lengkap' },
  { value: 'nationalId', label: 'NIK' },
  { value: 'position', label: 'Jabatan' },
  { value: 'startDate', label: 'Mulai Kerja' },
  { value: 'phoneNumber', label: 'No. Telepon' },
  { value: 'email', label: 'Email' },
  { value: 'bloodType', label: 'Golongan Darah' },
  { value: 'address', label: 'Alamat' },
]

const DEFAULT_FIELD_ORDER = FIELD_OPTIONS.map((option) => option.value)
const DEFAULT_SELECTED_FIELDS = DEFAULT_FIELD_ORDER.slice(0, 5)

const schema = z.object({
  applicationName: z.string().max(255).optional().or(z.literal('')),
  applicationDescription: z.string().optional().or(z.literal('')),
  footerText: z.string().optional().or(z.literal('')),
  salarySlipSignature: z.string().optional().or(z.literal('')),
  directorName: z.string().optional().or(z.literal('')),
  treasurerName: z.string().optional().or(z.literal('')),
  employmentCertificateSignerName: z.string().optional().or(z.literal('')),
  employmentCertificateSignerPosition: z.string().optional().or(z.literal('')),
  employeeCardBackgroundUrl: z.string().url('Masukkan URL valid').optional().or(z.literal('')),
  employeeCardBackgroundBackUrl: z.string().url('Masukkan URL valid').optional().or(z.literal('')),
  employeeCardOrientation: z.enum(['LANDSCAPE', 'PORTRAIT']).optional(),
  employeeCardVisibleFields: z
    .array(z.enum(DEFAULT_FIELD_ORDER))
    .min(1, 'Pilih minimal satu informasi untuk ditampilkan')
    .max(DEFAULT_FIELD_ORDER.length)
    .optional(),
})

type SettingsFormSchema = z.infer<typeof schema>

type BrandingKind = 'logo' | 'icon' | 'backgroundFront' | 'backgroundBack'

const defaultValues: SettingsFormSchema = {
  applicationName: '',
  applicationDescription: '',
  footerText: '',
  salarySlipSignature: '',
  directorName: '',
  treasurerName: '',
  employmentCertificateSignerName: '',
  employmentCertificateSignerPosition: '',
  employeeCardBackgroundUrl: '',
  employeeCardBackgroundBackUrl: '',
  employeeCardOrientation: 'LANDSCAPE',
  employeeCardVisibleFields: DEFAULT_SELECTED_FIELDS,
}

const settingsFieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
}

const useObjectUrl = (file: File | null) => {
  const objectUrl = useMemo(() => {
    if (!file) return null
    return URL.createObjectURL(file)
  }, [file])

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  return objectUrl
}

export const SettingsPage = () => {
  const queryClient = useQueryClient()
  const { settingsQuery, updateMutation } = useAppSettings()
  const notifier = useNotifier()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<SettingsFormSchema>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [iconFile, setIconFile] = useState<File | null>(null)
  const [backgroundFrontFile, setBackgroundFrontFile] = useState<File | null>(null)
  const [backgroundBackFile, setBackgroundBackFile] = useState<File | null>(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [removeIcon, setRemoveIcon] = useState(false)
  const [removeBackgroundFront, setRemoveBackgroundFront] = useState(false)
  const [removeBackgroundBack, setRemoveBackgroundBack] = useState(false)
  const [currentLogoUrl, setCurrentLogoUrl] = useState('')
  const [currentIconUrl, setCurrentIconUrl] = useState('')
  const [currentBackgroundFrontUrl, setCurrentBackgroundFrontUrl] = useState('')
  const [currentBackgroundBackUrl, setCurrentBackgroundBackUrl] = useState('')

  const logoObjectUrl = useObjectUrl(logoFile)
  const iconObjectUrl = useObjectUrl(iconFile)
  const backgroundFrontObjectUrl = useObjectUrl(backgroundFrontFile)
  const backgroundBackObjectUrl = useObjectUrl(backgroundBackFile)

  const selectedFields = watch('employeeCardVisibleFields', DEFAULT_SELECTED_FIELDS)
  const selectedOrientation = watch('employeeCardOrientation', 'LANDSCAPE')

  const ensureFieldArray = (value: unknown): EmployeeCardFieldKey[] => {
    if (Array.isArray(value)) {
      const filtered = value.filter((item): item is EmployeeCardFieldKey =>
        typeof item === 'string' && DEFAULT_FIELD_ORDER.includes(item as EmployeeCardFieldKey),
      )
      return filtered
        .sort((a, b) => DEFAULT_FIELD_ORDER.indexOf(a) - DEFAULT_FIELD_ORDER.indexOf(b))
        .slice()
    }
    return DEFAULT_SELECTED_FIELDS.slice()
  }

  useEffect(() => {
    if (settingsQuery.data) {
      const visibleFields = ensureFieldArray(settingsQuery.data.employeeCardVisibleFields)
      reset({
        applicationName: settingsQuery.data.applicationName ?? '',
        applicationDescription: settingsQuery.data.applicationDescription ?? '',
        footerText: settingsQuery.data.footerText ?? '',
        salarySlipSignature: settingsQuery.data.salarySlipSignature ?? '',
        directorName: settingsQuery.data.directorName ?? '',
        treasurerName: settingsQuery.data.treasurerName ?? '',
        employmentCertificateSignerName:
          settingsQuery.data.employmentCertificateSignerName ?? '',
        employmentCertificateSignerPosition:
          settingsQuery.data.employmentCertificateSignerPosition ?? '',
        employeeCardBackgroundUrl: settingsQuery.data.employeeCardBackgroundUrl ?? '',
        employeeCardBackgroundBackUrl: settingsQuery.data.employeeCardBackgroundBackUrl ?? '',
        employeeCardOrientation: settingsQuery.data.employeeCardOrientation ?? 'LANDSCAPE',
        employeeCardVisibleFields: visibleFields.length ? visibleFields : DEFAULT_SELECTED_FIELDS,
      })
      setCurrentLogoUrl(settingsQuery.data.logoUrl ?? '')
      setCurrentIconUrl(settingsQuery.data.iconUrl ?? '')
      setCurrentBackgroundFrontUrl(settingsQuery.data.employeeCardBackgroundUrl ?? '')
      setCurrentBackgroundBackUrl(settingsQuery.data.employeeCardBackgroundBackUrl ?? '')
      setLogoFile(null)
      setIconFile(null)
      setBackgroundFrontFile(null)
      setBackgroundBackFile(null)
      setRemoveLogo(false)
      setRemoveIcon(false)
      setRemoveBackgroundFront(false)
      setRemoveBackgroundBack(false)
    }
  }, [settingsQuery.data, reset])

  const [adminUsername, setAdminUsername] = useState('')
  const [adminFullName, setAdminFullName] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null)
  const adminAccount = settingsQuery.data?.adminAccount ?? null

  useEffect(() => {
    if (adminAccount) {
      setAdminUsername(adminAccount.username ?? '')
      setAdminFullName(adminAccount.fullName ?? '')
      setAdminPassword('')
    }
  }, [adminAccount])

  const queryError = settingsQuery.error
  const loading = settingsQuery.isLoading

  const handleBrandingFileChange = (event: ChangeEvent<HTMLInputElement>, kind: BrandingKind) => {
    const file = event.target.files?.[0]
    if (!file) return
    switch (kind) {
      case 'logo':
        setLogoFile(file)
        setRemoveLogo(false)
        break
      case 'icon':
        setIconFile(file)
        setRemoveIcon(false)
        break
      case 'backgroundFront':
        setBackgroundFrontFile(file)
        setRemoveBackgroundFront(false)
        setCurrentBackgroundFrontUrl('')
        setValue('employeeCardBackgroundUrl', '')
        break
      case 'backgroundBack':
        setBackgroundBackFile(file)
        setRemoveBackgroundBack(false)
        setCurrentBackgroundBackUrl('')
        setValue('employeeCardBackgroundBackUrl', '')
        break
      default:
        break
    }
    event.target.value = ''
  }

  const handleRemoveBranding = (kind: BrandingKind) => {
    switch (kind) {
      case 'logo':
        setLogoFile(null)
        setRemoveLogo(true)
        setCurrentLogoUrl('')
        break
      case 'icon':
        setIconFile(null)
        setRemoveIcon(true)
        setCurrentIconUrl('')
        break
      case 'backgroundFront':
        setBackgroundFrontFile(null)
        setRemoveBackgroundFront(true)
        setCurrentBackgroundFrontUrl('')
        setValue('employeeCardBackgroundUrl', '')
        break
      case 'backgroundBack':
        setBackgroundBackFile(null)
        setRemoveBackgroundBack(true)
        setCurrentBackgroundBackUrl('')
        setValue('employeeCardBackgroundBackUrl', '')
        break
      default:
        break
    }
  }

  const handleFieldToggle = (field: EmployeeCardFieldKey, checked: boolean) => {
    const current = ensureFieldArray(selectedFields)
    let updated: EmployeeCardFieldKey[]
    if (checked) {
      if (current.includes(field)) return
      updated = [...current, field]
    } else {
      updated = current.filter((item) => item !== field)
    }
    const ordered = updated.sort(
      (a, b) => DEFAULT_FIELD_ORDER.indexOf(a) - DEFAULT_FIELD_ORDER.indexOf(b),
    )
    setValue('employeeCardVisibleFields', ordered, { shouldDirty: true })
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      const formData = new FormData()
      formData.append('applicationName', values.applicationName ?? '')
      formData.append('applicationDescription', values.applicationDescription ?? '')
      formData.append('footerText', values.footerText ?? '')
      formData.append('salarySlipSignature', values.salarySlipSignature ?? '')
      formData.append('directorName', values.directorName ?? '')
      formData.append('treasurerName', values.treasurerName ?? '')
      formData.append(
        'employmentCertificateSignerName',
        values.employmentCertificateSignerName ?? '',
      )
      formData.append(
        'employmentCertificateSignerPosition',
        values.employmentCertificateSignerPosition ?? '',
      )
      formData.append('employeeCardBackgroundUrl', values.employeeCardBackgroundUrl ?? '')
      formData.append('employeeCardBackgroundBackUrl', values.employeeCardBackgroundBackUrl ?? '')

      const orientation = values.employeeCardOrientation ?? 'LANDSCAPE'
      const visibleFields = ensureFieldArray(values.employeeCardVisibleFields)
      formData.append('employeeCardOrientation', orientation)
      formData.append('employeeCardVisibleFields', JSON.stringify(visibleFields))

      if (logoFile) formData.append('logo', logoFile)
      if (iconFile) formData.append('icon', iconFile)
      if (backgroundFrontFile) formData.append('employeeCardBackground', backgroundFrontFile)
      if (backgroundBackFile) formData.append('employeeCardBackgroundBack', backgroundBackFile)
      if (removeLogo) formData.append('removeLogo', 'true')
      if (removeIcon) formData.append('removeIcon', 'true')
      if (removeBackgroundFront) formData.append('removeEmployeeCardBackground', 'true')
      if (removeBackgroundBack) formData.append('removeEmployeeCardBackgroundBack', 'true')

      const updated = await updateMutation.mutateAsync(formData)
      setCurrentLogoUrl(updated.logoUrl ?? '')
      setCurrentIconUrl(updated.iconUrl ?? '')
      setCurrentBackgroundFrontUrl(updated.employeeCardBackgroundUrl ?? '')
      setCurrentBackgroundBackUrl(updated.employeeCardBackgroundBackUrl ?? '')
      const updatedFields = ensureFieldArray(updated.employeeCardVisibleFields)
      reset({
        applicationName: updated.applicationName ?? '',
        applicationDescription: updated.applicationDescription ?? '',
        footerText: updated.footerText ?? '',
        salarySlipSignature: updated.salarySlipSignature ?? '',
        directorName: updated.directorName ?? '',
        treasurerName: updated.treasurerName ?? '',
        employmentCertificateSignerName:
          updated.employmentCertificateSignerName ?? '',
        employmentCertificateSignerPosition:
          updated.employmentCertificateSignerPosition ?? '',
        employeeCardBackgroundUrl: updated.employeeCardBackgroundUrl ?? '',
        employeeCardBackgroundBackUrl: updated.employeeCardBackgroundBackUrl ?? '',
        employeeCardOrientation: updated.employeeCardOrientation ?? 'LANDSCAPE',
        employeeCardVisibleFields: updatedFields,
      })
      setLogoFile(null)
      setIconFile(null)
      setBackgroundFrontFile(null)
      setBackgroundBackFile(null)
      setRemoveLogo(false)
      setRemoveIcon(false)
      setRemoveBackgroundFront(false)
      setRemoveBackgroundBack(false)
      notifier.success('Pengaturan berhasil disimpan')
    } catch (error) {
      notifier.error(handleApiError(error))
    }
  })

  const displayLogo = logoObjectUrl || currentLogoUrl
  const displayIcon = iconObjectUrl || currentIconUrl
  const displayBackgroundFront = backgroundFrontObjectUrl || currentBackgroundFrontUrl
  const displayBackgroundBack = backgroundBackObjectUrl || currentBackgroundBackUrl

  const hasBrandingChanges =
    logoFile ||
    iconFile ||
    backgroundFrontFile ||
    backgroundBackFile ||
    removeLogo ||
    removeIcon ||
    removeBackgroundFront ||
    removeBackgroundBack

  const adminMutation = useMutation({
    mutationFn: (payload: AdminAccountPayload) => updateAdminAccount(payload),
    onSuccess: (data) => {
      notifier.success(data.message)
      queryClient.setQueryData(SETTINGS_QUERY_KEY, (previous: unknown) => {
        if (!previous || typeof previous !== 'object') return previous
        return Array.isArray(previous)
          ? previous
          : { ...(previous as Record<string, unknown>), adminAccount: data.adminAccount }
      })
      setAdminPassword('')
    },
    onError: (error) => {
      notifier.error(handleApiError(error))
    },
  })

  const exportMutation = useMutation({
    mutationFn: exportDatabase,
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
      const link = document.createElement('a')
      link.href = url
      link.download = `rck_employee_system-${timestamp}.db`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      notifier.success('Backup database berhasil diunduh')
    },
    onError: (error) => {
      notifier.error(handleApiError(error))
    },
  })

  const importMutation = useMutation({
    mutationFn: (payload: FormData) => importDatabase(payload),
    onSuccess: (data) => {
      notifier.success(data.message)
    },
    onError: (error) => {
      notifier.error(handleApiError(error))
    },
  })

  const importInputRef = useRef<HTMLInputElement>(null)

  const handleTriggerImport = () => {
    if (!importMutation.isPending) {
      importInputRef.current?.click()
    }
  }

  const handleImportChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPendingImportFile(file)
    event.target.value = ''
  }

  const handleAdminSubmit = () => {
    const payload: AdminAccountPayload = {
      username: adminUsername.trim(),
      fullName: adminFullName.trim() ? adminFullName.trim() : undefined,
    }
    if (adminPassword.trim()) {
      payload.password = adminPassword.trim()
    }
    adminMutation.mutate(payload)
  }

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Kontrol Sistem"
        title="Pengaturan Sistem"
        description="Kelola identitas aplikasi, konfigurasi kartu pegawai, keamanan admin, dan utilitas database dari satu area yang lebih rapi."
        stats={[
          { label: 'Nama Aplikasi', value: watch('applicationName') || 'Belum diatur' },
          { label: 'Orientasi Kartu', value: selectedOrientation === 'LANDSCAPE' ? 'Landscape' : 'Portrait' },
          { label: 'Field Kartu', value: ensureFieldArray(selectedFields).length },
          { label: 'Admin Aktif', value: adminUsername || 'Belum diatur' },
        ]}
      />

      {queryError && <Alert severity="error">{handleApiError(queryError)}</Alert>}

      {loading ? (
        <LoadingState
          title="Memuat pengaturan sistem"
          description="Identitas aplikasi, branding, keamanan admin, dan konfigurasi kartu sedang disiapkan."
          minHeight={320}
        />
      ) : (
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3} alignItems="stretch">
          <Box component="section" sx={{ flex: 1 }}>
            <form onSubmit={onSubmit}>
              <Stack spacing={3}>
                <SectionPanel
                  title="Identitas Aplikasi"
                  description="Informasi dasar untuk log sheet, slip gaji, dan surat digital lain dalam satu susunan yang lebih padat."
                >
                  <Stack spacing={2.5}>
                    <Box sx={settingsFieldGridSx}>
                      <Box sx={{ gridColumn: { xs: '1', md: '1 / -1' } }}>
                        <TextField
                          label="Nama Aplikasi"
                          placeholder="Contoh: RCK Employee System"
                          fullWidth
                          {...register('applicationName')}
                          error={Boolean(errors.applicationName)}
                          helperText={errors.applicationName?.message}
                        />
                      </Box>
                      <Box sx={{ gridColumn: { xs: '1', md: '1 / -1' } }}>
                        <TextField
                          label="Deskripsi"
                          placeholder="Deskripsi singkat aplikasi"
                          fullWidth
                          multiline
                          minRows={3}
                          {...register('applicationDescription')}
                          error={Boolean(errors.applicationDescription)}
                          helperText={errors.applicationDescription?.message}
                        />
                      </Box>
                    </Box>
                    <FormSection
                      title="Pejabat dan Dokumen"
                      description="Nama penandatangan dan elemen footer yang dipakai pada dokumen administrasi."
                    >
                      <Box sx={settingsFieldGridSx}>
                        <TextField
                          label="Nama Direktur"
                          placeholder="Contoh: Budi Santoso"
                          fullWidth
                          {...register('directorName')}
                          error={Boolean(errors.directorName)}
                          helperText={errors.directorName?.message}
                        />
                        <TextField
                          label="Nama Bendahara"
                          placeholder="Contoh: Siti Aminah"
                          fullWidth
                          {...register('treasurerName')}
                          error={Boolean(errors.treasurerName)}
                          helperText={errors.treasurerName?.message}
                        />
                        <TextField
                          label="Teks Footer"
                          placeholder="© 2025 Perusahaan Anda"
                          fullWidth
                          {...register('footerText')}
                          error={Boolean(errors.footerText)}
                          helperText={errors.footerText?.message}
                        />
                        <TextField
                          label="Tanda Tangan Slip Gaji"
                          placeholder="Direktur / Bendahara"
                          fullWidth
                          {...register('salarySlipSignature')}
                          error={Boolean(errors.salarySlipSignature)}
                          helperText={errors.salarySlipSignature?.message}
                        />
                        <TextField
                          label="Nama Penandatangan Surat Keterangan Kerja"
                          placeholder="Contoh: Budi Santoso"
                          fullWidth
                          {...register('employmentCertificateSignerName')}
                          error={Boolean(errors.employmentCertificateSignerName)}
                          helperText={errors.employmentCertificateSignerName?.message}
                        />
                        <TextField
                          label="Jabatan Penandatangan Surat Keterangan Kerja"
                          placeholder="Contoh: Human Resources Manager"
                          fullWidth
                          {...register('employmentCertificateSignerPosition')}
                          error={Boolean(errors.employmentCertificateSignerPosition)}
                          helperText={errors.employmentCertificateSignerPosition?.message}
                        />
                      </Box>
                    </FormSection>
                  </Stack>
                </SectionPanel>

                <SectionPanel
                  title="Branding"
                  description="Atur logo, ikon, dan latar kartu pegawai dengan panel upload yang lebih ringan dan konsisten."
                >
                  <Stack spacing={2}>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                        gap: 2,
                      }}
                    >
                      <BrandingUploader
                        label="Logo"
                        previewUrl={displayLogo}
                        file={logoFile}
                        onFileChange={(event) => handleBrandingFileChange(event, 'logo')}
                        onRemove={() => handleRemoveBranding('logo')}
                      />
                      <BrandingUploader
                        label="Ikon"
                        previewUrl={displayIcon}
                        file={iconFile}
                        onFileChange={(event) => handleBrandingFileChange(event, 'icon')}
                        onRemove={() => handleRemoveBranding('icon')}
                        variant="circle"
                      />
                    </Box>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                        gap: 2,
                      }}
                    >
                      <BrandingUploader
                        label="Background Kartu (Depan)"
                        previewUrl={displayBackgroundFront}
                        file={backgroundFrontFile}
                        onFileChange={(event) => handleBrandingFileChange(event, 'backgroundFront')}
                        onRemove={() => handleRemoveBranding('backgroundFront')}
                        variant="background"
                        helperText="Rekomendasi rasio landscape seperti 16:10."
                      />
                      <BrandingUploader
                        label="Background Kartu (Belakang)"
                        previewUrl={displayBackgroundBack}
                        file={backgroundBackFile}
                        onFileChange={(event) => handleBrandingFileChange(event, 'backgroundBack')}
                        onRemove={() => handleRemoveBranding('backgroundBack')}
                        variant="background"
                        helperText="Gunakan resolusi tinggi agar hasil cetak tetap tajam."
                      />
                    </Box>
                  </Stack>
                </SectionPanel>

                <SectionPanel
                  title="Kartu Pegawai"
                  description="Tentukan orientasi dan data yang akan tampil pada kartu pegawai tanpa panel yang berlebihan."
                >
                  <Stack spacing={2}>
                    <FormSection
                      title="Orientasi"
                      description="Pilih bentuk kartu sesuai kebutuhan cetak dan identitas visual perusahaan."
                    >
                      <FormControl component="fieldset">
                        <RadioGroup
                          row
                          value={selectedOrientation}
                          onChange={(event) =>
                            setValue('employeeCardOrientation', event.target.value as CardOrientation, {
                              shouldDirty: true,
                            })
                          }
                        >
                          <FormControlLabel value="LANDSCAPE" control={<Radio />} label="Landscape" />
                          <FormControlLabel value="PORTRAIT" control={<Radio />} label="Portrait" />
                        </RadioGroup>
                      </FormControl>
                    </FormSection>

                    <FormSection
                      title="Informasi Ditampilkan"
                      description="Urutan data mengikuti daftar di bawah. Nonaktifkan field yang tidak diperlukan pada kartu."
                    >
                      <Stack spacing={1.5}>
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                            gap: 1,
                          }}
                        >
                          {FIELD_OPTIONS.map((option) => (
                            <Box key={option.value} sx={{ px: 1.25, py: 1, bgcolor: 'rgba(255, 255, 255, 0.8)' }}>
                              <FormControlLabel
                                control={
                                  <Checkbox
                                    checked={selectedFields?.includes(option.value) ?? false}
                                    onChange={(event) => handleFieldToggle(option.value, event.target.checked)}
                                  />
                                }
                                label={option.label}
                              />
                            </Box>
                          ))}
                        </Box>
                        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
                          {ensureFieldArray(selectedFields).map((field) => {
                            const option = FIELD_OPTIONS.find((item) => item.value === field)
                            return <Chip key={field} label={option?.label ?? field} size="small" />
                          })}
                        </Stack>
                        {errors.employeeCardVisibleFields && (
                          <Typography variant="caption" color="error">
                            {errors.employeeCardVisibleFields.message}
                          </Typography>
                        )}
                      </Stack>
                    </FormSection>
                  </Stack>
                </SectionPanel>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="flex-end">
                  <Button
                    variant="outlined"
                    onClick={() => {
                      if (!settingsQuery.data) return
                      const visibleFields = ensureFieldArray(settingsQuery.data.employeeCardVisibleFields)
                      reset({
                        applicationName: settingsQuery.data.applicationName ?? '',
                        applicationDescription: settingsQuery.data.applicationDescription ?? '',
                        footerText: settingsQuery.data.footerText ?? '',
                        salarySlipSignature: settingsQuery.data.salarySlipSignature ?? '',
                        directorName: settingsQuery.data.directorName ?? '',
                        treasurerName: settingsQuery.data.treasurerName ?? '',
                        employmentCertificateSignerName:
                          settingsQuery.data.employmentCertificateSignerName ?? '',
                        employmentCertificateSignerPosition:
                          settingsQuery.data.employmentCertificateSignerPosition ?? '',
                        employeeCardBackgroundUrl: settingsQuery.data.employeeCardBackgroundUrl ?? '',
                        employeeCardBackgroundBackUrl: settingsQuery.data.employeeCardBackgroundBackUrl ?? '',
                        employeeCardOrientation: settingsQuery.data.employeeCardOrientation ?? 'LANDSCAPE',
                        employeeCardVisibleFields: visibleFields.length ? visibleFields : DEFAULT_SELECTED_FIELDS,
                      })
                      setLogoFile(null)
                      setIconFile(null)
                      setBackgroundFrontFile(null)
                      setBackgroundBackFile(null)
                      setRemoveLogo(false)
                      setRemoveIcon(false)
                      setRemoveBackgroundFront(false)
                      setRemoveBackgroundBack(false)
                    }}
                  >
                    Reset
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={(!isDirty && !hasBrandingChanges) || updateMutation.isPending}
                    startIcon={updateMutation.isPending ? <CircularProgress size={18} /> : undefined}
                  >
                    {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
                  </Button>
                </Stack>

              </Stack>
            </form>
          </Box>

          <Box
            component="aside"
            sx={{
              flex: { xs: 1, lg: '0 0 360px' },
            }}
          >
            <Stack spacing={3}>
              <SectionPanel
                title="Keamanan Admin"
                description="Perbarui kredensial admin aktif dari panel yang lebih ringkas."
              >
                <Stack spacing={2}>
                  <TextField
                    label="Username Admin"
                    value={adminUsername}
                    onChange={(event) => setAdminUsername(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Nama Lengkap"
                    value={adminFullName}
                    onChange={(event) => setAdminFullName(event.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Password Baru"
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    helperText="Kosongkan jika tidak ingin mengubah password."
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    onClick={handleAdminSubmit}
                    disabled={!adminUsername.trim() || adminMutation.isPending}
                    startIcon={adminMutation.isPending ? <CircularProgress size={18} /> : undefined}
                  >
                    {adminMutation.isPending ? 'Menyimpan...' : 'Simpan Kredensial'}
                  </Button>
                </Stack>
              </SectionPanel>

              <SectionPanel
                title="Manajemen Database"
                description="Lakukan backup atau pemulihan database SQLite aplikasi tanpa mengubah modul export dokumen."
              >
                <Stack spacing={2.5}>
                  <Button
                    variant="outlined"
                    startIcon={exportMutation.isPending ? <CircularProgress size={18} /> : <CloudDownloadIcon />}
                    disabled={exportMutation.isPending}
                    onClick={() => exportMutation.mutate()}
                  >
                    {exportMutation.isPending ? 'Menyiapkan...' : 'Unduh Backup (.db)'}
                  </Button>
                  <Button
                    variant="contained"
                    color="warning"
                    startIcon={importMutation.isPending ? <CircularProgress size={18} /> : <RestoreIcon />}
                    disabled={importMutation.isPending}
                    onClick={handleTriggerImport}
                  >
                    {importMutation.isPending ? 'Mengunggah...' : 'Impor Database'}
                  </Button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".db,.sqlite,.sqlite3,application/x-sqlite3,application/octet-stream"
                    hidden
                    onChange={handleImportChange}
                  />
                  <Typography variant="caption" color="text.secondary">
                    Impor akan menimpa seluruh data saat ini. Lakukan backup sebelum mengunggah database baru.
                  </Typography>
                </Stack>
              </SectionPanel>
            </Stack>
          </Box>
        </Stack>
      )}
      <ConfirmationDialog
        open={Boolean(pendingImportFile)}
        onClose={() => setPendingImportFile(null)}
        onConfirm={async () => {
          if (!pendingImportFile) return
          const formData = new FormData()
          formData.append('database', pendingImportFile)
          try {
            await importMutation.mutateAsync(formData)
          } catch {
            return
          } finally {
            setPendingImportFile(null)
          }
        }}
        title="Impor database baru?"
        description={`File ${pendingImportFile?.name ?? 'database'} akan menggantikan seluruh data saat ini. Pastikan backup terbaru sudah diunduh sebelum melanjutkan.`}
        confirmLabel="Impor Database"
        confirmColor="warning"
        tone="danger"
        loading={importMutation.isPending}
      />
    </Stack>
  )
}

interface BrandingUploaderProps {
  label: string
  previewUrl: string | null
  file: File | null
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void
  onRemove: () => void
  variant?: 'square' | 'circle' | 'background'
  helperText?: string
}

const BrandingUploader = ({
  label,
  previewUrl,
  file,
  onFileChange,
  onRemove,
  variant = 'square',
  helperText,
}: BrandingUploaderProps) => {
  const isBackground = variant === 'background'

  return (
    <Stack spacing={1.25} flex={1}>
      <Typography variant="subtitle2" fontWeight={600}>
        {label}
      </Typography>
      <Box
        sx={{
          p: 1.5,
          bgcolor: 'rgba(18, 183, 166, 0.045)',
          backgroundImage:
            'linear-gradient(135deg, rgba(18, 183, 166, 0.08) 0%, rgba(45, 168, 246, 0.04) 100%)',
        }}
      >
        <Box
          sx={{
            minHeight: isBackground ? 210 : 164,
            px: isBackground ? 0 : 2,
            py: isBackground ? 0 : 2,
            bgcolor: 'rgba(255, 255, 255, 0.88)',
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
          }}
        >
	          {previewUrl ? (
	            <Box
	              component="img"
              src={previewUrl}
              alt={`${label} preview`}
              sx={{
                width: isBackground ? '100%' : variant === 'circle' ? 72 : '100%',
                height: isBackground ? '100%' : variant === 'circle' ? 72 : 112,
                maxWidth: isBackground ? '100%' : variant === 'circle' ? 72 : 220,
                maxHeight: isBackground ? 210 : variant === 'circle' ? 72 : 112,
	                objectFit: isBackground ? 'cover' : 'contain',
	              }}
	            />
	          ) : (
	          <Box
	            sx={{
	              width: 56,
              height: 56,
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'rgba(18, 183, 166, 0.12)',
              color: 'primary.main',
            }}
          >
            <UploadIcon />
          </Box>
        )}
        </Box>
        <Stack spacing={1} sx={{ mt: 1.25 }}>
          <Typography variant="caption" color="text.secondary">
            {file?.name ?? (previewUrl ? 'Menggunakan gambar saat ini' : 'Belum ada gambar')}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button component="label" variant="outlined" startIcon={<UploadIcon />}>
              Pilih File
              <input type="file" accept="image/*" hidden onChange={onFileChange} />
            </Button>
            {(previewUrl || file) && (
              <Button variant="text" color="inherit" onClick={onRemove}>
                Hapus File
              </Button>
            )}
          </Stack>
          {previewUrl && previewUrl.startsWith('http') && (
            <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
              {previewUrl}
            </Typography>
          )}
          {helperText && (
            <Typography variant="caption" color="text.secondary">
              {helperText}
            </Typography>
          )}
        </Stack>
      </Box>
    </Stack>
  )
}

export default SettingsPage
