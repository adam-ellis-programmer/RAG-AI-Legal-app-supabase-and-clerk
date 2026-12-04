// components/CaseBilling.tsx
// The case's invoices and totals. Only rendered for case admins.
import { formatPence } from '@/lib/money'
import { markInvoicePaid } from '@/app/app/matters/[id]/actions'
import { SubmitButton } from '@/components/SubmitButton'
import { InvoiceForm } from '@/components/InvoiceForm'
import { formatDateTime, formatDay } from '@/lib/dates'
import { Badge } from './Badge'

import type { FirmFormat } from '@/lib/firm-settings'
import EmailInvoicesDialog from './EmailInvoicesDialog'

type Invoice = {
  id: string
  number: string
  issuedOn: string
  amountPence: number
  paidPence: number
}

export type SentEmailRow = {
  id: string
  to: string
  invoiceNumbers: string[]
  includedStatement: boolean
  status: string
  error: string | null
  createdAt: Date
  sentByName: string
  subject: string
  body: string | null
}

export function CaseBilling({
  matterId,
  invoices,
  canEdit,
  fmt,
  clientEmail,
  clientName,
  matterLabel,
  sentEmails,
}: {
  matterId: string
  invoices: Invoice[]
  canEdit: boolean
  fmt: FirmFormat // dates AND money: locale, timeZone, currency
  clientEmail: string | null
  clientName: string
  matterLabel: string
  sentEmails: SentEmailRow[]
}) {
  // reduce adds the invoices up: it starts at 0 and adds each invoice’s amount in turn.
  // Because every amount is whole pence, the totals are exact.
  const charged = invoices.reduce((sum, i) => sum + i.amountPence, 0)
  const paid = invoices.reduce((sum, i) => sum + i.paidPence, 0)
  const owed = charged - paid

  return (
    <section id='billing' className='mt-8 '>
      <h2 className='mb-1 text-sm font-semibold text-slate-700'>Billing</h2>
      <p className='mb-3 text-xs text-slate-500'>
        Visible to case admins only.
      </p>

      <dl className='mb-3 grid grid-cols-3 gap-2 text-sm'>
        {[
          ['Charged', charged],
          ['Paid', paid],
          ['Owed', owed],
        ].map(([label, pence]) => (
          <div key={label} className='rounded-lg border border-slate-200 p-3'>
            <dt className='text-xs text-slate-500'>{label}</dt>
            <dd
              className={`mt-1 font-medium ${label === 'Owed' && owed > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900'}`}
            >
              {formatPence(pence as number, fmt)}
            </dd>
          </div>
        ))}
      </dl>

      {invoices.length === 0 ? (
        <p className='text-sm text-slate-500'>No invoices on this case yet.</p>
      ) : (
        <ul className='divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm'>
          {invoices.map((inv) => {
            const outstanding = inv.amountPence - inv.paidPence
            return (
              <li key={inv.id} className='flex items-center gap-3 px-3 py-2'>
                <span className='min-w-0 flex-1'>
                  <span className='font-medium text-slate-900'>
                    {inv.number}
                  </span>
                  <span className='ml-2 text-xs text-slate-400'>
                    {formatDay(inv.issuedOn, fmt)}
                  </span>
                </span>
                <span className='text-slate-900'>
                  {formatPence(inv.amountPence, fmt)}
                </span>
                {outstanding === 0 ? (
                  <Badge tone='success'>Paid</Badge>
                ) : (
                  <Badge tone='warning'>
                    {formatPence(outstanding, fmt)} owed
                  </Badge>
                )}
                {canEdit && outstanding > 0 && (
                  <form action={markInvoicePaid}>
                    <input type='hidden' name='invoiceId' value={inv.id} />
                    <SubmitButton
                      pendingText='Saving…'
                      className='rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100'
                    >
                      Mark paid
                    </SubmitButton>
                  </form>
                )}
                {/* It's a plain <a>, not <Link>: it opens a file in a new tab rather than navigating within the app. 
                    CaseBilling is only shown to case admins, which matches the route's own check. */}
                <a
                  href={`/api/invoices/${inv.id}/pdf`}
                  target='_blank'
                  rel='noopener'
                  className='rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100'
                >
                  PDF
                </a>
              </li>
            )
          })}
        </ul>
      )}

      {invoices.length > 0 && (
        <div className='mt-3 flex flex-wrap gap-2'>
          <a
            href={`/api/matters/${matterId}/statement`}
            target='_blank'
            rel='noopener'
            className='rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50'
          >
            Billing statement (PDF)
          </a>

          {/* demo users cannot see */}
          {canEdit && (
            <EmailInvoicesDialog
              matterId={matterId}
              defaultTo={clientEmail ?? ''}
              clientName={clientName}
              matterLabel={matterLabel}
              rows={invoices.map((inv) => ({
                id: inv.id,
                number: inv.number,
                amount: formatPence(inv.amountPence, fmt),
                paid: inv.paidPence >= inv.amountPence,
              }))}
            />
          )}
        </div>
      )}
      {/*  */}
      {sentEmails.length > 0 && (
        <div className='mt-5'>
          <h3 className='mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500'>
            Sent emails
          </h3>
          <ul className='divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm'>
            {sentEmails.map((e) => (
              <li key={e.id} className='px-3 py-2'>
                <div className='flex items-center gap-2'>
                  <span className='min-w-0 flex-1 truncate text-slate-900'>
                    {e.to}
                  </span>
                  {e.status === 'sent' ? (
                    <Badge tone='success'>Sent</Badge>
                  ) : (
                    <Badge tone='danger'>Failed</Badge>
                  )}
                </div>
                <p className='mt-0.5 text-xs text-slate-500'>
                  {[
                    ...e.invoiceNumbers.map((n) => `Invoice ${n}`),
                    e.includedStatement ? 'Statement' : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  {' · '}
                  {e.sentByName} · {formatDateTime(e.createdAt, fmt)}
                </p>

                <details className='mt-1'>
                  <summary className='cursor-pointer text-xs text-slate-500 hover:text-slate-900'>
                    {e.subject}
                  </summary>
                  {e.body ? (
                    <p className='mt-2 whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-xs text-slate-700'>
                      {e.body}
                    </p>
                  ) : (
                    <p className='mt-2 text-xs text-slate-400'>
                      Message not recorded (sent before message logging).
                    </p>
                  )}
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}

      {canEdit && (
        <details className='mt-3'>
          <summary className='cursor-pointer text-sm text-slate-600 hover:text-slate-900'>
            Add an invoice
          </summary>
          <InvoiceForm matterId={matterId} fmt={fmt} />
        </details>
      )}
    </section>
  )
}
