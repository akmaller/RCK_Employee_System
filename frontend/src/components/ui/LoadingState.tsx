import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

interface LoadingStateProps {
  title?: string
  description?: string
  minHeight?: number
}

export const LoadingState = ({
  title = 'Memuat data',
  description = 'Tunggu sebentar, sistem sedang menyiapkan tampilan terbaru.',
  minHeight = 260,
}: LoadingStateProps) => {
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
      }}
    >
      <Stack spacing={1.25} alignItems="center" sx={{ maxWidth: 420, textAlign: 'center' }}>
        <CircularProgress size={28} />
        <Typography variant="subtitle1" sx={{ lineHeight: 1.25, wordBreak: 'break-word' }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
          {description}
        </Typography>
      </Stack>
    </Box>
  )
}

export default LoadingState
