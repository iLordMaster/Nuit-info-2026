import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import droneUrl from '../../chronos/WorkerDrone.glb?url'

let droneAsset
function avatarModel() {
  droneAsset ??= new GLTFLoader().loadAsync(droneUrl).then(({scene, animations}) => {
    const idleClip = THREE.AnimationClip.findByName(animations, 'Idle')
    const walkClip = THREE.AnimationClip.findByName(animations, 'Walking')
    // The FBX bind pose lies horizontally. Measure the upright rig once, in its idle pose.
    const preview = new THREE.AnimationMixer(scene)
    preview.clipAction(idleClip).play()
    preview.update(0)
    scene.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(scene, true)
    const scale = 1.9 / (bounds.max.y - bounds.min.y)
    preview.stopAllAction()
    preview.uncacheRoot(scene)
    return { scene, idleClip, walkClip, scale, floor: bounds.min.y }
  }).catch(error => {
    droneAsset = null
    throw error
  })
  return droneAsset
}

const colors = { h: '#f0bc74', g1: '#81d2c9', g2: '#9fb8f0', g3: '#efa1a9' }
function visitor(name, id) {
  const group = new THREE.Group()
  group.userData.visitorName = name
  avatarModel()
    .then(({ scene, idleClip, walkClip, scale, floor }) => {
      if (group.userData.removed) return
      const avatar = clone(scene)
      avatar.scale.setScalar(scale)
      avatar.position.y = -floor * scale
      avatar.rotation.y = Math.PI
      group.add(avatar)
      const mixer = new THREE.AnimationMixer(avatar)
      const idle = mixer.clipAction(idleClip), walk = mixer.clipAction(walkClip)
      idle.play()
      mixer.update(0)
      Object.assign(group.userData, { avatar, mixer, idle, walk, active: idle })
    })
    .catch(() => {})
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
    const data = group.userData
    data.removed = true
    if (data.mixer) {
      data.mixer.stopAllAction()
      data.mixer.uncacheRoot(data.avatar)
    }
    data.avatar?.traverse((o) => {
      if (o.isSkinnedMesh) o.skeleton.dispose()
    })
    const tag = group.children.find((o) => o.isSprite)
    tag?.material.map?.dispose()
    tag?.material.dispose()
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
        const motion = group.userData
        if (motion.mixer) {
          const moving =
            Math.hypot(p.x - group.position.x, p.z - group.position.z) > 0.045
          if (moving) motion.walkUntil = performance.now() + 190
          const action =
            performance.now() < motion.walkUntil ? motion.walk : motion.idle
          if (action !== motion.active) {
            motion.active.fadeOut(0.15)
            action.reset().fadeIn(0.15).play()
            motion.active = action
          }
          motion.mixer.update(dt)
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
