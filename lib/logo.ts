// lib/logo.ts
// The rules for a firm's logo. No server code here, so the upload box
// (a client component) can use the same limits as the server.

export const LOGO_MAX_BYTES = 1024 * 1024 // 1 MB
export const LOGO_TYPES = ['image/png', 'image/jpeg'] // the formats react-pdf can draw

/**
 * What the file REALLY is, from its first bytes, or null if it's neither PNG nor JPG.
 * The browser's file.type only reflects the file's name, so it can be faked:
 * the first bytes of a real PNG or JPG are always the same, whatever it's called.
 */
export function sniffImageType(
  bytes: ArrayBuffer,
): 'image/png' | 'image/jpeg' | null {
  const b = new Uint8Array(bytes.slice(0, 4))
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return 'image/png' // "‰PNG"
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  return null
}

/**
 * Why check the first bytes: file.type comes from
 * the file's name, so a file renamed to logo.png
 * would claim to be a PNG. Every real PNG starts
 * with the same 4 bytes (the "magic number"), and
 * every JPG with FF D8 FF. Checking those means only
 * real images get stored, and react-pdf will always
 *  be able to draw them.
 */
