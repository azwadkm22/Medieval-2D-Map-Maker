import { useEffect, useRef, useState } from 'react'
import House from './House'
import type { Building, PlaceableKind, Point, Road, Tool, Water } from '../types'
import { nearestPointOnPath, nearestSegmentIndex, pointInPolygon, sampleRoadPath } from '../lib/spline'

const PATH_HIT_PADDING = 6
const PATH_CLICK_THRESHOLD = 5
const PATH_POINT_MERGE_RADIUS = 14
const MIN_BUILDING_SIZE = 16
const MAX_BUILDING_SIZE = 240
const BUILDING_SIZE_STEP = 8

interface DragState {
  ids: string[]
  startX: number
  startY: number
  originalPositions: { id: string; x: number; y: number }[]
}

interface MarqueeState {
  startX: number
  startY: number
  x: number
  y: number
}

interface RotateState {
  id: string
}

interface ResizeState {
  id: string
}

interface PathPointDragState {
  pathId: string
  pointIndex: number
}

interface PathDragState {
  pathId: string
  startX: number
  startY: number
  originalPoints: Point[]
  moved: boolean
}

interface BuildingLayerProps {
  width: number
  height: number
  tool: Tool
  placingKind: PlaceableKind
  placingSize: number
  buildings: Building[]
  onBuildingsChange: (buildings: Building[]) => void
  selectedBuildingIds: string[]
  onSelectedBuildingIdsChange: (ids: string[]) => void
  roads: Road[]
  onRoadsChange: (roads: Road[]) => void
  selectedRoadId: string | null
  onSelectedRoadIdChange: (id: string | null) => void
  waterBodies: Water[]
  onWaterBodiesChange: (waterBodies: Water[]) => void
  selectedWaterId: string | null
  onSelectedWaterIdChange: (id: string | null) => void
  zoom: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function distanceToPath(point: Point, path: Pick<Road, 'points' | 'closed' | 'style'>): number {
  return nearestPointOnPath(point, sampleRoadPath(path.points, path.closed, path.style)).distance
}

/** Shifts gate segment indices to follow a point inserted at `insertAt` (splits that segment). */
function shiftGatesForInsert(gateSegments: number[], insertAt: number): number[] {
  return gateSegments.map((g) => (g >= insertAt ? g + 1 : g))
}

/** Drops gates on the two segments touching a removed point, and shifts the rest to follow. */
function shiftGatesForDelete(gateSegments: number[], removedIndex: number, closed: boolean, oldLength: number): number[] {
  const prevSegment = closed ? (removedIndex - 1 + oldLength) % oldLength : removedIndex - 1
  return gateSegments
    .filter((g) => g !== removedIndex && g !== prevSegment)
    .map((g) => (g > removedIndex ? g - 1 : g))
}

/** A closed, filled water body is hit by clicking anywhere inside it, not just near its shore. */
function hitsClosedFill(point: Point, water: Water): boolean {
  return pointInPolygon(point, sampleRoadPath(water.points, water.closed, water.style))
}

export default function BuildingLayer({
  width,
  height,
  tool,
  placingKind,
  placingSize,
  buildings,
  onBuildingsChange,
  selectedBuildingIds,
  onSelectedBuildingIdsChange,
  roads,
  onRoadsChange,
  selectedRoadId,
  onSelectedRoadIdChange,
  waterBodies,
  onWaterBodiesChange,
  selectedWaterId,
  onSelectedWaterIdChange,
  zoom,
}: BuildingLayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const rotateRef = useRef<RotateState | null>(null)
  const resizeRef = useRef<ResizeState | null>(null)
  const roadPointDragRef = useRef<PathPointDragState | null>(null)
  const roadDragRef = useRef<PathDragState | null>(null)
  const waterPointDragRef = useRef<PathPointDragState | null>(null)
  const waterDragRef = useRef<PathDragState | null>(null)
  const [marquee, setMarquee] = useState<MarqueeState | null>(null)
  // Tracks whichever point was last clicked on the selected road/water, so Delete can target
  // just that point instead of always removing the whole object. Cleared whenever the selected
  // object, or the whole-object vs. single-point focus, changes.
  const [selectedRoadPointIndex, setSelectedRoadPointIndex] = useState<number | null>(null)
  const [selectedWaterPointIndex, setSelectedWaterPointIndex] = useState<number | null>(null)
  // Houses/handles only respond during select/house tools; the container itself also needs to
  // capture clicks during the gate tool (which has no handles of its own, just wall hit-testing).
  const interactive = tool === 'select' || tool === 'house'
  const containerInteractive = interactive || tool === 'gate'

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.key !== 'Delete' && e.key !== 'Backspace') return

