# veerka.mp — Übergabe

Stand: 09.10.2026. Dieses Dokument ist der Einstieg für jeden, der hier
weiterarbeitet. Es beschreibt nicht nur *was* da ist, sondern *warum* — denn an
mehreren Stellen sieht die naheliegende Lösung besser aus als die gewählte, und
ist es nicht.

---

## 1. Was das ist

Ein Three.js-Skigebiet, durch das man fährt, um Julians Links zu finden. Seit
dem 27.09.2026 ist es **veerka.mp** und hat dort die Kachelseite abgelöst
(die steckt in der Git-Historie, zuletzt `def8f43`). Jede Station im Tal ist
ein echter Link oder ein echtes Fenster.

Die Seite heißt **Julian Veerkamp**, nicht Portfolio – ein Portfolio an
Arbeiten gibt es noch nicht (Ansage 27.09.). „Skiportfolio“ war der
Arbeitsname bis zum Umzug; er lebt nur noch in Namen weiter, die man nicht
umbenennen sollte: `localStorage`-Schlüssel `skiportfolio.*`, die D1
`skiportfolio-slalom` und der Beta-Worker `skiportfolio-test`.

Das Leitbild: **eine zusammenhängende Gegend**, nicht „als hätte jemand eine
Kiste mit Spielzeug ausgekippt". Alles ist klein und dicht — im Zweifel
schrumpfen, nicht vergrößern. Ein Spielzeugtal, kein Skigebiet im Maßstab 1:1.

```bash
npm install && npm run dev
```

Vite 8, Three.js r185, reines ES-Modul-JavaScript, kein Framework, kein
Asset-Pipeline. Alle Geometrie wird im Code erzeugt, alle Texturen auf Canvas
gezeichnet. `npm run build` muss durchlaufen, bevor irgendetwas als fertig gilt.

---

## 2. Die harten Regeln

Diese sind über mehrere Sitzungen entstanden und jeweils teuer bezahlt. Wer sie
bricht, baut etwas, das zurückgenommen werden muss.

**Die Kamera dreht sich nie** — mit genau zwei Ausnahmen, siehe unten.
`CAMERA.azimuth = Math.PI * 0.25`, Elevation 0.63 rad (≈ 36°). Sie folgt dem
Fahrer, sonst nichts. Daraus folgt:

- WASD bleibt dauerhaft auf dieselben Himmelsrichtungen gelegt und wird aus
  Sicht des Fahrers gesteuert — klassisch, nicht bildschirmrelativ.
- Jedes Objekt mit einer Schauseite (Schilder, Displays, Türen) muss der Kamera
  zugewandt sein: `FACING = CAMERA.azimuth`. Displays brauchen zusätzlich eine
  **Pultneigung**, sonst liest man sie von oben nicht.
- Die Bildschirmbreite einer Achse ist `|cos(yaw − CAMERA.azimuth)|`.
  Bildschirm-rechts ≈ Welt `(0.707, −0.707)`, Bildschirm-unten ≈ `(+x, +z)`.
  `readableYaw()` in `src/world/props/slalom.js` rechnet das aus.
- **Verdeckung**: bei 36° ist ein Punkt verdeckt, wenn etwas um `dy * 1.376`
  höher und dahinter steht. Das ist der Grund, warum die Leuchtstrecke ihre
  Bögen *längs* und nicht quer hat — quer zeigt jeder Bogen fast genau in die
  Blickrichtung und wird zu einem senkrechten Strich.

*Die Ausnahme*: auf der **Nordabfahrt** geht die Kamera hinter den Fahrer und
dreht mit ihm (`CHASE` in `config.js`, Abschnitt 4). Das war eine ausdrückliche
Ansage und gilt nur dort. Die Steuerung blieb davon unberührt, weil A/D ohnehin
aus Sicht des Fahrers lenken — genau deshalb war der Modus überhaupt möglich.
**Seit 28.09. abgeschaltet** (`CHASE.an = false`): die Nordabfahrt macht nicht
so viel Spaß wie gedacht, die Rückseite wird neu gedacht, und dafür soll man
sie aus der festen Kamera sehen. Die Anlage steht noch, `true` schaltet sie
wieder ein. Seit 04.10. hat die Rückseite eine Gabel an der Klamm (Schanze
oder Bogenbrücke) und ein Gipfelbuch mit Komoot – siehe „Die Gabel an der
Klamm“ in Abschnitt 4.

*Die zweite Ausnahme* (26.09., auf Ansage): der **Drohnen-Rundflug**
(Abschnitt 4a‴). Dort steuert niemand – der Fahrer steht, jede Taste beendet
den Flug –, also gibt es keine Taste, deren Bedeutung sich mit dem Bild
dreht. Wer eine dritte erwägt: erst fragen.

**Es gibt genau eine Höhenfunktion.** `terrainHeight(x, z)` in
`src/world/heightfield.js` speist das Mesh *und* jede Kollisions- und
Platzierungsabfrage. Geometrie und Kollision können damit nie auseinanderlaufen.
Die Funktion **darf sich niemals selbst aufrufen** — deshalb sind die Höhen der
Pistenband-Stützpunkte feste Zahlen und keine Abfragen.

