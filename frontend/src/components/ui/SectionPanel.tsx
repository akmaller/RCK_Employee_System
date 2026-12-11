import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'

interface SectionPanelProps {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  contentSx?: SxProps<Theme>
}

export const SectionPanel = ({
  title,
  description,
  action,
  children,
  contentSx,
}: SectionPanelProps) => {
  return (
    <Paper sx={{ p: { xs: 1.5, md: 2 }, overflow: 'hidden' }}>
      {title || description || action ? (
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Box sx={{ maxWidth: 760, minWidth: 0 }}>
            {title ? (
              <Typography
                variant="subtitle1"
                sx={{
                  lineHeight: 1.25,
                  wordBreak: 'break-word',
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: { xs: 3, md: 2 },
                  overflow: 'hidden',
                }}
              >
                {title}
              </Typography>
            ) : null}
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
          {action ? <Box sx={{ width: { xs: '100%', md: 'auto' }, minWidth: 0 }}>{action}</Box> : null}
        </Stack>
      ) : null}
      <Box sx={[{ minWidth: 0 }, ...(Array.isArray(contentSx) ? contentSx : [contentSx])]}>{children}</Box>
    </Paper>
  )
}

export default SectionPanel
