'use strict';
// Integrity and custody only. A signature cannot attest a browser, physical
// display, human response, ownership decision or undisclosed prior exposure.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {verifyLosslessCapture} = require('./display-acquisition.cjs');
const ENGINES = ['chromium', 'firefox', 'webkit'];
const DOMAIN = 'r0040-research-pack-v1\0';
const OWNER_DOMAIN = 'r0040-owner-adoption-v1\0';
const HASH = /^[0-9a-f]{64}$/i;
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
class PackError extends Error { constructor(code, message) { super(message || code); this.code = code; } }
function need(ok, code, message) { if (!ok) throw new PackError(code, message); }
function hashText(value) { need(typeof value === 'string' && HASH.test(value), 'EXTERNAL_TRUST_REQUIRED'); return value.toLowerCase(); }
function canonicalJson(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') { need(Number.isFinite(value), 'JSON_INPUT'); return JSON.stringify(value); }
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  need(value && typeof value === 'object' && [null, Object.prototype].includes(Object.getPrototypeOf(value)), 'JSON_INPUT');
  return '{' + Object.keys(value).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
    .map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}
// JSON.parse cannot reject duplicate member names. Evidence inputs need one
// interpretation, including before signature canonicalization.
function parseJson(text) {
  need(typeof text === 'string' && Buffer.byteLength(text) <= 64 * 1024 * 1024, 'JSON_INPUT');
  let at = 0, nodes = 0;
  const space = () => { while (/[\t\r\n ]/.test(text[at] || '\0')) at++; };
  function value(depth = 0) {
    need(depth < 64 && ++nodes <= 1000000, 'JSON_INPUT'); space(); const c = text[at];
    if (c === '"') {
      const start = at++; let escaped = false;
      while (at < text.length) { const next = text[at++]; if (next === '"' && !escaped) return JSON.parse(text.slice(start, at));
        if (next === '\\' && !escaped) escaped = true; else escaped = false; }
      throw new PackError('JSON_INPUT');
    }
    if (c === '{') {
      at++; space(); const out = Object.create(null), names = new Set(); if (text[at] === '}') { at++; return out; }
      while (true) {
        space(); need(text[at] === '"', 'JSON_INPUT'); const name = value(depth + 1);
        need(!names.has(name), 'DUPLICATE_JSON_KEY'); names.add(name); space(); need(text[at++] === ':', 'JSON_INPUT');
        out[name] = value(depth + 1); space(); const end = text[at++]; if (end === '}') return out; need(end === ',', 'JSON_INPUT');
      }
    }
    if (c === '[') {
      at++; space(); const out = []; if (text[at] === ']') { at++; return out; }
      while (true) { out.push(value(depth + 1)); space(); const end = text[at++]; if (end === ']') return out; need(end === ',', 'JSON_INPUT'); }
    }
    for (const [literal, result] of [['true', true], ['false', false], ['null', null]])
      if (text.startsWith(literal, at)) { at += literal.length; return result; }
    const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(at));
    need(number, 'JSON_INPUT'); at += number[0].length; const result = Number(number[0]); need(Number.isFinite(result), 'JSON_INPUT'); return result;
  }
  let result; try { result = value(); space(); need(at === text.length, 'JSON_INPUT'); }
  catch (error) { if (error instanceof PackError) throw error; throw new PackError('JSON_INPUT'); }
  return result;
}
function relative(name) {
  need(typeof name === 'string' && name.length > 0 && name.length <= 1024 && !/[\\:\u0000-\u001f\u007f]/.test(name) &&
    !name.startsWith('/') && name.split('/').every(part => part && part !== '.' && part !== '..'), 'RELATIVE_PATH_REQUIRED');
  return name;
}
function identifier(value) { need(typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(value), 'IDENTITY'); return value; }
function equal(a, b) { return canonicalJson(a) === canonicalJson(b); }
function boundedRoot(root) {
  need(typeof root === 'string' && fs.lstatSync(root).isDirectory() && !fs.lstatSync(root).isSymbolicLink(), 'EVIDENCE_ROOT');
  root = fs.realpathSync(root); const files = new Map();
  function locate(name) {
    relative(name); let current = root;
    for (const part of name.split('/')) { current = path.join(current, part); need(!fs.lstatSync(current).isSymbolicLink(), 'SYMLINK_INPUT'); }
    return current;
  }
  function inspect(name) {
    const file = locate(name), fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
    try {
      const before = fs.fstatSync(fd); need(before.isFile(), 'REGULAR_FILE_REQUIRED');
      const h = crypto.createHash('sha256'), buffer = Buffer.allocUnsafe(1024 * 1024); let length;
      while ((length = fs.readSync(fd, buffer, 0, buffer.length, null))) h.update(buffer.subarray(0, length));
      const after = fs.fstatSync(fd); need(before.size === after.size && before.mtimeMs === after.mtimeMs && before.ctimeMs === after.ctimeMs, 'INPUT_CHANGED');
      return {path: name, bytes: after.size, sha256: h.digest('hex')};
    } finally { fs.closeSync(fd); }
  }
  function add(expected, code = 'MEMBER_DIGEST') {
    need(expected && !Array.isArray(expected) && typeof expected.path === 'string' &&
      Object.keys(expected).every(key => ['path', 'bytes', 'sha256'].includes(key)) &&
      (expected.bytes === undefined || (Number.isSafeInteger(expected.bytes) && expected.bytes >= 0)), 'FILE_DESCRIPTOR');
    const actual = inspect(expected.path);
    need(actual.sha256 === hashText(expected.sha256) && (expected.bytes === undefined || expected.bytes === actual.bytes), code);
    if (files.has(actual.path)) need(equal(files.get(actual.path), actual), 'INPUT_CHANGED'); files.set(actual.path, actual); return actual;
  }
  function json(name) { const file = locate(name); need(fs.statSync(file).size <= 64 * 1024 * 1024, 'JSON_INPUT'); return parseJson(fs.readFileSync(file, 'utf8')); }
  function walk(name, visit) {
    const current = name ? locate(name) : root;
    for (const row of fs.readdirSync(current, {withFileTypes: true})) {
      const next = name ? name + '/' + row.name : row.name; relative(next); need(!row.isSymbolicLink(), 'SYMLINK_INPUT');
      if (row.isDirectory()) { visit(next, true); walk(next, visit); }
      else { need(row.isFile(), 'REGULAR_FILE_REQUIRED'); visit(next, false); }
    }
  }
  return {root, files, locate, inspect, add, json, walk};
}
function publicIdentity(key) {
  const publicKey = crypto.createPublicKey(key); need(publicKey.asymmetricKeyType === 'ed25519', 'ED25519_REQUIRED');
  const bytes = publicKey.export({format: 'der', type: 'spki'}); return {publicKey, publicKeySpki: bytes.toString('base64'), publicKeyFingerprint: digest(bytes)};
}
function verifyEnvelope(envelope, domain, payload, expectedFingerprint) {
  const field = domain === DOMAIN ? 'manifest' : 'payload';
  const fields = ['schema', 'canonicalization', 'algorithm', 'publicKeySpki', 'publicKeyFingerprint', field, 'signature'];
  need(envelope && Object.keys(envelope).length === fields.length && fields.every(key => Object.hasOwn(envelope, key)) &&
    envelope.canonicalization === 'r0040-canonical-json-v1' &&
    envelope.schema === (domain === DOMAIN ? 'r0040-signed-research-pack-v1' : 'r0040-signed-owner-adoption-v1'), 'SIGNATURE_SCHEMA');
  need(envelope && envelope.algorithm === 'Ed25519' && typeof envelope.publicKeySpki === 'string' && typeof envelope.signature === 'string', 'SIGNATURE_SCHEMA');
  const bytes = Buffer.from(envelope.publicKeySpki, 'base64'), signature = Buffer.from(envelope.signature, 'base64');
  need(bytes.toString('base64') === envelope.publicKeySpki && signature.toString('base64') === envelope.signature && signature.length === 64, 'SIGNATURE_SCHEMA');
  need(digest(bytes) === hashText(expectedFingerprint) && envelope.publicKeyFingerprint === digest(bytes), 'SIGNER_FINGERPRINT');
  let key; try { key = crypto.createPublicKey({key: bytes, type: 'spki', format: 'der'}); } catch { throw new PackError('SIGNATURE_SCHEMA'); }
  need(key.asymmetricKeyType === 'ed25519' && crypto.verify(null, Buffer.from(domain + canonicalJson(payload)), key, signature), 'SIGNATURE_INVALID');
}
function validateDesign(design) {
  need(design?.schema === 'r0040-research-design-v1' && design.candidate && HASH.test(design.planSha256 || ''), 'DESIGN_SCHEMA');
  identifier(design.studyId); need(Array.isArray(design.engines) && design.engines.length === 3 && equal([...design.engines].sort(), [...ENGINES].sort()), 'ENGINE_MATRIX');
  need(Array.isArray(design.blocks) && design.blocks.includes('moonless') && new Set(design.blocks).size === design.blocks.length, 'MOONLESS_BLOCK_REQUIRED');
  design.blocks.forEach(identifier); need(Array.isArray(design.expectedCells) && design.expectedCells.length > 0, 'INCOMPLETE_MATRIX');
  const cells = new Map();
  for (const cell of design.expectedCells) {
    for (const key of ['id', 'engine', 'block', 'condition', 'presentation', 'noRainCellId']) identifier(cell[key]);
    need(!cells.has(cell.id), 'DUPLICATE_CELL'); cells.set(cell.id, cell);
    need(ENGINES.includes(cell.engine) && design.blocks.includes(cell.block), 'ENGINE_MATRIX');
    for (const key of ['sourceSha256', 'parameterSha256', 'sceneSignature']) hashText(cell[key]);
  }
  for (const engine of ENGINES) for (const block of design.blocks)
    need(design.expectedCells.some(cell => cell.engine === engine && cell.block === block), 'INCOMPLETE_MATRIX');
  if (design.presentations !== undefined) {
    need(Array.isArray(design.presentations) && design.presentations.length > 0 && new Set(design.presentations).size === design.presentations.length, 'INCOMPLETE_MATRIX');
    design.presentations.forEach(identifier);
    need(design.expectedCells.every(cell => design.presentations.includes(cell.presentation)), 'INCOMPLETE_MATRIX');
    for (const presentation of design.presentations) for (const engine of ENGINES) for (const block of design.blocks)
      need(design.expectedCells.some(cell => cell.presentation === presentation && cell.engine === engine && cell.block === block), 'INCOMPLETE_MATRIX');
  }
  for (const cell of cells.values()) {
    const dry = cells.get(cell.noRainCellId);
    need(dry && dry.condition === 'dry' && dry.noRainCellId === dry.id && ['engine', 'block', 'presentation', 'sceneSignature'].every(key => dry[key] === cell[key]), 'DRY_CONTROL_REQUIRED');
  }
  return cells;
}
function timestamp(value) { need(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) && Number.isFinite(Date.parse(value)), 'TIMESTAMP'); return Date.parse(value); }

