import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { fmtDateTime, nowISO } from "./dates";

export interface ReportTable {
  id: string;
  title: string;
  head: string[];
  body: (string | number)[][];
  /** colour key for multi-series charts (the on-screen legend is HTML, so the PDF draws its own) */
  legend?: { name: string; color: string }[];
}

export function exportReportsXlsx(tables: ReportTable[], filters: string[], fileName: string) {
  const wb = XLSX.utils.book_new();
  for (const t of tables) {
    const aoa: (string | number)[][] = [
      [t.title],
      ...filters.map((f) => [f]),
      [`Generated ${fmtDateTime(nowISO())}`],
      [],
      t.head,
      ...t.body,
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = t.head.map((_, i) => ({ wch: i === 0 ? 34 : 16 }));
    XLSX.utils.book_append_sheet(wb, ws, t.title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  }
  XLSX.writeFile(wb, fileName);
}

/** Rasterise the first recharts <svg> inside a container (for the PDF). */
export async function chartPng(
  container: HTMLElement | null,
): Promise<{ url: string; w: number; h: number } | null> {
  const svg = container?.querySelector("svg.recharts-surface") as SVGSVGElement | null;
  if (!svg) return null;
  const r = svg.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(w));
  clone.setAttribute("height", String(h));
  clone.querySelectorAll("text").forEach((t) => {
    t.setAttribute("font-family", "Arial, sans-serif");
  });
  const xml = new XMLSerializer().serializeToString(clone);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  try {
    await img.decode();
  } catch {
    return null;
  }
  const c = document.createElement("canvas");
  c.width = w * 2;
  c.height = h * 2;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/png"), w, h };
}

export function exportReportsPdf(
  items: { table: ReportTable; chart: { url: string; w: number; h: number } | null }[],
  filters: string[],
  fileName: string,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const stamp = `The NSGC Nexus · Generated ${fmtDateTime(nowISO())}`;
  items.forEach(({ table, chart }, i) => {
    if (i > 0) doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(23, 36, 58);
    doc.text(table.title, 14, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(52, 75, 104);
    doc.text(filters.join("   |   "), 14, 22, { maxWidth: W - 28 });
    doc.text(stamp, W - 14, 16, { align: "right" });
    let y = 28;
    if (chart) {
      const maxW = 120;
      const maxH = 62;
      const ratio = Math.min(maxW / chart.w, maxH / chart.h);
      const cw = chart.w * ratio;
      const ch = chart.h * ratio;
      doc.addImage(chart.url, "PNG", 14, y, cw, ch);
      y += ch + 3;
      if (table.legend?.length) {
        let x = 14;
        doc.setFontSize(8);
        for (const l of table.legend) {
          const hex = l.color.replace("#", "");
          doc.setFillColor(
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16),
          );
          doc.rect(x, y - 2.4, 3, 3, "F");
          doc.setTextColor(52, 75, 104);
          doc.text(l.name, x + 4.5, y);
          x += 8 + doc.getTextWidth(l.name);
        }
        y += 3;
      }
      y += 3;
    }
    autoTable(doc, {
      startY: y,
      head: [table.head],
      body: table.body.map((r) => r.map(String)),
      styles: { fontSize: 8, cellPadding: 1.8, textColor: [23, 36, 58] },
      headStyles: { fillColor: [23, 36, 58], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      margin: { left: 14, right: 14 },
    });
  });
  doc.save(fileName);
}
