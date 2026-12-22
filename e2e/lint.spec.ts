import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

// A lint rule that silently stops matching looks exactly like clean code, so
// this checks that no-viewport-layout still fires.
test('no-viewport-layout flags layout chosen from viewport state', ({ isMobile }) => {
  test.skip(isMobile, 'needs no browser; once is enough');

  const dir = mkdtempSync(path.join(process.cwd(), 'src', '.lint-seed-'));
  try {
    writeFileSync(
      path.join(dir, 'seed.tsx'),
      `import { useIsMobile } from '@/utils/responsiveUtils';
export function Early() { const isMobile = useIsMobile(); if (isMobile) return <i />; return <b />; }
export function Ternary() { const small = useIsMobile(); return <p>{small ? <i /> : <b />}</p>; }
export function And() { const isMobile = useIsMobile(); return <p>{!isMobile && <b />}</p>; }
export function InputOnly() { const isMobile = useIsMobile(); return <button disabled={isMobile}>x</button>; }
`,
    );
    const oxlint = path.join(process.cwd(), 'node_modules/oxlint/bin/oxlint');
    const { stdout } = spawnSync(process.execPath, [oxlint, '-f', 'unix', dir], {
      encoding: 'utf8',
    });
    const lines = [...stdout.matchAll(/seed\.tsx:(\d+):.*no-viewport-layout/g)].map((m) => m[1]);
    // The first three components, and not the one that only gates input.
    expect(lines).toEqual(['2', '3', '4']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
