/* eslint-disable @typescript-eslint/no-floating-promises, @typescript-eslint/no-unsafe-return */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import process from 'node:process';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

const script = `
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { default: parse } = await import('html-dom-parser');
let name = null;
try {
  name = parse('<p>Hello</p>')[0].name;
} catch {}
console.log(JSON.stringify({
  import: import.meta.resolve('html-dom-parser'),
  require: require.resolve('html-dom-parser'),
  name,
}));
`;

/**
 * Resolves and parses with the package in a Node.js process (no DOM) with the given conditions.
 *
 * @param {string[]} conditions - The export conditions.
 * @returns {{ import: string, require: string, name: string | null }} - The resolved entries and the parsed tag name.
 */
function resolveWith(conditions) {
  const output = execFileSync(
    process.execPath,
    [
      ...conditions.map((condition) => `--conditions=${condition}`),
      '--input-type=module',
      '--eval',
      script,
    ],
    { cwd: root, encoding: 'utf8' },
  );
  return JSON.parse(output);
}

describe('export conditions', () => {
  it('resolves the server parser for Cloudflare Workers (workerd)', () => {
    // the conditions workerd resolves with
    const result = resolveWith(['workerd', 'worker', 'module', 'browser']);

    assert.strictEqual(
      result.import,
      pathToFileURL(join(root, 'esm/index.mjs')).href,
    );
    assert.strictEqual(result.require, join(root, 'lib/index.js'));
    assert.strictEqual(result.name, 'p');
  });

  it('resolves the client parser for browser', () => {
    const result = resolveWith(['browser']);

    assert.strictEqual(
      result.import,
      pathToFileURL(join(root, 'esm/client/html-to-dom.mjs')).href,
    );
    assert.strictEqual(result.require, join(root, 'lib/client/html-to-dom.js'));
  });
});
