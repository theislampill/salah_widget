#!/usr/bin/env python3
"""Read-only evidence reduction. Does not run repository code or tests."""
import argparse
import ast
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parent
SHA = '3285c0f35203e9ab55e6bf7506b39f8ecd471c23'
TREE = 'e61cb9d5147d8c7058de1bb622df1f9413684d3f'
RUN = 46268504910
ATTEMPT = 1
PARTS = json.loads((ROOT / 'parts.json').read_text())

EXPECTED_DECLARED = ['R28-L01', 'R28-L02', 'R28-L03', 'R28-L04', 'R28-L08', 'R28-L09', 'R28-L10', 'R28-L13', 'R28-L15', 'R28-L16']

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))

def require(condition, message):
    if not condition:
        raise ValueError(message)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', type=Path, default=ROOT.parents[1] / 'salah_widget')
    args = parser.parse_args()
    def git(*argv):
        return subprocess.check_output(['git', *argv], cwd=args.repo,
            env=dict(os.environ, GIT_NO_LAZY_FETCH='1', GIT_TERMINAL_PROMPT='0'))

    run = read_json(ROOT / 'run.json')
    jobs_doc = read_json(ROOT / 'attempt-1-jobs.json')
    jobs = {j['id']: j for j in jobs_doc['jobs']}
    artifacts = {a['id']: a for a in read_json(ROOT / 'artifacts.json')['artifacts']}
    require(run['id'] == RUN and run['run_attempt'] == ATTEMPT, 'run/attempt mismatch')
    require(run['head_sha'] == SHA and run['head_commit']['tree_id'] == TREE, 'run source mismatch')
    require(run['status'] == 'completed' and run['conclusion'] == 'success', 'run metadata changed')
    require(run['head_branch'] == 'pro/successor-r0040-20261129' and run['event'] == 'push', 'run ref/event mismatch')
    require(jobs_doc['total_count'] == 4 and len(jobs) == 4, 'job enumeration is incomplete')
    require(set(jobs) == {v[1] for v in PARTS.values()}, 'job identities mismatch')
    require(set(artifacts) == {v[0] for v in PARTS.values()}, 'artifact identities mismatch')
    require(git('rev-parse', SHA + '^{tree}').decode().strip() == TREE, 'Git commit tree mismatch')
    parent = git('show', '-s', '--format=%P', SHA).decode().strip()
    require(parent == 'ded80791c548ebd19c4e9700a90b656791887192', 'sole parent mismatch')
    tree_files = git('ls-tree', '-r', '--name-only', SHA).decode().splitlines()
    selection_files = [p for p in tree_files if Path(p).name.lower() == 'selection.json']
    require(not selection_files, 'selection record appeared in exact source tree')

    receipts = {}
    artifact_rows = []
    for part, (artifact_id, job_id, expected_hash) in PARTS.items():
        artifact = artifacts[artifact_id]
        job = jobs[job_id]
        require(job['run_id'] == RUN and job['run_attempt'] == ATTEMPT and job['head_sha'] == SHA, 'job subject mismatch')
        require(job['status'] == 'completed' and job['conclusion'] == 'success', 'job incomplete')
        require(artifact['name'] == f'gate-{part}-{SHA}-{ATTEMPT}', 'artifact name mismatch')
        require(artifact['workflow_run']['id'] == RUN and artifact['workflow_run']['head_sha'] == SHA, 'artifact subject mismatch')
        data = (ROOT / 'archives' / f'{artifact_id}.zip').read_bytes()
        require(digest(data) == expected_hash == artifact['digest'].removeprefix('sha256:'), 'artifact hash mismatch')
        require(len(data) == artifact['size_in_bytes'], 'artifact byte size mismatch')
        with zipfile.ZipFile(ROOT / 'archives' / f'{artifact_id}.zip') as archive:
            require(archive.testzip() is None, 'ZIP CRC mismatch')
            members = [i for i in archive.infolist() if not i.is_dir()]
            require(len({i.filename for i in members}) == len(members), 'duplicate ZIP member')
            for item in members:
                require(not Path(item.filename).is_absolute() and '..' not in Path(item.filename).parts, 'unsafe ZIP path')
                require((ROOT / 'artifacts' / str(artifact_id) / item.filename).read_bytes() == archive.read(item), 'extraction mismatch')
        receipt_file = ROOT / 'artifacts' / str(artifact_id) / part / f'{part}.json'
        receipt = read_json(receipt_file)
        receipts[part] = receipt
        identity = receipt['identity']
        require(identity == {'head': SHA, 'tree': TREE, 'githubSha': SHA, 'githubRef': 'refs/heads/pro/successor-r0040-20261129',
            'githubEvent': 'push', 'runId': str(RUN), 'runAttempt': str(ATTEMPT)}, 'receipt subject mismatch')
        require(receipt['schema'] == 'salah-qualification-gate/1' and receipt['job'] == part, 'receipt kind mismatch')
        log_file = ROOT / 'logs' / f'job-{job_id}.log'
        log_bytes = log_file.read_bytes()
        lines = log_bytes.decode('utf-8-sig').splitlines()
        verdict_lines = [i + 1 for i, line in enumerate(lines) if line.endswith('VERDICT ' + receipt['verdict'])]
        require(len(verdict_lines) == 1, 'literal log verdict mismatch')
        require(any('GATE_SHA: ' + SHA in line for line in lines), 'job log exact head absent')
        require(any('SHA256 digest of uploaded artifact zip is ' + expected_hash in line for line in lines), 'upload log digest mismatch')
        require(any(f'actions/runs/{RUN}/artifacts/{artifact_id}' in line for line in lines), 'job/artifact association mismatch')
        artifact_rows.append({'part': part, 'artifactId': artifact_id, 'jobId': job_id, 'zipSha256': expected_hash,
            'zipBytes': len(data), 'memberCount': len(members), 'receiptSha256': digest(receipt_file.read_bytes()),
            'jobLogDecodedUtf8Sha256': digest(log_bytes), 'literalVerdict': receipt['verdict'],
            'jobLogVerdictLine': verdict_lines[0]})

    runner_dir = ROOT / 'artifacts' / str(PARTS['suites'][0]) / 'suites/runner'
    runner = read_json(runner_dir / 'results.json')
    suites = receipts['suites']
    require(runner['verdict'] == suites['runnerVerdict'] == suites['verdict'] == 'PASS_WITH_DECLARED_FAILURES (10)', 'runner verdict mismatch')
    require(runner['status'] == 'PASS_WITH_DECLARED_FAILURES' and suites['status'] == 'DECLARED' and suites['runnerExitCode'] == 3, 'runner status/exit mismatch')
    source = runner['identity']['source']
    require(source['head'] == SHA and source['tree'] == TREE and source['available'] and source['workingChanges'] == [], 'runner source mismatch')
    require(runner['sourceUnchanged'] is True and suites['sourceUnchanged'] is True, 'source changed during run')
    require(runner['setupErrors'] == suites['setupErrors'] == [], 'setup errors present')
    require(suites['acceptedHistory']['missing'] == [] and all(o['available'] for o in suites['acceptedHistory']['objects']), 'history unavailable')
    require(runner['notRunHistorical'] == {}, 'historical groups omitted')

    source_hashes = {}
    for path in sorted((ROOT / 'source').rglob('*')):
        if not path.is_file():
            continue
        p = str(path.relative_to(ROOT / 'source'))
        original = git('show', f'{SHA}:{p}')
        require(original == (ROOT / 'source' / p).read_bytes(), 'source snapshot mismatch: ' + p)
        source_hashes[p] = digest(original)
    require(source_hashes['tests/regression-population.json'] == runner['population']['sha256'], 'population manifest hash mismatch')
    require(source_hashes['tests/expected-failures.json'] == runner['ledger']['sha256'], 'ledger hash mismatch')
    require(source_hashes['tools/cp9/run_native_regressions.py'] == runner['identity']['runnerSha256'], 'runner hash mismatch')

    manifest = read_json(ROOT / 'source/tests/regression-population.json')
    def population_delta(base):
        before = json.loads(git('show', base + ':tests/regression-population.json'))
        delta = {'base': base, 'sections': {}}
        for section in ['nativeTestGlob', 'commands', 'modules', 'exclusions']:
            key = lambda value: value if isinstance(value, str) else value['name' if section == 'commands' else 'path']
            old = {key(v): v for v in before[section]}
            new = {key(v): v for v in manifest[section]}
            require(len(old) == len(before[section]) and len(new) == len(manifest[section]), 'duplicate registry identity')
            existing_order = [key(v) for v in manifest[section] if key(v) in old]
            record = {'beforeCount': len(old), 'afterCount': len(new),
                'added': [v for v in manifest[section] if key(v) not in old],
                'removed': [v for v in before[section] if key(v) not in new],
                'modified': [{'identity': k, 'before': old[k], 'after': new[k]} for k in old if k in new and old[k] != new[k]],
                'existingOrderPreserved': existing_order == [key(v) for v in before[section]]}
            require(not record['removed'] and record['existingOrderPreserved'], 'existing registry member/order lost: ' + section)
            if section != 'exclusions':
                require(not record['modified'], 'existing command/module/native registration changed: ' + section)
            delta['sections'][section] = record
        require(git('show', base + ':tests/expected-failures.json') == (ROOT / 'source/tests/expected-failures.json').read_bytes(), 'original exception ledger changed')
        delta['ledgerUnchanged'] = True
        return delta
    baseline_delta = population_delta('70c77f69191153cd6da2d63280936c67e8a1c3f6')
    parent_delta = population_delta(parent)
    require(git('show', parent + ':tests/regression-population.json') == (ROOT / 'source/tests/regression-population.json').read_bytes(), 'immediate-parent registry bytes changed')
    require(all(not section['added'] and not section['removed'] and not section['modified'] for section in parent_delta['sections'].values()), 'immediate-parent registration delta is nonempty')
    parent_delta['manifestByteIdentical'] = True
    changed_paths = git('diff', '--name-only', parent, SHA).decode().splitlines()
    program_paths = [path for path in changed_paths if path.startswith(('tools/', 'tests/', 'src/'))]
    program_changes = [{'path': path, 'beforeSha256': digest(git('show', parent + ':' + path)),
        'afterSha256': digest(git('show', SHA + ':' + path))} for path in program_paths]
    added_test_hashes = {p: digest(git('show', SHA + ':' + p)) for p in baseline_delta['sections']['nativeTestGlob']['added']}
    parsed = ast.parse((ROOT / 'source/tools/cp9/run_native_regressions.py').read_text())
    literals = {}
    for node in parsed.body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id in ('NAMED', 'SNAPSHOT_ONLY') for t in node.targets):
            literals[node.targets[0].id] = ast.literal_eval(node.value)
    python = runner['identity']['host']['pythonExecutable']
    output_dir = suites['runnerArgv'][suites['runnerArgv'].index('--output') + 1]
    expected_plan = [{'name': 'native-runner-contract', 'command': [python, '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_native_regression_runner.py', '-v']}]
    glob = sorted(p for p in tree_files if p.startswith('tests/') and p.count('/') == 1 and p.endswith('.test.cjs'))
    expected_plan.append({'name': 'native-test-glob', 'command': ['node', '--test', '--test-reporter=tap', '--test-concurrency=1', *glob]})
    require(set(glob) == set(manifest['nativeTestGlob']), 'exact native glob and registered membership differ')
    for filename in literals['NAMED']:
        argv = ['node', '--test-reporter=tap', 'tests/' + filename]
        if filename in literals['SNAPSHOT_ONLY']:
            argv.append('--cp8-snapshot-only')
        expected_plan.append({'name': Path(filename).stem, 'command': argv})
    for entry in manifest['commands']:
        expected_plan.append({'name': entry['name'], 'command': [a.replace('{python}', python).replace('{receipt}', output_dir) for a in entry['argv']]})
    require(expected_plan == runner['plannedCommands'], 'reported plan differs from exact registered population')
    rows = runner['commands']
    require([{'name': r['name'], 'command': r['command']} for r in rows] == expected_plan, 'executed population differs from exact plan')
    require(len(expected_plan) == len(rows) == len({r['name'] for r in rows}), 'population count mismatch')
    counts = dict(Counter(r['status'] for r in rows))
    require(set(counts) <= {'PASS', 'PASS_WITH_DECLARED_FAILURES'}, 'actual FAIL/INCOMPLETE or unrecognized group status present')
    require(all(r['execution']['state'] == 'exited' and r['setup']['status'] == 'READY' and r['output']['executionProven'] is True for r in rows), 'group execution incomplete')
    require(all(r['lifecycle'].count('terminal') == 1 and r['lifecycle'][-1] == 'terminal' for r in rows), 'missing terminal group')
    require(all((runner_dir / r['log']).is_file() for r in rows), 'group log missing')

    # Every declared setup hash is compared to the exact Git blob; no repository program is imported.
    input_hashes = {}
    history_blobs = {}
    ordered_evidence = []
    for row in rows:
        for item in row['setup']['files']:
            require(item['available'] is True, 'unavailable setup input: ' + item['path'])
            key = item['path']
            if key not in input_hashes:
                input_hashes[key] = digest(git('show', SHA + ':' + key))
            require(input_hashes[key] == item['sha256'], 'setup input differs from exact Git blob: ' + key)
        for item in row['setup']['history']:
            require(item['available'] is True, 'missing historical input: ' + item['locator'])
            key = item['locator']
            if key not in history_blobs:
                history_blobs[key] = git('rev-parse', key).decode().strip()
            require(history_blobs[key] == item['blob'], 'historical blob mismatch: ' + key)
        require(row['exitCode'] == row['execution']['returnCode'], 'group exit code mismatch')
        require(row['counts'] == row['output']['counts'], 'group/output count mismatch')
        log_bytes = (runner_dir / row['log']).read_bytes()
        log_text = log_bytes.decode('utf-8')
        if row['output']['format'] == 'tap':
            observed = {key: [int(x) for x in re.findall(r'^# ' + key + r' (\d+)$', log_text, re.M)]
                        for key in ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']}
            require(all(values == [row['counts'][key]] for key, values in observed.items()), 'TAP terminal counts disagree with raw log: ' + row['name'])
        if row['output']['format'] in ['unittest', 'unittest-cases']:
            terminals = [int(x) for x in re.findall(r'^Ran (\d+) tests? in ', log_text, re.M)]
            total = row['counts'].get('tests', sum(row['counts'].values()))
            require(terminals == [total], 'unittest terminal population disagrees with raw log: ' + row['name'])
        ordered_evidence.append({'name': row['name'], 'argv': row['command'], 'status': row['status'],
            'exitCode': row['exitCode'], 'outputFormat': row['output']['format'], 'counts': row['counts'],
            'setupInputCount': len(row['setup']['files']), 'historicalInputCount': len(row['setup']['history']),
            'log': row['log'], 'logSha256': digest(log_bytes)})

    ledger = read_json(ROOT / 'source/tests/expected-failures.json')
    by_id = {e['id']: e for e in ledger['entries']}
    require(sum(e['status'] == 'active' for e in ledger['entries']) == runner['ledger']['active'] == 13, 'active ledger count mismatch')
    require(runner['ledger']['declared'] == suites['declared'] == EXPECTED_DECLARED, 'declared ledger mismatch')
    ledger_totals = {key: sum(len(r['ledger'].get(key, [])) for r in rows) for key in ['expectedFail', 'declaredNotExecuted', 'declaredIncomplete', 'unexpectedFail', 'unexpectedNotExecuted', 'unexpectedPass', 'notExecuted', 'notAdjudicated']}
    require(ledger_totals == {'expectedFail': 4, 'declaredNotExecuted': 6, 'declaredIncomplete': 0, 'unexpectedFail': 0, 'unexpectedNotExecuted': 0, 'unexpectedPass': 0, 'notExecuted': 0, 'notAdjudicated': 0}, 'ledger reduction mismatch')
    ledger_hits = []
    for row in rows:
        for key, kind in [('expectedFail', 'case-fail'), ('declaredNotExecuted', 'case-not-executed')]:
            for hit in row['ledger'][key]:
                entry = by_id[hit['id']]
                require(entry['status'] == 'active' and entry['command'] == row['name'] and entry['case'] == hit['case'] and entry['kind'] == kind, 'declared case mismatch')
                log = runner_dir / row['log']
                if row['name'] == 'vendor-scientific':
                    log = runner_dir / 'scientific/scientific-js.log'
                lines = log.read_text().splitlines()
                case = entry['case'].removeprefix('scientific-js: ')
                case_lines = [i + 1 for i, s in enumerate(lines) if case in s]
                prefix_lines = [i + 1 for i, s in enumerate(lines) if entry['messagePrefix'] in s]
                require(case_lines and prefix_lines, 'declared case or exact prefix absent from retained log')
                if row['name'] == 'vendor-scientific':
                    anchors = [i for i, text in enumerate(lines) if re.match(r'^not ok \d+ - ', text) and case in text]
                    require(len(anchors) == 1, 'scientific failed case identity is ambiguous')
                    first = anchors[0]
                    end = next((i for i in range(first + 1, len(lines)) if re.match(r'^(?:# Subtest:|(?:not )?ok \d+ - )', lines[i])), len(lines))
                    require(any(entry['messagePrefix'] in text for text in lines[first:end]), 'scientific prefix outside its actual failed-case block')
                    matching_prefixes = [i + 1 for i in range(first, end) if entry['messagePrefix'] in lines[i]]
                else:
                    matching_prefixes = [i + 1 for i, text in enumerate(lines) if case in text and entry['messagePrefix'] in text]
                    require(matching_prefixes, 'declared case and message not on the same retained case line')
                ledger_hits.append({'id': entry['id'], 'command': entry['command'], 'case': entry['case'], 'kind': kind,
                    'messagePrefix': entry['messagePrefix'], 'log': str(log.relative_to(ROOT)), 'caseLines': case_lines,
                    'matchingPrefixLines': matching_prefixes})
    require(sorted(h['id'] for h in ledger_hits) == EXPECTED_DECLARED, 'declared log evidence incomplete')
    require(suites['capabilities'] == {'symlink-unavailable': False}, 'host capability mismatch')
    require({e['id'] for e in suites['conditionalEntries']} == {'R28-L12', 'R28-L14', 'R28-L17'} and all(e['conditionHolds'] is False for e in suites['conditionalEntries']), 'conditional ledger changed')
    partitions = {}
    for key in ['J2', 'J3']:
        group = [r for r in rows if ((r['command'][0] == python or Path(r['command'][0]).name.startswith('python')) == (key == 'J3'))]
        declared = sorted({h['id'] for r in group for k in ['expectedFail', 'declaredNotExecuted'] for h in r['ledger'][k]})
        group_counts = dict(Counter(r['status'] for r in group))
        verdict = f'PASS_WITH_DECLARED_FAILURES ({len(declared)})' if declared else 'PASS'
        require(len(group) == suites['jobs'][key]['commands'], 'partition count mismatch')
        require(declared == suites['jobs'][key]['declared'], 'partition ledger mismatch')
        require(suites['jobs'][key]['verdict'] == verdict, 'partition verdict mismatch')
        require(suites['jobs'][key]['status'] == ('DECLARED' if declared else 'PASS'), 'partition status mismatch')
        require(suites['jobs'][key]['notPass'] == [{'name': r['name'], 'status': r['status'], 'reason': r.get('reason'), 'unexpected': {}} for r in group if r['status'] != 'PASS'], 'partition exception census mismatch')
        partitions[key] = {'orderedCommands': [r['name'] for r in group], 'counts': group_counts, 'declared': declared, 'verdict': verdict}
    declared_groups = {entry['command'] for entry in ledger['entries'] if entry['id'] in EXPECTED_DECLARED}
    require({r['name'] for r in rows if r['status'] == 'PASS_WITH_DECLARED_FAILURES'} == declared_groups, 'declared group census differs from source ledger')
    require(counts.get('PASS', 0) == len(expected_plan) - len(declared_groups), 'derived PASS group census mismatch')
    admission = next(r for r in rows if r['name'] == 'r0040-capability-admission')
    require(admission['status'] == 'PASS' and admission['counts'] == {'tests': 7, 'pass': 7, 'fail': 0, 'cancelled': 0, 'skipped': 0, 'todo': 0}, 'capability admission result mismatch')
    native = next(r for r in rows if r['name'] == 'native-test-glob')
    native_text = (runner_dir / native['log']).read_text()
    specific = {}
    caller_source = (ROOT / 'source/tests/r0040-caller-contract.test.cjs').read_text()
    caller_titles = re.findall(r"^test\('([^']+)'", caller_source, re.M)
    anchors = []
    for title in (caller_titles[0], caller_titles[-1]):
        matches = list(re.finditer(r'^(?:not )?ok (\d+) - ' + re.escape(title) + r'$', native_text, re.M))
        require(len(matches) == 1, 'caller source/log range anchor ambiguous')
        anchors.append(matches[0])
    require(anchors[0].start() <= anchors[1].start(), 'caller source/log range reversed')
    caller_lines = re.findall(r'^(?:not )?ok \d+ - .+$', native_text[anchors[0].start():anchors[1].end()], re.M)
    require(all(line.startswith('ok ') and ' # TODO' not in line and ' # SKIP' not in line for line in caller_lines), 'caller range contains failing or unexecuted case')
    specific['caller'] = {'source': 'tests/r0040-caller-contract.test.cjs', 'actualPassedTopLevelCases': len(caller_lines),
        'firstResultLine': anchors[0].group(0), 'lastResultLine': anchors[1].group(0),
        'basis': 'Exact source first/last static test titles delimit the contiguous file results in the sorted native glob with --test-concurrency=1.'}
    health_title = re.findall(r"^test\('([^']+)'", (ROOT / 'source/tests/r0040-health-fixture-receiving.test.cjs').read_text(), re.M)
    require(len(health_title) == 1, 'health source parent title ambiguity')
    health_start = list(re.finditer(r'^# Subtest: ' + re.escape(health_title[0]) + '$', native_text, re.M))
    health_end = list(re.finditer(r'^ok \d+ - ' + re.escape(health_title[0]) + '$', native_text, re.M))
    require(len(health_start) == len(health_end) == 1 and health_start[0].start() < health_end[0].start(), 'health source/log block ambiguity')
    health_block = native_text[health_start[0].start():health_end[0].end()]
    health_lines = re.findall(r'^\s*(?:not )?ok \d+ - .+$', health_block, re.M)
    require(all(line.lstrip().startswith('ok ') and ' # TODO' not in line and ' # SKIP' not in line for line in health_lines), 'health block contains failing or unexecuted case')
    specific['healthFixture'] = {'source': 'tests/r0040-health-fixture-receiving.test.cjs', 'passedCasesIncludingParent': len(health_lines), 'passedSubtests': len(health_lines) - 1,
        'parentResultLine': health_end[0].group(0), 'scope': 'Exact source/body/route-declaration receiving controls only; no peer program, browser or canonical admission was executed by this file.'}
    capture_path = 'tests/r0040-capture-timing.test.cjs'
    require(glob[glob.index(capture_path) + 1] == 'tests/r0040-health-fixture-receiving.test.cjs', 'capture/health file ordering changed')
    capture_source = (ROOT / 'source' / capture_path).read_text()
    first_title = re.findall(r"^test\('([^']+)'", capture_source, re.M)[0]
    capture_start = list(re.finditer(r'^(?:not )?ok \d+ - ' + re.escape(first_title) + '$', native_text, re.M))
    require(len(capture_start) == 1 and capture_start[0].start() < health_start[0].start(), 'capture range anchors are ambiguous')
    capture_block = native_text[capture_start[0].start():health_start[0].start()]
    capture_lines = re.findall(r'^(?:not )?ok \d+ - .+$', capture_block, re.M)
    require(all(line.startswith('ok ') and ' # TODO' not in line and ' # SKIP' not in line for line in capture_lines), 'capture range contains failing or unexecuted cases')
    new_first = 'dense own page-frame and claim rows retain the complete positive association'
    following_old = 'CLI preserves a rejected bigint page observation without losing its JSON receipt'
    require("test('" + new_first + "'" in capture_source, 'new source control boundary missing')
    require("for(const failure of ['bigint','cycle'])" in capture_source, 'old CLI source boundary changed')
    added_start = list(re.finditer(r'^(?:not )?ok \d+ - ' + re.escape(new_first) + '$', capture_block, re.M))
    added_end = list(re.finditer(r'^# Subtest: ' + re.escape(following_old) + '$', capture_block, re.M))
    require(len(added_start) == len(added_end) == 1 and added_start[0].start() < added_end[0].start(), 'new capture-control block ambiguous')
    added_lines = re.findall(r'^(?:not )?ok \d+ - .+$', capture_block[added_start[0].start():added_end[0].start()], re.M)
    require(new_first not in git('show', parent + ':' + capture_path).decode(), 'CS1 block was not newly added at this source')
    specific['captureTiming'] = {'source': capture_path, 'actualPassedTopLevelCases': len(capture_lines),
        'newCs1PassedCases': len(added_lines), 'retainedEarlierPassedCases': len(capture_lines) - len(added_lines),
        'firstResultLine': capture_lines[0], 'lastResultLine': capture_lines[-1], 'newCs1ResultLines': added_lines,
        'basis': 'Exact source file ordering and test-title boundaries delimit current capture controls and its newly added CS1 block in the retained native TAP.',
        'scope': 'Source-only synthetic acquisition/page-boundary controls; point-PNG diagnostic ceiling is not promoted to native qualification.'}
    pure = next(r for r in rows if r['name'] == 'r0040-pidfd-retention-unit')
    specific['pidfdRetentionUnit'] = {'status': pure['status'], 'counts': pure['counts'], 'exitCode': pure['exitCode'],
        'scope': 'Pure mocked process/PIDfd boundary unit controls; separate real Linux process workflow evidence is not received here.'}
    specific['v1LoopbackGuard'] = [line for line in native_text.splitlines() if re.match(r'^ok \d+ - V1I-03 the Node guard allows loopback ', line)]
    require(len(specific['v1LoopbackGuard']) == 1, 'loopback case did not pass exactly once')
    parity = receipts['parity']
    require(parity['verdict'] == 'PASS' and parity['statusPorcelain'] == [] and parity['diffExitCode'] == 0, 'parity result mismatch')
    require(len(parity['builds']) == 2 and all(b['exitCode'] == 0 and b['report']['written'] == 0 and b['report']['removed'] == 0 and b['report']['unchanged'] == 117 for b in parity['builds']), 'parity build mismatch')
    require(receipts['v1']['verdict'] == 'PASS' and all(c['exitCode'] == 0 for c in receipts['v1']['checks']), 'V1 result mismatch')
    pins = receipts['pins']
    require(pins['verdict'] == 'PASS' and pins['docsReceipt']['errors'] == pins['installerPins']['errors'] == pins['installerPins']['declaredDivergence'] == [], 'pin result mismatch')
    require(all(r['equal'] for r in pins['docsReceipt']['rows']) and all(r['state'] == 'equal' for r in pins['installerPins']['rows']), 'pin values differ')

    manifest_files = []
    for top in ['archives', 'artifacts', 'logs', 'source']:
        for path in sorted((ROOT / top).rglob('*')):
            if path.is_file():
                manifest_files.append({'path': str(path.relative_to(ROOT)), 'bytes': path.stat().st_size, 'sha256': digest(path.read_bytes())})
    for name in ['run.json', 'jobs.json', 'artifacts.json', 'attempt-1-jobs.json', 'parts.json', 'verify_receipt.py', 'receiver-diagnostics.json']:
        path = ROOT / name
        manifest_files.append({'path': name, 'bytes': path.stat().st_size, 'sha256': digest(path.read_bytes())})
    hashes = {'algorithm': 'sha256', 'files': manifest_files}
    (ROOT / 'SHA256SUMS.json').write_text(json.dumps(hashes, indent=2) + '\n')
    result = {'schema': 'r0040-exact-source-qualification-receiving/2', 'source': {'commit': SHA, 'tree': TREE, 'parent': parent},
        'run': {'id': RUN, 'attempt': ATTEMPT, 'event': 'push', 'branch': 'pro/successor-r0040-20261129', 'status': run['status'], 'conclusion': run['conclusion'], 'url': run['html_url']},
        'literalRunnerVerdict': runner['verdict'], 'runnerExitCode': suites['runnerExitCode'], 'population': {'planned': len(expected_plan), 'executed': len(rows), 'counts': {**counts, 'FAIL': 0, 'INCOMPLETE': 0},
            'independentlyReconstructedFromPinnedSource': True, 'instrumentGroups': 1, 'nativeGlobGroups': 1, 'namedGroups': len(literals['NAMED']), 'manifestGroups': len(manifest['commands']),
            'nativeGlobFiles': len(glob), 'manifestModules': len(manifest['modules']), 'manifestExclusions': len(manifest['exclusions'])},
        'setupErrors': [], 'sourceUnchanged': True, 'allGroupsExited': True, 'allGroupsReady': True, 'host': runner['identity']['host'],
        'parity': receipts['parity'], 'v1': receipts['v1'], 'pins': receipts['pins'],
        'baselineRegistrationComparison': baseline_delta, 'parentRegistrationComparison': parent_delta, 'sourceChangesFromParent': {'changedPaths': changed_paths, 'projectProgramChanges': program_changes}, 'addedTestHashes': added_test_hashes,
        'nativeGlob': {'counts': next(r['counts'] for r in rows if r['name'] == 'native-test-glob'), 'status': next(r['status'] for r in rows if r['name'] == 'native-test-glob')},
        'sourceSpecificControlObservations': specific, 'ledgerTotals': ledger_totals, 'declaredEntries': sorted(ledger_hits, key=lambda e: e['id']), 'conditionalEntries': suites['conditionalEntries'],
        'jobPartitions': suites['jobs'], 'independentlyDerivedPartitions': partitions, 'orderedCommandEvidence': ordered_evidence, 'exactGitSetupInputHashes': input_hashes, 'historicalBlobIdentities': history_blobs, 'capabilityAdmission': {'status': admission['status'], 'counts': admission['counts']},
        'selectionRecord': {'query': 'case-insensitive basename SELECTION.json in exact recursive Git tree', 'matches': selection_files, 'absent': True},
        'sourceHashes': source_hashes, 'artifacts': artifact_rows,
        'runnerResultsSha256': digest((runner_dir / 'results.json').read_bytes()), 'hashManifestSha256': digest((ROOT / 'SHA256SUMS.json').read_bytes()), 'hashedFiles': len(manifest_files),
        'baselineContext': {'commit': '70c77f69191153cd6da2d63280936c67e8a1c3f6', 'runId': 46214420078, 'verdict': 'PASS_WITH_DECLARED_FAILURES (10)', 'population': 87, 'PASS': 82, 'declaredGroups': 5, 'FAIL': 0, 'basis': 'Prior receiving is method orientation only; no result is transferred. Current results are reduced independently from this attempt.'},
        'historicalCs1Context': {'basis': 'Published diagnosis and correction-review snapshots, byte-matched to this Git source; the receiver did not run their probes or import their verdict as hosted evidence.', 'originalSubject': 'ded80791c548ebd19c4e9700a90b656791887192', 'originalCaptureSha256': '9594b7b4c58fe6c99349666efbcf7afa4f8fdfce3e28b4b74b27c794af4e866a', 'originalIndependentProbe': {'exitCode': 2, 'cases': 8, 'passControls': 4, 'failingRejectionExpectations': 4}, 'defect': 'Sparse rows and dense duplicate row IDs could leave selected images unmatched while diagnostic cadence remained eligible at 30 ms and 3000 ms.', 'attribution': 'Capture admission and point-PNG diagnostic association; genuine browser transport reachability and product defects were not established.', 'ceiling': 'Every original capture probe retained nativeScoredPackEligible:false and evidenceScope:point-png-diagnostic; historical RED remains unchanged.'},
        'receiverLocalDiagnosticSummary': {'file': 'receiver-diagnostics.json', 'sha256': digest((ROOT / 'receiver-diagnostics.json').read_bytes()), 'events': read_json(ROOT / 'receiver-diagnostics.json')['events'], 'scope': 'Receiving-only observations for this source; earlier receiving diagnostics are not attributed to this attempt.'},
        'reviewerContext': {'agent': '/root/receive_successor_gate', 'sameReceiverAsPriorAttempts': True, 'inheritedParentContext': True, 'boundary': 'New immutable-source receiving commission in continuing child context; prior child compaction was disclosed in earlier receiving. No current-source verdict inherited and no controller custody mutation.'},
        'verificationLimits': ['This is independent receiving and reduction of this exact successor attempt 1; the receiving reviewer launched no workflow or test.',
            'ZIP hashes match the downloaded bytes, API metadata and originating job logs. Job log hashes cover the connector-decoded UTF-8 text, not a raw GitHub log archive.',
            'Source unchanged is the runner and parity receipt observation, corroborated by exact pinned commit/tree and source hashes; it is not new local execution.',
            'The population is derived from exact registered command groups, not a count of distinct individual test assertions. Four declared failing cases and six declared unexecuted cases remain.',
            'Linux-only controls and native/browser/media acquisition recipes remain explicit exclusions from this portable population.',
            'V1 Pages check is inclusion preflight only; deployment was not checked.',
            'No product, physical, human, renderer-selection, deployment, merge, or closure acceptance is authorized by this receipt.']}
    (ROOT / 'receipt.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'verified': True, 'literalVerdict': result['literalRunnerVerdict'], 'counts': result['population']['counts'], 'ledgerTotals': ledger_totals,
        'hashedFiles': len(manifest_files), 'receiptSha256': digest((ROOT / 'receipt.json').read_bytes()), 'hashManifestSha256': result['hashManifestSha256']}))

if __name__ == '__main__':
    main()
