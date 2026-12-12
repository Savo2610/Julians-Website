import { apresGround } from './areas/apres-layout.js'
import { landscapeHeight } from './landscape-layout.js'
import { WORLD } from '../config.js'
import { fbm } from '../core/noise.js'

// Die Hoehenfunktion existiert nur einmal und wird sowohl fuer das Mesh als
// auch fuer jede Bodenabfrage (Spieler, Objekte, Kollision) benutzt. Damit
// koennen Geometrie und Kollision nie auseinanderlaufen.

// --- Gezielte Landschaftselemente -------------------------------------------
// Handgesetzt statt zufaellig, damit das Tal eine Form hat, die man wiedererkennt.

const smooth = (t) => t * t * (3 - 2 * t)

function bump(x, z, cx, cz, radius, amp) {
  const dx = (x - cx) / radius
  const dz = (z - cz) / radius
  const d2 = dx * dx + dz * dz
  if (d2 >= 1) return 0
  const f = 1 - d2
  return amp * f * f
}

// Derselbe Buckel, aber entlang einer Linie statt um einen Punkt: der Abstand
// zaehlt zum naechsten Punkt der Polylinie. Damit laesst sich ein gekruemmter
// Ruecken in einem Stueck schreiben. Aus einer Kette einzelner Buckel wuerde
// dasselbe nur mit Diele dazwischen – an jeder Naht zwischen zwei Buckeln
// faellt der Kamm ein, und aus einem Grat wird eine Perlenschnur.
//
// Jeder Stuetzpunkt bringt seine eigene Hoehe mit: [x, z, amp]. Ein Ruecken,
// der ueberall gleich hoch ist, waere eine Mauer – dieser darf anschwellen und
// wieder auslaufen. Zwischen zwei Punkten wird die Hoehe linear entlang des
// Abschnitts gemischt, nicht ueber den Punktindex: sonst haengt das Ergebnis
// davon ab, wie eng man die Stuetzpunkte setzt.
const RUECKEN_MISCHUNG = 4
// Vorberechnete Huelle und Abschnitte: spart Millionen Array-Allokationen und
// ueberspringt Ruecken ausserhalb ihrer Bounding-Box sofort (gemessen: ~290 ms
// beim Start statt ~15 ms).
function makeRidge(pts, radius) {
  const segs = []
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    if (p[0] < minX) minX = p[0]
    if (p[0] > maxX) maxX = p[0]
    if (p[1] < minZ) minZ = p[1]
    if (p[1] > maxZ) maxZ = p[1]
    if (i < pts.length - 1) {
      const b = pts[i + 1]
      const ax = b[0] - p[0]
      const az = b[1] - p[1]
      segs.push({ x: p[0], z: p[1], ax, az, invLen2: 1 / (ax * ax + az * az), a0: p[2], da: b[2] - p[2] })
    }
  }
  return {
    segs,
    radius,
    invR2: 1 / (radius * radius),
    minX: minX - radius,
    maxX: maxX + radius,
    minZ: minZ - radius,
    maxZ: maxZ + radius,
  }
}

const _ridgeDs = new Float64Array(16)
const _ridgeAmps = new Float64Array(16)

function ridgeAlong(x, z, ridge) {
  if (x <= ridge.minX || x >= ridge.maxX || z <= ridge.minZ || z >= ridge.maxZ) return 0
  // Erst der kleinste Abstand, dann die Hoehe aus allen Abschnitten, die
  // beinahe ebenso nah liegen. Nahm nur der naechste seine Hoehe mit, sprang
  // sie innen in einem Knick auf der Winkelhalbierenden von einem Abschnitt
  // zum anderen: neben dem Slalomstart (-44, -74,5) stand so eine Stufe von
  // 0,73 Metern auf 25 Zentimetern im Hang, die jeden in die Luft warf.
  // Abschnitte, die bis zu vier Meter weiter weg liegen, mischen jetzt weich
  // mit; wo einer klar am naechsten ist, bleibt alles wie vorher.
  const segs = ridge.segs
  const n = segs.length
  let bestD = Infinity
  for (let i = 0; i < n; i++) {
    const g = segs[i]
    let t = ((x - g.x) * g.ax + (z - g.z) * g.az) * g.invLen2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const dx = x - (g.x + g.ax * t)
    const dz = z - (g.z + g.az * t)
    const d = Math.sqrt(dx * dx + dz * dz)
    _ridgeDs[i] = d
    _ridgeAmps[i] = g.a0 + g.da * t
    if (d < bestD) bestD = d
  }
  if (bestD >= ridge.radius) return 0
  let sumW = 0
  let sumA = 0
  for (let i = 0; i < n; i++) {
    const dt = (_ridgeDs[i] - bestD) / RUECKEN_MISCHUNG
    const w = dt >= 1 ? 0 : 1 - smooth(dt)
    sumW += w
    sumA += w * _ridgeAmps[i]
  }
  const f = 1 - bestD * bestD * ridge.invR2
  return (sumA / sumW) * f * f
}

// Eine gemeinsame Uferkontur fuer Hoehenfeld und Eis verhindert, dass die
// Ski unter der sichtbaren Flaeche fahren. Vier Meter Saum runden den Einstieg.
export const LAKE = { x: -47, z: 41, radius: 17, level: -3.0 }
export function lakeRadius(angle) {
  return LAKE.radius * (0.92 + Math.sin(angle * 5) * 0.035 + Math.sin(angle * 9 + 2) * 0.022)
}
const LAKE_MAX_R2 = (LAKE.radius + 4) * (LAKE.radius + 4)
function lakeGround(x, z, height) {
  const dx = x - LAKE.x, dz = z - LAKE.z
  const r2 = dx * dx + dz * dz
  if (r2 >= LAKE_MAX_R2) return height
  const distance = Math.sqrt(r2) - lakeRadius(Math.atan2(dz, dx))
  if (distance >= 4) return height
  const blend = smooth(Math.max(0, Math.min(1, 1 - distance / 4)))
  return height + (LAKE.level - height) * blend
}

// Der Badesteg am Nordufer: von hier geht es in den Sommer an den Kabelsee
// (src/sommer/). Er steckt wie der Steg ueber die Klamm im Hoehenfeld,
// damit man ihn befaehrt und vorn aufs Eis huepft; das Holz liegt nur
// darauf (props/badesteg.js). 45 cm ueber dem Eis: so hoch steht die Boeschung
// 1,2 m hinter der Uferlinie, dort setzt er an. Er zeigt nach Sueden, nur
// zehn Grad nach Westen: im Bild nach links unten wie der Startsteg am
// Kabelsee – im Moment der Verwandlung liegen beide Stege fast gleich.
// Genau radial zur Seemitte lag er im Bild waagerecht.
export const BADESTEG = {
  von: { x: -41.19, z: 25.03 },   // Landende auf der Boeschung
  bis: { x: -42.35, z: 31.73 },   // Spitze, 6,8 m weiter ueber dem Eis
  // Ebener Streifen und Saum liegen ganz unter den Bohlen (2,2 m breit):
  // man sieht Holz ueber Eis, keine Rampe. Eine 2 m breite Verwehung fing
  // den Sprung ab, nahm dem Steg aber die Kante (Ansage 01.10.). Dass die
  // Stufe keine Schanze ist, regelt stattdessen kantenSprung().
  breite: 1.1,   // halbe Breite der Bohlen
  halb: 0.8,     // halbe Breite des ebenen Streifens darunter
  saum: 0.3,
  hoehe: LAKE.level + 0.45,
}
const STEG_DX = BADESTEG.bis.x - BADESTEG.von.x
const STEG_DZ = BADESTEG.bis.z - BADESTEG.von.z
export const BADESTEG_LAENGE = Math.hypot(STEG_DX, STEG_DZ)
export const BADESTEG_RICHTUNG = { x: STEG_DX / BADESTEG_LAENGE, z: STEG_DZ / BADESTEG_LAENGE }

// Laengs (ab Landende) und quer (Abstand zur Mittellinie) auf dem Steg.
export function badestegLage(x, z) {
  const rx = x - BADESTEG.von.x
  const rz = z - BADESTEG.von.z
  const r = BADESTEG_RICHTUNG
  return { laengs: rx * r.x + rz * r.z, quer: Math.abs(-rx * r.z + rz * r.x) }
}

// Zieht das Gelaende auf die Hoehe des Stegs. Quer und vorn mit dem kurzen
// Saum unter den Bohlen, laengs am Landende ueber einen Meter in die
// Boeschung.
function badesteg(x, z, h) {
  if (x < -46 || x > -38 || z < 23 || z > 34) return h
  const rx = x - BADESTEG.von.x
  const rz = z - BADESTEG.von.z
  const r = BADESTEG_RICHTUNG
  const laengs = rx * r.x + rz * r.z
  const L = BADESTEG_LAENGE
  if (laengs <= -1 || laengs >= L) return h
  const quer = Math.abs(-rx * r.z + rz * r.x)
  if (quer >= BADESTEG.halb + BADESTEG.saum) return h
  const wq = quer <= BADESTEG.halb ? 1 : 1 - smooth((quer - BADESTEG.halb) / BADESTEG.saum)
  const vorn = L - BADESTEG.saum
  const wl = laengs < 0 ? 1 - smooth(-laengs) : laengs > vorn ? 1 - smooth((laengs - vorn) / BADESTEG.saum) : 1
  const w = wq * wl
  // Nur anheben: auf der Boeschung liegt das Gelaende schon hoeher als der
  // Steg, dort traegt es ihn.
  return h < BADESTEG.hoehe ? h + (BADESTEG.hoehe - h) * w : h
}

// Wie schnell der Boden hier einen Fahrer hoechstens in die Luft werfen
// darf (m/s). Das Fahrmodell nimmt die Steigrate des Bodens mit ueber jede
// Kante (skier.js) – an einer Schanze ist das gewollt, an einer Stufe nicht:
// vom Eis auf den Badesteg sind es 45 cm auf 30 cm, also bis 24 m/s, und man
// flog 5 m hoch. Mit 4 m/s huepft man gut 40 cm, wie man eben auf einen Steg
// huepft. Ueberall sonst keine Grenze.
export function kantenSprung(x, z) {
  if (Math.abs(x - BADESTEG.von.x) > 12 || Math.abs(z - BADESTEG.von.z) > 12) return Infinity
  const { laengs, quer } = badestegLage(x, z)
  return quer < BADESTEG.breite + 1 && laengs > -1 && laengs < BADESTEG_LAENGE + 1 ? 4 : Infinity
}

// Der Startplatz ist ein echtes Plateau: flach genug zum Abstecken, leicht
// erhoeht, damit man von dort in die drei Taeler blickt.
export const PLATEAU = { x: 0, z: 30, radius: 11, height: 2.4 }

// Der Gipfel des Bergarms. Von hier fuehrt die laengste Abfahrt zurueck ins
// Tal; hier endet spaeter auch der Lift.
export const SUMMIT = { x: -58, z: -64, height: 30 }

