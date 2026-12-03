import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { ArrowLeft, ArrowRight, Bot, Check, Code2, Copy, Cuboid, Eye, FileCode2, Globe2, Grid3X3, LockKeyhole, RotateCcw, Save, Share2, ShieldCheck, Sparkles } from 'lucide-react'
import { ADVANCED_APP_URL, MAIN_APP_URL, PROGRAM_APP_URL } from './studioUrls'

type Project = { id: string; name: string; description: string; visibility: 'private' | 'public'; created_at: string; updated_at: string }
type ProjectFile = { id: string; kind: string; name: string; content: string; version: number }
type Payload = { project: Project; files: ProjectFile[]; isOwner: boolean }

const starterCode = `// Robotics Hub · Project firmware
// Firmware belongs to this project and is saved to its workspace.

#include <AccelStepper.h>

const int STEP_PIN = 2;
const int DIR_PIN = 3;
const int ENABLE_PIN = 8;

AccelStepper motor(AccelStepper::DRIVER, STEP_PIN, DIR_PIN);

void setup() {
  pinMode(ENABLE_PIN, OUTPUT);
  digitalWrite(ENABLE_PIN, LOW);
  motor.setMaxSpeed(800);
  motor.setAcceleration(300);
}

void loop() {
  motor.moveTo(1600);
  motor.runToPosition();
  motor.moveTo(0);
  motor.runToPosition();
}`
const starterCad = `{
  "assembly": "Robot assembly",
  "units": "mm",
  "parts": [
    { "name": "Chassis", "type": "Structure", "quantity": 1 },
    { "name": "Drive motor", "type": "Actuator", "quantity": 2 },
    { "name": "Controller", "type": "Electronics", "quantity": 1 },
    { "name": "Distance sensor", "type": "Sensor", "quantity": 1 }
  ],
  "notes": "Add dimensions, constraints and component references here."
}`

type CadPart = { id?: string; name: string; type: string; quantity: number; shape?: string; color?: string; dimensions?: [number, number, number]; position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] }

function readCadParts(raw: string): CadPart[] {
  try {
    const parsed = JSON.parse(raw) as { parts?: CadPart[] }
    return Array.isArray(parsed.parts) ? parsed.parts.filter(part => part && typeof part.name === 'string' && typeof part.type === 'string') : []
  } catch {
    return []
  }
}

