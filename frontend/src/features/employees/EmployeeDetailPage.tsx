import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Alert from '@mui/material/Alert'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import type { ReactNode } from 'react'
import { getEmployeeById } from '@/api/employees'
import { handleApiError, resolveFileUrl } from '@/api/client'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import EmptyState from '@/components/ui/EmptyState'
import LoadingState from '@/components/ui/LoadingState'

const InfoGrid = ({ items }: { items: Array<{ label: string; value: ReactNode }> }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
      gap: 1.25,
    }}
  >
    {items.map((item) => (
      <Box
        key={item.label}
        sx={{ px: 1.25, py: 1.1, bgcolor: 'rgba(255, 255, 255, 0.82)', minWidth: 0 }}
      >
        <Stack spacing={0.5}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {item.label}
          </Typography>
          <Typography
            variant="body1"
            color="text.primary"
            sx={{ wordBreak: 'break-word', overflowWrap: 'anywhere', lineHeight: 1.5 }}
          >
            {item.value ?? '-'}
          </Typography>
        </Stack>
      </Box>
    ))}
  </Box>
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
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap rowGap={1}>
        {employee.children.map((child, index) => (
          <Chip
            key={`${child.name}-${index.toString()}`}
            label={`${child.name}${child.birthDate ? ` (${formatDate(child.birthDate)})` : ''}`}
            color="primary"
            variant="outlined"
            sx={{
              maxWidth: '100%',
              '& .MuiChip-label': {
                display: 'block',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            }}
          />
        ))}
      </Stack>
    )
  }, [employee?.children])

  return (
    <Stack spacing={3}>
      {employeeQuery.isLoading ? (
        <LoadingState
          title="Memuat profil pegawai"
          description="Data utama, riwayat kontrak, slip gaji, dan absensi sedang disiapkan."
          minHeight={320}
        />
      ) : employeeQuery.isError ? (
        <Alert severity="error">
          {handleApiError(employeeQuery.error) || 'Gagal memuat data pegawai.'}
        </Alert>
      ) : !employee ? (
        <EmptyState
          title="Data pegawai tidak ditemukan"
          description="Profil yang diminta mungkin sudah dihapus atau tautan yang dibuka tidak lagi valid."
          action={
            <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)}>
              Kembali
            </Button>
          }
          minHeight={320}
        />
      ) : (
        <Stack spacing={3}>
          <PageHero
            eyebrow="Profil Pegawai"
            title={employee.fullName}
            description={`${employee.position?.title ?? 'Jabatan belum ditentukan'} • ${employee.phoneNumber} • ${employee.email || 'Email belum tersedia'}`}
            stats={[
              { label: 'Kontrak', value: employee.contracts.length },
              { label: 'Slip Gaji', value: employee.salarySlips?.length ?? 0 },
              { label: 'Absensi', value: employee.attendanceRecords?.length ?? 0 },
              {
                label: 'Mulai Kerja',
                value: formatDate(employee.startDate, 'DD MMM YYYY'),
              },
            ]}
            actions={
              <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)}>
                Kembali
              </Button>
            }
          />

          <SectionPanel title="Informasi Utama" description="Ringkasan visual dan informasi paling penting untuk profil pegawai.">
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', lg: '260px minmax(0, 1fr)' },
                alignItems: 'start',
              }}
            >
              <Box
                sx={{
                  minHeight: 260,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: 'rgba(18, 183, 166, 0.04)',
                  color: 'primary.main',
                  fontWeight: 700,
                  fontSize: '3rem',
                }}
              >
                {resolveFileUrl(employee.photoUrl) ? (
                  <Box
                    component="img"
                    src={resolveFileUrl(employee.photoUrl) ?? undefined}
                    alt={`Foto ${employee.fullName}`}
                    sx={{
                      width: '100%',
                      maxWidth: 260,
                      height: '100%',
                      minHeight: 260,
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  employee.fullName[0]?.toUpperCase() ?? 'P'
                )}
              </Box>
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
            </Box>
          </SectionPanel>

          <SectionPanel title="Informasi Pekerjaan">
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
          </SectionPanel>

          <SectionPanel title="Data Keluarga">
            {childrenChips ?? (
              <EmptyState
                title="Belum ada data anak"
                description="Tambahkan data anak dari form pegawai bila informasi keluarga perlu dilengkapi."
                minHeight={180}
              />
            )}
          </SectionPanel>

          <SectionPanel title="Riwayat Kontrak" description="Ringkasan kontrak ditata ulang agar lebih mudah dibaca tanpa lapisan card berlebihan.">
            {employee.contracts.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat kontrak"
                description="Kontrak kerja yang tercatat untuk pegawai ini akan muncul di panel ini."
                minHeight={200}
              />
            ) : (
              <Stack spacing={2}>
                {employee.contracts.map((contract) => (
                  <Box
                    key={contract.id}
                    sx={{ p: 1.75, bgcolor: 'rgba(18, 183, 166, 0.04)', minWidth: 0 }}
                  >
                    <Stack spacing={1.5}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        alignItems="flex-start"
                        sx={{ minWidth: 0 }}
                      >
                        <Typography
                          variant="subtitle1"
                          fontWeight={600}
                          sx={{ minWidth: 0, wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                        >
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
                  </Box>
                ))}
              </Stack>
            )}
          </SectionPanel>

          <SectionPanel title="Slip Gaji Terbaru">
            {employee.salarySlips && employee.salarySlips.length > 0 ? (
              <List disablePadding>
                {employee.salarySlips.slice(0, 5).map((slip) => (
                  <ListItem key={slip.id} disablePadding sx={{ mb: 1.5, '&:last-of-type': { mb: 0 } }}>
                    <ListItemText
                      primary={
                        <Typography
                          variant="body1"
                          fontWeight={600}
                          sx={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                        >
                          {formatDate(slip.periodStart)} - {formatDate(slip.periodEnd)}
                        </Typography>
                      }
                      secondary={`Gaji Bersih: ${formatCurrency(slip.netSalary)}`}
                      secondaryTypographyProps={{
                        sx: { wordBreak: 'break-word', overflowWrap: 'anywhere', lineHeight: 1.5 },
                      }}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <EmptyState
                title="Belum ada slip gaji"
                description="Slip gaji yang telah dibuat untuk pegawai ini akan ditampilkan di bagian ini."
                minHeight={180}
              />
            )}
          </SectionPanel>

          <SectionPanel title="Riwayat Absensi Terbaru">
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
                        <Typography
                          variant="body1"
                          fontWeight={600}
                          sx={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                        >
                          {formatDate(record.date)}
                        </Typography>
                      }
                      secondary={`Status: ${record.status}`}
                      secondaryTypographyProps={{
                        sx: { wordBreak: 'break-word', overflowWrap: 'anywhere', lineHeight: 1.5 },
                      }}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <EmptyState
                title="Belum ada rekam absensi"
                description="Saat absensi mulai dicatat, riwayat kehadiran terbaru pegawai akan muncul di sini."
                minHeight={180}
              />
            )}
          </SectionPanel>
        </Stack>
      )}
    </Stack>
  )
}

export default EmployeeDetailPage