// Das Sportgelaende im Nordosten. Sein Scheitel liegt bewusst ausserhalb der
// Spielflaeche: im Spiel liegt damit nur die Flanke, und die faellt
// gleichmaessig zum Talkessel hin ab – ein Hang ohne Kuppe, auf dem sich
// Rennstrecke und Funpark unterbringen lassen.
// Der Scheitel liegt weit ausserhalb der Karte, der Radius ist gross: so
// beginnt die Flanke schon frueh im Tal und laeuft ueber eine lange Strecke
// aus, statt als Kegel am Kartenrand zu kleben.
export const SPORT_HILL = { x: 27, z: -87, radius: 68, height: 19 }

// --- Die Rueckseite des Berges -----------------------------------------------
// Hinter dem Gipfel hoerte der Berg bisher einfach auf: das Gelaende fiel in
// dreissig Metern um vierzehn ab, und danach kam der Gebirgsrand. Jetzt zieht
// sich der Berg als breite Schulter nach Norden und dreht in einem grossen
// Bogen nach Osten ab, bis er ueber dem Funpark endet.
//
// Drei Teile, und jeder hat eine Aufgabe:
//
// SCHULTER traegt die Abfahrt. Sie liegt als Ruecken unter der Piste und faellt
// ueber ihre Laenge von neun auf fuenf Meter Aufbau – dadurch bekommt die Bahn
// ihr Gefaelle vom Gelaende und muss es nicht selbst schneiden.
//
// GRAT schliesst das Kar nach aussen. Ohne ihn liefe der Blick aus der Kurve
// heraus ins Leere: die Bahn liegt hier hoeher als der Gebirgsrand, und eine
// Piste am offenen Kartenrand sieht aus wie ein Brett im Nichts.
//
// KAR ist die Mulde *innerhalb* des Bogens. Sie ist der Grund, warum die
// Schulter als Schulter gelesen wird und nicht als Hochflaeche – ohne sie waere
// die ganze Rueckseite eine schiefe Ebene.
//
// Die Zahlen der Schulter sind nicht gegriffen, sondern die gemessene Luecke:
// der gewachsene Boden faellt hinter dem Gipfel von 26 auf 8 Meter und bleibt
// dann flach, der Funpark-Einstieg liegt aber bei 11,2. Eine Abfahrt, die
// unterwegs unter ihr eigenes Ziel faellt, gibt es nicht. Genau diese Differenz
// – hoechstens sechseinhalb Meter, an beiden Enden null – schuettet die
// Schulter auf. Mehr waere ein Damm quer durchs Kar gewesen; ein erster
// Entwurf mit vierzehn Metern war genau das.
const SCHULTER = [
  [-58, -72, 0.0], [-57, -81, 0.6], [-51, -87, 3.3], [-42, -88, 5.4],
  [-32, -85, 7.9], [-22, -80, 8.4], [-12, -76, 5.2], [-2, -71, 0.7], [6, -65, 0.0],
]
// Der Grat liegt siebzehn Meter ausserhalb der Bahnmitte – gemessen, nicht
// geschaetzt. Zwei Fassungen davor waren falsch: bei acht Metern schob er die
// ersten zwanzig Meter der Abfahrt um drei Meter hoch und machte aus dem
// Einstieg eine Ebene mit nicht einmal vier Grad; mit den urspruenglichen
// Hoehen lag sein Kamm drei bis sechs Meter *unter* der Bahn und schloss damit
// ueberhaupt nichts.
//
// Jetzt traegt er dort, wo es noetig ist, und laesst Luft, wo es schoener ist:
// im grossen Bogen steht er sechs Meter ueber der Bahn und macht daraus einen
// Karkessel, an zwei Stellen faellt er unter sie ab und gibt den Blick nach
// Norden frei. Ein Grat, der ueber achtzig Meter gleich hoch bleibt, ist eine
// Mauer und kein Berg.
//
// Sein Radius ist mit 13 kleiner als der der Schulter: bei siebzehn Metern
// Abstand kommt an der Bahn nichts mehr an, an den Stangen auf 6,2 Metern noch
// gut ein Meter – gerade genug, dass sie auf einer Kante stehen.
//
// Der erste Stuetzpunkt traegt nichts mehr. Mit seinen urspruenglichen zehn
// Metern stand links neben dem Startbogen eine zweite Kuppe von 30,4 Metern –
// hoeher als der Gipfel selbst mit 30 – und der Berg hatte zwei Spitzen. Ohne
// ihn faellt das Gelaende vom Gipfel nach Westen durchweg ab (gemessen 27,7
// am Gipfel, 21,0 bei −74, 14,6 bei −82), und der Grat beginnt erst dort, wo
// er hingehoert: hinten, auf Hoehe der Kurve.
export const GRAT = [
  [-75, -74, 0.0], [-72, -88, 7.0], [-58, -102, 16.0], [-40, -105, 17.0],
  [-26, -101, 12.0], [-15, -96, 7.0], [-5, -92, 5.0], [7, -86, 2.0], [16, -79, 0.0],
]
const SCHULTER_RIDGE = makeRidge(SCHULTER, 24)
const GRAT_RIDGE = makeRidge(GRAT, 13)
// Die Mulde liegt weiter innen und ist flacher, seit der Grat aussen traegt.
// Bei (-32,-70) und 4,2 Metern Tiefe schnitt sie einen Graben zwischen Bahn und
// Bergflanke – die Bahn lag dann in einer Rinne mit Wall auf beiden Seiten.
const KAR = { x: -34, z: -66, radius: 21, depth: 2.6 }

// --- Die Klamm ---------------------------------------------------------------
// Eine Rinne, die quer unter der Abfahrt hindurchlaeuft: von der Bergflanke im
// Sueden hinunter in den Kessel im Norden. Ueber sie fuehrt eine Bruecke, und
// die Bruecke ist Gelaende und kein Aufbau – der Holzsteg liegt nur obenauf.
// Das ist der Grund, warum sie ueberhaupt geht: Boden, Kollision und Kamera
// lesen dieselbe Funktion, also faehrt man wirklich darueber und nicht
// hindurch.
//
// Sie liegt im flachsten Stueck der Bahn, zwischen Kilometer 48 und 62, wo das
// Gefaelle auf sieben Grad zurueckgeht. Dort hat die Abfahrt sonst nichts zu
// erzaehlen.
//
// Tief genug, dass man sie sieht, flach genug, dass sie keine Falle ist: viereinhalb
// Meter, Waende mit gut 35 Grad. Wer neben den Steg geraet, faellt nicht,
// sondern faehrt hinein und die Rinne nach Norden wieder hinaus – dasselbe
// Prinzip wie beim zugefrorenen See, in den man hineinfahren koennen soll,
// ohne in ein Loch zu fallen.
export const KLAMM = {
  von: { x: -27, z: -60 },
  bis: { x: -8, z: -102 },
  // Tiefe entlang der Rinne, als Bruchteil ihrer Laenge. Oben laeuft sie aus
  // dem Hang heraus, unten in den Kessel hinein.
  tiefe: [[0.00, 0.0], [0.20, 2.2], [0.38, 4.5], [0.62, 4.5], [0.85, 2.4], [1.00, 0.0]],
  weite: 6.4,     // halbe Breite an der Oberkante
  sohle: 1.5,     // halbe Breite des flachen Grundes
  // Das Bachbett in der Sohle: eine flache Rinne, die sich leicht windet.
  // Das Eis lag erst buendig auf dem Grund und sah aus wie aufgemalt; zwanzig
  // Zentimeter Rinne geben ihm Ufer, an denen Licht und Schatten brechen.
  // (45 cm mit steiler Boeschung und Schneelippen war schlechter: 04.10.)
  bach: { tiefe: 0.22, breite: 1.5 },
}

// Seitlicher Versatz der Bachmitte gegen die Achse der Klamm, s in Metern
// laengs. Zwei Sinus, damit sich die Windungen nicht wiederholen; gross genug,
// dass man sie sieht, klein genug, dass der Bach in der Sohle (1,5) bleibt.
export function bachVersatz(s) {
  return 0.45 * Math.sin(s * 0.21) + 0.22 * Math.sin(s * 0.57 + 1.3)
}

// Der Steg. Er liegt auf der Bahnmitte und ist gut sechs Meter breit – schmal
// genug, dass man ihn als Bauwerk wahrnimmt, breit genug, dass man nicht zielen
// muss. Getragen wird der Fahrer seit 04.10. vom Deck (stegDeck, weiter
// unten); im Gelaende bleibt der Streifen nur an beiden Enden, wo das Deck
// auf dem Hang aufliegt.
//
// Dort liegt das Gelaende exakt auf der Ebene des Stegs (`ebene`). Vorher war es dort nur "nicht ausgeschnitten", und das darunter
// liegende Band ist quer nicht eben: gegen die Deckflaeche wich es um -13 bis
// +16 Zentimeter ab. Wo es tiefer lag, stand der Fahrer bis ueber die Ski im
// Schneebelag des Stegs. Die Zahlen sind die Ausgleichsebene, auf der der
// Steg vorher schon lag (Mitte, Richtung und Gefaelle), damit das Holz nicht
// wandert; populate.js misst sie ohnehin vom Gelaende nach.
export const BRUECKE = {
  x: -19.25, z: -74.2, halb: 2.0, saum: 0.7,
  // laenge 18 statt 14,5: die Ebene reicht jetzt ueber beide Deckenden
  // hinaus. Vorher lief sie anderthalb Meter vor den Enden ins Gelaende aus,
  // und oben hob sich der Schnee bis zu 0,4 Meter ueber die Bohlen.
  ebene: { y: 15.3933, ux: 0.92848, uz: 0.37139, gefaelle: -0.16509, laenge: 18 },
}

// Zieht das Gelaende an beiden Enden der Bruecke auf die Ebene des Decks,
// damit man ohne Kante auf- und abfaehrt. Quer ueber die ganze Deckbreite
// (3,2 m) und dann 1,5 m Saum, laengs bis an die Deckenden und dann fuenf
// Meter Auslauf. Vorher endete der Streifen bei 2,0 m quer und lief laengs
// auf 1,5 m aus: das Gelaende lag dahinter 0,3 m neben der Ebene, und der
// Knick warf bei Tempo 14 bis 0,5 m hoch (dritte Runde, 04.10.).
const STEG_AUSLAUF = 5
function stegEbene(x, z, h) {
  const rx = x - BRUECKE.x
  const rz = z - BRUECKE.z
  if (rx * rx + rz * rz >= 240) return h
  const e = BRUECKE.ebene
  const laengs = rx * e.ux + rz * e.uz
  const quer = Math.abs(-rx * e.uz + rz * e.ux)
  const voll = DECK.halbL + 0.2
  if (Math.abs(laengs) >= voll + STEG_AUSLAUF || quer >= 3.2 + 1.5) return h
  const wq = quer <= 3.2 ? 1 : 1 - smooth((quer - 3.2) / 1.5)
  const wl = 1 - smooth(Math.max(0, (Math.abs(laengs) - voll) / STEG_AUSLAUF))
  const w = wq * wl
  return h + (e.y + e.gefaelle * laengs - h) * w
}