function CadViewport({ cadData, onCadChange, onPartDrop, cameraStorageKey, editable = true }: { cadData: string; onCadChange?: (value: string) => void; onPartDrop?: (part: CadPart) => void; cameraStorageKey?: string; editable?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [showGrid, setShowGrid] = useState(true)
  const [viewMode, setViewMode] = useState<'solid' | 'wireframe'>('solid')
  const [resetView, setResetView] = useState(0)
  const [toolMode, setToolMode] = useState<'translate' | 'rotate' | 'scale'>('translate')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const selectedIdRef = useRef<string | null>(selectedId)
  const selectedIdsRef = useRef<string[]>(selectedIds)
  selectedIdRef.current = selectedId
  selectedIdsRef.current = selectedIds
  const [viewPreset, setViewPreset] = useState<'saved' | 'iso' | 'front' | 'back' | 'left' | 'right' | 'top'>('saved')
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const clipboardRef = useRef<CadPart[]>([])
  const cameraPoseRef = useRef<{ position: [number, number, number]; target: [number, number, number] } | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#101a24')
    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(host.clientHeight, 1), 0.1, 100)
    let savedPose = cameraPoseRef.current
    if (!savedPose && cameraStorageKey) {
      try {
        const stored = localStorage.getItem(`robotics-hub-camera:${cameraStorageKey}`)
        if (stored) savedPose = JSON.parse(stored) as { position: [number, number, number]; target: [number, number, number] }
      } catch { /* Ignore unavailable or invalid saved camera state. */ }
    }
    const cameraTarget: [number, number, number] = savedPose?.target || [0, 0.65, 0]
    const presetOffsets: Record<typeof viewPreset, [number, number, number]> = { saved: [6, 5, 7], iso: [6, 5, 7], front: [0, 1, 10], back: [0, 1, -10], left: [-10, 1, 0], right: [10, 1, 0], top: [0, 12, 0.01] }
    const presetPosition = new THREE.Vector3(...cameraTarget).add(new THREE.Vector3(...presetOffsets[viewPreset === 'saved' ? 'iso' : viewPreset]))
    camera.position.copy(viewPreset === 'saved' && savedPose ? new THREE.Vector3(...savedPose.position) : presetPosition)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(host.clientWidth, host.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    host.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xc6e7ff, 0x253342, 2.1))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(5, 8, 6)
    key.castShadow = true
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x65cbbb, 0.8)
    fill.position.set(-5, 2, -4)
    scene.add(fill)

    const assembly = new THREE.Group()
    scene.add(assembly)
    const metal = new THREE.MeshStandardMaterial({ color: 0x527f9b, metalness: 0.62, roughness: 0.32, wireframe: viewMode === 'wireframe' })
    const dark = new THREE.MeshStandardMaterial({ color: 0x172c3c, metalness: 0.38, roughness: 0.48, wireframe: viewMode === 'wireframe' })
    const accent = new THREE.MeshStandardMaterial({ color: 0x75d9c8, metalness: 0.25, roughness: 0.3, wireframe: viewMode === 'wireframe' })
    const parts = readCadParts(cadData)
    const roots = new Map<string, THREE.Group>()

    if (parts.length) {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 2.3), dark)
      chassis.position.set(0, 0.22, 0)
      chassis.castShadow = true
      chassis.receiveShadow = true
      assembly.add(chassis)
      parts.forEach((part, index) => {
        const id = part.id || `part-${index}`
        const root = new THREE.Group()
        root.name = part.name
        root.userData.partId = id
        const position = part.position || [((index % 4) - 1.5) * 0.82, 0.58, Math.floor(index / 4) * 0.72 - 0.55] as [number, number, number]
        const rotation = part.rotation || [0, 0, 0]
        const scale = part.scale || [1, 1, 1]
        root.position.set(...position)
        root.rotation.set(...rotation)
        root.scale.set(...scale)
        const type = part.type.toLowerCase()
        const dims = part.dimensions || [58, 42, 50]
        const sx = Math.max(0.05, Number(dims[0]) / 100)
        const sy = Math.max(0.05, Number(dims[1]) / 100)
        const sz = Math.max(0.05, Number(dims[2]) / 100)
        const material = new THREE.MeshStandardMaterial({ color: part.color || (/sensor|controller|electronic|board|mcu/.test(type) ? '#75d9c8' : /motor|actuator|servo/.test(type) ? '#527f9b' : '#31495a'), metalness: 0.38, roughness: 0.42, wireframe: viewMode === 'wireframe' })
        const quantity = Math.max(1, Math.min(4, Number(part.quantity) || 1))
        for (let copy = 0; copy < quantity; copy++) {
          const item = new THREE.Group()
          item.position.x = (copy - (quantity - 1) / 2) * 0.42
          const shape = (part.shape || (/motor|actuator|servo/.test(type) ? 'cylinder' : /sensor/.test(type) ? 'sphere' : 'box')).toLowerCase()
          let geometry: THREE.BufferGeometry
          if (shape === 'sphere') geometry = new THREE.SphereGeometry(Math.max(sx, sy, sz) / 2, 24, 18)
          else if (shape === 'cylinder') geometry = new THREE.CylinderGeometry(sx / 2, sx / 2, sy, 24)
          else if (shape === 'cone') geometry = new THREE.ConeGeometry(Math.max(sx, sz) / 2, sy, 24)
          else if (shape === 'torus') geometry = new THREE.TorusGeometry(Math.max(sx, sz) / 2, Math.max(0.025, Math.min(sx, sz) / 8), 12, 32)
          else if (shape === 'capsule') geometry = new THREE.CapsuleGeometry(Math.min(sx, sz) / 3, Math.max(0.05, sy - Math.min(sx, sz) / 1.5), 6, 16)
          else if (shape === 'wedge') {
            const wedge = new THREE.Shape()
            wedge.moveTo(-sx / 2, -sy / 2); wedge.lineTo(sx / 2, -sy / 2); wedge.lineTo(sx / 2, sy / 2); wedge.lineTo(-sx / 2, -sy / 2)
            geometry = new THREE.ExtrudeGeometry(wedge, { depth: sz, bevelEnabled: false })
            geometry.translate(0, 0, -sz / 2)
          } else geometry = new THREE.BoxGeometry(sx, sy, sz)
          const mesh = new THREE.Mesh(geometry, material)
          if (shape === 'cylinder' && /motor|actuator|servo/.test(type)) mesh.rotation.z = Math.PI / 2
          mesh.castShadow = true
          mesh.receiveShadow = true
          item.add(mesh)
          root.add(item)
        }
        roots.set(id, root)
        assembly.add(root)
      })
    }
    const grid = new THREE.GridHelper(16, 32, 0x426475, 0x263b4b)
    grid.position.y = -0.02
    scene.add(grid)
    grid.visible = showGrid
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    controls.target.set(...cameraTarget)
    controls.minDistance = 3
    controls.maxDistance = 18

    const transform = new TransformControls(camera, renderer.domElement)
    transform.setMode(toolMode)
    scene.add(transform.getHelper())
    transform.addEventListener('dragging-changed', event => {
      controls.enabled = !event.value
      if (!event.value && editable && onCadChange) {
        const object = transform.object
        const id = object?.userData.partId as string | undefined
        if (object && id) {
          const current = readCadParts(cadData)
          const updated = current.map((part, index) => {
            const partId = part.id || `part-${index}`
            return partId === id ? {
              ...part,
              id,
              position: [object.position.x, object.position.y, object.position.z] as [number, number, number],
              rotation: [object.rotation.x, object.rotation.y, object.rotation.z] as [number, number, number],
              scale: [object.scale.x, object.scale.y, object.scale.z] as [number, number, number],
            } : part
          })
          try {
            const parsed = JSON.parse(cadData) as Record<string, unknown>
            onCadChange(JSON.stringify({ ...parsed, parts: updated }, null, 2))
          } catch { /* keep the current editor text if it is invalid */ }
        }
      }
    })

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const selectionBox = document.createElement('div')
    selectionBox.className = 'cad-selection-box'
    selectionBox.style.display = 'none'
    host.appendChild(selectionBox)
    let boxStart: { x: number; y: number } | null = null
    let boxPointerId: number | null = null
    let orbitStart: { x: number; y: number } | null = null
    let orbitPointerId: number | null = null
    let leftPointerId: number | null = null
    const onPointerDown = (event: PointerEvent) => {
      if (!editable || transform.dragging) return
      if (event.button === 2 && event.shiftKey) {
        event.preventDefault()
        event.stopImmediatePropagation()
        const rect = renderer.domElement.getBoundingClientRect()
        boxStart = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        boxPointerId = event.pointerId
        controls.enabled = false
        selectionBox.style.display = 'block'
        selectionBox.style.left = `${boxStart.x}px`
        selectionBox.style.top = `${boxStart.y}px`
        selectionBox.style.width = '0px'
        selectionBox.style.height = '0px'
        renderer.domElement.setPointerCapture(event.pointerId)
        return
      }
      if (event.button === 0 && event.shiftKey) {
        event.preventDefault()
        event.stopImmediatePropagation()
        orbitStart = { x: event.clientX, y: event.clientY }
        orbitPointerId = event.pointerId
        controls.enabled = false
        renderer.domElement.setPointerCapture(event.pointerId)
        return
      }
      if (event.button !== 0) return
      // Plain left-drag is reserved for selecting/manipulating parts, not camera orbit.
      leftPointerId = event.pointerId
      controls.enabled = false
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(assembly.children, true)
      let node = hits[0]?.object as THREE.Object3D | undefined
      while (node && node.parent !== assembly && node.parent) node = node.parent
      const id = node?.userData.partId as string | undefined
      if (id) {
        setSelectedId(id)
        setSelectedIds([id])
        const root = roots.get(id)
        if (root) transform.attach(root)
      } else {
        setSelectedId(null)
        setSelectedIds([])
        transform.detach()
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      if (orbitStart && orbitPointerId === event.pointerId) {
        const dx = event.clientX - orbitStart.x
        const dy = event.clientY - orbitStart.y
        orbitStart = { x: event.clientX, y: event.clientY }
        const offset = camera.position.clone().sub(controls.target)
        const spherical = new THREE.Spherical().setFromVector3(offset)
        spherical.theta -= dx * 0.006
        spherical.phi = THREE.MathUtils.clamp(spherical.phi - dy * 0.006, 0.08, Math.PI - 0.08)
        camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical))
        camera.lookAt(controls.target)
        return
      }
      if (!boxStart || boxPointerId !== event.pointerId) return
      const rect = renderer.domElement.getBoundingClientRect()
      const x = event.clientX - rect.left, y = event.clientY - rect.top
      const left = Math.min(boxStart.x, x), top = Math.min(boxStart.y, y)
      selectionBox.style.left = `${left}px`
      selectionBox.style.top = `${top}px`
      selectionBox.style.width = `${Math.abs(x - boxStart.x)}px`
      selectionBox.style.height = `${Math.abs(y - boxStart.y)}px`
    }
    const onPointerUp = (event: PointerEvent) => {
      if (orbitPointerId === event.pointerId) {
        event.preventDefault()
        event.stopImmediatePropagation()
        orbitStart = null
        orbitPointerId = null
        controls.enabled = true
        return
      }
      if (leftPointerId === event.pointerId) {
        leftPointerId = null
        controls.enabled = true
      }
      if (!boxStart || boxPointerId !== event.pointerId) return
      const rect = renderer.domElement.getBoundingClientRect()
      const endX = event.clientX - rect.left, endY = event.clientY - rect.top
      const left = Math.min(boxStart.x, endX), right = Math.max(boxStart.x, endX)
      const top = Math.min(boxStart.y, endY), bottom = Math.max(boxStart.y, endY)
      const selected: string[] = []
      roots.forEach((root, id) => {
        const projected = root.position.clone().project(camera)
        const px = (projected.x * 0.5 + 0.5) * rect.width
        const py = (-projected.y * 0.5 + 0.5) * rect.height
        if (projected.z >= -1 && projected.z <= 1 && px >= left && px <= right && py >= top && py <= bottom) selected.push(id)
      })
      setSelectedIds(selected)
      setSelectedId(selected[0] || null)
      if (selected.length === 1) {
        const root = roots.get(selected[0])
        if (root) transform.attach(root)
      } else transform.detach()
      boxStart = null
      boxPointerId = null
      selectionBox.style.display = 'none'
      controls.enabled = true
    }
    const onContextMenu = (event: MouseEvent) => { event.preventDefault() }
    renderer.domElement.addEventListener('pointerdown', onPointerDown, true)
    renderer.domElement.addEventListener('pointermove', onPointerMove, true)
    renderer.domElement.addEventListener('pointerup', onPointerUp, true)
    renderer.domElement.addEventListener('pointercancel', onPointerUp, true)
    renderer.domElement.addEventListener('contextmenu', onContextMenu)
    
    const onDragOver = (event: DragEvent) => {
      const transfer = event.dataTransfer
      if (!editable || !transfer || !Array.from(transfer.types).includes('application/robotics-part')) return
      event.preventDefault()
      transfer.dropEffect = 'copy'
    }
    const onDropPart = (event: DragEvent) => {
      const raw = event.dataTransfer?.getData('application/robotics-part')
      if (!raw || !editable || !onPartDrop) return
      event.preventDefault()
      event.stopPropagation()
      try {
        const part = JSON.parse(raw) as CadPart
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.58)
        const point = new THREE.Vector3()
        if (!raycaster.ray.intersectPlane(ground, point)) return
        onPartDrop({
          ...part,
          id: part.id || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `part-${Date.now()}`),
          position: [THREE.MathUtils.clamp(point.x, -6, 6), 0.58, THREE.MathUtils.clamp(point.z, -6, 6)],
        })
      } catch {
        // Ignore invalid drag payloads.
      }
    }
    renderer.domElement.addEventListener('dragover', onDragOver)
    renderer.domElement.addEventListener('drop', onDropPart)
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      const keyName = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && keyName === 'c') {
        const currentSelectedIds = selectedIdsRef.current
        const currentSelectedId = selectedIdRef.current
        const ids = new Set(currentSelectedIds.length ? currentSelectedIds : currentSelectedId ? [currentSelectedId] : [])
        clipboardRef.current = readCadParts(cadData).filter((part, index) => ids.has(part.id || `part-${index}`))
        return
      }
      if ((event.ctrlKey || event.metaKey) && keyName === 'v') {
        if (onCadChange && clipboardRef.current.length) {
          const current = readCadParts(cadData)
          const copies = clipboardRef.current.map((part, index) => ({ ...part, id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `copy-${Date.now()}-${index}`, position: [((part.position?.[0] || 0) + 0.6), part.position?.[1] || 0.58, ((part.position?.[2] || 0) + 0.6)] as [number,number,number] }))
          try { const parsed = JSON.parse(cadData) as Record<string, unknown>; onCadChange(JSON.stringify({ ...parsed, parts: [...current, ...copies] }, null, 2)) } catch { /* ignore invalid CAD */ }
        }
        return
      }
      if (keyName === 'delete' || keyName === 'backspace') {
        const currentSelectedIds = selectedIdsRef.current
        const currentSelectedId = selectedIdRef.current
        const ids = new Set(currentSelectedIds.length ? currentSelectedIds : currentSelectedId ? [currentSelectedId] : [])
        if (onCadChange && ids.size) { const next = readCadParts(cadData).filter((part, index) => !ids.has(part.id || `part-${index}`)); try { const parsed = JSON.parse(cadData) as Record<string, unknown>; onCadChange(JSON.stringify({ ...parsed, parts: next }, null, 2)) } catch { /* ignore invalid CAD */ }; setSelectedId(null); setSelectedIds([]); transform.detach() }
        return
      }
      if (!['w', 'a', 's', 'd'].includes(keyName)) return
      event.preventDefault()
      const offset = camera.position.clone().sub(controls.target)
      const spherical = new THREE.Spherical().setFromVector3(offset)
      const angle = 0.045
      if (keyName === 'a') spherical.theta -= angle
      if (keyName === 'd') spherical.theta += angle
      if (keyName === 'w') spherical.phi = Math.max(0.08, spherical.phi - angle)
      if (keyName === 's') spherical.phi = Math.min(Math.PI - 0.08, spherical.phi + angle)
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical))
      camera.lookAt(controls.target)
    }
    window.addEventListener('keydown', onKeyDown)

    const currentSelectedId = selectedIdRef.current
    const selected = currentSelectedId ? roots.get(currentSelectedId) : undefined
    if (selected && editable) transform.attach(selected)
    else transform.detach()

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    let frame = 0
    const animate = () => {
      frame = requestAnimationFrame(animate)
      controls.update()
      cameraPoseRef.current = {
        position: [camera.position.x, camera.position.y, camera.position.z],
        target: [controls.target.x, controls.target.y, controls.target.z],
      }
      renderer.render(scene, camera)
    }
    animate()
    return () => {
      cameraPoseRef.current = {
        position: [camera.position.x, camera.position.y, camera.position.z],
        target: [controls.target.x, controls.target.y, controls.target.z],
      }
      if (cameraStorageKey) {
        try { localStorage.setItem(`robotics-hub-camera:${cameraStorageKey}`, JSON.stringify(cameraPoseRef.current)) } catch { /* Storage may be unavailable. */ }
      }
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, true)
      renderer.domElement.removeEventListener('pointermove', onPointerMove, true)
      renderer.domElement.removeEventListener('pointerup', onPointerUp, true)
      renderer.domElement.removeEventListener('pointercancel', onPointerUp, true)
      renderer.domElement.removeEventListener('contextmenu', onContextMenu)
      selectionBox.remove()
      window.removeEventListener('keydown', onKeyDown)
      renderer.domElement.removeEventListener('dragover', onDragOver)
      renderer.domElement.removeEventListener('drop', onDropPart)
      controls.dispose()
      transform.dispose()
      assembly.traverse(obj => { if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); const mats = Array.isArray(obj.material) ? obj.material : [obj.material]; mats.forEach(mat => mat.dispose()) } })
      grid.geometry.dispose()
      if (Array.isArray(grid.material)) grid.material.forEach(mat => mat.dispose()); else grid.material.dispose()
      metal.dispose(); dark.dispose(); accent.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement)
    }
  }, [showGrid, viewMode, resetView, cadData, toolMode, editable, onCadChange, onPartDrop, viewPreset])

  const copySelected = () => { const selected = readCadParts(cadData).filter((part, index) => selectedIds.includes(part.id || `part-${index}`) || (selectedIds.length === 0 && (part.id || `part-${index}`) === selectedId)); clipboardRef.current = selected; setContextMenu(null) }
  const pasteCopied = () => { if (onCadChange && clipboardRef.current.length) { const current = readCadParts(cadData); const copies = clipboardRef.current.map((part, index) => ({ ...part, id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `copy-${Date.now()}-${index}`, position: [((part.position?.[0] || 0) + 0.6), part.position?.[1] || 0.58, ((part.position?.[2] || 0) + 0.6)] as [number,number,number] })); try { const parsed = JSON.parse(cadData) as Record<string, unknown>; onCadChange(JSON.stringify({ ...parsed, parts: [...current, ...copies] }, null, 2)); setSelectedIds(copies.map(part => part.id || '')); setSelectedId(copies[0]?.id || null) } catch { /* ignore invalid CAD */ } } setContextMenu(null) }
  const deleteSelected = () => { if (onCadChange && (selectedIds.length || selectedId)) { const ids = new Set(selectedIds.length ? selectedIds : [selectedId as string]); const next = readCadParts(cadData).filter((part, index) => !ids.has(part.id || `part-${index}`)); try { const parsed = JSON.parse(cadData) as Record<string, unknown>; onCadChange(JSON.stringify({ ...parsed, parts: next }, null, 2)) } catch { /* ignore invalid CAD */ } } setSelectedId(null); setSelectedIds([]); setContextMenu(null) }

  return <div className="cad-viewport-wrap">
    <div ref={hostRef} className="cad-viewport"/>
    {editable && <div className="cad-transform-tools">
      <button className={toolMode === 'translate' ? 'active' : ''} title="Di chuyển" onClick={() => setToolMode('translate')}>Move</button>
      <button className={toolMode === 'rotate' ? 'active' : ''} title="Xoay" onClick={() => setToolMode('rotate')}>Rotate</button>
      <button className={toolMode === 'scale' ? 'active' : ''} title="Đổi kích thước" onClick={() => setToolMode('scale')}>Scale</button>
      <span>{selectedIds.length > 1 ? `Đã chọn ${selectedIds.length} linh kiện` : selectedId ? 'Đã chọn linh kiện' : 'Chọn linh kiện để chỉnh sửa'}</span>
    </div>}
    {editable && <div className="cad-view-cube" aria-label="Chọn hướng nhìn"><span>VIEW</span><button onClick={() => setViewPreset('top')}>TOP</button><div><button onClick={() => setViewPreset('left')}>L</button><button onClick={() => setViewPreset('front')}>F</button><button onClick={() => setViewPreset('right')}>R</button></div><button onClick={() => setViewPreset('back')}>BACK</button><button className="cad-view-iso" onClick={() => setViewPreset('iso')}>ISO</button></div>}
    {contextMenu && editable && <div className="cad-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} onPointerDown={event => event.stopPropagation()}><button onClick={copySelected}>Copy selected</button><button onClick={pasteCopied} disabled={!clipboardRef.current.length}>Paste</button><button onClick={deleteSelected} disabled={!selectedId && !selectedIds.length}>Delete selected</button><button onClick={() => setContextMenu(null)}>Close</button></div>}
    <div className="cad-floating-tools">
      <button title="Hiện/ẩn lưới" className={showGrid ? 'active' : ''} onClick={() => setShowGrid(v => !v)}><Grid3X3 size={16}/></button>
      <button title="Chế độ khung dây" className={viewMode === 'wireframe' ? 'active' : ''} onClick={() => setViewMode(v => v === 'solid' ? 'wireframe' : 'solid')}><Cuboid size={16}/></button>
      <button title="Đặt lại góc nhìn" onClick={() => setResetView(v => v + 1)}><RotateCcw size={16}/></button>
    </div>
    <div className="cad-view-hint">Chọn vật thể · Shift + click để chọn nhiều · WASD xoay camera · Chuột trái chọn/chỉnh linh kiện · Shift + kéo trái xoay camera · Kéo phải để pan · Shift + kéo phải để chọn vùng · Cuộn để zoom</div>
    <div className="cad-axis-widget">X <b>Y</b> Z</div>
  </div>
}

