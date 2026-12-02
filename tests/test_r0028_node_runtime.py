"""Real Node process evidence: failures and diagnostics have different authority.

R0028_RUNNER_UNDER_TEST selects an immutable runner for baseline replay. The
regression witnesses use the ordinary runner API and remain runnable before the
runtime producer exists. Producer-specific controls exercise the separate JSONL
channel without teaching the expected verdict from its implementation.
"""
import argparse
import contextlib
import importlib.util
import io
import json
import os
import shutil
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import uuid

ROOT = Path(__file__).resolve().parents[1]
RUNNER_PATH = Path(os.environ.get('R0028_RUNNER_UNDER_TEST', ROOT / 'tools/cp9/run_native_regressions.py'))
spec = importlib.util.spec_from_file_location('r0028_node_runtime_runner', RUNNER_PATH)
runner = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = runner
exec(compile(RUNNER_PATH.read_bytes(), str(RUNNER_PATH), 'exec'), runner.__dict__)
PRODUCER = ROOT / 'tools/cp9/node_runtime_evidence.cjs'
KNOWN = "console.log('PASS alpha\\nFAIL beta :: known failure');\n"
BARRIER = 'SETUP_INCOMPLETE: missing fixture capability'
SHELL_HELPERS = r"""const shellQuote=value=>process.platform==='win32'
 ? '"'+value+'"' : "'"+value.replaceAll("'", "'\"'\"'")+"'";
const shellCommand=(file,args=[])=>[file,...args].map(shellQuote).join(' ');
function shellLaunch(command) {
 const windows=process.platform==='win32';
 return {file:windows?(process.env.ComSpec||'cmd.exe'):'sh',
  args:windows?['/d','/s','/c','"'+command+'"']:['-c',command],
  options:windows?{windowsVerbatimArguments:true}:{}};
}
"""


class NodeFixture(unittest.TestCase):
    def setUp(self):
        retained = os.environ.get('R0028_NODE_EVIDENCE_OUTPUT')
        if retained:
            parent = Path(retained).resolve()
            parent.mkdir(parents=True, exist_ok=True)
            self.root = Path(tempfile.mkdtemp(prefix='case-', dir=parent))
            (self.root / 'control.json').write_text(json.dumps({'test': self.id()}) + '\n', encoding='utf-8')
        else:
            directory = tempfile.TemporaryDirectory(prefix='r0028-node-runtime-')
            self.addCleanup(directory.cleanup)
            self.root = Path(directory.name)
        self.serial = 0

    def declaration(self, kind='case-fail', case='beta', message='known failure'):
        return {'id': 'known', 'status': 'active', 'kind': kind, 'command': 'probe',
                'case': case, 'messagePrefix': message, 'firstRed': 'real Node control',
                'causeClass': 'harness-gap', 'evidence': __file__, 'owner': 'R0028',
                'disposition': 'control', 'trigger': 'control'}

    def command(self, source, *, protocol='case-lines', expected_cases=1, entries=(), flags=(),
                debug_runtime=False):
        self.serial += 1
        root = self.root / str(self.serial)
        (root / 'tests').mkdir(parents=True)
        (root / 'child.cjs').write_text(source, encoding='utf-8')
        command = {'name': 'probe', 'argv': ['node', *flags, 'child.cjs'], 'protocol': protocol,
                   'inputs': ['child.cjs'], 'covers': []}
        if protocol == 'case-lines':
            command['expectedCases'] = expected_cases
        manifest = {'schema': runner.POPULATION_SCHEMA, 'nativeTestGlob': [], 'commands': [command],
                    'modules': [], 'exclusions': []}
        (root / runner.POPULATION_FILE).write_text(json.dumps(manifest), encoding='utf-8')
        (root / runner.LEDGER_FILE).write_text(json.dumps({'schema': runner.LEDGER_SCHEMA,
                                                        'entries': list(entries)}), encoding='utf-8')
        capture = io.StringIO()
        with contextlib.redirect_stdout(capture), contextlib.redirect_stderr(capture):
            result = runner.run(root, root / 'receipt', selected=['probe'], timeout=10,
                                debug_runtime=debug_runtime)
        (root / 'runner.log').write_text(capture.getvalue(), encoding='utf-8')
        self.assertEqual(result['setupErrors'], [])
        self.assertEqual(json.loads((root / 'receipt/results.json').read_text()), result)
        return result, result['commands'][0]


