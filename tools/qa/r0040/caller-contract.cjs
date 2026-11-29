'use strict';

// Pure prototype contract validation. This file performs no I/O, imports no
// caller code, launches nothing, and authenticates no runtime witness.
const {isProxy} = require('node:util').types;
const SUPERVISOR_SHA256 = '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d';
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const SHA256 = /^[0-9a-f]{64}$/;
const GIT_ID = /^[0-9a-f]{40}$/;
const BOOT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MIME = /^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+(?:;[^\r\n]+)?$/;
const TYPES = ['document', 'stylesheet', 'script', 'image', 'font', 'fetch',
  'xhr', 'media', 'worker', 'manifest', 'eventsource', 'websocket', 'texttrack', 'other'];
const isText = value => typeof value === 'string' && value.trim().length > 0;
const isInteger = value => Number.isSafeInteger(value) && value >= 0;
const isFiniteNumber = value => typeof value === 'number' && Number.isFinite(value);
const isPath = (value, absolute) => isText(value) && !/[\\\0\r\n]/.test(value)
  && value.startsWith('/') === absolute && value !== '/'
  && (absolute ? value.slice(1) : value).split('/').every(part => part && part !== '.' && part !== '..');
function isUrl(value, fragment = false) {
  if (!isText(value)) return false;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      && url.href === value && (fragment || !url.hash);
  } catch { return false; }
}
function equal(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object'
      || Array.isArray(left) !== Array.isArray(right)) return false;
  const a = Object.keys(left), b = Object.keys(right);
  return a.length === b.length && a.every(key => Object.hasOwn(right, key) && equal(left[key], right[key]));
}

