'use client'
import { useEffect, useState } from 'react'

type Llamado = { numero: number; box: string; llamado_at: string }

/** Para una tele o monitor que ya tenga la sala: muestra el último llamado en grande. Opcional. */
export default function Pantalla({ slug, nombre }: { slug: string; nombre: string }) {
  const [llamados, setLlamados] = useState<Llamado[]>([])
  const [destello, setDestello] = useState(false)
  useEffect(() => {
    let ultimo = ''
    const traer = async () => {
      try {
        const r = await fetch(`/api/sala/${slug}`, { cache: 'no-store' })
        if (!r.ok) return
        const d = (await r.json()) as { llamados: Llamado[] }
        const clave = d.llamados[0] ? `${d.llamados[0].numero}-${d.llamados[0].llamado_at}` : ''
        if (ultimo && clave && clave !== ultimo) { setDestello(true); setTimeout(() => setDestello(false), 4000) }
        ultimo = clave
        setLlamados(d.llamados)
      } catch { /* reintenta en el próximo ciclo */ }
    }
    traer()
    const id = setInterval(traer, 3000)
    return () => clearInterval(id)
  }, [slug])
  const [actual, ...anteriores] = llamados
  return (
    <div className={`tv ${destello ? 'llamado-pantalla parpadea' : ''}`} style={destello ? { position: 'relative' } : undefined}>
      <h1>{nombre}</h1>
      <div role="status" aria-live="assertive">
        {actual ? <p className="actual">Turno {actual.numero} → {actual.box}</p> : <p style={{ fontSize: '2.5rem' }}>Todavía no se llamó a nadie.</p>}
      </div>
      {anteriores.length > 0 && (
        <>
          <h2>Llamados antes</h2>
          <ol>{anteriores.map((l) => <li key={l.llamado_at}>Turno {l.numero} → {l.box}</li>)}</ol>
        </>
      )}
      <p style={{ fontSize: '1.6rem' }}>¿No escuchás bien? Escaneá el QR de la sala: te avisamos en el celular.</p>
    </div>
  )
}
