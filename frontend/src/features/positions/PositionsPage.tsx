import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import Snackbar from '@mui/material/Snackbar'
import Alert from '@mui/material/Alert'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import {
  createPosition,
  deletePosition,
  getPositions,
  updatePosition,
} from '@/api/employees'
import type { Position } from '@/api/types'
import { handleApiError } from '@/api/client'
import { dataGridBaseStyles, dataGridHeight, dataGridInitialState, dataGridPageSizeOptions } from '@/theme/dataGrid'

interface PositionFormState {
  id?: string
  title: string
  description?: string
  responsibilities?: string
}

export const PositionsPage = () => {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formState, setFormState] = useState<PositionFormState>({ title: '', description: '', responsibilities: '' })
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const positionsQuery = useQuery({ queryKey: ['positions'], queryFn: getPositions })

  const createMutation = useMutation({
    mutationFn: createPosition,
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Jabatan ditambahkan' })
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title?: string; description?: string | null } }) =>
      updatePosition(id, payload),
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Jabatan diperbarui' })
      setDialogOpen(false)
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
  })

  const deleteMutation = useMutation({
    mutationFn: deletePosition,
    onSuccess: () => {
      setFeedback({ type: 'success', message: 'Jabatan dihapus' })
      queryClient.invalidateQueries({ queryKey: ['positions'] })
    },
    onError: (error: unknown) => setFeedback({ type: 'error', message: handleApiError(error) }),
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
      setFeedback({ type: 'error', message: 'Nama jabatan wajib diisi' })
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
            Jabatan & Struktur
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Atur jabatan pegawai untuk memudahkan penempatan posisi.
          </Typography>
        </Stack>
        <Button variant="contained" onClick={openCreateDialog} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          Tambah Jabatan
        </Button>
      </Stack>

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
            rows={positionsQuery.data ?? []}
            columns={columns}
            getRowId={(row) => row.id}
            disableRowSelectionOnClick
            initialState={dataGridInitialState}
            pageSizeOptions={dataGridPageSizeOptions}
            loading={positionsQuery.isLoading}
            sx={dataGridBaseStyles}
          />
        </Box>
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{formState.id ? 'Edit Jabatan' : 'Tambah Jabatan'}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Nama Jabatan"
              value={formState.title}
              onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
              required
              fullWidth
            />
            <TextField
              label="Deskripsi"
              value={formState.description ?? ''}
              onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))}
              fullWidth
              multiline
              minRows={3}
            />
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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Batal</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={createMutation.isPending || updateMutation.isPending}>
            Simpan
          </Button>
        </DialogActions>
      </Dialog>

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

export default PositionsPage
