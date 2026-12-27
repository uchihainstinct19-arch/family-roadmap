import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import { Vector3, type Group, type Object3D } from 'three'
import type { Flag } from '../../shared/types.ts'
import { FLAGS } from '../../shared/vocabulary.ts'

/** The mission itself, one of its flags, a value on the ring of its own flag, or something on the outer orbit. */
export type Place = 'mission' | Flag | 'value' | 'around'
export type Controls = { zoom(by: number): void; turn(x: number, y: number): void }
type Props = {
  weights: Record<Flag, number>; flag: Flag; places: Place[]
  /** Holds one name for each place. Each is moved to its point. */
  labels: RefObject<HTMLElement | null>
  /** Nothing moves unless someone moves it. */
  still: boolean
  controls: RefObject<Controls | null>
  /** The first picture is there, with every name in its place. */
  onReady(): void
}

const COLOR: Record<Flag, string> = { must: '--must', want: '--want', can: '--can' }
const RING: Record<Flag, { radius: number; tilt: [number, number]; mark: number }> = {
  must: { radius: 1.35, tilt: [0, 0], mark: 2.4 },
  want: { radius: 2.2, tilt: [0.42, 0.2], mark: 4.1 },
  can: { radius: 3.05, tilt: [-0.3, -0.26], mark: 5.6 },
}
const ORBIT = 3.8, FAR = 13.5
const between = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
/** The color of a token in the theme of this moment, which only an element knows. */
function token(name: string) {
  const probe = document.body.appendChild(document.createElement('i'))
  probe.style.color = `var(${name})`
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

/** Whether this browser can draw it at all. */
export function canDraw() {
  const gl = document.createElement('canvas').getContext('webgl2')
  // Browsers allow only a few drawings at a time, so this one is given back at once.
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return Boolean(gl)
}

/** A mission in three rings. */
export function Scene3D(props: Props) {
  return (
    <Canvas flat shadows="percentage" frameloop="demand" dpr={[1, 2]} camera={{ fov: 36, position: [0, 0, props.still ? FAR : 19] }}>
      <Model {...props} />
    </Canvas>
  )
}

const Clay = ({ color }: { color: string }) => <meshStandardMaterial color={token(color)} roughness={0.92} />

function Model({ weights, flag, places, labels, still, controls, onReady }: Props) {
  const { size, gl, camera, invalidate } = useThree()
  const root = useRef<Group>(null), points = useRef<(Object3D | null)[]>([])
  const view = useRef({ distance: FAR, z: still ? FAR : 19, narrow: 1, turning: !still, ready: false, sizes: [] as number[][] }).current

  useEffect(() => {
    const names = [...labels.current!.children] as HTMLElement[]
    // One more, because these are rounded.
    const measure = () => { view.sizes = names.map(l => [l.offsetLeft + l.offsetWidth + 1, l.offsetTop + l.offsetHeight + 1]); invalidate() }
    // On a narrow screen the outer orbit still fits.
    const narrow = Math.min(1, size.width / size.height)
    view.distance *= view.narrow / narrow
    view.narrow = narrow
    if (still) view.z = view.distance
    measure()
    // A name is wider once its own font is there.
    document.fonts.ready.then(measure)
  }, [size])

  useEffect(() => {
    const canvas = gl.domElement
    const zoom = (by: number) => {
      view.turning = false
      view.distance = between(view.distance + by, 5, 24)
      if (still) view.z = view.distance
      invalidate()
    }
    const turn = (x: number, y: number) => {
      const { rotation } = root.current!
      view.turning = false
      rotation.y += x
      rotation.x = between(rotation.x + y, -1.3, 1.3)
      invalidate()
    }
    controls.current = { zoom, turn }

    // One finger or the mouse turns it, two fingers or the wheel zoom.
    const fingers = new Map<number, { x: number; y: number }>()
    const apart = () => { const [a, b] = fingers.values(); return Math.hypot(a.x - b.x, a.y - b.y) }
    const down = (e: PointerEvent) => {
      turn(0, 0)
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const last = fingers.get(e.pointerId)
      if (!last) return
      const before = fingers.size === 2 ? apart() : 0
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.size === 1) turn((e.clientX - last.x) * 0.008, (e.clientY - last.y) * 0.006)
      else if (before) zoom((before - apart()) * 0.03)
    }
    const lift = (e: PointerEvent) => { fingers.delete(e.pointerId) }
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY * 0.01) }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', lift)
    canvas.addEventListener('pointercancel', lift)
    canvas.addEventListener('wheel', wheel, { passive: false })
    // The canvas goes away together with these.
    return () => { controls.current = null }
  }, [])

  const world = useRef(new Vector3()).current
  useFrame(() => {
    if (!view.sizes.length) return
    if (view.turning) root.current!.rotation.y += 0.0035
    view.z += (view.distance - view.z) * 0.12
    camera.position.z = view.z
    camera.updateMatrixWorld()
    root.current!.updateMatrixWorld()
    const names = labels.current!.children
    points.current.forEach((p, i) => {
      if (!p || !names[i]) return
      p.getWorldPosition(world)
      const depth = world.z, { style } = names[i] as HTMLElement
      world.project(camera)
      const x = between((world.x / 2 + 0.5) * size.width, 0, size.width - view.sizes[i][0]), y = between((0.5 - world.y / 2) * size.height, 0, size.height - view.sizes[i][1])
      style.transform = `translate(${x}px,${y}px)`
      style.opacity = String(places[i] === 'mission' ? 1 : between(0.75 + depth * 0.12, 0.35, 1))
    })
    if (!view.ready) { view.ready = true; onReady() }
    if (view.turning || Math.abs(view.distance - view.z) > 0.01) invalidate()
  })

  /** A ball on a ring, held by a stick from the middle. */
  const ball = (i: number, distance: number, angle: number, radius: number, color: string, stick: number) => (
    <group key={i} rotation-z={angle}>
      {stick > 0 && <mesh position-x={distance / 2} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[stick, stick, distance, 8]} /><Clay color="--line-2" /></mesh>}
      <mesh ref={e => { points.current[i] = e }} position-x={distance} castShadow receiveShadow><sphereGeometry args={[radius, 32, 24]} /><Clay color={color} /></mesh>
    </group>
  )
  /** Everything of one kind, spread evenly over its ring. */
  const spread = (kind: 'value' | 'around', distance: number, from: number, radius: number, color: string, stick: number) => {
    const all = places.flatMap((p, i) => (p === kind ? [i] : []))
    return all.map((i, n) => ball(i, distance, (n / all.length) * Math.PI * 2 + from, radius, color, stick))
  }

  return <>
    <hemisphereLight args={['#FFFFFF', token('--soft'), 2.5]} />
    <directionalLight position={[-3.5, 6, 12]} intensity={1.3} color="#FFF3DF" castShadow shadow-mapSize={[1024, 1024]} shadow-radius={12} shadow-bias={-0.002}
      shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} />
    <mesh position-z={-4.4} receiveShadow><planeGeometry args={[60, 60]} /><shadowMaterial color="#5C4424" opacity={0.15} /></mesh>
    <group ref={root} rotation-x={0.42}>
      <mesh ref={e => { points.current[places.indexOf('mission')] = e }} castShadow receiveShadow><sphereGeometry args={[0.48, 48, 32]} /><Clay color={COLOR[flag]} /></mesh>
      {FLAGS.map(f => {
        const { radius, tilt, mark } = RING[f]
        return (
          <group key={f} rotation={[Math.PI / 2 + tilt[0], 0, tilt[1]]}>
            <mesh castShadow receiveShadow><torusGeometry args={[radius, 0.025 + 0.007 * weights[f], 16, 160]} /><Clay color={COLOR[f]} /></mesh>
            {ball(places.indexOf(f), radius, mark, 0.15, COLOR[f], 0)}
            {f === flag && spread('value', radius, 0.5, 0.17, '--gold', 0.018)}
          </group>
        )
      })}
      <group rotation={[Math.PI / 2 + 0.12, 0, 0.5]}>{spread('around', ORBIT, 1.1, 0.12, '--ink-2', 0.01)}</group>
    </group>
  </>
}
