"""Real-child controls for explicit, source-bound negative fixture ownership.

The pre-API behavioral red is the retained evaluation-scope-control: its real
owner passes after proving its named mutant failure, but the frozen evaluator
incorrectly fails that owner. A missing helper/import is not that red witness.
These controls retain the child's raw failure and exercise the ownership API.
"""
import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
RUNNER_PATH = Path(os.environ.get('R0028_RUNNER_UNDER_TEST',
                               ROOT / 'tools/cp9/run_native_regressions.py')).resolve()
spec = importlib.util.spec_from_file_location('fixture_evaluation_runner', RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
exec(compile(RUNNER_PATH.read_bytes(), str(RUNNER_PATH), 'exec'), runner.__dict__)
HELPER = RUNNER_PATH.with_name('fixture_evaluation.cjs')

SPECIMEN = """
const test = require('node:test');
test('intended discriminator', async () => {
  if (process.env.SEED !== 'healthy') void Promise.reject(new Error('intended fault'));
  await new Promise(resolve => setImmediate(resolve));
});
"""


def owner_source(body, *, test_runner=False):
    return """
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const evaluation = require(HELPER);
const argv = FLAGS.concat(path.join(__dirname, 'specimen.cjs'));
const expected = [{event:'rejection', origin:'unhandledRejection', type:'object',
                   name:'Error', message:'intended fault', count:1}];
function begin(seed='intentional', title='fixture owner') {
  return evaluation.begin({owner:__filename, case:title, seed, argv,
                           environment:{SEED:seed}, expected});
}
function run(seed, handle, options={}) {
  return spawnSync(process.execPath, argv, {...options, encoding:'utf8',
    env:{...process.env, SEED:seed, ...(handle ? handle.environment : {})}});
}
function runAsync(seed, handle) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, argv, {
      env:{...process.env, SEED:seed, ...handle.environment}});
    let stdout='', stderr='';
    child.stdout.on('data', data => stdout += data);
    child.stderr.on('data', data => stderr += data);
    child.on('error', reject);
    child.on('close', status => resolve({status, stdout, stderr}));
  });
}
function killed(result) {
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /not ok \\d+ - intended discriminator/);
  assert.match(result.stdout, /failureType: 'unhandledRejection'/);
  assert.doesNotMatch(result.stdout + result.stderr, /SyntaxError|ReferenceError/);
}
""".replace('HELPER', json.dumps(str(HELPER))).replace(
        'FLAGS', json.dumps(['--test', '--test-reporter=tap'] if test_runner
                            else ['--test-reporter=tap'])) + body


class FixtureEvaluationTests(unittest.TestCase):
    def command(self, body, *, specimen=SPECIMEN, test_runner=False,
                protocol='auto', expected_cases=None, damage_records=None, before_credit=None):
        retained = os.environ.get('R0028_FIXTURE_EVIDENCE_OUTPUT')
        if retained:
            parent = Path(retained).resolve()
            parent.mkdir(parents=True, exist_ok=True)
            root = Path(tempfile.mkdtemp(prefix=self.id().split('.')[-1] + '-', dir=parent))
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-fixture-evaluation-')
            self.addCleanup(temporary.cleanup)
            root = Path(temporary.name)
        (root / 'tests').mkdir()
        (root / 'owner.cjs').write_text(owner_source(body, test_runner=test_runner), encoding='utf-8')
        (root / 'specimen.cjs').write_text(specimen, encoding='utf-8')
        (root / 'other-owner.cjs').write_text('// A different, unregistered owner.\n', encoding='utf-8')
        manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [],
                    'modules': [], 'exclusions': [], 'commands': [{
                        'name': 'fixture-control', 'argv': ['node', '--test-reporter=tap', 'owner.cjs'],
                        'protocol': protocol, 'inputs': ['owner.cjs', 'specimen.cjs'], 'covers': []}]}
        if expected_cases is not None:
            manifest['commands'][0]['expectedCases'] = expected_cases
        (root / runner.POPULATION_FILE).write_text(json.dumps(manifest), encoding='utf-8')
        (root / runner.LEDGER_FILE).write_text(json.dumps({'schema': runner.LEDGER_SCHEMA, 'entries': []}),
                                            encoding='utf-8')
        capture = io.StringIO()
        with contextlib.ExitStack() as stack:
            stack.enter_context(contextlib.redirect_stdout(capture))
            if damage_records:
                original_capture = runner.runtime_evidence.capture_runtime

                def capture_runtime(descriptor, *args, **kwargs):
                    streams = {path: [json.loads(line) for line in path.read_text().splitlines()]
                               for path in Path(descriptor['eventsDirectory']).glob('*.jsonl')}
                    damage_records([record for records in streams.values() for record in records], root)
                    for path, records in streams.items():
                        path.write_text(''.join(json.dumps(record) + '\n' for record in records), encoding='utf-8')
                    return original_capture(descriptor, *args, **kwargs)

                stack.enter_context(patch.object(runner.runtime_evidence, 'capture_runtime', side_effect=capture_runtime))
            if before_credit:
                original_adjudicate = runner.adjudicate

                def adjudicate(row, *args, **kwargs):
                    before_credit(root, row)
                    return original_adjudicate(row, *args, **kwargs)

                stack.enter_context(patch.object(runner, 'adjudicate', side_effect=adjudicate))
            result = runner.run(root, root / 'receipt', selected=['fixture-control'], timeout=15)
        (root / 'driver.log').write_text(capture.getvalue(), encoding='utf-8')
        self.assertEqual(result['setupErrors'], [], result)
        self.assertEqual(json.loads((root / 'receipt/results.json').read_text()), result)
        row, = result['commands']
        return result, row

    def runtime(self, row):
        runtime = row['output']['evidence'].get('runtime')
        self.assertIsInstance(runtime, dict, row)
        return runtime

    def failures(self, row):
        return [record for record in self.runtime(row)['records']
                if record['event'] in ('uncaught', 'rejection', 'exception')]

    def assert_failure_retained(self, result, row):
        self.assertEqual(result['status'], 'FAIL', row)
        self.assertTrue(self.failures(row), row)
        self.assertEqual(result['ledger']['declared'], [])
        self.assertTrue(any(issue['kind'] == 'failure' for issue in row['output']['evidence']['issues']), row)

    def test_intended_negative_passes_owner_and_retains_raw_failure(self):
        for test_runner in (False, True):
            with self.subTest(nested_test_runner=test_runner):
                result, row = self.command("""
test('fixture owner', () => {
  const healthy = run('healthy');
  assert.equal(healthy.status, 0, healthy.stdout + healthy.stderr);
  const handle = begin();
  killed(run('intentional', handle));
  handle.consume();
});
""", test_runner=test_runner)
                self.assertEqual(result['status'], 'PASS', row)
                self.assertTrue(row['output']['complete'])
                self.assertEqual(row['counts']['pass'], 1)
                events = self.failures(row)
                self.assertEqual(len(events), 1)
                self.assertEqual((events[0]['event'], events[0]['data']['message']),
                                 ('rejection', 'intended fault'))
                evaluation, = self.runtime(row)['evaluations']
                self.assertTrue(evaluation['accepted'])
                self.assertEqual(evaluation['subjectStatus'], 'FAIL')
                self.assertEqual(evaluation['eventKeys'], [events[0]['stream'] + ':' + str(events[0]['seq'])])
                self.assertEqual(result['ledger']['declared'], [])

    def test_ordinary_same_crash_remains_an_independent_failure(self):
        result, row = self.command("test('fixture owner', () => killed(run('intentional')));\n")
        self.assert_failure_retained(result, row)
        self.assertEqual(row['counts']['pass'], 1)
        self.assertEqual(self.runtime(row).get('evaluations', []), [])

    def test_non_tap_passing_case_cannot_consume_a_runtime_fixture_failure(self):
        reports = {
            'case-lines': "console.log('PASS fixture owner');",
            'json-cases': "console.log(JSON.stringify({allPassed:true,cases:[{case:'fixture owner',passed:true}]}));",
        }
        for protocol, report in reports.items():
            with self.subTest(protocol=protocol):
                body = "const handle=begin(); killed(run('intentional', handle)); handle.consume();\n" + report
                result, row = self.command(body, protocol=protocol,
                                           expected_cases=1 if protocol == 'case-lines' else None)
                self.assert_failure_retained(result, row)
                self.assertEqual(row['output']['format'], protocol)
                case, = row['output']['evidence']['cases']
                self.assertEqual((case['name'], case['state'], case['kind'], case['source']),
                                 ('fixture owner', 'pass', 'case', protocol))
                evaluation, = self.runtime(row)['evaluations']
                self.assertTrue(evaluation['accepted'])  # The genuine scope alone cannot supply TAP authority.
                self.assertEqual(evaluation['subjectStatus'], 'FAIL')

    def test_owned_specimen_can_explicitly_terminate_a_started_worker(self):
        specimen = SPECIMEN + """
const {Worker} = require('node:worker_threads');
const assert = require('node:assert/strict');
test('worker ready then explicitly terminated', async () => {
  const worker = new Worker(`const {parentPort}=require('node:worker_threads');
    parentPort.postMessage('ready'); setInterval(() => {}, 1000);`, {eval:true});
  const ready = await new Promise((resolve, reject) => {
    worker.once('message', resolve); worker.once('error', reject);
  });
  assert.equal(ready, 'ready');
  assert.equal(await worker.terminate(), 1);
});
"""
        result, row = self.command("""
test('fixture owner', () => {
  const handle=begin();
  const child=run('intentional', handle);
  killed(child);
  assert.match(child.stdout, /^ok \\d+ - worker ready then explicitly terminated/m);
  handle.consume();
});
""", specimen=specimen)
        self.assertEqual(result['status'], 'PASS', row)
        self.assertTrue(row['output']['complete'])
        runtime = self.runtime(row)
        failures = self.failures(row)
        self.assertEqual([(event['event'], event['data']['message']) for event in failures],
                         [('rejection', 'intended fault')])
        evaluation, = runtime['evaluations']
        self.assertTrue(evaluation['accepted'])
        self.assertEqual(evaluation['subjectStatus'], 'FAIL')
        worker, = [record for record in runtime['records']
                   if record['event'] == 'start' and record['data'].get('isMainThread') is False]
        lifecycle = [record for record in runtime['records']
                     if record['stream'] == worker['data']['parentStream']
                     and record['data'].get('launch') == worker['data']['launch']]
        self.assertEqual([record['event'] for record in lifecycle],
                         ['child-launch', 'child-terminate', 'child-end'])
        self.assertEqual(lifecycle[-1]['data']['code'], 1)
        self.assertFalse(any(record['stream'] == worker['stream'] and record['event'] == 'exit'
                             for record in runtime['records']))

    def test_extra_separate_or_same_specimen_object_crash_cannot_be_consumed(self):
        for location in ('separate-child', 'same-child'):
            with self.subTest(location=location):
                specimen = SPECIMEN
                extra = "spawnSync(process.execPath, ['-e', 'throw {code:1};'], {encoding:'utf8'});"
                consume = 'handle.consume();'
                if location == 'same-child':
                    specimen += "setTimeout(() => { throw {code:1}; }, 25);\n"
                    extra = ''
                    consume = 'assert.throws(() => handle.consume());'
                result, row = self.command("""
test('fixture owner', () => {
  const handle = begin();
  killed(run('intentional', handle));
  CONSUME
  EXTRA
});
""".replace('CONSUME', consume).replace('EXTRA', extra), specimen=specimen)
                self.assert_failure_retained(result, row)
                self.assertEqual(row['counts']['pass'], 1, row)
                events = self.failures(row)
                self.assertTrue(any(event['event'] == 'rejection' and event['data']['message'] == 'intended fault'
                                    for event in events))
                self.assertTrue(any(event['event'] == 'uncaught' and event['data']['type'] == 'object'
                                    and event['data']['name'] is None and event['data']['message'] == '{ code: 1 }'
                                    for event in events))

    def test_missing_stale_or_incomplete_ownership_keeps_observed_failure(self):
        for mode in ('missing-consumption', 'stale-consumption', 'incomplete-child'):
            with self.subTest(mode=mode):
                specimen, damage = SPECIMEN, None
                action = "killed(run('intentional', handle));"
                if mode == 'stale-consumption':
                    action += ' handle.consume();'

                    def damage(records, root):
                        consumed, = [record for record in records if record['event'] == 'evaluation-consumed']
                        consumed['data']['id'] = 'earlier-invocation'
                elif mode == 'incomplete-child':
                    specimen += 'setInterval(() => {}, 1000);\n'
                    action = "const child=run('intentional', handle, {timeout:1000, killSignal:'SIGKILL'});"
                    action += " assert.equal(child.signal, 'SIGKILL'); assert.throws(() => handle.consume());"
                result, row = self.command("test('fixture owner', () => { const handle=begin(); " + action + ' });\n',
                                           specimen=specimen, damage_records=damage)
                self.assert_failure_retained(result, row)
                self.assertEqual(row['counts']['pass'], 1, row)
                self.assertFalse(any(value['accepted'] for value in self.runtime(row)['evaluations']))

    def test_wrong_owner_or_changed_owner_bytes_cannot_authorize_consumption(self):
        body = "test('fixture owner', () => { const h=begin(); killed(run('intentional', h)); h.consume(); });\n"
        for mode in ('wrong-owner', 'changed-after-capture'):
            with self.subTest(mode=mode):
                damage, before_credit = None, None
                if mode == 'wrong-owner':

                    def damage(records, root):
                        opened, = [record for record in records if record['event'] == 'evaluation-open']
                        wrong = root / 'other-owner.cjs'
                        opened['data']['owner'].update(path=str(wrong), sha256=hashlib.sha256(wrong.read_bytes()).hexdigest())
                else:

                    def before_credit(root, row):
                        self.assertEqual(row['output']['status'], 'PASS', row)
                        owner = root / 'owner.cjs'
                        owner.write_bytes(owner.read_bytes() + b'\n// source changed after classification\n')
                result, row = self.command(body, damage_records=damage, before_credit=before_credit)
                self.assertEqual(result['status'], 'FAIL', row)
                self.assertTrue(self.failures(row))
                self.assertEqual(result['ledger']['declared'], [])

    def test_parallel_evaluations_cannot_settle_each_others_launches(self):
        body = """
test('fixture owner', async () => {
  const left=begin('left'), right=begin('right');
  const results=await Promise.all([runAsync('left', left), runAsync('right', right)]);
  results.forEach(killed);
  left.consume(); right.consume();
});
"""
        for crossed in (False, True):
            with self.subTest(crossed=crossed):
                damage = None
                if crossed:

                    def damage(records, root):
                        left, right = [record['data'] for record in records if record['event'] == 'evaluation-consumed']
                        left['launch'], right['launch'] = right['launch'], left['launch']
                        left['eventKeys'], right['eventKeys'] = right['eventKeys'], left['eventKeys']
                result, row = self.command(body, damage_records=damage)
                self.assertEqual(row['counts']['pass'], 1, row)
                self.assertEqual(len(self.failures(row)), 2)
                if crossed:
                    self.assert_failure_retained(result, row)
                    self.assertFalse(any(value['accepted'] for value in self.runtime(row)['evaluations']))
                else:
                    self.assertEqual(result['status'], 'PASS', row)
                    self.assertEqual(sum(value['accepted'] for value in self.runtime(row)['evaluations']), 2)

    def test_healthy_control_crash_cannot_be_owned_by_a_later_mutant(self):
        specimen = SPECIMEN.replace("if (process.env.SEED !== 'healthy')",
                                    "if (process.env.SEED === 'healthy') void Promise.reject(new Error('healthy control crashed'));\n  if (process.env.SEED !== 'healthy')")
        result, row = self.command("""
test('fixture owner', () => {
  const healthy=run('healthy');
  assert.equal(healthy.status, 1); // Reach the later scope despite this independent control failure.
  const handle=begin();
  killed(run('intentional', handle));
  handle.consume();
});
""", specimen=specimen)
        self.assert_failure_retained(result, row)
        self.assertEqual(row['counts']['pass'], 1, row)
        self.assertEqual(sorted(event['data']['message'] for event in self.failures(row)),
                         ['healthy control crashed', 'intended fault'])

    def test_consumption_mutation_is_killed_by_the_real_owner_verdict(self):
        with tempfile.TemporaryDirectory(prefix='r0028-fixture-mutation-') as temporary:
            result = run_mutations(Path(temporary) / 'receipt')
            self.assertTrue(result['allPassed'], result)


