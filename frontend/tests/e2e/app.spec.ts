import { test, expect, type Page, type Route } from '@playwright/test'

const mockUser = {
  id: 'user-1',
  username: 'admin',
  fullName: 'Admin Utama',
  role: 'ADMIN',
}

const mockEmployees = [
  {
    id: 'emp-1',
    fullName: 'Jane Doe',
    birthPlace: 'Jakarta',
    birthDate: '1990-01-01T00:00:00.000Z',
    phoneNumber: '08123456789',
    email: 'jane.doe@example.com',
    nationalId: '1234567890',
    familyCardNumber: '0987654321',
    maritalStatus: 'SINGLE',
    spouseName: null,
    children: [],
    startDate: '2023-06-01T00:00:00.000Z',
    motherMaidenName: 'Maria Doe',
    bloodType: 'O',
    postalCode: '12345',
    address: 'Jl. Merdeka No. 1',
    positionId: 'pos-1',
    createdAt: '2023-06-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    position: {
      id: 'pos-1',
      title: 'HR Manager',
      description: 'Mengelola sumber daya manusia',
    },
  },
  {
    id: 'emp-2',
    fullName: 'Michael Tan',
    birthPlace: 'Bandung',
    birthDate: '1992-05-02T00:00:00.000Z',
    phoneNumber: '081298765432',
    email: 'michael.tan@example.com',
    nationalId: '1122334455',
    familyCardNumber: '5544332211',
    maritalStatus: 'MARRIED',
    spouseName: 'Angel',
    children: [{ name: 'Rio Tan' }],
    startDate: '2022-01-15T00:00:00.000Z',
    motherMaidenName: 'Anita',
    bloodType: 'A',
    postalCode: '40123',
    address: 'Jl. Asia Afrika No. 20',
    positionId: 'pos-2',
    createdAt: '2022-01-15T00:00:00.000Z',
    updatedAt: '2024-01-15T00:00:00.000Z',
    position: {
      id: 'pos-2',
      title: 'Finance Analyst',
      description: 'Analisis laporan keuangan',
    },
  },
]

const mockPositions = [
  {
    id: 'pos-1',
    title: 'HR Manager',
    description: 'Mengelola sumber daya manusia',
    createdAt: '2022-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    _count: { employees: 1 },
  },
  {
    id: 'pos-2',
    title: 'Finance Analyst',
    description: 'Menganalisis data finansial perusahaan',
    createdAt: '2022-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    _count: { employees: 1 },
  },
]

const mockContracts = [
  {
    id: 'ctr-1',
    contractCode: 'CTR-001',
    employeeId: 'emp-1',
    positionId: 'pos-1',
    salary: 10000000,
    currency: 'IDR',
    startDate: '2024-01-01T00:00:00.000Z',
    endDate: '2024-12-31T00:00:00.000Z',
    notes: 'Kontrak tahunan',
    createdAt: '2024-01-01T00:00:00.000Z',
    employee: {
      id: 'emp-1',
      fullName: 'Jane Doe',
    },
    position: {
      id: 'pos-1',
      title: 'HR Manager',
    },
    signedByUser: {
      id: mockUser.id,
      username: mockUser.username,
      fullName: mockUser.fullName,
    },
  },
]

const mockSalarySlips = [
  {
    id: 'slip-1',
    slipNumber: 'SLP-001',
    employeeId: 'emp-1',
    periodStart: '2024-01-01T00:00:00.000Z',
    periodEnd: '2024-01-31T00:00:00.000Z',
    baseSalary: 9000000,
    allowances: 1000000,
    overtimePay: 250000,
    bonuses: 500000,
    deductions: 150000,
    netSalary: 10350000,
    additionalInfo: JSON.stringify([{ label: 'Meal Allowance', amount: 500000, type: 'ALLOWANCE' }]),
    createdAt: '2024-02-01T00:00:00.000Z',
    employee: {
      id: 'emp-1',
      fullName: 'Jane Doe',
      position: { title: 'HR Manager' },
    },
  },
]