// --- Die Klammschanze -------------------------------------------------------
// Neben dem Steg fuehrt ein zweiter Weg ueber die Klamm: durch die Luft. Die
// Bahn gabelt sich davor, rechts liegt der Steg, links die Schanze. Wer sich
// den Sprung nicht zutraut oder zu langsam ist, nimmt den Steg und verliert
// nichts als die Weite.
//
// Wie die Kicker im Funpark ist sie Gelaende und kein Aufbau: eine kubische
// Rampe, deren Kante genau dort endet, wo die Klamm ihre Oberkante rundet,
// und drueben ein Landehuegel, der die Flugbahn auffaengt. Ohne Huegel landete
// man auf der Bahn, die hier nur zwoelf Prozent faellt – das ist flach
// gelandet, aus vier Metern.
//
// Die Richtung ist die Querrichtung der Klamm und nicht die der Bahn (sie
// liegen 2,5 Grad auseinander): so ist die Luecke ueberall gleich breit,
// 12,8 Meter von Kante zu Kante.
export const SCHANZE = {
  x: -21.63, z: -85.70,          // Mitte der Absprungkante
  dx: 0.911, dz: 0.412,
  laenge: 7,                     // Anlauframpe bis zur Kante
  hoehe: 2.6,                    // ueber der Bahn an der Kante
  halb: 2.75, flanke: 2.5,
  drueben: 13.8,                 // Abstand Kante bis Oberkante gegenueber
  huegel: 1.6,                   // so hoch steht der Landehuegel dort ueber der Bahn
  landung: 15,                   // so lang faellt er wieder auf die Bahn ab
}

// Laengs ab der Kante (u, positiv in Flugrichtung) und quer zur Schanze.
export function schanzeLage(x, z) {
  const rx = x - SCHANZE.x
  const rz = z - SCHANZE.z
  return { u: rx * SCHANZE.dx + rz * SCHANZE.dz, v: -rx * SCHANZE.dz + rz * SCHANZE.dx }
}

function klammSchanze(x, z) {
  if (x < -31 || x > 8 || z < -95 || z > -67) return 0
  const S = SCHANZE
  const rx = x - S.x
  const rz = z - S.z
  const u = rx * S.dx + rz * S.dz
  if (u < -S.laenge || u > S.drueben + S.landung) return 0
  const av = Math.abs(-rx * S.dz + rz * S.dx)
  if (av > S.halb + S.flanke) return 0
  const side = av <= S.halb ? 1 : smooth((S.halb + S.flanke - av) / S.flanke)
  if (u <= 0) {
    // Kubisch wie die Kicker im Park: der Fuss bleibt flach, die Steigung
    // sammelt sich an der Kante.
    const a = (u + S.laenge) / S.laenge
    return S.hoehe * a * a * a * side
  }
  // Hinter der Kante bricht die Rampe auf einem halben Meter ab. Lief sie
  // in die gerundete Oberkante der Klamm aus, rollte der Fahrer ueber die
  // Kante hinunter in die Rinne, statt abzuheben (gemessen bei Tempo 10 und
  // 13: kein Absprung, erst drueben wieder in der Luft).
  if (u < 0.5) return S.hoehe * (1 - u / 0.5) * side
  // Ueber der Rinne selbst nichts: dort schneidet die Klamm, und eine
  // Aufschuettung haebe nur ihre Sohle an.
  const vorn = S.drueben - 1.5
  if (u < vorn) return 0
  const auf = smooth(Math.min(1, (u - vorn) / 1.5))
  // Oben einen Meter eben, dann gerade hinunter und unten gerundet auf die
  // Bahn – gerade aus demselben Grund wie die Landehaenge im Park: eine weiche
  // Kurve waere in der Mitte doppelt so steil wie im Mittel. Die Rundung ist
  // die quadratische Glaettung von max(0, 1 − t) ueber ±r: Wert und Steigung
  // laufen stetig in die Bahn.
  const r = 0.2
  const t = Math.max(0, (u - S.drueben - 1) / (S.landung - 1)) * (1 + r)
  const ab = t < 1 - r ? 1 - t : t < 1 + r ? (1 + r - t) ** 2 / (4 * r) : 0
  return S.huegel * auf * ab * side
}

function klammTiefe(u) {
  const t = KLAMM.tiefe
  if (u <= 0 || u >= 1) return 0
  for (let i = 0; i < t.length - 1; i++) {
    if (u <= t[i + 1][0]) {
      const f = (u - t[i][0]) / (t[i + 1][0] - t[i][0])
      return t[i][1] + (t[i + 1][1] - t[i][1]) * smooth(f)
    }
  }
  return 0
}

const KLAMM_AX = KLAMM.bis.x - KLAMM.von.x
const KLAMM_AZ = KLAMM.bis.z - KLAMM.von.z
const KLAMM_LEN2 = KLAMM_AX * KLAMM_AX + KLAMM_AZ * KLAMM_AZ
const KLAMM_INV_LEN2 = 1 / KLAMM_LEN2
const KLAMM_LEN = Math.sqrt(KLAMM_LEN2)
const KLAMM_WEITE2 = KLAMM.weite * KLAMM.weite
const KLAMM_MIN_X = Math.min(KLAMM.von.x, KLAMM.bis.x) - KLAMM.weite
const KLAMM_MAX_X = Math.max(KLAMM.von.x, KLAMM.bis.x) + KLAMM.weite
const KLAMM_MIN_Z = Math.min(KLAMM.von.z, KLAMM.bis.z) - KLAMM.weite
const KLAMM_MAX_Z = Math.max(KLAMM.von.z, KLAMM.bis.z) + KLAMM.weite

// Negativ, wo die Klamm schneidet – der Pistenpass fragt damit, ob man unten
// in der Rinne steht.
export function klammAt(x, z) {
  if (x <= KLAMM_MIN_X || x >= KLAMM_MAX_X || z <= KLAMM_MIN_Z || z >= KLAMM_MAX_Z) return 0
  const u = ((x - KLAMM.von.x) * KLAMM_AX + (z - KLAMM.von.z) * KLAMM_AZ) * KLAMM_INV_LEN2
  if (u < 0 || u > 1) return 0
  const px = KLAMM.von.x + KLAMM_AX * u
  const pz = KLAMM.von.z + KLAMM_AZ * u
  const dx = x - px
  const dz = z - pz
  const d2 = dx * dx + dz * dz
  if (d2 >= KLAMM_WEITE2) return 0
  const d = Math.sqrt(d2)

  const tief = klammTiefe(u)
  if (tief <= 0) return 0
  // Querprofil: flache Sohle, dann die Wand hoch. Quadriert statt linear,
  // damit die Oberkante gerundet ist und die Sohle breit bleibt.
  const q = Math.max(0, (d - KLAMM.sohle) / (KLAMM.weite - KLAMM.sohle))
  let schnitt = tief * (1 - smooth(q))
  // Das Bachbett, nur wo die Klamm tief genug ist, dass es eine Sohle gibt.
  const quer = (dx * -KLAMM_AZ + dz * KLAMM_AX) / KLAMM_LEN
  const db = Math.abs(quer - bachVersatz(u * KLAMM_LEN))
  if (db < KLAMM.bach.breite) {
    schnitt += KLAMM.bach.tiefe * (1 - smooth(db / KLAMM.bach.breite)) * smooth(Math.min(1, tief / 1.5))
  }

  // Unter der Bruecke wird geschnitten wie ueberall: die Klamm und der Bach
  // laufen unter ihr durch (stegDeck). Bis 04.10. stand hier ein Damm aus
  // Gelaende, der das Deck trug; zugemauert sah er kuenstlich aus, schnitt
  // den Bach ab, und wer in der Klamm an seine Flanke fuhr (4,5 m auf 0,7 m),
  // wurde ueber die Kante geworfen.
  return -schnitt
}

// --- Eis zum Fahren ----------------------------------------------------------
// Auf dem See rutscht man (Skier: die Fahrtrichtung folgt dem Ski nur
// langsam), im Bach sinkt man ein und wird langsam (Wunsch 04.10.).

// Auf dem Eis des Sees, nicht auf dem Badesteg darueber.
export function aufSee(x, z) {
  const dx = x - LAKE.x, dz = z - LAKE.z
  if (Math.hypot(dx, dz) > lakeRadius(Math.atan2(dz, dx))) return false
  const { laengs, quer } = badestegLage(x, z)
  return !(quer <= BADESTEG.breite && laengs >= -0.3 && laengs <= BADESTEG_LAENGE)
}

// Im Bach: wo das Eis liegt (props/klamm-eis.js) – ab dem Rohr, also wo die
// Rinne zum ersten Mal zwei Meter tief ist, und innerhalb des Betts.
let bachAb = null
export function imBach(x, z) {
  const kx = KLAMM.bis.x - KLAMM.von.x
  const kz = KLAMM.bis.z - KLAMM.von.z
  const la = Math.hypot(kx, kz)
  const s = ((x - KLAMM.von.x) * kx + (z - KLAMM.von.z) * kz) / la
  if (s < 0 || s > la || klammAt(x, z) > -1.2) return false
  if (bachAb === null) {
    bachAb = la
    for (let t = 0; t <= la; t += 0.25) {
      const v = bachVersatz(t)
      if (klammAt(KLAMM.von.x + (kx * t - kz * v) / la, KLAMM.von.z + (kz * t + kx * v) / la) <= -2) { bachAb = t; break }
    }
  }
  if (s < bachAb) return false
  const quer = ((x - KLAMM.von.x) * -kz + (z - KLAMM.von.z) * kx) / la
  return Math.abs(quer - bachVersatz(s)) < KLAMM.bach.breite * 0.8
}

// --- Das Deck der Bruecke -----------------------------------------------------
// Die einzige Stelle im Tal mit zwei Flaechen uebereinander: unten die Klamm,
// oben das Deck. terrainHeight bleibt die Hoehe des Gelaendes; das Deck
// liest nur der Fahrer (Skier._boden), und nur, solange er von oben kommt.
// Alles andere – Mesh, Spur, Tiere, Kamera – sieht darunter die Klamm.
//
// Das Deck ist die Ebene, auf der der Steg vorher lag (BRUECKE.ebene). An
// beiden Enden liegt das Gelaende genau darauf (stegEbene), dort faehrt man
// ohne Stufe auf und ab.
export const DECK = {
  halbL: 7.5,     // die Bruecke ist 15 Meter lang
  halbQ: 2.65,    // bis an das Gelaender (2,98) abzueglich des Fahrers
}

export function stegLage(x, z) {
  const e = BRUECKE.ebene
  const rx = x - BRUECKE.x
  const rz = z - BRUECKE.z
  const laengs = rx * e.ux + rz * e.uz
  return { laengs, quer: -rx * e.uz + rz * e.ux, y: e.y + e.gefaelle * laengs }
}

// Die Hoehe des Decks, wo es eines gibt, sonst null.
// --- Der Schuppen der Pistenraupe ---------------------------------------------
// Am Ende der Nordabfahrt, zwischen Bahnende und Funparkzaun (neben der Huette
// ist zwischen Terrasse, Park und Wald kein Platz). Zur Kamera zeigt die
// lange Wand mit dem Schild, das Tor liegt am hinteren Giebel und oeffnet
// direkt auf den Auslauf der Nordabfahrt. Mit dem Tor zur Kamera musste die Raupe
// um das Haus herum, ueber den ersten Kicker des Funparks und am Zaun
// entlang. Der Boden steigt ueber die Grundflaeche von 9,4 auf 11,0 Meter;
// innen wird er auf 10,25 eben gezogen, damit die Raupe nicht schief im Haus
// steht – was man befaehrt, ist Gelaende. Lokal: x quer, z zum Giebel
// (Kamera), das Tor bei z = −halbT.
export const SCHUPPEN = { x: 3, z: -56, gier: -0.322, halbB: 3.2, halbT: 3.6, vor: 2.5, h: 10.25, saum: 2.5 }

