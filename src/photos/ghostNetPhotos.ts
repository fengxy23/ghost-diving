import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { compressPhoto } from './compress'
import { isLocalPhotoRef } from './activityPhotos'

export const GHOST_NET_PHOTOS_BUCKET = 'ghost-net-photos'

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `pic-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export async function resolveGhostNetPhotoUrl(path: string): Promise<string> {
  if (isLocalPhotoRef(path)) return path
  if (!isSupabaseConfigured()) return path

  const { data, error } = await getSupabase()
    .storage.from(GHOST_NET_PHOTOS_BUCKET)
    .createSignedUrl(path, 60 * 60)

  if (error) throw new Error(error.message)
  if (!data?.signedUrl) throw new Error('Could not load photo')
  return data.signedUrl
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not store photo locally'))
    reader.readAsDataURL(blob)
  })
}

export async function uploadGhostNetPhoto(
  reportId: string,
  file: File,
): Promise<string> {
  const compressed = await compressPhoto(file)

  if (!isSupabaseConfigured()) {
    return blobToDataUrl(compressed)
  }

  const path = `${reportId}/${createId()}.jpg`
  const { error } = await getSupabase()
    .storage.from(GHOST_NET_PHOTOS_BUCKET)
    .upload(path, compressed, {
      contentType: 'image/jpeg',
      upsert: false,
      cacheControl: '3600',
    })

  if (error) throw new Error(error.message)
  return path
}

export async function deleteGhostNetPhoto(path: string): Promise<void> {
  if (isLocalPhotoRef(path) || !isSupabaseConfigured()) return

  const { error } = await getSupabase()
    .storage.from(GHOST_NET_PHOTOS_BUCKET)
    .remove([path])

  if (error) throw new Error(error.message)
}

export async function deleteAllGhostNetPhotos(
  reportId: string,
  paths: string[],
): Promise<void> {
  if (!isSupabaseConfigured()) return

  const toRemove = paths.filter((p) => !isLocalPhotoRef(p))
  if (toRemove.length === 0) {
    const { data } = await getSupabase()
      .storage.from(GHOST_NET_PHOTOS_BUCKET)
      .list(reportId)
    if (data?.length) {
      await getSupabase()
        .storage.from(GHOST_NET_PHOTOS_BUCKET)
        .remove(data.map((f) => `${reportId}/${f.name}`))
    }
    return
  }

  const { error } = await getSupabase()
    .storage.from(GHOST_NET_PHOTOS_BUCKET)
    .remove(toRemove)
  if (error) throw new Error(error.message)
}
