import {
  BufferGeometry, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
  type Material, type Object3D,
} from 'three'
import type { Flag } from '../../shared/types.ts'
import { FLAGS } from '../../shared/vocabulary.ts'

/** The mission itself, one of its flags, a value on the ring of its own flag, or something on the outer orbit. */
export type Place = 'mission' | Flag | 'value' | 'around'
type Model = { weights: Record<Flag, number>; flag: Flag; places: Place[] }

const INK = 0x13213c, BLUE = 0x1f5bce, GREY = 0x7b8494
const RING: Record<Flag, { radius: number; tilt: [number, number]; mark: number }> = {
  must: { radius: 1.35, tilt: [0, 0], mark: 2.4 },
  want: { radius: 2.2, tilt: [0.42, 0.2], mark: 4.1 },
  can: { radius: 3.05, tilt: [-0.3, -0.26], mark: 5.6 },
}
const ORBIT = 3.8, FAR = 13.5
const between = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const on = (radius: number, angle: number) => new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)

/**
 * Draws a mission in three rings and moves each label to its point. Throws when this browser has no WebGL.
 * With `still` nothing moves unless someone moves it.
 */
export function buildScene(stage: HTMLElement, labels: HTMLElement[], { weights, flag, places }: Model, { still }: { still: boolean }) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  stage.prepend(canvas)

  const scene = new Scene(), camera = new PerspectiveCamera(36, 1, 0.1, 100), root = new Group()
  root.rotation.x = 0.42
  scene.add(root)
  const see = (opacity: number) => ({ transparent: opacity < 1, opacity })
  const spoke = (parent: Object3D, to: Vector3, opacity: number) =>
    parent.add(new Line(new BufferGeometry().setFromPoints([new Vector3(), to]), new LineBasicMaterial({ color: INK, transparent: true, opacity })))
  const dot = (parent: Object3D, at: Vector3, radius: number, color: number) => {
    const mesh = new Mesh(new SphereGeometry(radius, 20, 14), new MeshBasicMaterial({ color }))
    mesh.position.copy(at)
    parent.add(mesh)
    return mesh
  }

  const rings = Object.fromEntries(FLAGS.map(f => {
    const group = new Group(), weight = weights[f] / 10, { radius, tilt } = RING[f]
    group.rotation.set(Math.PI / 2 + tilt[0], 0, tilt[1])
    group.add(new Mesh(new TorusGeometry(radius, 0.005 + 0.02 * weight, 8, 180), new MeshBasicMaterial({ color: INK, ...see(0.22 + 0.78 * weight) })))
    root.add(group)
    return [f, group]
  })) as Record<Flag, Group>
  const orbit = new Group()
  orbit.rotation.set(Math.PI / 2 + 0.12, 0, 0.5)
  root.add(orbit)

  const count = (place: Place) => places.filter(p => p === place).length
  const seen = { value: 0, around: 0 }
  const points = places.map(place => {
    if (place === 'mission') return dot(root, new Vector3(), 0.36, BLUE)
    if (place === 'value' || place === 'around') {
      const inner = place === 'value', parent = inner ? rings[flag] : orbit
      const at = on(inner ? RING[flag].radius : ORBIT, (seen[place]++ / count(place)) * Math.PI * 2 + (inner ? 0.5 : 1.1))
      spoke(parent, at, inner ? 0.45 : 0.14)
      return dot(parent, at, inner ? 0.11 : 0.075, inner ? INK : GREY)
    }
    return dot(rings[place], on(RING[place].radius, RING[place].mark), 0.045, INK)
  })

  let width = 1, height = 1, distance = FAR, z = still ? FAR : 19, turning = !still, changed = true, frame = 0
  let sizes: number[][] = []
  const fit = () => {
    // One more, because these are rounded.
    sizes = labels.map(l => [l.offsetLeft + l.offsetWidth + 1, l.offsetTop + l.offsetHeight + 1])
    const before = Math.min(1, width / height)
    width = stage.clientWidth || 1
    height = stage.clientHeight || 1
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // On a narrow screen the outer orbit still fits.
    distance *= before / Math.min(1, camera.aspect)
    if (still) z = distance
    changed = true
  }
  fit()
  const resized = new ResizeObserver(fit)
  resized.observe(stage)
  // A name is wider once its own font is there.
  document.fonts.ready.then(fit)

  const zoom = (by: number) => {
    turning = false
    distance = between(distance + by, 5, 24)
    if (still) z = distance
    changed = true
  }
  const turn = (x: number, y: number) => {
    turning = false
    root.rotation.y += x
    root.rotation.x = between(root.rotation.x + y, -1.3, 1.3)
    changed = true
  }

  const world = new Vector3()
  const draw = () => {
    frame = requestAnimationFrame(draw)
    if (turning) root.rotation.y += 0.0035
    else if (!changed && Math.abs(distance - z) < 0.01) return
    changed = false
    z += (distance - z) * 0.12
    camera.position.z = z
    renderer.render(scene, camera)
    points.forEach((p, i) => {
      p.getWorldPosition(world)
      const depth = world.z
      world.project(camera)
      const x = between((world.x / 2 + 0.5) * width, 0, width - sizes[i][0]), y = between((0.5 - world.y / 2) * height, 0, height - sizes[i][1])
      labels[i].style.transform = `translate(${x}px,${y}px)`
      labels[i].style.opacity = String(places[i] === 'mission' ? 1 : between(0.75 + depth * 0.12, 0.35, 1))
    })
  }
  draw()

  // One finger or the mouse turns it, two fingers or the wheel zoom.
  const fingers = new Map<number, { x: number; y: number }>()
  const apart = () => { const [a, b] = fingers.values(); return Math.hypot(a.x - b.x, a.y - b.y) }
  const lift = (e: PointerEvent) => { fingers.delete(e.pointerId) }
  canvas.addEventListener('pointerdown', e => {
    turn(0, 0)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', e => {
    const last = fingers.get(e.pointerId)
    if (!last) return
    const before = fingers.size === 2 ? apart() : 0
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 1) turn((e.clientX - last.x) * 0.008, (e.clientY - last.y) * 0.006)
    else if (before) zoom((before - apart()) * 0.03)
  })
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY * 0.01) }, { passive: false })

  return {
    zoom, turn,
    /** Gives everything back. Browsers allow only a few drawings at a time. */
    stop() {
      cancelAnimationFrame(frame)
      resized.disconnect()
      scene.traverse(o => {
        const { geometry, material } = o as Partial<Mesh>
        geometry?.dispose()
        ;(material as Material | undefined)?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
