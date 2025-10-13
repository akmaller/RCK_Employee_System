import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Contract, Employee, SalaryComponent, SalarySlip } from '@/api/types'
import type { AppSettings, CardOrientation, EmployeeCardFieldKey } from '@/api/settings'
import { formatCurrency, formatDate } from './format'

type AutoTableDoc = jsPDF & {
  lastAutoTable?: {
    finalY: number
  }
}

const hexToRgbArray = (hex: string): [number, number, number] => {
  const sanitized = hex.replace('#', '')
  const bigint = parseInt(sanitized, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return [r, g, b]
}

const getImageFormat = (dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' => {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp)/i)
  if (!match) return 'PNG'
  const format = match[1].toUpperCase()
  if (format === 'JPG') return 'JPEG'
  return format as 'PNG' | 'JPEG' | 'WEBP'
}

const fetchImageAsDataUrl = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url, { mode: 'cors' })
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch (error) {
    console.error('Failed to fetch image', error)
    return null
  }
}

const DEFAULT_CARD_FIELDS: EmployeeCardFieldKey[] = [
  'fullName',
  'nationalId',
  'position',
  'startDate',
  'bloodType',
]

const fieldDefinitions: Record<
  EmployeeCardFieldKey,
  { label: string; accessor: (employee: Employee) => string }
> = {
  fullName: {
    label: 'Nama',
    accessor: (employee) => employee.fullName,
  },
  nationalId: {
    label: 'NIK',
    accessor: (employee) => employee.nationalId,
  },
  position: {
    label: 'Jabatan',
    accessor: (employee) => employee.position?.title ?? '-',
  },
  startDate: {
    label: 'Mulai Kerja',
    accessor: (employee) => formatDate(employee.startDate),
  },
  phoneNumber: {
    label: 'No. Telepon',
    accessor: (employee) => employee.phoneNumber ?? '-',
  },
  email: {
    label: 'Email',
    accessor: (employee) => employee.email ?? '-',
  },
  bloodType: {
    label: 'Golongan Darah',
    accessor: (employee) => employee.bloodType ?? '-',
  },
  address: {
    label: 'Alamat',
    accessor: (employee) => employee.address ?? '-',
  },
}

const drawDefaultCardFrame = (doc: jsPDF, width: number, height: number) => {
  const [bgR, bgG, bgB] = hexToRgbArray('#052659')
  const [accentR, accentG, accentB] = hexToRgbArray('#7DA0CA')
  doc.setFillColor(bgR, bgG, bgB)
  doc.rect(0, 0, width, height, 'F')
  doc.setFillColor(accentR, accentG, accentB)
  doc.roundedRect(3, 3, width - 6, height - 6, 3, 3, 'F')
  doc.setFillColor(bgR, bgG, bgB)
  doc.roundedRect(5, 5, width - 10, height - 10, 3, 3, 'F')
}

const applyCardBackground = async (
  doc: jsPDF,
  width: number,
  height: number,
  url: string | null,
) => {
  if (!url) {
    drawDefaultCardFrame(doc, width, height)
    return
  }

  const dataUrl = await fetchImageAsDataUrl(url)
  if (!dataUrl) {
    drawDefaultCardFrame(doc, width, height)
    return
  }

  const format = getImageFormat(dataUrl)
  doc.addImage(dataUrl, format, 0, 0, width, height)
  doc.setDrawColor(255, 255, 255)
  doc.roundedRect(3, 3, width - 6, height - 6, 3, 3)
}

const resolveVisibleFields = (settings?: AppSettings | null): EmployeeCardFieldKey[] => {
  if (settings?.employeeCardVisibleFields && Array.isArray(settings.employeeCardVisibleFields)) {
    const filtered = settings.employeeCardVisibleFields.filter((item): item is EmployeeCardFieldKey =>
      typeof item === 'string' && item in fieldDefinitions,
    )
    if (filtered.length) return filtered
  }
  return DEFAULT_CARD_FIELDS
}

