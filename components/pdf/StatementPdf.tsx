// components/pdf/StatementPdf.tsx
// Statement of account: every invoice on a case, one line each, with totals.
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer'
import type { StatementPdfData } from '@/lib/invoice-pdf'
import { formatPence } from '@/lib/money'
import { formatDay } from '@/lib/dates'
import {
  BillTo,
  FirmFooter,
  FirmHeader,
  INK,
  LINE,
  MUTED,
  MetaTable,
  base,
  pageSize,
} from './parts'

const s = StyleSheet.create({
  table: { marginTop: 28, fontSize: 8.5 },
  th: {
    flexDirection: 'row',
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    fontFamily: 'Helvetica-Bold',
  },
  td: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  },
  // Column widths: the invoice number takes what's left; the rest are fixed.
  cNum: { flex: 1, paddingRight: 6 },
  cDate: { width: 62 },
  cMoney: { width: 72, textAlign: 'right' },
  cStatus: { width: 58, textAlign: 'right' },
  totalsRow: {
    flexDirection: 'row',
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: 1.5,
    borderTopColor: INK,
    fontFamily: 'Helvetica-Bold',
  },
  overdue: { color: '#b91c1c' },
  paid: { color: '#15803d' },
  empty: { marginTop: 28, color: MUTED },
})

type Row = StatementPdfData['invoices'][number]

/** Paid / Overdue / Part paid / Unpaid, from the numbers and the due date. */
function statusOf(inv: Row, today: string) {
  const balance = inv.amountPence - inv.paidPence
  if (balance <= 0) return 'Paid'
  if (inv.dueOn < today) return 'Overdue' // 'YYYY-MM-DD' strings compare in date order
  if (inv.paidPence > 0) return 'Part paid'
  return 'Unpaid'
}

function StatementPdf({ data }: { data: StatementPdfData }) {
  const { invoices, matter, client, firm, fmt, logo, statementDate } = data
  const money = (pence: number) => formatPence(pence, fmt)
  const charged = invoices.reduce((sum, i) => sum + i.amountPence, 0)
  const paid = invoices.reduce((sum, i) => sum + i.paidPence, 0)
  const balance = charged - paid

  return (
    <Document
      title={`Statement ${matter.reference ?? matter.title}`}
      author={firm.name}
    >
      <Page size={pageSize(fmt.locale)} style={base.page}>
        <FirmHeader firm={firm} logo={logo} />

        <Text style={base.title}>STATEMENT OF ACCOUNT</Text>
        <View style={base.row}>
          <BillTo client={client} />
          <MetaTable
            rows={[
              ['Statement date', formatDay(statementDate, fmt)],
              ['Matter', matter.reference ?? matter.title],
              ['Invoices', String(invoices.length)],
            ]}
          />
        </View>
        <Text style={{ marginTop: 16 }}>{matter.title}</Text>

        {invoices.length === 0 ? (
          <Text style={s.empty}>No invoices on this matter yet.</Text>
        ) : (
          <View style={s.table}>
            <View style={s.th}>
              <Text style={s.cNum}>Invoice</Text>
              <Text style={s.cDate}>Date</Text>
              <Text style={s.cDate}>Due</Text>
              <Text style={s.cMoney}>Amount</Text>
              <Text style={s.cMoney}>Paid</Text>
              <Text style={s.cMoney}>Balance</Text>
              <Text style={s.cStatus}>Status</Text>
            </View>

            {invoices.map((inv) => {
              const status = statusOf(inv, statementDate)
              return (
                // wrap={false}: a row never splits across two pages
                <View key={inv.number} style={s.td} wrap={false}>
                  <Text style={s.cNum}>{inv.number}</Text>
                  <Text style={s.cDate}>{formatDay(inv.issuedOn, fmt)}</Text>
                  <Text style={s.cDate}>{formatDay(inv.dueOn, fmt)}</Text>
                  <Text style={s.cMoney}>{money(inv.amountPence)}</Text>
                  <Text style={s.cMoney}>{money(inv.paidPence)}</Text>
                  <Text style={s.cMoney}>
                    {money(Math.max(inv.amountPence - inv.paidPence, 0))}
                  </Text>
                  <Text
                    style={[
                      s.cStatus,
                      status === 'Overdue'
                        ? s.overdue
                        : status === 'Paid'
                          ? s.paid
                          : {},
                    ]}
                  >
                    {status}
                  </Text>
                </View>
              )
            })}

            <View style={s.totalsRow} wrap={false}>
              <Text style={s.cNum}>Totals</Text>
              <Text style={s.cDate}> </Text>
              <Text style={s.cDate}> </Text>
              <Text style={s.cMoney}>{money(charged)}</Text>
              <Text style={s.cMoney}>{money(paid)}</Text>
              <Text style={s.cMoney}>{money(Math.max(balance, 0))}</Text>
              <Text style={s.cStatus}> </Text>
            </View>
          </View>
        )}

        {balance > 0 ? (
          <View style={base.section} wrap={false}>
            <Text style={base.label}>Balance due: {money(balance)}</Text>
            <Text>
              Please quote the invoice numbers above as the reference.
            </Text>
            {firm.paymentDetails ? (
              <Text style={{ marginTop: 6 }}>{firm.paymentDetails}</Text>
            ) : null}
          </View>
        ) : null}

        <FirmFooter firm={firm} />
      </Page>
    </Document>
  )
}

export function renderStatementPdf(data: StatementPdfData) {
  return renderToBuffer(<StatementPdf data={data} />)
}

/**
 * How the statement works:

   *  One row per invoice, oldest first, with seven columns: number, date, due date, amount, paid, balance and status. Fixed widths keep the money columns lined up.
   *  Status is worked out, not stored: Paid (green), Overdue (red: unpaid and past its due date), Part paid, or Unpaid. "Overdue" is new: it's possible now that invoices have due dates.
   *  'YYYY-MM-DD' dates compare correctly as text: '2026-11-03' < '2026-12-01' is true, because the biggest unit comes first. That's why the code can compare dueOn < today directly.
   *  Many invoices? The table flows onto extra pages. The header and footer repeat (they're fixed), the page numbers count up, and wrap={false} keeps each row from being split across two pages.
   *  style={[s.cStatus, …]}: react-pdf accepts an array of styles and merges them, a little like combining Tailwind classes.
 */
