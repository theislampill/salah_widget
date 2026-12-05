'use strict';

const path = require('node:path');
const {spawnSync} = require('node:child_process');
const stopWitness = Symbol.for('r0040.stop-witness/1');

function isGone(pid) {
  try { process.kill(pid, 0); }
  catch (error) { return error.code === 'ESRCH'; }
  return false;
}

function stopOwnedProcess(child, reason, {tree = false} = {}) {
  const pid = child.pid;
  if (!Number.isSafeInteger(pid) || pid <= 0 || child.exitCode !== null || child.signalCode !== null) return;
  const windowsTask = tree && process.platform === 'win32';
  const posixGroup = tree && !windowsTask;
  let stopperPid = null;
  let accepted = false;
  const witness = process[stopWitness];
  if (witness) child.once('close', (code, signal) => {
    witness({pid, reason, mode: windowsTask ? 'system-taskkill' : posixGroup ? 'group-sigkill' : 'child-sigkill',
      stopperPid, accepted, code, signal, gone: isGone(pid) && (!posixGroup || isGone(-pid))});
  });
  if (windowsTask) {
    const systemRoot = process.env.SystemRoot;
    if (!systemRoot || !path.isAbsolute(systemRoot)) return;
    const executable = path.join(systemRoot, 'System32', 'taskkill.exe');
    const result = spawnSync(executable, ['/PID', String(pid), '/T', '/F'], {timeout:10000, windowsHide:true});
    stopperPid = result.pid ?? null;
    accepted = result.status === 0 && result.signal === null && !result.error;
  } else if (posixGroup) {
    try { accepted = process.kill(-pid, 'SIGKILL'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  } else {
    accepted = child.kill('SIGKILL');
  }
}

module.exports = {stopOwnedProcess, stopWitness};
