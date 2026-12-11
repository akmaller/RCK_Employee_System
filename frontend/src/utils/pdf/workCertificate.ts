import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Employee } from '@/api/types'
import type { AppSettings } from '@/api/settings'
import { resolveFileUrl } from '@/api/client'
import { formatDate } from '../format'
import type { AutoTableDoc } from './shared'
import { fetchImageAsDataUrl, getImageFormat } from './shared'

export const downloadWorkCertificatePDF = async (
  employee: Employee,
  settings?: AppSettings | null,
) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }) as AutoTableDoc
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 20
  const lineHeight = 6
  let cursorY = 34

  const companyName = settings?.applicationName?.trim() || 'Perusahaan'
  const companyDescription = settings?.applicationDescription?.trim() || ''
  const logoUrl = resolveFileUrl(settings?.logoUrl)
  const signerName =
    settings?.employmentCertificateSignerName?.trim() ||
    settings?.directorName?.trim() ||
    '________________'
  const signerPosition =
    settings?.employmentCertificateSignerPosition?.trim() || 'Direktur'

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

  if (!logoAdded) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.text(companyName, pageWidth / 2, cursorY - 16, { align: 'center' })
    if (companyDescription) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text(companyDescription, pageWidth / 2, cursorY - 10, {
        align: 'center',
        maxWidth: pageWidth - marginX * 2,
      })
    }
    doc.setLineWidth(0.4)
    doc.line(marginX, cursorY - 6, pageWidth - marginX, cursorY - 6)
  }

  const employeeName = employee.fullName || '-'
  const employeeNik = employee.nationalId || '-'
  const employeeAddress = employee.address?.trim() || '-'
  const employeePosition =
    employee.activeContract?.positionTitle?.trim() ||
    employee.position?.title?.trim() ||
    'Pegawai'
  const startDate = formatDate(employee.activeContract?.startDate ?? employee.startDate)
  const contractEndDate = employee.activeContract?.endDate
  const employmentEnded =
    typeof contractEndDate === 'string' &&
    Number.isFinite(new Date(contractEndDate).getTime()) &&
    new Date(contractEndDate).getTime() < Date.now()
  const endDate = employmentEnded ? formatDate(contractEndDate) : null
  const issueDate = formatDate(new Date().toISOString())
  const safeFileName = employeeName.replace(/\s+/g, '-').toLowerCase()

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('SURAT KETERANGAN KERJA', pageWidth / 2, cursorY + 8, { align: 'center' })

  cursorY += 20

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  const introLines = doc.splitTextToSize(
    `Yang bertanda tangan di bawah ini menerangkan bahwa:`,
    pageWidth - marginX * 2,
  )
  doc.text(introLines, marginX, cursorY)
  cursorY += introLines.length * lineHeight + 2

  autoTable(doc, {
    startY: cursorY,
    body: [
      ['Nama', employeeName],
      ['NIK', employeeNik],
      ['Alamat', employeeAddress],
      ['Jabatan', employeePosition],
      ['Mulai Bekerja', startDate],
    ],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 11,
      cellPadding: { top: 1.4, right: 2, bottom: 1.4, left: 0 },
      valign: 'top',
    },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: pageWidth - marginX * 2 - 42 },
    },
    margin: { left: marginX, right: marginX },
    didParseCell: (hookData) => {
      if (hookData.column.index === 1) {
        hookData.cell.text = [`: ${hookData.cell.text.join(' ')}`]
      }
    },
  })

  cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 8

  const paragraphs = [
    employmentEnded
      ? `${employeeName} adalah benar pernah bekerja di ${companyName} sebagai ${employeePosition} sejak ${startDate} sampai dengan ${endDate}.`
      : `${employeeName} adalah benar pegawai ${companyName} dan tercatat aktif bekerja sebagai ${employeePosition} sejak ${startDate} sampai dengan surat ini diterbitkan.`,
    'Surat keterangan kerja ini dibuat untuk dipergunakan sebagaimana mestinya dan agar dapat menjadi bahan keterangan yang sah sesuai kebutuhan pegawai yang bersangkutan.',
  ]

  paragraphs.forEach((paragraph) => {
    const lines = doc.splitTextToSize(paragraph, pageWidth - marginX * 2)
    doc.text(lines, marginX, cursorY)
    cursorY += lines.length * lineHeight + 3
  })

  const signatureY = Math.min(Math.max(cursorY + 12, pageHeight - 78), pageHeight - 56)
  const signatureX = pageWidth - marginX - 38

  doc.text(`Jakarta, ${issueDate}`, signatureX, signatureY, { align: 'center' })
  doc.text(signerPosition, signatureX, signatureY + lineHeight * 2, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.text(signerName, signatureX, signatureY + lineHeight * 7, { align: 'center' })

  doc.save(`surat-keterangan-kerja-${safeFileName}.pdf`)
}