const SCHUPPEN_C = Math.cos(SCHUPPEN.gier)
const SCHUPPEN_S = Math.sin(SCHUPPEN.gier)
export function schuppenLokal(x, z) {
  const dx = x - SCHUPPEN.x
  const dz = z - SCHUPPEN.z
  return { lx: dx * SCHUPPEN_C - dz * SCHUPPEN_S, lz: dx * SCHUPPEN_S + dz * SCHUPPEN_C }
}

export function schuppenWelt(lx, lz) {
  return { x: SCHUPPEN.x + lx * SCHUPPEN_C + lz * SCHUPPEN_S, z: SCHUPPEN.z - lx * SCHUPPEN_S + lz * SCHUPPEN_C }
}

// Eben unter dem Haus und noch 2,5 m vor dem Tor (hinten), dann weich ins
// Gelaende.
function schuppenPlatz(x, z, h) {
  const dx = x - SCHUPPEN.x
  const dz = z - SCHUPPEN.z
  if (dx * dx + dz * dz >= 100) return h
  const lx = dx * SCHUPPEN_C - dz * SCHUPPEN_S
  const lz = dx * SCHUPPEN_S + dz * SCHUPPEN_C
  const S = SCHUPPEN
  const ax = Math.max(0, Math.abs(lx) - S.halbB)
  const az = Math.max(0, lz < 0 ? -lz - S.halbT - S.vor : lz - S.halbT)
  const d2 = ax * ax + az * az
  if (d2 >= S.saum * S.saum) return h
  const w = 1 - smooth(Math.sqrt(d2) / S.saum)
  return h + (S.h - h) * w
}

// Hinter dem Schuppen stand oestlich vom Tor eine Kuppe, 13,7 m hoch, wo
// der Platz bei 10,3 m liegt – die Pistenraupe kroch daneben hinauf, und aus
// der Kamera las sie sich als Beule zwischen Schuppen und Terrasse (05.10.,
// auf Ansage geglaettet). Was ueber einer schraegen Ebene liegt, die vom
// Platz sanft zum Auslauf der Nordabfahrt ansteigt, wird abgetragen; tiefer
// bleibt alles. Die Ebene geht durch drei gemessene Punkte: Platz hinter dem
// Tor (5, −61) 10,3, Auslauf (5, −68) 12,8, Hang oestlich (14, −62) 11,6.
const AUSLAUF = { x: 10, z: -65, voll: 4, rand: 5 }
const AUSLAUF_MAX2 = (AUSLAUF.voll + AUSLAUF.rand) ** 2
function schuppenAuslauf(x, z, h) {
  const dx = x - AUSLAUF.x
  const dz = z - AUSLAUF.z
  const d2 = dx * dx + dz * dz
  if (d2 >= AUSLAUF_MAX2) return h
  const ebene = 10.3 + 0.105 * (x - 5) - 0.357 * (z + 61)
  if (h <= ebene) return h
  const w = 1 - smooth(Math.max(0, Math.sqrt(d2) - AUSLAUF.voll) / AUSLAUF.rand)
  return h - (h - ebene) * w
}

// Die Kuhle zwischen Kinderland-Kuppe und Funpark-Auslauf (Meldung 10.10.):
// nach Westen fuellt sie der Bremshang, nach Norden liegt der flache
// Auslauf des Funparks (1,2 bis 2,3 m). Dazwischen fiel der Rand des Hangs
// auf 2 m um bis zu 2,3 m ab, eine Wand hinter dem Zaun. Die Boeschung legt
// ihn mit 27 Grad schraeg, bis sie den Auslauf trifft, nach den Baendern, weil der Auslauf
// des Funparks sonst jede Aufschuettung wieder glattzoege. Nach Westen
// laeuft sie vor x 31 aus: dort liegt der Landehang der kleinen Schanze;
// nach Osten bei x 44 in der Flanke der Kuppe.
const BOESCHUNG = { rand: -15.6, breit: 9, gefaelle: 0.5, von: 30.5, bis: 44 }
// Hoehe am Nordrand des Hangs (z −15,6), gemessen; eine Gerade lag an der
// Kuppe 0,8 m zu hoch, eine Funktion hier darf terrainHeight nicht fragen.
// Alle 2 m und 3 cm unter dem Messwert: die erste Tabelle (alle 4 m) lag
// zwischen den Stuetzstellen bis 0,36 m ueber dem Rand. Das war eine Stufe
// von 28 cm am Zaun, und wer vom Bremshang nach Norden fuhr, hob dort mit
// 14 m/s ab – 11 m hoch (Meldung 11.10.).
const BOESCHUNG_KANTE = [[28, 2.73], [30, 3.55], [32, 3.78], [34, 4.11], [36, 4.62], [38, 5.21],
  [40, 5.92], [42, 6.36], [44, 7.15], [46, 7.05]]
// Die ersten 1,5 m biegt die Boeschung erst allmaehlich ab, statt mit
// einem Knick von flach auf 27 Grad.
const BOESCHUNG_RUNDUNG = 1.5

function kuhleBoeschung(x, z, h) {
  const B = BOESCHUNG
  if (z > B.rand || z < B.rand - B.breit - 1 || x < B.von - 2 || x > B.bis + 2) return h
  const K = BOESCHUNG_KANTE
  let i = 0
  while (i < K.length - 2 && x > K[i + 1][0]) i++
  const t = Math.min(1, Math.max(0, (x - K[i][0]) / (K[i + 1][0] - K[i][0])))
  const kante = K[i][1] + (K[i + 1][1] - K[i][1]) * t
  const d = B.rand - z
  const r = BOESCHUNG_RUNDUNG
  const ziel = kante - B.gefaelle * (d < r ? d * d / (2 * r) : d - r / 2)
  if (ziel <= h) return h
  const seite = smooth(Math.min(1, Math.max(0, (x - (B.von - 2)) / 2))) * smooth(Math.min(1, Math.max(0, (B.bis + 2 - x) / 2)))
  const ende = smooth(Math.min(1, Math.max(0, (z - (B.rand - B.breit - 1)) / 1)))
  // Am Rand selbst bleibt der Hang, wie er ist: zwischen den Stuetzstellen
  // lag die Tabelle noch 3 cm darueber, und auch das hebt kurz an.
  const rein = smooth(Math.min(1, d / 0.75))
  return h + (ziel - h) * seite * ende * rein
}

// --- Die Trampoline im Kinderland -------------------------------------------
// Zwei Bodentrampoline, buendig im Schnee, hintereinander auf der
// Westabfahrt (Ansage 09.10.: ein Trampolin mit einer Mechanik wie das
// Fangnetz; 10.10.: weiter nach links, ein zweites daneben, um von Tuch zu
// Tuch zu springen). Man faehrt einfach darauf, und das Tuch traegt einen –
// gerechnet wird das in attractions/trampolin.js, nicht hier.
//
// "Links" heisst aus der Kamera fast genau die Abfahrt hinunter (sie laeuft
// bei azimuth 45 Grad quer durchs Bild). Daneben war kein Platz: westlich
// kreuzen zwei Wege, oestlich liegt der Teppich. Also liegen beide Tuecher
// auf der Mittellinie, 8 m auseinander (3 m Polster zu Polster), und der
// Weg zur Kreuzung (22, 0) laeuft durch die Luecke. Oberhalb bleibt die
// Abfahrt frei als kleiner Hang, unten in der Senke liegt die Bremslinie.
//
// Hier liegt nur, was man befaehrt: je ein ebener Platz, der weich in den
// Hang ueberblendet, und unter dem Tuch eine Mulde (muldeTiefe). Die Mulde
// befaehrt niemand: wer den Rand des Tuchs erreicht, gehoert dem
// Trampolin, im selben Bild. Sie ist da, damit das Tuch beim Einsinken
// nicht im Gelaende verschwindet – beim Deckel von 14 m/s gibt es gerechnet
// 1,7 m nach, die Mulde ist 2 m tief. Der ebene Platz ist knapper als beim
// ersten (2,9 statt 3,7 m): neben den Tuechern faehrt man vorbei, und ein
// breiter Platz nahm auf dem Weg zur Linie zu viel Tempo. Die Hoehe ist
// eine feste Zahl, gemessen am Boden in der Mitte, damit die Funktion sich
// nicht selbst fragt.
const TUCH_MASS = { r: 2.5, eben: 2.9, saum: 3.0, mulde: 2.0 }
export const TRAMPOLINE = [
  { x: 27.54, z: 0.21, h: 2.50, ...TUCH_MASS },
  { x: 23.24, z: 6.95, h: 1.34, ...TUCH_MASS },
]
// Das obere, fuer alles, was nur eines kennt (Tests, Masse).
export const TRAMPOLIN = TRAMPOLINE[0]

// Die beiden Plaetze liegen 8,0 m auseinander, ihre Saeume reichen je 5,9 m
// weit: sie ueberlappen. Bis 17.11. zaehlte nur der erste, der traf – wo
// der Saum des oberen anfing, sprang der Boden um 0,22 m (bei z 6,15 unter
// dem oberen Tuch), und wer dort bergauf fuhr, wurde mit bis zu 13,5 m/s
// hochgeworfen. Jetzt wirken beide zugleich: jeder mit seinem Gewicht w,
// das des anderen weicht ihm im selben Mass (w0·(1−w1)). Auf einem ebenen
// Platz (w = 1) zaehlt so nur er, und dazwischen gibt es keine Kante.
// Bounding-Box der Trampoline + statischer Gewichtspuffer: spart ~80 ms
// Startzeit und Millionen Array-Allokationen in terrainHeight().
const TRAMP_MAX_R = TUCH_MASS.eben + TUCH_MASS.saum
const TRAMP_MIN_X = Math.min(...TRAMPOLINE.map((t) => t.x)) - TRAMP_MAX_R
const TRAMP_MAX_X = Math.max(...TRAMPOLINE.map((t) => t.x)) + TRAMP_MAX_R
const TRAMP_MIN_Z = Math.min(...TRAMPOLINE.map((t) => t.z)) - TRAMP_MAX_R
const TRAMP_MAX_Z = Math.max(...TRAMPOLINE.map((t) => t.z)) + TRAMP_MAX_R
const _trampW = new Float64Array(TRAMPOLINE.length)