const STATUS_RANK = new Map([['PASS', 0], ['REVIEW REQUIRED', 1], ['NOT RUN', 2], ['FAIL', 3]]);
const rowIdentity = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(value);
function declaredRows(cell) {
  if (cell.acceptanceRows === undefined) return null; // Compatible with the documented earlier input shape.
  need(Array.isArray(cell.acceptanceRows) && cell.acceptanceRows.length > 0 &&
    cell.acceptanceRows.every(rowIdentity) && new Set(cell.acceptanceRows).size === cell.acceptanceRows.length, 'ROW_RESULTS_SET');
  return new Set(cell.acceptanceRows);
}
function conservativeAggregate(status, children) {
  need(STATUS_RANK.has(status) && children.every(value => STATUS_RANK.has(value)), 'ROW_RESULTS_SCHEMA');
  // Cleanup/instrument failure may legitimately make the aggregate worse than
  // every leaf. It may never make an observed adverse leaf disappear.
  need(children.every(value => STATUS_RANK.get(status) >= STATUS_RANK.get(value)), 'ROW_RESULTS_AGGREGATE');
}
function validateRows(record, expectedRows, current) {
  need(record && STATUS_RANK.has(record.status), 'ROW_RESULTS_SCHEMA');
  let rows = record.rowResults;
  if (rows === undefined && !current && ['FAIL', 'NOT RUN'].includes(record.status)) rows = [];
  need(Array.isArray(rows), 'ROW_RESULTS_SCHEMA');
  const completeRows = ['PASS', 'REVIEW REQUIRED'].includes(record.status), seen = new Set();
  if (completeRows) need(rows.length > 0, 'ROW_RESULTS_SCHEMA');
  const normalized = rows.map(row => {
    need(row && typeof row === 'object' && !Array.isArray(row) && STATUS_RANK.has(row.status), 'ROW_RESULTS_SCHEMA');
    const hasRow = Object.hasOwn(row, 'row'), hasId = Object.hasOwn(row, 'id');
    need((hasRow || hasId) && (!hasRow || rowIdentity(row.row)) && (!hasId || rowIdentity(row.id)) &&
      (!hasRow || !hasId || row.row === row.id), 'ROW_RESULTS_SCHEMA');
    const name = hasRow ? row.row : row.id;
    need(!seen.has(name), 'ROW_RESULTS_DUPLICATE'); seen.add(name);
    if (expectedRows) need(expectedRows.has(name), 'ROW_RESULTS_SET');
    const value = {...row, row: name}; delete value.id; return value;
  });
  // Failed/unrun historical attempts can be sparse; inventing unobserved rows
  // would corrupt that history. A claimed completed result must cover its declared set.
  if (expectedRows && completeRows) need(seen.size === expectedRows.size, 'ROW_RESULTS_SET');
  conservativeAggregate(record.status, normalized.map(row => row.status));
  return normalized;
}
function validateAttemptAcquisition(attempt, current) {
  // Completion belongs to the selected attempt's acquisition contract. Earlier
  // attempts remain history; they do not acquire a new completion requirement.
  if (current && attempt.status === 'REVIEW REQUIRED') need(attempt.acquisitionStatus === 'complete', 'INCOMPLETE_MATRIX');
}
function validateTerminalAcquisition(terminal, attempt, current) {
  // A terminal's redundant completion field has always been optional. Absence
  // adds no claim; two explicit claims must agree, in current and retained history.
  if (Object.hasOwn(terminal, 'acquisitionStatus') && Object.hasOwn(attempt, 'acquisitionStatus'))
    need(terminal.acquisitionStatus === attempt.acquisitionStatus,
      current ? 'CURRENT_TERMINAL_MISMATCH' : 'ATTEMPT_TERMINAL_MISMATCH');
}

