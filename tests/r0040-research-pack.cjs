'use strict';
// Real Ed25519 keys and independently generated/decoded FFV1 control media.
// Every acquisition fixture is synthetic; no browser, display or person ran.
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const QA = path.resolve(__dirname, '../tools/qa/r0040');
const MODULE = path.join(QA, 'research-pack.cjs');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const hash = file => digest(fs.readFileSync(file));
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
const clone = value => JSON.parse(JSON.stringify(value));
const stable = value => value === null || typeof value !== 'object' ? JSON.stringify(value) : Array.isArray(value)
  ? '[' + value.map(stable).join(',') + ']' : '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
const fingerprint = key => digest(crypto.createPublicKey(key).export({format: 'der', type: 'spki'}));
let api, work, template, privateKeyPath, publicFingerprint, originalTrust;
function descriptor(root, name) { const file = path.join(root, name); return {path: name, bytes: fs.statSync(file).size, sha256: hash(file)}; }
function inputs(root) { return {root, reportPath: 'report.json', expectedReportSha256: hash(path.join(root, 'report.json')),
  designPath: 'design.json', expectedDesignSha256: hash(path.join(root, 'design.json')),
  protocolPath: 'protocol.json', expectedProtocolSha256: hash(path.join(root, 'protocol.json')),
  mediaPinsPath: 'media-pins.json', expectedMediaPinsSha256: hash(path.join(root, 'media-pins.json')),
  privateKeyPath, out: 'pack.json'}; }
function verifyOptions(root, overrides = {}) { return {...inputs(root), privateKeyPath: undefined, manifestPath: 'pack.json',
  expectedPublicKeyFingerprint: publicFingerprint, ...originalTrust, ...overrides}; }