class NodeRuntimeRunnerTests(NodeFixture):
    def test_replaced_runtime_code_refuses_descendant_before_it_starts(self):
        # Rename preserves the old directory identity on both hosts; replacing
        # it with byte-identical helpers must not authorize a new handoff.
        for mode in ('spawn', 'spawnSync', 'worker'):
            with self.subTest(mode=mode):
                source = """const fs=require('node:fs'),path=require('node:path');
const cp=require('node:child_process'),{Worker}=require('node:worker_threads');
const code=path.dirname(process.env.SALAH_EVIDENCE_NODE_PRELOAD);
fs.renameSync(code,code+'-prepared');fs.cpSync(code+'-prepared',code,{recursive:true});
const marker=path.join(__dirname,'descendant-started');
const program='require("node:fs").writeFileSync('+JSON.stringify(marker)+',"started")';
let refused=false;
try {
 MODE
} catch(error) {refused=error.code==='R0028_LAUNCH_PREPARATION';}
console.log('PASS alpha');
fs.writeFileSync(path.join(__dirname,'launch-observation.json'),JSON.stringify({refused}));
""".replace('MODE', {
                    'spawn': "cp.spawn(process.execPath,['-e',program]);",
                    'spawnSync': "cp.spawnSync(process.execPath,['-e',program]);",
                    'worker': "new Worker(program,{eval:true});",
                }[mode])
                result, row = self.command(source, debug_runtime=True)
                fixture = self.root / str(self.serial)
                self.assertFalse((fixture / 'descendant-started').exists(), row)
                self.assertEqual(json.loads((fixture / 'launch-observation.json').read_text()),
                                 {'refused': True})
                self.assertEqual(row['exitCode'], 0, row)
                self.assertEqual(result['verdict'], 'INCOMPLETE', row)
                self.assertEqual(row['ledger']['expectedFail'], [], row)
                self.assertTrue(any(item['code'] == 'runtime-launch-preparation'
                                    for item in row['output']['evidence']['issues']), row)

    def test_nested_debug_preserves_json_protocol_verdicts(self):
        reports = (
            ('json-cases', "console.log(JSON.stringify({allPassed:true,cases:[{case:'alpha',passed:true}]}));"),
            ('json-lines', "console.log(JSON.stringify({name:'alpha',status:'PASS'}));"
             "console.log(JSON.stringify({summary:{cases:1,passed:1,failed:0}}));"),
        )
        source = """const cp=require('node:child_process'),assert=require('node:assert/strict');
const result=cp.spawnSync(process.execPath,['-e','process.exitCode=0'],
 {env:{RUNTIME_PRIVATE_VALUE:'must-not-be-printed'},encoding:'utf8'});
assert.equal(result.status,0);assert.equal(result.stdout,'');assert.equal(result.stderr,'');
"""
        for protocol, report in reports:
            for debug in (False, True):
                with self.subTest(protocol=protocol, debug=debug), patch.dict(os.environ, {
                        'SALAH_REGRESSION_DEBUG_RUNTIME': '0', 'SALAH_EVIDENCE_DEBUG': '0'}):
                    result, row = self.command(source + report, protocol=protocol, debug_runtime=debug)
                    self.assertEqual(row['exitCode'], 0)
                    self.assertEqual(result['verdict'], 'PASS')
                    self.assertEqual(row['ledger']['unexpectedFail'], [])
                    log = (self.root / str(self.serial) / 'receipt' / row['log']).read_text(encoding='utf-8')
                    self.assertNotIn('[r0028-runtime]', log)
                    runtime = row['output']['evidence']['runtime']
                    if debug:
                        directory = Path(runtime['debugDirectory'])
                        self.assertNotEqual(directory, Path(runtime['eventsDirectory']))
                        records = [json.loads(line) for path in directory.glob('*.jsonl')
                                   for line in path.read_text(encoding='utf-8').splitlines()]
                        self.assertEqual(len(records), 1)
                        self.assertIn('RUNTIME_PRIVATE_VALUE', records[0]['environmentKeys'])
                        self.assertEqual(records[0]['preload'], runtime['helpers'][0]['path'])
                        self.assertNotIn('must-not-be-printed', json.dumps(records))
                    else:
                        self.assertNotIn('debugDirectory', runtime)

    def test_message_less_and_native_crashes_cannot_share_case_credit(self):
        for crash in (
            'throw new Error();', 'structuredClone(()=>{});', "atob('!!!');",
            "require('node:assert/strict').strictEqual(1,2);",
            "require('node:assert/strict').deepStrictEqual({left:1},{left:2});",
            "throw Error('independent first line\\n\\nindependent last line');",
            "throw Error('independent trailing newline\\n');",
        ):
            with self.subTest(crash=crash):
                result, row = self.command(KNOWN + crash, expected_cases=2, entries=[self.declaration()])
                self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 1})
                self.assertEqual(result['verdict'], 'FAIL')
                self.assertEqual(row['ledger']['expectedFail'], [])
                self.assertTrue(row['ledger']['unexpectedFail'])

    def test_runtime_failure_cannot_share_json_case_credit(self):
        source = "console.log(JSON.stringify({results:[{name:'beta',status:'FAIL',error:'known failure'}]}));throw new Error();"
        result, row = self.command(source, protocol='auto', entries=[self.declaration()])
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertEqual(row['ledger']['expectedFail'], [])

    def test_setup_credit_cannot_hide_newline_errors_or_native_crashes(self):
        for crash in (
            "throw Error('first line\\nFATAL: second line');", 'structuredClone(()=>{});',
            'throw new Error();', "require('node:assert/strict').strictEqual(1,2);",
        ):
            with self.subTest(crash=crash):
                result, row = self.command(f'console.log({BARRIER!r});' + crash, protocol='auto',
                                           entries=[self.declaration('command-incomplete', None, BARRIER)])
                self.assertEqual(result['verdict'], 'FAIL')
                self.assertEqual(row['ledger']['declaredIncomplete'], [])
                self.assertTrue(row['ledger']['unexpectedFail'])

    def test_thrown_objects_and_null_are_independent_failures(self):
        for crash in ("throw {message:'object failure'};", 'throw {code:1};', 'throw null;'):
            with self.subTest(crash=crash):
                result, row = self.command(KNOWN + crash, expected_cases=2, entries=[self.declaration()])
                self.assertEqual(result['verdict'], 'FAIL')
                self.assertEqual(row['ledger']['expectedFail'], [])

    def test_logged_stacks_and_fatal_words_are_valid_tap_diagnostics(self):
        source = """require('node:test')('alpha',()=>{
 console.error(new Error('handled diagnostic'));
 const err=new Error('handled explicit stack');console.error(err.stack);
 try {JSON.parse('{')} catch(error) {console.error(error)}
 console.log('ERROR: handled example\\nFATAL: diagnostic example\\nUncaught exception example\\nError: displayed text');
});"""
        result, row = self.command(source, protocol='auto', flags=['--test-reporter=tap'])
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(row['counts']['pass'], 1)
        self.assertEqual(result['verdict'], 'PASS')
        self.assertEqual(row['ledger']['unexpectedFail'], [])

    def test_logged_stacks_and_fatal_words_are_valid_case_lines_diagnostics(self):
        source = "console.error(new Error('handled diagnostic'));const err=new Error('handled explicit stack');console.error(err.stack);console.error('ERROR: handled example');console.error('FATAL: diagnostic example');console.error('Uncaught example');console.log('PASS alpha');"
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')

    def test_jsonl_diagnostic_records_and_stacks_are_not_runtime_failures(self):
        source = """for(const message of ['ERROR: handled','FATAL: handled','Uncaught example',new Error('handled stack').stack]) {
 console.log(JSON.stringify({role:'diagnostic',message}));
}
console.error(new Error('handled stderr stack'));
const err=new Error('handled explicit stderr stack');console.error(err.stack);
console.log(JSON.stringify({name:'alpha',status:'PASS'}));
console.log(JSON.stringify({summary:{cases:1,passed:1,failed:0}}));"""
        result, row = self.command(source, protocol='json-lines')
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')
        self.assertEqual(row['ledger']['unexpectedFail'], [])

    def test_ordinary_assertion_message_does_not_create_runtime_failure(self):
        source = "require('node:test')('beta',()=>require('node:assert/strict').fail('Error: expected diagnostic\\nFATAL: quoted text'));"
        result, row = self.command(source, protocol='auto', flags=['--test-reporter=tap'],
                                   entries=[self.declaration(message='Error: expected diagnostic')])
        self.assertEqual(result['verdict'], 'PASS_WITH_DECLARED_FAILURES (1)')
        self.assertEqual(row['ledger']['expectedFail'], [{'case': 'beta', 'id': 'known'}])

    def test_exit_listener_final_status_is_the_observed_status(self):
        source = "console.log('PASS alpha');process.exitCode=1;process.on('exit',()=>{process.exitCode=0});"
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')
        self.assertTrue(row['output']['complete'])

    def test_sanitized_shell_environment_keeps_descendant_failure_evidence(self):
        source = SHELL_HELPERS + """const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const workspace=fs.mkdtempSync(path.join(process.env.SALAH_REGRESSION_DIAGNOSTICS,'shell-'));
const file=path.join(workspace,'shell child ü & space.cjs');
fs.writeFileSync(file,"console.log('descendant reached');throw Error('shell descendant failure')");
const shell=shellLaunch(shellCommand(process.execPath,[file]));
const result=spawnSync(shell.file,shell.args,{...shell.options,env:{PATH:process.env.PATH},encoding:'utf8'});
assert.equal(result.error,undefined);assert.equal(result.status,1,result.stderr);
assert.equal(result.stdout.trim(),'descendant reached',result.stderr);console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(any('shell descendant failure' in item['message']
                            for item in row['ledger']['unexpectedFail']))

    def test_preload_text_inside_user_option_cannot_hide_descendant_failure(self):
        source = SHELL_HELPERS + """const cp=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const workspace=fs.mkdtempSync(path.join(process.env.SALAH_REGRESSION_DIAGNOSTICS,'shell-'));
