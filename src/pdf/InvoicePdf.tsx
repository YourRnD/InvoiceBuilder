import path from "node:path";
import { Document, Font, Image, Page, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatMoney, formatNumber, formatQuantity, lineTotal } from "@/lib/money";
import type { Invoice } from "@/lib/types";

const fontFile = (name: string) => path.join(/* turbopackIgnore: true */ process.cwd(), "assets/fonts", name);

Font.register({
  family: "Lato",
  fonts: [
    { src: fontFile("Lato-Regular.woff"), fontWeight: 400 },
    { src: fontFile("Lato-Black.woff"), fontWeight: 900 },
  ],
});
// Print words whole instead of splitting them with hyphens.
Font.registerHyphenationCallback((word) => [word]);

const GREY = "#4f575e";
const PANEL = "#dee2e6";

// Sizes and positions are measured from the original invoices, in points on an A4 page.
const LINE = 15.75;
const styles = StyleSheet.create({
  page: { paddingTop: 28, paddingBottom: 54, paddingHorizontal: 28, fontFamily: "Lato", fontSize: 10.5 },
  header: { flexDirection: "row", justifyContent: "space-between", minHeight: 62 },
  brand: { flexDirection: "row", alignItems: "center", height: 60, marginTop: 1, maxWidth: 330 },
  logo: { width: 40.5, height: 45, objectFit: "contain", marginRight: 6 },
  brandName: { fontSize: 15 },
  meta: { alignItems: "flex-end" },
  title: { fontSize: 24, lineHeight: 1.2, marginTop: 2.7 },
  date: { fontSize: 9, lineHeight: 1.2, color: GREY, marginTop: 5.7, top: -2.4 },
  parties: { flexDirection: "row", marginTop: 24.7, marginBottom: 42 },
  party: { width: 282, paddingRight: 20 },
  // react-pdf resolves lineHeight against the font size on the same style, so both are set together.
  line: { fontSize: 10.5, lineHeight: LINE / 10.5 },
  bold: { fontWeight: 900 },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    height: 36,
    backgroundColor: PANEL,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    fontSize: 9,
    fontWeight: 900,
    color: GREY,
  },
  row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 0.75, borderBottomColor: PANEL, minHeight: 42.75, paddingVertical: 11 },
  rowWithDescription: { minHeight: 54 },
  name: { width: 300, paddingLeft: 3, paddingRight: 8 },
  quantity: { width: 62.3, textAlign: "right" },
  price: { width: 65, textAlign: "right" },
  tax: { width: 33, textAlign: "right" },
  total: { width: 76.7, textAlign: "right" },
  description: { fontSize: 9, lineHeight: 1.3, color: GREY, marginTop: 1.5 },
  summary: { width: 176.3, marginLeft: "auto", marginTop: 12 },
  summaryHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 34.5,
    paddingHorizontal: 6,
    marginBottom: 1.5,
    backgroundColor: PANEL,
    borderRadius: 3,
  },
  summaryTitle: { fontSize: 12, fontWeight: 900, color: GREY, marginTop: 6 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", height: 18.75, alignItems: "center" },
  bank: { borderTopWidth: 0.75, borderTopColor: PANEL, marginTop: 11, paddingTop: 14 },
  bankHeading: { fontSize: 12, fontWeight: 900, marginBottom: 7 },
  terms: { marginTop: "auto", paddingTop: 20 },
  pageNumber: { position: "absolute", right: 28, bottom: 31, fontSize: 9 },
});

function Lines({ values }: { values: string[] }) {
  return values
    .flatMap((value) => value.split("\n"))
    .filter((value) => value.trim() !== "")
    .map((value, index) => (
      <Text key={index} style={styles.line}>
        {value}
      </Text>
    ));
}

function ChartIcon() {
  return (
    <Svg width={24} height={18} viewBox="0 0 24 18">
      <Rect x={0} y={0} width={1.5} height={18} fill={GREY} />
      <Rect x={0} y={16.5} width={24} height={1.5} fill={GREY} />
      <Rect x={4.5} y={9} width={3} height={6} fill={GREY} />
      <Rect x={9} y={3} width={3} height={12} fill={GREY} />
      <Rect x={13.5} y={6} width={3} height={9} fill={GREY} />
      <Rect x={18} y={1.5} width={3} height={13.5} fill={GREY} />
    </Svg>
  );
}