function copyFixture(t) {
  const root = path.join(work, 'case-' + crypto.randomUUID()); fs.cpSync(template, root, {recursive: true});
  t.after(() => fs.rmSync(root, {recursive: true, force: true})); return root;
}
before(async () => {
  assert.ok(fs.existsSync(MODULE), 'signed research pack implementation exists'); api = require(MODULE);
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-pack-')); template = path.join(work, 'candidate'); fs.mkdirSync(template);
  const keys = crypto.generateKeyPairSync('ed25519'); privateKeyPath = path.join(work, 'owner-private.pem');
  fs.writeFileSync(privateKeyPath, keys.privateKey.export({type: 'pkcs8', format: 'pem'}), {mode: 0o600});
  publicFingerprint = fingerprint(keys.privateKey);
  const base = path.join(work, 'independent-media'); fs.mkdirSync(base);
  const script = 'import importlib.util,pathlib,sys;spec=importlib.util.spec_from_file_location("fixture",sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);m.make_pack(pathlib.Path(sys.argv[2]))';
  const generated = spawnSync('python', ['-B', '-c', script, path.join(__dirname, 'r0040-lossless-media.py'), base], {encoding: 'utf8', timeout: 40000});
  assert.equal(generated.status, 0, generated.stderr);
  fs.mkdirSync(path.join(template, 'source')); fs.writeFileSync(path.join(template, 'source/control.txt'), 'SYNTHETIC control source, no browser execution\n');
  fs.writeFileSync(path.join(template, 'protocol.md'), '# PROPOSED synthetic protocol\nNo participant exposure.\n');
  for (const name of ['answers', 'pairs', 'sessions']) fs.writeFileSync(path.join(template, name + '.csv'), 'anonymous_id,trial_id\n');
  const sourceHash = hash(path.join(template, 'source/control.txt'));
  const candidate = {commit: 'a'.repeat(40), tree: 'b'.repeat(40), productSha256: sourceHash,
    authoredSha256: sourceHash, instrumentSha256: 'c'.repeat(64)};
  const expectedCells = [];
  for (const engine of ['chromium', 'firefox', 'webkit']) for (const condition of ['dry', 'moderate']) {
    const id = engine + '-moonless-' + condition + '--retained';
    const parameters = {schema: 'r0040-cell-parameters-v1', cellId: id, sourceSha256: sourceHash,
      values: {condition, amount: condition === 'dry' ? 0 : 1.25, intervalSeconds: 900}};
    write(path.join(template, 'parameters', id + '.json'), parameters);
    expectedCells.push({id, engine, block: 'moonless', condition, presentation: 'retained', sourceSha256: sourceHash,
      parameterSha256: hash(path.join(template, 'parameters', id + '.json')), sceneSignature: 'd'.repeat(64),
      noRainCellId: engine + '-moonless-dry--retained'});
  }
  const design = {schema: 'r0040-research-design-v1', studyId: 'synthetic-pack-control', candidate,
    planSha256: digest(stable(expectedCells)), engines: ['chromium', 'firefox', 'webkit'], blocks: ['moonless'], expectedCells};
  write(path.join(template, 'design.json'), design);
  const protocol = {schema: 'r0040-prospective-protocol-v1', studyId: design.studyId, status: 'PROPOSED',
    document: descriptor(template, 'protocol.md'), answerSheets: ['answers', 'pairs', 'sessions'].map(name => descriptor(template, name + '.csv')),
    commitments: {population: '1'.repeat(64), devices: '2'.repeat(64), randomisation: '3'.repeat(64), thresholds: '4'.repeat(64), exclusions: '5'.repeat(64)},
    exposureTimes: ['2026-12-02T00:00:00Z']}; // Declared synthetic chronology, not a participant record.
  write(path.join(template, 'protocol.json'), protocol);
  const designSha256 = hash(path.join(template, 'design.json')), protocolSha256 = hash(path.join(template, 'protocol.json'));
  const pins = {schema: 'r0040-research-media-pins-v1', designSha256, protocolSha256, entries: []};
  const cells = [];
  const {verifyLosslessCapture} = require(path.join(QA, 'display-acquisition.cjs'));
  for (const cell of expectedCells) {
    const folder = cell.id + '/attempt-001', media = folder + '/capture'; fs.mkdirSync(path.join(template, folder), {recursive: true});
    fs.cpSync(base, path.join(template, media), {recursive: true});
    const resultPath = path.join(template, media, 'result.json'), capture = read(resultPath);
    capture.metadata = {...cell, cellId: cell.id, designSha256, protocolSha256}; delete capture.metadata.id;
    write(resultPath, capture);
    const manifestPath = path.join(template, media, 'manifest.json'), manifest = read(manifestPath);
    manifest.files['result.json'] = {sha256: hash(resultPath), bytes: fs.statSync(resultPath).size}; write(manifestPath, manifest);
    const verified = await verifyLosslessCapture({folder: path.join(template, media), expectedManifestSha256: hash(manifestPath)});
    assert.equal(verified.verdict, 'PASS_SYNTHETIC_CONTROL'); write(path.join(template, folder, 'verification.json'), verified);
    const terminal = {status: 'PASS', reason: 'Synthetic acquisition control only', scope: 'synthetic-control', rowResults: [{id: 'R40-L1', status: 'PASS'}]};
    const attempt = {number: 1, folder, startedUtc: '2026-12-01T00:00:00Z', endedUtc: '2026-12-01T00:00:04Z', ...terminal};
    write(path.join(template, folder, 'terminal.json'), terminal); write(path.join(template, folder, 'attempt.json'), attempt);
    cells.push({id: cell.id, engine: cell.engine, type: 'research', status: 'PASS', attempts: [attempt]});
    pins.entries.push({cellId: cell.id, attempt: 1, manifest: descriptor(template, media + '/manifest.json'),
      verification: descriptor(template, folder + '/verification.json'), parameters: descriptor(template, 'parameters/' + cell.id + '.json'),
      source: descriptor(template, 'source/control.txt')});
  }
  write(path.join(template, 'media-pins.json'), pins);
  write(path.join(template, 'report.json'), {schema: 'r0040-campaign-v1', campaign: 'research', diagnose: false,
    identity: {...candidate, configSha256: 'e'.repeat(64)}, planSha256: design.planSha256, status: 'PASS',
    nativeQualified: false, humanQualified: false, ownerAccepted: false, cells});
  const all = inputs(template); originalTrust = Object.fromEntries(['expectedReportSha256', 'expectedDesignSha256', 'expectedProtocolSha256', 'expectedMediaPinsSha256'].map(key => [key, all[key]]));
});
after(() => { if (work) fs.rmSync(work, {recursive: true, force: true}); });

