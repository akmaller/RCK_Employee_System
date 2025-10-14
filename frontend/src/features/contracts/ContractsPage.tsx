import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import dayjs from 'dayjs'
import { getEmployees } from '@/api/employees'
import { createContract, deleteContract, getContracts } from '@/api/contracts'
import { getPositions } from '@/api/employees'
import type { ContractPayload } from '@/api/contracts'
import type { Contract, Employee, Position } from '@/api/types'
import { downloadContractPDF, downloadEmployeeDecisionPDF } from '@/utils/pdf'
import { formatCurrency, formatDate } from '@/utils/format'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import DescriptionIcon from '@mui/icons-material/Description'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'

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

export const ContractsPage = () => {
  const queryClient = useQueryClient()
  const appSettingsQuery = useAppSettingsQuery()
  const settings = appSettingsQuery.data ?? null
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formState, setFormState] = useState<ContractFormState>(defaultFormState)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const positionsQuery = useQuery({ queryKey: ['positions'], queryFn: getPositions })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })

  const createMutation = useMutation({
    mutationFn: (payload: ContractPayload) => createContract(payload),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Kontrak berhasil dibuat' })
      setDialogOpen(false)
      setFormState(defaultFormState)
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContract(id),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Kontrak dihapus' })
      queryClient.invalidateQueries({ queryKey: ['contracts'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('Hapus kontrak ini? Tindakan tidak dapat dibatalkan.')
    if (!confirmed) return
    await deleteMutation.mutateAsync(id)
  }

  const handleSubmit = async () => {
    if (!formState.employeeId || !formState.positionId) {
      setFeedback({ type: 'error', message: 'Pegawai dan jabatan wajib dipilih' })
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
                onClick={() => {
                  void handleDelete(row.id)
                }}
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
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', lg: 'center' }}
        spacing={2.5}
        sx={{ flexWrap: 'wrap', rowGap: 2 }}
      >
        <Stack spacing={0.5}>
          <Typography variant="h5" fontWeight={700}>
            Kontrak Kerja
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Buat dan unduh kontrak kerja pegawai dengan format PDF resmi.
          </Typography>
        </Stack>
        <Button
          variant="contained"
          onClick={() => setDialogOpen(true)}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          Buat Kontrak
        </Button>
      </Stack>

      <Paper
        sx={{
          p: { xs: 1.5, md: 2 },
          borderRadius: 3,
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <Box sx={{ width: '100%', height: dataGridHeight }}>
          <DataGrid
            rows={contractsQuery.data ?? []}
            columns={columns}
            getRowId={(row) => row.id}
            disableRowSelectionOnClick
            initialState={dataGridInitialState}
            pageSizeOptions={dataGridPageSizeOptions}
            loading={contractsQuery.isLoading}
            sx={dataGridBaseStyles}
          />
        </Box>
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Buat Kontrak Kerja</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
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
              value={formState.currency}
              onChange={(event) => setFormState((prev) => ({ ...prev, currency: event.target.value }))}
              fullWidth
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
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
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Batal</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={createMutation.isPending}>
            Simpan
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(feedback)}
        autoHideDuration={4000}
        onClose={() => setFeedback(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {feedback ? <Alert severity={feedback.type}>{feedback.message}</Alert> : undefined}
      </Snackbar>
    </Stack>
  )
}

export default ContractsPage
