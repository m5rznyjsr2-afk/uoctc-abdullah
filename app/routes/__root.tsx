import { lazy, Suspense } from 'react';
import { Scripts, Outlet } from '@tanstack/react-router';
import { TwilightProvider } from '@salla.sa/twilight-theme-engine';
import {
  createTwilightRootRoute,
  getTwilightContext,
  ThemeHeadContent,
  ThemeStylesheet,
} from '@salla.sa/twilight-theme-engine/tanstack';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import themeTranslations from 'virtual:twilight/theme-translations';
import devSchema from 'virtual:twilight/schema';
import { ThemeLayout } from '../components/layout/ThemeLayout';
import { withStoreOrganizationName, type AdaptedHeadResult } from '../lib/seoHead';
import appCssUrl from '../styles/app.css?url';

// Dev-only: reads the theme's local twilight.json (settings + components),
// fills defaults, and lets you edit them live. Imported from the engine's `/dev`
// subpath under an import.meta.env.DEV gate so it is tree-shaken from prod builds.
const DevSettingsWidget = import.meta.env.DEV
  ? lazy(() =>
      import('@salla.sa/twilight-theme-engine/dev').then((m) => ({ default: m.DevSettingsWidget }))
    )
  : null;

type RootHeadFn = (ctx: never) => AdaptedHeadResult;

/**
 * Engine `rootHead` is not a public export; capture it from a throwaway root
 * (`createTwilightRootRoute` injects `head: rootHead` on `options.head`) and
 * wrap it so Organization JSON-LD uses `store.name`, not `store.meta.title`.
 */
const createRoot = createTwilightRootRoute();
const engineHead = (createRoot({}) as unknown as { options: { head?: RootHeadFn } }).options
  .head;

function storeNameForOrganization(): string | undefined {
  try {
    const name = getTwilightContext().settings?.store?.name;
    return typeof name === 'string' && name.trim() ? name.trim() : undefined;
  } catch {
    return undefined;
  }
}

export const Route = createRoot({
  shellComponent: RootComponent,
  ...(typeof engineHead === 'function'
    ? {
        head: (ctx: never) =>
          withStoreOrganizationName(engineHead(ctx), storeNameForOrganization()),
      }
    : {}),
});

function RootComponent() {
  const ctx = getTwilightContext();
  // Light only: the UOCTC header, footer and pages have no dark styles. The starter's dark mode
  // settings are gone from twilight.json, and a value a store saved before, or a shopper's choice
  // saved by another theme, is not read. The palette (StorePalette) applies under `light`.
  return (
    <html lang={ctx.locale} dir={ctx.dir} data-color-scheme="light" suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <meta name="color-scheme" content="light" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* The full sheet blocks on every route. The starter painted home and product pages from
            inline critical CSS first (critical.scss), which has none of the UOCTC header, footer
            and page styles: they would flash unstyled until the full sheet arrived. */}
        <ThemeStylesheet href={appCssUrl} />
        <ThemeHeadContent />
      </head>
      <body suppressHydrationWarning>
        <noscript>
          To get full functionality of this site you need to enable JavaScript.
          <a href="https://www.enable-javascript.com/" rel="noreferrer" target="_blank">
            To enable JavaScript on webpage
          </a>
          .
        </noscript>
        <TwilightProvider
          translations={themeTranslations}
          layout={ThemeLayout}
          toastMobilePosition="top-center"
        >
          <Outlet />
        </TwilightProvider>
        <TanStackRouterDevtools position="bottom-right" />
        {DevSettingsWidget && (
          <Suspense fallback={null}>
            <DevSettingsWidget schema={devSchema} />
          </Suspense>
        )}
        <Scripts />
      </body>
    </html>
  );
}
