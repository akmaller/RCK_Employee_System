import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

interface EmptyStateProps {
  title: string
  description: string
  icon?: ReactNode
  action?: ReactNode
  minHeight?: number
}

export const EmptyState = ({
  title,
  description,
  icon,
  action,
  minHeight = 220,
}: EmptyStateProps) => {
  return (
    <Box
      sx={{
        minHeight,
        px: 2,
        py: 2.5,
        bgcolor: 'rgba(18, 183, 166, 0.045)',
        backgroundImage:
          'linear-gradient(135deg, rgba(18, 183, 166, 0.08) 0%, rgba(45, 168, 246, 0.04) 100%)',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
      }}
    >
      <Stack spacing={1.25} alignItems="center" sx={{ maxWidth: 420 }}>
        <Box
          sx={{
            width: 56,
            height: 56,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(255, 255, 255, 0.82)',
            color: 'primary.main',
            fontWeight: 700,
          }}
        >
          {icon ?? '...'}
        </Box>
        <Typography variant="subtitle1" sx={{ lineHeight: 1.25, wordBreak: 'break-word' }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
          {description}
        </Typography>
        {action ? <Box sx={{ pt: 0.5 }}>{action}</Box> : null}
      </Stack>
    </Box>
  )
}

export default EmptyState
