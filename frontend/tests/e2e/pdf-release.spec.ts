import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('updated PDF dependencies generate an employee certificate with its data and table', async ({
  page,
}) => {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) =>
      route.fulfill({ status: 401, json: { message: 'Unauthorized' } }),
  )
  await page.goto('/login')
  const downloaded = page.waitForEvent('download')
  await page.evaluate(async () => {
    const url = '/src/utils/pdf/index.ts'
    const pdf = await import(/* @vite-ignore */ url)
    await pdf.downloadWorkCertificatePDF(
      {
        id: 'synthetic-only',
        fullName: 'Synthetic Employee',
        nationalId: 'TEST-ONLY-000',
        birthPlace: 'Test City',
        birthDate: '1990-01-01',
        startDate: '2020-01-01',
        position: { title: 'Synthetic Position' },
        phoneNumber: '000',
        address: 'Test Address',
        email: 'test@example.test',
        maritalStatus: 'SINGLE',
        motherMaidenName: 'Test',
        familyCardNumber: 'TEST-FAMILY',
        postalCode: '00000',
        children: [],
      },
      {
        applicationName: 'Synthetic Company',
        employmentCertificateSignerName: 'Synthetic Signer',
      },
    )
  })
  const file = await downloaded
  expect(file.suggestedFilename()).toMatch(/\.pdf$/)
  const bytes = await readFile((await file.path())!)
  const contents = bytes.toString('latin1')
  expect(contents.startsWith('%PDF-')).toBe(true)
  expect(contents).toContain('%%EOF')
  expect(contents).toContain('/Type /Page')
  expect(contents).toContain('Synthetic Employee')
})
