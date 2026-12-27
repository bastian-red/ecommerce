import './globals.css';
import './admin.css';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

/**
 * Three faces, each with one job.
 *
 * Instrument Serif is the shop's voice: product titles, prices, the hero. It is
 * a high-contrast editorial serif, which is what a page whose subject is a
 * photograph wants — it reads as a magazine rather than as software.
 *
 * Archivo is a neo-grotesque and does all the work: labels, buttons, body,
 * every word in the admin console. It stays out of the way, which is the whole
 * requirement.
 *
 * IBM Plex Mono carries identifiers — SKUs, order ids, ledger entries. Those
 * are compared character by character rather than read as words, and a
 * proportional face makes that measurably harder.
 *
 * The faces are self-hosted latin-subset woff2 files, committed in
 * `app/fonts/<Face>/` beside their SIL Open Font License. `next/font/google`
 * downloads them during `next build` instead, and CI failed on that fetch
 * intermittently: a build that depends on a third party is not reproducible.
 * `lib/identity.test.ts` and `web/scripts/identity-distinct.mjs` read the face
 * names from the single-quoted `./fonts/<Face>/` paths below, so keep that shape.
 */
const display = localFont({
  src: [
    {
      path: './fonts/Instrument_Serif/instrument-serif-latin-400-normal.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  display: 'swap',
  variable: '--font-display',
  // A serif, so its metric-matched fallback is one too.
  adjustFontFallback: 'Times New Roman',
});
const ui = localFont({
  src: [
    { path: './fonts/Archivo/archivo-latin-wght-normal.woff2', weight: '100 900', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-ui',
});
const mono = localFont({
  src: [
    {
      path: './fonts/IBM_Plex_Mono/ibm-plex-mono-latin-400-normal.woff2',
      weight: '400',
      style: 'normal',
    },
    {
      path: './fonts/IBM_Plex_Mono/ibm-plex-mono-latin-500-normal.woff2',
      weight: '500',
      style: 'normal',
    },
  ],
  display: 'swap',
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: { default: 'Shop', template: '%s · Shop' },
  description: 'Small-batch ceramics: mugs, bowls, plates and vases.',
};

/**
 * Matches the browser chrome to the page. Both values are the storefront's
 * `--bg`, because that is what the document element paints; the admin scope
 * repaints its own subtree.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fffdfa' },
    { media: '(prefers-color-scheme: dark)', color: '#14120e' },
  ],
};

/**
 * The root layout owns only what is genuinely global: the document, the fonts
 * and the stylesheets.
 *
 * The chrome lives one level down. `<Nav>` used to be rendered here, which put
 * a warm editorial bar across the top of the cool, dense admin console — the
 * two surfaces disagreeing in the first 60 pixels of every page. Each route
 * group now renders its own nav inside its own `data-surface` wrapper, so the
 * bar takes the palette of the surface beneath it.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