const file=path.join(workspace,'shell child.cjs');
fs.writeFileSync(file,"console.log('descendant reached');throw Error('user-option descendant failure')");
// This is one valid title operand, not a --require option. Its text contains
// the old producer's misleading substring even when the path has spaces.
const env={PATH:process.env.PATH,NODE_OPTIONS:'--title=--require='+
 JSON.stringify(process.env.SALAH_EVIDENCE_NODE_PRELOAD)};
const shell=shellLaunch(shellCommand(process.execPath,[file]));
const result=cp.spawnSync(shell.file,shell.args,{...shell.options,env,encoding:'utf8'});
assert.equal(result.status,1,result.stderr);
assert.equal(result.stdout.trim(),'descendant reached',result.stderr);console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertTrue(result['sourceUnchanged'])
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(any('user-option descendant failure' in item['message']
                            for item in row['ledger']['unexpectedFail']))

    def test_shell_shim_keeps_descendant_failure_evidence(self):
        source = SHELL_HELPERS + """const cp=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const workspace=fs.mkdtempSync(path.join(process.env.SALAH_REGRESSION_DIAGNOSTICS,'shell-'));
const file=path.join(workspace,'shim child ü & space.cjs');
fs.writeFileSync(file,"console.log('shim descendant reached');throw Error('shim descendant failure')");
const windows=process.platform==='win32';
const shim=path.join(workspace,windows?'node bridge ü & space.cmd':'node bridge ü & space.sh');
const command=shellCommand(process.execPath,[file]);
// Keep batch bytes ASCII; cmd.exe's script code page is independent of its
// Unicode environment and must not corrupt a Unicode executable/fixture path.
fs.writeFileSync(shim,windows?'@echo off\\r\\n"%R0028_NODE_EXECUTABLE%" "%R0028_SHIM_TARGET%"\\r\\n':'#!/bin/sh\\nexec '+command+'\\n');
if(!windows)fs.chmodSync(shim,0o700);
const shell=shellLaunch(shellQuote(shim));
const env={PATH:process.env.PATH,R0028_NODE_EXECUTABLE:process.execPath,R0028_SHIM_TARGET:file};
const result=cp.spawnSync(shell.file,shell.args,{...shell.options,env,encoding:'utf8'});
assert.equal(result.status,1,result.stderr);
assert.equal(result.stdout.trim(),'shim descendant reached',result.stderr);console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertTrue(result['sourceUnchanged'])
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(any('shim descendant failure' in item['message']
                            for item in row['ledger']['unexpectedFail']))

    def test_native_node_metadata_children_do_not_require_a_js_start(self):
        argument_sets = [
            ['--version'], ['-v'], ['--completion-bash'], ['--v8-options'],
            ['--trace-warnings', '--version'], ['--title', 'metadata-name', '-v'],
            ['--version', '--eval', 'throw new Error()'],
            ['--eval', 'throw new Error()', '--version'],
            ['--require', 'not-an-existing-module', '--version'],
            ['--help'], ['-h'], ['--no-warnings', '-h'],
        ]
        for args in argument_sets:
            with self.subTest(args=args):
                source = ("const {spawnSync}=require('node:child_process');"
                          f"const result=spawnSync(process.execPath,{json.dumps(args)});"
                          "require('node:assert/strict').equal(result.status,0);console.log('PASS alpha');")
                result, row = self.command(source)
                self.assertEqual(row['exitCode'], 0)
                self.assertEqual(result['verdict'], 'PASS')

    def test_script_version_arguments_do_not_excuse_missing_runtime_stream(self):
        erase = """const fs=require('node:fs'),path=require('node:path');
