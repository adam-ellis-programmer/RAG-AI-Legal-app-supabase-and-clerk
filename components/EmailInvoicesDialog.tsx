'use client'
// "Email invoices" button + modal: tick invoices, edit the recipient/subject/message, send.
// Uses the browser's built-in <dialog>: Escape-to-close and focus handling come free.
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
export type EmailInvoiceRow = {
  id: string
  number: string
  amount: string
  paid: boolean
}

export default function EmailInvoicesDialog({
  matterId,
  rows,
  defaultTo,
  clientName,
  matterLabel,
}: {
  matterId: string
  rows: EmailInvoiceRow[]
  defaultTo: string
  clientName: string
  matterLabel: string
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const defaultMessage = `Dear ${clientName},\n\nPlease find attached the invoices for ${matterLabel}.\n\nIf you have any questions, just reply to this email.\n\nKind regards,`

  const [to, setTo] = useState(defaultTo)
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(rows.filter((r) => !r.paid).map((r) => r.id)),
  )
  const [includeStatement, setIncludeStatement] = useState(true)
  const [subject, setSubject] = useState(`Invoices: ${matterLabel}`)
  const [message, setMessage] = useState(defaultMessage)
  const [sending, setSending] = useState(false)
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  function open() {
    setError(null)
    dialogRef.current?.showModal()
  }
  function close() {
    dialogRef.current?.close()
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev) // a NEW Set, so React sees the change
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allSelected = rows.length > 0 && selected.size === rows.length

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/matters/${matterId}/email-invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          invoiceIds: [...selected],
          includeStatement,
          subject,
          message,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error ?? 'Could not send the email.')
      toast.success(`Sent to ${to}`, {
        description: `${json.sent} PDF${json.sent === 1 ? '' : 's'} attached`,
      })
      close()
      router.refresh() // re-run the server page so "Sent emails" shows the new row
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the email.')
    } finally {
      setSending(false)
    }
  }

  const nothingChosen = selected.size === 0 && !includeStatement

  return (
    <>
      <button
        type='button'
        onClick={open}
        className='rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50'
      >
        Email invoices
      </button>

      <dialog
        ref={dialogRef}
        // Clicking the dark backdrop (outside the panel) closes it.
        onClick={(e) => e.target === dialogRef.current && close()}
        className='m-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/40'
      >
        <form onSubmit={send} className='space-y-4 p-5'>
          <h2 className='text-lg font-semibold'>Email invoices</h2>

          <fieldset>
            <legend className='mb-2 flex w-full items-center justify-between text-sm font-medium'>
              <span>
                Attach{' '}
                <span className='font-normal text-slate-400'>
                  ({selected.size} of {rows.length})
                </span>
              </span>
              <button
                type='button'
                onClick={toggleAll}
                className='rounded-md px-2 py-0.5 text-xs font-normal text-slate-600 hover:bg-slate-100'
              >
                {allSelected ? 'Deselect all' : 'Select all'}
              </button>
            </legend>

            <ul className='max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200'>
              {rows.map((r) => (
                <li key={r.id}>
                  <label className='flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50'>
                    <input
                      type='checkbox'
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                    />
                    <span className='flex-1 font-mono'>{r.number}</span>
                    <span>{r.amount}</span>
                    <span
                      className={`w-12 text-right text-xs ${r.paid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}
                    >
                      {r.paid ? 'Paid' : 'Unpaid'}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <label className='mt-2 flex items-center gap-3 text-sm'>
              <input
                type='checkbox'
                checked={includeStatement}
                onChange={(e) => setIncludeStatement(e.target.checked)}
              />
              Attach billing statement
            </label>
          </fieldset>

          <label className='block text-sm'>
            <span className='mb-1 block font-medium'>To</span>
            <input
              type='email'
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className='w-full rounded-md border border-slate-300 bg-white px-3 py-1.5'
            />
          </label>

          <label className='block text-sm'>
            <span className='mb-1 block font-medium'>Subject</span>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className='w-full rounded-md border border-slate-300 bg-white px-3 py-1.5'
            />
          </label>

          <label className='block text-sm'>
            <span className='mb-1 block font-medium'>Message</span>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className='w-full rounded-md border border-slate-300 bg-white px-3 py-1.5'
            />
            <span className='mt-1 block text-xs text-slate-500'>
              Your firm&apos;s name, phone and email are added underneath.
            </span>
          </label>

          {error ? (
            <p className='text-sm text-red-600 dark:text-red-400'>{error}</p>
          ) : null}

          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={close}
              className='rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100'
            >
              Cancel
            </button>
            <button
              type='submit'
              disabled={sending || nothingChosen}
              className='rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-700 disabled:opacity-50'
            >
              {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}

/**
 * A few things worth knowing in this component:

            <dialog> with showModal() is the browser's own modal. It gives you the dark backdrop (styled with Tailwind's backdrop: variant), closing on Escape, and keeping keyboard focus inside the modal, without a library.
            new Set(prev): React only re-renders when state is a new object. Changing the old Set in place wouldn't update the checkboxes.
            Plain slate and white classes flip automatically in dark mode, because your .dark block redefines those colours. Only the green and amber text needs dark: variants.
            Toasts: toast.success uses the Sonner <AppToaster/> already in your app layout.
 */
