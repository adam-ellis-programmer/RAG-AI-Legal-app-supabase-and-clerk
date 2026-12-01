// lib/firm-details.ts
// What a firm can put on its invoices. No server code here, so forms can use these too.

export type FirmDetails = {
  invoiceName: string | null // null → the Clerk organisation's name
  address: string | null
  phone: string | null
  email: string | null
  vatNumber: string | null
  regulatorNumber: string | null
  paymentDetails: string | null
  paymentTermsDays: number
  invoiceNote: string | null
}

export const EMPTY_FIRM_DETAILS: FirmDetails = {
  invoiceName: null,
  address: null,
  phone: null,
  email: null,
  vatNumber: null,
  regulatorNumber: null,
  paymentDetails: null,
  paymentTermsDays: 30,
  invoiceNote: null,
}

/** Longest allowed text for each field: used by the inputs (maxLength) AND checked on the server. */
export const FIRM_DETAIL_LIMITS = {
  invoiceName: 120,
  address: 300,
  phone: 40,
  email: 120,
  vatNumber: 40,
  regulatorNumber: 80,
  paymentDetails: 400,
  invoiceNote: 300,
} as const

export type FirmDetailTextField = keyof typeof FIRM_DETAIL_LIMITS

export const PAYMENT_TERMS_OPTIONS = [
  { value: 0, label: 'Due on receipt' },
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
  { value: 60, label: '60 days' },
] as const

/**
 * Why the limits live in one object: the form uses them for
 * maxLength (so the browser stops typing at the limit), and
 * the server checks the same numbers (because a form can be
 * tampered with). One source, so they can never disagree.
 */
