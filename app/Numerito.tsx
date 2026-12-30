import { COLORES, logotipo, numerito, type Color, type Dibujo, type Pose } from '@/lib/numerito'

const pintar = (c?: Color) => (!c ? 'none' : c === 'texto' ? 'currentColor' : COLORES[c])

/** Siempre decorativo: quien lo usa escribe al lado el mismo dato como texto. */
function Svg({ dibujo, className }: { dibujo: Dibujo; className: string }) {
  // Con tamaño propio: si el CSS no llega a cargar, el dibujo no tapa el aviso.
  const [, , ancho, alto] = dibujo.viewBox.split(' ').map(Number)
  return (
    <svg className={className} viewBox={dibujo.viewBox} width={Math.round((48 * ancho!) / alto!)} height={48} aria-hidden="true" focusable="false">
      {dibujo.piezas.map((p, i) => (
        <path key={i} d={p.d} fill={pintar(p.relleno)} stroke={pintar(p.linea)} strokeWidth={p.ancho}
          strokeLinecap="round" strokeLinejoin="round" transform={p.mover} />
      ))}
    </svg>
  )
}

export function Numerito({ pose, texto }: { pose: Pose; texto?: string }) {
  return <Svg dibujo={numerito(pose, texto)} className={`numerito ${pose}`} />
}

export function Logotipo({ aviso }: { aviso?: boolean }) {
  return <Svg dibujo={logotipo(aviso)} className="logotipo" />
}
