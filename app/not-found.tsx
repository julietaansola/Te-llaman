import Link from 'next/link'
export default function NoEncontrado() {
  return (
    <div className="contenedor angosto">
      <h1>No encontramos esta página</h1>
      <p>Si buscabas tu número, volvé a escanear el QR de la sala de espera.</p>
      <Link className="boton" href="/">Ir al inicio</Link>
    </div>
  )
}
