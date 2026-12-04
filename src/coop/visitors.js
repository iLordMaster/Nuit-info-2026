import * as THREE from 'three'

const colors = { h: '#f0bc74', g1: '#81d2c9', g2: '#9fb8f0', g3: '#efa1a9' }
function visitor(name, id) {
  const group = new THREE.Group()
  group.userData.visitorName = name
  const shell = new THREE.MeshStandardMaterial({
    color: colors[id],
    emissive: colors[id],
    emissiveIntensity: 0.24,
    roughness: 0.48,
    metalness: 0.45,
  })
  const band = new THREE.MeshBasicMaterial({
    color: colors[id],
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  })
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.24, 0.7, 5, 14),
    shell,
  )
  body.position.y = 1.02
  group.add(body)
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), shell)
  head.position.y = 1.77
  group.add(head)
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.012, 6, 32), band)
  halo.rotation.x = Math.PI / 2
  halo.position.y = 0.66
  group.add(halo)
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#141d24dd'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = colors[id]
  ctx.fillRect(0, 0, 5, 64)
  ctx.fillStyle = '#fff3dc'
  ctx.font = 'bold 31px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, 192, 33, 355)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const tag = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    }),
  )
  tag.position.y = 2.19
  tag.scale.set(1.72, 0.29, 1)
  group.add(tag)
  return group
}
export function showVisitors(scene, session, era) {
  const avatars = new Map()
  function remove(id) {
    const group = avatars.get(id)
    if (!group) return
    scene.remove(group)
    const materials = new Set()
    group.traverse((o) => {
      if (o.isMesh) o.geometry.dispose()
      if (o.material) materials.add(o.material)
    })
    for (const m of materials) {
      m.map?.dispose()
      m.dispose()
    }
    avatars.delete(id)
  }
  return {
    frame(camera, yaw, dt) {
      session.pose(camera.position.x, camera.position.z, yaw)
      for (const id of avatars.keys()) if (!session.roster.has(id)) remove(id)
      for (const [id, player] of session.roster) {
        if (id === session.id) continue
        const p = session.poses.get(id)
        let group = avatars.get(id)
        if (group && group.userData.visitorName !== player.name) {
          remove(id)
          group = null
        }
        if (!p || p.era !== era || player.era !== era) {
          if (group) group.visible = false
          continue
        }
        if (!group) {
          group = visitor(player.name, id)
          avatars.set(id, group)
          scene.add(group)
          group.position.set(p.x, 0, p.z)
        }
        const blend = 1 - Math.exp(-dt * 15)
        group.position.x += (p.x - group.position.x) * blend
        group.position.z += (p.z - group.position.z) * blend
        group.rotation.y = p.yaw
        group.visible =
          Math.hypot(
            group.position.x - camera.position.x,
            group.position.z - camera.position.z,
          ) > 0.45
      }
    },
    dispose() {
      for (const id of [...avatars.keys()]) remove(id)
    },
  }
}
