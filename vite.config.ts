import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { bugReportPlugin } from './scripts/bugReportPlugin.ts';

/** Makes the build installable and playable offline (docs/LAYOUT.md). Off in the dev server. */
const pwa = VitePWA({
  registerType: 'prompt', // src/ui/UpdatePrompt.tsx asks before switching versions
  workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] }, // the fonts, too
  includeAssets: ['icon.svg', 'apple-touch-icon.png'],
  manifest: {
    name: 'Royal Study',
    short_name: 'Royal Study',
    description: 'A 3x3 chess puzzle: match the card in as few moves as you bid.',
    // Relative, so the app can live in a subfolder such as GitHub Pages gives it.
    start_url: '.',
    scope: '.',
    display: 'standalone',
    background_color: '#ffd35c',
    theme_color: '#ffd35c',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
});

export default defineConfig({
  // Relative asset URLs, so dist/ works from any static host or subfolder.
  base: './',
  plugins: [react(), bugReportPlugin(), pwa],
  test: {
    maxWorkers: 6, // more slow each other down until tests with time limits fail
    projects: [
      {
        extends: true,
        test: {
          name: 'engine',
          environment: 'node',
          include: ['{src,tests}/engine/**/*.test.ts'],
          testTimeout: 20_000, // some solve hundreds of cards, slowly on a busy machine
        },
      },
      {
        extends: true,
        resolve: {
          alias: {
            'virtual:pwa-register/react': fileURLToPath(
              new URL('tests/ui/pwaRegisterStub.ts', import.meta.url),
            ),
          },
        },
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['{src,tests}/ui/**/*.test.{ts,tsx}'],
          testTimeout: 20_000, // the first test in a file is slow on a busy machine
        },
      },
    ],
  },
});