function trampolinPlatz(x, z, h) {
  if (x <= TRAMP_MIN_X || x >= TRAMP_MAX_X || z <= TRAMP_MIN_Z || z >= TRAMP_MAX_Z) return h
  let rest = 1, summe = 0, gewicht = 0, mulde = 0
  const n = TRAMPOLINE.length
  for (let i = 0; i < n; i++) {
    const T = TRAMPOLINE[i]
    const dx = x - T.x, dz = z - T.z
    const d = Math.sqrt(dx * dx + dz * dz)
    mulde += muldeTiefe(d)
    _trampW[i] = d >= T.eben + T.saum ? 0 : 1 - smooth(Math.max(0, d - T.eben) / T.saum)
  }
  for (let i = 0; i < n; i++) {
    const wi = _trampW[i]
    if (!wi) continue
    rest *= 1 - wi
    let g = wi
    for (let k = 0; k < n; k++) if (k !== i) g *= 1 - _trampW[k]
    summe += g * TRAMPOLINE[i].h
    gewicht += g
  }
  if (gewicht <= 0) return h - mulde
  return h + (1 - rest) * (summe / gewicht - h) - mulde
}

// Die Mulde hat einen flachen Boden und steile Raender: das Tuch sinkt nicht
// nur in der Mitte tief ein, sondern ueberall, wo die Delle hinwandert. Eine
// Schuessel (Kosinus ueber den ganzen Kreis) war 1,5 m vor der Mitte nur noch
// 0,5 m tief, und dort ragte der Grund durch das Tuch.
export function muldeTiefe(d) {
  const T = TUCH_MASS
  const aussen = T.r - 0.1
  if (d >= aussen) return 0
  return T.mulde * (1 - smooth(Math.max(0, (d - (aussen - 0.9)) / 0.9)))
}

// Auf welchem Tuch steht (x, z)? Das Trampolin oder null.
export function imTrampolin(x, z, rand = 0) {
  for (const T of TRAMPOLINE) if (Math.hypot(x - T.x, z - T.z) < T.r - rand) return T
  return null
}

export function stegDeck(x, z) {
  const l = stegLage(x, z)
  return Math.abs(l.laengs) <= DECK.halbL && Math.abs(l.quer) <= DECK.halbQ + 0.2 ? l : null
}

// --- Pistenbaender ----------------------------------------------------------
// Ein Band zieht das Gelaende entlang einer Linie auf ein gleichmaessiges
// Gefaelle. In der Mitte wirkt es voll, zu den Seiten und an beiden Enden
// laeuft es weich aus – so entsteht eine fahrbare Bahn, ohne dass eine Kante
// in den Hang geschnitten wird.
//
// Die Hoehen der Stuetzpunkte sind feste Zahlen und keine Abfragen: die
// Hoehenfunktion darf sich nicht selbst aufrufen. Anfangs- und Endhoehe sind
// dem natuerlichen Gelaende abgemessen, dazwischen liegen sie auf einer
// Geraden. Dadurch trifft das Band an seinen Enden das Gelaende von selbst
// und muss dort nichts mehr ausgleichen.
//
// Ein Stuetzpunkt darf seine eigene Breite mitbringen ({ x, z, h, w }); dann
// wird sie entlang der Bahn gemischt wie die Hoehe. Gebraucht an der Gabel
// der Nordabfahrt: dort liegen Schanze und Steg nebeneinander, und auf
// vierzehn Metern war fuer beide kein Platz.
function makeLane(points, { width, feather, endFade, bank = 0, flat = 0.55 }) {
  const segments = []
  let total = 0
  let widest = width
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const len = Math.hypot(dx, dz)
    segments.push({
      x: a.x, z: a.z, dx, dz, len2: dx * dx + dz * dz, h0: a.h, h1: b.h, s0: total, len,
      w0: a.w ?? width, w1: b.w ?? width,
    })
    widest = Math.max(widest, a.w ?? width, b.w ?? width)
    total += len
  }
  const reach = widest * 0.5 + feather
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
  }
  return {
    points, segments, total, width, feather, endFade, reach, bank,
    flatShare: flat,
    minX: minX - reach, maxX: maxX + reach, minZ: minZ - reach, maxZ: maxZ + reach,
  }
}

// Wieviel das Band an dieser Stelle zieht (0 = gar nicht) und auf welche
// Hoehe. Getrennt zurueckgegeben, damit die Hoehenfunktion das feine
// Schneerauschen behalten kann – eine glattgezogene Piste soll trotzdem
// Textur haben.
function laneAt(x, z, lane) {
  if (x < lane.minX || x > lane.maxX || z < lane.minZ || z > lane.maxZ) return null
  // Nicht den naechsten Abschnitt gewinnen lassen, sondern alle gewichtet
  // mitteln. An einem Knick treffen zwei Abschnitte mit verschiedenen
  // Zielhoehen aufeinander; wer nur den naechsten nimmt, bekommt genau auf
  // der Winkelhalbierenden eine Stufe ins Gelaende geschnitten. Das Gewicht
  // faellt mit der vierten Potenz, damit entfernte Abschnitte nichts ziehen.
  let bestD = Infinity
  let sumW = 0
  let sumT = 0
  let sumS = 0
  let sumB = 0
  for (const g of lane.segments) {
    let t = ((x - g.x) * g.dx + (z - g.z) * g.dz) / g.len2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const px = g.x + g.dx * t
    const pz = g.z + g.dz * t
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz)
    const d = Math.sqrt(d2)
    if (d < bestD) bestD = d
    const w = 1 / (d2 * d2 + 0.05)
    sumW += w
    sumT += w * (g.h0 + (g.h1 - g.h0) * t)
    sumS += w * (g.s0 + g.len * t)
    sumB += w * (g.w0 + (g.w1 - g.w0) * t)
  }
  const target = sumT / sumW
  const s = sumS / sumW
  const half = (sumB / sumW) * 0.5
  if (bestD > half + lane.feather) return null
  // Bande: zur Mitte hin flach, nach aussen ansteigend. Sie macht aus der
  // Bahn eine Rinne, in der man die Kurve halten kann, statt oben hinaus zu
  // schiessen. Quadratisch, damit der Uebergang von Sohle zu Wand weich ist.
  // Wie hoch sie tatsaechlich wird, entscheidet erst die Hoehenfunktion:
  // aufgeschuettet wird nur, wo das Gelaende unter der Bahn liegt.
  let bank = 0
  const flatHalf = half * lane.flatShare
  if (lane.bank > 0 && bestD > flatHalf) {
    const t = Math.min(1, (bestD - flatHalf) / (half - flatHalf))
    bank = lane.bank * t * t
  }
  const side = bestD <= half ? 1 : smooth((half + lane.feather - bestD) / lane.feather)
  const ends = smooth(Math.min(1, Math.min(s, lane.total - s) / lane.endFade))
  const weight = side * ends
  return weight <= 0.001 ? null : { weight, base: target, bank }
}

// Die Rodelbahn vom Gipfel nach Osten. Sie faengt dort an, wo der Lift den
// Fahrer absetzt – man steigt aus und ist im Start – holt dann nach Osten in
// den Wald aus und kommt in einer Schleife bis kurz vor den umgestuerzten
// Stamm im Tal. Zwischen ihr und der Lifttrasse bleibt die freie Abfahrt.
//
// Die Bahn ist bewusst kurvig gelegt und nicht die kuerzeste Linie: gerade
// nach unten ist die Falllinie, aber kein Vergnuegen. Ueber ihre Laenge
// dreht sie sich in Summe um gut 220 Grad.
//
// Sie endet dort, wo der Hang endet, und laeuft nicht mehr zwanzig Meter
// flach ins Tal aus. Das hat zwei Gruende: flaches Ausrollen ist keine
// Fahrt mehr, und die Querachse des Ziels zeigt hier ueber den Bildschirm
// statt in die Blickachse. Bei fester Kamera ist ein Bogen, dessen Achse in
// die Blickrichtung zeigt, nur ein senkrechter Strich.
//
// Die Hoehen sind nicht auf ein gleichmaessiges Gefaelle gerechnet, sondern
// ein geglaettetes, streng fallendes Abbild des natuerlichen Gelaendes: der
// Berg gibt sein Gefaelle nun einmal oben her und laeuft unten flach aus. So
// bleibt der groesste Auf- oder Abtrag unter anderthalb Metern – haette man
// eine Gerade erzwungen, waere unten ein fuenf Meter hoher Damm noetig
// gewesen. Oben 19 bis 31 Grad, unten Auslauf.
//
// Breite 17 statt 13: in dreizehn Metern standen die Tore 3,4 aus der Mitte,
// und wer einfach geradeaus in der Rinne blieb, traf fast jedes. Mit vier
// Metern mehr koennen sie weit genug auseinander stehen, dass man
// wirklich von Tor zu Tor schwingen muss. Rechts stehen Fels und Wald bei
// 8 Metern; der dritte und vierte Stuetzpunkt sind deshalb einen Meter nach
// links (hangseitig zur freien Piste) gerueckt, damit die Bande nicht durch
// den Felsen laeuft.
export const SLED_LANE = makeLane([
  { x: -53, z: -56, h: 27.50 },
  { x: -45, z: -61, h: 24.90 },
  { x: -36.4, z: -59.1, h: 20.23 },
  { x: -29.8, z: -53.4, h: 15.50 },
  { x: -26, z: -45, h: 10.79 },
  { x: -18, z: -41, h: 5.24 },
  { x: -11, z: -36, h: 2.34 },
  { x: -6, z: -30, h: 1.90 },
  { x: -2, z: -25, h: 1.55 },
], { width: 17, feather: 9, endFade: 8, bank: 1.35, flat: 0.5 })

// Die Nordabfahrt ueber die Rueckseite. Sie beginnt hinter dem Gipfel, faellt
// nach Norden ab und dreht dann in einem langen Rechtsbogen ueber das Kar nach
// Osten, bis sie oben am Funpark ankommt. Von dort faehrt man weiter in den
// Park und ins Tal – die Runde schliesst sich also: Lift, Rueckseite, Funpark.
//
// Achtzig Meter, knapp dreizehn Meter Fall, im Mittel 9,1 Grad. Das Profil ist
// bewusst ungleich: oben 13 bis 15 Grad als Einfahrt hinter dem Gipfel, danach
// sieben bis zehn Grad ueber den ganzen Bogen, zuletzt eine flache Schulter vor
// dem Funpark. Gleichmaessige neun Grad ueber achtzig Meter waeren eine Rampe
// und keine Abfahrt.
//
// Die Hoehen sind – wie bei der Rodelbahn – ein geglaettetes, streng fallendes
// Abbild des gewachsenen Bodens, nicht eine gerechnete Gerade. Weil die
// Schulter vorher schon fast genau unter der Bahn liegt, bleibt der groesste
// Auftrag bei 0,50 und der groesste Abtrag bei 1,15 Metern. Wer die Zahlen
// aendert, muss beides nachmessen: sobald daraus Meter werden, steht hier ein
// Damm im Kar.
export const NORTH_LANE = makeLane([
  { x: -58, z: -72, h: 25.17 },
  { x: -57, z: -81, h: 23.05 },
  { x: -51, z: -87, h: 20.78 },
  { x: -42, z: -88, h: 19.15 },
  { x: -32, z: -85, h: 17.71, w: 19 },
  { x: -22, z: -80, h: 16.21, w: 22 },
  { x: -12, z: -76, h: 14.48, w: 22 },
  { x: -2, z: -71, h: 13.06, w: 17 },
  { x: 6, z: -65, h: 12.32 },
], { width: 14, feather: 9, endFade: 7, bank: 1.2, flat: 0.5 })