**Kommentare auf Deutsch, und sie erklären das Warum.** Meist mit einer
gemessenen Zahl belegt („bei Breite 9.5 zerfiel die unterste Reihe zu einem
Fleck"). Kommentare, die wiederholen, was der Code ohnehin sagt, gehören nicht
hinein.

**Minimale Oberfläche.** Es gibt keine Leiste, kein dauerhaftes Symbol in
der Ecke. Die Steuerung steht als Tastenstempel im Schnee
(`src/world/snow-writing.js`). Was sonst eingeblendet wird, verschwindet von
selbst. Zwei ausdrücklich gewünschte Ausnahmen (26.09.): die **Übersicht**
hinter `M` (Abschnitt 4a′) und die beiden **Hinweise** unten
(`menu/hints.js`) – beide sind für Besucher, die nicht spielen wollen
oder mit WASD nicht zurechtkommen (beobachtet: vor allem Ältere).
Dazu seit 26.09. die Pistenpass-Meldung oben links (Abschnitt 4a″), die
ebenfalls von selbst geht – nur für Medaillen und Abzeichen, nicht für Orte.

---

## 3. Aufbau

```
index.html           Canvas, Ladebalken, Markup der drei Fenster, Aussehen der Linkliste
src/
  main.js            Loop, Renderer, window.__ski (Debug-Zugriff)
  config.js          Alle Stellschrauben: WORLD, SKIER, CAMERA, CHASE, TRICK, COLORS
  basis.css          Seite, Ladeblende, Glas, Frost, Tasten – für Tal und Kabelsee
  style.css          Einladung, Auswahl, Übersicht, Handymodus (holt basis.css)
  core/              Werkzeug ohne Spielwissen: geometry.js (assemble,
                     vertexColorMaterial), input.js, touch.js (Handymodus),
                     device.js (TOUCH), noise.js, rng.js, point-scale.js,
                     zeitscheiben.js (lange Rechnungen in Scheiben)
  world/             Gelände und alles, was darauf steht
    heightfield.js   terrainHeight() – die einzige Höhenquelle; Pistenbänder,
                     PLATEAU/SUMMIT/LAKE/SPORT_HILL, Klamm, Steg, Badesteg
    terrain.js       Mesh und Schnee-Shader aus der Höhenfunktion
    world.js         Terrain und Kollisionsraster (resolve, addCollider)
    populate.js      Setzt alles ins Tal — die zentrale Werkbank
    paths.js         Wegenetz: TRAILS und Verbindungen (Schneisen, Präparierung)
    landscape-*.js   Schneerücken, Bodenwellen, Nebenstrecken, Quelle, Schauer
    surfaces.js      Wo Eis und Holz liegen — dort keine Spur, kein Staub
    snow-trail.js    Spurkarte als Render-Target; stampDecal() stempelt hinein
    snow-writing.js  Schrift und Tasten-/Stickzeichen im Schnee
    sky.js, weather.js  Himmel, Sonne, Gegenlicht; Schneefall
    wayfinding.js    Panoramatafel (PANORAMA) und Wegweiser
    trail-glints.js  Leuchtschleier auf den vier Wegen
    valley-map.js    Talkarte, aus der Welt gemalt
    rohrpost-netz.js Versand der Rohrpost: Kapseln, Maulwurf zum Funkmast,
                     Vorschau im Eis (siehe 4a)
    attractions/     Was den Fahrer übernimmt oder misst: drag-lift.js,
                     magic-carpet.js, rail-ride.js, race.js (Zeitnahme,
                     Slalom), speed-check.js, trampolin.js, north-run.js
    tiere/           Hase (auch als Familie), Schneehühner, Fuchs,
                     Eichhörnchen, Dohle, Steinbock (4a⁷): modelle.js,
                     je Tier ein Verhalten, wildnis.js entscheidet wann
    areas/           Ensembles: kinderland.js (mit skischule.js), apres-layout.js und
                     apres-terrace.js (Hütte mit umwerfbaren Möbeln)
    props/           Ein Modul je Gegenstand, nur Geometrie und eigene
                     Bewegung; z. B. screens.js (leuchtende Bildschirme),
                     park-fence.js (bricht), map-board.js (Panoramatafel +
                     lawinenstufe()), signpost.js (Pfeiltafeln), frozen-fall.js,
                     badesteg.js, lake.js (Eis, Risse im Countdown)
  player/
    skier.js         Fahrmodell, Sprung, Tricks, Haltung
    skier-model.js   Die Figur
    top-camera.js    Kamera: fest, Verfolger (Nordabfahrt), Heranzoomen
    drone-flight.js  Drohnen-Rundflug (zweite Kamera-Ausnahme)
    spray.js         Schneestaub, auch der Goldstaub
  stations/          Was an einer Station passiert
    links.js         Alle echten Adressen an einer Stelle
    stations.js      Wo was steht und was es tut
    registry.js      Nähe prüfen, auslösen
    interaction.js   Enter/Tippen: öffnen oder heranzoomen und wählen
    antippen.js      Die Station selbst antippen (Kugel um die Station)
    ui.js            Einladung (Frosttext) und Auswahl (Glas, Leuchtfeld)
    marker.js        Ring im Schnee vor jeder Station
    ticket.js        Rundflug-Ticket (Skikasse → Drohne)
    funk.js          Laufende Sendung holen und ins Eis der Quelle legen;
                     auch die Vorschau eines eben eingeworfenen Bildes
  menu/              Die einzigen Menüs (CLAUDE.md)
    map-menu.js      Übersicht (M): Links, Talkarte, Pistenpass, Bestenliste
    kacheln.js       Die Link-Kacheln – reine Daten, auch für die Linkliste
    linkliste.js     Linkliste ohne Tal (kein WebGL, kein JavaScript)
    hints.js         Hinweise unten: Start-Hinweis, Festgefahren-Erkennung, R
    pistenpass.js    Erkundet, Medaillen, Abzeichen; Speicher und Meldung
    pass-regeln.js   Wann was im Pistenpass fällt
    bestenliste.js   Slalom-Bestenliste: Marken holen, eintragen, anzeigen;
                     listeZeichnen() auch für den Kabelsee
    bestenliste.css  Stile beider Listen (auch für /kabelsee/)
  dialogs/           Solana, Briefkasten, Kurzlink – siehe Abschnitt 7
  sommer/            Vom Badesteg in den Sommer (4a⁶)
    sommer.js        Countdown, Nachladen, Verwandlung hin und zurück
    verwandlung.js   Beide Welten mischen: Abtauchen
  kabelsee/          Der Kabelsee (eigene README.md darin)
    see.js           Der See als Baustein, ohne eigenen Renderer
    main.js          Einstieg von /kabelsee/ (Titel als Menü)
    bestenliste.js   Bestenliste des Sees: Marken, Eintragen, Anschauen –
                     im Tal und auf /kabelsee/ dieselbe
    config.js, world/, props/, game/, player/, core/ (Eingabe, Touch)
kabelsee/index.html  Die eigene Seite des Kabelsees
worker/              Der Cloudflare-Worker hinter der Seite
  index.js           Router: www-Umleitung, Startseite no-cache, /api/*
  slalom.js          Bestenliste: Marken, Plausibilität, D1
  kabelsee.js        Bestenliste des Kabelsees, dieselbe D1
  marken.js          Was beide teilen: Marken, Namen, Adresse
  funk.js            Durchreiche zu funk.veerka.mp (bis 11/2026: broadcast)
  antwort.js         JSON-Antworten
  migrations/        Schema der D1 skiportfolio-slalom
public/              _headers (Cache für /assets/), Symbole, site.webmanifest
tools/               skifahrer-icon.mjs – rendert das Homescreen-Symbol neu;
                     kabelsee/ – Bilder und Video des Sees (Playwright)
docs/kabelsee/       Bilder und Video des Sees fürs README
tests/               node --test (npm test)
wrangler.jsonc       Worker "website" auf veerka.mp und www.veerka.mp
```

Abhängigkeiten laufen in eine Richtung: `core/` kennt nur `config.js`,
`world/` und `player/` bauen auf `core/`, `stations/` und `menu/` kennen die
Welt – die Welt kennt kein Menü. Einzige Querverbindung: `world/` holt aus
`stations/` die Stationen selbst (`populate.js`) und den Ring im Schnee
(`marker.js`, der auch vor Wegweisern und im Kinderland liegt). Verdrahtet
wird alles in `main.js`.

**`assemble(parts)`** in `core/geometry.js` verschmilzt viele Primitive mit
Vertexfarben zu *einem* Draw Call. Alles, was sich nicht einzeln bewegt, gehört
da hinein. Was in Mengen auftritt und sich einzeln bewegt (Pistenstangen,
Leuchtsegmente), ist eine `InstancedMesh`.

**Kennzahlen im Betrieb:** 0.05–0.13 ms/Frame, 300–420 Draw Calls,
~800–865 k Dreiecke. Wer etwas hinzufügt, prüft das nach.

**Pixel sind der Engpass, nicht Draw Calls** (gemessen 27.09. auf Julians
MacBook). Im Vollbild bei Pixelverhältnis 2 (3456 × 2160) dauerte ein Bild
18 ms, und auf 120 Hz ruckelte es alle 1–2 s. Im kleinen Claude-Browser
(800 px, Verhältnis 1) sah man davon nichts. Davon kostete das Gelände
11 ms: das Schneerelief rechnete 72 Sinus-Zufallswerte je Pixel. Es holt
sie jetzt aus einer 256²-Rauschtextur (`terrain.js`) und kostet noch 6 ms.
Außerdem ist das Bild am Desktop auf 4,2 Mio. Pixel gedeckelt
(`pixelRatio()` in `main.js`, auf dem Mac also 1,5). Zusammen sind es
9,4 statt 17,3 ms. Die eigenen Partikel-Shader rechnen in Gerätepixeln und
gleichen das über `core/point-scale.js` aus, sonst würden Flocken größer.
Die fünf Punktlichter kosten jedes Pixel mit (2,7 ms bei Verhältnis 2); kein
weiteres ohne Not. Transparente Materialien nie `DoubleSide` ohne
`forceSinglePass`, siehe Sendeturm (4a⁵).
Zum Messen: `devicePixelRatio` auf 2 überschreiben, `resize` auslösen, dann
`S.step` mit `gl.readPixels` dahinter takten.

`npm run build` teilt Three.js in ein eigenes Stück (`vite.config.js`): 145 kB
gzip, die im Cache bleiben, wenn sich nur das Tal ändert (70 kB).

---

## 4. Die Welt

**Geografie** (`config.js` → `WORLD.basins`): vier überlappende Kreise statt
einer Scheibe, damit die Welt wachsen kann, ohne in der Mitte leer zu werden.
Der vierte (−26, −68, Radius 34) ist die Rückseite des Berges. Er ist bewusst
klein, und die **Kartengröße bleibt bei 230 / 448 Segmenten** — hätte sie
mitwachsen müssen, wäre die Schneespur-Textur 11 % gröber geworden.

| Element | Ort | Zweck |
|---|---|---|
| `PLATEAU` | 0, 30 — Radius 11, Höhe 2.4 | Startplatz, Fackelkranz, Schrift im Schnee |
| `SUMMIT` | −58, −64 — Höhe 30 | Bergarm, Liftende, längste Abfahrt |
| `SPORT_HILL` | 27, −87 — Radius 68 | Flanke im Nordosten: Rennstrecke und Funpark |
| `LAKE` | −47, 41 — Radius 17 | Zugefrorener See |
| `BADESTEG` | −41,2, 25,0 → −42,4, 31,7 | Badesteg, 45 cm über dem Eis (4a⁶) |
| `NORTH_LANE` | −58,−72 → 6,−65 — 80 m | Nordabfahrt über die Rückseite |

**Pistenbänder** (`makeLane` in `heightfield.js`): ziehen das Gelände entlang
einer Linie auf ein gleichmäßiges Gefälle. `reach = width*0.5 + feather`,
Gewichte `w = 1/(d⁴ + 0.05)` über alle Segmente gemischt, `endFade` blendet
beide Enden aus. Die Bänder werden **der Reihe nach** angewendet — das spätere
gewinnt auf seiner eigenen Mittellinie, deshalb steht `SHOOT_LANE` bewusst
zuletzt.

**Vier Wege** vom Plateau (`TRAILS` in `world/paths.js`): BERUF (blau, nach
Osten), SOZIALES (pink, nach Norden), SPORT (orange, nach Nordosten), TOOLS
(grün, nach Westen). Jede Station liegt an genau einem Weg, damit man einen
Strang zu Ende fahren kann.

**Stationen** — alle verdrahtet, alle Adressen in `stations/links.js`:

| Station | Ort | Ziel |
|---|---|---|
| Werkstatt (Hütte) | 22, 28 | Auswahl: LinkedIn / GitHub (Weg heißt KARRIERE) |
| Skikasse | −40, −2 | Auswahl: PayPal / Solana (Wallet-Fenster) |
| Kontakt (Telefon + Fernglas) | 2, −3,5 | Auswahl: Signal / Instagram |
| Rohrpost | −19, 25 | Klappe auf, Upload-Fenster; beim Schließen der Versand (4a, Rohrpost) |
| Abkürzung (Felstunnel) | −34, 15 | Kurzlink-Fenster |
| Einmalblock (Baumstumpf + Feuerschale, bis 18.11. Stechuhr) | −41, 13 | zoomt, oberstes Blatt reißt ab und verbrennt; pad.veerka.mp |
| Tourenbüro (Depot, md) | −48, 0 | zoomt; Dokument, Board, Memos, Packliste auf md.veerka.mp (4a¹⁴) |
| Abgestürzte Drohne | 51, 20 | Uniprojekt |
| Löschzug (Feuerwehrauto) | −15, 43 | zoomt, Blaulicht an; „Ausrücken“ fährt los und wechselt im selben Tab zu jf.veerka.mp/?einfahrt=1 (am Waldrand, eigene Baumgruppen) |
| Gefrorene Quelle (Eisfall am See) | −56,2, 27,7 (Fuß) | funk.veerka.mp, zeigt die laufende Sendung (4a⁵) |
| Badesteg (Nordufer des Sees) | −42,2, 30,6 (vorn) | Countdown, Verwandlung, Kabelsee (4a⁶) |

Eine Station gilt als verdrahtet, wenn sie `url`, `onUse` oder eine Auswahl
mit Inhalt hat. Wie man sie benutzt, steht im nächsten Abschnitt.

**Anlagen**: Schlepplift (Teller, damit der Fahrer auf den Ski bleibt und die
Spur weiterläuft), Zauberteppich und Skikarussell im Kinderland, Rail im
Funpark, Rennstrecke mit Zeitnahme, Speedcheck an der freien Piste, zwei
Schneekanonen, Trampolin im Kinderland (die Leuchtstrecke ist seit 09.10. weg,
siehe 4a¹³), Après-Ski-Hütte mit Terrasse, Gipfelkreuz.

**Skikarussell** (`attractions/ski-carousel.js`, 04.10.): mitten auf der
Kuppe des Kinderlands (46,6, −8,4), Station mit Ring wie der Teppich. Enter
hängt einen an den nächsten der vier Griffe (`tow`, rechter Arm hoch), eine
Runde im Uhrzeigersinn mit 4,4 m/s (leer dreht es langsam), losgelassen
wird, sobald die Tangente auf den Slalomeinstieg zeigt – mit 6,5 m/s durch
den grünen Nudelbogen hinunter. Enter oder S lassen früher los, die
Einladung sagt dann „Loslassen“. Leere Griffe fliegen mit dem Tempo nach
außen. Dafür sind zwei der drei Nudelbögen von der Kuppe weg, und der
Schneetunnel auf der Leuchtstrecke ist entfernt (Ansage: keinen Zweck, aus
der Kamera nur bunte Striche).

**Wegenetz** (`paths.js`): die vier Wege plus sechs Verbindungen zu einem
Netz; die Mittellinien steuern Waldschneisen *und* die Präparierung im
Terrainmaterial. `wayfinding.js` baut die Panoramatafel am Start und drei
Wegweiser, alle zur Kamera (GIPFELBAHN/TOOLS, HÜTTE/PARK und ZUM SEE/TOOLS
sind weg – sie zeigten auf etwas, das man von dort schon sieht).
Wegweiser und die vier Ausgangsschilder am Plateau sind **Pfeiltafeln**
(`createMarkerSign` in `signpost.js`): Holzmast mit Schneehaube wie vorher,
jede Tafel ein Pfeil in Wegfarbe mit weißem Rand und Schneekante, Spitze
zur Seite ihres Weges. Ein Zwischenstand mit modernen Leitsystem-Tafeln
(Stahlmast, abgerundet) passte nicht in die Landschaft und ist wieder weg.
Alle Wegweiser stehen auf einem **Federfuß** (`springMount` in
`signpost.js`), wie echte Pistenschilder: kein Kollisionskreis mehr – wer
dagegen fährt, drückt das Schild bis 1,25 rad weg, fährt durch (gut 10 %
Tempo weg, ab 6 m/s staubt Schnee) und es schwingt in etwa 1,5 s zurück
(gemessen 47° → 13° Nachschwinger → 0°). Vorher stand man nach dem Laden
beim Geradeausfahren am Pfosten von KONTAKT & GIPFEL fest.
Die Kreuzung am Kontaktposten ragt fest nach rechts (`side: 1`) – nach
links verdeckte sie den Posten. Die Kreuzung KONTAKT · LIFT / STARTPLATZ steht bei
(27,5, 23) links unter dem Kinderland statt bei (33, 15) neben dem Teppich.
Pfeile werden zum Zielpunkt gerechnet; wo der Weg erst später abbiegt,
steht ein fester Pfeil als vierter Eintrag der Zeile (WERKSTATT ↓,
KONTAKT · LIFT ↑).

**Leuchtschleier** (`world/trail-glints.js`) ersetzen die Winkel im Schnee:
je Weg huscht alle 9–18 s eine dünne Sternschnuppe vom Plateau aus den
Weg entlang (56 Punkte Schweif, Funken dahinter) – neue nur, solange der
Fahrer höchstens 20 m vom Startplatz entfernt ist (vorher 30). Farben gesättigt und hell,
normal gemischt – additiv oder in den gedeckten Wegfarben lasen sie sich
auf Tagschnee wie Rauch. Höchstens eine je Weg, sonst waren sechs
gleichzeitig im Bild. Stationen rutschen **vor** der Bepflanzung auf
flache Plätze; ihre Lichtungen benutzen die korrigierten Koordinaten.

**Landschaft** (`landscape-layout.js`, `landscape-details.js`): sechs niedrige
Schneerücken (≤ 2,8 m), drei Bodenwellen und drei Nebenstrecken, **vor** den
Pistenbändern in `terrainHeight()` addiert. Stützpunkte aller Pistenbänder
blieben dabei auf den Zentimeter gleich. Dazu Felsquelle, Uferbank und
Schneeschauer an Hainbäumen (180 Partikel, Auslösung innerhalb 3,6 m).

**Die Uferbank** (`props/lake-bench.js`) schaut aufs Eis, nicht zur Kamera, und
**zerbricht** ab 5 m/s (Grundtempo 13, Kanten 6,5 — wer bremsend kommt, lässt
sie stehen). Zehn Teile fliegen in Fahrtrichtung, legen sich im Schnee flach
(über die Längsachse, nicht über Eulerwinkel — die rasteten schräg nicht ein,
ein Pfosten blieb bei 50° stecken) und setzen sich nach 12 s wieder zusammen,
sobald der Fahrer ≥ 14 m weg ist. Die Kollision ist solange aus (`c.off` in
`World.resolve`); dort hängt auch das erste echte `onHit`.

**Hütte und See**: Die Après-Ski-Hütte (seit 04.10. nach der Vorlage
„Gipfelstube“: Blockhaus auf Steinsockel, Giebel mit Schild „APRÈS-SKI“ zur
Kamera – die Traufe hätte bei 36° Schild und Tür verdeckt –, grüne Läden mit
Geranien, Kamin, Lichterketten, Wimpel, Schirme, Skiständer, stumme Boxen)
steht rechts bei (24, −65,5). Seit dem 04.10. (zweite Runde) zeigt sie mit
Tür und Boxen zur Piste: um −0,95 rad gegen die Kameraachse gedreht
(`APRES.house.turn`), so weit, dass „APRÈS-SKI“ aus der Spielkamera gerade
noch lesbar ist. Wer von der Nordabfahrt nach Osten hält, fährt jetzt
zwischen z −68 und −63 auf die Hauswand; das ist ein Haus, keine Falle.
Die Terrasse hat zwei Ebenen: das Sonnendeck links zur Piste liegt 40 cm
tiefer, eine Rampe (2,6 m, höchstens 13°) verbindet sie, keine Stufe. Drei
Sitzgruppen mit umwerfbaren Möbeln (`areas/apres-terrace.js`; stehen nach
10 s wieder auf, wenn der Fahrer ≥ 7 m weg ist). Was sonst noch umfällt,
rechnet `areas/umstossen.js` ohne three.js (Tests in `tests/umstossen.test.js`):
- **Skiständer** rechts vorn an der Kante: fünf Paar Ski (breiter) und zwei
  Snowboards, Bindungen zur Kamera, Holm auf 1,45 m. Wer hineinfährt, stößt
  ein Brett an, und die Reihe fällt wie Dominosteine (erstes nach 0,68 s,
  letztes nach 1,48 s), frontal getroffen nach beiden Seiten. Seit der
  dritten Runde (04.10.) hat der Ständer keine Kollision mehr: man fährt von
  vorn wie von hinten durch und nimmt die Reihe mit (gemessen am Wegstück
  eines Bildes, sonst rutschte man bei 15 m/s zwischen zwei Brettern durch).
  Nach 9 s und ≥ 6 m Abstand stehen sie wieder.
- **Becher**: drei Maßkrüge je Tisch (eine InstancedMesh). Wird der Tisch
  getroffen, fliegen sie, springen auf und bleiben auf der Seite liegen
  (spätestens nach 4 s, auch am Hang). Liegende Krüge räumt man noch einmal
  ab: wer durchfährt (0,5 m), schießt sie weiter. Sie stehen wieder auf dem Tisch,
  wenn er zu Hause ist und der Fahrer ≥ 7 m weg.
- **Schirme** sind eigene Teile (`schirmGeometry`), durch die Tischmitte
  gesteckt. Ein Tischtreffer gibt ihnen einen eigenen, schwächeren Stoß;
  sie kippen langsamer und lehnen sich an die Hauswand, statt durch sie zu
  fallen. Nichts Bewegliches rutscht mehr ins Haus (`imHaus`).
- Gekippt wird im eigenen Rahmen jedes Möbels; vorher fiel alles um seine
  Drehung (gut 45°) schräg zur Fahrtrichtung.
- Die **Masten der Lichterketten** haben keine Kollision mehr (Wunsch 04.10.):
  zwölf Zentimeter Stange am Rand der Durchfahrt hielten nur auf. Die zwei
  **Blumenkästen** an der Stoßkante sind weg – aus 33 m rote Kugeln auf
  einer Kiste, und ihre Kollision stand oben im Weg.
- **Boxen** größer (0,9 × 1,7 m) mit Leuchtring um den Bass (pink, türkis).
- **Eiszapfen** an der rechten Traufe (`props/eiszapfen.js`): wer an der Wand
  entlangfährt, bricht sie ab (0,95 m), Nachbarn reißen mit, sie fallen und
  zerspringen in Splitter, die rutschen und schmelzen. Nach 14 s wachsen
  sie nach, wenn keiner näher als 9 m ist. `__ski.props.eiszapfen`. Der See hat eine eigene Bucht in `WORLD.basins`, damit
das ganze Eis befahrbar ist; `lakeRadius()` teilt die Uferkontur zwischen Mesh
und Höhenfeld. **Weiße Spuren auf Eis und Holz** kamen vom Spurstempel, dessen
Rand durch den nur 1,2 cm höheren Belag ragte — `surfaces.js` sperrt jetzt
Spur, Staub und Verformung dort (drei Regressionstests in `tests/`).

**Ferne Bergkette** (`props/backdrop.js`, Idee aus dem Archiv, *Snow
Portfolio*): zwei durchgehende Grate um 272 und 372 m aus Ridged Noise,
Flächen mit eingebackenem Licht, unbeleuchtet. Der Dunst ist **die
Himmelsfarbe hinter jedem Punkt** (`skyColorGlsl` aus `sky.js`, Blickstrahl
mit der Kuppel geschnitten), nicht der Szenennebel: `FogExp2` 0.0052
verschluckt bei 255 m schon 83 %, und Nebel (kühl) und Horizont (warm)
passen nicht zusammen – die alten 43 Kegel standen deshalb grau vor Pfirsich.
Hinter dem Bergarm am höchsten, ringsum halb so hoch. Zu sehen **nur im
Rundflug**: die feste Kamera zeigt am oberen Bildrand noch 17° nach unten.

### Die Nordabfahrt (Rückseite)

Die jüngste und größte Erweiterung. Vom Gipfel führt eine zweite Piste nach
hinten, dorthin, wo vorher nichts war, und kommt in einem Rechtsbogen oben am
Funpark wieder heraus. Damit schließt sich eine Runde: Lift → Rückseite →
Funpark → Tal.

**Das Gelände kommt zuerst, das Band nur zum Glätten.** Derselbe Weg wie bei
der Rodelbahn: erst wurde die Rückseite mit `ridgeAlong()` (Kamm entlang einer
Linie, Amplitude je Stützpunkt) so geformt, dass sie von allein fällt —
`SCHULTER` trägt die Trasse, `GRAT` schließt die Außenseite der Kurve, `KAR`
ist die Mulde dazwischen. Erst danach zieht `NORTH_LANE` das Band darüber.
Gemessen bleibt der Eingriff unter 1,5 m (Auftrag ≤ 0,50 m, Abtrag ≤ 1,15 m).
Wer die Trasse verlegt, muss die Schulter neu rechnen, nicht das Band breiter
machen — sonst steht dort ein Damm.

**Der Einstieg ist ein Tor, kein Knopf.** `props/start-gate.js` steht quer über
dem Anfang der Bahn. Wer hindurchfährt, nimmt die Piste — keine Taste, kein
Menü, die Regel von der minimalen Oberfläche bleibt heil. Die beiden Pfosten
haben Kollision, das Tor als Ganzes nicht.

Es **trägt keinen Namen**. Unter dem Bogen hing eine Tafel mit der Aufschrift
NORDKAR; sie ist auf Ansage wieder verschwunden. Bogen und blauer Punkt sagen,
was zu sagen ist. Die Pfosten bekommen ihre Länge von `populate`
(`fuss: [links, rechts]`): der Start liegt auf einem gerundeten Rücken, das
Gelände fällt auf den 4,75 Metern bis zu den Pfosten um 0,85 und 0,70 Meter ab,
und ohne diese Zahlen schwebte das Tor mit beiden Beinen.

**Die Kamera** (`CHASE` in `config.js`, Logik in `player/top-camera.js`) geht
hinter den Fahrer: Elevation 0.30 rad statt 0.63, Abstand 14 statt 33, FOV 46.
Umgeschaltet wird nicht, sondern über gut eine Sekunde geblendet (`blende` 2.6).
Zwei Fallen, beide schon hineingetreten:

- Der Azimut ist ein **fortlaufender** Winkel und wird immer auf dem kürzesten
  Weg *vom aktuellen Wert aus* nachgezogen (`kuerzerWeg()`). Mischt man statt
  dessen jedes Bild zwischen festem und mitdrehendem Azimut, kippt das
  Vorzeichen genau dann, wenn der Fahrer von der festen Kamera wegzeigt, und
  die Kamera schwenkt einmal ganz herum.
- Gefolgt wird `heading + swing * 0.3`, nicht `facing`. Der Fahrer pendelt von
  selbst um bis zu 0.55 rad; diese Bewegung gehört ins Bild, nicht in die
  Kamera.

Dazu eine Bodenfreiheit von 1,3 m, gewichtet mit der Überblendung — bei 17°
steht die Kamera nur gut vier Meter über dem Blickpunkt und taucht am Steilstück
sonst in den Schnee.

**Wann sie greift**, entscheidet `world/attractions/north-run.js` an der Bahnmitte und nicht
am Tor: ein Tor liefert nur einen Moment, aber die Kamera braucht über die ganze
Fahrt eine Meinung. Hysterese in drei Richtungen — seitlich (ein bei 8 m, aus
bei 12,5 m), längs (2 m Sicherheitsabstand an beiden Enden) und zeitlich
(0,4 s Geduld, ein weiter Schwung ist noch kein Ausstieg). Dazu eine Sperre
`_gefahren`: ohne sie genügte ein Ausrollen im Gegenhang, um am Ziel wieder in
die Verfolgerkamera zu rutschen (gemessen: zurück auf die feste Kamera, eine
Dreiviertelsekunde später bei 77 von 80 Metern wieder hinter den Fahrer). Erst
fünfzehn Meter zurück bergauf zählt als „nochmal".

**Das Schneebrett** (04.10., seit 05.10. auf `main`;
`world/attractions/schneebrett.js`, Aufbau in `props/schneebrett.js`). Wie
oft es abgeht, hängt an der Lawinenwarnstufe des Tages (`lawinenstufe()`,
Panoramatafel): einmal je Einfahrt gewürfelt, Stufe 1 bis 5 mit 1 / 6 / 20 /
50 / 85 %. Ausgelöst wird zwischen Meter 8 und 30, ab 5 m/s. Es reißt am
Südhang 16 m neben der Bahnmitte an (dort 3–4 m höher; bei 22 m lag die
Kante aus der festen Kamera links außerhalb des Bildes), mit einem
Staubstoß entlang der Anrisslinie. Eine sichtbare Anrisskante gibt es
seit 05.10. nicht mehr – auch als flaches Band las sie sich wie ein blauer
Strich am Hang. Es zerbricht nach 4–7 m von Schollen in
Klumpen und kommt 2–7,5 m hinter der Mitte, vor dem Gratrücken, zum Stehen.
Die Bahn ist **geführt** (quer zur Piste), nicht das Gefälle: so wie das
Gelände fällt, rutschten die Schollen gemessen in drei von vier Fällen
nach Süden in Kar und Klamm. Gelegt wird es so, dass es bei vollem Tempo gut
eine halbe Sekunde hinter dem Fahrer über die Bahn geht (Front nach knapp
2,9 s in der Mitte, Anriss 2,3 s × Tempo voraus): mit Gas kommt man durch,
wer bremst, wird erwischt (gemessen nach 2,6 s bei 2,6 m/s). Erwischt heißt:
Wolke, „ERWISCHT“, eingeschneit wie an der Kanone, nur dicker (gut 7 s),
und das Tempo fällt auf 30 % – man fährt weiter (`Skier.verschuetten`).
Bis 05.10. ging es hinter der Blende zurück an den Start der Nordabfahrt;
das war zu viel Strafe. An Fels, Zaun und Kreuzen bleiben Schollen hängen und stauen sich (ab
Meter 28 stehen davon viele im Streifen); dort hat die Kante eine Lücke.
Die Brocken sind Aufbau ohne Kollision und
bleiben 45 s liegen, weg erst außer Bild; die Bahn stempelt aufgewühlten
Schnee in die Spurkarte (höchstens sechs Stempel je Bild, Stärke 0,3 –
mit 0,55 lag nach drei Lawinen ein Leopardenmuster am Hang). Eigener
Staub (`Spray`, 1600 Teilchen, Größe 2,6 + 0,3 je m/s; kleiner waren es
Kügelchen). Die Schollen haben etwas Eigenlicht, sonst lasen sie sich im
Hangschatten als Felsbrocken. Zum Prüfen: `?lawine=5`, oder
`__ski.schneebrett.ausloesen(__ski.skier, 32)` an Meter 32.

**Die Klamm** quert die Bahn zwischen Meter 48 und 62, wo das Gefälle auf sieben
Grad zurückgeht. Sie ist Gelände und schneidet als **letzter** Schritt nach dem
Pistenband — umgekehrt hätte das Band sie gleich wieder aufgefüllt. Viereinhalb
Meter tief, Wände mit gut 35°; wer hineingerät, fährt sie wieder hinaus (geprüft)
— dasselbe Prinzip wie beim See.

Der Steg darüber folgt dem Grundsatz der Funpark-Schanzen: **was man befährt,
ist Gelände, was man sieht, ist Aufbau.** Ein knapp sechs Meter breiter Streifen
bleibt ungeschnitten und trägt den Fahrer (`BRUECKE` im Höhenfeld), das Holz aus
`props/gorge-bridge.js` liegt nur darauf. Gemessen wird der Streifen *längs* der
Rinne — er ist ein Band quer darüber und kein Kreis. Eine eigene Stangenreihe
acht Meter davor trichtert hinein — sie lässt genau vor dem Steg 7,8 Meter einer
vierzehn Meter breiten Piste offen — und Fels an beiden Kanten macht die Rinne
überhaupt erst sichtbar: eine Mulde aus Schnee in einem Hang aus Schnee hat aus
der festen Kamera keine Kante.

**Drei Dinge am Steg sind Bedingung**, und alle drei waren erst falsch — der
Fahrer fuhr sichtbar durch das Holz:

1. Die Deckfläche liegt auf der lokalen Höhe **null**. Die Ski des Fahrers
   liegen auf der Geländehöhe, und die *ist* hier die Deckfläche. Lag das Deck
   bei +0,1, stand er bis zur Wade darin.
2. Der Steg wird **geneigt** gebaut (`neigung`, aus einer Ausgleichsgeraden
   durch fünfzehn Geländeproben in `populate`). Die Bahn fällt dort mit 8,95°;
   auf 14,5 Metern Länge sind das 2,2 Meter. Waagerecht steckte er oben einen
   Meter im Hang und schwebte unten einen Meter darüber.
3. Der Steg ist **breiter als der Streifen, der trägt** — 8,2 gegen 5,8 Meter.
   Nur deshalb ist überhaupt Holz zu sehen: im Streifen liegt das Gelände auf
   Deckhöhe, und jedes Brett dort oben zerschneidet sich mit dem Mesh zu Fetzen.
   Außen fällt der Saum ab, dort steht das Holz frei. Zu sehen ist am Ende eine
   Schneespur zwischen zwei hölzernen Randbohlen.

Rest war: das Gelände wich quer über die Spur um −13 bis +16 cm von der
Deckfläche ab (auf der Mittellinie nur 5 cm, deshalb lange übersehen) — wo es
tiefer lag, stand der Fahrer bis über die Ski im Schneebelag. Seit
`stegEbene()` in `heightfield.js` liegt das Gelände im tragenden Streifen
**exakt auf der Ebene des Stegs** (`BRUECKE.ebene`: Mitte, Richtung, Gefälle
als feste Zahlen, quer mit dem Saum, längs 1,5 m vor den Enden ausgeblendet).
Gemessen: ±1 cm.

### Die Gabel an der Klamm (04.10., Zweig `nordabfahrt-neu`)

Ansage: die Nordabfahrt soll spannender werden, ein Sprung statt (oder neben)
der Brücke, mit Wegwahl für alle, die den Sprung nicht schaffen, und einer
Weite, die man verbessern will. Was davon steht:

- **Die Bahn wird an der Klamm breiter**: 22 statt 14 Meter. `makeLane` nimmt
  dafür je Stützpunkt eine eigene Breite (`w`), gemischt wie die Höhe. Ohne
  `w` ist alles wie vorher (über die ganze Karte nachgemessen: 0 cm). Die
  Randstangen zählen vom Rand nach innen und gehen mit.
- **Links die Klammschanze** (`SCHANZE` in `heightfield.js`): Gelände wie die
  Kicker im Park – kubische Rampe, 7 m lang, Kante 2,6 m über der Bahn, quer
  zur Klamm ausgerichtet (die Lücke ist dann überall 12,8 m). Hinter der
  Kante bricht die Rampe auf einem halben Meter ab; lief sie in die
  gerundete Oberkante aus, rollte man in die Rinne statt abzuheben. Drüben
  ein **Landehügel** (1,6 m hoch, 15 m lang, unten quadratisch gerundet).
  Zu sehen: Seitenbretter, ein Schanzentisch aus Bohlen mit rot-weißer
  Kante und Weitenlinien bei 15, 20 (rot) und 25 m (`props/klamm-schanze.js`).
- **Freier Flug** (`freiFlug()` in `heightfield.js`, `_luftY` in `skier.js`):
  sonst rechnet das Fahrmodell die Flughöhe über dem Boden darunter – über der
  Klamm tauchte man im Flug mit hinab. Wo `freiFlug` beim Absprung ja sagt,
  fliegt man auf fester Höhe, bis der Boden einen wieder hat. Gilt nur an
  der Schanze (und dort, wo der Funpark es einschaltet).
- **Auf der Rampe kostet Steigen kein Tempo** (`schanzeAnlauf()`), und der
  Schwung pendelt auf der Anfahrt und auf dem Steg nicht. Vorher bremste die
  Rampe jeden auf 11,5 m/s, und alle flogen 13 m; der Schwung trug bis zu
  2,6 m neben die Schanze. Gemessen jetzt: mit W 17–20 m, mit Pop an der
  Kante 21–23 m, zu früh gedrückt hüpft man auf der Rampe, ausrollend aus
  7 m/s landet man in der Klamm (und fährt sie seitlich hinaus). Pop und
  Tricks wie im Funpark. Tests: `tests/klammschanze.test.js`.
- **Weite** (`attractions/klamm-sprung.js`): von der Kante bis zum Aufsetzen,
  längs der Schanze. Frosttext oben wie die Zeitnahme („21,3 m“, darunter
  Bestweite oder „Neue Bestweite“, in der Rinne „Zu kurz“), dazu eine Tafel
  am Fuß des Landehügels. Bestweite nur im Browser
  (`skiportfolio.klammsprung`). **Keine Bestenliste** – erst, wenn sich
  zeigt, dass man hier wirklich um Meter fährt; dann über den Worker wie
  beim Slalom (sonst ist jede Zahl in der Konsole zu setzen).
- **Rechts die Bogenbrücke** (`props/gorge-bridge.js`), 9,5 m neben der
  Schanze (`BRUECKE` 4,5 m weiter südlich als der alte Steg). Tragender
  Streifen 4 m, Saum nur noch 0,7 m, Deck 6,2 m: Bögen über dem Deck,
  Hänger, Andreaskreuze im Geländer, Steinwiderlager, Laternen an den Ecken.
  Erst lagen die Bögen unter dem Deck – dort steht aber der Damm aus
  Gelände, der den Fahrer trägt, und man sah von ihnen nichts.
- **Stangen**: quer vor der Klamm mit zwei Lücken (Brücke, Schanze), dazu eine
  rote Trennlinie 10–21 m vor der Rinne, damit man sich vorher entscheidet.
- **Zugefrorener Bach** in der Sohle (`props/klamm-eis.js`), nicht unter dem
  Damm. Seit an Brücke und Schanze kein Fels mehr liegen darf (er stünde in
  Spur und Flugbahn), hatte die Klamm dort sonst keine Kante. `surfaces.js`
  hält Spur und Staub vom Eis fern.

**Gipfelbuch** (`props/gipfelbuch.js`, Station `gipfelbuch`): Komoot hatte
keinen Platz im Tal. Es steht auf dem Rücken gut zehn Meter links hinter dem
Startbogen (−65,6, −79,1), mit Blick ins Nordkar – nicht am Gipfelkreuz, wo
jeder aus dem Lift vorbeikommt (Ansage: man soll es selbst entdecken). Rote
Blechkassette mit weißem Kreuz auf einem Pfahl, Steinmann, Bank zur Aussicht.
Herangezoomt klappt der Deckel auf, das Buch hebt sich heraus und blättert,
beim Öffnen ein Stempel. Seit 05.10. auf der Talkarte unter Kontakt &
Gipfel (vorher `VERSTECKT`; seit man sich eintragen kann, soll man es
finden), die Komoot-Kachel der Übersicht hat keine Station, nicht im Pistenpass.

**Zweite Runde (04.10.)** – Julians Rückmeldung zur Rückseite:

- **Gipfelbuch zum Eintragen** (`menu/gipfelbuch.js`, `worker/gipfelbuch.js`,
  Migration `0003_gipfelbuch.sql`): „Eintragen“ hieß vorher nur Komoot, das
  war verwirrend. Jetzt erste Wahl *Eintragen*: ein Buch mit den Einträgen
  anderer (Handschrift auf liniertem Papier) und zwei Felder, Text 3–240
  Zeichen, keine Links, Sperrliste, drei je Adresse und Tag. **Öffentlich
  erst nach Freigabe** – der eigene Eintrag steht sofort im Buch, mit
  „wird noch gelesen“ (aus dem localStorage). Komoot bleibt zweite Wahl.
  - **Vor dem Mergen auf main**: `npx wrangler d1 migrations apply
    skiportfolio-slalom --remote`, sonst antwortet `/api/gipfelbuch/*` mit 500.
  - Lesen: `npx wrangler d1 execute skiportfolio-slalom --remote --command
    "SELECT id, name, text FROM gipfelbuch WHERE frei = 0"`
  - Freigeben: `... --command "UPDATE gipfelbuch SET frei = 1 WHERE id = 7"`,
    löschen mit `DELETE FROM gipfelbuch WHERE id = 7`. Die Liste ist
    30 s gecacht.
  - **Freigeben im Buch** (05.10.): ein Klick auf „Julian“ im Fuß des
    Gipfelbuchs fragt nach einem Einmalcode (TOTP, 30 s, 6 Ziffern,
    `worker/totp.js`). Danach stehen die wartenden Einträge oben im Buch mit
    *Freigeben* und *Löschen*, die freigegebenen darunter mit *Löschen*; die Sitzung ist ein HttpOnly-Cookie, 30 Tage,
    signiert mit `GIPFELBUCH_SITZUNG`. Geheimnisse als *Secret* im
    Cloudflare-Dashboard (lokal in `.dev.vars`): `GIPFELBUCH_OTP` (Base32,
    dasselbe wie in der Authenticator-App) und `GIPFELBUCH_SITZUNG`.
    Neues Sitzungsgeheimnis meldet alle Geräte ab. Jeder Code gilt einmal;
    nach 20 Fehlversuchen in 24 h, über alle Adressen, ist zu – dann bleibt
    wrangler. Die Versuche stehen in `gipfelbuch_anmeldung`, die der Worker
    selbst anlegt (Workers Builds spielt keine Migrationen ein).
- **Buckel über dem Fels am Slalomstart** (−44, −74,5): `ridgeAlong` nahm die
  Höhe vom nächsten Abschnitt, und innen im Knick der Schulter sprang sie auf
  der Winkelhalbierenden um 0,73 m auf 25 cm – eine Kante, die jeden in die
  Luft warf. Jetzt mischen Abschnitte bis 4 m weiter mit
  (`RUECKEN_MISCHUNG`). Pisten unverändert (höchstens 1 mm), sonst bis
  0,6 m nur in den Knicken von Schulter und Grat.
- **Brücke mit offener Klamm darunter** (dritte Runde): erst stand unter dem
  Deck ein Damm aus Gelände, dann zwei Mauern mit Durchlass davor – sah
  hingesetzt aus, schnitt den Bach ab, und wer in der Klamm an die Flanke
  des Damms fuhr (4,5 m auf 0,7 m), flog. Jetzt schneidet `klammAt` auch
  unter der Brücke, und das Deck ist die **einzige zweite Fläche im Tal**:
  `stegDeck()`/`stegLage()`/`DECK` in `heightfield.js`, gelesen nur von
  `Skier._boden()` – Deck, wenn der Fahrer von oben kommt (höchstens 0,6 m
  darunter), sonst Gelände – das höhere von beiden, und beim Wechsel zählt
  die Steigrate nicht (sonst warf eine Stufe von 5 cm mit 4,1 m/s ab). An
  beiden Enden liegt das Gelände über die ganze Deckbreite auf der Ebene und
  läuft über 5 m aus (`stegEbene`); vorher lag es dahinter 0,3 m daneben,
  und der Knick warf bis 0,5 m hoch. Auf und an der Brücke wirft nichts ab,
  in der ganzen Klamm außer an der Schanzenkante auch nicht (`ohneAbwurf`;
  wer die Wand hinauffuhr, flog an der Oberkante bis 5,7 m). Von unten ist
  an den Stirnwänden Schluss (`_unterDeck`: wo der Hang näher als 1,7 m ans
  Deck kommt). Gefälle auf dem Deck aus der Ebene
  (`_gefaelle`), das Geländer hält (`DECK.halbQ` 2,65), unten in der Klamm
  wirft nichts ab (`ohneAbwurf`). Tests: über die Brücke, ans Geländer,
  unten durch, in der Klamm auf die Brücke zu (`tests/klammschanze.test.js`).
  Pistenpass „Klamm“ zählt nicht auf dem Deck (`aufDeck`). Optik: Stirnwände
  aus Bruchstein an beiden Enden bis auf den Hang, Querträger, dunkle Lage
  unter den Bohlen (sonst Schnee in den Fugen), Schneewehen mit welligem
  Umriss am Geländer. Auf dem Deck keine Spur (`isSnowSurface`) – der
  Spurwall hob vorher den Schnee darunter als weiße Flecken durch die Bohlen.
- **Bach**: ein 22 cm tiefes, gewundenes Bett (`KLAMM.bach`,
  `bachVersatz()`), das Eis ist eine ebene Fläche darin, dazu Steine am
  Ufer; er läuft unter der Brücke durch. Ein Versuch mit 45 cm Bett und
  Schneelippen an den Ufern sah schlechter aus (Straße mit Bordstein) und
  ist zurückgenommen.
- **Gelbe Kreuze** (`createGefahrKreuz` in `signpost.js`, auf Federfuß) an
  der Klammkante zwischen Brücke und Schanze und 5 m links der Brücke: dort
  geht es hinunter. Die blauen Stangen dazwischen sind weg.
- **Rohr am Bachanfang** (`rohrLage()`/`createRohr` in `klamm-eis.js`):
  ein massives Betonrohr (1,8 m außen, Muffe, Fuge, innen dunkel), das
  links gerade bachab aus einer Schneewehe im Hang kommt – man sieht es
  von der Seite (so gewünscht; zur Kamera gedreht war die erste Fassung).
- **Wegweiser frei**: `populate.js` nimmt Bäume aus einem Streifen von
  ±4,2 × 2,6 m um jeden Wegweiser (`WEGWEISER` in `wayfinding.js`). Seit
  sich der Wald mit dem Gelände an der Klamm neu verteilt hat (die Streuung
  hängt am Gelände), stand einer in der Tafel WERKSTATT. Es sitzt, wo die Rinne 2 m tief
  ist; 30 cm vor der Mündung beginnt das Eis (eine Zunge aus dem Rohr
  lag doppelt darüber und ist weg).
- **Eis zum Fahren** (`aufSee()`, `imBach()` in `heightfield.js`): auf dem
  See rutscht man – die Fahrtrichtung (`Skier._fahrt`) folgt dem Ski nur
  mit 2,2/s, eine Kurve greift erst nach gut einer halben Sekunde. Im Bach
  bricht man ein: 18 cm tiefer (`_einsinken`, nur Darstellung und Höhe)
  und höchstens 4 m/s. Nicht auf Badesteg und Brückendeck. Wellblech in einer
  Mauer und seitlich aus der hinteren Wand waren die Vorversuche. Bäume
  davor nimmt `populate.js` nach dem Streuen heraus.
- **Schanze nur vorwärts**: aus der Klamm ist ihre Stirn eine Wand
  (`_schanzeVonVorn`: steiler als 1,5 hinauf), und rückwärts wirft sie nicht
  ab (`_klammRueckwaerts`). Vorher kroch man mit W die Bohlen hoch und flog
  7 m über die Anlaufbahn.
- **Weitentafel** rechts außerhalb der Stangen, nicht mehr in der Auslauflinie.
  Gemessen wird nur, was an der Klammschanze abhebt (`klammFlug`); vorher
  zählte jeder Kicker im Funpark mit.
- **Absprung mit Wertung** (`SPRUNG.kanten*`, `skier.absprung`): wer auf dem
  letzten 0,6 m vor der Kante oder bis 0,06 s danach drückt, springt
  perfekt (+3 m/s Steigen, Deckel 16,5 statt 14). Bei Tempo 13: ohne
  Absprung 17,3 m, zu spät 20,4, perfekt 24,6, zu früh hüpft man auf der
  Rampe. Die Anzeige nennt Absprung und Tempo („Absprung perfekt ·
  56 km/h“), die Tafel vor dem ersten Sprung „AN DER ROTEN KANTE
  ABSPRINGEN“.

**Charakter**: dichter Wald (Dichte-Aufschlag über `nordDist`), Felsriegel auf
dem Grat. Die festen Wildspuren sind seit 05.10. weg – Spuren gibt es nur
noch, wo wirklich ein Tier war (4a⁷). Nichts zum Anklicken — das war die ausdrückliche Wahl.

**Zerbrechliches**: Der **Zaun oben am Funpark** (`props/park-fence.js`)
bricht ab 5 m/s wie die Seebank, aber nur im Umkreis von 2,6 m um den
Aufprall; Pfosten und Latten sind zwei InstancedMeshes, gebaut wird nach
10 s, wenn der Fahrer ≥ 12 m weg ist. `onHit` darf `true` zurückgeben – dann
schiebt `World.resolve` nicht zurück, man fährt hindurch.
Seit 07.10. bricht genauso der **Zaun zwischen Slalom und Nordabfahrt**.
Er ist die ganze Funparkseite der Slalombande: vom rechten Pfosten des
Starttors der Nordabfahrt durchgehend (Parallelzug mit Gehrung, nicht mehr
in Schritten entlang der Mitte) bis an den letzten Pfosten des
Funparkzauns (−12, −48). An Felsen (Kollisionskreis ≥ 1,2 m) endet er bei
90 % des Radius und setzt dahinter wieder an. `createSledFence(…, {
brechbar })` liefert die Pfosten in `userData.brechbar`,
`createBreakableFence(…, { bande: true })` baut sie. Vorher hatte er gar
keine Kollision, Lücken zwischen 38 und 46 m und lief durch zwei Felsen.

**Anzeigetafeln** (`props/anzeigetafel.js`) stehen an Speedcheck,
Klammsprung und seit 07.10. am Slalom (unten rechts hinter dem Ziel
zwischen den Tannen, letzte Zeit und Bestzeit). Der Speedcheck blendet wie
der Klammsprung oben kurz den Wert mit Bestmarke ein; die Bestmarke steht
in `localStorage` (`skiportfolio.speedcheck`).

**Überspringen**: Kollisionskreise haben eine Höhe (`addCollider(x, z, r,
data, height)`, Standard unendlich). `resolve` bekommt die Flughöhe des
Fahrers und prüft gegen ein Halbkugelprofil. Steine tragen ihre gemessene
Kuppenhöhe (0,2–0,9 m), liegende Stämme 0,62 m (Wurzelteller nicht); der
Sprung mit der Leertaste hat 1,14 m Scheitel. Gemessen: ohne Sprung bleibt
man am Stein hängen, mit Sprung fliegt man drüber. Bäume, Zäune, Häuser
und Findlinge bleiben unendlich hoch. Nebenbei: die Kreise der Stämme lagen
quer zum Stamm (`sin/cos` vertauscht) und sind jetzt längs.

**Lawinenverbauung** (`props/avalanche-barrier.js`): eine Reihe
Schneebrücken an der Westflanke unter dem Gipfel, auf der Höhenlinie um
24 m vor der Waldkante. Sie ist die Grenze nach links unten – vorher fuhr
man dort in den Wald und kam nur kriechend heraus. Kollision durchgehend
(alle 0,9 m), nicht überspringbar.

**Schrift im Schnee**: Name und Tasten werden mit wenig Relief gestempelt
(`relief` in `stampDecal`, Name 0,3, Tasten 0,45) und kräftiger eingefärbt;
Blau zählt im Terrain-Shader als glatt. Vorher warfen Rille und Wall
Schatten in die Buchstaben und die Windrippen liefen hindurch – lesbar war
der Name erst, wenn man ihn platt gefahren hatte.

**Spielereien**: Fackeln und alle Pistenstangen kippen um, wenn man sie
erwischt, und richten sich nach Sekunden wieder auf (Fackeln verlöschen dabei).
Die Schneekanone verfolgt den Fahrer mit dem Strahl, feuert aber nur manchmal
(Einschaltdauer 4 s, Sperre 8 s, Chance 50 %) und nie, während man am Teppich
oder am Lift hängt.

---

## 4a. Stationen benutzen: Enter, Heranzoomen, Glas

**Tasten insgesamt** (`core/input.js`): WASD/Pfeile, Leertaste springen
(im Park an der Kante höher, in der Luft WASD für Drehung und Salto), Enter/E benutzen, `M` Übersicht,
`R` zurück zum Start, `Tab` Reiter der Übersicht (Links, Talkarte, Pistenpass, Bestenliste), Esc/Backspace zurück.

**Enter** (oder `E`, oder Antippen) ist die eine Taste. Vor einer Station
schwebt die Einladung: oben der Hinweis als kleines Wort in der
Stationsfarbe, darunter der Name, davor das ⏎-Zeichen (am Handy statt dessen
ein › hinter dem Namen) – Frosttext ohne Rahmen. **Die Station selbst ist
antippbar** (`stations/antippen.js`): Beobachtet wurde, dass Freunde am
Handy auf die Hütte tippten statt auf die Pille. Getroffen wird eine Kugel
(3,4 m, 1,8 m über dem Boden) um die Station, vor der man steht, nicht ein
Mesh – die Werkstatt führt als `object` nur die Bank. Ein Tipp ist unter
10 px und 450 ms, sonst ist es der Daumenstick. Ob getippt werden darf,
zählt beim Drücken, weil `main.js` beim Drücken eine offene Auswahl
schließt. Am Rechner wird der Zeiger über der Station zur Hand.

**Rohrpost verschickt (Zweig `rohrpost-versand`, 30.09., per `--no-ff` in `main`).** Vorher schoss
beim *Öffnen* des Upload-Fensters eine Kapsel aus dem Rohr, bevor etwas
geschickt war. Jetzt klappt beim Öffnen nur die Klappe weit auf; verschickt
wird beim **Schließen**. `dialogs/upload.js` zählt je Sitzung, was angekommen
ist (jede Datei und der Text je eins), und meldet beim `close` ein
Ereignis `rohrpost` mit `{ angekommen, gescheitert }` – so muss das Fenster
nichts vom Tal wissen. `world/rohrpost-netz.js` spielt es ab:
- je Sendung eine Kapsel (höchstens fünf) plopp in den Trichter, Klappe
  zu, je Kapsel eine Beule durchs Rohr, Schnee stiebt am Kragen;
- **gescheitert:** das Rohr hustet, eine Kapsel fliegt mit Rauch heraus,
  rollt vor dem Rohr aus und sinkt nach 6 s ein; die Spur wartet, bis sie
  liegt, sonst fährt die Kamera weg, bevor man sie sieht;
- dann läuft ein **Maulwurf** unter dem Schnee zum Funkmast (26 m/s, gut
  45 m, verlegt wie ein Rohr: zwei Geraden mit gerundetem Knick an Tunnel,
  Bank, Seeufer und Quellrahmen vorbei, gegen die ausgelesenen Hindernisse
  geprüft; der Schnee darauf dagegen ungleich, mit Klumpen daneben), der Mast funkt 2,2 s
  (`tower.userData.funken`). Die Kamera zoomt zum Einwerfen ans Rohr. Dem
  Maulwurf folgt sie (mit 28 m Abstand) **nur, wenn danach etwas im Eis der
  Quelle steht**, sonst ist sie zurück beim Fahrer, sobald er losläuft.
  Erst folgte sie immer mit 19 m – zu nah, und nur für einen Funkspruch
  quer durchs Tal zu viel. Die Spur ist
  **nicht** in die Schneetextur gestempelt – die hält für immer –, sondern
  ein InstancedMesh aus Hügelchen, die nach 3,2 s in 2,4 s wieder zutauen.
  Kein eigener Kopf-Buckel: der sah am Rohr aus wie ein Schneeball;
- **nichts geschickt:** die Klappe fällt zu, ein Hauch Dampf, nach 1,4 s
  steht sie wieder offen.
- **Bild oder Text dabei:** das erste geglückte Bild (kein SVG) und der
  Text kommen im Ereignis als `bild` und `text` mit und werden sofort im
  Browser gezeichnet (`feed.vorbereiten`): das Bild, sonst der Text –
  beides zusammen zeigt nur das Bild, ohne Zeile darunter. Die
  Kamera folgt dem Maulwurf und schwenkt bei der Ankunft zur Quelle; dort
  steht es 3,5 s ganz aufgetaut vor der Kamera (`fall.userData.setKlar`)
  und bleibt danach insgesamt 30 s im Eis (`feed.vorschau`), getaut nur
  noch nach der Entfernung wie eine Sendung – wer hinfährt, sieht es noch.
  Die laufende Sendung ist solange angehalten und kommt danach zurück. Es geht nie an einen Server – sehen kann es nur,
  wer es eingeworfen hat. Kann der Browser das Bild nicht lesen (HEIC in
  Chrome), bleibt der Text; ist nichts fertig, wenn der Maulwurf losläuft,
  fällt die Vorschau samt Kamerafahrt aus.
Esc, Enter, `M` oder Tippen holen die Kamera schon während des Einwerfens
zurück. Mit `prefers-reduced-motion` keine Kamerafahrt.

**Jede Station zoomt (Zweig `stationen-mit-auftritt`, 29./30.09., per `--no-ff` in `main`).** Stechuhr,
Depot und Löschzug öffneten ihre Seite sofort – wer im Tal gelernt hat,
dass man heranfährt und etwas auslöst, stand plötzlich woanders. Jetzt
haben sie eine Auswahl mit **einem** Ziel (`.station-sheet.einzeln`:
schmaler, ohne ←/→) und führen beim Heranzoomen etwas vor, über
`object.userData.select`: die Uhr rast und scheppert, im Depot klappt der
Deckel zu und weit auf, dann hüpft der Inhalt der Reihe nach (beim Öffnen
springt der Rucksack), der Löschzug schaltet Blaulicht und Scheinwerfer an
(vorher blinkte er immer – ein Auto, das schon blinkt, kann nicht
aufwachen). Uhr und Depot spielen ihr Stück **einmal** (die Uhr zweimal
„brrrt“, dann läuft sie normal) – in Schleife machte es nervös. Die
Lichthöfe sind additive Sprites, keine Lichtquellen. „Ausrücken“ lässt ihn
0,8 m zurücksetzen – die Nase schwenkt dabei schon zur Lücke hin
(Radius 5 m; zur Kamera hin ergab Rangieren keinen Sinn) – und dann in einem
flachen Linksbogen (Radius 6 m, 29°) auf die Lücke zwischen den Tannen
hinter ihm zufahren – geradeaus fuhr er zuerst durch eine Tanne, danach in einer
Rechtskurve zur Kamera; Julian wollte die Lücke (30.09.), Ausrichtung
unverändert. Gegen die ausgelesenen Stämme gerechnet bleibt jede Ecke
≥ 2,7 m von allen anderen weg (so nah wie geparkt); durch die Lücke selbst muss er nicht passen.
Dabei schließt eine Blende (`.ausfahrt`) in der Farbe, in der die
Lernwerkstatt aufwacht, und die hängt vom Farbschema ab: dunkel ist ihr
erstes Bild `#080b14`, hell schon die unscharfe Straße am Tag (erste Bilder
gemessen) – deshalb hell ein Verlauf aus diesem Bild, in zehn Streifen
gemittelt. Die Lernwerkstatt folgt nur `prefers-color-scheme`. Nach 1,9 s
geht es **im selben Tab** zu `jf.veerka.mp/?einfahrt=1`.
Ein neuer Tab zeigte weder Anfahren noch Übergang. `location.href` braucht
keine Nutzergeste, die Verzögerung ist also auch in Safari erlaubt. Kommt
man per Zurück aus dem bfcache, setzt `pageshow` Auto und Blende zurück.
Die Packliste klebt jetzt innen am Deckel, der an einem Scharnier hängt:
vorher zeigte sie vom Bild weg, was erst herangezoomt auffiel.

**Frost statt Pillen (29.09., als Zweig `oberflaeche-ohne-pillen` gebaut und
per `--no-ff` in `main` geführt).** Alles,
was nur kurz über dem Tal steht – Einladung, Hinweise unten, Zeitnahme,
Trickmeldung, Abzeichen, Bestenlisten-Angebot –, hat keinen Behälter mehr:
Schrift mit hellem Hof (`text-shadow`) und dahinter ein Hauch
(`.frost::before`: `backdrop-filter` mit radialer `mask-image`), der ohne
Kante ausläuft. Der Hof allein trug auf Schnee, über Tannen nicht. Vorher
waren es Glaspillen, und jede sah aus wie ein Knopf. Glas bleibt für das,
was man bedient (Auswahl, Übersicht, Fenster, Handyknöpfe); die Reiter der
Übersicht sind Wörter mit Strich statt Pillen-Umschalter. Fünf Entwürfe
standen zur Wahl (Frosttext, Eisscheibe, Wegweiser, Sucher, Nebelrand);
genommen: Frosttext mit Nebel als Hauch. Für die Einladung standen danach
Sucher-Ecken, Pistenstange, Leitlinie und Farbwort zur Wahl; genommen das
Farbwort, der Sucher war zu technisch.

**Register, Leuchtfeld und Stempel (29.09., derselbe Zweig).** Was man
bedient, bleibt Glas, aber ohne Kärtchen darin. Regel für die ganze Seite:
**ein Strich heißt schreiben, ein farbiger Schein heißt klicken.** Die
**Auswahl** an einer Station stellt die Ziele nebeneinander (passt zu ←/→
und A/D); hinter dem gewählten glimmt ein Schein in seiner Farbe, die
anderen sind grau. Am Handy sind alle farbig und der Schein kommt unter
dem Finger – grau sähe dort gesperrt aus. Die **Links** der Übersicht und
die **Talkarte** sind Register wie die Legende einer Pistenkarte: Gruppen
beginnen mit einem Strich in ihrer Wegfarbe, die gewählte Zeile glimmt.
Verworfen: erst gepunktete Führungslinien (wirkten wie Eingabefelder),
dann die Auswahl untereinander (man erwartet W/S, die aber hinausführen),
und ein Karussell (Ziele wandern, Maus-Zeigen würde sie wegdrehen, am
Handy zwei Tipps, und nur die Skikasse hat drei Ziele). Der **Pistenpass** ist ein
Stempelheft (Orte als Abhakliste, Medaillen und Abzeichen als runde
Farbstempel, schief nach einem Hash der Kennung, damit nichts wackelt).
Die **Fenster** (Solana, Upload, Kurzlink, Bestenliste) haben ein Zeichen
statt der Farbkachel, oben den Ort im Tal, Felder nur mit Unterstrich, und
die Hauptaktion ist „Senden →“ auf einem Schein in der Fensterfarbe, grau,
solange sie nicht geht. Entwurf „An den Geräten“ (Beschriftung über jedem Terminal) war
beliebt, scheiterte aber an Kontakt (schräg, Telefon und Fernglas
verdeckt), Skikasse (Rundflug hat kein Gerät) und Drohne.
**Falle:** Unter `opacity` 1 schaltet der Browser die Unschärfe des Hauchs
ab (das Element wird zur Backdrop Root). Deshalb atmet der Start-Hinweis
über die Schriftfarbe, und eine tote Station dimmt nur ihren Text. Beim
Ein- und Ausblenden fehlt der Hauch darum kurz – bisher unauffällig.

- Station, die ein **Fenster** öffnet (Rohrpost, Abkürzung): Enter öffnet
  es sofort, die Rohrpost klappt dabei ihre Klappe auf.
- Jede andere Station hat eine **Auswahl** – auch die mit nur einem Ziel
  (Stechuhr, Depot, Löschzug, Quelle; `.station-sheet.einzeln`, siehe
  unten), damit man überall erst heranfährt und etwas passiert, statt
  plötzlich auf einer anderen Seite zu stehen. Mehrere Ziele haben
  Skikasse (PayPal/Solana/Rundflug), Werkstatt (LinkedIn/GitHub), Kontakt
  (Signal/Instagram) und Drohne. Enter **zoomt heran**. Der Fahrer bleibt stehen
  (`input.locked`), unten klappt die Auswahl auf, die Ziele nebeneinander,
  ←/→ (auch A/D) wechseln, Enter öffnet, Esc/Backspace/W/S führen hinaus. Die Ziffern `1`/`2`
  gehen weiterhin direkt. Das 3D-Objekt zeigt die Wahl mit: das gewählte
  Terminal bzw. der Bildschirm leuchtet und hebt sich (`userData.select`),
  beim Öffnen blitzt es (`userData.press`), an der Kasse schiebt das Terminal
  einen Beleg heraus und der Kassierer winkt.

**Das Heranzoomen dreht die Kamera nicht.** `TopCamera.fokus()` ändert nur
Abstand und Blickpunkt; der Azimut bleibt. Die Grundregel ist heil, es gibt
keine zweite Ausnahme. Der Blickpunkt rückt um `focus.vor` zur Kamera hin,
damit das Objekt oberhalb der Auswahl steht.

**Warum Safari die Links vorher blockiert hat:** Die Taste setzte nur ein
Flag, geöffnet wurde im nächsten `requestAnimationFrame`. Safari zählt
`window.open` nur *während* einer Nutzergeste als erlaubt. Jetzt läuft alles
Auslösende synchron im `keydown`/`click` (`Input.onAction` →
`StationInteraction.press`). **Wer hier etwas ergänzt: nie `window.open` im
Loop aufrufen.**

**Die Skikasse** (`props/ticket-booth.js`) ist das erste Modell, das für zwei
Entfernungen gebaut ist: aus 33 m trägt die Dachtafel, aus 9,5 m Schalter,
Kassierer und Terminals. Die Terminals stehen **vor** der Traufe auf einem weit
vorspringenden Brett — die Sichtlinie zur Kamera steigt nur 0,73 m pro Meter,
eine schräge Markise lag genau darauf und verdeckte sie zur Hälfte (deshalb
jetzt eine senkrechte Blende). Die Werkstatt hat davor eine **Werkbank**
(`props/workbench.js`) mit den zwei Bildschirmen, gerade zur Kamera, weil die
Hütte selbst um 0,28 rad gedreht steht. Bildschirme sind Canvas-Zeichnungen
auf unbeleuchteten Flächen (`props/screens.js`); der Schein dahinter ist eine
additive Scheibe statt eines PointLights.

**Der Kontaktposten** (`props/contact-post.js`) hat Signal und Instagram
zusammengeholt: vorher Telefon unten am Weg, Fernrohr hinter dem Gipfel —
ein Gedanke an zwei Enden des Tals. Jetzt ein Holzpodest am Waldrand, wo der
soziale Weg nach Westen abknickt: links das gelbe Notruftelefon, rechts ein
pinkes Aussichtsfernglas, vorn zwei Tafeln wie an der Kasse. Gewählt hebt
sich der Hörer und über dem Kasten tippt eine Sprechblase; das Fernglas,
das sonst über den Wald schwenkt, dreht sich um und schaut einen an und
blitzt beim Öffnen. Lichtung nur 4,5 m, damit die Tannen dahinter bleiben.
Um 45° im Uhrzeigersinn aus der Kameraachse gedreht, entlang der Waldkante.

**Die drei Fenster** (Solana, Briefkasten, Kurzlink) tragen dasselbe Glas
(`dialogs.css` neu geschrieben, Code und Ids wie auf veerka.mp) und gehen
ohne Maus, siehe Abschnitt 7.

**Das Glas** (`.glass` in `style.css`) ist hell getönt, weil der Hintergrund
fast immer Schnee ist — klares Glas auf Weiß ist unsichtbar. Es ersetzt das
frühere Pistenschild auf ausdrücklichen Wunsch.

## 4a′. Übersicht, Talkarte und Schnellreise

Am hinteren Rand des Startplatzes (`PANORAMA` = −7,65, 20,65, genau hinter dem
Namen im Schnee; der Fackelkranz lässt dort eine Lücke) steht die
**Panoramatafel** (`props/map-board.js`): Vordach mit Schnee, Eiszapfen,
Schneewehen, Neigung 0,9 rad, rechts eine Lawinenwarnleuchte (Doppelblitz) über der **Lawinenwarnstufe des Tages** (`lawinenstufe()`): aus dem
Datum gezogen, für alle gleich, 1 an 56 %, 2 an 25 %, 3 an 12 %, 4 an 5 %,
5 an unter 1 % der Tage (über zehn Jahre nachgerechnet). Die Leuchte
blinkt erst ab Stufe 2, ab 4 schneller. `?lawine=4` erzwingt eine Stufe. Vorher stand sie als Pult bei (4, 24)
zwischen den Wegweisern im Platz. Die Karte ist **aus der Welt gemalt** (`world/valley-map.js`): Relief
aus `terrainHeight()` mit Licht von oben links und Höhenlinien alle 2,5 m,
Wald aus den echten Baumstandorten, See, Pisten, Wege, Lift. Gedreht wie die
feste Kamera, nach unten um 0,72 gestaucht. Gemalt wird **einmal** (1200 × 900,
rund 450 ms beim Aufbau); Pult (`boardMap`: Papiergrund, Titel, Ortsnamen) und
Übersicht teilen das Grundbild — vorher kostete das erste Öffnen noch einmal
461 ms, jetzt 4 ms.

Die Tafel ist eine Station (`id: 'talplan'`, `map: base`). **`M` überall**
öffnet die Übersicht (`menu/map-menu.js`) auf dem Reiter **Links**,
**Enter an der Tafel** auf dem Reiter **Talkarte**; `Tab` wechselt.

- *Kopf*: Name und der tippende Untertitel von veerka.mp (dieselben sieben
  Sätze, `SAETZE`). Bewusst nur hier – als Schild oder im Schnee wäre es
  Laufschrift.
- *Links*: die Kachelseite von veerka.mp (Wortlaut und Reihenfolge von dort)
  in Gruppen Karriere, Kontakt, Geld senden, Meine Tools, Außerdem. Klick
  oder Enter öffnet direkt; jede Kachel trägt „im Tal: Werkstatt“ usw. und
  bringt einen per Klick oder Leertaste hin. Die Adressen hängen weiter an
  den Stationen (`registry.open(station, pick)`), nicht ein zweites Mal im
  Menü. Fenster (Solana, Upload, Kurzlink) schließen die Übersicht vorher;
  wer sie mit Esc oder × schließt, ist wieder in der Übersicht auf derselben
  Kachel (ein `close`-Horcher in der Capture-Phase des Dokuments).
  Spotify steht nur hier (noch kein Platz im Tal), Komoot auch im Gipfelbuch.
- *Talkarte*: links die Karte mit Pins und „Du“, rechts die Legende,
  gruppiert nach den Wegen wie die Links (Karriere, Kontakt & Gipfel,
  Tools), dann Lifte und Orte (Start, Gipfel, Funpark, Hütte, See).
  In den *Links* stehen Gruppen mit mehr als zwei Zielen (die Tools) in
  zwei Spalten über die Breite von zwei Gruppen.
- *Fuß*: die ganze Steuerung.

Pfeiltasten gehen im Register räumlich (nächste Zeile in Richtung,
seitlicher Versatz zählt 2,5-fach). In der Karte gilt: ↑↓/←→ wählen (am Ende bleibt die Auswahl stehen — der
Sprung nach oben passierte außerhalb des sichtbaren Teils und sah aus wie
ein Fehler), Enter reist, Esc/M schließen; am Handy Ziel oder Pin antippen,
geöffnet über den Kartenknopf. **Drohne und Löschzug fehlen absichtlich** — sie sollen gefunden
werden. Die Reise ist ein Versetzen hinter einer hellen Blende, keine Fahrt;
man steht mit dem Rücken zur Kamera vor der Station, der Ankunftspunkt weicht
Kollisionskreisen aus (Werkbank vor der Werkstatt). Alle 15 Ziele geprüft:
richtige Station aktiv, kein Hindernis, 0 Bilder in der Luft.

**Hinweise und R** (`menu/hints.js`): Beim Start steht unten dezent,
ohne Glas, „M Übersicht & alle Links“ mit hellem Hof und langsamem Atmen –
anklickbar, sie bleibt, bis die
Übersicht einmal offen war oder man 30 s gefahren ist. **`R`** bringt von
überall zum Start (derselbe Weg wie die Schnellreise, `travelTo`) – außer
die Slalomzeit ist noch eingeblendet – im Lauf und 6 s nach dem Ziel
(`race.zeitSichtbar`): dann geht es
6 m über den Startbogen, ein laufender Lauf wird ohne Wertung abgebrochen
(28.09., auf Ansage). Die
Hinweis „R Zurück zum Start“ erscheint, wenn man festgefahren ist (3 s lang
Gas oder Lenkung, unter 4 m/s und keine 2,5 m vorangekommen) oder sich im
Wald aufhält, auch fahrend: 4 s abseits von Wegen und Pisten (Pistenband
plus 2 m) und nicht auf dem Eis, mit ≥ 2 Stämmen im Umkreis von 5 m oder
schon im Waldgürtel am Rand (`playAreaDistance > −4`). Eine lichte Stelle
zieht doppelt so schnell ab, wie der Wald zählt, statt die Zeit zu löschen,
und gefragt wird in den Nachbarzellen des Rasters mit. Bis 08.10. waren es
4 s + 1 s Festgefahren und 7 s mit ≥ 3 Stämmen in 4 m, ohne Nachbarzellen –
im Wald kam der Hinweis so gut wie nie (Ansage: schneller, und auch im
Wald). Gemessen: fahrend durch den Wald 3,6–5,2 s, die Nordabfahrt
hinunter nie. Er geht nach 2 s freier Fahrt wieder. Am Handy ohne Tastenzeichen, der
Start-Hinweis entfällt dort (Kartenknopf).

**Linkliste ohne Tal** (27.09., auf Ansage): Wer kein WebGL oder kein
JavaScript hat, sah vorher nur den Ladebalken – die alte Kachelseite ging
ohne beides. Jetzt steht eine schlichte Liste mit denselben zwölf Kacheln
wie im Reiter Links da, im Hell der Ladeblende und mit den Wegfarben.
`menu/kacheln.js` hält die Kacheln als reine Daten (jede mit `link`, dem
Schlüssel in `LINKS`), `menu/linkliste.js` macht daraus HTML, und ein
Vite-Plugin (`vite.config.js`) setzt es beim Bauen an die Marke
`<!-- linkliste -->` in `index.html` – fehlt die Marke, bricht der Build
ab. Damit stehen alle Links auch für Suchmaschinen im Quelltext. Ohne
JavaScript schaltet ein `<noscript>`-Stil die Liste ein, ohne WebGL
`main.js` (Klasse `ohne-3d`, der Fehler bleibt in der Konsole). Das
Aussehen steht inline in `index.html`, weil `style.css` im Entwickeln am
Skript hängt; `:root` in den Selektoren hebt die Regeln über die gleich
starken in `style.css`. Drohne, Löschzug und Quelle fehlen auch hier.
`solana:` öffnet keinen neuen Tab (der bliebe leer). Geprüft mit
Headless-Chrome: ohne JS, mit `--disable-3d-apis`, am Handy (390 px) und
normal (Liste verborgen). Tests: `tests/linkliste.test.js`.

**Symbole** (27.09., auf Ansage die Kombination): Im Tab die Schneeflocke
der Ladeblende (`favicon.svg`, dazu `favicon-32.png` und `favicon.ico` für
Browser und Crawler ohne SVG-Favicon), auf dem Homescreen der Skifahrer aus
dem Spiel (`apple-touch-icon.png` 180, `icon-192/512.png` über
`site.webmanifest`). Der Skifahrer war als Tab-Symbol bei 16 px nur ein
bunter Fleck, die Flocke bleibt lesbar. Die Figur wird mit
`tools/skifahrer-icon.mjs` aus der laufenden Seite gerendert (Headless-
Chrome, `window.__ski`), damit sie nach neuen Farben oder goldenen Ski
wieder passt; die kleinen Größen macht `sips -z`.

`Skier.versetzen(x, z, heading)` ist der eine Weg, den Fahrer umzusetzen:
Spurkette reißen, `_prevGroundY` auf die **neue Bodenhöhe** (nicht `null` —
`null` zählt als 0, und an 9 von 15 Zielen hob der Fahrer ab), `_rise` null.

## 4a″. Pistenpass

`menu/pistenpass.js` (Listen, Speicher, Meldung) und `menu/pass-regeln.js`
(wann was fällt). Dritter Reiter **Pistenpass** in der Übersicht hinter `M`.
Speicher: `localStorage` `skiportfolio.pass`. Zurücksetzen:
`__ski.pass.zuruecksetzen()`.

**Die erste Fassung (37 Abzeichen, 14c573f) war zu viel** – für fast alles
kam eine Pille, und Pizza (5 s S halten) bekam jeder beim Anhalten. Ansage:
weniger, schwierigere, statt Abzeichen fürs Hinkommen ein Erkundungsstand.
Jetzt drei Teile:

- **Erkundet** (still): 15 Orte – die neun Stationen (erreicht =
  `registry.active`), See, Gipfel, Hüttenterrasse, Funpark, Kinderland
  (auf Teppich oder Karussell), Nordabfahrt (bis unten). Ein Balken und Namensmarken,
  Drohne und Löschzug als „???“. **Keine Pille pro Ort**, nur beim letzten.
- **Slalom-Medaillen** 4,50 / 4,20 / 3,90 (`MEDALS`), mit Meldung.
- **Abzeichen** (8 + 1): offen *Raser* (58 km/h am Speedcheck – mit gerader
  Ideallinie gemessen 59–60, 60 hätte nur ein Autopilot) und *540er*.
  Geheim, nur „?“ ohne Hinweis: 720er, Hausverbot (vier Seitenwechsel am
  Tellerlift, `rider.offset` über ±1,1), Seebank zerlegt, unten in der
  Klamm, eine Minute nichts gedrückt, 0–5 Uhr. Dazu seit 01.10. offen
  *Abgeräumt* vom Kabelsee (4a⁶) – `extra`, also **nicht** für die goldenen
  Ski: wer sie schon hat, soll sie nicht verlieren. Auf /kabelsee/ ohne Pass
  vermerkt `abzeichenVermerken()` es still im selben Speicher.

Nie ein Abzeichen fürs **Benutzen** (Hochladen, Wallet, Kurzlink,
Bezahlen) – sonst Datenmüll und Cent-Beträge für einen Stempel.

Meldung oben links (oben Mitte ist die Zeitnahme, unten Trick und Hinweise),
geht nach 3 s. Am Handy rutscht sie unter die Zeit, solange die Zeitnahme
steht – Medaillen kommen genau dann, und nebeneinander passt es nicht. Die Umrechnung von Spielständen der ersten Fassung
(`ALT_ORTE`) ist mit beta weggefallen: auf veerka.mp beginnt jeder neu,
`localStorage` gilt je Adresse.

**Goldene Ski**: alles erkundet + Slalom-**Silber** + Raser + 540er (Gold
ausdrücklich nicht – Julians eigene Bestzeit war 4,18). `Skier.vergolden()`.
Die normalen Ski sind seit 26.09. **gelbgrün** (vorher gelb – Gold sah dann kaum
anders aus). Metall ohne Umgebungsbild wurde nur ocker, deshalb Emission mit langsamem Schimmer und ein **Goldstaub-Schweif**
(zweite `Spray`-Instanz, 260 Teilchen). Additiv war er auf Tagschnee weiß,
Größe 0,16 ergab aus 33 m zwei Pixel – jetzt normal gemischt, 0,45–0,75.

## 4a‴. Drohnen-Rundflug und Ticket

An der **Skikasse** gibt es als dritte Wahl ein **Rundflug-Ticket** (als
vierte eins für den Kabelsee, 4a⁶)
(`stations/ticket.js`, `localStorage` `skiportfolio.rundflug`, `3` wählt
direkt). Umsonst und immer nur eins – ein Stapel wäre eine Währung. An der
**Drohne** (jetzt eine Station mit Auswahl: Uniprojekt / Rundflug) wird es
entwertet; ohne Ticket schüttelt sich die Wahl (`action` gibt `false`
zurück, `ui.nope`) und der Untertitel sagt „Ticket an der Skikasse lösen“.
Untertitel dürfen dafür Funktionen sein (`ui.refresh`).

Der Flug (`player/drone-flight.js`): 17 handgesetzte Punkte, jeder mit
eigenem Blickziel – Plateau von Süden, Löschzug und See, Werkzeuge von
Westen, hoch zum Gipfel (46 m), hinter den Berg auf Nordabfahrt und Klamm,
über Hütte und Funpark zurück. 511 m, 12 m/s, mit je 4 s Anfahr- und
Bremsrampe ≈ 47 s. Die Untergrenze (Gelände + 8 m, neun Proben im Umkreis
von 5 m) wird über ein Fenster maximiert und dann gemittelt, damit die
Drohne nicht über jeden Hügel hüpft; gemessen nie unter 7,6 m. In Kurven
bis 0,22 rad Schräglage, Bildwinkel 62°. Die abgestürzte Drohne ist
während des Flugs unsichtbar (sie ist ja in der Luft). Schatten, Himmel
und Schneefall folgen dem Blick der Drohne statt dem Fahrer. Esc/Enter/M/R
oder Tippen beenden; hinterher `chase.snap()`. Die Aussicht-Regel im
Pistenpass zählt den Flug nicht mit. Der Rundflug ist der einzige Ort, an
dem man den Horizont und damit die **ferne Bergkette** sieht (Abschnitt 4);
Horizont im Bild bei 2–6 s, 14 s, 20–22 s, 38–42 s und in der Landung.

Kosten: im Flug bis 561 Draw Calls und 912 k Dreiecke (man sieht mehr vom
Tal als von oben), 0,005 ms je Update.

**Bezahlen mit dem eigenen Solana-Token** ist besprochen, nicht gebaut:
im reinen Frontend wäre es nur Deko (jeder setzt das Ticket in der
Konsole). Echt ginge es nur mit einem Worker, der die Überweisung auf der
Kette prüft und ein signiertes Ticket ausstellt – und auch dann läuft der
Flug selbst im Browser. Dasselbe gilt für ein **Slalom-Scoreboard**: ohne
Server-Plausibilität (Zeitstempel, Torfolge, Mindestzeit) ist jede Zeit
fälschbar.

## 4a⁗. Slalom-Bestenliste

Server: `worker/slalom.js`, Spiel: `menu/bestenliste.js`. Der Worker
springt nur für `/` und `/api/*` an (`run_worker_first`), alles andere
bleibt Asset. Gleicher Host wie das Spiel – kein CORS, kein DNS. D1
`skiportfolio-slalom` (Schema in `worker/migrations/`; die Einträge aus
der beta-Zeit sind mit umgezogen). Geheimnis `SLALOM_GEHEIM` als Secret
(beim Umzug neu erzeugt; es signiert nur Marken, die höchstens eine
Viertelstunde gelten), lokal in `.dev.vars`.

Ablauf: Startbogen → `POST start` (signierte Startmarke), Ziel → `POST ziel`
(Zielmarke mit beiden Serverzeiten). Nur wenn beides klappt, steht acht
Sekunden „⏎ In die Bestenliste“ unter der Zeitnahme; Enter (oder Tippen)
öffnet ein Fenster mit Name, danach Platz und Liste (nur bei neuer
Bestzeit, siehe unten). Gefragt wird nie.
Reiter **Bestenliste** in der Übersicht (M): Treppchen für die ersten drei,
Zeilen bis Platz 20, beste Zeit je Name der letzten 30 Tage, eigene
Einträge umrandet (`skiportfolio.slalom.eigene`), unten „Zum Slalom-Start“.

Eintragen darf man **jede** Zeit, angeboten wird es aber nur bei einer
**neuen eigenen Bestzeit der letzten 30 Tage** in diesem Browser
(`skiportfolio.slalom.fenster`, `menu/fenster-rekord.js`; der erste Lauf
zählt immer). Ansage 27.09.; eine Fassung „nur unter 5 s“ war
dazwischen kurz live. Bis 25.11. hing es am Rekord für alle Zeit
(`lastRun.bestzeit`): wer nach 30 Tagen aus der Liste fiel und die alte
Zeit nicht mehr schaffte, kam nie wieder hinein. Die Tafel zeigt weiter
den Rekord für alle Zeit.

Gegen Schummeln (bewusst nur „mühsam“, beweisen lässt sich im Browser
nichts): Serveruhr zwischen den Marken muss zur Fahrzeit passen (−0,8 bis
+0,6 s), Zeit ≥ 3,4 s (Autopilot 3,58–3,62), Strafzeit und vier steigende
Zwischenzeiten stimmig, jede Marke einmal, 40 Einträge je Adresse und Tag,
Namen 2–16 Zeichen mit Sperrliste. Wer Anfragen mit passenden Pausen
skriptet, kommt durch. Tests: `tests/slalom-worker.test.js`.

Löschen: `npx wrangler d1 execute skiportfolio-slalom --remote --command
"DELETE FROM fahrten WHERE name = '…'"`. Lokal: `npm run dev:api` (Eintrag
`api` in `.claude/launch.json`, baut vorher einmal), vite reicht `/api` an
8787 durch (`API_PORT` verlegt Worker und Weiterleitung, für einen zweiten
Checkout). Die lokale D1 liegt unter `.wrangler/`; zwei `wrangler dev`
gleichzeitig sperren sich dort gegenseitig (SQLITE_BUSY) – ein zweiter
braucht `--persist-to` in ein eigenes Verzeichnis.

## 4a⁵. Gefrorene Quelle: Funk im Eis

Seit 27.09. zeigt die Felsquelle am oberen Seeufer, was gerade auf
funk.veerka.mp läuft. Die Quelle ist mitten im Fallen erstarrt
(`props/frozen-fall.js`), und im Eis steckt die Sendung: Bild oder Text.
Videos liefen nicht zuverlässig und sind seit 27.09. wieder draußen; eine
Sendung nur mit Video zeigt den Dateinamen. Vorher hing dort nur ein Vorhang aus 13 Zapfen.

**Maße (zweite Runde, 27.09.):** 5,2 × 4,4 m. Der Fuß steht 1,9 m draußen
auf dem Seeeis, und der Fall reicht die Böschung hinauf bis zu ihrer Kante
(2,8 m Gefälle auf 3 m). Gerahmt ist er von zehn Findlingen: je drei an den
Seiten und vier im Sturz oben, alle mit Zapfen und Schneehaube. Die drei
Findlinge der alten Felsquelle sind darin aufgegangen. Mehr als 0,5 rad
Neigung geht nicht, sonst stößt die Böschung durchs Eis (nachgerechnet
über die ganze Breite).

**Versteckt, mit Absicht:** kein Ring im Schnee, nicht auf der Karte
(`VERSTECKT` in `map-menu.js`), nicht im Pistenpass. Aus der Kamerahöhe
sieht man nur einen bereiften Felsen mit Eis und einem Hauch Farbe.
**Sichtbarkeit nach Entfernung** (Ansage 27.09.): Auf der vorderen Hälfte
des Sees, bis 19 m vom Fuß, ist das Bild ganz klar. Bis 30 m taut der Reif
wieder zu (smoothstep). Die Seemitte liegt 18 m vom Fuß entfernt. Seitlich
zählt jeder Meter 1,6-fach: Stechuhr und Abkürzung liegen 21 und 26 m weg,
aber genau seitlich. Dort war das Bild schon klar, gewünscht war es erst
„ein Stück weiter links“. Gewichtet sind es jetzt 34 und 41,5 m, das Eis ist
dort zu. Es taut etwa 5 m hinter der Stechuhr Richtung See auf. Enter
zoomt heran und taut immer ganz auf. Enter öffnet funk.veerka.mp, und
Eiskristalle steigen auf.

**Das Bild steckt im Eis:** Parallaxe (0,035 in UV) setzt es hinter die
Oberfläche, der Reif verwischt es über die Mip-Stufen, und zum Fensterrand
hin verliert es sich. Aufgetaut liegt **nichts** darüber: Rinnen, Risse,
Blasen, Restreif und der wandernde Glanzstreif sind über dem Bild auf
Wunsch weg (27.09.). Sie blieben nur im Eis drumherum; den Glanzstreif gibt
es gar nicht mehr.
Die Einladung („Gefrorene Quelle · Gerade auf Sendung“ bzw. „Funkstille“)
schwebt 3,2 m vor dem Fuß auf dem Eis (`labelAt` in der Station, `ui.js`).
Am Fuß verdeckte sie das untere Drittel des Bildes. Die rote Lampe des Funkturms (wie auf der
Funk-Seite) atmet rechts im Eis, solange gesendet wird, und leuchtet
auch durch den Reif. Der Schein auf dem Schnee hat die Mittelfarbe des Bildes.
Die Fläche lehnt 0,5 rad zurück: bei 36° Kamerahöhe bleiben 86 % der
Bildhöhe statt 59 %.

**Sendeturm (27.09.):** Links hinter der Quelle steht ein kleiner rot-weißer
Gittermast mit Hütte, Schüssel und Warnlicht (`props/radio-tower.js`,
`TOWER_OFFSET` in `landscape-details.js`: 4,9 m links, 1,4 m hangauf). Mit
3,4 m ist er kleiner als der Eisfall (4,4 m), damit er ihm nicht die Schau
stiehlt, und er steht vor den Tannen statt dazwischen. Beim ersten Versuch
(5,6 / 3,2 m) steckte er im Wald und war vom See aus kaum zu finden. Das
Licht blitzt alle 1,6 s, auf Sendung alle 0,8 s. Nur auf Sendung wandern
rote Funkbögen von der Spitze weg, in der Bildebene. Sie sind rot, nicht
additiv, weil Licht vor Schnee nur weiß wird. **Einseitig**, nie
`DoubleSide` bei transparenten Materialien: three.js zeichnet sie dann
zweimal und baut dafür jeden Frame den Shaderschlüssel neu. Die sechs Bögen
taten das 12-mal je Frame; das gab alle 1–2 s einen Ruckler.

**Daten:** `worker/funk.js` reicht `/api/funk/state` (nur `message`,
20 s Cache) und `/api/funk/file?key=` (mit Range) durch.
Der Funk-Dienst schickt keinen CORS-Kopf, und WebGL nimmt fremde
Bilder nicht als Textur. Am Dienst selbst ist nichts geändert.
Durchgelassen werden nur Schlüssel in der Form des Dienstes und nur
JPEG/PNG/WebP/GIF/AVIF. Kein SVG, denn das könnte unter dem Namen des
Spiels Skript ausführen. Kein Ton, denn das Tal bleibt still. Tests:
`tests/funk-worker.test.js`.
Gefragt wird erst, wenn der Fahrer näher als 55 m kommt, danach höchstens
einmal pro Minute. Bilder werden im Browser auf 1280 px verkleinert (das
erste Testbild hatte 2,6 MB). Mehrere Anhänge wechseln alle 8 s. Kurzer Text (≤ 140 Zeichen) läuft als Zeile
unter dem Bild, langer bekommt eine eigene Folie vor dunklem Tiefenwasser.
Zum Prüfen: `__ski.props.funk.zeigen({ id, text, createdAt,
expiresAt, attachments: [] })` legt eine erfundene Sendung ins Eis.

## 4a⁶. Badesteg und Kabelsee: in den Sommer

Seit 01.10. (`9656ed1`) steht am Nordufer des
Eissees ein **Badesteg**. Vorn auf dem Steg Enter: der Fahrer stellt sich an
die Spitze, die Kamera fährt heran, **3 – 2 – 1**, das Eis reißt vom Steg
aus, und bei null **verwandelt sich die Welt** in den Kabelsee – Wasserski
am Kabel rund um eine Insel. Man steht auf dessen Startsteg, der Bügel kommt
gleich, und es geht los. Nach drei Runden: noch eine Session (Enter), in die
Bestenliste (B, nur bei neuem Rekord) oder **zurück in den Winter (Esc)**.
Esc geht jederzeit, am Handy die Schneeflocke oben rechts (dort, wo im Tal
der Kartenknopf sitzt). Wunsch von Julian, 01.10.: ein Countdown, keiner
am See; die Verwandlung als Überraschung am Ende.

**Der Kabelsee ist eingezogen.** Er war ein eigenes Repo (`Kabelsee`,
`kabelsee.veerka.mp`). Das Repo ist seit 01.10. auf GitHub archiviert,
der Worker `kabelsee` samt Adresse gelöscht – die kannte niemand, eine
Umleitung brauchte es nicht (Ansage). Seine Geschichte hängt über einen Subtree-Commit
hier an (`git log -- src/kabelsee` zeigt nur die Zeit danach, die alten
Commits stehen unter `kabelsee-import/` im Baum von `4c7babe`). Eine
Codebasis, kein Nebeneinander (Ansage):

- `src/kabelsee/` – der See wie vorher, nur ohne eigenen Renderer.
  `see.js` baut ihn als Baustein (`createKabelsee`), `main.js` ist der
  Einstieg der eigenen Seite **veerka.mp/kabelsee/** (vite baut beide
  Seiten, `kabelsee/index.html`). `README.md` darin beschreibt das Spiel.
- Gemeinsam: `core/` (rng, noise, point-scale waren gleich, `assemble()`
  streicht Normalen/UVs nur, wenn Teile sonst nicht zusammenpassen) und
  `src/basis.css` (Glas, Frost, Tasten).
- Getrennt mit Absicht: Eingabe und Touch (`kabelsee/core/`). Am See
  gibt es Wippen statt Daumenstick, und die Tasten bedeuten anderes.
- Die Anzeige des Sees hängt unter `.kabelsee-hud`. Das allein reicht
  nicht: Regeln des Tals greifen weiter, wo die des Sees nichts sagen. Die
  Trickmeldung hieß in beiden `.trick-hud`, bekam aus dem Tal `bottom:
  96px` zu ihrem `top: 22%`, war 596 px hoch, und ihr Frosthauch lag bei
  jeder Meldung weichgezeichnet über der Bildmitte. Jetzt `.see-trick`.
  Andere Namen kollidieren nicht (geprüft gegen style.css, basis.css,
  dialogs.css).

**Die Regeln des Sees** (aus seinem alten CLAUDE.md) gelten weiter: feste
Kamera (Azimut 45°, 36°), `kabelsee/world/heightfield.js` ist dort die
einzige Höhenquelle; was man befährt, steht in `features.js`, was man sieht,
in `props/obstacles.js`, aus denselben Profilen; das Fahrmodell bleibt ohne
three.js und DOM; die Bahn hält 16 m zum Ufer und 24 m zur Insel (Test);
Ringe und Slalomfahnen hängen am gemessenen Fahrmodell – wer Seiltempo,
Schwerkraft oder Absprung ändert, misst beides nach.

**Ablauf** (`src/sommer/sommer.js`, Zustände winter → countdown → hin →
sommer → zurueck → winter):

- Der **Badesteg** steckt im Höhenfeld (`BADESTEG` in `heightfield.js`):
  6,8 m lang, 2,2 m breit (`breite`), 45 cm über dem Eis – so hoch steht
  die Böschung 1,2 m hinter der Uferlinie, dort setzt er an. Der ebene
  Streifen (`halb` 0,8) und sein Saum (0,3 m) liegen ganz unter den Bohlen:
  man sieht Holz über Eis. **Eine Stufe ist keine Schanze**: das Fahrmodell
  nimmt die Steigrate des Bodens über jede Kante mit, und 45 cm auf 30 cm
  warfen Fahrer vom Eis aus 3,5 bis 5 m hoch. `kantenSprung(x, z)` in
  `heightfield.js` deckelt den Absprung am Steg auf 4 m/s, `skier.js`
  fragt es beim Abheben; gemessen 0,5–0,8 m Hüpfer von jeder Seite, auch
  mit 16 m/s. Überall sonst gibt es keine Grenze. Eine 2 m breite
  Schneeverwehung ringsum fing den Sprung auch ab, nahm dem Steg aber die
  Kante (Ansage 01.10.). Holz, Pfähle, Leiter und Rettungsring mit Wasserski-Hantel
  liegen nur darauf (`props/badesteg.js`). Er zeigt nach Süden, zehn Grad
  nach Westen: im Bild nach links unten wie der Startsteg am Kabelsee.
  Genau radial zur Seemitte lag er im Bild waagerecht. `surfaces.js` hält
  Spur und Staub vom Holz fern (Test in `surfaces.test.js`).
- **Station** `kabelsee` vorn auf dem Steg, Radius 2,6 m, ohne Ring im
  Schnee. Keine Auswahl: der Countdown ist die Vorführung.
- **Ticket**: wie der Rundflug braucht der Steg ein Ticket von der
  Skikasse (vierte Wahl dort, Taste `4`, `seeTicket` in
  `stations/ticket.js`, `localStorage` `skiportfolio.kabelsee`). Es wird
  beim Start des Countdowns entwertet und gilt für einen Besuch, gleich wie
  viele Sessions; Esc im Countdown gibt es zurück. Ohne Ticket schüttelt
  sich die Einladung (`onUse` gibt `false`, `ui.nope()` ohne Index), und
  sie sagt „Ticket an der Skikasse lösen“ (Wunsch 01.10.).
- **Countdown**: Fahrer gleitet in 0,7 s an die Spitze, Kamera auf **26 m**
  heran – so weit steht die Kamera des Kabelsees am Startsteg, mit
  gleichem Winkel und gleicher Brennweite; im Moment der Verwandlung sind
  beide Fahrer gleich groß am selben Fleck. Zahl als Frosttext. Risse im
  Eis (`risse()` in `props/lake.js`) wachsen mit jedem Schlag bis 9,5 m,
  zum Ende leuchtet türkis Wasser durch. Esc bricht ab.
- **Nachladen**: in 30 m Umkreis wird das Modul geholt (33 kB See, 2 kB
  Verwandlung), nach Enter gebaut – in Scheiben (`core/zeitscheiben.js`),
  am Stück wären es 450 ms (370 davon das Gelände mit 145 000 Ecken), also
  ein Ruck mitten im Countdown. Freigegeben wird mit `scheduler.yield`/
  MessageChannel, nicht mit rAF: im verdeckten Fenster (1 Bild/s) zog sich
  der Bau sonst über eine Minute. Dann `compileAsync`. Gemessen: 0,6 s bis
  fertig, im Entwicklungsmodus. Der See bleibt danach gebaut.
- **Ein Renderer**: der See zeichnet im Kontext des Tals, kein iframe, kein
  zweiter WebGL-Kontext. Schatten PCF wie im Tal (PCFSoft meldet r185
  ohnehin als veraltet).
- **Verwandlung** (`src/sommer/verwandlung.js`), 1,6 s, **Abtauchen**:
  die Kamera stürzt aufs Eis zu (bis 3,2× vergrößert), heller Blitz mit
  Ring, und der Sommer taucht aus der Nähe auf. Beide Welten zeichnen in
  je eine Fläche (HalfFloat, 4× MSAA, linear), ein Bild mischt und macht am
  Ende ACES und sRGB – so sehen beide aus wie sonst. Zurück läuft dieselbe
  Verwandlung rückwärts, Mitte ist dann der Fahrer im Sommerbild. Die
  Anzeige des Sees blendet erst ab 60 % ein. Zur Wahl stand auch eine
  **Tauwelle** (Ring vom Fahrer aus, außen Winter, innen Sommer); Julian
  nahm das Abtauchen (01.10.). Die Tauwelle steckt noch in `39a4402`.
- **Bügel**: 2,8 s nach Beginn der Verwandlung, ohne zweiten Countdown
  („Gleich kommt der Bügel“). Mit 1,6 s kam er noch in der Verwandlung,
  und man wurde vom Steg gerissen, bevor man den See sah. Wer den Start
  verpatzt, bekommt einen neuen Bügel mit der gewohnten Anzeige des Sees.
- Solange Sommer ist, **steht das Tal still** (kein Schritt, kein Bild),
  seine Anzeigen sind weg (`:root.sommer` in `sommer.css`, eine Regel
  statt einer Liste), seine Tasten gehören dem See (`sommer.taste()`).
  Danach steht der Fahrer wieder vorn auf dem Steg und rollt aufs Eis.

**Bestenliste**: `worker/kabelsee.js`, Tabelle `kabelsee` in derselben D1
(`0002_kabelsee.sql`). Marken wie beim Slalom (geteilt in `worker/marken.js`,
mit `k: 'kabelsee'`, damit keine Slalom-Marke gilt). Startmarke beim Start
am Steg, Zielmarke nach Runde drei; dazwischen mindestens **80 s** (drei
Runden = 3 × 438 m bei 15 m/s = 88 s), höchstens 20 min, höchstens
1 000 000 Punkte und **8 000 je Sekunde** (der Aufschlag am Ende macht
höchstens das 2,5-Fache der Fahrt). Angebot nur
bei neuem eigenen Rekord der letzten 30 Tage in diesem Browser
(`skiportfolio.kabelsee.fenster`, wie am Slalom; `kabelsee.rekord.3` ist
nur noch der Rekord für alle Zeit in der Auswertung). Der Name ist derselbe wie am Slalom.
Reiter **Bestenliste** der Übersicht: Slalom, darunter Kabelsee mit „Zum
Badesteg“; die eigene Seite /kabelsee/ hat sie im Menü (B).

**Wertung am See** (dritte Runde, Ansage 01.10.): Unterwegs zählen nur
Tricks (Kombo) und 300 je Runde. Die Kombo hebt den Faktor je Figur um
**0,5** (×1,5, ×2 … bis ×5 ab neun Figuren); mit ganzen Schritten kamen
90 % der Punkte aus der Kombo. Bojen, Ringe und Tore zählen erst **am
Ende**, als Aufschlag in Prozent auf die gefahrenen Punkte – wer gut fährt
*und* einsammelt, bekommt am meisten (`sammelBonus()` in `session.js`):

| | anteilig | alle |
|---|---|---|
| Bojen (15, seit 01.10. statt 17 – der Osten war zu voll) | bis 25 % | +50 % |
| Ringe (4) | 5 → 10 → 20 % | +50 % |
| Tore (6, beste Runde) | bis 25 % | +50 % (einmal je Session; dann versinken die Fahnen) |

Alles zusammen ist das 2,5-Fache der Fahrt. Die Auswertung zählt vor
(`Hud.abrechnen`, getaktet über `update(dt)`): erst steht „Gefahren“, dann
kommt je 0,9 s eine Zeile „Ringe 2 von 4 · +10 % · +3 840“, und die große
Zahl läuft mit; ein neuer Rekord erscheint erst am Schluss. Vorher
(zweite Runde) gab es feste Punkte, Ringe 1000 bis 8000 und je Sorte
+10 000 für alle; davor liefen Ringe durch die Kombo (bis 40 000).

Alle drei in einer Session: Abzeichen **Abgeräumt** 🌊 im Pistenpass
(`session.abgeraeumt()` → `onAbzeichen`; im Tal `pass.erreiche`, die
Meldung rückt im Sommer in die Mitte). Der Rekord im Browser heißt seit der
neuen Wertung `kabelsee.rekord.3` (vorher `kabelsee.rekord`, davor `kabelsee.best`) – alte Rekorde
sind nicht vergleichbar, und das Angebot der Bestenliste hängt daran.
**Abwechslung**: derselbe Trick gibt in einer Session beim ersten Mal
alles, danach je 30 % weniger (70, 49, 34 …, nie unter 20 %;
`wiederholung()` in `tricks.js`). „Derselbe“ heißt gleicher Name ohne
Slide-Länge und ohne „Big Air“; Grab und Switch machen einen anderen Trick.
Die Meldung sagt „3. Mal“, die Auswertung zählt verschiedene Tricks.
**Grab** zählt nur, wenn man vor dem Aufsetzen loslässt (`grabZuSpaet`,
Meldung „Grab zu spät losgelassen“); der Rest des Tricks zählt weiter.
Tests in `kabelsee-spiel.test.js`. Mit dem Livegang (`d9bae55`) ist
Julians einziger Eintrag aus der alten Wertung (63 410) aus der D1
gelöscht, mit der dritten Runde (`68aceb9`) auf Julians Ansage alle drei
aus der zweiten (Julian 84 760, jojo 9 970 und 5 950), mit der Kombo in
halben Schritten (`7661c92`) Julians 97 370; die Liste beginnt wieder
leer.

**Hinweise am See** (`Session.updateHint`): höchstens einer. Erste Runde
der Reihe nach (lenken, springen, Luft), danach nach einem Sturz einmal
`R` für eine neue Session (am Handy der Knopf ↻ unter dem Menü- bzw.
Schneeflockenknopf oben rechts, nur während der Fahrt), und wer
Lenken, Springen, Salto oder Grab 30 s nicht benutzt hat, sieht dessen
Hinweis 5 s lang, höchstens alle 10 s einer. Die Eingabe kommt je Bild über
`session.merke(inp)`.

Zum Prüfen: `__ski.sommer.starten()` vor dem Steg (vorher ein Ticket:
an der Skikasse `4`), oder `__ski.goto('kabelsee', 0, 0)`, dann
`__ski.step(…)`; der See liegt danach
unter `__ski.sommer.see` (`rider`, `session`, `step` gibt es dort als
`advance`). Für Bilder im verdeckten Fenster `requestAnimationFrame` leer
setzen, sonst läuft die Schleife zwischen den Aufnahmen weiter.

## 4a⁷. Tiere: Schneehase, Schneehühner, Fuchs, Eichhörnchen, Dohle, Steinbock

(02.10., seit `b2c6d69` in `main`, zusammengeführt mit `--no-ff`:
`git revert -m 1 b2c6d69` nimmt sie wieder ab.) Auf Wunsch „ein paar süße
Tiere, sehr selten und sehr schüchtern“. Alles in `src/world/tiere/`:

- `modelle.js` – die drei Figuren, Low-Poly aus Ikosaedern wie Fels und
  Wald, flach schattiert, Farbe in den Ecken. Anders als ein Baum ist ein
  Tier ein **kleines Skelett aus Gruppen** (Rumpf, Kopf, Ohren, Läufe,
  Schwanz, Flügel), jede am Gelenk, darin ein mit `assemble()`
  verschmolzenes Teil. Hase 9, Fuchs 10, Schneehuhn 5 Zeichenaufrufe.
- `hase.js`, `schneehuehner.js`, `fuchs.js` – Verhalten und Haltung.
  Jede Pose sind Zielwinkel, denen die Gelenke gedämpft folgen.
- `wildnis.js` – die Regie: wann, wo, nie zwei auf einmal.
- `werkzeug.js` – Sichtprüfung gegen die Kamera, `Waldkarte` (Baum-
  standorte aus `populate`, jetzt als `props.trees` zurückgegeben),
  Ausrichten am Hang, Abdrücke, Schneestaub.

**Selten**: Die Uhren laufen nur beim freien Fahren im Winter (kein
Rundflug, keine Auswahl, keine Übersicht, kein Sommer) und erst wieder,
wenn das vorige Tier fort ist. Hase zuerst nach 90–180 s, danach
210–420 s Pause; Schneehühner nur, wenn man höchstens 90 m vom Gipfel ist,
60–120 / 300–480 s; Fuchs 360–600 / 600–900 s. Zehn Minuten Simulation
an wechselnden Orten: zwei Hasen, ein Schwarm, kein Fuchs. Am Lift kommt
kein Hase (man käme nicht hin), die Hühner dürfen. Seit 05.10. sind alle
Zeiten in `TAKT` um ein Fünftel kürzer („ein Ticken häufiger, aber nicht
viel“).

**Spuren nur, wo Tiere waren** (05.10.): Die drei fest gestempelten
Wildspuren an der Nordabfahrt (`stampTrack`) sind weg. Jeder Abdruck eines
Tiers wird gemerkt (`werkzeug.js`, höchstens 600), und wer darüber fährt –
Ski am Boden ab 0,5 m/s, nicht im Sprung, oder die Pistenraupe – streicht
ihn glatt (`spurenVerwischen`). Dazu kann `glaetten()` jetzt auch die
Einfärbung (Blau) nehmen: Abdrücke färben wie Schrift, und ohne das blieb
nach der Raupe ein Schatten der Spur liegen.

**Gefunden, nicht vorgeführt** (03.10., auf Ansage). Ein Tier entsteht
24–55 m vom Fahrer entfernt am Waldrand, **außerhalb des Bildes und nie im
Kegel vor ihm** (50° zu jeder Seite bis 55 m, auch im Stand). Dort wartet es
zwei, drei Minuten; wer vorbeikommt, entdeckt es durch Zufall. Die erste
Fassung setzte es 11–20 m vor den Fahrer ins Bild und ließ es aus dem Wald
herankommen – das war ein Auftritt und kein Fund. Verschwunden wird
weiterhin nur, wenn es 0,6 s lang nicht im Bild war. Geprüft an zehn Orten
mit 288 Auftritten: keiner im Bild, keiner vorn, keiner näher als 20 m.

**Schüchtern**, abhängig vom Tempo und davon, ob man auf das Tier zuhält:
Fluchtabstand Hase 4,5 m + 0,8 m je m/s (im Stand 4,5, bei 6,5 m/s ≈ 10,
im Grundtempo ≈ 15), davor 5,5 m Männchen machen. Anschleichen geht also,
aber nur langsam. Fuchs 6 m + 0,85 je m/s, die Hühner 4 m + 0,7.

- **Schneehase**: Winterfell, schwarze Ohrspitzen, Rücken eine Spur wärmer
  als der Schnee (reines Weiß verschwand bis auf Augen und Ohren). Sitzt,
  mümmelt, schaut sich um, macht Männchen, putzt sich, hoppelt ein Stück;
  nach 100–180 s ungestört geht er von selbst. Alle 15–30 s
  zieht er 2,5–5 m weiter, sichert unterwegs, höchstens 7 m von seinem
  Platz (gemessen: 6 Umzüge in 200 s, nie mehr als 5,4 m weg). Flieht zurück dorthin, woher er
  kam – nur nach dem Schwerpunkt der Bäume rannte er quer über die offene
  Piste zur Talstation. Bis 2,6 m je Sprung (gut 10 m/s), Ohren flach.
  **Haken** unter 5,5 m: quer zur Fahrtlinie *und ein Stück zurück*; nur
  quer holte ihn ein Autopilot auf 0,5 m ein.
- **Schneehühner**: 3–5 oberhalb 15 m Höhe ohne Baum im Umkreis von 7 m,
  irgendwo bis 45 m um den Gipfel; sie warten drei Minuten. Die Gruppe
  zieht alle 10–25 s ein, zwei Meter weiter (höchstens 6 m vom ersten
  Platz, unbegrenzt waren es 8,7 m in 2 min), die Vögel trippeln hinterher,
  und alle 20–45 s flattert einer kurz auf. Ob sie am Gipfel auftauchen,
  geprüft (03.10.): von Talstation, Lift, Liftende, Gipfel und Abfahrt aus
  jedes Mal, 2–42 m vom Gipfelkreuz; vom Plateau aus nie (zu weit).
  Picken, trippeln. Fliegt einer, fliegen alle kurz nacheinander, mit dem
  Hang abwärts, schnelles Schlagen (≈ 9/s) und lange Gleitstrecken.
- **Fuchs**: jagt 2–3 Minuten und zieht dabei von Stelle zu Stelle (je
  5–10 m, gemessen 13 Sprünge in 128 s); lauscht mit schiefem Kopf, duckt sich, **Mäuselsprung** kopfüber in den
  Schnee, 1,5 s mit wedelnder Lunte, schüttelt sich, trabt zur nächsten Maus. Solange
  der Kopf im Schnee steckt, merkt er erst auf 3,5 m etwas.

**Spuren** bleiben liegen, auch wenn man das Tier verpasst hat: Hasen-Y
(Hinterläufe vor den Vorderpfoten), die Perlenkette des Fuchses, das Loch
nach dem Mäuselsprung, und die Flügelabdrücke der auffliegenden Hühner.
Alle **deutlich größer als echt**: die Spurkarte hat 9 cm je Texel, eine
echte Hasenpfote war darin unsichtbar. Gestempelt wird über
`trail.stampDecal`, nur auf Schnee (`isSnowSurface`), beim ruhigen
Hoppeln nur, wenn wieder 1,1 m Platz ist.

Gemessen mit Hase im Bild: 376 Draw Calls, 883 k Dreiecke.

### Zweite Runde (04.10., seit 05.10. auf `main`)

Auf Wunsch dazu: Eichhörnchen am Hüttendach (so selten wie der Hase),
Steinbock (so selten wie der Fuchs), Dohle (immer nur eine, nie mit dem
Eichhörnchen – die Regel „nie zwei Tiere“ deckt das), Hasenfamilie.
Diese drei haben **feste Orte**, und ihre Uhren laufen nur, wenn man
höchstens 70 m davon ist – sonst fände sich dort nie ein Platz außer Sicht.
Der Ort selbst muss außer Bild und außerhalb des Kegels vor dem Fahrer
liegen (mit Rand 1,2 statt 1,15, weil Dach und Fels höher aufragen).

- **Eichhörnchen** (`eichhoernchen.js`): auf dem First der Après-Ski-Hütte,
  gerechnet in Hüttenkoordinaten (`apres-ski.js` gibt `userData.dach` mit
  Firsthöhe, Länge und Dachhöhe je x). Knabbert aufrecht an einem Zapfen,
  schaut, zuckt mit dem Schwanz, flitzt den First entlang. Ab
  4,5 m + 0,6 je m/s flieht es: den First entlang zum hinteren Giebel
  (das Haus steht dann zwischen ihm und der Kamera), Sprung auf den Hang
  hinter der Hütte – gesucht wird von 1,5 bis 4 m die höchste Stelle unter
  dem First, sonst sprang es 4,4 m tief in die Kehle hinter der Rückwand –,
  Spurt zum nächsten Baum (`Waldkarte.naechsterBaum`), den Stamm hinauf;
  über 1,1 m × Baumgröße ist es in den Zweigen und weg. Gemessen: 3,4 s
  vom Aufschrecken bis verschwunden. Fast doppelt so groß wie echt (1,9×).
  Der Schwanz hat zwei Gelenke; positiv kippt die Spitze nach vorn. Beim
  Aufrichten kippt der Rumpf um 1,05 nach hinten, die Wurzel dreht das
  zurück – vorher hing der Schwanz dabei nach unten.
- **Dohle** (`dohle.js`): sitzt auf dem First (drei Plätze, längs
  beweglich) oder auf dem Gipfelkreuz (Enden des Querbalkens, Stammkopf).
  Aufgescheucht (5 m + 0,55 je m/s) kreist sie 20–40 s über dem Platz,
  Radius 7–11 m, 7–10 m hoch, mit Schräglage, meist segelnd. Danach landet
  sie auf einem Platz mindestens 20 m vom Fahrer (zu 70 % die Hütte) oder
  zieht davon; außer Sicht setzt sie sich dann zur Hälfte noch einmal auf
  die Hütte. Den Himmel zeigt die Kamera nicht – man sieht sie über dem
  Schnee. Gemessen: Kreis um (20, −70), gelandet nach 26 s auf dem First.
- **Steinbock** (`steinbock.js`): auf einer Felskuppe an Grat oder Klamm
  (`createRocks` setzt jetzt `top`; nur Felsen ab Größe 1,5, die 0,45 m
  aus dem Schnee ragen – 15 Stück). Steht **quer zur Kamera**, damit die
  Hörner als Bogen lesen. Kaut, schaut, kratzt sich mit dem Horn, tritt
  um. Am wenigsten schreckhaft (7 m + 0,5 je m/s, davor äugt er). Flucht:
  Satz über den Felsrand und in Sätzen bergauf; die Richtung wird laufend
  nachgelenkt (weg vom Fahrer, hangauf) – nur zu Beginn gerechnet lief er
  über den Grat und drüben 22 m tief bis vor die Kulisse. Hörner als
  Kreisbogen ab 1,25 rad, Radius 0,42 – mit 1,05 und 0,36 lag das Horn als
  flacher Haken auf dem Kopf.
- **Hasenfamilie** (`Hasenfamilie` in `hase.js`): jeder vierte Hase bringt
  zwei Junge (0,6×) mit. Sie folgen der Mutter, fliehen mit ihr, jedes mit
  eigenen Haken; ihre Spur ist der kleine Abdruck. Für die Wildnis ein Tier.

Zwanzig Minuten Simulation an wechselnden Orten, dreimal: je sechs bis
sieben Auftritte (Hühner, Dohle, Hase, Eichhörnchen, Fuchs; einmal eine
Familie), kein Steinbock – er braucht die Rückseite. Weil nie zwei Tiere
gleichzeitig kommen, gibt es seither etwas weniger Hasen.

Zum Prüfen: `__ski.tiere.rufen('hase' | 'hasenfamilie' | 'huehner' |
'fuchs' | 'eichhoernchen' | 'dohle' | 'steinbock')` ruft sofort eins
herbei (die Hühner nur in Gipfelnähe, die mit festem Ort von überall,
solange ihr Ort außer Bild ist; von selbst nur in 70 m Nähe), `__ski.tiere.tier` ist das
laufende (`zustand`, `x`, `z`), `__ski.tiere.gesichtet` zählt, was im Bild
war. Nicht im Pistenpass – ein geheimes Abzeichen dafür wäre denkbar
(etwa: dem Hasen auf 6 m nahekommen, ohne dass er flieht), aber erst
nach Rückfrage.

## 4a⁹. Die Pistenraupe der Nachtschicht (04.10., seit 05.10. auf `main`)

`world/pistenraupe.js`, Schuppen in `props/schuppen.js`. Fährt nur nach der
**echten Uhr** des Besuchers zwischen 22 und 6 Uhr, dann in jeder Sitzung
einmal, irgendwann 1–17 min nach dem Ankommen (seit 05.10.; vorher jede
zweite Sitzung nach 60–300 s) – wer nachts nur kurz schaut, sieht sie selten.
**Nach einem Schneebrett** kommt sie auch am Tag, 30 s bis 17 min nach dem
Abgang (`bestellen()`; ist sie gerade unterwegs, fährt sie danach noch
einmal), und räumt die Brocken weg: was im Umkreis von 3,8 m um sie liegt,
verschwindet in einer Staubwolke, die Lawinenbahn darunter wird mitsamt
Färbung glatt (`Schneebrett.raeumen`). Bis sie kommt, bleibt die Lawine
liegen (`halten` → `kommtNoch`) statt nach 45 s zu verschwinden; was
neben ihrer Runde liegt, geht danach wie vorher, wenn niemand hinschaut.
Gemessen: von 29
Brocken räumt sie 27, die zwei abseits gehen danach. Das Tal bleibt hell; die Nachtschicht erkennt man an
Scheinwerfern, einem weichen Lichtkegel (eigener Shader, nach vorn und zu
den Rändern auslaufend – mit fester Deckkraft war er ein harter weißer
Fächer) und der orangen Rundumleuchte, beide nur, solange sie ausgerückt ist.

**Der Schuppen** steht am Ende der Nordabfahrt bei (3, −56), zwischen
Bahnende und Funparkzaun. Neben der Hütte war kein Platz (Terrasse, Park,
Wald; gesucht mit 7 × 8 m Grundfläche). Zur Kamera zeigt die lange Wand mit
Schild „PISTENDIENST“ und zwei Fenstern, das **Rolltor liegt hinten** und
öffnet direkt auf den Auslauf der Nordabfahrt. Östlich vom Tor stand eine
Kuppe (13,7 m bei 10,3 m Platz), aus der Kamera eine Beule zwischen Schuppen
und Terrasse; `schuppenAuslauf` trägt seit 05.10. ab, was über einer
schrägen Ebene vom Platz zum Auslauf liegt (um (10, −65) bis 9 m weit). Mit dem Tor zur Kamera musste
die Raupe ums Haus herum, an den Kickern des Funparks und am Zaun vorbei.
Der Boden darunter ist Gelände: `SCHUPPEN` im Höhenfeld zieht ihn innen und
2,5 m vor dem Tor auf 10,25 m eben (vorher 9,4 bis 11,0) und läuft über
2,5 m aus. Kollision für Wände und Giebel, nicht fürs Tor.

**Die Runde** (zweite Fassung 05.10., 398 m, gut 2:40 min): Tor auf, die
Nordabfahrt hinauf (3,4 m zum Grat versetzt), oberhalb der Klamm bis Meter
36 hinunter (Mitte) und 3,4 m zur anderen Seite wieder hinauf – das Hin und
Her liegt ganz über der Brücke, **über die Brücke fährt sie genau zweimal**,
hin und zurück (Ansage Julian; vorher dreimal hin und her). Oben durch die
Mitte des Startbogens (quer hinüber streifte sie einen Pfosten), unter dem
Gipfelkreuz durch und **nach links bis an den Lift**: 2,6 m neben der Trasse
hinunter, 7 m daneben wieder hinauf, auf der Seite zur freien Abfahrt (auf
der Trasse stehen die Stützen, bei 4,8 m ein Pistenpfahl). Dann die
Nordabfahrt hinunter und vorwärts durchs Tor hinein, Tor zu. Unterhalb der
Brücke liegen Hin- und Rückweg symmetrisch bei ±2,4 m. **Über die Klamm**
schwenkt jede Spur auf die Achse der Brücke ein (sie liegt 4,7 m neben der
Bahnmitte, weil sich die Bahn in Steg und Schanze gabelt), und dort trägt
das Deck (`stegDeck`), nicht das Gelände. Geprüft gegen die ganze
Kollisionsliste, nicht `world.nearby()` (das liefert nur die eigene
Rasterzelle): überall mindestens 1,86 m Luft. Die Bande der Rodelbahn
läuft seit dem 05.10. vom rechten Pfosten des Startbogens gerade zur Ecke am
Fels (`anschluss` in `createSledFence`); vorher stand ihr erster Pfosten
mitten auf dem Gipfelplatz, und die Raupe fuhr hindurch – jetzt 5 m Luft. Ein automatisches Ausweichen
wurde versucht und verworfen: zwischen den Felsgruppen der Klamm schob es
die Spur bis 13 m weit.

**Hinter ihr ist der Schnee glatt**, als wäre nie jemand gefahren (Ansage
Julian; vorher Cord). `SnowTrail.glaetten()` multipliziert Rille und Wall
in der Spurkarte weg – mit Max-Blending wird nie etwas weniger – und lässt
Blau (Schrift) stehen. 6,4 m breit wie die Fräse einer echten, zu den
Seiten weich auslaufend; mit 5,6 m blieb zwischen Spuren im Abstand von
5,2 m ein Streifen zu zwei Dritteln stehen. Gemessen an 41 Probepunkten auf
Nordabfahrt und Liftseite: danach überall unter 8 %.

Große Knicke (über 0,6 rad) wendet sie im Stand, kleine im Fahren; am
Schuppen fährt sie mit 45 % Tempo. Steht jemand bis 7 m vor ihr, wartet
sie; näher als 2,3 m kommt keiner (hinausgeschoben wie an einem Baum).
Zum Prüfen: `?raupe` oder `__ski.raupe.losfahren()`,
auch am Tag; `__ski.raupe.zustand` ist parkt / tor_auf / faehrt / tor_zu.

## 4a¹⁰. Murmeltiere am Kabelsee (04.10., seit 05.10. auf `main`)

`src/kabelsee/world/murmeltiere.js`, also in beiden Fällen dabei, allein
unter `/kabelsee/` und vom Badesteg aus. Im Tal gibt es keine: sie schlafen
von Oktober bis April, und das Tal ist Winter. Drei Baue (flache Erdhügel
mit Loch zum Wasser) am **Nordwestufer** (`MURMEL` in `kabelsee/config.js`,
Winkel −2,35, 9 m landeinwärts). Dort kommt die Kabelbahn dem Ufer am
nächsten, 36 m bis zur Seilmitte (gemessen alle 0,1 rad rundum). Am
Südwestufer wären es 48 m gewesen, da hätte sie kaum einer verscheucht;
mit 5 m Inland saßen sie noch im Ufersand. Der Wald lässt 9 m um die
Kolonie frei.

Drei Tiere (1,6× echt), eines davon die Wache, die meist aufrecht sitzt; die
anderen grasen, schauen, laufen ein paar Meter. Kommt der Fahrer auf 40 m
heran, pfeift die Wache (aufrecht, der Kopf ruckt alle 0,45 s), die anderen
rennen nach dem ersten Pfiff, ab 30 m alle sofort, mit 4,2 m/s zum eigenen
Loch, kopfüber hinein. Erst wenn er 52 m weg ist und 6–18 s Ruhe war, tauchen
sie wieder auf, die Wache zuerst: Nase, Kopf, Blick in die Runde, heraus.
Gemessen mit einem simulierten Vorbeifahren bei 15 m/s: bei 25 m alle im Bau,
die Wache nach 15 s wieder draußen, alle nach 24 s – also zwischen zwei
Runden. Der See bleibt still; der Pfiff ist nur zu sehen. Zum Prüfen:
`__kabel.murmeltiere.tiere`.

## 4a¹¹. Grenzen des Tals: Südzaun, Fangnetz, Ketten (08.10., Zweig `grenze`)

Ansage: die Welt klarer abgrenzen, ohne dass es nach Absperrung aussieht.
Bis dahin hielt nur der weiche Rückschub neun Meter hinter dem Rand der
Spielfläche (`skier.js`). Der Wald davor sieht geschlossen aus, ist es aber
nicht: Bäume stehen mindestens 3,4 m auseinander, ihre Kreise lassen gut
zwei Meter frei, der Fahrer braucht 1,1. Auch der alte Weidezaun ließ
zwischen zwei Pfosten (2,3 m) 1,5 m frei. Gemessen mit einer Flutfüllung
vom Startplatz (siehe unten): rundum war der ganze Waldgürtel befahrbar,
und an der Nordseite fiel man hinter der Kante bis zu 20 m hinunter. Alle
Linien stehen in `world/grenze.js`, Tests in `tests/grenze.test.js` und
`tests/fangnetz.test.js`.

- **Südzaun** (`SUEDZAUN`): der alte Weidezaun im Osten, verlängert vom
  Absperrzaun am See (dessen mittlerer Pfosten ist sein Anfang) bis auf die
  Höhe des Funparks, dort hinaus in den Gebirgsrand. Er läuft auf der Kontur
  fünf Meter innerhalb des Randes, im dichten Teil des Waldes; aus der Kamera
  blitzen nur Latten zwischen den Kronen. Zu Pisten und Wegen mindestens
  elf Meter, nur der Stichweg zur abgestürzten Drohne endet 7,8 m davor (dort
  stand schon der alte Zaun). An der Taille zwischen Talkessel und
  Sportgelände knickt er nicht mit ein. `createFence(…, { dicht: true })`
  setzt unter die Latten zwei Kreise je Feld (0,55 m alle 0,77 m) und einen
  Pfosten ans Ende: näher als 1,03 m kommt keiner an die Mittellinie, mehr
  als 1,08 m legt er in einem Bild nicht zurück (26 m/s bei 1/24 s). Bäume
  im Zaun nimmt `populate.js` heraus. Weiter nördlich steigt die Flanke des
  Sportbergs, und oberhalb der Hütte ist der Berg zu hoch – dort bewusst
  nichts (Ansage).
- **Fangnetz** (`NETZ`, `attractions/fangnetz.js` rechnet ohne three.js,
  `props/fangnetz.js` ist das Bild): an der Nordabfahrt rechts oben, wo der
  Hang hinter drei Tannen abbricht (sechs Meter auf sechs Meter, Skizze
  Julian). Drei Pfosten, zwei Felder (12,4 und 8,3 m), 1,9 m hoch, knapp
  zwei Meter vor der Kante. Das einzige – sparsam, wie gewünscht.
  - Mechanik wie Lift und Rail (`skier.tow`): gefangen wird **nach**
    `skier.update()` (`pruefen`, im selben Bild wie die Berührung), geführt
    **davor** (`update`). `tow.direkt` setzt die Lage ohne Nachziehen,
    `tow.haltung` lehnt den Fahrer ins Netz und beim Zurückfedern zurück.
  - Feder zum Rand hin härter: `a = −ω²(1 + 0,6 p²) p − 1,0 v`, ω = 4,3.
    8 m/s → 1,30 m tief, zurück mit 5,9; 13 m/s → 1,86 m, zurück mit 9,9
    nach 0,46 s; 24 m/s → 2,76 m. Mindestens 3,5 m/s zurück, höchstens 15.
    Die erste Fassung (ω 5, Dämpfung 1,4) gab bei 13 m/s nur 1,55 m nach
    und sah steif aus.
  - Abwurf mit Hopser (2,4 + 0,14 · Tempo); die Figur schaut noch ins Netz
    und dreht sich in der Luft herum (`spin` hält die alte Blickrichtung und
    läuft in `_updateTrick` von selbst auf null). `_fahrt` wird beim Abwurf
    gesetzt – in der Luft folgt sie dem Ski nicht.
  - Auch im Sprung wird gefangen: die Schulter vor dem Netz wirft bei
    24 m/s gut zwei Meter hoch. Hinter dem Netz hält eine Reihe Kreise
    (0,25 m dahinter) alles, was das Netz nicht fängt – am Pfosten, quer
    hineinrutschend. Wer frei von innen kommt, fährt hindurch (`onHit` sagt
    `true`), sonst kostete der Anprall bis zu 80 % Tempo, bevor das Netz es
    zurückgeben kann.
  - Bild: Rautenmasche als Canvas-Textur (Fläche 16 % deckend, Fäden voll),
    beidseitig mit `forceSinglePass`. Die Beule ist ein Kosinusbuckel bis zu
    den Pfosten, der Saum bleibt fast stehen, das obere Seil geht halb mit
    und sinkt 0,3 m je Meter Beule – aus 36° von oben liest man das
    Eindrücken erst am einknickenden Seil. Ohne Fahrer schwingt das Feld
    frei aus (ω 13, etwa 1,5 s), die Nachbarfelder zucken mit, die Pfosten
    neigen sich zur Beule. Beim Einschlag fällt Schnee vom Seil, die Kamera
    zuckt (`main.js`). Bäume und Felsen bis 2,3 m hinter dem Netz nimmt
    `imNetz()` in `populate.js` heraus. Weiter als 80 m weg ruht das Bild.
  - Zum Prüfen: `__ski.props.fangnetze[0]` (`.fang`, `.felder`, `.lage(x, z)`).
  - Fangen bis 0,3 m an den Pfosten heran, die Beule rutscht dann weich auf
    1,2 m vom Pfosten weg. Vorher fing es erst ab 0,7 m, und wer dazwischen
    traf, prallte an der Reihe dahinter ab (gemessen 10 → 0,3 m/s).
- **Zweites Netz am Slalom** (`NETZ_SLALOM`, zweite Runde 08.10., Skizze
  Julian): der zerbrechliche Zaun zwischen Slalom und Nordabfahrt läuft am
  Kopf der Klamm vorbei, wo der Bach aus dem Rohr kommt; wer ihn durchbrach,
  lag im Bach. Das Netz ersetzt dort den Zaun, vom Felsen am Ende des oberen
  Abschnitts bis zum nächsten Knick auf Höhe von Tor 2 (drei Felder, 21 m;
  das dritte kam mit einer zweiten Skizze). Herausgeschnitten wird der Zaun mit einem
  gedachten Felsen über dem Netz (`netzLuecke` in `populate.js`, gekappt bei
  90 % wie an echten Felsen), er endet also an den Netzpfosten. Von der Seite
  sieht man hier die Beule am besten: sie wölbt sich über die Klamm.
  „Die Kante noch steiler machen“ ist offen – das ginge über die Tiefe am
  Kopf der Klamm (`KLAMM.tiefe`), verschiebt aber Rohr und Bach mit.
- **Ketten aus Bäumen und Felsen** (`grenzeZiehen()` in `world/grenzkette.js`):
  wo kein Zaun hingehört. Entlang einer Leitlinie werden Stämme und Felsen
  bis 2,5 m daneben der Reihe nach verbunden; dazwischen stehen unsichtbare
  Kreise (0,65 m alle 0,8 m), Lücken über 2,6 m bekommen einen Felsen, und
  jeder Felsen der Kette ist nicht mehr zu überspringen. Man stößt also
  immer zwischen zwei Bäumen oder Felsen an, nie im freien Schnee.
  `KETTE_NORDWEST` vom obersten Pfosten der Lawinenverbauung über den
  Gipfelrücken zum Netz (9 Felsen gesetzt, dort ist Baumgrenze),
  `KETTE_NORDOST` vom Netz über die Mündung der Klamm bis hinter den weichen
  Rand (2 Felsen; der Wald ist dicht), `KETTE_SEE` vom Ende des Seezauns
  durchs Ufer hinaus – sonst käme man übers Eis hinter den Zaun.
  Zweite Runde (08.10., Skizzen Julian): `KETTE_HUETTE` vom Hang oberhalb
  der Hütte bis auf den Südzaun, gut 15 m östlich der Terrasse – östlich
  davon lag ein Wald zwischen Hütte, Sportberg und Zaunende offen, in dem
  man sich verlief (3 Felsen). `KETTE_WEST` links vom Lift: vom untersten
  Pfosten der Lawinenverbauung etwa dort, wo der Rand der Spielfläche einen
  Meter entfernt ist – sechs bis acht Meter im Bestand, man darf hinein,
  aber nicht verfranzen –, hinter der Gefrorenen Quelle vorbei (Lichtung
  frei) und hinaus an den Rand (7 Felsen). Vorher war der große Wald hinter
  der Lawinenverbauung bis an die Gipfelflanke offen.
- **Nachgemessen** (Flutfüllung, 0,5-m-Raster, Hindernisse um den Fahrer
  vergrößert, Überspringbares und Zerbrechliches gilt als offen, das Netz
  als Wand): außerhalb des Waldrands erreichbar bleiben nur der Hang
  oberhalb der Hütte (gewollt) und der schmale Uferwald am See, zusammen
  rund 500 m². Dazu eine Gegenprobe mit dem echten Fahrmodell: an jeder Linie
  alle 1,5 m mehrere Anläufe mit Gas, zufälligem Winkel, Tempo 4–18 und
  wechselnder Lenkung, sechs Sekunden lang – keiner endete hinter einer
  Grenze. Beides stand nur in der Konsole (`__reach`, `__probe`); wer es
  wieder braucht: Kreise aus `S.world.colliders` in ein Raster,
  `playAreaDistance > 9` als Wand, vom Plateau aus fluten; für die Probe
  `netz.update`, `skier.update`, `netz.pruefen` wie in `main.js` takten.
- Kennzahlen: 440 Draw Calls im Tal (vorher 300–420); je Netz 3, Felsen
  der Ketten bis zu 15.

## 4a¹². Die 404-Seite: abseits der Piste (22.10.)

`not_found_handling: "404-page"` stand schon in `wrangler.jsonc`, aber es
gab keine `404.html` – wer sich vertippte, sah eine leere Seite. Jetzt
liefert Cloudflare für jede unbekannte Adresse (auch unter `/kabelsee/`)
`404.html` mit Status 404; `/` und `/api/*` laufen weiter über den Worker.

- **Das Bild** (`src/abseits/gelaende.js`, eigene Höhenquelle `hoehe()`):
  oben die gewalzte Piste mit einem alten Wegweiser im Pfeilstil des Tals
  (`createMarkerSign`), der die nicht vorhandene Adresse trägt und durch
  ein heruntergerissenes Feld im gelben Fangnetz zeigt. Daneben am Netz das
  gelbe Sperrschild „404 – Piste gesperrt“, an seiner Ecke hängt der Helm
  (dunkelblau statt weiß – weiß war er weder vor Schnee noch vor Gelb zu
  erkennen). Die Spur führt durch die Lücke über eine Wechte und hört auf;
  vier Meter weiter steckt der Fahrer kopfüber im Tiefschnee, Ski als V.
- **Text** unten, Frost ohne Behälter: „Diese Piste gibt’s nicht“ / „Die
  Absperrung kam leider einen Fahrer zu spät.“ Darunter „← Zurück ins Tal“,
  ebenfalls Frost – als Glaspille sah der Link wie ein Knopf aus (Julian).
  Verworfen: Adresse im Satz, kleine „404“ über der Überschrift,
  „(mehr)“, „Mein Fehler, nicht deiner“.
- **Ablauf** (`src/abseits/fahrer.js`): steckt (strampelt, Schere, Tritt)
  → Klick, Tippen oder Leertaste → raus (Ruck, Schneewolke, Rückwärtssalto)
  → steht (schüttelt sich, schaut sich um) → weg (frische Spur nach unten)
  → fort → kommt (die alte Spur herunter) → fliegt (überschlägt sich an
  der Wechte) → steckt. Ein Klick, während er steht, erschreckt ihn zurück
  ins Loch. Hinweise: „Antippen/Klicken zum Ausgraben“ nach 5 s,
  „Er ist schon mal vorgefahren.“, „… oder auch nicht.“
- **Kamera** wie im Tal (Azimut, Höhe, Bildwinkel fest), nur näher
  (15,5 m); im Hochformat so weit zurück, dass 9,4 m in die Breite passen –
  dann sind Wegweiser und Sperrschild beide im Bild. Beim Fahren geht der
  Blick bis 5 m mit, ohne Schwenk.
- **Schlank**: kein Höhenfeld, keine Stationen des Tals; 7,9 kB gzip
  eigenes Skript, three.js teilt sie sich mit dem Tal. Ohne JavaScript oder
  WebGL steht nur Text mit Link (Regeln inline in `404.html`, die Szene
  setzt `.mit-3d`), bei `prefers-reduced-motion` ein Standbild.
- **Prüfen**: `npm run dev`, dann `/404.html` (der Wegweiser zeigt dort
  `/kontakt-alt`); im Browser `__abseits.step(n)`, `__abseits.anhalten()`
  und `__abseits.fahrer.aktion()`. Echte 404 mit Status nur über
  `npx wrangler dev` nach `npm run build` – vite liefert für unbekannte
  Adressen das Tal.

## 4a¹³. Kinderland neu: Trampolin, Tierslalom, Bremsfeld, Skischule (09.10., seit 17.11. auf `main`)

Ansage: die lange Strecke mit den Lichtern ist zu langweilig, das Kinderland
lädt noch nicht ein; ein Trampolin mit einer Mechanik wie das gelbe
Fangnetz; das Skilehrer-Zertifikat irgendwo verlinken, ohne aufdringlich zu
sein; sonst gern ganz neu, mit vielen Spiel- und Übemöglichkeiten.
Rückfragen: Zertifikat per URL (`LINKS.skilehrer`), an der Skischule *und*
am Skilehrer einer fahrenden Gruppe; Leuchtstrecke ganz weg; dazu
Tierslalom und Bremsfeld (Eingangstor und Mini-Schanze nicht gewählt).
Alles in `world/areas/kinderland.js`, Teppich und Karussell unverändert.

- **Leuchtstrecke entfernt** (`attractions/light-run.js` gelöscht,
  `SHOOT_RUN` weg). Ihr Band `SHOOT_LANE` bleibt als glatte **Westabfahrt**
  von der Kuppe zum Tal, sonst stünde dort wieder gewachsener Buckelboden.
- **Trampolin** (`TRAMPOLIN` in `heightfield.js`, `attractions/trampolin.js`
  ohne three.js, `props/trampolin.js` das Bild, Tests in
  `tests/trampolin.test.js`): ein Bodentrampolin auf halber Höhe der
  Westabfahrt (29,15, −2,32), Tuch 2,5 m Halbmesser, Polster blau/gelb wie
  der Teppich.
  - Gelände: ebener Platz auf 3,03 m (3,7 m Halbmesser, 3,5 m Saum), unter
    dem Tuch eine **Mulde** mit flachem Boden, 1,6 m tief (`muldeTiefe`).
    Befahren wird sie nie – wer den Tuchrand erreicht, gehört im selben Bild
    dem Trampolin. Sie ist da, damit die Delle nicht im Gelände
    verschwindet. Eine Kosinus-Schüssel war 1,5 m vor der Mitte nur 0,5 m
    tief, dort ragte der Grund durchs Tuch. `freiFlug` sagt über dem Tuch
    ja, sonst sänke man im Sprung mit der Mulde ab.
  - Mechanik wie Netz und Lift (`skier.tow`, `direkt`, `lift`, `haltung`):
    aufgefangen nach `skier.update()` (`pruefen`, aus
    `Kinderland.pruefen` in `main.js`), geführt davor. Feder ungedämpft
    (ω 9, g 13), Verlust erst beim Abwurf: ohne Taste kommen 86 % zurück, die
    **Leertaste** auf dem Tuch (oder bis 0,18 s vorher) legt 3 m/s drauf,
    Deckel 11,5 m/s (gut 5 m Scheitel, 1,77 s Flug). Hochgeschaukelt in
    acht Sprüngen. Unter 2,4 m/s steht man und gleitet mit 2,6 m/s in
    Blickrichtung vom Tuch (A/D drehen, Leertaste springt wieder an).
    Hineingefahren gibt es nach (`1,6 + 0,45 · Tempo` m/s), mit 6 m/s ein
    Hopser von knapp einem halben Meter. Die Delle zieht zur Mitte
    (7 m/s² je Meter), W schiebt.
  - Im Flug gelten die Regeln des Parks: `skier.figurFlug` (leichte
    Schwerkraft, A/D/W/S drehen, Landehilfe). Aufs Tuch zurück wertet
    `skier.aufgefangen()` die Figur wie eine Landung; eine gesprungene halbe
    Drehung wird zur Blickrichtung. Wer stürzt, bringt das Tuch nicht mehr
    zum Schwingen. **Abzeichen 540/720 zählen dort nicht**
    (`trampolin.imSpiel` in `pass-regeln.js`): aus dem Stand fliegt man
    hier länger als an jedem Kicker. Das Trampolin zählt fürs Entdecken des
    Kinderlands.
  - Zum Prüfen: `__ski.props.kinderland.trampolin` (`fang`, `spruenge`).
- **Tierslalom**: sechs Stangen mit Tierkopf (Pinguin, Bär, Fuchs, Frosch,
  Hase, Eule – `createTierstange` in `props/kinderland.js`), Gesicht als
  Scheibe zur Kamera, auf Federfuß (`springMount`). Sie stehen 0,6 m neben
  der Mittellinie im Wechsel, 2,8 m auseinander, und **jede wird außen
  umfahren**. Die erste Fassung (1,7 m draußen, Innenseite) zählte auch, wer
  stur geradeaus fuhr. An der letzten Stange meldet es sich wie eine Figur:
  `ALLE 6 TIERE` oder `4 VON 6 TIEREN`. Die Hütchentore sind weg.
- **Bremsfeld**: rote Linie quer im Auslauf (2,5 m unter dem Bandende, 2–4°),
  HALT-Schild am Ostende. Wer mit Tempo vom Hang kommt und vor ihr steht,
  bekommt den Abstand der Skispitzen: `PUNKTLANDUNG` (unter 12 cm),
  `35 CM VOR DER LINIE`, `20 CM DRÜBER`. Am Westende stand das Schild aus
  der Kamera hinter dem Wegweiser an der Kreuzung.
- **Skischule** (`props/skischule.js`, `areas/skischule.js`): Tafel (seit 11.10. weg)
  SKISCHULE · Treffpunkt am Ostende des Bremsfelds, Station `skischule`
  mit Ring. Beim Heranzoomen dreht sich die Tafel um und zeigt SKILEHRER ·
  Julian Veerkamp mit Haken, dann die Auswahl **Skilehrer-Ausweis**
  (booking.snowsports.at). Bewusst **keine Kachel** in der Übersicht.
  - Eine Gruppe aus Skilehrer (blaue Jacke, roter Helm – der Fahrer ist
    orange) und vier Kindern (⅔ groß, Jacken in den Kinderland-Farben)
    fährt ihre Runde: Treffpunkt → Teppich → Bogen über die Kuppe →
    im Pflug durch den Tierslalom → Halt vor der Bremslinie → zurück, etwa
    eine Minute, am Treffpunkt 12–22 s Pause. Ein Weg mit Abschnitten
    (`gehen`, `teppich`, `fahren`), jede Figur hat ihre Stelle darauf, die
    Kinder nie näher als 1,9 m. Gesammelt wird am Treffpunkt, oben vor dem
    Slalom und vor der Linie. Auf den Teppich steigt man mit so viel
    Abstand, dass es oben wieder 1,9 m sind (das Band trägt 5,4 m/s, oben
    geht man 1,2). Steht der Fahrer vor dem Lehrer, wartet die Gruppe; wer
    in eine Figur fährt, wird hinausgeschoben wie an der Pistenraupe.
  - Station `skilehrer` läuft mit dem Lehrer mit (2,6 m): wer neben ihm
    steht, kann ihn ansprechen, die Gruppe hält, er winkt. Am Treffpunkt ist
    sie aus, dort spricht die Tafel – sonst stand der Lehrer näher und die
    Tafel drehte sich nie.
  - Zum Prüfen: `__ski.props.kinderland.gruppe` (`figuren`, `pause`,
    `laenge`).
- **Zaun** in zwei Zügen: um das Trampolin (zwischen dem Weg vom
  Sportgelände, der bei s 7–11 quer durchläuft, und der Westabfahrt) und
  um Kuppe und Ostrand. Der Westzaun direkt am Teppich ist weg.
- Schneemänner: zwei am Ostrand des Hangs, zwei Zuschauer hinter dem
  Trampolin (davor verdeckten sie die Delle, auf der Achse der Westabfahrt
  standen sie im Weg).

### Zweite Runde (10.10., Zweig `kinderland-neu`)

Ansage: Trampolin ein Stück nach links und ein zweites daneben, um von Tuch
zu Tuch zu springen; Salto in der Luft weg, damit man wieder herunterkommt;
höher springen; Stopplinie woanders hin, mit einem kleinen Hang, wo das
Trampolin war; Skischule im Schneepflug; keine starke Kehrtwende am
Treffpunkt; Schneemänner zum Umfahren, deren Kugeln den Berg hinunterrollen
und wachsen (später auch am großen Berg). Dazu die Meldung: am Fuß des
Teppichs stand die weiße Auffahrtsplatte frei in der Luft.
Rückfragen: Linie ans Ende der Westabfahrt; Trampoline 6–8 m nach links,
3 m auseinander.

- **Zwei Trampoline** (`TRAMPOLINE` in `heightfield.js`, `TRAMPOLIN` ist das
  obere): „links“ ist aus der Kamera fast genau die Westabfahrt hinunter.
  Daneben war kein Platz (westlich kreuzen zwei Wege, östlich liegt der
  Teppich), also liegen beide auf der Mittellinie bei s 14 und 22 (oben
  2,50 m, unten 1,34 m hoch), Polster zu Polster 3 m; der Weg zur Kreuzung
  (22, 0) läuft durch die Lücke. Ebener Platz nur noch 2,9 m (Saum 3 m),
  daneben fährt man vorbei. Mulde 2 m tief.
  - Deckel 14 m/s statt 11,5: 7,4 m Scheitel, gut 2 s Flug.
  - Ohne W führt jeder Abwurf vier Fünftel zur Mitte zurück. Die Delle
    allein war für die langen Flüge zu stark: jeder Sprung landete doppelt
    so weit draußen wie der vorige, der sechste neben dem Tuch.
  - **W beim Abwurf**: zeigt man auf das andere Tuch (bis 40° daneben),
    landet man auf dessen Mitte (Flugzeit aus vy und Höhenunterschied,
    höchstens 7,5 m/s quer); sonst 3,2 m/s nach vorn, vom Tuch herunter.
  - **Kein Salto auf dem Trampolin**: `skier.figurFlug = 'trampolin'`
    sperrt W/S in der Luft, A/D drehen weiter.
  - Tests: Hinüberspringen hin und zurück, Herunterkommen mit W, kein
    Salto (`tests/trampolin.test.js`).
- **Bremsfeld** unten an der Westabfahrt, in der Senke bei s 29 (Band der
  Westabfahrt, off −4 bis 2,5, westlich läuft der Weg ins Sportgelände),
  HALT am Ostende. Scharf ab s 24,5 mit mehr als 3 m/s; gemessen wird die
  Skispitze bergab. Oberhalb der Trampoline ist die Abfahrt wieder freier
  Hang.
- **Skischule**: alle im Pflug, auch der Lehrer, und mit 2,6 statt 3 m/s.
  Der Treffpunkt liegt jetzt am Fuß des Übungshangs auf der Ostseite, die
  Runde ein weiter Bogen (Gehstrecken mit `rund` als Catmull-Rom-Kurve):
  Zielbogen → Treffpunkt → unter der Tafel durch → Teppich. Vorher fuhr die
  Gruppe zum Treffpunkt hin, drehte um und lief an sich selbst vorbei
  zurück. Die Tafel steht außen am Bogen; weiter westlich stand sie aus der
  Kamera vor dem Wegweiser an der Kreuzung (27,5, 23), dessen Arme nach
  rechts zeigen.
- **Schneemänner zum Umfahren** (`attractions/schneemann.js`): ab 3,5 m/s
  zerfällt er. Die drei Kugeln rollen (`world/schneekugel.js`, ohne
  three.js: Hangabtrieb 5/7, fester Widerstand 0,9 m/s², liegen bleiben
  unter gut 5°, Endtempo am Übungshang um 3 m/s), nehmen 2,2 cm je Meter
  auf (höchstens das 2,2-fache) und prallen an Hindernissen ab. Knöpfe,
  Augen und Kiesel zeigen, dass sie rollen. Hut, Nase und Arme fliegen wie
  die Bretter der Seebank. Liegt alles still, ist man 14 m weg und sind
  10 s um, schmelzen die Kugeln, und er wächst wieder aus dem Schnee. Die
  Kollision hängt am Schneemann. Am großen Berg wiederverwendbar: die
  Kugel kennt nur eine Höhenfunktion und `world.resolve`.
  Tests: `tests/schneekugel.test.js`.
- **Teppichfuß**: die Auffahrtsplatte nimmt ihre Neigung jetzt vom Boden
  an ihrem Ende. Mit fester Neigung (0,16) sank sie auf 1,75 m um 0,28 m,
  der Hang fiel dort um 0,6 m.

### Dritte Runde (10.10., Zweig `kinderland-neu`)

Ansage mit Screenshot: die Kuhle zwischen Kuppe und Funpark weg; beim
gelben Pfeil (von der Kuppe nach Westen) eine kleine Abfahrt, unten die
Stopplinie; eine Hütte für die Skischule wie der Schuppen der Pistenraupe,
die Skischule fährt nur am Tag von 6 bis 16 Uhr; die Auffahrtsplatte am
Teppich stand immer noch in der Luft – weglassen.

- **Kuhle gefüllt** (`KUHLE` in `heightfield.js`, ein `bump` von 1,3 m vor
  den Bändern): die Senke um (36, −18) lag 1 m unter ihrem Rand und 2,7 m
  unter dem Kopf der Westabfahrt.
- **Bremshang** (`BREMS_LANE`, letztes Band in `LANES`): von der Kuppe
  (43,2, −8) erst nach Norden an der Flanke entlang, dann nach Westen in den
  Auslauf des Funparks; gleichmäßig 19,5° (die Kuppe fällt nach Westen mit
  fast 40° ab, deshalb gebogen), unten 3,7 m fast eben. Im Zaun der Kuppe
  eine Lücke dafür. Man kommt mit etwa 4 m/s an.
- **Bremsfeld** 2 m im Auslauf des Bremshangs, quer, HALT am Südende. Scharf
  ab s 9 mit mehr als 3 m/s und nur bergab (aus dem Funpark quert man den
  Auslauf). `Kinderland.lage(x, z, lane, true)` sucht dafür den nächsten
  Abschnitt eines gebogenen Bandes. Die Linie unten an der Westabfahrt ist
  wieder weg.
- **Teppich**: an beiden Enden nur noch die Umlenkrolle, keine Platten.
- **Skischulhütte** (`createSkischulhuette` in `props/skischule.js`, bei
  (42, 26,5)): Holz mit blauem Dach und Läden, Schild SKISCHULE im Giebel,
  Tür links in der Front zur Kamera, Kinderski an der Wand. Bei (39, 27)
  verdeckte sie aus der Kamera den Treffpunkt.
  - Die Gruppe wohnt drinnen (`Skischulgruppe` mit `huette`): nur nach
    echter Uhr von 6 bis 16 Uhr (`skischulzeit`), zum ersten Mal 20 s bis
    2,5 min nach dem Ankommen, dann alle 3 bis 8 min. Tür auf, heraus und
    im Bogen links um die Hütte zum Treffpunkt, 2 bis 3 Runden, am Ende der
    letzten Runde nicht zum Treffpunkt, sondern zurück in die Hütte, Tür zu.
    Der Hinweg liegt vor der Runde (s < 0), der Rückweg hinter `ende`.
  - In der Hütte spricht der Skilehrer nicht; die Tafel führte weiter zum
    Ausweis (bis 11.10., siehe fünfte Runde).
  - Zum Prüfen: `?skischule` (sofort heraus, immer, 8 s Pause drinnen),
    `__ski.props.kinderland.gruppe` (`drinnen`, `raus`, `ende`, `runden`,
    `tuer`). Tests: `tests/skischule.test.js`.

### Vierte Runde (10.10., Zweig `kinderland-neu`)

Ansage mit zweiter Skizze: den Zaun in der Mitte weg, den anderen Zaun nach
Westen verlängern (gelb), die Stopplinie quer unten (rot), mit
Terraforming eine schöne Abfahrt; die Skischule kommt erstmals nach 30 s bis
8,5 min, dann alle 4 bis 12 min; liegen alle Schneemänner, fährt sie auch zu
anderen Uhrzeiten.

- Die Skizze ins Gelände übertragen: Kamera aus fünf Ankerpunkten (HALT,
  Trampolin, Teppichrolle, zwei Schneemänner) rekonstruiert, Abweichung
  etwa 20 px, dann die Markierungen auf den Boden projiziert.
- **Bremshang gerade nach Westen** (`BREMS_LANE`): von der Kuppe (44,8,
  −12, 8 m) bis in den Auslauf (28,6, −12,1, 3,3 m), oben 21°, unten
  auslaufend. Er kreuzt den Kopf der Westabfahrt; dort biegt man zu den
  Trampolinen ab. Saum nur 3 m: mit 5 hob er den Landehang der kleinen
  Schanze im Funpark an (`tests/sprung.test.js`).
- **Linie** quer über die ganze Breite (7 m) bei x 30,8, wo der Hang in den
  Auslauf übergeht, HALT am Südende. Man kommt mit etwa 4 m/s an.
- **Zäune**: das kurze Stück zwischen Teppich und Kuppe ist weg; der Zaun
  der Kuppe läuft jetzt vom Kopf des Hangs am Nordrand entlang bis
  (33,4, −17,4). Der grüne Schneemann steht neben dem Kopf (47,2, −13).
- **Kuhle**: nördlich des Hangs liegt der flache Auslauf des Funparks; der
  Hangrand fiel dorthin auf 2 m um 2,3 m ab. `kuhleBoeschung` legt ihn
  nach den Bändern mit 27° schräg, bis er den Auslauf trifft (Kantenhöhen
  gemessen, `BOESCHUNG_KANTE`). Ein `bump` vor den Bändern wirkte dort
  nicht: das Band des Funparks zieht seinen Auslauf wieder glatt.
- **Skischule**: erstmals nach 30 s bis 8,5 min, dann alle 4 bis 12 min.
  Liegen alle sieben Schneemänner zugleich, ruft das die Gruppe herbei
  (`gruppe.herbeirufen()`): 4 bis 10 s später geht die Tür auf, auch
  nachts, und für den Rest des Besuchs fährt sie zu jeder Uhrzeit.

### Fünfte Runde (11.10., Zweig `kinderland-neu`)

- **Tafel am Treffpunkt weg** (Ansage: den Nachweis nur beim Skilehrer).
  Station `skischule`, Ring und `createTreffpunkt` sind entfernt; der
  Ausweis hängt allein an der Station `skilehrer`, die mit dem Lehrer
  mitläuft. Sie ist jetzt auch am Treffpunkt an, nur in der Hütte aus. Wer
  den Ausweis will, muss die Gruppe draußen erwischen. Das Schild
  SKISCHULE im Giebel der Hütte bleibt (Schmuck, keine Station).
- **Stufe an der Böschung**: die Kantentabelle hatte Stützstellen alle 4 m
  und lag dazwischen bis 0,36 m über dem Hangrand. Am Zaun (z −15,7,
  x 30–39) stand dadurch eine Stufe von bis zu 28 cm; wer vom Bremshang
  nach Norden fuhr, hob dort mit 14 m/s ab (in der Simulation 11 m hoch).
  Jetzt alle 2 m, 3 cm unter dem Messwert, die Böschung biegt auf 1,5 m
  allmählich ab und setzt erst 0,75 m hinter dem Rand voll ein.
- **Nachtrag 17.11.** (Julian): Die Plätze der zwei Tücher überlappen
  (8,0 m auseinander, je 5,9 m Saum), `trampolinPlatz()` zählte nur den
  ersten – am Saumbeginn des oberen sprang der Boden um 0,22 m, und wer
  dort bergauf fuhr, flog mit bis zu 13,5 m/s hoch. Jetzt wirken beide
  gewichtet zugleich (w₀·(1−w₁)); Tests in `tests/trampolin.test.js`. Das
  HALT steht auf dem Federfuß der Tierstangen und legt sich um. Die
  Wimpelketten westlich der Trampoline sind weg. PISTEN & PARK läuft
  westlich an den zwei Schneemännern vorbei (eine Stange stand 0,7 m neben
  dem orangen).

## 4a¹⁴. Tourenbüro: md.veerka.mp im Tal (18.11., Zweig `tourenbuero`)

md.veerka.mp vereint Markdown-Dokument, Whiteboard, Memos und die frühere
Packliste (packliste.veerka.mp leitet seit 11/2026 auf `md.veerka.mp/pack`
um). Statt einer fünften Tools-Station ist das **Depot gewachsen**: Vor
jeder Tour wird geschrieben, skizziert, notiert und gepackt – genau die
vier Teile von md. `props/tourenbuero.js` stellt um die alte Kiste
(`gear-depot.js`, unverändert) ein Holzpodest (4,5 × 2,4 m) mit Tafelwand,
Vordach und Schild TOURENBÜRO, links ein Stehpult.

- **Auswahl** in der Reihenfolge des Aufbaus von links: Dokument (Pult,
  `md.veerka.mp`), Board (Tafel, `/#board` legt ein neues an), Memos
  (Pinnwand, `/memos`, braucht Konto), Packliste (Kiste, `/pack`, die
  zuletzt benutzte oder eine neue). Adressen in `LINKS` (`md`, `board`,
  `memos`, `packlist`).
- **Vorführungen**: Am Pult tippt sich die Seite neu, Markdown-Zeichen
  blass wie im md-Editor, dahinter blinkt der blaue Cursor des md-Symbols.
  An der Tafel holt der lila Marker die Route zum Gipfel nach (1,6 s) und
  legt sich zurück; senkrecht zur Tafel zeigte er genau zur Kamera und war
  nur ein Punkt, deshalb schräg nach rechts unten. An der Pinnwand fliegt
  ein neues Memo oben links an (in der App steht das neueste oben), die
  Zettel flattern; abgewählt verschwindet es wieder. Die Kiste wie bisher.
- Marker und Seite sind größer als echt: in Originalgröße las man aus 9 m
  (`focus.abstand`) weder Text noch Stift.
- Tafel 0,2 rad zurückgelehnt, Unterkante 1,0 m über dem Podest: der
  aufgeklappte Deckel der Kiste (Oberkante 1,25 m, 0,5 m davor) verdeckt
  sie so aus 36° nicht.
- Station-Id bleibt `packlist`, damit Pistenpass-Stände (`erkundet`) und
  Kacheln weiter passen; angezeigt wird überall „Tourenbüro“.
- Übersicht: unter Meine Tools die Kacheln **md** (Pick 0) und
  **Packliste** (Pick 3).

## 4b. Handymodus

Erkannt über `pointer: coarse` ohne feinen Zeiger, oder über einen Android-/
iOS-Browser mit Touchscreen (`core/device.js`): Samsungs mit S-Pen (Fold 6)
melden sonst `any-pointer: fine` und blieben beim Tastenmodus. Zum
Prüfen am Rechner mit `?touch` erzwingbar; dann trägt `<html>` die Klasse
`touch`.

- **Daumenstick** (`core/touch.js`): erscheint dort, wo der Finger den Schnee
  berührt, und lenkt **bildschirmbezogen** — Daumen nach oben heißt im Bild
  nach oben. Mit fester Kamera ist ein Wohin auf dem Bildschirm genau eine
  Himmelsrichtung; der Stick regelt nur den Winkelfehler zur Fahrtrichtung
  aus (`GAIN` 2.1). **Auf der Nordabfahrt ist er ein Lenkrad**: dort dreht
  die Kamera mit, und bildschirmbezogen hieß jeder seitliche Daumen „weiter
  drehen“ — das Ziel wanderte mit dem Bild, man fuhr Kreise. Hinter dem
  Fahrer ist die Seitenlage der Einschlag (weich in der Mitte: 15 px ≈
  0,45 rad/s, voll ≈ 3,9 rad/s), nach unten gezogen rollt man aus;
  übergeblendet mit `chase.verfolgt`. Schub ab 35 % Ausschlag, loslassen =
  ausrollen. Zieht
  der Daumen weit hinaus, wandert der Stick mit. Geprüft mit echten
  Pointer-Ereignissen: oben/rechts/unten-links kommen als oben/rechts/
  unten-links an.
- **Sprungknopf** nur im Funpark oder auf der Rail, gehalten statt getippt.
- **Kartenknopf** oben rechts, nur am Handy (dort gibt es kein `M`), weg,
  solange Karte, Auswahl oder Lift offen sind. Das einzige Bedienelement,
  das immer da ist — auf ausdrücklichen Wunsch.
- **Solana** öffnet am Handy wie auf veerka.mp direkt die Wallet-App
  (`solana:`-Link); bleibt die Seite 1,6 s sichtbar, weil keine App da ist,
  kommt doch das Fenster mit der Empfehlung.
- **Zwei Finger** zoomen. Ein Tipp in den Schnee schließt eine offene Auswahl.
- Im Schnee steht statt WASD ein Stickzeichen, unten einmal ein Hinweis, der
  beim ersten Berühren verschwindet.
- **Hochformat**: bei 390 × 844 sah man vorher nur 18° breit. Der Bildwinkel
  wächst bis 56°, den Rest holt der Abstand (≤ 1,35×). Pixelverhältnis am
  Handy höchstens 1,5.

## 4c. Hosting und Dienste

**veerka.mp** ist der Cloudflare-Worker `website` mit statischen Assets,
verbunden mit dem GitHub-Repo `Savo2610/Julians-Website`. **Jeder Push auf
`main` wird von Workers Builds gebaut und veröffentlicht** (`npx wrangler
deploy`; der `build`-Eintrag in `wrangler.jsonc` lässt vorher vite laufen,
`.node-version` hält Node 24). Von Hand: `npm run deploy`. `veerka.mp` und
`www.veerka.mp` hängen als Custom Domains am Worker; www leitet mit 301 auf
veerka.mp um (`worker/index.js`), weil Pistenpass, Bestzeit und Ticket im
`localStorage` liegen und der je Adresse gilt.

**Es gibt keine Vorstufe mehr.** beta.veerka.mp (Worker
`skiportfolio-test`) war der Testbetrieb bis zum Umzug und ist seit dem
27.09. gelöscht (Ansage). Ausprobiert wird lokal: `npm run dev`, für den
Worker `npm run dev:api` – der baut vorher und liefert dann auf 8787 die
ganze Seite so aus wie veerka.mp.

**Arbeitsweise** (Ansage 26.09., für veerka.mp bestätigt 27.09.: jede
fertige Runde sofort live, ohne Rückfrage): Tests und Build, deutsch
committen, Commit-Nummer hier im Verlauf nachtragen, `git push` auf `main`.
Danach prüfen, dass veerka.mp dieselbe `assets/tal-*.js` (seit dem Kabelsee
zwei Einstiege: `tal`, `kabelsee`) ausliefert wie
`dist/` – Workers Builds braucht dafür etwa 40 Sekunden. Schlägt der Build
fehl, bleibt der alte Stand online; den Fehler zeigt der Check
„Workers Builds: website“ am Commit auf GitHub.

**Cache**: `public/_headers` gibt `/assets/*` ein Jahr (die Dateinamen
tragen einen Hash). Die Startseite setzt der Worker selbst auf `no-cache` –
die Regel dafür in `_headers` griff nicht mehr, sobald der Worker für `/`
antwortet.

**Die fremden Dienste**, geprüft am 27.09. von veerka.mp aus:

| Dienst | Im Code | Was freigegeben sein muss | Stand |
|---|---|---|---|
| Kurzlink (s.veerka.mp) | `dialogs/kurz.js` | `TURNSTILE_HOSTNAMES` im Worker `kurz` und Domainliste des Turnstile-Widgets „kurz“ | veerka.mp und www eingetragen; Turnstile löst sich, der Knopf wird „Kürzen“ |
| Upload (upload.veerka.mp) | `dialogs/upload.js` | `CORS_HERKUNFT` im Worker `upload` | veerka.mp und www: Preflight 204; fremde Herkunft 405 |
| Solana | `dialogs/wallet.js` | nichts – publicnode, CoinGecko und Binance antworten mit CORS `*` | geprüft |
| Funk | `worker/funk.js` | nichts – der Worker holt serverseitig | geprüft |
| Bestenliste | `worker/slalom.js`, `worker/kabelsee.js` | D1-Bindung und Secret `SLALOM_GEHEIM` am Worker; für den Kabelsee die Tabelle aus `0002_kabelsee.sql` (remote anlegen, siehe 9) | am Worker `website`; Tabelle `kabelsee` remote angelegt am 01.10. |

Die Repos der Dienste liegen unter `~/Git/` (`kurz`, `file-uploader`,
`funk`, früher `broadcast`). In beiden Hostlisten und im Turnstile-Widget steht noch
`beta.veerka.mp` – harmlos, weil dort nichts mehr läuft; beim nächsten
Deploy des jeweiligen Dienstes kann es mit raus. **Wer dort deployt, prüft die Hostlisten**: im Repo `kurz`
stand einmal nur `s.veerka.mp`, live schon drei Hosts – ein Deploy aus dem
Repo hätte das Kurzlink-Fenster hier still ausgesperrt. Beim Solana-Fenster
ist der tote Ersatz-RPC leorpc entfernt; ohne Schlüssel trägt sonst keiner
(mainnet-beta 403, drpc 400, onfinality 429).

Auf localhost zeigen Upload und Kurzlink auf `localhost:8788`/`8790` (ihr
Entwicklungszweig) und melden ohne die Worker daneben
`ERR_CONNECTION_REFUSED`. Das ist gewollt.

## 5. Fahrmodell

Kein Physiksimulator — ein Fahrgefühl aus wenigen Zahlen (`config.js` → `SKIER`).
Grundtempo 13, bergab bis 18. Kanten mit Shift (6.5) ist seit 03.10. raus –
Ansage: bringt nichts. Der Fahrer pendelt von
selbst um seine Zielrichtung (`swingAmplitude` 0.55 rad, Wellenlänge 18), damit
aus der Spur eine Schlangenlinie wird, ohne dass man dauernd lenkt.

**Sprünge** sind der heikelste Teil. Der Fahrer bekommt seine Höhe aus der
Steigrate des Bodens (`_rise`), nicht aus einem Absprungimpuls: übersteigt die
Steigrate 3.2 und läge die ballistische Bahn über dem Boden, geht er in die Luft
mit `vy = min(_rise − G·dt, 14)`. `G = 18`, `airDrag = 0.16`.

Gemessen am großen Kicker: 1.18 s Flugzeit, 3.37 m Höhe, 12.3 Einheiten weit
bei 12.5 Einheiten Landung.

**Daraus folgt: Halfpipes funktionieren in diesem Modell nicht.** Der Fahrer
behält beim Steigen seine Richtung — eine Wand gibt nicht zurück, was sie nimmt,
sie wirft einen *hinaus*. Gemessen: Absprung bei Versatz 4.5, Landung bei 9–16.
Zusätzlich reichte die Auslaufzone der Überhöhung unter den Zauberteppich und
kippte ihn. Der Versuch wurde vollständig zurückgebaut; ein Kommentar in
`heightfield.js` hält beide Gründe fest. **Airtime nur über Kicker mit Landung,
die in Fahrtrichtung werfen.**

**Absprung mit Timing wie am Kabelsee** (03.10., Ansage: dort fühlen sich
die Sprünge besser an). Leertaste **drücken** springt sofort – Halten zum
Laden und Loslassen wie am See war gebaut und nicht eingängig genug (Ansage
03.10.). Außerhalb des Funparks ist das der alte Hopser mit 6,4 m/s –
Rennstrecke, Wege und Zäune bleiben gleich. Im Park (`SPRUNG` in `config.js`):

- Druck auf der Schanze gibt `max(6,4, _rise + 2,4)`, höchstens 14. Wer zu
  früh drückt, bekommt nur, was die Rampe dort schon hebt.
- Ohne Taste wirft die Kante wie bisher; ein Druck bis 0,12 s nach der
  Kante (`nachsicht`) gibt den Pop noch dazu.
- Gemessen am kleinen Kicker bei Tempo 13: ohne Taste 1,03 s Flug, Druck an
  der Kante 1,33 s, kurz danach 1,30 s, 4 m zu früh 0,68 s. Großer Kicker:
  1,45 / 1,53–1,58 / 0,68 s.

**Tricks** nur im Funpark, gesteuert wie am See: in der Luft drehen A/D,
W/S schlagen einen Salto, ohne Taste dreht die Landehilfe auf die nächste
halbe (Drehung) bzw. ganze (Salto) Umdrehung. Was beim Absprung schon
gedrückt ist, zählt erst nach dem Loslassen – W hält man beim Fahren fast
immer. In der Luft lenken A/D im Park nicht, W/S geben kein Gas und bremsen
nicht. Die Landung wird mit denselben Fenstern wie am See gewertet
(`core/landung.js`, gemeinsam mit `kabelsee/game/tricks.js`): wackelig kostet
22 % Tempo, Sturz (quer oder kopfüber) 70 % und zeigt STURZ – liegen bleibt
man im Tal nicht. Namen wie am See: 360°, BACKFLIP, CORK 540°; die
Abzeichen 540/720 lesen die Gradzahl aus dem Namen. Am Boden stellt die
Leertaste (gehalten) nur noch auf Box und Kante die Ski quer (Slide);
im Schnee nicht mehr, sonst führe man quer auf den Kicker.

Geprüft: Slalombahn mit Autopilot vorher/nachher Bild für Bild gleich
(Position und Tempo, 280 Bilder) – ohne Sprung ändert sich am Fahren nichts.

**Funpark neu (04.10., Zweig `nordabfahrt-neu`)** – Ansage: der Park macht
nicht so viel Spaß wie erhofft, Boxen funktional wie am Kabelsee, Sprünge
spannender.

- **Boxen**: wer auf das Deck fährt oder springt (bis gut 50° schräg, ab
  Tempo 3), rastet ein und steht 10 cm über dem Schnee auf dem Holz. A/D
  stellen die Ski je Druck um eine Vierteldrehung: **50-50** längs,
  **BOARDSLIDE** quer. Am Ende rutscht man herunter, mit der Leertaste
  springt man jederzeit ab und kann noch drehen; gemeldet wie
  `50-50 6 m · 360° · PERFEKT`. Anrampung und Wellen werfen nicht mehr von
  selbst ab (`ohneAbwurf()`): der letzte Wellenhopser trug über die ganze
  erste Box. Vor Boxen und Kickern pendelt der Fahrer nicht (`vorFigur()`).
- **Sprünge**: im Kern des Parkbands (`parkFlug()`) Schwerkraft 13 statt 18
  (`SPRUNG.schwerkraft`, wie am See) und freier Flug; die Kante wirft hoch
  statt weit, der Landehang gibt beim Aufsetzen die Fahrt zurück. Großer
  Kicker oben, kleiner darunter, beide mit 16 m Landehang, die Wellen am
  linken Rand vor den Boxen. Bei Tempo 13: großer Kicker 1,82 s ohne Taste,
  2,13 s mit Druck an der Kante (Scheitel 7,4 m), kleiner 1,22 / 1,53 s;
  720 am großen, 540 am kleinen sauber. Rodelbahn und Nordabfahrt mit
  Autopilot über 840 Bilder bitgleich. Ob 7,4 m Scheitel zu viel Schweben
  ist, steht noch zur Entscheidung (15 statt 13 ist gemessen).
- **Zweite Runde (04.10.)**: die zweite Box liegt 3,8 m tiefer und 0,8 m
  weiter vom kleinen Kicker weg (Achse parallel zu ihm): zwischen den Boxen
  2,75 m Schnee statt 0,76 m Überlappung. Der kleine Kicker ist 1,5 m hoch
  statt 1,1 (Länge 5,5): bei Tempo 13 1,45 s ohne Taste, 1,75 s mit Pop,
  Scheitel 5,3 m, gelandet wird weiter vor dem Knick (12,6 von 14,1 m). Die
  Leuchtstrecke bleibt dabei unverändert (gemessen 0,000 m). Die blauen
  Klötze an den Kanten sind einer blauen Linie quer über die Kante
  gewichen (`createLipLine`), mit je einer Beachflag auf Federfuß an beiden
  Enden (`createBeachFlag` + `springMount`): man fährt sie um, sie schwingen
  zurück. An Boxen, Rail und Wellen stehen wieder die Polster
  (`createPadMarker`) – Flaggen dort sahen nach Absprung aus. Die Holzplatten der Boxen folgen dem Dach ihrer Aufschüttung
  (`boden` in `createParkBox`): das Band wird unten flacher, und das gerade
  Brett steckte oben 15 cm im Schnee.
- **Offen**: der Landehang der kleinen Schanze hebt das oberste Ende der
  Leuchtstrecke um bis zu 0,7 m. Eine Kombo-Zählung ist nicht gebaut.

**Haltung** (`_applyPose` in `skier.js`) liegt nur auf der Darstellung, das
Fahrmodell merkt nichts davon. Die Ruhelage ist pixelgleich zur alten Figur;
dafür hängt jedes Bein an seiner Hüfte (`legSides`, Drehpunkt `HIP`).

- **Abfahrtshocke** (`tuck`) ab Tempo 13,3, voll bei 17 — mit W fährt man in
  der Ebene genau 13, sonst hockte er immer. Gemessen am Lenken, nicht an
  `turn`: die Schwünge allein treiben `turn` auf 0,87. Vom Gipfel ≈ 9 % der Zeit.
- **Schräg zum Hang** (`cross`, Quergefälle gegen lokales +X): die Ski
  liegen immer auf dem Hang, jedes Bein so lang, dass der Schuh auf seiner
  Bindung bleibt. Knie zum Berg, Gegenneigung der Schultern und Bergski vorn
  sind nur **angedeutet** und hängen an `poise` (0 bergauf und unter Tempo 4,
  voll ab Tempo 10 bergab). Die volle Kommaform (Hüfte 20 cm zum Berg) war
  richtig und sah übertrieben aus, bergauf wie kurz vor dem Umfallen —
  Ansage: sachter, keine Skisimulation.
- **Pflug** mit S: Schaufeln zusammen (`ploughYaw` 0,21, ab 0,22 stoßen die
  Schaufeln an), Innenkanten,
  Arme leicht raus, breitere Spur und Schneestaub an den Enden.
- **Ski mittig**: bis 26.09. lag jeder Skikörper 7,5 cm neben seiner
  Bindung (Extrusion nicht zurückgesetzt, seit dem ersten Commit).
- **Am Tellerlift** wird der benutzte Teller erst **nach** `skier.update()`
  gespannt (`lift.spannen`). Vorher hing er um den Weg eines Bildes zurück
  (12 cm bei 60 fps) und flackerte bei schwankender Bildrate. Ein Umbau mit
  Sitzpunkt im Fahrer und greifender Hand (d187faf) ist wieder zurück –
  Ansage: angedeutet reicht, so wie es war.

---

## 6. Werkzeug zum Prüfen

`window.__ski` = `{ skier, world, camera, renderer, scene, trail, props, sky,
input, chase, stations, interaction, mapMenu, hints, glints, pass, regeln,
goldstaub, flight, bestenliste, sommer, tiere, step, goto }`. `goto('kasse')` stellt den
Fahrer vor eine Station (Ids in `stations.js`).

`S.step(frames, dt)` spult die Welt ohne laufenden rAF-Loop vor — unentbehrlich,
denn **rAF läuft nicht, solange das Browser-Fenster verborgen ist**.

Weitere Fallen aus der Praxis:

- Der Konsolenpuffer wird beim Navigieren **nicht** geleert; alte Fehler stehen
  dort noch. Nicht darauf hereinfallen.
- Der Ladebalken verschwindet erst mit dem ersten rAF — im **verborgenen**
  Browserfenster also nie. Das waren die „30–45 s Ladezeit“ früherer Notizen;
  sichtbar ist die Seite nach knapp zwei Sekunden da. Zum Testen
  `document.getElementById('loader')?.remove()`.
- Tasten zum Prüfen: `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))`
  — sie laufen durch denselben synchronen Weg wie echte.
- CSS-Übergänge laufen im verborgenen Fenster nicht weiter. Für Screenshots
  `*{transition:none!important;animation:none!important}` einhängen.
- `computer zoom` schneidet nicht zu. Für kleine UI stattdessen
  `resize_window({width, height})`, danach `resize_window({preset:'desktop'})`.
- `setTimeout` ist im verborgenen Fenster etwa doppelt so langsam.
- Nach einer Dateiänderung hängt Vite `?t=...` an die Modul-URL. Ein
  dynamischer `import()` derselben Datei liefert dann eine **zweite Instanz** —
  Singletons prüft man über `window.__ski`, nicht über einen eigenen Import.
- Für Rechnungen ohne Browser: eine Wegwerfdatei `./_m.mjs` im **Projektwurzel-
  verzeichnis** (node findet `three` aus dem Scratchpad heraus nicht).
  `heightfield.js` selbst importiert kein `three` und lässt sich deshalb auch
  aus einem Skript im Scratchpad heraus direkt importieren — der bequemste Weg,
  Höhen, Quer- und Längsprofile zu messen.
- **rAF läuft weiter, sobald das Browserfenster sichtbar ist**, und verschiebt
  den Fahrer zwischen zwei Werkzeugaufrufen. Für reproduzierbare Messungen
  `window.requestAnimationFrame = () => 0` setzen. Umgekehrt hängt
  `await new Promise(r => rafOrig(r))` im verborgenen Fenster ewig.
- Screenshots, die im selben `browser_batch` hinter einem JS-Aufruf stehen,
  zeigen das **vorige** Bild. JS und Screenshot immer getrennt aufrufen –
  und auch dann kam bei gestopptem rAF etwa jedes dritte Bild noch einmal
  veraltet. Im Zweifel ein zweites Mal auslösen.
- Einen festen Moment im Rundflug anfahren (für Vorher-nachher-Bilder):
  Flug einmal mit der echten Drohne starten
  (`S.flight.start(S.stations.stations.find(s => s.label === 'Abgestürzte Drohne').object)`),
  gut eine Sekunde warten, dann `f._t = t - 1/60; f._roll = 0; f._kurs = null;
  S.step(1)`. Rollwinkel und Kurs hängen sonst am vorigen Bild.
- Die Lenkung im Autopiloten: `forward = (sin h, cos h)`, positiver
  Winkelfehler heißt Heading **erhöhen**, und das ist **links**. Zweimal
  falsch herum gebaut.
- Nach einem Versetzen des Fahrers `_prevGroundY` und `_rise` zurücksetzen,
  sonst erzeugt der Sprung in der Höhe einen riesigen `_rise` und der Fahrer
  hebt ab (einmal 94 Bilder Scheinflug gemessen).

---

## 7. Die drei Fenster

`src/dialogs/dialog.js`, `wallet.js`, `upload.js` und `kurz.js` stammen
**unverändert von der früheren Kachelseite** (dort `public/*.js`, zuletzt
`def8f43`); einzige Änderung: Turnstile steht in `kurz.js` auf
`theme: 'light'`. Früher galt „nicht umbauen, nur austauschen“, damit beide
Seiten abgleichbar blieben. Seit dem Umzug gibt es nur noch diese Fassung –
der Grund ist weg, umbauen ist erlaubt. `dialogs.css` ist das Glas des Tals,
nicht mehr das dunkle Violett von dort. Die drei `<dialog>`-Elemente stehen
in `index.html`, geladen werden die Module erst beim Benutzen der Station.

- **Solana** (`wallet.js`) sucht Wallet-Erweiterungen über den Wallet
  Standard, baut die Überweisung als rohe Bytes selbst und gibt sie der
  Wallet zum Signieren und Senden. Betrag in SOL oder Euro, gesendet wird
  immer SOL. Ohne Wallet steht dort eine Empfehlung (Solflare). Am Handy
  öffnet die Kasse direkt die Wallet-App (Abschnitt 4b).
- **Briefkasten** (`upload.js`) ist upload.veerka.mp in klein: Dateien
  wählen oder hineinziehen, Fortschritt, dazu ein Textfeld. Gesprochen wird
  direkt mit der API dort (CORS, Abschnitt 4c). Anonym gelten 50 MB pro
  Datei; für mehr führt ein Link auf die volle Seite. Lokal muss der
  Uploader daneben laufen (Port 8788) mit `DEV_HERKUNFT` auf diese Seite in
  seiner `.dev.vars`, sonst gingen Probe-Uploads in den echten Speicher.
- **Kurzlink** (`kurz.js`) ist s.veerka.mp in klein; der fertige Link landet
  gleich in der Zwischenablage. Turnstile wird erst beim Öffnen des Fensters
  nachgeladen. Es gelten die öffentlichen Limits: 5 Links pro Minute, 20
  pro Tag. Der QR-Code bleibt auf der vollen Seite. Lokal läuft der
  Kurzlink-Worker auf 8790; Turnstile geht dort nur mit den Testschlüsseln
  (README im Repo `kurz`).

**Tastatur** (`dialogs/keyboard.js`): wird nach dem Öffnen darübergelegt.
Fokus gleich im Feld (Betrag, Dateiwahl, Adresse) statt auf dem
Schließen-Knopf; Enter sendet im Betrag, ↑↓ gehen die Betragsvorschläge
durch, ⌘/Strg+Enter sendet im Textfeld der Rohrpost, Esc schließt. Unten eine
Tastenzeile wie unter der Stationsauswahl. Beim Schließen wird der Fokus
abgegeben — sonst löste das nächste Enter im Spiel den Knopf erneut aus. Am
Handy kein Autofokus, sonst klappt sofort die Tastatur hoch.

---

## 8. Was verworfen wurde

Alles hier wurde gebaut, geprüft und auf Ansage wieder entfernt. **Nicht erneut
anfangen, ohne zu fragen.**

**Halfpipe** (siehe Abschnitt 5). Der Fahrmodell-Grund ist strukturell, nicht
eine Frage der Abstimmung.

**Ton** (Commits `c218775`, `00075fe`, entfernt in `112902f`). Zwei Anläufe:

1. Voll synthetisiertes Web Audio — rosa Rauschen durch einen tempoabhängigen
   Tiefpass, Kantenband beim Schwung, leiser Windteppich, Landeschlag, Klopfen
   für umgestoßene Pfosten, pentatonische Tonleiter auf der Schussstrecke.
   Urteil: *„hört sich leider nicht gut an, einfach nur nach nervigem Wind"*.
2. Nachgebessert: Windteppich ersatzlos gestrichen, aus dem Tiefpass ein
   Hochpass bei 700 Hz gemacht (gefiltertes Rauschen unter 400 Hz *ist* Wind),
   Band 1200→2400 Hz, Deckel bei 4800 gegen das Zischen, Körnung mit Audiorate,
   echte Stille unter 1.3 m/s (gemessen 0.0 RMS im Stand gegen 0.025 in Fahrt).
   Messbar sauber — und trotzdem nicht gewollt.

Urteil: **das Skigebiet bleibt still.** Wer Ton doch noch will, findet die
komplette Anlage in `git show c218775:src/audio/audio.js`.

**Gefrorener Bach zur Quelle** (27.09., Commits `1e0a99e` und `44010bd`,
entfernt auf Ansage). Er kam vom Westrand herunter und lief durch eine
Kerbe im Steinsturz in den Eisfall. Dafür gab es ein Bett im Höhenfeld
(`BACH`) und einen Schwemmkegel über dem Graben hinter der Böschungskante.
Die erste Fassung war unbeleuchtet und türkis und sah aufgemalt aus. Die
zweite hatte Seefarben, Licht und Schatten und einen ausgefransten Rand,
hat aber trotzdem nicht überzeugt. Zurück auf den Stand `vor-fluss`. Der
Code steckt in `git show 44010bd`.

**Schwung auf der Rückseite** (29.09., Branch `schwung-rueckseite`, nie
gepusht, auf Ansage gelöscht). Tempo aufsummiert statt Zieltempo (Hang,
Reibung, Luft, Kurven; W nur bis 13 m/s), dazu Kante und zwei Wellen auf der
Nordabfahrt, ein gespannter Absprung mit Timing und Landungen, die nur den
Anteil entlang des Hangs behalten, ohne automatische Schwünge. Gemessen
5,72 statt 6,12 s. Urteil: *gefällt nicht*. Damit ist auch Skicross auf
dem heutigen Fahrmodell vom Tisch; die Rückseite bleibt offen (Ideen in
Abschnitt 1, Nordabfahrt).

---

## 9. Offen

- **Spotify** (`https://stats.fm/savo`) hat noch keinen Platz im Tal (in der
  Übersicht steht es unter „Außerdem“). Vorschlag: auf die Terrasse der
  Après-Ski-Hütte („Höre was ich höre"). Komoot liegt seit 04.10. im
  Gipfelbuch über der Nordabfahrt.
- **Klammsprung**: Bestenliste und ein Abzeichen (etwa 25 m) sind denkbar,
  aber erst nach Rückfrage – zuerst zeigen, ob die Weite Spaß macht.
- **Die Rodelbahn als Slalom** (`race.js`): 17 statt 13 m breit, zwei
  Stützpunkte 1 m nach links gerückt (rechts Fels und Wald bei 8 m), die
  Pistenkanone 3,2 m auf die Piste versetzt. Vier Tore, streng im Wechsel
  links/rechts, gleichmäßig verteilt (≈ 13 m), 4,6 aus der Mitte, Nachsicht
  0,5 — vorher traf man sie, indem man in der Rinne blieb. (Fünf Tore im
  kürzer werdenden Rhythmus, in Kurven nach innen, waren zu unruhig.) Das nächste Tor glimmt im Schnee,
  getroffen blitzt grün, verfehlt rot (+2 s). Zwischenzeiten gegen die
  Bestzeit, Bestzeit in `localStorage` (`skiportfolio.slalom`). Medaillen
  Gold 3,90 / Silber 4,20 / Bronze 4,50 (26.09.). Ein Testfahrer mit
  Vorausschau schafft 3,58 s, aber Julians Bestzeit nach Tagen Übung war
  4,18 – die alten Grenzen 3,60 / 3,85 / 4,20 waren für Menschen zu eng. **Die Strecke dauert nur gut drei
  Sekunden** — länger ginge nur mit einer neuen Trasse.
- **Slalomtore** kippen bewusst *nicht* um — sie sind Fahnenblätter, keine
  Pfosten. Angeboten, keine Antwort. Falls doch gewünscht, siehe
  `createPisteMarkers` in `props/fence.js` als Vorlage.
- **Frost statt Pillen, Register, Stempel, Fenster** sind seit 29.09. in
  `main`, vorher nur in Chrome und der Handy-Emulation geprüft. Noch in
  Safari ansehen: `backdrop-filter` zusammen mit `mask-image` am Hauch.
  Zurücknehmen lässt sich alles mit einem `git revert -m 1` auf den
  Zusammenführungs-Commit.
- Handymodus größtenteils nur in der Emulation geprüft. Auf dem echten
  Handy bestätigt (30.09.): Heranzoomen und die Ausfahrt des Löschzugs
  samt Blende. Sonst Safari-Eigenheiten (Adressleiste, `100vh`) dort
  ansehen.
- **Rohrpost** (seit 30.09. in `main`) ist nur in Chrome und mit dem
  lokalen Uploader geprüft. Auf dem iPhone ansehen: Vorschau eines Fotos
  (Safari liest HEIC, Chrome nicht – dort bleibt nur der Text).
- Die Nordabfahrt liegt seit `b3fcf57` in `main`. Zusammengeführt wurde mit
  `--no-ff`, damit sie an einem einzigen Commit hängt: `git revert -m 1 b3fcf57`
  nimmt sie komplett wieder ab. Der Zweig `rueckseite` ist gelöscht (er war
  vollständig in `main`).
- **Aufbauten auf gewölbtem Gelände** stehen mit einem Bein in der Luft, wenn
  sie nur an einem Punkt platziert werden: `world.place()` kennt genau eine
  Höhe. Das Tor hat es getroffen (0,85 m Luft), der Steg auch (1 m). Wer etwas
  Breites oder Langes setzt, misst das Gelände an dessen Enden und gibt es dem
  Bauteil mit — so wie `fuss` beim Tor und `neigung` beim Steg.
- **Kabelsee** ist seit `9656ed1` in `main` (zusammengeführt mit
  `--no-ff`: `git revert -m 1 9656ed1` nimmt ihn wieder ab; die Tabelle
  `kabelsee` in der D1 stört dann nicht). Die Tabelle ist am 01.10. remote
  angelegt (`wrangler d1 migrations apply skiportfolio-slalom --remote`,
  nur `0002` stand aus). Offen:
  1. Auf dem echten Handy ansehen: Bildrate während der Verwandlung (zwei
     Welten mit MSAA), Speicher mit beiden Welten. Geprüft nur in Chrome,
     verdecktes Fenster, Bild für Bild gespult.
  2. Im Sommer gibt es kein `M`; die Übersicht kommt erst wieder im Winter.
  3. /kabelsee/ ist seit der zweiten Runde eigenständig: der Titel ist ein
     Menü (Auf den Steg, Bestenliste mit `B`, „Ins Skital“), Esc führt aus
     Fahrt und Auswertung dorthin, am Handy ein Menüknopf oben rechts.
     Bestenliste, Pass und Rekord teilen sich mit dem Tal den Speicher.
     Ein Ticket braucht es dort nicht.
- Die Wände der Klamm zeigen aus der Nähe **facettiertes Dreiecksschattieren**.
  Aus dem Fahrbetrieb heraus fällt es nicht auf, aus einer bodennahen
  Standaufnahme schon. Nicht untersucht.

---

## 10. Verlauf

Die Historie der Kachelseite hängt seit dem Umzug über einen
Zusammenführungs-Commit an `main` (`git log def8f43`); die Commit-Nummern
des Tals sind dabei gleich geblieben.

```
b2c6d69  Seltene Tiere: Schneehase, Schneehuehner, Fuchs (Merge)
68aceb9  Kabelsee: Sammeln zaehlt am Ende in Prozent, Auswertung zaehlt vor (Merge)
bdf229d  Kabelsee: Abwechslung bei Tricks, Neustart am Handy (Merge)
d9bae55  Kabelsee: neue Wertung, Abzeichen, eigene Seite mit Menue (Merge)
1d9f926  Kabelsee: Sammeln ausserhalb der Kombo, Abzeichen, Grab loslassen, eigene Seite mit Menue
9656ed1  Kabelsee: vom Badesteg am Eissee in den Sommer (Merge)
f129842  Steg mit Kante, Ticket fuer den Kabelsee, Wertung und Hinweise am See
e963f65  Abtauchen bleibt, Steg ohne Schanze, Trickmeldung ohne Schleier
39a4402  Badesteg am Eissee: Countdown, Verwandlung, Kabelsee im Tal
ee24ba8  Kabelsee einsortieren: ein Repo, ein Kern, zwei Seiten
4c7babe  Kabelsee mit seiner Geschichte hereinholen (Subtree)
9e19c9f  Ferne Bergkette: zwei Grate, die sich im Himmel aufloesen (Merge)
e298036  Rohrpost verschickt: Kapseln, Maulwurf zum Funkmast, Vorschau im Eis (Merge)
6c5cb7d  Stationen mit Auftritt: Stechuhr, Depot und Loeschzug zoomen heran (Merge)
225c7c1  Oberflaeche ohne Pillen: Frost, Leuchtfeld, Register, Stempelheft (Merge)
be201b3  Auswahl nebeneinander mit Leuchtfeld, keine Linien mehr zum Anklicken
f670e31  Farbwort, antippbare Stationen, Register, Stempelheft, Fenster ohne Kaestchen
d0e551b  Frost statt Pillen: Anzeigen ueber dem Tal ohne Behaelter
098f9df  R zum Slalom-Start nur bei eingeblendeter Zeit
2b284bf  R im Slalom fuehrt zum Slalom-Start
459c2d5  Symbole: Schneeflocke im Tab, Skifahrer auf dem Homescreen
9887de5  Linkliste fuer alle ohne WebGL oder JavaScript
f84b84f  beta.veerka.mp geloescht, Runden gehen direkt auf main
984dd9c  Das Skital wird veerka.mp (#1, Merge auf GitHub)
38da8fd  Das Skital loest die Kachelseite auf veerka.mp ab (Merge)
711bee8  Dokumentation fuer veerka.mp: README, Uebergabe, CLAUDE.md
ee6f87a  Seite heisst wieder Julian Veerkamp
b41208f  Worker aufgeteilt, www-Umleitung, Betrieb auf veerka.mp vorbereitet
93aab7c  Aufraeumen: Menues, Anlagen und Bereiche in eigene Ordner
6a4679f  Ruckler auf Retina: Schneerelief aus Rauschtextur, 4,2 Mio. Pixel
5ef97dc  Ruckler behoben, Video aus der gefrorenen Quelle entfernt
f208498  Kleiner Sendeturm links hinter der gefrorenen Quelle
56ca9ab  Bach wieder entfernt, zurueck auf vor-fluss
44010bd  Bach wie der See: beleuchtet, ausgefranst, breiter
1e0a99e  Gefrorener Bach vom Gebirgsrand in die gefrorene Quelle
00c2813  Gefrorene Quelle: erst ab dem See sichtbar, Pille vor dem Eis, ohne Schleier
fefc225  Gefrorene Quelle gross, im Felsrahmen, klar vom See aus
596e0e5  Gefrorene Quelle: laufende Broadcast-Sendung im Eis am See
e9aa98a  Bestenliste: jede Zeit erlaubt, Angebot nur bei neuer Bestzeit
885762b  Bestenliste nur fuer Zeiten unter 5 Sekunden
23abd92  Slalom-Bestenliste mit Worker und D1
76c527f  Drohnen-Rundflug mit Ticket von der Skikasse
50f83d6  Ski gelbgruen statt gruen
356771b  Ski gruen, Gold nur mit vollem Pistenpass
2dcbc33  Pistenpass verschlankt: Erkundet, Medaillen, acht Abzeichen
14c573f  Pistenpass: Abzeichen fuers Finden und Koennen, goldene Ski
90c450a  Wegweiser auf Federfuss
4defffc  Ski mittig unter die Bindung
d7621fa  Slalom: Medaillen 3,90 / 4,20 / 4,50
6e37e07  Tellerlift wieder wie vorher, nur ohne Flackern
9d2bf4d  Wegweiser: Pfeile gerade statt schraeg
25bb595  Leuchtschleier nur noch in 20 m um den Start
d187faf  Tellerlift: Teller nicht mehr im Fahrer
8434c9f  Hanghaltung sachter, bergauf gar nicht
772b26b  Abfahrtshocke, Kommaform am Hang, Pflug beim Bremsen
047d51d  Panoramatafel 1,2 m nach rechts
0e7217d  Wegweiser aus dem Kinderland an den Karriereweg
58c16e7  Pfeiltafeln, Lawinenwarnstufe des Tages, leisere Schleier
4b59df2  Moderne Markierungen, Leuchtschleier, Esc zurueck in die Uebersicht
d95967a  Uebersicht fuer Nichtspieler, R zum Start, Zaun, Lawinenschutz
bea0c1b  Werkstatt hangab, Karte scrollt unter der Maus nicht zurueck
46fd15d  Werkstatt naeher am Start, Loeschzug am Waldrand
7edb46f  Slalom: vier Tore streng im Wechsel
2423356  LinkedIn vorn, Slalom, Lenkrad auf der Nordabfahrt, Steg eben
cf0e3cf  Kontaktposten, Stechuhr hinter die Abkuerzung, Seebank, Tastatur
24841cc  Talkarte aus der Welt gemalt, Schnellreise-Menue
debe2c1  Fenster im Glas, toter Solana-Ersatzknoten entfernt
69349de  Hosting auf beta.veerka.mp
7845cc0  Aufraeumen, Hosting vorbereitet
805b372  Enter statt Ziffern: Glas, Heranzoomen, Safari-Fix, Handymodus
493ad64  Wegenetz, Landschaft, Huettenensemble und Seebucht
b3fcf57  Nordabfahrt ueber die Rueckseite des Berges (Merge, --no-ff)
a7fa99a  Uebergabe: richtige Commit-Nummer im Verlauf
4a92a7a  Steg auf das Gelaende gelegt, zweiter Gipfel weg, Tor ohne Namen
f3e3591  Klamm mit Holzsteg auf der Nordabfahrt
2769ab9  Rueckseite ausgestalten: Wald, Grat, Felsriegel, Wildspuren
6f1a356  Startbogen und Verfolgerkamera auf der Nordabfahrt
bbea97d  Rueckseite des Berges: Nordkar und Trasse der neuen Abfahrt
d40ba74  Uebergabe: HANDOVER.md und CLAUDE.md
112902f  Ton wieder entfernt
00075fe  Ton: kein Wind mehr, Stille im Stand, Schnee im Mittenband
c218775  Sounddesign: Schneeteppich, Landung, Klopfen, Tonleiter
02c0f85  Echte Links von veerka.mp, ihre drei Fenster, Stationskarte als Pistenschild
f0ff74a  Umkippbare Pistenstangen, Auswahl an der Werkstatt, Kanone an der Piste
870d8dc  Umstossbare Fackeln, Stechuhr am Tools-Weg, mehr Airtime
```

Commits sind deutsch, erklären das Warum und nennen gemessene Zahlen. Sie enden
mit `Co-Authored-By:`-Zeile des jeweiligen Modells.
