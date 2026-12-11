import { jsPDF } from 'jspdf'
import type { Contract } from '@/api/types'
import type { AppSettings } from '@/api/settings'
import { formatCurrency, formatDate } from '../format'
import { resolveFileUrl } from '@/api/client'
import type { AutoTableDoc } from './shared'
import { fetchImageAsDataUrl, getImageFormat } from './shared'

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
  doc.text(`Nomor: ${contract.contractCode || 'PKWT/___/____'}`, pageWidth / 2, cursorY + 14, { align: 'center' })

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