// Der Funpark – 8 bis 12 Grad. Flach genug, dass man die Figuren trifft statt
// sie zu ueberfahren, steil genug, dass man ohne Nachdruecken durchkommt.
//
// Er liegt jetzt in der Luecke zwischen Rodelbahn und Kinderland und laeuft
// nach Norden ins Tal aus, statt quer im Suedosten zu haengen. Das ist eine
// Frage der Erreichbarkeit: vorher endete er dort, wo sonst nichts ist, jetzt
// laeuft er genau zwischen den beiden Anlagen hindurch, an denen man ohnehin
// vorbeikommt. Das Gefaelle liefert nach wie vor die Flanke des Sportbergs im
// Sueden – deshalb liegt der Einstieg oben im Sueden und nicht im Tal.
// Ganz oben liegt eine Terrasse: sechs Meter mit knapp sieben Grad, bevor es
// mit gut zwanzig Grad in den Park hineingeht. Sie liegt genau auf der Achse
// des Bandes, damit kein Knick entsteht, und ihre Hoehen folgen dem
// gewachsenen Boden auf einen halben Meter genau – ein Plateau, das man
// aufschuetten muesste, waere hier eine Rampe im Nichts.
//
// endFade ist von acht auf vier Meter herunter: bei acht waere die Terrasse
// zur Haelfte wieder ausgeblendet und damit keine.
//
// Unten haengt ein Auslauf dran, der nach Westen in die Talsohle dreht. Er
// traegt nichts mehr – er ist nur der Platz, auf dem die kleine Schanze
// auslaeuft. Nach Osten ginge es nicht: dort steigt schon die Kuppe des
// Kinderlands an, und ein Landehang, der bergauf laeuft, ist eine Wand.
export const PARK_LANE = makeLane([
  { x: 10.0, z: -60.4, h: 11.20 },
  { x: 13.0, z: -55.2, h: 10.50 },
  { x: 16.0, z: -50.0, h: 8.13 },
  { x: 20, z: -43, h: 6.90 },
  { x: 24, z: -36, h: 5.20 },
  { x: 27, z: -29, h: 3.55 },
  { x: 29.5, z: -22, h: 2.10 },
  { x: 30.5, z: -18, h: 1.55 },
  { x: 28.8, z: -13.8, h: 1.20 },
], { width: 16, feather: 7, endFade: 4 })

// Der Uebungshang des Kinderlands: vom Muldenrand bei der Huette hinauf auf
// die Kuppe im Osten. Ein einziges Band traegt beides – den Zauberteppich an
// seinem Westrand und die Uebungsstrecke daneben. Genau so ist ein echtes
// Kinderland gebaut, und es spart die zweite Trasse.
//
// Das Gelaende darunter ist eine Kuppe, also in der Mitte steiler als an den
// Enden. Ein Band mit streng gleichem Gefaelle muesste unten anderthalb Meter
// auffuellen; diese Knoten folgen dem Berg ein Stueck weit und bleiben
// trotzdem zwischen 17 und 22 Grad – gleichmaessig genug fuer ein Foerderband.
export const KINDER_LANE = makeLane([
  { x: 31.0, z: 19.0, h: -1.20 },
  { x: 34.5, z: 13.5, h: 0.85 },
  { x: 38.0, z: 8.0, h: 3.25 },
  { x: 41.5, z: 2.5, h: 5.85 },
  { x: 45.0, z: -3.0, h: 8.14 },
], { width: 16, feather: 7, endFade: 6, flat: 0.6 })

// Das Band der frueheren Leuchtstrecke westlich des Kinderlands. Die Strecke
// selbst ist weg (Ansage 09.10.: zu langweilig, eine gerade Linie ohne
// Aufgabe), ihr Band bleibt: es ist die glatte Westabfahrt von der Kuppe
// hinunter, und auf halber Hoehe liegt darin das Trampolin. Gleichmaessige
// 8,6 Grad, hauptsaechlich aufgeschuettet, stellenweise ein Viertelmeter
// abgetragen.
//
// Es steht als letztes in der Reihe: die Baender werden nacheinander
// verrechnet, und wo zwei sich ueberlagern, gewinnt in der Mitte das spaetere.
// Oben trifft es auf den Auslauf des Funparks, und was zwei Baender an
// derselben Stelle verschieden hoch haben wollen, wird eine Stufe.
//
// Sie bleibt gerade und wird keine Halfpipe – das war einmal versucht und ist
// zweimal gescheitert. Fahrerisch: wer eine Wand anschneidet, bekommt Hoehe
// aus der Steigrate des Bodens, behaelt aber seine Fahrtrichtung. Die Wand
// gibt nicht zurueck, was sie nimmt, also wird man aus der Pipe geworfen
// statt in ihr gehalten. Baulich: die Bande reicht mit ihrem Federsaum ueber
// das Band hinaus, und dort drueben liegt der Zauberteppich.
//
// Das Band greift an beiden Enden zwei Meter ueber die alte Strecke
// (34, −9,9) bis (20, 12) hinaus: der endFade nimmt ihm an den Enden die
// Wirkung.
export const SHOOT_LANE = makeLane([
  { x: 35.07, z: -11.59, h: 4.66 },
  { x: 18.93, z: 13.69, h: 0.10 },
], { width: 8, feather: 4, endFade: 1.5 })

// Der Bremshang des Kinderlands (Ansage 10.10.): eine kleine Abfahrt von
// der Kuppe gerade nach Westen hinunter, unten die rote Bremslinie im
// Flachen. Sie laeuft durch die Senke zwischen Kuppe und Funpark, die zuvor
// eine Kuhle war (KUHLE unten fuellt den Rest), und kreuzt dabei den Kopf
// der Westabfahrt (35, −11,6): wer will, biegt dort zu den Trampolinen ab.
// Nach Norden fasst sie ein Zaun ein (kinderland.js).
//
// Die erste Fassung bog an der Flanke nach Norden aus, um flacher zu
// bleiben; gewuenscht war sie gerade (zweite Skizze 10.10.). Damit sie
// trotzdem nicht steiler als der Uebungshang wird, beginnt sie oben auf der
// Kuppe statt an ihrer Kante: oben 21 Grad, nach unten auslaufend (18, 10,
// dann 3 Grad im Auslauf). Der Zaun der Kuppe steht deshalb nicht mehr
// quer, und der gruene Schneemann ist zur Seite gerueckt. Der Saum ist
// mit 3 m schmal: mit 5 reichte er bis in den Landehang der kleinen Schanze
// im Funpark und hob ihn an (tests/sprung.test.js).
export const BREMS_LANE = makeLane([
  { x: 44.8, z: -12.0, h: 8.00 },
  { x: 40.2, z: -12.2, h: 6.20 },
  { x: 36.4, z: -12.4, h: 4.75 },
  { x: 33.6, z: -12.4, h: 3.85 },
  { x: 31.3, z: -12.3, h: 3.45 },
  { x: 28.6, z: -12.1, h: 3.30 },
], { width: 7, feather: 3, endFade: 2, flat: 0.6 })

// Die Reihenfolge entscheidet, wer sich an einer Ueberlagerung durchsetzt: das
// spaetere Band gewinnt auf seiner eigenen Mittellinie. NORTH_LANE steht vor
// PARK_LANE, weil beide sich oben am Funpark auf sieben Metern begegnen und
// dort der Funpark-Einstieg stimmen muss, nicht die Zufahrt.
const LANES = globalThis.__noLanes ? [] : [SLED_LANE, NORTH_LANE, PARK_LANE, KINDER_LANE, SHOOT_LANE, BREMS_LANE]

// --- Figuren im Funpark ------------------------------------------------------
// Schanzen, Wellen und Kanten sind Gelaende und keine Aufbauten. Nur so faehrt
// man wirklich darueber: Boden, Kollision und Kamera lesen alle dieselbe
// Funktion. Ein Aufbau waere ein Objekt, durch das man hindurchfaehrt.
//
// Alle Figuren rechnen in einem lokalen System: u laeuft in Fahrtrichtung,
// v quer dazu.
function local(x, z, f) {
  const ax = x - f.x
  const az = z - f.z
  return { u: ax * f.dx + az * f.dz, v: -ax * f.dz + az * f.dx }
}

// Absprung mit Landehang.
//
// Frueher brach die Schanze hinter der Kante nach anderthalb Einheiten ab und
// ging gleich wieder in die Bahn ueber. Das hatte zwei Folgen: der Flug endete
// auf flachem Boden, und wer bergauf fuhr, traf hinten eine fast senkrechte
// Wand – bergauf gab es dadurch mehr Airtime als bergab, also genau
// verkehrt herum.
//
// Jetzt liegt hinter der Kante ein Landehang mit gleichmaessiger Neigung: von
// der Kante hinunter unter die Bahnsohle, dort ein gerundeter Knick, dann ein
// flacher Auslauf zurueck auf Bahnhoehe. Bergab verlaengert das den Flug und
// faengt ihn weich auf. Bergauf klettert man nur noch ueber gut dreissig Grad
// statt ueber eine Wand – und die Steigung vor der Kante entscheidet ueber
// den Absprung.
//
// Der Landehang ist bewusst gerade und nicht weich geschwungen. Eine weiche
// Kurve waere in der Mitte doppelt so steil wie im Mittel, und diese Mitte
// waere bergauf wieder eine Schanze.
function kicker(x, z, f) {
  const { u, v } = local(x, z, f)
  const hw = f.width * 0.5
  const av = Math.abs(v)
  const land = f.landing
  const dip = f.dip
  const knuckle = f.knuckle ?? 0.5   // wo im Landehang die Sohle liegt
  const flank = 3.0
  if (u > land || u < -f.length || av > hw + flank) return 0
  const side = av <= hw ? 1 : smooth((hw + flank - av) / flank)

  if (u <= 0) {
    // Kubisch statt quadratisch: der Fuss bleibt flach, die Steigung sammelt
    // sich an der Kante. Genau dort entscheidet sich der Absprung – bei einem
    // quadratischen Profil verteilt sie sich zu gleichmaessig und der Fahrer
    // rollt ueber die Kante, statt abzuheben.
    const a = Math.min(1, (u + f.length) / f.length)
    return f.height * a * a * a * side
  }

  const t = u / land
  // Beide Geraden ueber ihren Abschnitt hinaus verlaengert und dann ineinander
  // geblendet – das rundet den Knick an der Sohle, ohne die Neigung der
  // Flanken zu veraendern.
  const slope = f.height + (-dip - f.height) * (t / knuckle)
  const runout = -dip * (1 - (t - knuckle) / (1 - knuckle))
  const w = smooth(Math.min(1, Math.max(0, (t - knuckle) / 0.18 + 0.5)))
  return (slope * (1 - w) + runout * w) * side
}

// Wellenbahn: eine Reihe weicher Buckel, die an beiden Enden ausklingt.
function rollers(x, z, f) {
  const { u, v } = local(x, z, f)
  const half = (f.spacing * f.count) * 0.5
  const av = Math.abs(v)
  const hw = f.width * 0.5
  if (Math.abs(u) > half || av > hw + 2) return 0
  const side = av <= hw ? 1 : smooth((hw + 2 - av) / 2)
  const wave = Math.cos((u / f.spacing) * Math.PI * 2) * 0.5 + 0.5
  const fade = smooth(Math.min(1, (half - Math.abs(u)) / (f.spacing * 0.6)))
  return f.height * wave * side * fade
}

