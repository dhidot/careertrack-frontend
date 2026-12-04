"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import type { CvLayout, LayoutEntry, Run } from "../lib/cv-layout";
import { CLASSIC, CONTACT_SEPARATOR } from "../pdf/classic-style";

// The Classic template in HTML, drawn at A4 width and scaled to fit the
// screen. Built from the same layout and measurements as the PDF.

const pt = (value: number) => `${value}pt`;

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => (
    <span key={i} style={{ fontWeight: run.bold ? 700 : undefined, fontStyle: run.italic ? "italic" : undefined }}>
      {run.text}
    </span>
  ));
}

function Entry({ entry }: { entry: LayoutEntry }) {
  return (
    <div style={{ marginBottom: pt(CLASSIC.entryGap) }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: pt(12) }}>
        <span>
          {entry.title && <b>{entry.title}</b>}
          {entry.title && entry.org && " · "}
          {entry.org && <i>{entry.org}</i>}
          {(entry.title || entry.org) && entry.location && ", "}
          {entry.location}
        </span>
        {entry.dates && (
          <span style={{ fontSize: pt(CLASSIC.small), color: CLASSIC.muted, whiteSpace: "nowrap" }}>{entry.dates}</span>
        )}
      </div>
      {entry.bullets.map((runs, i) => (
        <div key={i} style={{ display: "flex", marginTop: pt(1) }}>
          <span style={{ width: pt(CLASSIC.bulletIndent), flex: "none" }}>•</span>
          <span>
            <Runs runs={runs} />
          </span>
        </div>
      ))}
    </div>
  );
}

const page: CSSProperties = {
  width: pt(CLASSIC.pageWidth),
  minHeight: pt(CLASSIC.pageHeight),
  padding: `${pt(CLASSIC.marginY)} ${pt(CLASSIC.marginX)}`,
  boxSizing: "border-box",
  background: "#ffffff",
  color: CLASSIC.ink,
  fontFamily: "Helvetica, Arial, sans-serif",
  fontSize: pt(CLASSIC.body),
  lineHeight: CLASSIC.lineHeight,
  transformOrigin: "top left",
  overflowWrap: "anywhere",
};

const heading: CSSProperties = {
  fontSize: pt(CLASSIC.heading),
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: pt(CLASSIC.headingSpacing),
  margin: `${pt(CLASSIC.headingTop)} 0 ${pt(CLASSIC.headingBottom)}`,
  paddingBottom: pt(2),
  borderBottom: `0.8pt solid ${CLASSIC.ink}`,
};

export function ClassicPreview({ layout }: { layout: CvLayout }) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | null>(null);

  // Fits the A4 sheet to the width available, on any screen.
  useEffect(() => {
    const outer = frame.current;
    const inner = sheet.current;
    if (!outer || !inner || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const next = Math.min(1, outer.clientWidth / inner.offsetWidth || 1);
      setScale(next);
      setHeight(inner.offsetHeight * next);
    };
    const observer = new ResizeObserver(update);
    observer.observe(outer);
    observer.observe(inner);
    update();
    return () => observer.disconnect();
  }, []);

  const empty = !layout.name && !layout.headline && layout.contact.length === 0 && layout.sections.length === 0;

  return (
    <div
      ref={frame}
      className="overflow-hidden rounded-xl border border-border shadow-sm"
      style={{ height: height ?? undefined }}
      aria-label="CV preview"
      role="document"
    >
      <div ref={sheet} style={{ ...page, transform: `scale(${scale})` }}>
        {empty && <p style={{ color: CLASSIC.muted }}>Your CV will appear here as you fill in the form.</p>}
        {layout.name && <div style={{ fontSize: pt(CLASSIC.name), fontWeight: 700, lineHeight: 1.15 }}>{layout.name}</div>}
        {layout.headline && (
          <div style={{ fontSize: pt(CLASSIC.headline), color: CLASSIC.muted, marginTop: pt(2) }}>{layout.headline}</div>
        )}
        {layout.contact.length > 0 && (
          <div style={{ fontSize: pt(CLASSIC.small), color: CLASSIC.muted, marginTop: pt(6) }}>
            {layout.contact.map((part, i) => (
              <span key={i} style={{ display: "inline-block", whiteSpace: "pre" }}>
                {i < layout.contact.length - 1 ? part + CONTACT_SEPARATOR : part}
              </span>
            ))}
          </div>
        )}

        {layout.sections.map((section) => (
          <section key={section.id}>
            <h3 style={heading}>{section.title}</h3>
            {section.kind === "text" &&
              section.paragraphs.map((runs, i) => (
                <p key={i} style={{ margin: `0 0 ${pt(2)}` }}>
                  <Runs runs={runs} />
                </p>
              ))}
            {section.kind === "skills" &&
              section.rows.map((row) => (
                <p key={row.id} style={{ margin: `${pt(1)} 0 0` }}>
                  {row.label && <b>{row.label}: </b>}
                  <Runs runs={row.value} />
                </p>
              ))}
            {section.kind === "entries" && section.entries.map((entry) => <Entry key={entry.id} entry={entry} />)}
          </section>
        ))}
      </div>
    </div>
  );
}
