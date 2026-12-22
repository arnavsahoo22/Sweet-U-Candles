import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

// A tiny document layout engine on top of pdf-lib: title block, key/value metadata, tables with
// automatic page breaks, and a totals block. Used for receipts, invoices, packing slips and
// reports. Standard PDF fonts are used so generation works fully offline.

export interface PdfTable {
  title?: string;
  columns: { label: string; width: number; align?: "left" | "right" }[];
  rows: string[][];
}

export interface PdfDocumentSpec {
  title: string;
  subtitle?: string;
  meta?: [string, string][];
  sections?: { heading: string; lines: string[] }[];
  tables?: PdfTable[];
  summary?: [string, string][];
  footer?: string;
}

const PLUM = rgb(0.247, 0.149, 0.224);
const INK = rgb(0.169, 0.133, 0.188);
const MUTED = rgb(0.36, 0.32, 0.376);
const LINE = rgb(0.86, 0.82, 0.85);
const AMBER = rgb(0.78, 0.6, 0.39);

// Standard fonts only encode WinAnsi; replace characters they cannot draw.
function clean(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u00B7/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function truncate(text: string, font: PDFFont, size: number, width: number): string {
  let value = clean(text);
  if (font.widthOfTextAtSize(value, size) <= width) return value;
  while (value.length > 1 && font.widthOfTextAtSize(`${value}...`, size) > width) value = value.slice(0, -1);
  return `${value}...`;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderPdf(spec: PdfDocumentSpec): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(clean(spec.title));
  doc.setProducer("Sweet U Candles");
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const margin = 48;
  const pageWidth = 612;
  const pageHeight = 792;
  const contentWidth = pageWidth - margin * 2;
  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensure = (space: number) => {
    if (y - space < margin + 24) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  // Brand header
  page.drawText("SWEET U", { x: margin, y: y - 14, size: 16, font: serif, color: PLUM });
  page.drawText("CANDLES", { x: margin + 1, y: y - 26, size: 6.5, font: sans, color: INK });
  page.drawLine({ start: { x: margin, y: y - 34 }, end: { x: margin + 30, y: y - 34 }, color: AMBER, thickness: 1 });
  y -= 64;
  page.drawText(clean(spec.title), { x: margin, y, size: 22, font: serif, color: PLUM });
  y -= 18;
  if (spec.subtitle) {
    for (const line of wrap(spec.subtitle, sans, 9.5, contentWidth)) {
      page.drawText(line, { x: margin, y, size: 9.5, font: sans, color: MUTED });
      y -= 13;
    }
  }
  y -= 8;

  if (spec.meta?.length) {
    const colWidth = contentWidth / 2;
    spec.meta.forEach(([label, value], i) => {
      const col = i % 2;
      if (col === 0) ensure(30);
      const x = margin + col * colWidth;
      page.drawText(clean(label).toUpperCase(), { x, y, size: 7, font: bold, color: MUTED });
      page.drawText(truncate(value, sans, 10, colWidth - 12), { x, y: y - 12, size: 10, font: sans, color: INK });
      if (col === 1 || i === spec.meta!.length - 1) y -= 30;
    });
    y -= 4;
  }

  for (const section of spec.sections ?? []) {
    ensure(40);
    page.drawText(clean(section.heading), { x: margin, y, size: 12, font: serif, color: PLUM });
    y -= 16;
    for (const raw of section.lines) {
      for (const line of wrap(raw, sans, 9.5, contentWidth)) {
        ensure(14);
        page.drawText(line, { x: margin, y, size: 9.5, font: sans, color: INK });
        y -= 13;
      }
    }
    y -= 10;
  }

  for (const table of spec.tables ?? []) {
    const totalWeight = table.columns.reduce((s, c) => s + c.width, 0);
    const widths = table.columns.map((c) => (c.width / totalWeight) * contentWidth);
    const drawHeader = () => {
      ensure(30);
      let x = margin;
      table.columns.forEach((c, i) => {
        const text = clean(c.label).toUpperCase();
        const w = bold.widthOfTextAtSize(text, 7);
        page.drawText(text, { x: c.align === "right" ? x + widths[i] - w - 4 : x + 4, y, size: 7, font: bold, color: MUTED });
        x += widths[i];
      });
      y -= 8;
      page.drawLine({ start: { x: margin, y }, end: { x: margin + contentWidth, y }, color: LINE, thickness: 0.8 });
      y -= 14;
    };
    if (table.title) {
      ensure(50);
      page.drawText(clean(table.title), { x: margin, y, size: 12, font: serif, color: PLUM });
      y -= 18;
    }
    drawHeader();
    if (table.rows.length === 0) {
      page.drawText("No rows match the selected filters.", { x: margin + 4, y, size: 9, font: sans, color: MUTED });
      y -= 18;
    }
    for (const row of table.rows) {
      if (y - 16 < margin + 24) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        drawHeader();
      }
      let x = margin;
      row.forEach((cell, i) => {
        const col = table.columns[i];
        const text = truncate(cell ?? "", sans, 8.5, widths[i] - 8);
        const w = sans.widthOfTextAtSize(text, 8.5);
        page.drawText(text, { x: col?.align === "right" ? x + widths[i] - w - 4 : x + 4, y, size: 8.5, font: sans, color: INK });
        x += widths[i];
      });
      y -= 6;
      page.drawLine({ start: { x: margin, y }, end: { x: margin + contentWidth, y }, color: LINE, thickness: 0.4 });
      y -= 11;
    }
    y -= 10;
  }

  if (spec.summary?.length) {
    ensure(spec.summary.length * 16 + 10);
    const x = margin + contentWidth - 220;
    spec.summary.forEach(([label, value], i) => {
      const last = i === spec.summary!.length - 1;
      const font = last ? bold : sans;
      page.drawText(clean(label), { x, y, size: last ? 11 : 9.5, font, color: INK });
      const w = font.widthOfTextAtSize(clean(value), last ? 11 : 9.5);
      page.drawText(clean(value), { x: margin + contentWidth - w, y, size: last ? 11 : 9.5, font, color: INK });
      y -= last ? 18 : 15;
    });
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawText(clean(spec.footer ?? "Sweet U Candles - demonstration document"), { x: margin, y: 28, size: 7.5, font: sans, color: MUTED });
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: pageWidth - margin - sans.widthOfTextAtSize(label, 7.5), y: 28, size: 7.5, font: sans, color: MUTED });
  });
  return doc.save();
}

export function pdfResponse(bytes: Uint8Array, filename: string): Response {
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
