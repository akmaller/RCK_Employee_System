import { useMemo } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Divider from '@mui/material/Divider'
import Chip from '@mui/material/Chip'
import dayjs from 'dayjs'
import { useQuery } from '@tanstack/react-query'
import { getEmployees } from '@/api/employees'
import { getContracts } from '@/api/contracts'
import { getSalarySlips } from '@/api/salarySlips'
import { getAttendance } from '@/api/attendance'
import { formatDate } from '@/utils/format'

const StatCard = ({ title, value, subtitle }: { title: string; value: string | number; subtitle?: string }) => (
  <Paper data-testid="stat-card" sx={{ p: 3, borderRadius: 3 }}>
    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
      {title}
    </Typography>
    <Typography variant="h4" fontWeight={700}>
      {value}
    </Typography>
    {subtitle && (
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
    )}
  </Paper>
)

export const DashboardPage = () => {
  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })
  const slipsQuery = useQuery({ queryKey: ['salary-slips'], queryFn: () => getSalarySlips({ month: dayjs().format('YYYY-MM') }) })
  const attendanceQuery = useQuery({ queryKey: ['attendance', 'today'], queryFn: () => getAttendance({ from: dayjs().startOf('day').toISOString(), to: dayjs().endOf('day').toISOString() }) })

  const upcomingBirthdays = useMemo(() => {
    if (!employeesQuery.data) return []
    return employeesQuery.data
      .filter((employee) => dayjs(employee.birthDate).month() === dayjs().month())
      .sort((a, b) => dayjs(a.birthDate).date() - dayjs(b.birthDate).date())
      .slice(0, 5)
  }, [employeesQuery.data])

  return (
    <Stack spacing={4}>
      <Typography variant="h5" fontWeight={700}>
        Ringkasan Aktivitas
      </Typography>

      <Box
        display="grid"
        gap={3}
        gridTemplateColumns={{ xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' }}
      >
        <StatCard title="Total Pegawai" value={employeesQuery.data?.length ?? '...'} subtitle="Pegawai aktif terdaftar" />
        <StatCard title="Kontrak Aktif" value={contractsQuery.data?.length ?? '...'} subtitle="Kontrak kerja tercatat" />
        <StatCard title="Slip Gaji Bulan Ini" value={slipsQuery.data?.length ?? '...'} />
        <StatCard
          title="Absensi Hari Ini"
          value={attendanceQuery.data?.length ?? '...'}
          subtitle="Termasuk lembur"
        />
      </Box>

      <Box display="grid" gap={3} gridTemplateColumns={{ xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }}>
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Ulang Tahun Bulan Ini
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Stack spacing={2}>
            {upcomingBirthdays.length === 0 && <Typography color="text.secondary">Belum ada jadwal ulang tahun bulan ini.</Typography>}
            {upcomingBirthdays.map((employee) => (
              <Stack key={employee.id} direction="row" alignItems="center" justifyContent="space-between">
                <Typography fontWeight={600}>{employee.fullName}</Typography>
                <Chip label={formatDate(employee.birthDate, 'DD MMM')} color="primary" variant="outlined" />
              </Stack>
            ))}
          </Stack>
        </Paper>
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Catatan Penting
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Stack spacing={2}>
            <Typography color="text.secondary">
              Pastikan data pegawai baru sudah dilengkapi dokumen kontrak dan slip gaji sebelum akhir bulan.
            </Typography>
            <Typography color="text.secondary">
              Gunakan menu "Absensi & Lembur" untuk mencatat kegiatan khusus yang mungkin mempengaruhi slip gaji.
            </Typography>
          </Stack>
        </Paper>
      </Box>
    </Stack>
  )
}

export default DashboardPage
