// Antworten der API: immer JSON, Fehler als { fehler } mit deutschem Text,
// den das Spiel so anzeigen kann, wie er kommt.

export const SICHERHEIT = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
}

export const json = (daten, status = 200, extra = {}) => new Response(JSON.stringify(daten), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SICHERHEIT, ...extra },
})

export const fehler = (text, status = 400) => json({ fehler: text }, status)
