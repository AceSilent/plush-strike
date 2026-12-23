/** Rebuild a minimal checkout offline without the legacy desktop tooling or caches. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const engine = resolve(process.env.ECHO_ENGINE_ROOT ?? 'D:/AI/echo-engine');
const exe = resolve(process.env.ECHO_ENGINE_BIN ?? join(engine, 'core/target/release/engine-core.exe'));
const stage = mkdtempSync(join(tmpdir(), 'Echo clean project-'));
const clean = join(stage, 'Game');
const sdk = join(stage, 'Engine');
const links = [];
const env = { ...process.env, ECHO_ENGINE_ROOT: sdk, ECHO_ENGINE_BIN: exe };
function invoke(args, cwd = clean, options = {}) {
  const r = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit', ...options });
  if (r.error) throw r.error;
  assert.equal(r.status, 0);
}
try {
  const list = readdirSync(join(project, 'tools')).filter(name => /^(native-|garden|terrace)/.test(name));
  for (const name of ['package.json', 'echo', 'src', 'tools/echo.mjs', ...list.map(file => 'tools/' + file)]) {
    cpSync(join(project, name), join(clean, name), { recursive: true });
  }
  for (const name of ['src/engine', 'src/game-asset-root.ts', 'package.json', 'tsconfig.json',
    'games/plush-biohazard', 'tools/bundle-game.ts', 'tools/terrain-module.ts', 'tools/games.ts',
    'tools/errors.ts', 'tools/build-identity.ts']) {
    cpSync(join(engine, name), join(sdk, name), { recursive: true,
      filter: source => !source.endsWith('inputs') && !source.endsWith('assets') });
  }
  for (const [from, to] of [[engine, sdk], [project, clean]]) {
    const link = join(to, 'node_modules');
    symlinkSync(join(from, 'node_modules'), link, 'junction');
    links.push(link);
  }
  assert.ok(!existsSync(join(clean, '.echo')) && !existsSync(join(sdk, 'tools/ue-runtime')));
  invoke(['tools/echo.mjs', 'ue-check', '--config-only']);
  invoke(['node_modules/typescript/bin/tsc', '-p', join(clean, '.echo/tsconfig.json')], sdk);
  rmSync(join(clean, '.echo'), { recursive: true });
  const missing = spawnSync(process.execPath, ['tools/echo.mjs', 'dev'], {
    cwd: clean, encoding: 'utf8', env: { ...env, ECHO_ENGINE_BIN: join(stage, 'missing.exe') } });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing engine-core/);
  rmSync(join(clean, '.echo'), { recursive: true });
  invoke(['tools/echo.mjs', 'package']);
  const evidence = join(clean, '.echo/native/evidence/package.json');
  const report = JSON.parse(readFileSync(evidence, 'utf8'));
  assert.ok(report.isolated && report.framesShown > 0 && report.results.match?.round === 9);
  const dest = join(project, '.echo/native/evidence');
  mkdirSync(dest, { recursive: true });
  cpSync(evidence, join(dest, 'clean-package.json'));
  console.log('Clean build, missing binary handling and compatibility config check passed.');
} finally {
  for (const link of links) unlinkSync(link);
  rmSync(stage, { recursive: true, force: true, maxRetries: 5 });
}
