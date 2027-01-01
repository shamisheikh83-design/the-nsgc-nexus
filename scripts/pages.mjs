// After `PAGES_BASE=/name/ vite build`: makes the built files work in that subfolder on GitHub Pages.
import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const base = process.env.PAGES_BASE ?? "";
const dir = process.argv[2] ?? "dist/client";
if (!/^\/[\w.-]+\/$/.test(base)) throw new Error("PAGES_BASE must look like /name/");
if (!existsSync(join(dir, "_shell.html"))) throw new Error(`No _shell.html in ${dir}`);

const own = /(["'])\/(?=["']|\?|[a-z])/g; // "/x", '/x' and "/" in these hand-written files are app addresses
for (const file of ["sw.js", "manifest.webmanifest", "offline.html"]) {
  const path = join(dir, file);
  writeFileSync(path, readFileSync(path, "utf8").replace(own, `$1${base}`));
}
// The same shell opens every page. Main pages get their own file; any other address (one task, say) gets 404.html.
renameSync(join(dir, "_shell.html"), join(dir, "index.html"));
const pages = readdirSync("src/routes")
  .map((f) => /^([a-z-]+)(\.index)?\.tsx$/.exec(f)?.[1])
  .filter((p) => p && p !== "index");
// The quota monitor shows how big the site is, and reads GitHub's public numbers of this repository.
const sizeOf = (d) =>
  readdirSync(d, { withFileTypes: true }).reduce(
    (n, f) => n + (f.isDirectory() ? sizeOf(join(d, f.name)) : statSync(join(d, f.name)).size),
    0,
  );
writeFileSync(
  join(dir, "site-info.json"),
  JSON.stringify({ bytes: sizeOf(dir), repo: process.env.GITHUB_REPOSITORY ?? "" }),
);
for (const page of new Set(["404", ...pages]))
  copyFileSync(join(dir, "index.html"), join(dir, `${page}.html`));
