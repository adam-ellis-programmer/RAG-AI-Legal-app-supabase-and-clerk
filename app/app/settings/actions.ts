// app/app/settings/actions.ts
'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { firmSettings } from '@/lib/schema'
import { isDemoOrg } from '@/lib/demo'
import { LOCALE_OPTIONS, TIME_ZONE_OPTIONS } from '@/lib/dates'
import { CURRENCY_OPTIONS } from '@/lib/money'
import { PREVIEW_LENGTH_OPTIONS } from '@/lib/chat-events'
import {
  FIRM_DETAIL_LIMITS,
  PAYMENT_TERMS_OPTIONS,
  type FirmDetailTextField,
} from '@/lib/firm-details'

// prettier-ignore
export async function saveFirmSettings(formData: FormData) {
  const { orgId, orgRole } = await auth()
  if (!orgId) throw new Error('No firm selected')
  // Firm admins only, checked here on the server, not just by hiding the button.
  if (orgRole !== 'org:admin') throw new Error('Only firm admins can change firm settings')
  if (isDemoOrg(orgId)) throw new Error('Settings are read-only in the demo firm')

  const locale = String(formData.get('locale') ?? '')
  const timeZone = String(formData.get('timeZone') ?? '')
  const currency = String(formData.get('currency') ?? '')
  const chatPreviewLength = Number(formData.get('chatPreviewLength') ?? 0)
  // Only values from our own lists: a tampered form can't store anything else.
  if (!PREVIEW_LENGTH_OPTIONS.some((o) => o.value === chatPreviewLength)) throw new Error('Unknown preview length')
  if (!LOCALE_OPTIONS.some((o) => o.value === locale)) throw new Error('Unknown date format')
  if (!TIME_ZONE_OPTIONS.some((o) => o.value === timeZone)) throw new Error('Unknown time zone')
  if (!CURRENCY_OPTIONS.some((o) => o.value === currency)) throw new Error('Unknown currency')

  const now = new Date()
  await db
    .insert(firmSettings)
    .values({ orgId, locale, timeZone, currency, updatedAt: now, chatPreviewLength })
    .onConflictDoUpdate({
      target: firmSettings.orgId,
      set: { locale, timeZone, currency, updatedAt: now, chatPreviewLength },
    })

  revalidatePath('/app', 'layout') // every page re-renders with the new format
  redirect('/app/settings?saved=1')
}

/**
 * orgRole comes from Clerk's auth(): 'org:admin' or 'org:member' for the active firm.
 * Checking against the lists means even a hand-edited form can only ever store a value you've offered. Never trust what a form sends.
 * revalidatePath('/app', 'layout') rebuilds every page under /app, so the new format shows everywhere straight away.
 */

// ------------------------ ---------------------------------------------------------

// prettier-ignore
export async function saveFirmDetails(formData: FormData) {
  const { orgId, orgRole } = await auth()
  if (!orgId) throw new Error('No firm selected')
  if (orgRole !== 'org:admin') throw new Error('Only firm admins can change firm details')
  if (isDemoOrg(orgId)) throw new Error('Settings are read-only in the demo firm')

  // Every text field: trimmed, within its limit, and empty → null (so "not set" is stored as nothing).
  const fields = Object.keys(FIRM_DETAIL_LIMITS) as FirmDetailTextField[]
  const text = {} as Record<FirmDetailTextField, string | null>

  for (const field of fields) {
    const value = String(formData.get(field) ?? '').trim()
    if (value.length > FIRM_DETAIL_LIMITS[field]) throw new Error(`${field} is too long`)
    text[field] = value || null
  }
  if (text.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.email)) {
    throw new Error('Enter a valid email address')
  }

  const paymentTermsDays = Number(formData.get('paymentTermsDays') ?? 30)
  if (!PAYMENT_TERMS_OPTIONS.some((o) => o.value === paymentTermsDays)) throw new Error('Unknown payment terms')

  const now = new Date()
  await db
    .insert(firmSettings)
    .values({ orgId, ...text, paymentTermsDays, updatedAt: now }) // first save: date/currency columns use their defaults
    .onConflictDoUpdate({
      target: firmSettings.orgId,
      set: { ...text, paymentTermsDays, updatedAt: now }, // only THESE columns: date and currency settings are untouched
    })

  revalidatePath('/app/settings')
  redirect('/app/settings?saved=1')
}


/**
 * The loop: instead of nine copies of "read, trim, check length", it walks over the field names in FIRM_DETAIL_LIMITS, so adding a field later means adding one line to that object.
 * value || null: an empty box becomes null in the database, meaning "not set", rather than an empty string. Later, the invoice can simply check if (details.vatNumber).
 * set lists only these columns: that's what keeps this form and the date/currency form independent.
 */