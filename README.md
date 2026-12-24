# Nexus

make an app for task tracker for my daily tasks between my team and management

This project was built with [Lovable](https://lovable.dev).

## About Nexus

A focused task system for executive operations: one master task table, a dashboard, category pages, My Projects / Tasks,
activity history, calendar, reports (Excel and PDF export), settings and an Excel import wizard.

- **Data layer:** uses Supabase automatically once the schema in [`docs/database`](docs/database/README.md) is applied;
  until then it runs on browser-only storage. Read that file before relying on it for shared use.
- **Sign-in:** email and password with Supabase (roles: admin, manager, user); a profile picker in local mode.
- **Installable app (PWA):** Nexus has a web app manifest, icons (including a maskable one), a service worker and an
  offline page. On the published site, use the browser's Install option, or "Install Nexus" in the sidebar / More menu
  (on iPhone: Share, then Add to Home Screen). The service worker only registers in production and not inside the
  Lovable editor preview. Data always needs a connection; only the app shell and the offline page are cached.
- **Tests:** `npm test` covers flags, task codes, status logic, history, roles, search and the import.

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/27cd08c1-6378-4b2b-b008-030c06798948).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## User Manual and Tutorial

Settings has **User Manual** (18 chapters) and **Tutorial** (12 chapters), each downloadable as PDF (whole document or one chapter). The text is in `src/manual/manual-chapters.ts` and `src/manual/tutorial-chapters.ts`; screenshots (with numbered markers) are in `public/manual/img` and PDFs in `public/manual/pdf`. After changing the app or the text, regenerate them with the dev server running:

```bash
bun run dev            # terminal 1
bun run manual         # terminal 2: screenshots (bun run manual:shots), then PDFs (bun run manual:pdf)
```