// Schneekante zum Aufsteigen: flaches Dach, an den Enden angerampt.
function ledge(x, z, f) {
  const { u, v } = local(x, z, f)
  const half = f.length * 0.5
  const hw = f.width * 0.5
  const av = Math.abs(v)
  if (Math.abs(u) > half || av > hw + 1.2) return 0
  const ends = smooth(Math.min(1, (half - Math.abs(u)) / f.ramp))
  const side = av <= hw ? 1 : smooth((hw + 1.2 - av) / 1.2)
  return f.height * ends * side
}

// Die Figuren liegen der Reihe nach im Band. Richtung ist jeweils die
// Fahrtrichtung des Bandes an der Stelle.
//
// Die Hoehe einer Schanze ist nicht ihr Absprungwinkel: das Band faellt
// darunter mit knapp 10 Grad weiter, das frisst einen Teil der Rampe. Was
// zaehlt, ist die Steigung an der Kante, und die ist beim kubischen Profil
// 3*Hoehe/Laenge minus dem Gefaelle des Bandes.
//
// Seit 04.10. fliegt man im Park frei und leichter (freiFlug, SPRUNG.
// schwerkraft), und die Kante wirft hoch statt weit. Damit landet jeder
// Flug 11 bis 14 m hinter der Kante, gleich ob mit Pop oder ohne – und
// genau dorthin reicht der Landehang (Knick bei 14 m). Gemessen bei Tempo
// 11 bis 15: grosse Schanze 1,7–1,9 s ohne Taste, 2,0–2,1 s mit Pop; kleine
// 1,1–1,2 s und 1,5 s. Vorher landeten beide im Flachen hinter dem
// Landehang oder an der naechsten Rampe.
//
// Der Platz ist knapp gerechnet. Rampe und Landehang brauchen zusammen gut
// zwanzig Meter, zweimal hintereinander, und unter s 48 liegt die Mulde,
// hinter der das Gelaende wieder steigt – ein Landehang dort waere ein
// Gegenhang. Deshalb steht die grosse Schanze oben, wo das Band noch steil
// ist, die kleine darunter, und die Wellen sind aus der Mitte an den linken
// Rand vor die Boxen gerueckt.
//
// Quer dazu ist der Park in drei Spuren geteilt: in der Mitte die
// Sprunglinie, links Wellen und Boxen, rechts das lange Rail. Der seitliche
// Versatz von siebeneinhalb Einheiten ist kein Geschmack, sondern Rechnung:
// die Flanke einer Schanze reicht mit halber Breite plus drei Einheiten
// Auslauf bis 6,5 – wer naeher liegt, haengt schief in der Boeschung. Nach
// aussen begrenzt die flache Breite des Bandes.
export const PARK_FEATURES = [
  { kind: 'rollers', x: 12.59, z: -38.84, dx: 0.496, dz: 0.868, count: 3, spacing: 3.2, height: 0.7, width: 5 },
  { kind: 'kicker', x: 16.74, z: -48.70, dx: 0.496, dz: 0.868, length: 5.5, width: 7.0, height: 1.8, landing: 16, dip: 0.4, knuckle: 0.88 },
  { kind: 'box', x: 17.65, z: -31.79, dx: 0.394, dz: 0.919, length: 7.4, width: 1.5, height: 0.42, ramp: 1.2 },
  { kind: 'box', x: 21.03, z: -21.15, dx: 0.270, dz: 0.963, length: 9.4, width: 2.0, height: 0.60, ramp: 1.5 },
  { kind: 'ledge', x: 34.49, z: -30.34, dx: 0.336, dz: 0.942, length: 12, width: 2.6, height: 0.85, ramp: 2.2 },
  { kind: 'kicker', x: 25.72, z: -31.98, dx: 0.200, dz: 0.980, length: 5.5, width: 7.0, height: 1.5, landing: 16, dip: 0.4, knuckle: 0.88 },
]

// Ist der Punkt im Funpark? Gemessen wird am Band selbst, nicht an einem
// zusaetzlichen Rechteck – der Park ist genau das, was das Band abdeckt.
// Gebraucht wird das fuer die Tricks: sie sollen dort gehen, wo Figuren
// stehen, und nicht auf der Piste.
export function inFunpark(x, z) {
  return laneAt(x, z, PARK_LANE) !== null
}

// Wie sehr der Fahrer gerade auf die Schanze zuhaelt (0 bis 1). Auf der
// Anfahrt pendelt er nicht: der Schwung schlaegt bis 0,55 rad aus, und
// damit ging der Flug um bis zu 2,6 Meter seitlich neben die Schanze.
export function schanzeAnlauf(x, z) {
  const { u, v } = schanzeLage(x, z)
  if (u > 0.5 || u < -SCHANZE.laenge - 10 || Math.abs(v) > SCHANZE.halb + SCHANZE.flanke) return 0
  return u > -SCHANZE.laenge - 4 ? 1 : smooth((u + SCHANZE.laenge + 10) / 6)
}

// Auf dem Steg pendelt der Fahrer ebenfalls nicht: der Schwung traegt ihn
// gut anderthalb Meter zur Seite, und der tragende Streifen ist vier breit.
export function aufSteg(x, z) {
  const e = BRUECKE.ebene
  const rx = x - BRUECKE.x
  const rz = z - BRUECKE.z
  const laengs = rx * e.ux + rz * e.uz
  const quer = Math.abs(-rx * e.uz + rz * e.ux)
  return Math.abs(laengs) < e.laenge / 2 + 6 && quer < BRUECKE.halb + 1.5
}

// Steht der Fahrer am Absprung der Klammschanze? Dort fliegt er frei und
// springt wie im Park (Pop, Figuren), aber mit der Schwerkraft des Tals –
// die Weiten an der Klamm sind darauf gemessen.
export function klammFlug(x, z) {
  const { u, v } = schanzeLage(x, z)
  return u > -SCHANZE.laenge - 1 && u < 1 && Math.abs(v) < SCHANZE.halb + SCHANZE.flanke
}

// Wo ein Flug ballistisch ist. Sonst rechnet das Fahrmodell die Flughoehe
// ueber dem Boden darunter: faellt der Boden weg, sinkt der Fahrer mit. Fuer
// Kicker mit Landehang ist das gutmuetig, ueber eine Luecke aber falsch –
// ueber der Klamm tauchte er im Flug viereinhalb Meter mit hinab. Wo diese
// Funktion ja sagt, fliegt er auf fester Hoehe weiter, bis der Boden ihn
// wieder hat. Gefragt wird einmal, beim Absprung.
//
// Im Funpark ja – dort traegt der Landehang den Flug, und erst so zaehlt er:
// wer weiter fliegt, faellt tiefer und hat laenger Zeit fuer die Figur. Und
// an der Klammschanze, wo sonst niemand ueber die Rinne kaeme. Und ueber
// den Trampolinen: unter dem Tuch liegt eine Mulde, und mit ihr sank der Fahrer
// sonst in jedem Sprung anderthalb Meter mit hinab.
export function freiFlug(x, z) {
  return parkFlug(x, z) || klammFlug(x, z) || !!imTrampolin(x, z)
}

// Wo ein Absprung nach den Regeln des Parks fliegt (leichtere Schwerkraft,
// Kante wirft hoch statt weit, freier Flug). Enger als inFunpark: dessen
// Saum reicht fuenfzehn Meter ueber die Mittellinie hinaus, bis auf den
// Kopf der Westabfahrt des Kinderlands und das Ende der Nordabfahrt – dort
// soll ein Hopser bleiben, wie er war. Gezaehlt wird nur, wo das Band voll zieht.
export function parkFlug(x, z) {
  const hit = laneAt(x, z, PARK_LANE)
  return hit !== null && hit.weight >= 0.9
}

// Faehrt der Fahrer gerade eine Schanze hinauf oder auf eine Box zu? Dort
// pendelt er nicht. Sonst traf er die Kante bis zu 30 Grad schraeg und flog
// neben den Landehang, und eine Box (1,5 m breit) verfehlte er ohne Lenken
// um 2,8 m.
export function vorFigur(x, z) {
  for (const f of PARK_FEATURES) {
    if (f.kind !== 'kicker' && f.kind !== 'box') continue
    const { u, v } = local(x, z, f)
    if (f.kind === 'kicker' && u > -f.length - 1 && u < 0.5 && Math.abs(v) < f.width * 0.5 + 1) return true
    if (f.kind === 'box' && u > -f.length * 0.5 - 5 && u < f.length * 0.5 && Math.abs(v) < f.width * 0.5 + 1.5) return true
  }
  return false
}

// Auf welchem Deck einer Box steht der Punkt? Liefert die Box mit der Lage
// darauf (u laengs, v quer, `ende`: u, an dem das Deck aufhoert), sonst
// null. Das Deck ist das flache Dach der Aufschuettung; die Anrampung an
// den Enden gehoert nicht dazu, dort faellt der Schnee schon ab.
export function boxDeck(x, z) {
  for (const f of PARK_FEATURES) {
    if (f.kind !== 'box') continue
    const { u, v } = local(x, z, f)
    const ende = f.length * 0.5 - f.ramp + 0.2
    if (Math.abs(u) <= ende && Math.abs(v) <= f.width * 0.5 + 0.7) return { f, u, v, ende }
  }
  return null
}

// Liegt der Punkt auf einer Box samt ihrer Anrampung? Dort wirft die
// Anrampung nicht ab: 42 cm auf 1,2 m hoben den Fahrer bei Tempo 10 mit
// gut 6 m/s in die Luft, und er flog ueber das ganze Deck hinweg.
export function ueberBox(x, z) {
  for (const f of PARK_FEATURES) {
    if (f.kind !== 'box') continue
    const { u, v } = local(x, z, f)
    if (Math.abs(u) <= f.length * 0.5 && Math.abs(v) <= f.width * 0.5 + 0.6) return true
  }
  return false
}

// Wo der Boden nicht von selbst abwirft: Boxen samt Anrampung (siehe oben)
// und die Wellen. Die Wellen stehen seit 04.10. vor den Boxen, und jede
// warf bei Tempo 10 einen Hopser von 0,8 s – der letzte trug ueber die
// erste Box hinweg. Jetzt sind sie zum Pumpen da; wer auf dem Anstieg
// einer Welle die Leertaste drueckt, bekommt ihren Schwung als Pop dazu.
export function ohneAbwurf(x, z) {
  if (ueberBox(x, z)) return true
  // In der Klamm wirft nichts ab: wer an ihrer Wand hinauffaehrt, flog an
  // der Oberkante bis 5,7 m hoch. Nur die Kante der Klammschanze, die genau
  // dort liegt, soll werfen.
  if (klammAt(x, z) < -0.05 && !klammFlug(x, z)) return true
  // Eine Bruecke ist keine Schanze: weder auf dem Deck noch an seinen Enden.
  {
    const l = stegLage(x, z)
    if (Math.abs(l.laengs) < DECK.halbL + STEG_AUSLAUF && Math.abs(l.quer) < 4) return true
  }
  for (const f of PARK_FEATURES) {
    if (f.kind !== 'rollers') continue
    const { u, v } = local(x, z, f)
    if (Math.abs(u) <= f.spacing * f.count * 0.5 && Math.abs(v) <= f.width * 0.5 + 2) return true
  }
  return false
}

