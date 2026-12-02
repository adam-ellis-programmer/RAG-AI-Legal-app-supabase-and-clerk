// lib/email.ts
// Sends email through Resend. Server-only: the API key must never reach the browser.
import 'server-only'
import { Resend } from 'resend'

let resend: Resend | undefined

function getResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY is not set')
  return (resend ??= new Resend(key)) // create once, reuse
}

export type EmailAttachment = { filename: string; content: Buffer }

export async function sendEmail(opts: {
  to: string
  subject: string
  text: string
  fromName: string     // shown as the sender's name, e.g. "Test organisation"
  replyTo?: string     // where the client's replies go (the firm's email)
  attachments?: EmailAttachment[]
}) {
  // Until a domain is verified, Resend only allows this test address as the sender.
  const fromAddress = process.env.EMAIL_FROM ?? 'onboarding@resend.dev'
  const safeName = opts.fromName.replace(/["<>\r\n]/g, '') // these characters would break the From header

  const { data, error } = await getResend().emails.send({
    from: `"${safeName}" <${fromAddress}>`,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    replyTo: opts.replyTo,
    attachments: opts.attachments,
  })
  if (error) throw new Error(error.message)
  return data?.id
}