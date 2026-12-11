import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

interface InfoStripItem {
  label: string
  value: ReactNode
  helper?: string
}

interface InfoStripProps {
  items: InfoStripItem[]
  columns?: 2 | 3 | 4
}

export const InfoStrip = ({ items, columns = 4 }: InfoStripProps) => {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          md: `repeat(${Math.min(columns, Math.max(items.length, 1))}, minmax(0, 1fr))`,
        },
      }}
    >
      {items.map((item) => (
        <Box
          key={item.label}
          sx={{
            px: 1.25,
            py: 1.1,
            bgcolor: 'rgba(255, 255, 255, 0.82)',
            boxShadow: '0 8px 20px rgba(17, 63, 66, 0.05)',
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}
          >
            {item.label}
          </Typography>
          <Typography variant="subtitle2" sx={{ mt: 0.5 }}>
            {item.value}
          </Typography>
          {item.helper ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              {item.helper}
            </Typography>
          ) : null}
        </Box>
      ))}
    </Box>
  )
}

export default InfoStrip
