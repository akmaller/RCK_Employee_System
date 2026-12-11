import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import CircularProgress from '@mui/material/CircularProgress'
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import type { Employee, EmployeeChild, MaritalStatus } from '@/api/types'
import { toInputDate } from '@/utils/format'
import { resolveFileUrl } from '@/api/client'
import FormSection from '@/components/ui/FormSection'

const employeeSchema = z
  .object({
    fullName: z.string().min(1, 'Nama wajib diisi'),
    birthPlace: z.string().min(1, 'Tempat lahir wajib diisi'),
    birthDate: z.string().min(1, 'Tanggal lahir wajib diisi'),
    phoneNumber: z.string().min(6, 'Nomor HP minimal 6 karakter'),
    email: z.string().email('Email tidak valid').optional().or(z.literal('').transform(() => undefined)),
    nationalId: z.string().min(8, 'NIK minimal 8 karakter'),
    familyCardNumber: z.string().min(8, 'No KK minimal 8 karakter'),
    maritalStatus: z.enum(['SINGLE', 'MARRIED']),
    spouseName: z.string().optional(),
    children: z
      .array(
        z.object({
          name: z.string().min(1, 'Nama anak wajib diisi'),
          birthDate: z.string().optional(),
        }),
      )
      .optional(),
    startDate: z.string().min(1, 'Tanggal mulai kerja wajib diisi'),
    motherMaidenName: z.string().min(1, 'Nama ibu kandung wajib diisi'),
    bloodType: z.string().optional(),
    postalCode: z.string().min(3, 'Kode pos minimal 3 karakter'),
    address: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.maritalStatus === 'MARRIED' && !value.spouseName) {
      ctx.addIssue({
        path: ['spouseName'],
        code: z.ZodIssueCode.custom,
        message: 'Nama pasangan wajib diisi untuk status menikah',
      })
    }
  })

type EmployeeSchema = z.infer<typeof employeeSchema>

export interface EmployeeFormDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (values: EmployeeSchema, photo?: File | null) => Promise<void>
  initialData?: Employee
}

const fieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
}