      // While placing buildings, Delete should only ever remove the just-placed/selected
      // building — never a road/water leftover-selected from before switching to this tool.
      if (tool === 'house') {
        if (selectedBuildingIds.length > 0) {
          onBuildingsChange(buildings.filter((b) => !selectedBuildingIds.includes(b.id)))
          onSelectedBuildingIdsChange([])
        }
        return
      }

      // Otherwise only act in Select mode — otherwise this would delete a leftover selection
      // from before switching tools (e.g. while mid-placement of a new road).
      if (tool !== 'select') return
      if (selectedBuildingIds.length > 0) {
        onBuildingsChange(buildings.filter((b) => !selectedBuildingIds.includes(b.id)))
        onSelectedBuildingIdsChange([])
      } else if (selectedRoadId && selectedRoadPointIndex !== null) {
        handleRoadPointDelete(selectedRoadId, selectedRoadPointIndex)
        setSelectedRoadPointIndex(null)
      } else if (selectedRoadId) {
        onRoadsChange(roads.filter((r) => r.id !== selectedRoadId))
        onSelectedRoadIdChange(null)
      } else if (selectedWaterId && selectedWaterPointIndex !== null) {
        handleWaterPointDelete(selectedWaterId, selectedWaterPointIndex)
        setSelectedWaterPointIndex(null)
      } else if (selectedWaterId) {
        onWaterBodiesChange(waterBodies.filter((w) => w.id !== selectedWaterId))
        onSelectedWaterIdChange(null)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [
    tool,
    selectedBuildingIds,
    selectedRoadId,
    selectedRoadPointIndex,
    selectedWaterId,
    selectedWaterPointIndex,
    buildings,
    roads,
    waterBodies,
    onBuildingsChange,
    onRoadsChange,
    onWaterBodiesChange,
    onSelectedBuildingIdsChange,
    onSelectedRoadIdChange,
    onSelectedWaterIdChange,
  ])

  const deselectAll = () => {
    onSelectedBuildingIdsChange([])
    onSelectedRoadIdChange(null)
    onSelectedWaterIdChange(null)
    setSelectedRoadPointIndex(null)
    setSelectedWaterPointIndex(null)
  }

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / zoom
    const y = (e.clientY - rect.top) / zoom
    const point = { x, y }

    if (tool === 'house') {
      const newBuilding: Building = {
        id: crypto.randomUUID(),
        kind: placingKind,
        x,
        y,
        size: placingSize,
        rotation: 0,
      }
      onBuildingsChange([...buildings, newBuilding])
      onSelectedBuildingIdsChange([newBuilding.id])
      onSelectedRoadIdChange(null)
      onSelectedWaterIdChange(null)
      setSelectedRoadPointIndex(null)
      setSelectedWaterPointIndex(null)
      return
    }

    if (tool === 'gate') {
      const wall = roads.find(
        (road) => road.kind === 'wall' && distanceToPath(point, road) <= road.width / 2 + PATH_HIT_PADDING,
      )
      if (wall) {
        const segmentIndex = nearestSegmentIndex(point, wall.points, wall.closed)
        const gateSegments = wall.gateSegments.includes(segmentIndex)
          ? wall.gateSegments.filter((g) => g !== segmentIndex)
          : [...wall.gateSegments, segmentIndex]
        onRoadsChange(roads.map((r) => (r.id === wall.id ? { ...r, gateSegments } : r)))
      }
      return
    }