const mockAttendance = [
  {
    id: 'att-1',
    employeeId: 'emp-1',
    date: '2024-01-10T00:00:00.000Z',
    checkIn: '2024-01-10T08:00:00.000Z',
    checkOut: '2024-01-10T17:00:00.000Z',
    status: 'PRESENT',
    overtimeHours: 2,
    remarks: 'Persiapan onboarding',
    createdAt: '2024-01-10T17:05:00.000Z',
    employee: {
      id: 'emp-1',
      fullName: 'Jane Doe',
      position: { title: 'HR Manager' },
    },
  },
]

const fulfillJson = (route: Route, payload: unknown) =>
  route.fulfill({
    status: 200,
    body: JSON.stringify(payload),
    headers: { 'content-type': 'application/json' },
  })

const registerApiMocks = async (page: Page) => {
  await page.addInitScript('window.localStorage.clear()')

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const parsedUrl = new URL(request.url())
    const { pathname } = parsedUrl
    const method = request.method().toUpperCase()

    if (method === 'POST' && pathname === '/api/auth/login') {
      return fulfillJson(route, { token: 'mock-token', user: mockUser })
    }

    if (method === 'GET' && pathname === '/api/employees') {
      return fulfillJson(route, mockEmployees)
    }

    if (method === 'GET' && pathname === '/api/contracts') {
      return fulfillJson(route, mockContracts)
    }

    if (method === 'GET' && pathname === '/api/salary-slips') {
      return fulfillJson(route, mockSalarySlips)
    }

    if (method === 'GET' && pathname === '/api/attendance') {
      return fulfillJson(route, mockAttendance)
    }

    if (method === 'GET' && pathname === '/api/positions') {
      return fulfillJson(route, mockPositions)
    }

    // default empty response for unused endpoints
    return fulfillJson(route, [])
  })
}

const performLogin = async (page: Page) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'SIP - RCK' })).toBeVisible()
  await page.getByLabel('Username').fill('admin')
  await page.getByLabel('Password').fill('admin123')
  await Promise.all([
    page.waitForURL(/dashboard/),
    page.getByRole('button', { name: 'Masuk' }).click(),
  ])
}

test.describe('RCK Employee System UI polish', () => {
  test('dashboard layout is readable on desktop', async ({ page }) => {
    await registerApiMocks(page)
    await performLogin(page)

    await expect(page).toHaveURL(/dashboard/)
    await expect(page.getByText('Sistem Informasi Pegawai')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ringkasan Aktivitas' })).toBeVisible()
    await expect(page.getByTestId('stat-card')).toHaveCount(4)
    await expect(page.getByRole('heading', { name: 'Ulang Tahun Bulan Ini' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Catatan Penting' })).toBeVisible()
  })

  test('mobile navigation and employees page actions remain accessible', async ({ page }) => {
    await registerApiMocks(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await performLogin(page)

    await expect(page).toHaveURL(/dashboard/)
    await page.getByRole('button', { name: 'Buka navigasi' }).click()
    await expect(page.getByRole('button', { name: 'Data Pegawai' })).toBeVisible()

    await Promise.all([
      page.waitForURL(/employees/),
      page.getByRole('button', { name: 'Data Pegawai' }).click(),
    ])

    const heading = page.getByRole('heading', { name: 'Data Pegawai' })
    const createButton = page.getByRole('button', { name: 'Tambah Pegawai' })

    await expect(heading).toBeVisible()
    await expect(createButton).toBeVisible()
    await expect(createButton).toBeInViewport()

    const [headingBox, createBox] = await Promise.all([heading.boundingBox(), createButton.boundingBox()])
    expect(headingBox && createBox).not.toBeNull()
    if (headingBox && createBox) {
      expect(createBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height - 4)
    }
  })
})