export const EmployeeFormDialog = ({ open, onClose, onSubmit, initialData }: EmployeeFormDialogProps) => {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<EmployeeSchema>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      maritalStatus: 'SINGLE',
      children: [],
    },
  })

  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(resolveFileUrl(initialData?.photoUrl))
  const previewUrlRef = useRef<string | null>(null)

  const { fields, append, remove } = useFieldArray({ control, name: 'children' })

  useEffect(() => {
    if (initialData) {
      reset({
        fullName: initialData.fullName,
        birthPlace: initialData.birthPlace,
        birthDate: toInputDate(initialData.birthDate),
        phoneNumber: initialData.phoneNumber,
        email: initialData.email ?? undefined,
        nationalId: initialData.nationalId,
        familyCardNumber: initialData.familyCardNumber,
        maritalStatus: initialData.maritalStatus,
        spouseName: initialData.spouseName ?? undefined,
        children: initialData.children as EmployeeChild[] | undefined,
        startDate: toInputDate(initialData.startDate),
        motherMaidenName: initialData.motherMaidenName,
        bloodType: initialData.bloodType ?? undefined,
        postalCode: initialData.postalCode,
        address: initialData.address ?? undefined,
      })
    } else {
      reset({ maritalStatus: 'SINGLE', children: [] })
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPhotoFile(null)
    setPhotoPreview(resolveFileUrl(initialData?.photoUrl))
  }, [initialData, reset])

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [])

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
    }

    const objectUrl = URL.createObjectURL(file)
    previewUrlRef.current = objectUrl
    setPhotoFile(file)
    setPhotoPreview(objectUrl)
    event.target.value = ''
  }

  const handleRemovePhoto = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPhotoFile(null)
    setPhotoPreview(resolveFileUrl(initialData?.photoUrl))
  }

  const maritalStatus = watch('maritalStatus') as MaritalStatus

  const handleAddChild = () => {
    append({ name: '', birthDate: '' })
  }

  const submit = handleSubmit(async (values) => {
    await onSubmit(
      {
        ...values,
        email: values.email || undefined,
        children: values.children?.length ? values.children : undefined,
        birthDate: new Date(values.birthDate).toISOString(),
        startDate: new Date(values.startDate).toISOString(),
      },
      photoFile,
    )
    reset()
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPhotoFile(null)
    setPhotoPreview(resolveFileUrl(initialData?.photoUrl))
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      scroll="paper"
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          overflow: 'hidden',
          backgroundImage:
            'linear-gradient(180deg, rgba(18, 183, 166, 0.06) 0%, rgba(255, 255, 255, 0) 22%)',
        },
      }}
    >
      <DialogTitle sx={{ px: { xs: 2, md: 3 }, pt: { xs: 2, md: 2.5 }, pb: 1.5 }}>
        <Stack spacing={0.75}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, lineHeight: 1.4, wordBreak: 'break-word' }}
          >
            Master Pegawai
          </Typography>
          <Typography variant="h6" sx={{ lineHeight: 1.2, wordBreak: 'break-word' }}>
            {initialData ? 'Perbarui Data Pegawai' : 'Tambah Pegawai Baru'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word' }}>
            Lengkapi identitas, keluarga, dan informasi kerja dalam format yang lebih ringkas agar
            input admin tetap cepat di desktop maupun mobile.
          </Typography>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, md: 3 }, pb: 2.5, overflowX: 'hidden' }}>
        <form id="employee-form" onSubmit={submit}>
          <Stack spacing={2} mt={0.5}>
            <FormSection
              title="Foto Profil"
              description="Siapkan foto pegawai dengan tampilan tegak agar hasil kartu dan dashboard tetap proporsional."
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '120px minmax(0, 1fr)' },
                  gap: 1.5,
                  alignItems: 'center',
                }}
              >
                <Box
                  sx={{
                    width: 120,
                    height: 150,
                    bgcolor: 'rgba(255, 255, 255, 0.8)',
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                    color: 'primary.main',
                    fontWeight: 700,
                    fontSize: '2rem',
                  }}
                >
                  {photoPreview ? (
                    <Box
                      component="img"
                      src={photoPreview}
                      alt={watch('fullName') || 'Foto Pegawai'}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    watch('fullName')?.[0]?.toUpperCase() ?? 'P'
                  )}
                </Box>
                <Stack spacing={1}>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      lineHeight: 1.45,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {photoFile?.name ??
                      (photoPreview ? 'Foto saat ini siap digunakan' : 'Belum ada foto pegawai')}
                  </Typography>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <Button variant="outlined" component="label">
                      {photoFile ? 'Ganti Foto' : 'Pilih Foto'}
                      <input type="file" hidden accept="image/*" onChange={handlePhotoChange} />
                    </Button>
                    {(photoFile || (photoPreview && initialData?.photoUrl)) && (
                      <Button variant="text" color="inherit" onClick={handleRemovePhoto}>
                        Reset Foto
                      </Button>
                    )}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    Format JPG, PNG, atau WebP dengan ukuran maksimum 5MB.
                  </Typography>
                </Stack>
              </Box>
            </FormSection>

            <FormSection
              title="Data Pribadi"
              description="Masukkan identitas inti yang dipakai untuk pencarian, dokumen, dan sinkronisasi data pegawai."
            >
              <Box sx={fieldGridSx}>
                <TextField
                  label="Nama Lengkap"
                  fullWidth
                  {...register('fullName')}
                  error={Boolean(errors.fullName)}
                  helperText={errors.fullName?.message}
                />
                <TextField
                  label="Tempat Lahir"
                  fullWidth
                  {...register('birthPlace')}
                  error={Boolean(errors.birthPlace)}
                  helperText={errors.birthPlace?.message}
                />
                <TextField
                  label="Tanggal Lahir"
                  type="date"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  {...register('birthDate')}
                  error={Boolean(errors.birthDate)}
                  helperText={errors.birthDate?.message}
                />
                <TextField
                  label="Nomor HP"
                  fullWidth
                  {...register('phoneNumber')}
                  error={Boolean(errors.phoneNumber)}
                  helperText={errors.phoneNumber?.message}
                />
                <TextField
                  label="Email"
                  fullWidth
                  {...register('email')}
                  error={Boolean(errors.email)}
                  helperText={errors.email?.message}
                />
                <TextField
                  label="NIK"
                  fullWidth
                  {...register('nationalId')}
                  error={Boolean(errors.nationalId)}
                  helperText={errors.nationalId?.message}
                />
                <TextField
                  label="No Kartu Keluarga"
                  fullWidth
                  {...register('familyCardNumber')}
                  error={Boolean(errors.familyCardNumber)}
                  helperText={errors.familyCardNumber?.message}
                />
              </Box>
            </FormSection>

            <FormSection
              title="Keluarga"
              description="Status pernikahan, pasangan, dan anak dikelola dalam satu blok agar input keluarga lebih terstruktur."
            >
              <Box sx={fieldGridSx}>
                <TextField
                  select
                  label="Status Pernikahan"
                  fullWidth
                  defaultValue="SINGLE"
                  {...register('maritalStatus')}
                  error={Boolean(errors.maritalStatus)}
                  helperText={errors.maritalStatus?.message}
                >
                  <MenuItem value="SINGLE">Lajang</MenuItem>
                  <MenuItem value="MARRIED">Menikah</MenuItem>
                </TextField>
                {maritalStatus === 'MARRIED' && (
                  <TextField
                    label="Nama Suami/Istri"
                    fullWidth
                    {...register('spouseName')}
                    error={Boolean(errors.spouseName)}
                    helperText={errors.spouseName?.message}
                  />
                )}
              </Box>

              {maritalStatus === 'MARRIED' && (
                <Stack spacing={1}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Data Anak
                    </Typography>
                    <Button
                      variant="outlined"
                      startIcon={<AddCircleOutlineIcon />}
                      onClick={handleAddChild}
                      sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
                    >
                      Tambah Anak
                    </Button>
                  </Stack>
                  {fields.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      Belum ada data anak. Tambahkan bila diperlukan untuk kelengkapan dokumen.
                    </Typography>
                  ) : null}
                  {fields.map((field, index) => (
                    <Box
                      key={field.id}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 220px auto' },
                        gap: 1.25,
                        alignItems: 'start',
                        px: 1.25,
                        py: 1.25,
                        bgcolor: 'rgba(255, 255, 255, 0.76)',
                        minWidth: 0,
                      }}
                    >
                      <TextField
                        label={`Nama Anak ${index + 1}`}
                        fullWidth
                        {...register(`children.${index}.name`)}
                        error={Boolean(errors.children?.[index]?.name)}
                        helperText={errors.children?.[index]?.name?.message}
                      />
                      <TextField
                        type="date"
                        label="Tanggal Lahir"
                        fullWidth
                        InputLabelProps={{ shrink: true }}
                        {...register(`children.${index}.birthDate`)}
                      />
                      <IconButton
                        color="error"
                        onClick={() => remove(index)}
                        sx={{ justifySelf: { md: 'end' }, alignSelf: { xs: 'flex-start', md: 'center' } }}
                      >
                        <DeleteOutlineIcon />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              )}
            </FormSection>

            <FormSection
              title="Alamat dan Kepegawaian"
              description="Informasi administrasi akhir untuk kebutuhan kartu pegawai, masa kerja, dan komunikasi internal."
            >
              <Box sx={fieldGridSx}>
                <TextField
                  label="Nama Ibu Kandung"
                  fullWidth
                  {...register('motherMaidenName')}
                  error={Boolean(errors.motherMaidenName)}
                  helperText={errors.motherMaidenName?.message}
                />
                <TextField
                  label="Golongan Darah"
                  fullWidth
                  {...register('bloodType')}
                  error={Boolean(errors.bloodType)}
                  helperText={errors.bloodType?.message}
                />
                <TextField
                  label="Kode Pos"
                  fullWidth
                  {...register('postalCode')}
                  error={Boolean(errors.postalCode)}
                  helperText={errors.postalCode?.message}
                />
                <TextField
                  type="date"
                  label="Mulai Bekerja"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  {...register('startDate')}
                  error={Boolean(errors.startDate)}
                  helperText={errors.startDate?.message}
                />
                <Box sx={{ gridColumn: { xs: '1', md: '1 / -1' } }}>
                  <TextField
                    label="Alamat Lengkap"
                    fullWidth
                    multiline
                    minRows={3}
                    {...register('address')}
                    error={Boolean(errors.address)}
                    helperText={errors.address?.message}
                  />
                </Box>
              </Box>
            </FormSection>
          </Stack>
        </form>
      </DialogContent>
      <DialogActions
        sx={{
          px: { xs: 2, md: 3 },
          py: 2,
          flexDirection: { xs: 'column-reverse', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 1,
          '& > :not(style) ~ :not(style)': { ml: 0 },
        }}
      >
        <Button onClick={onClose} color="inherit" sx={{ width: { xs: '100%', sm: 'auto' } }}>
          Batal
        </Button>
        <Button
          type="submit"
          form="employee-form"
          variant="contained"
          disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={18} /> : undefined}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          {initialData ? 'Simpan Perubahan' : 'Tambah Pegawai'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