function CadStudio({ cad, setCad, code, setCode, busy, onSaveCad, onSaveCode, initialMode, projectId }: {
  cad: string
  setCad: (value: string) => void
  code: string
  setCode: (value: string) => void
  busy: boolean
  onSaveCad: () => void
  onSaveCode: () => void
  initialMode: 'beginner' | 'advanced'
  projectId: string
}) {
  const mode = initialMode
  const [terminal, setTerminal] = useState<string[]>(['Robotics Hub Test Console v0.1', 'Workspace ready. Chọn Test để kiểm tra cấu hình CAD.'])
  const [command, setCommand] = useState('')
  const parts = readCadParts(cad)
  const setParts = (next: CadPart[]) => {
    let data: Record<string, unknown> = {}
    try { data = JSON.parse(cad) as Record<string, unknown> } catch { /* start from a clean project model */ }
    setCad(JSON.stringify({ ...data, assembly: data.assembly || 'Robot assembly', units: data.units || 'mm', parts: next }, null, 2))
  }
  const addPart = (part: CadPart) => setParts([...parts, { ...part, id: part.id || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `part-${Date.now()}-${parts.length}`) }])
  const templates = [
    { label: 'Robot 2 bánh', parts: [{ name: 'Chassis', type: 'Structure', quantity: 1 }, { name: 'DC motor trái', type: 'Motor', quantity: 1 }, { name: 'DC motor phải', type: 'Motor', quantity: 1 }, { name: 'Controller board', type: 'Electronics', quantity: 1 }, { name: 'Distance sensor', type: 'Sensor', quantity: 1 }] },
    { label: 'Mạch cảm biến', parts: [{ name: 'Controller board', type: 'Electronics', quantity: 1 }, { name: 'Distance sensor', type: 'Sensor', quantity: 2 }, { name: 'Power module', type: 'Electronics', quantity: 1 }] },
    { label: 'Cánh tay robot', parts: [{ name: 'Base frame', type: 'Structure', quantity: 1 }, { name: 'Servo joint', type: 'Actuator', quantity: 3 }, { name: 'Gripper', type: 'Structure', quantity: 1 }, { name: 'Controller board', type: 'Electronics', quantity: 1 }] },
  ]
  const runTest = () => {
    try {
      const parsed = JSON.parse(cad) as { parts?: CadPart[]; units?: string }
      if (!Array.isArray(parsed.parts)) throw new Error('Không tìm thấy danh sách parts.')
      const invalid = parsed.parts.find(part => !part.name || !part.type || !Number.isFinite(Number(part.quantity)) || Number(part.quantity) < 1)
      if (invalid) throw new Error('Có linh kiện thiếu tên, loại hoặc số lượng hợp lệ.')
      setTerminal(lines => [...lines, '$ robotics-hub test', '✓ JSON hợp lệ', `✓ ${parsed.parts?.length ?? 0} nhóm linh kiện · ${parsed.parts?.reduce((sum, part) => sum + Number(part.quantity), 0) ?? 0} chi tiết`, `✓ Đơn vị: ${parsed.units || 'mm'}`, '✓ Đã cập nhật preview 3D', 'Test hoàn tất (kiểm tra cấu hình, chưa chạy mô phỏng vật lý).'])
    } catch (error) {
      setTerminal(lines => [...lines, '$ robotics-hub test', `✕ ${error instanceof Error ? error.message : 'CAD data không hợp lệ'}`])
    }
  }
  const runCommand = () => {
    const value = command.trim()
    if (!value) return
    const responses: Record<string, string[]> = {
      help: ['Lệnh hỗ trợ: help, ls, build, test, clear', 'Console này mô phỏng lệnh workspace, không phải shell hệ điều hành.'],
      ls: ['project.json', 'firmware/rover_firmware.ino', 'cad/assembly.json'],
      build: ['Đang kiểm tra cấu trúc project…', '✓ Project files đã sẵn sàng (demo build).'],
      test: ['Chạy kiểm tra CAD…'],
      clear: [],
    }
    if (value === 'clear') setTerminal([])
    else if (value === 'test') { setTerminal(lines => [...lines, `$ ${value}`]); runTest() }
    else setTerminal(lines => [...lines, `$ ${value}`, ...(responses[value] || ['Lệnh chưa hỗ trợ. Gõ help để xem danh sách.'])])
    setCommand('')
  }

  return <div className="cad-studio">
    <div className="cad-studio-head">
      <div><div className="project-eyebrow">ROBOT DESIGN WORKSPACE</div><h2><Cuboid size={20}/> CAD Studio</h2><p>{mode === 'beginner' ? 'Kéo thả linh kiện và lắp ráp trực quan.' : 'Chỉnh sửa dữ liệu CAD và firmware bằng code.'}</p></div>
      <div className="cad-mode-switch"><a href={`${mode === 'beginner' ? ADVANCED_APP_URL : PROGRAM_APP_URL}/project/${encodeURIComponent(projectId)}`}>{mode === 'beginner' ? 'Open Advanced' : 'Open Program'} <ArrowRight size={14}/></a></div>
    </div>

    {mode === 'beginner' && <div className="cad-beginner">
      <div className="cad-beginner-toolbar">
        <div><b>Block Library</b><span>Kéo linh kiện thẳng vào mô hình 3D</span></div>
        <div className="cad-template-buttons">{templates.map(template => <button key={template.label} onClick={() => setParts(template.parts)}>{template.label}</button>)}</div>
      </div>
      <div className="cad-beginner-layout">
        <aside className="cad-block-library">
          <div className="cad-library-title">LINH KIỆN</div>
          {[
            { name: 'Chassis', type: 'Structure', icon: '▰' },
            { name: 'DC Motor', type: 'Motor', icon: '⚙' },
            { name: 'Servo', type: 'Actuator', icon: '↻' },
            { name: 'Controller', type: 'Electronics', icon: '▦' },
            { name: 'Distance Sensor', type: 'Sensor', icon: '◉' },
            { name: 'Wheel', type: 'Structure', icon: '◍' },
          ].map(item => <div className={`cad-drag-block type-${item.type.toLowerCase()}`} key={item.name} draggable onDragStart={event => event.dataTransfer.setData('application/robotics-part', JSON.stringify({ ...item, quantity: 1 }))}><span>{item.icon}</span><b>{item.name}</b><small>{item.type}</small></div>)}
          <div className="cad-library-tip">Kéo linh kiện trực tiếp vào preview 3D. Chọn mẫu để bắt đầu nhanh.</div>
        </aside>
        <div className="cad-assembly-area" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const raw = event.dataTransfer.getData('application/robotics-part'); if (raw) { try { addPart(JSON.parse(raw) as CadPart) } catch { /* ignore malformed drag data */ } } }}>
          <div className="cad-assembly-title"><div><b>Workspace · Assembly</b><span>{parts.length} nhóm linh kiện</span></div><button onClick={() => setParts([])}>Xóa tất cả</button></div>
          {parts.length === 0 ? <div className="cad-drop-empty"><Cuboid size={32}/><b>Thả linh kiện vào đây</b><span>Hoặc chọn một mẫu robot phía trên</span></div> : <div className="cad-part-list">{parts.map((part, index) => <div className="cad-part-row" key={`${part.name}-${index}`}><span className="cad-part-symbol">{/motor|actuator/i.test(part.type) ? '⚙' : /sensor/i.test(part.type) ? '◉' : /electronic/i.test(part.type) ? '▦' : '▰'}</span><div className="cad-part-details"><b>{part.name}</b><small>{part.type}</small><div className="cad-part-options"><label>Shape <select value={part.shape || 'box'} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, shape: event.target.value } : item))}><option value="box">Box</option><option value="sphere">Sphere</option><option value="cylinder">Cylinder</option><option value="cone">Cone</option><option value="torus">Torus</option><option value="capsule">Capsule</option><option value="wedge">Wedge</option></select></label><label>Color <input aria-label="Màu linh kiện tùy chỉnh" type="color" value={part.color || '#527f9b'} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, color: event.target.value } : item))}/><span className="cad-color-swatches">{['#527f9b','#75d9c8','#e5a84b','#d87575','#9a83d5','#e7e9ed','#26323c'].map(color => <button key={color} type="button" title={`Chọn màu ${color}`} style={{ background: color }} onClick={() => setParts(parts.map((item, i) => i === index ? { ...item, color } : item))}/>)}</span></label><label>mm X/Y/Z <input className="cad-dim-input" type="number" min="1" max="2000" value={part.dimensions?.[0] || 58} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, dimensions: [Math.max(1, Number(event.target.value) || 1), ...(item.dimensions || [58,42,50]).slice(1)] as [number,number,number] } : item))}/><input className="cad-dim-input" type="number" min="1" max="2000" value={part.dimensions?.[1] || 42} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, dimensions: [(item.dimensions || [58,42,50])[0], Math.max(1, Number(event.target.value) || 1), (item.dimensions || [58,42,50])[2]] as [number,number,number] } : item))}/><input className="cad-dim-input" type="number" min="1" max="2000" value={part.dimensions?.[2] || 50} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, dimensions: [(item.dimensions || [58,42,50])[0], (item.dimensions || [58,42,50])[1], Math.max(1, Number(event.target.value) || 1)] as [number,number,number] } : item))}/></label></div></div><label>Qty <input type="number" min="1" max="20" value={part.quantity} onChange={event => setParts(parts.map((item, i) => i === index ? { ...item, quantity: Math.max(1, Math.min(20, Number(event.target.value) || 1)) } : item))}/></label><button aria-label={`Xóa ${part.name}`} onClick={() => setParts(parts.filter((_, i) => i !== index))}>×</button></div>)}</div>}
          <div className="cad-assembly-drop-note">＋ Thả thêm khối ở bất kỳ đâu trong vùng này</div>
        </div>
      </div>
      <div className="cad-preview-section"><div className="cad-subhead"><b>Live 3D Editor</b><span>Thả linh kiện trực tiếp vào mô hình — dữ liệu đồng bộ với Code</span></div><div className="project-cad-preview cad-direct-drop" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' }} onDrop={event => { event.preventDefault(); const raw = event.dataTransfer.getData('application/robotics-part'); if (raw) { try { addPart(JSON.parse(raw) as CadPart) } catch { /* ignore malformed drag data */ } } }}><CadViewport cadData={cad} onCadChange={setCad} onPartDrop={addPart} cameraStorageKey={projectId}/><div className="cad-preview-drop-hint">＋ Thả linh kiện vào đây để thêm trực tiếp vào mô hình</div><div className="project-cad-caption">Interactive 3D assembly · Orbit / Zoom · mm</div></div></div>
      <div className="cad-bottom-actions"><button className="project-save-btn" disabled={busy} onClick={onSaveCad}><Save size={15}/>{busy ? 'Đang lưu…' : 'Lưu thiết kế'}</button><button className="cad-test-btn" onClick={runTest}><Check size={15}/> Test cấu hình</button></div>
    </div>}

    {mode === 'advanced' && <div className="cad-advanced">
      <div className="cad-advanced-workbench">
        <div className="cad-file-tree"><b>EXPLORER</b><span>▾ { 'robot-project' }</span><small>▣ project.json</small><small>▣ cad/assembly.json</small><small>▣ firmware/rover_firmware.ino</small></div>
        <div className="cad-advanced-editor"><div className="cad-editor-tab"><span>▣ assembly.json</span><button onClick={onSaveCad}>Lưu CAD</button></div><textarea spellCheck={false} value={cad} onChange={event => setCad(event.target.value)}/><div className="cad-editor-tab"><span>⌘ rover_firmware.ino</span><button onClick={onSaveCode}>Lưu firmware</button></div><textarea className="cad-firmware-editor" spellCheck={false} value={code} onChange={event => setCode(event.target.value)}/></div>
      </div>
      <div className="cad-preview-section"><div className="cad-subhead"><b>Live 3D Preview</b><span>Code và Program cùng điều khiển một assembly</span><button className="cad-test-btn" onClick={runTest}><Check size={14}/> Run Test</button></div><div className="project-cad-preview cad-direct-drop" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' }} onDrop={event => { event.preventDefault(); const raw = event.dataTransfer.getData('application/robotics-part'); if (raw) { try { addPart(JSON.parse(raw) as CadPart) } catch { /* ignore malformed drag data */ } } }}><CadViewport cadData={cad} onCadChange={setCad}/><div className="cad-preview-drop-hint">＋ Thả linh kiện trực tiếp vào preview để cập nhật assembly</div><div className="project-cad-caption">Interactive 3D preview · Generated from assembly.json</div></div></div>
      <div className="cad-terminal"><div className="cad-terminal-head"><span>⌘ TERMINAL</span><button onClick={() => setTerminal([])}>Clear</button></div><div className="cad-terminal-output">{terminal.map((line, index) => <div key={index}>{line}</div>)}</div><div className="cad-terminal-input"><span>$</span><input value={command} onChange={event => setCommand(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') runCommand() }} placeholder="Nhập help, ls, build hoặc test…"/><button onClick={runCommand}>Run</button></div></div>
      <div className="cad-advanced-note">Terminal hiện là console mô phỏng lệnh của workspace; chưa thực thi shell hoặc biên dịch firmware thật.</div>
    </div>}
  </div>
}

async function readProject(id: string): Promise<Payload> {
  const response = await fetch(`/api/project?id=${encodeURIComponent(id)}`, { credentials: 'same-origin' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Không thể tải dự án.')
  return data as Payload
}

export default function ProjectWorkspace({ projectId, editorMode }: { projectId: string; editorMode?: 'program' | 'advanced' }) {
  const [payload, setPayload] = useState<Payload | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'cad' | 'code' | 'simulation'>(editorMode ? 'cad' : 'overview')
  const [code, setCode] = useState(starterCode)
  const [cad, setCad] = useState(starterCad)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)
  const lastSyncedRef = useRef({ cad: starterCad, code: starterCode })

  useEffect(() => {
    let alive = true
    readProject(projectId).then(data => {
      if (!alive) return
      setPayload(data)
      const firmware = data.files.find(file => file.kind === 'firmware')
      const cadFile = data.files.find(file => file.kind === 'cad')
      const savedCode = firmware?.content || starterCode
      const savedCad = cadFile?.content || starterCad
      lastSyncedRef.current = { cad: savedCad, code: savedCode }
      setCode(savedCode)
      setCad(savedCad)
    }).catch(error => { if (alive) setNotice(error instanceof Error ? error.message : 'Không thể tải workspace.') })
    return () => { alive = false }
  }, [projectId])

  // Poll the shared project record so Program and Advanced reflect each other's saved edits.
  useEffect(() => {
    if (!payload) return
    let alive = true
    let inFlight = false
    const sync = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const remote = await readProject(projectId)
        if (!alive) return
        const remoteCad = remote.files.find(file => file.kind === 'cad')?.content || starterCad
        const remoteCode = remote.files.find(file => file.kind === 'firmware')?.content || starterCode
        const previous = lastSyncedRef.current
        setCad(local => local === previous.cad ? remoteCad : local)
        setCode(local => local === previous.code ? remoteCode : local)
        lastSyncedRef.current = { cad: remoteCad, code: remoteCode }
        setPayload(current => current ? { ...current, project: remote.project, files: remote.files, isOwner: remote.isOwner } : remote)
      } catch {
        // A temporary network failure should not interrupt editing.
      } finally {
        inFlight = false
      }
    }
    const timer = window.setInterval(() => { void sync() }, 2500)
    return () => { alive = false; window.clearInterval(timer) }
  }, [projectId, payload !== null])

  const projectFiles = payload?.files ?? []
  const firmwareFile = projectFiles.find(file => file.kind === 'firmware')
  const cadFile = projectFiles.find(file => file.kind === 'cad')

  async function saveFile(kind: 'cad' | 'firmware', content: string) {
    setBusy(true)
    try {
      const response = await fetch('/api/project', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId, kind, content }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Không thể lưu dữ liệu.')
      const refreshed = await readProject(projectId)
      setPayload(refreshed)
      lastSyncedRef.current = {
        cad: refreshed.files.find(file => file.kind === 'cad')?.content || starterCad,
        code: refreshed.files.find(file => file.kind === 'firmware')?.content || starterCode,
      }
      setNotice(kind === 'cad' ? 'Đã lưu dữ liệu CAD vào dự án.' : 'Đã lưu firmware vào dự án.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể lưu dữ liệu.')
    } finally {
      setBusy(false)
    }
  }

  async function toggleShare() {
    if (!payload?.isOwner) return
    const visibility = payload.project.visibility === 'public' ? 'private' : 'public'
    setShareBusy(true)
    try {
      const response = await fetch('/api/project', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId, visibility }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Không thể đổi chế độ chia sẻ.')
      setPayload(current => current ? { ...current, project: { ...current.project, visibility: data.visibility } } : current)
      setNotice(visibility === 'public' ? 'Đã công khai toàn bộ dự án.' : 'Dự án đã chuyển về riêng tư.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể đổi chế độ chia sẻ.')
    } finally {
      setShareBusy(false)
    }
  }

  async function copyShareLink() {
    const url = `${MAIN_APP_URL}/template/${projectId}`
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Đã sao chép liên kết template của dự án.')
    } catch {
      setNotice(url)
    }
  }

  if (!payload) return <main className="project-shell"><div className="project-loading">{notice || 'Đang mở workspace dự án…'}</div></main>
  if (!payload.isOwner) return <ProjectTemplateView payload={payload}/>
  const { project } = payload

  return <main className="project-shell">
    <header className="project-topbar">
      <a className="project-back" href={`${MAIN_APP_URL}/dashboard/projects`}><ArrowLeft size={16}/> Dự án của tôi</a>
      <div className="project-brand"><Bot size={19}/> robotics<span>hub</span></div>
      <div className="project-owner-actions">
        <span className={project.visibility === 'public' ? 'project-status public' : 'project-status'}>{project.visibility === 'public' ? <Globe2 size={13}/> : <LockKeyhole size={13}/>} {project.visibility === 'public' ? 'Public' : 'Private'}</span>
        <button className="project-share-btn" onClick={toggleShare} disabled={shareBusy}><Share2 size={15}/> {project.visibility === 'public' ? 'Tắt chia sẻ' : 'Chia sẻ dự án'}</button>
        {project.visibility === 'public' && <button className="project-copy-btn" onClick={copyShareLink}><Copy size={15}/> Sao chép link</button>}
      </div>
    </header>
    <section className="project-heading">
      <div><div className="project-eyebrow"><Sparkles size={13}/> PROJECT WORKSPACE</div><h1>{project.name}</h1><p>{project.description || 'Chưa có mô tả cho dự án này.'}</p></div>
      <div className="project-owner-note"><ShieldCheck size={16}/> Chỉ chủ sở hữu có quyền chỉnh sửa dự án.</div>
    </section>
    <div className="project-workspace-layout">
      <aside className="project-workspace-nav">
        <div className="project-nav-label">PROJECT</div>
        <button className={activeTab === 'overview' ? 'selected' : ''} onClick={() => setActiveTab('overview')}><Bot size={16}/>Tổng quan</button>
        <button className={activeTab === 'cad' ? 'selected' : ''} onClick={() => setActiveTab('cad')}><Cuboid size={16}/>CAD Studio</button>
        <button className={activeTab === 'code' ? 'selected project-nav-nested' : 'project-nav-nested'} onClick={() => setActiveTab('code')}><Code2 size={15}/>Code Studio</button>
        <button className={activeTab === 'simulation' ? 'selected' : ''} onClick={() => setActiveTab('simulation')}><Sparkles size={16}/>Mô phỏng</button>
        <div className="project-nav-divider"/>
        <div className="project-nav-label">PROJECT DATA</div>
        <div className="project-file-status"><Cuboid size={14}/><span>CAD data</span><b>{cadFile ? 'Saved' : 'New'}</b></div>
        <div className="project-file-status"><FileCode2 size={14}/><span>Firmware</span><b>{firmwareFile ? 'Saved' : 'New'}</b></div>
      </aside>
      <section className="project-workspace-main">
        {activeTab === 'overview' && <div className="project-overview">
          <div className="project-overview-hero"><div><div className="project-eyebrow">YOUR PROJECT</div><h2>Mọi thành phần trong cùng một workspace.</h2><p>CAD, firmware và dữ liệu kỹ thuật được lưu theo dự án này — không dùng chung một bản code toàn trình duyệt nữa.</p></div><div className="project-overview-art"><Cuboid size={58}/></div></div>
          <div className="project-data-grid">
            <button onClick={() => setActiveTab('cad')}><Cuboid size={21}/><b>CAD Studio</b><span>Thiết kế và dữ liệu lắp ráp</span><small>{cadFile ? 'Đã có dữ liệu lưu' : 'Chưa lưu dữ liệu'}</small></button>
            <button onClick={() => setActiveTab('code')}><Code2 size={21}/><b>Code Studio</b><span>Firmware gắn với dự án</span><small>{firmwareFile ? 'Đã có firmware lưu' : 'Chưa lưu firmware'}</small></button>
            <button onClick={() => setActiveTab('simulation')}><Sparkles size={21}/><b>Mô phỏng</b><span>Cấu hình và kết quả mô phỏng</span><small>Engine đang phát triển</small></button>
          </div>
          <div className="project-privacy-card"><LockKeyhole size={18}/><div><b>{project.visibility === 'public' ? 'Dự án đang được chia sẻ' : 'Dự án đang ở chế độ riêng tư'}</b><p>{project.visibility === 'public' ? 'Người có liên kết template có thể xem toàn bộ nội dung dự án đã lưu.' : 'Chỉ tài khoản tạo dự án mới có thể mở workspace này.'}</p></div></div>
        </div>}
        {activeTab === 'cad' && <div className="project-editor-panel"><CadStudio projectId={projectId} cad={cad} setCad={setCad} code={code} setCode={setCode} busy={busy} onSaveCad={() => saveFile('cad', cad)} onSaveCode={() => saveFile('firmware', code)} initialMode={editorMode === 'advanced' ? 'advanced' : 'beginner'}/></div>}
        {activeTab === 'code' && <div className="project-editor-panel">
          <div className="project-panel-heading"><div><div className="project-eyebrow">FIRMWARE ENVIRONMENT</div><h2><Code2 size={20}/> Code Studio</h2><p>Firmware này thuộc riêng dự án “{project.name}”.</p></div><button className="project-save-btn" disabled={busy} onClick={() => saveFile('firmware', code)}><Save size={15}/> {busy ? 'Đang lưu…' : 'Lưu firmware'}</button></div>
          <div className="project-code-toolbar"><span><FileCode2 size={15}/> rover_firmware.ino</span><span>C++ · Arduino</span></div><textarea className="project-code-editor" spellCheck={false} value={code} onChange={event => setCode(event.target.value)}/>
          <div className="project-code-foot">Firmware được lưu trên D1 theo mã dự án, không lưu trong localStorage.</div>
        </div>}
        {activeTab === 'simulation' && <div className="project-editor-panel project-simulation-panel"><Sparkles size={36}/><h2>Simulation workspace</h2><p>Khu vực mô phỏng được gắn với dự án này. Engine vật lý chưa được tích hợp nên hiện chưa chạy mô phỏng thực tế.</p><div className="project-simulation-tags"><span>Physics</span><span>Kinematics</span><span>Collision</span><span>Sensor model</span></div></div>}
      </section>
    </div>
    {notice && <div className="project-toast"><Check size={15}/>{notice}</div>}
  </main>
}

