import type { Point, RoadStyle } from '../types'

/** Strokes a smooth Catmull-Rom curve through the given points onto the canvas context. */
export function strokeSmoothPath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  options: { color: string; width: number; dash?: number[]; closed?: boolean },
): void {
  if (points.length < 2) return
  const closed = !!options.closed && points.length >= 3

  ctx.save()
  ctx.strokeStyle = options.color
  ctx.lineWidth = options.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash(options.dash ?? [])
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)

  if (points.length === 2 && !closed) {
    ctx.lineTo(points[1].x, points[1].y)
  } else {
    const n = points.length
    const segmentCount = closed ? n : n - 1
    for (let i = 0; i < segmentCount; i++) {
      const p0 = closed ? points[(i - 1 + n) % n] : (points[i - 1] ?? points[i])
      const p1 = points[i % n]
      const p2 = points[(i + 1) % n]
      const p3 = closed ? points[(i + 2) % n] : (points[i + 2] ?? p2)

      const cp1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
      const cp2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }

      ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, p2.x, p2.y)
    }
  }

  ctx.stroke()
  ctx.restore()
}

/** Strokes straight line segments through the given points (no curve smoothing). */
export function strokeStraightPath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  options: { color: string; width: number; dash?: number[]; closed?: boolean },
): void {
  if (points.length < 2) return

  ctx.save()
  ctx.strokeStyle = options.color
  ctx.lineWidth = options.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash(options.dash ?? [])
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
  if (options.closed && points.length > 2) ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

/**
 * Builds an SVG path `d` string for the same Catmull-Rom curve strokeSmoothPath draws.
 * `gapSegments`, if given, are segment indices (points[i] to points[i+1], wrapping if closed)
 * to skip — used to render an open gate in a wall — starting a fresh subpath on the far side.
 */
export function smoothPathToSvgD(points: Point[], closed = false, gapSegments?: Set<number>): string {
  if (points.length < 2) return ''
  const n = points.length
  const isClosed = closed && n >= 3

  let d = ''
  let needMove = true
  const segmentCount = isClosed ? n : n - 1
  for (let i = 0; i < segmentCount; i++) {
    const p1 = points[i % n]
    const p2 = points[(i + 1) % n]

    if (gapSegments?.has(i)) {
      needMove = true
      continue
    }

    if (needMove) {
      d += `${d ? ' ' : ''}M ${p1.x} ${p1.y}`
      needMove = false
    }

    const p0 = isClosed ? points[(i - 1 + n) % n] : (points[i - 1] ?? points[i])
    const p3 = isClosed ? points[(i + 2) % n] : (points[i + 2] ?? p2)
    const cp1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const cp2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }

    d += ` C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${p2.x} ${p2.y}`
  }
  return d
}

/**
 * Builds an SVG path `d` string for the same straight-segment path strokeStraightPath draws.
 * See smoothPathToSvgD for `gapSegments`. The closing wraparound segment is treated as just
 * another segment (rather than a trailing `Z`) so it can be skipped like any other for a gate.
 */
export function straightPathToSvgD(points: Point[], closed = false, gapSegments?: Set<number>): string {
  if (points.length < 2) return ''
  const n = points.length
  const isClosed = closed && n > 2
  const segmentCount = isClosed ? n : n - 1

  let d = ''
  let needMove = true
  for (let i = 0; i < segmentCount; i++) {
    const a = points[i % n]
    const b = points[(i + 1) % n]

    if (gapSegments?.has(i)) {
      needMove = true
      continue
    }

    if (needMove) {
      d += `${d ? ' ' : ''}M ${a.x} ${a.y}`
      needMove = false
    }
    d += ` L ${b.x} ${b.y}`
  }
  return d
}

function cubicBezierAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t
  const a = mt * mt * mt
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

