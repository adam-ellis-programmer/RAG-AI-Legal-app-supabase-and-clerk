// components/LogoUpload.tsx
'use client'
// Drag-and-drop (or click) logo upload, with a preview. Talks to /api/firm/logo.
import { useRef, useState } from 'react'
import { LOGO_MAX_BYTES, LOGO_TYPES } from '@/lib/logo'

export function LogoUpload({
  initialHasLogo,
  canEdit,
}: {
  initialHasLogo: boolean
  canEdit: boolean
}) {
  const [hasLogo, setHasLogo] = useState(initialHasLogo)
  const [version, setVersion] = useState(0) // changes after an upload, so the preview reloads
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function upload(file: File) {
    setError(null)
    // Quick checks here for an instant message. The server checks again: that's the real lock.
    if (!LOGO_TYPES.includes(file.type))
      return setError('Logos must be PNG or JPG images.')
    if (file.size > LOGO_MAX_BYTES)
      return setError('Logos must be 1 MB or smaller.')

    setBusy(true)
    try {
      const body = new FormData()
      body.append('logo', file)
      const res = await fetch('/api/firm/logo', { method: 'POST', body })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? 'Upload failed.')
      setHasLogo(true)
      setVersion((v) => v + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = '' // so choosing the same file again still works
    }
  }

  async function remove() {
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/firm/logo', { method: 'DELETE' })
      if (!res.ok) throw new Error('Could not remove the logo.')
      setHasLogo(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the logo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='space-y-3'>
      {/* The preview sits on fixed white, like the invoice paper, even in dark mode */}
      <div className='flex h-28 items-center justify-center rounded-lg border border-slate-200 bg-[#ffffff] p-4'>
        {hasLogo ? (
          // A plain <img>: the file comes from our own access-checked route
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/firm/logo?v=${version}`}
            alt='Your firm logo'
            className='max-h-20 max-w-full object-contain'
          />
        ) : (
          <span className='text-sm text-[#64748b]'>No logo yet</span>
        )}
      </div>

      {canEdit && (
        <>
          <button
            type='button'
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault() // without this, the browser would open the dropped file
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files[0]
              if (file) upload(file)
            }}
            className={`w-full rounded-lg border-2 border-dashed p-5 text-center text-sm transition disabled:opacity-50 ${
              dragging
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-slate-300 text-slate-500 hover:border-slate-400'
            }`}
          >
            {busy
              ? 'Saving…'
              : 'Drop a PNG or JPG here, or click to choose (max 1 MB)'}
          </button>
          <input
            ref={inputRef}
            type='file'
            accept='image/png,image/jpeg'
            className='hidden'
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) upload(file)
            }}
          />
          {hasLogo && (
            <button
              type='button'
              disabled={busy}
              onClick={remove}
              className='text-xs text-red-600 hover:underline disabled:opacity-50'
            >
              Remove logo
            </button>
          )}
        </>
      )}

      {error && (
        <p role='alert' className='text-sm text-red-600'>
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * The less obvious details:
   ^^^^^^^^^^^^^^^^^^^^^^^^
        ?v=${version}: the URL stays /api/firm/logo after an upload, so the browser might show its cached old image. Adding a changing number makes it a "new" URL, forcing a fresh load.
        bg-[#ffffff] and text-[#64748b] are fixed colours, not bg-white or text-slate-500. Your dark mode flips white, but a logo is designed for white paper, so the preview should show it exactly as it'll look on the invoice.
        e.preventDefault() on drag-over and drop: without it, dropping a file makes the browser open the image in the tab instead of handing it to your code.
        The whole drop zone is a <button>, so it also works with the keyboard (Tab to it, then press Enter).
 */
