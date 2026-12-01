"""Real-child controls for exact assertion sites and independent mutation failures."""
from pathlib import Path
import importlib.util
import json
import os
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / 'tools/cp9'


def load_source(name):
    path = TOOLS / (name + '.py')
    spec = importlib.util.spec_from_file_location('mutation_control_' + name, path)
    module = importlib.util.module_from_spec(spec)
    exec(compile(path.read_bytes(), str(path), 'exec'), module.__dict__)
    return module


runtime_evidence = load_source('runtime_evidence')
assertion_evidence = load_source('assertion_evidence')
HELPER = TOOLS / 'assertion_sites.cjs'
CREDIT = TOOLS / 'mutation_credit.cjs'
STAR_CASE = 'Real-Sky capture after an anchor change projects named catalogue stars for the new anchor'
READY_CASE = 'accepted sky/UI does not wait for unknown weather, pending fonts or map decode'
STALE_CASE = 'stale consumed moon geometry cannot commit an initial scene'
PROJECTION_CASE = 'same-day explicit preview anchor correction reprojects accepted stars'
PHASES = {name + ' twilight uses a surface-bound mask independent of physical light': 'same mask fault'
          for name in ('new', 'crescent', 'half', 'gibbous', 'full', 'below')}


def mini_suite(registrations, body):
    return """const assert=require('node:assert/strict');
const {createAssertionSuite}=require(HELPER);
const evidence=createAssertionSuite({fixturePath:__filename,sourcePath:__filename});
REGISTRATIONS
evidence.test('target case',()=>{BODY});
evidence.run().then(result=>{console.log(JSON.stringify({terminal:true,...result}));process.exitCode=result.fail||!result.complete?1:0;});
""".replace('HELPER', json.dumps(str(HELPER))).replace('REGISTRATIONS', registrations).replace('BODY', body)


