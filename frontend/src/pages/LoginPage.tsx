import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Alert from '@mui/material/Alert'
import InputAdornment from '@mui/material/InputAdornment'
import AccountCircleIcon from '@mui/icons-material/AccountCircle'
import LockIcon from '@mui/icons-material/Lock'
import { useNavigate, useLocation } from 'react-router-dom'
import { getCurrentUser, login as loginApi } from '@/api/auth'
import { useAuth } from '@/hooks/useAuth'
import { handleApiError } from '@/api/client'

const loginSchema = z.object({
  username: z.string().min(3, 'Username wajib diisi'),
  code: z.string().optional(),
  password: z.string().min(3, 'Password wajib diisi'),
})

type LoginSchema = z.infer<typeof loginSchema>

const featureItems = ['Data pegawai', 'Kontrak kerja', 'Slip gaji', 'Absensi & lembur']

export const LoginPage = () => {
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: Location } }
  const { login } = useAuth()
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginSchema>({ resolver: zodResolver(loginSchema) })

  const onSubmit = handleSubmit(async (values) => {
    try {
      setError(null)
      const response = await loginApi(values)
      if ('requiresTwoFactor' in response) {
        setNeedsTwoFactor(true)
        return
      }

      let user
      try {
        user = await getCurrentUser()
      } catch (sessionError) {
        const sessionMessage = handleApiError(sessionError)
        if (sessionMessage === 'Unauthorized' || sessionMessage === 'Refresh token missing') {
          setError(
            'Login berhasil, tetapi sesi browser tidak aktif. Gunakan `/api` pada domain yang sama dengan aplikasi atau pastikan cookie browser tidak diblokir.',
          )
          return
        }

        setError(sessionMessage)
        return
      }

      login(user)
      const redirect = location.state?.from?.pathname ?? '/dashboard'
      navigate(redirect, { replace: true })
    } catch (err) {
      setError(handleApiError(err))
    }
  })

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'center',
        px: { xs: 1.5, sm: 2.5, md: 4 },
        py: { xs: 2, md: 3 },
        background:
          'linear-gradient(180deg, #FFFFFF 0%, #F7FFFD 54%, #F2FCFF 100%)',
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 1040,
          minHeight: { md: 'calc(100vh - 48px)' },
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.08fr) minmax(360px, 0.92fr)' },
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(17, 63, 66, 0.08)',
        }}
      >
        <Box
          sx={{
            p: { xs: 2.5, md: 4.5 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            bgcolor: 'rgba(18, 183, 166, 0.04)',
            backgroundImage:
              'linear-gradient(135deg, rgba(18, 183, 166, 0.12) 0%, rgba(45, 168, 246, 0.05) 56%, rgba(255, 255, 255, 0) 100%)',
            borderRight: { md: '1px solid rgba(20, 55, 58, 0.08)' },
            gap: 4,
          }}
        >
          <Stack spacing={2.25}>
            <Box sx={{ width: 56, height: 8, background: 'linear-gradient(90deg, #12B7A6 0%, #2DA8F6 100%)' }} />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
                Portal Administrasi
              </Typography>
              <Typography variant="h3" sx={{ mt: 1.25, maxWidth: 460 }}>
                Sistem informasi pegawai yang lebih rapi, cepat, dan terpusat.
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
              Kelola data pegawai, kontrak, slip gaji, dan absensi dari satu panel kerja dengan tampilan yang bersih dan nyaman dipakai seharian.
            </Typography>
          </Stack>

          <Stack spacing={1.25}>
            {featureItems.map((item) => (
              <Box
                key={item}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  px: 1.5,
                  py: 1.15,
                  bgcolor: 'rgba(255, 255, 255, 0.72)',
                }}
              >
                <Box sx={{ width: 8, height: 8, bgcolor: 'primary.main', flexShrink: 0 }} />
                <Typography variant="body2" fontWeight={600}>
                  {item}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>

        <Box
          sx={{
            px: { xs: 2.5, md: 4 },
            py: { xs: 3, md: 4 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <Stack spacing={3}>
            <Box>
              <Typography variant="h5">Masuk ke panel admin</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Gunakan akun yang terdaftar untuk mengakses pengelolaan data pegawai.
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <form onSubmit={onSubmit}>
              <Stack spacing={2}>
                <TextField
                  label="Username"
                  placeholder="Masukkan username"
                  fullWidth
                  {...register('username')}
                  error={Boolean(errors.username)}
                  helperText={errors.username?.message}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <AccountCircleIcon color="primary" fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
                <TextField
                  label="Password"
                  type="password"
                  placeholder="Masukkan password"
                  fullWidth
                  {...register('password')}
                  error={Boolean(errors.password)}
                  helperText={errors.password?.message}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockIcon color="primary" fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
                {needsTwoFactor && <TextField label="Kode authenticator atau kode pemulihan" autoComplete="one-time-code" autoFocus fullWidth {...register('code')} />}
                <Button type="submit" variant="contained" disabled={isSubmitting} sx={{ alignSelf: 'flex-start', minWidth: 140 }}>
                  {isSubmitting ? 'Memproses...' : 'Masuk'}
                </Button>
              </Stack>
            </form>
          </Stack>
        </Box>
      </Paper>
    </Box>
  )
}

export default LoginPage
