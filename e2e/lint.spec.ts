import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

// A lint rule that silently stops matching looks exactly like clean code, so
// each seed marks the lines its rule must flag with `// bad`.
const SEEDS = {
  'no-viewport-layout': `import { useIsMobile } from '@/utils/responsiveUtils';
export function Early() { const isMobile = useIsMobile(); if (isMobile) return <i />; return <b />; } // bad
export function Ternary() { const small = useIsMobile(); return <p>{small ? <i /> : <b />}</p>; } // bad
export function And() { const isMobile = useIsMobile(); return <p>{!isMobile && <b />}</p>; } // bad
export function InputOnly() { const isMobile = useIsMobile(); return <input disabled={isMobile} />; }`,

  'use-ui-button': `import Button from '@/components/ui/Button';
export const Raw = () => <button type="button">x</button>; // bad
export const Shared = () => <Button>x</Button>;`,

  'no-keydown-listener': `import { useEventListener } from '@/hooks';
window.addEventListener('keydown', () => {}); // bad
export function Hook() { useEventListener(window, 'keydown', () => {}); return null; } // bad
window.addEventListener('resize', () => {});`,

  'no-restricted-imports': `import { motion } from 'framer-motion'; // bad
import { PrismaClient } from '@prisma/client'; // bad
export const used = [motion, PrismaClient];`,

  // Only fires because .oxlintrc.json maps motion.div to a div.
  'click-events-have-key-events': `import { motion } from 'framer-motion';
export const Tile = () => <motion.div onClick={() => {}}>x</motion.div>; // bad`,
};

for (const [rule, seed] of Object.entries(SEEDS)) {
  test(`${rule} still fires`, ({ isMobile }) => {
    test.skip(isMobile, 'needs no browser; once is enough');

    const dir = mkdtempSync(path.join(process.cwd(), 'src', '.lint-seed-'));
    try {
      writeFileSync(path.join(dir, 'seed.tsx'), seed);
      const oxlint = path.join(process.cwd(), 'node_modules/oxlint/bin/oxlint');
      const { stdout } = spawnSync(process.execPath, [oxlint, '-f', 'unix', dir], {
        encoding: 'utf8',
      });
      const flagged = [...stdout.matchAll(new RegExp(`seed\\.tsx:(\\d+):.*${rule}`, 'g'))];
      const expected = seed
        .split('\n')
        .flatMap((line, i) => (line.endsWith('// bad') ? [i + 1] : []));
      expect(flagged.map((match) => Number(match[1]))).toEqual(expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('stylelint still flags styles that skip the tokens', ({ isMobile }) => {
  test.skip(isMobile, 'needs no browser; once is enough');

  const seed = `.seed {
  color: #fff; /* bad */
  border-radius: 6px; /* bad */
  font-size: 13px; /* bad */
  font-weight: 600; /* bad */
  z-index: 9999; /* bad */
  font-size: var(--font-size-sm);
  z-index: 1;
}`;
  const dir = mkdtempSync(path.join(process.cwd(), 'src', '.lint-seed-'));
  try {
    const file = path.join(dir, 'seed.module.css');
    writeFileSync(file, seed);
    const stylelint = path.join(process.cwd(), 'node_modules/stylelint/bin/stylelint.mjs');
    const { stdout, stderr } = spawnSync(process.execPath, [stylelint, '-f', 'unix', file], {
      encoding: 'utf8',
    });
    const lines = [...`${stdout}${stderr}`.matchAll(/seed\.module\.css:(\d+):.*token/g)].map(
      (match) => Number(match[1]),
    );
    expect([...new Set(lines)]).toEqual(
      seed.split('\n').flatMap((line, i) => (line.endsWith('/* bad */') ? [i + 1] : [])),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
