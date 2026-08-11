import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Point, RoadStyle, Tool, Water } from '../types'
import { findPathSnap, smoothPathToSvgD, straightPathToSvgD } from '../lib/spline'
import { darkenHex } from '../lib/color'

const WATER_SNAP_RADIUS = 20
const LAKE_BORDER_WIDTH = 3

interface WaterLayerProps {
  width: number
  height: number
  tool: Tool
  waterColor: string
  waterWidth: number
  waterStyle: RoadStyle
  waterBodies: Water[]
  onWaterBodiesChange: (waterBodies: Water[]) => void
  selectedWaterId: string | null
  onWaterPointCountChange?: (count: number) => void
  zoom: number
}

export interface WaterLayerHandle {
  finishWater: () => void
  cancelWater: () => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function pathD(water: Pick<Water, 'points' | 'closed' | 'style'>): string {
  return water.style === 'straight'
    ? straightPathToSvgD(water.points, water.closed)
    : smoothPathToSvgD(water.points, water.closed)
}

const WaterLayer = forwardRef<WaterLayerHandle, WaterLayerProps>(function WaterLayer(
  {
    width,
    height,
    tool,
    waterColor,
    waterWidth,
    waterStyle,
    waterBodies,
    onWaterBodiesChange,
    selectedWaterId,
    onWaterPointCountChange,
    zoom,
  },
  ref,
) {
  const rootRef = useRef<SVGSVGElement>(null)
  const [waterPoints, setWaterPoints] = useState<Point[]>([])
  // Tracks whether the in-progress body's first point snapped onto an existing water body,
  // so finishWater() can merge into that body instead of starting a new one.
  const mergeInfoRef = useRef<{ waterId: string; endpoint: 'start' | 'end' } | null>(null)
  // Tracks whether a later point snapped back onto this body's own start point, so
  // finishWater() bakes a closed (filled, lake-like) shape instead of an open river.
  const closeLoopRef = useRef(false)

  useEffect(() => {
    onWaterPointCountChange?.(waterPoints.length)
  }, [waterPoints, onWaterPointCountChange])

  useEffect(() => {
    if (tool !== 'water') {
      setWaterPoints([])
      mergeInfoRef.current = null
      closeLoopRef.current = false
    }
  }, [tool])

  // See RoadLayer.finishRoad for why onWaterBodiesChange is not driven from inside a
  // setWaterPoints updater callback (StrictMode double-invocation would duplicate the merge).
  const finishWater = () => {
    if (waterPoints.length >= 2) {
      const closed = closeLoopRef.current
      const finalPoints = closed ? waterPoints.slice(0, -1) : waterPoints

      const merge = mergeInfoRef.current
      if (merge && !closed) {
        onWaterBodiesChange(
          waterBodies.map((water) => {
            if (water.id !== merge.waterId) return water
            const rest = finalPoints.slice(1)
            const merged =
              merge.endpoint === 'end'
                ? [...water.points, ...rest]
                : [...[...rest].reverse(), ...water.points]
            return { ...water, points: merged }
          }),
        )
      } else {
        onWaterBodiesChange([
          ...waterBodies,
          {
            id: crypto.randomUUID(),
            points: finalPoints,
            closed,
            style: waterStyle,
            color: waterColor,
            width: waterWidth,
          },
        ])
      }
    }
    mergeInfoRef.current = null
    closeLoopRef.current = false
    setWaterPoints([])
  }

  const cancelWater = () => {
    setWaterPoints([])
    mergeInfoRef.current = null
    closeLoopRef.current = false
  }

  useImperativeHandle(ref, () => ({ finishWater, cancelWater }))

  useEffect(() => {
    if (tool !== 'water') return

    const placeWaterPoint = (raw: Point) => {
      const clamped: Point = { x: clamp(raw.x, 0, width), y: clamp(raw.y, 0, height) }

      setWaterPoints((points) => {
        if (points.length >= 2) {
          const start = points[0]
          if (Math.hypot(clamped.x - start.x, clamped.y - start.y) <= WATER_SNAP_RADIUS) {
            closeLoopRef.current = true
            return [...points, { ...start }]
          }
        }

        const snap = findPathSnap(clamped, waterBodies, WATER_SNAP_RADIUS)
        const point = snap ? snap.point : clamped
        if (points.length === 0) {
          mergeInfoRef.current = snap?.endpoint ? { waterId: snap.pathId, endpoint: snap.endpoint } : null
        }
        return [...points, point]
      })
    }

    const isOnMap = (target: EventTarget | null) =>
      target instanceof Element && target.closest('.canvas-scroll') !== null

    const handleDown = (e: PointerEvent) => {
      if (!isOnMap(e.target)) return
      const rect = rootRef.current!.getBoundingClientRect()
      placeWaterPoint({ x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom })
    }

    const handleDblClick = (e: MouseEvent) => {
      if (!isOnMap(e.target)) return
      finishWater()
    }

    window.addEventListener('pointerdown', handleDown)
    window.addEventListener('dblclick', handleDblClick)
    return () => {
      window.removeEventListener('pointerdown', handleDown)
      window.removeEventListener('dblclick', handleDblClick)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, waterBodies, width, height, zoom])

  const selectedWater = selectedWaterId ? waterBodies.find((w) => w.id === selectedWaterId) : undefined

  return (
    <svg ref={rootRef} width={width} height={height} className="water-svg">
      {selectedWater && (
        <path
          d={pathD(selectedWater)}
          className="water-highlight"
          stroke="#e0a029"
          strokeWidth={selectedWater.width + 14}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {waterBodies.map((water) =>
        water.closed ? (
          <g key={water.id}>
            <path
              d={pathD(water)}
              fill="none"
              stroke={darkenHex(water.color)}
              strokeWidth={water.width + LAKE_BORDER_WIDTH * 2}
              strokeLinejoin="round"
            />
            <path d={pathD(water)} fill={water.color} stroke={water.color} strokeWidth={water.width} strokeLinejoin="round" />
          </g>
        ) : (
          <path
            key={water.id}
            d={pathD(water)}
            stroke={water.color}
            strokeWidth={water.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ),
      )}

      {waterPoints.length > 1 && (
        <path
          d={pathD({ points: waterPoints, closed: false, style: waterStyle })}
          stroke="rgba(20,20,20,0.6)"
          strokeWidth={Math.max(2, waterWidth * 0.4)}
          strokeDasharray="8 6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {waterPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} fill="#ffffff" stroke="#222222" strokeWidth={1.5} />
      ))}
    </svg>
  )
})

export default WaterLayer
