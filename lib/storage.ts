// lib/storage.ts
// Supabase Storage. Server only: the secret key bypasses every Storage policy,
// so who-may-do-what is checked in OUR code before anything here is called.
import 'server-only' // the build fails if browser code ever imports this file
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const BUCKET = 'firm-logos'

// Created on first use, once the env vars are loaded.
let client: SupabaseClient | null = null
function bucket() {
    // ??= means "if client is null or undefined, set it to createClient(...). Otherwise, leave it alone."
    // or use client = client ?? createClient(...)
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false }, // a server key, not a signed-in user
  })
  return client.storage.from(BUCKET)
}

// One file per firm, at a path built ONLY from the signed-in user's orgId (the tenant wall).
// No extension: replacing a PNG with a JPG overwrites the same file instead of leaving two.
const LOGO = 'logo'
const logoPath = (orgId: string) => `${orgId}/${LOGO}`

export async function saveFirmLogo(orgId: string, bytes: ArrayBuffer, contentType: string) {
  const { error } = await bucket().upload(logoPath(orgId), bytes, {
    contentType, // stored with the file, so downloads know it's a PNG or JPG
    upsert: true, // replace the existing logo
    cacheControl: '0',
  })
  if (error) throw new Error(`Logo upload failed: ${error.message}`)
}

/** The firm's logo, or null if it has none. */
export async function getFirmLogo(orgId: string) {
  const { data, error } = await bucket().download(logoPath(orgId))
  if (error || !data) return null
  return { bytes: await data.arrayBuffer(), contentType: data.type || 'image/png' }
}

/** Does the firm have a logo? Lists the firm's folder rather than downloading the file. */
export async function hasFirmLogo(orgId: string) {
  const { data } = await bucket().list(orgId, { search: LOGO })
  return (data ?? []).some((f) => f.name === LOGO)
}

export async function deleteFirmLogo(orgId: string) {
  const { error } = await bucket().remove([logoPath(orgId)])
  if (error) throw new Error(`Logo removal failed: ${error.message}`)
}