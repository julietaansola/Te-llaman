import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b4dbb', borderRadius: 0 }}>
        <div style={{ width: 110, height: 110, borderRadius: 55, background: '#ffd400', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 70, fontWeight: 900, color: '#0b1b2b' }}>!</div>
      </div>
    ),
    size,
  )
}
