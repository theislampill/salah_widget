'use strict';

// Private, invocation-bound runtime observations. Console output is diagnostic
// data, so neither its spelling nor a stack's shape can grant failure authority.
// NODE_OPTIONS loads this before the command and its inherited Node children.
if (process.env.SALAH_EVIDENCE_DIR && process.env.SALAH_EVIDENCE_TOKEN) {
  const fs = require('node:fs');
  const path = require('node:path');
  const { randomUUID, createHash } = require('node:crypto');
  const { inspect, types } = require('node:util');
  const { syncBuiltinESMExports } = require('node:module');
  const children = require('node:child_process');
  const workers = require('node:worker_threads');

  const directory = process.env.SALAH_EVIDENCE_DIR;
  const token = process.env.SALAH_EVIDENCE_TOKEN;
  const boundInputText = process.env.SALAH_EVIDENCE_INPUTS || '{}';
  const channelText = process.env.SALAH_EVIDENCE_CHANNEL || '';
  const reporterPath = process.env.SALAH_EVIDENCE_NODE_REPORTER || '';
  const reporterHash = process.env.SALAH_EVIDENCE_NODE_REPORTER_SHA256 || '';
  const debug = process.env.SALAH_EVIDENCE_DEBUG === '1';
  const debugDirectory = process.env.SALAH_EVIDENCE_DEBUG_DIR || '';
  const lstat = fs.lstatSync.bind(fs), readBytes = fs.readFileSync.bind(fs);
  let channel;
  try { channel = JSON.parse(channelText); } catch { channel = null; }
  const launchPaths = [
    { path: directory, type: 'directory' },
    { path: path.dirname(__filename), type: 'directory' },
    ...(channel?.directory ? [{ path: channel.directory, type: 'directory' }] : []),
    ...(channel?.helpers || [{ path: __filename }]).map(helper => ({ ...helper, type: 'file' })),
  ].map(item => {
    try {
      const identity = lstat(item.path, { bigint: true });
      return { ...item, device: identity.dev, inode: identity.ino };
    } catch { return item; }
  });

  function verifyLaunchPaths() {
    for (const item of launchPaths) {
      let valid = false;
      try {
        const observed = lstat(item.path, { bigint: true });
        valid = observed.dev === item.device && observed.ino === item.inode &&
          (item.type === 'directory' ? observed.isDirectory() : observed.isFile()) &&
          (!item.sha256 || createHash('sha256').update(readBytes(item.path)).digest('hex') === item.sha256);
      } catch { /* Missing or inaccessible prepared paths refuse the launch. */ }
      if (!valid) {
        const error = new Error('Prepared runtime path is missing, replaced or changed: ' + item.path);
        error.code = 'R0028_LAUNCH_PREPARATION';
        throw error;
      }
    }
  }
  const stream = randomUUID();
  const evaluations = new Map();
  const evaluationLaunches = new Map();
  const observedLaunches = new Map();
  let completedProcess = null;
  const workerParentKey = 'salah-runtime-evidence/1';
  const inheritedWorker = workers.getEnvironmentData(workerParentKey);
  const lineage = !workers.isMainThread && inheritedWorker?.token === token
    ? inheritedWorker
    : { parentStream: process.env.SALAH_EVIDENCE_PARENT_STREAM || null,
        launch: process.env.SALAH_EVIDENCE_LAUNCH || null };
  let descriptor;
  let seq = 0;
  let closed = false;
  let writing = false;
  try {
    descriptor = fs.openSync(path.join(directory, stream + '.jsonl'), 'ax', 0o600);
  } catch {
    // An absent start is an integrity failure at the collector. Do not replace
    // the command's behavior with a second, producer-created exception.
  }

  function record(event, data) {
    if (descriptor === undefined || closed || writing) return;
    writing = true;
    try {
      const bytes = Buffer.from(JSON.stringify({
        schema: 'salah-runtime-events/1', runtime: 'node', token, stream,
        pid: process.pid, ppid: process.ppid, threadId: workers.threadId,
        seq: seq++, event, data,
      }) + '\n');
      let offset = 0;
      while (offset < bytes.length) offset += fs.writeSync(descriptor, bytes, offset, bytes.length - offset);
    } catch {
      // No later terminal can make partially written evidence complete.
      closed = true;
    } finally {
      writing = false;
    }
  }

  function text(value) {
    if (typeof value === 'string') return value;
    try {
      return inspect(value, { getters: false, customInspect: false, depth: 1, breakLength: Infinity });
    } catch {
      return '<uninspectable thrown value>';
    }
  }

  function describe(value, origin) {
    let name = null;
    let message;
    // Observation must not invoke a thrown object's accessors or toJSON. Native
    // Error message data is safe to retain; other values use non-evaluating
    // inspection, including proxies and ordinary objects with accessor fields.
    if (types.isNativeError(value)) {
      const detail = Object.getOwnPropertyDescriptor(value, 'message');
      if (detail && typeof detail.value === 'string') message = detail.value;
      let prototype = value;
      while (prototype && !types.isProxy(prototype)) {
        const label = Object.getOwnPropertyDescriptor(prototype, 'name');
        if (label) {
          if (typeof label.value === 'string') name = label.value;
          break;
        }
        prototype = Object.getPrototypeOf(prototype);
      }
      if (message === undefined) message = '';
    }
    return { origin, type: value === null ? 'null' : typeof value, name,
             message: message === undefined ? text(value) : message };
  }

  function finish(code) {
    record('exit', { code: Number.isInteger(code) ? code : null });
    closed = true;
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor); } catch { /* The collector owns admission. */ }
    }
  }

  record('start', { parentStream: lineage.parentStream || null, launch: lineage.launch || null,
                    argv: process.argv.slice(), execArgv: process.execArgv.slice(),
                    isMainThread: workers.isMainThread });

  // An unhandledRejection listener would change Node's default throw policy.
  // Observing emit and preserving its exact return value/listeners keeps warn,
  // strict and throw modes intact. Monitor events do not suppress exceptions.
  const processEmit = process.emit;
  process.emit = function runtimeEvidenceEmit(event, ...args) {
    if (event === 'uncaughtExceptionMonitor') {
      record('uncaught', describe(args[0], args[1] || 'uncaughtException'));
    } else if (event === 'unhandledRejection') {
      record('rejection', describe(args[0], 'unhandledRejection'));
    }
    if (event !== 'exit') return Reflect.apply(processEmit, this, [event, ...args]);
    try {
      const result = Reflect.apply(processEmit, this, [event, ...args]);
      // Exit listeners may change the native status. Clearing exitCode leaves
      // the dispatch status in force; numeric strings are accepted by Node.
      finish(process.exitCode == null ? args[0] : Number(process.exitCode));
      return result;
    } catch (error) {
      // A later exit listener can throw after an early exit observer would have
      // closed its stream. Preserve that exception before the terminal record.
      record('uncaught', describe(error, 'uncaughtException'));
      finish(1);
      throw error;
    }
  };

  function nodeExecutable(file) {
    if (typeof file !== 'string') return false;
    return file === process.execPath || /^(?:node|nodejs)(?:\.exe)?$/i.test(path.basename(file));
  }

  function evaluationError(message) {
    throw new Error('Fixture evaluation: ' + message);
  }

  function ownerIdentity(owner, caseName) {
    let inputs, ownerPath, scriptPath;
    try {
      inputs = JSON.parse(boundInputText);
      ownerPath = fs.realpathSync(path.resolve(owner));
      scriptPath = fs.realpathSync(path.resolve(process.argv[1]));
    } catch {
      evaluationError('owner is not a bound script');
    }
    const sha256 = createHash('sha256').update(fs.readFileSync(ownerPath)).digest('hex');
    if (ownerPath !== scriptPath || inputs[ownerPath] !== sha256) evaluationError('owner source does not match the bound input');
    return { path: ownerPath, sha256, case: caseName };
  }

  function failureKey(event, data) {
    return JSON.stringify([event, data.origin, data.type, data.name, data.message]);
  }

  function evaluationRecords(evaluation) {
    // Other pooled evaluations can still be running. Read every first record
    // to discover ancestry, but demand closure only from this specimen tree.
    const streams = new Map();
    for (const filename of fs.readdirSync(directory)) {
      if (!filename.endsWith('.jsonl')) continue;
      const bytes = fs.readFileSync(path.join(directory, filename), 'utf8');
      let start;
      try { start = JSON.parse(bytes.slice(0, bytes.indexOf('\n'))); } catch { continue; }
      if (start.event === 'start' && start.token === token && start.schema === 'salah-runtime-events/1') {
        streams.set(start.stream, { filename, bytes, start });
      }
    }
    const roots = [...streams.values()].filter(item => item.start.data.parentStream === stream &&
      item.start.data.launch === evaluation.launch);
    if (roots.length !== 1) evaluationError('specimen must have exactly one runtime start');
    const selected = new Set([roots[0].start.stream]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of streams.values()) {
        if (!selected.has(item.start.stream) && selected.has(item.start.data.parentStream)) {
          selected.add(item.start.stream); changed = true;
        }
      }
    }
    const records = [];
    for (const id of selected) {
      const item = streams.get(id);
      if (item.filename !== id + '.jsonl' || !item.bytes.endsWith('\n')) evaluationError('truncated specimen stream');
      let events;
      try { events = item.bytes.trimEnd().split('\n').map(line => JSON.parse(line)); }
      catch { evaluationError('malformed specimen stream'); }
      const exits = events.filter(event => event.event === 'exit');
      if (exits.length && (exits.length !== 1 || events.at(-1) !== exits[0] ||
          !Number.isInteger(exits[0].data?.code))) evaluationError('unfinished specimen stream');
      for (let index = 0; index < events.length; index++) {
        const event = events[index];
        if (event.schema !== 'salah-runtime-events/1' || event.token !== token || event.runtime !== 'node' ||
            event.stream !== id || event.seq !== index || event.pid !== item.start.pid ||
            event.ppid !== item.start.ppid || event.threadId !== item.start.threadId ||
            !event.data || typeof event.data !== 'object' ||
            index > 0 && event.event === 'start' || index < events.length - 1 && event.event === 'exit') {
          evaluationError('inconsistent specimen stream');
        }
      }
      item.events = events;
      item.exit = exits[0] || null;
      item.ownedWorkerEnd = false;
      records.push(...events);
    }
    for (const id of selected) {
      const item = streams.get(id);
      for (const launchEvent of item.events.filter(event => event.event === 'child-launch')) {
        const birth = launchEvent.data;
        const ends = item.events.filter(event => event.event === 'child-end' && event.data.launch === birth.launch);
        if (ends.length !== 1 || ends[0].seq <= launchEvent.seq) evaluationError('unfinished descendant launch');
        const ending = ends[0].data;
        const terminations = item.events.filter(event => event.event === 'child-terminate' && event.data.launch === birth.launch);
        if (terminations.length > 1 || terminations.length === 1 &&
            !(launchEvent.seq < terminations[0].seq && terminations[0].seq < ends[0].seq)) {
          evaluationError('worker termination is outside its active lifetime');
        }
        const ownedWorkerEnd = birth.kind === 'worker' && ending.launched === true &&
          ending.signal === null && Number.isInteger(ending.code) && terminations.length === 1;
        const children = [...selected].map(child => streams.get(child)).filter(child =>
          child.start.data.parentStream === id && child.start.data.launch === birth.launch);
        const metadata = birth.kind === 'process' && birth.runtimeIntent === 'metadata' &&
          ['--version', '-v', '--completion-bash', '--v8-options'].includes(birth.metadataOption) &&
          Array.isArray(birth.argv) && birth.argv.includes(birth.metadataOption) && ending.code === 0 && !ending.signal;
        if (birth.expectedRuntime === 'node' && ending.launched && !metadata && children.length !== 1) {
          evaluationError('missing descendant runtime start');
        }
        if (birth.expectedRuntime === 'node' && ending.signal) evaluationError('terminated specimen descendant');
        for (const child of children) {
          if (birth.expectedRuntime === 'node' && (ending.pid !== null && ending.pid !== child.start.pid ||
              ending.threadId !== null && ending.threadId !== child.start.threadId ||
              child.exit && ending.code !== child.exit.data.code)) evaluationError('descendant completion disagrees with its stream');
          // A ready worker deliberately terminated by its owner cannot emit a
          // JavaScript exit. Its real parent request and observed end close the
          // stream; every failure already recorded in it remains evidence.
          if (!child.exit && ownedWorkerEnd) child.ownedWorkerEnd = true;
        }
      }
    }
    for (const id of selected) {
      const item = streams.get(id);
      if (!item.exit && !item.ownedWorkerEnd) evaluationError('unfinished specimen stream');
    }
    const root = roots[0];
    if (evaluation.end.pid !== null && evaluation.end.pid !== root.start.pid ||
        evaluation.end.code !== root.exit.data.code) evaluationError('specimen completion disagrees with its stream');
    return records;
  }

  function beginEvaluation(contract) {
    if (closed || !contract || typeof contract.owner !== 'string' || typeof contract.case !== 'string' ||
        !contract.case || typeof contract.seed !== 'string' || !contract.seed ||
        !Array.isArray(contract.argv) || !contract.argv.every(value => typeof value === 'string') ||
        !contract.environment || typeof contract.environment !== 'object' || Array.isArray(contract.environment) ||
        !Array.isArray(contract.expected)) evaluationError('invalid contract');
    const environment = {};
    for (const [key, value] of Object.entries(contract.environment)) {
      if (!key || /[=\0]/.test(key) || key.startsWith('SALAH_EVIDENCE_') || typeof value !== 'string') {
        evaluationError('invalid mutation environment');
      }
      environment[key] = value;
    }
    const expected = contract.expected.map(item => {
      if (!item || !['uncaught', 'rejection'].includes(item.event) || typeof item.origin !== 'string' ||
          typeof item.type !== 'string' || !(item.name === null || typeof item.name === 'string') ||
          typeof item.message !== 'string' || !Number.isSafeInteger(item.count) || item.count < 1) {
        evaluationError('invalid expected runtime observation');
      }
      return { event: item.event, origin: item.origin, type: item.type,
        name: item.name, message: item.message, count: item.count };
    });
    const owner = ownerIdentity(contract.owner, contract.case);
    const id = randomUUID();
    const data = { id, owner, seed: contract.seed, argv: contract.argv.slice(), environment, expected };
    const evaluation = { data, launch: null, end: null, consumed: false };
    evaluations.set(id, evaluation);
    record('evaluation-open', data);
    return Object.freeze({ environment: Object.freeze({ SALAH_EVIDENCE_EVALUATION: id }), consume() {
      if (closed || evaluation.consumed || !evaluation.launch || !evaluation.end ||
          !evaluation.end.launched || evaluation.end.signal || !Number.isInteger(evaluation.end.code)) {
        evaluationError('specimen has no unconsumed normal completion');
      }
      ownerIdentity(owner.path, owner.case);
      const events = evaluationRecords(evaluation).filter(event => ['uncaught', 'rejection'].includes(event.event));
      const remaining = new Map();
      for (const item of expected) {
        const key = failureKey(item.event, item);
        remaining.set(key, (remaining.get(key) || 0) + item.count);
      }
      for (const event of events) {
        const key = failureKey(event.event, event.data);
        const count = remaining.get(key) || 0;
        if (count === 0) evaluationError('unexpected runtime observation');
        remaining.set(key, count - 1);
      }
      if ([...remaining.values()].some(count => count !== 0)) evaluationError('expected runtime observation was not captured');
      evaluation.consumed = true;
      record('evaluation-consumed', { id, launch: evaluation.launch,
        eventKeys: events.map(event => event.stream + ':' + event.seq) });
    } });
  }

  Object.defineProperty(process, Symbol.for('salah-runtime-evidence.fixture-evaluation/1'), {
    value: Object.freeze({ begin: beginEvaluation }), configurable: false, writable: false,
  });

  // These capabilities write through the SAME sequenced private stream as
  // process observations. Neither a displayed title nor a reported case can
  // invent, discharge or replace an independent process/cleanup obligation.
  const assertionEvents = new Set([
    'assertion.suite.start', 'assertion.site.register', 'assertion.site.members',
    'assertion.case.start', 'assertion.site.start', 'assertion.site.outcome',
    'assertion.case.outcome', 'assertion.suite.stop', 'assertion.issue',
  ]);
  Object.defineProperty(process, Symbol.for('salah-runtime-evidence.assertions/1'), {
    value: Object.freeze({ record(event, data) {
      if (!assertionEvents.has(event) || !data || typeof data !== 'object' || Array.isArray(data) ||
          !data.owner || typeof data.owner.path !== 'string') {
        throw new TypeError('invalid typed assertion observation');
      }
      const owner = ownerIdentity(data.owner.path, 'typed assertion observation');
      if (owner.sha256 !== data.owner.sha256) throw new Error('assertion owner digest differs from its bound source');
      record(event, data);
    } }), configurable: false, writable: false,
  });

  if (reporterPath) {
    const reporterEvents = new Set([
      'node.test.run.start', 'node.test.start', 'node.test.outcome',
      'node.test.plan', 'node.test.summary', 'node.test.run.stop',
    ]);
    Object.defineProperty(process, Symbol.for('salah-runtime-evidence.node-test/1'), {
      value: Object.freeze({ record(event, data) {
        if (!reporterEvents.has(event) || !data || typeof data !== 'object' || Array.isArray(data)) {
          throw new TypeError('invalid typed Node reporter observation');
        }
        const digest = createHash('sha256').update(fs.readFileSync(reporterPath)).digest('hex');
        if (digest !== reporterHash) throw new Error('Node reporter differs from its bound source');
        record(event, data);
      } }), configurable: false, writable: false,
    });
  }

  function freezeTree(value) {
    if (value && typeof value === 'object') {
      for (const item of Object.values(value)) freezeTree(item);
      Object.freeze(value);
    }
    return value;
  }

  Object.defineProperty(process, Symbol.for('salah-runtime-evidence.children/1'), {
    value: Object.freeze({ completed(result) {
      const completion = completedProcess;
      if (!completion || result !== completion.result || completion.ending.pid === null ||
          result.pid !== completion.ending.pid || result.status !== completion.ending.code ||
          result.signal !== completion.ending.signal) {
        throw new Error('completed Node child identity is absent or ambiguous');
      }
      const ending = completion.ending;
      const launch = observedLaunches.get(ending.launch);
      if (!launch || launch.expectedRuntime !== 'node' || launch.mode !== 'spawnSync') {
        throw new Error('completed scope requires one observed synchronous Node launch');
      }
      let channel;
      try { channel = JSON.parse(channelText); } catch { throw new Error('original runtime channel descriptor unavailable'); }
      if (channel.schema !== 'salah-runtime-channel/1' || channel.runtime !== 'node' || channel.token !== token ||
          fs.realpathSync(channel.eventsDirectory) !== fs.realpathSync(directory) ||
          fs.realpathSync(channel.helpers?.[0]?.path) !== fs.realpathSync(__filename)) {
        throw new Error('original runtime channel identity changed');
      }
      channel.boundInputs = JSON.parse(boundInputText);
      const state = ending.errorCode === 'ETIMEDOUT' ? 'timed-out' :
        !ending.launched ? 'unavailable' : ending.signal || !Number.isInteger(ending.code) ? 'interrupted' : 'exited';
      const request = freezeTree({ descriptor: channel,
        execution: { state, returnCode: state === 'exited' ? ending.code : null },
        scope: { parentStream: stream, launch: ending.launch, pid: ending.pid } });
      completedProcess = null;
      return request;
    } }), configurable: false, writable: false,
  });

  function nativeMetadataOption(argv) {
    // These native CLI exits bypass JavaScript (including --require). --help
    // does run preloads and therefore retains the ordinary start obligation.
    const metadata = new Set(['--version', '-v', '--completion-bash', '--v8-options']);
    const operands = new Set([
      '-e', '--eval', '-p', '--print', '-pe', '-ep', '-r', '--require', '--import',
      '--loader', '--experimental-loader', '--input-type', '--title', '-C', '--conditions',
      '--inspect-port', '--test-reporter', '--test-reporter-destination',
      '--test-name-pattern', '--test-skip-pattern', '--test-concurrency', '--test-timeout',
      '--env-file', '--env-file-if-exists', '--icu-data-dir', '--openssl-config',
      '--redirect-warnings', '--report-directory', '--report-filename',
      '--cpu-prof-dir', '--cpu-prof-name', '--heap-prof-dir', '--heap-prof-name',
      '--trace-event-categories', '--trace-event-file-pattern', '--unhandled-rejections',
      '--dns-result-order', '--max-http-header-size', '--stack-trace-limit', '--disable-proto',
    ]);
    for (let index = 0; index < argv.length; index++) {
      const option = argv[index];
      if (typeof option !== 'string' || option === '--' || option === '-' || !option.startsWith('-')) return null;
      if (metadata.has(option)) return option;
      // Consume the option's value, even if it happens to spell --version.
      // A first script/positional argument ends Node option processing.
      if (operands.has(option)) index++;
    }
    return null;
  }

  function launch(kind, mode, executable, argv = [], environment = process.env) {
    const id = randomUUID();
    const node = kind === 'process' && nodeExecutable(executable);
    const metadataOption = node ? nativeMetadataOption(argv) : null;
    const evaluationId = environment?.SALAH_EVIDENCE_EVALUATION;
    const scope = evaluationId ? evaluations.get(evaluationId) : null;
    let selectedEnvironment;
    if (evaluationId) {
      if (!scope || scope.launch || !node || metadataOption || JSON.stringify(argv) !== JSON.stringify(scope.data.argv)) {
        evaluationError('tag must select one matching Node specimen launch');
      }
      selectedEnvironment = {};
      for (const [key, value] of Object.entries(scope.data.environment)) {
        selectedEnvironment[key] = environment[key];
        if (environment[key] !== value) evaluationError('mutation environment differs from its contract');
      }
      scope.launch = id;
      evaluationLaunches.set(id, scope);
    }
    const data = { launch: id, kind, mode,
      executable: typeof executable === 'string' ? executable : null,
      expectedRuntime: kind === 'worker' || node ? 'node' : null,
      runtimeIntent: metadataOption ? 'metadata' : 'execution', argv, metadataOption,
      ...(scope ? { evaluation: evaluationId, environment: selectedEnvironment } : {}) };
    observedLaunches.set(id, data);
    record('child-launch', data);
    return id;
  }

  function end(id, kind, mode, facts) {
    const data = { launch: id, kind, mode,
      launched: Boolean(facts.launched),
      pid: Number.isInteger(facts.pid) && facts.pid > 0 ? facts.pid : null,
      threadId: Number.isInteger(facts.threadId) && facts.threadId >= 0 ? facts.threadId : null,
      code: Number.isInteger(facts.code) ? facts.code : null,
      signal: typeof facts.signal === 'string' ? facts.signal : null,
      errorCode: typeof facts.error?.code === 'string' ? facts.error.code : null,
      error: facts.error ? describe(facts.error, null).message : null };
    record('child-end', data);
    const evaluation = evaluationLaunches.get(id);
    if (evaluation) evaluation.end = data;
    return data;
  }

  function preloadOptions(value) {
    const options = value == null ? '' : String(value);
    // NODE_OPTIONS only treats backslash as escaping the following character
    // within double quotes. JSON's \t/\n/\u escapes would change a real path.
    const quoted = '"' + __filename.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"';
    const forms = ['--require ' + quoted, '--require=' + quoted];
    // An option operand (for example --title=--require="...") can contain the
    // same text. Only our complete leading option proves the preload is set.
    // A user preload later in the string may be repeated safely by Node's
    // module cache; subsequent descendants retain this one canonical prefix.
    if (forms.some(form => options === form || options.startsWith(form + ' '))) return options;
    return forms[0] + (options ? ' ' + options : '');
  }

  function privateEnvironment(id, nodeOptions) {
    return { SALAH_EVIDENCE_DIR: directory, SALAH_EVIDENCE_TOKEN: token,
             SALAH_EVIDENCE_PARENT_STREAM: stream, SALAH_EVIDENCE_LAUNCH: id,
             SALAH_EVIDENCE_NODE_PRELOAD: __filename, SALAH_EVIDENCE_INPUTS: boundInputText,
             SALAH_EVIDENCE_CHANNEL: channelText,
             SALAH_EVIDENCE_NODE_REPORTER: reporterPath,
             SALAH_EVIDENCE_NODE_REPORTER_SHA256: reporterHash,
             ...(debug ? { SALAH_EVIDENCE_DEBUG: '1', SALAH_EVIDENCE_DEBUG_DIR: debugDirectory } : {}),
             NODE_OPTIONS: preloadOptions(nodeOptions) };
  }

  function childEnvironment(environment, id) {
    const supplied = environment || process.env;
    // Node intentionally includes enumerable prototype values and, on
    // Windows, chooses the first case-insensitive key in lexical order.
    // Preserve that selection before replacing the private channel keys.
    const keys = [];
    for (const key in supplied) keys.push(key);
    const normalize = key => process.platform === 'win32' ? key.toUpperCase() : key;
    const optionKey = (process.platform === 'win32' ? keys.slice().sort() : keys)
      .find(key => normalize(key) === 'NODE_OPTIONS');
    const additions = privateEnvironment(id, optionKey === undefined ? undefined : supplied[optionKey]);
    const result = Object.create(null);
    for (const key of keys) {
      if (normalize(key) !== 'SALAH_EVIDENCE_EVALUATION' && !Object.hasOwn(additions, normalize(key))) {
        result[key] = supplied[key];
      }
    }
    Object.assign(result, additions);
    return result;
  }

  function debugChildLaunch(id, mode, executable, environment) {
    if (!debug || !debugDirectory) return;
    try {
      // Diagnostics have no protocol or runtime-evidence authority. Keep them
      // outside stdout/stderr and the event channel so debug cannot change a verdict.
      if (path.resolve(debugDirectory) === path.resolve(directory)) return;
      const exists = value => { try { return Boolean(value) && lstat(value).isDirectory(); } catch { return false; } };
      fs.appendFileSync(path.join(debugDirectory, stream + '.jsonl'), JSON.stringify({
        phase: 'node-child-launch', stream, pid: process.pid, threadId: workers.threadId,
        launch: id, mode, executable: typeof executable === 'string' ? executable : null,
        eventsDirectory: directory, preload: __filename, environmentKeys: Object.keys(environment).sort(),
        temporaryRoot: environment.SALAH_REGRESSION_TEMP_ROOT || null,
        temporaryDirectory: environment.TMP || null,
        temporaryRootExistsAtLaunch: exists(environment.SALAH_REGRESSION_TEMP_ROOT),
        temporaryDirectoryExistsAtLaunch: exists(environment.TMP) }) + '\n',
      { encoding: 'utf8', mode: 0o600 });
    } catch { /* Optional diagnostics cannot change the observed command. */ }
  }

  function childEnvironmentPairs(pairs, id) {
    const original = pairs || Object.entries(process.env).map(([key, value]) => key + '=' + value);
    const normalize = key => process.platform === 'win32' ? key.toUpperCase() : key;
    const nodeOption = original.find(pair => normalize(pair.slice(0, pair.indexOf('='))) === 'NODE_OPTIONS');
    const additions = privateEnvironment(id, nodeOption?.slice(nodeOption.indexOf('=') + 1));
    return original.filter(pair => normalize(pair.slice(0, pair.indexOf('='))) !== 'SALAH_EVIDENCE_EVALUATION' &&
      !Object.hasOwn(additions, normalize(pair.slice(0, pair.indexOf('=')))))
      .concat(Object.entries(additions).map(([key, value]) => key + '=' + value));
  }

  // The public ChildProcess low-level spawn covers spawn, fork, exec and
  // execFile, including Node's --test subprocesses. No error listener is added:
  // an otherwise unhandled ChildProcess error keeps its original semantics.
  const spawn = children.ChildProcess.prototype.spawn;
  children.ChildProcess.prototype.spawn = function runtimeEvidenceSpawn(options) {
    const environment = options?.envPairs ? Object.fromEntries(options.envPairs.map(pair => {
      const index = pair.indexOf('='); return [pair.slice(0, index), pair.slice(index + 1)];
    })) : process.env;
    const id = launch('process', 'spawn', options?.file, Array.isArray(options?.args) ? options.args.slice(1) : [], environment);
    let ended = false;
    const child = this;
    const emit = child.emit;
    child.emit = function runtimeEvidenceChildEmit(event, ...args) {
      if (!ended && (event === 'exit' || (event === 'error' && !child.pid))) {
        ended = true;
        end(id, 'process', 'spawn', { launched: Boolean(child.pid), pid: child.pid,
          code: event === 'exit' ? args[0] : null, signal: event === 'exit' ? args[1] : null,
          error: event === 'error' ? args[0] : null });
      }
      return Reflect.apply(emit, this, [event, ...args]);
    };
    const tagged = options && (options.envPairs === undefined || Array.isArray(options.envPairs))
      ? { ...options, envPairs: childEnvironmentPairs(options.envPairs, id) } : options;
    if (debug && Array.isArray(tagged?.envPairs)) {
      debugChildLaunch(id, 'spawn', options?.file,
        Object.fromEntries(tagged.envPairs.map(pair => {
          const index = pair.indexOf('='); return [pair.slice(0, index), pair.slice(index + 1)];
        })));
    }
    try {
      verifyLaunchPaths();
      return Reflect.apply(spawn, child, [tagged]);
    } catch (error) {
      if (!ended) {
        ended = true;
        end(id, 'process', 'spawn', { launched: Boolean(child.pid), pid: child.pid, error });
      }
      throw error;
    }
  };

  // The synchronous helpers call lexical internal functions, so each public
  // entry needs a boundary. Their normal nonzero statuses remain caller-owned
  // fixture outcomes; only a child's typed uncaught/rejection event is a crash.
  for (const mode of ['spawnSync', 'execFileSync', 'execSync']) {
    const original = children[mode];
    children[mode] = function runtimeEvidenceSync(...args) {
      // Claim only this spawnSync return object before another synchronous launch.
      // The OS can reuse a PID before the parent finishes its command population.
      completedProcess = null;
      const optionIndex = mode === 'execSync' ? 1
        : Array.isArray(args[1]) || args.length > 2 && args[1] == null ? 2 : 1;
      const options = args[optionIndex];
      const id = launch('process', mode, mode === 'execSync' ? null : args[0],
        Array.isArray(args[1]) ? args[1].slice() : [], options?.env || process.env);
      if (options == null || typeof options === 'object' && !Array.isArray(options)) {
        args[optionIndex] = { ...options, env: childEnvironment(options?.env, id) };
        if (debug) debugChildLaunch(id, mode, mode === 'execSync' || options?.shell ? null : args[0],
          args[optionIndex].env);
      }
      try {
        verifyLaunchPaths();
        const result = Reflect.apply(original, this, args);
        const ending = end(id, 'process', mode, mode === 'spawnSync'
          ? { launched: Boolean(result.pid), pid: result.pid, code: result.status,
              signal: result.signal, error: result.error }
          : { launched: true, code: 0 });
        if (mode === 'spawnSync') completedProcess = { result, ending };
        return result;
      } catch (error) {
        end(id, 'process', mode, { launched: Boolean(error?.pid), pid: error?.pid,
          code: error?.status, signal: error?.signal, error });
        throw error;
      }
    };
  }

  const Worker = workers.Worker;
  const workerFacts = new WeakMap();
  const terminate = Worker.prototype.terminate;
  Worker.prototype.terminate = function runtimeEvidenceTerminate(...args) {
    const facts = workerFacts.get(this);
    if (facts && !facts.ended && !facts.terminationRequested) {
      facts.terminationRequested = true;
      record('child-terminate', { launch: facts.id, kind: 'worker' });
    }
    return Reflect.apply(terminate, this, args);
  };
  workers.Worker = new Proxy(Worker, {
    construct(target, args, newTarget) {
      const id = launch('worker', 'worker', typeof args[0] === 'string' ? args[0] : null);
      const prior = workers.getEnvironmentData(workerParentKey);
      // Environment data is snapshotted for a new worker. This tags lineage
      // without replacing workerData, custom env or SHARE_ENV behavior.
      workers.setEnvironmentData(workerParentKey, { token, parentStream: stream, launch: id });
      let worker;
      try {
        verifyLaunchPaths();
        worker = Reflect.construct(target, args, newTarget);
      } catch (error) {
        end(id, 'worker', 'worker', { launched: false, error });
        throw error;
      } finally {
        workers.setEnvironmentData(workerParentKey, prior);
      }
      const facts = { id, threadId: worker.threadId, ended: false, terminationRequested: false };
      workerFacts.set(worker, facts);
      const emit = worker.emit;
      worker.emit = function runtimeEvidenceWorkerEmit(event, ...values) {
        if (event === 'exit' && !facts.ended) {
          facts.ended = true;
          end(id, 'worker', 'worker', { launched: true, pid: process.pid,
            threadId: facts.threadId, code: values[0] });
        }
        return Reflect.apply(emit, this, [event, ...values]);
      };
      return worker;
    },
  });
  syncBuiltinESMExports();
}