test('a real Ed25519 signature binds a complete synthetic pack but never certifies native or human acceptance', {timeout: 120000}, async t => {
  const root = copyFixture(t); const sealed = await api.sealResearchPack(inputs(root));
  assert.equal(sealed.status, 'SEALED_CUSTODY'); assert.equal(sealed.nativeQualified, false);
  assert.equal(sealed.humanQualified, false); assert.equal(sealed.ownerAccepted, false);
  assert.equal(sealed.studyAdmission.admitted, false);
  const envelope = read(path.join(root, 'pack.json'));
  const key = crypto.createPublicKey({key: Buffer.from(envelope.publicKeySpki, 'base64'), type: 'spki', format: 'der'});
  assert.equal(crypto.verify(null, Buffer.from('r0040-research-pack-v1\0' + stable(envelope.manifest)), key,
    Buffer.from(envelope.signature, 'base64')), true);
  assert.equal(envelope.manifest.cells.length, 6);
  assert.equal(envelope.manifest.files.some(row => path.isAbsolute(row.path) || row.path.includes('owner-private')), false);
  const trust = verifyOptions(root);
  const command = spawnSync(process.execPath, [MODULE, '--verify', '--root', root, '--manifest=pack.json',
    '--public-key-fingerprint=' + trust.expectedPublicKeyFingerprint,
    '--report-sha256', trust.expectedReportSha256, '--design-sha256=' + trust.expectedDesignSha256,
    '--protocol-sha256', trust.expectedProtocolSha256, '--media-pins-sha256=' + trust.expectedMediaPinsSha256],
  {encoding: 'utf8', timeout: 120000});
  assert.equal(command.status, 0, command.stderr); const verified = JSON.parse(command.stdout);
  assert.equal(verified.status, 'VERIFIED_CUSTODY'); assert.equal(verified.signatureValid, true);
  assert.ok(verified.studyAdmission.reasons.includes('OWNER_ADOPTION_REQUIRED'));
  assert.ok(verified.studyAdmission.reasons.includes('SYNTHETIC_MEDIA'));
  await assert.rejects(api.verifyResearchPack({...verifyOptions(root), requireStudyAdmission: true}), {code: 'STUDY_ADMISSION_BLOCKED'});
  envelope.manifest.cells[0].condition = 'heavy'; write(path.join(root, 'pack.json'), envelope);
  await assert.rejects(api.verifyResearchPack(verifyOptions(root)), {code: 'SIGNATURE_INVALID'});
});

test('altered original media is rejected before a signature can promote its receipt', async t => {
  const root = copyFixture(t), pins = read(path.join(root, 'media-pins.json'));
  const media = path.dirname(pins.entries[0].manifest.path); fs.appendFileSync(path.join(root, media, 'window.nut'), 'altered');
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'MEMBER_DIGEST'});
});

test('an externally pinned design or protocol cannot be silently replaced', async t => {
  for (const name of ['design', 'protocol']) {
    const root = copyFixture(t), options = inputs(root); fs.appendFileSync(path.join(root, name + '.json'), ' ');
    await assert.rejects(api.sealResearchPack(options), {code: 'INPUT_DIGEST'});
  }
});

test('missing dry cells, missing engines and duplicate expected identities cannot define a complete pack', async t => {
  for (const change of ['dry', 'engine', 'duplicate']) {
    const root = copyFixture(t), file = path.join(root, 'design.json'), design = read(file);
    if (change === 'dry') design.expectedCells = design.expectedCells.filter(row => row.condition !== 'dry');
    if (change === 'engine') design.engines.pop();
    if (change === 'duplicate') design.expectedCells.push(clone(design.expectedCells[0]));
    write(file, design);
    await assert.rejects(api.sealResearchPack(inputs(root)), error => ['DRY_CONTROL_REQUIRED', 'ENGINE_MATRIX', 'DUPLICATE_CELL'].includes(error.code));
  }
});

