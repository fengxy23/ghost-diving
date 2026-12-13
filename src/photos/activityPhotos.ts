import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { compressPhoto } from './compress'

export const ACTIVITY_PHOTOS_BUCKET = 'activity-photos'

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `pic-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function isLocalPhotoRef(path: string): boolean {
  return path.startsWith('data:') || path.startsWith('blob:')
}

/** Signed URL for Storage paths; data/blob URLs pass through. */
export async function resolvePhotoUrl(path: string): Promise<string> {
  if (isLocalPhotoRef(path)) return path
  if (!isSupabaseConfigured()) return path

  const { data, error } = await getSupabase()
    .storage.from(ACTIVITY_PHOTOS_BUCKET)
    .createSignedUrl(path, 60 * 60)

  if (error) throw new Error(error.message)
  if (!data?.signedUrl) throw new Error('Could not load photo')
  return data.signedUrl
}

export async function resolvePhotoUrls(paths: string[]): Promise<string[]> {
  return Promise.all(paths.map((p) => resolvePhotoUrl(p)))
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not store photo locally'))
    reader.readAsDataURL(blob)
  })
}

/** Compress and store one new photo; returns the path (or data URL in local mode). */
export async function uploadActivityPhoto(
  activityId: string,
  file: File,
): Promise<string> {
  const compressed = await compressPhoto(file)

  if (!isSupabaseConfigured()) {
    return blobToDataUrl(compressed)
  }

  const path = `${activityId}/${createId()}.jpg`
  const { error } = await getSupabase()
    .storage.from(ACTIVITY_PHOTOS_BUCKET)
    .upload(path, compressed, {
      contentType: 'image/jpeg',
      upsert: false,
      cacheControl: '3600',
    })

  if (error) throw new Error(error.message)
  return path
}

export async function deleteActivityPhoto(path: string): Promise<void> {
  if (isLocalPhotoRef(path) || !isSupabaseConfigured()) return

  const { error } = await getSupabase()
    .storage.from(ACTIVITY_PHOTOS_BUCKET)
    .remove([path])

  if (error) throw new Error(error.message)
}

/** Best-effort cleanup of every object under an activity folder. */
export async function deleteAllActivityPhotos(
  activityId: string,
  paths: string[],
): Promise<void> {
  if (!isSupabaseConfigured()) return

  const toRemove = paths.filter((p) => !isLocalPhotoRef(p))
  if (toRemove.length === 0) {
    // Still try listing the folder in case paths were out of sync.
    const { data } = await getSupabase()
      .storage.from(ACTIVITY_PHOTOS_BUCKET)
      .list(activityId)
    if (data?.length) {
      await getSupabase()
        .storage.from(ACTIVITY_PHOTOS_BUCKET)
        .remove(data.map((f) => `${activityId}/${f.name}`))
    }
    return
  }

  const { error } = await getSupabase()
    .storage.from(ACTIVITY_PHOTOS_BUCKET)
    .remove(toRemove)
  if (error) throw new Error(error.message)
}
