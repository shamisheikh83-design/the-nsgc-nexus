import { createFileRoute, notFound } from "@tanstack/react-router";
import { NexusMark } from "@/components/app/bits";
import { DOCS, DOC_VERSION, type DocKind } from "@/manual";
import { ChapterView } from "@/manual/Doc";

/**
 * Printable version of the manual or tutorial (no app shell, no sign-in: it is documentation only).
 * `scripts/manual/pdf.cjs` opens these pages and saves them as the PDFs in /manual/pdf/.
 *   /manual-print/manual/all     /manual-print/manual/<chapter id>     (same for "tutorial")
 */
export const Route = createFileRoute("/manual-print/$kind/$chapter")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.kind === "tutorial" ? "Nexus Tutorial" : "Nexus User Manual"} (print)` },
    ],
  }),
  component: PrintPage,
});

function PrintPage() {
  const { kind, chapter } = Route.useParams();
  if (kind !== "manual" && kind !== "tutorial") throw notFound();
  const k = kind as DocKind;
  const doc = DOCS[k];
  const all = chapter === "all";
  const list = all ? doc.chapters : doc.chapters.filter((c) => c.id === chapter);
  if (!list.length) throw notFound();
  const when = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <main
      className="doc-print mx-auto max-w-[860px] bg-card px-6 py-8 text-foreground"
      data-doc={k}
      data-version={DOC_VERSION}
      data-title={doc.title}
    >
      {all && (
        <>
          <section className="doc-cover flex min-h-[250mm] flex-col justify-center" data-cover>
            <div className="mb-8 flex items-center gap-3">
              <NexusMark size={56} />
              <span className="text-[28px] font-semibold tracking-tight">Nexus</span>
            </div>
            <h1 className="text-[40px] font-bold leading-tight text-navy">{doc.title}</h1>
            <p className="mt-3 max-w-[560px] text-[16px] text-slate">{doc.intro}</p>
            <p className="mt-10 text-[14px] text-slate">
              Version {DOC_VERSION} · {when}
            </p>
          </section>
          <section className="doc-toc break-before-page" data-toc>
            <h2 className="mb-4 text-[24px] font-semibold text-navy">Contents</h2>
            <ol className="space-y-1.5 text-[15px]">
              {doc.chapters.map((c, i) => (
                <li key={c.id} className="flex gap-3 border-b border-dotted py-1.5">
                  <span className="w-7 text-slate tnum">{i + 1}</span>
                  <span className="flex-1 font-medium">{c.title}</span>
                  <span className="max-w-[300px] text-right text-[12.5px] text-slate">
                    {c.summary}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {list.map((c) => {
        const n = doc.chapters.indexOf(c) + 1;
        return (
          <section
            key={c.id}
            data-chapter-id={c.id}
            data-chapter-no={n}
            className={
              all || true ? "doc-chapter-wrap break-before-page first:break-before-auto" : ""
            }
          >
            <ChapterView chapter={c} number={n} kind={k} />
          </section>
        );
      })}
    </main>
  );
}
