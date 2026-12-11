import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CircularProgress from '@mui/material/CircularProgress'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import dayjs from 'dayjs'
import { getEmployees } from '@/api/employees'
import { createContract, deleteContract, getContracts } from '@/api/contracts'
import { getPositions } from '@/api/employees'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
import type { ContractPayload } from '@/api/contracts'
import type { Contract, Employee, Position } from '@/api/types'
import { downloadContractPDF, downloadEmployeeDecisionPDF } from '@/utils/pdf'
import { formatCurrency, formatDate } from '@/utils/format'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import DescriptionIcon from '@mui/icons-material/Description'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'
import FormSection from '@/components/ui/FormSection'
import { useNotifier } from '@/hooks/useNotifier'

const currencyOptions = ['IDR', 'USD', 'EUR', 'SGD'] as const

interface ContractFormState {
  employeeId: string
  positionId: string
  salary: number
  currency: string
  startDate: string
  endDate: string
  notes?: string
}

const defaultFormState: ContractFormState = {
  employeeId: '',
  positionId: '',
  salary: 0,
  currency: 'IDR',
  startDate: dayjs().format('YYYY-MM-DD'),
  endDate: dayjs().add(1, 'year').format('YYYY-MM-DD'),
  notes: '',
}

const dialogFieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
}

