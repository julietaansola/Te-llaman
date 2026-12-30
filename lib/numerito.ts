// El numerito: el papelito del turno, hecho personaje. Un solo dibujo para la app, el ícono, la demo y el README.
// Las líneas se pintan con el color del texto, así acompañan el modo oscuro y el destello del llamado.

export type Pose = 'leer' | 'correr' | 'saludar' | 'serio' | 'cara'

/** `texto` es el color del texto que lo rodea; los demás son fijos. */
export type Color = 'texto' | 'tinta' | 'papel' | 'rojo' | 'rubor'

export interface Pieza {
  d: string
  relleno?: Color
  linea?: Color
  ancho?: number
  mover?: string
}

export interface Dibujo { viewBox: string; piezas: Pieza[] }

export const COLORES: Record<Exclude<Color, 'texto'>, string> = {
  tinta: '#17130F',
  papel: '#FFFDF5',
  rojo: '#FF5A36',
  rubor: '#FFB7A3',
}

const CUERPO = 'M-176 -232C-170 -239 -169 -249 -158 -254C-132 -267 -53 -261 0 -260C53 -259 132 -263 158 -250C169 -244 172 -240 176 -228C186 -198 175 -111 174 -52C165 -47 150 -45 146 -38C142 -32 143 -20 147 -14C152 -7 166 -5 175 0C177 30 180 59 180 90C180 124 177 161 176 196L136 232L98 198L58 236L20 200L-20 238L-58 200L-98 236L-138 198L-178 230C-179 183 -183 132 -182 90C-181 57 -177 30 -175 0C-166 -5 -152 -7 -147 -14C-143 -20 -142 -32 -146 -38C-150 -45 -165 -47 -174 -52C-175 -85 -178 -119 -178 -150C-178 -179 -177 -205 -176 -232Z'
const ZAPATO = 'M-26 -18C-19 -25 1 -25 10 -22C17 -19 19 -10 26 -6C35 -1 54 -4 62 2C68 7 73 17 72 22C71 27 63 31 54 34C38 39 -7 41 -20 34C-27 30 -30 23 -32 16C-34 7 -33 -12 -26 -18Z'
const LIBRO = 'M0 120C-17 113 -32 102 -50 98C-71 93 -106 92 -118 96C-123 98 -126 99 -128 104C-134 117 -132 177 -126 190C-124 195 -121 196 -116 198C-104 202 -70 192 -50 196C-32 199 -17 209 0 216C17 209 32 199 50 196C70 192 104 202 116 198C121 196 124 195 126 190C132 177 134 117 128 104C126 99 123 98 118 96C106 92 71 93 50 98C32 102 17 113 0 120Z'
const BOCA = 'M-36 94C-30 86 -10 88 4 88C18 88 40 84 46 92C52 100 44 125 36 136C29 146 15 156 4 156C-7 156 -21 147 -28 138C-35 128 -42 102 -36 94Z'

