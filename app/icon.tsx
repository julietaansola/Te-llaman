import { ImageResponse } from 'next/og'
import { icono } from '@/lib/numerito'

export const size = { width: 512, height: 512 }
export const contentType = 'image/png'

export default function Icon() {
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(icono(512, 130))}`
  return new ImageResponse(<img src={src} width={512} height={512} alt="" />, size)
}
