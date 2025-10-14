import { useEffect, useMemo } from 'react'
import { useForm, useFieldArray, Controller, type Resolver } from 'react-hook-form'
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
import FormControlLabel from '@mui/material/FormControlLabel'
import Checkbox from '@mui/material/Checkbox'
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import dayjs from 'dayjs'
import type { Employee } from '@/api/types'
import { useQuery } from '@tanstack/react-query'
import { getContracts } from '@/api/contracts'
import type { Contract } from '@/api/types'

const componentSchema = z.object({
  type: z.enum(['ALLOWANCE', 'BONUS', 'DEDUCTION', 'OVERTIME', 'OTHER']),
  label: z.string().min(1, 'Deskripsi wajib diisi'),
  amount: z.coerce.number().nonnegative('Jumlah harus bernilai positif'),
})

const salarySlipSchema = z.object({
  employeeId: z.string().min(1, 'Pegawai wajib dipilih'),
  periodStart: z.string().min(1, 'Tanggal mulai wajib diisi'),
  periodEnd: z.string().min(1, 'Tanggal akhir wajib diisi'),
  baseSalary: z.coerce.number().nonnegative('Gaji pokok tidak boleh negatif'),
  allowances: z.coerce.number().nonnegative().default(0),
  overtimePay: z.coerce.number().nonnegative().default(0),
  bonuses: z.coerce.number().nonnegative().default(0),
  deductions: z.coerce.number().nonnegative().default(0),
  includeBpjsHealth: z.boolean().default(false),
  includeBpjsLabor: z.boolean().default(false),
  includeTax: z.boolean().default(true),
  notes: z.string().optional(),
  components: z.array(componentSchema).optional(),
})

export type SalarySlipFormSchema = z.infer<typeof salarySlipSchema>

export interface SalarySlipFormDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (values: SalarySlipFormSchema) => Promise<void>
  employees: Employee[]
}

