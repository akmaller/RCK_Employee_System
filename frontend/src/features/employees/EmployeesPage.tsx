import { useCallback, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import DownloadIcon from '@mui/icons-material/Download'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import IdentificationIcon from '@mui/icons-material/Badge'
import VisibilityIcon from '@mui/icons-material/Visibility'
import DescriptionIcon from '@mui/icons-material/Description'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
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
import { downloadEmployeeCard, downloadWorkCertificatePDF } from '@/utils/pdf'
import { handleApiError } from '@/api/client'
import { formatDate } from '@/utils/format'
import type { Employee } from '@/api/types'
import { useAppSettingsQuery } from '@/hooks/useAppSettings'
import { useNotifier } from '@/hooks/useNotifier'

export const EmployeesPage = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | undefined>(undefined)
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [contractFilter, setContractFilter] = useState<'ALL' | 'WITH_CONTRACT' | 'WITHOUT_CONTRACT'>('ALL')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const appSettingsQuery = useAppSettingsQuery()
  const notifier = useNotifier()

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const totalEmployees = employeesQuery.data?.length ?? 0
  const employeesWithContract = (employeesQuery.data ?? []).filter((employee) => employee.activeContract).length
  const marriedEmployees = (employeesQuery.data ?? []).filter(
    (employee) => employee.maritalStatus === 'MARRIED',
  ).length
  const filteredEmployees = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()

    return (employeesQuery.data ?? []).filter((employee) => {
      if (contractFilter === 'WITH_CONTRACT' && !employee.activeContract) return false
      if (contractFilter === 'WITHOUT_CONTRACT' && employee.activeContract) return false
      if (!keyword) return true

      const haystack = [
        employee.fullName,
        employee.phoneNumber,
        employee.email ?? '',
        employee.nationalId,
        employee.position?.title ?? '',
        employee.activeContract?.positionTitle ?? '',
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(keyword)
    })
  }, [contractFilter, employeesQuery.data, searchTerm])

  const createMutation = useMutation({
    mutationFn: ({ payload, photo }: { payload: EmployeePayload; photo?: File | null }) =>
      createEmployee(payload, photo),
    onSuccess: () => {
      notifier.success('Pegawai berhasil ditambahkan')
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      setDialogOpen(false)
    },
    onError: (error: unknown) => {
      notifier.error(handleApiError(error))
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
      notifier.success('Data pegawai diperbarui')
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      setDialogOpen(false)
      setEditingEmployee(undefined)
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEmployee(id),
    onSuccess: () => {
      notifier.success('Pegawai dihapus')
      queryClient.invalidateQueries({ queryKey: ['employees'] })
    },
    onError: (error: unknown) =>
      notifier.error(
        handleApiError(error) || 'Gagal menghapus pegawai. Pastikan tidak ada kontrak terkait.',
      ),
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
      if (summary.failed > 0) {
        notifier.warning(message, 6000)
      } else {
        notifier.success(message)
      }
    },
    onError: (error: unknown) => {
      notifier.error(handleApiError(error))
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
      notifier.error('Harap pilih file CSV (.csv).')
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
      notifier.success('Export CSV berhasil.')
    } catch (error) {
      notifier.error(handleApiError(error))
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
        width: 264,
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
                    notifier.error('Gagal membuat kartu pegawai.')
                  }
                }}
              >
                <IdentificationIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Unduh Surat Keterangan Kerja">
              <IconButton
                color="primary"
                onClick={async () => {
                  try {
                    await downloadWorkCertificatePDF(row, appSettingsQuery.data ?? null)
                  } catch (error) {
                    console.error('Gagal membuat surat keterangan kerja', error)
                    notifier.error('Gagal membuat surat keterangan kerja.')
                  }
                }}
              >
                <DescriptionIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton color="secondary" onClick={() => handleEdit(row)}>
                <EditIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Hapus">
              <IconButton color="error" onClick={() => setDeletingEmployee(row)}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        ),
      },
    ],
    [handleEdit, appSettingsQuery.data, navigate, notifier],
  )

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Sumber Daya Manusia"
        title="Data Pegawai"
        description="Kelola profil pegawai, kontrak aktif, dan data keluarga dari tampilan yang lebih ringkas serta lebih mudah dibaca di semua ukuran layar."
        stats={[
          { label: 'Total Pegawai', value: totalEmployees },
          { label: 'Kontrak Aktif', value: employeesWithContract },
          { label: 'Status Menikah', value: marriedEmployees },
        ]}
        actions={
          <Button variant="contained" onClick={handleOpenCreate} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Tambah Pegawai
          </Button>
        }
      />

      <input
        type="file"
        accept=".csv"
        ref={fileInputRef}
        onChange={handleFileSelected}
        style={{ display: 'none' }}
      />

      <SectionPanel
        title="Daftar Pegawai"
        description={`Cari data pegawai, batasi berdasarkan kontrak, lalu jalankan import atau export CSV dari toolbar yang sama. Menampilkan ${filteredEmployees.length} dari ${totalEmployees} pegawai.`}
        action={
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={1}
            sx={{ width: { xs: '100%', lg: 'auto' } }}
          >
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
              <TextField
                size="small"
                label="Cari Pegawai"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Nama, NIK, HP, jabatan"
                sx={{ width: { xs: '100%', md: 250 } }}
              />
              <TextField
                select
                size="small"
                label="Kontrak"
                value={contractFilter}
                onChange={(event) => setContractFilter(event.target.value as typeof contractFilter)}
                sx={{ width: { xs: '100%', md: 170 } }}
              >
                <MenuItem value="ALL">Semua</MenuItem>
                <MenuItem value="WITH_CONTRACT">Ada Kontrak</MenuItem>
                <MenuItem value="WITHOUT_CONTRACT">Belum Ada</MenuItem>
              </TextField>
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<UploadFileIcon />}
                onClick={handleImportClick}
                disabled={importMutation.isPending}
              >
                {importMutation.isPending ? 'Mengunggah...' : 'Import CSV'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadIcon />}
                onClick={handleExport}
                disabled={importMutation.isPending}
              >
                Export CSV
              </Button>
            </Stack>
          </Stack>
        }
      >
        {!employeesQuery.isLoading && filteredEmployees.length === 0 ? (
          <EmptyState
            title={searchTerm || contractFilter !== 'ALL' ? 'Tidak ada pegawai yang cocok' : 'Belum ada data pegawai'}
            description={
              searchTerm || contractFilter !== 'ALL'
                ? 'Ubah kata kunci atau filter kontrak untuk menampilkan pegawai yang sesuai.'
                : 'Tambahkan pegawai baru atau impor data CSV untuk mulai membangun daftar pegawai.'
            }
            minHeight={320}
          />
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={filteredEmployees}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              loading={employeesQuery.isLoading}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </SectionPanel>

      <EmployeeFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        initialData={editingEmployee}
      />

      <ConfirmationDialog
        open={Boolean(deletingEmployee)}
        onClose={() => setDeletingEmployee(null)}
        onConfirm={async () => {
          if (!deletingEmployee) return
          try {
            await deleteMutation.mutateAsync(deletingEmployee.id)
          } catch {
            return
          } finally {
            setDeletingEmployee(null)
          }
        }}
        title="Hapus data pegawai?"
        description={`Data ${deletingEmployee?.fullName ?? 'pegawai'} akan dihapus dari daftar. Pastikan tidak ada kontrak aktif atau data terkait yang masih dibutuhkan.`}
        confirmLabel="Hapus Pegawai"
        confirmColor="error"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </Stack>
  )
}

export default EmployeesPage
