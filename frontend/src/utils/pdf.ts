import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Contract, Employee, SalarySlip } from '@/api/types'
import type { AppSettings, CardOrientation, EmployeeCardFieldKey } from '@/api/settings'
import { formatCurrency, formatDate } from './format'
import { resolveFileUrl } from '@/api/client'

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

  const resolvedFields = resolveVisibleFields(settings)
  const frontFieldCount = Math.ceil(resolvedFields.length / 2)
  const frontFields = resolvedFields.slice(0, frontFieldCount)
  const backFields = resolvedFields.slice(frontFieldCount)

  const employeePhotoUrl = resolveFileUrl(employee.photoUrl)
  const photoDataPromise = employeePhotoUrl ? fetchImageAsDataUrl(employeePhotoUrl) : Promise.resolve(null)

  await applyCardBackground(doc, width, height, resolveFileUrl(settings?.employeeCardBackgroundUrl))
  const employeePhotoDataUrl = await photoDataPromise
  const hasPhoto = Boolean(employeePhotoDataUrl)

  if (isPortrait) {
    const photoWidth = 22.5
    const photoHeight = 30
    const spacing = 3
    const textBlockHeight = 10 // approximate space reserved for texts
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

    frontFields.forEach((fieldKey) => {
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
  if (backFields.length) {
    const backLineHeight = 5
    const backStartX = isPortrait ? 8 : 12
    let backCursorY = isPortrait ? 18 : 22

    doc.setTextColor(isPortrait ? 255 : accentR, isPortrait ? 255 : accentG, isPortrait ? 255 : accentB)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(isPortrait ? 9 : 10)
    doc.text('Informasi Tambahan', backStartX, backCursorY)
    backCursorY += backLineHeight + 1

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    backFields.forEach((fieldKey) => {
      const field = fieldDefinitions[fieldKey]
      doc.text(`${field.label} : ${field.accessor(employee)}`, backStartX, backCursorY, {
        maxWidth: width - backStartX * 2,
      })
      backCursorY += backLineHeight
    })
  }

  doc.save(`kartu-pegawai-${employee.fullName.replace(/\s+/g, '-')}.pdf`)
}

export const downloadContractPDF = async (contract: Contract, settings?: AppSettings | null) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 20
  let cursorY = 34
  const lineHeight = 6
  const companyName = settings?.applicationName ?? 'Perusahaan'
  const companyDescription = settings?.applicationDescription ?? ''
  const directorName = settings?.directorName ?? '________________'
  const logoUrl = resolveFileUrl(settings?.logoUrl)
  let logoAdded = false

  if (logoUrl) {
    const logoDataUrl = await fetchImageAsDataUrl(logoUrl)
    if (logoDataUrl) {
      const logoFormat = getImageFormat(logoDataUrl)
      doc.addImage(logoDataUrl, logoFormat, marginX, 12, 28, 14)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(companyName, marginX + 34, 20)
      if (companyDescription) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        doc.text(companyDescription, marginX + 34, 25, {
          maxWidth: pageWidth - marginX * 2 - 34,
        })
      }
      doc.setLineWidth(0.4)
      doc.line(marginX, 28, pageWidth - marginX, 28)
      cursorY = 40
      logoAdded = true
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  if (!logoAdded) {
    doc.text(companyName, pageWidth / 2, cursorY - 14, { align: 'center' })
    if (companyDescription) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text(companyDescription, pageWidth / 2, cursorY - 8, {
        align: 'center',
        maxWidth: pageWidth - marginX * 2,
      })
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setLineWidth(0.4)
    doc.line(marginX, cursorY - 10, pageWidth - marginX, cursorY - 10)
  }
  doc.text('PERJANJIAN KERJA WAKTU TERTENTU (PKWT)', pageWidth / 2, cursorY + 6, { align: 'center' })
  doc.setFontSize(11)
  doc.text(
    `Nomor: ${contract.contractCode || 'PKWT/___/____'}`,
    pageWidth / 2,
    cursorY + 14,
    { align: 'center' },
  )

  cursorY += 26
  const addParagraph = (text: string) => {
    const lines = doc.splitTextToSize(text, pageWidth - marginX * 2)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.text(lines, marginX, cursorY)
    cursorY += lines.length * lineHeight + 2
  }

  const employeeName = contract.employee?.fullName ?? '-'
  const employeePosition = contract.position?.title ?? '-'
  const employeeNik = contract.employee?.nationalId ?? '-'
  const employeeAddress = contract.employee?.address?.trim().length ? contract.employee?.address : '-'
  const responsibilitiesText = contract.position?.responsibilities?.trim()
  const currencyText = formatCurrency(contract.salary, contract.currency)

  addParagraph(
    `Pada hari ini, telah dibuat dan disepakati Perjanjian Kerja Waktu Tertentu antara ${companyName}, selanjutnya disebut sebagai PIHAK PERTAMA, dengan ${employeeName}, selanjutnya disebut sebagai PIHAK KEDUA.`,
  )

  doc.setFont('helvetica', 'bold')
  doc.text('PIHAK PERTAMA:', marginX, cursorY)
  cursorY += lineHeight
  addParagraph(
    `${companyName} yang dalam hal ini diwakili oleh ${directorName} selaku Direktur, berkedudukan di kantor pusat perusahaan.`,
  )
  doc.setFont('helvetica', 'bold')
  doc.text('PIHAK KEDUA:', marginX, cursorY)
  cursorY += lineHeight
  addParagraph(
    `${employeeName}, NIK: ${employeeNik}, Alamat: ${employeeAddress}, yang akan melaksanakan tugas sebagaimana diatur dalam perjanjian ini.`,
  )

  doc.setFont('helvetica', 'bold')
  doc.text('Pasal 1 - Ruang Lingkup Pekerjaan', marginX, cursorY + lineHeight)
  cursorY += lineHeight * 2
  addParagraph(
    `PIHAK KEDUA diterima untuk melaksanakan tugas sebagai ${employeePosition} dengan tanggung jawab dan uraian pekerjaan yang disampaikan oleh PIHAK PERTAMA.`,
  )

  if (responsibilitiesText) {
    doc.setFont('helvetica', 'normal')
    doc.text('Adapun tugas dan tanggung jawab PIHAK KEDUA meliputi:', marginX, cursorY)
    cursorY += lineHeight + 1
    const responsibilityItems = responsibilitiesText
      .split(/\r?\n+/)
      .map((item) => item.trim())
      .filter(Boolean)
    responsibilityItems.forEach((item) => {
      const lines = doc.splitTextToSize(`• ${item}`, pageWidth - marginX * 2)
      doc.text(lines, marginX, cursorY)
      cursorY += lines.length * lineHeight
    })
    cursorY += 2
  }

  doc.setFont('helvetica', 'bold')
  doc.text('Pasal 2 - Masa Perjanjian', marginX, cursorY + lineHeight)
  cursorY += lineHeight * 2
  addParagraph(
    `Perjanjian ini berlaku untuk jangka waktu tertentu terhitung sejak ${formatDate(
      contract.startDate,
    )} hingga ${formatDate(contract.endDate)}. Perjanjian dapat diperpanjang berdasarkan evaluasi PIHAK PERTAMA.`,
  )

  doc.setFont('helvetica', 'bold')
  doc.text('Pasal 3 - Hak dan Kewajiban', marginX, cursorY + lineHeight)
  cursorY += lineHeight * 2
  const bulletPoints = [
    `PIHAK PERTAMA menyediakan fasilitas kerja dan imbalan jasa sebesar ${currencyText} per periode pembayaran.`,
    'PIHAK KEDUA wajib menjaga kerahasiaan data dan menaati seluruh peraturan perusahaan.',
    'PIHAK KEDUA melaporkan perkembangan pekerjaan secara berkala kepada atasan langsung.',
  ]
  doc.setFont('helvetica', 'normal')
  bulletPoints.forEach((point) => {
    const lines = doc.splitTextToSize(`• ${point}`, pageWidth - marginX * 2)
    doc.text(lines, marginX, cursorY)
    cursorY += lines.length * lineHeight
  })
  cursorY += 2

  doc.addPage()
  cursorY = 34
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('PERJANJIAN KERJA WAKTU TERTENTU (PKWT) - LANJUTAN', pageWidth / 2, cursorY - 12, {
    align: 'center',
  })

  doc.setFont('helvetica', 'bold')
  doc.text('Pasal 4 - Ketentuan Lain', marginX, cursorY + lineHeight)
  cursorY += lineHeight * 2
  addParagraph(
    'Segala perubahan dan hal-hal yang belum diatur di dalam perjanjian ini akan dibahas secara musyawarah dan dituangkan ke dalam addendum oleh PARA PIHAK.',
  )

  cursorY += 6
  addParagraph('Demikian perjanjian ini dibuat dalam dua rangkap yang memiliki kekuatan hukum yang sama.')

  cursorY += 10
  const signatureBlockHeight = 44
  const signatureTop = Math.max(cursorY, pageHeight - 90)
  const signatureY = Math.min(signatureTop, pageHeight - (signatureBlockHeight + 12))
  const blockWidth = 70
  const leftCenter = marginX + blockWidth / 2
  const rightCenter = pageWidth - marginX - blockWidth / 2

  doc.setFont('helvetica', 'bold')
  doc.text('PIHAK PERTAMA', leftCenter, signatureY, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.text(companyName, leftCenter, signatureY + 7, { align: 'center' })
  doc.text('Direktur', leftCenter, signatureY + 15, { align: 'center' })
  doc.text('(____________________)', leftCenter, signatureY + 33, { align: 'center' })
  doc.setFont('helvetica', 'bold')
  doc.text(directorName, leftCenter, signatureY + 42, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.text('PIHAK KEDUA', rightCenter, signatureY, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.text(employeeName, rightCenter, signatureY + 7, { align: 'center' })
  doc.text(employeePosition, rightCenter, signatureY + 15, { align: 'center' })
  doc.text('(____________________)', rightCenter, signatureY + 33, { align: 'center' })
  doc.setFont('helvetica', 'bold')
  doc.text(employeeName, rightCenter, signatureY + 42, { align: 'center' })
  doc.setFont('helvetica', 'normal')

  doc.save(`kontrak-${contract.contractCode || 'pkwt'}.pdf`)
}

export const downloadEmployeeDecisionPDF = async (contract: Contract, settings?: AppSettings | null) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 20
  let cursorY = 34
  const lineHeight = 6

  const companyName = settings?.applicationName ?? 'Perusahaan'
  const companyDescription = settings?.applicationDescription ?? ''
  const directorName = settings?.directorName ?? '________________'
  const logoUrl = resolveFileUrl(settings?.logoUrl)

  let logoAdded = false
  if (logoUrl) {
    const logoDataUrl = await fetchImageAsDataUrl(logoUrl)
    if (logoDataUrl) {
      const logoFormat = getImageFormat(logoDataUrl)
      doc.addImage(logoDataUrl, logoFormat, marginX, 12, 28, 14)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(companyName, marginX + 34, 20)
      if (companyDescription) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        doc.text(companyDescription, marginX + 34, 25, {
          maxWidth: pageWidth - marginX * 2 - 34,
        })
      }
      doc.setLineWidth(0.4)
      doc.line(marginX, 28, pageWidth - marginX, 28)
      cursorY = 40
      logoAdded = true
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  if (!logoAdded) {
    doc.text(companyName, pageWidth / 2, cursorY - 16, { align: 'center' })
    if (companyDescription) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text(companyDescription, pageWidth / 2, cursorY - 10, {
        align: 'center',
        maxWidth: pageWidth - marginX * 2,
      })
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.setLineWidth(0.4)
    doc.line(marginX, cursorY - 6, pageWidth - marginX, cursorY - 6)
  }

  const employeeName = contract.employee?.fullName ?? '-'
  const employeePosition = contract.position?.title ?? '-'
  const employeeNik = contract.employee?.nationalId ?? '-'
  const employeeAddress = contract.employee?.address?.trim().length
    ? contract.employee.address
    : '-'
  const contractNotes = contract.notes?.trim()
  const startDate = formatDate(contract.startDate)
  const endDate = formatDate(contract.endDate)
  const safeFileName = (employeeName !== '-' ? employeeName : 'pegawai').replace(/\s+/g, '-')
  const contractCode = contract.contractCode ? `SK-${contract.contractCode}` : 'SK-........'

  doc.text('SURAT KEPUTUSAN PENGANGKATAN', pageWidth / 2, cursorY + 6, { align: 'center' })
  doc.setFontSize(12)
  doc.text(`Nomor: ${contractCode}`, pageWidth / 2, cursorY + 14, { align: 'center' })

  cursorY += 26

  const addParagraph = (text: string) => {
    const lines = doc.splitTextToSize(text, pageWidth - marginX * 2)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.text(lines, marginX, cursorY)
    cursorY += lines.length * lineHeight + 2
  }

  addParagraph(
    `Direktur ${companyName}, selanjutnya disebut PIHAK PERTAMA, setelah mempertimbangkan kebutuhan organisasi dan evaluasi kinerja, memberi keputusan pengangkatan pegawai sebagai berikut:`,
  )

  const detailRows = [
    ['Nama Pegawai', employeeName],
    ['NIK', employeeNik],
    ['Alamat', employeeAddress],
    ['Jabatan', employeePosition],
    ['Periode Penugasan', `${startDate} s.d. ${endDate}`],
  ]

  autoTable(doc, {
    startY: cursorY,
    body: detailRows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 11, cellPadding: 3 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 60 },
      1: { cellWidth: 'auto' },
    },
    margin: { left: marginX, right: marginX },
  })

  cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 12

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Menetapkan:', marginX, cursorY)
  cursorY += lineHeight + 2

  const decisionPoints = [
    {
      title: 'KESATU',
      text: `Mengangkat ${employeeName} sebagai ${employeePosition} terhitung mulai ${startDate}.`,
    },
    {
      title: 'KEDUA',
      text: `Menetapkan masa penugasan berlaku sejak ${startDate} sampai dengan ${endDate} dan dapat diperpanjang berdasarkan evaluasi PIHAK PERTAMA.`,
    },
    {
      title: 'KETIGA',
      text: `Pegawai wajib melaksanakan tugas sesuai dengan arahan atasan langsung serta menaati seluruh peraturan dan tata tertib perusahaan.`,
    },
  ]

  decisionPoints.forEach((item) => {
    doc.setFont('helvetica', 'bold')
    doc.text(item.title, marginX, cursorY)
    doc.setFont('helvetica', 'normal')
    const lines = doc.splitTextToSize(item.text, pageWidth - marginX * 2 - 18)
    doc.text(lines, marginX + 18, cursorY)
    cursorY += lines.length * lineHeight + 2
  })

  if (contractNotes) {
    doc.setFont('helvetica', 'bold')
    doc.text('Catatan Khusus:', marginX + 18, cursorY)
    cursorY += lineHeight
    doc.setFont('helvetica', 'normal')
    const noteLines = doc.splitTextToSize(contractNotes, pageWidth - marginX * 2 - 18)
    doc.text(noteLines, marginX + 18, cursorY)
    cursorY += noteLines.length * lineHeight + 2
  }

  addParagraph(
    'Keputusan ini mulai berlaku pada tanggal yang tercantum dan dapat dicabut atau diubah apabila terdapat kekeliruan atau apabila diperlukan penyesuaian oleh PIHAK PERTAMA.',
  )

  const signatureBlockHeight = 44
  const signatureTop = Math.max(cursorY, pageHeight - 100)
  const signatureY = Math.min(signatureTop, pageHeight - (signatureBlockHeight + 20))
  const signatureCenterX = pageWidth - marginX - 35

  doc.setFont('helvetica', 'normal')
  doc.text('Ditetapkan di Jakarta', signatureCenterX, signatureY, {
    align: 'center',
  })
  doc.text(`Pada tanggal ${startDate}`, signatureCenterX, signatureY + lineHeight, {
    align: 'center',
  })
  doc.text('Direktur', signatureCenterX, signatureY + lineHeight * 4, { align: 'center' })
  
  doc.setFont('helvetica', 'bold')
  doc.text(directorName, signatureCenterX, signatureY + lineHeight * 8, { align: 'center' })

  doc.save(`surat-keputusan-pengangkatan-${safeFileName}.pdf`)
}

export const downloadSalarySlipPDF = async (slip: SalarySlip, settings?: AppSettings | null) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  const margin = 18
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const companyName = settings?.applicationName ?? 'Perusahaan'
  const companyAddress = settings?.applicationDescription ?? settings?.footerText ?? ''
  const logoUrl = resolveFileUrl(settings?.logoUrl)
  const periodText = `${formatDate(slip.periodStart)} - ${formatDate(slip.periodEnd)}`
  const employee = slip.employee
  const nik = employee?.nationalId ?? '-'
  const positionTitle = employee?.position?.title ?? '-'

  let headerBottomY = 30
  if (logoUrl) {
    const logoDataUrl = await fetchImageAsDataUrl(logoUrl)
    if (logoDataUrl) {
      const logoFormat = getImageFormat(logoDataUrl)
      const props = doc.getImageProperties(logoDataUrl)
      const logoHeight = 13
      const logoWidth = (props.width / props.height) * logoHeight
      const logoY = 14
      doc.addImage(logoDataUrl, logoFormat, margin, logoY, logoWidth, logoHeight)

      const textX = margin + logoWidth + 8
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(companyName, textX, logoY + 6)
      if (companyAddress) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        const addressLines = doc.splitTextToSize(companyAddress, pageWidth - textX - margin)
        doc.text(addressLines, textX, logoY + 10)
        headerBottomY = logoY + logoHeight
     } else {
       headerBottomY = logoY + logoHeight
     }
      doc.setLineWidth(0.5)
      doc.line(margin, headerBottomY + 2, pageWidth - margin, headerBottomY + 2)
      headerBottomY = headerBottomY + 2
    } else {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text(companyName, margin, 18)
      if (companyAddress) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        doc.text(companyAddress, margin, 24)
      }
      doc.setLineWidth(0.5)
      doc.line(margin, 28 + 2, pageWidth - margin, 28 + 2)
      headerBottomY = 32
    }
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(companyName, margin, 18)
    if (companyAddress) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(companyAddress, margin, 24)
    }
    doc.setLineWidth(0.5)
    doc.line(margin, 28 + 2, pageWidth - margin, 28 + 2)
    headerBottomY = 34
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('SLIP GAJI KARYAWAN', pageWidth / 2, headerBottomY + 5, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Periode ${periodText}`, pageWidth / 2, headerBottomY + 9, { align: 'center' })

  let cursorY = Math.max(headerBottomY + 14, 40)
  doc.setFontSize(10)
  doc.text(`NIK                 : ${nik}`, margin, cursorY)
  cursorY += 6
  doc.text(`Nama               : ${employee?.fullName ?? '-'}`, margin, cursorY)
  cursorY += 6
  doc.text(`Jabatan            : ${positionTitle}`, margin, cursorY)
  cursorY += 6

  const additionalInfo = Array.isArray(slip.additionalInfo) ? slip.additionalInfo : []
  const positiveComponents = additionalInfo.filter((component) => component.type !== 'DEDUCTION')
  const deductionComponents = additionalInfo.filter((component) => component.type === 'DEDUCTION')

  const earnings: Array<{ label: string; amount: number }> = []
  const pushEarning = (label: string, amount: number) => {
    if (!amount) return
    earnings.push({ label, amount })
  }

  pushEarning('Gaji Pokok', slip.baseSalary)
  pushEarning('Tunjangan', slip.allowances)
  pushEarning('Lembur', slip.overtimePay)
  pushEarning('Bonus', slip.bonuses)
  positiveComponents.forEach((component) => pushEarning(component.label, component.amount))

  const deductions: Array<{ label: string; amount: number }> = []
  const pushDeduction = (label: string, amount: number) => {
    if (!amount) return
    deductions.push({ label, amount })
  }

  pushDeduction('PPh 21', slip.pph21Withholding)
  pushDeduction('BPJS Kesehatan', slip.bpjsHealthContribution)
  pushDeduction('BPJS Ketenagakerjaan', slip.bpjsLaborContribution)
  deductionComponents.forEach((component) => pushDeduction(component.label, component.amount))

  const manualDeduction = slip.deductions
  pushDeduction('Potongan Lainnya', manualDeduction)

  const earningsXLabel = margin
  const earningsXValue = margin + 68
  const deductionsXLabel = pageWidth / 2 + 6
  const deductionsXValue = pageWidth - margin

  doc.setFont('helvetica', 'bold')
  doc.text('PENGHASILAN', earningsXLabel, cursorY)
  doc.text('POTONGAN', deductionsXLabel, cursorY)
  cursorY += 6
  const deductionY = cursorY
  doc.setFont('helvetica', 'normal')

  const renderList = (items: Array<{ label: string; amount: number }>, startY: number, labelX: number, valueX: number) => {
    let currentY = startY
    items.forEach((item) => {
      doc.text(item.label, labelX, currentY)
      doc.text(formatCurrency(item.amount), valueX, currentY, { align: 'right' })
      currentY += 6
    })
    return currentY
  }

  const earningsEndY = renderList(earnings, cursorY, earningsXLabel, earningsXValue)
  const deductionsEndY = renderList(deductions, deductionY, deductionsXLabel, deductionsXValue)

  const totalEarnings = earnings.reduce((sum, item) => sum + item.amount, 0)
  const totalDeductions = deductions.reduce((sum, item) => sum + item.amount, 0)
  const totalsY = Math.max(earningsEndY, deductionsEndY) + 2

  doc.setFont('helvetica', 'bold')
  doc.text('Total Penghasilan', earningsXLabel, totalsY)
  doc.text(formatCurrency(totalEarnings), earningsXValue, totalsY, { align: 'right' })
  doc.text('Total Potongan', deductionsXLabel, totalsY)
  doc.text(formatCurrency(totalDeductions), deductionsXValue, totalsY, { align: 'right' })

  const netBoxY = totalsY + 12
  doc.setDrawColor(0, 0, 0)
  doc.rect(margin, netBoxY - 8, pageWidth - margin * 2, 18)
  doc.setFontSize(11)
  doc.text('Penerimaan Bersih (A - B)', margin + 4, netBoxY)
  doc.text(formatCurrency(slip.netSalary), pageWidth - margin - 4, netBoxY, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(`Terbilang: ${numberToWordsID(slip.netSalary)} rupiah`, margin + 4, netBoxY + 8)

  const notesY = netBoxY + 20
  if (slip.notes) {
    doc.setFont('helvetica', 'bold')
    doc.text('Catatan:', margin, notesY)
    doc.setFont('helvetica', 'normal')
    const noteLines = doc.splitTextToSize(slip.notes, pageWidth - margin * 2)
    doc.text(noteLines, margin, notesY + 6)
  }

  const signatureY = Math.max(notesY + 10, pageHeight - 300)
  const treasurerName = settings?.treasurerName ?? '________________'
  doc.setFont('helvetica', 'normal')
  doc.text(`Jakarta, ${formatDate(slip.periodEnd)}`, pageWidth - margin, signatureY - 10, { align: 'right' })
  doc.text('Bendahara', pageWidth - margin, signatureY, { align: 'right' })
  doc.text(treasurerName, pageWidth - margin, signatureY + 20, { align: 'right' })

  doc.text('Karyawan', margin, signatureY)
  doc.text(employee?.fullName ?? '________________', margin, signatureY + 20)

  doc.save(`slip-gaji-${slip.slipNumber}.pdf`)
}

const numberToWordsID = (value: number): string => {
  if (!Number.isFinite(value) || value < 0) return 'Nol'
  const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas']

  const convert = (num: number): string => {
    if (num < 12) return satuan[num]
    if (num < 20) return `${convert(num - 10)} Belas`
    if (num < 100) return `${convert(Math.floor(num / 10))} Puluh ${convert(num % 10)}`.trim()
    if (num < 200) return `Seratus ${convert(num - 100)}`.trim()
    if (num < 1000) return `${convert(Math.floor(num / 100))} Ratus ${convert(num % 100)}`.trim()
    if (num < 2000) return `Seribu ${convert(num - 1000)}`.trim()
    if (num < 1_000_000) return `${convert(Math.floor(num / 1000))} Ribu ${convert(num % 1000)}`.trim()
    if (num < 1_000_000_000) return `${convert(Math.floor(num / 1_000_000))} Juta ${convert(num % 1_000_000)}`.trim()
    if (num < 1_000_000_000_000) return `${convert(Math.floor(num / 1_000_000_000))} Miliar ${convert(num % 1_000_000_000)}`.trim()
    if (num < 1_000_000_000_000_000) return `${convert(Math.floor(num / 1_000_000_000_000))} Triliun ${convert(num % 1_000_000_000_000)}`.trim()
    return ''
  }

  const words = convert(Math.floor(value)).replace(/\s+/g, ' ').trim()
  if (!words) return 'Nol'
  return words.charAt(0).toUpperCase() + words.slice(1)
}
