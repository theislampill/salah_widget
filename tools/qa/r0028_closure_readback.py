#!/usr/bin/env python3
"""Read only indexed certificate, PR and Git records with gh. Exit nonzero on any missing or mismatched binding."""
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
REPO = 'theislampill/salah_widget'
DELIVERIES = 'Merged delivery of the FINAL-DELIVERED certificates'
WITNESSES = 'Proposed G-14 certificate scope witnesses'
OID = r'([0-9a-f]{7,40})(?:…|\.\.\.)?'
FULL = r'[0-9a-f]{40}'
# Facts about the original Source paragraphs. Other omissions fail closed.
OMISSIONS = {109: {'tree'}, 122: {'head', 'tree'}, 152: {'tree'}}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def table(text, heading):
    section = text.split('\n## ' + heading + '\n', 1)
    require(len(section) == 2, 'missing section ' + heading)
    lines = [line for line in section[1].split('\n## ', 1)[0].splitlines() if line.lstrip().startswith('|')]
    require(len(lines) >= 2, 'missing table ' + heading)
    rows = []
    for line in (lines[0], *lines[2:]):
        require(line.startswith('| ') and line.endswith(' |'), 'malformed row in ' + heading)
        cells = line[2:-2].split(' | ')
        if rows and 'Certificate excerpt' in rows[0] and len(cells) > len(rows[0]):
            i = rows[0].index('Certificate excerpt')
            end = i + 1 + len(cells) - len(rows[0])
            cells[i:end] = [' | '.join(cells[i:end])]
        rows.append(cells)
    require(re.fullmatch(r'\|(?:-+\|)+', lines[1]) and all(len(row) == len(rows[0]) for row in rows),
            'invalid table ' + heading)
    return [dict(zip(rows[0], row)) for row in rows[1:]]


def github(resource):
    proc = subprocess.run(['gh', 'api', 'repos/' + REPO + '/' + resource], capture_output=True,
                          text=True, encoding='utf-8', timeout=60, check=True)
    return json.loads(proc.stdout)


def source_records(body):
    start = re.search(r'(?im)^\*\*Source\.\*\*', body)
    require(start, 'missing certificate Source')
    section = re.split(r'(?m)^\*\*|^#{1,6}\s', body[start.end():], maxsplit=1)[0].strip()
    records = {}

    def add(number, fields):
        require(number not in records, 'duplicate Source PR ' + str(number))
        records[number] = fields

    for match in re.finditer(r'(?m)^\|\s*(\d+)\s*\|([^\n]+)\|\s*$', section):
        cells = match[2].split('|')
        require(len(cells) == 4, 'malformed Source table row')
        values = []
        for cell in cells[1:]:
            oid = re.fullmatch(r'`?' + OID + r'`?', cell.strip())
            require(oid, 'malformed Source table object')
            values.append(oid[1])
        add(int(match[1]), dict(zip(('head', 'main', 'tree'), values)))

    # One prose record per PR. Continuation lines belong to that record; never borrow
    # a matching object from a neighbouring PR, another section or an evidence link.
    starts = list(re.finditer(r'(?im)^(?:-\s*(?:Slice \d+:\s*)?)?Pull request\s+(\d+)\b', section))
    for i, start in enumerate(starts):
        prose = section[start.end():starts[i + 1].start() if i + 1 < len(starts) else len(section)]
        prose = ' '.join(prose.replace('`', '').split())
        main = re.search(r'\bmain\s+' + OID + r'\b', prose, re.I)
        require(main, 'missing Source main for PR ' + start[1])
        fields = {'main': main[1]}
        before = prose[:main.start()]
        head = re.search(r'(?:\bmerged head|\bto)\s+' + OID + r'\b', before, re.I)
        if not head:
            head = re.search(r'\bhead\s+' + OID + r'\b', before, re.I)
        if head:
            fields['head'] = head[1]
        reviewed = re.search(r'\breviewed(?: head)?\s+' + OID + r'\b', before, re.I)
        if reviewed and head and reviewed[1] != head[1]:
            fields['reviewed'] = reviewed[1]
        tree = re.match(r'\s*,\s*tree\s+' + OID + r'\b', prose[main.end():], re.I)
        if tree:
            fields['tree'] = tree[1]
        add(int(start[1]), fields)
    require(records, 'empty certificate Source')
    return records


def indexed_delivery(row):
    pr_field = row['Pull request(s) and reviewed head']
    number = re.match(r'#(\d+)\b', pr_field)
    heads = re.findall(r'`([0-9a-f]{7,40})`', pr_field)
    require(number and 1 <= len(heads) <= 2, 'invalid indexed PR/head')
    values = {'head': heads[-1], 'main': row['Main commit'].strip('`'),
              'tree': row['Tree of the main commit'].strip('`')}
    require(all(re.fullmatch(FULL, value) for value in values.values()), 'index requires full merge, head and tree')
    if len(heads) == 2:
        values['reviewed'] = heads[0]
    return int(number[1]), values


