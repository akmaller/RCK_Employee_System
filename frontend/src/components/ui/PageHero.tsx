import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

interface HeroStat {
  label: string
  value: ReactNode
  helper?: string
}

interface PageHeroProps {
  title: string
  description: string
  eyebrow?: string
  actions?: ReactNode
  stats?: HeroStat[]
}

export const PageHero = ({ title, description, eyebrow, actions, stats = [] }: PageHeroProps) => {
  return (
    <Paper
      sx={{
        p: { xs: 2, md: 2.5 },
        overflow: 'hidden',
        backgroundImage:
          'linear-gradient(135deg, rgba(18, 183, 166, 0.08) 0%, rgba(45, 168, 246, 0.04) 58%, rgba(255, 255, 255, 0) 100%)',
      }}
    >
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', lg: 'center' }}
          spacing={2}
        >
          <Stack spacing={0.75} sx={{ maxWidth: 760, minWidth: 0 }}>
            {eyebrow ? (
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
                {eyebrow}
              </Typography>
            ) : null}
            <Typography
              variant="h5"
              sx={{
                lineHeight: 1.15,
                wordBreak: 'break-word',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: { xs: 3, md: 2 },
                overflow: 'hidden',
              }}
            >
              {title}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                lineHeight: 1.6,
                wordBreak: 'break-word',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: { xs: 4, md: 3 },
                overflow: 'hidden',
              }}
            >
              {description}
            </Typography>
          </Stack>
          {actions ? <Box sx={{ width: { xs: '100%', lg: 'auto' }, minWidth: 0 }}>{actions}</Box> : null}
        </Stack>

        {stats.length > 0 ? (
          <Box
            sx={{
              display: 'grid',
              gap: 1.25,
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: `repeat(${Math.min(stats.length, 4)}, minmax(0, 1fr))`,
              },
            }}
          >
            {stats.map((stat) => (
              <Box
                key={stat.label}
                sx={{
                  minWidth: 0,
                  px: 1.5,
                  py: 1.25,
                  bgcolor: 'rgba(255, 255, 255, 0.76)',
                  boxShadow: '0 10px 24px rgba(17, 63, 66, 0.05)',
                }}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    fontWeight: 700,
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {stat.label}
                </Typography>
                <Typography
                  variant="h6"
                  sx={{
                    mt: 0.75,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {stat.value}
                </Typography>
                {stat.helper ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: '-webkit-box',
                      mt: 0.5,
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: 2,
                      overflow: 'hidden',
                    }}
                  >
                    {stat.helper}
                  </Typography>
                ) : null}
              </Box>
            ))}
          </Box>
        ) : null}
      </Stack>
    </Paper>
  )
}

export default PageHero
