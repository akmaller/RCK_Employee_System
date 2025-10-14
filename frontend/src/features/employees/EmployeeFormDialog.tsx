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
import Avatar from '@mui/material/Avatar'
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import type { Employee, EmployeeChild, MaritalStatus } from '@/api/types'
import { toInputDate } from '@/utils/format'
import { resolveFileUrl } from '@/api/client'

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
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{initialData ? 'Perbarui Data Pegawai' : 'Tambah Pegawai Baru'}</DialogTitle>
      <DialogContent dividers>
        <form id="employee-form" onSubmit={submit}>
          <Stack spacing={3} mt={1}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={2}
            >
              <Avatar
                src={photoPreview ?? undefined}
                alt={watch('fullName') || 'Foto Pegawai'}
                sx={{ width: 96, height: 96, borderRadius: 2 }}
              >
                {watch('fullName')?.[0]?.toUpperCase() ?? 'P'}
              </Avatar>
              <Stack spacing={0.75}>
                <Button variant="outlined" component="label">
                  {photoFile ? 'Ganti Foto' : 'Pilih Foto'}
                  <input type="file" hidden accept="image/*" onChange={handlePhotoChange} />
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Format JPG, PNG, atau WebP. Ukuran maks. 5MB.
                </Typography>
                {photoFile ? (
                  <Button
                    variant="text"
                    color="error"
                    onClick={handleRemovePhoto}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Batalkan Foto
                  </Button>
                ) : photoPreview && initialData?.photoUrl ? (
                  <Typography variant="caption" color="text.secondary">
                    Menggunakan foto saat ini.
                  </Typography>
                ) : null}
              </Stack>
            </Stack>

            <Box
              display="grid"
              gridTemplateColumns={{ xs: '1fr', md: 'repeat(2, 1fr)' }}
              gap={2}
            >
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
                <Box sx={{ gridColumn: { xs: '1', md: '1 / -1' } }}>
                  <TextField
                    label="Nama Suami/Istri"
                    fullWidth
                    {...register('spouseName')}
                    error={Boolean(errors.spouseName)}
                    helperText={errors.spouseName?.message}
                  />
                </Box>
              )}
            </Box>

            {maritalStatus === 'MARRIED' && (
              <Stack spacing={1.5}>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography variant="subtitle1" fontWeight={600}>
                    Data Anak
                  </Typography>
                  <Button variant="outlined" startIcon={<AddCircleOutlineIcon />} onClick={handleAddChild}>
                    Tambah Anak
                  </Button>
                </Stack>
                {fields.map((field, index) => (
                  <Stack key={field.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center">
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
                    <IconButton color="error" onClick={() => remove(index)}>
                      <DeleteOutlineIcon />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            )}

            <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: 'repeat(2, 1fr)' }} gap={2}>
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
              <TextField
                type="date"
                label="Mulai Bekerja"
                InputLabelProps={{ shrink: true }}
                fullWidth
                {...register('startDate')}
                error={Boolean(errors.startDate)}
                helperText={errors.startDate?.message}
              />
            </Box>
          </Stack>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Batal
        </Button>
        <Button type="submit" form="employee-form" variant="contained" disabled={isSubmitting}>
          {initialData ? 'Simpan Perubahan' : 'Tambah Pegawai'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
