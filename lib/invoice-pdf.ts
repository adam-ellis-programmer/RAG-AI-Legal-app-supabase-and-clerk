// lib/invoice-pdf.ts: gather the data, with the access check
// Everything an invoice PDF needs, in one place, behind the billing rule:
// only case ADMINS on the invoice's own case may see it.
import 'server-only'
import { clerkClient } from '@clerk/nextjs/server'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { clients, invoices } from '@/lib/schema'
import { getMatterAccess, isUuid } from '@/lib/matter-access'
import { getFirmDetails, getFirmFormat } from '@/lib/firm-settings'
import { getFirmLogo } from '@/lib/storage'

/** The invoice's data, or null if it doesn't exist OR this person may not see it. */
export async function loadInvoicePdfData(invoiceId: string) {
  if (!isUuid(invoiceId)) return null

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1)
  if (!invoice) return null

  // Both walls (firm + case team), checked on the invoice's OWN case, plus the billing rule.
  const access = await getMatterAccess(invoice.matterId)
  if (
    !access ||
    access.membership.role !== 'admin' ||
    invoice.orgId !== access.orgId
  )
    return null
  const { orgId, matter } = access

  const clerk = await clerkClient()
  const [[client], details, fmt, logo, org] = await Promise.all([
    db.select().from(clients).where(eq(clients.id, matter.clientId)).limit(1),
    getFirmDetails(orgId),
    getFirmFormat(orgId),
    getFirmLogo(orgId),
    clerk.organizations.getOrganization({ organizationId: orgId }),
  ])

  // Due date = issue date + the firm's payment terms. Done in UTC: these are calendar days.
  const due = new Date(`${invoice.issuedOn}T00:00:00Z`)
  due.setUTCDate(due.getUTCDate() + details.paymentTermsDays)

  return {
    invoice: {
      number: invoice.number,
      issuedOn: invoice.issuedOn,
      dueOn: due.toISOString().slice(0, 10),
      amountPence: invoice.amountPence,
      paidPence: invoice.paidPence,
    },
    matter: { title: matter.title, reference: matter.reference },
    client: client
      ? {
          name: client.name,
          addressLines: [
            client.addressLine1,
            client.addressLine2,
            client.town,
            client.postcode,
          ].filter((line): line is string => Boolean(line)),
        }
      : null,
    firm: { ...details, name: details.invoiceName ?? org.name }, // ← their override, or the organisation's name
    fmt,
    logo,
  }
}

export type InvoicePdfData = NonNullable<
  Awaited<ReturnType<typeof loadInvoicePdfData>>
>

/**
 * The line you asked about lives here: name: details.invoiceName ?? org.name.
 * Why "not found" and "not allowed" both return null: the route answers 404 either way, so someone guessing invoice IDs can't tell whether an invoice exists but is hidden from them. That's the same approach as your case pages.
 * InvoicePdfData is worked out from what the function returns (ReturnType, unwrapped from the Promise by Awaited, then NonNullable to drop the null). Add a field to the return value, and the type updates itself.

 */