    if (tool === 'select') {
      // Grabbing/clicking the already-selected road's curve either drags the whole thing
      // or, if released without moving, inserts a new point there.
      if (selectedRoadId) {
        const road = roads.find((r) => r.id === selectedRoadId)
        if (road && distanceToPath(point, road) <= road.width / 2 + PATH_HIT_PADDING) {
          roadDragRef.current = {
            pathId: road.id,
            startX: x,
            startY: y,
            originalPoints: road.points.map((p) => ({ ...p })),
            moved: false,
          }
          setSelectedRoadPointIndex(null)
          return
        }
      }

      if (selectedWaterId) {
        const water = waterBodies.find((w) => w.id === selectedWaterId)
        if (water) {
          const hit = water.closed
            ? hitsClosedFill(point, water) || distanceToPath(point, water) <= PATH_HIT_PADDING
            : distanceToPath(point, water) <= water.width / 2 + PATH_HIT_PADDING
          if (hit) {
            waterDragRef.current = {
              pathId: water.id,
              startX: x,
              startY: y,
              originalPoints: water.points.map((p) => ({ ...p })),
              moved: false,
            }
            setSelectedWaterPointIndex(null)
            return
          }
        }
      }

      const hitRoad = roads.find((road) => distanceToPath(point, road) <= road.width / 2 + PATH_HIT_PADDING)
      if (hitRoad) {
        onSelectedRoadIdChange(hitRoad.id)
        onSelectedBuildingIdsChange([])
        onSelectedWaterIdChange(null)
        setSelectedRoadPointIndex(null)
        setSelectedWaterPointIndex(null)
        return
      }

      const hitWater = waterBodies.find((water) =>
        water.closed
          ? hitsClosedFill(point, water) || distanceToPath(point, water) <= PATH_HIT_PADDING
          : distanceToPath(point, water) <= water.width / 2 + PATH_HIT_PADDING,
      )
      if (hitWater) {
        onSelectedWaterIdChange(hitWater.id)
        onSelectedBuildingIdsChange([])
        onSelectedRoadIdChange(null)
        setSelectedRoadPointIndex(null)
        setSelectedWaterPointIndex(null)
        return
      }

      // Empty space: start a marquee drag. Finalized in stopInteraction — a plain click
      // (no real drag) deselects everything, same as before this existed.
      setMarquee({ startX: x, startY: y, x, y })
    }
  }

  const handleHousePointerDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    e.stopPropagation()
    if (!interactive) return
    const building = buildings.find((b) => b.id === id)
    if (!building) return

    // Grabbing a building that's already part of a multi-selection drags the whole group;
    // otherwise this click narrows the selection down to just this one building.
    const isPartOfGroup = selectedBuildingIds.length > 1 && selectedBuildingIds.includes(id)
    const dragIds = isPartOfGroup ? selectedBuildingIds : [id]
    if (!isPartOfGroup) {
      onSelectedBuildingIdsChange([id])
    }
    onSelectedRoadIdChange(null)
    onSelectedWaterIdChange(null)
    setSelectedRoadPointIndex(null)
    setSelectedWaterPointIndex(null)

    const rect = containerRef.current!.getBoundingClientRect()
    dragRef.current = {
      ids: dragIds,
      startX: (e.clientX - rect.left) / zoom,
      startY: (e.clientY - rect.top) / zoom,
      originalPositions: dragIds.map((did) => {
        const b = buildings.find((bb) => bb.id === did)
        return { id: did, x: b?.x ?? 0, y: b?.y ?? 0 }
      }),
    }
  }

  const handleRotateHandleDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    e.stopPropagation()
    if (!interactive) return
    onSelectedBuildingIdsChange([id])
    onSelectedRoadIdChange(null)
    onSelectedWaterIdChange(null)
    setSelectedRoadPointIndex(null)
    setSelectedWaterPointIndex(null)
    rotateRef.current = { id }
  }

  const handleResizeHandleDown = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    e.stopPropagation()
    if (!interactive) return
    onSelectedBuildingIdsChange([id])
    onSelectedRoadIdChange(null)
    onSelectedWaterIdChange(null)
    setSelectedRoadPointIndex(null)
    setSelectedWaterPointIndex(null)
    resizeRef.current = { id }
  }

  const handleRoadPointDown = (e: React.PointerEvent<HTMLDivElement>, roadId: string, pointIndex: number) => {
    e.stopPropagation()
    if (!interactive) return
    onSelectedRoadIdChange(roadId)
    onSelectedBuildingIdsChange([])
    onSelectedWaterIdChange(null)
    setSelectedRoadPointIndex(pointIndex)
    setSelectedWaterPointIndex(null)
    roadPointDragRef.current = { pathId: roadId, pointIndex }
  }

  const handleRoadPointDelete = (roadId: string, pointIndex: number) => {
    const road = roads.find((r) => r.id === roadId)
    if (!road || road.points.length <= 2) return
    const points = road.points.filter((_, i) => i !== pointIndex)
    const closed = points.length < 3 ? false : road.closed
    const gateSegments = shiftGatesForDelete(road.gateSegments, pointIndex, road.closed, road.points.length)
    onRoadsChange(roads.map((r) => (r.id === roadId ? { ...r, points, closed, gateSegments } : r)))
  }

  const handleWaterPointDown = (e: React.PointerEvent<HTMLDivElement>, waterId: string, pointIndex: number) => {
    e.stopPropagation()
    if (!interactive) return
    onSelectedWaterIdChange(waterId)
    onSelectedBuildingIdsChange([])
    onSelectedRoadIdChange(null)
    setSelectedWaterPointIndex(pointIndex)
    setSelectedRoadPointIndex(null)
    waterPointDragRef.current = { pathId: waterId, pointIndex }
  }

  const handleWaterPointDelete = (waterId: string, pointIndex: number) => {
    const water = waterBodies.find((w) => w.id === waterId)
    if (!water || water.points.length <= 2) return
    const points = water.points.filter((_, i) => i !== pointIndex)
    const closed = points.length < 3 ? false : water.closed
    onWaterBodiesChange(waterBodies.map((w) => (w.id === waterId ? { ...w, points, closed } : w)))
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current!.getBoundingClientRect()

    if (dragRef.current) {
      const drag = dragRef.current
      const x = (e.clientX - rect.left) / zoom
      const y = (e.clientY - rect.top) / zoom
      const dx = x - drag.startX
      const dy = y - drag.startY
      const originalById = new Map(drag.originalPositions.map((p) => [p.id, p]))
      onBuildingsChange(
        buildings.map((b) => {
          const orig = originalById.get(b.id)
          if (!orig) return b
          return { ...b, x: clamp(orig.x + dx, 0, width), y: clamp(orig.y + dy, 0, height) }
        }),
      )
      return
    }

    if (rotateRef.current) {
      const building = buildings.find((b) => b.id === rotateRef.current!.id)
      if (!building) return
      const dx = e.clientX - (rect.left + building.x * zoom)
      const dy = e.clientY - (rect.top + building.y * zoom)
      const rotation = Math.atan2(dx, -dy) * (180 / Math.PI)
      onBuildingsChange(buildings.map((b) => (b.id === building.id ? { ...b, rotation } : b)))
      return
    }

    if (resizeRef.current) {
      const building = buildings.find((b) => b.id === resizeRef.current!.id)
      if (!building) return
      const x = (e.clientX - rect.left) / zoom
      const y = (e.clientY - rect.top) / zoom
      // The handle sits at a corner, whose distance from center is half the diagonal of the
      // (square) footprint — so size = distance * sqrt(2). This stays correct regardless of the
      // building's current rotation, since it's based on Euclidean distance from the center
      // rather than the screen-space drag direction. Snapped to steps for a snappier, more
      // deliberate resize feel instead of smooth continuous scaling.
      const distance = Math.hypot(x - building.x, y - building.y)
      const rawSize = distance * Math.SQRT2
      const steppedSize = Math.round(rawSize / BUILDING_SIZE_STEP) * BUILDING_SIZE_STEP
      const size = clamp(steppedSize, MIN_BUILDING_SIZE, MAX_BUILDING_SIZE)
      if (size !== building.size) {
        onBuildingsChange(buildings.map((b) => (b.id === building.id ? { ...b, size } : b)))
      }
      return
    }

    if (roadPointDragRef.current) {
      const { pathId, pointIndex } = roadPointDragRef.current
      const x = clamp((e.clientX - rect.left) / zoom, 0, width)
      const y = clamp((e.clientY - rect.top) / zoom, 0, height)
      onRoadsChange(
        roads.map((road) =>
          road.id === pathId
            ? { ...road, points: road.points.map((p, i) => (i === pointIndex ? { x, y } : p)) }
            : road,
        ),
      )
      return
    }

    if (waterPointDragRef.current) {
      const { pathId, pointIndex } = waterPointDragRef.current
      const x = clamp((e.clientX - rect.left) / zoom, 0, width)
      const y = clamp((e.clientY - rect.top) / zoom, 0, height)
      onWaterBodiesChange(
        waterBodies.map((water) =>
          water.id === pathId
            ? { ...water, points: water.points.map((p, i) => (i === pointIndex ? { x, y } : p)) }
            : water,
        ),
      )
      return
    }

    if (roadDragRef.current) {
      const drag = roadDragRef.current
      const dx = (e.clientX - rect.left) / zoom - drag.startX
      const dy = (e.clientY - rect.top) / zoom - drag.startY
      if (!drag.moved && Math.hypot(dx, dy) > PATH_CLICK_THRESHOLD) {
        drag.moved = true
      }
      if (drag.moved) {
        onRoadsChange(
          roads.map((road) =>
            road.id === drag.pathId
              ? {
                  ...road,
                  points: drag.originalPoints.map((p) => ({
                    x: clamp(p.x + dx, 0, width),
                    y: clamp(p.y + dy, 0, height),
                  })),
                }
              : road,
          ),
        )
      }
      return
    }

    if (waterDragRef.current) {
      const drag = waterDragRef.current
      const dx = (e.clientX - rect.left) / zoom - drag.startX
      const dy = (e.clientY - rect.top) / zoom - drag.startY
      if (!drag.moved && Math.hypot(dx, dy) > PATH_CLICK_THRESHOLD) {
        drag.moved = true
      }
      if (drag.moved) {
        onWaterBodiesChange(
          waterBodies.map((water) =>
            water.id === drag.pathId
              ? {
                  ...water,
                  points: drag.originalPoints.map((p) => ({
                    x: clamp(p.x + dx, 0, width),
                    y: clamp(p.y + dy, 0, height),
                  })),
                }
              : water,
          ),
        )
      }
      return
    }

    if (marquee) {
      setMarquee({ ...marquee, x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom })
    }
  }

  const stopInteraction = () => {
    dragRef.current = null
    rotateRef.current = null
    resizeRef.current = null

    if (marquee) {
      const draggedFar =
        Math.abs(marquee.x - marquee.startX) > PATH_CLICK_THRESHOLD ||
        Math.abs(marquee.y - marquee.startY) > PATH_CLICK_THRESHOLD
      if (draggedFar) {
        const minX = Math.min(marquee.startX, marquee.x)
        const maxX = Math.max(marquee.startX, marquee.x)
        const minY = Math.min(marquee.startY, marquee.y)
        const maxY = Math.max(marquee.startY, marquee.y)
        const idsInRect = buildings
          .filter((b) => b.x >= minX && b.x <= maxX && b.y >= minY && b.y <= maxY)
          .map((b) => b.id)
        onSelectedBuildingIdsChange(idsInRect)
        onSelectedRoadIdChange(null)
        onSelectedWaterIdChange(null)
        setSelectedRoadPointIndex(null)
        setSelectedWaterPointIndex(null)
      } else {
        deselectAll()
      }
      setMarquee(null)
    }

    const roadPointDrag = roadPointDragRef.current
    roadPointDragRef.current = null
    if (roadPointDrag) {
      const { pathId, pointIndex } = roadPointDrag
      const road = roads.find((r) => r.id === pathId)
      const draggedPoint = road?.points[pointIndex]
      // Dragging one end of an open road onto its other end joins them into a closed loop —
      // the now-redundant dragged endpoint is dropped and the road wraps back through the other.
      // Requires >= 4 points going in so at least 3 real vertices remain (a closed loop needs
      // 3 distinct points to enclose any area; 2 would just be a line traced back and forth).
      if (road && draggedPoint && !road.closed && road.points.length >= 4) {
        const lastIndex = road.points.length - 1
        const isEndpoint = pointIndex === 0 || pointIndex === lastIndex
        if (isEndpoint) {
          const otherEndpointIndex = pointIndex === 0 ? lastIndex : 0
          const otherEndpoint = road.points[otherEndpointIndex]
          const distance = Math.hypot(otherEndpoint.x - draggedPoint.x, otherEndpoint.y - draggedPoint.y)
          if (distance <= PATH_POINT_MERGE_RADIUS) {
            const points = road.points.filter((_, i) => i !== pointIndex)
            const gateSegments = shiftGatesForDelete(road.gateSegments, pointIndex, road.closed, road.points.length)
            onRoadsChange(roads.map((r) => (r.id === pathId ? { ...r, points, closed: true, gateSegments } : r)))
            setSelectedRoadPointIndex(null)
          }
        }
      }
    }

    const waterPointDrag = waterPointDragRef.current
    waterPointDragRef.current = null
    if (waterPointDrag) {
      const { pathId, pointIndex } = waterPointDrag
      const water = waterBodies.find((w) => w.id === pathId)
      const draggedPoint = water?.points[pointIndex]
      // Same loop-closing gesture as roads — closing a river this way turns it into a filled lake.
      if (water && draggedPoint && !water.closed && water.points.length >= 4) {
        const lastIndex = water.points.length - 1
        const isEndpoint = pointIndex === 0 || pointIndex === lastIndex
        if (isEndpoint) {
          const otherEndpointIndex = pointIndex === 0 ? lastIndex : 0
          const otherEndpoint = water.points[otherEndpointIndex]
          const distance = Math.hypot(otherEndpoint.x - draggedPoint.x, otherEndpoint.y - draggedPoint.y)
          if (distance <= PATH_POINT_MERGE_RADIUS) {
            const points = water.points.filter((_, i) => i !== pointIndex)
            onWaterBodiesChange(waterBodies.map((w) => (w.id === pathId ? { ...w, points, closed: true } : w)))
            setSelectedWaterPointIndex(null)
          }
        }
      }
    }

    const roadDrag = roadDragRef.current
    if (roadDrag) {
      if (!roadDrag.moved) {
        // Released without moving: treat as a click that adds a new point here.
        const road = roads.find((r) => r.id === roadDrag.pathId)
        if (road) {
          const insertAt =
            nearestSegmentIndex({ x: roadDrag.startX, y: roadDrag.startY }, road.points, road.closed) + 1
          const points = [...road.points]
          points.splice(insertAt, 0, { x: roadDrag.startX, y: roadDrag.startY })
          const gateSegments = shiftGatesForInsert(road.gateSegments, insertAt)
          onRoadsChange(roads.map((r) => (r.id === road.id ? { ...r, points, gateSegments } : r)))
        }
      }
      roadDragRef.current = null
    }

    const waterDrag = waterDragRef.current
    if (waterDrag) {
      if (!waterDrag.moved) {
        const water = waterBodies.find((w) => w.id === waterDrag.pathId)
        if (water) {
          const insertAt =
            nearestSegmentIndex({ x: waterDrag.startX, y: waterDrag.startY }, water.points, water.closed) + 1
          const points = [...water.points]
          points.splice(insertAt, 0, { x: waterDrag.startX, y: waterDrag.startY })
          onWaterBodiesChange(waterBodies.map((w) => (w.id === water.id ? { ...w, points } : w)))
        }
      }
      waterDragRef.current = null
    }
  }

  const selectedRoad = selectedRoadId && tool === 'select' ? roads.find((r) => r.id === selectedRoadId) : undefined
  const selectedWater =
    selectedWaterId && tool === 'select' ? waterBodies.find((w) => w.id === selectedWaterId) : undefined

  return (
    <div
      ref={containerRef}
      className="building-layer"
      style={{ width, height, pointerEvents: containerInteractive ? 'auto' : 'none' }}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopInteraction}
      onPointerLeave={stopInteraction}
    >
      {buildings.map((building) => (
        <House
          key={building.id}
          building={building}
          selected={selectedBuildingIds.includes(building.id)}
          interactive={interactive}
          rotatable={selectedBuildingIds.length === 1}
          onPointerDown={handleHousePointerDown}
          onRotateHandleDown={handleRotateHandleDown}
          onResizeHandleDown={handleResizeHandleDown}
        />
      ))}

      {selectedRoad?.points.map((p, i) => (
        <div
          key={i}
          className={i === selectedRoadPointIndex ? 'road-point-handle focused' : 'road-point-handle'}
          style={{ left: p.x, top: p.y }}
          onPointerDown={(e) => handleRoadPointDown(e, selectedRoad.id, i)}
          onDoubleClick={(e) => {
            e.stopPropagation()
            handleRoadPointDelete(selectedRoad.id, i)
            setSelectedRoadPointIndex(null)
          }}
        />
      ))}

      {selectedWater?.points.map((p, i) => (
        <div
          key={i}
          className={i === selectedWaterPointIndex ? 'road-point-handle focused' : 'road-point-handle'}
          style={{ left: p.x, top: p.y }}
          onPointerDown={(e) => handleWaterPointDown(e, selectedWater.id, i)}
          onDoubleClick={(e) => {
            e.stopPropagation()
            setSelectedWaterPointIndex(null)
            handleWaterPointDelete(selectedWater.id, i)
          }}
        />
      ))}

      {marquee && (
        <div
          className="marquee-select"
          style={{
            left: Math.min(marquee.startX, marquee.x),
            top: Math.min(marquee.startY, marquee.y),
            width: Math.abs(marquee.x - marquee.startX),
            height: Math.abs(marquee.y - marquee.startY),
          }}
        />
      )}
    </div>
  )
}