export const downloadEmployeeCard = async (employee: Employee, settings?: AppSettings | null) => {
  const orientationSetting: CardOrientation = settings?.employeeCardOrientation ?? 'LANDSCAPE'
  const isPortrait = orientationSetting === 'PORTRAIT'
  const width = isPortrait ? 54 : 85.6
  const height = isPortrait ? 85.6 : 54

  const doc = new jsPDF({
    orientation: isPortrait ? 'portrait' : 'landscape',
    unit: 'mm',
    format: [width, height],
  })

  const resolvedFields = resolveVisibleFields(settings)
  const frontFieldCount = Math.ceil(resolvedFields.length / 2)
  const frontFields = resolvedFields.slice(0, frontFieldCount)
  const backFields = resolvedFields.slice(frontFieldCount)

  const employeePhotoUrl = employee.photoUrl ?? null
  const photoDataPromise = employeePhotoUrl ? fetchImageAsDataUrl(employeePhotoUrl) : Promise.resolve(null)

  await applyCardBackground(doc, width, height, settings?.employeeCardBackgroundUrl ?? null)
  const employeePhotoDataUrl = await photoDataPromise
  const hasPhoto = Boolean(employeePhotoDataUrl)

  const logoUrl = settings?.logoUrl ?? null
  const applicationName = settings?.applicationName ?? 'Sistem Informasi Pegawai'
  const applicationDescription = settings?.applicationDescription ?? 'RCK Employee System'
  const [textR, textG, textB] = hexToRgbArray('#C1E8FF')

  if (logoUrl) {
    const logoDataUrl = await fetchImageAsDataUrl(logoUrl)
    if (logoDataUrl) {
      const format = getImageFormat(logoDataUrl)
      const logoWidth = isPortrait ? 18 : 20
      const logoHeight = isPortrait ? 12 : 12
      const logoX = isPortrait ? (width - logoWidth) / 2 : hasPhoto ? width - logoWidth - 6 : 6
      const logoY = isPortrait ? 6 : 6
      doc.addImage(logoDataUrl, format, logoX, logoY, logoWidth, logoHeight)
    }
  }

  const lineHeight = isPortrait ? 6 : 5
  let contentStartX = 7
  let contentY = isPortrait ? 32 : 26
  let textAreaWidth = width - contentStartX - 6

  if (employeePhotoDataUrl) {
    const format = getImageFormat(employeePhotoDataUrl)

    if (isPortrait) {
      const pixelToMm = 0.264583
      const photoWidth = 28
      const photoHeight = 34
      const photoX = (width - photoWidth) / 2
      const desiredOffset = 200 * pixelToMm
      const maxYOffset = height - photoHeight - 6
      const photoY = Math.min(desiredOffset, maxYOffset)
      doc.addImage(employeePhotoDataUrl, format, photoX, photoY, photoWidth, photoHeight)
      doc.setDrawColor(255, 255, 255)
      doc.roundedRect(photoX - 1.5, photoY - 1.5, photoWidth + 3, photoHeight + 3, 2, 2, 'S')
    } else {
      const photoWidth = 26
      const photoHeight = 36
      const photoX = 6
      const minTop = 16
      const centeredY = (height - photoHeight) / 2
      const photoY = Math.max(minTop, centeredY)
      doc.addImage(employeePhotoDataUrl, format, photoX, photoY, photoWidth, photoHeight)
      doc.setDrawColor(255, 255, 255)
      doc.roundedRect(photoX - 1.5, photoY - 1.5, photoWidth + 3, photoHeight + 3, 2, 2, 'S')

      contentStartX = photoX + photoWidth + 6
      textAreaWidth = width - contentStartX - 6
      contentY = 24
    }
  }

  doc.setTextColor(textR, textG, textB)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)

  const titleX = isPortrait ? width / 2 : contentStartX
  const titleOptions = isPortrait
    ? { align: 'center' as const, maxWidth: width - 12 }
    : { maxWidth: textAreaWidth }
  const titleY = isPortrait ? 20 : 16
  doc.text(applicationName, titleX, titleY, titleOptions)

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  const descriptionY = isPortrait ? 25 : titleY + 5
  doc.text(applicationDescription, titleX, descriptionY, {
    ...(isPortrait ? { align: 'center' as const } : {}),
    maxWidth: textAreaWidth,
  })

  frontFields.forEach((fieldKey) => {
    const field = fieldDefinitions[fieldKey]
    doc.text(`${field.label} : ${field.accessor(employee)}`, contentStartX, contentY, {
      maxWidth: textAreaWidth,
    })
    contentY += lineHeight
  })

  doc.setFontSize(7)
  doc.text('Kartu Pegawai', contentStartX, height - 6)

  // Back side
  doc.addPage([width, height], isPortrait ? 'portrait' : 'landscape')
  await applyCardBackground(doc, width, height, settings?.employeeCardBackgroundBackUrl ?? null)

  doc.setTextColor(textR, textG, textB)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const backContentStartX = 7
  doc.text('Informasi Pegawai', backContentStartX, isPortrait ? 16 : 18)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  let backY = isPortrait ? 22 : 24
  if (backFields.length === 0) {
    doc.text('Tidak ada informasi tambahan', backContentStartX, backY)
    backY += lineHeight
  } else {
    backFields.forEach((fieldKey) => {
      const field = fieldDefinitions[fieldKey]
      doc.text(`${field.label} : ${field.accessor(employee)}`, backContentStartX, backY, {
        maxWidth: width - 14,
      })
      backY += lineHeight
    })
  }

  const footerText = settings?.footerText ?? '© RCK Employee System'
  doc.setFontSize(7)
  doc.text(footerText, contentStartX, height - 6, { maxWidth: width - 14 })

  doc.save(`kartu-pegawai-${employee.fullName.replace(/\s+/g, '-')}.pdf`)
}