for(const name of fs.readdirSync(process.env.SALAH_EVIDENCE_DIR)) {
 const file=path.join(process.env.SALAH_EVIDENCE_DIR,name);
 const first=JSON.parse(fs.readFileSync(file,'utf8').split('\\n')[0]);
 if(first.pid===process.pid)fs.unlinkSync(file);
}
void '--version';"""
        for before, after in (([], ['--version']), (['--'], ['-v'])):
            with self.subTest(before=before, after=after):
                source = ("const fs=require('node:fs'),path=require('node:path');"
                          "const file=path.join(__dirname,'script--version.cjs');"
                          f"fs.writeFileSync(file,{json.dumps(erase)});"
                          "require('node:child_process').spawnSync(process.execPath,"
                          f"[...{json.dumps(before)},file,...{json.dumps(after)}]);console.log('PASS alpha');")
                result, row = self.command(source)
                self.assertEqual(row['exitCode'], 0)
                self.assertEqual(result['verdict'], 'INCOMPLETE')
        source = ("require('node:child_process').spawnSync(process.execPath,"
                  f"['--eval',{json.dumps(erase)}]);console.log('PASS alpha');")
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'INCOMPLETE')

    def test_handled_nonzero_child_is_a_fixture_outcome(self):
        source = """const assert=require('node:assert/strict');
const r=require('node:child_process').spawnSync(process.execPath,['-e','process.exitCode=1']);
assert.equal(r.status,1);console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')

    def test_shell_can_handle_multiple_node_descendant_statuses(self):
        source = """const cp=require('node:child_process');
const executable=JSON.stringify(process.execPath);
const join=process.platform==='win32'?' & ':'; ';
const command=executable+' -e '+JSON.stringify('process.exitCode=1')+join+
 executable+' -e '+JSON.stringify('process.exitCode=0');
cp.execSync(command);console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')

    def test_uncaught_child_failure_survives_a_passing_wrapper(self):
        source = "require('node:child_process').spawnSync(process.execPath,['-e','throw new Error()']);console.log('PASS alpha');"
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(row['ledger']['unexpectedFail'])

    def test_explicit_child_environment_keeps_required_instrumentation(self):
        source = """require('node:child_process').spawnSync(process.execPath,['-e','process.exitCode=0'],
 {env:{PATH:process.env.PATH,NODE_OPTIONS:''}});console.log('PASS alpha');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')
        starts = [record for record in row['output']['evidence']['runtime']['records']
                  if record['event'] == 'start']
        self.assertEqual(len(starts), 2)

    def test_worker_failure_survives_a_handled_error_event(self):
        source = """const {Worker}=require('node:worker_threads');
const w=new Worker('throw {message:"worker failure"}',{eval:true});
w.on('error',()=>{});w.on('exit',()=>console.log('PASS alpha'));"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(row['ledger']['unexpectedFail'])

    def test_worker_without_preload_is_incomplete(self):
        source = """const {Worker}=require('node:worker_threads');
const w=new Worker('process.exitCode=0',{eval:true,execArgv:[],env:{...process.env,NODE_OPTIONS:''}});
w.on('exit',()=>console.log('PASS alpha'));"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'INCOMPLETE')

    def test_killed_node_child_has_no_completion_credit(self):
        source = """const {spawn}=require('node:child_process');
const child=spawn(process.execPath,['-e',"console.log('ready');setInterval(()=>{},1000)"]);
child.stdout.once('data',()=>child.kill('SIGKILL'));
child.on('close',()=>console.log('PASS alpha'));"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'INCOMPLETE')
        self.assertFalse(row['output']['complete'])

    def test_owned_worker_cleanup_after_work_remains_complete(self):
        source = """const {Worker}=require('node:worker_threads');
const worker=new Worker("const {parentPort}=require('node:worker_threads');parentPort.postMessage('ready');setInterval(()=>{},1000)",{eval:true});
worker.once('message',async()=>{await worker.terminate();console.log('PASS alpha')});"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')

    def test_worker_cleanup_cannot_invent_a_missing_start(self):
        source = """const {Worker}=require('node:worker_threads');
const worker=new Worker("const {parentPort}=require('node:worker_threads');parentPort.postMessage('ready');setInterval(()=>{},1000)",
 {eval:true,execArgv:[],env:{...process.env,NODE_OPTIONS:''}});
worker.once('message',async()=>{await worker.terminate();console.log('PASS alpha')});"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'INCOMPLETE')

    def test_test_workers_keep_logged_errors_as_diagnostics(self):
        source = "require('node:test')('alpha',()=>console.error(new Error('handled worker diagnostic')));"
        result, row = self.command(source, protocol='auto', flags=['--test', '--test-reporter=tap'])
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'PASS')

    def test_unreadable_console_bytes_cannot_erase_typed_failure(self):
        source = """process.stdout.write(Buffer.from([255]));