function validator(stage) {
  const errors = [];
  const inspection = {nodes: 0, exhausted: false};
  let diagnosticsTruncated = false, diagnosticLimitReached = false;
  const add = (kind, path, code) => {
    if (diagnosticLimitReached) return false;
    if (errors.length === 63) {
      diagnosticsTruncated = diagnosticLimitReached = true;
      errors.push({kind: 'schema', path: stage, code: 'DIAGNOSTICS_TRUNCATED'});
      return false;
    }
    if (path.length > 512) {
      path = path.slice(0, 511) + '…';
      diagnosticsTruncated = true;
    }
    errors.push({kind, path, code});
    return false;
  };
  const requireValue = (condition, path, code, kind = 'schema') =>
    condition || add(kind, path, code);
  const check = (value, predicate, path) => requireValue(predicate(value), path, 'INVALID_TYPE_OR_VALUE');
  const match = (actual, expected, path, kind = 'binding') =>
    requireValue(equal(actual, expected), path, 'EXPECTED_MISMATCH', kind);
  const keys = (value, names, path) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return add('schema', path, 'OBJECT_REQUIRED');
    let ok = true;
    for (const name of names) if (!Object.hasOwn(value, name)) {
      add('schema', path + '.' + name, 'MISSING_FIELD'); ok = false;
    }
    for (const name of Object.keys(value)) {
      if (diagnosticLimitReached) break;
      if (!names.includes(name)) { add('schema', path + '.' + name, 'UNKNOWN_FIELD'); ok = false; }
    }
    return ok;
  };
  const array = (value, path, minimum, visit) => {
    if (!Array.isArray(value)) return add('schema', path, 'ARRAY_REQUIRED');
    requireValue(value.length >= minimum, path, 'NONEMPTY_EVIDENCE_REQUIRED');
    for (let index = 0; index < value.length && !diagnosticLimitReached; index++)
      visit(value[index], path + '[' + index + ']');
    return true;
  };
  const unique = (values, path) => requireValue(new Set(values).size === values.length, path, 'DUPLICATE_IDENTITY');
  const string = (value, path) => check(value, isText, path);
  const integer = (value, path) => check(value, isInteger, path);
  const bool = (value, path) => check(value, v => typeof v === 'boolean', path);
  const hash = (value, path) => check(value, v => typeof v === 'string' && SHA256.test(v), path);
  const literal = (value, intended, path) => requireValue(value === intended, path, 'REQUIRED_LITERAL');

  // Bound traversal/diagnostics of already supplied data, not its construction
  // or JSON parsing. Reflect.ownKeys must still enumerate an ordinary object
  // before its breadth can be rejected; descriptors are read only after limits.
  function data(value, path, ancestors = new Set(), budget = inspection, depth = 0) {
    if (budget.exhausted) return false;
    if (++budget.nodes > 100000 || depth > 48) {
      budget.exhausted = true;
      return add('schema', path, 'DATA_LIMIT');
    }
    if (value === null || typeof value === 'boolean') return true;
    if (typeof value === 'string') return requireValue(value.length <= 1000000, path, 'DATA_LIMIT');
    if (typeof value === 'number') return check(value, isFiniteNumber, path);
    if (typeof value !== 'object' || isProxy(value)) return add('schema', path, 'JSON_DATA_REQUIRED');
    if (ancestors.has(value)) return add('schema', path, 'CYCLIC_DATA');
    const proto = Object.getPrototypeOf(value);
    if (Array.isArray(value) ? proto !== Array.prototype : proto !== Object.prototype && proto !== null)
      return add('schema', path, 'PLAIN_DATA_REQUIRED');
    const isArray = Array.isArray(value);
    if (isArray && value.length > 10000) return add('schema', path, 'ARRAY_MEMBER_LIMIT');
    const names = Reflect.ownKeys(value);
    if (!isArray && names.length > 128) return add('schema', path, 'OBJECT_MEMBER_LIMIT');
    if (names.some(name => typeof name !== 'string')) return add('schema', path, 'SYMBOL_FIELD');
    if (names.some(name => name.length > 256)) return add('schema', path, 'OBJECT_KEY_LIMIT');
    if (isArray) {
      if (names.length !== value.length + 1) return add('schema', path, 'DENSE_ARRAY_REQUIRED');
      // Count alone permits non-index properties to replace holes. Every real
      // index must be own; together with the count this also excludes extras.
      for (let index = 0; index < value.length; index++)
        if (!Object.hasOwn(value, String(index))) return add('schema', path, 'DENSE_ARRAY_REQUIRED');
    }
    ancestors.add(value);
    for (const name of names) {
      if (isArray && name === 'length') continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, name), location = path + '.' + name;
      if (!Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) {
        ancestors.delete(value);
        return add('schema', location, 'OWN_ENUMERABLE_DATA_REQUIRED');
      }
      if (!data(descriptor.value, location, ancestors, budget, depth + 1)) {
        ancestors.delete(value);
        return false;
      }
    }
    ancestors.delete(value);
    return true;
  }
  function file(value, path, absolute, nonempty = false) {
    if (!keys(value, ['path', 'bytes', 'sha256'], path)) return;
    check(value.path, v => isPath(v, absolute), path + '.path');
    integer(value.bytes, path + '.bytes');
    if (nonempty) requireValue(value.bytes > 0, path + '.bytes', 'NONEMPTY_EVIDENCE_REQUIRED');
    hash(value.sha256, path + '.sha256');
  }
  function processIdentity(value, path) {
    if (!keys(value, ['pid', 'ppid', 'pgid', 'sid', 'startTicks', 'bootId', 'executable'], path)) return;
    for (const field of ['pid', 'ppid', 'pgid', 'sid'])
      check(value[field], v => Number.isSafeInteger(v) && v > 1, path + '.' + field);
    check(value.startTicks, v => typeof v === 'string' && /^[1-9]\d*$/.test(v), path + '.startTicks');
    check(value.bootId, v => typeof v === 'string' && BOOT_ID.test(v), path + '.bootId');
    check(value.executable, v => isPath(v, true), path + '.executable');
  }
  function commonLock(value, path) {
    if (!keys(value, ['path', 'ownerFile', 'ownerSha256'], path)) return;
    check(value.path, v => isPath(v, true), path + '.path');
    check(value.ownerFile, v => isPath(v, true), path + '.ownerFile');
    match(value.ownerFile, value.path + '/owner.txt', path + '.ownerFile', 'schema');
    hash(value.ownerSha256, path + '.ownerSha256');
  }
  function caller(value, path) {
    if (!keys(value, ['id', 'engine', 'recipe', 'adapter', 'node', 'automation', 'browser',
      'versions', 'argv', 'driverArgv', 'cwd', 'viewport'], path)) return;
    string(value.id, path + '.id');
    check(value.engine, v => ['chromium', 'firefox', 'webkit'].includes(v), path + '.engine');
    for (const role of ['recipe', 'adapter', 'node', 'automation', 'browser']) file(value[role], path + '.' + role, true, true);
    if (keys(value.versions, ['node', 'automation', 'browser'], path + '.versions'))
      for (const role of ['node', 'automation', 'browser']) string(value.versions[role], path + '.versions.' + role);
    array(value.argv, path + '.argv', 1, string);
    if (Array.isArray(value.argv) && value.browser) match(value.argv[0], value.browser.path, path + '.argv[0]', 'schema');
    array(value.driverArgv, path + '.driverArgv', 2, string);
    if (Array.isArray(value.driverArgv)) {
      if (value.node) match(value.driverArgv[0], value.node.path, path + '.driverArgv[0]', 'schema');
      if (value.recipe) match(value.driverArgv[1], value.recipe.path, path + '.driverArgv[1]', 'schema');
    }
    check(value.cwd, v => isPath(v, true), path + '.cwd');
    if (keys(value.viewport, ['width', 'height', 'deviceScaleFactor'], path + '.viewport')) {
      for (const dimension of ['width', 'height'])
        check(value.viewport[dimension], v => Number.isSafeInteger(v) && v > 0, path + '.viewport.' + dimension);
      check(value.viewport.deviceScaleFactor, v => isFiniteNumber(v) && v > 0, path + '.viewport.deviceScaleFactor');
    }
  }
  function source(value, path) {
    if (!keys(value, ['revision', 'tree', 'files'], path)) return;
    for (const field of ['revision', 'tree']) check(value[field],
      v => typeof v === 'string' && GIT_ID.test(v), path + '.' + field);
    if (array(value.files, path + '.files', 1, (v, p) => file(v, p, false)))
      unique(value.files.map(item => item && item.path), path + '.files');
  }
  function authority(value, path) {
    if (value === null) return;
    if (!keys(value, ['clockId', 'recordSha256', 'currentValidAtMs', 'retrievedAtMs', 'ttlMs',
      'eligibleThroughMs', 'firstIneligibleAtMs', 'sourceAllowsPrecipitation'], path)) return;
    string(value.clockId, path + '.clockId'); hash(value.recordSha256, path + '.recordSha256');
    for (const field of ['currentValidAtMs', 'retrievedAtMs', 'ttlMs', 'eligibleThroughMs', 'firstIneligibleAtMs'])
      integer(value[field], path + '.' + field);
    bool(value.sourceAllowsPrecipitation, path + '.sourceAllowsPrecipitation');
    literal(value.ttlMs, 900000, path + '.ttlMs');
    const cutoff = Math.min(value.currentValidAtMs, value.retrievedAtMs) + 900000;
    requireValue(Number.isSafeInteger(cutoff + 1), path, 'UNSAFE_EXPIRY');
    match(value.eligibleThroughMs, cutoff, path + '.eligibleThroughMs', 'schema');
    match(value.firstIneligibleAtMs, cutoff + 1, path + '.firstIneligibleAtMs', 'schema');
  }
  function supervision(value, path) {
    if (!keys(value, ['supervisorSha256', 'commonLock', 'supervisorPid', 'driver', 'browser',
      'clockId', 'startedMonotonicMs', 'deadlineMonotonicMs', 'termGraceMs',
      'killVerificationMs', 'pidFdWitness'], path)) return;
    literal(value.supervisorSha256, SUPERVISOR_SHA256, path + '.supervisorSha256');
    commonLock(value.commonLock, path + '.commonLock');
    check(value.supervisorPid, v => Number.isSafeInteger(v) && v > 1, path + '.supervisorPid');
    processIdentity(value.driver, path + '.driver'); processIdentity(value.browser, path + '.browser');
    string(value.clockId, path + '.clockId');
    integer(value.startedMonotonicMs, path + '.startedMonotonicMs');
    integer(value.deadlineMonotonicMs, path + '.deadlineMonotonicMs');
    requireValue(value.deadlineMonotonicMs > value.startedMonotonicMs, path + '.deadlineMonotonicMs', 'POSITIVE_DEADLINE_REQUIRED');
    literal(value.termGraceMs, 5000, path + '.termGraceMs');
    literal(value.killVerificationMs, 5000, path + '.killVerificationMs');
    if (keys(value.pidFdWitness, ['driverBound', 'browserBound', 'sha256'], path + '.pidFdWitness')) {
      literal(value.pidFdWitness.driverBound, true, path + '.pidFdWitness.driverBound');
      literal(value.pidFdWitness.browserBound, true, path + '.pidFdWitness.browserBound');
      hash(value.pidFdWitness.sha256, path + '.pidFdWitness.sha256');
    }
    if (value.driver && value.browser) {
      match(value.driver.ppid, value.supervisorPid, path + '.driver.ppid', 'schema');
      match(value.driver.pgid, value.driver.pid, path + '.driver.pgid', 'schema');
      match(value.driver.sid, value.driver.pid, path + '.driver.sid', 'schema');
      match(value.browser.ppid, value.driver.pid, path + '.browser.ppid', 'schema');
      match(value.browser.bootId, value.driver.bootId, path + '.browser.bootId', 'schema');
      if (/^[1-9]\d*$/.test(value.browser.startTicks) && /^[1-9]\d*$/.test(value.driver.startTicks))
        requireValue(BigInt(value.browser.startTicks) >= BigInt(value.driver.startTicks),
          path + '.browser.startTicks', 'BROWSER_PRECEDES_DRIVER');
      unique([value.supervisorPid, value.driver.pid, value.browser.pid], path + '.processIds');
    }
  }
  const routeFields = ['url', 'method', 'resourceType', 'disposition', 'sourcePath',
    'bodySha256', 'responseMime', 'responseStatus'];
  function route(value, path, expected) {
    if (!keys(value, expected ? ['id', 'attempts', ...routeFields] : ['requestId', 'routeId', ...routeFields], path)) return;
    if (expected) {
      string(value.id, path + '.id');
      check(value.attempts, v => Number.isSafeInteger(v) && v > 0, path + '.attempts');
    } else { string(value.requestId, path + '.requestId'); string(value.routeId, path + '.routeId'); }
    check(value.url, isUrl, path + '.url');
    check(value.method, v => typeof v === 'string' && /^[A-Z]+$/.test(v), path + '.method');
    check(value.resourceType, v => TYPES.includes(v), path + '.resourceType');
    check(value.disposition, v => ['serve', 'abort'].includes(v), path + '.disposition');
    if (value.disposition === 'abort') {
      for (const field of ['sourcePath', 'bodySha256', 'responseMime', 'responseStatus']) literal(value[field], null, path + '.' + field);
    } else {
      check(value.sourcePath, v => isPath(v, false), path + '.sourcePath');
      hash(value.bodySha256, path + '.bodySha256');
      check(value.responseMime, v => typeof v === 'string' && MIME.test(v), path + '.responseMime');
      check(value.responseStatus, v => Number.isSafeInteger(v) && (expected
        ? (v >= 200 && v <= 299) || v === 404
        : v >= 100 && v <= 599), path + '.responseStatus');
    }
  }
  function css(value, path, expected) {
    if (!keys(value, ['id', 'sourcePath', 'bodySha256', 'routeId', 'inlineStyleIndex',
      'cssomEnabled', 'matchedRules', 'computed', 'placement'], path)) return;
    for (const field of ['id', 'routeId']) string(value[field], path + '.' + field);
    check(value.sourcePath, v => isPath(v, false), path + '.sourcePath');
    hash(value.bodySha256, path + '.bodySha256');
    check(value.inlineStyleIndex, v => v === null || isInteger(v), path + '.inlineStyleIndex');
    bool(value.cssomEnabled, path + '.cssomEnabled');
    if (expected) literal(value.cssomEnabled, true, path + '.cssomEnabled');
    array(value.matchedRules, path + '.matchedRules', expected ? 1 : 0, (v, p) => {
      if (keys(v, ['selector', 'cssText'], p)) { string(v.selector, p + '.selector'); string(v.cssText, p + '.cssText'); }
    });
    array(value.computed, path + '.computed', expected ? 1 : 0, (v, p) => {
      if (keys(v, ['target', 'property', 'value'], p)) {
        string(v.target, p + '.target'); string(v.property, p + '.property');
        check(v.value, x => typeof x === 'string' && (!expected || isText(x)), p + '.value');
      }
    });
    array(value.placement, path + '.placement', expected ? 1 : 0, (v, p) => {
      if (!keys(v, ['target', 'x', 'y', 'width', 'height'], p)) return;
      string(v.target, p + '.target');
      for (const field of ['x', 'y', 'width', 'height']) check(v[field], isFiniteNumber, p + '.' + field);
      for (const field of ['width', 'height']) requireValue(expected ? v[field] > 0 : v[field] >= 0, p + '.' + field, 'INVALID_SIZE');
    });
  }
  function documentExpectation(value, path, expected) {
    if (!keys(value, ['id', 'url', 'mainRouteId', 'routes', 'appliedCss'], path)) return;
    string(value.id, path + '.id'); check(value.url, v => isUrl(v, true), path + '.url');
    string(value.mainRouteId, path + '.mainRouteId');
    array(value.routes, path + '.routes', 1, (v, p) => route(v, p, true));
    array(value.appliedCss, path + '.appliedCss', expected.purpose === 'product' ? 1 : 0, (v, p) => css(v, p, true));
    if (errors.some(error => error.kind === 'schema')) return;
    unique(value.routes.map(item => item.id), path + '.routes');
    unique(value.routes.map(item => [item.url, item.method, item.resourceType].join('\0')), path + '.routes');
    unique(value.appliedCss.map(item => item.id), path + '.appliedCss');
    for (const declared of value.routes) if (declared.disposition === 'serve') {
      const sourceFile = expected.source.files.find(item => item.path === declared.sourcePath);
      requireValue(Boolean(sourceFile), path + '.routes', 'SOURCE_NOT_IN_INVENTORY');
      if (sourceFile) match(declared.bodySha256, sourceFile.sha256, path + '.routes', 'schema');
      if (declared.responseStatus === 404) requireValue(expected.purpose === 'health'
        && declared.id !== value.mainRouteId && declared.resourceType !== 'document'
        && sourceFile && sourceFile.bytes === 0 && sourceFile.sha256 === EMPTY_SHA256
        && declared.bodySha256 === EMPTY_SHA256,
      path + '.routes.' + declared.id + '.responseStatus', 'HEALTH_EMPTY_404_REQUIRED');
    }
    const main = value.routes.find(item => item.id === value.mainRouteId);
    requireValue(Boolean(main) && main.resourceType === 'document' && main.disposition === 'serve'
      && main.responseStatus >= 200 && main.responseStatus <= 299
      && main.attempts === 1 && main.url === value.url.split('#')[0]
      && /^text\/html(?:;|$)/i.test(main.responseMime), path + '.mainRouteId', 'INITIAL_DOCUMENT_ROUTE_REQUIRED');
    for (const sheet of value.appliedCss) {
      const served = value.routes.find(item => item.id === sheet.routeId);
      requireValue(Boolean(served) && served.disposition === 'serve'
        && served.responseStatus >= 200 && served.responseStatus <= 299
        && served.sourcePath === sheet.sourcePath && served.bodySha256 === sheet.bodySha256
        && (sheet.inlineStyleIndex === null
          ? served.resourceType === 'stylesheet' && /^text\/css(?:;|$)/i.test(served.responseMime)
          : served.id === value.mainRouteId), path + '.appliedCss', 'CSS_SOURCE_ROUTE_REQUIRED');
    }
  }
  function expectation(value) {
    const path = 'expected';
    if (!keys(value, ['schema', 'runId', 'purpose', 'caller', 'source', 'authority', 'supervision', 'documents'], path)) return;
    literal(value.schema, 'r0040-caller-expectation/1', path + '.schema');
    string(value.runId, path + '.runId'); check(value.purpose, v => ['health', 'product'].includes(v), path + '.purpose');
    caller(value.caller, path + '.caller'); source(value.source, path + '.source');
    authority(value.authority, path + '.authority'); supervision(value.supervision, path + '.supervision');
    array(value.documents, path + '.documents', 1, (v, p) => documentExpectation(v, p, value));
    if (errors.some(error => error.kind === 'schema')) return;
    unique(value.documents.map(item => item.id), path + '.documents');
    match(value.supervision.driver.executable, value.caller.node.path, path + '.supervision.driver.executable', 'schema');
    match(value.supervision.browser.executable, value.caller.browser.path, path + '.supervision.browser.executable', 'schema');
    if (value.authority) requireValue(value.authority.clockId !== value.supervision.clockId, path + '.authority.clockId', 'DISTINCT_CLOCKS_REQUIRED');
  }
  function observation(value, expected, document, path) {
    if (!keys(value, ['schema', 'runId', 'purpose', 'caller', 'source', 'supervision',
      'observedMonotonicMs', 'authority', 'document'], path)) return;
    literal(value.schema, 'r0040-caller-document/1', path + '.schema');
    string(value.runId, path + '.runId'); check(value.purpose, v => ['health', 'product'].includes(v), path + '.purpose');
    caller(value.caller, path + '.caller'); source(value.source, path + '.source');
    supervision(value.supervision, path + '.supervision'); integer(value.observedMonotonicMs, path + '.observedMonotonicMs');
    for (const field of ['runId', 'purpose', 'caller', 'source', 'supervision']) match(value[field], expected[field], path + '.' + field);
    requireValue(value.observedMonotonicMs >= expected.supervision.startedMonotonicMs
      && value.observedMonotonicMs < expected.supervision.deadlineMonotonicMs,
    path + '.observedMonotonicMs', 'OUTSIDE_ACQUISITION_DEADLINE', 'binding');
    if (expected.authority === null) match(value.authority, null, path + '.authority');
    else if (keys(value.authority, ['original', 'logicalNowMs', 'eligible', 'precipitationPermitted'], path + '.authority')) {
      authority(value.authority.original, path + '.authority.original');
      integer(value.authority.logicalNowMs, path + '.authority.logicalNowMs');
      bool(value.authority.eligible, path + '.authority.eligible');
      bool(value.authority.precipitationPermitted, path + '.authority.precipitationPermitted');
      match(value.authority.original, expected.authority, path + '.authority.original');
      const eligible = value.authority.logicalNowMs >= expected.authority.currentValidAtMs
        && value.authority.logicalNowMs >= expected.authority.retrievedAtMs
        && value.authority.logicalNowMs <= expected.authority.eligibleThroughMs;
      match(value.authority.eligible, eligible, path + '.authority.eligible', 'observation');
      requireValue(value.authority.precipitationPermitted !== true
        || (eligible && expected.authority.sourceAllowsPrecipitation),
      path + '.authority.precipitationPermitted', 'PRECIPITATION_WITHOUT_AUTHORITY', 'observation');
    }
    if (!keys(value.document, ['id', 'url', 'requests', 'appliedCss'], path + '.document')) return;
    string(value.document.id, path + '.document.id'); check(value.document.url, v => isUrl(v, true), path + '.document.url');
    match(value.document.id, document.id, path + '.document.id');
    match(value.document.url, document.url, path + '.document.url');
    array(value.document.requests, path + '.document.requests', 1, (v, p) => route(v, p, false));
    array(value.document.appliedCss, path + '.document.appliedCss', 0, (v, p) => css(v, p, false));
    if (errors.some(error => error.kind === 'schema')) return;
    unique(value.document.requests.map(item => item.requestId), path + '.document.requests');
    const counts = new Map(document.routes.map(item => [item.id, 0]));
    for (const request of value.document.requests) {
      const declared = document.routes.find(item => item.id === request.routeId);
      if (!declared) { add('binding', path + '.document.requests', 'UNDECLARED_REQUEST_ATTEMPT'); continue; }
      counts.set(declared.id, counts.get(declared.id) + 1);
      for (const field of routeFields) match(request[field], declared[field], path + '.document.requests.' + field);
    }
    for (const declared of document.routes)
      match(counts.get(declared.id), declared.attempts, path + '.document.requests.' + declared.id + '.attempts');
    unique(value.document.appliedCss.map(item => item.id), path + '.document.appliedCss');
    for (const sheet of value.document.appliedCss) {
      const declared = document.appliedCss.find(item => item.id === sheet.id);
      if (!declared) { add('binding', path + '.document.appliedCss', 'UNDECLARED_CSS_OBSERVATION'); continue; }
      for (const field of ['sourcePath', 'bodySha256', 'routeId', 'inlineStyleIndex'])
        match(sheet[field], declared[field], path + '.document.appliedCss.' + field);
    }
    match(value.document.appliedCss, document.appliedCss, path + '.document.appliedCss', 'observation');
  }
  function witnesses(value, path) {
    if (!keys(value, ['supervision', 'lease', 'lockTerminal'], path)) return;
    for (const role of ['supervision', 'lease', 'lockTerminal']) file(value[role], path + '.' + role, true, true);
    if (!errors.some(error => error.kind === 'schema'))
      unique(Object.values(value).map(item => item.path), path);
  }
  function cleanup(value, expected, trusted, path) {
    if (!keys(value, ['supervisorSha256', 'commonLock', 'supervisorPid', 'driver', 'browser',
      'pidFdWitnessSha256', 'witnesses', 'leaseReleased', 'lockReleased', 'ownerIntact',
      'driverExitCode', 'driverSignal', 'browserExitCode', 'browserSignal', 'cleanTerminal',
      'allObservedOwnedProcessesAbsent', 'remainingOwnedProcesses', 'remainingLiveOwnedProcesses',
      'leaseParseError', 'deadlineExceeded', 'cleanupIntervention', 'signalsReceived', 'failures'], path)) return;
    literal(value.supervisorSha256, SUPERVISOR_SHA256, path + '.supervisorSha256');
    commonLock(value.commonLock, path + '.commonLock');
    check(value.supervisorPid, v => Number.isSafeInteger(v) && v > 1, path + '.supervisorPid');
    for (const role of ['driver', 'browser']) processIdentity(value[role], path + '.' + role);
    hash(value.pidFdWitnessSha256, path + '.pidFdWitnessSha256');
    witnesses(value.witnesses, path + '.witnesses');
    for (const field of ['supervisorSha256', 'commonLock', 'supervisorPid', 'driver', 'browser'])
      match(value[field], expected.supervision[field], path + '.' + field);
    match(value.pidFdWitnessSha256, expected.supervision.pidFdWitness.sha256, path + '.pidFdWitnessSha256');
    match(value.witnesses, trusted, path + '.witnesses');
    for (const field of ['leaseReleased', 'lockReleased', 'ownerIntact', 'cleanTerminal', 'allObservedOwnedProcessesAbsent']) {
      bool(value[field], path + '.' + field); match(value[field], true, path + '.' + field, 'observation');
    }
    for (const field of ['deadlineExceeded', 'cleanupIntervention']) {
      bool(value[field], path + '.' + field); match(value[field], false, path + '.' + field, 'observation');
    }
    for (const field of ['driverExitCode', 'browserExitCode']) {
      check(value[field], v => v === null || Number.isSafeInteger(v), path + '.' + field);
      match(value[field], 0, path + '.' + field, 'observation');
    }
    for (const field of ['driverSignal', 'browserSignal', 'leaseParseError']) {
      check(value[field], v => v === null || isText(v), path + '.' + field);
      match(value[field], null, path + '.' + field, 'observation');
    }
    for (const field of ['remainingOwnedProcesses', 'remainingLiveOwnedProcesses']) {
      array(value[field], path + '.' + field, 0, processIdentity);
      match(value[field], [], path + '.' + field, 'observation');
    }
    array(value.signalsReceived, path + '.signalsReceived', 0, string);
    match(value.signalsReceived, [], path + '.signalsReceived', 'observation');
    array(value.failures, path + '.failures', 0, (v, p) => {
      if (keys(v, ['stage', 'type'], p)) { string(v.stage, p + '.stage'); string(v.type, p + '.type'); }
    });
    match(value.failures, [], path + '.failures', 'observation');
  }
  function terminal(value, expected, trusted) {
    const path = 'receipt';
    if (!keys(value, ['schema', 'runId', 'purpose', 'callerAfter', 'sourceAfter',
      'documents', 'finishedMonotonicMs', 'cleanup'], path)) return;
    literal(value.schema, 'r0040-caller-terminal/1', path + '.schema');
    string(value.runId, path + '.runId'); check(value.purpose, v => ['health', 'product'].includes(v), path + '.purpose');
    caller(value.callerAfter, path + '.callerAfter'); source(value.sourceAfter, path + '.sourceAfter');
    match(value.runId, expected.runId, path + '.runId'); match(value.purpose, expected.purpose, path + '.purpose');
    match(value.callerAfter, expected.caller, path + '.callerAfter'); match(value.sourceAfter, expected.source, path + '.sourceAfter');
    integer(value.finishedMonotonicMs, path + '.finishedMonotonicMs');
    if (Array.isArray(value.documents)) {
      match(value.documents.length, expected.documents.length, path + '.documents.length');
      value.documents.forEach((item, index) => {
        if (expected.documents[index]) observation(item, expected, expected.documents[index], path + '.documents[' + index + ']');
        else add('binding', path + '.documents[' + index + ']', 'UNDECLARED_DOCUMENT');
      });
      if (!errors.some(error => error.kind === 'schema')) {
        let previous = expected.supervision.startedMonotonicMs, logical = -1;
        value.documents.forEach((item, index) => {
          requireValue(item.observedMonotonicMs >= previous, path + '.documents[' + index + '].observedMonotonicMs', 'CLOCK_REVERSED', 'binding');
          previous = item.observedMonotonicMs;
          if (item.authority) {
            requireValue(item.authority.logicalNowMs >= logical, path + '.documents[' + index + '].authority.logicalNowMs', 'CLOCK_REVERSED', 'binding');
            logical = item.authority.logicalNowMs;
          }
        });
        requireValue(value.finishedMonotonicMs >= previous
          && value.finishedMonotonicMs < expected.supervision.deadlineMonotonicMs,
        path + '.finishedMonotonicMs', 'OUTSIDE_ACQUISITION_DEADLINE', 'binding');
      }
    } else add('schema', path + '.documents', 'ARRAY_REQUIRED');
    cleanup(value.cleanup, expected, trusted, path + '.cleanup');
  }
  function result() {
    const schemaValid = !diagnosticsTruncated && !errors.some(error => error.kind === 'schema');
    const contractValid = schemaValid && !errors.some(error => error.kind === 'binding');
    const admitted = contractValid && errors.length === 0;
    return {
      schema: 'r0040-caller-validation/1', stage, prototypeOnly: true,
      schemaValid, contractValid, admitted, continueToNextDocument: stage === 'initial-document' && admitted,
      runtimeAdmitted: false, nativeQualified: false, physicalDisplayQualified: false, humanAccepted: false,
      errors, diagnosticsTruncated,
      limitation: 'Prototype contract validation only; a separately reviewed canonical execution adapter, real pinned runtime, and independently obtained lease and cleanup witnesses remain required.',
    };
  }
  return {data, expectation, observation, witnesses, terminal, result,
    invalid: () => errors.some(error => error.kind === 'schema'),
    unexpected: () => add('schema', stage, 'INVALID_DATA')};
}

function admitDocument(expected, initialObservation) {
  const v = validator('initial-document');
  try {
    if (!v.data(expected, 'expected') || !v.data(initialObservation, 'observation')) return v.result();
    v.expectation(expected);
    if (!v.invalid()) v.observation(initialObservation, expected, expected.documents[0], 'observation');
  } catch { v.unexpected(); }
  return v.result();
}
function validateTerminal(expected, receipt, trustedTerminalWitnesses) {
  const v = validator('terminal');
  try {
    if (!v.data(expected, 'expected') || !v.data(receipt, 'receipt')
        || !v.data(trustedTerminalWitnesses, 'trustedTerminalWitnesses')) return v.result();
    v.expectation(expected); v.witnesses(trustedTerminalWitnesses, 'trustedTerminalWitnesses');
    if (!v.invalid()) v.terminal(receipt, expected, trustedTerminalWitnesses);
  } catch { v.unexpected(); }
  return v.result();
}

module.exports = {admitDocument, validateTerminal};
