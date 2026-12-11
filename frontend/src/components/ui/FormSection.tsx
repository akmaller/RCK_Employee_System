import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'

interface FormSectionProps {
  title: string
  description?: string
  children: ReactNode
  sx?: SxProps<Theme>
}

export const FormSection = ({ title, description, children, sx }: FormSectionProps) => {
  return (
    <Box
      sx={[
        {
          px: { xs: 1.5, md: 2 },
          py: { xs: 1.5, md: 2 },
          bgcolor: 'rgba(18, 183, 166, 0.045)',
          backgroundImage:
            'linear-gradient(135deg, rgba(18, 183, 166, 0.08) 0%, rgba(45, 168, 246, 0.04) 100%)',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Stack spacing={1.5}>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontWeight: 700,
              lineHeight: 1.4,
              wordBreak: 'break-word',
            }}
          >
            {title}
          </Typography>
          {description ? (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                mt: 0.5,
                lineHeight: 1.55,
                wordBreak: 'break-word',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: { xs: 4, md: 3 },
                overflow: 'hidden',
              }}
            >
              {description}
            </Typography>
          ) : null}
        </Box>
        {children}
      </Stack>
    </Box>
  )
}

export default FormSection