def verify_delivery(number, source, index, fetch):
    missing = {key for key in ('head', 'tree') if key not in source}
    require(missing == OMISSIONS.get(number, set()), 'unexpected Source omissions')
    require(('reviewed' in source) == ('reviewed' in index), 'distinct reviewed head not accounted for')
    statuses = {}
    for key in ('main', 'head', 'tree'):
        if key in missing:
            statuses[key] = 'GIT_ONLY'
        else:
            require(index[key].startswith(source[key]), 'Source ' + key + ' mismatch')
            statuses[key] = 'FULL' if len(source[key]) == 40 else 'PREFIX'
    if 'reviewed' in source:
        short = min(source['reviewed'], index['reviewed'], key=len)
        full = fetch('commits/' + short)['sha']
        require(re.fullmatch(FULL, full) and full.startswith(index['reviewed']) and full.startswith(source['reviewed']),
                'distinct reviewed head mismatch')
    pr = fetch('pulls/' + str(number))
    require(pr['number'] == number and pr['merged'] is True and pr['base']['ref'] == 'main', 'PR is not merged to main')
    require(pr['head']['sha'] == index['head'] and pr['merge_commit_sha'] == index['main'], 'PR delivery mismatch')
    commit = fetch('git/commits/' + index['main'])
    require(commit['sha'] == index['main'] and commit['tree']['sha'] == index['tree'], 'Git merge/tree mismatch')
    parents = commit['parents']
    require(len(parents) == 2 and parents[1]['sha'] == index['head'], 'Git merged head is not second parent')
    return statuses


def verify_comment(row, record):
    require(str(record['id']) == row['Comment'] and
            record['issue_url'] == 'https://api.github.com/repos/' + REPO + '/issues/' + row['Issue'][1:],
            'comment identity mismatch')
    marker = row['Marker'].strip('`')
    line = record['body'].splitlines()[0]
    require(marker and line.startswith(marker), 'first-line marker mismatch')
    bound = row.get('Bound commit', '-')
    if bound != '-':
        require(re.fullmatch(FULL, bound) and re.match(re.escape(marker + bound) + r'(?![a-zA-Z0-9])', line),
                'first-line commit mismatch')
    if row['Kind'] == 'FINAL':
        require(bound != '-', 'FINAL bound commit missing')
    if row['Kind'] == 'FINAL-DELIVERED':
        require(marker == '<!-- ' + row['WO'] + '-FINAL-CERTIFICATE -->' and line == marker,
                'delivered final marker mismatch')


def verify(text, fetch=github):
    certificates = table(text, 'Certificates')
    rows = certificates + table(text, 'Withdrawals, corrections and reopenings')
    witnesses = {}
    for row in table(text, WITNESSES):
        group = witnesses.setdefault(row['WO'], {})
        mode = row['Disposition']
        require(mode in ('SUPERSEDED', 'RETAINED-BOUNDED') and mode not in group, 'invalid or duplicate scope witness')
        group[mode] = row
    deliveries = {}
    for row in table(text, DELIVERIES):
        number, values = indexed_delivery(row)
        group = deliveries.setdefault(row['WO'], {})
        require(number not in group, 'duplicate indexed delivery')
        group[number] = values
    delivered = {row['WO'] for row in certificates if row['Kind'] == 'FINAL-DELIVERED'}
    require(set(deliveries) == delivered and delivered <= set(witnesses), 'final/delivery/scope coverage mismatch')
    results = []
    failures = []
    for row in rows:
        result = {key: row[key] for key in ('WO', 'Issue', 'Kind', 'Comment')}
        try:
            record = fetch('issues/comments/' + row['Comment'])
            verify_comment(row, record)
            if row['Kind'] in ('FINAL', 'FINAL-DELIVERED') and row['WO'] in witnesses:
                for witness in witnesses[row['WO']].values():
                    excerpt = witness['Certificate excerpt']
                    require(row['Comment'] == witness['Final comment'] and excerpt.startswith('`` ') and
                            excerpt.endswith(' ``') and excerpt[3:-3].strip() and excerpt[3:-3] in record['body'],
                            'certificate scope witness mismatch')
            if row['Kind'] == 'FINAL-DELIVERED':
                source = source_records(record['body'])
                indexed = deliveries[row['WO']]
                require(source.keys() == indexed.keys(), 'Source PR set differs from index')
                result['deliveries'] = {str(n): verify_delivery(n, fields, indexed[n], fetch) for n, fields in source.items()}
        except (ValueError, TypeError, IndexError, KeyError, OSError, subprocess.SubprocessError) as exc:
            result['error'] = str(exc)
            failures.append(row['Comment'])
        results.append(result)
    return {'comments': len(results), 'readbacks': results, 'failures': failures}


def main():
    result = verify((ROOT / 'docs/state-contracts/CLOSURE_INDEX.md').read_text(encoding='utf-8'))
    print(json.dumps(result, indent=2))
    return 1 if result['failures'] else 0


if __name__ == '__main__':
    sys.exit(main())
