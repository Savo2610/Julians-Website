import * as THREE from 'three'
import { isSnowSurface } from './surfaces.js'
import { pathPreparation } from './paths.js'
import { WORLD, TRAIL, COLORS } from '../config.js'
import { terrainHeight } from './heightfield.js'
import { makeRng } from '../core/rng.js'

// Vorberechnete Gradienten-Textur fuer das Schneerelief: ersetzt 18
// Texturzugriffe (3x snowRelief mit je 2x 3-Oktaven-FBM) durch genau 2
// Zugriffe pro Pixel (gemessen: Gelaende-Shader ~3 ms schneller auf Retina).
// R/G tragen den Drift-Gradienten (feiner Schritt), B/A den Koernungs-
// Gradienten (Schritt 0,42 * 1,6 = 0,672 wie im urspruenglichen Shader).
const RELIEF_TEX = 256
const RELIEF_PERIOD = 16
const RELIEF_RANGE = 4.0

function reliefTexture() {
  const rng = makeRng(4711)
  const grid = new Float32Array(RELIEF_PERIOD * RELIEF_PERIOD)
  for (let i = 0; i < grid.length; i++) grid[i] = rng()

  const samplePeriodic = (u, v, period) => {
    const iu = Math.floor(u)
    const iv = Math.floor(v)
    let fu = u - iu
    let fv = v - iv
    fu = fu * fu * (3 - 2 * fu)
    fv = fv * fv * (3 - 2 * fv)
    const x0 = ((iu % period) + period) % period
    const y0 = ((iv % period) + period) % period
    const x1 = (x0 + 1) % period
    const y1 = (y0 + 1) % period
    const a = grid[y0 * period + x0]
    const b = grid[y0 * period + x1]
    const c = grid[y1 * period + x0]
    const d = grid[y1 * period + x1]
    return (a + (b - a) * fu) + ((c + (d - c) * fu) - (a + (b - a) * fu)) * fv
  }

  // Drei Oktaven auf dem periodischen Gitter (Faktor 1, 2, 4 -> nahtlos kachelbar).
  const fbmPeriodic = (u, v) =>
    samplePeriodic(u, v, RELIEF_PERIOD) * 0.5 +
    samplePeriodic(u * 2 + 5.3, v * 2 + 11.7, RELIEF_PERIOD) * 0.25 +
    samplePeriodic(u * 4 + 13.1, v * 4 + 3.7, RELIEF_PERIOD) * 0.125

  const data = new Uint8Array(RELIEF_TEX * RELIEF_TEX * 4)
  const enc = (g) => Math.max(0, Math.min(255, Math.round((g / RELIEF_RANGE + 0.5) * 255)))
  const eDrift = 0.08
  const eGrain = 0.42 * 1.6

  for (let iy = 0; iy < RELIEF_TEX; iy++) {
    const v = (iy / RELIEF_TEX) * RELIEF_PERIOD
    for (let ix = 0; ix < RELIEF_TEX; ix++) {
      const u = (ix / RELIEF_TEX) * RELIEF_PERIOD
      const h0 = fbmPeriodic(u, v)
      const gdu = (fbmPeriodic(u + eDrift, v) - h0) / eDrift
      const gdv = (fbmPeriodic(u, v + eDrift) - h0) / eDrift
      const ggu = (fbmPeriodic(u + eGrain, v) - h0) / eGrain
      const ggv = (fbmPeriodic(u, v + eGrain) - h0) / eGrain
      const o = (iy * RELIEF_TEX + ix) * 4
      data[o] = enc(gdu)
      data[o + 1] = enc(gdv)
      data[o + 2] = enc(ggu)
      data[o + 3] = enc(ggv)
    }
  }

  const t = new THREE.DataTexture(data, RELIEF_TEX, RELIEF_TEX, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

// Das Terrain-Mesh wird direkt in Weltkoordinaten gebaut (kein Rotieren eines
// Planes), damit object space == world space gilt. Aufgeteilt in 8x8 Kacheln
// (je 56x56 Segmente = 6 272 Dreiecke), damit Three.js alles ausserhalb des
// Kamerakegels ausblendet: statt 401 408 Dreiecken und ueber einer Million
// Vertex-Texturzugriffen werden nur ~55–75 k Dreiecke pro Bild gezeichnet.
const CHUNKS = 8

function buildChunks(material) {
  const { size, segments } = WORLD
  const half = size / 2
  const step = size / segments
  const side = segments + 1
  const count = side * side

  // Pass 1: Hoehenfeld genau einmal pro Ecke auswerten. Vorher rief
  // terrainNormal() terrainHeight() viermal zusaetzlich auf (806 000 Aufrufe,
  // 530 ms Startzeit); zentrale Differenzen auf dem fertigen Gitter liefern
  // dieselben Normalen in ~2 ms.
  const heights = new Float32Array(count)
  for (let iz = 0; iz < side; iz++) {
    const z = -half + iz * step
    const row = iz * side
    for (let ix = 0; ix < side; ix++) {
      heights[row + ix] = terrainHeight(-half + ix * step, z)
    }
  }

  // Pass 2: Normalen, Farben, Praeparierung und Schneemasken auf dem Gitter.
  const allNormals = new Float32Array(count * 3)
  const allColors = new Float32Array(count * 3)
  const allPrep = new Float32Array(count)
  const allSnow = new Float32Array(count)

  const snowLit = new THREE.Color(COLORS.snowLit)
  const snowShade = new THREE.Color(COLORS.snowShade)
  const rock = new THREE.Color(COLORS.rock)
  const prepared = new THREE.Color(0xc5dce5)
  const tmp = new THREE.Color()

  for (let iz = 0; iz < side; iz++) {
    const z = -half + iz * step
    const iz0 = iz > 0 ? iz - 1 : 0
    const iz1 = iz < segments ? iz + 1 : segments
    const dzSpan = (iz1 - iz0) * step
    const row = iz * side
    const row0 = iz0 * side
    const row1 = iz1 * side

    for (let ix = 0; ix < side; ix++) {
      const x = -half + ix * step
      const ix0 = ix > 0 ? ix - 1 : 0
      const ix1 = ix < segments ? ix + 1 : segments
      const dxSpan = (ix1 - ix0) * step

      const idx = row + ix
      const p3 = idx * 3

      const nx = (heights[row + ix0] - heights[row + ix1]) / dxSpan
      const nz = (heights[row0 + ix] - heights[row1 + ix]) / dzSpan
      const invLen = 1 / Math.sqrt(nx * nx + 1 + nz * nz)
      const nX = nx * invLen
      const nY = invLen
      const nZ = nz * invLen
      allNormals[p3] = nX
      allNormals[p3 + 1] = nY
      allNormals[p3 + 2] = nZ

      allSnow[idx] = isSnowSurface(x, z, 1) ? 1 : 0

      // Steilheit: 0 = flach, 1 = senkrecht.
      const steep = 1 - nY
      // Auf steilen Flanken blitzt Fels durch, in Senken wird der Schnee kuehler.
      const rockMix = THREE.MathUtils.smoothstep(steep, 0.28, 0.62)
      const shadeMix = THREE.MathUtils.smoothstep(steep, 0.02, 0.3) * 0.55
      tmp.copy(snowLit).lerp(snowShade, shadeMix).lerp(rock, rockMix * 0.85)
      // Ein gemeinsamer kuehler Schneeton verbindet die Stationen. Auf steilen
      // Flanken bleibt der Fels sichtbar, damit die Wege kein Relief kaschieren.
      const groomed = pathPreparation(x, z) * (1 - rockMix)
      allPrep[idx] = groomed
      tmp.lerp(prepared, groomed * 0.6)
      allColors[p3] = tmp.r
      allColors[p3 + 1] = tmp.g
      allColors[p3 + 2] = tmp.b
    }
  }

  // Gemeinsamer Index-Puffer fuer alle 64 Kacheln (3 249 Ecken -> Uint16).
  const chunkSegs = segments / CHUNKS
  const chunkSide = chunkSegs + 1
  const sharedIndices = new Uint16Array(chunkSegs * chunkSegs * 6)
  let ii = 0
  for (let iz = 0; iz < chunkSegs; iz++) {
    for (let ix = 0; ix < chunkSegs; ix++) {
      const a = iz * chunkSide + ix
      const b = a + 1
      const d = a + chunkSide
      const e = d + 1
      sharedIndices[ii++] = a
      sharedIndices[ii++] = d
      sharedIndices[ii++] = b
      sharedIndices[ii++] = b
      sharedIndices[ii++] = d
      sharedIndices[ii++] = e
    }
  }
  const indexAttr = new THREE.BufferAttribute(sharedIndices, 1)

  const group = new THREE.Group()
  group.name = 'terrain'
  group.material = material

  const vCount = chunkSide * chunkSide
  for (let cz = 0; cz < CHUNKS; cz++) {
    const zStart = cz * chunkSegs
    for (let cx = 0; cx < CHUNKS; cx++) {
      const xStart = cx * chunkSegs
      const positions = new Float32Array(vCount * 3)
      const normals = new Float32Array(vCount * 3)
      const colors = new Float32Array(vCount * 3)
      const preparation = new Float32Array(vCount)
      const snowSurface = new Float32Array(vCount)

      let dst = 0
      for (let lz = 0; lz < chunkSide; lz++) {
        const gz = zStart + lz
        const z = -half + gz * step
        const gRow = gz * side
        for (let lx = 0; lx < chunkSide; lx++) {
          const gx = xStart + lx
          const gIdx = gRow + gx
          const g3 = gIdx * 3
          const d3 = dst * 3
          positions[d3] = -half + gx * step
          positions[d3 + 1] = heights[gIdx]
          positions[d3 + 2] = z
          normals[d3] = allNormals[g3]
          normals[d3 + 1] = allNormals[g3 + 1]
          normals[d3 + 2] = allNormals[g3 + 2]
          colors[d3] = allColors[g3]
          colors[d3 + 1] = allColors[g3 + 1]
          colors[d3 + 2] = allColors[g3 + 2]
          preparation[dst] = allPrep[gIdx]
          snowSurface[dst] = allSnow[gIdx]
          dst++
        }
      }

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('snowSurface', new THREE.BufferAttribute(snowSurface, 1))
      geo.setAttribute('preparation', new THREE.BufferAttribute(preparation, 1))
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.setIndex(indexAttr)
      geo.computeBoundingSphere()
      // Sicherheitszuschlag fuer die Spurverformung im Vertex-Shader.
      geo.boundingSphere.radius += TRAIL.depth + TRAIL.rimHeight

      const mesh = new THREE.Mesh(geo, material)
      mesh.receiveShadow = true
      mesh.castShadow = false
      mesh.name = 'terrain'
      group.add(mesh)
    }
  }

  return group
}

function patchMaterial(material, trailTexture) {
  const uniforms = {
    uTrail: { value: trailTexture },
    uWorldSize: { value: WORLD.size },
    uDepth: { value: TRAIL.depth },
    uRim: { value: TRAIL.rimHeight },
    uRelief: { value: reliefTexture() },
  }
  material.userData.uniforms = uniforms

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float preparation;
        attribute float snowSurface;
        uniform sampler2D uTrail;
        uniform float uWorldSize;
        uniform float uDepth;
        uniform float uRim;
        varying vec2 vTerrainXZ;
        varying float vPreparation;

        // Rille eindruecken, am Rand den verdraengten Schnee aufwerfen.
        float trailDisplace(vec2 world) {
          vec2 uv = world / uWorldSize + 0.5;
          vec4 t = texture2D(uTrail, uv);
          return (-uDepth * t.r + uRim * max(0.0, t.g - t.r)) * snowSurface;
        }
      `,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        #include <beginnormal_vertex>
        {
          float e = uWorldSize / 900.0;
          float dx = trailDisplace(position.xz + vec2(e, 0.0)) - trailDisplace(position.xz - vec2(e, 0.0));
          float dz = trailDisplace(position.xz + vec2(0.0, e)) - trailDisplace(position.xz - vec2(0.0, e));
          objectNormal = normalize(objectNormal + vec3(-dx, 0.0, -dz) / (2.0 * e));
        }
      `,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        transformed.y += trailDisplace(position.xz);
        vTerrainXZ = position.xz;
        vPreparation = preparation;
      `,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform sampler2D uTrail;
        uniform float uWorldSize;
        uniform float uDepth;
        uniform float uRim;
        uniform sampler2D uRelief;
        varying vec2 vTerrainXZ;
        varying float vPreparation;

        float snowHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
      `,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        // Spurkarte genau einmal pro Pixel lesen (vorher dreimal: Farbe,
        // Rauheit und Normale).
        vec4 trailSample = texture2D(uTrail, vTerrainXZ / uWorldSize + 0.5);
        {
          // Frisch aufgeworfener Schnee am Spurrand ist heller als der Rest.
          float rim = max(0.0, trailSample.g - trailSample.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.81, 0.98), trailSample.r * 0.85);
          diffuseColor.rgb += rim * 0.06;
          // In den Schnee geschriebene Zeichen: deutlich dunkler, damit sie
          // auch aus der Distanz lesbar bleiben.
          // Kraeftiger als vorher (0.46/0.55/0.76): mit weniger Relief traegt
          // die Farbe die Lesbarkeit allein.
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.3, 0.42, 0.72), trailSample.b * 0.95);
        }
      `,
      )
      // In der Rille ist der Schnee verdichtet und glaenzt etwas mehr.
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.42, trailSample.r);
      `,
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `
        #include <normal_fragment_begin>
        {
          vec2 wp = vTerrainXZ;
          // Kettenregel auf die vorberechnete Gradiententextur: 2 Zugriffe
          // statt 18 (3x 2x 3-Oktaven-FBM).
          vec2 gd = (texture2D(uRelief, vec2(wp.x * 0.16 + wp.y * 0.05, wp.y * 0.42) / ${RELIEF_PERIOD}.0).rg - 0.5) * ${RELIEF_RANGE.toFixed(1)};
          vec2 gg = (texture2D(uRelief, (wp * 1.6 + 17.0) / ${RELIEF_PERIOD}.0).ba - 0.5) * ${RELIEF_RANGE.toFixed(1)};
          float dhdx = gd.x * (0.16 * 0.34) + gg.x * (1.6 * 0.10);
          float dhdz = (gd.x * 0.05 + gd.y * 0.42) * 0.34 + gg.y * (1.6 * 0.10);
          vec3 bump = normalize(vec3(-dhdx, 1.0, -dhdz));
          // Innerhalb der Spur ist der Schnee glattgedrueckt.
          // Schrift (Blau) gilt ebenfalls als glatt: das Wind-Relief liess
          // die Buchstaben im frischen Schnee ausfransen.
          float packed = max(trailSample.r, trailSample.b);
          vec3 rough = normalize(normal + (bump - vec3(0.0, 1.0, 0.0)) * 1.35);
          normal = normalize(mix(rough, normal, max(packed * 0.8, vPreparation * 0.94)));
        }
      `,
      )
      .replace(
        '#include <dithering_fragment>',
        /* glsl */ `
        #include <dithering_fragment>
        {
          // Eiskristalle: einzelne Pixel, die nur unter bestimmten Winkeln
          // aufblitzen. Nur 1,4 % der Zellen koennen ueberhaupt funkeln – der
          // teure pow(..., 220) laeuft nur noch dort.
          vec2 cell = floor(vTerrainXZ * 46.0);
          float rnd = snowHash(cell);
          if (rnd > 0.986) {
            float facet = snowHash(cell + 7.3);
            vec3 V = normalize(vViewPosition);
            float align = pow(max(dot(normalize(normal), normalize(V + vec3(facet - 0.5, 1.0, rnd - 0.5))), 0.0), 220.0);
            gl_FragColor.rgb += vec3(0.9, 0.95, 1.0) * align * 2.2;
          }
        }
      `,
      )
  }

  // Erzwingt einen eigenen Programm-Cache-Eintrag.
  material.customProgramCacheKey = () => 'snow-terrain-v7'
  return material
}

export function createTerrain(trailTexture) {
  const material = patchMaterial(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.6,
    }),
    trailTexture,
  )

  return buildChunks(material)
}
