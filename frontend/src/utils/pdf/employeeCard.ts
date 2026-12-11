import { jsPDF } from 'jspdf'
import type { Employee } from '@/api/types'
import type { AppSettings, CardOrientation, EmployeeCardFieldKey } from '@/api/settings'
import { resolveFileUrl } from '@/api/client'
import { formatDate } from '../format'
import { fetchImageAsDataUrl, getImageFormat } from './shared'

const hexToRgbArray = (hex: string): [number, number, number] => {
  const sanitized = hex.replace('#', '')
  const bigint = parseInt(sanitized, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return [r, g, b]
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
  doc.rect(3, 3, width - 6, height - 6, 'F')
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
  const [accentR, accentG, accentB] = hexToRgbArray('#C1E8FF')

  const doc = new jsPDF({
    orientation: isPortrait ? 'portrait' : 'landscape',
    unit: 'mm',
    format: [width, height],
  })

  const fieldsToRender = resolveVisibleFields(settings)

  const employeePhotoUrl = resolveFileUrl(employee.photoUrl)
  const photoDataPromise = employeePhotoUrl ? fetchImageAsDataUrl(employeePhotoUrl) : Promise.resolve(null)

  await applyCardBackground(doc, width, height, resolveFileUrl(settings?.employeeCardBackgroundUrl))
  const employeePhotoDataUrl = await photoDataPromise
  const hasPhoto = Boolean(employeePhotoDataUrl)

  if (isPortrait) {
    const photoWidth = 22.5
    const photoHeight = 30
    const spacing = 3
    const textBlockHeight = 10
    const contentHeight = (hasPhoto ? photoHeight : 0) + textBlockHeight + spacing
    const photoY = Math.max(12, (height - contentHeight) / 2 + 4)
    const photoX = (width - photoWidth) / 2

    if (hasPhoto && employeePhotoDataUrl) {
      const format = getImageFormat(employeePhotoDataUrl)
      doc.addImage(employeePhotoDataUrl, format, photoX, photoY, photoWidth, photoHeight)
    }

    const nameY = (hasPhoto ? photoY + photoHeight : photoY) + spacing + 4.5
    const positionY = nameY + 4.5
    const jobTitle = employee.position?.title ?? '-'

    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(employee.fullName, width / 2, nameY, {
      align: 'center',
      maxWidth: width - 10,
    })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(jobTitle, width / 2, positionY, {
      align: 'center',
      maxWidth: width - 10,
    })
  } else {
    const logoUrl = resolveFileUrl(settings?.logoUrl)
    const applicationName = settings?.applicationName ?? 'Sistem Informasi Pegawai'
    const applicationDescription = settings?.applicationDescription ?? 'RCK Employee System'

    if (logoUrl) {
      const logoDataUrl = await fetchImageAsDataUrl(logoUrl)
      if (logoDataUrl) {
        const format = getImageFormat(logoDataUrl)
        const logoWidth = 20
        const logoHeight = 12
        const logoX = hasPhoto ? width - logoWidth - 6 : 6
        const logoY = 6
        doc.addImage(logoDataUrl, format, logoX, logoY, logoWidth, logoHeight)
      }
    }

    const lineHeight = 5
    let contentStartX = 7
    let contentY = 26
    let textAreaWidth = width - contentStartX - 6

    if (hasPhoto && employeePhotoDataUrl) {
      const format = getImageFormat(employeePhotoDataUrl)
      const photoWidth = 26
      const photoHeight = 36
      const photoX = 6
      const minTop = 16
      const centeredY = (height - photoHeight) / 2
      const photoY = Math.max(minTop, centeredY)
      doc.addImage(employeePhotoDataUrl, format, photoX, photoY, photoWidth, photoHeight)

      contentStartX = photoX + photoWidth + 6
      textAreaWidth = width - contentStartX - 6
      contentY = 24
    }

    doc.setTextColor(accentR, accentG, accentB)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(applicationName, contentStartX, 16, { maxWidth: textAreaWidth })

    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(applicationDescription, contentStartX, 21, {
      maxWidth: textAreaWidth,
    })

    fieldsToRender.forEach((fieldKey) => {
      const field = fieldDefinitions[fieldKey]
      doc.text(`${field.label} : ${field.accessor(employee)}`, contentStartX, contentY, {
        maxWidth: textAreaWidth,
      })
      contentY += lineHeight
    })

    doc.setFontSize(7)
    doc.text('Kartu Pegawai', contentStartX, height - 6)
  }

  doc.addPage([width, height], isPortrait ? 'portrait' : 'landscape')
  await applyCardBackground(doc, width, height, resolveFileUrl(settings?.employeeCardBackgroundBackUrl))

  doc.save(`kartu-pegawai-${employee.fullName.replace(/\s+/g, '-')}.pdf`)
}
