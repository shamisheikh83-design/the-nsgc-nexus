// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { execSync } from "node:child_process";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

/** Build facts shown in Settings > Version & Build. Git may be missing on some build machines. */
const git = (cmd: string, fallback: string) => {
  try {
    return (
      execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim() || fallback
    );
  } catch {
    return fallback;
  }
};

/** Set only for GitHub Pages (.github/workflows/pages.yml): a files-only build that lives in a subfolder. */
const pagesBase = process.env["PAGES_BASE"];

export default defineConfig({
  ...(pagesBase ? { nitro: false as const } : {}),
  vite: {
    ...(pagesBase ? { base: pagesBase } : {}),
    define: {
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __BUILD_SHA__: JSON.stringify(git("rev-parse --short HEAD", "unknown")),
      __BUILD_NUMBER__: JSON.stringify(git("rev-list --count HEAD", "0")),
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    ...(pagesBase ? { spa: { enabled: true } } : {}),
  },
});
