import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chapterPdf, DOCS, type DocKind } from "./index";
import { FIGURES } from "./figures.generated";
import type { Block, TreeNode } from "./types";

const kinds: DocKind[] = ["manual", "tutorial"];
const figIds = (blocks: Block[]) =>
  blocks.flatMap((b) =>
    b.k === "fig" ? [b.id] : b.k === "steps" ? b.items.flatMap((i) => (i.fig ? [i.fig] : [])) : [],
  );
const leaves = (n: TreeNode): TreeNode[] =>
  n.do ? [n] : [...(n.yes ? leaves(n.yes) : []), ...(n.no ? leaves(n.no) : [])];
const validTree = (n: TreeNode): boolean =>
  n.do ? true : !!n.ask && !!n.yes && !!n.no && validTree(n.yes) && validTree(n.no);

describe.each(kinds)("%s content", (kind) => {
  const doc = DOCS[kind];
  it("has chapters with unique ids, titles and summaries", () => {
    expect(doc.chapters.length).toBeGreaterThanOrEqual(kind === "manual" ? 28 : 19);
    expect(new Set(doc.chapters.map((c) => c.id)).size).toBe(doc.chapters.length);
    for (const c of doc.chapters) {
      expect(c.title.length, c.id).toBeGreaterThan(3);
      expect(c.summary.length, c.id).toBeGreaterThan(10);
      expect(c.blocks.length, c.id).toBeGreaterThan(1);
    }
  });
  it("only uses screenshots that exist, with numbered legends and a file on disk", () => {
    for (const c of doc.chapters)
      for (const id of figIds(c.blocks)) {
        const f = FIGURES[id];
        expect(f, `${c.id}: figure ${id}`).toBeTruthy();
        expect(existsSync(`public/manual/img/${f!.file}`), `${id} image file`).toBe(true);
        expect(f!.callouts.length, `${id} callouts`).toBeGreaterThan(0);
        f!.callouts.forEach((x) => expect(x.n).toBeGreaterThan(0));
      }
  });
  it("has well-formed troubleshooting trees (every question has Yes and No, every leaf an action)", () => {
    for (const c of doc.chapters)
      for (const b of c.blocks)
        if (b.k === "tree") {
          expect(validTree(b.root), c.id).toBe(true);
          expect(leaves(b.root).length).toBeGreaterThanOrEqual(3);
        }
  });
  it("ships a PDF for the whole document and for every chapter", () => {
    const read = (f: string) => {
      const p = `public/manual/pdf/${f}`;
      expect(existsSync(p), f).toBe(true);
      expect(readFileSync(p).subarray(0, 4).toString(), f).toBe("%PDF");
      expect(statSync(p).size, f).toBeGreaterThan(20_000);
    };
    read(doc.fullPdf);
    doc.chapters.forEach((_, i) => read(chapterPdf(kind, i)));
  });
});

describe("what the manual covers", () => {
  const text = JSON.stringify(DOCS.manual.chapters).toLowerCase();
  it.each([
    "dashboard",
    "all tasks",
    "my projects / tasks",
    "activity history",
    "calendar",
    "reports",
    "appearance",
    "setup",
    "companies",
    "projects",
    "team members",
    "categories",
    "priorities",
    "statuses",
    "task id",
    "dashboard rules",
    "access control",
    "data import",
    "audit log",
    "version & build",
    "new task",
    "subtask",
    "responsible to",
    "default company",
    "icon packs",
    "keyboard shortcuts",
    "glossary",
    "repeating task",
    "create login",
    "reset password",
    "credentials",
    "app lock",
    "attendance",
    "evaluation",
    "generate reports",
    "management reviews",
    "my checklists",
    "planner & checks",
    "company and project cards",
    "work tree",
    "transcribe",
    "requests per minute (rpm)",
    "fed thru voice",
    "converted to task",
    "device alerts",
    "quarantine",
    "voice & ai",
    "20 mb",
    "white burgundy",
  ])("mentions %s", (term) => expect(text).toContain(term));
  it("has diagrams for the app map, data model, task lifecycle, subtask closing rule and permissions", () => {
    const ids = new Set(
      DOCS.manual.chapters.flatMap((c) =>
        c.blocks.flatMap((b) => (b.k === "diagram" ? [b.id] : [])),
      ),
    );
    for (const id of [
      "appMap",
      "dataModel",
      "taskLifecycle",
      "closingRule",
      "tierMap",
      "permissions",
    ])
      expect(ids.has(id as never), id).toBe(true);
  });
  it.each(["work tree", "companies", "app menu", "edit reports layout", "move the tool bar"])(
    "the tutorial teaches %s",
    (term) => expect(JSON.stringify(DOCS.tutorial.chapters).toLowerCase()).toContain(term),
  );
  it("tutorial has flowcharts, step screenshots and troubleshooting charts", () => {
    const blocks = DOCS.tutorial.chapters.flatMap((c) => c.blocks);
    expect(blocks.filter((b) => b.k === "flow").length).toBeGreaterThanOrEqual(8);
    expect(blocks.filter((b) => b.k === "steps").length).toBeGreaterThanOrEqual(10);
    expect(blocks.filter((b) => b.k === "tree").length).toBeGreaterThanOrEqual(6);
  });
});