export const ContractsPage = () => {
  const queryClient = useQueryClient()
  const appSettingsQuery = useAppSettingsQuery()
  const settings = appSettingsQuery.data ?? null
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deletingContract, setDeletingContract] = useState<Contract | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [listFilter, setListFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED'>('ALL')
  const [formState, setFormState] = useState<ContractFormState>(defaultFormState)
  const notifier = useNotifier()

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const positionsQuery = useQuery({ queryKey: ['positions'], queryFn: getPositions })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })
  const totalContracts = contractsQuery.data?.length ?? 0
  const activePayroll = (contractsQuery.data ?? []).reduce((total, contract) => total + contract.salary, 0)
  const expiringSoon = (contractsQuery.data ?? []).filter((contract) => {
    const daysLeft = dayjs(contract.endDate).diff(dayjs(), 'day')
    return daysLeft >= 0 && daysLeft <= 30
  }).length
  const filteredContracts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()

    return (contractsQuery.data ?? []).filter((contract) => {
      const daysLeft = dayjs(contract.endDate).diff(dayjs(), 'day')
      if (listFilter === 'ACTIVE' && daysLeft < 0) return false
      if (listFilter === 'EXPIRING' && (daysLeft < 0 || daysLeft > 30)) return false
      if (listFilter === 'EXPIRED' && daysLeft >= 0) return false
      if (!keyword) return true

      const haystack = [
        contract.employee?.fullName ?? '',
        contract.position?.title ?? '',
        contract.currency,
        contract.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(keyword)
    })
  }, [contractsQuery.data, listFilter, searchTerm])

  const createMutation = useMutation({
    mutationFn: (payload: ContractPayload) => createContract(payload),
    onSuccess: () => {
      notifier.success('Kontrak berhasil dibuat')
      setDialogOpen(false)
      setFormState(defaultFormState)
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContract(id),
    onSuccess: () => {
      notifier.success('Kontrak dihapus')
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const handleSubmit = async () => {
    if (!formState.employeeId || !formState.positionId) {
      notifier.error('Pegawai dan jabatan wajib dipilih')
      return
    }

    if (Number(formState.salary) <= 0) {
      notifier.error('Gaji kontrak wajib lebih dari 0')
      return
    }

    await createMutation.mutateAsync({
      employeeId: formState.employeeId,
      positionId: formState.positionId,
      salary: Number(formState.salary),
      currency: formState.currency,
      startDate: new Date(formState.startDate).toISOString(),
      endDate: new Date(formState.endDate).toISOString(),
      notes: formState.notes,
    })
  }

  const columns: GridColDef<Contract>[] = [
    {
      field: 'employee',
      headerName: 'Nama Pegawai',
      flex: 1,
      minWidth: 200,
      valueGetter: (_, row) => row.employee?.fullName ?? '-',
    },
    {
      field: 'position',
      headerName: 'Jabatan',
      flex: 1,
      minWidth: 200,
      valueGetter: (_, row) => row.position?.title ?? '-',
    },
    {
      field: 'period',
      headerName: 'Periode',
      minWidth: 220,
      valueGetter: (_, row) => `${formatDate(row.startDate)} - ${formatDate(row.endDate)}`,
    },
    {
      field: 'salary',
      headerName: 'Gaji',
      minWidth: 160,
      valueGetter: (_, row) => formatCurrency(row.salary, row.currency),
    },
    {
      field: 'actions',
      headerName: 'Aksi',
      width: 220,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={1}>
          <Tooltip title="Unduh Kontrak">
            <IconButton
              color="primary"
              onClick={() => {
                void downloadContractPDF(row, settings)
              }}
            >
              <FileDownloadIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Unduh SK Pegawai">
            <IconButton
              color="secondary"
              onClick={() => {
                void downloadEmployeeDecisionPDF(row, settings)
              }}
            >
              <DescriptionIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Hapus Kontrak">
            <span>
              <IconButton
                color="error"
                onClick={() => setDeletingContract(row)}
                disabled={deleteMutation.isPending}
              >
                <DeleteIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      ),
    },
  ]

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Dokumen Kerja"
        title="Kontrak Kerja"
        description="Kelola kontrak pegawai dengan tampilan yang lebih bersih. Modul PDF dan export dokumen tetap menggunakan generator yang sama seperti sebelumnya."
        stats={[
          { label: 'Total Kontrak', value: totalContracts },
          { label: 'Total Gaji Kontrak', value: formatCurrency(activePayroll) },
          { label: 'Berakhir ≤ 30 Hari', value: expiringSoon },
        ]}
        actions={
          <Button
            variant="contained"
            onClick={() => setDialogOpen(true)}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Buat Kontrak
          </Button>
        }
      />

      <SectionPanel
        title="Daftar Kontrak"
        description={`Unduh kontrak atau SK pegawai langsung dari tabel tanpa menambah elemen visual yang tidak perlu. Menampilkan ${filteredContracts.length} dari ${totalContracts} kontrak.`}
        action={
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ width: { xs: '100%', md: 'auto' } }}>
            <TextField
              size="small"
              label="Cari Kontrak"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Pegawai, jabatan, catatan"
              sx={{ width: { xs: '100%', md: 240 } }}
            />
            <TextField
              select
              size="small"
              label="Status"
              value={listFilter}
              onChange={(event) => setListFilter(event.target.value as typeof listFilter)}
              sx={{ width: { xs: '100%', md: 170 } }}
            >
              <MenuItem value="ALL">Semua</MenuItem>
              <MenuItem value="ACTIVE">Aktif</MenuItem>
              <MenuItem value="EXPIRING">Segera Berakhir</MenuItem>
              <MenuItem value="EXPIRED">Berakhir</MenuItem>
            </TextField>
          </Stack>
        }
      >
        {!contractsQuery.isLoading && filteredContracts.length === 0 ? (
          <EmptyState
            title={searchTerm || listFilter !== 'ALL' ? 'Tidak ada kontrak yang cocok' : 'Belum ada kontrak kerja'}
            description={
              searchTerm || listFilter !== 'ALL'
                ? 'Ubah kata kunci pencarian atau filter status untuk menampilkan kontrak yang relevan.'
                : 'Buat kontrak kerja baru agar data periode, gaji, dan dokumen pegawai mulai tercatat.'
            }
            minHeight={320}
          />
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={filteredContracts}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              loading={contractsQuery.isLoading}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </SectionPanel>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        scroll="paper"
        maxWidth="sm"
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
              Kontrak
            </Typography>
            <Typography variant="h6" sx={{ lineHeight: 1.2, wordBreak: 'break-word' }}>Buat Kontrak Kerja</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word' }}>
              Susun jabatan, nilai upah, dan periode kontrak dalam format yang lebih padat untuk
              input admin harian.
            </Typography>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2, md: 3 }, pb: 2.5, overflowX: 'hidden' }}>
          <Stack spacing={2} mt={0.5}>
            <FormSection
              title="Data Utama"
              description="Pilih pegawai dan jabatan terlebih dahulu, lalu lanjutkan ke nilai kontrak."
            >
              <Box sx={dialogFieldGridSx}>
                <TextField
                  select
                  label="Pegawai"
                  value={formState.employeeId}
                  onChange={(event) => setFormState((prev) => ({ ...prev, employeeId: event.target.value }))}
                  fullWidth
                >
                  <MenuItem value="">Pilih Pegawai</MenuItem>
                  {(employeesQuery.data ?? []).map((employee: Employee) => (
                    <MenuItem key={employee.id} value={employee.id}>
                      {employee.fullName}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Jabatan"
                  value={formState.positionId}
                  onChange={(event) => setFormState((prev) => ({ ...prev, positionId: event.target.value }))}
                  fullWidth
                >
                  <MenuItem value="">Pilih Jabatan</MenuItem>
                  {(positionsQuery.data ?? []).map((position: Position) => (
                    <MenuItem key={position.id} value={position.id}>
                      {position.title}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Gaji / Upah"
                  type="number"
                  value={formState.salary}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, salary: Number(event.target.value ?? 0) }))
                  }
                  fullWidth
                />
                <TextField
                  label="Mata Uang"
                  select
                  value={formState.currency}
                  onChange={(event) => setFormState((prev) => ({ ...prev, currency: event.target.value }))}
                  fullWidth
                  helperText="Gunakan kode mata uang standar 3 huruf."
                >
                  {currencyOptions.map((currency) => (
                    <MenuItem key={currency} value={currency}>
                      {currency}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            </FormSection>

            <FormSection
              title="Periode dan Catatan"
              description="Tetapkan masa berlaku kontrak dan catatan ringkas untuk arsip internal."
            >
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    type="date"
                    label="Mulai"
                    InputLabelProps={{ shrink: true }}
                    value={formState.startDate}
                    onChange={(event) => setFormState((prev) => ({ ...prev, startDate: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    type="date"
                    label="Berakhir"
                    InputLabelProps={{ shrink: true }}
                    value={formState.endDate}
                    onChange={(event) => setFormState((prev) => ({ ...prev, endDate: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <TextField
                  label="Catatan"
                  value={formState.notes ?? ''}
                  onChange={(event) => setFormState((prev) => ({ ...prev, notes: event.target.value }))}
                  fullWidth
                  multiline
                  minRows={3}
                />
              </Stack>
            </FormSection>
          </Stack>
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
          <Button onClick={() => setDialogOpen(false)} color="inherit" sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={createMutation.isPending}
            startIcon={createMutation.isPending ? <CircularProgress size={18} /> : undefined}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Simpan
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deletingContract)}
        onClose={() => setDeletingContract(null)}
        onConfirm={async () => {
          if (!deletingContract) return
          try {
            await deleteMutation.mutateAsync(deletingContract.id)
          } catch {
            return
          } finally {
            setDeletingContract(null)
          }
        }}
        title="Hapus kontrak kerja?"
        description={`Kontrak ${deletingContract?.contractCode ?? ''} untuk ${deletingContract?.employee?.fullName ?? 'pegawai'} akan dihapus dan tidak dapat dikembalikan.`}
        confirmLabel="Hapus Kontrak"
        confirmColor="error"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </Stack>
  )
}

export default ContractsPage