async function collect(options, envelopePath) {
  if (envelopePath !== null) relative(envelopePath); // Legacy verification has no file exclusion.
  const b = boundedRoot(options.root), refs = {};
  for (const [role, name] of [['report', 'Report'], ['design', 'Design'], ['protocol', 'Protocol'], ['mediaPins', 'MediaPins']])
    refs[role] = b.add({path: options[role + 'Path'], sha256: options['expected' + name + 'Sha256']}, 'INPUT_DIGEST');
  const report = b.json(refs.report.path), design = b.json(refs.design.path), protocol = b.json(refs.protocol.path), pins = b.json(refs.mediaPins.path);
  const expected = validateDesign(design);
  need(report?.schema === 'r0040-campaign-v1' && report.campaign === 'research' && report.diagnose === false && Array.isArray(report.cells), 'CAMPAIGN_SCHEMA');
  need(['PASS', 'REVIEW REQUIRED'].includes(report.status) && report.nativeQualified === false && report.humanQualified === false && report.ownerAccepted === false, 'INCOMPLETE_MATRIX');
  need(report.planSha256 === design.planSha256 && ['commit', 'tree', 'productSha256', 'authoredSha256', 'instrumentSha256'].every(key => report.identity?.[key] === design.candidate[key]), 'SOURCE_IDENTITY');
  need(/^[0-9a-f]{40}$/.test(design.candidate.commit || '') && /^[0-9a-f]{40}$/.test(design.candidate.tree || ''), 'SOURCE_IDENTITY');
  for (const key of ['productSha256', 'authoredSha256', 'instrumentSha256']) hashText(design.candidate[key]);
  need(report.cells.length === expected.size && new Set(report.cells.map(cell => cell.id)).size === expected.size && report.cells.every(cell => expected.has(cell.id)), 'INCOMPLETE_MATRIX');
  need(protocol?.schema === 'r0040-prospective-protocol-v1' && protocol.studyId === design.studyId && ['PROPOSED', 'FROZEN'].includes(protocol.status), 'PROTOCOL_SCHEMA');
  b.add(protocol.document); need(Array.isArray(protocol.answerSheets) && protocol.answerSheets.length >= 3, 'ANSWER_SHEETS_REQUIRED'); protocol.answerSheets.forEach(sheet => b.add(sheet));
  need(new Set(protocol.answerSheets.map(row => row.path)).size === protocol.answerSheets.length && Array.isArray(protocol.exposureTimes), 'PROTOCOL_SCHEMA');
  protocol.exposureTimes.forEach(timestamp);
  need(pins?.schema === 'r0040-research-media-pins-v1' && Array.isArray(pins.entries) && pins.entries.length === expected.size &&
    pins.designSha256 === refs.design.sha256 && pins.protocolSha256 === refs.protocol.sha256, 'MEDIA_PINS_BINDING');
  const byPin = new Map(); for (const entry of pins.entries) { need(expected.has(entry.cellId) && !byPin.has(entry.cellId), 'MEDIA_PINS_BINDING'); byPin.set(entry.cellId, entry); }
  const folders = new Set(), selected = [], histories = [];
  for (const cell of report.cells) {
    const designCell = expected.get(cell.id), entry = byPin.get(cell.id);
    need(cell.engine === designCell.engine && ['PASS', 'REVIEW REQUIRED'].includes(cell.status) && Array.isArray(cell.attempts) && cell.attempts.length > 0, 'INCOMPLETE_MATRIX');
    const last = cell.attempts.at(-1), expectedRows = declaredRows(cell); let lastRows;
    need(last.status === cell.status && entry.attempt === last.number, 'INCOMPLETE_MATRIX');
    for (let index = 0; index < cell.attempts.length; index++) {
      const attempt = cell.attempts[index], folder = cell.id + '/attempt-' + String(index + 1).padStart(3, '0');
      need(attempt.number === index + 1 && attempt.folder === folder && !folders.has(folder) && ['PASS', 'FAIL', 'NOT RUN', 'REVIEW REQUIRED'].includes(attempt.status), 'ATTEMPT_HISTORY'); folders.add(folder);
      timestamp(attempt.startedUtc); if (attempt.endedUtc) need(timestamp(attempt.endedUtc) >= timestamp(attempt.startedUtc), 'ATTEMPT_HISTORY');
      if (attempt === last) need(attempt.endedUtc && Array.isArray(attempt.rowResults), 'INCOMPLETE_MATRIX');
      validateAttemptAcquisition(attempt, attempt === last);
      const rows = validateRows(attempt, expectedRows, attempt === last);
      if (attempt === last) lastRows = rows;
      const record = folder + '/attempt.json';
      if (fs.existsSync(path.join(b.root, record))) { const actual = b.inspect(record); b.add(actual); need(equal(b.json(record), attempt), 'ATTEMPT_HISTORY'); }
      else need(attempt !== last && attempt.status === 'NOT RUN', 'CURRENT_TERMINAL_MISSING');
      const terminalName = folder + '/terminal.json';
      if (fs.existsSync(path.join(b.root, terminalName))) {
        b.add(b.inspect(terminalName)); const terminal = b.json(terminalName);
        const terminalRows = validateRows(terminal, expectedRows, attempt === last);
        validateTerminalAcquisition(terminal, attempt, attempt === last);
        need(terminal.status === attempt.status && terminal.scope === attempt.scope && equal(terminalRows, rows),
          attempt === last ? 'CURRENT_TERMINAL_MISMATCH' : 'ATTEMPT_TERMINAL_MISMATCH');
      } else need(attempt !== last, 'CURRENT_TERMINAL_MISSING');
      histories.push({cellId: cell.id, number: attempt.number, folder, status: attempt.status, scope: attempt.scope || 'not-obtained',
        rowResults: rows, rowResultsRecorded: Object.hasOwn(attempt, 'rowResults'),
        completed: Boolean(attempt.endedUtc), recordSha256: b.files.get(record)?.sha256 || null, reportRecordSha256: digest(canonicalJson(attempt))});
    }
    for (const role of ['manifest', 'verification', 'parameters', 'source']) b.add(entry[role]);
    need(entry.manifest.path.startsWith(last.folder + '/') && entry.verification.path.startsWith(last.folder + '/'), 'MEDIA_ATTEMPT_BINDING');
    need(entry.source.sha256 === designCell.sourceSha256 && entry.parameters.sha256 === designCell.parameterSha256, 'PARAMETER_SOURCE_BINDING');
    const parameters = b.json(entry.parameters.path); need(parameters.schema === 'r0040-cell-parameters-v1' && parameters.cellId === cell.id && parameters.sourceSha256 === designCell.sourceSha256 && parameters.values && typeof parameters.values === 'object', 'PARAMETER_SOURCE_BINDING');
    selected.push({cell, designCell, entry, last, lastRows});
  }
  conservativeAggregate(report.status, selected.map(row => row.cell.status));
  // Census actual directories before media decoding. An omitted failed attempt
  // cannot disappear merely because the latest row says PASS.
  b.walk('', (name, directory) => {
    if (directory && /^attempt-\d+$/.test(name.split('/').at(-1))) need(folders.has(name), 'UNREPORTED_ATTEMPT');
    if (!directory && name !== envelopePath && [...folders].some(folder => name.startsWith(folder + '/'))) b.add(b.inspect(name));
  });
  need(new Set(selected.map(row => row.entry.manifest.path)).size === selected.length && new Set(selected.map(row => row.entry.verification.path)).size === selected.length, 'REUSED_MEDIA_IDENTITY');
  const cells = [];
  for (const {cell, designCell, entry, last, lastRows} of selected) {
    const manifest = b.json(entry.manifest.path), folder = path.posix.dirname(entry.manifest.path);
    need(manifest.schema === 'salah-r0040-lossless-manifest/1' && ['synthetic-control', 'external-desktop-capture'].includes(manifest.evidenceScope), 'EVIDENCE_SCOPE');
    for (const [name, file] of Object.entries(manifest.files || {})) b.add({path: folder + '/' + relative(name), ...file});
    const capture = b.json(folder + '/result.json'), raw = b.json(folder + '/raw-seal.json'), verification = b.json(entry.verification.path);
    need(capture.evidenceScope === manifest.evidenceScope && raw.evidenceScope === manifest.evidenceScope && verification.evidenceScope === manifest.evidenceScope &&
      last.scope === (manifest.evidenceScope === 'synthetic-control' ? 'synthetic-control' : 'native-research-acquisition'), 'EVIDENCE_SCOPE');
    for (const key of ['engine', 'block', 'condition', 'presentation', 'sourceSha256', 'parameterSha256', 'sceneSignature', 'noRainCellId'])
      need(capture.metadata?.[key] === designCell[key], 'CAPTURE_METADATA_BINDING');
    need(capture.metadata.cellId === cell.id && capture.metadata.designSha256 === refs.design.sha256 && capture.metadata.protocolSha256 === refs.protocol.sha256, 'CAPTURE_METADATA_BINDING');
    let verified;
    try { verified = await verifyLosslessCapture({folder: b.locate(folder), expectedManifestSha256: entry.manifest.sha256,
      python: options.python || 'python', ffmpeg: options.ffmpeg || 'ffmpeg', ffprobe: options.ffprobe || 'ffprobe', toolTimeoutMs: options.mediaTimeoutMs || 30000}); }
    catch (error) { throw new PackError(error.code || 'MEDIA_VERIFICATION', 'Fresh lossless media verification refused the pinned acquisition'); }
    need(equal(verified, verification) && verified.nativeQualified === false && verified.humanQualified === false && verified.cadence?.eligible === true,
      'VERIFICATION_RECEIPT_MISMATCH');
    cells.push({id: cell.id, engine: designCell.engine, block: designCell.block, condition: designCell.condition,
      presentation: designCell.presentation, status: cell.status, rowResults: lastRows, selectedAttempt: last.number, evidenceScope: manifest.evidenceScope,
      source: entry.source, parameters: entry.parameters, sceneSignature: designCell.sceneSignature, noRainCellId: designCell.noRainCellId,
      mediaManifest: entry.manifest, verification: entry.verification, frameCount: verified.frameCount,
      verifiedReceiptCanonicalSha256: digest(canonicalJson(verified))});
  }
  let adoption = null;
  if (options.adoptionPath) {
    adoption = b.add({path: options.adoptionPath, sha256: options.expectedAdoptionSha256}, 'INPUT_DIGEST');
    const envelope = b.json(adoption.path), value = envelope.payload;
    need(value?.schema === 'r0040-owner-adoption-v1', 'ADOPTION_SCHEMA'); verifyEnvelope(envelope, OWNER_DOMAIN, value, options.expectedOwnerKeyFingerprint);
    need(value.studyId === design.studyId && ['report', 'design', 'protocol', 'mediaPins'].every(role => value[role + 'Sha256'] === refs[role].sha256) && equal(value.candidate, design.candidate), 'ADOPTION_BINDING');
    need(value.noPriorExposure === true && timestamp(value.adoptedAt) <= timestamp(value.frozenAt), 'ADOPTION_FREEZE');
    for (const exposed of protocol.exposureTimes) need(timestamp(value.frozenAt) < timestamp(exposed), 'FREEZE_AFTER_EXPOSURE');
    need(equal(value.commitments, protocol.commitments), 'ADOPTION_BINDING'); hashText(value.decisionsSha256);
  }
  const reasons = [];
  if (!adoption) reasons.push('OWNER_ADOPTION_REQUIRED');
  if (cells.some(cell => cell.evidenceScope === 'synthetic-control')) reasons.push('SYNTHETIC_MEDIA');
  if (report.status === 'REVIEW REQUIRED' || histories.some(attempt => attempt.status === 'REVIEW REQUIRED' ||
    attempt.rowResults.some(row => row.status === 'REVIEW REQUIRED'))) reasons.push('ACCEPTANCE_REVIEW_REQUIRED');
  if (histories.some(attempt => ['FAIL', 'NOT RUN'].includes(attempt.status))) reasons.push('RETAINED_FAILURE_HISTORY_REVIEW_REQUIRED');
  if (!protocol.commitments || ['population', 'devices', 'randomisation', 'thresholds', 'exclusions'].some(key => !HASH.test(protocol.commitments[key] || '')))
    reasons.push('PROSPECTIVE_COMMITMENTS_INCOMPLETE');
  const studyAdmission = {admitted: false, eligibleForCoordinatorReview: reasons.length === 0,
    status: reasons.length ? 'BLOCKED' : 'READY_FOR_COORDINATOR_REVIEW', reasons,
    limitation: 'Integrity and signed declarations do not observe physical viewing, prior exposure, human responses or owner acceptance.'};
  if (options.requireStudyAdmission) need(studyAdmission.eligibleForCoordinatorReview, 'STUDY_ADMISSION_BLOCKED');
  for (const file of b.files.values()) need(equal(b.inspect(file.path), file), 'INPUT_CHANGED');
  if (envelopePath !== null) need(!b.files.has(envelopePath), 'OUTPUT_OVERLAPS_INPUT');
  return {manifest: {schema: 'r0040-research-pack-manifest-v1', studyId: design.studyId, scope: 'research-custody-only', envelopePath,
    inputs: refs, candidate: design.candidate, planSha256: design.planSha256, campaignStatus: report.status, cells, attempts: histories,
    retainedFailureCount: histories.filter(row => row.status === 'FAIL').length,
    retainedUnrunCount: histories.filter(row => row.status === 'NOT RUN').length,
    adoption, ownerKeyFingerprint: adoption ? hashText(options.expectedOwnerKeyFingerprint) : null,
    studyAdmission, nativeQualified: false, humanQualified: false, ownerAccepted: false,
    files: [...b.files.values()].sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)))}, b};
}

