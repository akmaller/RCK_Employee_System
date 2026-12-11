import { useMemo } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Chip from '@mui/material/Chip'
import Alert from '@mui/material/Alert'
import dayjs from 'dayjs'
import { useQuery } from '@tanstack/react-query'
import { getEmployees } from '@/api/employees'
import { getContracts } from '@/api/contracts'
import { getSalarySlips } from '@/api/salarySlips'
import { getAttendance } from '@/api/attendance'
import { handleApiError } from '@/api/client'
import { formatDate } from '@/utils/format'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import EmptyState from '@/components/ui/EmptyState'

export const DashboardPage = () => {
  const employeesQuery = useQuery({ queryKey: ['employees'], queryFn: getEmployees })
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: getContracts })
  const slipsQuery = useQuery({ queryKey: ['salary-slips'], queryFn: () => getSalarySlips({ month: dayjs().format('YYYY-MM') }) })
  const attendanceQuery = useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: () =>
      getAttendance({
        from: dayjs().startOf('day').toISOString(),
        to: dayjs().endOf('day').toISOString(),
      }),
  })
  const dashboardError = [employeesQuery.error, contractsQuery.error, slipsQuery.error, attendanceQuery.error].find(Boolean)

  const upcomingBirthdays = useMemo(() => {
    if (!employeesQuery.data) return []
    return employeesQuery.data
      .filter((employee) => dayjs(employee.birthDate).month() === dayjs().month())
      .sort((a, b) => dayjs(a.birthDate).date() - dayjs(b.birthDate).date())
      .slice(0, 5)
  }, [employeesQuery.data])

  return (
    <Stack spacing={3}>
      <PageHero
        eyebrow="Ringkasan Operasional"
        title="Dashboard Admin"
        description={`Pantau pergerakan utama operasional pegawai untuk periode ${dayjs().format('MMMM YYYY')} dari satu tampilan yang lebih bersih dan cepat dipindai.`}
        stats={[
          { label: 'Total Pegawai', value: employeesQuery.data?.length ?? '...' },
          { label: 'Kontrak Aktif', value: contractsQuery.data?.length ?? '...' },
          { label: 'Slip Bulan Ini', value: slipsQuery.data?.length ?? '...' },
          { label: 'Absensi Hari Ini', value: attendanceQuery.data?.length ?? '...' },
        ]}
        actions={<Chip label={dayjs().format('DD MMM YYYY')} color="primary" />}
      />

      {dashboardError && <Alert severity="error">{handleApiError(dashboardError)}</Alert>}

      <Box display="grid" gap={2} gridTemplateColumns={{ xs: '1fr', lg: '1.1fr 0.9fr' }}>
        <SectionPanel
          title="Ulang Tahun Bulan Ini"
          description="Pegawai dengan tanggal lahir yang jatuh pada bulan berjalan."
        >
          {upcomingBirthdays.length === 0 ? (
            <EmptyState
              title="Belum ada ulang tahun bulan ini"
              description="Saat data tanggal lahir berikutnya tersedia pada bulan berjalan, daftar akan muncul di panel ini."
              minHeight={220}
            />
          ) : (
            <Stack spacing={1.25}>
              {upcomingBirthdays.map((employee) => (
                <Box
                  key={employee.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    px: 1.5,
                    py: 1.15,
                    bgcolor: 'rgba(18, 183, 166, 0.04)',
                  }}
                >
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {employee.fullName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {employee.position?.title ?? 'Jabatan belum ditentukan'}
                    </Typography>
                  </Box>
                  <Chip label={formatDate(employee.birthDate, 'DD MMM')} size="small" variant="outlined" />
                </Box>
              ))}
            </Stack>
          )}
        </SectionPanel>

        <SectionPanel
          title="Catatan Operasional"
          description="Pengingat utama untuk menjaga data administrasi tetap lengkap dan sinkron."
        >
          <Stack spacing={1.25}>
            {[
              'Lengkapi kontrak pegawai baru sebelum akhir periode berjalan.',
              'Periksa slip gaji bulanan setelah kontrak atau potongan diperbarui.',
              'Gunakan menu absensi untuk mencatat lembur yang memengaruhi perhitungan gaji.',
            ].map((note, index) => (
              <Box
                key={note}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '28px minmax(0, 1fr)',
                  gap: 1.25,
                  alignItems: 'start',
                  px: 1.25,
                  py: 1.15,
                  bgcolor: 'rgba(18, 183, 166, 0.04)',
                }}
              >
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'rgba(255, 255, 255, 0.82)',
                    color: 'primary.main',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                  }}
                >
                  {index + 1}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {note}
                </Typography>
              </Box>
            ))}
          </Stack>
        </SectionPanel>
      </Box>
    </Stack>
  )
}

export default DashboardPage
