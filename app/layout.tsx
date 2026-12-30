import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import localFont from 'next/font/local'
import { Logotipo, Numerito } from './Numerito'
import './globals.css'

// Se sirve desde la propia app: no se pide a un tercero (Gabarito, licencia OFL).
const gabarito = localFont({ src: './fuentes/gabarito.woff2', weight: '400 900', variable: '--gabarito', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Te llaman · aviso de turno accesible', template: '%s · Te llaman' },
  description: 'Cuando te llaman en la guardia, el CAPS o el banco, tu celular vibra, destella y te dice a qué box ir. Sin depender del altavoz.',
  appleWebApp: { capable: true, title: 'Te llaman', statusBarStyle: 'default' },
  referrer: 'no-referrer',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fff9ea' },
    { media: '(prefers-color-scheme: dark)', color: '#17130f' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={gabarito.variable}>
      <body>
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        <header className="barra">
          <div className="contenedor">
            <Link href="/" className="logo" aria-label="Te llaman, inicio"><Numerito pose="cara" /><Logotipo /></Link>
            <nav aria-label="Principal"><Link href="/panel">Panel del personal</Link></nav>
          </div>
        </header>
        <main id="contenido" tabIndex={-1}>{children}</main>
        <footer className="pie">
          <div className="contenedor">
            <p>Te llaman es software libre (licencia MIT). Hecho para que nadie pierda su turno por no escuchar el llamado.</p>
          </div>
        </footer>
      </body>
    </html>
  )
}