// Steht der Fahrer gerade auf einer Box oder der Schneekante? Gebraucht wird
// das nur fuer die Rueckmeldung – ein Slide auf der Box heisst anders als
// einer im Schnee. Geprueft wird das Rechteck der Figur, nicht die Hoehe:
// wer knapp danebensteht, ist eben nicht drauf.
export function onParkRail(x, z) {
  for (const f of PARK_FEATURES) {
    if (f.kind !== 'box' && f.kind !== 'ledge') continue
    const { u, v } = local(x, z, f)
    if (Math.abs(u) < f.length * 0.5 - f.ramp * 0.5 && Math.abs(v) < f.width * 0.5 + 0.35) return true
  }
  return false
}

const PARK_BOX = (() => {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const f of PARK_FEATURES) {
    const reach = f.kind === 'kicker'
      ? Math.max(f.length, f.landing) + f.width * 0.5 + 3.5
      : f.kind === 'rollers'
        ? f.spacing * f.count * 0.5 + f.width * 0.5 + 2.5
        : f.length * 0.5 + f.width * 0.5 + 1.5
    if (f.x - reach < minX) minX = f.x - reach
    if (f.x + reach > maxX) maxX = f.x + reach
    if (f.z - reach < minZ) minZ = f.z - reach
    if (f.z + reach > maxZ) maxZ = f.z + reach
  }
  return { minX, maxX, minZ, maxZ }
})()

function parkFeatures(x, z) {
  if (x <= PARK_BOX.minX || x >= PARK_BOX.maxX || z <= PARK_BOX.minZ || z >= PARK_BOX.maxZ) return 0
  let add = 0
  for (const f of PARK_FEATURES) {
    if (f.kind === 'kicker') add += kicker(x, z, f)
    else if (f.kind === 'rollers') add += rollers(x, z, f)
    // Kante und Box haben dieselbe Form – ein flaches Dach mit angerampten
    // Enden. Der Unterschied liegt allein darauf: auf der Kante liegt ein
    // Rohr, auf der Box eine Holzplatte.
    else add += ledge(x, z, f)
  }
  return add
}


// Signierter Abstand zum Rand der Spielflaeche: negativ innerhalb, positiv
// ausserhalb. Weil die Flaeche aus mehreren Kreisen besteht, gewinnt der
// naechstgelegene – so entsteht eine weiche Acht statt harter Kanten.
const BASINS = WORLD.basins
export function playAreaDistance(x, z) {
  let best = Infinity
  for (let i = 0; i < BASINS.length; i++) {
    const b = BASINS[i]
    const dx = x - b.x
    const dz = z - b.z
    const d = Math.sqrt(dx * dx + dz * dz) - b.radius
    if (d < best) best = d
  }
  return best
}

export function terrainHeight(x, z) {
  let h = 0

  // Grosse, traege Wellen – das Grundrelief des Tals.
  h += (fbm(x * 0.0125 + 40, z * 0.0125 + 40, 4) - 0.5) * 11.0
  // Feinere Buckel, damit die Fahrt nie ganz glatt wird.
  h += (fbm(x * 0.055 + 8, z * 0.055 + 8, 3) - 0.5) * 1.9
  // Sehr feines Rauschen fuer Schneeverwehungen.
  const grain = (fbm(x * 0.19, z * 0.19, 2) - 0.5) * 0.34
  h += grain

  // Der Bergarm im Nordwesten: ein breiter Kegel, der zum Gipfel ansteigt.
  // Er traegt die laengste Abfahrt der Karte.
  h += bump(x, z, SUMMIT.x, SUMMIT.z, 52, SUMMIT.height)
  // Zwei vorgelagerte Schultern, damit der Berg nicht wie ein Kegelhut wirkt.
  h += bump(x, z, -34, -44, 26, 7.5)
  h += bump(x, z, -74, -40, 24, 6.0)
  // Eine Mulde als natuerliche Leitlinie der Abfahrt.
  h += bump(x, z, -44, -34, 17, -3.2)

  // Die Rueckseite: Schulter, Grat und Kar. Sie stehen vor den Baendern, damit
  // die neue Abfahrt ihr Gefaelle vom Gelaende bekommt und das Band nur noch
  // glaettet.
  h += ridgeAlong(x, z, SCHULTER_RIDGE)
  h += ridgeAlong(x, z, GRAT_RIDGE)
  h += bump(x, z, KAR.x, KAR.z, KAR.radius, -KAR.depth)

  // Kuppe im Osten – dort steht das Fernrohr.
  h += bump(x, z, 48, -8, 27, 7.2)

  // Sportgelaende im Nordosten: die Flanke eines weit ausserhalb liegenden
  // Schildes. Dazu eine flache Mulde an der Taille zum Talkessel, damit der
  // Uebergang als Senke gelesen wird und nicht als Kante.
  h += bump(x, z, SPORT_HILL.x, SPORT_HILL.z, SPORT_HILL.radius, SPORT_HILL.height)
  h += bump(x, z, 26, -34, 20, -1.4)
  // Sanfter Ruecken, der den mittleren Weg gliedert.
  h += bump(x, z, 4, -10, 28, 3.2)
  // Mulde, in der die Huette steht.
  h += bump(x, z, 33, 17, 19, -2.6)

  // Handgeformte Ruecken und Wellen gliedern die bisher leeren Talraeume.
  // Vor den Pistenbaendern, damit bestehende Anlagen ihre Hoehen behalten.
  h += landscapeHeight(x, z)

  // Zugefrorener See. Bewusst flach: man soll hineinfahren koennen, ohne in
  // ein Loch zu fallen.
  h = lakeGround(x, z, h)
  h = badesteg(x, z, h)

  // Renn- und Funparkband: ziehen ihren Streifen auf gleichmaessiges Gefaelle.
  // Das feine Rauschen kommt danach wieder drauf, damit die Bahn nicht wie
  // gebuegelt aussieht.
  for (const lane of LANES) {
    const hit = laneAt(x, z, lane)
    if (!hit) continue
    let target = hit.base
    if (hit.bank > 0) {
      // Auf der Bergseite ist der Anschnitt selbst schon die Wand. Eine Bande
      // davor ergaebe eine zweite Kante und dazwischen einen Graben – deshalb
      // waechst sie nur dort, wo das Gelaende unter der Bahnsohle liegt.
      const fill = Math.min(1, Math.max(0, (hit.base + hit.bank - h) / hit.bank))
      target += hit.bank * fill
    }
    h = h * (1 - hit.weight) + (target + grain) * hit.weight
  }

  // Die befahrbare Terrasse gliedert den Uebergang ein. Ihre Ebene kommt
  // nach den Baendern, damit Holz und Ski dieselbe Hoehe bekommen.
  h = schuppenAuslauf(x, z, h)
  h = apresGround(x, z, h)
  h = schuppenPlatz(x, z, h)
  h = trampolinPlatz(x, z, h)
  h = kuhleBoeschung(x, z, h)

  // Die Figuren im Funpark sitzen auf dem geglaetteten Band – deshalb erst
  // hier, nach der Bandformung.
  h += parkFeatures(x, z)

  // Die Schanze ueber die Klamm liegt wie die Figuren im Park auf dem
  // fertigen Band.
  h += klammSchanze(x, z)

  // Die Klamm schneidet zuletzt – sie muss durch das fertige Band hindurch,
  // sonst fuellte das Band sie gleich wieder auf. Vorher wird der Streifen
  // unter dem Steg eben gezogen.
  h = stegEbene(x, z, h)
  h += klammAt(x, z)

  // Startplateau: eine flache Terrasse, die sich weich ins Gelaende einfuegt.
  {
    const dx = x - PLATEAU.x
    const dz = z - PLATEAU.z
    const r = PLATEAU.radius * 1.55
    const d2 = dx * dx + dz * dz
    if (d2 < r * r) {
      const d = Math.sqrt(d2) / r
      const blend = smooth(Math.min(1, Math.max(0, (1 - d) / 0.42)))
      // Auf das Zielniveau ueberblenden statt addieren – so wird es wirklich flach.
      h = h * (1 - blend) + PLATEAU.height * blend
    }
  }

  // Gebirgsrand: steigt an, sobald man die Spielflaeche verlaesst. Bewusst
  // niedrig – er soll die Karte schliessen, aber nicht den Himmel wegnehmen.
  const edge = playAreaDistance(x, z)
  if (edge > 0) {
    const t = Math.min(1, edge / WORLD.rimWidth)
    const ridge = 0.6 + 0.85 * fbm(x * 0.06, z * 0.06, 3)
    h += t * t * 17 * ridge
  }

  return h
}

export function terrainNormal(x, z, out) {
  const e = 0.45
  const hL = terrainHeight(x - e, z)
  const hR = terrainHeight(x + e, z)
  const hD = terrainHeight(x, z - e)
  const hU = terrainHeight(x, z + e)
  const nx = hL - hR
  const nz = hD - hU
  const ny = 2 * e
  const len = Math.hypot(nx, ny, nz)
  if (out) return out.set(nx / len, ny / len, nz / len)
  return { x: nx / len, y: ny / len, z: nz / len }
}

// Gefaelle in eine bestimmte Fahrtrichtung: positiv = es geht bergab.
export function slopeAlong(x, z, dirX, dirZ) {
  const step = 1.2
  const here = terrainHeight(x, z)
  const ahead = terrainHeight(x + dirX * step, z + dirZ * step)
  return (here - ahead) / step
}

// Sucht in der Umgebung die flachste Stelle. Gebaeude und Automaten sollen
// nicht am Hang kleben – statt Koordinaten von Hand zu justieren, laesst man
// jede Station selbst den besten Standplatz in ihrer Naehe finden.
export function findFlatSpot(x, z, search = 9, footprint = 2) {
  const relief = (px, pz) => {
    let min = Infinity
    let max = -Infinity
    for (let a = 0; a < 8; a++) {
      const angle = (a / 8) * Math.PI * 2
      for (const r of [footprint * 0.5, footprint]) {
        const h = terrainHeight(px + Math.cos(angle) * r, pz + Math.sin(angle) * r)
        if (h < min) min = h
        if (h > max) max = h
      }
    }
    return max - min
  }

  let best = { x, z, relief: relief(x, z) }
  // Goldener-Winkel-Spirale: gleichmaessige Abdeckung ohne Raster-Artefakte.
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 1; i <= 160; i++) {
    const r = search * Math.sqrt(i / 160)
    const a = i * golden
    const px = x + Math.cos(a) * r
    const pz = z + Math.sin(a) * r
    const value = relief(px, pz)
    // Naeher am Wunschort ist besser – kleine Strafe fuer weite Wege.
    const penalty = (r / search) * 0.22
    if (value + penalty < best.relief) best = { x: px, z: pz, relief: value + penalty }
  }
  return best
}