export interface Logo {
  mime: string;
  data: Buffer;
}

export function InvoicePdf({ invoice, logo }: { invoice: Invoice; logo?: Logo }) {
  const { sender, recipient, currency } = invoice;
  const money = (cents: number) => formatMoney(cents, currency);
  const summary = [
    ["Subtotal", invoice.subtotalCents],
    ["Tax", invoice.taxCents],
    ["Total", invoice.totalCents],
  ] as const;

  return (
    <Document title={`Invoice ${formatNumber(invoice.number)}`} author={sender.name}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brand}>
            {logo && <Image style={styles.logo} src={{ data: logo.data, format: logo.mime === "image/png" ? "png" : "jpg" }} />}
            <Text style={styles.brandName}>{sender.name}</Text>
          </View>
          <View style={styles.meta}>
            <Text style={styles.title}>Invoice: {formatNumber(invoice.number)}</Text>
            <Text style={styles.date}>Issued on: {invoice.issueDate}</Text>
            <Text style={styles.date}>Due by: {invoice.dueDate}</Text>
          </View>
        </View>

        <View style={styles.parties}>
          <View style={styles.party}>
            <Text style={[styles.line, styles.bold]}>From</Text>
            <Lines values={[sender.name, sender.address, sender.country]} />
            <View style={{ marginTop: 3 }}>
              <Lines values={[sender.email, sender.website]} />
            </View>
          </View>
          <View style={[styles.party, { width: 258, paddingRight: 0 }]}>
            <Text style={[styles.line, styles.bold]}>To</Text>
            <Lines values={[recipient.name, recipient.contact, recipient.address, recipient.city, recipient.country]} />
            <View style={{ marginTop: 3 }}>
              <Lines values={[recipient.email, recipient.phone, recipient.additionalInfo]} />
            </View>
          </View>
        </View>

        <View style={styles.tableHead} fixed>
          <Text style={styles.name}>Product</Text>
          <Text style={styles.quantity}>Quantity</Text>
          <Text style={styles.price}>Unit Price</Text>
          <Text style={styles.tax}>Tax</Text>
          <Text style={styles.total}>Total</Text>
        </View>
        {invoice.lines.map((line, index) => (
          <View key={index} style={line.description ? [styles.row, styles.rowWithDescription] : styles.row} wrap={false}>
            <View style={styles.name}>
              <Text style={styles.bold}>{line.name}</Text>
              {line.description && <Text style={styles.description}>{line.description}</Text>}
            </View>
            <Text style={styles.quantity}>{formatQuantity(line.quantityMilli)}</Text>
            <Text style={styles.price}>{money(line.unitPriceCents)}</Text>
            <Text style={styles.tax}>{invoice.taxRateBp > 0 ? `${invoice.taxRateBp / 100}%` : ""}</Text>
            <Text style={styles.total}>{money(lineTotal(line.quantityMilli, line.unitPriceCents))}</Text>
          </View>
        ))}

        <View style={styles.summary} wrap={false}>
          <View style={styles.summaryHead}>
            <ChartIcon />
            <Text style={styles.summaryTitle}>Invoice Summary</Text>
          </View>
          {summary.map(([label, cents]) => (
            <View key={label} style={styles.summaryRow}>
              <Text>{label}</Text>
              <Text>{money(cents)}</Text>
            </View>
          ))}
        </View>

        {invoice.banks.map((bank, index) => (
          <View key={index} style={styles.bank} wrap={false}>
            <Text style={styles.bankHeading}>{bank.heading}</Text>
            <Lines values={bank.fields.map((field) => `${field.label}: ${field.value}`)} />
          </View>
        ))}

        {invoice.terms !== "" && (
          <View style={styles.terms} wrap={false}>
            <Text style={[styles.line, styles.bold, { color: GREY }]}>Terms</Text>
            <Lines values={[invoice.terms]} />
          </View>
        )}
        <Text style={styles.pageNumber} fixed render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>
  );
}

export const renderInvoicePdf = (invoice: Invoice, logo?: Logo): Promise<Buffer> =>
  renderToBuffer(<InvoicePdf invoice={invoice} logo={logo} />);
