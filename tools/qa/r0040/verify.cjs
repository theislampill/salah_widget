'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {analyseCadence, readMarker, blocks, conditions} = require('./capture.cjs');

const engines = ['chromium','firefox','webkit'];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function checkParameters(parameters, useCensus) {
  assert(parameters && typeof parameters === 'object' && Array.isArray(useCensus) && useCensus.length);
  assert.equal(new Set(useCensus).size, useCensus.length, 'duplicate use in independently reviewed census');
  assert.deepEqual(Object.keys(parameters).sort(), [...useCensus].sort(), 'unclassified or unused depiction parameters');
  for (const [id,p] of Object.entries(parameters)) {
    assert(['PJ','PJ-unverified','PC','UE'].includes(p.class), id + ': parameter class');
    assert(typeof p.value === 'boolean' || (Array.isArray(p.value)
      ? p.value.length && p.value.every(Number.isFinite) : Number.isFinite(p.value)), id + ': numeric or boolean value');
    assert(['unit','source'].every(key => typeof p[key] === 'string' && p[key].trim()), id + ': source and unit');
    assert(p.owner === false || (typeof p.owner === 'string' && /^G-(?:[1-9]|1[0-2])(?:[abc])?(?:: .+)?$/.test(p.owner)),
      id + ': explicit owner gate or false');
    assert(['model','convention','enhancement'].includes(p.purpose), id + ': parameter purpose');
    assert.equal(typeof p.active,'boolean',id + ': declare whether the parameter is active');
    assert(!(p.class.startsWith('PJ') && p.purpose === 'enhancement'), id + ': enhancement misclassified as physical');
    if (p.active === true) assert(!p.class.includes('unverified'), id + ': active physics requires verified derivation');
    if (p.active === true && p.class === 'UE') {
      assert(typeof p.decisionRef === 'string' && p.decisionRef.trim() && p.owner !== false,
        id + ': an active unsupported effect requires a by-name written decision');
    }
  }
}

function checkGains({declaredGain, layers}) {
  assert(Number.isFinite(declaredGain) && declaredGain > 0);
  assert(Array.isArray(layers) && layers.length && new Set(layers.map(layer => layer.id)).size === layers.length);
  for (const {id, strokes} of layers) {
    assert(typeof id === 'string' && id && Array.isArray(strokes) && strokes.length, 'unique sampled layer');
    for (const {physicalWidth, drawnWidth, widthCoverage, baselineAlpha, appliedAlpha, expectedAlphaCap} of strokes) {
      assert([physicalWidth,drawnWidth,widthCoverage,baselineAlpha,appliedAlpha,expectedAlphaCap].every(Number.isFinite),
        id + ': every term must be finite');
      assert(physicalWidth > 0 && drawnWidth > 0 && widthCoverage > 0 && widthCoverage <= 1 &&
        baselineAlpha > 0 && appliedAlpha >= 0 && expectedAlphaCap > 0 && expectedAlphaCap <= 1, id + ': invalid gain operands');
      const widthRatio = drawnWidth * widthCoverage / physicalWidth;
      const effective = widthRatio * appliedAlpha / baselineAlpha;
      const expected = Math.min(declaredGain, expectedAlphaCap / baselineAlpha);
      assert(Math.abs(effective - expected) < 1e-6, id + ': effective contrast or coverage differs from declared effect');
    }
  }
}

function contained(folder, name, pattern) {
  assert(typeof name === 'string' && pattern.test(name), 'bad manifest member name');
  return path.join(folder, name);
}

