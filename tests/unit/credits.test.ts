import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const text = (path: string): string => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');

it('ships the current three.js licence (the MIT licence asks for it)', () => {
  expect(text('assets/licenses/three.txt')).toBe(text('node_modules/three/LICENSE'));
  const years = /© ([\d-]+) three\.js authors/;
  expect(text('src/ui/screens.ts').match(years)?.[1]).toBe(text('node_modules/three/LICENSE').match(years)?.[1]);
});
