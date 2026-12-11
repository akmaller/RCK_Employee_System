import type { SxProps, Theme } from '@mui/material/styles'

export const dataGridBaseStyles: SxProps<Theme> = {
  border: 'none',
  bgcolor: 'transparent',
  minWidth: 0,
  '.MuiDataGrid-main': {
    minWidth: 0,
  },
  '.MuiDataGrid-columnHeaders': {
    background: 'linear-gradient(180deg, rgba(18, 183, 166, 0.08) 0%, rgba(45, 168, 246, 0.04) 100%)',
    borderBottom: '1px solid rgba(20, 55, 58, 0.08)',
    minHeight: 48,
  },
  '.MuiDataGrid-columnHeader, .MuiDataGrid-columnHeaderTitleContainer, .MuiDataGrid-columnHeaderDraggableContainer': {
    minWidth: 0,
  },
  '.MuiDataGrid-columnHeaderTitle': {
    fontWeight: 700,
    fontSize: '0.82rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '.MuiDataGrid-row': {
    borderBottom: '1px solid rgba(20, 55, 58, 0.06)',
  },
  '.MuiDataGrid-row:hover': {
    bgcolor: 'rgba(18, 183, 166, 0.04)',
  },
  '.MuiDataGrid-row.Mui-selected': {
    bgcolor: 'rgba(18, 183, 166, 0.08)',
  },
  '.MuiDataGrid-row.Mui-selected:hover': {
    bgcolor: 'rgba(18, 183, 166, 0.1)',
  },
  '.MuiDataGrid-footerContainer': {
    borderTop: '1px solid rgba(20, 55, 58, 0.08)',
    bgcolor: 'transparent',
    minHeight: 48,
  },
  '.MuiDataGrid-cell': {
    alignItems: 'center',
    fontSize: '0.86rem',
    minWidth: 0,
    overflow: 'hidden',
  },
  '.MuiDataGrid-cellContent': {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '.MuiDataGrid-virtualScroller': {
    bgcolor: 'transparent',
  },
  '.MuiDataGrid-cell:focus, .MuiDataGrid-cell:focus-within, .MuiDataGrid-columnHeader:focus, .MuiDataGrid-columnHeader:focus-within': {
    outline: '1px solid rgba(18, 183, 166, 0.18)',
    outlineOffset: '-1px',
  },
}

export const dataGridHeight: Record<string, number> = { xs: 400, sm: 450, md: 500 }

export const dataGridPageSizeOptions = [5, 10, 20]

export const dataGridInitialState = {
  pagination: {
    paginationModel: {
      page: 0,
      pageSize: 10,
    },
  },
} as const
