// Draws public/icon.svg at the sizes phones and browsers ask for.
// Run with: npx tsx scripts/icons.ts
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const SIZES = { 'icon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 };

const svg = await readFile('public/icon.svg', 'utf8');
const browser = await chromium.launch();
for (const [name, size] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>${svg}`);
  await page.screenshot({ path: `public/${name}` });
}
await browser.close();
