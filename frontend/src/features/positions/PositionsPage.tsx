import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import CircularProgress from '@mui/material/CircularProgress'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import FormSection from '@/components/ui/FormSection'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmationDialog from '@/components/ui/ConfirmationDialog'
import {
  createPosition,
  deletePosition,
  getPositions,
  updatePosition,
} from '@/api/employees'
import type { Position } from '@/api/types'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'
import { useNotifier } from '@/hooks/useNotifier'

interface PositionFormState {
  id?: string
  title: string
  description?: string
  responsibilities?: string
}

const dialogFieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
}

export const PositionsPage = () => {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deletingPosition, setDeletingPosition] = useState<Position | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [occupancyFilter, setOccupancyFilter] = useState<'ALL' | 'FILLED' | 'EMPTY'>('ALL')
  const [formState, setFormState] = useState<PositionFormState>({ title: '', description: '', responsibilities: '' })
  const notifier = useNotifier()

  const positionsQuery = useQuery({ queryKey: ['positions'], queryFn: getPositions })
  const totalPositions = positionsQuery.data?.length ?? 0
  const assignedEmployees = (positionsQuery.data ?? []).reduce(
    (total, position) => total + (position._count?.employees ?? 0),
    0,
  )
  const emptyPositions = (positionsQuery.data ?? []).filter(
    (position) => (position._count?.employees ?? 0) === 0,
  ).length
  const filteredPositions = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()

    return (positionsQuery.data ?? []).filter((position) => {
      const employeeCount = position._count?.employees ?? 0
      if (occupancyFilter === 'FILLED' && employeeCount === 0) return false
      if (occupancyFilter === 'EMPTY' && employeeCount > 0) return false
      if (!keyword) return true

      const haystack = [
        position.title,
        position.description ?? '',
        position.responsibilities ?? '',
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(keyword)
    })
  }, [occupancyFilter, positionsQuery.data, searchTerm])

  const createMutation = useMutation({
    mutationFn: createPosition,
    onSuccess: () => {
      notifier.success('Jabatan ditambahkan')
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title?: string; description?: string | null } }) =>
      updatePosition(id, payload),
    onSuccess: () => {
      notifier.success('Jabatan diperbarui')
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: deletePosition,
    onSuccess: () => {
      notifier.success('Jabatan dihapus')
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => notifier.error(handleApiError(error)),
  })

  const openCreateDialog = () => {
    setFormState({ title: '', description: '', responsibilities: '' })
    setDialogOpen(true)
  }

  const openEditDialog = (position: Position) => {
    setFormState({
      id: position.id,
      title: position.title,
      description: position.description ?? '',
      responsibilities: position.responsibilities ?? '',
    })
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    if (!formState.title) {
      notifier.error('Nama jabatan wajib diisi')
      return
    }

    const payload = {
      title: formState.title.trim(),
      description: formState.description?.trim() ? formState.description.trim() : undefined,
      responsibilities: formState.responsibilities?.trim()
        ? formState.responsibilities.trim()
        : undefined,
    }

    if (formState.id) {
      await updateMutation.mutateAsync({ id: formState.id, payload })
    } else {
      await createMutation.mutateAsync(payload)
    }
  }

  const columns: GridColDef<Position>[] = [
    { field: 'title', headerName: 'Nama Jabatan', flex: 1, minWidth: 200 },
    {
      field: 'description',
      headerName: 'Deskripsi',
      flex: 1,
      minWidth: 240,
      valueGetter: (_, row) => row.description ?? '-',
    },
    {
      field: 'responsibilities',
      headerName: 'Tugas & Tanggung Jawab',
      flex: 1.2,
      minWidth: 280,
      valueGetter: (_, row) => row.responsibilities ?? '-',
    },
    {
      field: 'employees',
      headerName: 'Jumlah Pegawai',
      minWidth: 150,
      valueGetter: (_, row) => row._count?.employees ?? 0,
    },
    {
      field: 'actions',
      headerName: 'Aksi',
      width: 160,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={1}>
          <Tooltip title="Edit">
            <IconButton color="secondary" onClick={() => openEditDialog(row)}>
              <EditIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Hapus">
            <IconButton color="error" onClick={() => setDeletingPosition(row)}>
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
        eyebrow="Master Data"
        title="Jabatan & Struktur"
        description="Atur daftar jabatan dan ringkasan tanggung jawab dengan susunan yang lebih ringkas untuk memudahkan penempatan posisi pegawai."
        stats={[
          { label: 'Total Jabatan', value: totalPositions },
          { label: 'Pegawai Terpetakan', value: assignedEmployees },
          { label: 'Belum Terisi', value: emptyPositions },
        ]}
        actions={
          <Button variant="contained" onClick={openCreateDialog} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Tambah Jabatan
          </Button>
        }
      />

      <SectionPanel
        title="Daftar Jabatan"
        description={`Perbarui nama jabatan, deskripsi, dan tanggung jawab tanpa membuat tampilan tabel terlalu padat. Menampilkan ${filteredPositions.length} dari ${totalPositions} jabatan.`}
        action={
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ width: { xs: '100%', md: 'auto' } }}>
            <TextField
              size="small"
              label="Cari Jabatan"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Nama, deskripsi, tanggung jawab"
              sx={{ width: { xs: '100%', md: 260 } }}
            />
            <TextField
              select
              size="small"
              label="Keterisian"
              value={occupancyFilter}
              onChange={(event) => setOccupancyFilter(event.target.value as typeof occupancyFilter)}
              sx={{ width: { xs: '100%', md: 160 } }}
            >
              <MenuItem value="ALL">Semua</MenuItem>
              <MenuItem value="FILLED">Terisi</MenuItem>
              <MenuItem value="EMPTY">Kosong</MenuItem>
            </TextField>
          </Stack>
        }
      >
        {!positionsQuery.isLoading && filteredPositions.length === 0 ? (
          <EmptyState
            title={searchTerm || occupancyFilter !== 'ALL' ? 'Tidak ada jabatan yang cocok' : 'Belum ada data jabatan'}
            description={
              searchTerm || occupancyFilter !== 'ALL'
                ? 'Ubah kata kunci atau filter keterisian untuk memunculkan jabatan yang sesuai.'
                : 'Tambahkan jabatan baru agar struktur organisasi dan penempatan pegawai bisa dikelola dari sini.'
            }
            minHeight={320}
          />
        ) : (
          <Box sx={{ width: '100%', height: dataGridHeight }}>
            <DataGrid
              rows={filteredPositions}
              columns={columns}
              getRowId={(row) => row.id}
              disableRowSelectionOnClick
              initialState={dataGridInitialState}
              pageSizeOptions={dataGridPageSizeOptions}
              loading={positionsQuery.isLoading}
              sx={dataGridBaseStyles}
            />
          </Box>
        )}
      </SectionPanel>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            backgroundImage:
              'linear-gradient(180deg, rgba(18, 183, 166, 0.06) 0%, rgba(255, 255, 255, 0) 22%)',
          },
        }}
      >
        <DialogTitle sx={{ px: { xs: 2, md: 3 }, pt: { xs: 2, md: 2.5 }, pb: 1.5 }}>
          <Stack spacing={0.75}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}
            >
              Struktur Organisasi
            </Typography>
            <Typography variant="h6">{formState.id ? 'Edit Jabatan' : 'Tambah Jabatan'}</Typography>
            <Typography variant="body2" color="text.secondary">
              Rapikan nama jabatan, deskripsi, dan tanggung jawab dalam form yang lebih bersih.
            </Typography>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2, md: 3 }, pb: 2.5 }}>
          <Stack spacing={2} mt={0.5}>
            <FormSection
              title="Identitas Jabatan"
              description="Nama dan deskripsi singkat untuk kebutuhan list, filter, dan referensi admin."
            >
              <Box sx={dialogFieldGridSx}>
                <TextField
                  label="Nama Jabatan"
                  value={formState.title}
                  onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
                  required
                  fullWidth
                />
                <Box sx={{ display: { xs: 'none', md: 'block' } }} />
                <Box sx={{ gridColumn: { xs: '1', md: '1 / -1' } }}>
                  <TextField
                    label="Deskripsi"
                    value={formState.description ?? ''}
                    onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))}
                    fullWidth
                    multiline
                    minRows={3}
                  />
                </Box>
              </Box>
            </FormSection>

            <FormSection
              title="Tugas dan Tanggung Jawab"
              description="Cantumkan ringkasan tugas utama agar jabatan mudah dipahami tim dan admin."
            >
              <TextField
                label="Tugas & Tanggung Jawab"
                value={formState.responsibilities ?? ''}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, responsibilities: event.target.value }))}
                fullWidth
                multiline
                minRows={4}
                helperText="Cantumkan ringkasan tugas utama untuk jabatan ini"
              />
            </FormSection>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, md: 3 }, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} color="inherit">
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={createMutation.isPending || updateMutation.isPending}
            startIcon={
              createMutation.isPending || updateMutation.isPending ? <CircularProgress size={18} /> : undefined
            }
          >
            Simpan
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deletingPosition)}
        onClose={() => setDeletingPosition(null)}
        onConfirm={async () => {
          if (!deletingPosition) return
          try {
            await deleteMutation.mutateAsync(deletingPosition.id)
          } catch {
            return
          } finally {
            setDeletingPosition(null)
          }
        }}
        title="Hapus jabatan?"
        description={`Jabatan ${deletingPosition?.title ?? ''} akan dihapus dari struktur organisasi. Pastikan tidak ada dependensi data yang masih diperlukan.`}
        confirmLabel="Hapus Jabatan"
        confirmColor="error"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </Stack>
  )
}

export default PositionsPage
