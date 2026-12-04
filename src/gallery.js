import { mountWorkshops } from './workshopScene.js'
import { workshops, reach } from './workshops.js'
import { sculpture } from './sculptures.js'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { eras, exhibits } from './data.js'
import { art, eraArt, exhibitArt } from './visuals.js'
import { showVisitors } from './coop/visitors.js'

const places = [
  [0, -20],
  [-20, 0],
  [20, 0],
  [0, 20],
]
function labelTexture(title, small) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 176
  const g = c.getContext('2d')
  g.fillStyle = '#111819'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#d6ac74'
  g.fillRect(16, 24, 3, 125)
  g.font = '22px sans-serif'
  g.fillText(small, 49, 55)
  g.fillStyle = '#fff6e7'
  g.font = '48px sans-serif'
  g.fillText(title, 46, 125, 935)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
function mesh(geo, mat, group, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  group.add(m)
  return m
}
export function mountGallery(
  canvas,
  {
    era,
    arrival,
    room,
    restored,
    onRoom,
    onUse,
    onTask,
    onReach,
    onMiss,
    onAim,
    onPause,
    onFailure,
    party,
  },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: devicePixelRatio < 2,
    alpha: false,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, innerWidth < 700 ? 1.45 : 1.7),
  )
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.17
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(65, 1, 0.08, 95)
  const visitors = party ? showVisitors(scene, party, era) : null
  scene.background = new THREE.Color('#152024')
  scene.fog = new THREE.FogExp2('#253032', 0.017)
  const pmrem = new THREE.PMREMGenerator(renderer),
    studio = new RoomEnvironment()
  const reflection = pmrem.fromScene(studio, 0.035)
  scene.environment = reflection.texture
  scene.environmentIntensity = 0.76
  studio.dispose()
  pmrem.dispose()
  const accent = arrival ? '#efb269' : eras[era].color
  const light = new THREE.HemisphereLight('#e8f0f3', '#7b6857', 1.65)
  scene.add(light)
  const key = new THREE.DirectionalLight('#ffdfab', 2.6)
  key.position.set(-5, 12, 4)
  scene.add(key)
  const rim = new THREE.DirectionalLight('#85ccda', 1.45)
  rim.position.set(4, 5, -7)
  scene.add(rim)
  const materials = new Set(),
    textures = new Set(),
    geos = new Set(),
    batches = new Map(),
    animated = [],
    targets = [],
    desks = [],
    energy = []
  let active = true,
    disposed = false,
    raf = 0,
    yaw = 0,
    pitch = 0,
    zone = -1,
    walking = 0,
    previous = 0,
    phase = 0,
    reduced = false
  const material = (color, roughness = 0.65, metalness = 0.15) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    materials.add(m)
    return m
  }
  const black = material('#182022'),
    wall = material(['#43443e', '#3b494b', '#4c555a', '#263b43'][era]),
    brass = material(
      arrival ? '#9edce7' : ['#a6804b', '#b9d9d7', '#e4ddc4', '#7953ba'][era],
      0.33,
      0.65,
    ),
    bronze = material(
      arrival ? '#405661' : ['#564738', '#304854', '#778289', '#343056'][era],
      0.5,
      0.5,
    ),
    silver = material('#a0abb0', 0.4, 0.65),
    blue = material('#345164'),
    white = material('#d1d1c2')
  const luminous = new THREE.MeshBasicMaterial({ color: accent }),
    amber = new THREE.MeshBasicMaterial({ color: '#ffcf77' })
  materials.add(luminous)
  materials.add(amber)
  const box = new THREE.BoxGeometry(1, 1, 1),
    cylinder = new THREE.CylinderGeometry(1, 1, 1, 32)
  const temp = new THREE.Object3D()
  // Brushed metal and patinated stone catch different parts of the rotunda lighting.
  const grain = document.createElement('canvas')
  grain.width = grain.height = 128
  const brush = grain.getContext('2d')
  brush.fillStyle = '#a39a87'
  brush.fillRect(0, 0, 128, 128)
  for (let j = 0; j < 420; j++) {
    const x = (j * 47) % 128,
      y = (j * 67) % 128
    brush.fillStyle = j % 3 ? '#b5a99260' : '#645f5745'
    brush.fillRect(x, y, 3 + (j % 51), 1)
  }
  const grainMap = new THREE.CanvasTexture(grain)
  grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping
  grainMap.repeat.set(3, 3)
  textures.add(grainMap)
  for (const m of [brass, bronze, silver]) {
    m.roughnessMap = grainMap
    m.bumpMap = grainMap
    m.bumpScale = 0.019
  }
  wall.bumpMap = grainMap
  wall.bumpScale = 0.032

  function block(x, y, z, w, h, d, mat = wall, angle = 0, shape = box) {
    temp.position.set(x, y, z)
    temp.rotation.set(0, angle, 0)
    temp.scale.set(w, h, d)
    temp.updateMatrix()
    const geom = shape.toNonIndexed()
    if (mat === wall || mat === ceiling) {
      const p = geom.attributes.position,
        n = geom.attributes.normal,
        uv = geom.attributes.uv
      for (let i = 0; i < p.count; i++) {
        const top = Math.abs(n.getY(i)) > 0.9,
          side = Math.abs(n.getX(i)) > 0.9
        const u = side ? (p.getZ(i) + 0.5) * d : (p.getX(i) + 0.5) * w
        const v = top ? (p.getZ(i) + 0.5) * d : (p.getY(i) + 0.5) * h
        uv.setXY(i, u / 3.7, v / (top ? 3.7 : 6.8))
      }
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(geom.applyMatrix4(temp.matrix))
  }
  function round(x, y, z, r, h, mat) {
    block(x, y, z, r, h, r, mat, 0, cylinder)
  }
  const surfaces = new THREE.TextureLoader()
  function surface(name) {
    const tex = surfaces.load(art(name))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = 4
    textures.add(tex)
    return tex
  }
  wall.map =
    arrival || era === 3
      ? null
      : surface(['boiserie', 'laiton', 'caisson'][era])
  wall.color.set(
    arrival ? '#354956' : ['#b29c7b', '#99bac0', '#e6ddd0', '#24203e'][era],
  )
  brass.map = surface('laiton')
  brass.color.set(
    arrival ? '#9edce7' : ['#f4d7a5', '#add4da', '#ddd7bc', '#9571da'][era],
  )
  bronze.map = brass.map
  const ceiling = material('#a0a9ac', 0.56, 0.28)
  ceiling.map = surface('caisson')
  const floorMap = surface('dallage')
  textures.add(floorMap)
  floorMap.repeat.set(13, 13)
  floorMap.anisotropy = 4
  const floor = material(
    arrival ? '#627681' : ['#ccab89', '#748b93', '#b1a898', '#585173'][era],
    0.54,
    0.23,
  )
  floor.map = floorMap
  const ground = mesh(new THREE.PlaneGeometry(58, 58), floor, scene)
  ground.rotation.x = -Math.PI / 2
  const poolMap = new Map(),
    loader = new THREE.TextureLoader()
  function panelImage(url) {
    if (!poolMap.has(url)) {
      const t = loader.load(url)
      t.colorSpace = THREE.SRGBColorSpace
      const m = new THREE.MeshBasicMaterial({ map: t, color: '#ddd9cd' })
      materials.add(m)
      textures.add(t)
      poolMap.set(url, m)
    }
    return poolMap.get(url)
  }
  function sign(g, title, sub, x, y, z, w) {
    const t = labelTexture(title, sub)
    textures.add(t)
    const m = new THREE.MeshBasicMaterial({ map: t })
    materials.add(m)
    mesh(new THREE.PlaneGeometry(w, (w * 176) / 1024), m, g, x, y, z)
  }
  // Each wing opens through its own bronze arch and ends in an individual exhibition room.
  for (let i = 0; i < 4; i++) {
    const a = [0, Math.PI / 2, -Math.PI / 2, Math.PI][i],
      cos = Math.cos(a),
      sin = Math.sin(a)
    function pos(x, z) {
      return [x * cos + z * sin, -x * sin + z * cos]
    }
    function b(x, y, z, w, h, d, m) {
      const [X, Z] = pos(x, z)
      block(X, y, Z, w, h, d, m, a)
    }
    for (const side of [-1, 1]) {
      b(side * 5.25, 3.7, -7.5, 4.5, 7.4, 0.45, wall)
      b(side * 3.1, 3.2, -9.9, 0.4, 6.4, 5.4, wall)
      b(side * 5.5, 3.5, -12.4, 5, 7, 0.35, wall)
      b(side * 8, 3.6, -19.5, 0.45, 7.2, 14.5, wall)
      b(side * 3.02, 2.6, -7.16, 0.3, 5.2, 0.7, brass)
      b(side * 3.08, 2.5, -6.79, 0.065, 4.9, 0.035, luminous)
      b(side * 3.0, 0.05, -9.5, 0.1, 0.05, 5, luminous)
      for (let j = 0; j < 3; j++) {
        b(side * 7.73, 3.6, -14.6 - j * 4, 0.48, 7.2, 0.5, bronze)
        b(side * 7.47, 3.6, -14.6 - j * 4, 0.055, 5.8, 0.09, luminous)
      }
      b(side * 5.8, 0.56, -19.6, 1.5, 1.12, 4.8, black)
      b(side * 5.8, 1.17, -19.6, 1.54, 0.07, 4.8, brass)
      const [deskX, deskZ] = pos(side * 5.8, -19.6),
        deskKind = side === -1 ? 'document' : 'reserve'
      const hit = mesh(
        new THREE.BoxGeometry(1.5, 1.65, 4.8),
        new THREE.MeshBasicMaterial({ visible: false }),
        scene,
        deskX,
        0.83,
        deskZ,
      )
      hit.rotation.y = a
      materials.add(hit.material)
      desks.push({ x: deskX, z: deskZ, kind: deskKind, id: era * 4 + i, hit })
      for (let n = 0; n < 3; n++) {
        b(side * 5.02, 0.58, -21.0 + n * 1.38, 0.08, 0.68, 1.19, bronze)
        b(side * 4.96, 0.69, -21.0 + n * 1.38, 0.07, 0.075, 0.39, brass)
      }
      for (let k = 0; k < 4; k++)
        b(
          side * 5.8,
          1.23 + k * 0.055,
          -19 + k * 0.27,
          0.75,
          0.055,
          0.58,
          k % 2 ? white : bronze,
        )
      for (let j = 0; j < 3; j++)
        b(side * (3.45 + j * 0.12), 5.85 - j * 0.18, -7.2, 1, 0.25, 0.7, bronze)
    }
    b(0, 6.5, -7.5, 15, 2, 0.65, wall)
    b(0, 5.46, -7.15, 7.4, 0.22, 0.6, brass)
    b(0, 3.6, -26.8, 16, 7.2, 0.6, wall)
    b(0, 3.9, -26.4, 10.5, 5.65, 0.18, brass)
    b(0, 6.97, -19.5, 15.8, 0.22, 14.5, ceiling)
    for (let j = 0; j < 5; j++) {
      b(0, 6.77, -13.3 - j * 2.9, 15.6, 0.24, 0.22, bronze)
      b(0, 6.62, -13.3 - j * 2.9, 4.4, 0.06, 0.14, luminous)
    }
    // Wall furniture and ceiling profiles follow the era of the collection.
    if (!arrival)
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const z = -13.6 - j * 2.2
          if (era === 0) {
            // wood-lined computer archive, CRTs and shelves
            b(side * 7.1, 2.1, z, 1.1, 3.9, 1.85, bronze)
            b(side * 6.49, 2.45, z, 0.15, 1.05, 1.28, black)
            b(side * 6.4, 2.48, z, 0.05, 0.78, 1.02, blue)
            b(side * 6.44, 1.2, z, 0.4, 0.11, 1.55, brass)
          } else if (era === 1) {
            // suspended gantries and coolant mains
            b(side * 5.8, 5.9, z, 3.6, 0.3, 0.34, silver)
            b(side * 7.35, 3.8, z, 0.36, 5.7, 0.36, white)
            b(side * 6.05, 5.48, z, 0.4, 0.4, 2.3, blue)
            b(side * 4.3, 5.54, z, 0.9, 0.1, 1.0, luminous)
          } else if (era === 2) {
            // ribbed pressure hull with oval portholes
            const [hx, hz] = pos(side * 7.42, z)
            const hatch = mesh(
              new THREE.TorusGeometry(1.02, 0.18, 8, 24),
              white,
              scene,
              hx,
              3.65,
              hz,
            )
            hatch.rotation.y = a + Math.PI / 2
            b(side * 7.48, 3.6, z, 0.16, 1.5, 1.5, black)
            b(side * 5.7, 6.2, z, 4, 0.55, 0.5, white)
          } else {
            // staggered crystalline fins and suspended data prisms
            const [hx, hz] = pos(side * (6.1 + (j % 2) * 0.55), z)
            const fin = mesh(
              new THREE.OctahedronGeometry(1),
              j % 2 ? brass : blue,
              scene,
              hx,
              3.4,
              hz,
            )
            fin.scale.set(0.48, 2.3 + (j % 3) * 0.4, 0.65)
            fin.rotation.z = side * 0.24
            b(side * (4 + (j % 2)), 5.9, z, 0.06, 1.7, 0.06, luminous)
          }
        }
      }
    const bay = new THREE.Group()
    bay.rotation.y = a
    scene.add(bay)
    mesh(
      new THREE.PlaneGeometry(10.22, 5.39),
      panelImage(arrival ? eraArt(i) : exhibitArt(era * 4 + i)),
      bay,
      0,
      3.9,
      -26.27,
    )
    sign(
      bay,
      arrival ? eras[i].name : exhibits[era * 4 + i].name,
      arrival
        ? eras[i].period
        : 'GALERIE ' + ['NORD', 'OUEST', 'EST', 'SUD'][i],
      0,
      5.17,
      -6.78,
      5.7,
    )
    const [cx, cz] = places[i]
    round(cx, 0.18, cz, 2.55, 0.36, black)
    round(cx, 0.4, cz, 2.19, 0.09, brass)
    round(cx, 0.78, cz, 1.72, 0.67, black)
    round(cx, 1.15, cz, 1.8, 0.09, brass)
    const beam = mesh(
      new THREE.TorusGeometry(1.8, 0.035, 8, 48),
      luminous,
      scene,
      cx,
      1.21,
      cz,
    )
    beam.rotation.x = Math.PI / 2
    beam.visible = restored.includes(era * 4 + i)
    energy.push(beam)
    const plaqueGroup = new THREE.Group()
    plaqueGroup.rotation.y = a
    scene.add(plaqueGroup)
    sign(
      plaqueGroup,
      exhibits[arrival ? [9,13,14,15][i] : era * 4 + i].name,
      'COLLECTION  ' + String(era * 4 + i + 1).padStart(3, '0'),
      0,
      0.84,
      -18.27,
      1.8,
    )
    if (!arrival)
      desks.push({ id: era * 4 + i, kind: 'label', hit: plaqueGroup })
    const model = new THREE.Group()
    model.position.set(cx, 2.65, cz)
    scene.add(model)
    const id = era * 4 + i
    const assetId = arrival ? [9, 13, 14, 15][i] : id
    sculpture(assetId)
      .then((group) => {
        group.traverse((o) => {
          if (!o.isMesh) return
          const list = Array.isArray(o.material) ? o.material : [o.material]
          if (disposed) {
            o.geometry.dispose()
            list.forEach((m) => m.dispose())
          } else list.forEach((m) => materials.add(m))
        })
        if (!disposed) model.add(group)
      })
      .catch(() => {
        if (!disposed) onFailure()
      })
    animated.push({
      g: model,
      y: model.position.y,
      restored: restored.includes(id),
    })
    targets.push({ x: cx, z: cz, zone: id })
  }
  // Rotating armillary and engraved brass piers in the rotunda.
  for (let j = 0; j < 4; j++) {
    round(0, 0.08 + j * 0.14, 0, 2.65 - j * 0.34, 0.15, j % 2 ? brass : black)
  }
  mesh(
    new THREE.CylinderGeometry(
      8.8,
      10.6,
      2.5,
      arrival ? 32 : [4, 6, 12, 3][era],
      1,
      true,
    ),
    bronze,
    scene,
    0,
    7.8,
    0,
  )
  const domeMat = material('#3f5256', 0.3, 0.55)
  domeMat.side = THREE.BackSide
  mesh(
    new THREE.SphereGeometry(
      9.7,
      arrival ? 40 : [8, 6, 32, 4][era],
      arrival ? 14 : [4, 3, 12, 3][era],
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    ),
    domeMat,
    scene,
    0,
    7.2,
    0,
  )
  for (let i = 0; i < 4; i++) {
    const hoop = mesh(
      new THREE.TorusGeometry(
        8.6 - i * 1.53,
        0.085,
        8,
        arrival ? 64 : [4, 6, 48, 3][era],
      ),
      i % 2 ? brass : silver,
      scene,
      0,
      8.1 + i * 1.79,
      0,
    )
    hoop.rotation.x = Math.PI / 2
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI) / 18
    block(
      Math.cos(a) * 7.2,
      7.8,
      Math.sin(a) * 7.2,
      0.11,
      0.7,
      1.3,
      brass,
      -a + Math.PI / 2,
    )
  }
  for (const x of [-6.6, 6.6])
    for (const z of [-6.6, 6.6]) {
      for (let n = 0; n < 12; n++) {
        const a = (n * Math.PI) / 6
        round(
          x + Math.cos(a) * 0.48,
          3.2,
          z + Math.sin(a) * 0.48,
          0.07,
          6.2,
          brass,
        )
      }
      for (let k = 0; k < 4; k++) {
        round(x, 0.2 + k * 0.13, z, 0.84 - k * 0.095, 0.12, bronze)
        round(x, 6.5 + k * 0.15, z, 0.58 + k * 0.09, 0.14, brass)
      }
    }
  const core = new THREE.Group()
  core.position.y = 2.8
  scene.add(core)
  const ember = material('#f8c57a', 0.3, 0.28)
  ember.emissive.set('#f3aa46')
  ember.emissiveIntensity = 0.76
  mesh(new THREE.IcosahedronGeometry(0.43, 1), ember, core)
  const lattice = mesh(new THREE.IcosahedronGeometry(0.63, 1), brass, core)
  const latticeMat = new THREE.MeshStandardMaterial({
    color: '#ad8754',
    metalness: 0.65,
    roughness: 0.3,
    wireframe: true,
  })
  materials.add(latticeMat)
  lattice.material = latticeMat
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 96
  const glowPen = glowCanvas.getContext('2d')
  const gl = glowPen.createRadialGradient(48, 48, 0, 48, 48, 48)
  gl.addColorStop(0, 'rgba(255,222,153,.76)')
  gl.addColorStop(0.18, 'rgba(255,170,48,.36)')
  gl.addColorStop(0.55, 'rgba(245,119,21,.09)')
  gl.addColorStop(1, 'rgba(242,107,30,0)')
  glowPen.fillStyle = gl
  glowPen.fillRect(0, 0, 96, 96)
  const glowTex = new THREE.CanvasTexture(glowCanvas)
  textures.add(glowTex)
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  materials.add(glowMat)
  const halo = new THREE.Sprite(glowMat)
  halo.scale.setScalar(2.8)
  core.add(halo)
  for (let j = 0; j < 16; j++) {
    const a = j * 2.399,
      r = 1.2 + (j % 5) * 0.21
    const f = mesh(
      new THREE.TetrahedronGeometry(0.041 + (j % 3) * 0.029),
      j % 4 ? brass : amber,
      core,
      Math.cos(a) * r,
      Math.sin(a * 2) * 1.23,
      Math.sin(a) * r,
    )
    f.rotation.set(a * 0.3, a * 0.7, a)
  }

  if (arrival) {
    // A suspended electric air taxi and the curator's projection share the dais.
    const taxi = new THREE.Group()
    scene.add(taxi)
    taxi.position.set(-3.45, 2.4, -2.2)
    const hull = mesh(new THREE.SphereGeometry(1, 24, 12), silver, taxi)
    hull.scale.set(1.85, 0.32, 0.83)
    const canopy = mesh(
      new THREE.SphereGeometry(1, 20, 12),
      blue,
      taxi,
      -0.17,
      0.3,
      0,
    )
    canopy.scale.set(0.99, 0.4, 0.66)
    for (const x of [-1.22, 1.22])
      for (const z of [-0.9, 0.9]) {
        const rotor = mesh(
          new THREE.TorusGeometry(0.44, 0.09, 8, 28),
          luminous,
          taxi,
          x,
          -0.1,
          z,
        )
        rotor.rotation.x = Math.PI / 2
        mesh(new THREE.BoxGeometry(0.75, 0.06, 0.13), black, taxi, x, -0.1, z)
      }
    sign(taxi, 'Aérocar', 'PROTOTYPE DE VOL URBAIN · 2046', 0, -0.7, 0.9, 2.1)
    animated.push({ g: taxi, y: 2.4, restored: false })
    const curator = new THREE.Group()
    curator.position.set(0, 0, 2.4)
    scene.add(curator)
    mesh(
      new THREE.CapsuleGeometry(0.32, 0.75, 5, 16),
      blue,
      curator,
      0,
      1.08,
      0,
    )
    mesh(new THREE.IcosahedronGeometry(0.27, 2), luminous, curator, 0, 1.96, 0)
    sign(curator, 'Le Conservateur', 'PROJECTION DU MUSÉE', 0, 2.55, 0, 1.95)
    desks.push({ id: -1, kind: 'intro', hit: curator })
  }
  const rings = []
  for (let i = 0; i < 4; i++) {
    const r = mesh(
      new THREE.TorusGeometry(0.91 + i * 0.29, 0.045 + i * 0.017, 12, 80),
      i === 1 ? luminous : brass,
      core,
    )
    r.rotation.set(i * 0.52, 0.55 + i * 0.8, i * 0.52)
    rings.push(r)
    const marks = []
    for (let j = 0; j < 48; j++) {
      const a = (j * Math.PI) / 24
      temp.position.set(
        Math.cos(a) * (0.92 + i * 0.29),
        Math.sin(a) * (0.92 + i * 0.29),
        0.045 + i * 0.017,
      )
      temp.rotation.set(0, 0, a)
      temp.scale.set(j % 4 ? 0.035 : 0.095, 0.012, 0.012)
      temp.updateMatrix()
      marks.push(
        new THREE.BoxGeometry(1, 1, 1).toNonIndexed().applyMatrix4(temp.matrix),
      )
    }
    mesh(mergeGeometries(marks), i % 2 ? silver : bronze, r)
    marks.forEach((g) => g.dispose())
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI) / 18
    block(
      Math.sin(a) * 2.94,
      0.018,
      Math.cos(a) * 2.94,
      0.055,
      0.034,
      j % 3 ? 0.16 : 0.3,
      brass,
      a,
    )
  }
  for (const x of [-6.8, 6.8])
    for (const z of [-6.8, 6.8]) {
      round(x, 3.5, z, 0.44, 7, bronze)
      round(x, 0.28, z, 0.7, 0.56, brass)
      round(x, 6.65, z, 0.69, 0.55, brass)
      block(x, 3.5, z, 0.12, 5.9, 0.9, black)
    }
  const blockers = []
  for (const [mat, gs] of batches) {
    const merged = mergeGeometries(gs)
    const surfaceMesh = mesh(merged, mat, scene)
    if (mat === wall) blockers.push(surfaceMesh)
    gs.forEach((g) => g.dispose())
  }
  box.dispose()
  cylinder.dispose()
  const p = new Float32Array(90 * 3)
  for (let n = 0; n < p.length; n += 3) {
    p[n] = Math.sin(n * 9.7) * 8
    p[n + 1] = 0.35 + (n % 59) * 0.085
    p[n + 2] = Math.cos(n * 7.3) * 8
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const pm = new THREE.PointsMaterial({
    color: '#e6c688',
    size: 0.026,
    transparent: true,
    opacity: 0.7,
  })
  const dust = new THREE.Points(pg, pm)
  scene.add(dust)
  const keys = new Set()
  let drag = null
  function keydown(e) {
    if (
      !active ||
      e.defaultPrevented ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    )
      return
    if (
      [
        'KeyW',
        'KeyZ',
        'KeyA',
        'KeyQ',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyE',
      ].includes(e.code)
    ) {
      e.preventDefault()
      keys.add(e.code)
      if (e.code === 'KeyE' && !e.repeat) use(pick(center))
    }
  }
  const keyup = (e) => keys.delete(e.code)
  const ray = new THREE.Raycaster(),
    center = new THREE.Vector2()
  let aimed = '',
    lastAim = 0,
    locked = false
  const workshop = arrival ? null : mountWorkshops(scene,camera,era)
  const hitTargets = [...(workshop?.nodes || [])]
  for (const d of desks)
    hitTargets.push({ object: d.hit, id: d.id, kind: d.kind })
  for (const [i, exhibit] of animated.entries())
    hitTargets.push({
      object: exhibit.g,
      id: era * 4 + i,
      kind: arrival ? 'intro' : 'bench',
    })
  hitTargets.push({ object: core, id: -1, kind: arrival ? 'intro' : 'hall' })
  function pick(point) {
    ray.setFromCamera(point, camera)
    let target,
      nearest = arrival ? 15 : 3.4
    for (const item of hitTargets) {
      if (!item.object.visible || (item.kind === 'workshop' && item !== workshop.next(item.id))) continue
      const hit = ray.intersectObject(item.object, true)[0]
      if (hit && hit.distance < nearest) {
        nearest = hit.distance
        target = item
      }
    }
    if (
      target &&
      blockers.some(
        (o) =>
          (ray.intersectObject(o)[0]?.distance ?? Infinity) < nearest - 0.1,
      )
    )
      return
    return target
  }
  function use(target) {
    if (!target) return
    if (target.kind === 'workshop') {
      const {id,step,pos}=target
      const {x,z}=camera.position
      if (zone !== id || Math.hypot(x-pos.x,z-pos.z)>reach || workshop.next(id)!==target) return
      const offset=workshop.offset(target)
      if (workshops[id][step].align && Math.abs(offset)>.42) {
        onMiss('Attendez que l’aiguille dorée entre dans le secteur vert.')
        return
      }
      party?.pose(x,z,yaw,true)
      onTask({type:'workshop',id,step,position:{x,z},offset})
      return
    }
    if (!arrival && target.id >= 0 && target.id !== zone) return
    onUse(arrival ? -1 : target.id, target.kind)
  }
  function lockChange() {
    const next = document.pointerLockElement === canvas
    if (locked && !next && active && !disposed) onPause()
    locked = next
  }
  function look(e) {
    if (!active || document.pointerLockElement !== canvas) return
    yaw -= e.movementX * 0.0024
    pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0024, -1.2, 1.2)
  }
  document.addEventListener('pointerlockchange', lockChange)
  document.addEventListener('mousemove', look)
  function pd(e) {
    if (!active || e.button !== 0) return
    canvas.focus({ preventScroll: true })
    if (document.pointerLockElement === canvas) {
      use(pick(center))
      return
    }
    if (
      e.pointerType === 'mouse' &&
      canvas.requestPointerLock &&
      !canvas.dataset.dragLook
    ) {
      try {
        canvas.requestPointerLock()?.catch(() => {
          canvas.dataset.dragLook = '1'
        })
      } catch {
        canvas.dataset.dragLook = '1'
      }
      return
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0 }
    canvas.setPointerCapture(e.pointerId)
  }
  function mv(e) {
    if (!active || drag?.id !== e.pointerId) return
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.dx += Math.abs(x) + Math.abs(y)
    yaw -= x * 0.005
    pitch = THREE.MathUtils.clamp(pitch - y * 0.004, -1.2, 1.2)
  }
  function pu(e) {
    if (!drag) return
    const tapped = drag.dx < 7
    drag = null
    if (!tapped || !active || e.type === 'pointercancel') return
    const r = canvas.getBoundingClientRect()
    use(
      pick(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
      ),
    )
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()
  function walkable(x, z) {
    const X = Math.abs(x),
      Z = Math.abs(z)
    return (
      (X < 7 && Z < 7 && Math.hypot(x, z) > 2.1) ||
      (X < 2.65 && Z < 13) ||
      (Z < 2.65 && X < 13) ||
      (X < 7.35 && Z >= 12 && Z < 26) ||
      (Z < 7.35 && X >= 12 && X < 26)
    )
  }
  // A downward marker stays above the suggested vitrine without intercepting its hit test.
  const markerGeometry = new THREE.ConeGeometry(0.26, 0.43, 4)
  geos.add(markerGeometry)
  const guideMarker = mesh(markerGeometry, amber, scene)
  guideMarker.rotation.z = Math.PI
  guideMarker.visible = false
  let markedId, lastProximity
  function frame(time) {
    raf = 0
    if (disposed || !active || document.hidden) return
    const dt = Math.min(0.055, (time - previous) / 1000 || 0)
    previous = time
    workshop?.frame(time,reduced)
    const marked=workshop?.next(markedId)
    guideMarker.visible=!!marked
    if(marked) guideMarker.position.set(marked.pos.x,marked.pos.y+1.65+(reduced?0:Math.sin(time/420)*.08),marked.pos.z)
    const f =
        Number(keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')),
      s =
        Number(keys.has('KeyD')) - Number(keys.has('KeyA') || keys.has('KeyQ'))
    yaw +=
      ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) *
      dt *
      1.7
    const step = (dt * 4.6) / (f && s ? Math.SQRT2 : 1),
      dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * step,
      dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * step
    const valid = (x, z) =>
      walkable(x, z) &&
      Math.hypot(x, z) > 2.1 &&
      !targets.some((p) => Math.hypot(x - p.x, z - p.z) < 2)
    if (valid(camera.position.x + dx, camera.position.z))
      camera.position.x += dx
    if (valid(camera.position.x, camera.position.z + dz))
      camera.position.z += dz
    if (!arrival) {
      let next = -1
      const { x, z } = camera.position
      if (Math.max(Math.abs(x), Math.abs(z)) > 12)
        next =
          era * 4 +
          (Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 2) : z < 0 ? 0 : 3)
      if (next !== zone) {
        zone = next
        onRoom(next)
      }
    }
    if (!reduced) {
      walking += f || s ? dt * 9 : 0
      camera.position.y = 2.1 + (s || f ? Math.sin(walking) * 0.035 : 0)
      phase += dt
      rings.forEach((r, i) => {
        r.rotation.y += dt * (0.11 + i * 0.04)
        r.rotation.z += dt * 0.035
      })
      core.position.y = 2.85 + 0.08 * Math.sin(phase * 0.8)
      dust.rotation.y += dt * 0.013
      animated.forEach(({ g, y, restored }, i) => {
        g.rotation.y += dt * (restored ? 0.25 : 0.11)
        g.position.y = y + Math.sin(phase + i) * 0.055
      })
    }
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch, yaw, 0)
    visitors?.frame(camera, yaw, dt)
    camera.updateMatrixWorld()
    if (time - lastAim > 100) {
      lastAim = time
      const local=workshop?.nearby(camera.position.x,camera.position.z)
      if(local!==lastProximity){lastProximity=local;onReach(local ? workshops[local.id][local.step].label : '')}
      const target = pick(center)
      const label = target
        ? {
            workshop: target.kind==='workshop' ? workshops[target.id][target.step].label : '',
            document: 'Lire le document',
            reserve: 'Lire la fiche',
            label: 'Lire la fiche',
            bench: 'Examiner ' + exhibits[target.id]?.name,
            intro: 'Rencontrer le Conservateur',
            hall: 'Voir les objets',
          }[target.kind]
        : ''
      if (label !== aimed) {
        aimed = label
        onAim(label)
      }
    }
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  function wake() {
    if (!raf && active && !disposed && !document.hidden) {
      previous = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  function blur() {
    keys.clear()
    drag = null
  }
  function lost(e) {
    e.preventDefault()
    api.setActive(false)
    onFailure()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('pointerdown', pd)
  canvas.addEventListener('pointermove', mv)
  canvas.addEventListener('pointerup', pu)
  canvas.addEventListener('pointercancel', pu)
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', wake)
  const api = {
    aimedExhibit() {
      return pick(center)?.id
    },
    go(id, force = false) {
      if (zone === id && !force) return
      zone = id
      const wing = id % 4
      if (id === -1) {
        camera.position.set(2.6, 2.1, 6.1)
        if (party && party.id !== 'h')
          camera.position.x -= Number(party.id.slice(1)) * 1.1
        yaw = 0.402
        pitch = 0.1
      } else {
        const [x, z] = places[wing]
        camera.position.set(x * 0.75, 2.1, z * 0.75)
        yaw = Math.atan2(-x, -z)
        if (party && party.id !== 'h') {
          const offset = [0, 1.1, -1.1, 2.2][Number(party.id.slice(1))]
          camera.position.x += Math.cos(yaw) * offset
          camera.position.z -= Math.sin(yaw) * offset
        }
        pitch = 0.1
      }
      if (party?.place.room === id)
        party.pose(camera.position.x, camera.position.z, yaw, true)
      wake()
    },
    markDestination(id) { markedId=id },
    syncTasks(state) { workshop?.sync(state) },
    actNearby() {
      const target=workshop?.nearby(camera.position.x,camera.position.z)
      if(target) use(target)
    },
    restore(ids) {
      energy.forEach((ring, i) => {
        const done = ids.includes(era * 4 + i)
        ring.visible = done
        animated[i].restored = done
      })
    },
    move(code, down) {
      if (down) keys.add(code)
      else keys.delete(code)
    },
    setActive(value) {
      active = value
      if (!value && document.pointerLockElement === canvas)
        document.exitPointerLock()
      blur()
      if (active) wake()
      else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    },
    setReduced(v) {
      reduced = v
    },
    dispose() {
      disposed = true
      document.removeEventListener('pointerlockchange', lockChange)
      document.removeEventListener('mousemove', look)
      if (document.pointerLockElement === canvas) document.exitPointerLock()
      visitors?.dispose()
      workshop?.dispose()
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('pointerdown', pd)
      canvas.removeEventListener('pointermove', mv)
      canvas.removeEventListener('pointerup', pu)
      canvas.removeEventListener('pointercancel', pu)
      scene.traverse((o) => {
        if (o.geometry) geos.add(o.geometry)
      })
      geos.forEach((g) => g.dispose())
      textures.forEach((t) => t.dispose())
      materials.forEach((m) => m.dispose())
      pm.dispose()
      reflection.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
  api.go(-1, true)
  if(room !== -1) onRoom(-1)
  return api
}
