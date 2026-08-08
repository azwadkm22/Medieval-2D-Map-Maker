import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Point, Road, RoadStyle, Tool } from '../types'
import { findPathSnap, smoothPathToSvgD, straightPathToSvgD } from '../lib/spline'
import { darkenHex } from '../lib/color'

const ROAD_SNAP_RADIUS = 20
const GATE_PILLAR_RADIUS_FACTOR = 0.7
const WALL_BORDER_WIDTH = 3

interface RoadLayerProps {
  width: number
  height: number
  tool: Tool
  roadColor: string
  roadWidth: number
  roadStyle: RoadStyle
  wallColor: string
  wallWidth: number
  wallStyle: RoadStyle
  roads: Road[]
  onRoadsChange: (roads: Road[]) => void
  selectedRoadId: string | null
  onRoadPointCountChange?: (count: number) => void
  zoom: number
}

export interface RoadLayerHandle {
  finishRoad: () => void
  cancelRoad: () => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function pathD(road: Pick<Road, 'points' | 'closed' | 'style'> & Partial<Pick<Road, 'gateSegments'>>): string {
  const gaps = road.gateSegments?.length ? new Set(road.gateSegments) : undefined
  return road.style === 'straight'
    ? straightPathToSvgD(road.points, road.closed, gaps)
    : smoothPathToSvgD(road.points, road.closed, gaps)
}

/** A round pillar at each spline point bordering a gate — the two ends of the gap it opens. */
function GatePillars({ road }: { road: Road }) {
  if (road.kind !== 'wall' || road.gateSegments.length === 0) return null
  const n = road.points.length
  const pillarIndices = new Set<number>()
  for (const i of road.gateSegments) {
    pillarIndices.add(i % n)
    pillarIndices.add((i + 1) % n)
  }
  const radius = road.width * GATE_PILLAR_RADIUS_FACTOR

  return (
    <>
      {[...pillarIndices].map((i) => {
        const p = road.points[i]
        if (!p) return null
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={radius}
            fill={road.color}
            stroke={darkenHex(road.color)}
            strokeWidth={WALL_BORDER_WIDTH}
          />
        )
      })}
    </>
  )
}

