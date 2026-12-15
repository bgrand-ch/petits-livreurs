// Dev tool: renders assets/icons/*.png from the pack models (see tools/iconStudio.ts).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: 'warn' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto('http://localhost:5198/tools/icons.html');
  const icons = await page.waitForFunction(() => window.__icons, null, { timeout: 120_000 }).then((handle) => handle.jsonValue());
  for (const { path, dataUrl } of icons) {
    const file = join('assets', 'icons', `${path}.png`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  }
  console.log(`${icons.length} icons written to assets/icons/`);
} finally {
  await browser.close();
  await server.close();
}