async function sealResearchPack(options) {
  need(options && typeof options.privateKeyPath === 'string', 'EXPLICIT_PRIVATE_KEY_REQUIRED');
  const privateFile = fs.realpathSync(options.privateKeyPath), root = fs.realpathSync(options.root);
  need(privateFile !== root && !privateFile.startsWith(root + path.sep), 'PRIVATE_KEY_INSIDE_EVIDENCE');
  need(fs.lstatSync(options.privateKeyPath).isFile() && !fs.lstatSync(options.privateKeyPath).isSymbolicLink() && fs.statSync(privateFile).size <= 65536, 'PRIVATE_KEY_INPUT');
  let privateKey; try { privateKey = crypto.createPrivateKey(fs.readFileSync(privateFile)); } catch { throw new PackError('PRIVATE_KEY_INPUT'); }
  const out = relative(options.out || 'research-pack.json');
  // Only a freshly created current envelope is excluded. Existing evidence at
  // that path must be refused before collection, never hidden by an exclusion.
  need(!fs.existsSync(path.join(root, out)), 'OUTPUT_EXISTS');
  const signer = publicIdentity(privateKey), {manifest, b} = await collect(options, out);
  const envelope = {schema: 'r0040-signed-research-pack-v1', canonicalization: 'r0040-canonical-json-v1', algorithm: 'Ed25519',
    publicKeySpki: signer.publicKeySpki, publicKeyFingerprint: signer.publicKeyFingerprint, manifest,
    signature: crypto.sign(null, Buffer.from(DOMAIN + canonicalJson(manifest)), privateKey).toString('base64')};
  need(!b.files.has(out), 'OUTPUT_OVERLAPS_INPUT');
  const target = path.join(b.root, out); need(!fs.existsSync(target), 'OUTPUT_EXISTS');
  const parent = path.posix.dirname(out); if (parent !== '.') need(fs.statSync(b.locate(parent)).isDirectory(), 'OUTPUT_DIRECTORY');
  const bytes = Buffer.from(canonicalJson(envelope) + '\n'), fd = fs.openSync(target, 'wx', 0o600);
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  return {status: 'SEALED_CUSTODY', manifest: {path: out, bytes: bytes.length, sha256: digest(bytes)},
    publicKeyFingerprint: signer.publicKeyFingerprint, nativeQualified: false, humanQualified: false, ownerAccepted: false,
    studyAdmission: manifest.studyAdmission};
}
function legacyManifestProjection(manifest) {
  // The old signed layout has no path binding or normalized row summaries.
  // Keep every freshly derived semantic result, admission reason and file pin;
  // only the newly introduced metadata is projected away for exact comparison.
  const {envelopePath, ...legacy} = manifest;
  return {...legacy, cells: manifest.cells.map(({rowResults, ...cell}) => cell),
    attempts: manifest.attempts.map(({rowResults, rowResultsRecorded, ...attempt}) => attempt)};
}
async function verifyResearchPack(options) {
  hashText(options.expectedPublicKeyFingerprint);
  const b = boundedRoot(options.root), envelope = b.json(options.manifestPath);
  need(envelope.schema === 'r0040-signed-research-pack-v1' && envelope.canonicalization === 'r0040-canonical-json-v1' &&
    envelope.manifest?.schema === 'r0040-research-pack-manifest-v1', 'SIGNATURE_SCHEMA');
  verifyEnvelope(envelope, DOMAIN, envelope.manifest, options.expectedPublicKeyFingerprint);
  const legacy = !Object.hasOwn(envelope.manifest, 'envelopePath');
  if (!legacy) need(typeof envelope.manifest.envelopePath === 'string' &&
    relative(envelope.manifest.envelopePath) === relative(options.manifestPath), 'ENVELOPE_PATH');
  const fixed = envelope.manifest.inputs;
  for (const [role, name] of [['report', 'Report'], ['design', 'Design'], ['protocol', 'Protocol'], ['mediaPins', 'MediaPins']])
    need(fixed[role]?.sha256 === hashText(options['expected' + name + 'Sha256']), 'EXTERNAL_TRUST_MISMATCH');
  if (options.requireStudyAdmission) need(envelope.manifest.studyAdmission?.eligibleForCoordinatorReview === true, 'STUDY_ADMISSION_BLOCKED');
  const active = {...options, ...Object.fromEntries(Object.entries(fixed).map(([role, file]) => [role + 'Path', file.path]))};
  if (envelope.manifest.adoption) {
    need(options.expectedAdoptionSha256 && options.expectedOwnerKeyFingerprint, 'EXTERNAL_TRUST_REQUIRED');
    need(envelope.manifest.adoption.sha256 === hashText(options.expectedAdoptionSha256) && envelope.manifest.ownerKeyFingerprint === hashText(options.expectedOwnerKeyFingerprint), 'ADOPTION_BINDING');
    active.adoptionPath = envelope.manifest.adoption.path;
  } else need(!options.adoptionPath && !options.expectedAdoptionSha256, 'ADOPTION_BINDING');
  const current = await collect(active, legacy ? null : envelope.manifest.envelopePath);
  need(equal(legacy ? legacyManifestProjection(current.manifest) : current.manifest, envelope.manifest), 'MANIFEST_CONTENT_CHANGED');
  return {status: 'VERIFIED_CUSTODY', signatureValid: true, publicKeyFingerprint: envelope.publicKeyFingerprint,
    envelopePathSigned: !legacy,
    nativeQualified: false, humanQualified: false, ownerAccepted: false, studyAdmission: current.manifest.studyAdmission,
    cells: current.manifest.cells.length, retainedFailureCount: current.manifest.retainedFailureCount};
}
function parseArgs(argv) {
  const values = new Map([['root', 'root'], ['report', 'reportPath'], ['report-sha256', 'expectedReportSha256'], ['design', 'designPath'],
    ['design-sha256', 'expectedDesignSha256'], ['protocol', 'protocolPath'], ['protocol-sha256', 'expectedProtocolSha256'],
    ['media-pins', 'mediaPinsPath'], ['media-pins-sha256', 'expectedMediaPinsSha256'], ['private-key', 'privateKeyPath'],
    ['out', 'out'], ['manifest', 'manifestPath'], ['public-key-fingerprint', 'expectedPublicKeyFingerprint'], ['adoption', 'adoptionPath'],
    ['adoption-sha256', 'expectedAdoptionSha256'], ['owner-key-fingerprint', 'expectedOwnerKeyFingerprint'], ['python', 'python'],
    ['ffmpeg', 'ffmpeg'], ['ffprobe', 'ffprobe'], ['media-timeout-ms', 'mediaTimeoutMs']]);
  const flags = new Map([['seal', 'seal'], ['verify', 'verify'], ['require-study-admission', 'requireStudyAdmission']]);
  const options = {}, seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const match = /^--([a-z][a-z0-9-]*)(?:=(.*))?$/.exec(argv[i]); need(match && !seen.has(match[1]), 'CLI_INPUT');
    const [, key, inline] = match; seen.add(key);
    if (flags.has(key)) { need(inline === undefined, 'CLI_INPUT'); options[flags.get(key)] = true; continue; }
    need(values.has(key), 'CLI_INPUT'); const value = inline === undefined ? argv[++i] : inline;
    need(typeof value === 'string' && value.length > 0 && !value.startsWith('--'), 'CLI_INPUT'); options[values.get(key)] = value;
  }
  need(Boolean(options.seal) !== Boolean(options.verify) && options.root, 'CLI_INPUT');
  for (const name of ['Report', 'Design', 'Protocol', 'MediaPins']) hashText(options['expected' + name + 'Sha256']);
  if (options.verify) { hashText(options.expectedPublicKeyFingerprint); need(options.manifestPath, 'CLI_INPUT'); }
  else need(options.privateKeyPath && ['reportPath', 'designPath', 'protocolPath', 'mediaPinsPath', 'out'].every(key => options[key]), 'CLI_INPUT');
  if (options.adoptionPath || options.expectedAdoptionSha256 || options.expectedOwnerKeyFingerprint) {
    need(options.expectedAdoptionSha256 && options.expectedOwnerKeyFingerprint && (options.verify || options.adoptionPath), 'EXTERNAL_TRUST_REQUIRED');
    hashText(options.expectedAdoptionSha256); hashText(options.expectedOwnerKeyFingerprint);
  }
  if (options.mediaTimeoutMs !== undefined) { options.mediaTimeoutMs = Number(options.mediaTimeoutMs); need(Number.isSafeInteger(options.mediaTimeoutMs) && options.mediaTimeoutMs >= 1 && options.mediaTimeoutMs <= 600000, 'CLI_INPUT'); }
  return options;
}
if (require.main === module) (async () => {
  const options = parseArgs(process.argv.slice(2));
  const result = options.seal ? await sealResearchPack(options) : await verifyResearchPack(options);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
})().catch(error => { process.stderr.write(JSON.stringify({status: 'REFUSED', code: error instanceof PackError ? error.code : 'IO_OR_INPUT_ERROR',
  message: error instanceof PackError ? error.message : 'A required explicit local input could not be read or verified'}) + '\n'); process.exitCode = 2; });
module.exports = {PackError, canonicalJson, parseArgs, sealResearchPack, verifyResearchPack};
