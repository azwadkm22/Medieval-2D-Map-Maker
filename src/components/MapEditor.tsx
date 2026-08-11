import { useEffect, useRef, useState } from 'react'
import Toolbar, { type Category } from './Toolbar'
import MapCanvas, { type MapCanvasHandle } from './MapCanvas'
import type { Building, MapConfig, PlaceableKind, Road, RoadStyle, Tool, Water } from '../types'

interface MapEditorProps {
  mapConfig: MapConfig
  onReset: () => void
}

interface Snapshot {
  buildings: Building[]
  roads: Road[]
  waterBodies: Water[]
  terrain: string | null
}

const HISTORY_LIMIT = 50
const HISTORY_DEBOUNCE_MS = 400

const PLACING_SIZES: Record<PlaceableKind, number> = {
  house: 44,
  tree: 20,
  large_tree: 36,
  well: 44,
  fountain: 44,
  watchtower: 34,
  archery_range: 44,
  bakery: 44,
  barracks_hall: 44,
  herbalist: 44,
  mill: 44,
  smith: 44,
  stable: 44,
  tavern: 44,
  trader: 44,
  training: 44,
  wizard: 44,
  arena: 56,
  bank: 44,
  barn: 44,
  bathhouse: 44,
  castle: 64,
  chemist: 44,
  dock: 44,
  guardhouse: 44,
  guild: 44,
  inn: 44,
  shrine: 44,
  storage: 44,
}
const ZOOM_LEVELS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]

function clampIndex(i: number, max: number): number {
  return Math.max(0, Math.min(max, i))
}

