import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import Stack from '@mui/material/Stack'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import Divider from '@mui/material/Divider'
import Box from '@mui/material/Box'
import Avatar from '@mui/material/Avatar'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import FormControl from '@mui/material/FormControl'
import FormLabel from '@mui/material/FormLabel'
import RadioGroup from '@mui/material/RadioGroup'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import DeleteIcon from '@mui/icons-material/Delete'
import UploadIcon from '@mui/icons-material/Upload'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAppSettings } from '@/hooks/useAppSettings'
import { handleApiError } from '@/api/client'
import type { CardOrientation, EmployeeCardFieldKey } from '@/api/settings'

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
  employeeCardBackgroundUrl: '',
  employeeCardBackgroundBackUrl: '',
  employeeCardOrientation: 'LANDSCAPE',
  employeeCardVisibleFields: DEFAULT_SELECTED_FIELDS,
}

const useObjectUrl = (file: File | null) => {
  const objectUrl = useMemo(() => {
    if (!file) return null
    return URL.createObjectURL(file)
  }, [file])

  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [objectUrl])

  return objectUrl
}

export const SettingsPage = () => {
  const { settingsQuery, updateMutation } = useAppSettings()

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
      formData.append('employeeCardBackgroundUrl', values.employeeCardBackgroundUrl ?? '')
      formData.append('employeeCardBackgroundBackUrl', values.employeeCardBackgroundBackUrl ?? '')
      const orientation = values.employeeCardOrientation ?? 'LANDSCAPE'
      const visibleFields = ensureFieldArray(values.employeeCardVisibleFields)

      formData.append('employeeCardOrientation', orientation)
      formData.append('employeeCardVisibleFields', JSON.stringify(visibleFields))

      if (logoFile) {
        formData.append('logo', logoFile)
      }
      if (iconFile) {
        formData.append('icon', iconFile)
      }
      if (backgroundFrontFile) {
        formData.append('employeeCardBackground', backgroundFrontFile)
      }
      if (backgroundBackFile) {
        formData.append('employeeCardBackgroundBack', backgroundBackFile)
      }
      if (removeLogo) {
        formData.append('removeLogo', 'true')
      }
      if (removeIcon) {
        formData.append('removeIcon', 'true')
      }
      if (removeBackgroundFront) {
        formData.append('removeEmployeeCardBackground', 'true')
      }
      if (removeBackgroundBack) {
        formData.append('removeEmployeeCardBackgroundBack', 'true')
      }

      const updated = await updateMutation.mutateAsync(formData)
      setCurrentLogoUrl(updated.logoUrl ?? '')
      setCurrentIconUrl(updated.iconUrl ?? '')
      setCurrentBackgroundFrontUrl(updated.employeeCardBackgroundUrl ?? '')
      setCurrentBackgroundBackUrl(updated.employeeCardBackgroundBackUrl ?? '')
      setLogoFile(null)
      setIconFile(null)
      setBackgroundFrontFile(null)
      setBackgroundBackFile(null)
      setRemoveLogo(false)
      setRemoveIcon(false)
      setRemoveBackgroundFront(false)
      setRemoveBackgroundBack(false)
      const updatedFields = ensureFieldArray(updated.employeeCardVisibleFields)
      reset({
        applicationName: updated.applicationName ?? '',
        applicationDescription: updated.applicationDescription ?? '',
        footerText: updated.footerText ?? '',
        salarySlipSignature: updated.salarySlipSignature ?? '',
        directorName: updated.directorName ?? '',
        treasurerName: updated.treasurerName ?? '',
        employeeCardBackgroundUrl: updated.employeeCardBackgroundUrl ?? '',
        employeeCardBackgroundBackUrl: updated.employeeCardBackgroundBackUrl ?? '',
        employeeCardOrientation: updated.employeeCardOrientation ?? 'LANDSCAPE',
        employeeCardVisibleFields: updatedFields,
      })
    } catch (error) {
      console.error('Failed to update settings', error)
    }
  })

  const loading = settingsQuery.isLoading
  const error = settingsQuery.error

  const displayLogo = logoObjectUrl || currentLogoUrl
  const displayIcon = iconObjectUrl || currentIconUrl
  const displayBackgroundFront = backgroundFrontObjectUrl || currentBackgroundFrontUrl
  const displayBackgroundBack = backgroundBackObjectUrl || currentBackgroundBackUrl

  const hasBrandingChanges = Boolean(
    logoFile ||
      iconFile ||
      backgroundFrontFile ||
      backgroundBackFile ||
      removeLogo ||
      removeIcon ||
      removeBackgroundFront ||
      removeBackgroundBack,
  )

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h5" fontWeight={700}>
          Pengaturan Aplikasi
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Sesuaikan identitas aplikasi, tampilan kartu pegawai, dan tanda tangan slip gaji.
        </Typography>
      </Stack>

      {error && <Alert severity="error">{handleApiError(error)}</Alert>}

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        {loading ? (
          <Stack alignItems="center" justifyContent="center" sx={{ height: 240 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <form onSubmit={onSubmit}>
            <Stack spacing={3}>
              <Stack spacing={2}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Identitas Aplikasi
                </Typography>
                <TextField
                  label="Nama Aplikasi"
                  placeholder="Contoh: RCK Employee System"
                  fullWidth
                  {...register('applicationName')}
                  error={Boolean(errors.applicationName)}
                  helperText={errors.applicationName?.message}
                />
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

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <BrandingUploader
                    label="Logo"
                    previewUrl={displayLogo}
                    file={logoFile}
                    onFileChange={(event) => handleBrandingFileChange(event, 'logo')}
                    onRemove={() => handleRemoveBranding('logo')}
                  />
                  <BrandingUploader
                    label="Icon"
                    previewUrl={displayIcon}
                    file={iconFile}
                    onFileChange={(event) => handleBrandingFileChange(event, 'icon')}
                    onRemove={() => handleRemoveBranding('icon')}
                    variant="circle"
                  />
                </Stack>

                <TextField
                  label="Teks Footer"
                  placeholder="© 2025 Perusahaan Anda"
                  fullWidth
                  {...register('footerText')}
                  error={Boolean(errors.footerText)}
                  helperText={errors.footerText?.message}
                />

                <Stack spacing={1.5}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Pejabat Penandatangan
                  </Typography>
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
                </Stack>
              </Stack>

              <Divider />

              <Stack spacing={2}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Kartu Pegawai (KTA)
                </Typography>

                <FormControl component="fieldset">
                  <FormLabel component="legend">Orientasi Kartu</FormLabel>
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

                <FormControl component="fieldset">
                  <FormLabel component="legend">Informasi yang Ditampilkan</FormLabel>
                  <Stack spacing={1.5}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={2}
                      sx={{ flexWrap: 'wrap', rowGap: 1 }}
                    >
                      {FIELD_OPTIONS.map((option) => (
                        <FormControlLabel
                          key={option.value}
                          control={
                            <Checkbox
                              checked={selectedFields?.includes(option.value) ?? false}
                              onChange={(event) =>
                                handleFieldToggle(option.value, event.target.checked)
                              }
                            />
                          }
                          label={option.label}
                        />
                      ))}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Urutan data mengikuti urutan daftar di atas.
                    </Typography>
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
                </FormControl>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <BrandingUploader
                    label="Background Kartu (Depan)"
                    previewUrl={displayBackgroundFront}
                    file={backgroundFrontFile}
                    onFileChange={(event) => handleBrandingFileChange(event, 'backgroundFront')}
                    onRemove={() => handleRemoveBranding('backgroundFront')}
                    variant="background"
                    helperText="Disarankan rasio landscape (misal 16:10)."
                  />
                  <BrandingUploader
                    label="Background Kartu (Belakang)"
                    previewUrl={displayBackgroundBack}
                    file={backgroundBackFile}
                    onFileChange={(event) => handleBrandingFileChange(event, 'backgroundBack')}
                    onRemove={() => handleRemoveBranding('backgroundBack')}
                    variant="background"
                    helperText="Jika tidak diatur, bagian belakang menggunakan tampilan sederhana."
                  />
                </Stack>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    label="Background Depan (URL)"
                    placeholder="https://example.com/front.png"
                    fullWidth
                    {...register('employeeCardBackgroundUrl')}
                    error={Boolean(errors.employeeCardBackgroundUrl)}
                    helperText={errors.employeeCardBackgroundUrl?.message}
                  />
                  <TextField
                    label="Background Belakang (URL)"
                    placeholder="https://example.com/back.png"
                    fullWidth
                    {...register('employeeCardBackgroundBackUrl')}
                    error={Boolean(errors.employeeCardBackgroundBackUrl)}
                    helperText={errors.employeeCardBackgroundBackUrl?.message}
                  />
                </Stack>
              </Stack>

              <Divider />

              <Stack spacing={2}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Slip Gaji
                </Typography>
                <TextField
                  label="Tanda Tangan Slip Gaji"
                  placeholder="Nama pejabat penandatangan"
                  fullWidth
                  {...register('salarySlipSignature')}
                  error={Boolean(errors.salarySlipSignature)}
                  helperText={errors.salarySlipSignature?.message}
                />
              </Stack>

              <Stack direction="row" spacing={2} justifyContent="flex-end">
                <Button
                  variant="outlined"
                  disabled={updateMutation.isPending || (!isDirty && !hasBrandingChanges)}
                  onClick={() => {
                    if (!settingsQuery.data) {
                      reset(defaultValues)
                      setCurrentLogoUrl('')
                      setCurrentIconUrl('')
                      setCurrentBackgroundFrontUrl('')
                      setCurrentBackgroundBackUrl('')
                    } else {
                      const fields = ensureFieldArray(settingsQuery.data.employeeCardVisibleFields)
                      reset({
                        applicationName: settingsQuery.data.applicationName ?? '',
                        applicationDescription: settingsQuery.data.applicationDescription ?? '',
                        footerText: settingsQuery.data.footerText ?? '',
                        salarySlipSignature: settingsQuery.data.salarySlipSignature ?? '',
                        employeeCardBackgroundUrl: settingsQuery.data.employeeCardBackgroundUrl ?? '',
                        employeeCardBackgroundBackUrl: settingsQuery.data.employeeCardBackgroundBackUrl ?? '',
                        employeeCardOrientation: settingsQuery.data.employeeCardOrientation ?? 'LANDSCAPE',
                        employeeCardVisibleFields: fields.length ? fields : DEFAULT_SELECTED_FIELDS,
                      })
                      setCurrentLogoUrl(settingsQuery.data.logoUrl ?? '')
                      setCurrentIconUrl(settingsQuery.data.iconUrl ?? '')
                      setCurrentBackgroundFrontUrl(settingsQuery.data.employeeCardBackgroundUrl ?? '')
                      setCurrentBackgroundBackUrl(settingsQuery.data.employeeCardBackgroundBackUrl ?? '')
                    }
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
                <Button variant="contained" type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </Button>
              </Stack>

              {updateMutation.isError && (
                <Alert severity="error">{handleApiError(updateMutation.error)}</Alert>
              )}
              {updateMutation.isSuccess && !updateMutation.isPending && (
                <Alert severity="success">Pengaturan berhasil disimpan</Alert>
              )}
            </Stack>
          </form>
        )}
      </Paper>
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
  const isCircle = variant === 'circle'
  const isBackground = variant === 'background'

  return (
    <Stack spacing={1.5} flex={isBackground ? 1 : undefined}>
      <Typography variant="subtitle2" fontWeight={600}>
        {label}
      </Typography>
      <Box
        sx={{
          border: '1px dashed',
          borderColor: 'divider',
          borderRadius: 2,
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1.5,
          minHeight: isBackground ? 220 : 160,
          textAlign: 'center',
          bgcolor: 'background.default',
        }}
      >
        {previewUrl ? (
          isCircle ? (
            <Avatar src={previewUrl} alt={`${label} preview`} sx={{ width: 72, height: 72 }} />
          ) : (
            <Box
              component="img"
              src={previewUrl}
              alt={`${label} preview`}
              sx={{
                width: '100%',
                maxWidth: isBackground ? '100%' : 220,
                maxHeight: isBackground ? 160 : 120,
                borderRadius: 1,
                objectFit: isBackground ? 'cover' : 'contain',
              }}
            />
          )
        ) : (
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'action.hover' }}>
            <UploadIcon />
          </Avatar>
        )}
        <Typography variant="caption" color="text.secondary">
          {file?.name ?? (previewUrl ? 'Menggunakan gambar saat ini' : 'Belum ada gambar')}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button component="label" variant="outlined" startIcon={<UploadIcon />}>
            Unggah
            <input type="file" accept="image/*" hidden onChange={onFileChange} />
          </Button>
          {(previewUrl || file) && (
            <Tooltip title={`Hapus ${label.toLowerCase()}`}>
              <IconButton color="error" onClick={onRemove} aria-label={`Hapus ${label.toLowerCase()}`}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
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
      </Box>
    </Stack>
  )
}

export default SettingsPage
