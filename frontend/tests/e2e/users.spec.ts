import { test, expect } from '@playwright/test'
const admin = {
  id: 'admin-test',
  username: 'admin-test',
  email: 'admin@example.test',
  fullName: 'Admin Test',
  role: 'ADMIN',
  twoFactorEnabled: false,
}
const hrd = { ...admin, id: 'hrd-test', username: 'hrd-test', role: 'HRD' }

test('admin sees user submenu and can submit a new account with reauthentication', async ({
  page,
}) => {
  let created: Record<string, unknown> | undefined
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/me' || path === '/api/users/me')
      return route.fulfill({ json: admin })
    if (path === '/api/users' && route.request().method() === 'POST') {
      created = route.request().postDataJSON()
      return route.fulfill({ status: 201, json: { ...hrd, ...created } })
    }
    if (path === '/api/users') return route.fulfill({ json: [admin, hrd] })
    if (path === '/api/settings')
      return route.fulfill({
        json: { id: 'singleton', applicationName: 'Pegawai Test' },
      })
    return route.fulfill({ status: 404, json: { message: 'Not found' } })
  })
  await page.goto('/settings/users')
  await expect(
    page.getByRole('heading', { name: 'Pengaturan User', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Pengaturan User' }).first(),
  ).toBeVisible()
  const selfRow = page.getByRole('row').filter({ hasText: 'admin-test (Anda)' })
  await expect(
    selfRow.getByRole('button', { name: 'Hapus', exact: true }),
  ).toBeDisabled()
  await page.getByRole('button', { name: 'Tambah User' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Username/).fill('new-user')
  await dialog.getByLabel('Nama Lengkap').fill('New User')
  await dialog.getByLabel('Email', { exact: true }).fill('new@example.test')
  await dialog.getByLabel('Password User Baru').fill('SyntheticPassword1!')
  await dialog.getByLabel('Password Anda Saat Ini').fill('AdminProof1!')
  await dialog.getByRole('button', { name: 'Simpan', exact: true }).click()
  await expect(page.getByText('User berhasil ditambahkan.')).toBeVisible()
  expect(created?.username).toBe('new-user')
  expect(created?.currentPassword).toBe('AdminProof1!')
})

test('HRD sees own settings without management controls and receives a local 2FA QR', async ({
  page,
}) => {
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/me' || path === '/api/users/me')
      return route.fulfill({ json: hrd })
    if (path === '/api/settings')
      return route.fulfill({
        json: { id: 'singleton', applicationName: 'Pegawai Test' },
      })
    if (path === '/api/users/me/2fa/setup')
      return route.fulfill({
        json: {
          secret: 'JBSWY3DPEHPK3PXP',
          uri: 'otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP&issuer=Test',
        },
      })
    return route.fulfill({ status: 403, json: { message: 'Forbidden' } })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/settings/users')
  await expect(
    page.getByRole('button', { name: 'Ubah Akun Saya' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tambah User' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Aktifkan 2FA', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Password Anda Saat Ini').fill('SyntheticPassword1!')
  await dialog.getByRole('button', { name: 'Lanjutkan' }).click()
  await expect(dialog.getByAltText('QR aktivasi 2FA')).toBeVisible()
  await expect(
    dialog.getByLabel(/^Kode Authenticator/),
  ).toBeVisible()
  await expect(dialog.getByLabel('Kunci Pengaturan Manual')).toHaveValue(
    'JBSWY3DPEHPK3PXP',
  )
})

test('login requests 2FA before opening an authenticated session', async ({
  page,
}) => {
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/login')
      return route.fulfill({ json: { requiresTwoFactor: true } })
    return route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
  })
  await page.goto('/login')
  await page.getByLabel(/^Username/).fill('test-user')
  await page.getByLabel('Password', { exact: true }).fill('SyntheticPassword1!')
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(
    page.getByLabel('Kode authenticator atau kode pemulihan'),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('switching from admin to HRD does not reuse cached account permissions', async ({ page }) => {
  let current = admin
  let releaseAccount!: () => void
  const accountGate = new Promise<void>(resolve => { releaseAccount = resolve })
  let hrdListCalls = 0
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/login') {
      current = hrd
      return route.fulfill({ json: { user: hrd } })
    }
    if (path === '/api/auth/logout') return route.fulfill({ status: 204 })
    if (path === '/api/auth/me') return route.fulfill({ json: current })
    if (path === '/api/users/me') {
      if (current.id === hrd.id) await accountGate
      return route.fulfill({ json: current })
    }
    if (path === '/api/users') {
      if (current.id === hrd.id) hrdListCalls++
      return route.fulfill({ json: [admin, hrd] })
    }
    if (path === '/api/settings') return route.fulfill({ json: { id: 'singleton' } })
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/settings/users')
  await expect(page.getByRole('button', { name: 'Tambah User' })).toBeVisible()
  await page.getByRole('button', { name: 'Keluar', exact: true }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Keluar', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel(/^Username/).fill('hrd-test')
  await page.getByLabel('Password', { exact: true }).fill('SyntheticPassword1!')
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pengaturan User', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tambah User' })).toHaveCount(0)
  releaseAccount()
  await expect(page.getByRole('button', { name: 'Ubah Akun Saya' })).toBeVisible()
  expect(hrdListCalls).toBe(0)
})
