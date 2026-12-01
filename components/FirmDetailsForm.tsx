// components/FirmDetailsForm.tsx
// The firm's invoice details. A plain server form: no live preview, so no client state needed.
import { SubmitButton } from '@/components/SubmitButton'
import { saveFirmDetails } from '@/app/app/settings/actions'
// prettier-ignore
import { FIRM_DETAIL_LIMITS as L, PAYMENT_TERMS_OPTIONS, type FirmDetails } from '@/lib/firm-details'

// prettier-ignore
const input = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60'
const label = 'mb-1 block text-sm font-medium text-slate-700'

// prettier-ignore
export function FirmDetailsForm({
  details,
  orgName,
  canEdit,
}: {
  details: FirmDetails
  orgName: string // the Clerk organisation's name: the default for invoices
  canEdit: boolean
}) {
  return (
    <form action={saveFirmDetails} className='space-y-4'>
      <div>
        <label className={label} htmlFor='invoiceName'>Name on invoices</label>
        <input
          id='invoiceName'
          name='invoiceName'
          defaultValue={details.invoiceName ?? ''}
          placeholder={orgName} // shows what's used when this is left empty
          maxLength={L.invoiceName}
          disabled={!canEdit}
          className={input}
        />
        <p className='mt-1 text-xs text-slate-500'>
          Leave empty to use &ldquo;{orgName}&rdquo;. Use your full legal name if it&apos;s different.
        </p>
      </div>

      <div>
        <label className={label} htmlFor='address'>Address</label>
        <textarea id='address' name='address' rows={3} defaultValue={details.address ?? ''}
          maxLength={L.address} disabled={!canEdit} className={input} />
      </div>

      <div className='grid gap-4 sm:grid-cols-2'>
        <div>
          <label className={label} htmlFor='phone'>Phone</label>
          <input id='phone' name='phone' type='tel' defaultValue={details.phone ?? ''}
            maxLength={L.phone} disabled={!canEdit} className={input} />
        </div>
        <div>
          <label className={label} htmlFor='email'>Accounts email</label>
          <input id='email' name='email' type='email' defaultValue={details.email ?? ''}
            maxLength={L.email} disabled={!canEdit} className={input} />
        </div>
        <div>
          <label className={label} htmlFor='vatNumber'>VAT number</label>
          <input id='vatNumber' name='vatNumber' defaultValue={details.vatNumber ?? ''}
            placeholder='GB 123 4567 89' maxLength={L.vatNumber} disabled={!canEdit} className={input} />
        </div>
        <div>
          <label className={label} htmlFor='regulatorNumber'>Regulator and number</label>
          <input id='regulatorNumber' name='regulatorNumber' defaultValue={details.regulatorNumber ?? ''}
            placeholder='SRA 612345' maxLength={L.regulatorNumber} disabled={!canEdit} className={input} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor='paymentDetails'>How to pay</label>
        <textarea id='paymentDetails' name='paymentDetails' rows={3} defaultValue={details.paymentDetails ?? ''}
          placeholder={'Account name: Wakefield & Croft LLP\nSort code: 20-00-00\nAccount number: 12345678'}
          maxLength={L.paymentDetails} disabled={!canEdit} className={input} />
      </div>

      <div className='grid gap-4 sm:grid-cols-2'>
        <div>
          <label className={label} htmlFor='paymentTermsDays'>Payment terms</label>
          <select id='paymentTermsDays' name='paymentTermsDays' defaultValue={details.paymentTermsDays}
            disabled={!canEdit} className={input}>
            {PAYMENT_TERMS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={label} htmlFor='invoiceNote'>Note at the bottom of invoices</label>
        <input id='invoiceNote' name='invoiceNote' defaultValue={details.invoiceNote ?? ''}
          placeholder='Thank you for your instruction.' maxLength={L.invoiceNote} disabled={!canEdit} className={input} />
      </div>

      {canEdit ? (
        <SubmitButton
          pendingText='Saving…'
          className='rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800'
        >
          Save details
        </SubmitButton>
      ) : (
        <p className='text-sm text-slate-500'>Only firm admins can change these.</p>
      )}
    </form>
  )
}

/**
 * htmlFor / id pairs link each label to its box, so clicking a label focuses its box and screen readers announce it.
 * In JSX it's htmlFor, because for is a reserved word in JavaScript.
 */
