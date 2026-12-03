// app/api/matters/[id]/email-invoices/route.ts
// POST → email selected invoice PDFs (and optionally the statement) for a case.
// An API route rather than a server action, so the mobile app can use it later.
import { loadStatementPdfData, type InvoicePdfData } from '@/lib/invoice-pdf'
import { renderInvoicePdf } from '@/components/pdf/InvoicePdf'
import { renderStatementPdf } from '@/components/pdf/StatementPdf'
import { sendEmail, type EmailAttachment } from '@/lib/email'

import { auth, currentUser } from '@clerk/nextjs/server'
import { isDemoOrg } from '@/lib/demo'

export const runtime = 'nodejs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_INVOICES = 50

import { db } from '@/lib/db'
import { sentEmails } from '@/lib/schema'

type Body = {
  to?: unknown
  invoiceIds?: unknown
  includeStatement?: unknown
  subject?: unknown
  message?: unknown
}

const fileSafe = (s: string) => s.replace(/[^\w.-]+/g, '-')

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  //   demo and (user id guard for the db)
  const { userId, orgId } = await auth()
  if (!userId || !orgId)
    return Response.json({ error: 'Not signed in.' }, { status: 401 })
  if (isDemoOrg(orgId)) {
    return Response.json(
      { error: 'Email is turned off in the demo.' },
      { status: 403 },
    )
  }

  // Same rule as the PDFs: case admins only. null = missing OR not allowed.
  const data = await loadStatementPdfData(id)
  if (!data) return Response.json({ error: 'Case not found.' }, { status: 404 })

  // ── Check what the browser sent: never trust it ──
  const body = (await req.json().catch(() => null)) as Body | null
  if (!body) return Response.json({ error: 'Bad request.' }, { status: 400 })

  const to = typeof body.to === 'string' ? body.to.trim() : ''
  if (!EMAIL_RE.test(to))
    return Response.json(
      { error: 'Enter a valid email address.' },
      { status: 400 },
    )

  const ids = Array.isArray(body.invoiceIds)
    ? body.invoiceIds.filter((x): x is string => typeof x === 'string')
    : []
  const includeStatement = body.includeStatement === true
  if (ids.length === 0 && !includeStatement) {
    return Response.json(
      { error: 'Choose at least one invoice or the statement.' },
      { status: 400 },
    )
  }
  if (ids.length > MAX_INVOICES)
    return Response.json({ error: 'Too many invoices.' }, { status: 400 })

  // Only invoices that belong to THIS case: an id from another case is simply not found here.
  const selected = data.invoices.filter((inv) => ids.includes(inv.id))
  if (selected.length !== ids.length)
    return Response.json({ error: 'Invoice not found.' }, { status: 400 })

  const subject = (typeof body.subject === 'string' ? body.subject : '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 200)
  const message = (typeof body.message === 'string' ? body.message : '')
    .trim()
    .slice(0, 5000)
  if (!subject)
    return Response.json({ error: 'Add a subject.' }, { status: 400 })

  const signature = [data.firm.name, data.firm.phone, data.firm.email]
    .filter(Boolean)
    .join('\n')
  const text = `${message}\n\n${signature}`

  // What we'll record, success or failure.
  const record = {
    orgId,
    matterId: id,
    sentBy: userId,
    to,
    subject,
    body: text,
    invoiceNumbers: selected.map((inv) => inv.number),
    includedStatement: includeStatement,
  }

  try {
    const attachments: EmailAttachment[] = []
    for (const inv of selected) {
      const invoiceData: InvoicePdfData = {
        firm: data.firm,
        fmt: data.fmt,
        logo: data.logo,
        client: data.client,
        matter: data.matter,
        invoice: {
          number: inv.number,
          issuedOn: inv.issuedOn,
          dueOn: inv.dueOn,
          amountPence: inv.amountPence,
          paidPence: inv.paidPence,
        },
      }
      attachments.push({
        filename: `Invoice-${fileSafe(inv.number)}.pdf`,
        content: await renderInvoicePdf(invoiceData),
      })
    }
    if (includeStatement) {
      attachments.push({
        filename: `Statement-${fileSafe(data.matter.reference ?? 'case')}.pdf`,
        content: await renderStatementPdf(data),
      })
    }


    const providerId = await sendEmail({
      to,
      subject,
      fromName: data.firm.name,
      text,
      replyTo:
        data.firm.email ??
        (await currentUser())?.primaryEmailAddress?.emailAddress,
      attachments,
    })

    await db
      .insert(sentEmails)
      .values({ ...record, status: 'sent', providerId: providerId ?? null })
    return Response.json({ ok: true, sent: attachments.length })
  } catch (err) {
    console.error('email invoices error:', err)
    const reason = err instanceof Error ? err.message : String(err)
    // Record the failure too, so the firm can see it didn't go.
    // .catch: if saving the log fails as well, still answer the browser.
    await db
      .insert(sentEmails)
      .values({ ...record, status: 'failed', error: reason.slice(0, 500) })
      .catch((e) => console.error('could not log failed email:', e))
    return Response.json(
      { error: 'Could not send the email. Please try again.' },
      { status: 500 },
    )
  }
}

/**
 * The security points:

            Admins only, checked on the server, the same as the PDFs.
            Only this case's invoices: invoice IDs are matched against this case's own list. Someone can't send an ID from another firm's case and get its PDF emailed to them.
            Limits: the email address is checked, the subject can't contain line breaks, and there's a size cap on the message and the number of invoices.
 */