const RoadLayer = forwardRef<RoadLayerHandle, RoadLayerProps>(function RoadLayer(
  {
    width,
    height,
    tool,
    roadColor,
    roadWidth,
    roadStyle,
    wallColor,
    wallWidth,
    wallStyle,
    roads,
    onRoadsChange,
    selectedRoadId,
    onRoadPointCountChange,
    zoom,
  },
  ref,
) {
  const rootRef = useRef<SVGSVGElement>(null)
  const [roadPoints, setRoadPoints] = useState<Point[]>([])
  // Tracks whether the in-progress path's first point snapped onto an existing road/wall of the
  // same kind, so finishRoad() can merge into it instead of starting a new one.
  const mergeInfoRef = useRef<{ roadId: string; endpoint: 'start' | 'end' } | null>(null)
  // Tracks whether a later point snapped back onto this path's own start point,
  // so finishRoad() bakes a properly closed (wrap-around) curve instead of an open one.
  const closeLoopRef = useRef(false)

  const activeKind: 'road' | 'wall' = tool === 'wall' ? 'wall' : 'road'
  const activeColor = activeKind === 'wall' ? wallColor : roadColor
  const activeWidth = activeKind === 'wall' ? wallWidth : roadWidth
  const activeStyle = activeKind === 'wall' ? wallStyle : roadStyle
  const isPlacing = tool === 'road' || tool === 'wall'

  useEffect(() => {
    onRoadPointCountChange?.(roadPoints.length)
  }, [roadPoints, onRoadPointCountChange])

  // Clear any in-progress path when switching away from the road/wall tool.
  useEffect(() => {
    if (!isPlacing) {
      setRoadPoints([])
      mergeInfoRef.current = null
      closeLoopRef.current = false
    }
  }, [isPlacing])

  // Deliberately does NOT drive onRoadsChange (a side effect) from inside a setRoadPoints
  // updater callback: React (in StrictMode dev builds) invokes updater callbacks twice to
  // catch impure updaters, and a second invocation here — after mergeInfoRef had already been
  // cleared by the first — would silently overwrite a correct merge with a duplicate road.
  // finishRoad is only ever called directly (button/dblclick/ref), so it always closes over
  // this render's current `roadPoints` already; no updater indirection is needed to read it.
  const finishRoad = () => {
    if (roadPoints.length >= 2) {
      const closed = closeLoopRef.current
      // A closed loop's last point is a duplicate of its first (added by the self-snap);
      // drop it so the closed curve math doesn't double up that vertex.
      const finalPoints = closed ? roadPoints.slice(0, -1) : roadPoints

      const merge = mergeInfoRef.current
      if (merge && !closed) {
        onRoadsChange(
          roads.map((road) => {
            if (road.id !== merge.roadId) return road
            const rest = finalPoints.slice(1) // drop the point duplicated at the junction
            const merged =
              merge.endpoint === 'end'
                ? [...road.points, ...rest]
                : [...[...rest].reverse(), ...road.points]
            return { ...road, points: merged }
          }),
        )
      } else {
        onRoadsChange([
          ...roads,
          {
            id: crypto.randomUUID(),
            points: finalPoints,
            closed,
            style: activeStyle,
            color: activeColor,
            width: activeWidth,
            kind: activeKind,
            gateSegments: [],
          },
        ])
      }
    }
    mergeInfoRef.current = null
    closeLoopRef.current = false
    setRoadPoints([])
  }

  const cancelRoad = () => {
    setRoadPoints([])
    mergeInfoRef.current = null
    closeLoopRef.current = false
  }

  useImperativeHandle(ref, () => ({ finishRoad, cancelRoad }))

  // Road/wall points can be placed anywhere in the canvas viewport (even outside the map,
  // where they get clamped to the nearest edge), so this listens globally rather than
  // just on this layer's own element.
  useEffect(() => {
    if (!isPlacing) return
    const sameKindRoads = roads.filter((r) => r.kind === activeKind)

    const placeRoadPoint = (raw: Point) => {
      const clamped: Point = { x: clamp(raw.x, 0, width), y: clamp(raw.y, 0, height) }

      setRoadPoints((points) => {
        // Self-snap: closing the loop back onto this same path's own start point.
        if (points.length >= 2) {
          const start = points[0]
          if (Math.hypot(clamped.x - start.x, clamped.y - start.y) <= ROAD_SNAP_RADIUS) {
            closeLoopRef.current = true
            return [...points, { ...start }]
          }
        }

        const snap = findPathSnap(clamped, sameKindRoads, ROAD_SNAP_RADIUS)
        const point = snap ? snap.point : clamped
        if (points.length === 0) {
          mergeInfoRef.current = snap?.endpoint ? { roadId: snap.pathId, endpoint: snap.endpoint } : null
        }
        return [...points, point]
      })
    }

    const isOnMap = (target: EventTarget | null) =>
      target instanceof Element && target.closest('.canvas-scroll') !== null

    const handleDown = (e: PointerEvent) => {
      if (!isOnMap(e.target)) return
      const rect = rootRef.current!.getBoundingClientRect()
      placeRoadPoint({ x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom })
    }

    const handleDblClick = (e: MouseEvent) => {
      if (!isOnMap(e.target)) return
      finishRoad()
    }

    window.addEventListener('pointerdown', handleDown)
    window.addEventListener('dblclick', handleDblClick)
    return () => {
      window.removeEventListener('pointerdown', handleDown)
      window.removeEventListener('dblclick', handleDblClick)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlacing, activeKind, roads, width, height, zoom])

  const selectedRoad = selectedRoadId ? roads.find((r) => r.id === selectedRoadId) : undefined

  return (
    <svg ref={rootRef} width={width} height={height} className="road-svg">
      {selectedRoad && (
        <path
          d={pathD(selectedRoad)}
          className="road-highlight"
          stroke="#2f7d32"
          strokeWidth={selectedRoad.width + 10}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {roads.map((road) =>
        road.kind === 'wall' ? (
          <g key={road.id}>
            <path
              d={pathD(road)}
              stroke={darkenHex(road.color)}
              strokeWidth={road.width + WALL_BORDER_WIDTH * 2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d={pathD(road)}
              stroke={road.color}
              strokeWidth={road.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </g>
        ) : (
          <path
            key={road.id}
            d={pathD(road)}
            stroke={road.color}
            strokeWidth={road.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ),
      )}

      {roads.map((road) => (
        <GatePillars key={road.id} road={road} />
      ))}

      {roadPoints.length > 1 && (
        <path
          d={pathD({ points: roadPoints, closed: false, style: activeStyle })}
          stroke="rgba(20,20,20,0.6)"
          strokeWidth={Math.max(2, activeWidth * 0.4)}
          strokeDasharray="8 6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {roadPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} fill="#ffffff" stroke="#222222" strokeWidth={1.5} />
      ))}
    </svg>
  )
})

export default RoadLayer