test('a current NOT RUN cell and a disappeared failed attempt cannot be hidden by report PASS', async t => {
  const root = copyFixture(t), file = path.join(root, 'report.json'), report = read(file);
  report.cells[0].status = 'NOT RUN'; write(file, report);
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'INCOMPLETE_MATRIX'});
  report.cells[0].status = 'PASS'; write(file, report);
  const orphan = path.join(root, report.cells[0].id, 'attempt-002'); fs.mkdirSync(orphan); write(path.join(orphan, 'attempt.json'), {number: 2, status: 'FAIL'});
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'UNREPORTED_ATTEMPT'});
});

test('source and parameter bytes must exist and match the per-entry design hashes', async t => {
  for (const role of ['source', 'parameters']) {
    const root = copyFixture(t), pins = read(path.join(root, 'media-pins.json'));
    fs.appendFileSync(path.join(root, pins.entries[0][role].path), 'changed');
    await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'MEMBER_DIGEST'});
  }
});

test('re-encoding the original video does not inherit its independent first-generation pin', async t => {
  const root = copyFixture(t), pins = read(path.join(root, 'media-pins.json'));
  const folder = path.dirname(path.join(root, pins.entries[0].manifest.path)), replacement = path.join(work, 'reencoded.nut');
  const encoded = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-copyts', '-i', path.join(folder, 'window.nut'),
    '-map', '0:v:0', '-an', '-c:v', 'ffv1', '-level', '1', '-pix_fmt', 'bgra', '-fps_mode', 'passthrough', '-enc_time_base', 'demux',
    '-threads', '1', '-f', 'nut', replacement], {encoding: 'utf8', timeout: 30000});
  assert.equal(encoded.status, 0, encoded.stderr); assert.notEqual(hash(replacement), hash(path.join(folder, 'window.nut')));
  fs.copyFileSync(replacement, path.join(folder, 'window.nut'));
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'MEMBER_DIGEST'});
});

test('synthetic provenance cannot be renamed native by editing an outer scope', async t => {
  const root = copyFixture(t), pinsFile = path.join(root, 'media-pins.json'), pins = read(pinsFile);
  const member = pins.entries[0].manifest, manifest = read(path.join(root, member.path)); manifest.evidenceScope = 'external-desktop-capture';
  write(path.join(root, member.path), manifest); pins.entries[0].manifest = descriptor(root, member.path); write(pinsFile, pins);
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'EVIDENCE_SCOPE'});
});

test('valid flag-equals and flag-space syntax agree, and missing external trust is refused', () => {
  const common = ['--verify', '--root', 'candidate', '--manifest', 'pack.json', '--public-key-fingerprint', 'a'.repeat(64),
    '--report-sha256', 'b'.repeat(64), '--design-sha256', 'c'.repeat(64), '--protocol-sha256', 'd'.repeat(64), '--media-pins-sha256', 'e'.repeat(64)];
  const alternate = ['--verify']; for (let i = 1; i < common.length; i += 2) alternate.push(common[i] + '=' + common[i + 1]);
  assert.deepEqual(api.parseArgs(common), api.parseArgs(alternate));
  assert.throws(() => api.parseArgs(['--verify', '--root=candidate', '--manifest=pack.json']), {code: 'EXTERNAL_TRUST_REQUIRED'});
  assert.throws(() => api.parseArgs([...common, '--root=again']), {code: 'CLI_INPUT'});
});

test('a pack re-signed with another real Ed25519 key fails the externally bound signer fingerprint', {timeout: 120000}, async t => {
  const root = copyFixture(t), other = crypto.generateKeyPairSync('ed25519').privateKey;
  const otherPath = path.join(work, 'other-private.pem'); fs.writeFileSync(otherPath, other.export({format: 'pem', type: 'pkcs8'}), {mode: 0o600});
  await api.sealResearchPack({...inputs(root), privateKeyPath: otherPath});
  await assert.rejects(api.verifyResearchPack(verifyOptions(root)), {code: 'SIGNER_FINGERPRINT'});
});

