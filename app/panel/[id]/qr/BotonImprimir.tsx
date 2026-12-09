'use client'
export default function BotonImprimir() {
  return <p className="no-imprimir"><button className="boton" type="button" onClick={() => window.print()}>Imprimir cartel</button></p>
}
