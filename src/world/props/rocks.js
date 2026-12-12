import * as THREE from 'three'
import { assemble, vertexColorMaterial, snowDust, jitter } from '../../core/geometry.js'
import { COLORS, WORLD } from '../../config.js'
import { makeRng } from '../../core/rng.js'

// Findlinge: verzogene Ikosaeder mit Schneeauflage auf den Oberseiten.

function rockGeometry(rng, blobs = 3) {
  // Findlinge aus mehreren ineinandergeschobenen, verzogenen Kugeln. Das gibt
  // rundliche Formen mit zerklueftetem Uebergang – deutlich naeher an echtem
  // Gestein als ein einzelnes verzerrtes Ikosaeder.
  const parts = []
  for (let i = 0; i < blobs; i++) {
    // Ikosaeder ist seit r185 schon ohne Index (240 Ecken, je Facette
    // eigene) – toNonIndexed() gab nur sich selbst zurueck und warnte.
    const geo = new THREE.IcosahedronGeometry(1, 1)
    jitter(geo, 0.34, rng)
    const sx = 0.7 + rng() * 0.65
    const sy = 0.55 + rng() * 0.45
    const sz = 0.7 + rng() * 0.65
    const spread = i === 0 ? 0 : 0.55
    parts.push({
      geo,
      color: COLORS.rock,
      scale: [sx, sy, sz],
      rotation: [rng() * 3, rng() * 3, rng() * 3],
      position: [(rng() - 0.5) * spread, (rng() - 0.5) * spread * 0.5, (rng() - 0.5) * spread],
    })
  }
  const merged = assemble(parts)
  // Nur die deutlich nach oben zeigenden Flaechen bekommen Schnee, sonst
  // verschwindet der Fels komplett im Weiss.
  snowDust(merged, 0.8, 0.55)
  return merged
}

export function createRocks(world, placements, seed = 4711) {
  const rng = makeRng(seed)
  const variants = [rockGeometry(rng, 3), rockGeometry(rng, 2), rockGeometry(rng, 4)]
  const material = vertexColorMaterial({ roughness: 0.95 })
  const groups = variants.map(() => [])
  placements.forEach((p, i) => groups[(p.variant ?? i) % variants.length].push(p))

  const dummy = new THREE.Object3D()
  const meshes = []

  const GRID = 4
  const half = WORLD.size * 0.5
  const cell = WORLD.size / GRID

  variants.forEach((geo, vi) => {
    const list = groups[vi]
    if (!list.length) return
    geo.computeBoundingBox()
    const topY = geo.boundingBox.max.y

    const buckets = list.length > 32 ? new Map() : new Map([[0, list]])
    if (list.length > 32) {
      for (const p of list) {
        const cx = Math.max(0, Math.min(GRID - 1, Math.floor((p.x + half) / cell)))
        const cz = Math.max(0, Math.min(GRID - 1, Math.floor((p.z + half) / cell)))
        const key = cz * GRID + cx
        let arr = buckets.get(key)
        if (!arr) buckets.set(key, (arr = []))
        arr.push(p)
      }
    }

    for (const sub of buckets.values()) {
      const mesh = new THREE.InstancedMesh(geo, material, sub.length)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
      sub.forEach((p, i) => {
        const s = p.scale
        const h = world.heightAt(p.x, p.z)
        // Knapp zur Haelfte eingegraben – so schwebt auch am Hang nichts.
        dummy.position.set(p.x, h - s * 0.46, p.z)
        dummy.rotation.set((p.tilt || 0) * 0.25, p.rotation, (p.tilt || 0) * 0.2)
        dummy.scale.set(s * (p.stretch || 1), s * 0.86, s)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        // Die Blob-Form ragt weiter als der Grundradius – lieber grosszuegig,
        // sonst steckt man optisch im Fels. Die Hoehe ist die der Kuppe ueber
        // dem Boden: die meisten Steine ragen 0,3 bis 0,9 m auf und lassen sich
        // mit der Leertaste ueberspringen (Scheitel 1,14 m).
        world.addCollider(p.x, p.z, s * 1.02 * (p.stretch || 1), null, Math.max(0.2, topY * s * 0.86 - s * 0.46))
        // Die Kuppe in Weltkoordinaten: darauf stellt sich der Steinbock.
        p.top = h - s * 0.46 + topY * s * 0.86
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      meshes.push(mesh)
      world.scene.add(mesh)
    }
  })
  return meshes
}

// Ein grosser, einzeln gesetzter Fels – z.B. als Landmarke oder Sprungfelsen.
export function createBoulder(seed, scale = 3) {
  const rng = makeRng(seed)
  const geo = rockGeometry(rng, 4)
  geo.scale(scale, scale * 0.8, scale)
  const mesh = new THREE.Mesh(geo, vertexColorMaterial({ roughness: 0.95 }))
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
