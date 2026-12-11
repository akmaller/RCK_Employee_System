import dayjs from 'dayjs'
import 'dayjs/locale/id'

dayjs.locale('id')

const DEFAULT_CURRENCY_CODE = 'IDR'
const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/

export const normalizeCurrencyCode = (currency?: string | null) => {
  if (!currency) return DEFAULT_CURRENCY_CODE

  const trimmed = currency.trim().toUpperCase()
  if (CURRENCY_CODE_PATTERN.test(trimmed)) {
    return trimmed
  }

  const embeddedCode = trimmed.match(/[A-Z]{3}/)?.[0]
  return embeddedCode && CURRENCY_CODE_PATTERN.test(embeddedCode)
    ? embeddedCode
    : DEFAULT_CURRENCY_CODE
}

export const formatDate = (value?: string | null, format = 'DD MMM YYYY') => {
  if (!value) return '-'
  return dayjs(value).format(format)
}

export const formatCurrency = (value: number, currency = 'IDR') => {
  const normalizedCurrency = normalizeCurrencyCode(currency)
  const safeValue = Number.isFinite(value) ? value : 0

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: normalizedCurrency,
    maximumFractionDigits: 0,
  }).format(safeValue)
}

export const toISOStringDate = (value: string | Date) => {
  return dayjs(value).toISOString()
}

export const toInputDate = (value?: string | Date | null) => {
  if (!value) return ''
  return dayjs(value).format('YYYY-MM-DD')
}
