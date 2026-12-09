'use client'
import { useState } from 'react'
import { generarClave, revocarClave } from './actions'

export default function ConexionSistema({ sedeId, slug, origen, pista }: { sedeId: string; slug: string; origen: string; pista: string | null }) {
  const [clave, setClave] = useState<string | null>(null)
  const [activa, setActiva] = useState(Boolean(pista))
  const [pistaActual, setPista] = useState(pista)
  const [error, setError] = useState('')
  const [copiado, setCopiado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const base = `${origen}/api/v1/salas/${slug}`
  const k = clave ?? 'tl_TU_CLAVE'

  async function nueva() {
    if (activa && !window.confirm('La clave actual va a dejar de funcionar. ¿Generar una nueva?')) return
    setOcupado(true); setError('')
    const r = await generarClave(sedeId)
    setOcupado(false)
    if (r.error || !r.clave) { setError(r.error ?? 'Error'); return }
    setClave(r.clave); setActiva(true); setPista(r.clave.slice(-4))
  }
  async function revocar() {
    if (!window.confirm('Los sistemas conectados van a dejar de poder llamar. ¿Desactivar la clave?')) return
    const r = await revocarClave(sedeId)
    if (r.error) { setError(r.error); return }
    setClave(null); setActiva(false); setPista(null)
  }
  async function copiar(texto: string, que: string) {
    try { await navigator.clipboard.writeText(texto); setCopiado(que) } catch { setCopiado('') }
  }

  const ejemplos = [
    { titulo: 'Llamar a la próxima persona', cmd: `curl -X POST ${base}/siguiente \\\n  -H "Authorization: Bearer ${k}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"box": "Box 3"}'` },
    { titulo: 'Llamar a un número puntual', cmd: `curl -X POST ${base}/turnos/14 \\\n  -H "Authorization: Bearer ${k}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"accion": "llamar", "box": "Box 3"}'` },
    { titulo: 'Sacar un número desde recepción', cmd: `curl -X POST ${base}/turnos \\\n  -H "Authorization: Bearer ${k}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"alias": "Ana", "aviso_visual": true}'` },
  ]

  return (
    <details className="tarjeta">
      <summary><h2 style={{ display: 'inline', fontSize: '1.2rem' }}>Conectar con el sistema del consultorio</h2></summary>
      <p>Con una clave, el software que ya usan (o una automatización, o un botón) puede sacar números y llamar sin abrir este panel. La clave sirve solo para esta sala.</p>
      {activa && !clave && <p>Hay una clave activa que termina en <strong>…{pistaActual}</strong>.</p>}
      {clave && (
        <div className="aviso ok" role="status">
          <p><strong>Tu clave nueva.</strong> Copiala ahora: por seguridad no la vamos a volver a mostrar.</p>
          <p style={{ wordBreak: 'break-all', fontFamily: 'ui-monospace, monospace', fontSize: '1rem' }}>{clave}</p>
          <button className="boton secundario" type="button" onClick={() => copiar(clave, 'clave')}>{copiado === 'clave' ? 'Copiada ✔' : 'Copiar clave'}</button>
        </div>
      )}
      <div role="alert">{error && <p className="aviso error">{error}</p>}</div>
      <p className="fila">
        <button className="boton" type="button" onClick={nueva} disabled={ocupado}>{activa ? 'Generar una clave nueva' : 'Generar clave'}</button>
        {activa && <button className="boton peligro" type="button" onClick={revocar}>Desactivar la clave</button>}
      </p>
      <h3>Ejemplos listos para copiar</h3>
      {ejemplos.map((e) => (
        <div key={e.titulo}>
          <p style={{ marginBottom: '.25rem' }}><strong>{e.titulo}</strong></p>
          <pre style={{ overflowX: 'auto', background: 'var(--fondo)', padding: '.75rem', borderRadius: 8, fontSize: '.85rem' }}><code>{e.cmd}</code></pre>
          <button className="boton secundario" type="button" style={{ minHeight: 44 }} onClick={() => copiar(e.cmd, e.titulo)}>{copiado === e.titulo ? 'Copiado ✔' : 'Copiar'}</button>
        </div>
      ))}
      <p>La referencia completa está en el archivo <code>docs/api.md</code> del repositorio.</p>
    </details>
  )
}
