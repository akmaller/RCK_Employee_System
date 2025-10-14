import { useRef, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import CloudDownloadIcon from '@mui/icons-material/CloudDownload'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import dayjs from 'dayjs'
import { downloadSalarySlipPDF } from '@/utils/pdf'
import { formatCurrency, formatDate } from '@/utils/format'
import { handleApiError } from '@/api/client'
import {
  createSalarySlip,
  deleteSalarySlip,
  exportSalarySlipsCsv,
  getSalarySlips,
  importSalarySlipsCsv,
} from '@/api/salarySlips'
import { getEmployees } from '@/api/employees'
import type { SalarySlip } from '@/api/types'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import SalarySlipFormDialog, { type SalarySlipFormSchema } from './SalarySlipFormDialog'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'

export const SalarySlipsPage = () => {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format('YYYY-MM'))
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [isExporting, setIsExporting] = useState(false)

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const slipsQuery = useQuery({
    queryKey: ['salary-slips', selectedMonth],
    queryFn: () => getSalarySlips({ month: selectedMonth }),
  })
  const appSettingsQuery = useAppSettingsQuery()
  const settings = appSettingsQuery.data ?? null

  const createMutation = useMutation({
    mutationFn: createSalarySlip,
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Slip gaji berhasil dibuat' })
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteSalarySlip,
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Slip gaji dihapus' })
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const importMutation = useMutation({
    mutationFn: importSalarySlipsCsv,
    onSuccess: ({ summary }) => {
      if (summary.errors.length > 0) {
        // eslint-disable-next-line no-console
        console.table(summary.errors)
      }
      setFeedback({
        type: summary.failed > 0 ? 'error' : 'success',
        message:
          summary.failed > 0
            ? `Import selesai: ${summary.imported} dari ${summary.total} baris berhasil. Detail kegagalan tersedia di konsol.`
            : `Import berhasil: ${summary.imported} baris.`,
      })
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const handleSubmit = async (values: SalarySlipFormSchema) => {
    await createMutation.mutateAsync({
      ...values,
      periodStart: new Date(values.periodStart).toISOString(),
      periodEnd: new Date(values.periodEnd).toISOString(),
      components: values.components,
    })
  }

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const { blob, filename } = await exportSalarySlipsCsv({ month: selectedMonth })
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)
      setFeedback({ type: 'success', message: 'Export slip gaji berhasil' })
    } catch (error) {
      setFeedback({ type: 'error', message: handleApiError(error) })
    } finally {
      setIsExporting(false)
    }
  }

  const handleImportButtonClick = () => {
    fileInputRef.current?.click()
  }

  const handleImportFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? [])
    if (!file) {
      return
    }

    try {
      await importMutation.mutateAsync(file)
    } finally {
      // reset input agar dapat mengunggah file yang sama kembali jika diperlukan
      event.target.value = ''
    }
  }

  const columns: GridColDef<SalarySlip>[] = [
    {
      field: 'employee',
      headerName: 'Pegawai',
      flex: 1,
      minWidth: 200,
      valueGetter: (_, row) => row.employee?.fullName ?? '-',
    },
    {
      field: 'period',
      headerName: 'Periode',
      minWidth: 220,
      valueGetter: (_, row) => `${formatDate(row.periodStart)} - ${formatDate(row.periodEnd)}`,
    },
    {
      field: 'netSalary',
      headerName: 'Total Diterima',
      minWidth: 180,
      valueGetter: (_, row) => formatCurrency(row.netSalary),
    },
    {
      field: 'actions',
      headerName: 'Aksi',
      width: 150,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={1}>
          <Tooltip title="Unduh Slip Gaji">
            <IconButton
              color="primary"
              onClick={() => {
                void downloadSalarySlipPDF(row, settings)
              }}
            >
              <FileDownloadIcon />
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
            Slip Gaji Bulanan
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Kelola slip gaji pegawai berdasarkan periode bulan.
          </Typography>
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          sx={{ width: { xs: '100%', sm: 'auto' }, flexWrap: 'wrap', rowGap: 1 }}
        >
          <TextField
            label="Bulan"
            type="month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <Button
            variant="outlined"
            onClick={handleExport}
            startIcon={<CloudDownloadIcon />}
            disabled={isExporting}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            onClick={handleImportButtonClick}
            startIcon={<UploadFileIcon />}
            disabled={importMutation.isPending}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Import CSV
          </Button>
          <Button
            variant="contained"
            onClick={() => setDialogOpen(true)}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Tambah Slip Gaji
          </Button>
        </Stack>
      </Stack>

      <input
        ref={fileInputRef}
        type="file"
        hidden
        accept=".csv"
        onChange={handleImportFileChange}
      />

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
            rows={slipsQuery.data ?? []}
            columns={columns}
            getRowId={(row) => row.id}
            disableRowSelectionOnClick
            loading={slipsQuery.isLoading}
            initialState={dataGridInitialState}
            pageSizeOptions={dataGridPageSizeOptions}
            sx={dataGridBaseStyles}
          />
        </Box>
      </Paper>

      <SalarySlipFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        employees={employeesQuery.data ?? []}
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

export default SalarySlipsPage