export default function MapEditor({ mapConfig, onReset }: MapEditorProps) {
  const [category, setCategory] = useState<Category>('land')
  const [tool, setTool] = useState<Tool>('brush')

  const [brushColor, setBrushColor] = useState('#5c9a52')
  const [brushSize, setBrushSize] = useState(28)

  const [roadColor, setRoadColor] = useState('#c9b27c')
  const [roadWidth, setRoadWidth] = useState(16)
  const [roadStyle, setRoadStyle] = useState<RoadStyle>('curved')
  const [roadPointCount, setRoadPointCount] = useState(0)
  const [roads, setRoads] = useState<Road[]>([])
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null)

  const [waterColor, setWaterColor] = useState('#3a7ca8')
  const [waterWidth, setWaterWidth] = useState(28)
  const [waterStyle, setWaterStyle] = useState<RoadStyle>('curved')
  const [waterPointCount, setWaterPointCount] = useState(0)
  const [waterBodies, setWaterBodies] = useState<Water[]>([])
  const [selectedWaterId, setSelectedWaterId] = useState<string | null>(null)

  const [wallColor, setWallColor] = useState('#8a8a8a')
  const [wallWidth, setWallWidth] = useState(20)
  const [wallStyle, setWallStyle] = useState<RoadStyle>('straight')

  const [placingKind, setPlacingKind] = useState<PlaceableKind>('house')

  const [buildings, setBuildings] = useState<Building[]>([])
  const [selectedBuildingIds, setSelectedBuildingIds] = useState<string[]>([])

  const [zoom, setZoom] = useState(1)

  const mapCanvasRef = useRef<MapCanvasHandle>(null)
  const canvasScrollRef = useRef<HTMLDivElement>(null)

  // --- Undo/redo ---
  // Stacks live in refs, not state, so pushing/popping never fights with React's setState
  // batching/StrictMode double-invocation — `setHistoryVersion` only exists to force a
  // re-render when a background flush (debounce timer / global pointerup) changes the stacks
  // without already being part of a content-changing re-render.
  const undoStackRef = useRef<Snapshot[]>([])
  const redoStackRef = useRef<Snapshot[]>([])
  const pendingBeforeRef = useRef<Snapshot | null>(null)
  const debounceTimerRef = useRef<number | null>(null)
  const [, setHistoryVersion] = useState(0)

  const captureSnapshot = (): Snapshot => ({
    buildings,
    roads,
    waterBodies,
    terrain: mapCanvasRef.current?.getTerrainSnapshot() ?? null,
  })

  const flushPendingHistory = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    if (pendingBeforeRef.current) {
      undoStackRef.current = [...undoStackRef.current, pendingBeforeRef.current].slice(-HISTORY_LIMIT)
      redoStackRef.current = []
      pendingBeforeRef.current = null
      setHistoryVersion((v) => v + 1)
    }
  }

  // Marks the start of an undoable change. Repeated changes in quick succession (every
  // pointermove of a drag, every dab of a brush stroke) collapse into a single undo step — only
  // the state from before the *first* of them is captured, and it's only pushed onto the stack
  // once things settle (a debounce window passes, or the pointer is released).
  const recordBeforeChange = () => {
    if (pendingBeforeRef.current === null) {
      pendingBeforeRef.current = captureSnapshot()
    }
    if (debounceTimerRef.current !== null) window.clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = window.setTimeout(flushPendingHistory, HISTORY_DEBOUNCE_MS)
  }

  const applySnapshot = (snap: Snapshot) => {
    setBuildings(snap.buildings)
    setRoads(snap.roads)
    setWaterBodies(snap.waterBodies)
    if (snap.terrain) mapCanvasRef.current?.restoreTerrainSnapshot(snap.terrain)
    setSelectedBuildingIds([])
    setSelectedRoadId(null)
    setSelectedWaterId(null)
  }

  const handleUndo = () => {
    flushPendingHistory()
    const stack = undoStackRef.current
    if (stack.length === 0) return
    const target = stack[stack.length - 1]
    undoStackRef.current = stack.slice(0, -1)
    redoStackRef.current = [...redoStackRef.current, captureSnapshot()].slice(-HISTORY_LIMIT)
    applySnapshot(target)
    setHistoryVersion((v) => v + 1)
  }

  const handleRedo = () => {
    const stack = redoStackRef.current
    if (stack.length === 0) return
    const target = stack[stack.length - 1]
    redoStackRef.current = stack.slice(0, -1)
    undoStackRef.current = [...undoStackRef.current, captureSnapshot()].slice(-HISTORY_LIMIT)
    applySnapshot(target)
    setHistoryVersion((v) => v + 1)
  }

  const canUndo = undoStackRef.current.length > 0 || pendingBeforeRef.current !== null
  const canRedo = redoStackRef.current.length > 0

  const commitBuildings = (next: Building[]) => {
    recordBeforeChange()
    setBuildings(next)
  }

  const commitRoads = (next: Road[]) => {
    recordBeforeChange()
    setRoads(next)
  }

  const commitWaterBodies = (next: Water[]) => {
    recordBeforeChange()
    setWaterBodies(next)
  }

  // Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z redoes.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      e.preventDefault()
      if (e.shiftKey) handleRedo()
      else handleUndo()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [buildings, roads, waterBodies])

  // A pointerup anywhere settles the in-progress gesture immediately, rather than waiting out
  // the debounce — refs only, so this never needs a fresh closure across renders.
  useEffect(() => {
    window.addEventListener('pointerup', flushPendingHistory)
    return () => window.removeEventListener('pointerup', flushPendingHistory)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleZoomIn = () => {
    setZoom((z) => ZOOM_LEVELS[clampIndex(ZOOM_LEVELS.indexOf(z) + 1, ZOOM_LEVELS.length - 1)])
  }

  const handleZoomOut = () => {
    setZoom((z) => ZOOM_LEVELS[clampIndex(ZOOM_LEVELS.indexOf(z) - 1, ZOOM_LEVELS.length - 1)])
  }

  const handleZoomReset = () => setZoom(1)

  // Ctrl/Cmd+wheel zooms the canvas instead of the browser page. React's JSX onWheel is
  // registered passive, so preventDefault() there is silently ignored — a native listener
  // with { passive: false } is required to actually stop the browser's page-zoom.
  useEffect(() => {
    const el = canvasScrollRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      if (e.deltaY < 0) handleZoomIn()
      else if (e.deltaY > 0) handleZoomOut()
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [])

  const handleCategoryChange = (next: Category) => {
    setCategory(next)
    if (next === 'select') setTool('select')
    else if (next === 'land') setTool('brush')
    else if (next === 'road') setTool('road')
    else if (next === 'water') setTool('water')
    else if (next === 'buildings') {
      setPlacingKind('house')
      setTool('house')
    } else if (next === 'nature') {
      setPlacingKind('tree')
      setTool('house')
    } else if (next === 'wall') {
      setTool('select')
    }
  }

  const handleSelectedBuildingIdsChange = (ids: string[]) => {
    setSelectedBuildingIds(ids)
    if (ids.length > 0) {
      setSelectedRoadId(null)
      setSelectedWaterId(null)
    }
  }

  const handleSelectedRoadIdChange = (id: string | null) => {
    setSelectedRoadId(id)
    if (id) {
      setSelectedBuildingIds([])
      setSelectedWaterId(null)
    }
  }

  const handleSelectedWaterIdChange = (id: string | null) => {
    setSelectedWaterId(id)
    if (id) {
      setSelectedBuildingIds([])
      setSelectedRoadId(null)
    }
  }

  const handleDeleteSelected = () => {
    if (selectedBuildingIds.length > 0) {
      recordBeforeChange()
      setBuildings((bs) => bs.filter((b) => !selectedBuildingIds.includes(b.id)))
      setSelectedBuildingIds([])
    } else if (selectedRoadId) {
      recordBeforeChange()
      setRoads((rs) => rs.filter((r) => r.id !== selectedRoadId))
      setSelectedRoadId(null)
    } else if (selectedWaterId) {
      recordBeforeChange()
      setWaterBodies((ws) => ws.filter((w) => w.id !== selectedWaterId))
      setSelectedWaterId(null)
    }
  }

  const selectedBuildings = buildings.filter((b) => selectedBuildingIds.includes(b.id))
  // Only used to drive the "Reset rotation" button's disabled state — true (as a truthy number)
  // if any selected building has a non-zero rotation, so the button enables for a mixed group too.
  const selectedRotation = selectedBuildings.find((b) => b.rotation !== 0)?.rotation ?? selectedBuildings[0]?.rotation ?? null

  const handleResetRotation = () => {
    if (selectedBuildingIds.length === 0) return
    recordBeforeChange()
    setBuildings((bs) => bs.map((b) => (selectedBuildingIds.includes(b.id) ? { ...b, rotation: 0 } : b)))
  }

  // Width editing is only offered for plain roads and water here — not walls, which keep their
  // own dedicated width control in the Wall panel.
  const selectedPlainRoad = selectedRoadId
    ? (roads.find((r) => r.id === selectedRoadId && r.kind === 'road') ?? null)
    : null
  const selectedWater = selectedWaterId ? (waterBodies.find((w) => w.id === selectedWaterId) ?? null) : null
  const selectedPathWidth = selectedPlainRoad?.width ?? selectedWater?.width ?? null

  const handleSelectedPathWidthChange = (width: number) => {
    if (selectedPlainRoad) {
      recordBeforeChange()
      setRoads((rs) => rs.map((r) => (r.id === selectedPlainRoad.id ? { ...r, width } : r)))
    } else if (selectedWater) {
      recordBeforeChange()
      setWaterBodies((ws) => ws.map((w) => (w.id === selectedWater.id ? { ...w, width } : w)))
    }
  }

  return (
    <div className="app-shell">
      <Toolbar
        category={category}
        onCategoryChange={handleCategoryChange}
        tool={tool}
        onToolChange={setTool}
        brushColor={brushColor}
        onBrushColorChange={setBrushColor}
        brushSize={brushSize}
        onBrushSizeChange={setBrushSize}
        roadColor={roadColor}
        onRoadColorChange={setRoadColor}
        roadWidth={roadWidth}
        onRoadWidthChange={setRoadWidth}
        roadStyle={roadStyle}
        onRoadStyleChange={setRoadStyle}
        roadPointCount={roadPointCount}
        onFinishRoad={() => mapCanvasRef.current?.finishRoad()}
        onCancelRoad={() => mapCanvasRef.current?.cancelRoad()}
        waterColor={waterColor}
        onWaterColorChange={setWaterColor}
        waterWidth={waterWidth}
        onWaterWidthChange={setWaterWidth}
        waterStyle={waterStyle}
        onWaterStyleChange={setWaterStyle}
        waterPointCount={waterPointCount}
        onFinishWater={() => mapCanvasRef.current?.finishWater()}
        onCancelWater={() => mapCanvasRef.current?.cancelWater()}
        wallColor={wallColor}
        onWallColorChange={setWallColor}
        wallWidth={wallWidth}
        onWallWidthChange={setWallWidth}
        wallStyle={wallStyle}
        onWallStyleChange={setWallStyle}
        placingKind={placingKind}
        onPlacingKindChange={setPlacingKind}
        hasSelection={selectedBuildingIds.length > 0 || selectedRoadId !== null || selectedWaterId !== null}
        onDeleteSelected={handleDeleteSelected}
        selectedRotation={selectedRotation}
        onResetRotation={handleResetRotation}
        selectedPathWidth={selectedPathWidth}
        onSelectedPathWidthChange={handleSelectedPathWidthChange}
      />

      <div className="main-area">
        <header className="main-header">
          <h1>Map Editor</h1>
          <div className="header-actions">
            <button type="button" className="secondary" onClick={handleUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
              Undo
            </button>
            <button type="button" className="secondary" onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
              Redo
            </button>
            <button type="button" onClick={() => mapCanvasRef.current?.exportPNG()}>
              Export PNG
            </button>
            <button type="button" className="secondary" onClick={onReset}>
              New Map
            </button>
          </div>
        </header>

        <div className="zoom-controls">
          <button type="button" onClick={handleZoomIn} disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}>
            +
          </button>
          <button type="button" className="zoom-level" onClick={handleZoomReset} title="Reset to 100%">
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" onClick={handleZoomOut} disabled={zoom <= ZOOM_LEVELS[0]}>
            −
          </button>
        </div>

        <div className="canvas-scroll" ref={canvasScrollRef}>
          <MapCanvas
            ref={mapCanvasRef}
            width={mapConfig.width}
            height={mapConfig.height}
            tool={tool}
            brushColor={brushColor}
            brushSize={brushSize}
            roadColor={roadColor}
            roadWidth={roadWidth}
            roadStyle={roadStyle}
            roads={roads}
            onRoadsChange={commitRoads}
            selectedRoadId={selectedRoadId}
            onSelectedRoadIdChange={handleSelectedRoadIdChange}
            waterColor={waterColor}
            waterWidth={waterWidth}
            waterStyle={waterStyle}
            waterBodies={waterBodies}
            onWaterBodiesChange={commitWaterBodies}
            selectedWaterId={selectedWaterId}
            onSelectedWaterIdChange={handleSelectedWaterIdChange}
            wallColor={wallColor}
            wallWidth={wallWidth}
            wallStyle={wallStyle}
            placingKind={placingKind}
            placingSize={PLACING_SIZES[placingKind]}
            buildings={buildings}
            onBuildingsChange={commitBuildings}
            selectedBuildingIds={selectedBuildingIds}
            onSelectedBuildingIdsChange={handleSelectedBuildingIdsChange}
            onRoadPointCountChange={setRoadPointCount}
            onWaterPointCountChange={setWaterPointCount}
            onBeforeTerrainChange={recordBeforeChange}
            zoom={zoom}
          />
        </div>
      </div>
    </div>
  )
}
