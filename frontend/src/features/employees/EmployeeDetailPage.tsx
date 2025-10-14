import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import Chip from '@mui/material/Chip'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import type { ReactNode } from 'react'
import { getEmployeeById } from '@/api/employees'
import { handleApiError, resolveFileUrl } from '@/api/client'
import { formatCurrency, formatDate } from '@/utils/format'

const InfoGrid = ({ items }: { items: Array<{ label: string; value: ReactNode }> }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
      gap: 2,
    }}
  >
    {items.map((item) => (
      <Box key={item.label}>
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            {item.label}
          </Typography>
          <Typography variant="body1" color="text.primary" sx={{ wordBreak: 'break-word' }}>
            {item.value ?? '-'}
          </Typography>
        </Stack>
      </Box>
    ))}
  </Box>
)

const SectionCard = ({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) => (
  <Paper
    sx={{
      p: { xs: 2, md: 3 },
      borderRadius: 3,
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
    }}
  >
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
      <Typography variant="h6" fontWeight={700} color="text.primary">
        {title}
      </Typography>
      {action}
    </Stack>
    <Divider />
    {children}
  </Paper>
)

export const EmployeeDetailPage = () => {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()

  const employeeQuery = useQuery({
    queryKey: ['employee', id],
    queryFn: () => getEmployeeById(id ?? ''),
    enabled: Boolean(id),
  })

  const employee = employeeQuery.data
  const childrenChips = useMemo(() => {
    if (!employee?.children?.length) return null
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap" rowGap={1}>
        {employee.children.map((child, index) => (
          <Chip
            key={`${child.name}-${index.toString()}`}
            label={`${child.name}${child.birthDate ? ` (${formatDate(child.birthDate)})` : ''}`}
            color="primary"
            variant="outlined"
          />
        ))}
      </Stack>
    )
  }, [employee?.children])

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        spacing={2}
      >
        <Stack spacing={0.5}>
          <Typography variant="h5" fontWeight={700}>
            Detail Pegawai
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tinjau profil lengkap pegawai beserta riwayat kontrak, slip gaji, dan absensi terbaru.
          </Typography>
        </Stack>
        <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)}>
          Kembali
        </Button>
      </Stack>

      {employeeQuery.isLoading ? (
        <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 280 }}>
          <CircularProgress />
        </Stack>
      ) : employeeQuery.isError ? (
        <Alert severity="error">
          {handleApiError(employeeQuery.error) || 'Gagal memuat data pegawai.'}
        </Alert>
      ) : !employee ? (
        <Alert severity="warning">Data pegawai tidak ditemukan.</Alert>
      ) : (
        <Stack spacing={3}>
          <SectionCard title="Foto Pegawai">
            {resolveFileUrl(employee.photoUrl) ? (
              <Box
                component="img"
                src={resolveFileUrl(employee.photoUrl) ?? undefined}
                alt={`Foto ${employee.fullName}`}
                sx={{
                  width: { xs: '100%', sm: 240 },
                  maxWidth: '100%',
                  borderRadius: 3,
                  objectFit: 'cover',
                  boxShadow: (theme) => theme.shadows[3],
                }}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                Belum ada foto pegawai yang tersimpan.
              </Typography>
            )}
          </SectionCard>

          <SectionCard title="Informasi Pribadi">
            <InfoGrid
              items={[
                { label: 'Nama Lengkap', value: employee.fullName },
                {
                  label: 'Tempat & Tanggal Lahir',
                  value: `${employee.birthPlace}, ${formatDate(employee.birthDate)}`,
                },
                { label: 'Nomor HP', value: employee.phoneNumber },
                { label: 'Email', value: employee.email || '-' },
                { label: 'Alamat', value: employee.address || '-' },
                { label: 'Kode Pos', value: employee.postalCode },
              ]}
            />
          </SectionCard>

          <SectionCard title="Informasi Pekerjaan">
            <InfoGrid
              items={[
                { label: 'Mulai Bekerja', value: formatDate(employee.startDate) },
                {
                  label: 'Jabatan Saat Ini',
                  value: employee.position?.title ?? 'Belum ditentukan',
                },
                {
                  label: 'Kontrak Aktif',
                  value: employee.activeContract
                    ? `${employee.activeContract.positionTitle ?? '-'} (${formatDate(
                        employee.activeContract.startDate,
                      )} - ${formatDate(employee.activeContract.endDate)})`
                    : 'Belum ada',
                },
                {
                  label: 'Status Pernikahan',
                  value: employee.maritalStatus === 'MARRIED' ? 'Menikah' : 'Lajang',
                },
                {
                  label: 'Nama Pasangan',
                  value: employee.maritalStatus === 'MARRIED' ? employee.spouseName ?? '-' : '-',
                },
                {
                  label: 'Nama Ibu Kandung',
                  value: employee.motherMaidenName,
                },
              ]}
            />
          </SectionCard>

          <SectionCard title="Data Keluarga">
            {childrenChips ?? (
              <Typography variant="body2" color="text.secondary">
                Belum ada data anak.
              </Typography>
            )}
          </SectionCard>

          <SectionCard title="Riwayat Kontrak">
            {employee.contracts.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Belum ada riwayat kontrak kerja.
              </Typography>
            ) : (
              <Stack spacing={2}>
                {employee.contracts.map((contract) => (
                  <Paper
                    key={contract.id}
                    variant="outlined"
                    sx={{ p: 2, borderRadius: 2, borderStyle: 'dashed' }}
                  >
                    <Stack spacing={1.5}>
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="flex-start">
                        <Typography variant="subtitle1" fontWeight={600}>
                          {contract.contractCode}
                        </Typography>
                        <Chip label={contract.currency} size="small" />
                      </Stack>
                      <InfoGrid
                        items={[
                          { label: 'Jabatan', value: contract.position?.title ?? '-' },
                          {
                            label: 'Periode',
                            value: `${formatDate(contract.startDate)} - ${formatDate(contract.endDate)}`,
                          },
                          {
                            label: 'Gaji/Upah',
                            value: formatCurrency(contract.salary, contract.currency),
                          },
                          { label: 'Catatan', value: contract.notes || '-' },
                        ]}
                      />
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )}
          </SectionCard>

          <SectionCard title="Slip Gaji Terbaru">
            {employee.salarySlips && employee.salarySlips.length > 0 ? (
              <List disablePadding>
                {employee.salarySlips.slice(0, 5).map((slip) => (
                  <ListItem key={slip.id} disablePadding sx={{ mb: 1.5, '&:last-of-type': { mb: 0 } }}>
                    <ListItemText
                      primary={
                        <Typography variant="body1" fontWeight={600}>
                          {formatDate(slip.periodStart)} - {formatDate(slip.periodEnd)}
                        </Typography>
                      }
                      secondary={`Gaji Bersih: ${formatCurrency(slip.netSalary)}`}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Belum ada slip gaji yang tercatat.
              </Typography>
            )}
          </SectionCard>

          <SectionCard title="Riwayat Absensi Terbaru">
            {employee.attendanceRecords && employee.attendanceRecords.length > 0 ? (
              <List disablePadding>
                {employee.attendanceRecords.slice(0, 5).map((record) => (
                  <ListItem
                    key={record.id}
                    disablePadding
                    sx={{ mb: 1.5, '&:last-of-type': { mb: 0 } }}
                  >
                    <ListItemText
                      primary={
                        <Typography variant="body1" fontWeight={600}>
                          {formatDate(record.date)}
                        </Typography>
                      }
                      secondary={`Status: ${record.status}`}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Belum ada rekam absensi.
              </Typography>
            )}
          </SectionCard>
        </Stack>
      )}
    </Stack>
  )
}

export default EmployeeDetailPage
