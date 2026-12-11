import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import dayjs from 'dayjs'
import { getEmployees } from '@/api/employees'
import { createAttendance, deleteAttendance, getAttendance } from '@/api/attendance'
import type { AttendancePayload } from '@/api/attendance'
import type { AttendanceRecord } from '@/api/types'
import { formatDate } from '@/utils/format'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import FormSection from '@/components/ui/FormSection'
import InfoStrip from '@/components/ui/InfoStrip'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
import { useNotifier } from '@/hooks/useNotifier'

const defaultPayload: AttendancePayload = {
  employeeId: '',
  date: dayjs().format('YYYY-MM-DD'),
  checkIn: '',
  checkOut: '',
  status: 'PRESENT',
  overtimeHours: 0,
  remarks: '',
}

const toIsoDateTime = (date: string, time?: string | null) => {
  if (!time) return undefined
  const trimmed = time.trim()
  if (!trimmed) return undefined
  return new Date(`${date}T${trimmed}`).toISOString()
}

export const AttendancePage = () => {
  const queryClient = useQueryClient()
  const [formState, setFormState] = useState(defaultPayload)
  const [deletingRecord, setDeletingRecord] = useState<AttendanceRecord | null>(null)
  const [filters, setFilters] = useState({
    employeeId: '',
    from: dayjs().startOf('month').format('YYYY-MM-DD'),
    to: dayjs().endOf('month').format('YYYY-MM-DD'),
  })
  const [listSearch, setListSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendancePayload['status']>('ALL')
  const notifier = useNotifier()

  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const attendanceQuery = useQuery({
    queryKey: ['attendance', filters],
    queryFn: () =>
      getAttendance({
        employeeId: filters.employeeId || undefined,
        from: filters.from ? new Date(filters.from).toISOString() : undefined,
        to: filters.to ? new Date(filters.to).toISOString() : undefined,
      }),
  })
  const totalRecords = attendanceQuery.data?.length ?? 0
  const overtimeHours = (attendanceQuery.data ?? []).reduce(
    (total, record) => total + record.overtimeHours,
    0,
  )
  const presentCount = (attendanceQuery.data ?? []).filter((record) => record.status === 'PRESENT').length
  const visibleRecords = useMemo(() => {
    const keyword = listSearch.trim().toLowerCase()

    return (attendanceQuery.data ?? []).filter((record) => {
      if (statusFilter !== 'ALL' && record.status !== statusFilter) return false
      if (!keyword) return true
      const employeeName = record.employee?.fullName?.toLowerCase() ?? ''
      const remarks = record.remarks?.toLowerCase() ?? ''
      return employeeName.includes(keyword) || remarks.includes(keyword)
    })
  }, [attendanceQuery.data, listSearch, statusFilter])

  const createMutation = useMutation({
    mutationFn: (payload: AttendancePayload) =>
      createAttendance({
        ...payload,
        date: new Date(payload.date).toISOString(),
        checkIn: toIsoDateTime(payload.date, payload.checkIn ?? undefined),
        checkOut: toIsoDateTime(payload.date, payload.checkOut ?? undefined),
      }),
    onSuccess: () => {
      notifier.success('Absensi berhasil disimpan')
      setFormState({ ...defaultPayload })
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAttendance,
    onSuccess: () => {
      notifier.success('Data absensi dihapus')
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const handleSubmit = async () => {
    if (!formState.employeeId) {
      notifier.error('Pegawai wajib dipilih')
      return
    }

    await createMutation.mutateAsync(formState)
  }

  const columns: GridColDef<AttendanceRecord>[] = [
    {
      field: 'employee',
      headerName: 'Pegawai',
      flex: 1,
      minWidth: 200,
      valueGetter: (_, row) => row.employee?.fullName ?? '-',
    },
    {
      field: 'date',
      headerName: 'Tanggal',
      minWidth: 160,
      valueGetter: (_, row) => formatDate(row.date),
    },
    {
      field: 'checkIn',
      headerName: 'Masuk',
      minWidth: 120,
      valueGetter: (_, row) => (row.checkIn ? dayjs(row.checkIn).format('HH:mm') : '-'),
    },
    {
      field: 'checkOut',
      headerName: 'Pulang',
      minWidth: 120,
      valueGetter: (_, row) => (row.checkOut ? dayjs(row.checkOut).format('HH:mm') : '-'),
    },
    {
      field: 'status',
      headerName: 'Status',
      minWidth: 140,
      valueGetter: (_, row) => {
        switch (row.status) {
          case 'LEAVE':
            return 'Cuti'
          case 'SICK':
            return 'Sakit'
          case 'ABSENT':
            return 'Tidak Hadir'
          default:
            return 'Hadir'
        }
      },
    },
    {
      field: 'overtimeHours',
      headerName: 'Lembur (jam)',
      minWidth: 140,
    },
    {
      field: 'actions',
      headerName: 'Aksi',
      width: 120,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Tooltip title="Hapus">
          <IconButton color="error" onClick={() => setDeletingRecord(row)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      ),
    },
  ]

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Operasional Harian"
        title="Absensi & Lembur"
        description="Catat kehadiran dan lembur secara manual dengan susunan input yang lebih ringkas dan daftar hasil yang lebih mudah dipindai."
        stats={[
          { label: 'Data Ditampilkan', value: totalRecords },
          { label: 'Status Hadir', value: presentCount },
          { label: 'Total Lembur', value: `${overtimeHours} jam` },
        ]}
      />

      <SectionPanel
        title="Input Absensi"
        description="Elemen input dirapikan agar bisa diisi cepat tanpa ruang kosong berlebih."
      >
        <Stack spacing={2}>
          <InfoStrip
            columns={4}
            items={[
              { label: 'Tanggal Input', value: formatDate(formState.date) },
              { label: 'Status', value: formState.status === 'PRESENT' ? 'Hadir' : formState.status },
              { label: 'Lembur', value: `${formState.overtimeHours ?? 0} jam` },
              { label: 'Pegawai Dipilih', value: formState.employeeId ? 'Siap disimpan' : 'Belum dipilih' },
            ]}
          />
          <FormSection
            title="Identitas dan Waktu"
            description="Pilih pegawai, tanggal, dan jam kerja utama dalam satu blok yang lebih rapat."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' },
              }}
            >
              <TextField
                select
                size="small"
                label="Pegawai"
                value={formState.employeeId}
                onChange={(event) => setFormState((prev) => ({ ...prev, employeeId: event.target.value }))}
                fullWidth
              >
                <MenuItem value="">Pilih Pegawai</MenuItem>
                {(employeesQuery.data ?? []).map((employee) => (
                  <MenuItem key={employee.id} value={employee.id}>
                    {employee.fullName}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                type="date"
                label="Tanggal"
                value={formState.date}
                onChange={(event) => setFormState((prev) => ({ ...prev, date: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
              <TextField
                size="small"
                type="time"
                label="Jam Masuk"
                value={formState.checkIn ?? ''}
                onChange={(event) => setFormState((prev) => ({ ...prev, checkIn: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
              <TextField
                size="small"
                type="time"
                label="Jam Pulang"
                value={formState.checkOut ?? ''}
                onChange={(event) => setFormState((prev) => ({ ...prev, checkOut: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
            </Box>
          </FormSection>
          <FormSection
            title="Status dan Catatan"
            description="Lengkapi status absensi, jumlah lembur, dan catatan sebelum data dikirim."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', md: '0.9fr 0.9fr 1.4fr auto' },
                alignItems: 'start',
              }}
            >
              <TextField
                select
                size="small"
                label="Status"
                value={formState.status}
                onChange={(event) => setFormState((prev) => ({ ...prev, status: event.target.value as AttendancePayload['status'] }))}
              >
                <MenuItem value="PRESENT">Hadir</MenuItem>
                <MenuItem value="ABSENT">Tidak Hadir</MenuItem>
                <MenuItem value="LEAVE">Cuti</MenuItem>
                <MenuItem value="SICK">Sakit</MenuItem>
              </TextField>
              <TextField
                size="small"
                label="Lembur (jam)"
                type="number"
                value={formState.overtimeHours ?? 0}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, overtimeHours: Number(event.target.value ?? 0) }))
                }
                fullWidth
              />
              <TextField
                size="small"
                label="Catatan"
                value={formState.remarks ?? ''}
                onChange={(event) => setFormState((prev) => ({ ...prev, remarks: event.target.value }))}
                fullWidth
              />
              <Button
                size="small"
                variant="contained"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
                sx={{ width: { xs: '100%', md: 'auto' }, minWidth: 140 }}
              >
                Simpan
              </Button>
            </Box>
          </FormSection>
        </Stack>
      </SectionPanel>

      <SectionPanel
        title="Riwayat Absensi"
        description="Filter pegawai dan rentang tanggal ditempatkan di atas tabel agar pencarian tetap rapi di semua ukuran layar."
        action={
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ width: { xs: '100%', md: 'auto' } }}>
            <TextField
              size="small"
              label="Cari Lokal"
              value={listSearch}
              onChange={(event) => setListSearch(event.target.value)}
              placeholder="Nama atau catatan"
              sx={{ width: { xs: '100%', md: 220 } }}
            />
            <TextField
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              sx={{ width: { xs: '100%', md: 170 } }}
            >
              <MenuItem value="ALL">Semua Status</MenuItem>
              <MenuItem value="PRESENT">Hadir</MenuItem>
              <MenuItem value="ABSENT">Tidak Hadir</MenuItem>
              <MenuItem value="LEAVE">Cuti</MenuItem>
              <MenuItem value="SICK">Sakit</MenuItem>
            </TextField>
          </Stack>
        }
      >
        <Stack spacing={2}>
          <InfoStrip
            columns={4}
            items={[
              { label: 'Data Tampil', value: visibleRecords.length, helper: `Dari ${totalRecords} record` },
              { label: 'Status Hadir', value: presentCount },
              { label: 'Total Lembur', value: `${overtimeHours} jam` },
              { label: 'Rentang', value: `${formatDate(filters.from)} - ${formatDate(filters.to)}` },
            ]}
          />
          <FormSection
            title="Filter Server"
            description="Gunakan filter ini untuk membatasi data yang dimuat dari server berdasarkan pegawai dan tanggal."
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', md: 'center' }}
              sx={{ flexWrap: 'wrap', rowGap: 1.5 }}
            >
              <TextField
                select
                size="small"
                label="Filter Pegawai"
                value={filters.employeeId}
                onChange={(event) => setFilters((prev) => ({ ...prev, employeeId: event.target.value }))}
                sx={{ minWidth: { md: 220 } }}
                fullWidth
              >
                <MenuItem value="">Semua Pegawai</MenuItem>
                {(employeesQuery.data ?? []).map((employee) => (
                  <MenuItem key={employee.id} value={employee.id}>
                    {employee.fullName}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                type="date"
                label="Dari"
                value={filters.from}
                onChange={(event) => setFilters((prev) => ({ ...prev, from: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
              <TextField
                size="small"
                type="date"
                label="Sampai"
                value={filters.to}
                onChange={(event) => setFilters((prev) => ({ ...prev, to: event.target.value }))}
                InputLabelProps={{ shrink: true }}
                fullWidth
              />
            </Stack>
          </FormSection>
        </Stack>

        {!attendanceQuery.isLoading && visibleRecords.length === 0 ? (
          <EmptyState
            title={listSearch || statusFilter !== 'ALL' || filters.employeeId ? 'Tidak ada absensi yang cocok' : 'Belum ada riwayat absensi'}
            description={
              listSearch || statusFilter !== 'ALL' || filters.employeeId
                ? 'Ubah pencarian lokal, status, atau filter server agar riwayat absensi yang relevan kembali tampil.'
                : 'Mulai catat kehadiran dari form di atas agar riwayat absensi muncul di panel ini.'
            }
            minHeight={320}
          />
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={visibleRecords}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              loading={attendanceQuery.isLoading}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </SectionPanel>

      <ConfirmationDialog
        open={Boolean(deletingRecord)}
        onClose={() => setDeletingRecord(null)}
        onConfirm={async () => {
          if (!deletingRecord) return
          try {
            await deleteMutation.mutateAsync(deletingRecord.id)
          } catch {
            return
          } finally {
            setDeletingRecord(null)
          }
        }}
        title="Hapus rekam absensi?"
        description={`Data absensi ${deletingRecord?.employee?.fullName ?? 'pegawai'} pada ${deletingRecord ? formatDate(deletingRecord.date) : ''} akan dihapus dari riwayat.`}
        confirmLabel="Hapus Absensi"
        confirmColor="error"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </Stack>
  )
}

export default AttendancePage