process.on('uncaughtException',()=>{});throw Error('independent runtime failure');"""
        result, row = self.command(source)
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'FAIL')
        self.assertTrue(row['output']['logReadError'])
        self.assertTrue(row['ledger']['unexpectedFail'])

    def test_warning_rejection_is_an_independent_failure(self):
        source = "Promise.reject('unhandled rejection');setImmediate(()=>console.log('PASS alpha'));"
        result, row = self.command(source, flags=['--unhandled-rejections=warn'])
        self.assertEqual(row['exitCode'], 0)
        self.assertEqual(result['verdict'], 'FAIL')


class NodeRuntimeChannelGraphTests(NodeFixture):
    def test_crlf_typed_records_preserve_the_same_runtime_failure(self):
        result, row = self.command("console.log('PASS alpha');throw Error('line-ending failure');")
        self.assertEqual(result['verdict'], 'FAIL')
        original = row['output']['evidence']['runtime']
        self.assertTrue(original['complete'])
        for path in Path(original['eventsDirectory']).glob('*.jsonl'):
            raw = path.read_bytes().replace(b'\r\n', b'\n')
            path.write_bytes(raw.replace(b'\n', b'\r\n'))
        captured = runner.runtime_evidence.capture_runtime(original, row['execution'])
        self.assertTrue(captured['complete'], captured['issues'])
        self.assertEqual(captured['records'], original['records'])
        self.assertEqual(runner.runtime_evidence.runtime_issues(captured),
                         runner.runtime_evidence.runtime_issues(original))
        self.assertTrue(any(issue['kind'] == 'failure'
                            for issue in runner.runtime_evidence.runtime_issues(captured)))

    def recapture_after(self, row, mutate):
        runtime = row['output']['evidence']['runtime']
        directory = Path(runtime['eventsDirectory'])
        files = {path: [json.loads(line) for line in path.read_text().splitlines()]
                 for path in directory.glob('*.jsonl')}
        mutate(files)
        for path, records in files.items():
            path.write_text(''.join(json.dumps(record) + '\n' for record in records))
        return runner.runtime_evidence.capture_runtime(runtime, row['execution'])

    def test_interruption_during_post_exit_capture_retains_terminal_row(self):
        capture = runner.runtime_evidence.capture_runtime
        def interrupt_after_capture(*args, **kwargs):
            capture(*args, **kwargs)
            raise KeyboardInterrupt
        with patch.object(runner.runtime_evidence, 'capture_runtime', side_effect=interrupt_after_capture):
            try:
                result, row = self.command("console.log('PASS alpha');")
            except KeyboardInterrupt:
                self.fail('post-exit channel capture interruption escaped without a terminal command row')
        self.assertEqual(row['execution'], {'state': 'exited', 'returnCode': 0})
        self.assertTrue(row['interrupted'])
        self.assertEqual(result['verdict'], 'INCOMPLETE')
        self.assertEqual(row['lifecycle'][-1], 'terminal')

    def test_captured_child_end_must_agree_with_its_runtime_exit(self):
        source = "require('node:child_process').spawnSync(process.execPath,['-e','process.exitCode=1']);console.log('PASS alpha');"
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'PASS')
        def mutate(files):
            for records in files.values():
                for record in records:
                    if record['event'] == 'child-end':
                        record['data']['code'] = 0
        runtime = self.recapture_after(row, mutate)
        self.assertFalse(runtime['complete'], 'child-end exit 0 contradicts the captured child exit 1')

    def test_captured_child_identity_must_agree_with_its_parent_end(self):
        source = "require('node:child_process').spawnSync(process.execPath,['-e','process.exitCode=0']);console.log('PASS alpha');"
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'PASS')
        def mutate(files):
            for records in files.values():
                for record in records:
                    if record['event'] == 'child-end':
                        record['data']['pid'] += 1
        runtime = self.recapture_after(row, mutate)
        self.assertFalse(runtime['complete'], 'parent end names a different process')

    def test_captured_worker_thread_must_agree_with_parent_end(self):
        source = """const {Worker}=require('node:worker_threads');
const worker=new Worker('process.exitCode=0',{eval:true});
worker.on('exit',()=>console.log('PASS alpha'));"""
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'PASS')
        def mutate(files):
            for records in files.values():
                for record in records:
                    if record['event'] == 'child-end':
                        record['data']['threadId'] += 1
        runtime = self.recapture_after(row, mutate)
        self.assertFalse(runtime['complete'], 'parent end names a different worker thread')

    def test_captured_launch_must_precede_its_completion(self):
        source = "require('node:child_process').spawnSync(process.execPath,['-e','process.exitCode=0']);console.log('PASS alpha');"
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'PASS')
        def mutate(files):
            for records in files.values():
                launch = next((i for i, r in enumerate(records) if r['event'] == 'child-launch'), None)
                end = next((i for i, r in enumerate(records) if r['event'] == 'child-end'), None)
                if launch is not None:
                    records[launch], records[end] = records[end], records[launch]
                    for seq, record in enumerate(records):
                        record['seq'] = seq
        runtime = self.recapture_after(row, mutate)
        self.assertFalse(runtime['complete'], 'child completion preceded the recorded launch')

    def test_worker_termination_request_must_precede_observed_end(self):
        source = """const {Worker}=require('node:worker_threads');