test('complete acquisitions awaiting acceptance review remain review-required inside the custody signature', {timeout: 120000}, async t => {
  const root = copyFixture(t), file = path.join(root, 'report.json'), report = read(file), cell = report.cells[0];
  report.status = cell.status = 'REVIEW REQUIRED';
  Object.assign(cell.attempts[0], {status: 'REVIEW REQUIRED', acquisitionStatus: 'complete'});
  const terminalPath = path.join(root, cell.attempts[0].folder, 'terminal.json'), terminal = read(terminalPath);
  Object.assign(terminal, {status: 'REVIEW REQUIRED', acquisitionStatus: 'complete'});
  write(file, report); write(terminalPath, terminal); write(path.join(root, cell.attempts[0].folder, 'attempt.json'), cell.attempts[0]);
  const result = await api.sealResearchPack(inputs(root)); assert.equal(result.status, 'SEALED_CUSTODY');
  assert.ok(result.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));
  assert.equal(read(path.join(root, 'pack.json')).manifest.cells[0].status, 'REVIEW REQUIRED');
});

test('failed prior attempts and their raw files stay in the complete signed inventory', {timeout: 120000}, async t => {
  const root = copyFixture(t), reportFile = path.join(root, 'report.json'), report = read(reportFile), cell = report.cells[0];
  const current = cell.attempts[0], old = current.folder, next = cell.id + '/attempt-002';
  fs.renameSync(path.join(root, old), path.join(root, next)); current.number = 2; current.folder = next;
  write(path.join(root, next, 'attempt.json'), current);
  const failed = {number: 1, folder: old, startedUtc: '2026-11-30T23:00:00Z', endedUtc: '2026-11-30T23:00:01Z',
    status: 'FAIL', scope: 'synthetic-control', reason: 'Retained deliberate failure', rowResults: []};
  cell.attempts.unshift(failed); write(path.join(root, old, 'attempt.json'), failed);
  fs.writeFileSync(path.join(root, old, 'failure.log'), 'original failed observation\n'); write(reportFile, report);
  const pinsFile = path.join(root, 'media-pins.json'), pins = read(pinsFile), entry = pins.entries[0]; entry.attempt = 2;
  for (const role of ['manifest', 'verification']) entry[role].path = entry[role].path.replace(old + '/', next + '/'); write(pinsFile, pins);
  const result = await api.sealResearchPack(inputs(root)), manifest = read(path.join(root, 'pack.json')).manifest;
  assert.equal(manifest.retainedFailureCount, 1); assert.equal(manifest.attempts.length, 7);
  assert.ok(manifest.files.some(file => file.path === old + '/failure.log'));
  assert.ok(result.studyAdmission.reasons.includes('RETAINED_FAILURE_HISTORY_REVIEW_REQUIRED'));
});

function adoption(root, change = {}) {
  const options = inputs(root), protocol = read(path.join(root, 'protocol.json')), design = read(path.join(root, 'design.json'));
  const payload = {schema: 'r0040-owner-adoption-v1', studyId: design.studyId, candidate: design.candidate,
    reportSha256: options.expectedReportSha256, designSha256: options.expectedDesignSha256,
    protocolSha256: options.expectedProtocolSha256, mediaPinsSha256: options.expectedMediaPinsSha256,
    adoptedAt: '2026-12-01T00:00:00Z', frozenAt: '2026-12-01T00:00:01Z', noPriorExposure: true,
    commitments: protocol.commitments, decisionsSha256: 'f'.repeat(64), ...change};
  const key = crypto.createPrivateKey(fs.readFileSync(privateKeyPath)), publicKey = crypto.createPublicKey(key).export({format: 'der', type: 'spki'});
  write(path.join(root, 'adoption.json'), {schema: 'r0040-signed-owner-adoption-v1', canonicalization: 'r0040-canonical-json-v1',
    algorithm: 'Ed25519', publicKeySpki: publicKey.toString('base64'), publicKeyFingerprint: digest(publicKey), payload,
    signature: crypto.sign(null, Buffer.from('r0040-owner-adoption-v1\0' + stable(payload)), key).toString('base64')});
  return {...options, adoptionPath: 'adoption.json', expectedAdoptionSha256: hash(path.join(root, 'adoption.json')),
    expectedOwnerKeyFingerprint: digest(publicKey)};
}
test('an exact owner-adoption receipt resolves only adoption and cannot promote synthetic media', {timeout: 120000}, async t => {
  const root = copyFixture(t), result = await api.sealResearchPack(adoption(root));
  assert.equal(result.studyAdmission.reasons.includes('OWNER_ADOPTION_REQUIRED'), false);
  assert.ok(result.studyAdmission.reasons.includes('SYNTHETIC_MEDIA'));
  assert.equal(result.studyAdmission.admitted, false); assert.equal(result.humanQualified, false);
});

