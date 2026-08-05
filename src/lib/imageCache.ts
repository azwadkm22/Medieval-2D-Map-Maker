const cache = new Map<string, Promise<HTMLImageElement>>()

/** Loads (and caches) an image so it can be drawn synchronously onto a canvas once resolved. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  let promise = cache.get(src)
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
    cache.set(src, promise)
  }
  return promise
}
