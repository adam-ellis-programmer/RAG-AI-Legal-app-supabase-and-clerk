// lib/invoice-pdf.ts
// The data for billing PDFs (single invoice, case statement), behind the billing rule:
// only case ADMINS on the case may see them. Returns null for "missing" AND "not allowed".
import 'server-only'
import { clerkClient } from '@clerk/nextjs/server'
import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { clients, invoices } from '@/lib/schema'
import { getMatterAccess, isUuid } from '@/lib/matter-access'
import { getFirmDetails, getFirmFormat } from '@/lib/firm-settings'
import { getFirmLogo } from '@/lib/storage'

/** What every billing PDF shows about the firm: details, logo, and its date/money format. */
async function loadFirmForPdf(orgId: string) {
  const clerk = await clerkClient()
  const [details, fmt, logo, org] = await Promise.all([
    getFirmDetails(orgId),
    getFirmFormat(orgId),
    getFirmLogo(orgId),
    clerk.organizations.getOrganization({ organizationId: orgId }),
  ])
  return {
    firm: { ...details, name: details.invoiceName ?? org.name }, // their override, or the organisation's name
    fmt,
    logo,
  }
}

/** Due date = issue date + payment terms. In UTC: these are calendar days, not moments. */
function dueDate(issuedOn: string, termsDays: number) {
  const d = new Date(`${issuedOn}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + termsDays)
  return d.toISOString().slice(0, 10)
}

async function loadClient(clientId: string) {
  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1)
  if (!client) return null
  return {
    name: client.name,
    addressLines: [
      client.addressLine1,
      client.addressLine2,
      client.town,
      client.postcode,
    ].filter((line): line is string => Boolean(line)),
  }
}

/** One invoice. */
export async function loadInvoicePdfData(invoiceId: string) {
  if (!isUuid(invoiceId)) return null
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1)
  if (!invoice) return null

  // Both walls + the billing rule, checked on the invoice's OWN case.
  const access = await getMatterAccess(invoice.matterId)
  if (
    !access ||
    access.membership.role !== 'admin' ||
    invoice.orgId !== access.orgId
  )
    return null
  const { orgId, matter } = access

  const [client, firmBits] = await Promise.all([
    loadClient(matter.clientId),
    loadFirmForPdf(orgId),
  ])
  return {
    ...firmBits,
    client,
    matter: { title: matter.title, reference: matter.reference },
    invoice: {
      number: invoice.number,
      issuedOn: invoice.issuedOn,
      dueOn: dueDate(invoice.issuedOn, firmBits.firm.paymentTermsDays),
      amountPence: invoice.amountPence,
      paidPence: invoice.paidPence,
    },
  }
}

/** Every invoice on a case, oldest first: the statement of account. */
export async function loadStatementPdfData(matterId: string) {
  if (!isUuid(matterId)) return null
  const access = await getMatterAccess(matterId)
  if (!access || access.membership.role !== 'admin') return null
  const { orgId, matter } = access

  const [rows, client, firmBits] = await Promise.all([
    db
      .select()
      .from(invoices)
      .where(and(eq(invoices.matterId, matterId), eq(invoices.orgId, orgId)))
      .orderBy(asc(invoices.issuedOn)),
    loadClient(matter.clientId),
    loadFirmForPdf(orgId),
  ])

  return {
    ...firmBits,
    client,
    matter: { title: matter.title, reference: matter.reference },
    statementDate: new Date().toISOString().slice(0, 10), // today, as a calendar day
    invoices: rows.map((i) => ({
      // Why add id: the email route will load the statement data once. From it,
      // it can build every single-invoice PDF without going back to the database.
      //  Fewer queries means less load on the connection pool.
      id: i.id, // - added for the emailer
      number: i.number,
      issuedOn: i.issuedOn,
      dueOn: dueDate(i.issuedOn, firmBits.firm.paymentTermsDays),
      amountPence: i.amountPence,
      paidPence: i.paidPence,
    })),
  }
}

export type InvoicePdfData = NonNullable<
  Awaited<ReturnType<typeof loadInvoicePdfData>>
>
export type StatementPdfData = NonNullable<
  Awaited<ReturnType<typeof loadStatementPdfData>>
>
export type FirmForPdf = Awaited<ReturnType<typeof loadFirmForPdf>>
