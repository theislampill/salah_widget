"""Bound and record synthetic codec controls; never native/product capture evidence."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--timeout', type=int, default=240)
    args = parser.parse_args()
    if not 1 <= args.timeout <= 600:
        parser.error('--timeout must be between1 and600 seconds')
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=False)
    root = Path(__file__).resolve().parent.parent
    paths = ['tests/r0040-native-media.cjs', 'tests/r0040-native-media.py',
             'tools/qa/r0040/capture.cjs', 'tools/qa/r0040/arm-binding.cjs',
             'tools/qa/r0040/native-cadence.cjs', 'tools/qa/r0040/native-pack-entry.cjs',
             'tools/qa/r0040/verify-native-media.py']

    def digests():
        return {name: hashlib.sha256((root/name).read_bytes()).hexdigest() for name in paths}

    state = {'schema': 'salah-r0040-codec-controls/1',
             'scope': 'Synthetic generated codec controls only; not native capture or human evidence',
             'status': 'RUNNING', 'started': datetime.now(timezone.utc).isoformat(),
             'timeoutSeconds': args.timeout, 'python': sys.version,
             'pythonExecutable': sys.executable, 'source': digests()}

    def save():
        (out/'receipt.json').write_text(json.dumps(state, indent=2)+'\n')

    save()
    try:
        state['tools'] = {name: subprocess.check_output([name, flag], text=True,
                          stderr=subprocess.STDOUT, timeout=10).splitlines()[0]
                          for name, flag in [('node', '--version'), ('ffmpeg', '-version'), ('ffprobe', '-version')]}
        command = ['node', '--test', '--test-reporter=tap', str(root/'tests/r0040-native-media.cjs')]
        state['command'] = command
        save()
        options = {'start_new_session': True} if os.name == 'posix' else {
            'creationflags': subprocess.CREATE_NEW_PROCESS_GROUP}
        with (out/'controls.log').open('wb') as log:
            process = subprocess.Popen(command, cwd=root, env={**os.environ,
                                       'R0040_CODEC_OUT': str(out/'media')},
                                       stdout=log, stderr=subprocess.STDOUT, **options)
            try:
                code = process.wait(timeout=args.timeout)
                state.update(returnCode=code, status='PASS' if code == 0 else 'FAIL')
            except subprocess.TimeoutExpired:
                state.update(status='INCOMPLETE', timedOut=True)
                if os.name == 'posix':
                    try:
                        os.killpg(process.pid, signal.SIGKILL)
                        state['termination'] = 'SIGKILL sent to owned process group'
                    except ProcessLookupError:
                        state['termination'] = 'owned process group already exited'
                else:
                    killed = subprocess.run(['taskkill', '/PID', str(process.pid), '/T', '/F'],
                                            stdout=log, stderr=subprocess.STDOUT, timeout=10)
                    state['termination'] = {'taskkillReturnCode': killed.returncode}
                state['returnCode'] = process.wait(timeout=10)
    except (OSError, subprocess.SubprocessError) as error:
        state.update(status='INCOMPLETE', error=str(error))
    finally:
        state['sourceUnchanged'] = state['source'] == digests()
        if not state['sourceUnchanged']:
            state['status'] = 'INCOMPLETE'
        state['finished'] = datetime.now(timezone.utc).isoformat()
        save()
    print(json.dumps(state))
    return {'PASS': 0, 'FAIL': 1, 'INCOMPLETE': 2}[state['status']]


if __name__ == '__main__':
    raise SystemExit(main())