export const downloadContractPDF = (contract: Contract) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Perjanjian Kontrak Kerja', 105, 20, { align: 'center' })

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(`Nomor Kontrak: ${contract.contractCode}`, 14, 35)

  const body = [
    ['Nama Pegawai', contract.employee?.fullName ?? '-'],
    ['Jabatan', contract.position?.title ?? '-'],
    ['Masa Kontrak', `${formatDate(contract.startDate)} - ${formatDate(contract.endDate)}`],
    ['Gaji/Upah', `${formatCurrency(contract.salary, contract.currency)}`],
    ['Ditandatangani Oleh', contract.signedByUser?.fullName ?? 'Admin HRD'],
  ]

  autoTable(doc, {
    head: [['Informasi', 'Detail']],
    body,
    startY: 45,
    styles: { halign: 'left' },
    headStyles: { fillColor: hexToRgbArray('#052659'), textColor: hexToRgbArray('#F6FAFD') },
  })

  doc.text(
    'Dengan ini kedua belah pihak sepakat untuk memenuhi hak dan kewajiban sesuai ketentuan perusahaan.',
    14,
    doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 15 : 100,
  )

  const signatureY = (doc.lastAutoTable?.finalY ?? 100) + 35
  doc.text('Pegawai', 40, signatureY)
  doc.text('HRD / Admin', 140, signatureY)

  doc.save(`kontrak-${contract.contractCode}.pdf`)
}

const buildSalaryComponentsTable = (components: SalaryComponent[]) => {
  if (!components.length) return []
  return components.map((item) => [item.type, item.label, formatCurrency(item.amount)])
}

export const downloadSalarySlipPDF = (slip: SalarySlip, signature?: string | null) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Slip Gaji Pegawai', 105, 18, { align: 'center' })

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(`Periode: ${formatDate(slip.periodStart)} - ${formatDate(slip.periodEnd)}`, 14, 30)
  doc.text(`Nomor Slip: ${slip.slipNumber}`, 14, 36)
  doc.text(`Nama Pegawai: ${slip.employee?.fullName ?? '-'}`, 14, 42)
  doc.text(`Jabatan: ${slip.employee?.position?.title ?? '-'}`, 14, 48)

  autoTable(doc, {
    head: [['Komponen', 'Nilai']],
    body: [
      ['Gaji Pokok', formatCurrency(slip.baseSalary)],
      ['Tunjangan', formatCurrency(slip.allowances)],
      ['Lembur', formatCurrency(slip.overtimePay)],
      ['Bonus', formatCurrency(slip.bonuses)],
      ['Potongan', formatCurrency(slip.deductions)],
      ['Total Diterima', formatCurrency(slip.netSalary)],
    ],
    startY: 56,
    styles: { halign: 'left' },
    headStyles: { fillColor: hexToRgbArray('#052659'), textColor: hexToRgbArray('#F6FAFD') },
  })

  const components = slip.additionalInfo ?? []
  if (components.length) {
    autoTable(doc, {
      head: [['Jenis', 'Keterangan', 'Jumlah']],
      body: buildSalaryComponentsTable(components),
      startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 120,
      styles: { halign: 'left' },
      headStyles: { fillColor: hexToRgbArray('#5483B3'), textColor: 255 },
    })
  }

  const footerY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 20 : 120
  doc.text(`Catatan: ${slip.notes ?? '-'}`, 14, footerY)

  if (signature) {
    const signatureY = footerY + 30
    doc.text('Disahkan oleh,', 150, signatureY - 10, { align: 'center' })
    doc.text(signature, 150, signatureY, { align: 'center' })
  }

  doc.save(`slip-gaji-${slip.slipNumber}.pdf`)
}
