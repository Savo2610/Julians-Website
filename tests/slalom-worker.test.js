import test from 'node:test'
import assert from 'node:assert/strict'
import { nameGlaetten, fahrtPruefen, slalom } from '../worker/slalom.js'
import { signieren, netz, adresse } from '../worker/marken.js'

const sauber = { zeit: 4.21, fahrzeit: 4.21, verfehlt: 0, tore: [0.6, 1.8, 2.9, 3.9] }

test('Namen: Laenge, Zeichen und Sperrliste', () => {
  assert.deepEqual(nameGlaetten('  Jule  M. '), null) // Punkt ist nicht erlaubt
  assert.equal(nameGlaetten('Jule  Müller').name, 'Jule Müller')
  assert.equal(nameGlaetten('Jule Müller').schluessel, 'julemüller')
  assert.equal(nameGlaetten('J'), null)
  assert.equal(nameGlaetten('x'.repeat(17)), null)
  assert.equal(nameGlaetten('<script>'), null)
  assert.equal(nameGlaetten('F1ck-dich'), null)
  assert.equal(nameGlaetten('Sieg_Heil'), null)
  assert.ok(nameGlaetten("O'Neill-2"))
})

test('Fahrten: moeglich, stimmig und zur Serveruhr passend', () => {
  assert.equal(fahrtPruefen(sauber, 4400), null)
  assert.match(fahrtPruefen({ ...sauber, zeit: 3.2, fahrzeit: 3.2, tore: [0.5, 1.4, 2.2, 3.0] }), /schneller/)
  assert.match(fahrtPruefen({ ...sauber, zeit: 4.99 }), /Strafzeit/)
  // Jede Zeit darf hinein, auch mit Strafsekunden.
  assert.equal(fahrtPruefen({ ...sauber, zeit: 6.21, fahrzeit: 4.21, verfehlt: 1, tore: [0.6, 3.8, 4.9, 5.9] }, 4300), null)
  assert.equal(fahrtPruefen({ ...sauber, zeit: 4.95, fahrzeit: 2.95, verfehlt: 1, tore: [0.5, 2.9, 3.9, 4.8] }, 3000), 'Das ist schneller als möglich')
  assert.match(fahrtPruefen({ ...sauber, tore: [0.6, 2.9, 1.8, 3.9] }), /Zwischenzeiten/)
  assert.match(fahrtPruefen({ ...sauber, tore: [0.6, 1.8, 2.9] }), /Tore/)
  // Gemeldet 4,21, aber die Serveruhr sah neun Sekunden: geschummelt.
  assert.match(fahrtPruefen(sauber, 9000), /Uhr/)
  assert.match(fahrtPruefen(sauber, 2500), /Uhr/)
  // 4,9 s gefahren und 4,21 gemeldet: knapp, aber zu viel.
  assert.match(fahrtPruefen(sauber, 4900), /Uhr/)
})

test('Slalom lehnt Kabelsee-Marken ab', async () => {
  const env = { SLALOM_GEHEIM: 'test-geheim' }
  const kStart = await signieren(env, { k: 'kabelsee', l: 'id1', t0: Date.now() })
  const rZiel = await slalom(new Request('https://veerka.mp/api/slalom/ziel', {
    method: 'POST', body: JSON.stringify({ lauf: kStart }),
  }), env, '/api/slalom/ziel')
  assert.equal(rZiel.status, 400)

  const kZiel = await signieren(env, { k: 'kabelsee', l: 'id2', t0: Date.now() - 4200, t1: Date.now() })
  const rEin = await slalom(new Request('https://veerka.mp/api/slalom/eintragen', {
    method: 'POST', body: JSON.stringify({ ziel: kZiel, name: 'Test', ...sauber }),
  }), env, '/api/slalom/eintragen')
  assert.equal(rEin.status, 400)
})

test('IPv6 wird in adresse() auf /64 vereinheitlicht', async () => {
  assert.equal(netz('203.0.113.5'), '203.0.113.5')
  assert.equal(netz('::ffff:203.0.113.5'), '203.0.113.5')
  assert.equal(netz('2001:db8:abcd:1::1'), '2001:0db8:abcd:0001::/64')
  assert.equal(netz('2001:db8:abcd:1::cafe'), '2001:0db8:abcd:0001::/64')
  const a1 = await adresse(new Request('https://veerka.mp/', { headers: { 'cf-connecting-ip': '2001:db8:abcd:1::1' } }), 'slalom')
  const a2 = await adresse(new Request('https://veerka.mp/', { headers: { 'cf-connecting-ip': '2001:db8:abcd:1::9999' } }), 'slalom')
  const a3 = await adresse(new Request('https://veerka.mp/', { headers: { 'cf-connecting-ip': '2001:db8:abcd:2::1' } }), 'slalom')
  assert.equal(a1, a2)
  assert.notEqual(a1, a3)
})