// Trazos de cada signo en una caja de 150 de alto: [ancho, camino].
const SIGNOS: Record<string, [number, string]> = {
  '0': [92, 'M46 0C59 0 80 17 88 30C95 43 93 62 92 78C91 95 89 118 80 130C72 141 56 151 44 150C32 149 17 137 10 126C2 113 0 93 0 76C0 58 3 35 12 22C20 11 34 0 46 0Z'],
  '1': [46, 'M0 36C9 31 19 26 26 20C33 14 38 7 44 0C45 25 46 50 46 75C46 100 45 125 44 150'],
  '2': [90, 'M4 38C9 28 10 14 18 8C26 2 40 -1 50 0C61 1 77 9 82 18C87 27 86 41 82 52C77 66 62 81 50 96C36 113 19 131 4 148L90 146'],
  '3': [88, 'M6 16C17 11 28 1 40 0C53 -1 74 5 80 14C86 22 84 41 78 50C71 60 50 62 36 68C51 73 74 74 82 84C89 93 92 109 88 120C84 132 68 146 56 150C45 154 30 152 20 148C11 144 7 135 0 128'],
  '4': [98, 'M66 0C44 35 -4 91 0 104C1 109 7 109 14 110C30 113 70 107 98 106M76 62L72 150'],
  '5': [88, 'M80 4L14 2L8 64C20 61 32 53 44 54C57 55 75 64 82 74C88 83 89 98 86 110C83 123 73 140 62 146C52 152 35 151 24 148C14 145 8 136 0 130'],
  '6': [86, 'M70 2C56 15 39 25 28 40C17 56 6 78 4 96C3 111 6 129 14 138C21 146 37 151 48 150C60 149 76 140 82 130C87 121 88 105 84 96C79 86 65 76 54 74C44 72 30 78 22 84C14 90 10 103 4 112'],
  '7': [88, 'M0 6C15 4 29 1 44 0C59 -1 83 -6 88 2C95 13 66 49 58 74C50 99 46 125 40 150'],
  '8': [90, 'M46 66C35 58 17 55 12 46C7 38 7 22 12 14C17 6 35 0 46 0C57 0 75 6 80 14C85 22 83 38 78 46C73 55 57 59 46 66C34 74 14 82 8 94C2 105 0 123 6 132C12 142 32 150 46 150C60 150 82 142 88 132C93 123 90 105 84 94C77 82 59 74 46 66Z'],
  '9': [86, 'M82 46C73 55 65 71 54 74C43 77 27 73 18 66C9 59 1 44 2 34C3 24 14 9 24 4C34 -1 52 -3 62 2C72 7 81 20 84 32C88 48 82 73 76 92C70 112 56 131 46 150'],
  'v': [78, 'M0 44C7 61 14 78 20 94C26 110 32 125 38 140C45 123 53 107 60 90C67 74 72 58 78 42'],
  'o': [80, 'M40 42C52 41 71 55 78 66C84 77 85 96 80 108C75 121 57 141 44 142C32 143 13 130 6 118C-1 106 -2 85 4 72C10 59 28 43 40 42Z'],
  's': [72, 'M70 56C62 51 55 43 46 42C36 41 19 45 14 52C10 58 10 72 14 78C19 85 36 85 46 90C55 95 70 100 72 108C74 115 68 128 62 134C55 140 42 143 32 142C21 141 11 133 0 128'],
}

const LOGO = 'M27 22C27 47 26 73 26 97C27 119 25 145 31 161C35 173 42 186 50 188C58 190 67 181 76 177M-2 85C9 83 20 81 32 79C43 77 55 74 67 72M127 133C139 133 151 133 163 131C175 130 192 131 197 124C202 118 198 98 192 90C187 81 174 74 164 74C153 75 138 86 131 96C124 107 121 125 123 139C124 153 132 172 141 180C149 186 162 189 171 187C181 186 190 175 200 169M313 5C313 34 313 62 313 92C314 125 317 159 319 193M382 -2C381 27 378 55 377 85C376 118 377 152 377 186M511 109C501 99 492 80 480 78C470 77 453 89 445 99C438 109 433 125 434 139C434 154 442 179 452 185C460 190 475 187 484 182C495 176 501 158 509 147M514 80C513 98 511 117 511 136C511 154 513 173 514 192M563 85C564 103 566 121 567 139C568 158 567 176 567 195M568 126C575 112 580 88 589 84C597 81 609 86 615 93C624 101 625 121 627 137C629 154 628 174 628 193M628 123C635 110 640 86 649 82C656 79 669 84 675 90C684 99 685 119 688 135C691 152 689 172 690 191M817 105C806 95 797 76 785 75C775 74 758 86 751 97C743 107 739 123 740 137C741 151 749 176 759 182C767 187 782 184 791 178C801 172 807 155 816 143M819 76C819 95 817 113 817 132C817 151 819 169 821 188M870 83C871 101 873 119 873 137C874 155 873 174 872 193M874 126C883 111 891 84 902 81C910 79 923 87 930 95C938 105 939 124 941 140C943 156 942 174 942 191'

const elipse = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
const trazo = (d: string, ancho = 22, linea: Color = 'texto'): Pieza => ({ d, linea, ancho })
const mancha = (d: string, relleno: Color): Pieza => ({ d, relleno })
const contorno = (d: string, relleno: Color, mover?: string): Pieza => ({ d, relleno, linea: 'texto', ancho: 15, mover })
const mano = (x: number, y: number) => contorno(elipse(x, y, 25, 26), 'papel')
const rubor = (y: number, x = 108) => mancha(elipse(-x, y, 21, 13) + elipse(x, y, 21, 13), 'rubor')

