import { forwardRef, useImperativeHandle, useRef } from 'react'
import TerrainCanvas, { type TerrainCanvasHandle } from './TerrainCanvas'
import WaterLayer, { type WaterLayerHandle } from './WaterLayer'
import RoadLayer, { type RoadLayerHandle } from './RoadLayer'
import BuildingLayer from './BuildingLayer'
import { getFootprint } from './House'
import type { Building, PlaceableKind, Road, RoadStyle, Tool, Water } from '../types'
import { smoothPathToSvgD, straightPathToSvgD, strokeSmoothPath, strokeStraightPath } from '../lib/spline'
import { darkenHex } from '../lib/color'
import { BUILDING_ICONS, BUILDING_PLATE_COLORS } from '../lib/buildingIcons'
import { loadImage } from '../lib/imageCache'

const GATE_PILLAR_RADIUS_FACTOR = 0.7
const WALL_BORDER_WIDTH = 3

function drawBuilding(ctx: CanvasRenderingContext2D, building: Building, icons: Map<string, HTMLImageElement>) {
  const { width, height } = getFootprint(building.size)
  const half = building.size / 2

  ctx.save()
  ctx.translate(building.x, building.y)
  ctx.rotate((building.rotation * Math.PI) / 180)
  ctx.lineWidth = 2

  const iconSrc = BUILDING_ICONS[building.kind]
  const icon = iconSrc ? icons.get(iconSrc) : undefined
  if (icon) {
    const plateColor = BUILDING_PLATE_COLORS[building.kind]
    ctx.fillStyle = plateColor?.bg ?? '#d9c9a0'
    ctx.strokeStyle = plateColor?.border ?? (plateColor ? darkenHex(plateColor.bg, 0.3) : '#8a6a4a')
    ctx.fillRect(-width / 2, -height / 2, width, height)
    ctx.strokeRect(-width / 2, -height / 2, width, height)
    const iconSize = building.size * 0.68
    ctx.drawImage(icon, -iconSize / 2, -iconSize / 2, iconSize, iconSize)
    ctx.restore()
    return
  }

  switch (building.kind) {
    case 'tree':
    case 'large_tree':
      ctx.fillStyle = '#3f7a3a'
      ctx.strokeStyle = '#2b5729'
      ctx.beginPath()
      ctx.arc(0, 0, half, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      break
    case 'house_cottage':
      ctx.fillStyle = '#c9a876'
      ctx.strokeStyle = '#7a5a3a'
      ctx.fillRect(-width * 0.4, -height * 0.15, width * 0.8, height * 0.6)
      ctx.strokeRect(-width * 0.4, -height * 0.15, width * 0.8, height * 0.6)
      ctx.fillStyle = '#6b3a2a'
      ctx.beginPath()
      ctx.moveTo(-width / 2, -height * 0.15)
      ctx.lineTo(width / 2, -height * 0.15)
      ctx.lineTo(0, -height / 2)
      ctx.closePath()
      ctx.fill()
      break
    case 'well':
      ctx.fillStyle = '#9a9a9a'
      ctx.strokeStyle = '#5a5a5a'
      ctx.beginPath()
      ctx.arc(0, 0, half, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#2a2a2a'
      ctx.beginPath()
      ctx.arc(0, 0, half * 0.5, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'fountain':
      ctx.fillStyle = '#c0c0c0'
      ctx.strokeStyle = '#7a7a7a'
      ctx.beginPath()
      ctx.arc(0, 0, half, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#5fa8d3'
      ctx.beginPath()
      ctx.arc(0, 0, half * 0.7, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#8a8a8a'
      ctx.beginPath()
      ctx.arc(0, 0, half * 0.3, 0, Math.PI * 2)
      ctx.fill()
      break
    default:
      ctx.fillStyle = '#8a5a34'
      ctx.strokeStyle = '#4a3220'
      ctx.fillRect(-half, -half, building.size, building.size)
      ctx.strokeRect(-half, -half, building.size, building.size)
      break
  }

  ctx.restore()
}

interface MapCanvasProps {
  width: number
  height: number
  tool: Tool
  brushColor: string
  brushSize: number
  roadColor: string
  roadWidth: number
  roadStyle: RoadStyle
  roads: Road[]
  onRoadsChange: (roads: Road[]) => void
  selectedRoadId: string | null
  onSelectedRoadIdChange: (id: string | null) => void
  waterColor: string
  waterWidth: number
  waterStyle: RoadStyle
  waterBodies: Water[]
  onWaterBodiesChange: (waterBodies: Water[]) => void
  selectedWaterId: string | null
  onSelectedWaterIdChange: (id: string | null) => void
  wallColor: string
  wallWidth: number
  wallStyle: RoadStyle
  placingKind: PlaceableKind
  placingSize: number
  buildings: Building[]
  onBuildingsChange: (buildings: Building[]) => void
  selectedBuildingId: string | null
  onSelectedBuildingIdChange: (id: string | null) => void
  onRoadPointCountChange?: (count: number) => void
  onWaterPointCountChange?: (count: number) => void
  zoom: number
}

export interface MapCanvasHandle {
  finishRoad: () => void
  cancelRoad: () => void
  finishWater: () => void
  cancelWater: () => void
  exportPNG: () => Promise<void>
}

const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(function MapCanvas(
  {
    width,
    height,
    tool,
    brushColor,
    brushSize,
    roadColor,
    roadWidth,
    roadStyle,
    roads,
    onRoadsChange,
    selectedRoadId,
    onSelectedRoadIdChange,
    waterColor,
    waterWidth,
    waterStyle,
    waterBodies,
    onWaterBodiesChange,
    selectedWaterId,
    onSelectedWaterIdChange,
    wallColor,
    wallWidth,
    wallStyle,
    placingKind,
    placingSize,
    buildings,
    onBuildingsChange,
    selectedBuildingId,
    onSelectedBuildingIdChange,
    onRoadPointCountChange,
    onWaterPointCountChange,
    zoom,
  },
  ref,
) {
  const terrainRef = useRef<TerrainCanvasHandle>(null)
  const roadLayerRef = useRef<RoadLayerHandle>(null)
  const waterLayerRef = useRef<WaterLayerHandle>(null)

  useImperativeHandle(ref, () => ({
    finishRoad: () => roadLayerRef.current?.finishRoad(),
    cancelRoad: () => roadLayerRef.current?.cancelRoad(),
    finishWater: () => waterLayerRef.current?.finishWater(),
    cancelWater: () => waterLayerRef.current?.cancelWater(),
    exportPNG: async () => {
      const terrainCanvas = terrainRef.current?.getCanvas()
      if (!terrainCanvas) return

      const output = document.createElement('canvas')
      output.width = width
      output.height = height
      const ctx = output.getContext('2d')
      if (!ctx) return

      const iconSrcs = [...new Set(buildings.map((b) => BUILDING_ICONS[b.kind]).filter((src): src is string => !!src))]
      const loadedIcons = await Promise.all(iconSrcs.map((src) => loadImage(src)))
      const icons = new Map(iconSrcs.map((src, i) => [src, loadedIcons[i]]))

      ctx.drawImage(terrainCanvas, 0, 0)

      for (const water of waterBodies) {
        if (water.closed) {
          const d = water.style === 'straight' ? straightPathToSvgD(water.points, true) : smoothPathToSvgD(water.points, true)
          const path2d = new Path2D(d)
          ctx.fillStyle = water.color
          ctx.fill(path2d)
          ctx.strokeStyle = darkenHex(water.color)
          ctx.lineWidth = 3
          ctx.lineJoin = 'round'
          ctx.stroke(path2d)
        } else {
          const strokeFn = water.style === 'straight' ? strokeStraightPath : strokeSmoothPath
          strokeFn(ctx, water.points, { color: water.color, width: water.width, closed: false })
        }
      }

      for (const road of roads) {
        const gaps = road.gateSegments.length ? new Set(road.gateSegments) : undefined
        const d =
          road.style === 'straight'
            ? straightPathToSvgD(road.points, road.closed, gaps)
            : smoothPathToSvgD(road.points, road.closed, gaps)
        const path2d = new Path2D(d)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (road.kind === 'wall') {
          ctx.strokeStyle = darkenHex(road.color)
          ctx.lineWidth = road.width + WALL_BORDER_WIDTH * 2
          ctx.stroke(path2d)
        }
        ctx.strokeStyle = road.color
        ctx.lineWidth = road.width
        ctx.stroke(path2d)

        if (road.kind === 'wall' && road.gateSegments.length) {
          const n = road.points.length
          const pillarIndices = new Set<number>()
          for (const i of road.gateSegments) {
            pillarIndices.add(i % n)
            pillarIndices.add((i + 1) % n)
          }
          const radius = road.width * GATE_PILLAR_RADIUS_FACTOR
          ctx.fillStyle = road.color
          ctx.strokeStyle = darkenHex(road.color)
          ctx.lineWidth = WALL_BORDER_WIDTH
          for (const i of pillarIndices) {
            const p = road.points[i]
            if (!p) continue
            ctx.beginPath()
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
          }
        }
      }

      for (const building of buildings) {
        drawBuilding(ctx, building, icons)
      }

      const link = document.createElement('a')
      link.download = 'medieval-map.png'
      link.href = output.toDataURL('image/png')
      link.click()
    },
  }))

  return (
    <div className="map-canvas-sizer" style={{ width: width * zoom, height: height * zoom }}>
      <div className="map-canvas" style={{ width, height, transform: `scale(${zoom})` }}>
        <TerrainCanvas
          ref={terrainRef}
          width={width}
          height={height}
          tool={tool}
          brushColor={brushColor}
          brushSize={brushSize}
          zoom={zoom}
        />
        <WaterLayer
          ref={waterLayerRef}
          width={width}
          height={height}
          tool={tool}
          waterColor={waterColor}
          waterWidth={waterWidth}
          waterStyle={waterStyle}
          waterBodies={waterBodies}
          onWaterBodiesChange={onWaterBodiesChange}
          selectedWaterId={selectedWaterId}
          onWaterPointCountChange={onWaterPointCountChange}
          zoom={zoom}
        />
        <RoadLayer
          ref={roadLayerRef}
          width={width}
          height={height}
          tool={tool}
          roadColor={roadColor}
          roadWidth={roadWidth}
          roadStyle={roadStyle}
          wallColor={wallColor}
          wallWidth={wallWidth}
          wallStyle={wallStyle}
          roads={roads}
          onRoadsChange={onRoadsChange}
          selectedRoadId={selectedRoadId}
          onRoadPointCountChange={onRoadPointCountChange}
          zoom={zoom}
        />
        <BuildingLayer
          width={width}
          height={height}
          tool={tool}
          placingKind={placingKind}
          placingSize={placingSize}
          buildings={buildings}
          onBuildingsChange={onBuildingsChange}
          selectedBuildingId={selectedBuildingId}
          onSelectedBuildingIdChange={onSelectedBuildingIdChange}
          roads={roads}
          onRoadsChange={onRoadsChange}
          selectedRoadId={selectedRoadId}
          onSelectedRoadIdChange={onSelectedRoadIdChange}
          waterBodies={waterBodies}
          onWaterBodiesChange={onWaterBodiesChange}
          selectedWaterId={selectedWaterId}
          onSelectedWaterIdChange={onSelectedWaterIdChange}
          zoom={zoom}
        />
      </div>
    </div>
  )
})

export default MapCanvas
