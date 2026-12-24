import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { at } from "../lib/base";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ActionsProvider } from "@/components/app/actions";
import { AppShell } from "@/components/app/Shell";
import { Toaster } from "@/components/ui/sonner";
import { APPEARANCE_BOOT_SCRIPT, initAppearance } from "@/lib/appearance";
import { registerServiceWorker } from "@/lib/pwa";
import { SessionProvider } from "@/lib/session";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href={at("/")}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "The NSGC Nexus — Projects, tasks and team" },
      {
        name: "description",
        content:
          "The NSGC Nexus: one place for tasks, follow-ups and pending matters across your team and management.",
      },
      { name: "application-name", content: "The NSGC Nexus" },
      { name: "theme-color", content: "#5b1530" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "The NSGC Nexus" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "format-detection", content: "telephone=no" },
      { property: "og:title", content: "The NSGC Nexus — Projects, tasks and team" },
      {
        property: "og:description",
        content:
          "The NSGC Nexus: one place for tasks, follow-ups and pending matters across your team and management.",
      },
      { property: "og:type", content: "website" },
    ],
    // sets the saved theme before the first paint, so there is no light flash on dark themes
    scripts: [{ children: APPEARANCE_BOOT_SCRIPT }],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: at("/icon.svg"), type: "image/svg+xml" },
      { rel: "icon", href: at("/icons/favicon-32.png"), type: "image/png", sizes: "32x32" },
      { rel: "icon", href: at("/favicon.ico"), sizes: "any" },
      { rel: "apple-touch-icon", href: at("/icons/apple-touch-icon.png"), sizes: "180x180" },
      { rel: "manifest", href: at("/manifest.webmanifest") },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const printing = useRouterState({
    select: (r) => r.location.pathname.startsWith("/manual-print"),
  });
  useEffect(() => {
    registerServiceWorker();
    return initAppearance();
  }, []);

  // the printable manual is plain documentation: no sign-in and no app shell
  if (printing) return <Outlet />;
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ActionsProvider>
          <AppShell>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <Outlet />
          </AppShell>
          <Toaster position="bottom-right" />
        </ActionsProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