const worker=new Worker("const {parentPort}=require('node:worker_threads');parentPort.postMessage('ready');setInterval(()=>{},1000)",{eval:true});
worker.once('message',async()=>{await worker.terminate();console.log('PASS alpha')});"""
        result, row = self.command(source)
        self.assertEqual(result['verdict'], 'PASS')
        def mutate(files):
            for records in files.values():
                request = next((i for i, r in enumerate(records) if r['event'] == 'child-terminate'), None)
                end = next((i for i, r in enumerate(records) if r['event'] == 'child-end'), None)
                if request is not None:
                    records[request], records[end] = records[end], records[request]
                    for seq, record in enumerate(records):
                        record['seq'] = seq
        runtime = self.recapture_after(row, mutate)
        self.assertFalse(runtime['complete'], 'termination requested after the recorded worker end')


class NodeRuntimeProducerTests(NodeFixture):
    def captured(self, source, *, flags=(), env=None, producer=PRODUCER, preload_in_argv=False):
        self.assertTrue(producer.is_file(), 'Node runtime evidence producer must exist')
        self.serial += 1
        root = self.root / str(self.serial)
        directory = root / 'events'
        directory.mkdir(parents=True, mode=0o700)
        child = root / 'child.cjs'
        child.write_text(source, encoding='utf-8')
        token = str(uuid.uuid4())
        environment = dict(os.environ, SALAH_EVIDENCE_DIR=str(directory), SALAH_EVIDENCE_TOKEN=token,
                           SALAH_EVIDENCE_PARENT_STREAM='', SALAH_EVIDENCE_LAUNCH='',
                           NODE_OPTIONS='' if preload_in_argv else '--require=' + json.dumps(str(producer), ensure_ascii=False))
        environment.update(env or {})
        if environment.get('SALAH_EVIDENCE_DEBUG') == '1':
            diagnostics = root / 'diagnostics'
            diagnostics.mkdir(mode=0o700)
            environment['SALAH_EVIDENCE_DEBUG_DIR'] = str(diagnostics)
        argv = ['node', *flags]
        if preload_in_argv:
            argv.extend(['--require', str(producer)])
        with (root / 'child.log').open('wb') as stream:
            result = subprocess.run([*argv, str(child)], env=environment, stdout=stream,
                                    stderr=subprocess.STDOUT, timeout=10)
        streams = []
        for path in sorted(directory.glob('*.jsonl')):
            raw = path.read_bytes()
            self.assertTrue(raw.endswith(b'\n'), path)
            rows = [json.loads(line) for line in raw.splitlines()]
            self.assertTrue(rows)
            self.assertEqual(rows[0]['event'], 'start')
            self.assertEqual([r['seq'] for r in rows], list(range(len(rows))))
            self.assertTrue(all(r['schema'] == 'salah-runtime-events/1' and r['runtime'] == 'node'
                                and r['token'] == token and r['stream'] == rows[0]['stream'] for r in rows))
            streams.append(rows)
        self.assertTrue(streams, 'the producer must emit a process start')
        return result, streams, (root / 'child.log').read_text(encoding='utf-8')

    def test_uncaught_values_have_explicit_runtime_events(self):
        for body in ('throw new Error();', 'structuredClone(()=>{});', 'throw {message:"object\\nfailure"};', 'throw null;'):
            with self.subTest(body=body):
                result, streams, _ = self.captured(body)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(len(streams), 1)
                self.assertEqual(streams[0][-1]['event'], 'exit')
                self.assertTrue(any(r['event'] == 'uncaught' for r in streams[0]))

    def test_observing_rejections_preserves_native_exit_semantics(self):
        for flag, code in (('--unhandled-rejections=throw', 1), ('--unhandled-rejections=strict', 1),
                           ('--unhandled-rejections=warn', 0)):
            with self.subTest(flag=flag):
                result, streams, log = self.captured('Promise.reject("rejected value");', flags=[flag])
                self.assertEqual(result.returncode, code)
                self.assertTrue(any(r['event'] in ('rejection', 'uncaught') for r in streams[0]))
                if code == 0:
                    self.assertIn('UnhandledPromiseRejectionWarning', log)

    def test_observing_a_thrown_object_does_not_invoke_its_getters(self):
        source = """let reads=0;const error={};
Object.defineProperty(error,'message',{get(){reads++;return 'getter side effect'}});
process.on('uncaughtException',()=>console.log('getter reads='+reads));
throw error;"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0)
        self.assertIn('getter reads=0', log)
        self.assertTrue(any(r['event'] == 'uncaught' for r in streams[0]))

    def test_handled_diagnostics_do_not_emit_failure_events(self):
        result, streams, _ = self.captured("console.error(new Error('diagnostic'));console.log('FATAL: text\\nUncaught example');")
        self.assertEqual(result.returncode, 0)
        self.assertEqual([r['event'] for r in streams[0]], ['start', 'exit'])

    def test_async_sync_and_worker_launches_are_bound_to_streams(self):
        source = """const {spawn,spawnSync,execFileSync}=require('node:child_process');
const {Worker}=require('node:worker_threads');
spawnSync(process.execPath,['-e','process.exitCode=1']);
execFileSync(process.execPath,['-e','process.exitCode=0']);
spawn(process.execPath,['-e','process.exitCode=0']);
new Worker('process.exitCode=0',{eval:true});"""
        result, streams, _ = self.captured(source)
        self.assertEqual(result.returncode, 0)
        self.assertEqual(len(streams), 5)
        parent = next(s for s in streams if s[0]['data']['parentStream'] is None)
        launches = [r for r in parent if r['event'] == 'child-launch']
        ends = [r for r in parent if r['event'] == 'child-end']
        self.assertEqual(len(launches), 4)
        self.assertEqual({r['data']['launch'] for r in launches}, {r['data']['launch'] for r in ends})
        children = [s for s in streams if s is not parent]
        self.assertEqual({s[0]['data']['launch'] for s in children}, {r['data']['launch'] for r in launches})
        self.assertTrue(all(s[0]['data']['parentStream'] == parent[0]['stream'] for s in children))
        self.assertTrue(all(s[-1]['event'] == 'exit' for s in streams))
        self.assertTrue(any(r['data']['code'] == 1 for r in ends))

    def test_clean_subprocess_environments_preserve_private_and_user_options(self):
        source = SHELL_HELPERS + """(async()=>{
 const cp=require('node:child_process'),assert=require('node:assert/strict');
 const fs=require('node:fs'),path=require('node:path');
 const file=path.join(__dirname,'environment ü & space.cjs');
 fs.writeFileSync(file,"if(process.env.RUNTIME_CONTROL_VALUE!=='preserved')throw Error('environment changed');process.emitWarning('must be hidden');console.log('child complete')");
 // Windows resolves environment names case-insensitively; POSIX requires the
 // canonical spelling. Both branches execute the same six real Node children.
 const optionName=process.platform==='win32'?'Node_Options':'NODE_OPTIONS';
 const env={PATH:process.env.PATH,RUNTIME_CONTROL_VALUE:'preserved',[optionName]:'--no-warnings'};
 const command=shellCommand(process.execPath,[file]);
 const shell=shellLaunch(command),options={...shell.options,env,encoding:'utf8'};
 const result=cp.spawnSync(shell.file,shell.args,options);assert.equal(result.status,0,result.stderr);
 assert.equal(result.stdout.trim(),'child complete');assert.equal(result.stderr,'');
 assert.equal(cp.execFileSync(shell.file,shell.args,options).trim(),'child complete');
 assert.equal(cp.execSync(command,options).trim(),'child complete');
 await new Promise((resolve,reject)=>{const child=cp.spawn(shell.file,shell.args,{...shell.options,env});let stderr='',stdout='';
  child.stdout.on('data',data=>stdout+=data);
  child.stderr.on('data',data=>stderr+=data);child.on('error',reject);
  child.on('close',code=>{try{assert.equal(code,0,stderr);assert.equal(stdout.trim(),'child complete');assert.equal(stderr,'');resolve()}catch(e){reject(e)}})});
 await new Promise((resolve,reject)=>cp.execFile(shell.file,shell.args,options,(error,stdout,stderr)=>{
  if(error)return reject(error);try{assert.equal(stdout.trim(),'child complete');assert.equal(stderr,'');resolve()}catch(e){reject(e)}}));
 await new Promise((resolve,reject)=>cp.exec(command,options,(error,stdout,stderr)=>{
  if(error)return reject(error);try{assert.equal(stdout.trim(),'child complete');assert.equal(stderr,'');resolve()}catch(e){reject(e)}}));
 assert.deepEqual(Object.keys(env).sort(),[optionName,'PATH','RUNTIME_CONTROL_VALUE'].sort());
})().catch(error=>{throw error});"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 7, 'each shell-launched Node child retains the private preload')
        self.assertTrue(all(stream[-1]['event'] == 'exit' for stream in streams))

    def test_inherited_subprocess_environment_values_are_preserved(self):
        source = """const cp=require('node:child_process'),assert=require('node:assert/strict');
