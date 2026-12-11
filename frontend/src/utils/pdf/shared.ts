import { jsPDF } from 'jspdf'

export type AutoTableDoc = jsPDF & {
  lastAutoTable?: {
    finalY: number
  }
}

export const getImageFormat = (dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' => {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp)/i)
  if (!match) return 'PNG'
  const format = match[1].toUpperCase()
  if (format === 'JPG') return 'JPEG'
  return format as 'PNG' | 'JPEG' | 'WEBP'
}

export const fetchImageAsDataUrl = async (url: string): Promise<string | null> => {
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
