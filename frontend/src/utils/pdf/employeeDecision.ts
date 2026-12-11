import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Contract } from '@/api/types'
import type { AppSettings } from '@/api/settings'
import { formatDate } from '../format'
import { resolveFileUrl } from '@/api/client'
import type { AutoTableDoc } from './shared'
import { fetchImageAsDataUrl, getImageFormat } from './shared'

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
  doc.text('Ditetapkan di Jakarta', signatureCenterX, signatureY, { align: 'center' })
  doc.text(`Pada tanggal ${startDate}`, signatureCenterX, signatureY + lineHeight, { align: 'center' })
  doc.text('Direktur', signatureCenterX, signatureY + lineHeight * 4, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.text(directorName, signatureCenterX, signatureY + lineHeight * 8, { align: 'center' })

  doc.save(`surat-keputusan-pengangkatan-${safeFileName}.pdf`)
}
