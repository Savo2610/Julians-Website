import * as THREE from 'three'
import { WORLD, COLORS } from '../config.js'
import { terrainHeight, lakeDistance, islandDistance, PLAZA } from './heightfield.js'
import { fbm } from '../../core/noise.js'
import { makeRng } from '../../core/rng.js'

// Das Gelaende in 5x5 Kacheln in Weltkoordinaten. Die Farbe steckt in den
// Ecken: Sand am Wasser, Wiese, dunklere Wiese in Senken, Fels an steilen
// Flanken. Unter Wasser geht der Sand in Schlick ueber, den man durch das
// flache Wasser am Ufer noch sieht.

const smooth = THREE.MathUtils.smoothstep
const CHUNKS = 5
const GRASS_NOISE = 256

function grassNoiseTexture() {
  const rng = makeRng(7331)
  const data = new Uint8Array(GRASS_NOISE * GRASS_NOISE)
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(rng() * 256)
  const t = new THREE.DataTexture(data, GRASS_NOISE, GRASS_NOISE, THREE.RedFormat, THREE.UnsignedByteType)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

// pause: im Tal wird der See waehrend des Countdowns gebaut. Pass 1 wertet
// terrainHeight() genau einmal je Ecke aus, Normalen kommen per zentraler
// Differenz aus dem Gitter (spart 580 000 Aufrufe von terrainHeight()).
async function buildChunks(material, pause) {
  const { size, segments } = WORLD
  const half = size / 2
  const step = size / segments
  const side = segments + 1
  const count = side * side

  const heights = new Float32Array(count)
  for (let iz = 0; iz < side; iz++) {
    if (pause) await pause()
    const z = -half + iz * step
    const row = iz * side
    for (let ix = 0; ix < side; ix++) {
      heights[row + ix] = terrainHeight(-half + ix * step, z)
    }
  }

  const allNormals = new Float32Array(count * 3)
  const allColors = new Float32Array(count * 3)

  const grass = new THREE.Color(COLORS.grass)
  const grassDark = new THREE.Color(COLORS.grassDark)
  const meadow = new THREE.Color(COLORS.meadow)
  const sand = new THREE.Color(COLORS.sand)
  const sandWet = new THREE.Color(COLORS.sandWet)
  const rock = new THREE.Color(COLORS.rock)
  const path = new THREE.Color(COLORS.path)
  const silt = new THREE.Color(0x8f9a6e)
  const tmp = new THREE.Color()

  for (let iz = 0; iz < side; iz++) {
    if (pause) await pause()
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
      const p = idx * 3
      const y = heights[idx]

      const nx = (heights[row + ix0] - heights[row + ix1]) / dxSpan
      const nz = (heights[row0 + ix] - heights[row1 + ix]) / dzSpan
      const invLen = 1 / Math.sqrt(nx * nx + 1 + nz * nz)
      const nY = invLen
      allNormals[p] = nx * invLen
      allNormals[p + 1] = nY
      allNormals[p + 2] = nz * invLen

      const steep = 1 - nY
      const nBig = fbm(x * 0.03 + 5, z * 0.03 - 2, 3)
      const nSmall = fbm(x * 0.21, z * 0.21, 2)

      // Wiese: zwei Gruentoene und helle, fast gelbe Flecken, damit es nicht
      // wie ein Golfplatz aussieht.
      tmp.copy(grass).lerp(grassDark, smooth(nBig, 0.45, 0.72) * 0.8)
      tmp.lerp(meadow, smooth(nSmall + nBig * 0.4, 0.62, 0.9) * 0.55)

      // Sandsaum: breiter, wo das Rauschen es will, und immer am Wasser.
      // Abstand zum naechsten Ufer: am Festland zum See, auf der Insel zu
      // ihrem eigenen Rand. (Auf der Insel ist lakeDistance positiv – die
      // Insel liegt ja im See – und hatte sie ganz zu Strand gemacht.)
      const ld = lakeDistance(x, z)
      const shore = ld < 0 ? -ld : islandDistance(x, z)
      const beachWidth = 2.5 + nBig * 7
      const beach = 1 - smooth(shore, beachWidth * 0.6, beachWidth)
      tmp.lerp(sand, beach * (y < 1.6 ? 1 : 0.3))

      // Platz vor der Station: festgetretener Kies.
      const pdx = x - PLAZA.x, pdz = z - PLAZA.z
      const pd = Math.sqrt(pdx * pdx + pdz * pdz)
      tmp.lerp(path, (1 - smooth(pd, PLAZA.radius * 0.5, PLAZA.radius * 0.8)) * 0.85)

      tmp.lerp(rock, smooth(steep, 0.22, 0.5) * 0.9)

      // Unter Wasser: nasser Sand, in der Tiefe Schlick.
      if (y < 0.05) {
        tmp.copy(sandWet).lerp(silt, smooth(-y, 0.4, 2.2))
      }

      allColors[p] = tmp.r
      allColors[p + 1] = tmp.g
      allColors[p + 2] = tmp.b
    }
  }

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
  const vCount = chunkSide * chunkSide

  for (let cz = 0; cz < CHUNKS; cz++) {
    const zStart = cz * chunkSegs
    for (let cx = 0; cx < CHUNKS; cx++) {
      const xStart = cx * chunkSegs
      const positions = new Float32Array(vCount * 3)
      const normals = new Float32Array(vCount * 3)
      const colors = new Float32Array(vCount * 3)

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
          dst++
        }
      }

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.setIndex(indexAttr)
      geo.computeBoundingSphere()

      const mesh = new THREE.Mesh(geo, material)
      mesh.receiveShadow = true
      mesh.name = 'terrain'
      group.add(mesh)
    }
  }

  return group
}

export async function createTerrain(scene, { pause = null } = {}) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  })
  const uNoise = { value: grassNoiseTexture() }
  // Feines Korn in der Wiese aus einer Rauschtextur statt sin()-Hash je Pixel.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassNoise = uNoise
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrainPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTerrainPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        uniform sampler2D uGrassNoise;
        varying vec3 vTerrainPos;
        float tNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return texture2D(uGrassNoise, (i + f + 0.5) / ${GRASS_NOISE}.0).r;
        }
      `)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        {
          float land = smoothstep(0.0, 0.6, vTerrainPos.y);
          if (land > 0.0) {
            float g = tNoise(vTerrainPos.xz * 1.7) * 0.6 + tNoise(vTerrainPos.xz * 5.3) * 0.4;
            diffuseColor.rgb *= mix(1.0, 0.9 + g * 0.2, land);
          }
        }
      `)
  }
  const group = await buildChunks(material, pause)
  scene.add(group)
  return group
}
