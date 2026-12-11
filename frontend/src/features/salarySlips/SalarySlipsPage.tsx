import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Autocomplete from '@mui/material/Autocomplete'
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
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import FormSection from '@/components/ui/FormSection'
import InfoStrip from '@/components/ui/InfoStrip'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
import {
  createSalarySlip,
  deleteSalarySlip,
  exportSalarySlipsCsv,
  generateSalarySlips,
  getSalarySlips,
  importSalarySlipsCsv,
} from '@/api/salarySlips'
import { getEmployees } from '@/api/employees'
import type { Employee, SalarySlip } from '@/api/types'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import SalarySlipFormDialog, { type SalarySlipFormSchema } from './SalarySlipFormDialog'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'
import { useNotifier } from '@/hooks/useNotifier'

export const SalarySlipsPage = () => {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format('YYYY-MM'))
  const [selectedEmployees, setSelectedEmployees] = useState<Employee[]>([])
  const [deletingSlip, setDeletingSlip] = useState<SalarySlip | null>(null)
  const [confirmGenerateMode, setConfirmGenerateMode] = useState<'generate' | 'regenerate' | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const notifier = useNotifier()

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const slipsQuery = useQuery({
    queryKey: ['salary-slips', selectedMonth],
    queryFn: () => getSalarySlips({ month: selectedMonth }),
  })
  const totalDisplayedSlips = slipsQuery.data?.length ?? 0
  const displayedNetSalary = (slipsQuery.data ?? []).reduce((total, slip) => total + slip.netSalary, 0)
  const appSettingsQuery = useAppSettingsQuery()
  const settings = appSettingsQuery.data ?? null

  const createMutation = useMutation({
    mutationFn: createSalarySlip,
    onSuccess: () => {
      notifier.success('Slip gaji berhasil dibuat')
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteSalarySlip,
    onSuccess: () => {
      notifier.success('Slip gaji dihapus')
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const importMutation = useMutation({
    mutationFn: importSalarySlipsCsv,
    onSuccess: ({ summary }) => {
      if (summary.errors.length > 0) {
        console.table(summary.errors)
      }
      if (summary.failed > 0) {
        notifier.warning(
          `Import selesai: ${summary.imported} dari ${summary.total} baris berhasil. Detail kegagalan tersedia di konsol.`,
          6000,
        )
      } else {
        notifier.success(`Import berhasil: ${summary.imported} baris.`)
      }
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const selectedEmployeeIds = selectedEmployees.map((employee) => employee.id)
  const employeeScopeLabel =
    selectedEmployees.length > 0 ? `${selectedEmployees.length} pegawai terpilih` : 'semua pegawai'
  const visibleSlips = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()

    return (slipsQuery.data ?? []).filter((slip) => {
      if (!keyword) return true
      const employeeName = slip.employee?.fullName?.toLowerCase() ?? ''
      const notes = slip.notes?.toLowerCase() ?? ''
      return employeeName.includes(keyword) || notes.includes(keyword)
    })
  }, [searchTerm, slipsQuery.data])

  const generateMutation = useMutation({
    mutationFn: generateSalarySlips,
    onSuccess: (result) => {
      const messageParts = [`${result.generated} slip dibuat`]
      if (result.overwritten > 0) {
        messageParts.push(`${result.overwritten} slip diperbarui`)
      }
      if (result.skippedExisting > 0) {
        messageParts.push(`${result.skippedExisting} dilewati karena sudah ada`)
      }
      if (result.skippedNoContract > 0) {
        messageParts.push(`${result.skippedNoContract} dilewati karena tidak ada kontrak aktif`)
      }

      if (result.generated > 0 || result.overwritten > 0) {
        notifier.success(
          `Generate otomatis selesai untuk ${employeeScopeLabel}: ${messageParts.join(', ')}.`,
          6000,
        )
      } else {
        notifier.warning(
          `Generate otomatis selesai untuk ${employeeScopeLabel}: ${messageParts.join(', ')}.`,
          6000,
        )
      }
      queryClient.invalidateQueries({ queryKey: ['salary-slips', selectedMonth] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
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
      notifier.success('Export slip gaji berhasil')
    } catch (error) {
      notifier.error(handleApiError(error))
    } finally {
      setIsExporting(false)
    }
  }

  const handleImportButtonClick = () => {
    fileInputRef.current?.click()
  }

  const handleGenerate = async () => {
    setConfirmGenerateMode('generate')
  }

  const handleRegenerate = async () => {
    setConfirmGenerateMode('regenerate')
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
            <IconButton color="error" onClick={() => setDeletingSlip(row)}>
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ]

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Payroll"
        title="Slip Gaji Bulanan"
        description="Kelola generate, impor, ekspor, dan peninjauan slip gaji per periode bulan dengan kontrol yang lebih terstruktur."
        stats={[
          { label: 'Periode Aktif', value: dayjs(`${selectedMonth}-01`).format('MMMM YYYY') },
          { label: 'Slip Ditampilkan', value: totalDisplayedSlips },
          { label: 'Total Bersih', value: formatCurrency(displayedNetSalary) },
          { label: 'Scope Generate', value: selectedEmployees.length > 0 ? selectedEmployees.length : 'Semua' },
        ]}
        actions={
          <Button
            variant="contained"
            onClick={() => setDialogOpen(true)}
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            Tambah Slip Gaji
          </Button>
        }
      />

      <SectionPanel
        title="Kontrol Periode"
        description="Tentukan bulan, batasi pegawai tertentu bila perlu, lalu jalankan generate atau generate ulang dari blok kontrol ini."
      >
        <Stack spacing={2}>
          <InfoStrip
            columns={4}
            items={[
              { label: 'Bulan Aktif', value: dayjs(`${selectedMonth}-01`).format('MMMM YYYY') },
              { label: 'Scope', value: selectedEmployees.length > 0 ? selectedEmployees.length : 'Semua' },
              { label: 'Slip Tampil', value: visibleSlips.length, helper: `Dari ${totalDisplayedSlips} slip` },
              { label: 'Sumber Generate', value: 'Kontrak + template terakhir' },
            ]}
          />
          <FormSection
            title="Periode dan Scope Pegawai"
            description="Atur bulan aktif dan pilih pegawai tertentu bila generate tidak ingin dijalankan untuk semua orang."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', lg: '220px minmax(0, 1fr)' },
              }}
            >
              <TextField
                size="small"
                label="Bulan"
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
              <Autocomplete
                multiple
                options={employeesQuery.data ?? []}
                value={selectedEmployees}
                onChange={(_, value) => setSelectedEmployees(value)}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                getOptionLabel={(option) => option.fullName}
                disableCloseOnSelect
                filterSelectedOptions
                limitTags={2}
                loading={employeesQuery.isLoading}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    label="Scope Pegawai"
                    placeholder={selectedEmployees.length === 0 ? 'Semua pegawai' : 'Pilih pegawai'}
                    helperText="Kosongkan untuk generate semua pegawai."
                  />
                )}
              />
            </Box>
          </FormSection>
          <FormSection
            title="Aksi Batch"
            description="Impor, ekspor, generate otomatis, dan generate ulang dikelompokkan di satu area agar alurnya lebih jelas."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1,
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
              }}
            >
              <Button
                size="small"
                variant="outlined"
                onClick={handleExport}
                startIcon={<CloudDownloadIcon />}
                disabled={isExporting}
              >
                Export CSV
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={handleImportButtonClick}
                startIcon={<UploadFileIcon />}
                disabled={importMutation.isPending}
              >
                Import CSV
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={() => {
                  void handleGenerate()
                }}
                disabled={generateMutation.isPending}
              >
                {generateMutation.isPending ? 'Generating...' : 'Generate Otomatis'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="secondary"
                onClick={() => {
                  void handleRegenerate()
                }}
                disabled={generateMutation.isPending}
              >
                {generateMutation.isPending ? 'Memproses...' : 'Generate Ulang'}
              </Button>
            </Box>
          </FormSection>
        </Stack>
      </SectionPanel>

      <input
        ref={fileInputRef}
        type="file"
        hidden
        accept=".csv"
        onChange={handleImportFileChange}
      />

      <SectionPanel
        title="Daftar Slip Gaji"
        description="Daftar slip mengikuti periode yang dipilih dan tetap ringkas saat dibuka dari desktop, tablet, maupun mobile."
        action={
          <TextField
            size="small"
            label="Cari Slip"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Nama pegawai atau catatan"
            sx={{ width: { xs: '100%', md: 280 } }}
          />
        }
      >
        {!slipsQuery.isLoading && visibleSlips.length === 0 ? (
          <EmptyState
            title={searchTerm || selectedEmployees.length > 0 ? 'Tidak ada slip yang cocok' : 'Belum ada slip gaji'}
            description={
              searchTerm || selectedEmployees.length > 0
                ? 'Ubah kata kunci pencarian atau scope pegawai agar hasil slip gaji muncul kembali.'
                : 'Buat slip manual, impor CSV, atau jalankan generate otomatis untuk periode aktif.'
            }
            minHeight={320}
          />
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={visibleSlips}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              loading={slipsQuery.isLoading}
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </SectionPanel>

      <SalarySlipFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        employees={employeesQuery.data ?? []}
      />

      <ConfirmationDialog
        open={Boolean(deletingSlip)}
        onClose={() => setDeletingSlip(null)}
        onConfirm={async () => {
          if (!deletingSlip) return
          try {
            await deleteMutation.mutateAsync(deletingSlip.id)
          } catch {
            return
          } finally {
            setDeletingSlip(null)
          }
        }}
        title="Hapus slip gaji?"
        description={`Slip gaji ${deletingSlip?.employee?.fullName ?? 'pegawai'} untuk periode ${deletingSlip ? `${formatDate(deletingSlip.periodStart)} - ${formatDate(deletingSlip.periodEnd)}` : ''} akan dihapus dari arsip.`}
        confirmLabel="Hapus Slip"
        confirmColor="error"
        tone="danger"
        loading={deleteMutation.isPending}
      />

      <ConfirmationDialog
        open={Boolean(confirmGenerateMode)}
        onClose={() => setConfirmGenerateMode(null)}
        onConfirm={async () => {
          if (!confirmGenerateMode) return
          try {
            await generateMutation.mutateAsync({
              month: selectedMonth,
              employeeIds: selectedEmployeeIds.length > 0 ? selectedEmployeeIds : undefined,
              overwriteExisting: confirmGenerateMode === 'regenerate',
            })
          } catch {
            return
          } finally {
            setConfirmGenerateMode(null)
          }
        }}
        title={confirmGenerateMode === 'regenerate' ? 'Generate ulang slip gaji?' : 'Generate slip gaji otomatis?'}
        description={
          confirmGenerateMode === 'regenerate'
            ? `Slip gaji bulan ${selectedMonth} untuk ${employeeScopeLabel} akan dibuat ulang dan data periode yang sudah ada akan ditimpa.`
            : `Slip gaji bulan ${selectedMonth} akan dibuat otomatis untuk ${employeeScopeLabel} berdasarkan kontrak aktif dan template potongan terakhir admin.`
        }
        confirmLabel={confirmGenerateMode === 'regenerate' ? 'Generate Ulang' : 'Generate Otomatis'}
        confirmColor={confirmGenerateMode === 'regenerate' ? 'warning' : 'primary'}
        tone={confirmGenerateMode === 'regenerate' ? 'warning' : 'default'}
        loading={generateMutation.isPending}
      />
    </Stack>
  )
}

export default SalarySlipsPage
