"""Verify (or deliberately update) the independent inventory of expected scientific tests.

R0028, owner decision 2026-12-01 ("Yes, build both"): the vendor scientific command is
compared with tests/scientific-inventory.json, a maintained list of every expected test
identity. Membership is observed from an actual run of tools/cp9/run_scientific_regressions.py
(the node:test identity reporter's records, cross-checked against the TAP of the same run, and
the verbose unittest identities), never from discovery alone.

  python tools/cp9/scientific_inventory.py --run                  # run the suites, then verify
  python tools/cp9/scientific_inventory.py --results <dir>        # verify an existing producer receipt
  python tools/cp9/scientific_inventory.py --run --write --reason "<why>"

A missing, extra or duplicated identity and a changed skip status each print a FAIL line naming
the identity; a rename prints missing, extra and a "renamed test?" pairing. --results checks the
identity-record digest and membership only: unlike the registered runner adapter it does not
verify the child log digests, the viewer-build outcome or the producer invocation token. --write refuses unless the vendor tree digest changed or a
reason is given, prints the diff and preserves every retained entry's policy.
"""
from pathlib import Path
import argparse
import difflib
import hashlib
import json
import runpy
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INVENTORY = 'tests/scientific-inventory.json'
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import run_native_regressions as runner  # noqa: E402  (same directory; the runner owns the comparison)


def observe(results):
    """Observed membership and the vendor digest from one producer receipt directory."""
    receipt = json.loads((results / 'results.json').read_text(encoding='utf-8'))
    rows = {row['name']: row for row in receipt['commands']}
    problems = []
    identities = (results / 'scientific-js.identities.jsonl').read_bytes()
    if hashlib.sha256(identities).hexdigest() != rows['scientific-js'].get('identitiesSha256'):
        problems.append('scientific-js identity records differ from the receipt')
    tap = runner.decode_command_log((results / 'scientific-js.log').read_bytes())
    javascript, found = runner.scientific_js_membership(identities.decode('utf-8'), tap)
    problems += found
    python_log = runner.decode_command_log((results / 'scientific-python.log').read_bytes())
    python_output = runner.classify_extended(python_log, 'unittest-cases', {})
    if not python_output['complete']:
        problems.append('scientific-python log incomplete: ' + python_output['reason'])
    python, found = runner.scientific_python_membership(python_output['cases'])
    problems += found
    return receipt, {'javascript': javascript, 'python': python}, problems


def entry_for(side, item, previous):
    if side == 'javascript':
        entry = {'file': item['file'], 'path': item['path']}
    else:
        module, cls, method = item['id'].rsplit('.', 2)
        entry = {'module': module, 'class': cls, 'method': method}
    old = previous.get(item['id'])
    policy = {key: old[key] for key in ('expect', 'skipWhen', 'skipReason') if key in old} if old else \
        {'expect': 'run' if item['status'] == 'run' else item['status']}
    return {**entry, **policy}


def dump(inventory):
    """One entry per line so every membership change is one reviewable diff line."""
    head = {key: value for key, value in inventory.items() if key not in ('javascript', 'python')}
    lines = ['{']
    lines += ['  ' + json.dumps(key) + ': ' + json.dumps(value, ensure_ascii=False) + ',' for key, value in head.items()]
    for index, side in enumerate(('javascript', 'python')):
        lines.append('  ' + json.dumps(side) + ': [')
        entries = inventory[side]
        lines += ['    ' + json.dumps(entry, ensure_ascii=False) + (',' if number < len(entries) - 1 else '')
                  for number, entry in enumerate(entries)]
        lines.append('  ]' + (',' if index == 0 else ''))
    lines.append('}')
    return '\n'.join(lines) + '\n'


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--root', type=Path, default=ROOT, help='tree whose vendor/real-sky is run (default: this repository)')
    parser.add_argument('--inventory', type=Path, default=ROOT / INVENTORY)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--results', type=Path, help='existing run_scientific_regressions.py receipt directory')
    source.add_argument('--run', action='store_true', help='run the scientific suites into a fresh directory first')
    parser.add_argument('--output', type=Path, help='fresh receipt directory for --run (default: a new temporary directory)')
    parser.add_argument('--write', action='store_true', help='rewrite the inventory from the observed run (reviewable)')
    parser.add_argument('--reason', help='required for --write unless the vendor tree digest changed')
    args = parser.parse_args(argv)

    results = args.results
    if args.run:
        results = args.output or Path(tempfile.mkdtemp(prefix='scientific-inventory-')) / 'scientific'
        producer = runpy.run_path(str(HERE / 'run_scientific_regressions.py'))
        producer['run'](args.root.resolve(), results)
        print('RESULTS', results.resolve(), flush=True)
    receipt, observed, problems = observe(results)
    with tempfile.TemporaryDirectory(prefix='scientific-capabilities-') as probe:
        capabilities = runner.probe_capabilities(Path(probe))
    vendor = receipt.get('vendorTreeSha256')
    try:
        current = json.loads(args.inventory.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        current = None
    print('OBSERVED javascript', len(observed['javascript']), 'python', len(observed['python']),
          'skips', sum(item['status'] != 'run' for side in observed.values() for item in side),
          'capabilities', json.dumps(capabilities, sort_keys=True))

    if args.write:
        counts = {}
        for side in observed.values():
            for item in side:
                counts[item['id']] = counts.get(item['id'], 0) + 1
        refusals = list(problems) + ['duplicated identity cannot be inventoried: ' + key
                                     for key, count in counts.items() if count > 1]
        if receipt.get('oracleUnchanged') is not True:
            refusals.append('vendor tree changed during the run')
        if current is not None and current.get('vendorTreeSha256') == vendor and not args.reason:
            refusals.append('vendor tree digest unchanged: pass --reason to rewrite the inventory deliberately')
        for refusal in refusals:
            print('REFUSED', refusal)
        if refusals:
            return 2
        previous = {}
        for side in ('javascript', 'python'):
            for entry in (current or {}).get(side, []):
                key = runner.scientific_inventory_key(side, entry)
                if key is not None:
                    previous[key] = entry
        inventory = {'schema': runner.SCIENTIFIC_INVENTORY_SCHEMA, 'vendorTree': 'vendor/real-sky',
                     'vendorTreeSha256': vendor,
                     'producer': 'tools/cp9/run_scientific_regressions.py',
                     'reason': args.reason or 'vendor tree digest changed',
                     'policy': ('expect: run|skip|todo. skipWhen names a runner host condition (tests/expected-failures.json '
                                'conditions): the test must be skipped exactly when that condition holds and run otherwise.'),
                     'javascript': [entry_for('javascript', item, previous) for item in observed['javascript']],
                     'python': [entry_for('python', item, previous) for item in observed['python']]}
        old_text = dump(current) if isinstance(current, dict) and 'javascript' in current else ''
        new_text = dump(inventory)
        sys.stdout.writelines(difflib.unified_diff(old_text.splitlines(True), new_text.splitlines(True),
                                                   str(args.inventory) + ' (before)', str(args.inventory) + ' (after)'))
        args.inventory.write_bytes(new_text.encode('utf-8'))
        print('WROTE', args.inventory, 'javascript', len(inventory['javascript']), 'python', len(inventory['python']))
        return 0

    if current is None:
        problems.append('inventory unreadable: ' + str(args.inventory))
    else:
        problems += runner.compare_scientific_inventory(current, observed, vendor, capabilities)
    for problem in problems:
        print('FAIL', problem)
    if problems:
        return 1
    print('PASS inventory reconciles with the observed run: javascript', len(observed['javascript']),
          'python', len(observed['python']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
