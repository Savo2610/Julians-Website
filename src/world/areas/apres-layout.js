// Haus und Vorplatz teilen eine gedrehte Grundordnung: u laeuft im Bild nach
// rechts, v zur Kamera. Die Huette steht rechts am Hang; links liegt, eine
// Stufe tiefer, das Sonnendeck in der Senke zur Nordabfahrt.
//
// Das Haus selbst ist um `turn` gegen diese Ordnung gedreht – leicht schraeg,
// die linke hintere Ecke nach vorn. Wer von der Nordabfahrt geradeaus nach
// Osten haelt, fuhr bei −0,22 rad bei (21,3, −66,7) gegen diese Ecke und
// stand; bei +0,22 rad kommt er hinter dem Haus vorbei. Die Front zeigt
// dabei noch zu 98 % zur Kamera (cos 0,22).
export const APRES = {
  house: { x: 24, z: -65.5, height: 11.9, yaw: Math.PI / 4, turn: -0.95, width: 5, depth: 3.8 },
  // Kanten der Bohlen. Hinter der Hausfront liegt die Kontur unter dem Haus,
  // damit kein Schneestreifen zwischen Wand und Holz bleibt. Der linke Fluegel
  // endet gut fuenf Meter vor dem Einstieg des Funparks (10, −60,4) und
  // gut sechs neben seiner Mittellinie: die Durchfahrt Nordabfahrt → Park
  // bleibt Schnee, das Deck liegt daneben auf derselben Hoehe.
  outline: [[-2.3, -3.2], [-4, -6.2], [-7, -6.6], [-9, -4], [-9, 0.5], [-7.6, 3.4], [-5, 6.2], [-2.6, 7.6], [1, 8], [3.8, 6.8], [4.6, 4.4], [3.8, 2.4], [2.3, 1.2], [-2.2, 0]],
  // Zwei Ebenen: oben vor dem Haus, unten das Sonnendeck. Dazwischen keine
  // Stufe (die wuerfe ab), sondern eine Rampe ueber 2,6 m mit 0,4 m Fall –
  // im Mittel 9, steilstens 13 Grad, so viel wie die Park-Terrasse oben.
  // Bei `split` liegt die Stosskante zwischen den Ebenen.
  lower: { drop: 0.4, from: -6.2, to: -3.6 },
  split: -4.9,
}
const c = Math.cos(APRES.house.yaw), s = Math.sin(APRES.house.yaw)
export function terraceWorld(u, v) {
  return { x: APRES.house.x + u * c + v * s, z: APRES.house.z - u * s + v * c }
}
export function terraceLocal(x, z) {
  const dx = x - APRES.house.x, dz = z - APRES.house.z
  return { u: dx * c - dz * s, v: dx * s + dz * c }
}
// Vom Haus aus gesehen: x quer zur Front, z zur Front hinaus.
const tc = Math.cos(APRES.house.turn), ts = Math.sin(APRES.house.turn)
export function houseWorld(hx, hz) {
  return terraceWorld(hx * tc + hz * ts, -hx * ts + hz * tc)
}
export function houseLocal(x, z) {
  const { u, v } = terraceLocal(x, z)
  return { hx: u * tc - v * ts, hz: u * ts + v * tc }
}
// Signierter Abstand: dieselbe Kontur bestimmt Holz, Schnee und Boden.
const OUTLINE_EDGES = APRES.outline.map((b, i, p) => {
  const a = p[i === 0 ? p.length - 1 : i - 1]
  const dx = b[0] - a[0], dz = b[1] - a[1]
  return { ax: a[0], az: a[1], bx: b[0], bz: b[1], dx, dz, invLen2: 1 / (dx * dx + dz * dz) }
})
export function terraceDistance(x, z) {
  const { u, v } = terraceLocal(x, z)
  let inside = false, dist2 = Infinity
  for (let i = 0; i < OUTLINE_EDGES.length; i++) {
    const e = OUTLINE_EDGES[i]
    if ((e.az > v) !== (e.bz > v) && u < e.dx * (v - e.az) / e.dz + e.ax) inside = !inside
    let t = ((u - e.ax) * e.dx + (v - e.az) * e.dz) * e.invLen2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ex = u - e.ax - e.dx * t
    const ez = v - e.az - e.dz * t
    const d2 = ex * ex + ez * ez
    if (d2 < dist2) dist2 = d2
  }
  const distance = Math.sqrt(dist2)
  return inside ? -distance : distance
}
const smooth = t => t * t * (3 - 2 * t)
const clamp01 = t => Math.max(0, Math.min(1, t))
export function terraceHeight(x, z) {
  const { u, v } = terraceLocal(x, z)
  const L = APRES.lower
  const up = smooth(clamp01((u - L.from) / (L.to - L.from)))
  return APRES.house.height - (1 - up) * L.drop - Math.max(0, v - 3.5) * 0.12
}
export function apresGround(x, z, height) {
  if (Math.abs(x - APRES.house.x) > 23 || Math.abs(z - APRES.house.z) > 23) return height
  const outside = Math.max(0, terraceDistance(x, z))
  if (outside < 4) height += (terraceHeight(x, z) - height) * smooth(1 - outside / 4)
  const { hx, hz } = houseLocal(x, z)
  const H = APRES.house
  const houseDistance = Math.hypot(Math.max(0, Math.abs(hx) - H.width / 2 - 0.3), Math.max(0, Math.abs(hz) - H.depth / 2 - 0.3))
  if (houseDistance < 1.8) height += (H.height - height) * smooth(1 - houseDistance / 1.8)
  return height
}