def run_mutations(output):
    output = output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    copied = output / 'source' / 'tools' / 'cp9'
    shutil.copytree(RUNNER_PATH.parent, copied, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    target = copied / 'runtime_evidence.py'
    source = target.read_text()
    before = "            consumed.update(evaluation['eventKeys'])\n"
    after = '            pass  # mutation: ignore valid fixture consumption\n'
    result = {'case': 'ignore-valid-fixture-consumption', 'passed': False,
              'witness': 'FixtureEvaluationTests.test_intended_negative_passes_owner_and_retains_raw_failure',
              'sourceSha256': hashlib.sha256(source.encode()).hexdigest()}
    if source.count(before) != 1:
        result['error'] = 'mutation anchor is not unique'
    else:
        for phase in ('baseline', 'mutant'):
            if phase == 'mutant':
                target.write_text(source.replace(before, after, 1))
                result['mutantSha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
            environment = dict(os.environ, R0028_RUNNER_UNDER_TEST=str(copied / RUNNER_PATH.name),
                               R0028_FIXTURE_EVIDENCE_OUTPUT=str(output / phase / 'fixtures'))
            command = [sys.executable, '-B', str(Path(__file__).resolve()), result['witness'], '-v']
            child = subprocess.run(command, env=environment, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                   text=True, timeout=60)
            log = output / (phase + '.log')
            log.write_text(child.stdout)
            result[phase] = {'returnCode': child.returncode, 'log': str(log), 'command': command,
                             'assertionFailure': ('AssertionError:' in child.stdout
                                 and 'FAILED (failures=' in child.stdout and '\nERROR:' not in child.stdout)}
        result['passed'] = (result['baseline']['returnCode'] == 0 and result['mutant']['returnCode'] == 1
                            and result['mutant']['assertionFailure'])
    report = {'allPassed': result['passed'], 'cases': [result]}
    (output / 'results.json').write_text(json.dumps(report, indent=2) + '\n')
    return report


if __name__ == '__main__':
    if '--mutations' in sys.argv:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument('--mutations', action='store_true')
        parser.add_argument('--output', type=Path, required=True)
        arguments = parser.parse_args()
        report = run_mutations(arguments.output)
        print(json.dumps(report))
        raise SystemExit(0 if report['allPassed'] else 1)
    unittest.main()
