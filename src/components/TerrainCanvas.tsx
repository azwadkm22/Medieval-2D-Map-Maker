import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import type { Point, Tool } from '../types'
import { floodFill, hexToRgba } from '../lib/floodFill'

const LAND_COLOR = '#5c9a52'

interface TerrainCanvasProps {
  width: number
  height: number
  tool: Tool
  brushColor: string
  brushSize: number
  zoom: number
  // Called right before a brush stroke or bucket fill starts mutating pixels, so a caller can
  // snapshot the current pixels as an undo target first.
  onBeforePaint?: () => void
}

export interface TerrainCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null
  getSnapshot: () => string | null
  restoreSnapshot: (dataUrl: string) => void
}

const TerrainCanvas = forwardRef<TerrainCanvasHandle, TerrainCanvasProps>(function TerrainCanvas(
  { width, height, tool, brushColor, brushSize, zoom, onBeforePaint },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const isPaintingRef = useRef(false)

  // Initial land fill, once, when the canvas is created.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = LAND_COLOR
    ctx.fillRect(0, 0, width, height)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
    getSnapshot: () => canvasRef.current?.toDataURL('image/png') ?? null,
    restoreSnapshot: (dataUrl: string) => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      const img = new Image()
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)
      }
      img.src = dataUrl
    },
  }))

  const getPos = (e: React.PointerEvent<HTMLDivElement>): Point => {
    const rect = wrapperRef.current!.getBoundingClientRect()
    return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom }
  }

  const paintAt = (p: Point) => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = brushColor
    ctx.beginPath()
    ctx.arc(p.x, p.y, brushSize / 2, 0, Math.PI * 2)
    ctx.fill()
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = getPos(e)

    if (tool === 'brush') {
      onBeforePaint?.()
      isPaintingRef.current = true
      paintAt(p)
    } else if (tool === 'bucket') {
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        onBeforePaint?.()
        floodFill(ctx, p.x, p.y, hexToRgba(brushColor), 40)
      }
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool === 'brush' && isPaintingRef.current) {
      paintAt(getPos(e))
    }
  }

  const stopPainting = () => {
    isPaintingRef.current = false
  }

  return (
    <div
      ref={wrapperRef}
      className="terrain-wrapper"
      style={{ width, height, cursor: tool === 'select' ? 'default' : 'crosshair' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopPainting}
      onPointerLeave={stopPainting}
    >
      <canvas ref={canvasRef} width={width} height={height} className="terrain-canvas" />
    </div>
  )
})

export default TerrainCanvas
