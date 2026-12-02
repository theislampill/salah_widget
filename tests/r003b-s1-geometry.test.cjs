'use strict';
// Offline layout algebra and generated ownership. These tests never assert browser PASS.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
const BASE = '7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
const source = fs.readFileSync(path.join(ROOT, 'tools/build_native.py'), 'utf8');
function emittedCss(text) {
  // Execute only the literal stylesheet assignments, selected by Python's AST.
  // Importing the builder would mutate generated files and obscure this oracle.
  const py = 'import ast,sys\nt=ast.parse(sys.stdin.read()); out=""\nfor n in ast.walk(t):\n if isinstance(n,ast.Assign) and any(isinstance(x,ast.Name) and x.id=="css" for x in n.targets): out=ast.literal_eval(n.value)\n if isinstance(n,ast.AugAssign) and isinstance(n.target,ast.Name) and n.target.id=="css": out+=ast.literal_eval(n.value)\nsys.stdout.buffer.write(out.encode("utf-8"))';
  return cp.execFileSync(process.env.PYTHON || 'python3', ['-c', py], {input:text, encoding:'utf8'});
}
function rules(css, selector) {
  const start = css.indexOf(selector + '{');
  assert.ok(start >= 0, 'required canvas rule absent');
  return Object.fromEntries(css.slice(start + selector.length + 1, css.indexOf('}', start)).split(';').filter(Boolean).map(x => x.split(':')));
}
function rect(rule) {
  const percent = (value, extent) => value === '100%' ? extent : value === 'calc(100% + 2px)' ? extent + 2 : NaN;
  // Independent containing block oracle: 325x530 border-box minus two 1px borders.
  const inset = parseFloat(rule.inset);
  return [1 + inset, 1 + inset, percent(rule.width, 323), percent(rule.height, 528)];
}
const css = emittedCss(source);
for (const selector of ['.real-sky-preview', '.real-sky-canvas']) {
  test(selector + ' fills the 325x530 border-box without changing the backing raster', () => {
    const r = rect(rules(css, selector));
    assert.deepEqual(r, [0, 0, 325, 530]);
    assert.deepEqual([325 / r[2], 530 / r[3]], [1, 1]);
  });
  test(selector + ' single-rule inset restoration is rejected by the geometry oracle', () => {
    const wrong = {...rules(css, selector), inset:'0'};
    assert.notDeepEqual(rect(wrong), [0, 0, 325, 530]);
  });
}
test('generator source changes only the two existing canvas layouts and their explanation', () => {
  const base = cp.execFileSync('git', ['show', BASE + ':tools/build_native.py'], {cwd:ROOT, encoding:'utf8'});
  const expected = base.replaceAll('position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;border-radius:inherit;visibility:hidden', 'position:absolute;inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px);z-index:0;pointer-events:none;border-radius:inherit;visibility:hidden');
  const withoutComment = source.replace(/# R003B S1: existing preview\/refined[\s\S]*?# Browser qualification and owner acceptance remain separate\.\n/, '');
  assert.equal(withoutComment, expected);
  assert.equal((css.match(/width:calc\(100% \+ 2px\)/g) || []).length, 2);
});
test('generated stylesheet and offline inlining exactly match the authored physical-mode CSS', () => {
  const generated = fs.readFileSync(path.join(ROOT, 'real-sky/native-sky.css'), 'utf8');
  const offline = fs.readFileSync(path.join(ROOT, 'offline.html'), 'utf8');
  assert.equal(generated, css, 'run the native builder; generated parity is not optional');
  assert.equal(offline.split('<style>' + generated + '</style>').length - 1, 1);
  const changed = generated.replace('inset:-1px', 'inset:0');
  assert.notEqual(changed, css, 'hand-edited generated stylesheet must fail parity');
  assert.equal(offline.includes('<style>' + changed + '</style>'), false);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'GENERATED.json')));
  const entries = Array.isArray(manifest.files) ? manifest.files : Object.entries(manifest.files || {}).map(([p, v]) => ({path:p, ...v}));
  const entry = entries.find(x => x.path === 'real-sky/native-sky.css');
  assert.ok(entry, 'stylesheet must be inventoried');
  assert.equal(entry.sha256, crypto.createHash('sha256').update(generated).digest('hex'));
});
