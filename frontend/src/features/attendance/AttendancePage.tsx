import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import dayjs from 'dayjs'
import { getEmployees } from '@/api/employees'
import { createAttendance, deleteAttendance, getAttendance } from '@/api/attendance'
import type { AttendancePayload } from '@/api/attendance'
import type { AttendanceRecord } from '@/api/types'
import { formatDate } from '@/utils/format'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'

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
  const [filters, setFilters] = useState({
    employeeId: '',
    from: dayjs().startOf('month').format('YYYY-MM-DD'),
    to: dayjs().endOf('month').format('YYYY-MM-DD'),
  })
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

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

  const createMutation = useMutation({
    mutationFn: (payload: AttendancePayload) =>
      createAttendance({
        ...payload,
        date: new Date(payload.date).toISOString(),
        checkIn: toIsoDateTime(payload.date, payload.checkIn ?? undefined),
        checkOut: toIsoDateTime(payload.date, payload.checkOut ?? undefined),
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Absensi berhasil disimpan' })
      setFormState({ ...defaultPayload })
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAttendance,
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Data absensi dihapus' })
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const handleSubmit = async () => {
    if (!formState.employeeId) {
      setFeedback({ type: 'error', message: 'Pegawai wajib dipilih' })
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
          <IconButton color="error" onClick={() => deleteMutation.mutate(row.id)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      ),
    },
  ]

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h5" fontWeight={700} gutterBottom>
          Absensi & Lembur
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Catat kehadiran dan lembur pegawai secara manual.
        </Typography>
      </Stack>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          Input Absensi
        </Typography>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          sx={{ flexWrap: 'wrap', rowGap: 2 }}
        >
          <TextField
            select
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
            type="date"
            label="Tanggal"
            value={formState.date}
            onChange={(event) => setFormState((prev) => ({ ...prev, date: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            type="time"
            label="Jam Masuk"
            value={formState.checkIn ?? ''}
            onChange={(event) => setFormState((prev) => ({ ...prev, checkIn: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            type="time"
            label="Jam Pulang"
            value={formState.checkOut ?? ''}
            onChange={(event) => setFormState((prev) => ({ ...prev, checkOut: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
        </Stack>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          mt={2}
          sx={{ flexWrap: 'wrap', rowGap: 2 }}
        >
          <TextField
            select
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
            label="Lembur (jam)"
            type="number"
            value={formState.overtimeHours ?? 0}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, overtimeHours: Number(event.target.value ?? 0) }))
            }
            fullWidth
          />
          <TextField
            label="Catatan"
            value={formState.remarks ?? ''}
            onChange={(event) => setFormState((prev) => ({ ...prev, remarks: event.target.value }))}
            fullWidth
          />
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={createMutation.isPending}
            sx={{ width: { xs: '100%', md: 'auto' } }}
          >
            Simpan
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', md: 'center' }}
          mb={2}
          sx={{ flexWrap: 'wrap', rowGap: 2 }}
        >
          <TextField
            select
            label="Filter Pegawai"
            value={filters.employeeId}
            onChange={(event) => setFilters((prev) => ({ ...prev, employeeId: event.target.value }))}
            sx={{ minWidth: { md: 200 } }}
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
            type="date"
            label="Dari"
            value={filters.from}
            onChange={(event) => setFilters((prev) => ({ ...prev, from: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            type="date"
            label="Sampai"
            value={filters.to}
            onChange={(event) => setFilters((prev) => ({ ...prev, to: event.target.value }))}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
        </Stack>

        <Box sx={{ width: '100%', height: dataGridHeight }}>
          <DataGrid
            rows={attendanceQuery.data ?? []}
            columns={columns}
            getRowId={(row) => row.id}
            disableRowSelectionOnClick
            initialState={dataGridInitialState}
            pageSizeOptions={dataGridPageSizeOptions}
            loading={attendanceQuery.isLoading}
            sx={dataGridBaseStyles}
          />
        </Box>
      </Paper>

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

export default AttendancePage
