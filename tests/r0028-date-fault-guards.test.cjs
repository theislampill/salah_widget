'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const entry = path.join(root, 'index.html');
const config = path.join(root, 'config.js');
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sourceSha256 = sha256(entry);
const configSha256 = sha256(config);
const visibilityRead = 'R0028 wrong visibility read';
const { NODE_TEST_CONTEXT, ...childEnv } = process.env;
const healthyResults = new Map();
const harnesses = [
  {
    name: 'private date sinks',
    file: 'r0001-date-sinks.cjs',
    suites: [['r0001-date-sinks.cjs', 'missing dates expose explicit successor unavailable output']],
  },
  {
    name: 'shared calendar fixture',
    file: 'r0009-calendar-harness.cjs',
    suites: [
      ['r0009-date-selection.cjs', 'wrong current context withholds the model and never relabels old AH as current'],
      ['r0019-date-disclosure.cjs', 'missing invalid and no-model values clear previously hidden full dates'],
    ],
  },
];

function runSuite(fixture, suite) {
  const result = spawnSync(process.execPath, [path.join(fixture, 'tests', suite), entry], {
    cwd: fixture,
    env: childEnv,
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, `${suite} completed without interruption`);
  assert.ok(result.stdout, `${suite} must produce its JSON result\n${result.stderr}`);
  const report = JSON.parse(result.stdout);
  assert.equal(report.sourceSha256, sourceSha256, 'Child used the actual entry');
  assert.equal(report.configSha256, configSha256, 'Child used the actual config');
  assert.ok(report.results.length > 0 && report.results.every(row => ['PASS', 'FAIL'].includes(row.status)));
  const failures = report.results.filter(row => row.status === 'FAIL');
  assert.equal(result.status, failures.length ? 1 : 0, `${suite} exit agrees with its reported assertions`);
  return { names: report.results.map(row => row.name), failures, stderr: result.stderr };
}

function copyFixture(t, harness, mutate) {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'r0028-date-fault-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const testDir = path.join(fixture, 'tests');
  fs.mkdirSync(testDir);
  fs.copyFileSync(config, path.join(fixture, 'config.js'));
  for (const file of new Set([
    'native-inline-runtime.cjs', 'native-script-contract.js', 'r0001-browser-fixture.cjs',
    harness.file, ...harness.suites.map(([suite]) => suite),
  ])) {
    fs.copyFileSync(path.join(__dirname, file), path.join(testDir, file));
  }
  const double = path.join(testDir, harness.file);
  const source = fs.readFileSync(double, 'utf8');
  const methods = source.match(/,getPropertyValue\(name\)\{[^{}\r\n]*\}/g);
  assert.equal(methods?.length, 1, `${harness.file} has one inline style read-back method`);
  fs.writeFileSync(double, source.replace(methods[0], mutate(methods[0])));
  return fixture;
}

function healthySuite(suite) {
  if (!healthyResults.has(suite)) {
    const result = runSuite(root, suite);
    assert.deepEqual(result.failures, [], `${suite} healthy fixture passes`);
    healthyResults.set(suite, result);
  }
  return healthyResults.get(suite);
}

for (const harness of harnesses) {
  test(`G-03 ${harness.name} rejects the removed style read-back at weather withdrawal`, t => {
    const mutant = copyFixture(t, harness, () => '');
    for (const [suite, expectedCase] of harness.suites) {
      const healthy = healthySuite(suite);
      const broken = runSuite(mutant, suite);
      assert.deepEqual(broken.names, healthy.names, 'Mutation preserves the case population');
      assert.deepEqual(broken.failures.map(row => row.name), [expectedCase],
        `${suite} must reject the mutation in exactly the reached no-model case`);
      assert.match(broken.failures[0].error,
        /"weather-withdrawal":\{[^}]*"message":"el\.style\.getPropertyValue is not a function"/);
      t.diagnostic(JSON.stringify({ suite, rejectedBy: expectedCase, stage: 'weather-withdrawal',
        error: 'el.style.getPropertyValue is not a function' }));
    }
  });

  test(`G-03 ${harness.name} records which assertions observe a wrong visibility read`, t => {
    for (const value of ['hidden', 'inherit']) {
      const marker = JSON.stringify(`${visibilityRead}: ${value}\n`);
      const mutant = copyFixture(t, harness, method => method.replace('{',
        `{if(name==='visibility'){process.stderr.write(${marker});return ${JSON.stringify(value)};}`));
      for (const [suite] of harness.suites) {
        const healthy = healthySuite(suite);
        const wrong = runSuite(mutant, suite);
        assert.deepEqual(wrong.names, healthy.names, 'Experiment preserves the case population');
        const reads = wrong.stderr.split(`${visibilityRead}: ${value}`).length - 1;
        assert.ok(reads > 0, `${suite} reached the wrong visibility read`);
        t.diagnostic(JSON.stringify({ suite, visibility: value, reads, changedAssertions: wrong.failures }));
      }
    }
  });
}