test('a correctly signed freeze after a recorded exposure is refused', {timeout: 120000}, async t => {
  const root = copyFixture(t);
  await assert.rejects(api.sealResearchPack(adoption(root, {frozenAt: '2026-12-03T00:00:00Z'})), {code: 'FREEZE_AFTER_EXPOSURE'});
});

test('arbitrary absolute-path descriptor fields cannot leak into a signed public manifest', async t => {
  const root = copyFixture(t), file = path.join(root, 'media-pins.json'), pins = read(file);
  pins.entries[0].source.absoluteSourcePath = '/operator/private/source.html'; write(file, pins);
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'FILE_DESCRIPTOR'});
});

test('an unsigned outer qualification claim is rejected even beside a valid signature', {timeout: 120000}, async t => {
  const root = copyFixture(t); await api.sealResearchPack(inputs(root));
  const file = path.join(root, 'pack.json'), value = read(file); value.nativeQualified = true; write(file, value);
  await assert.rejects(api.verifyResearchPack(verifyOptions(root)), {code: 'SIGNATURE_SCHEMA'});
});

test('private keys inside the public evidence root and duplicate JSON keys are refused', async t => {
  const root = copyFixture(t), key = path.join(root, 'private.pem'); fs.copyFileSync(privateKeyPath, key);
  await assert.rejects(api.sealResearchPack({...inputs(root), privateKeyPath: key}), {code: 'PRIVATE_KEY_INSIDE_EVIDENCE'});
  fs.unlinkSync(key); const file = path.join(root, 'report.json'), raw = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, raw.replace(/\{/, '{"status":"PASS",'));
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'DUPLICATE_JSON_KEY'});
});

test('an explicitly declared presentation axis cannot omit its intended engine/block strata', async t => {
  const root = copyFixture(t), file = path.join(root, 'design.json'), design = read(file);
  design.presentations = ['retained', 'physical']; write(file, design);
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'INCOMPLETE_MATRIX'});
});

test('campaign-level REVIEW REQUIRED is not erased when individual acquisition cells are PASS', {timeout: 120000}, async t => {
  const root = copyFixture(t), file = path.join(root, 'report.json'), report = read(file);
  report.status = 'REVIEW REQUIRED'; write(file, report);
  const result = await api.sealResearchPack(inputs(root));
  assert.ok(result.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));
  assert.equal(read(path.join(root, 'pack.json')).manifest.campaignStatus, 'REVIEW REQUIRED');
});

test('a newly pinned but false frame-verification receipt is contradicted by fresh decoding', async t => {
  const root = copyFixture(t), file = path.join(root, 'media-pins.json'), pins = read(file), entry = pins.entries[0];
  const receiptFile = path.join(root, entry.verification.path), receipt = read(receiptFile); receipt.frameCount -= 1; write(receiptFile, receipt);
  entry.verification = descriptor(root, entry.verification.path); write(file, pins);
  await assert.rejects(api.sealResearchPack(inputs(root)), {code: 'VERIFICATION_RECEIPT_MISMATCH'});
});
