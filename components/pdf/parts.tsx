// components/pdf/parts.tsx
// The pieces every billing PDF shares: colours, base styles, the firm header and footer,
// and the "Bill to" block. Change the look here and every PDF follows.
import { Image, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { FirmForPdf } from '@/lib/invoice-pdf'

export const INK = '#0f172a'
export const MUTED = '#64748b'
export const LINE = '#e2e8f0'
export const ACCENT = '#0f2a44'

export const base = StyleSheet.create({
  page: { paddingTop: 120, paddingBottom: 72, paddingHorizontal: 48, fontFamily: 'Helvetica', fontSize: 10, color: INK, lineHeight: 1.4 },
  header: { position: 'absolute', top: 36, left: 48, right: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: LINE },
  logo: { height: 50, maxWidth: 210, objectFit: 'contain' },
  nameOnly: { fontFamily: 'Times-Bold', fontSize: 20, color: ACCENT },
  firmBlock: { alignItems: 'flex-end', fontSize: 8.5, color: MUTED },
  firmName: { fontFamily: 'Helvetica-Bold', fontSize: 10, color: INK, marginBottom: 2 },
  footer: { position: 'absolute', bottom: 30, left: 48, right: 48, flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: LINE, fontSize: 8, color: MUTED },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 22, color: ACCENT, letterSpacing: 3, marginBottom: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 7.5, color: MUTED, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  bold: { fontFamily: 'Helvetica-Bold' },
  muted: { color: MUTED },
  meta: { width: 210 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  section: { marginTop: 36 },
  note: { marginTop: 28, color: MUTED, fontSize: 9 },
})

/** US and Canadian firms print on Letter paper; everyone else on A4. */
export const pageSize = (locale: string) => (locale === 'en-US' || locale === 'en-CA' ? 'LETTER' : 'A4')

/** Logo (or name) on the left, firm details on the right. `fixed`: repeats on every page. */
export function FirmHeader({ firm, logo }: Pick<FirmForPdf, 'firm' | 'logo'>) {
  return (
    <View fixed style={base.header}>
      {logo ? (
        <Image
          style={base.logo}
          src={{ data: Buffer.from(logo.bytes), format: logo.contentType === 'image/jpeg' ? 'jpg' : 'png' }}
        />
      ) : (
        <Text style={base.nameOnly}>{firm.name}</Text>
      )}
      <View style={base.firmBlock}>
        {logo ? <Text style={base.firmName}>{firm.name}</Text> : null}
        {firm.address ? <Text style={{ textAlign: 'right' }}>{firm.address}</Text> : null}
        {firm.phone ? <Text>{firm.phone}</Text> : null}
        {firm.email ? <Text>{firm.email}</Text> : null}
        {firm.vatNumber ? <Text>VAT {firm.vatNumber}</Text> : null}
      </View>
    </View>
  )
}

/** Firm name, regulator and VAT number on the left; page numbers on the right. */
export function FirmFooter({ firm }: Pick<FirmForPdf, 'firm'>) {
  return (
    <View fixed style={base.footer}>
      <Text>
        {[firm.name, firm.regulatorNumber, firm.vatNumber ? `VAT ${firm.vatNumber}` : null]
          .filter(Boolean)
          .join('  ·  ')}
      </Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  )
}

export function BillTo({ client }: { client: { name: string; addressLines: string[] } | null }) {
  return (
    <View>
      <Text style={base.label}>Bill to</Text>
      <Text style={base.bold}>{client?.name ?? 'Client'}</Text>
      {client?.addressLines.map((line) => <Text key={line}>{line}</Text>)}
    </View>
  )
}

/** The right-hand "Invoice number / Date / …" block. */
export function MetaTable({ rows }: { rows: [string, string][] }) {
  return (
    <View style={base.meta}>
      {rows.map(([k, v]) => (
        <View key={k} style={base.metaRow}>
          <Text style={base.muted}>{k}</Text>
          <Text>{v}</Text>
        </View>
      ))}
    </View>
  )
}


/**
 * Pick<FirmForPdf, 'firm' | 'logo'> means "an object with just the firm and logo fields from FirmForPdf". The header only declares what it actually uses, so you can pass it the invoice's data or the statement's.
 */