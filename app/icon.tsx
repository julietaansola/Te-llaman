import { ImageResponse } from 'next/og'

export const size = { width: 512, height: 512 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b4dbb', borderRadius: 96 }}>
        <div style={{ width: 300, height: 300, borderRadius: 150, background: '#ffd400', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 180, fontWeight: 900, color: '#0b1b2b' }}>!</div>
      </div>
    ),
    size,
  )
}
