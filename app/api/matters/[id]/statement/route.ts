// app/api/matters/[id]/statement/route.ts
// GET → the case's statement of account as a PDF. ?download=1 saves it.
import { loadStatementPdfData } from '@/lib/invoice-pdf'
import { renderStatementPdf } from '@/components/pdf/StatementPdf'

export const runtime = 'nodejs'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await loadStatementPdfData(id)
  if (!data) return new Response('Case not found.', { status: 404 }) // missing OR not a case admin

  try {
    const pdf = await renderStatementPdf(data)
    const download = new URL(req.url).searchParams.get('download') === '1'
    const ref = (data.matter.reference ?? 'case').replace(/[^\w.-]+/g, '-')
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="Statement-${ref}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (err) {
    console.error('statement pdf error:', err)
    return new Response('Could not create the statement.', { status: 500 })
  }
}