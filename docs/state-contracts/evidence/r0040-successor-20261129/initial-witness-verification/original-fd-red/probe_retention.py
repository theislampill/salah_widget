"""Source-only FD lifetime controls for the exact published R0040 supervisor."""

import argparse
import hashlib
import importlib.util
from pathlib import Path
import sys
import unittest
from unittest import mock


EXPECTED_SOURCE_SHA256 = '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d'
ROW = {'pid': 4242, 'ppid': 42, 'pgid': 4242, 'sid': 4242,
       'startTicks': 100, 'state': 'S'}
KEY = (ROW['pid'], ROW['startTicks'])
SENTINEL_FD = 413
EXECUTABLE = '/synthetic/expected-node'
SUPERVISOR = None


def load_exact_source(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != EXPECTED_SOURCE_SHA256:
        raise ValueError('Supervisor bytes differ from the pinned RED subject')
    spec = importlib.util.spec_from_file_location('supervisor_red_subject', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    print(f'sourceSha256={digest}', flush=True)
    return module


class PidFdRetentionControls(unittest.TestCase):
    def tracker(self):
        tracker = object.__new__(SUPERVISOR.OwnedProcesses)
        tracker.records = {}
        tracker.groups = {}
        tracker.pidfds = {}
        tracker.errors = []
        tracker.pgid = 42
        tracker.boot_id = 'synthetic-boot'
        tracker.event = mock.Mock()
        tracker.events = mock.Mock()
        return tracker

    def assert_observation_and_open(self, tracker, open_fd, stat_process):
        tracker.event.assert_called_once_with('owned-process-observed', identity=tracker.records[KEY])
        self.assertEqual(tracker.records[KEY]['executable'], EXECUTABLE)
        open_fd.assert_called_once_with(ROW['pid'])
        stat_process.assert_called_once_with(ROW['pid'])

    def test_post_open_process_disappears_closes_unretained_fd(self):
        tracker = self.tracker()
        disappeared = FileNotFoundError('synthetic post-open /proc disappearance')
        with (mock.patch.object(SUPERVISOR.os, 'readlink', return_value=EXECUTABLE),
              mock.patch.object(SUPERVISOR.os, 'pidfd_open', return_value=SENTINEL_FD) as open_fd,
              mock.patch.object(SUPERVISOR, 'process_stat', side_effect=disappeared) as stat_process,
              mock.patch.object(SUPERVISOR.os, 'close') as close_fd):
            tracker.record(ROW, 'spawned-driver')
            self.assert_observation_and_open(tracker, open_fd, stat_process)
            self.assertEqual(tracker.pidfds, {})
            closes_after_record = list(close_fd.call_args_list)
            tracker.close()
            tracker.events.close.assert_called_once_with()
            close_fd.assert_called_once_with(SENTINEL_FD)
            self.assertEqual(closes_after_record, [mock.call(SENTINEL_FD)])

    def test_matching_post_open_identity_transfers_handle_until_tracker_close(self):
        tracker = self.tracker()
        with (mock.patch.object(SUPERVISOR.os, 'readlink', return_value=EXECUTABLE),
              mock.patch.object(SUPERVISOR.os, 'pidfd_open', return_value=SENTINEL_FD) as open_fd,
              mock.patch.object(SUPERVISOR, 'process_stat', return_value=dict(ROW)) as stat_process,
              mock.patch.object(SUPERVISOR.os, 'close') as close_fd):
            tracker.record(ROW, 'spawned-driver')
            self.assert_observation_and_open(tracker, open_fd, stat_process)
            self.assertEqual(tracker.pidfds, {KEY: SENTINEL_FD})
            self.assertEqual(tracker.errors, [])
            close_fd.assert_not_called()
            tracker.close()
            tracker.events.close.assert_called_once_with()
            close_fd.assert_called_once_with(SENTINEL_FD)


def main():
    global SUPERVISOR
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--case', choices=('both', 'leak', 'valid'), default='both')
    args = parser.parse_args()
    SUPERVISOR = load_exact_source(args.source)
    cases = {
        'leak': 'test_post_open_process_disappears_closes_unretained_fd',
        'valid': 'test_matching_post_open_identity_transfers_handle_until_tracker_close',
    }
    selected = cases.values() if args.case == 'both' else [cases[args.case]]
    suite = unittest.TestSuite(PidFdRetentionControls(name) for name in selected)
    result = unittest.TextTestRunner(stream=sys.stdout, verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == '__main__':
    sys.exit(main())
