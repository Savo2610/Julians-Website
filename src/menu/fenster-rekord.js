// Der eigene Rekord im Fenster der Bestenliste, ohne three.js und DOM.
//
// Die Listen zaehlen nur die letzten 30 Tage (TAGE in worker/slalom.js und
// worker/kabelsee.js). Angeboten wurde das Eintragen aber nur bei einem
// neuen Rekord fuer alle Zeit in diesem Browser: wer vor 31 Tagen 3,92 s
// gefahren war, fiel aus der Liste und kam mit 4,10 nie wieder hinein
// (gemeldet am 25.11.). Darum merkt sich der Browser seine Rekorde mit
// Datum; was aelter als 30 Tage ist, zaehlt fuer das Angebot nicht mehr.
//
// Gemerkt wird nur, was auch angeboten wurde: ohne Netz bleibt ein Lauf
// draussen und sperrt keinen spaeteren.

export const TAGE = 30
const TAG = 86400000
const MAX = 50

// liste: [{ w, t }], jeder Eintrag besser als alle davor. besser(a, b):
// ob a b schlaegt. Ergebnis: der beste Wert im Fenster oder null.
export function fensterBest(liste, besser, jetzt = Date.now()) {
  let best = null
  for (const e of Array.isArray(liste) ? liste : []) {
    if (!Number.isFinite(e?.w) || !(e.t > jetzt - TAGE * TAG)) continue
    if (best === null || besser(e.w, best)) best = e.w
  }
  return best
}

export function istFensterRekord(liste, wert, besser, jetzt = Date.now()) {
  const best = fensterBest(liste, besser, jetzt)
  return best === null || besser(wert, best)
}

export function fensterMerken(liste, wert, jetzt = Date.now()) {
  const frisch = (Array.isArray(liste) ? liste : []).filter((e) => e?.t > jetzt - TAGE * TAG)
  return [...frisch, { w: wert, t: jetzt }].slice(-MAX)
}
