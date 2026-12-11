import { jsPDF } from 'jspdf'
import type { SalarySlip } from '@/api/types'
import type { AppSettings } from '@/api/settings'
import { formatCurrency, formatDate } from '../format'
import { resolveFileUrl } from '@/api/client'
import type { AutoTableDoc } from './shared'
import { fetchImageAsDataUrl, getImageFormat } from './shared'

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
      doc.line(margin, 30, pageWidth - margin, 30)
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
    doc.line(margin, 30, pageWidth - margin, 30)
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
  pushDeduction('Potongan Lainnya', slip.deductions)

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
