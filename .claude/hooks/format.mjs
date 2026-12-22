// PostToolUse hook: format and lint the file an agent just edited, so it never
// spends a turn on `format:check` or lint failures. Silent on success.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
if (!file || !existsSync(file)) process.exit(0);

const bin = (name) =>
  fileURLToPath(new URL(`../../node_modules/${name}/bin/${name}`, import.meta.url));
// No install in this worktree yet: nothing to run.
if (!existsSync(bin('oxfmt'))) process.exit(0);

function run(name, args) {
  const result = spawnSync(process.execPath, [bin(name), ...args, file], { encoding: 'utf8' });
  if (result.status === 0) return;
  process.stderr.write(result.error?.message ?? (result.stdout || result.stderr));
  process.exit(2);
}

run('oxfmt', ['--no-error-on-unmatched-pattern']);
if (/\.[cm]?[jt]sx?$/.test(file)) run('oxlint', ['--quiet', '--no-error-on-unmatched-pattern']);
