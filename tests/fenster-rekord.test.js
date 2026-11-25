import test from 'node:test'
import assert from 'node:assert/strict'
import { fensterBest, istFensterRekord, fensterMerken, TAGE } from '../src/menu/fenster-rekord.js'

const TAG = 86400000
const jetzt = Date.UTC(2026, 10, 25)
const zeit = (a, b) => a < b
const punkte = (a, b) => a > b

test('Fensterrekord: ohne Eintrag ist jede Fahrt ein Rekord', () => {
  assert.equal(istFensterRekord([], 9.99, zeit, jetzt), true)
  assert.equal(istFensterRekord(null, 9.99, zeit, jetzt), true)
  assert.equal(istFensterRekord('kaputt', 100, punkte, jetzt), true)
})

test('Fensterrekord: im Fenster zaehlt nur, was den eigenen Besten schlaegt', () => {
  const liste = [{ w: 4.2, t: jetzt - 20 * TAG }, { w: 3.92, t: jetzt - 3 * TAG }]
  assert.equal(fensterBest(liste, zeit, jetzt), 3.92)
  assert.equal(istFensterRekord(liste, 4.1, zeit, jetzt), false)
  assert.equal(istFensterRekord(liste, 3.92, zeit, jetzt), false)
  assert.equal(istFensterRekord(liste, 3.9, zeit, jetzt), true)
})

test('Fensterrekord: nach 30 Tagen kommt man mit einer langsameren Zeit wieder hinein', () => {
  // Der gemeldete Fall: 3,92 vor 31 Tagen steht nicht mehr in der Liste,
  // also muss 4,10 wieder angeboten werden.
  const liste = [{ w: 3.92, t: jetzt - (TAGE + 1) * TAG }]
  assert.equal(fensterBest(liste, zeit, jetzt), null)
  assert.equal(istFensterRekord(liste, 4.1, zeit, jetzt), true)
  // Am Kabelsee gilt dasselbe mit Punkten.
  assert.equal(istFensterRekord([{ w: 9000, t: jetzt - 40 * TAG }], 5000, punkte, jetzt), true)
  assert.equal(istFensterRekord([{ w: 9000, t: jetzt - 4 * TAG }], 5000, punkte, jetzt), false)
})

test('Fensterrekord: Merken wirft Abgelaufenes weg und bleibt klein', () => {
  const alt = [{ w: 3.92, t: jetzt - 31 * TAG }, { w: 4.0, t: jetzt - 2 * TAG }]
  assert.deepEqual(fensterMerken(alt, 3.95, jetzt), [{ w: 4.0, t: jetzt - 2 * TAG }, { w: 3.95, t: jetzt }])
  let liste = []
  for (let i = 0; i < 80; i++) liste = fensterMerken(liste, 10 - i * 0.01, jetzt + i)
  assert.equal(liste.length, 50)
  assert.equal(fensterBest(liste, zeit, jetzt + 80), 10 - 79 * 0.01)
})
