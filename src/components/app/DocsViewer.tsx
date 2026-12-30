import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chapterPdf, DOCS, pdfUrl, type DocKind } from "@/manual";
import { ChapterView } from "@/manual/Doc";

/** The User Manual and the Tutorial: a chapter list, the chapter, and PDF downloads for the chapter or the whole document. */
export function DocsViewer({ kind }: { kind: DocKind }) {
  const doc = DOCS[kind];
  const [i, setI] = useState(0);
  // a chapter can be linked as #manual-3 (number) from anywhere
  useEffect(() => {
    const m = window.location.hash.match(new RegExp(`${kind}-(\\d+)`));
    if (m) setI(Math.min(doc.chapters.length - 1, Math.max(0, Number(m[1]) - 1)));
  }, [kind, doc.chapters.length]);
  const go = (n: number) => {
    setI(n);
    window.history.replaceState(null, "", `#${kind}-${n + 1}`);
    document.getElementById(`${kind}-top`)?.scrollIntoView({ block: "start" });
  };
  const ch = doc.chapters[i]!;
  return (
    <div id={`${kind}-top`} className="scroll-mt-20 space-y-4 max-md:scroll-mt-32">
      <section className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="section-title">{doc.title}</h2>
          <p className="meta">{doc.intro}</p>
        </div>
        <Button asChild>
          <a
            href={pdfUrl(doc.fullPdf)}
            download
            aria-label={`Download the whole ${doc.short} as PDF`}
          >
            <Download />
            Download the whole {doc.short} (PDF)
          </a>
        </Button>
      </section>

      <div className="grid gap-4 md:grid-cols-[250px_1fr]">
        <nav
          aria-label={`${doc.short === "User Manual" ? "Manual" : "Tutorial"} chapters`}
          className="md:sticky md:top-[calc(var(--dock-t,0px)+4.5rem)] md:self-start"
        >
          <label
            className="mb-1 block text-[12px] font-medium text-slate md:hidden"
            htmlFor={`${kind}-select`}
          >
            Chapter
          </label>
          <select
            id={`${kind}-select`}
            value={i}
            onChange={(e) => go(Number(e.target.value))}
            className="h-11 w-full rounded-lg border-[1.5px] bg-card px-3 text-[14px] md:hidden"
          >
            {doc.chapters.map((c, n) => (
              <option key={c.id} value={n}>
                {n + 1}. {c.title}
              </option>
            ))}
          </select>
          <ol className="card-surface hidden max-h-[calc(100vh-9rem)] overflow-y-auto p-1.5 md:block">
            {doc.chapters.map((c, n) => (
              <li key={c.id}>
                <button
                  type="button"
                  aria-current={n === i ? "page" : undefined}
                  onClick={() => go(n)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-light-grey/70",
                    n === i && "bg-soft-blue font-semibold text-navy",
                  )}
                >
                  <span className="mt-px w-5 shrink-0 text-slate tnum">{n + 1}</span>
                  <span>{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0">
          <div className="card-surface p-4 md:p-6">
            <ChapterView chapter={ch} number={i + 1} kind={kind} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="outline"
              disabled={i === 0}
              onClick={() => go(i - 1)}
              className="max-md:min-h-11"
            >
              <ChevronLeft />
              Previous
            </Button>
            <Button variant="outline" asChild className="max-md:min-h-11">
              <a href={pdfUrl(chapterPdf(kind, i))} download>
                <Download />
                Download this chapter (PDF)
              </a>
            </Button>
            <Button
              variant="outline"
              disabled={i === doc.chapters.length - 1}
              onClick={() => go(i + 1)}
              className="max-md:min-h-11"
            >
              Next
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