const prototype={RUNTIME_CONTROL_VALUE:'inherited',NODE_OPTIONS:'--no-warnings'};
const env=Object.create(prototype);
const code="process.emitWarning('must be hidden');process.stdout.write(process.env.RUNTIME_CONTROL_VALUE||'missing')";
const result=cp.spawnSync(process.execPath,['-e',code],{env,encoding:'utf8'});
assert.equal(result.status,0);assert.equal(result.stdout,'inherited');assert.equal(result.stderr,'');
assert.equal(cp.execFileSync(process.execPath,['-e',code],{env,encoding:'utf8'}),'inherited');
assert.deepEqual(Object.keys(env),[]);assert.equal(Object.getPrototypeOf(env),prototype);"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 3)

    def test_preload_paths_survive_sanitized_shell_descendants(self):
        # Windows forbids literal quotes/control characters in path components;
        # it exercises its native backslash separators, spaces and Unicode.
        # POSIX additionally proves NODE_OPTIONS is not a JSON string grammar.
        name = 'preload ü & space' if os.name == 'nt' else 'preload ü \\ " tab\tspace'
        directory = self.root / name
        directory.mkdir()
        producer = directory / PRODUCER.name
        shutil.copyfile(PRODUCER, producer)
        source = SHELL_HELPERS + """const cp=require('node:child_process'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'path child.cjs');
fs.writeFileSync(file,"process.emitWarning('must be hidden');console.log('path child reached')");
const shell=shellLaunch(shellCommand(process.execPath,[file]));
const result=cp.spawnSync(shell.file,shell.args,{...shell.options,env:{NODE_OPTIONS:'--no-warnings'},encoding:'utf8'});
assert.equal(result.status,0,result.stderr);assert.equal(result.stdout.trim(),'path child reached');
assert.equal(result.stderr,'');"""
        result, streams, log = self.captured(source, producer=producer, preload_in_argv=True)
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 2)

    def test_nested_debug_output_exposes_keys_and_paths_without_values(self):
        source = SHELL_HELPERS + """const cp=require('node:child_process'),assert=require('node:assert/strict');
const nested="const cp=require('node:child_process'),assert=require('node:assert/strict');"+
 "const child=cp.spawnSync(process.execPath,['-e','process.exitCode=0'],"+
 "{env:{RUNTIME_PRIVATE_VALUE:'must-not-be-printed'},encoding:'utf8'});"+
 "assert.equal(child.status,0);assert.equal(child.stdout,'');assert.equal(child.stderr,'');";
const direct=cp.spawnSync(process.execPath,['-e',nested],
 {env:{RUNTIME_PRIVATE_VALUE:'must-not-be-printed'},encoding:'utf8'});
assert.equal(direct.status,0);assert.equal(direct.stdout,'');assert.equal(direct.stderr,'');
const shell=cp.spawnSync(shellCommand(process.execPath,['-e','process.exitCode=0','must-not-be-printed']),
 {shell:true,env:{RUNTIME_PRIVATE_VALUE:'must-not-be-printed'},encoding:'utf8'});
assert.equal(shell.status,0);assert.equal(shell.stdout,'');assert.equal(shell.stderr,'');"""
        result, streams, log = self.captured(source, env={'SALAH_EVIDENCE_DEBUG': '1'})
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 4)
        self.assertEqual(log, '', 'optional diagnostics must not change stdout or stderr')
        directory = self.root / str(self.serial) / 'diagnostics'
        files = list(directory.glob('*.jsonl'))
        self.assertEqual(len(files), 2, 'parent and descendant keep separate diagnostic streams')
        diagnostics = [json.loads(line) for path in files
                       for line in path.read_text(encoding='utf-8').splitlines()]
        self.assertEqual(len(diagnostics), 3)
        for diagnostic in diagnostics:
            self.assertIn('RUNTIME_PRIVATE_VALUE', diagnostic['environmentKeys'])
            self.assertEqual(diagnostic['preload'], str(PRODUCER))
        self.assertNotIn('must-not-be-printed', json.dumps(diagnostics))

    def test_explicit_omitted_sync_argv_preserves_options(self):
        source = """const assert=require('node:assert/strict');
const cp=require('node:child_process');
for (const args of [undefined,null]) {
 const options={input:'process.stdout.write(process.env.RUNTIME_CONTROL_VALUE)',encoding:'utf8',
  env:{...process.env,RUNTIME_CONTROL_VALUE:'preserved'}};
 assert.equal(cp.spawnSync(process.execPath,args,options).stdout,'preserved');
 assert.equal(cp.execFileSync(process.execPath,args,options),'preserved');
}"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 5)

    def test_explicit_worker_cleanup_has_request_and_observed_end(self):
        source = """const {Worker}=require('node:worker_threads');