export const SalarySlipFormDialog = ({ open, onClose, onSubmit, employees }: SalarySlipFormDialogProps) => {
  const zodFormResolver = zodResolver(salarySlipSchema) as Resolver<SalarySlipFormSchema>

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SalarySlipFormSchema>({
    resolver: zodFormResolver,
    defaultValues: {
      employeeId: '',
      periodStart: dayjs().startOf('month').format('YYYY-MM-DD'),
      periodEnd: dayjs().endOf('month').format('YYYY-MM-DD'),
      components: [],
      baseSalary: 0,
      allowances: 0,
      overtimePay: 0,
      bonuses: 0,
      deductions: 0,
      includeBpjsHealth: false,
      includeBpjsLabor: false,
      includeTax: true,
      notes: '',
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'components' })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })
  const selectedEmployeeId = watch('employeeId')

  useEffect(() => {
    if (!open) {
      reset()
    }
  }, [open, reset])

  const latestContract = useMemo(() => {
    if (!contractsQuery.data || !selectedEmployeeId) return undefined
    return [...contractsQuery.data]
      .filter((contract: Contract) => contract.employeeId === selectedEmployeeId)
      .sort((a, b) => dayjs(b.startDate).valueOf() - dayjs(a.startDate).valueOf())[0]
  }, [contractsQuery.data, selectedEmployeeId])

  useEffect(() => {
    if (latestContract) {
      setValue('baseSalary', latestContract.salary, { shouldValidate: true })
    }
  }, [latestContract, setValue])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    reset()
  })

  const handleAddComponent = () => {
    append({ type: 'ALLOWANCE', label: '', amount: 0 })
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Buat Slip Gaji</DialogTitle>
      <DialogContent dividers>
        <form id="salary-slip-form" onSubmit={submit}>
          <Stack spacing={3} mt={1}>
            <Box
              display="grid"
              gridTemplateColumns={{ xs: '1fr', md: 'repeat(2, 1fr)' }}
              gap={2}
            >
              <TextField
                select
                label="Pegawai"
                fullWidth
                {...register('employeeId')}
                error={Boolean(errors.employeeId)}
                helperText={errors.employeeId?.message}
              >
                <MenuItem value="">Pilih Pegawai</MenuItem>
                {employees.map((employee) => (
                  <MenuItem key={employee.id} value={employee.id}>
                    {employee.fullName}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                <TextField
                  type="date"
                  label="Periode Mulai"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  {...register('periodStart')}
                  error={Boolean(errors.periodStart)}
                  helperText={errors.periodStart?.message}
                />
                <TextField
                  type="date"
                  label="Periode Akhir"
                  InputLabelProps={{ shrink: true }}
                  fullWidth
                  {...register('periodEnd')}
                  error={Boolean(errors.periodEnd)}
                  helperText={errors.periodEnd?.message}
                />
              </Stack>
            </Box>

            <Box display="grid" gridTemplateColumns={{ xs: '1fr', md: '1fr' }} gap={2}>
              <TextField
                label="Gaji Pokok"
                type="number"
                fullWidth
                InputProps={{
                  readOnly: Boolean(latestContract),
                }}
                {...register('baseSalary', { valueAsNumber: true })}
                error={Boolean(errors.baseSalary)}
                helperText={
                  errors.baseSalary?.message ??
                  (latestContract
                    ? `Diisi otomatis dari kontrak terbaru (berlaku ${dayjs(latestContract.startDate).format('DD MMM YYYY')} - ${dayjs(latestContract.endDate).format('DD MMM YYYY')})`
                    : 'Belum ada kontrak aktif, isi manual sesuai kesepakatan')
                }
              />
            </Box>

            <Stack spacing={1}>
              <Typography variant="subtitle1" fontWeight={600}>
                Potongan Otomatis
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Aktifkan potongan otomatis untuk BPJS atau PPh 21. Sistem akan menghitung nilai sesuai regulasi yang berlaku.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Controller
                  name="includeTax"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox color="primary" {...field} checked={field.value} />}
                      label="Potong PPh 21"
                    />
                  )}
                />
                <Controller
                  name="includeBpjsHealth"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox color="primary" {...field} checked={field.value} />}
                      label="Potong BPJS Kesehatan"
                    />
                  )}
                />
                <Controller
                  name="includeBpjsLabor"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={<Checkbox color="primary" {...field} checked={field.value} />}
                      label="Potong BPJS Ketenagakerjaan"
                    />
                  )}
                />
              </Stack>
            </Stack>

            <Stack spacing={1.5}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant="subtitle1" fontWeight={600}>
                  Komponen Tambahan
                </Typography>
                <Button variant="outlined" startIcon={<AddCircleOutlineIcon />} onClick={handleAddComponent}>
                  Tambah Komponen
                </Button>
              </Stack>
              {fields.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  Tambahkan komponen jika terdapat lembur, bonus tambahan, atau potongan khusus.
                </Typography>
              )}
              {fields.map((field, index) => (
                <Stack key={field.id} direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems="center">
                  <TextField
                    select
                    label="Jenis"
                    sx={{ minWidth: 160 }}
                    {...register(`components.${index}.type`)}
                  >
                    <MenuItem value="ALLOWANCE">Tunjangan</MenuItem>
                    <MenuItem value="BONUS">Bonus</MenuItem>
                    <MenuItem value="OVERTIME">Lembur</MenuItem>
                    <MenuItem value="DEDUCTION">Potongan</MenuItem>
                    <MenuItem value="OTHER">Lainnya</MenuItem>
                  </TextField>
                  <TextField
                    label="Keterangan"
                    fullWidth
                    {...register(`components.${index}.label`)}
                    error={Boolean(errors.components?.[index]?.label)}
                    helperText={errors.components?.[index]?.label?.message}
                  />
                  <TextField
                    label="Jumlah"
                    type="number"
                    sx={{ minWidth: 140 }}
                    {...register(`components.${index}.amount`, { valueAsNumber: true })}
                    error={Boolean(errors.components?.[index]?.amount)}
                    helperText={errors.components?.[index]?.amount?.message}
                  />
                  <IconButton color="error" onClick={() => remove(index)}>
                    <DeleteOutlineIcon />
                  </IconButton>
                </Stack>
              ))}
            </Stack>

            <TextField
              label="Catatan"
              fullWidth
              multiline
              minRows={3}
              {...register('notes')}
              error={Boolean(errors.notes)}
              helperText={errors.notes?.message}
            />
          </Stack>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" form="salary-slip-form" variant="contained" disabled={isSubmitting}>
          Simpan Slip Gaji
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default SalarySlipFormDialog
