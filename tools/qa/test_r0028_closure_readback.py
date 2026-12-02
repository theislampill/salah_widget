"""Offline, synthetic controls for both certificate shapes and Source/Git readback."""
from copy import deepcopy
import unittest

from r0028_closure_readback import source_records, verify, verify_comment, verify_delivery

HEAD, MAIN, TREE, OTHER = (c * 40 for c in 'abcd')
COMMENT = '50000001'
ROW = {'WO': 'R9000', 'Kind': 'FINAL-DELIVERED', 'Comment': COMMENT, 'Issue': '#123',
       'Marker': '`<!-- R9000-FINAL-CERTIFICATE -->`', 'Bound commit': '-'}
MARKER = ROW['Marker'].strip('`')
SOURCE = f'**Source.** Pull request 101, reviewed head `{HEAD}` → main `{MAIN}`, tree `{TREE}`.\n'
LIMIT = 'Retains its recorded limit.'
BODY = MARKER + '\n\n' + SOURCE + '\n**Scope.** ' + LIMIT
INDEX = f'''
## Certificates

| WO | Issue | Kind | Comment | Marker | Bound commit | Contract |
|---|---|---|---|---|---|---|
| R9000 | #123 | FINAL-DELIVERED | {COMMENT} | `{MARKER}` | - | docs/state-contracts/R9000.md |

## Withdrawals, corrections and reopenings

| WO | Issue | Kind | Comment | Marker | Effect |
|---|---|---|---|---|---|

## Merged delivery of the FINAL-DELIVERED certificates

| WO | Pull request(s) and reviewed head | Main commit | Tree of the main commit |
|---|---|---|---|
| R9000 | #101 `{HEAD}` | `{MAIN}` | `{TREE}` |

## Proposed G-14 certificate scope witnesses

| WO | Final comment | Disposition | Certificate excerpt |
|---|---|---|---|
| R9000 | {COMMENT} | RETAINED-BOUNDED | `` {LIMIT} `` |
'''


def data():
    return {
        'issues/comments/' + COMMENT: {'id': int(COMMENT), 'body': BODY,
                                       'issue_url': 'https://api.github.com/repos/theislampill/salah_widget/issues/123'},
        'pulls/101': {'number': 101, 'merged': True, 'base': {'ref': 'main'},
                      'head': {'sha': HEAD}, 'merge_commit_sha': MAIN},
        'git/commits/' + MAIN: {'sha': MAIN, 'tree': {'sha': TREE}, 'parents': [{'sha': OTHER}, {'sha': HEAD}]},
    }


class Readback(unittest.TestCase):
    def test_healthy_and_mismatched_deliveries(self):
        records = data()
        healthy = verify(INDEX, records.__getitem__)
        self.assertEqual(healthy['failures'], [])
        self.assertEqual(healthy['readbacks'][0]['deliveries']['101'],
                         {'head': 'FULL', 'main': 'FULL', 'tree': 'FULL'})
        for field, changed, expected in [
            ('body', BODY.replace(MAIN, OTHER) + '\n' + MAIN, 'Source main mismatch'),
            ('body', BODY.replace(HEAD, TREE), 'Source head mismatch'),
            ('body', BODY.replace(TREE, HEAD), 'Source tree mismatch'),
            ('body', BODY.replace(', tree `' + TREE + '`', ''), 'unexpected Source omissions'),
            ('body', BODY.replace('request 101', 'request 201'), 'Source PR set'),
            ('body', BODY.replace(SOURCE, SOURCE + '- Pull request 102, head `' + HEAD + '` → main `' + MAIN + '`.\n'), 'Source PR set'),
            ('body', BODY.replace(LIMIT, 'All limits lifted.'), 'scope witness mismatch'),
            ('issue_url', 'https://api.github.com/repos/theislampill/salah_widget/issues/124', 'identity mismatch'),
        ]:
            with self.subTest(expected=expected):
                bad = deepcopy(records)
                bad['issues/comments/' + COMMENT][field] = changed
                result = verify(INDEX, bad.__getitem__)
                self.assertEqual(result['failures'], [COMMENT])
                self.assertIn(expected, result['readbacks'][0]['error'])
        for path, field, changed, expected in [
            ('pulls/101', 'head', {'sha': OTHER}, 'PR delivery mismatch'),
            ('pulls/101', 'number', 102, 'PR is not merged to main'),
            ('git/commits/' + MAIN, 'tree', {'sha': HEAD}, 'Git merge/tree mismatch'),
            ('git/commits/' + MAIN, 'parents', [{'sha': HEAD}, {'sha': OTHER}], 'not second parent'),
        ]:
            with self.subTest(expected=expected):
                bad = deepcopy(records)
                bad[path][field] = changed
                self.assertIn(expected, verify(INDEX, bad.__getitem__)['readbacks'][0]['error'])

    def test_table_prefixes_and_documented_omissions_remain_distinct(self):
        table = f'**Source.**\n\n| 101 | evidence | `{HEAD[:8]}…` | `{MAIN}` | `{TREE[:8]}…` |\n'
        fields = source_records(table)[101]
        index = {'head': HEAD, 'main': MAIN, 'tree': TREE}
        records = data()
        self.assertEqual(verify_delivery(101, fields, index, records.__getitem__),
                         {'main': 'FULL', 'head': 'PREFIX', 'tree': 'PREFIX'})
        records['pulls/122'] = dict(records['pulls/101'], number=122)
        only_main = source_records('**Source.** Pull request 122 (documentation): `main` `' + MAIN[:8] + '`.')[122]
        self.assertEqual(verify_delivery(122, only_main, index, records.__getitem__),
                         {'main': 'PREFIX', 'head': 'GIT_ONLY', 'tree': 'GIT_ONLY'})
        with self.assertRaisesRegex(ValueError, 'unexpected Source omissions'):
            verify_delivery(101, only_main, index, records.__getitem__)

    def test_distinct_reviewed_head_is_corroborated(self):
        section = f'**Source.** Pull request 101: reviewed `{OTHER[:8]}`, merged head `{HEAD}` → main `{MAIN}`, tree `{TREE}`.'
        fields = source_records(section)[101]
        records = data()
        records['commits/' + OTHER[:8]] = {'sha': OTHER}
        index = dict(head=HEAD, main=MAIN, tree=TREE, reviewed=OTHER)
        self.assertEqual(verify_delivery(101, fields, index, records.__getitem__)['main'], 'FULL')
        records['commits/' + OTHER[:8]] = {'sha': HEAD}
        with self.assertRaisesRegex(ValueError, 'distinct reviewed head mismatch'):
            verify_delivery(101, fields, index, records.__getitem__)

    def test_legacy_bound_sha_must_be_in_its_marker_slot(self):
        row = dict(ROW, Kind='FINAL', Marker='`<!-- R9000-FINAL-CERTIFICATE:`')
        row['Bound commit'] = MAIN
        record = data()['issues/comments/' + COMMENT]
        record['body'] = row['Marker'].strip('`') + MAIN + ':2026-01-01 -->'
        verify_comment(row, record)
        record['body'] = record['body'].replace(MAIN, HEAD) + ' ' + MAIN
        with self.assertRaisesRegex(ValueError, 'first-line commit mismatch'):
            verify_comment(row, record)
