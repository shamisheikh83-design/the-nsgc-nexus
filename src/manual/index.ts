import { at } from "@/lib/base";
import { MANUAL } from "./manual-chapters";
import { TUTORIAL } from "./tutorial-chapters";
import type { Chapter } from "./types";
import { APP_VERSION } from "@/lib/version";

export type DocKind = "manual" | "tutorial";
export const DOCS: Record<
  DocKind,
  { title: string; short: string; chapters: Chapter[]; fullPdf: string; intro: string }
> = {
  manual: {
    title: "Nexus User Manual",
    short: "User Manual",
    chapters: MANUAL,
    fullPdf: "nexus-user-manual.pdf",
    intro:
      "A reference for every page, tab, window and function, chapter by chapter, with annotated screenshots and diagrams.",
  },
  tutorial: {
    title: "Nexus Tutorial",
    short: "Tutorial",
    chapters: TUTORIAL,
    fullPdf: "nexus-tutorial.pdf",
    intro:
      "Learn Nexus by doing: step-by-step sequences with screenshots, flowcharts and troubleshooting charts.",
  },
};
const two = (n: number) => String(n).padStart(2, "0");
/** File name of one chapter's PDF in /manual/pdf/. */
export const chapterPdf = (kind: DocKind, index: number) =>
  `${kind}-${two(index + 1)}-${DOCS[kind].chapters[index]!.id}.pdf`;
export const pdfUrl = (file: string) => at(`/manual/pdf/${file}`);
export const DOC_VERSION = APP_VERSION;
export { MANUAL, TUTORIAL };
