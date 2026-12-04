// The Classic template as a real PDF. Loaded only when the user asks for a
// PDF, so the PDF library never slows down other pages.

import { Document, Font, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";

import type { CvLayout, LayoutEntry, Run } from "../lib/cv-layout";
import { CLASSIC, CONTACT_SEPARATOR } from "./classic-style";

// Helvetica is built into every PDF reader, so no font file is downloaded.
// Words are never split with a hyphen.
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: {
    paddingHorizontal: CLASSIC.marginX,
    paddingVertical: CLASSIC.marginY,
    fontFamily: "Helvetica",
    fontSize: CLASSIC.body,
    lineHeight: CLASSIC.lineHeight,
    color: CLASSIC.ink,
  },
  name: { fontSize: CLASSIC.name, fontFamily: "Helvetica-Bold", lineHeight: 1.15 },
  headline: { fontSize: CLASSIC.headline, color: CLASSIC.muted, marginTop: 2 },
  contactRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  contact: { fontSize: CLASSIC.small, color: CLASSIC.muted },
  heading: {
    fontSize: CLASSIC.heading,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: CLASSIC.headingSpacing,
    marginTop: CLASSIC.headingTop,
    marginBottom: CLASSIC.headingBottom,
    paddingBottom: 2,
    borderBottomWidth: 0.8,
    borderBottomColor: CLASSIC.ink,
  },
  entry: { marginBottom: CLASSIC.entryGap },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowMain: { flex: 1, paddingRight: 12 },
  dates: { fontSize: CLASSIC.small, color: CLASSIC.muted, paddingTop: 0.5 },
  bullet: { flexDirection: "row", marginTop: 1 },
  bulletMark: { width: CLASSIC.bulletIndent },
  bulletText: { flex: 1 },
  paragraph: { marginBottom: 2 },
});

function font(run: Pick<Run, "bold" | "italic">): string {
  if (run.bold && run.italic) return "Helvetica-BoldOblique";
  if (run.bold) return "Helvetica-Bold";
  if (run.italic) return "Helvetica-Oblique";
  return "Helvetica";
}

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => (
    <Text key={i} style={{ fontFamily: font(run) }}>
      {run.text}
    </Text>
  ));
}

function Entry({ entry }: { entry: LayoutEntry }) {
  return (
    // Short entries stay on one page; long ones may continue on the next.
    <View style={s.entry} wrap={entry.bullets.length > 4}>
      <View style={s.row}>
        <Text style={s.rowMain}>
          {entry.title && <Text style={{ fontFamily: "Helvetica-Bold" }}>{entry.title}</Text>}
          {entry.title && entry.org && " · "}
          {entry.org && <Text style={{ fontFamily: "Helvetica-Oblique" }}>{entry.org}</Text>}
          {(entry.title || entry.org) && entry.location && ", "}
          {entry.location}
        </Text>
        {entry.dates && <Text style={s.dates}>{entry.dates}</Text>}
      </View>
      {entry.bullets.map((runs, i) => (
        <View key={i} style={s.bullet}>
          <Text style={s.bulletMark}>•</Text>
          <Text style={s.bulletText}>
            <Runs runs={runs} />
          </Text>
        </View>
      ))}
    </View>
  );
}

export function ClassicDocument({ layout }: { layout: CvLayout }) {
  return (
    <Document title={layout.name ? `${layout.name} CV` : "CV"} author={layout.name || undefined} creator="CareerTrack">
      <Page size="A4" style={s.page}>
        {layout.name && <Text style={s.name}>{layout.name}</Text>}
        {layout.headline && <Text style={s.headline}>{layout.headline}</Text>}
        {layout.contact.length > 0 && (
          // One piece per item, so a line only ever breaks between items.
          <View style={s.contactRow}>
            {layout.contact.map((part, i) => (
              <Text key={i} style={s.contact}>
                {i < layout.contact.length - 1 ? part + CONTACT_SEPARATOR : part}
              </Text>
            ))}
          </View>
        )}

        {layout.sections.map((section) => (
          <View key={section.id}>
            {/* A heading never sits alone at the bottom of a page. */}
            <Text style={s.heading} minPresenceAhead={40}>
              {section.title}
            </Text>
            {section.kind === "text" &&
              section.paragraphs.map((runs, i) => (
                <Text key={i} style={s.paragraph}>
                  <Runs runs={runs} />
                </Text>
              ))}
            {section.kind === "skills" &&
              section.rows.map((row) => (
                <Text key={row.id} style={{ marginTop: 1 }}>
                  {row.label && <Text style={{ fontFamily: "Helvetica-Bold" }}>{row.label}: </Text>}
                  <Runs runs={row.value} />
                </Text>
              ))}
            {section.kind === "entries" && section.entries.map((entry) => <Entry key={entry.id} entry={entry} />)}
          </View>
        ))}
      </Page>
    </Document>
  );
}

/** The finished PDF file. */
export function renderClassicPdf(layout: CvLayout): Promise<Blob> {
  return pdf(<ClassicDocument layout={layout} />).toBlob();
}
