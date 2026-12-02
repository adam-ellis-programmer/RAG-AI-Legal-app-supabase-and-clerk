// components/pdf/InvoicePdf.tsx
// A single invoice. Header, footer and bill-to come from parts.tsx.
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import type { InvoicePdfData } from '@/lib/invoice-pdf'
import { formatPence } from '@/lib/money'
import { formatDay } from '@/lib/dates'
import { BillTo, FirmFooter, FirmHeader, INK, LINE, MetaTable, base, pageSize } from './parts'

const s = StyleSheet.create({
  table: { marginTop: 32 },
  th: { flexDirection: 'row', paddingBottom: 5, borderBottomWidth: 1, borderBottomColor: INK, fontFamily: 'Helvetica-Bold', fontSize: 8.5 },
  td: { flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: LINE },
  colDesc: { flex: 1, paddingRight: 12 },
  colAmt: { width: 110, textAlign: 'right' },
  totals: { marginTop: 14, marginLeft: 'auto', width: 230 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  balance: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 7, borderTopWidth: 1.5, borderTopColor: INK, fontFamily: 'Helvetica-Bold', fontSize: 12 },
  paidStamp: { position: 'absolute', top: 330, left: 170, fontFamily: 'Helvetica-Bold', fontSize: 72, color: '#16a34a', opacity: 0.15, transform: 'rotate(-18deg)' },
})

function InvoicePdf({ data }: { data: InvoicePdfData }) {
  const { invoice, matter, client, firm, fmt, logo } = data
  const money = (pence: number) => formatPence(pence, fmt)
  const balance = invoice.amountPence - invoice.paidPence

  return (
    <Document title={`Invoice ${invoice.number}`} author={firm.name}>
      <Page size={pageSize(fmt.locale)} style={base.page}>
        <FirmHeader firm={firm} logo={logo} />
        {balance <= 0 ? <Text style={s.paidStamp}>PAID</Text> : null}

        <Text style={base.title}>INVOICE</Text>
        <View style={base.row}>
          <BillTo client={client} />
          <MetaTable
            rows={[
              ['Invoice number', invoice.number],
              ['Invoice date', formatDay(invoice.issuedOn, fmt)],
              ['Due date', formatDay(invoice.dueOn, fmt)],
              ['Matter', matter.reference ?? matter.title],
            ]}
          />
        </View>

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

        <View style={s.totals}>
          <View style={s.totalRow}>
            <Text style={base.muted}>Total</Text>
            <Text>{money(invoice.amountPence)}</Text>
          </View>
          <View style={s.totalRow}>
            <Text style={base.muted}>Paid</Text>
            <Text>{money(invoice.paidPence)}</Text>
          </View>
          <View style={s.balance}>
            <Text>Balance due</Text>
            <Text>{money(Math.max(balance, 0))}</Text>
          </View>
        </View>

        {balance > 0 ? (
          <View style={base.section}>
            <Text style={base.label}>How to pay</Text>
            <Text>
              {firm.paymentTermsDays === 0 ? 'Payment is due on receipt.' : `Please pay by ${formatDay(invoice.dueOn, fmt)}.`}{' '}
              Please quote {invoice.number} as the reference.
            </Text>
            {firm.paymentDetails ? <Text style={{ marginTop: 6 }}>{firm.paymentDetails}</Text> : null}
          </View>
        ) : null}

        {firm.invoiceNote ? <Text style={base.note}>{firm.invoiceNote}</Text> : null}
        <FirmFooter firm={firm} />
      </Page>
    </Document>
  )
}

export function renderInvoicePdf(data: InvoicePdfData) {
  return renderToBuffer(<InvoicePdf data={data} />)
}