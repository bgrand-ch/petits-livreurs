import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
  });
}

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);

describe('architecture (separation of concerns)', () => {
  it.each(['src/game', 'src/input'])('%s never depends on three.js, the DOM layers or the app', (dir) => {
    for (const file of sourceFiles(dir)) {
      for (const spec of importsOf(file)) {
        expect(spec, file).not.toMatch(/^three/);
        expect(spec, file).not.toMatch(/\/(rendering|ui|audio|app)\//);
      }
    }
  });

  it('rendering never imports the UI, audio or app layers', () => {
    for (const file of sourceFiles('src/rendering')) {
      for (const spec of importsOf(file)) expect(spec, file).not.toMatch(/\/(ui|audio|app)\//);
    }
  });
});