function verifyReceipt(folder, entry) {
  const file = contained(folder, entry.receipt, /^receipt\.json$/);
  const bytes = fs.readFileSync(file);
  assert.equal(sha(bytes),entry.sha256,'capture receipt digest');
  const r = JSON.parse(bytes);
  assert.equal(r.schema,'salah-r0040-capture/1');
  for (const key of ['engine','block','condition','presentation','productSha256']) assert.equal(r[key],entry[key],key);
  assert(/^[a-f0-9]{64}$/.test(r.productSha256));
  assert.equal(r.isolation?.allowedExternal,0);
  assert(!r.collectionError && !r.error && Array.isArray(r.errors) && !r.errors.length);
  assert.deepEqual(r.crop,{x:0,y:0,width:325,height:530});
  assert(Number.isFinite(r.timeOrigin) && Number.isFinite(r.duration) && r.duration >= 3000 &&
    r.rows.every((row,i) => row.frame === i + 1 && Number.isFinite(row.t) && (i === 0 || row.t > r.rows[i-1].t)),
    'the positive interval must retain every timestamp on one increasing page clock');
  assert.equal(r.amount,conditions[r.condition].amount,'recipe weather amount');
  assert.deepEqual(r.fixture,blocks[r.block],'held scene recipe');
  if (r.condition === 'dry') assert.equal(r.state.precipitation,'off','dry reference must have precipitation off');
  if (r.block === 'moonless') assert.equal(r.state.moon,0,'calendar disc has no moonlight');
  r.images.forEach(image => {
    const png = fs.readFileSync(contained(folder,image.file,/^frame-\d{4}\.png$/));
    assert.equal(sha(png),image.sha256,'capture frame digest');
    assert.equal(readMarker(png),image.frame,'capture/clock frame association');
  });
  assert(analyseCadence(r.rows,r.images,r.duration,r.clockWindow).eligible,'capture does not meet lossless display-rate conditions');
}

function verifyPack(folder, publicKeyFile) {
  const manifestBytes = fs.readFileSync(path.join(folder,'manifest.json'));
  const signature = fs.readFileSync(path.join(folder,'manifest.sig'));
  const publicKey = crypto.createPublicKey(fs.readFileSync(publicKeyFile));
  assert.equal(publicKey.asymmetricKeyType,'ed25519','owner-controlled Ed25519 verification key required');
  assert(crypto.verify(null,manifestBytes,publicKey,signature),'manifest signature');
  const m = JSON.parse(manifestBytes);
  assert.equal(m.schema,'salah-r0040-human-pack/1');
  assert(Array.isArray(m.presentations) && m.presentations.length >= 2 &&
    m.presentations.includes('main') && new Set(m.presentations).size === m.presentations.length &&
    m.presentations.every(id => /^[a-z0-9-]+$/.test(id)),'main and candidate presentation list');
  checkParameters(m.parameters,m.useCensus);
  checkGains(m.gains);
  const expected = new Set();
  for (const engine of engines) for (const block of Object.keys(blocks)) {
    for (const condition of Object.keys(conditions)) for (const presentation of m.presentations) {
      expected.add([engine,block,condition,presentation].join('_'));
    }
  }
  const tokenSet = new Set();
  for (const entry of m.entries) {
    assert(/^[0-9a-f]{24}$/.test(entry.token) && !tokenSet.has(entry.token),'unique opaque presentation token');
    tokenSet.add(entry.token);
    assert(expected.delete([entry.engine,entry.block,entry.condition,entry.presentation].join('_')),
      'duplicate or undeclared cell');
    verifyReceipt(path.join(folder,entry.token),entry);
  }
  assert.equal(expected.size,0,'registered matrix is incomplete, including its dry controls');
  return {acceptedEntries:m.entries.length};
}

if (require.main === module) {
  const [mode,input,key] = process.argv.slice(2);
  try {
    if (mode === 'parameters') {
      const m = JSON.parse(fs.readFileSync(input,'utf8'));
      checkParameters(m.parameters,m.useCensus);
      checkGains(m.gains);
      console.log('R40-C1 declared parameter and effective-gain checks passed');
    } else if (mode === 'pack') {
      console.log(JSON.stringify(verifyPack(input,key)));
    } else {
      throw new Error('usage: node verify.cjs parameters <declaration.json> | pack <dir> <trusted-public-key>');
    }
  } catch(error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = {checkParameters,checkGains,verifyPack};
