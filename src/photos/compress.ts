/** Client-side image checks + compression before upload. */

export const MAX_PHOTOS_PER_ACTIVITY = 3
export const MAX_IMAGE_EDGE_PX = 1280
export const MAX_INPUT_BYTES = 12 * 1024 * 1024
/** Soft ceiling after compress; quality is stepped down to stay under this. */
export const MAX_OUTPUT_BYTES = 400 * 1024
const JPEG_QUALITY_STEPS = [0.72, 0.62, 0.52, 0.42]

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
])

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ''
}

export function assertAllowedPhotoFile(file: File): void {
  const type = (file.type || '').toLowerCase()
  const ext = extensionOf(file.name)

  if (type.startsWith('video/') || ['mp4', 'mov', 'm4v', 'webm', 'avi', 'mkv'].includes(ext)) {
    throw new Error('Videos are not allowed. Please choose a photo.')
  }

  const looksLikeImage =
    type.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'].includes(ext)

  if (!looksLikeImage) {
    throw new Error('Only photo files are allowed (JPEG, PNG, or WebP).')
  }

  if (type && !ALLOWED_IMAGE_TYPES.has(type) && !type.startsWith('image/')) {
    throw new Error('Only photo files are allowed (JPEG, PNG, or WebP).')
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('That photo is too large (max 12 MB). Pick a smaller one.')
  }
}

function loadImageBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file)
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not compress this photo.'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      quality,
    )
  })
}

/**
 * Resize so the longest edge is at most MAX_IMAGE_EDGE_PX, export JPEG,
 * and step quality down until under MAX_OUTPUT_BYTES when possible.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  assertAllowedPhotoFile(file)

  let bitmap: ImageBitmap
  try {
    bitmap = await loadImageBitmap(file)
  } catch {
    throw new Error(
      'Could not read that photo. Try JPEG or PNG (HEIC from some phones may not work in the browser).',
    )
  }

  const scale = Math.min(
    1,
    MAX_IMAGE_EDGE_PX / Math.max(bitmap.width, bitmap.height),
  )
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Could not compress this photo.')
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let best: Blob | null = null
  for (const quality of JPEG_QUALITY_STEPS) {
    const blob = await canvasToJpegBlob(canvas, quality)
    best = blob
    if (blob.size <= MAX_OUTPUT_BYTES) break
  }

  if (!best) throw new Error('Could not compress this photo.')
  return best
}
