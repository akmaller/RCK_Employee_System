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
import CircularProgress from '@mui/material/CircularProgress'
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import dayjs from 'dayjs'
import type { Employee } from '@/api/types'
import { useQuery } from '@tanstack/react-query'
import { getContracts } from '@/api/contracts'
import { getSalarySlips } from '@/api/salarySlips'
import type { Contract, SalarySlip } from '@/api/types'
import FormSection from '@/components/ui/FormSection'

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

const fieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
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

  const { fields, append, remove, replace } = useFieldArray({ control, name: 'components' })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })
  const selectedEmployeeId = watch('employeeId')
  const salarySlipsQuery = useQuery({
    queryKey: ['salary-slips', 'template', selectedEmployeeId],
    queryFn: () => getSalarySlips({ employeeId: selectedEmployeeId }),
    enabled: open && Boolean(selectedEmployeeId),
  })

  useEffect(() => {
    if (!open) {
      reset()
    }
  }, [open, reset])

  const latestContract = useMemo(() => {
    if (!contractsQuery.data || !selectedEmployeeId) return undefined
    const employeeContracts = [...contractsQuery.data]
      .filter((contract: Contract) => contract.employeeId === selectedEmployeeId)
      .sort((a, b) => dayjs(b.startDate).valueOf() - dayjs(a.startDate).valueOf())

    return employeeContracts.find((contract) => contract.salary > 0) ?? employeeContracts[0]
  }, [contractsQuery.data, selectedEmployeeId])

  const latestSlipTemplate = useMemo(() => {
    if (!salarySlipsQuery.data || !selectedEmployeeId) return undefined
    return [...salarySlipsQuery.data]
      .filter((slip: SalarySlip) => slip.employeeId === selectedEmployeeId)
      .sort((a, b) => dayjs(b.periodEnd).valueOf() - dayjs(a.periodEnd).valueOf())[0]
  }, [salarySlipsQuery.data, selectedEmployeeId])

  useEffect(() => {
    if (!selectedEmployeeId) {
      setValue('baseSalary', 0, { shouldValidate: true })
      setValue('deductions', 0)
      setValue('includeBpjsHealth', false)
      setValue('includeBpjsLabor', false)
      setValue('includeTax', true)
      replace([])
      return
    }

    setValue('baseSalary', latestContract?.salary ?? 0, { shouldValidate: true })

    if (!latestSlipTemplate) {
      setValue('deductions', 0)
      setValue('includeBpjsHealth', false)
      setValue('includeBpjsLabor', false)
      setValue('includeTax', true)
      replace([])
      return
    }

    setValue('deductions', latestSlipTemplate.deductions)
    setValue('includeBpjsHealth', latestSlipTemplate.includeBpjsHealth)
    setValue('includeBpjsLabor', latestSlipTemplate.includeBpjsLabor)
    setValue('includeTax', latestSlipTemplate.includeTax)
    replace(
      (latestSlipTemplate.additionalInfo ?? []).filter(
        (component) => component.type === 'DEDUCTION',
      ),
    )
  }, [latestContract, latestSlipTemplate, replace, selectedEmployeeId, setValue])

  const submit = handleSubmit(async (values) => {
    await onSubmit(values)
    reset()
  })

  const handleAddComponent = () => {
    append({ type: 'ALLOWANCE', label: '', amount: 0 })
  }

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
            Payroll
          </Typography>
          <Typography variant="h6" sx={{ lineHeight: 1.2, wordBreak: 'break-word' }}>Buat Slip Gaji</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word' }}>
            Gaji pokok diambil dari kontrak terbaru, sementara pola potongan mengikuti slip
            terakhir agar admin tidak mengulang input yang sama.
          </Typography>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, md: 3 }, pb: 2.5, overflowX: 'hidden' }}>
        <form id="salary-slip-form" onSubmit={submit}>
          <Stack spacing={2} mt={0.5}>
            <FormSection
              title="Periode dan Pegawai"
              description="Tentukan pegawai dan periode gaji yang akan dibuat. Template terisi otomatis setelah pegawai dipilih."
            >
              <Box sx={fieldGridSx}>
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
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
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
            </FormSection>

            <FormSection
              title="Komponen Utama"
              description="Nilai pokok dan ringkasan komponen standar ditampilkan ringkas agar mudah ditinjau sebelum slip disimpan."
            >
              <Box sx={fieldGridSx}>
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
                      ? `Dari kontrak terbaru ${dayjs(latestContract.startDate).format('DD MMM YYYY')} - ${dayjs(latestContract.endDate).format('DD MMM YYYY')}`
                      : 'Belum ada kontrak aktif, isi manual sesuai kesepakatan')
                  }
                />
                <TextField
                  label="Potongan Tetap"
                  type="number"
                  fullWidth
                  {...register('deductions', { valueAsNumber: true })}
                  error={Boolean(errors.deductions)}
                  helperText={
                    latestSlipTemplate
                      ? `Mengikuti slip terakhir periode ${dayjs(latestSlipTemplate.periodStart).format('DD MMM YYYY')} - ${dayjs(latestSlipTemplate.periodEnd).format('DD MMM YYYY')}`
                      : 'Belum ada template potongan sebelumnya'
                  }
                />
                <TextField
                  label="Tunjangan Tetap"
                  type="number"
                  fullWidth
                  {...register('allowances', { valueAsNumber: true })}
                  error={Boolean(errors.allowances)}
                  helperText={errors.allowances?.message ?? 'Isi 0 jika tidak ada tunjangan tetap'}
                />
                <TextField
                  label="Bonus / Insentif"
                  type="number"
                  fullWidth
                  {...register('bonuses', { valueAsNumber: true })}
                  error={Boolean(errors.bonuses)}
                  helperText={errors.bonuses?.message ?? 'Opsional untuk bonus periode berjalan'}
                />
                <TextField
                  label="Lembur"
                  type="number"
                  fullWidth
                  {...register('overtimePay', { valueAsNumber: true })}
                  error={Boolean(errors.overtimePay)}
                  helperText={errors.overtimePay?.message ?? 'Tambahkan jika ada lembur'}
                />
              </Box>
            </FormSection>

            <FormSection
              title="Potongan Otomatis"
              description="Aktifkan potongan BPJS dan PPh 21. Nilai akhir dihitung sistem saat slip dibuat."
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
                  gap: 1,
                }}
              >
                <Box sx={{ px: 1.25, py: 1, bgcolor: 'rgba(255, 255, 255, 0.8)' }}>
                  <Controller
                    name="includeTax"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={<Checkbox color="primary" {...field} checked={field.value} />}
                        label="Potong PPh 21"
                        sx={{
                          m: 0,
                          alignItems: 'flex-start',
                          '& .MuiFormControlLabel-label': {
                            fontSize: '0.92rem',
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                          },
                        }}
                      />
                    )}
                  />
                </Box>
                <Box sx={{ px: 1.25, py: 1, bgcolor: 'rgba(255, 255, 255, 0.8)' }}>
                  <Controller
                    name="includeBpjsHealth"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={<Checkbox color="primary" {...field} checked={field.value} />}
                        label="Potong BPJS Kesehatan"
                        sx={{
                          m: 0,
                          alignItems: 'flex-start',
                          '& .MuiFormControlLabel-label': {
                            fontSize: '0.92rem',
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                          },
                        }}
                      />
                    )}
                  />
                </Box>
                <Box sx={{ px: 1.25, py: 1, bgcolor: 'rgba(255, 255, 255, 0.8)' }}>
                  <Controller
                    name="includeBpjsLabor"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={<Checkbox color="primary" {...field} checked={field.value} />}
                        label="Potong BPJS Ketenagakerjaan"
                        sx={{
                          m: 0,
                          alignItems: 'flex-start',
                          '& .MuiFormControlLabel-label': {
                            fontSize: '0.92rem',
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                          },
                        }}
                      />
                    )}
                  />
                </Box>
              </Box>
              {latestSlipTemplate ? (
                <Typography variant="caption" color="text.secondary">
                  Template potongan terakhir dimuat dari slip periode{' '}
                  {dayjs(latestSlipTemplate.periodStart).format('DD MMM YYYY')} -{' '}
                  {dayjs(latestSlipTemplate.periodEnd).format('DD MMM YYYY')}.
                </Typography>
              ) : null}
            </FormSection>

            <FormSection
              title="Komponen Tambahan"
              description="Gunakan untuk lembur spesifik, bonus tambahan, atau potongan non-standar di luar komponen utama."
            >
              <Stack spacing={1}>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Daftar Komponen
                  </Typography>
                  <Button
                    variant="outlined"
                    startIcon={<AddCircleOutlineIcon />}
                    onClick={handleAddComponent}
                    sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
                  >
                    Tambah Komponen
                  </Button>
                </Stack>
                {fields.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Belum ada komponen tambahan. Tambahkan hanya jika ada nilai khusus pada periode ini.
                  </Typography>
                ) : null}
                {fields.map((field, index) => (
                  <Box
                    key={field.id}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        md: '160px minmax(0, 1fr) 160px auto',
                      },
                      gap: 1.25,
                      alignItems: 'start',
                      px: 1.25,
                      py: 1.25,
                      bgcolor: 'rgba(255, 255, 255, 0.76)',
                      minWidth: 0,
                    }}
                  >
                    <TextField
                      select
                      label="Jenis"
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
                      {...register(`components.${index}.amount`, { valueAsNumber: true })}
                      error={Boolean(errors.components?.[index]?.amount)}
                      helperText={errors.components?.[index]?.amount?.message}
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
            </FormSection>

            <FormSection
              title="Catatan"
              description="Gunakan bila ada keterangan khusus yang perlu tampil pada arsip slip gaji."
            >
              <TextField
                label="Catatan"
                fullWidth
                multiline
                minRows={3}
                {...register('notes')}
                error={Boolean(errors.notes)}
                helperText={errors.notes?.message}
              />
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
          form="salary-slip-form"
          variant="contained"
          disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={18} /> : undefined}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          Simpan Slip Gaji
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default SalarySlipFormDialog
