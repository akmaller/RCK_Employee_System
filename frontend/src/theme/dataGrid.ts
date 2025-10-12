import type { SxProps, Theme } from '@mui/material/styles'

export const dataGridBaseStyles: SxProps<Theme> = {
  border: 'none',
  '.MuiDataGrid-columnHeaders': {
    bgcolor: 'rgba(37, 99, 235, 0.05)',
    borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
    fontWeight: 600,
  },
  '.MuiDataGrid-row': {
    borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
  },
  '.MuiDataGrid-row.Mui-hovered': {
    bgcolor: 'rgba(37, 99, 235, 0.04)',
  },
  '.MuiDataGrid-footerContainer': {
    borderTop: '1px solid rgba(148, 163, 184, 0.16)',
    bgcolor: 'transparent',
  },
  '.MuiDataGrid-cell': {
    alignItems: 'center',
  },
  '.MuiDataGrid-virtualScroller': {
    bgcolor: 'transparent',
  },
}

export const dataGridHeight: Record<string, number> = { xs: 420, sm: 480, md: 520 }

export const dataGridPageSizeOptions = [5, 10, 20]

export const dataGridInitialState = {
  pagination: {
    paginationModel: {
      page: 0,
      pageSize: 10,
    },
  },
} as const
