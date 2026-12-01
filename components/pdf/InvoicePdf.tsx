// components/pdf/InvoicePdf.tsx
// This is where you have the control. It's React, with <View> as a box and <Text> for text, styled with StyleSheet objects.

// The invoice's design. react-pdf: <View> is a box, <Text> is text, styles are
// CSS-like objects (flexbox layout). Rendered to a PDF file on the server.
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer'
import type { InvoicePdfData } from '@/lib/invoice-pdf'
import { formatPence } from '@/lib/money'
import { formatDay } from '@/lib/dates'

// The palette: navy for headings, slate greys for detail, matching the logo and the app.
const INK = '#0f172a'
const MUTED = '#64748b'
const LINE = '#e2e8f0'
const ACCENT = '#0f2a44'

const s = StyleSheet.create({
  // Top and bottom padding leave room for the fixed header and footer on every page.
  page: {
    paddingTop: 120,
    paddingBottom: 72,
    paddingHorizontal: 48,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: INK,
    lineHeight: 1.4,
  },

  header: {
    position: 'absolute',
    top: 36,
    left: 48,
    right: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  logo: { height: 50, maxWidth: 210, objectFit: 'contain' },
  nameOnly: { fontFamily: 'Times-Bold', fontSize: 20, color: ACCENT },
  firmBlock: { alignItems: 'flex-end', fontSize: 8.5, color: MUTED },
  firmName: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10,
    color: INK,
    marginBottom: 2,
  },

  footer: {
    position: 'absolute',
    bottom: 30,
    left: 48,
    right: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: LINE,
    fontSize: 8,
    color: MUTED,
  },

  title: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 24,
    color: ACCENT,
    letterSpacing: 3,
    marginBottom: 18,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: {
    fontSize: 7.5,
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  bold: { fontFamily: 'Helvetica-Bold' },
  muted: { color: MUTED },

  meta: { width: 210 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 3,
  },

  table: { marginTop: 32 },
  th: {
    flexDirection: 'row',
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    fontFamily: 'Helvetica-Bold',
    fontSize: 8.5,
  },
  td: {
    flexDirection: 'row',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  colDesc: { flex: 1, paddingRight: 12 },
  colAmt: { width: 110, textAlign: 'right' },

  totals: { marginTop: 14, marginLeft: 'auto', width: 230 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  balance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 7,
    borderTopWidth: 1.5,
    borderTopColor: INK,
    fontFamily: 'Helvetica-Bold',
    fontSize: 12,
  },

  section: { marginTop: 36 },
  note: { marginTop: 28, color: MUTED, fontSize: 9 },
  paidStamp: {
    position: 'absolute',
    top: 330,
    left: 170,
    fontFamily: 'Helvetica-Bold',
    fontSize: 72,
    color: '#16a34a',
    opacity: 0.15,
    transform: 'rotate(-18deg)',
  },
})

function InvoicePdf({ data }: { data: InvoicePdfData }) {
  const { invoice, matter, client, firm, fmt, logo } = data
  const money = (pence: number) => formatPence(pence, fmt)
  const balance = invoice.amountPence - invoice.paidPence
  // US and Canadian firms print on Letter paper; everyone else on A4.
  const size =
    fmt.locale === 'en-US' || fmt.locale === 'en-CA' ? 'LETTER' : 'A4'

  return (
    <Document title={`Invoice ${invoice.number}`} author={firm.name}>
      <Page size={size} style={s.page}>
        {/* ----- Header: fixed, so it repeats on every page ----- */}
        <View fixed style={s.header}>
          {logo ? (
            <Image
              style={s.logo}
              src={{
                data: Buffer.from(logo.bytes),
                format: logo.contentType === 'image/jpeg' ? 'jpg' : 'png',
              }}
            />
          ) : (
            <Text style={s.nameOnly}>{firm.name}</Text>
          )}
          <View style={s.firmBlock}>
            {logo ? <Text style={s.firmName}>{firm.name}</Text> : null}
            {firm.address ? (
              <Text style={{ textAlign: 'right' }}>{firm.address}</Text>
            ) : null}
            {firm.phone ? <Text>{firm.phone}</Text> : null}
            {firm.email ? <Text>{firm.email}</Text> : null}
            {firm.vatNumber ? <Text>VAT {firm.vatNumber}</Text> : null}
          </View>
        </View>

        {/* ----- Paid stamp: only when nothing is owed ----- */}
        {balance <= 0 ? <Text style={s.paidStamp}>PAID</Text> : null}

        {/* ----- Title, who it's for, and the invoice facts ----- */}
        <Text style={s.title}>INVOICE</Text>
        <View style={s.row}>
          <View>
            <Text style={s.label}>Bill to</Text>
            <Text style={s.bold}>{client?.name ?? 'Client'}</Text>
            {client?.addressLines.map((line) => (
              <Text key={line}>{line}</Text>
            ))}
          </View>
          <View style={s.meta}>
            {[
              ['Invoice number', invoice.number],
              ['Invoice date', formatDay(invoice.issuedOn, fmt)],
              ['Due date', formatDay(invoice.dueOn, fmt)],
              ['Matter', matter.reference ?? matter.title],
            ].map(([k, v]) => (
              <View key={k} style={s.metaRow}>
                <Text style={s.muted}>{k}</Text>
                <Text>{v}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ----- What it's for ----- */}
        <View style={s.table}>
          <View style={s.th}>
            <Text style={s.colDesc}>Description</Text>
            <Text style={s.colAmt}>Amount</Text>
          </View>
          <View style={s.td}>
            <Text style={s.colDesc}>Professional services: {matter.title}</Text>
            <Text style={s.colAmt}>{money(invoice.amountPence)}</Text>
          </View>
        </View>

        {/* ----- Totals ----- */}
        <View style={s.totals}>
          <View style={s.totalRow}>
            <Text style={s.muted}>Total</Text>
            <Text>{money(invoice.amountPence)}</Text>
          </View>
          <View style={s.totalRow}>
            <Text style={s.muted}>Paid</Text>
            <Text>{money(invoice.paidPence)}</Text>
          </View>
          <View style={s.balance}>
            <Text>Balance due</Text>
            <Text>{money(Math.max(balance, 0))}</Text>
          </View>
        </View>

        {/* ----- How to pay: only while something is owed ----- */}
        {balance > 0 ? (
          <View style={s.section}>
            <Text style={s.label}>How to pay</Text>
            <Text>
              {firm.paymentTermsDays === 0
                ? 'Payment is due on receipt.'
                : `Please pay by ${formatDay(invoice.dueOn, fmt)}.`}{' '}
              Please quote {invoice.number} as the reference.
            </Text>
            {firm.paymentDetails ? (
              <Text style={{ marginTop: 6 }}>{firm.paymentDetails}</Text>
            ) : null}
          </View>
        ) : null}

        {firm.invoiceNote ? (
          <Text style={s.note}>{firm.invoiceNote}</Text>
        ) : null}

        {/* ----- Footer: fixed, with page numbers ----- */}
        <View fixed style={s.footer}>
          <Text>
            {[
              firm.name,
              firm.regulatorNumber,
              firm.vatNumber ? `VAT ${firm.vatNumber}` : null,
            ]
              .filter(Boolean)
              .join('  ·  ')}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

/** The finished PDF file, as bytes. */
export function renderInvoicePdf(data: InvoicePdfData) {
  return renderToBuffer(<InvoicePdf data={data} />)
}

/**
 * 
 * Design touches:

       * The header shows the logo, or the firm name in serif if there's no logo, and the firm's details on the right.
       * Totals are right-aligned, with Balance due in bold under a stronger rule.
       * "How to pay" only appears while something is owed, and asks the client to quote the invoice number as the reference.
       * A faint green PAID stamp appears when it's fully paid.
       * Letter-size paper for US and Canadian firms, A4 for everyone else.
 */
