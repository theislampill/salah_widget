'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {analyseCadence, blocks, conditions} = require('./capture.cjs');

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

const {checkGains} = require('./gain-binding.cjs');
const {checkExpected,checkObserved} = require('./arm-binding.cjs');
const {verifyNativeReceipt}=require('./native-pack-entry.cjs');

function assertApprovedConvention({gain,exposure,alphaCap,frustumK}) {
  const allowed=(gain===100 && [1/60,1/15].includes(exposure)) || (gain===1 && exposure===1/60);
  assert(allowed && alphaCap===.92 && frustumK===.4505,
    'arm gain, exposure, cap and frustum must match the approved G-1 convention');
}

function verifyPack(folder, publicKeyFile, trustedArmFile) {
  const manifestBytes = fs.readFileSync(path.join(folder,'manifest.json'));
  const signature = fs.readFileSync(path.join(folder,'manifest.sig'));
  const publicKey = crypto.createPublicKey(fs.readFileSync(publicKeyFile));
  assert.equal(publicKey.asymmetricKeyType,'ed25519','owner-controlled Ed25519 verification key required');
  assert(crypto.verify(null,manifestBytes,publicKey,signature),'manifest signature');
  const m = JSON.parse(manifestBytes);
  assert.equal(m.schema,'salah-r0040-human-pack/3',
    'scored packs require native PTS and independently bound arms; legacy point PNG receipts are diagnostic');
  assert(Array.isArray(m.presentations) && m.presentations.length >= 2 &&
    m.presentations.includes('main') && new Set(m.presentations).size === m.presentations.length &&
    m.presentations.every(id => /^[a-z0-9-]+$/.test(id)),'main and candidate presentation list');
  checkParameters(m.parameters,m.useCensus);
  const registryBytes = fs.readFileSync(trustedArmFile);
  assert.equal(sha(registryBytes),m.armRegistrySha256,'signed arm registry differs from the preregistered file');
  const registry = JSON.parse(registryBytes);
  assert.equal(registry.schema,'salah-r0040-arm-registry/1');
  const armBindings = registry.arms;
  checkExpected(armBindings,m.presentations);
  for (const {runtime} of Object.values(armBindings)) {
    if(runtime.renderer!=='canvas-rain') continue;
    assertApprovedConvention(runtime.configuration);
  }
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
    const member=path.join(folder,entry.token);
    verifyNativeReceipt(member,entry,armBindings[entry.presentation],{analyseCadence,blocks,conditions});
  }
  assert.equal(expected.size,0,'registered matrix is incomplete, including its dry controls');
  return {acceptedEntries:m.entries.length};
}

if (require.main === module) {
  const [mode,input,trusted,armRegistry] = process.argv.slice(2);
  try {
    if (mode === 'parameters') {
      const m = JSON.parse(fs.readFileSync(input,'utf8'));
      checkParameters(m.parameters,m.useCensus);
      assert(trusted,'an independently reviewed gain convention file is required');
      const convention=JSON.parse(fs.readFileSync(trusted,'utf8'));
      assertApprovedConvention(convention);
      checkGains(m.gains,convention);
      console.log('R40-C1 declared parameter and effective-gain checks passed');
    } else if (mode === 'pack') {
      console.log(JSON.stringify(verifyPack(input,trusted,armRegistry)));
    } else {
      throw new Error('usage: node verify.cjs parameters <declaration.json> <trusted-convention.json> | pack <dir> <trusted-public-key> <preregistered-arm-registry>');
    }
  } catch(error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = {checkParameters,checkGains,verifyPack};
