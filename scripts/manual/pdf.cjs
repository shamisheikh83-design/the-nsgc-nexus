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
  const page = await (
    await browser.newContext({ viewport: { width: 1000, height: 1200 } })
  ).newPage();
  let total = 0,
    n = 0;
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
    const size = await render(page, `/manual-print/${kind}/all`, full);
    console.log(`${full}  ${(size / 1e6).toFixed(1)} MB`);
    total += size;
    n++;
    for (const c of chapters) {
      const file = `${kind}-${two(c.no)}-${c.id}.pdf`;
      const s = await render(page, `/manual-print/${kind}/${c.id}`, file);
      total += s;
      n++;
      console.log(`  ${file}  ${(s / 1e6).toFixed(2)} MB`);
    }
  }
  await browser.close();
  console.log(`\n${n} PDFs, ${(total / 1e6).toFixed(1)} MB`);
})();
