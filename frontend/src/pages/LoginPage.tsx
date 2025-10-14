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
import { login as loginApi } from '@/api/auth'
import { useAuth } from '@/hooks/useAuth'
import { handleApiError } from '@/api/client'

const loginSchema = z.object({
  username: z.string().min(3, 'Username wajib diisi'),
  password: z.string().min(3, 'Password wajib diisi'),
})

type LoginSchema = z.infer<typeof loginSchema>

export const LoginPage = () => {
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: Location } }
  const { login } = useAuth()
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
      login(response.user)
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
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        p: { xs: 2, md: 4 },
        background: 'linear-gradient(135deg, #F8FAFC 0%, #E0F2FE 60%, #DBEAFE 100%)',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          width: 360,
          height: 360,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(59,130,246,0.18) 0%, rgba(37,99,235,0) 70%)',
          top: '-120px',
          right: '-120px',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: 280,
          height: 280,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(14,165,233,0.16) 0%, rgba(14,165,233,0) 70%)',
          bottom: '-100px',
          left: '-80px',
        }}
      />
      <Paper
        elevation={0}
        sx={{
          maxWidth: 420,
          width: '100%',
          p: { xs: 3, md: 4 },
          borderRadius: 4,
          boxShadow: '0 32px 80px rgba(15, 23, 42, 0.15)',
          position: 'relative',
          backdropFilter: 'blur(6px)',
        }}
      >
        <Stack spacing={3}>
          <Box textAlign="center">
            <Typography variant="h4" fontWeight={700} color="primary.main">
              SIP - RCK
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Sistem Informasi Pegawai yang aman dan terpercaya
            </Typography>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}

          <form onSubmit={onSubmit}>
            <Stack spacing={2.5}>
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
                      <AccountCircleIcon color="primary" />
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
                      <LockIcon color="primary" />
                    </InputAdornment>
                  ),
                }}
              />
              <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
                {isSubmitting ? 'Memproses...' : 'Masuk'}
              </Button>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </Box>
  )
}

export default LoginPage
