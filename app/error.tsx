'use client'
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="contenedor angosto" role="alert">
      <h1>Algo falló</h1>
      <p>Puede que el servidor se esté despertando después de un rato sin uso. Esperá unos segundos y probá otra vez.</p>
      <button className="boton" type="button" onClick={reset}>Reintentar</button>
    </div>
  )
}