/** El número (o "vos") a mano, centrado en la cabecera del papelito y achicado si no entra. */
export function escribir(texto: string): Pieza[] {
  const signos = [...texto].map((c) => SIGNOS[c])
  // Si un signo no está dibujado, el papelito queda en blanco: mejor sin número que con un número incompleto.
  if (!signos.length || !signos.every((s) => s !== undefined)) return []
  const aire = 46
  const ancho = signos.reduce((suma, [w]) => suma + w, 0) + aire * (signos.length - 1)
  const escala = Math.min(0.94, 236 / ancho)
  let x = (-ancho * escala) / 2
  const y = -146 - 75 * escala
  return signos.map(([w, d]) => {
    const pieza: Pieza = { d, linea: 'tinta', ancho: 34, mover: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${escala.toFixed(3)})` }
    x += (w + aire) * escala
    return pieza
  })
}

const troquel = trazo('M-122 -26h20m17 0h20m17 0h20m17 0h20m17 0h20m17 0h20m17 0h20', 9, 'tinta')
const cuerpo: Pieza = { d: CUERPO, relleno: 'papel', linea: 'texto', ancho: 22 }
const chispas = trazo('M300 -122L326 -146M312 -84L346 -88M262 -126L268 -160', 18)
const ojos = mancha(elipse(-60, 44, 13, 18) + elipse(60, 42, 13, 18), 'tinta')

const parado = [
  trazo('M-72 205C-73 220 -74 235 -74 250C-74 264 -71 278 -70 292M70 205C71 220 72 235 72 250C72 264 69 278 68 292'),
  contorno(ZAPATO, 'rojo', 'translate(-74 300) scale(-1 1)'),
  contorno(ZAPATO, 'rojo', 'translate(72 300)'),
]

/** Dibuja al numerito en una pose, con `texto` escrito en el papelito. */
export function numerito(pose: Pose, texto = ''): Dibujo {
  const papel = [cuerpo, troquel, ...escribir(texto)]
  switch (pose) {
    case 'leer': // esperando el turno
      return {
        viewBox: '-240 -285 480 635',
        piezas: [
          ...parado, ...papel,
          trazo('M-88 36C-84 40 -81 45 -76 47C-73 49 -69 51 -65 51C-61 51 -57 49 -54 47C-49 45 -46 40 -42 36M42 36C46 40 49 45 54 47C57 49 61 51 65 51C69 51 73 49 76 47C81 45 84 40 88 36M-20 62C-17 65 -14 69 -10 71C-7 73 -3 74 0 74C3 74 7 73 10 71C14 69 17 65 20 62', 16, 'tinta'),
          rubor(72, 104),
          trazo('M-178 70C-190 87 -217 106 -214 120C-211 136 -171 147 -150 160M178 70C190 87 217 106 214 120C211 136 171 147 150 160'),
          contorno(LIBRO, 'rojo'),
          trazo('M0 124L0 212', 10, 'tinta'),
          trazo('M-98 130C-85 130 -72 128 -60 130C-49 132 -39 138 -28 142M-98 156C-85 156 -72 154 -60 156C-49 158 -39 164 -28 168M98 130C85 130 72 128 60 130C49 132 39 138 28 142M98 156C85 156 72 154 60 156C49 158 39 164 28 168', 9, 'papel'),
          mano(-134, 160), mano(134, 160),
        ],
      }
    case 'correr': // lo llamaron
      return {
        viewBox: '-365 -285 730 640',
        piezas: [
          trazo('M-66 196C-79 218 -88 249 -104 262C-117 272 -135 276 -150 274C-166 272 -181 258 -196 250M78 205C95 217 123 224 130 240C137 256 125 280 122 300M-176 60C-196 68 -222 90 -236 84C-250 79 -253 48 -262 30'),
          contorno(ZAPATO, 'rojo', 'translate(-216 240) rotate(72)'),
          contorno(ZAPATO, 'rojo', 'translate(130 308) rotate(-14)'),
          mano(-264, 12), ...papel, ojos,
          mancha(BOCA, 'tinta'), mancha(elipse(4, 138, 19, 11), 'rojo'), rubor(96, 112),
          trazo('M178 40C198 31 224 29 238 14C252 -1 254 -30 262 -52'), mano(266, -72), chispas,
          trazo('M-330 -120L-236 -120M-352 -60L-262 -60M-326 120L-262 120', 18),
        ],
      }
    case 'saludar':
      return {
        viewBox: '-265 -285 630 635',
        piezas: [
          ...parado, ...papel, ojos, trazo('M-36 64C-31 71 -28 79 -22 84C-16 89 -7 92 0 92C7 92 16 87 22 82C28 77 30 67 34 60', 18, 'tinta'), rubor(76),
          trazo('M-180 30C-195 41 -219 48 -226 62C-232 75 -223 95 -222 112M178 40C198 31 224 29 238 14C252 -1 254 -30 262 -52'), mano(-220, 122), mano(266, -72), chispas,
        ],
      }
    case 'serio': // ausente o cancelado: sin festejo
      return {
        viewBox: '-265 -285 530 635',
        piezas: [
          ...parado, ...papel, ojos, trazo('M-24 84C-16 83 -8 80 0 80C8 80 16 83 24 84', 16, 'tinta'),
          trazo('M-180 30C-195 41 -219 48 -226 62C-232 75 -223 95 -222 112'), { ...trazo('M-180 30C-195 41 -219 48 -226 62C-232 75 -223 95 -222 112'), mover: 'scale(-1 1)' }, mano(-220, 122), mano(220, 122),
        ],
      }
    case 'cara': // versión chica: ícono y encabezado
      return {
        viewBox: '-205 -285 410 550',
        piezas: [
          { ...cuerpo, ancho: 40 },
          mancha(elipse(-62, -60, 22, 30) + elipse(62, -60, 22, 30), 'tinta'),
          trazo('M-50 26C-40 60 -18 68 0 68C18 68 40 60 50 26', 34, 'tinta'),
        ],
      }
  }
}

/** "te llaman" en letra manuscrita. Con `aviso`, "¡te llaman!". */
export function logotipo(aviso = false): Dibujo {
  return aviso
    ? { viewBox: '-82 -20 1118 254', piezas: [trazo(LOGO + 'M-52 218L-54 112M-54 64L-54 63M1002 6L996 132M994 188L994 189', 31)] }
    : { viewBox: '-18 -20 984 236', piezas: [trazo(LOGO, 31)] }
}

const hex = (c: Color, texto: string) => (c === 'texto' ? texto : COLORES[c])

/** El mismo dibujo como SVG de texto, para el ícono y los archivos estáticos. */
export function piezasSvg(piezas: Pieza[], texto = 'currentColor'): string {
  return piezas.map((p) =>
    `<path d="${p.d}" fill="${p.relleno ? hex(p.relleno, texto) : 'none'}"`
    + (p.linea ? ` stroke="${hex(p.linea, texto)}" stroke-width="${p.ancho}" stroke-linecap="round" stroke-linejoin="round"` : '')
    + (p.mover ? ` transform="${p.mover}"` : '') + '/>').join('')
}

export function svg({ viewBox, piezas }: Dibujo, texto?: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${piezasSvg(piezas, texto)}</svg>`
}

/** Ícono cuadrado. `escala` deja margen para el recorte circular de algunos celulares. */
export function icono(lado: number, radio = 0, escala = 0.78): string {
  const cara = piezasSvg(numerito('cara').piezas, COLORES.tinta)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 700 700">`
    + `<rect width="700" height="700" rx="${radio}" fill="#FFD400"/><g transform="translate(350 358) rotate(-6) scale(${(escala * 700 / 550).toFixed(3)}) translate(0 10)">${cara}</g></svg>`
}

/** Archivos estáticos de la marca. Los escribe `npm run marca`. */
export function archivos(): Record<string, string> {
  const grupo = (d: Dibujo, mover: string) => `<g transform="${mover}">${piezasSvg(d.piezas, COLORES.tinta)}</g>`
  const abrir = (vb: string, titulo: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${titulo}">`
  return {
    'demo/marca/icono.svg': icono(64, 130),
    'demo/marca/vos.svg': svg(numerito('saludar', 'vos'), COLORES.tinta),
    'demo/marca/logo.svg': abrir('0 0 1310 330', 'Te llaman')
      + grupo(numerito('cara'), 'translate(125 172) scale(.58)') + grupo(logotipo(), 'translate(320 70)') + '</svg>',
    'docs/marca/portada.svg': abrir('0 0 1600 640', '¡Te llaman! El numerito, un papelito de turno, sale corriendo')
      + '<rect width="1600" height="640" rx="48" fill="#FFD400"/>'
      + grupo(numerito('correr', '47'), 'translate(370 300) scale(.78)') + grupo(logotipo(true), 'translate(735 232) scale(.74)') + '</svg>',
  }
}
