// app/api/invoices/[id]/pdf/route.ts
// An API route again, because the result is a file, and later the email feature and the mobile app can reuse it.
// GET → the invoice as a PDF. ?download=1 saves it instead of opening it.
import { loadInvoicePdfData } from '@/lib/invoice-pdf'
import { renderInvoicePdf } from '@/components/pdf/InvoicePdf'

export const runtime = 'nodejs'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await loadInvoicePdfData(id)
  if (!data) return new Response('Invoice not found.', { status: 404 }) // missing OR not allowed

  try {
    const pdf = await renderInvoicePdf(data)
    const download = new URL(req.url).searchParams.get('download') === '1'
    // Only safe characters in the file name: "INV/2026 1" → "Invoice-INV-2026-1.pdf"
    const filename = `Invoice-${data.invoice.number.replace(/[^\w.-]+/g, '-')}.pdf`
   
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        // inline = open in the browser's PDF viewer; attachment = save the file
        'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
        'Cache-Control': 'private, no-store', // client billing data: never cached
      },
    })
  } catch (err) {
    console.error('invoice pdf error:', err)
    return new Response('Could not create the PDF.', { status: 500 })
  }
}