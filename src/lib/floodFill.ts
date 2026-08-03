interface RGBA {
  r: number
  g: number
  b: number
  a: number
}

function colorsMatch(a: RGBA, b: RGBA, tolerance: number): boolean {
  const dr = a.r - b.r
  const dg = a.g - b.g
  const db = a.b - b.b
  const da = a.a - b.a
  return dr * dr + dg * dg + db * db + da * da <= tolerance * tolerance
}

/** Stack-based flood fill over canvas pixel data, starting at (startX, startY). */
export function floodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillColor: RGBA,
  tolerance = 32,
): void {
  const width = ctx.canvas.width
  const height = ctx.canvas.height
  const x0 = Math.floor(startX)
  const y0 = Math.floor(startY)
  if (x0 < 0 || x0 >= width || y0 < 0 || y0 >= height) return

  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data

  const startPos = (y0 * width + x0) * 4
  const targetColor: RGBA = {
    r: data[startPos],
    g: data[startPos + 1],
    b: data[startPos + 2],
    a: data[startPos + 3],
  }

  if (colorsMatch(targetColor, fillColor, 1)) return

  const visited = new Uint8Array(width * height)
  const stack: number[] = [x0, y0]

  while (stack.length) {
    const y = stack.pop()!
    const x = stack.pop()!
    if (x < 0 || x >= width || y < 0 || y >= height) continue

    const idx = y * width + x
    if (visited[idx]) continue

    const pos = idx * 4
    const pixel: RGBA = {
      r: data[pos],
      g: data[pos + 1],
      b: data[pos + 2],
      a: data[pos + 3],
    }
    if (!colorsMatch(pixel, targetColor, tolerance)) continue

    visited[idx] = 1
    data[pos] = fillColor.r
    data[pos + 1] = fillColor.g
    data[pos + 2] = fillColor.b
    data[pos + 3] = fillColor.a

    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1)
  }

  ctx.putImageData(imageData, 0, 0)
}

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.substring(0, 2), 16)
  const g = parseInt(clean.substring(2, 4), 16)
  const b = parseInt(clean.substring(4, 6), 16)
  return { r, g, b, a: alpha }
}
