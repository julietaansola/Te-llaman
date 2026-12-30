import { ImageResponse } from 'next/og'
import { icono } from '@/lib/numerito'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

// iOS redondea las esquinas por su cuenta.
export default function AppleIcon() {
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(icono(180))}`
  return new ImageResponse(<img src={src} width={180} height={180} alt="" />, size)
}
