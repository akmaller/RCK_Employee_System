import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import QRCode from 'qrcode'
import PageHero from '@/components/ui/PageHero'
import SectionPanel from '@/components/ui/SectionPanel'
import { useAuth } from '@/hooks/useAuth'
import { handleApiError } from '@/api/client'
import type { AuthUser } from '@/api/types'
import {
  deleteUser,
  disableTwoFactor,
  enableTwoFactor,
  getMyAccount,
  listUsers,
  saveUser,
  setupTwoFactor,
} from '@/api/users'

type Action =
  | { type: 'create' | 'edit' | 'delete'; user?: AuthUser }
  | { type: 'setup' | 'disable' }
const emptyForm = {
  username: '',
  email: '',
  fullName: '',
  role: 'HRD',
  password: '',
}
export default function UsersPage() {
  const { user, logout } = useAuth()
  const client = useQueryClient()
  const me = useQuery({ queryKey: ['my-account', user?.id], queryFn: getMyAccount })
  const isAdmin = me.data?.role === 'ADMIN'
  const users = useQuery({
    queryKey: ['users', user?.id],
    queryFn: listUsers,
    enabled: isAdmin,
  })
  const [action, setAction] = useState<Action | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [currentPassword, setCurrentPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(
    null,
  )
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [savedCodes, setSavedCodes] = useState(false)
  const open = (next: Action) => {
    setForm(
      'user' in next && next.user
        ? {
            username: next.user.username,
            email: next.user.email ?? '',
            fullName: next.user.fullName,
            role: next.user.role,
            password: '',
          }
        : emptyForm,
    )
    setCurrentPassword('')
    setCode('')
    setError('')
    setSetup(null)
    setAction(next)
  }
  const close = () => {
    if (!busy) {
      setAction(null)
      setSetup(null)
      setCurrentPassword('')
      setCode('')
      setForm(emptyForm)
      setError('')
    }
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!action) return
    setBusy(true)
    setError('')
    const proof = { currentPassword, code: code || undefined }
    try {
      if (action.type === 'setup') {
        if (!setup) {
          const data = await setupTwoFactor(proof)
          setSetup({
            secret: data.secret,
            qr: await QRCode.toDataURL(data.uri, { width: 208, margin: 2 }),
          })
        } else {
          const data = await enableTwoFactor(proof)
          setRecoveryCodes(data.recoveryCodes)
          setAction(null)
          setSetup(null)
          setCurrentPassword('')
          setCode('')
        }
      } else if (action.type === 'disable') {
        await disableTwoFactor(proof)
        logout()
      } else if (action.type === 'delete') {
        await deleteUser(action.user!.id, proof)
        setAction(null)
        setNotice('User dihapus. Seluruh sesinya telah dicabut.')
      } else {
        const id = action.type === 'edit' ? action.user!.id : null
        await saveUser(id, {
          ...form,
          password: form.password || undefined,
          ...proof,
        })
        setAction(null)
        if (id === user?.id) {
          logout()
          return
        }
        setNotice(
          id
            ? 'User diperbarui. User perlu masuk kembali.'
            : 'User berhasil ditambahkan.',
        )
      }
      if (action.type !== 'setup' || setup) {
        setCurrentPassword('')
        setCode('')
        setForm(emptyForm)
      }
      if (action.type !== 'setup' && action.type !== 'disable') {
        await client.invalidateQueries({ queryKey: ['users', user?.id] })
        await client.invalidateQueries({ queryKey: ['my-account', user?.id] })
      }
    } catch (err) {
      setError(handleApiError(err))
    } finally {
      setBusy(false)
    }
  }
  const account = me.data
  const title =
    action?.type === 'create'
      ? 'Tambah User'
      : action?.type === 'edit'
        ? 'Ubah User'
        : action?.type === 'delete'
          ? 'Hapus User'
          : action?.type === 'disable'
            ? 'Nonaktifkan 2FA'
            : 'Aktifkan 2FA'
  const editing = action?.type === 'create' || action?.type === 'edit'
  return (
    <Stack spacing={2}>
      <PageHero
        title="Pengaturan User"
        description="Kelola akun login dan keamanan akses aplikasi pegawai."
        eyebrow="Pengaturan"
      />
      {notice && (
        <Alert severity="success" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {(me.error || users.error) && (
        <Alert severity="error">
          {handleApiError(me.error || users.error)}
        </Alert>
      )}
      <SectionPanel
        title="Akun Saya"
        description={
          account
            ? `${account.username} · ${account.email || 'Email belum diatur'}`
            : 'Memuat akun...'
        }
      >
        {account && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ sm: 'center' }}
          >
            <Chip
              size="small"
              label={account.twoFactorEnabled ? '2FA Aktif' : '2FA Belum Aktif'}
              color={account.twoFactorEnabled ? 'success' : 'default'}
            />
            <Button
              size="small"
              variant="outlined"
              onClick={() => open({ type: 'edit', user: account })}
            >
              Ubah Akun Saya
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                open({ type: account.twoFactorEnabled ? 'disable' : 'setup' })
              }
            >
              {account.twoFactorEnabled ? 'Nonaktifkan 2FA' : 'Aktifkan 2FA'}
            </Button>
          </Stack>
        )}
      </SectionPanel>
      {isAdmin && (
        <SectionPanel
          title="User Aplikasi"
          description="Admin mengelola seluruh user. HRD mengakses fitur pegawai dan mengatur akunnya sendiri."
          action={
            <Button
              size="small"
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => open({ type: 'create' })}
            >
              Tambah User
            </Button>
          }
        >
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Username', 'Nama', 'Email', 'Peran', '2FA', 'Aksi'].map(
                    (t) => (
                      <TableCell key={t}>{t}</TableCell>
                    ),
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {users.data?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      {u.username}
                      {u.id === user?.id ? ' (Anda)' : ''}
                    </TableCell>
                    <TableCell>{u.fullName}</TableCell>
                    <TableCell>{u.email || '—'}</TableCell>
                    <TableCell>{u.role}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={u.twoFactorEnabled ? 'success' : 'default'}
                        label={u.twoFactorEnabled ? 'Aktif' : 'Nonaktif'}
                      />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row">
                        <Button
                          size="small"
                          onClick={() => open({ type: 'edit', user: u })}
                        >
                          Ubah
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          disabled={u.id === user?.id}
                          onClick={() => open({ type: 'delete', user: u })}
                        >
                          Hapus
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
                {users.isLoading && (
                  <TableRow>
                    <TableCell colSpan={6}>Memuat user...</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </SectionPanel>
      )}
      <Dialog
        open={Boolean(action)}
        onClose={busy ? undefined : close}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              {editing && (
                <>
                  <TextField
                    size="small"
                    label="Username"
                    required
                    value={form.username}
                    onChange={(e) =>
                      setForm({ ...form, username: e.target.value })
                    }
                    autoComplete="off"
                  />
                  <TextField
                    size="small"
                    label="Nama Lengkap"
                    required
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
                  />
                  <TextField
                    size="small"
                    label="Email"
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                  />
                  {isAdmin && (
                    <TextField
                      size="small"
                      label="Peran"
                      select
                      value={form.role}
                      onChange={(e) =>
                        setForm({ ...form, role: e.target.value })
                      }
                    >
                      <MenuItem value="ADMIN">Admin</MenuItem>
                      <MenuItem value="HRD">HRD</MenuItem>
                    </TextField>
                  )}
                  <TextField
                    size="small"
                    label={
                      action?.type === 'create'
                        ? 'Password User Baru'
                        : 'Password Baru'
                    }
                    type="password"
                    autoComplete="new-password"
                    required={action?.type === 'create'}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    helperText={
                      action?.type === 'create'
                        ? 'Minimal 10 karakter.'
                        : 'Kosongkan untuk mempertahankan password. Minimal 10 karakter jika diubah.'
                    }
                  />
                  {action?.type === 'edit' && (
                    <Alert severity="info">
                      Perubahan akun mengakhiri semua sesi user tersebut.
                    </Alert>
                  )}
                </>
              )}
              {action?.type === 'delete' && 'user' in action && (
                <Alert severity="warning">
                  Hapus akses login {action.user?.username}? Seluruh sesi akan
                  dicabut. Data pegawai dan dokumen tetap disimpan.
                </Alert>
              )}
              {action?.type === 'setup' && !setup && (
                <Typography variant="body2">
                  Gunakan aplikasi authenticator untuk menghasilkan kode login.
                  Verifikasi password Anda untuk memulai.
                </Typography>
              )}
              {setup && (
                <>
                  <Typography variant="body2">
                    Pindai QR dengan aplikasi authenticator, lalu masukkan kode
                    6 digit. Aktivasi berlaku 10 menit.
                  </Typography>
                  <Box
                    component="img"
                    src={setup.qr}
                    alt="QR aktivasi 2FA"
                    sx={{ width: 208, height: 208, alignSelf: 'center' }}
                  />
                  <TextField
                    size="small"
                    label="Kunci Pengaturan Manual"
                    value={setup.secret}
                    slotProps={{ input: { readOnly: true } }}
                  />
                </>
              )}
              {action?.type === 'disable' && (
                <Alert severity="warning">
                  Masukkan password dan kode authenticator atau kode pemulihan.
                  Anda perlu masuk kembali setelah 2FA dinonaktifkan.
                </Alert>
              )}
              <Divider />
              <TextField
                size="small"
                label="Password Anda Saat Ini"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              {(account?.twoFactorEnabled || setup) && (
                <TextField
                  size="small"
                  label={
                    setup
                      ? 'Kode Authenticator'
                      : 'Kode 2FA atau Kode Pemulihan Anda'
                  }
                  required
                  value={code}
                  autoComplete="one-time-code"
                  onChange={(e) => setCode(e.target.value)}
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close} disabled={busy}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={action?.type === 'delete' ? 'error' : 'primary'}
              disabled={busy}
            >
              {busy
                ? 'Memproses...'
                : action?.type === 'setup'
                  ? setup
                    ? 'Verifikasi & Aktifkan'
                    : 'Lanjutkan'
                  : action?.type === 'delete'
                    ? 'Hapus User'
                    : 'Simpan'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog open={recoveryCodes.length > 0} fullWidth maxWidth="sm">
        <DialogTitle>2FA Aktif — Simpan Kode Pemulihan</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Alert severity="success">
              Simpan kode ini di tempat aman. Setiap kode hanya dapat dipakai
              sekali sebagai pengganti kode authenticator. Kode hanya
              ditampilkan saat ini.
            </Alert>
            <Box
              component="pre"
              sx={{
                p: 2,
                bgcolor: 'action.hover',
                fontSize: 15,
                overflow: 'auto',
                userSelect: 'all',
              }}
            >
              {recoveryCodes.join('\n')}
            </Box>
            <Button
              variant="outlined"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob(
                    [
                      `Kode Pemulihan Pegawai KodeKita\n${recoveryCodes.join('\n')}\n`,
                    ],
                    { type: 'text/plain' },
                  ),
                )
                const a = document.createElement('a')
                a.href = url
                a.download = 'pegawai-kode-pemulihan.txt'
                a.click()
                URL.revokeObjectURL(url)
                setSavedCodes(true)
              }}
            >
              Unduh Kode Pemulihan
            </Button>
            <Button
              variant={savedCodes ? 'contained' : 'outlined'}
              onClick={() => {
                setRecoveryCodes([])
                logout()
              }}
            >
              Saya Sudah Menyimpan, Masuk Kembali
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>
    </Stack>
  )
}
