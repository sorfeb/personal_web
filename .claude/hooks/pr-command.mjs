// PreToolUse hook: a PR body is written from this repo's `/pr` command, which asks for before and
// after evidence. Opening a PR or rewriting its body without `/pr` in this session's transcript is
// denied. Anything else, or a transcript that cannot be read, passes: a writing guide never blocks
// other work.
import { readFileSync } from 'node:fs';

// Loaded by the Skill tool or typed by the user. No plugin prefix: `some-plugin:pr` is another guide.
const LOADED = /"skill"\s*:\s*"pr"|<command-name>\/?pr</;

function writesBody({ tool_name: tool = '', tool_input: input = {} }) {
  if (tool.endsWith('__pull_request_create')) return true;
  if (tool.endsWith('__pull_request_update')) return input.body !== undefined;
  const command = String(input.command ?? '');
  if (/\bgh\s+pr\s+create\b/.test(command)) return true;
  return /\bgh\s+pr\s+edit\b/.test(command) && /\s(--body|--body-file|-b|-F)\b/.test(command);
}

function isLoaded(path) {
  try {
    return LOADED.test(readFileSync(path, 'utf8'));
  } catch {
    return true;
  }
}

const payload = JSON.parse(readFileSync(0, 'utf8'));
if (writesBody(payload) && !isLoaded(payload.transcript_path)) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          'Load this repo\'s `pr` skill (Skill tool, skill: "pr"), write the body from it with before and after evidence, then run this again.',
      },
    }),
  );
}
