import dayjs from 'dayjs'
import 'dayjs/locale/id'

dayjs.locale('id')

export const formatDate = (value?: string | null, format = 'DD MMM YYYY') => {
  if (!value) return '-'
  return dayjs(value).format(format)
}

export const formatCurrency = (value: number, currency = 'IDR') => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value)
}

export const toISOStringDate = (value: string | Date) => {
  return dayjs(value).toISOString()
}

export const toInputDate = (value?: string | Date | null) => {
  if (!value) return ''
  return dayjs(value).format('YYYY-MM-DD')
}
