import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Te llaman · aviso de turno accesible', template: '%s · Te llaman' },
  description: 'Cuando te llaman en la guardia, el CAPS o el banco, tu celular vibra, destella y te dice a qué box ir. Sin depender del altavoz.',
  appleWebApp: { capable: true, title: 'Te llaman', statusBarStyle: 'black-translucent' },
  referrer: 'no-referrer',
}

export const viewport: Viewport = {
  themeColor: '#0b4dbb',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body>
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        <header className="barra">
          <div className="contenedor">
            <Link href="/" className="logo"><span aria-hidden="true">📳</span> Te llaman</Link>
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
