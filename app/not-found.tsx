import Link from 'next/link'
import { Numerito } from './Numerito'
export default function NoEncontrado() {
  return (
    <div className="contenedor angosto">
      <Numerito pose="serio" />
      <h1>No encontramos esta página</h1>
      <p>Si buscabas tu número, volvé a escanear el QR de la sala de espera.</p>
      <Link className="boton" href="/">Ir al inicio</Link>
    </div>
  )
}