const worker=new Worker("const {parentPort}=require('node:worker_threads');parentPort.postMessage('ready');setInterval(()=>{},1000)",{eval:true});
worker.once('message',()=>worker.terminate());"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0, log)
        parent = next(s for s in streams if s[0]['data']['parentStream'] is None)
        child = next(s for s in streams if s[0]['data']['parentStream'] is not None)
        request = next(r for r in parent if r['event'] == 'child-terminate')
        end = next(r for r in parent if r['event'] == 'child-end')
        self.assertEqual(request['data']['launch'], child[0]['data']['launch'])
        self.assertEqual(request['data']['launch'], end['data']['launch'])
        self.assertLess(request['seq'], end['seq'])
        self.assertEqual(end['data']['code'], 1)

    def test_exit_listener_changes_are_recorded_after_dispatch(self):
        for value, expected in (('0', 0), ("'0'", 0), ('2', 2), ('undefined', 1), ('null', 1)):
            with self.subTest(value=value):
                source = f"process.exitCode=1;process.on('exit',()=>{{process.exitCode={value}}});"
                result, streams, _ = self.captured(source)
                self.assertEqual(result.returncode, expected)
                self.assertEqual(streams[0][-1]['data']['code'], expected)

    def test_exit_listener_failure_is_recorded_before_closure(self):
        result, streams, log = self.captured("process.on('exit',()=>{throw new Error('exit cleanup failure')});")
        self.assertEqual(result.returncode, 1, log)
        events = [r['event'] for r in streams[0]]
        self.assertIn('uncaught', events)
        self.assertEqual(events[-1], 'exit')

    def test_fork_exec_and_esm_imports_keep_launch_authority(self):
        source = """(async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const fixture=path.join(__dirname,'nested.cjs');fs.writeFileSync(fixture,'process.exitCode=0');
 const cp=await import('node:child_process');
 cp.fork(fixture,{stdio:'ignore'});
 cp.execFile(process.execPath,[fixture],()=>{});
 cp.execFileSync(process.execPath,[fixture]);
 cp.execSync(JSON.stringify(process.execPath)+' '+JSON.stringify(fixture));
 const {Worker}=await import('node:worker_threads');
 new Worker('process.exitCode=0',{eval:true});
})();"""
        result, streams, log = self.captured(source)
        self.assertEqual(result.returncode, 0, log)
        self.assertEqual(len(streams), 6)
        parent = next(s for s in streams if s[0]['data']['parentStream'] is None)
        launches = [r for r in parent if r['event'] == 'child-launch']
        self.assertEqual(len(launches), 5)
        self.assertEqual({s[0]['data']['launch'] for s in streams if s is not parent},
                         {r['data']['launch'] for r in launches})

    def test_missing_child_stream_keeps_a_required_birth(self):
        body = """const fs=require('node:fs'),path=require('node:path');
for(const name of fs.readdirSync(process.env.SALAH_EVIDENCE_DIR)) {
 const file=path.join(process.env.SALAH_EVIDENCE_DIR,name);
 if(JSON.parse(fs.readFileSync(file,'utf8').split('\\n')[0]).pid===process.pid)fs.unlinkSync(file);
}"""
        result, streams, _ = self.captured(
            "require('node:child_process').spawnSync(process.execPath,['-e'," + json.dumps(body) + "]); ")
        self.assertEqual(result.returncode, 0)
        self.assertEqual(len(streams), 1)
        birth = next(r for r in streams[0] if r['event'] == 'child-launch')
        self.assertEqual(birth['data']['expectedRuntime'], 'node')
        end = next(r for r in streams[0] if r['event'] == 'child-end')
        self.assertTrue(end['data']['launched'])
        self.assertEqual(end['data']['launch'], birth['data']['launch'])


class NodeRuntimeMutationTests(NodeFixture):
    def test_runtime_authority_mutations_are_killed(self):
        result = run_mutations(self.root / 'mutations')
        self.assertTrue(result['allPassed'], result)


def run_mutations(output):
    """Kill authority mutations with the same real-child regression witnesses."""
    output = output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    helper = ROOT / 'tools/cp9/mutation_harness.py'
    spec = importlib.util.spec_from_file_location('r0028_node_mutation_harness', helper)
    harness = importlib.util.module_from_spec(spec)
    exec(compile(helper.read_bytes(), str(helper), 'exec'), harness.__dict__)
    seeds = [
        ('typed-runtime-failure-ignored',
         "if (record['event'] in ('uncaught', 'rejection', 'exception')\n"
         "                and record['stream'] + ':' + str(record['seq']) not in consumed):",
         'if False:',
         'NodeRuntimeRunnerTests.test_message_less_and_native_crashes_cannot_share_case_credit'),
        ('node-preload-omitted',
         "env['NODE_OPTIONS'] = ('--require ' + quote_node_option(helper)\n"
         "                               + ' ' + env.get('NODE_OPTIONS', '')).strip()",
         "env['NODE_OPTIONS'] = env.get('NODE_OPTIONS', '')",
         'NodeRuntimeRunnerTests.test_logged_stacks_and_fatal_words_are_valid_tap_diagnostics'),
    ]
    cases = []
    for name, before, after, witness in seeds:
        cases.append(harness.run_mutation(output / name, selected_runner=RUNNER_PATH, test_file=__file__,
                                          name=name, witness=witness, target_name='runtime_evidence.py',
                                          before=before, after=after,
                                          evidence_variable='R0028_NODE_EVIDENCE_OUTPUT'))
        if any(cases[-1][phase]['state'] == 'cancelled' for phase in ('baseline', 'mutant')):
            break
    result = {'allPassed': all(case['passed'] for case in cases), 'cases': cases}
    (output / 'results.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    return result


if __name__ == '__main__':
    if '--mutations' in sys.argv:
        parser = argparse.ArgumentParser(description='Node runtime authority mutation controls')
        parser.add_argument('--mutations', action='store_true')
        parser.add_argument('--output', type=Path, required=True)
        args = parser.parse_args()
        result = run_mutations(args.output)
        print(json.dumps(result))
        sys.exit(0 if result['allPassed'] else 1)
    unittest.main()
