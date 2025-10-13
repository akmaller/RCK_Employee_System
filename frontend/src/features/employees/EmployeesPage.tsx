import { useCallback, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import CircularProgress from '@mui/material/CircularProgress'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import DownloadIcon from '@mui/icons-material/Download'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import IdentificationIcon from '@mui/icons-material/Badge'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import { EmployeeFormDialog } from './EmployeeFormDialog'
import {
  createEmployee,
  deleteEmployee,
  getEmployees,
  updateEmployee,
  type EmployeePayload,
  importEmployees,
  exportEmployees,
  type EmployeeImportSummary,
} from '@/api/employees'
import { downloadEmployeeCard } from '@/utils/pdf'
import { handleApiError } from '@/api/client'
import { formatDate } from '@/utils/format'
import type { Employee } from '@/api/types'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'

export const EmployeesPage = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | undefined>(undefined)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const appSettingsQuery = useAppSettingsQuery()

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })

  const createMutation = useMutation({
    mutationFn: ({ payload, photo }: { payload: EmployeePayload; photo?: File | null }) =>
      createEmployee(payload, photo),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Pegawai berhasil ditambahkan' })
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      setDialogOpen(false)
    },
    onError: (error: unknown) => {
      setFeedback({ type: 'error', message: handleApiError(error) })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
      photo,
    }: {
      id: string
      payload: Partial<EmployeePayload>
      photo?: File | null
    }) => updateEmployee(id, payload, photo),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Data pegawai diperbarui' })
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      setDialogOpen(false)
      setEditingEmployee(undefined)
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEmployee(id),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Pegawai dihapus' })
      queryClient.invalidateQueries({ queryKey: ['employees'] })
    },
    onError: (error: unknown) =>
      setFeedback({
        type: 'error',
        message: handleApiError(error) || 'Gagal menghapus pegawai. Pastikan tidak ada kontrak terkait.',
      }),
  })

  const importMutation = useMutation({
    mutationFn: (file: File) => importEmployees(file),
    onSuccess: (summary: EmployeeImportSummary) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      const baseMessage = `Import selesai: ${summary.imported}/${summary.total} baris berhasil.`
      const message =
        summary.failed > 0 && summary.errors.length > 0
          ? `${baseMessage} ${summary.failed} baris gagal. Contoh kesalahan (baris ${summary.errors[0].row}): ${summary.errors[0].error}`
          : baseMessage
      setFeedback({ type: summary.failed > 0 ? 'error' : 'success', message })
    },
    onError: (error: unknown) => {
      setFeedback({ type: 'error', message: handleApiError(error) })
    },
  })

  const handleOpenCreate = () => {
    setEditingEmployee(undefined)
    setDialogOpen(true)
  }

  const handleEdit = useCallback((employee: Employee) => {
    setEditingEmployee(employee)
    setDialogOpen(true)
  }, [])

  const handleSubmit = async (values: EmployeePayload, photo?: File | null) => {
    if (editingEmployee) {
      await updateMutation.mutateAsync({ id: editingEmployee.id, payload: values, photo })
    } else {
      await createMutation.mutateAsync({ payload: values, photo })
    }
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setFeedback({ type: 'error', message: 'Harap pilih file CSV (.csv).' })
      event.target.value = ''
      return
    }
    await importMutation.mutateAsync(file)
    event.target.value = ''
  }

  const handleExport = async () => {
    try {
      const blob = await exportEmployees()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setFeedback({ type: 'success', message: 'Export CSV berhasil.' })
    } catch (error) {
      setFeedback({ type: 'error', message: handleApiError(error) })
    }
  }

  const columns = useMemo<GridColDef<Employee>[]>(
    () => [
      { field: 'fullName', headerName: 'Nama', flex: 1, minWidth: 180 },
      {
        field: 'activeContract',
        headerName: 'Kontrak Aktif',
        flex: 1.2,
        minWidth: 220,
        sortable: false,
        renderCell: ({ row }) => {
          const contractPosition = row.activeContract?.positionTitle ?? 'Belum ada kontrak'
          const profilePosition = row.position?.title ?? 'Belum ditentukan'
          const mismatch =
            Boolean(row.activeContract?.positionTitle && row.position?.title) &&
            row.activeContract?.positionTitle !== row.position?.title

          return (
            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {contractPosition}
              </Typography>
              <Typography
                variant="caption"
                color={mismatch ? 'warning.main' : 'text.secondary'}
                noWrap
              >
                Profil: {profilePosition}
              </Typography>
              {mismatch && (
                <Chip
                  label="Perbedaan jabatan"
                  color="warning"
                  size="small"
                  sx={{ alignSelf: 'flex-start' }}
                />
              )}
            </Stack>
          )
        },
      },
      { field: 'phoneNumber', headerName: 'No. HP', minWidth: 150 },
      {
        field: 'startDate',
        headerName: 'Mulai Kerja',
        minWidth: 140,
        valueGetter: (_, row) => formatDate(row.startDate),
      },
      {
        field: 'maritalStatus',
        headerName: 'Status',
        minWidth: 120,
        valueGetter: (_, row) => (row.maritalStatus === 'MARRIED' ? 'Menikah' : 'Lajang'),
      },
      {
        field: 'actions',
        headerName: 'Aksi',
        width: 220,
        sortable: false,
        filterable: false,
        renderCell: ({ row }) => (
          <Stack direction="row" spacing={1}>
            <Tooltip title="Lihat Detail">
              <IconButton color="primary" onClick={() => navigate(`/employees/${row.id}`)}>
                <VisibilityIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Cetak Kartu Pegawai">
              <IconButton
                color="primary"
                onClick={async () => {
                  try {
                    await downloadEmployeeCard(row, appSettingsQuery.data ?? null)
                  } catch (error) {
                    console.error('Gagal membuat kartu pegawai', error)
                    setFeedback({ type: 'error', message: 'Gagal membuat kartu pegawai.' })
                  }
                }}
              >
                <IdentificationIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton color="secondary" onClick={() => handleEdit(row)}>
                <EditIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Hapus">
              <IconButton color="error" onClick={() => deleteMutation.mutate(row.id)}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        ),
      },
    ],
    [deleteMutation, handleEdit, appSettingsQuery.data, navigate],
  )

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
          <Typography variant="h5" fontWeight={700} sx={{ color: 'text.primary' }}>
            Data Pegawai
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Kelola data pegawai, termasuk informasi keluarga dan jabatan.
          </Typography>
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{
            width: { xs: '100%', sm: 'auto' },
            flexWrap: 'wrap',
            rowGap: 1,
          }}
        >
          <input
            type="file"
            accept=".csv"
            ref={fileInputRef}
            onChange={handleFileSelected}
            style={{ display: 'none' }}
          />
          <Button
            variant="outlined"
            startIcon={<UploadFileIcon />}
            onClick={handleImportClick}
            disabled={importMutation.isPending}
            fullWidth
          >
            {importMutation.isPending ? 'Mengunggah...' : 'Import CSV'}
          </Button>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            fullWidth
          >
            Export CSV
          </Button>
          <Button variant="contained" onClick={handleOpenCreate} fullWidth>
            Tambah Pegawai
          </Button>
        </Stack>
      </Stack>

      <Paper
        sx={{
          p: { xs: 1.5, md: 2 },
          borderRadius: 3,
          width: '100%',
          overflow: 'hidden',
        }}
      >
        {employeesQuery.isLoading ? (
          <Stack alignItems="center" justifyContent="center" sx={{ height: 360 }}>
            <CircularProgress />
          </Stack>
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={employeesQuery.data ?? []}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </Paper>

      <EmployeeFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        initialData={editingEmployee}
      />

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

export default EmployeesPage