class MutationAssertionSiteTests(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_MUTATION_EVIDENCE_OUTPUT')
        if retained:
            self.root = Path(retained).resolve() / self.id().split('.')[-1]
            self.root.mkdir(parents=True, exist_ok=False)
        else:
            temporary = tempfile.TemporaryDirectory(prefix='r0028-mutation-sites-')
            self.addCleanup(temporary.cleanup)
            self.root = Path(temporary.name)
        self.serial = 0

    def observe(self, fixture, *, product=None, extra_environment=None, helper=HELPER):
        self.serial += 1
        directory = self.root / str(self.serial)
        directory.mkdir()
        if isinstance(fixture, str):
            path = directory / 'fixture.cjs'
            path.write_text(fixture.replace(json.dumps(str(HELPER)), json.dumps(str(helper))), encoding='utf-8')
        else:
            path = fixture
        inputs = [path, helper, helper.with_name('assertion_site_inventory.cjs')]
        argv = ['node', str(path)]
        if product is not None:
            product_path, content = product
            product_path = directory / product_path
            # Native prerequisite pins bind exact bytes; text-mode newline
            # translation must not alter unrelated scripts in the specimen.
            product_path.write_bytes(content.encode('utf-8'))
            inputs.append(product_path)
            argv.append(str(product_path))
        environment = dict(os.environ)
        environment.update(extra_environment or {})
        argv, environment, descriptor = runtime_evidence.prepare_runtime(
            argv, directory / 'channel', environment,
            bound_inputs={str(item.resolve()): runtime_evidence.sha256(item.read_bytes()) for item in inputs})
        child = subprocess.run(argv, cwd=ROOT, env=environment, capture_output=True, timeout=30)
        (directory / 'stdout.log').write_bytes(child.stdout)
        (directory / 'stderr.log').write_bytes(child.stderr)
        execution = {'state': 'exited', 'returnCode': child.returncode}
        runtime = runtime_evidence.capture_runtime(descriptor, execution)
        issues = runtime_evidence.runtime_issues(runtime)
        self.assertIsNone(runtime_evidence.verify_runtime_bytes(runtime))
        assertions = assertion_evidence.classify_assertions(runtime)
        observation = {'execution': execution, 'runtimeComplete': runtime['complete'] and not issues,
                       'runtimeIssues': issues, 'assertions': assertions, 'protocolError': None,
                       'runtimeFailures': [item for item in runtime['records']
                                           if item['event'] in ('uncaught', 'rejection', 'exception')]}
        (directory / 'runtime.json').write_text(json.dumps(runtime, indent=2) + '\n', encoding='utf-8')
        (directory / 'observation.json').write_text(json.dumps(observation, indent=2) + '\n', encoding='utf-8')
        return observation, directory

    def decide(self, observation, intent=None, *, helper=CREDIT, control=None, expected=None):
        intent = intent or {'intended': 'target case', 'assertion': 'intended', 'members': ['once']}
        source = """const fs=require('node:fs');const api=require(process.argv[1]);
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const result=api.credit(input.observation,input.intent);
const control=input.control?api.negativeControlVerdict({...input.observation,credit:result},input.control):null;
console.log(JSON.stringify({result,control}));
if(input.expected!==null&&result.detected!==input.expected)process.exitCode=1;
"""
        child = subprocess.run(['node', '-e', source, str(helper)], cwd=ROOT, text=True, capture_output=True,
                               input=json.dumps({'observation': observation, 'intent': intent,
                                                 'control': control, 'expected': expected}))
        self.assertEqual(child.stderr, '', 'decision helper must load and run normally')
        self.assertIn(child.returncode, (0, 1))
        return json.loads(child.stdout), child.returncode

    def observe_control(self, source, *, extra_environment=None):
        self.serial += 1
        directory = self.root / str(self.serial)
        directory.mkdir()
        product = directory / 'fixture-throws-in-capture.html'
        product.write_bytes(source.encode('utf-8'))
        fixture = ROOT / 'tests/r0021-reveal.cjs'
        inputs = [fixture, HELPER, TOOLS / 'assertion_site_inventory.cjs', product]
        bound = {str(item.resolve()): runtime_evidence.sha256(item.read_bytes()) for item in inputs}
        request = {'control': 'fixture-throws-in-capture', 'specimen': {'path': str(product), 'sha256': bound[str(product)]},
                   'argv': ['node', str(fixture), str(product)], 'cwd': str(ROOT), 'directory': str(directory / 'channel'),
                   'timeout': 30, 'boundInputs': bound, 'receiptPath': str(directory / 'runtime.json')}
        environment = dict(os.environ)
        environment.update(extra_environment or {})
        child = subprocess.run([os.sys.executable, str(TOOLS / 'mutation_child_evidence.py'), 'isolated-control'],
                               input=json.dumps(request), cwd=ROOT, env=environment, capture_output=True, text=True, timeout=40)
        self.assertEqual(child.returncode, 0, child.stderr)
        observation = json.loads(child.stdout)
        self.assertEqual(observation['negativeControl']['specimen'], request['specimen'])
        (directory / 'observation.json').write_text(json.dumps(observation, indent=2) + '\n')
        return observation, directory

    def test_product_copies_preserve_bytes_under_windows_text_newlines(self):
        source_bytes = (ROOT / 'index.html').read_bytes()
        source = source_bytes.decode('utf-8')
        original_write_text = Path.write_text

        def windows_text_write(path, data, encoding=None, errors=None, newline=None):
            # Exercise Windows' text-write boundary on every host; native source
            # admission and both real child observers remain unmodified.
            if path.suffix == '.html' and newline is None:
                newline = '\r\n'
            return original_write_text(path, data, encoding=encoding, errors=errors, newline=newline)

        with patch.object(Path, 'write_text', windows_text_write):
            probe = self.root / 'newline-probe.html'
            probe.write_text('probe\n', encoding='utf-8')
            self.assertEqual(probe.read_bytes(), b'probe\r\n')
            with self.subTest(route='assertion-suite'):
                observed, directory = self.observe(ROOT / 'tests/r0021-reveal.cjs',
                                                   product=('unchanged.html', source))
                self.assertEqual(runtime_evidence.sha256((directory / 'unchanged.html').read_bytes()),
                                 runtime_evidence.sha256(source_bytes))
                self.assertTrue(observed['runtimeComplete'], observed)
                self.assertTrue(observed['assertions']['complete'], observed)
                self.assertEqual(observed['assertions']['summary']['pass'], 19)
                self.assertEqual(observed['assertions']['summary']['fail'], 0)
            with self.subTest(route='isolated-control'):
                before = 'return {utcMs:simNow(),lat,lon,heightM:'
                self.assertEqual(source.count(before), 1)
                controlled = source.replace(before, 'if((window.__r0028Captures=(window.__r0028Captures||0)+1)>=2) throw new RangeError("controlled fixture abort");' + before)
                observed, directory = self.observe_control(controlled)
                self.assertEqual(runtime_evidence.sha256((directory / 'fixture-throws-in-capture.html').read_bytes()),
                                 runtime_evidence.sha256(controlled.encode('utf-8')))
                verdict, _ = self.decide(observed, {'intended': STAR_CASE, 'assertion': 'star.capture-anchor-new',
                                                  'members': ['once']}, control='fixture-throws-in-capture')
                self.assertTrue(verdict['control']['passed'], verdict)

    def test_real_mask_fault_cannot_credit_the_moon_ready_comparison(self):
        source = (ROOT / 'index.html').read_bytes().decode('utf-8')
        before = 'if(mask) mask.classList.toggle("mask-on",ready && _skyMoonPresence>0);'
        self.assertEqual(source.count(before), 1)
        source = source.replace(before, 'if(mask) mask.classList.toggle("mask-on",_skyMoonPresence>0);')
        observed, _ = self.observe(ROOT / 'tests/r0021-reveal.cjs', product=('mask-fault.html', source))
        self.assertTrue(observed['runtimeComplete'])
        result, _ = self.decide(observed, {'intended': READY_CASE, 'assertion': 'reveal.not-ready-before-surface',
                                          'members': ['once'], 'incidental': PHASES})
        self.assertFalse(result['result']['detected'])
        self.assertEqual(result['result']['category'], 'wrong-assertion')
        sites = {site['site']: site for site in observed['assertions']['sites']}
        self.assertEqual(sites['reveal.not-ready-before-surface']['outcomes'][0]['state'], 'pass')
        self.assertEqual(sites['reveal.mask-off-before-surface']['outcomes'][0]['state'], 'fail')

    def test_registered_assertion_suites_publish_complete_native_summaries(self):
        output = self.root / 'registered-summaries'
        names = ['r0021-reveal', 'r0025-continuity', 'r0025-lifecycle']
        child = subprocess.run(
            [os.sys.executable, '-B', str(TOOLS / 'run_native_regressions.py'),
             '--root', str(ROOT), '--output', str(output), '--select', *names,
             '--timeout', '30'], cwd=ROOT, capture_output=True, text=True,
            encoding='utf-8', timeout=120)
        (self.root / 'registered-summaries.stdout').write_text(child.stdout, encoding='utf-8')
        (self.root / 'registered-summaries.stderr').write_text(child.stderr, encoding='utf-8')
        self.assertTrue((output / 'results.json').is_file(), child.stdout + child.stderr)
        receipt = json.loads((output / 'results.json').read_text(encoding='utf-8'))
        self.assertEqual(receipt['setupErrors'], [])
        self.assertEqual([row['name'] for row in receipt['commands']], names)
        for row, count in zip(receipt['commands'], (19, 9, 16)):
            with self.subTest(command=row['name']):
                self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
                self.assertEqual(row['status'], 'PASS', row['output']['reason'])
                self.assertTrue(row['output']['complete'])
                cases = row['output']['evidence']['cases']
                self.assertEqual(len(cases), count)
                self.assertTrue(all(case['state'] == 'pass' for case in cases))
                self.assertEqual(row['ledger']['unexpectedFail'], [])
        self.assertEqual(child.returncode, 0, child.stdout + child.stderr)

    def test_real_stale_pending_fault_cannot_credit_the_commit_comparison(self):
        source = (ROOT / 'index.html').read_bytes().decode('utf-8')
        before = 'function commitSkyScene(A){'
        self.assertEqual(source.count(before), 1)
        source = source.replace(before, before + '\n  if ( A.moonObservation && A.moonObservation.fresh !== true && _skySceneKey !== null && _starProjectionKey === _skySceneKey ) $(".c").classList.remove("sky-pending");')
        observed, _ = self.observe(ROOT / 'tests/r0021-reveal.cjs', product=('pending-fault.html', source))
        result, _ = self.decide(observed, {'intended': STALE_CASE, 'assertion': 'reveal.stale-geometry-no-commit', 'members': ['once']})
        self.assertEqual(result['result']['category'], 'wrong-assertion')
        sites = {site['site']: site for site in observed['assertions']['sites']}
        self.assertEqual(sites['reveal.stale-geometry-no-commit']['outcomes'][0]['state'], 'pass')
        self.assertEqual(sites['reveal.stale-geometry-keeps-pending']['outcomes'][0]['state'], 'fail')

    def test_real_projection_failure_retains_a_later_uncaught_exception(self):
        source = (ROOT / 'index.html').read_bytes().decode('utf-8')
        before = 'if(ADVANCING || !_starsProjected || _starProjectionKey!==skySceneIdentity()) projectStars(simDate());'
        self.assertEqual(source.count(before), 1)
        source = source.replace(before, 'if(ADVANCING || !_starsProjected) projectStars(simDate());')
        intent = {'intended': PROJECTION_CASE, 'assertion': 'reveal.projection-record-follows-anchor', 'members': ['once'],
                  'incidental': {'daytime real surface has no mask target or calendar group presence': 'stale record'}}
        healthy, _ = self.observe(ROOT / 'tests/r0021-reveal.cjs', product=('projection-retains-prior-anchor.html', source))
        verdict, _ = self.decide(healthy, intent)
        self.assertTrue(verdict['result']['detected'], verdict)
        preload = self.root / 'late crash.cjs'
        preload.write_text("const path=require('node:path'); if(path.basename(process.argv[1]||'')==='r0021-reveal.cjs' && path.basename(process.argv[2]||'')==='projection-retains-prior-anchor.html'){process.once('beforeExit',()=>{throw new Error('review late crash');});}\n")
        observed, _ = self.observe(ROOT / 'tests/r0021-reveal.cjs', product=('projection-retains-prior-anchor.html', source),
                                   extra_environment={'NODE_OPTIONS': '--require ' + json.dumps(str(preload))})
        result, _ = self.decide(observed, intent)
        self.assertFalse(result['result']['detected'])
        self.assertEqual(result['result']['category'], 'harness')
        self.assertEqual([event['data']['message'] for event in observed['runtimeFailures']], ['review late crash'])
        self.assertTrue(observed['assertions']['complete'])

    def test_duplicate_site_registration_and_another_lexical_use_are_refused(self):
        declarations = "const one=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));\nconst two=evidence.site('other','target case',(a,b)=>assert.equal(a,b));"
        healthy, _ = self.observe(mini_suite(declarations, 'one.check(1,1);two.check(1,1);'))
        self.assertTrue(healthy['runtimeComplete'])
        self.assertTrue(healthy['assertions']['complete'])
        for source in (mini_suite(declarations.replace("'other'", "'intended'"), 'one.check(1,1);two.check(1,2);'),
                       mini_suite("const one=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));", 'one.check(1,1);one.check(1,2);')):
            with self.subTest(source=source):
                observed, _ = self.observe(source)
                result, _ = self.decide(observed)
                self.assertFalse(result['result']['detected'])
                self.assertTrue(any(item['code'] == 'runtime-process-failure' for item in observed['runtimeIssues']))
                self.assertTrue(any('assertion site inventory refused' in item['data']['message'] for item in observed['runtimeFailures']))

    def test_empty_loop_and_omitted_intended_check_have_no_credit(self):
        declarations = "const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b),['a','b']);"
        intent = {'intended': 'target case', 'assertion': 'intended', 'members': ['a', 'b']}
        healthy, _ = self.observe(mini_suite(declarations, "for(const member of ['a','b'])intended.at(member,1,2);"))
        result, _ = self.decide(healthy, intent)
        self.assertTrue(result['result']['detected'])
        for body in ("for(const member of [])intended.at(member,1,2);", "for(const member of ['a','b'])if(false)intended.at(member,1,2);"):
            observed, _ = self.observe(mini_suite(declarations, body))
            result, _ = self.decide(observed, intent)
            self.assertFalse(result['result']['detected'])
            self.assertEqual(result['result']['category'], 'coverage')
            self.assertEqual(observed['assertions']['sites'][0]['outcomes'], [])

    def test_skipped_or_omitted_intended_case_has_no_credit(self):
        source = mini_suite("const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));", 'intended.check(1,2);')
        for omitted in (source.replace("evidence.test('target case'", "if(false)evidence.test('target case'"),
                        source.replace('evidence.run()', 'evidence.run([])')):
            observed, _ = self.observe(omitted)
            result, _ = self.decide(observed)
            self.assertFalse(result['result']['detected'])
            self.assertFalse(observed['assertions']['complete'])

    def test_extra_runtime_event_does_not_pass_a_negative_harness_control(self):
        source = (ROOT / 'index.html').read_bytes().decode('utf-8')
        before = 'return {utcMs:simNow(),lat,lon,heightM:'
        self.assertEqual(source.count(before), 1)
        source = source.replace(before, 'if((window.__r0028Captures=(window.__r0028Captures||0)+1)>=2) throw new RangeError("controlled fixture abort");' + before)
        intent = {'intended': STAR_CASE, 'assertion': 'star.capture-anchor-new', 'members': ['once']}
        healthy, _ = self.observe_control(source)
        result, _ = self.decide(healthy, intent, control='fixture-throws-in-capture')
        self.assertTrue(result['control']['passed'], result)
        preload = self.root / 'extra cleanup fault.cjs'
        preload.write_text("const path=require('node:path'); if(path.basename(process.argv[1]||'')==='r0021-reveal.cjs')process.once('beforeExit',()=>{throw new Error('unrelated cleanup fault');});\n")
        observed, _ = self.observe_control(source, extra_environment={'NODE_OPTIONS': '--require ' + json.dumps(str(preload))})
        result, _ = self.decide(observed, intent, control='fixture-throws-in-capture')
        self.assertFalse(result['result']['detected'])
        self.assertFalse(result['control']['passed'])
        self.assertEqual([event['data']['message'] for event in observed['runtimeFailures']], ['unrelated cleanup fault'])

    def test_behavioral_mutation_seeds_fail_the_real_child_discriminators(self):
        declarations = "const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));\nconst other=evidence.site('other','target case',(a,b)=>assert.equal(a,b));"
        wrong_site, _ = self.observe(mini_suite(declarations, 'intended.check(1,1);other.check(1,2);'))
        failing_source = mini_suite("const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));", 'intended.check(1,2);')
        late, _ = self.observe(failing_source + "\nprocess.once('beforeExit',()=>{throw new Error('late seeded failure');});\n")
        partial, _ = self.observe(mini_suite("const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b),['a']);", "for(const member of ['a'])intended.at(member,1,2);"))
        seeds = [
            ('ignore-runtime-failure', late, None, 'if (!observation.runtimeComplete)', 'if (false)'),
            ('passing-site-earns-credit', wrong_site, None,
             "target.outcomes.filter(item=>item.state==='fail')", "target.outcomes.filter(item=>item.state==='pass'||item.state==='fail')"),
            ('ignore-exact-loop-members', partial, {'intended': 'target case', 'assertion': 'intended', 'members': ['a', 'b']},
             'JSON.stringify(target.members)!==JSON.stringify(members)', 'false'),
        ]
        mapping = []
        original = CREDIT.read_text()
        for name, observation, intent, before, after in seeds:
            with self.subTest(seed=name):
                healthy, status = self.decide(observation, intent, expected=False)
                self.assertEqual(status, 0, healthy)
                self.assertEqual(original.count(before), 1)
                path = self.root / (name + '.cjs')
                path.write_text(original.replace(before, after))
                mutated, status = self.decide(observation, intent, helper=path, expected=False)
                self.assertEqual(status, 1, mutated)
                self.assertTrue(mutated['result']['detected'])
                mapping.append({'seed': name, 'healthyDecision': healthy, 'mutatedDecision': mutated,
                                'healthyExit': 0, 'mutatedDiscriminatorExit': status})
        (self.root / 'behavioral-mutations.json').write_text(json.dumps(mapping, indent=2) + '\n')

    def test_source_registration_mutation_seeds_change_real_admission(self):
        parser = TOOLS / 'assertion_site_inventory.cjs'
        original = parser.read_text()
        valid = mini_suite("const intended=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));", 'intended.check(1,2);')
        duplicate = mini_suite("const first=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));\nconst second=evidence.site('intended','target case',(a,b)=>assert.equal(a,b));",
                               'first.check(1,1);second.check(1,2);')
        source = self.root / 'inventory-source.cjs'
        copied_parser = self.root / 'duplicate-id-parser.cjs'
        copied_parser.write_text(original)

        def run_parser(text):
            source.write_text(text)
            return subprocess.run(['node', '--expose-internals', str(copied_parser), str(source)],
                                  text=True, capture_output=True, cwd=ROOT)

        def admission_discriminator():
            probe = """const {spawnSync}=require('node:child_process');
const child=spawnSync(process.execPath,['--expose-internals',process.argv[1],process.argv[2]],{encoding:'utf8'});
const refused=child.status===1&&child.stderr.trim()==='duplicate assertion site registration: intended';
console.log(JSON.stringify({refused,childExit:child.status,output:child.stdout,error:child.stderr}));
process.exitCode=refused?0:1;
"""
            return subprocess.run(['node', '-e', probe, str(copied_parser), str(source)],
                                  text=True, capture_output=True, cwd=ROOT)

        smoke = run_parser(valid)
        self.assertEqual(smoke.returncode, 0, smoke.stderr)
        self.assertEqual(len(json.loads(smoke.stdout)), 1)
        healthy = run_parser(duplicate)
        self.assertEqual(healthy.returncode, 1)
        self.assertEqual(healthy.stderr.strip(), 'duplicate assertion site registration: intended')
        healthy_discriminator = admission_discriminator()
        self.assertEqual(healthy_discriminator.returncode, 0, healthy_discriminator.stderr)
        before = "if (ids.has(id.value)) throw new Error('duplicate assertion site registration: '+id.value);"
        self.assertEqual(original.count(before), 1)
        copied_parser.write_text(original.replace(before, '/* seeded duplicate registration acceptance */'))
        self.assertEqual(run_parser(valid).returncode, 0, 'mutated parser must load and parse valid source')
        wrong = run_parser(duplicate)
        self.assertEqual(wrong.returncode, 0, wrong.stderr)
        self.assertEqual(wrong.stderr, '')
        self.assertEqual([site['id'] for site in json.loads(wrong.stdout)], ['intended', 'intended'])
        wrong_discriminator = admission_discriminator()
        self.assertEqual(wrong_discriminator.returncode, 1, wrong_discriminator.stderr)
        self.assertFalse(json.loads(wrong_discriminator.stdout)['refused'])
        mapping = [{'seed': 'admit-duplicate-site-id', 'healthyAdmission': 'refused-duplicate-site',
                    'mutatedAdmission': json.loads(wrong.stdout), 'validSourceSmokeExit': 0,
                    'healthyDiscriminatorExit': healthy_discriminator.returncode,
                    'mutatedDiscriminatorExit': wrong_discriminator.returncode}]

        isolated = self.root / 'lexical-helper'
        isolated.mkdir()
        copied_helper = isolated / HELPER.name
        copied_helper.write_bytes(HELPER.read_bytes())
        copied_inventory = isolated / parser.name
        copied_inventory.write_text(original)
        positive, _ = self.observe(valid, helper=copied_helper)
        verdict, status = self.decide(positive, expected=True)
        self.assertEqual(status, 0, verdict)
        second_location = valid.replace('intended.check(1,2);', 'intended.check(1,2);if(false)intended.check(1,1);')
        healthy, _ = self.observe(second_location, helper=copied_helper)
        verdict, status = self.decide(healthy, expected=False)
        self.assertEqual(status, 0, verdict)
        self.assertTrue(any('exactly one lexical invocation' in item['data']['message'] for item in healthy['runtimeFailures']))
        before = 'if (calls.length!==1)'
        self.assertEqual(original.count(before), 1)
        copied_inventory.write_text(original.replace(before, 'if (calls.length===0)'))
        wrong, _ = self.observe(second_location, helper=copied_helper)
        self.assertTrue(wrong['runtimeComplete'])
        self.assertTrue(wrong['assertions']['complete'])
        verdict, status = self.decide(wrong, expected=False)
        self.assertEqual(status, 1, verdict)
        self.assertTrue(verdict['result']['detected'])
        mapping.append({'seed': 'admit-second-lexical-invocation', 'healthyAdmission': 'refused-second-location',
                        'mutatedDecision': verdict, 'healthyDiscriminatorExit': 0, 'mutatedDiscriminatorExit': status})
        (self.root / 'registration-mutations.json').write_text(json.dumps(mapping, indent=2) + '\n')


if __name__ == '__main__':
    unittest.main()
