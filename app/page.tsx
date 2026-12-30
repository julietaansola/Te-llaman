import Link from 'next/link'
import { Numerito } from './Numerito'

export default function Inicio() {
  return (
    <div className="contenedor">
      <div className="portada">
        <div>
          <h1>Que nadie pierda su turno por no escuchar el llamado.</h1>
          <p className="lead">
            En muchas guardias, CAPS, oficinas y bancos todavía llaman por voz o por altavoz. Si tenés hipoacusia,
            si sos una persona mayor o si la sala es ruidosa, te pueden llamar y no enterarte.
          </p>
        </div>
        <Numerito pose="saludar" texto="vos" />
      </div>
      <div className="grilla" role="list">
        <div className="dato" role="listitem">
          <span className="valor" aria-hidden="true">1</span>
          <strong>Escaneás el QR</strong> de la sala de espera y sacás tu número. No hay que instalar nada ni crear cuenta.
        </div>
        <div className="dato" role="listitem">
          <span className="valor" aria-hidden="true">2</span>
          <strong>Esperás con tu número a la vista.</strong> Tu celular te muestra cuántas personas tenés adelante.
        </div>
        <div className="dato" role="listitem">
          <span className="valor" aria-hidden="true">3</span>
          <strong>Cuando te llaman,</strong> la pantalla te indica el destino en grande. Si el dispositivo lo permite, también vibra. Por ejemplo, <em>“Andá al Box 3”</em>.
        </div>
      </div>
      <h2>¿Trabajás en una sala de espera?</h2>
      <p>
        Creá tu sala en un minuto, imprimí el cartel con el QR y llamá a cada persona desde el panel, en la computadora
        o en el celular. No necesitás pantallas ni tótems. Es gratis y de código abierto.
      </p>
      <div className="fila">
        <Link className="boton" href="/ingresar">Crear mi sala de espera</Link>
        <Link className="boton secundario" href="/panel">Ir al panel</Link>
      </div>
      <h2>Accesible desde el diseño</h2>
      <ul>
        <li>Aviso visual, vibración en dispositivos compatibles y sonido opcional. Podés apagar el destello.</li>
        <li>Letra grande, alto contraste y modo oscuro automático. Funciona con lector de pantalla.</li>
        <li>No pedimos nombre ni documento. El número es tuyo y nadie más ve tus datos.</li>
      </ul>
    </div>
  )
}
