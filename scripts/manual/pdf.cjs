/**
 * Saves the User Manual and the Tutorial as PDFs in public/manual/pdf/ : the whole document, and every chapter.
 *
 *   bun run dev           # http://127.0.0.1:8080
 *   bun run manual:pdf
 *
 * The PDFs are made from the printable pages /manual-print/<manual|tutorial>/<all|chapter id>.
 */
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.BASE || "http://127.0.0.1:8080";
const OUT = path.resolve(__dirname, "../../public/manual/pdf");
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".pdf")) fs.unlinkSync(path.join(OUT, f));
const two = (n) => String(n).padStart(2, "0");

async function render(page, url, file) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-doc]");
  // wait for every screenshot
  await page.evaluate(() => [...document.images].forEach((i) => (i.loading = "eager")));
  await page.evaluate(() =>
    Promise.all(
      [...document.images].map((i) =>
        i.complete
          ? 0
          : new Promise((r) => {
              i.onload = i.onerror = r;
            }),
      ),
    ),
  );
  const info = await page.evaluate(() => {
    const d = document.querySelector("[data-doc]");
    return { title: d.dataset.title, version: d.dataset.version };
  });
  await page.pdf({
    path: path.join(OUT, file),
    format: "A4",
    printBackground: true,
    margin: { top: "16mm", bottom: "18mm", left: "14mm", right: "14mm" },
    displayHeaderFooter: true,
    headerTemplate: `<div style="font-size:8px;width:100%;padding:0 14mm;color:#667085;display:flex;justify-content:space-between"><span>${info.title}</span><span>Nexus ${info.version}</span></div>`,
    footerTemplate: `<div style="font-size:8px;width:100%;padding:0 14mm;color:#667085;text-align:right">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
  });
  return fs.statSync(path.join(OUT, file)).size;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 1200 } });
  await ctx.addInitScript(() => localStorage.setItem("ops.backend", "local"));
  const page = await ctx.newPage();
  const jobs = [];
  for (const [kind, full] of [
    ["manual", "nexus-user-manual.pdf"],
    ["tutorial", "nexus-tutorial.pdf"],
  ]) {
    await page.goto(`${BASE}/manual-print/${kind}/all`, { waitUntil: "networkidle" });
    await page.waitForSelector("[data-chapter-id]");
    const chapters = await page.evaluate(() =>
      [...document.querySelectorAll("[data-chapter-id]")].map((e) => ({
        id: e.dataset.chapterId,
        no: Number(e.dataset.chapterNo),
      })),
    );
    jobs.push([`/manual-print/${kind}/all`, full]);
    for (const c of chapters)
      jobs.push([`/manual-print/${kind}/${c.id}`, `${kind}-${two(c.no)}-${c.id}.pdf`]);
  }
  let total = 0;
  const n = jobs.length;
  const worker = async () => {
    const p = await ctx.newPage();
    while (jobs.length) {
      const [url, file] = jobs.shift();
      const size = await render(p, url, file);
      total += size;
      console.log(`${file}  ${(size / 1e6).toFixed(2)} MB`);
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 4) }, worker));
  await browser.close();
  console.log(`\n${n} PDFs, ${(total / 1e6).toFixed(1)} MB`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
