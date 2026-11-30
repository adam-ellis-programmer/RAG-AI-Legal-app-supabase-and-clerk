// app/api/firm/logo/route.ts
// The firm's logo. GET: any member of the firm can see it. POST / DELETE: firm admins only.
// An API route, not a server action: it handles a file upload, and a mobile app can use it too.
import { auth } from '@clerk/nextjs/server'
import { isDemoOrg } from '@/lib/demo'
import { LOGO_MAX_BYTES, sniffImageType } from '@/lib/logo'
import { deleteFirmLogo, getFirmLogo, saveFirmLogo } from '@/lib/storage'

export const runtime = 'nodejs'

/** The admin's orgId, or the error Response to send back. */
async function adminOrgId(): Promise<string | Response> {
  const { orgId, orgRole } = await auth()
  if (!orgId)
    return Response.json({ error: 'No firm selected.' }, { status: 401 })
  if (orgRole !== 'org:admin') {
    return Response.json(
      { error: 'Only firm admins can change the logo.' },
      { status: 403 },
    )
  }

  if (isDemoOrg(orgId)) {
    return Response.json(
      { error: 'The demo firm is read-only.' },
      { status: 403 },
    )
  }
  return orgId
}

export async function GET() {
  const { orgId } = await auth()
  if (!orgId) return new Response(null, { status: 401 })
  const logo = await getFirmLogo(orgId) // only ever THIS firm's logo
  if (!logo) return new Response(null, { status: 404 })
  return new Response(logo.bytes, {
    headers: {
      'Content-Type': logo.contentType,
      'Cache-Control': 'private, no-cache', // private: never stored by shared caches
    },
  })
}

export async function POST(req: Request) {
  const orgId = await adminOrgId()
  if (orgId instanceof Response) return orgId

  try {
    const form = await req.formData().catch(() => null)
    const file = form?.get('logo')
    if (!(file instanceof File)) {
      return Response.json(
        { error: 'Choose an image to upload.' },
        { status: 400 },
      )
    }
    if (file.size > LOGO_MAX_BYTES) {
      return Response.json(
        { error: 'Logos must be 1 MB or smaller.' },
        { status: 413 },
      )
    }
    const bytes = await file.arrayBuffer()
    const type = sniffImageType(bytes) // what it REALLY is, not what it claims
    if (!type) {
      return Response.json(
        { error: 'Logos must be PNG or JPG images.' },
        { status: 415 },
      )
    }
    await saveFirmLogo(orgId, bytes, type)
    return Response.json({ ok: true })
  } catch (err) {
    console.error('logo upload error:', err)
    return Response.json(
      { error: 'Upload failed. Please try again.' },
      { status: 500 },
    )
  }
}

export async function DELETE() {
  const orgId = await adminOrgId()
  if (orgId instanceof Response) return orgId
  try {
    await deleteFirmLogo(orgId)
    return Response.json({ ok: true })
  } catch (err) {
    console.error('logo delete error:', err)
    return Response.json(
      { error: 'Could not remove the logo.' },
      { status: 500 },
    )
  }
}

/**
 * The pattern worth noticing, adminOrgId(): it returns either 
 * the orgId or a ready-made error response, and each handler does 
 * if (orgId instanceof Response) return orgId. The checks are written 
 * once and used by both POST and DELETE. The orgId comes only from Clerk, 
 * never from the request, so nobody can upload to another firm's folder.

 * The status codes, so a caller (or a future mobile app) knows what 
 * went wrong: 401 not signed in, 403 not allowed, 400 no file, 413 too large, 415 wrong type, 500 our fault.
 */
