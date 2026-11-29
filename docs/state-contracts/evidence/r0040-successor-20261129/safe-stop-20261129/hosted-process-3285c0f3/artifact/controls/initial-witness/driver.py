import hashlib,json,os,pathlib,subprocess,sys,time
out = pathlib.Path.cwd()
browser = subprocess.Popen([sys.executable, '-c', 'import sys; sys.stdin.buffer.read()'], stdin=subprocess.PIPE)
def write_lease(value):
    temporary = out / 'lease.pending'
    temporary.write_text(json.dumps(value) + '\n')
    os.replace(temporary, out / 'lease.json')
try:
    raw = pathlib.Path(f'/proc/{browser.pid}/stat').read_text()
    fields = raw[raw.rfind(')') + 2:].split()
    identity = {'pid': browser.pid, 'ppid': int(fields[1]), 'pgid': int(fields[2]),
                'sid': int(fields[3]), 'startTicks': fields[19],
                'bootId': pathlib.Path('/proc/sys/kernel/random/boot_id').read_text().strip(),
                'executable': os.readlink(f'/proc/{browser.pid}/exe')}
    lease = {'schema': 'r0040-portable-capability-lease/1', 'runId': 'synthetic-live-initial',
             'supervisorPid': os.getppid(), 'ownerSha256': sys.argv[1],
             'browserPid': browser.pid, 'browserProcessIdentity': identity, 'released': False}
    write_lease(lease)
    witness_path = out / 'journal' / 'initial-witness.json'
    until = time.monotonic() + 4
    while not witness_path.exists():
        if time.monotonic() >= until:
            raise RuntimeError('No initial witness observed within the synthetic driver wait')
        time.sleep(.01)
    witness_bytes = witness_path.read_bytes()
    witness = json.loads(witness_bytes)
    observed = {'readMonotonicSeconds': time.monotonic(), 'browserProcessIdentity': identity,
                'witnessSha256': hashlib.sha256(witness_bytes).hexdigest()}
    (out / 'driver-observed-witness.json').write_text(json.dumps(observed) + '\n')
finally:
    browser.stdin.close()
    browser.wait(timeout=1)
lease['released'] = True
write_lease(lease)
