// Measurements of the Classic template, in points (1/72 inch). The PDF and
// the HTML preview both read these, so they look the same.

export const CLASSIC = {
  pageWidth: 595.28, // A4
  pageHeight: 841.89,
  marginX: 51, // 18 mm
  marginY: 45, // 16 mm
  ink: "#1a1a1a",
  muted: "#444444",
  body: 10,
  lineHeight: 1.42,
  name: 20,
  headline: 11,
  small: 9,
  heading: 10.5,
  headingSpacing: 0.8,
  headingTop: 14,
  headingBottom: 5,
  entryGap: 7,
  bulletIndent: 13,
} as const;

export const CONTACT_SEPARATOR = "  |  ";
