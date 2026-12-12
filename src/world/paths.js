import { LANDSCAPE_PATHS } from './landscape-layout.js'

// Vier Wege fuehren vom Startplateau weg. Jede Station liegt an genau einem
// davon, damit man einen Strang zu Ende fahren kann, ohne etwas zu verpassen.
export const TRAILS = {
  career: {
    // KARRIERE statt PROFIL & CODE: am Startplatz war nicht klar, dass dort
    // LinkedIn und GitHub liegen – "Profil" las sich wie ein Nutzerkonto.
    label: 'KARRIERE',
    color: '#346782',
    markerColor: 0x527f99,
    // Vom Wegweiser hangab zur Huette, vorn an der Werkbank vorbei, und
    // dann nach Norden bis zur Talstation des Zauberteppichs.
    path: [[7, 27], [13, 29], [19, 34], [25, 35], [30, 28], [31, 19]],
  },
  social: {
    label: 'KONTAKT & GIPFEL',
    color: '#935976',
    markerColor: 0xa16d87,
    // Nach Norden zum Telefon, dann nordwestlich zur Talstation des Lifts.
    // Die Reihe endet am freien Vorplatz; zum Gipfel geht es mit dem Lift.
    path: [[0, 20], [1, 8], [0, -2], [-9, -4], [-19, -4], [-29, -6], [-34, -4]],
  },
  // Vierter Weg: nach Nordosten ins Sportgelaende. Er endet nicht an einer
  // Station, sondern am Zielraum der Rennstrecke – das Ziel des Weges ist
  // das Gelaende selbst.
  sport: {
    label: 'PISTEN & PARK',
    color: '#a86738',
    markerColor: 0xbc8355,
    // Westlich an den zwei Schneemaennern der Trampoline vorbei (Ansage
    // 17.11.): ueber (17, 11) und (22, 0) stand eine Stange 0,7 m neben dem
    // orangen, und die Mittellinie lief durch ihn hindurch. Jetzt liegen
    // 3,2 und 4,9 m dazwischen, mehr als die halbe Wegbreite (2,3 m).
    path: [[9, 22], [15, 11], [16, 3], [20, -5], [20, -14], [17, -26], [15, -38], [15, -48]],
  },
  tools: {
    label: 'TOOLS',
    color: '#477d68',
    markerColor: 0x62967e,
    // Nach Westen, an der Rohrpost, dem Felsdurchgang und dem Einmalblock
    // vorbei. Er heisst nicht mehr WERKSTATT: die Werkstatt ist inzwischen ein
    // Haus im Osten, und zwei Dinge desselben Namens an verschiedenen Enden
    // des Tals sind einer zuviel.
    path: [[-8, 27], [-18, 25], [-28, 21], [-36, 14], [-44, 6], [-49, -4]],
  },
}

// Verbindungen machen aus den vier Armen eine Runde. Dieselben Mittellinien
// bestimmen Schneepraegung und Waldschneisen; ein sichtbarer Weg bleibt frei.
export const CONNECTIONS = [
  { path: [[-49, -4], [-42, -8], [-37, -6], [-34, -4]], width: 4.6 },
  { path: [[0, -2], [10, -2], [22, 0], [29, 9], [31, 19]], width: 4.6 },
  { path: [[-18, 25], [-25, 31], [-26, 38], [-21, 45], [-12, 45], [-7, 38]], width: 3.2 },
  { path: [[31, 19], [39, 24], [47, 23], [49, 21]], width: 2.4 },
  { path: [[-60, -55], [-61, -63], [-64, -69], [-64, -73]], width: 3.6 },
  { path: [[6, -65], [10, -60.4], [13, -55.2]], width: 4.6 },
]

export const VALLEY_PATHS = [
  ...Object.values(TRAILS).map(t => ({ path: t.path, width: 4.6 })),
  ...CONNECTIONS,
  ...LANDSCAPE_PATHS,
]

const segments = VALLEY_PATHS.flatMap(({ path, width }) => path.slice(1).map((b, i) => {
  const a = path[i]
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const radius = width / 2
  const maxR = radius + 1.3
  return {
    x: a[0], z: a[1], dx, dz,
    invLen2: 1 / (dx * dx + dz * dz),
    maxR, maxR2: maxR * maxR,
    minX: Math.min(a[0], b[0]) - maxR, maxX: Math.max(a[0], b[0]) + maxR,
    minZ: Math.min(a[1], b[1]) - maxR, maxZ: Math.max(a[1], b[1]) + maxR,
  }
}))

const PATH_MIN_X = Math.min(...segments.map((s) => s.minX))
const PATH_MAX_X = Math.max(...segments.map((s) => s.maxX))
const PATH_MIN_Z = Math.min(...segments.map((s) => s.minZ))
const PATH_MAX_Z = Math.max(...segments.map((s) => s.maxZ))

// Weiche Raender statt aufgeklebter Strassen: die Praeparierung faerbt das
// vorhandene Terrain und veraendert weder Hoehe noch Fahrphysik.
// Bounding-Box-Pruefung pro Abschnitt spart ~160 ms beim Aufbau des Terrains.
export function pathPreparation(x, z) {
  if (x <= PATH_MIN_X || x >= PATH_MAX_X || z <= PATH_MIN_Z || z >= PATH_MAX_Z) return 0
  let strength = 0
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i]
    if (x <= s.minX || x >= s.maxX || z <= s.minZ || z >= s.maxZ) continue
    let t = ((x - s.x) * s.dx + (z - s.z) * s.dz) * s.invLen2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ex = x - s.x - s.dx * t
    const ez = z - s.z - s.dz * t
    const d2 = ex * ex + ez * ez
    if (d2 >= s.maxR2) continue
    const fade = (s.maxR - Math.sqrt(d2)) / 1.6
    if (fade >= 1) return 1
    const v = fade * fade * (3 - 2 * fade)
    if (v > strength) strength = v
  }
  return strength
}