export function ProjectTemplateView({ payload }: { payload: Payload }) {
  const { project, files } = payload
  const [tab, setTab] = useState<'overview' | 'cad' | 'firmware' | 'simulation' | 'documents'>('overview')
  const cad = files.find(file => file.kind === 'cad')?.content || 'Chủ dự án chưa thêm dữ liệu CAD.'
  const firmware = files.find(file => file.kind === 'firmware')?.content || 'Chủ dự án chưa thêm firmware.'
  const otherFiles = useMemo(() => files.filter(file => !['cad', 'firmware'].includes(file.kind)), [files])
  return <main className="project-template-shell">
    <header className="template-topbar"><a href="/" className="project-brand"><Bot size={19}/> robotics<span>hub</span></a><span className="template-public-label"><Globe2 size={14}/> PUBLIC PROJECT</span></header>
    <section className="template-hero"><div className="project-eyebrow">SHARED ROBOTICS PROJECT</div><h1>{project.name}</h1><p>{project.description || 'Dự án robotics được chia sẻ trên Robotics Hub.'}</p><div className="template-meta"><span><Eye size={14}/> Chế độ xem công khai</span><span><Cuboid size={14}/> Toàn bộ dự án</span></div></section>
    <div className="template-layout">
      <nav className="template-tabs">
        <button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}>Tổng quan</button>
        <button className={tab==='cad'?'active':''} onClick={()=>setTab('cad')}>CAD Studio</button>
        <button className={tab==='firmware'?'active template-tab-nested':''} onClick={()=>setTab('firmware')}>Code Studio</button>
        <button className={tab==='simulation'?'active':''} onClick={()=>setTab('simulation')}>Mô phỏng</button>
        <button className={tab==='documents'?'active':''} onClick={()=>setTab('documents')}>Tài liệu</button>
      </nav>
      <section className="template-content">
        {tab === 'overview' && <><h2>Tổng quan dự án</h2><p>{project.description || 'Không có mô tả bổ sung.'}</p><div className="template-resource-grid"><button onClick={()=>setTab('cad')}><Cuboid size={22}/><b>CAD Studio</b><span>{files.some(file=>file.kind==='cad')?'Có dữ liệu thiết kế':'Chưa có dữ liệu thiết kế'}</span></button><button onClick={()=>setTab('firmware')}><Code2 size={22}/><b>Code Studio</b><span>{files.some(file=>file.kind==='firmware')?'Có firmware trong dự án':'Chưa có firmware'}</span></button><button onClick={()=>setTab('simulation')}><Sparkles size={22}/><b>Mô phỏng</b><span>{otherFiles.some(file=>file.kind==='simulation')?'Có dữ liệu mô phỏng':'Chưa có dữ liệu mô phỏng'}</span></button><button onClick={()=>setTab('documents')}><FileCode2 size={22}/><b>Tài liệu</b><span>{otherFiles.filter(file=>file.kind==='document').length} tài liệu được lưu</span></button></div></>}
        {tab === 'cad' && <><h2>CAD Studio · Mô hình 3D</h2><p>Viewport dựng mô hình 3D từ danh sách linh kiện đã lưu trong dự án.</p><div className="project-cad-preview"><CadViewport cadData={cad} editable={false}/><div className="project-cad-caption">Interactive 3D preview · Read only</div></div><pre>{cad}</pre></>}
        {tab === 'firmware' && <><h2>Code Studio · Firmware</h2><p>Firmware là một phần của dự án được chia sẻ.</p><pre>{firmware}</pre></>}
        {tab === 'simulation' && <><h2>Dữ liệu mô phỏng</h2><p>{otherFiles.find(file=>file.kind==='simulation')?.content || 'Chưa có dữ liệu mô phỏng được lưu.'}</p></>}
        {tab === 'documents' && <><h2>Tài liệu dự án</h2>{otherFiles.filter(file=>file.kind==='document').length ? otherFiles.filter(file=>file.kind==='document').map(file=><article key={file.id}><h3>{file.name}</h3><pre>{file.content}</pre></article>) : <p>Chưa có tài liệu được lưu trong dự án.</p>}</>}
      </section>
    </div>
    <footer className="template-footer">Shared with Robotics Hub · BUILD · TEST · SHARE</footer>
  </main>
}


export function ProjectTemplateRoute({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    readProject(projectId).then(data => {
      if (alive) setPayload(data)
    }).catch(cause => {
      if (alive) setError(cause instanceof Error ? cause.message : 'Không thể tải template dự án.')
    })
    return () => { alive = false }
  }, [projectId])
  if (error) return <main className="project-template-shell"><header className="template-topbar"><a href="/" className="project-brand"><Bot size={19}/> robotics<span>hub</span></a></header><section className="template-error"><LockKeyhole size={28}/><h1>Không thể truy cập dự án</h1><p>{error}</p><a href="/">Về trang chủ</a></section></main>
  if (!payload) return <main className="project-template-shell"><div className="project-loading">Đang tải dự án được chia sẻ…</div></main>
  return <ProjectTemplateView payload={payload}/>
}
