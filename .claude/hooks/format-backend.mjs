// PostToolUse hook: after Claude edits a TypeScript file in Backend/, format it with
// prettier and lint it with oxlint. Lint errors are sent back to Claude (exit code 2).
// Files outside Backend/ are left alone: the frontend has no formatter or linter installed.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const file = input?.tool_input?.file_path;
if (!file) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const backend = path.join(root, 'Backend');
const abs = path.resolve(root, file);
const rel = path.relative(backend, abs);

const inBackend = !rel.startsWith('..') && !path.isAbsolute(rel);
const inScope = /^(src|test)[\\/]/.test(rel) && rel.endsWith('.ts');
if (!inBackend || !inScope || !existsSync(abs)) process.exit(0);

const win = process.platform === 'win32';
const bin = (name) => path.join(backend, 'node_modules', '.bin', win ? `${name}.cmd` : name);
const run = (name, args) =>
  existsSync(bin(name))
    ? spawnSync(`"${bin(name)}"`, args.map((a) => `"${a}"`), {
        cwd: backend,
        shell: true,
        encoding: 'utf8',
      })
    : null; // dependencies not installed: skip silently

run('prettier', ['--write', '--log-level', 'warn', abs]);

const lint = run('oxlint', [abs]);
if (lint && lint.status !== 0) {
  process.stderr.write(`oxlint reported problems in ${rel}:\n${lint.stdout}${lint.stderr}`);
  process.exit(2);
}
process.exit(0);