/** Approximates the same Catmull-Rom curve used by strokeSmoothPath as a dense polyline. */
export function sampleSmoothPath(points: Point[], samplesPerSegment = 12, closed = false): Point[] {
  if (points.length < 2) return points
  const n = points.length
  const isClosed = closed && n >= 3

  const result: Point[] = [points[0]]
  const segmentCount = isClosed ? n : n - 1
  for (let i = 0; i < segmentCount; i++) {
    const p0 = isClosed ? points[(i - 1 + n) % n] : (points[i - 1] ?? points[i])
    const p1 = points[i % n]
    const p2 = points[(i + 1) % n]
    const p3 = isClosed ? points[(i + 2) % n] : (points[i + 2] ?? p2)

    const cp1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const cp2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }

    for (let s = 1; s <= samplesPerSegment; s++) {
      result.push(cubicBezierAt(p1, cp1, cp2, p2, s / samplesPerSegment))
    }
  }
  return result
}

/** A dense polyline approximation of a road's rendered curve, used for hit-testing/snapping. */
export function sampleRoadPath(points: Point[], closed: boolean, style: RoadStyle): Point[] {
  if (style === 'straight') {
    return closed && points.length > 2 ? [...points, points[0]] : points
  }
  return sampleSmoothPath(points, 12, closed)
}

function nearestPointOnSegment(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return a
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq))
  return { x: a.x + t * dx, y: a.y + t * dy }
}

/** Finds the closest point to `candidate` lying anywhere on the given polyline. */
export function nearestPointOnPath(candidate: Point, path: Point[]): { point: Point; distance: number } {
  let best = { point: path[0], distance: Infinity }
  for (let i = 0; i < path.length - 1; i++) {
    const point = nearestPointOnSegment(candidate, path[i], path[i + 1])
    const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y)
    if (distance < best.distance) best = { point, distance }
  }
  return best
}

/**
 * Finds which control-point segment `candidate` is closest to, using straight lines between
 * consecutive control points (exact for straight roads, a simple-but-good-enough approximation
 * for curved ones). A new point should be inserted right after the returned index.
 */
export function nearestSegmentIndex(candidate: Point, points: Point[], closed = false): number {
  const n = points.length
  const segmentCount = closed && n >= 3 ? n : n - 1
  let bestIndex = 0
  let bestDistance = Infinity
  for (let i = 0; i < segmentCount; i++) {
    const a = points[i]
    const b = points[(i + 1) % n]
    const point = nearestPointOnSegment(candidate, a, b)
    const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y)
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = i
    }
  }
  return bestIndex
}

/** Standard ray-casting point-in-polygon test, used to hit-test clicks inside a filled (closed) shape. */
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    const crosses = a.y > point.y !== b.y > point.y
    if (!crosses) continue
    const xAtY = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    if (point.x < xAtY) inside = !inside
  }
  return inside
}

interface SnappablePath {
  id: string
  points: Point[]
  closed: boolean
  style: RoadStyle
}

/** Finds the nearest point on any of `paths` to `candidate`, and whether it's that path's start/end. */
export function findPathSnap<T extends SnappablePath>(
  candidate: Point,
  paths: T[],
  threshold: number,
): { point: Point; distance: number; pathId: string; endpoint: 'start' | 'end' | null } | null {
  let best: { point: Point; distance: number; pathId: string; endpoint: 'start' | 'end' | null } | null = null

  for (const path of paths) {
    const { point, distance } = nearestPointOnPath(candidate, sampleRoadPath(path.points, path.closed, path.style))
    if (distance > threshold) continue
    if (best && distance >= best.distance) continue

    let endpoint: 'start' | 'end' | null = null
    if (!path.closed) {
      const first = path.points[0]
      const last = path.points[path.points.length - 1]
      if (Math.hypot(point.x - first.x, point.y - first.y) <= threshold) endpoint = 'start'
      else if (Math.hypot(point.x - last.x, point.y - last.y) <= threshold) endpoint = 'end'
    }

    best = { point, distance, pathId: path.id, endpoint }
  }

  return best
}
